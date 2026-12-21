import { createHash, randomUUID } from 'node:crypto';
import type { MeterName, Pricing, Scenario } from './contracts.js';
import { meterNames, pricingSchema, scenarioSchema } from './contracts.js';
import { Decimal } from 'decimal.js';

export const ENGINE_VERSION = '0.1.0';
const TRACE_LIMIT = 400;
const decimal = (n: string | number) => new Decimal(n);
const normalize = (n: Decimal) => n.toFixed(Math.min(12, Math.max(0, n.decimalPlaces())));
const money = (n: Decimal) => n.toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);

type Usage = Record<MeterName, string>;
type Trace = {atMs: number; action: number; from: string; to: string; event: string};
type Bucket = {atMs: number; actions: number; cacheHits: number; transferBytes: number; aiOperations: number; cpuSeconds: string};
type Line = {
  meter: string; unit: string; quantity: string; openingQuantity: string; includedQuantity: string;
  remainingAllowance: string; billableQuantity: string; ratePerUnit: string; grossCharge: string;
  allocatedCredit: string; netCharge: string; source: unknown; inputIds: string[];
};

function rng(seed: number) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}

function snapshotHash(scenario: Scenario, pricing: Pricing): string {
  return createHash('sha256').update(JSON.stringify({scenario, pricing, engine: ENGINE_VERSION})).digest('hex');
}

function buildUsage(s: Scenario): {usage: Usage; trace: Trace[]; buckets: Bucket[]; counters: {actions: number; cacheHits: number; cacheMisses: number; aiRetries: number}; sampled: boolean} {
  const arrivalRandom = rng(s.seed ^ 0x9e3779b9);
  const cacheRandom = rng(s.seed ^ 0x85ebca6b);
  const retryRandom = rng(s.seed ^ 0xc2b2ae35);
  const actions = s.visitors.value * s.actionsPerVisitor.value;
  let misses = 0, retries = 0;
  const trace: Trace[] = [];
  const bucketDuration = s.durationSeconds.value * 1000 / 60;
  const buckets: Bucket[] = Array.from({length: 60}, (_, i) => ({atMs: Math.round((i + 1) * bucketDuration), actions: 0, cacheHits: 0, transferBytes: 0, aiOperations: 0, cpuSeconds: '0'}));
  const stride = Math.max(1, Math.ceil(actions / 100));
  const keep = (event: Trace) => { if (trace.length < TRACE_LIMIT) trace.push(event); };
  for (let a = 0; a < actions; a++) {
    const atMs = Math.floor((a + arrivalRandom()) * s.durationSeconds.value * 1000 / Math.max(1, actions));
    const hit = cacheRandom() < s.cacheHitRate.value;
    const retry = !hit && retryRandom() < s.retryRate.value;
    if (!hit) misses++;
    if (retry) retries++;
    const bucket = buckets[Math.min(59, Math.floor(atMs / bucketDuration))]!;
    bucket.actions++;
    if (hit) bucket.cacheHits++;
    bucket.transferBytes += s.responseBytes.value + s.uploadBytes.value;
    bucket.aiOperations += (hit ? 0 : 1) + (retry ? 1 : 0);
    bucket.cpuSeconds = normalize(decimal(bucket.cpuSeconds).plus(decimal(s.cpuMilliseconds.value).div(1000)));
    if (a % stride === 0) {
      keep({atMs, action: a, from: 'visitors', to: 'hosting', event: 'request'});
      keep({atMs, action: a, from: 'hosting', to: 'cache', event: hit ? 'cache-hit' : 'cache-miss'});
      if (!hit) keep({atMs, action: a, from: 'cache', to: 'ai', event: 'ai-operation'});
      if (retry) keep({atMs, action: a, from: 'ai', to: 'ai', event: 'retry-once'});
    }
  }
  const usage: Usage = {
    hostingRequests: String(actions),
    transferBytes: String(actions * (s.responseBytes.value + s.uploadBytes.value)),
    aiOperations: String(misses + retries),
    cpuSeconds: normalize(decimal(actions).mul(s.cpuMilliseconds.value).div(1000)),
    provisionedGbSeconds: String(s.provisionedGbSeconds.value)
  };
  return {usage, trace, buckets, counters: {actions, cacheHits: actions - misses, cacheMisses: misses, aiRetries: retries}, sampled: stride > 1 || trace.length === TRACE_LIMIT};
}

const inputMap: Record<MeterName, string[]> = {
  hostingRequests: ['visitors', 'actionsPerVisitor'],
  transferBytes: ['visitors', 'actionsPerVisitor', 'responseBytes', 'uploadBytes'],
  aiOperations: ['visitors', 'actionsPerVisitor', 'cacheHitRate', 'retryRate', 'seed'],
  cpuSeconds: ['visitors', 'actionsPerVisitor', 'cpuMilliseconds'],
  provisionedGbSeconds: ['provisionedGbSeconds']
};

function bill(s: Scenario, p: Pricing, usage: Usage) {
  const lines: Line[] = [];
  let gross = decimal(0);
  let creditLeft = decimal(p.credit);
  for (const name of meterNames) {
    const rate = p.rates[name];
    const qty = decimal(usage[name]);
    const opening = decimal(s.openingUsage[name].value);
    const included = decimal(rate.included);
    const remaining = Decimal.max(0, included.minus(opening));
    const billable = Decimal.max(0, qty.minus(remaining));
    const rawCharge = billable.mul(rate.perUnit);
    const appliedCredit = Decimal.min(creditLeft, rawCharge);
    creditLeft = creditLeft.minus(appliedCredit);
    gross = gross.plus(rawCharge);
    lines.push({
      meter: name, unit: rate.unit, quantity: normalize(qty), openingQuantity: normalize(opening),
      includedQuantity: normalize(included), remainingAllowance: normalize(remaining),
      billableQuantity: normalize(billable), ratePerUnit: rate.perUnit,
      grossCharge: money(rawCharge), allocatedCredit: money(appliedCredit),
      netCharge: money(rawCharge.minus(appliedCredit)), source: rate.source,
      inputIds: [...inputMap[name], s.openingUsage[name].id]
    });
  }
  const fixed = decimal(p.fixedFee);
  const creditUsed = decimal(p.credit).minus(creditLeft);
  const subtotal = gross.minus(creditUsed).plus(fixed);
  return {lines, grossUsageCharge: money(gross), creditApplied: money(creditUsed), fixedFee: money(fixed), modeledSubtotal: money(subtotal), currency: p.currency,
    coverage: {label: p.excluded.length ? 'modeled subtotal' : 'modeled total', excluded: p.excluded, unknownIsZero: false}};
}

export function simulate(scenarioInput: Scenario, pricingInput: Pricing) {
  const scenario = scenarioSchema.parse(scenarioInput);
  const pricing = pricingSchema.parse(pricingInput);
  const {usage, trace, buckets, counters, sampled} = buildUsage(scenario);
  const series = [];
  let cumulativeActions = 0, cumulativeHits = 0, cumulativeBytes = 0, cumulativeAi = 0;
  let cumulativeCpu = decimal(0);
  for (let i = 0; i < buckets.length; i++) {
    const bucket = buckets[i]!;
    cumulativeActions += bucket.actions;
    cumulativeHits += bucket.cacheHits;
    cumulativeBytes += bucket.transferBytes;
    cumulativeAi += bucket.aiOperations;
    cumulativeCpu = cumulativeCpu.plus(bucket.cpuSeconds);
    const cumulativeUsage: Usage = {
      hostingRequests: String(cumulativeActions), transferBytes: String(cumulativeBytes), aiOperations: String(cumulativeAi),
      cpuSeconds: normalize(cumulativeCpu),
      provisionedGbSeconds: normalize(decimal(scenario.provisionedGbSeconds.value).mul(i + 1).div(60))
    };
    series.push({atMs: bucket.atMs, cacheHits: cumulativeHits, usage: cumulativeUsage, modeledSubtotal: bill(scenario, pricing, cumulativeUsage).modeledSubtotal});
  }
  return {
    runId: randomUUID(), engineVersion: ENGINE_VERSION, snapshotHash: snapshotHash(scenario, pricing),
    scenario, pricing, usage, counters, bill: bill(scenario, pricing, usage),
    timeline: {events: trace, sampled, series, totalActions: counters.actions, durationSeconds: scenario.durationSeconds.value,
      note: 'Events are a bounded visual sample; the 60 chart buckets and bill include all modeled actions. Aggregate provisioned memory time is spread evenly across buckets for display.'}
  };
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../src/engine.js';
import { examplePricing, exampleScenario } from '../src/presets.js';

describe('simulation and billing', () => {
  it('reproduces the same usage, costs and trace for the same frozen inputs', () => {
    const a = simulate(exampleScenario, examplePricing);
    const b = simulate(exampleScenario, examplePricing);
    assert.equal(a.snapshotHash, b.snapshotHash);
    assert.deepEqual(a.usage, b.usage);
    assert.deepEqual(a.bill, b.bill);
    assert.deepEqual(a.timeline, b.timeline);
    assert.notEqual(a.runId, b.runId);
  });
  it('applies remaining allowance after opening period usage', () => {
    const s = structuredClone(exampleScenario);
    const p = structuredClone(examplePricing);
    s.visitors.value = 2; s.actionsPerVisitor.value = 1;
    s.cacheHitRate.value = 0; s.retryRate.value = 0;
    s.openingUsage.aiOperations.value = 9;
    p.rates.aiOperations.included = '10'; p.rates.aiOperations.perUnit = '0.25';
    const result = simulate(s, p);
    const ai = result.bill.lines.find(x => x.meter === 'aiOperations');
    assert.equal(ai?.quantity, '2');
    assert.equal(ai?.openingQuantity, '9');
    assert.equal(ai?.remainingAllowance, '1');
    assert.equal(ai?.billableQuantity, '1');
    assert.equal(ai?.grossCharge, '0.250000');
  });
  it('does not count AI waiting as CPU, and tracks retry attempts separately', () => {
    const s = structuredClone(exampleScenario);
    s.visitors.value = 2; s.actionsPerVisitor.value = 1;
    s.cacheHitRate.value = 0; s.retryRate.value = 1; s.cpuMilliseconds.value = 25;
    const result = simulate(s, examplePricing);
    assert.equal(result.usage.hostingRequests, '2');
    assert.equal(result.usage.aiOperations, '4');
    assert.equal(result.usage.cpuSeconds, '0.05');
    assert.equal(result.counters.aiRetries, 2);
  });
  it('does not count sampled trace events as billed operations', () => {
    const s = structuredClone(exampleScenario);
    s.visitors.value = 1000; s.actionsPerVisitor.value = 2;
    const result = simulate(s, examplePricing);
    assert.ok(result.timeline.events.length < result.counters.actions);
    assert.equal(result.usage.hostingRequests, '2000');
    assert.deepEqual(result.timeline.series.at(-1)?.usage, result.usage);
    assert.equal(result.timeline.series.at(-1)?.modeledSubtotal, result.bill.modeledSubtotal);
  });
  it('holds visitor arrival times constant when cache behavior changes', () => {
    const a = structuredClone(exampleScenario);
    const b = structuredClone(exampleScenario);
    a.cacheHitRate.value = 0;
    b.cacheHitRate.value = 1;
    const arrivals = (s: typeof a) => simulate(s, examplePricing).timeline.events.filter(e => e.event === 'request').map(e => e.atMs);
    assert.deepEqual(arrivals(a), arrivals(b));
  });
  it('allocates one shared credit only once and adds the fixed fee', () => {
    const s = structuredClone(exampleScenario);
    const p = structuredClone(examplePricing);
    s.visitors.value = 2; s.actionsPerVisitor.value = 1;
    s.cacheHitRate.value = 0; s.retryRate.value = 0;
    s.provisionedGbSeconds.value = 0;
    p.rates.aiOperations.included = '0'; p.rates.aiOperations.perUnit = '1';
    p.credit = '0.5'; p.fixedFee = '3';
    const result = simulate(s, p);
    assert.equal(result.bill.creditApplied, '0.500000');
    assert.equal(result.bill.fixedFee, '3.000000');
    assert.equal(result.bill.modeledSubtotal, '4.500000');
  });
  it('rejects scenarios that exceed the action budget', () => {
    const s = structuredClone(exampleScenario);
    s.visitors.value = 100_000; s.actionsPerVisitor.value = 2;
    assert.throws(() => simulate(s, examplePricing));
  });
});

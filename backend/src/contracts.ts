import { z } from 'zod';

export const sourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('user'), explanation: z.string().min(1) }),
  z.object({ kind: z.literal('illustrative'), explanation: z.string().min(1) }),
  z.object({ kind: z.literal('measured'), explanation: z.string().min(1), period: z.string().min(1), reference: z.string().min(1) }),
  z.object({ kind: z.literal('provider'), explanation: z.string().min(1), url: z.url(), plan: z.string().min(1), region: z.string().min(1), verifiedAt: z.iso.date() })
]);

export const inputSchema = z.object({
  id: z.string().min(1),
  value: z.number().finite().nonnegative(),
  unit: z.string().min(1),
  source: sourceSchema
}).strict();

const intInput = (unit: string, maximum: number) => inputSchema.refine(x => Number.isInteger(x.value) && x.value <= maximum && x.unit === unit, `Expected integer ${unit} at most ${maximum}`);
const decimalInput = (unit: string, maximum: number) => inputSchema.refine(x => x.value <= maximum && x.unit === unit, `Expected ${unit} at most ${maximum}`);

export const scenarioSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  durationSeconds: intInput('seconds', 2_592_000).refine(x => x.value > 0),
  visitors: intInput('visitors', 100_000),
  actionsPerVisitor: intInput('actions/visitor', 100),
  cacheHitRate: decimalInput('fraction', 1),
  retryRate: decimalInput('fraction', 1),
  responseBytes: intInput('bytes/action', 10_000_000),
  uploadBytes: intInput('bytes/action', 10_000_000),
  cpuMilliseconds: decimalInput('ms/action', 60_000),
  provisionedGbSeconds: decimalInput('GB-seconds', 100_000_000),
  openingUsage: z.object({
    hostingRequests: decimalInput('requests', 1_000_000_000),
    transferBytes: decimalInput('bytes', 1_000_000_000_000_000),
    aiOperations: decimalInput('operations', 1_000_000_000),
    cpuSeconds: decimalInput('seconds', 1_000_000_000),
    provisionedGbSeconds: decimalInput('GB-seconds', 1_000_000_000)
  }).strict(),
  seed: z.number().int().min(0).max(4_294_967_295)
}).strict().superRefine((s, ctx) => {
  if (s.visitors.value * s.actionsPerVisitor.value > 100_000) ctx.addIssue({ code: 'custom', message: 'At most 100,000 actions per run', path: ['actionsPerVisitor'] });
  const inputs = [s.durationSeconds,s.visitors,s.actionsPerVisitor,s.cacheHitRate,s.retryRate,s.responseBytes,s.uploadBytes,s.cpuMilliseconds,s.provisionedGbSeconds,...Object.values(s.openingUsage)];
  const ids = inputs.map(x => x.id);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'Input IDs must be unique', path: ['id'] });
});

export const meterNames = ['hostingRequests','transferBytes','aiOperations','cpuSeconds','provisionedGbSeconds'] as const;
export type MeterName = typeof meterNames[number];
const amountSchema = z.string().max(32).regex(/^(0|[1-9]\d*)(\.\d+)?$/);
export const rateSchema = z.object({
  perUnit: amountSchema,
  included: amountSchema,
  unit: z.string().min(1),
  source: sourceSchema
}).strict();
export const pricingSchema = z.object({
  id: z.string().min(1),
  currency: z.literal('USD'),
  billingPeriod: z.string().min(1),
  provider: z.string().min(1),
  plan: z.string().min(1),
  region: z.string().min(1),
  rates: z.record(z.enum(meterNames), rateSchema),
  credit: amountSchema,
  creditSource: sourceSchema,
  fixedFee: amountSchema,
  fixedFeeSource: sourceSchema,
  excluded: z.array(z.string().min(1))
}).strict().superRefine((p, ctx) => {
  const expected: Record<MeterName, string> = {hostingRequests: 'requests', transferBytes: 'bytes', aiOperations: 'operations', cpuSeconds: 'seconds', provisionedGbSeconds: 'GB-seconds'};
  for (const name of meterNames) if (p.rates[name].unit !== expected[name]) {
    ctx.addIssue({code: 'custom', message: `${name} must be priced per ${expected[name]}`, path: ['rates', name, 'unit']});
  }
});

export const runRequestSchema = z.object({scenario: scenarioSchema, pricing: pricingSchema.optional()}).strict();
export type Scenario = z.infer<typeof scenarioSchema>;
export type Pricing = z.infer<typeof pricingSchema>;
export type RunRequest = z.infer<typeof runRequestSchema>;

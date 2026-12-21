import type { Pricing, Scenario } from './contracts.js';

const user = (explanation: string) => ({kind: 'user' as const, explanation});
const example = (explanation: string) => ({kind: 'illustrative' as const, explanation});
const input = (id: string, value: number, unit: string, explanation: string) => ({id, value, unit, source: user(explanation)});

export const exampleScenario: Scenario = {
  id: 'ai-launch', name: 'AI app launch', seed: 42,
  durationSeconds: input('durationSeconds', 3600, 'seconds', 'One-hour launch window'),
  visitors: input('visitors', 1000, 'visitors', 'Expected visitors during this window'),
  actionsPerVisitor: input('actionsPerVisitor', 3, 'actions/visitor', 'Average actions made by each visitor'),
  cacheHitRate: input('cacheHitRate', 0.25, 'fraction', 'Fraction of actions served by cache'),
  retryRate: input('retryRate', 0.05, 'fraction', 'Chance that an AI request is retried once'),
  responseBytes: input('responseBytes', 50_000, 'bytes/action', 'Average bytes sent back per action'),
  uploadBytes: input('uploadBytes', 1_000, 'bytes/action', 'Average bytes uploaded per action'),
  cpuMilliseconds: input('cpuMilliseconds', 20, 'ms/action', 'Active CPU milliseconds per action; AI waiting time is excluded'),
  provisionedGbSeconds: input('provisionedGbSeconds', 300, 'GB-seconds', 'Assumed aggregate provisioned memory time; entered separately from request duration'),
  openingUsage: {
    hostingRequests: input('openingHostingRequests', 0, 'requests', 'Earlier hosting requests in this billing period'),
    transferBytes: input('openingTransferBytes', 0, 'bytes', 'Earlier transfer bytes in this billing period'),
    aiOperations: input('openingAiOperations', 0, 'operations', 'Earlier AI operations in this billing period'),
    cpuSeconds: input('openingCpuSeconds', 0, 'seconds', 'Earlier active CPU time in this billing period'),
    provisionedGbSeconds: input('openingProvisionedGbSeconds', 0, 'GB-seconds', 'Earlier memory time in this billing period')
  }
};

const rate = (perUnit: string, included: string, unit: string) => ({perUnit, included, unit, source: example('Fictional demonstration price; replace with a verified provider snapshot')});
export const examplePricing: Pricing = {
  id: 'illustrative-v1', currency: 'USD', billingPeriod: 'example-month', provider: 'Illustrative provider', plan: 'Example plan', region: 'Example region',
  rates: {
    hostingRequests: rate('0.000002', '1000', 'requests'),
    transferBytes: rate('0.0000000001', '100000000', 'bytes'),
    aiOperations: rate('0.002', '1000', 'operations'),
    cpuSeconds: rate('0.00002', '10', 'seconds'),
    provisionedGbSeconds: rate('0.000001', '100', 'GB-seconds')
  },
  credit: '0', creditSource: example('No demonstration credit'),
  fixedFee: '0', fixedFeeSource: example('No demonstration fixed fee'),
  excluded: ['Taxes', 'Database', 'Storage', 'Cache service charges', 'Other provider products', 'Negotiated discounts']
};

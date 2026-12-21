import Fastify from 'fastify';
import { readFile } from 'node:fs/promises';
import { ZodError, z } from 'zod';
import { runRequestSchema } from './contracts.js';
import { simulate, ENGINE_VERSION } from './engine.js';
import { examplePricing, exampleScenario } from './presets.js';

const compareSchema = z.object({
  baseline: runRequestSchema,
  alternative: runRequestSchema
}).strict();

export function createApp() {
  const app = Fastify({logger: false, bodyLimit: 1_000_000});
  const assets = {
    '/': {file: '../../../frontend/index.html', type: 'text/html; charset=utf-8'},
    '/studio': {file: '../../../frontend/studio.html', type: 'text/html; charset=utf-8'},
    '/app.css': {file: '../../../frontend/app.css', type: 'text/css; charset=utf-8'},
    '/app.js': {file: '../../../frontend/app.js', type: 'text/javascript; charset=utf-8'},
    '/studio-theme.css': {file: '../../../frontend/studio-theme.css', type: 'text/css; charset=utf-8'},
    '/landing.css': {file: '../../../frontend/landing.css', type: 'text/css; charset=utf-8'},
    '/landing.js': {file: '../../../frontend/landing.js', type: 'text/javascript; charset=utf-8'},
    '/media/launchbill-hero.mp4': {file: '../../../frontend/media/launchbill-hero.mp4', type: 'video/mp4'},
    '/media/launchbill-hero-poster.jpg': {file: '../../../frontend/media/launchbill-hero-poster.jpg', type: 'image/jpeg'},
    '/media/launchbill-hero-mobile.mp4': {file: '../../../frontend/media/launchbill-hero-mobile.mp4', type: 'video/mp4'},
    '/media/launchbill-hero-mobile-poster.jpg': {file: '../../../frontend/media/launchbill-hero-mobile-poster.jpg', type: 'image/jpeg'}
  } as const;
  for (const [path, asset] of Object.entries(assets)) {
    app.get(path, async (_request, reply) => {
      const body = await readFile(new URL(asset.file, import.meta.url));
      return reply.type(asset.type).send(body);
    });
  }
  app.get('/health', async () => ({status: 'ok', engineVersion: ENGINE_VERSION}));
  app.get('/v1/presets/ai-launch', async () => ({scenario: exampleScenario, pricing: examplePricing}));
  app.post('/v1/simulate', async (request, reply) => {
    const parsed = runRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error: 'invalid_scenario', issues: parsed.error.issues});
    return simulate(parsed.data.scenario, parsed.data.pricing ?? examplePricing);
  });
  app.post('/v1/compare', async (request, reply) => {
    const parsed = compareSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({error: 'invalid_comparison', issues: parsed.error.issues});
    const baseline = simulate(parsed.data.baseline.scenario, parsed.data.baseline.pricing ?? examplePricing);
    const alternative = simulate(parsed.data.alternative.scenario, parsed.data.alternative.pricing ?? examplePricing);
    const compatible = baseline.scenario.durationSeconds.value === alternative.scenario.durationSeconds.value &&
      baseline.scenario.seed === alternative.scenario.seed && baseline.pricing.billingPeriod === alternative.pricing.billingPeriod &&
      baseline.pricing.currency === alternative.pricing.currency &&
      Object.keys(baseline.scenario.openingUsage).every(key =>
        baseline.scenario.openingUsage[key as keyof typeof baseline.scenario.openingUsage].value ===
        alternative.scenario.openingUsage[key as keyof typeof alternative.scenario.openingUsage].value);
    if (!compatible) return reply.code(400).send({error: 'incompatible_comparison', message: 'Duration, seed, billing period, currency, and opening usage must match.'});
    return {baseline, alternative, comparison: {
      baselineModeledSubtotal: baseline.bill.modeledSubtotal,
      alternativeModeledSubtotal: alternative.bill.modeledSubtotal,
      currency: baseline.pricing.currency,
      note: 'These are scenario estimates under their respective explicit inputs and pricing snapshots.'
    }};
  });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) return reply.code(400).send({error: 'invalid_request', issues: error.issues});
    app.log.error(error);
    return reply.code(500).send({error: 'internal_error'});
  });
  return app;
}

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/api.js';
import { examplePricing, exampleScenario } from '../src/presets.js';

describe('HTTP API', () => {
  it('serves the application and its local assets', async () => {
    const app = createApp();
    const page = await app.inject({method: 'GET', url: '/'});
    const css = await app.inject({method: 'GET', url: '/app.css'});
    const js = await app.inject({method: 'GET', url: '/app.js'});
    assert.equal(page.statusCode, 200);
    assert.match(page.body, /LaunchBill — See the cost of a launch before it lands./);
    const studio = await app.inject({method: 'GET', url: '/studio'});
    assert.equal(studio.statusCode, 200);
    assert.match(studio.body, /Traffic through the stack/);
    assert.equal(css.statusCode, 200);
    assert.equal(js.statusCode, 200);
    assert.equal((await app.inject({method: 'GET', url: '/landing.css'})).statusCode, 200);
    assert.equal((await app.inject({method: 'GET', url: '/landing.js'})).statusCode, 200);
    assert.equal((await app.inject({method: 'GET', url: '/studio-theme.css'})).statusCode, 200);
    const film = await app.inject({method: 'GET', url: '/media/launchbill-hero.mp4'});
    const poster = await app.inject({method: 'GET', url: '/media/launchbill-hero-poster.jpg'});
    assert.equal(film.statusCode, 200);
    assert.match(film.headers['content-type'] ?? '', /video\/mp4/);
    assert.ok(film.rawPayload.length > 100_000);
    assert.equal(poster.statusCode, 200);
    assert.match(poster.headers['content-type'] ?? '', /image\/jpeg/);
    const mobileFilm = await app.inject({method: 'GET', url: '/media/launchbill-hero-mobile.mp4'});
    const mobilePoster = await app.inject({method: 'GET', url: '/media/launchbill-hero-mobile-poster.jpg'});
    assert.equal(mobileFilm.statusCode, 200);
    assert.match(mobileFilm.headers['content-type'] ?? '', /video\/mp4/);
    assert.ok(mobileFilm.rawPayload.length > 100_000);
    assert.equal(mobilePoster.statusCode, 200);
    await app.close();
  });
  it('returns a runnable preset and an explainable bill', async () => {
    const app = createApp();
    const preset = await app.inject({method: 'GET', url: '/v1/presets/ai-launch'});
    assert.equal(preset.statusCode, 200);
    const response = await app.inject({method: 'POST', url: '/v1/simulate', payload: preset.json()});
    assert.equal(response.statusCode, 200);
    assert.equal(response.json().bill.lines.length, 5);
    assert.equal(response.json().bill.coverage.label, 'modeled subtotal');
    assert.ok(Number(response.json().bill.modeledSubtotal) > 0);
    await app.close();
  });
  it('rejects invalid and incompatible scenarios', async () => {
    const app = createApp();
    const invalid = await app.inject({method: 'POST', url: '/v1/simulate', payload: {scenario: {}}});
    assert.equal(invalid.statusCode, 400);
    const alternative = structuredClone(exampleScenario);
    alternative.seed++;
    const comparison = await app.inject({method: 'POST', url: '/v1/compare', payload: {
      baseline: {scenario: exampleScenario, pricing: examplePricing},
      alternative: {scenario: alternative, pricing: examplePricing}
    }});
    assert.equal(comparison.statusCode, 400);
    await app.close();
  });
});

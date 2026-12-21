// Records the real LaunchBill studio. The local Fastify app is injected into
// Chrome requests, so no deployed server or external network is needed.
// Install Playwright and its FFmpeg helper, then run this file from the project root.
import {createApp} from '../backend/dist/src/api.js';
import {mkdir, rename} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {dirname, join} from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const moduleUrl = process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright';
const {chromium} = await import(moduleUrl);
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  args: ['--no-sandbox']
});
const app = createApp();
const raw = join(here, 'raw');
await mkdir(raw, {recursive: true});

const wait = (page, ms) => page.waitForTimeout(ms);
const ease = x => x * x * (3 - 2 * x);
async function move(page, from, to, duration = 700, bend = 0) {
  const steps = Math.max(12, Math.round(duration / 25));
  for (let i = 1; i <= steps; i++) {
    const p = ease(i / steps);
    const x = from.x + (to.x - from.x) * p + Math.sin(Math.PI * p) * bend;
    const y = from.y + (to.y - from.y) * p - Math.sin(Math.PI * p) * bend * .35;
    await page.mouse.move(x, y);
    await wait(page, duration / steps);
  }
  return to;
}
function center(box) {return {x: box.x + box.width / 2, y: box.y + box.height / 2};}

async function makePage(width, height, name) {
  const context = await browser.newContext({
    viewport: {width, height},
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
    recordVideo: {dir: raw, size: {width, height}}
  });
  await context.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.hostname !== 'launchbill.test') return route.abort();
    const response = await app.inject({
      method: req.method(), url: url.pathname,
      payload: req.postData() ?? undefined,
      headers: req.postData() ? {'content-type': req.headers()['content-type'] ?? 'application/json'} : {}
    });
    await route.fulfill({status: response.statusCode, headers: {'content-type': String(response.headers['content-type'] ?? 'text/plain')}, body: response.rawPayload});
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const pointer = document.createElement('div');
      pointer.setAttribute('aria-hidden', 'true');
      pointer.style.cssText = 'position:fixed;left:0;top:0;width:25px;height:30px;z-index:99999;pointer-events:none;opacity:0;transform:translate(-30px,-30px);filter:drop-shadow(1px 2px 2px #0008)';
      pointer.innerHTML = '<svg width="25" height="30" viewBox="0 0 25 30"><path d="M2 2v23l6-6 4.1 8 4.2-2.2-4.1-7.8H22Z" fill="#f9faf4" stroke="#111812" stroke-width="2" stroke-linejoin="round"/></svg>';
      document.body.append(pointer);
      document.addEventListener('mousemove', event => {
        pointer.style.opacity = '1';
        pointer.style.transform = `translate(${event.clientX}px,${event.clientY}px)`;
      });
    });
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://launchbill.test/studio', {waitUntil: 'networkidle'});
  await page.locator('.bill-line').first().waitFor();
  if (name === 'desktop') {
    // Browser-rendered scale: larger readable UI without enlarging video pixels.
    await page.evaluate(() => { document.body.style.zoom = '1.15'; });
  }
  return {page, context, errors, name};
}

async function save({page, context, errors, name}) {
  const video = page.video();
  await context.close();
  const path = await video.path();
  const destination = join(raw, `${name}.webm`);
  await rename(path, destination);
  if (errors.length) throw new Error(`${name} page errors: ${errors.join('; ')}`);
  console.log(destination);
}

async function recordDesktop() {
  const session = await makePage(1600, 900, 'desktop');
  const {page} = session;
  let cursor = {x: 820, y: 710};
  await page.mouse.move(cursor.x, cursor.y);
  await wait(page, 850);
  const slider = await page.locator('#visitors').boundingBox();
  const start = {x: slider.x + slider.width * (1000 - 100) / (25000 - 100), y: slider.y + slider.height / 2};
  const end = {x: slider.x + slider.width * (9500 - 100) / (25000 - 100), y: start.y};
  cursor = await move(page, cursor, start, 1050, -38);
  await wait(page, 300);
  await page.mouse.down();
  cursor = await move(page, cursor, end, 1900, 0);
  await page.mouse.up();
  await wait(page, 1200);
  await page.locator('#playBtn').scrollIntoViewIfNeeded();
  const play = center(await page.locator('#playBtn').boundingBox());
  cursor = await move(page, cursor, play, 830, 28);
  await page.mouse.click(play.x, play.y);
  await wait(page, 3000);
  await page.locator('.bill-line').nth(2).locator('summary').scrollIntoViewIfNeeded();
  const detail = center(await page.locator('.bill-line').nth(2).locator('summary').boundingBox());
  cursor = await move(page, cursor, detail, 950, -33);
  await wait(page, 280);
  await page.mouse.click(detail.x, detail.y);
  await wait(page, 1700);
  cursor = await move(page, cursor, {x: 1405, y: 197}, 700, 21);
  await wait(page, 950);
  console.log('desktop final', await page.locator('#visitorsValue').textContent(), await page.locator('#totalAmount').textContent());
  await save(session);
}

async function recordMobile() {
  const session = await makePage(390, 500, 'mobile');
  const {page} = session;
  let cursor = {x: 324, y: 168};
  await page.mouse.move(cursor.x, cursor.y);
  await wait(page, 600);
  const slider = await page.locator('#visitors').boundingBox();
  const start = {x: slider.x + slider.width * (1000 - 100) / (25000 - 100), y: slider.y + slider.height / 2};
  const end = {x: slider.x + slider.width * (9500 - 100) / (25000 - 100), y: start.y};
  cursor = await move(page, cursor, start, 700, -14);
  await page.mouse.down();
  cursor = await move(page, cursor, end, 1600);
  await page.mouse.up();
  await wait(page, 1100);
  await page.locator('#canvasWrap').scrollIntoViewIfNeeded();
  await wait(page, 800);
  const play = center(await page.locator('#playBtn').boundingBox());
  cursor = await move(page, {x: 310, y: 430}, play, 650, 18);
  await page.mouse.click(play.x, play.y);
  await wait(page, 2500);
  await page.locator('#totalAmount').scrollIntoViewIfNeeded();
  await wait(page, 1900);
  console.log('mobile final', await page.locator('#visitorsValue').textContent(), await page.locator('#totalAmount').textContent());
  await save(session);
}

try {
  if (process.env.ONLY !== 'mobile') await recordDesktop();
  if (process.env.ONLY !== 'desktop') await recordMobile();
} finally {
  await browser.close();
  await app.close();
}

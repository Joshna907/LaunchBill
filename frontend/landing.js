const canvas = document.getElementById('spendCanvas');
const ctx = canvas.getContext('2d');
const slider = document.getElementById('visitorRange');
const visitorOutput = document.getElementById('visitorOutput');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const number = value => Number(value).toLocaleString('en-US');
const menuToggle = document.querySelector('.menu-toggle');
const primaryNav = document.getElementById('primary-nav');
function setMenu(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  primaryNav.classList.toggle('is-open', open);
}
menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
primaryNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false); });
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.nav-shell')) setMenu(false);
});
matchMedia('(min-width: 751px)').addEventListener('change', event => { if (event.matches) setMenu(false); });
const siteHeader = document.querySelector('.site-header');
const desktopNav = matchMedia('(min-width: 751px)');
function updateHeader() {
  siteHeader.classList.toggle('is-scrolled', window.scrollY > 90);
}
window.addEventListener('scroll', updateHeader, {passive: true});
desktopNav.addEventListener('change', updateHeader);
updateHeader();
const heroWords = [...document.querySelectorAll('.hero-word')];
let currentHeroWord = 0;
let heroWordInterval = 0;
let heroWordCleanup = 0;
let heroWordSwap = 0;
let heroIsVisible = true;
heroWords.forEach(word => {
  const letters = [...word.textContent];
  word.replaceChildren(...letters.map((character, index) => {
    const clip = document.createElement('span');
    const glyph = document.createElement('span');
    clip.className = 'hero-letter';
    clip.style.setProperty('--letter-index', index);
    glyph.textContent = character;
    clip.append(glyph);
    return clip;
  }));
});
function stopHeroWords() {
  clearInterval(heroWordInterval);
  clearTimeout(heroWordCleanup);
  clearTimeout(heroWordSwap);
  heroWordInterval = 0;
  heroWords.forEach(word => word.classList.remove('is-entering', 'is-leaving'));
}
function advanceHeroWord() {
  const previous = heroWords[currentHeroWord];
  const nextIndex = (currentHeroWord + 1) % heroWords.length;
  const next = heroWords[nextIndex];
  previous.classList.add('is-leaving');
  heroWordSwap = setTimeout(() => {
    previous.classList.remove('is-active', 'is-leaving');
    currentHeroWord = nextIndex;
    next.classList.add('is-active', 'is-entering');
    heroWordCleanup = setTimeout(() => next.classList.remove('is-entering'), 760);
  }, 470);
}
function updateHeroWords() {
  stopHeroWords();
  if (reducedMotion.matches) {
    currentHeroWord = 0;
    heroWords.forEach((word, index) => word.classList.toggle('is-active', index === 0));
    return;
  }
  if (heroIsVisible && !document.hidden) heroWordInterval = setInterval(advanceHeroWord, 3400);
}
const heroWordObserver = new IntersectionObserver(entries => {
  heroIsVisible = entries[0].isIntersecting;
  updateHeroWords();
}, {threshold: .15});
heroWordObserver.observe(document.querySelector('.hero-heading'));
document.addEventListener('visibilitychange', updateHeroWords);
reducedMotion.addEventListener('change', updateHeroWords);
const pressureSection = document.querySelector('.pressure-section');
const pressurePackets = [...pressureSection.querySelectorAll('.pressure-stream-packet')].map((packet, index) => {
  const route = document.getElementById(packet.dataset.route);
  return {packet, route, length: route.getTotalLength(), index};
});
let pressureInView = false;
let pressureFrame = 0;
let pressureStart = 0;
function drawPressure(time) {
  pressureFrame = 0;
  if (!pressureInView || reducedMotion.matches || document.hidden) return;
  const seconds = (time - pressureStart) / 1000;
  pressurePackets.forEach(({packet, route, length, index}) => {
    const progress = (seconds * (0.15 + index * 0.02) + index * 0.31) % 1;
    const point = route.getPointAtLength(length * progress);
    packet.setAttribute('cx', point.x);
    packet.setAttribute('cy', point.y);
  });
  pressureFrame = requestAnimationFrame(drawPressure);
}
function updatePressureMotion() {
  if (!pressureInView || reducedMotion.matches || document.hidden) {
    cancelAnimationFrame(pressureFrame);
    pressureFrame = 0;
    return;
  }
  if (!pressureFrame) pressureFrame = requestAnimationFrame(drawPressure);
}
new IntersectionObserver(entries => {
  pressureInView = entries[0]?.isIntersecting ?? false;
  if (pressureInView) {
    if (!pressureStart) pressureStart = performance.now();
    pressureSection.classList.add('is-visible');
  }
  updatePressureMotion();
}, {threshold: .18}).observe(pressureSection);
document.addEventListener('visibilitychange', updatePressureMotion);
reducedMotion.addEventListener('change', updatePressureMotion);
const heroVideo = document.getElementById('heroVideo');
const filmToggle = document.getElementById('filmToggle');
const filmStart = document.getElementById('filmStart');
const mobileFilm = matchMedia('(max-width: 750px)');
function playFilm() { heroVideo.play().catch(updateFilmButton); }
function updateFilm() {
  heroVideo.poster = mobileFilm.matches ? '/media/launchbill-hero-mobile-poster.jpg?v=4' : '/media/launchbill-hero-poster.jpg?v=4';
  if (reducedMotion.matches) {
    heroVideo.pause();
    heroVideo.removeAttribute('src');
    heroVideo.load();
    return;
  }
  const source = mobileFilm.matches ? '/media/launchbill-hero-mobile.mp4?v=4' : '/media/launchbill-hero.mp4?v=4';
  if (heroVideo.getAttribute('src') !== source) {
    heroVideo.src = source;
    heroVideo.load();
  }
  playFilm();
}
mobileFilm.addEventListener('change', updateFilm);
reducedMotion.addEventListener('change', updateFilm);
function updateFilmButton() {
  const paused = heroVideo.paused;
  filmToggle.innerHTML = paused ? 'Play film <span aria-hidden="true">▶</span>' : 'Pause film <span aria-hidden="true">Ⅱ</span>';
  filmToggle.setAttribute('aria-label', paused ? 'Play hero video' : 'Pause hero video');
  filmStart.hidden = !paused || reducedMotion.matches;
}
filmToggle.addEventListener('click', () => {
  if (heroVideo.paused) playFilm();
  else heroVideo.pause();
  updateFilmButton();
});
filmStart.addEventListener('click', playFilm);
heroVideo.addEventListener('play', updateFilmButton);
heroVideo.addEventListener('pause', updateFilmButton);
heroVideo.addEventListener('error', updateFilmButton);
updateFilm();
updateFilmButton();
let preset;
let series = [];
let width = 0;
let height = 0;
let drawStart = 0;
let playbackDuration = 4600;
let playbackProgress = 0;
let playbackActive = false;
let drawFrame = 0;
let pendingPlayback = false;
let pendingDuration = 4600;
let hasRun = false;
let hoverIndex = -1;
let requestNumber = 0;
let timer;
let visible = false;
let billVisible = false;
const modelFrame = document.querySelector('.model-frame');
const totalCost = document.getElementById('totalCost');
const flowVisitors = document.getElementById('flowVisitors');
const flowRequests = document.getElementById('flowRequests');
const flowAi = document.getElementById('flowAi');
const modelClock = document.getElementById('modelClock');
const playbackStateText = document.getElementById('playbackStateText');
const modelAnnouncement = document.getElementById('modelAnnouncement');
const replayModel = document.getElementById('replayModel');

if (!reducedMotion.matches) {
  document.documentElement.classList.add('motion-ready');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  }, {threshold: .12});
  document.querySelectorAll('.explain-intro, .closing h2, .closing-bottom').forEach(element => {
    element.setAttribute('data-reveal', '');
    revealObserver.observe(element);
  });
}

const storySteps = [...document.querySelectorAll('[data-story-step]')];
const storyCurrent = document.getElementById('storyCurrent');
let storyFrame = 0;
function updateStory() {
  storyFrame = 0;
  const focus = innerHeight * (innerWidth <= 750 ? .62 : .52);
  let current = 0;
  let nearest = Infinity;
  storySteps.forEach((step, index) => {
    const bounds = step.getBoundingClientRect();
    const distance = Math.abs(bounds.top + bounds.height / 2 - focus);
    if (distance < nearest) { nearest = distance; current = index; }
  });
  storySteps.forEach((step, index) => {
    step.classList.toggle('is-current', index === current);
    step.classList.toggle('is-past', index < current);
  });
  storyCurrent.textContent = String(current + 1).padStart(2, '0');
}
function queueStory() {
  if (!storyFrame) storyFrame = requestAnimationFrame(updateStory);
}
window.addEventListener('scroll', queueStory, {passive: true});
window.addEventListener('resize', queueStory);
queueStory();

function snapshotAt(progress) {
  if (!series.length) return {cost: 0, requests: 0, ai: 0};
  const scaled = Math.max(0, Math.min(1, progress)) * series.length;
  const completed = Math.floor(scaled);
  const before = completed > 0 ? series[completed - 1] : {cost: 0, requests: 0, ai: 0};
  const after = series[Math.min(completed, series.length - 1)];
  const fraction = scaled - completed;
  return {
    cost: before.cost + (after.cost - before.cost) * fraction,
    requests: before.requests + (after.requests - before.requests) * fraction,
    ai: before.ai + (after.ai - before.ai) * fraction
  };
}

function showReadout(progress) {
  const values = snapshotAt(progress);
  totalCost.textContent = '$' + values.cost.toFixed(2);
  flowRequests.textContent = number(Math.round(values.requests));
  flowAi.textContent = number(Math.round(values.ai));
  const minutes = Math.round(progress * 60);
  modelClock.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  modelFrame.style.setProperty('--playback-progress', progress.toFixed(4));
}

function finishPlayback(announce = true) {
  if (!series.length) return;
  playbackActive = false;
  pendingPlayback = false;
  playbackProgress = 1;
  modelFrame.classList.remove('is-playing');
  playbackStateText.textContent = 'MODEL COMPLETE';
  showReadout(1);
  if (announce) modelAnnouncement.textContent = `Modeled subtotal ${totalCost.textContent} for ${visitorOutput.textContent} visitors in one hour.`;
  queueDraw();
}

function startPlayback(duration = 4600) {
  if (!series.length) return;
  if (reducedMotion.matches) { finishPlayback(); return; }
  pendingPlayback = false;
  playbackActive = true;
  playbackProgress = 0;
  playbackDuration = duration;
  drawStart = performance.now();
  hoverIndex = -1;
  modelFrame.classList.add('is-playing');
  playbackStateText.textContent = 'MODELING LAUNCH';
  modelAnnouncement.textContent = '';
  showReadout(0);
  queueDraw();
}

function queueDraw() {
  if (!drawFrame) drawFrame = requestAnimationFrame(draw);
}

function draw(time) {
  drawFrame = 0;
  if (!visible || !width || !height) return;
  if (playbackActive) {
    playbackProgress = Math.min(1, Math.max(0, (time - drawStart) / playbackDuration));
    showReadout(playbackProgress);
    if (playbackProgress >= 1) finishPlayback();
  }
  ctx.clearRect(0, 0, width, height);
  const left = 30;
  const right = width - 30;
  const top = 34;
  const base = height - 34;
  const usable = base - top - 12;
  const span = right - left;

  ctx.strokeStyle = '#40534799';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = base - usable * i / 4;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }
  for (let i = 0; i <= 4; i++) {
    const x = left + span * i / 4;
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, base); ctx.stroke();
  }
  if (series.length) {
    const count = series.length;
    const reveal = pendingPlayback ? 0 : playbackProgress;
    const max = Math.max(...series.map(bucket => bucket.cost), .01);
    const yFor = cost => base - cost / max * usable;
    if (reveal > 0) {
      const complete = Math.floor(reveal * count);
      const points = [[left, base]];
      for (let i = 0; i < complete; i++) {
        points.push([left + (i + 1) / count * span, yFor(series[i].cost)]);
      }
      if (complete < count) points.push([left + reveal * span, yFor(snapshotAt(reveal).cost)]);

      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.lineTo(points[points.length - 1][0], base);
      ctx.closePath();
      const area = ctx.createLinearGradient(0, top, 0, base);
      area.addColorStop(0, 'rgba(230,126,86,.25)');
      area.addColorStop(1, 'rgba(230,126,86,.015)');
      ctx.fillStyle = area;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      ctx.strokeStyle = '#e78a66';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      const inspected = hoverIndex >= 0 && !playbackActive;
      const index = inspected ? hoverIndex : Math.min(count - 1, Math.max(0, Math.ceil(reveal * count) - 1));
      const cost = inspected ? series[index].cost : snapshotAt(reveal).cost;
      const x = inspected ? left + (index + 1) / count * span : left + reveal * span;
      const y = yFor(cost);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, base);
      ctx.strokeStyle = '#e78a6655'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#e78a66'; ctx.fill();
      ctx.strokeStyle = '#f1ebe2'; ctx.lineWidth = 2; ctx.stroke();
      const label = inspected ? `${Math.round((index + 1) * 60 / count)} MIN  $${cost.toFixed(2)}` : `$${cost.toFixed(2)}`;
      ctx.font = '600 12px Inter, Segoe UI, sans-serif';
      const labelWidth = ctx.measureText(label).width + 20;
      const labelX = Math.max(left, Math.min(right - labelWidth, x - labelWidth / 2));
      const labelY = Math.max(4, y - 43);
      ctx.fillStyle = '#eeeae0'; ctx.fillRect(labelX, labelY, labelWidth, 27);
      ctx.fillStyle = '#17221d'; ctx.textBaseline = 'middle'; ctx.fillText(label, labelX + 10, labelY + 14);
    }
  }
  if (playbackActive) queueDraw();
}
queueDraw();
new ResizeObserver(() => {
  const rect = canvas.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  queueDraw();
}).observe(canvas);
new IntersectionObserver(entries => {
  visible = entries[0]?.isIntersecting ?? false;
  if (visible && pendingPlayback) startPlayback(pendingDuration);
  if (!visible && playbackActive) finishPlayback(false);
  if (visible) queueDraw();
}, {threshold: .1}).observe(canvas);
new IntersectionObserver(entries => {
  billVisible = entries[0]?.isIntersecting ?? false;
  if (billVisible && pendingPlayback && !visible) finishPlayback();
}, {threshold: .1}).observe(document.querySelector('.bill-panel'));
canvas.addEventListener('pointermove', event => {
  if (playbackActive || !series.length) return;
  const x = event.clientX - canvas.getBoundingClientRect().left;
  hoverIndex = Math.min(series.length - 1, Math.max(0, Math.floor((x - 30) / Math.max(1, width - 60) * series.length)));
  queueDraw();
});
canvas.addEventListener('pointerleave', () => { hoverIndex = -1; queueDraw(); });
replayModel.addEventListener('click', () => startPlayback());
reducedMotion.addEventListener('change', event => { if (event.matches) finishPlayback(false); });

function updateRange() {
  const value = Number(slider.value);
  visitorOutput.textContent = number(value);
  slider.style.setProperty('--range-progress', `${(value - Number(slider.min)) / (Number(slider.max) - Number(slider.min)) * 100}%`);
  document.querySelectorAll('[data-visitors]').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.visitors) === value));
  });
}

async function runScenario() {
  if (!preset) return;
  const current = ++requestNumber;
  const request = structuredClone(preset);
  request.scenario.visitors.value = Number(slider.value);
  try {
    const response = await fetch('/v1/simulate', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(request)
    });
    if (!response.ok) throw new Error('Simulation unavailable');
    const run = await response.json();
    if (current !== requestNumber) return;
    series = run.timeline.series.filter((_, i) => i % 2 === 1).map(bucket => ({
      cost: Number(bucket.modeledSubtotal),
      requests: Number(bucket.usage.hostingRequests),
      ai: Number(bucket.usage.aiOperations)
    }));
    if (!series.length) throw new Error('Empty model timeline');
    flowVisitors.textContent = number(run.scenario.visitors.value);
    playbackActive = false;
    pendingPlayback = true;
    const isFirstRun = !hasRun;
    pendingDuration = isFirstRun ? 4600 : 2500;
    hasRun = true;
    modelFrame.classList.remove('is-playing');
    playbackStateText.textContent = 'READY TO MODEL';
    modelAnnouncement.textContent = '';
    showReadout(0);
    queueDraw();
    if (reducedMotion.matches || (!visible && (billVisible || !isFirstRun))) finishPlayback();
    else if (visible) startPlayback(pendingDuration);
  } catch {
    if (current === requestNumber) {
      playbackActive = false;
      pendingPlayback = false;
      modelFrame.classList.remove('is-playing');
      totalCost.textContent = 'Unavailable';
      playbackStateText.textContent = 'MODEL UNAVAILABLE';
      modelAnnouncement.textContent = 'The illustrative model is unavailable.';
    }
  }
}

slider.addEventListener('input', () => {
  updateRange();
  clearTimeout(timer);
  timer = setTimeout(runScenario, 130);
});
document.querySelectorAll('[data-visitors]').forEach(button => button.addEventListener('click', () => {
  slider.value = button.dataset.visitors;
  updateRange();
  clearTimeout(timer);
  runScenario();
}));
updateRange();
try {
  const response = await fetch('/v1/presets/ai-launch');
  if (!response.ok) throw new Error('Preset unavailable');
  preset = await response.json();
  document.getElementById('assumedActions').textContent = number(preset.scenario.actionsPerVisitor.value);
  document.getElementById('assumedCache').textContent = Math.round(preset.scenario.cacheHitRate.value * 100) + '%';
  document.getElementById('assumedRetry').textContent = Math.round(preset.scenario.retryRate.value * 100) + '%';
  runScenario();
} catch {
  document.getElementById('totalCost').textContent = 'Unavailable';
}

const siteFooter = document.querySelector('.site-footer');
const footerVisual = siteFooter.querySelector('.footer-visual');
const footerWordmark = siteFooter.querySelector('.footer-wordmark');
const footerWord = footerWordmark.textContent.trim();
footerWordmark.replaceChildren(...[...footerWord].map((character, index) => {
  const frame = document.createElement('span');
  const glyph = document.createElement('span');
  frame.className = 'footer-glyph-frame';
  glyph.className = 'footer-glyph';
  frame.style.setProperty('--footer-delay', `${.22 + index * .055}s`);
  frame.setAttribute('aria-hidden', 'true');
  glyph.textContent = character;
  frame.append(glyph);
  return frame;
}));

const footerFields = [...siteFooter.querySelectorAll('.footer-field canvas')].map((canvas, index) => ({
  canvas,
  context: canvas.getContext('2d'),
  index,
  width: 0,
  height: 0,
  cells: []
}));
const footerPointer = {x: -1000, y: -1000};
let footerInView = false;
let footerFrame = 0;
let footerLastDraw = 0;
let footerSequenceStart = 0;
let footerStage = -1;
const footerNoise = (x, y, seed = 0) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + seed * 79.3) * 43758.5453;
  return value - Math.floor(value);
};
const footerCurve = (index, x) => index === 0
  ? .73 - .48 * Math.exp(-Math.pow((x - .68) / .16, 2)) - .025 * Math.sin(x * 8)
  : .73 - .48 * x * x * (3 - 2 * x) + .01 * Math.sin(x * 10);

function buildFooterField(field) {
  if (!field.context) return;
  const bounds = field.canvas.getBoundingClientRect();
  field.width = Math.max(1, bounds.width);
  field.height = Math.max(1, bounds.height);
  const ratio = Math.min(devicePixelRatio || 1, 2);
  field.canvas.width = Math.round(field.width * ratio);
  field.canvas.height = Math.round(field.height * ratio);
  field.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const cellSize = Math.max(13, Math.min(17, field.width / 39));
  const columns = Math.floor(field.width / cellSize);
  const rows = Math.floor(field.height / cellSize);
  field.cells = [];
  for (let column = 1; column < columns; column++) {
    for (let row = 1; row < rows; row++) {
      const nx = column / columns;
      const ny = row / rows;
      const line = footerCurve(field.index, nx);
      const distance = Math.abs(ny - line);
      const underCurve = ny > line && ny < .84;
      const depth = underCurve ? (ny - line) / Math.max(.01, .84 - line) : 1;
      const chance = distance < .052 ? .98 : underCurve ? .21 + .47 * (1 - depth) : 0;
      const grain = footerNoise(column, row, field.index);
      if (grain > chance) continue;
      field.cells.push({
        x: column * cellSize,
        y: row * cellSize,
        nx,
        nearLine: distance < .07,
        glyph: grain > .82 ? '+' : grain > .52 ? ':' : '·',
        opacity: distance < .07 ? .9 : .33 + (1 - depth) * .36
      });
    }
  }
  field.context.font = `${Math.round(cellSize * .82)}px Consolas, monospace`;
  field.context.textAlign = 'center';
  field.context.textBaseline = 'middle';
}

function drawFooterField(field, time, sceneProgress) {
  if (!field.context) return;
  const {context, width, height} = field;
  const reveal = Math.max(0, Math.min(1, field.index === 0 ? sceneProgress / .53 : (sceneProgress - .42) / .58));
  context.clearRect(0, 0, width, height);
  context.beginPath();
  for (let x = 0; x <= width * reveal; x += 3) {
    const y = footerCurve(field.index, x / width) * height;
    if (x === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.strokeStyle = field.index === 0 ? '#d8805a80' : '#a8c5a980';
  context.lineWidth = 1.3;
  context.stroke();
  const bounds = field.canvas.getBoundingClientRect();
  const phase = (time / 7000) % 1;
  for (const cell of field.cells) {
    const pointerDistance = Math.hypot(footerPointer.x - bounds.left - cell.x, footerPointer.y - bounds.top - cell.y);
    const hovered = pointerDistance < 72;
    const progress = field.index === 0 ? cell.nx * .5 : .5 + cell.nx * .5;
    const traveling = cell.nearLine && (Math.abs(progress - phase) < .026 || Math.abs(cell.nx - reveal) < .045);
    const arrival = Math.max(0, Math.min(1, (reveal - cell.nx + .07) / .12));
    if (hovered) {
      context.globalAlpha = .9;
      context.fillStyle = '#ee7852';
      context.fillRect(cell.x - 6, cell.y - 7, 12, 14);
      context.fillStyle = '#0b100e';
      context.fillText(cell.glyph, cell.x, cell.y + 1);
    } else {
      context.globalAlpha = traveling ? 1 : cell.opacity * (.08 + .92 * arrival);
      context.fillStyle = traveling ? '#ff9d78' : field.index === 0 ? '#eb916e' : '#b7d3b9';
      context.fillText(cell.glyph, cell.x, cell.y + 1);
    }
  }
  if (reveal > .015 && reveal < .995) {
    const headX = width * reveal;
    const headY = footerCurve(field.index, reveal) * height;
    context.globalAlpha = .95;
    context.fillStyle = field.index === 0 ? '#ff9d78' : '#d2e9cf';
    context.shadowColor = field.index === 0 ? '#ff7048' : '#a8d4ae';
    context.shadowBlur = 24;
    context.beginPath();
    context.arc(headX, headY, 3.8, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.globalAlpha = .28;
    context.beginPath();
    context.arc(headX, headY, 12, 0, Math.PI * 2);
    context.strokeStyle = field.index === 0 ? '#ff9d78' : '#d2e9cf';
    context.lineWidth = 1;
    context.stroke();
  }
  if (field.index === 0 && sceneProgress > .28 && sceneProgress < .63) {
    const ringProgress = (sceneProgress - .28) / .35;
    context.globalAlpha = (1 - ringProgress) * .48;
    context.beginPath();
    context.arc(width * .68, footerCurve(0, .68) * height, 9 + ringProgress * 58, 0, Math.PI * 2);
    context.strokeStyle = '#ff9d78';
    context.lineWidth = 1;
    context.stroke();
  }
  context.globalAlpha = 1;
}

function drawFooter(time) {
  const progress = reducedMotion.matches || !footerSequenceStart ? 1 : Math.max(0, Math.min(1, (time - footerSequenceStart) / 4700));
  const stage = progress < .47 ? 0 : progress < .83 ? 1 : 2;
  if (stage !== footerStage) {
    footerStage = stage;
    siteFooter.classList.toggle('footer-impact', stage === 2 && !reducedMotion.matches);
  }
  footerFields.forEach(field => drawFooterField(field, time, progress));
}
function animateFooter(time) {
  footerFrame = 0;
  if (!footerInView || reducedMotion.matches || document.hidden) return;
  if (time - footerLastDraw > 35) {
    drawFooter(time);
    footerLastDraw = time;
  }
  footerFrame = requestAnimationFrame(animateFooter);
}
function updateFooterMotion() {
  siteFooter.classList.toggle('footer-ready', !reducedMotion.matches);
  if (footerInView && !reducedMotion.matches && !document.hidden) {
    if (!footerFrame) footerFrame = requestAnimationFrame(animateFooter);
  } else {
    cancelAnimationFrame(footerFrame);
    footerFrame = 0;
    drawFooter(0);
  }
}
new ResizeObserver(() => {
  footerFields.forEach(buildFooterField);
  drawFooter(0);
}).observe(footerVisual);
function updateFooterVisibility() {
  const bounds = siteFooter.getBoundingClientRect();
  const next = bounds.top < innerHeight * .9 && bounds.bottom > innerHeight * .05;
  siteHeader.classList.toggle('footer-on-screen', bounds.top < 100 && bounds.bottom > 0);
  if (next === footerInView) return;
  footerInView = next;
  if (next) {
    footerSequenceStart = performance.now();
    footerStage = -1;
  }
  siteFooter.classList.toggle('is-visible', next);
  updateFooterMotion();
}
window.addEventListener('scroll', updateFooterVisibility, {passive: true});
window.addEventListener('resize', updateFooterVisibility);
siteFooter.addEventListener('pointermove', event => {
  if (reducedMotion.matches || event.pointerType === 'touch') return;
  footerPointer.x = event.clientX;
  footerPointer.y = event.clientY;
  const bounds = siteFooter.getBoundingClientRect();
  const horizontal = (event.clientX - bounds.left) / bounds.width - .5;
  const vertical = (event.clientY - bounds.top) / bounds.height - .5;
  siteFooter.style.setProperty('--footer-left-x', `${horizontal * 18}px`);
  siteFooter.style.setProperty('--footer-right-x', `${horizontal * -18}px`);
  siteFooter.style.setProperty('--footer-field-y', `${vertical * 12}px`);
  if (footerInView) drawFooter(performance.now());
});
siteFooter.addEventListener('pointerleave', () => {
  footerPointer.x = -1000;
  footerPointer.y = -1000;
  siteFooter.style.setProperty('--footer-left-x', '0px');
  siteFooter.style.setProperty('--footer-right-x', '0px');
  siteFooter.style.setProperty('--footer-field-y', '0px');
});
document.addEventListener('visibilitychange', updateFooterMotion);
reducedMotion.addEventListener('change', updateFooterMotion);
updateFooterMotion();
updateFooterVisibility();

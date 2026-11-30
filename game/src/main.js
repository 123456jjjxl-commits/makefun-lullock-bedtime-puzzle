// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// session moves through four screens: title, play, breathing and good night — never a score,
// never a timer, never a fail state.
//
// ?seed=N fixes the sky. ?shot=start|play|dimmed|breathing (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { SEED } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ALL_SETTLED, EVENT_BREATH_DONE, EVENT_RING_LOCKED, PHASE_BREATHING, PHASE_GOODNIGHT, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { ACTION_BEGIN, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const STEP = 1 / 60;
/** The pause after the last ring settles, while its chime rings out, before the breathing cue. */
const SETTLE_PAUSE_SECONDS = 2.5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : SEED;

const canvas = document.getElementById('scene');
const status = document.getElementById('status');
const titleEl = document.getElementById('title');
const hintEl = document.getElementById('hint');
const breathEl = document.getElementById('breath');
const breathWord = document.getElementById('breathWord');
const breathCount = document.getElementById('breathCount');
const goodnightEl = document.getElementById('goodnight');
const againBtn = document.getElementById('againBtn');
const soundBtn = document.getElementById('soundBtn');

// The seed fixes the sky; the world itself is built from the fixed tuning in config.js.
void createRandom(seed);
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();
let settleTimer = -1;
let lastBreathPhase = '';

function setStatus(text) {
  status.textContent = text;
}

function showTitle() {
  titleEl.classList.remove('faded');
  hintEl.classList.remove('faded');
  hintEl.innerHTML = 'Drag a ring slowly, and let the stars find their places.<br>There is nothing to win here &mdash; only the quiet.';
  breathEl.style.opacity = '0';
  goodnightEl.style.opacity = '0';
}

function showHintForLocked(count) {
  const lines = [
    'One ring has settled. The room grows a little darker, a little quieter.',
    'Two rings settled. Almost there — let the last one find its place.',
    'Every ring has settled. Stay a moment&hellip; the night is ready to breathe with you.',
  ];
  hintEl.innerHTML = lines[Math.min(count - 1, lines.length - 1)];
  setStatus(lines[Math.min(count - 1, lines.length - 1)].replace(/&hellip;/g, '...'));
}

function showBreathing() {
  titleEl.classList.add('faded');
  hintEl.classList.add('faded');
  breathEl.style.opacity = '1';
  goodnightEl.style.opacity = '0';
}

function showGoodnight() {
  breathEl.style.opacity = '0';
  goodnightEl.style.opacity = '1';
  setStatus('Good night. The moon will keep your place until tomorrow.');
}

function updateBreathText() {
  const state = world.state;
  if (state.breathPhase === lastBreathPhase) return;
  lastBreathPhase = state.breathPhase;
  if (state.breathPhase === 'in') breathWord.textContent = 'breathe in…';
  else if (state.breathPhase === 'hold-in') breathWord.textContent = 'hold…';
  else if (state.breathPhase === 'out') breathWord.textContent = 'breathe out…';
  else if (state.breathPhase === 'hold-out') breathWord.textContent = 'rest…';
  breathCount.textContent = `breath ${Math.min(state.breathRound, 3)} of 3`;
}

function beginSession() {
  audio.start();
  world.begin();
  titleEl.classList.add('faded');
  hintEl.innerHTML = 'Drag a ring slowly, and let the stars find their places.<br>Keys 1&ndash;3 pick a ring; arrow keys turn it.';
  setStatus('The puzzle has begun. Drag a ring slowly.');
}

world.on(EVENT_RING_LOCKED, ({ name }) => {
  audio.chime();
  const count = world.lockedCount();
  showHintForLocked(count);
  setStatus(`${name} settled. ${count} of 3 rings settled.`);
});

world.on(EVENT_ALL_SETTLED, () => {
  settleTimer = SETTLE_PAUSE_SECONDS;
});

world.on(EVENT_BREATH_DONE, () => {
  showGoodnight();
});

soundBtn.addEventListener('click', () => {
  const muted = audio.setMuted(!audio.isMuted());
  soundBtn.textContent = muted ? 'sound: off' : 'sound: on';
  if (!muted) audio.start();
});

againBtn.addEventListener('click', () => {
  world.reset();
  settleTimer = -1;
  lastBreathPhase = '';
  showTitle();
  titleEl.classList.add('faded');
  hintEl.classList.remove('faded');
  hintEl.innerHTML = 'Drag a ring slowly, and let the stars find their places.<br>Keys 1&ndash;3 pick a ring; arrow keys turn it.';
  setStatus('A new quiet night begins.');
});

function runShot(name) {
  const scene = stageShot(name, world);
  renderer.resize();
  // Screenshots must be deterministic: CSS fades do not advance reliably under a
  // screenshot tool's virtual clock, so staged scenes switch instantly, not over 1.2 s.
  for (const el of [titleEl, hintEl, breathEl, goodnightEl]) el.style.transition = 'none';
  if (scene.screen === PHASE_BREATHING) {
    showBreathing();
    breathWord.textContent = 'breathe in…';
    breathCount.textContent = 'breath 1 of 3';
  }
  if (scene.screen === PHASE_PLAY) {
    titleEl.classList.add('faded');
    if (name === 'play') {
      hintEl.innerHTML = 'One ring has settled. The room grows a little darker, a little quieter.';
    } else if (name === 'dimmed') {
      hintEl.innerHTML = 'Every ring has settled. Stay a moment&hellip; the night is ready to breathe with you.';
    }
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, world, 1.6);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, {
    ringRadii: () => renderer.ringRadii(),
    onAction: (action) => {
      if (action === ACTION_BEGIN) beginSession();
    },
  });
  void input;
  showTitle();

  function resize() {
    renderer.resize();
  }
  window.addEventListener('resize', resize);
  resize();

  let accumulator = 0;
  let last = performance.now();
  let lastVolumeLevel = 1;

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      world.update(STEP);
      accumulator -= STEP;
      // The pause after the last ring settles, before the breathing cue begins.
      if (settleTimer > 0) {
        settleTimer -= STEP;
        if (settleTimer <= 0) {
          settleTimer = -1;
          world.startBreathing();
          showBreathing();
          setStatus('Breathe in… breathe out…');
        }
      }
    }
    // The room quiets as it dims: volume follows the dimming, and fades to a whisper
    // during the breathing cue.
    const state = world.state;
    let level = 1 - world.dim() * 0.8;
    if (state.phase === PHASE_BREATHING) level = 0.22 + world.breathOpenness() * 0.08;
    if (state.phase === PHASE_GOODNIGHT) level = 0.12;
    if (Math.abs(level - lastVolumeLevel) > 0.01) {
      audio.setVolume(level);
      lastVolumeLevel = level;
    }
    if (state.phase === PHASE_BREATHING) updateBreathText();
    renderer.draw(state, world, now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

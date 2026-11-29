// Tumbleworks — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between three screens: title, play and paused.
//
// ?seed=N fixes the random pattern. ?shot=start|build|collapse|flight (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, GRAVITIES, PRESETS, STEP, TOOLS } from './config.js';
import { createRandom, createWorld, buildDemo, bodyAt, detonate, eraseAt, resetWorld, stampPreset, step, tallestHeightM, useTool, wakeAt } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const DRAG_STIFFNESS = 30;
const DRAG_DAMPING = 8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

const hud = {
  bodies: document.getElementById('stat-bodies'),
  height: document.getElementById('stat-height'),
  best: document.getElementById('stat-best'),
  blasts: document.getElementById('stat-blasts'),
  challenge: document.getElementById('challenge'),
};

let tool = 'grab';
let armedPreset = null;
let screen = 'title';
let best = readBest();
let drag = null;
let windArrow = null;
let muted = false;
let audio = null;
let lastThud = 0;

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best height then lasts this visit only.
  }
}

function ensureAudio() {
  if (audio === null) {
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audio = false;
    }
  }
  if (audio && audio.state === 'suspended') audio.resume();
  return audio || null;
}

function thud(strength) {
  if (muted) return;
  const now = performance.now();
  if (now - lastThud < 90 || strength < 220) return;
  lastThud = now;
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = Math.max(50, 220 - strength * 0.12);
  gain.gain.setValueAtTime(Math.min(0.25, strength / 2400), ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
}

function boomSound() {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const length = Math.floor(ctx.sampleRate * 0.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.4, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

function selectTool(id) {
  tool = id;
  armedPreset = null;
  document.querySelectorAll('[data-tool]').forEach((button) => {
    button.classList.toggle('active', button.dataset.tool === id);
  });
  document.querySelectorAll('[data-preset]').forEach((button) => button.classList.remove('active'));
  updateHint();
}

function armPreset(id) {
  armedPreset = id;
  document.querySelectorAll('[data-preset]').forEach((button) => {
    button.classList.toggle('active', button.dataset.preset === id);
  });
  updateHint();
}

function updateHint() {
  const hint = document.getElementById('hint');
  if (armedPreset) {
    const preset = PRESETS.find((p) => p.id === armedPreset);
    hint.textContent = `Click the scene to stamp a ${preset.label} — or pick a tool.`;
  } else {
    const found = TOOLS.find((t) => t.id === tool);
    hint.textContent = `${found.label}: ${found.hint}. Keys 1–0 switch tools.`;
  }
}

function setGravity(name) {
  world.gravity = GRAVITIES[name].value;
  world.gravityName = name;
  document.querySelectorAll('[data-gravity]').forEach((button) => {
    button.classList.toggle('active', button.dataset.gravity === name);
  });
}

function updateHud() {
  hud.bodies.textContent = String(world.bodies.length);
  const height = tallestHeightM(world);
  hud.height.textContent = `${height.toFixed(1)} m`;
  hud.best.textContent = `${Math.max(best, height).toFixed(1)} m`;
  hud.blasts.textContent = String(world.blasts);
  hud.challenge.textContent = world.skyReached
    ? '★ Sky line reached!'
    : `Reach the sky line: ${height.toFixed(1)} / 5.5 m`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    updateHud();
    renderer.draw(world, scene.screen, null, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  buildDemo(world);
  const input = createInput(canvas, {
    onPress(x, y) {
      ensureAudio();
      if (screen === 'title') {
        screen = 'play';
        announce('Playing. Build something, then knock it down.');
        return;
      }
      if (screen === 'paused') return;
      if (armedPreset) {
        stampPreset(world, armedPreset, Math.max(140, Math.min(1140, x)));
        armedPreset = null;
        document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
        updateHint();
        return;
      }
      if (tool === 'grab') {
        const body = bodyAt(world, x, y);
        if (body) {
          wakeAt(world, x, y);
          drag = { body, x, y, offsetX: body.x - x, offsetY: body.y - y };
        }
      } else if (tool === 'bomb') {
        detonateAt(x, y);
      } else if (tool === 'wind') {
        windArrow = { x1: x, y1: y, x2: x, y2: y, active: false };
      } else if (tool === 'erase') {
        eraseAt(world, x, y);
      } else {
        useTool(world, tool, x, y);
      }
    },
    onMove(x, y) {
      if (drag) {
        drag.x = x;
        drag.y = y;
      }
      if (windArrow) {
        windArrow.x2 = x;
        windArrow.y2 = y;
        windArrow.active = true;
      }
    },
    onRelease(x, y, flick) {
      if (drag) {
        const body = drag.body;
        const speed = Math.hypot(flick.x, flick.y);
        if (speed > 120) {
          const cap = Math.min(speed, 1300);
          body.vx = (flick.x / speed) * cap;
          body.vy = (flick.y / speed) * cap;
          body.asleep = false;
          body.sleepTimer = 0;
        }
        drag = null;
      }
      if (windArrow) {
        const dx = windArrow.x2 - windArrow.x1;
        const dy = windArrow.y2 - windArrow.y1;
        if (Math.abs(dx) > 20) {
          world.windGust = Math.max(-900, Math.min(900, dx * 6));
        }
        windArrow = null;
      }
    },
    onKey(key) {
      const found = TOOLS.find((t) => t.key === key);
      if (found) {
        selectTool(found.id);
        return;
      }
      const preset = PRESETS.find((p) => p.key.toLowerCase() === key);
      if (preset) armPreset(preset.id);
    },
  });

  function detonateAt(x, y) {
    detonate(world, x, y);
    boomSound();
  }

  let accumulator = 0;
  let last = performance.now();
  let hudTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = 'play';
    announce('Playing. Build something, then knock it down.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === 'title')) startGame();
    else if (actions & ACTION_PAUSE && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = 'play';
      announce('Playing.');
    }
  }

  function stepFrame() {
    // The drag spring pulls the grabbed body toward the pointer.
    if (drag && screen === 'play') {
      const body = drag.body;
      const tx = drag.x + drag.offsetX;
      const ty = drag.y + drag.offsetY;
      body.vx += ((tx - body.x) * DRAG_STIFFNESS - body.vx * DRAG_DAMPING) * STEP;
      body.vy += ((ty - body.y) * DRAG_STIFFNESS - body.vy * DRAG_DAMPING) * STEP;
      body.asleep = false;
      body.sleepTimer = 0;
    }
    const hardest = step(world, STEP, 0);
    if (hardest > 0) thud(hardest);
    const height = tallestHeightM(world);
    if (height > best) {
      best = height;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'play') {
      while (accumulator >= STEP) {
        stepFrame();
        accumulator -= STEP;
      }
    } else if (screen === 'title') {
      while (accumulator >= STEP) {
        step(world, STEP, 0);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    hudTimer += 1;
    if (hudTimer % 6 === 0) updateHud();
    renderer.draw(world, screen, drag, windArrow);
  }

  // Toolbar wiring.
  document.querySelectorAll('[data-tool]').forEach((button) => {
    button.addEventListener('click', () => selectTool(button.dataset.tool));
  });
  document.querySelectorAll('[data-preset]').forEach((button) => {
    button.addEventListener('click', () => armPreset(button.dataset.preset));
  });
  document.querySelectorAll('[data-gravity]').forEach((button) => {
    button.addEventListener('click', () => setGravity(button.dataset.gravity));
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    if (screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (screen === 'paused') {
      screen = 'play';
      announce('Playing.');
    }
  });
  document.getElementById('btn-clear').addEventListener('click', () => {
    resetWorld(world, false);
    announce('Cleared. An empty field, ready to build.');
  });
  document.getElementById('btn-demo').addEventListener('click', () => {
    resetWorld(world, true);
    announce('Demo scene rebuilt.');
  });
  document.getElementById('btn-mute').addEventListener('click', (event) => {
    muted = !muted;
    event.currentTarget.textContent = muted ? '🔇 Muted' : '🔊 Sound';
  });

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  selectTool('grab');
  setGravity('earth');
  updateHud();
  announce('Tumbleworks. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

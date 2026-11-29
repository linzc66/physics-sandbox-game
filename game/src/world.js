// Tumbleworks — the world: bodies, spawning, presets, particles and the
// sky-line challenge. The physics engine owns motion; this owns the game.

import { BLAST, FIELD, GRAVITIES, MATERIALS, SKY_LINE_Y, STEP } from './config.js';
import { createBody, explode, stepWorld, wakeNear } from './physics.js';

/** Deterministic random for staged scenes (mulberry32). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(random) {
  const world = {
    bodies: [],
    particles: [],
    floaters: [],
    gravity: GRAVITIES.earth.value,
    gravityName: 'earth',
    wind: 0,
    windGust: 0,
    shake: 0,
    paused: false,
    time: 0,
    placed: 0,
    blasts: 0,
    bestHeightM: 0,
    skyReached: false,
    skyHoldTime: 0,
    banner: null,
    bannerTimer: 0,
    clouds: [],
    random,
  };
  for (let i = 0; i < 5; i += 1) {
    world.clouds.push({
      x: random() * FIELD.width,
      y: 40 + random() * 120,
      scale: 0.6 + random() * 0.9,
      speed: 4 + random() * 8,
    });
  }
  return world;
}

function addBody(world, body) {
  world.bodies.push(body);
  world.placed += 1;
  return body;
}

function spawnCircle(world, x, y, r, materialName, opts = {}) {
  const mat = MATERIALS[materialName];
  return addBody(world, createBody('circle', {
    x, y, r,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    material: materialName,
    color: opts.color ?? mat.fill,
    edge: mat.edge,
  }));
}

function spawnBox(world, x, y, w, h, materialName, angle = 0) {
  const mat = MATERIALS[materialName];
  return addBody(world, createBody('box', {
    x, y, w, h, angle,
    density: mat.density,
    restitution: mat.restitution,
    friction: mat.friction,
    material: materialName,
    color: mat.fill,
    edge: mat.edge,
  }));
}

/** The opening scene: a small tower, a bridge and a few loose balls. */
export function buildDemo(world) {
  // A wooden tower on the left. Levels are 64 px apart: a 48 px box plus a
  // 16 px plank, so every part rests exactly on the one below it.
  const tx = 300;
  for (let level = 0; level < 4; level += 1) {
    const y = FIELD.groundY - 24 - level * 64;
    spawnBox(world, tx - 30, y, 56, 48, level % 2 === 0 ? 'wood' : 'stone');
    spawnBox(world, tx + 30, y, 56, 48, level % 2 === 0 ? 'wood' : 'stone');
    spawnBox(world, tx, y - 32, 130, 16, 'wood', 0);
  }
  spawnCircle(world, tx, FIELD.groundY - 24 - 4 * 64 - 22, 22, 'rubber');
  // A plank bridge on two stone pillars, right side: one long deck beam
  // resting on both pillar tops.
  spawnBox(world, 880, FIELD.groundY - 60, 60, 120, 'stone');
  spawnBox(world, 1130, FIELD.groundY - 60, 60, 120, 'stone');
  spawnBox(world, 1005, FIELD.groundY - 128, 300, 14, 'wood');
  spawnCircle(world, 930, FIELD.groundY - 180, 20, 'rubber');
  spawnCircle(world, 1080, FIELD.groundY - 220, 16, 'glass');
  spawnBox(world, 640, FIELD.groundY - 24, 48, 48, 'steel');
  spawnCircle(world, 700, FIELD.groundY - 20, 20, 'wood');
}

/** Stamp a preset structure at (cx, ground). */
export function stampPreset(world, preset, cx) {
  const gy = FIELD.groundY;
  if (preset === 'tower') {
    // Four levels: a fifth level is a slow topple — the solver's residual
    // torque accumulates and the top walks off within ~10 s. Four levels
    // settle and fall asleep.
    for (let level = 0; level < 4; level += 1) {
      const y = gy - 24 - level * 64;
      spawnBox(world, cx - 30, y, 56, 48, 'wood');
      spawnBox(world, cx + 30, y, 56, 48, 'wood');
      spawnBox(world, cx, y - 32, 124, 16, 'wood');
    }
    spawnCircle(world, cx, gy - 24 - 4 * 64 - 20, 20, 'rubber');
  } else if (preset === 'bridge') {
    spawnBox(world, cx - 130, gy - 60, 60, 120, 'stone');
    spawnBox(world, cx + 130, gy - 60, 60, 120, 'stone');
    // One long deck beam resting on both pillar tops. Separate planks
    // cannot work here: side-by-side planks at the same height only push
    // each other sideways, so the middle ones fall through the gap.
    spawnBox(world, cx, gy - 128, 300, 14, 'wood');
    spawnCircle(world, cx - 90, gy - 170, 18, 'rubber');
  } else if (preset === 'dominoes') {
    for (let i = 0; i < 9; i += 1) {
      spawnBox(world, cx - 200 + i * 50, gy - 40, 14, 80, 'wood');
    }
    spawnCircle(world, cx - 260, gy - 20, 18, 'steel');
  } else if (preset === 'cart') {
    // Wheels sit on the ground; the chassis rests exactly on the wheel tops.
    spawnBox(world, cx, gy - 60, 130, 16, 'wood');
    spawnBox(world, cx, gy - 90, 60, 44, 'glass');
    spawnCircle(world, cx - 45, gy - 26, 26, 'rubber');
    spawnCircle(world, cx + 45, gy - 26, 26, 'rubber');
  }
}

/** Drop one tool's part at (x, y). Returns the body, or null for actions. */
export function useTool(world, tool, x, y) {
  if (tool === 'ball') return spawnCircle(world, x, y, 20 + world.random() * 8, 'wood');
  if (tool === 'box') return spawnBox(world, x, y, 48, 48, 'wood');
  if (tool === 'plank') return spawnBox(world, x, y, 120, 16, 'wood', (world.random() - 0.5) * 0.2);
  if (tool === 'wheel') return spawnCircle(world, x, y, 26, 'rubber');
  if (tool === 'bouncy') return spawnCircle(world, x, y, 18, 'rubber');
  if (tool === 'heavy') return spawnBox(world, x, y, 56, 56, 'steel');
  if (tool === 'bomb') {
    detonate(world, x, y);
    return null;
  }
  return null;
}

/** Erase the topmost body under (x, y). */
export function eraseAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (body.kind === 'circle') {
      const dx = body.x - x;
      const dy = body.y - y;
      if (dx * dx + dy * dy <= body.r * body.r) {
        world.bodies.splice(i, 1);
        burst(world, x, y, '#c9d2dd', 10, 120);
        return true;
      }
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = x - body.x;
      const dy = y - body.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= body.w / 2 && Math.abs(ly) <= body.h / 2) {
        world.bodies.splice(i, 1);
        burst(world, x, y, '#c9d2dd', 10, 120);
        return true;
      }
    }
  }
  return false;
}

/** A bomb goes off: shove, flash, debris and a shake. */
export function detonate(world, x, y) {
  explode(world.bodies, x, y, BLAST.radius, BLAST.impulse);
  world.blasts += 1;
  world.shake = 14;
  burst(world, x, y, '#ff9d2e', 26, 420);
  burst(world, x, y, '#ff5a2e', 18, 320);
  burst(world, x, y, '#5a5f66', 14, 200);
  world.floaters.push({ x, y: y - 30, text: 'BOOM!', life: 1, color: '#ff5a2e' });
}

/** A burst of particles. */
export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.3 + world.random() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - speed * 0.3,
      life: 0.5 + world.random() * 0.6,
      maxLife: 1,
      size: 2 + world.random() * 4,
      color,
    });
  }
  if (world.particles.length > 600) world.particles.splice(0, world.particles.length - 600);
}

function showBanner(world, text) {
  world.banner = text;
  world.bannerTimer = 3;
}

export function resetWorld(world, demo) {
  world.bodies = [];
  world.particles = [];
  world.floaters = [];
  world.placed = 0;
  world.blasts = 0;
  world.skyReached = false;
  world.skyHoldTime = 0;
  world.banner = null;
  world.shake = 0;
  if (demo) buildDemo(world);
}

/** Tallest point of any body, in metres (100 px = 1 m). */
export function tallestHeightM(world) {
  let top = FIELD.groundY;
  for (const body of world.bodies) {
    const b = body.kind === 'circle'
      ? body.y - body.r
      : body.y - (Math.abs(Math.sin(body.angle)) * body.w + Math.abs(Math.cos(body.angle)) * body.h) / 2;
    if (b < top) top = b;
  }
  return Math.max(0, (FIELD.groundY - top) / 100);
}

/**
 * Advance the world one fixed step (or hold it when paused).
 * Returns the hardest impact speed, for sound.
 */
export function step(world, dt, wind) {
  world.time += dt;
  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > FIELD.width + 120) cloud.x = -120;
  }
  if (world.bannerTimer > 0) {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) world.banner = null;
  }
  // Particles and floaters always move, even when paused.
  for (const p of world.particles) {
    p.vy += 900 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0 && p.y < FIELD.height + 20);
  for (const f of world.floaters) {
    f.y -= 40 * dt;
    f.life -= dt * 0.8;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 40 * dt);
  if (world.paused) return 0;

  const hardest = stepWorld(world.bodies, dt, world.gravity, wind + world.windGust);
  if (world.windGust !== 0) world.windGust *= 0.94;

  // Sky-line challenge: any part held above the line for a second wins.
  const height = tallestHeightM(world);
  if (height > world.bestHeightM) world.bestHeightM = height;
  const skyHeightM = (FIELD.groundY - SKY_LINE_Y) / 100;
  if (height >= skyHeightM && !world.skyReached) {
    world.skyHoldTime += dt;
    if (world.skyHoldTime >= 1) {
      world.skyReached = true;
      showBanner(world, 'Sky line reached! Your tower touches the clouds.');
      burst(world, FIELD.width / 2, SKY_LINE_Y, '#ffd94d', 60, 380);
      burst(world, FIELD.width / 2, SKY_LINE_Y, '#7dd8ff', 40, 300);
    }
  } else if (height < skyHeightM) {
    world.skyHoldTime = 0;
  }
  return hardest;
}

/** Find the topmost body under a point, for grabbing. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (body.kind === 'circle') {
      const dx = body.x - x;
      const dy = body.y - y;
      if (dx * dx + dy * dy <= (body.r + 6) * (body.r + 6)) return body;
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = x - body.x;
      const dy = y - body.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= body.w / 2 + 6 && Math.abs(ly) <= body.h / 2 + 6) return body;
    }
  }
  return null;
}

/** Wake bodies near a point (grab, blast). */
export function wakeAt(world, x, y) {
  wakeNear(world.bodies, x, y, 160);
}

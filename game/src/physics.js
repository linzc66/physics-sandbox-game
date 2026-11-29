// Tumbleworks — a small 2D rigid-body engine: circles and rotated boxes.
// Fixed-step, sequential impulses, three solver passes. Written from scratch
// for this game; no library is used.

import { FIELD, REST_SPEED, SOLVER_ITERATIONS } from './config.js';

/**
 * How close two bodies may be and still count as touching. Parts spawned
 * exactly at rest touch with zero overlap; without this slop their contact
 * would only form once gravity had pulled them apart into a fall, and a
 * stack would settle level by level with a thud instead of standing still.
 */
const CONTACT_SLOP = 0.5;

let nextId = 1;

/** Make a body. Circles carry r; boxes carry w and h and an angle. */
export function createBody(kind, opts) {
  const body = {
    id: nextId,
    kind,
    x: opts.x, y: opts.y,
    vx: 0, vy: 0,
    angle: opts.angle ?? 0, angVel: 0,
    restitution: opts.restitution,
    friction: opts.friction,
    material: opts.material,
    color: opts.color,
    edge: opts.edge,
    static: false,
    asleep: false,
    sleepTimer: 0,
  };
  nextId += 1;
  if (kind === 'circle') {
    body.r = opts.r;
    const area = Math.PI * opts.r * opts.r;
    body.mass = area * opts.density;
    body.inertia = 0.5 * body.mass * opts.r * opts.r;
  } else {
    body.w = opts.w; body.h = opts.h;
    body.mass = opts.w * opts.h * opts.density;
    body.inertia = (body.mass * (opts.w * opts.w + opts.h * opts.h)) / 12;
  }
  body.invMass = 1 / body.mass;
  body.invInertia = 1 / body.inertia;
  return body;
}

export function bodyBounds(body) {
  if (body.kind === 'circle') {
    return { minX: body.x - body.r, maxX: body.x + body.r, minY: body.y - body.r, maxY: body.y + body.r };
  }
  const c = Math.abs(Math.cos(body.angle));
  const s = Math.abs(Math.sin(body.angle));
  const hw = (body.w * c + body.h * s) / 2;
  const hh = (body.w * s + body.h * c) / 2;
  return { minX: body.x - hw, maxX: body.x + hw, minY: body.y - hh, maxY: body.y + hh };
}

function cross(a, b) { return a.x * b.y - a.y * b.x; }

/** Velocity of a point on the body (centre velocity plus rotation). */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.angVel * ry, y: body.vy + body.angVel * rx };
}

function applyImpulse(body, px, py, ix, iy) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  body.angVel += cross({ x: px - body.x, y: py - body.y }, { x: ix, y: iy }) * body.invInertia;
}

function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const hw = body.w / 2;
  const hh = body.h / 2;
  return [
    { x: body.x + (-hw * c - -hh * s), y: body.y + (-hw * s + -hh * c) },
    { x: body.x + (hw * c - -hh * s), y: body.y + (hw * s + -hh * c) },
    { x: body.x + (hw * c - hh * s), y: body.y + (hw * s + hh * c) },
    { x: body.x + (-hw * c - hh * s), y: body.y + (-hw * s + hh * c) },
  ];
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

/** One contact: point, normal (from a to b) and penetration depth. */
function contactCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const sum = a.r + b.r;
  if (distSq >= (sum + CONTACT_SLOP) * (sum + CONTACT_SLOP) || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return {
    px: a.x + (dx / dist) * (a.r - (sum - dist) / 2),
    py: a.y + (dy / dist) * (a.r - (sum - dist) / 2),
    nx: dx / dist, ny: dy / dist,
    depth: Math.max(sum - dist, 0),
  };
}

function contactCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const hw = box.w / 2;
  const hh = box.h / 2;
  const cx = Math.max(-hw, Math.min(hw, lx));
  const cy = Math.max(-hh, Math.min(hh, ly));
  const ox = lx - cx;
  const oy = ly - cy;
  const distSq = ox * ox + oy * oy;
  if (distSq > (circle.r + CONTACT_SLOP) * (circle.r + CONTACT_SLOP)) return null;
  let nxLocal;
  let nyLocal;
  let depth;
  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    nxLocal = ox / dist;
    nyLocal = oy / dist;
    depth = Math.max(circle.r - dist, 0);
  } else {
    // Centre inside the box: push out along the shallowest axis.
    const px = hw - Math.abs(lx);
    const py = hh - Math.abs(ly);
    if (px < py) {
      nxLocal = lx >= 0 ? 1 : -1;
      nyLocal = 0;
      depth = circle.r + px;
    } else {
      nxLocal = 0;
      nyLocal = ly >= 0 ? 1 : -1;
      depth = circle.r + py;
    }
  }
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const nx = nxLocal * wc - nyLocal * ws;
  const ny = nxLocal * ws + nyLocal * wc;
  const px = box.x + cx * wc - cy * ws;
  const py = box.y + cx * ws + cy * wc;
  // Normal must point from the circle to the box.
  const flip = (box.x - circle.x) * nx + (box.y - circle.y) * ny < 0;
  return { px, py, nx: flip ? -nx : nx, ny: flip ? -ny : ny, depth };
}

function contactBoxBox(a, b) {
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  const axes = [];
  for (const body of [a, b]) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    axes.push({ x: c, y: s });
    axes.push({ x: -s, y: c });
  }
  let best = null;
  for (const axis of axes) {
    const pa = projectOnto(cornersA, axis.x, axis.y);
    const pb = projectOnto(cornersB, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= -CONTACT_SLOP) return null;
    if (best === null || overlap < best.overlap) best = { axis, overlap };
  }
  const axis = best.axis;
  const dirToB = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y >= 0 ? 1 : -1;
  const nx = axis.x * dirToB;
  const ny = axis.y * dirToB;
  // Contact point: the average of every vertex of one box that lies inside
  // the other, so a stack's contact sits under its overlap, not at a far
  // corner that would lever it over.
  const inside = [];
  for (const [corners, other] of [[cornersA, b], [cornersB, a]]) {
    const c = Math.cos(-other.angle);
    const s = Math.sin(-other.angle);
    const hw = other.w / 2;
    const hh = other.h / 2;
    for (const p of corners) {
      const dx = p.x - other.x;
      const dy = p.y - other.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= hw + 0.5 && Math.abs(ly) <= hh + 0.5) inside.push(p);
    }
  }
  let px;
  let py;
  if (inside.length > 0) {
    px = inside.reduce((sum, p) => sum + p.x, 0) / inside.length;
    py = inside.reduce((sum, p) => sum + p.y, 0) / inside.length;
  } else {
    // No vertex inside (crossed boxes): use the deepest vertex along the normal.
    let deepest = null;
    let deepestDepth = -Infinity;
    for (const p of [...cornersA, ...cornersB]) {
      const d = p.x * nx + p.y * ny;
      if (d > deepestDepth) {
        deepestDepth = d;
        deepest = p;
      }
    }
    px = deepest.x;
    py = deepest.y;
  }
  return { px, py, nx, ny, depth: Math.max(best.overlap, 0) };
}

function findContact(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return contactCircleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') return contactCircleBox(a, b);
  if (a.kind === 'box' && b.kind === 'circle') {
    const c = contactCircleBox(b, a);
    return c === null ? null : { px: c.px, py: c.py, nx: -c.nx, ny: -c.ny, depth: c.depth };
  }
  return contactBoxBox(a, b);
}

/**
 * Solve one contact's velocity: normal impulse plus Coulomb friction.
 * Returns the approach speed (for impact sounds).
 */
function solveContact(a, b, contact) {
  const { px, py, nx, ny, depth } = contact;
  const va = pointVelocity(a, px, py);
  const vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  const ra = { x: px - a.x, y: py - a.y };
  const rb = { x: px - b.x, y: py - b.y };
  const raCrossN = cross(ra, { x: nx, y: ny });
  const rbCrossN = cross(rb, { x: nx, y: ny });
  const massSum = a.invMass + b.invMass + raCrossN * raCrossN * a.invInertia + rbCrossN * rbCrossN * b.invInertia;
  if (massSum === 0) return 0;
  // Normal impulse: stop the approach. Bounce only for a real impact;
  // resting contacts get restitution 0, so gravity's pull each step is
  // removed and the contact carries a real normal impulse for friction.
  const restitution = Math.max(a.restitution, b.restitution);
  let jn = 0;
  if (vn < 0) {
    const e = vn < -80 ? restitution : 0;
    jn = (-(1 + e) * vn) / massSum;
    applyImpulse(a, px, py, -nx * jn, -ny * jn);
    applyImpulse(b, px, py, nx * jn, ny * jn);
  }
  // Friction, Coulomb: tangent impulse capped by mu * normal impulse.
  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const raCrossT = cross(ra, { x: tx, y: ty });
  const rbCrossT = cross(rb, { x: tx, y: ty });
  const massSumT = a.invMass + b.invMass + raCrossT * raCrossT * a.invInertia + rbCrossT * rbCrossT * b.invInertia;
  if (massSumT > 0) {
    const mu = Math.sqrt(a.friction * b.friction);
    let jt = -vt / massSumT;
    const maxFriction = mu * jn;
    jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
    applyImpulse(a, px, py, -tx * jt, -ty * jt);
    applyImpulse(b, px, py, tx * jt, ty * jt);
  }
  return Math.abs(vn);
}

/**
 * Push two overlapping bodies apart along a contact normal, split by
 * inverse mass. Position work only — it runs after the velocity passes,
 * so it never hides a contact the velocity solver still needs.
 */
function correctPositions(a, b, contact) {
  const { nx, ny, depth } = contact;
  const slop = 0.5;
  const correction = (Math.max(depth - slop, 0) / (a.invMass + b.invMass)) * 0.8;
  a.x -= nx * correction * a.invMass;
  a.y -= ny * correction * a.invMass;
  b.x += nx * correction * b.invMass;
  b.y += ny * correction * b.invMass;
}

/** A still, infinitely heavy body: the floor and walls in the solver. */
const WALL = {
  invMass: 0, invInertia: 0,
  x: 0, y: 0, vx: 0, vy: 0, angle: 0, angVel: 0,
  restitution: 0, friction: 0.6,
};

/** Solve one body's contact with the floor or a wall, inside the solver. */
function solveBounds(body) {
  const bounds = bodyBounds(body);
  let contact = null;
  if (bounds.maxY > FIELD.groundY) {
    contact = { px: body.x, py: FIELD.groundY, nx: 0, ny: -1, depth: bounds.maxY - FIELD.groundY };
  } else if (bounds.minX < 8) {
    contact = { px: 8, py: body.y, nx: 1, ny: 0, depth: 8 - bounds.minX };
  } else if (bounds.maxX > FIELD.width - 8) {
    contact = { px: FIELD.width - 8, py: body.y, nx: -1, ny: 0, depth: bounds.maxX - (FIELD.width - 8) };
  } else if (bounds.minY < 8) {
    contact = { px: body.x, py: 8, nx: 0, ny: 1, depth: 8 - bounds.minY };
  }
  if (contact === null) return 0;
  return solveContact(WALL, body, contact);
}

/**
 * Advance the world one fixed step. `forces` gives per-body extra acceleration
 * (wind). Returns the hardest impact speed this step, for sound and particles.
 */
export function stepWorld(bodies, dt, gravity, wind) {
  let hardest = 0;
  for (const body of bodies) {
    if (body.static) continue;
    body.vy += gravity * dt;
    body.vx += wind * dt;
    body.vx *= 1 - 0.02 * dt * 60;
    // Spin dies faster than slide: a resting stack's tiny rotations are
    // solver jitter, not motion the player caused, and they must not feed
    // the contact-point velocities that keep bodies awake.
    body.angVel *= 1 - 0.1 * dt * 60;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
  }
  // Velocity passes, solved bottom-up: the floor's anchoring is applied
  // first, then pairs from the lowest up, so one pass cascades the
  // correction through a whole stack instead of diffusing it one level
  // per pass. Positions do not move here, so the contacts found once stay
  // valid for every pass and the impulses converge. Only pairs that
  // actually touch are iterated, which keeps many passes cheap.
  const active = [];
  for (let i = 0; i < bodies.length; i += 1) {
    for (let j = i + 1; j < bodies.length; j += 1) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.static && b.static) continue;
      const contact = findContact(a, b);
      if (contact !== null) active.push([a, b, contact, a.y + b.y]);
    }
  }
  active.sort((p, q) => q[3] - p[3]);
  for (let iter = 0; iter < SOLVER_ITERATIONS; iter += 1) {
    for (const body of bodies) {
      if (body.static) continue;
      const vn = solveBounds(body);
      if (vn > hardest) hardest = vn;
    }
    for (const [a, b, contact] of active) {
      const vn = solveContact(a, b, contact);
      if (vn > hardest) hardest = vn;
    }
  }
  // Position pass: push overlaps apart now that velocities are settled.
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.static && b.static) continue;
        const contact = findContact(a, b);
        if (contact !== null) correctPositions(a, b, contact);
      }
    }
    for (const body of bodies) {
      if (body.static) continue;
      const bounds = bodyBounds(body);
      if (bounds.maxY > FIELD.groundY) body.y -= bounds.maxY - FIELD.groundY;
      if (bounds.minX < 8) body.x += 8 - bounds.minX;
      if (bounds.maxX > FIELD.width - 8) body.x -= bounds.maxX - (FIELD.width - 8);
      if (bounds.minY < 8) body.y += 8 - bounds.minY;
    }
  }
  for (const body of bodies) {
    if (body.static) continue;
    // Resting bodies fall asleep: freeze the jitter out of a settled stack.
    const speed = Math.abs(body.vx) + Math.abs(body.vy) + Math.abs(body.angVel) * 20;
    if (speed < REST_SPEED) {
      body.sleepTimer += dt;
      if (body.sleepTimer > 0.6) {
        body.asleep = true;
        body.vx = 0;
        body.vy = 0;
        body.angVel = 0;
      }
    } else {
      body.sleepTimer = 0;
      body.asleep = false;
    }
  }
  return hardest;
}

/** Wake every body touching a point (used when the player grabs or blasts). */
export function wakeNear(bodies, x, y, radius) {
  for (const body of bodies) {
    const dx = body.x - x;
    const dy = body.y - y;
    if (dx * dx + dy * dy < radius * radius) {
      body.asleep = false;
      body.sleepTimer = 0;
    }
  }
}

/** Radial explosion: shove every body away from (x, y). */
export function explode(bodies, x, y, radius, power) {
  for (const body of bodies) {
    if (body.static) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (dist > radius) continue;
    const falloff = 1 - dist / radius;
    const push = power * falloff;
    body.vx += (dx / dist) * push;
    body.vy += (dy / dist) * push - push * 0.35;
    body.angVel += ((dx / dist) * 0.5 - 0.25) * falloff * 6;
    body.asleep = false;
    body.sleepTimer = 0;
  }
}

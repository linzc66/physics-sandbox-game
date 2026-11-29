// Tumbleworks — input: mouse and touch drag with a spring, flick to throw,
// wind gusts by dragging, and keyboard shortcuts for every tool.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, hooks) {
  const input = {
    mouse: { x: 0, y: 0, down: false },
    grabbed: null,
    grabOffset: { x: 0, y: 0 },
    grabTrail: [],
    windStart: null,
    actions: 0,
  };

  /** Convert a pointer event to field coordinates. */
  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onDown(event) {
    event.preventDefault();
    const p = toField(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.grabTrail = [{ x: p.x, y: p.y, t: performance.now() }];
    hooks.onPress(p.x, p.y);
  }

  function onMove(event) {
    const p = toField(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    if (input.mouse.down) {
      input.grabTrail.push({ x: p.x, y: p.y, t: performance.now() });
      if (input.grabTrail.length > 8) input.grabTrail.shift();
    }
    hooks.onMove(p.x, p.y);
  }

  function onUp(event) {
    const p = toField(event);
    input.mouse.down = false;
    hooks.onRelease(p.x, p.y, flickVelocity());
    input.grabbed = null;
    input.windStart = null;
  }

  /** Throw speed from the last flick of the pointer. */
  function flickVelocity() {
    const trail = input.grabTrail;
    if (trail.length < 2) return { x: 0, y: 0 };
    const last = trail[trail.length - 1];
    const first = trail[0];
    const dt = Math.max(1, last.t - first.t) / 1000;
    return {
      x: (last.x - first.x) / dt,
      y: (last.y - first.y) / dt,
    };
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  document.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'Space' || event.code === 'Enter') {
      input.actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      input.actions |= ACTION_PAUSE;
    } else {
      hooks.onKey(event.key.toLowerCase());
    }
  });

  input.takeActions = function takeActions() {
    const taken = input.actions;
    input.actions = 0;
    return taken;
  };

  input.flickVelocity = flickVelocity;
  return input;
}

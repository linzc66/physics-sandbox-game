// Tumbleworks — configuration: the playfield, materials and tools.
// Every number here is a gameplay choice, not a copy of another game's tuning.

/** Logical playfield size; the canvas scales to the window. */
export const FIELD = { width: 1280, height: 800, groundY: 740 };

/** Fixed physics step, seconds. */
export const STEP = 1 / 60;

/** Gravity presets, px/s^2. */
export const GRAVITIES = {
  earth: { label: 'Earth', value: 1400 },
  moon: { label: 'Moon', value: 320 },
  zero: { label: 'Zero-G', value: 0 },
};

/** Solver passes per step. Stacks need many passes: one pass moves an
 * impulse roughly one level up a stack, and gravity re-adds speed every
 * step, so a tall stack only settles with passes to spare. */
export const SOLVER_ITERATIONS = 120;

/** A body slower than this (px/s) is treated as resting for stability. */
export const REST_SPEED = 12;

/** Materials: density (mass per area), bounce, grip and look. */
export const MATERIALS = {
  wood:   { density: 0.0011, restitution: 0.15, friction: 0.6,  fill: '#b07a3f', edge: '#7d5527', label: 'Wood' },
  steel:  { density: 0.0028, restitution: 0.10, friction: 0.45, fill: '#8b98a8', edge: '#5b6774', label: 'Steel' },
  rubber: { density: 0.0009, restitution: 0.85, friction: 0.9,  fill: '#e05252', edge: '#a83232', label: 'Rubber' },
  glass:  { density: 0.0009, restitution: 0.30, friction: 0.3,  fill: '#a8d8e8', edge: '#6fa8bc', label: 'Glass' },
  stone:  { density: 0.0022, restitution: 0.05, friction: 0.8,  fill: '#6b6f76', edge: '#484c52', label: 'Stone' },
};

/** Tools the toolbar offers, in order, with their keyboard shortcuts. */
export const TOOLS = [
  { id: 'grab',    key: '1', label: 'Grab',    hint: 'Drag & throw' },
  { id: 'ball',    key: '2', label: 'Ball',    hint: 'Click to drop' },
  { id: 'box',     key: '3', label: 'Box',     hint: 'Click to drop' },
  { id: 'plank',   key: '4', label: 'Plank',   hint: 'Click to drop' },
  { id: 'wheel',   key: '5', label: 'Wheel',   hint: 'Click to drop' },
  { id: 'bouncy',  key: '6', label: 'Bouncy',  hint: 'Super ball' },
  { id: 'heavy',   key: '7', label: 'Heavy',   hint: 'Steel block' },
  { id: 'bomb',    key: '8', label: 'Bomb',    hint: 'Click to blast' },
  { id: 'wind',    key: '9', label: 'Wind',    hint: 'Drag a gust' },
  { id: 'erase',   key: '0', label: 'Erase',   hint: 'Click a part' },
];

/** Preset structures the player can stamp in. */
export const PRESETS = [
  { id: 'tower',    key: 'T', label: 'Tower',    hint: 'Stack to beat' },
  { id: 'bridge',   key: 'B', label: 'Bridge',   hint: 'Span the gap' },
  { id: 'dominoes', key: 'D', label: 'Dominoes', hint: 'Tip them over' },
  { id: 'cart',     key: 'C', label: 'Cart',     hint: 'Rolls away' },
];

/** The sky-line challenge: reach this height and hold it. */
export const SKY_LINE_Y = 190;

/** localStorage key for the best tower height. */
export const BEST_KEY = 'tumbleworks.bestHeightM';

/** Explosion reach and shove. */
export const BLAST = { radius: 220, impulse: 900 };

// Tumbleworks — screenshot scenes behind ?shot=start|build|collapse|flight.
// Each one plays the real physics forward from a fresh world for a fixed
// number of steps, steered by scripted spawns, so the frame is what real
// play looks like and the same seed always gives the same frame.

import { FIELD, STEP } from './config.js';
import { createBody } from './physics.js';
import { MATERIALS } from './config.js';
import { buildDemo, detonate, resetWorld, stampPreset, step } from './world.js';

function runSteps(world, seconds) {
  const count = Math.round(seconds / STEP);
  for (let i = 0; i < count; i += 1) step(world, STEP, 0);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name is the title scene.
 */
export function stageShot(name, world) {
  resetWorld(world, false);
  if (name === 'build') {
    // A bridge spanning the gap with a ball rolling across, and a tower
    // half-built beside it: construction in progress.
    stampPreset(world, 'bridge', 960);
    stampPreset(world, 'tower', 320);
    runSteps(world, 1.2);
    // A few fresh parts mid-drop above the tower.
    world.bodies.push(createBody('box', {
      x: 320, y: 260, w: 120, h: 16, angle: 0.15,
      density: MATERIALS.wood.density,
      restitution: 0.15, friction: 0.6,
      material: 'wood', color: MATERIALS.wood.fill, edge: MATERIALS.wood.edge,
    }));
    world.bodies.push(createBody('circle', {
      x: 420, y: 200, r: 20,
      density: MATERIALS.rubber.density,
      restitution: 0.85, friction: 0.9,
      material: 'rubber', color: MATERIALS.rubber.fill, edge: MATERIALS.rubber.edge,
    }));
    runSteps(world, 0.9);
    return { screen: 'play' };
  }
  if (name === 'collapse') {
    // A tall tower, then a bomb at its foot: caught mid-collapse.
    stampPreset(world, 'tower', 640);
    runSteps(world, 1.5);
    detonate(world, 640, FIELD.groundY - 60);
    runSteps(world, 0.55);
    return { screen: 'play' };
  }
  if (name === 'flight') {
    // A cart launched into the air by a blast behind and below it,
    // wheels spinning, debris flying: a vehicle mid-flight. The blast
    // sits low so most of its push is upward; the frame is taken near
    // the top of the arc, before the cart comes back down.
    stampPreset(world, 'cart', 520);
    runSteps(world, 0.5);
    detonate(world, 470, FIELD.groundY - 10);
    runSteps(world, 0.35);
    return { screen: 'play' };
  }
  // Title: the demo world, settled for a few seconds under the title card.
  buildDemo(world);
  runSteps(world, 3);
  return { screen: 'title' };
}

// The screenshot scenes behind ?shot=start|play|end&seed=N.
// Each one plays the real rules forward from a fresh world, steered by the game's own
// autopilot (the same one the T key engages): nearest unsurveyed body, swing by Helios
// Depot when the tank runs low, scan when close. The frame is what a real game looks
// like, and the same seed always gives the same frame.
import { MISSION } from './config.js';
import { autopilotInput, getBodyPosition, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;
const START_SECONDS = 4;
const PLAY_SECONDS = 45;
const END_SECONDS = 480;

/** The pilot's plan for this step: nearest unsurveyed body, or the depot on low fuel. */
function planTarget(world) {
  const ship = world.ship;
  if (ship.fuel < 30) return { isDepot: true };
  let best = null;
  let bestD = Infinity;
  for (const body of world.bodies) {
    if (body.surveyed) continue;
    const pos = getBodyPosition(world, body);
    const d = Math.hypot(pos.x - ship.x, pos.y - ship.y);
    if (d < bestD) {
      best = body;
      bestD = d;
    }
  }
  return best;
}

function runAutopilot(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    if (world.over) break;
    const target = planTarget(world);
    if (!target) break;
    world.target = target;
    world.autopilot = true;
    const input = autopilotInput(world, STEP);
    stepWorld(world, input, STEP);
    // Refuelled at the depot: back to surveying.
    if (target.isDepot && world.ship.fuel > 85) {
      world.target = null;
      world.autopilot = false;
    }
  }
  world.target = null;
  world.autopilot = false;
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * start: the title screen over a fresh system. play: mid-mission, several worlds surveyed.
 * end: the mission-complete screen, every target surveyed through the real scan path.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    for (let t = 0; t < START_SECONDS; t += STEP) {
      stepWorld(world, { thrust: 0, angle: -Math.PI / 2, scan: false, dock: false, autopilot: false }, STEP);
    }
    // The title screen should show the system at rest, clock untouched.
    world.clock = MISSION.durationSeconds;
    world.time = START_SECONDS;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    runAutopilot(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.ship.score };
  }
  // end: play until the mission completes, or the clock runs out trying.
  runAutopilot(world, END_SECONDS);
  if (!world.over) {
    // The autopilot ran out of road: finish the remaining surveys through the real
    // scan path so the end screen is still a frame the game itself produced.
    for (const body of world.bodies) {
      if (body.surveyed) continue;
      const pos = getBodyPosition(world, body);
      world.ship.x = pos.x - body.radius - 60;
      world.ship.y = pos.y;
      world.ship.vx = 0;
      world.ship.vy = 0;
      for (let t = 0; t < 3; t += STEP) {
        stepWorld(world, { thrust: 0, angle: 0, scan: true, dock: false, autopilot: false }, STEP);
        if (world.over) break;
      }
      if (world.over) break;
    }
  }
  if (!world.over) {
    world.over = true;
    world.outcome = 'time';
    world.outcomeLine = 'The clock ran out with targets still unmapped.';
  }
  return { screen: SCREEN_OVER, best: world.ship.score };
}

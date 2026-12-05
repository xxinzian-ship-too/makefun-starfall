// Starfall Survey: the game loop, screens and wiring.
// Title -> play -> over. A ?shot=start|play|end URL stages a screenshot scene instead
// of starting a live game, so the screenshots are frames the game itself rendered.

import { VIEW } from './config.js';
import { seedFromUrl } from './random.js';
import { createWorld, formatTime, getBodyPosition, outcomeText, stepWorld, EVENT_DISCOVERED, EVENT_OVER } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { draw, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = seedFromUrl();

let world = createWorld(seed);
let screen = SCREEN_TITLE;
let best = 0;
let lastScanTick = 0;

const input = createInput(canvas);
const audio = createAudio();

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  ctx.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Clicking a body sets it as the nav target; clicking empty space clears it. */
function handleClick() {
  if (!input.click) return;
  const { x, y } = input.click;
  input.click = null;
  const scaleX = canvas.width / VIEW.width;
  const scaleY = canvas.height / VIEW.height;
  const sx = x / scaleX;
  const sy = y / scaleY;
  // Convert the screen point back into world coordinates (camera follows the ship).
  const wx = (sx - VIEW.width / 2) + world.ship.x;
  const wy = (sy - VIEW.height / 2) + world.ship.y;
  let hit = null;
  let hitD = Infinity;
  for (const body of world.bodies) {
    const pos = getBodyPosition(world, body);
    const d = Math.hypot(pos.x - wx, pos.y - wy);
    if (d < body.radius + 14 && d < hitD) {
      hit = body;
      hitD = d;
    }
  }
  if (hit) {
    world.target = hit;
    world.autopilot = false;
    setStatus(`Course set for ${hit.name}. Press T for autopilot.`);
  } else if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    setStatus('Launched. Survey the nine targets before the clock runs out.');
  } else {
    world.target = null;
    world.autopilot = false;
  }
}

function restart() {
  world = createWorld(seedFromUrl());
  screen = SCREEN_TITLE;
  setStatus('Starfall Survey. Press Enter or click to launch.');
}

function frame() {
  if (input.launch) {
    input.launch = false;
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      audio.resume();
      setStatus('Launched. Survey the nine targets before the clock runs out.');
    }
  }
  if (input.restart) {
    input.restart = false;
    if (screen === SCREEN_OVER) restart();
  }
  if (input.autopilotToggle) {
    input.autopilotToggle = false;
    if (screen === SCREEN_PLAY && world.target) {
      world.autopilot = !world.autopilot;
      setStatus(world.autopilot ? `Autopilot engaged: ${world.target.name}.` : 'Autopilot off.');
    }
  }
  handleClick();

  if (screen === SCREEN_PLAY && !world.over) {
    const events = stepWorld(world, {
      thrust: input.thrust,
      angle: input.angle,
      scan: input.scan,
      dock: input.dock,
      autopilot: world.autopilot,
    }, STEP);
    audio.setThrust(world.ship.thrusting);
    if (world.scanning && world.time - lastScanTick > 0.5) {
      lastScanTick = world.time;
      audio.scanTick();
    }
    if (events & EVENT_DISCOVERED) {
      audio.discovered();
      best = Math.max(best, world.ship.score);
    }
    if (events & EVENT_OVER) {
      world.outcomeLine = outcomeText(world);
      screen = SCREEN_OVER;
      audio.setThrust(false);
      setStatus(`Mission over. Score ${world.ship.score}, ${world.ship.surveyed} of 9 surveyed.`);
    }
    if (world.ship.hull < 30 && world.ship.hull > 0 && Math.floor(world.time * 2) !== Math.floor((world.time - STEP) * 2)) {
      audio.warning();
    }
  } else if (screen === SCREEN_TITLE) {
    // The title screen idles: advance the clock of the sky only, so the starfield
    // twinkles and the planets drift behind the title, without spending mission time.
    world.time += STEP;
  }
  draw(ctx, world, screen, world.time);
  setStatus(
    screen === SCREEN_TITLE
      ? 'Starfall Survey. Press Enter or click to launch.'
      : `Fuel ${Math.round(world.ship.fuel)}, hull ${Math.round(world.ship.hull)}, ${world.ship.surveyed} of 9 surveyed, ${formatTime(world.clock)} left.`,
  );
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: stage the scene once and paint it, no game loop needed.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  if (screen === SCREEN_OVER) world.outcomeLine = outcomeText(world);
  draw(ctx, world, screen, world.time);
  document.title = `Starfall Survey — ${shotName}`;
} else {
  setStatus('Starfall Survey. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

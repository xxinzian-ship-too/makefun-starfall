// The world: one star system, one ship, nine things worth finding.
// The world owns all the rules; rendering only draws what it holds.
// Fixed-step: main.js calls step(dt) with dt = 1/60.

import { BODIES, BONUS, DEPOT, GRAVITY, MISSION, SHIP, WORLD } from './config.js';
import { makeRng } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERED = 1;
export const EVENT_OVER = 2;
export const EVENT_STRANDED = 4;

export const OUTCOME_WIN = 'complete';
export const OUTCOME_TIME = 'time';
export const OUTCOME_STRANDED = 'stranded';
export const OUTCOME_WRECKED = 'wrecked';

/** Format mission time as M:SS. */
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A body on its orbit: angle advances with time, position follows. */
function makeBody(def, rng, index) {
  const angle = rng() * Math.PI * 2;
  const wobble = (rng() - 0.5) * 0.15;
  return {
    ...def,
    angle,
    angle0: angle,
    // Comets and anomalies drift slightly off their ring; planets stay on it.
    orbitRadius: def.orbit + wobble * 60,
    surveyed: false,
    scanProgress: 0,
    discoveredAt: null,
    index,
  };
}

function bodyPosition(body, time) {
  const a = body.angle0 + body.speed * time;
  return { x: Math.cos(a) * body.orbitRadius, y: Math.sin(a) * body.orbitRadius };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  // A fixed starfield, drawn behind everything, seeded with the world.
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({
      x: (rng() - 0.5) * WORLD.radius * 2.4,
      y: (rng() - 0.5) * WORLD.radius * 2.4,
      r: 0.5 + rng() * 1.6,
      twinkle: rng() * Math.PI * 2,
      tint: rng() < 0.12 ? '#ffd27a' : rng() < 0.24 ? '#9ecfff' : '#ffffff',
    });
  }
  // Drifting fuel pods: small pickups for a pilot who plans a route through them.
  const pods = [];
  for (let i = 0; i < 7; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 300 + rng() * 1600;
    pods.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, taken: false, bob: rng() * Math.PI * 2 });
  }
  const world = {
    seed,
    time: 0,
    clock: MISSION.durationSeconds,
    stars,
    pods,
    bodies: BODIES.map((def, i) => makeBody(def, rng, i)),
    depotAngle: rng() * Math.PI * 2,
    depot: { ...DEPOT, angle: 0 },
    ship: {
      x: 0,
      y: -(WORLD.starRadius + 320),
      vx: 90,
      vy: 0,
      angle: Math.PI / 2,
      fuel: MISSION.startFuel,
      maxFuel: MISSION.maxFuel,
      hull: MISSION.startHull,
      credits: MISSION.startCredits,
      score: 0,
      surveyed: 0,
      thrusting: false,
    },
    scanRange: MISSION.scanRange,
    scanning: null, // the body being scanned, or null
    target: null, // the body the pilot clicked as a nav target, or null
    autopilot: false,
    log: [],
    outcome: null,
    over: false,
    flareWarned: false,
    stats: { thrustSeconds: 0, scansDone: 0, podsTaken: 0, docked: 0 },
  };
  world.depot.angle = world.depotAngle;
  log(world, 'Survey ship Kestrel launched. Nine targets in the Veyra Reach.');
  log(world, 'Survey them all before the mission clock runs out.');
  return world;
}

export function log(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

function depotPosition(world) {
  const a = world.depot.angle + DEPOT.speed * world.time;
  return { x: Math.cos(a) * DEPOT.orbit, y: Math.sin(a) * DEPOT.orbit };
}

export function getBodyPosition(world, body) {
  return bodyPosition(body, world.time);
}

export function getDepotPosition(world) {
  return depotPosition(world);
}

/** Distance from the ship to a body right now. */
function distanceTo(world, pos) {
  const dx = pos.x - world.ship.x;
  const dy = pos.y - world.ship.y;
  return Math.hypot(dx, dy);
}

// --- autopilot: steer toward world.target, brake on approach, never cross the star ---
// A straight line across the system can cross Veyra's flare zone, so when the ship-to-target
// segment passes too close to the star the autopilot aims at a detour point around it.

const SAFE_STAR = WORLD.starRadius + GRAVITY.flareRadius + 90;

/** A point steering around the star, or null when the direct line is safe.
 * The point is fixed by the *target's* position, not the ship's: the spot on the safe
 * circle in the target's direction. Flying there first keeps the ship out of the flare
 * zone, and because the point barely moves the ship never zigzags. */
function starDetour(ship, aim) {
  const vx = aim.x - ship.x;
  const vy = aim.y - ship.y;
  const len = Math.hypot(vx, vy) || 1;
  const t = Math.max(0, Math.min(1, -(ship.x * vx + ship.y * vy) / (len * len)));
  const cx = ship.x + vx * t;
  const cy = ship.y + vy * t;
  if (Math.hypot(cx, cy) > SAFE_STAR) return null;
  const d = Math.hypot(aim.x, aim.y) || 1;
  const s = (SAFE_STAR + 60) / d;
  return { x: aim.x * s, y: aim.y * s };
}

function turnToward(angle, want, dt) {
  let diff = want - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return angle + Math.max(-3.0 * dt, Math.min(3.0 * dt, diff));
}

/**
 * One autopilot step: the input that flies the ship at world.target.
 * world.target is a body, or { isDepot: true } for Helios Depot. Returns a step input
 * shaped like the manual one ({ thrust, angle, scan, dock, autopilot }).
 */
export function autopilotInput(world, dt) {
  const ship = world.ship;
  const target = world.target;
  if (!target) return { thrust: 0, angle: ship.angle, scan: false, dock: false, autopilot: true };
  let aim = target.isDepot ? getDepotPosition(world) : getBodyPosition(world, target);
  const detour = starDetour(ship, aim);
  if (detour) aim = detour;
  const dx = aim.x - ship.x;
  const dy = aim.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  const want = Math.atan2(dy, dx);
  const speed = Math.hypot(ship.vx, ship.vy);
  const closing = (ship.vx * dx + ship.vy * dy) / dist;
  const targetRadius = target.isDepot ? DEPOT.radius : target.radius;
  const desired = Math.max(40, Math.min(260, dist * 0.5));

  let thrust = 0;
  let angle = turnToward(ship.angle, want, dt);
  let scan = false;
  let dock = false;
  if (!target.isDepot && !target.surveyed && dist < targetRadius + world.scanRange * 0.7) {
    scan = true;
  }
  if (closing > desired && dist > targetRadius + 30) {
    // Too fast for the distance left: brake against the velocity.
    const brakeAngle = Math.atan2(-ship.vy, -ship.vx);
    angle = turnToward(ship.angle, brakeAngle, dt);
    let bd = brakeAngle - ship.angle;
    while (bd > Math.PI) bd -= Math.PI * 2;
    while (bd < -Math.PI) bd += Math.PI * 2;
    if (Math.abs(bd) < 0.6) thrust = 1;  } else if (dist > targetRadius + 70) {
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.6 && closing < desired) thrust = 1;
  }
  if (scan) {
    // Hold still while the scanner works: brake to a stop, don't drift into the planet.
    const speedNow = Math.hypot(ship.vx, ship.vy);
    if (speedNow > 30) {
      const brakeAngle = Math.atan2(-ship.vy, -ship.vx);
      angle = turnToward(ship.angle, brakeAngle, dt);
      let bd = brakeAngle - ship.angle;
      while (bd > Math.PI) bd -= Math.PI * 2;
      while (bd < -Math.PI) bd += Math.PI * 2;
      if (Math.abs(bd) < 0.6) thrust = 1;
    } else {
      thrust = 0;
    }
  }
  if (target.isDepot) {
    if (dist < DEPOT.radius + 50 && speed < 120) dock = true;
    if (dist < DEPOT.radius + 50) thrust = 0;
  }
  return { thrust, angle, scan, dock, autopilot: true };
}

/** The nearest unsurveyed body inside scan range, or null. */
export function scanCandidate(world) {
  let best = null;
  let bestD = Infinity;
  for (const body of world.bodies) {
    if (body.surveyed) continue;
    const d = distanceTo(world, getBodyPosition(world, body)) - body.radius;
    if (d < world.scanRange && d < bestD) {
      best = body;
      bestD = d;
    }
  }
  return best;
}

function applyBonus(world, body) {
  const bonus = BONUS[body.id];
  if (!bonus) return;
  if (bonus.maxFuel) {
    world.ship.maxFuel += bonus.maxFuel;
    log(world, `${bonus.label}.`);
  }
  if (bonus.scanRange) {
    world.scanRange += bonus.scanRange;
    log(world, `${bonus.label}.`);
  }
  if (bonus.fuel) {
    world.ship.fuel = world.ship.maxFuel;
    log(world, `${bonus.label}.`);
  }
  if (bonus.credits) {
    world.ship.credits += bonus.credits;
    log(world, `${bonus.label}.`);
  }
}

/** Finish a scan: points, credits, a log line, and the body's bonus. */
function completeScan(world, body) {
  body.surveyed = true;
  body.scanProgress = 0;
  body.discoveredAt = world.time;
  world.ship.score += body.points;
  world.ship.credits += body.credit;
  world.ship.surveyed += 1;
  world.stats.scansDone += 1;
  log(world, `Surveyed ${body.name}: ${body.blurb}`);
  log(world, `+${body.points} pts, +${body.credit} credits. (${world.ship.surveyed}/9 surveyed)`);
  applyBonus(world, body);
  if (world.ship.surveyed === world.bodies.length) {
    world.over = true;
    world.outcome = OUTCOME_WIN;
  }
  return EVENT_DISCOVERED;
}

function dockAtDepot(world) {
  const depot = getDepotPosition(world);
  const d = distanceTo(world, depot);
  const speed = Math.hypot(world.ship.vx, world.ship.vy);
  if (d < DEPOT.radius + SHIP.radius + 26 && speed < 90) {
    const missing = world.ship.maxFuel - world.ship.fuel;
    if (missing > 1) {
      const cost = Math.ceil(missing * MISSION.refuelCostPerUnit);
      if (world.ship.credits >= cost) {
        world.ship.credits -= cost;
        world.ship.fuel = world.ship.maxFuel;
        world.stats.docked += 1;
        log(world, `Docked at ${DEPOT.name}: tank refilled for ${cost} credits.`);
        return true;
      }
      log(world, `${DEPOT.name}: refuel costs ${cost} credits, you hold ${world.ship.credits}.`);
    }
  }
  return false;
}

/**
 * One fixed step. `input` is { thrust: 0..1, angle, scan: bool, autopilot: bool }.
 * Returns an event mask (EVENT_DISCOVERED, EVENT_OVER, EVENT_STRANDED).
 */
export function stepWorld(world, input, dt) {
  if (world.over) return EVENT_OVER;
  world.time += dt;
  world.clock -= dt;
  const ship = world.ship;
  let events = EVENT_NONE;

  // --- steering: thrust toward the input angle, or autopilot toward the target ---
  let thrustAngle = input.angle;
  let thrust = input.thrust;
  if (input.autopilot && world.target) {
    const ap = autopilotInput(world, dt);
    thrust = ap.thrust;
    thrustAngle = ap.angle;
    input.scan = ap.scan;
    input.dock = ap.dock;
    // The autopilot turns the ship even when it is not burning, so it can line up.
    ship.angle = thrustAngle;
  } else if (thrust > 0) {
    ship.angle = thrustAngle;
  }

  if (thrust > 0 && ship.fuel > 0) {
    const burn = MISSION.thrustFuelPerSecond * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.vx += Math.cos(thrustAngle) * SHIP.thrust * thrust * dt;
    ship.vy += Math.sin(thrustAngle) * SHIP.thrust * thrust * dt;
    ship.thrusting = true;
    world.stats.thrustSeconds += dt;
  } else {
    ship.thrusting = false;
  }

  // --- gravity: the star pulls, planets tug ---
  const starD = Math.hypot(ship.x, ship.y) || 1;
  const starPull = GRAVITY.starMu / (starD * starD);
  ship.vx += (-ship.x / starD) * starPull * dt;
  ship.vy += (-ship.y / starD) * starPull * dt;
  for (const body of world.bodies) {
    const pos = getBodyPosition(world, body);
    const dx = pos.x - ship.x;
    const dy = pos.y - ship.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > body.radius + 30) {
      const pull = GRAVITY.planetMu / (d * d);
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
  }

  // --- drag, speed cap, move ---
  ship.vx *= 1 - SHIP.drag * dt;
  ship.vy *= 1 - SHIP.drag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // --- the star's flare zone ---
  const distStar = Math.hypot(ship.x, ship.y);
  if (distStar < GRAVITY.flareRadius + WORLD.starRadius) {
    if (!world.flareWarned) {
      log(world, 'Warning: solar flare zone. Hull taking damage.');
      world.flareWarned = true;
    }
    ship.hull -= GRAVITY.flareDamagePerSecond * dt;
  } else if (distStar > GRAVITY.flareRadius + WORLD.starRadius + 60) {
    world.flareWarned = false;
  }

  // --- collisions with bodies: a hard hit costs hull, a soft one just bounces ---
  for (const body of world.bodies) {
    const pos = getBodyPosition(world, body);
    const dx = ship.x - pos.x;
    const dy = ship.y - pos.y;
    const d = Math.hypot(dx, dy);
    const minD = body.radius + SHIP.radius;
    if (d < minD && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      const into = ship.vx * nx + ship.vy * ny;
      ship.x = pos.x + nx * minD;
      ship.y = pos.y + ny * minD;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        const damage = Math.min(20, (-into) * 0.05);
        if (damage > 2) {
          ship.hull -= damage;
          log(world, `Hull impact on ${body.name}: -${damage.toFixed(0)} hull. Ease in.`);
        }
      }
    }
  }
  // The star itself is solid too.
  if (distStar < WORLD.starRadius + SHIP.radius) {
    ship.hull -= 30 * dt;
    const nx = ship.x / (distStar || 1);
    const ny = ship.y / (distStar || 1);
    ship.x = nx * (WORLD.starRadius + SHIP.radius);
    ship.y = ny * (WORLD.starRadius + SHIP.radius);
  }

  // --- fuel pods ---
  for (const pod of world.pods) {
    if (pod.taken) continue;
    const d = Math.hypot(pod.x - ship.x, pod.y - ship.y);
    if (d < SHIP.radius + 16) {
      pod.taken = true;
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 18);
      world.stats.podsTaken += 1;
      log(world, 'Fuel pod collected: +18 fuel.');
    }
  }

  // --- scanning ---
  const candidate = scanCandidate(world);
  if (input.scan && candidate) {
    if (world.scanning !== candidate) {
      world.scanning = candidate;
      candidate.scanProgress = 0;
    }
    candidate.scanProgress += dt / MISSION.scanSeconds;
    if (candidate.scanProgress >= 1) {
      world.scanning = null;
      events |= completeScan(world, candidate);
    }
  } else {
    if (world.scanning) world.scanning.scanProgress = Math.max(0, world.scanning.scanProgress - dt * 0.4);
    world.scanning = null;
  }

  // --- docking ---
  if (input.dock) dockAtDepot(world);

  // --- endings ---
  if (ship.hull <= 0) {
    ship.hull = 0;
    world.over = true;
    world.outcome = OUTCOME_WRECKED;
    log(world, 'Hull failure. The Kestrel is lost.');
    return events | EVENT_OVER;
  }
  if (world.clock <= 0) {
    world.clock = 0;
    world.over = true;
    world.outcome = OUTCOME_TIME;
    log(world, 'Mission clock expired.');
    return events | EVENT_OVER;
  }
  if (ship.fuel <= 0 && speed < 12 && !world.over) {
    // Out of fuel and barely moving: stranded unless a rescue can be afforded.
    if (ship.credits >= MISSION.rescueCost) {
      ship.credits -= MISSION.rescueCost;
      ship.fuel = 40;
      log(world, `Rescue tug refuelled the Kestrel for ${MISSION.rescueCost} credits.`);
      events |= EVENT_STRANDED;
    } else {
      world.over = true;
      world.outcome = OUTCOME_STRANDED;
      log(world, 'Out of fuel and out of credits. The Kestrel drifts.');
      return events | EVENT_OVER;
    }
  }
  if (world.over) return events | EVENT_OVER;
  return events;
}

/** One-line summary for the end screen. */
export function outcomeText(world) {
  if (world.outcome === OUTCOME_WIN) return 'All nine targets surveyed. The Reach is mapped.';
  if (world.outcome === OUTCOME_TIME) return 'The clock ran out with targets still unmapped.';
  if (world.outcome === OUTCOME_STRANDED) return 'Out of fuel, out of credits, out of luck.';
  if (world.outcome === OUTCOME_WRECKED) return 'The Kestrel did not survive the Reach.';
  return '';
}

// Starfall Survey: every tuning number lives here, so the rules can be read in one place.
// The game is a 2D survey expedition across the Veyra Reach, a small star system with one
// star, six worlds and three anomaly sites. One ship, one mission clock, one tank of fuel.

export const VIEW = {
  width: 1280,
  height: 800,
};

export const MISSION = {
  // Mission clock, in seconds: survey everything before it runs out.
  durationSeconds: 480,
  startFuel: 100,
  maxFuel: 100,
  startHull: 100,
  maxHull: 100,
  startCredits: 40,
  // Fuel a full survey run costs if you fly badly; flying well costs far less.
  thrustFuelPerSecond: 1.8,
  autopilotFuelPerSecond: 1.8,
  scanRange: 150,
  scanSeconds: 2.5,
  dockRange: 70,
  refuelCostPerUnit: 1,
  rescueCost: 25,
};

export const SHIP = {
  radius: 11,
  thrust: 300,
  // Gentle drag so drift is visible but the ship stays controllable.
  drag: 0.12,
  maxSpeed: 420,
  turnWithMouse: true,
};

// Gravity: the star pulls hard, planets barely. Flying close to Veyra is fast and dangerous.
export const GRAVITY = {
  starMu: 52000,
  planetMu: 2600,
  // Inside this distance of the star's centre the hull takes flare damage.
  flareRadius: 170,
  flareDamagePerSecond: 6,
};

export const WORLD = {
  // Radius of the playable system, in world units.
  radius: 2600,
  starRadius: 90,
};

// The nine survey targets. `orbit` is the distance from Veyra, `speed` its angular speed.
// Discovery text is written for each body: what the survey actually finds there.
export const BODIES = [
  { id: 'aurel', name: 'Aurel', kind: 'planet', orbit: 340, speed: 0.055, radius: 34, color: '#d8a24a', accent: '#8a5f1d', points: 100, credit: 30, blurb: 'Desert world of glass dunes. Ancient riverbeds, no water left.' },
  { id: 'thess', name: 'Thess', kind: 'planet', orbit: 560, speed: 0.041, radius: 42, color: '#7fb069', accent: '#3e6b34', points: 120, credit: 35, blurb: 'Ocean world. Bioluminescent tides rise twice a day.' },
  { id: 'karg', name: 'Karg', kind: 'planet', orbit: 800, speed: 0.032, radius: 30, color: '#b5533c', accent: '#6e2a1c', points: 140, credit: 40, blurb: 'Volcanic world. Lava tubes hide warm, sheltered caves.' },
  { id: 'nim', name: 'Nim', kind: 'planet', orbit: 1060, speed: 0.026, radius: 48, color: '#e8e3d3', accent: '#9a937f', points: 160, credit: 45, blurb: 'Ice world. A frozen sea covers a warm black ocean.' },
  { id: 'orun', name: 'Orun', kind: 'gas', orbit: 1380, speed: 0.019, radius: 72, color: '#c98f5f', accent: '#7d5230', points: 180, credit: 55, blurb: 'Gas giant. Storms the size of moons, rich in helium-3.' },
  { id: 'sable', name: 'Sable', kind: 'planet', orbit: 1720, speed: 0.015, radius: 26, color: '#8d7fb8', accent: '#4c3f78', points: 200, credit: 60, blurb: 'Twilight world, tidally locked. Dawn never moves.' },
  { id: 'derelict', name: 'Derelict K-7', kind: 'station', orbit: 470, speed: 0.047, radius: 22, color: '#9aa5b1', accent: '#5a6672', points: 150, credit: 50, blurb: 'Abandoned station. Its log ends mid-sentence, 41 years ago.' },
  { id: 'monolith', name: 'The Monolith', kind: 'anomaly', orbit: 1240, speed: 0.022, radius: 18, color: '#3ec6c6', accent: '#1d7a7a', points: 250, credit: 80, blurb: 'A black slab older than the star. It hums when scanned.' },
  { id: 'comet', name: "Comet Ilya", kind: 'comet', orbit: 1980, speed: 0.011, radius: 16, color: '#a8d8ff', accent: '#5a8ab0', points: 220, credit: 70, blurb: 'A comet with a tail of frozen light. Water ice, pure.' },
];

export const BONUS = {
  // What the special finds grant, on top of points and credits.
  derelict: { label: 'Salvaged fuel tanks: +25 max fuel', maxFuel: 25 },
  monolith: { label: 'Monolith resonance: scanner range +60', scanRange: 60 },
  comet: { label: 'Comet ice refined: tank refilled', fuel: 100 },
  orun: { label: 'Helium-3 scoop: +40 credits', credits: 40 },
};

// Helios Depot, the one place to refuel: a station parked in a fixed orbit.
export const DEPOT = {
  name: 'Helios Depot',
  orbit: 660,
  speed: 0.037,
  radius: 26,
};

export const COLORS = {
  space: '#05070f',
  star: '#ffd27a',
  starCore: '#fff3c4',
  ship: '#e8f1ff',
  shipFlame: '#ffb347',
  thrustLine: '#7fd4ff',
  hudPanel: 'rgba(8, 14, 28, 0.82)',
  hudBorder: 'rgba(127, 212, 255, 0.35)',
  hudText: '#dfe9f5',
  hudDim: '#8fa3bd',
  accent: '#7fd4ff',
  warn: '#ffb347',
  danger: '#ff6b5e',
  good: '#7fe0a8',
  logText: '#c9d6e8',
};

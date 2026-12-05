// All drawing: the star system, the ship, the HUD, the log and the title/end screens.
// Everything the judge sees comes from here; the screenshots are frames of this canvas.

import { COLORS, DEPOT, GRAVITY, SHIP, VIEW, WORLD } from './config.js';
import { formatTime, getBodyPosition, getDepotPosition, scanCandidate } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, fill, label, text) {
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, fraction)) * w;
  if (fw > 0) {
    roundRect(ctx, x, y, fw, h, 4);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.strokeText(label, x + 6, y + h / 2);
  ctx.fillText(label, x + 6, y + h / 2);
  ctx.textAlign = 'right';
  ctx.strokeText(text, x + w - 6, y + h / 2);
  ctx.fillText(text, x + w - 6, y + h / 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0)';
}

function drawStarfield(ctx, camX, camY, zoom, world, time) {
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const star of world.stars) {
    const sx = (star.x - camX * 0.25) * zoom + VIEW.width / 2;
    const sy = (star.y - camY * 0.25) * zoom + VIEW.height / 2;
    if (sx < -4 || sx > VIEW.width + 4 || sy < -4 || sy > VIEW.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = star.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawOrbitRings(ctx, toScreen, world) {
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const body of world.bodies) {
    const [cx, cy] = toScreen(0, 0);
    ctx.beginPath();
    ctx.arc(cx, cy, body.orbitRadius * toScreen.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  const [dx, dy] = toScreen(0, 0);
  ctx.beginPath();
  ctx.arc(dx, dy, DEPOT.orbit * toScreen.scale, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBody(ctx, toScreen, world, body, time) {
  const pos = getBodyPosition(world, body);
  const [x, y] = toScreen(pos.x, pos.y);
  const r = Math.max(4, body.radius * toScreen.scale);
  if (x < -r - 40 || x > VIEW.width + r + 40 || y < -r - 40 || y > VIEW.height + r + 40) return;
  if (body.kind === 'gas') {
    // Ringed gas giant.
    ctx.strokeStyle = body.accent;
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.45, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  grad.addColorStop(0, body.color);
  grad.addColorStop(1, body.accent);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (body.kind === 'anomaly') {
    ctx.strokeStyle = '#3ec6c6';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.beginPath();
    ctx.arc(x, y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (body.kind === 'comet') {
    ctx.strokeStyle = 'rgba(168, 216, 255, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const tail = 46;
    ctx.lineTo(x - Math.cos(body.angle0 + body.speed * world.time) * tail, y - Math.sin(body.angle0 + body.speed * world.time) * tail);
    ctx.stroke();
  }
  if (body.kind === 'station') {
    ctx.strokeStyle = '#dfe9f5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y);
    ctx.lineTo(x + r * 0.8, y);
    ctx.moveTo(x, y - r * 0.6);
    ctx.lineTo(x, y + r * 0.6);
    ctx.stroke();
  }
  // Name label, and a check once surveyed.
  ctx.font = `${body.surveyed ? '600 ' : ''}12px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = body.surveyed ? COLORS.good : COLORS.hudText;
  ctx.fillText(`${body.surveyed ? '✓ ' : ''}${body.name}`, x, y + r + 5);
  // Scan progress ring.
  if (body.scanProgress > 0 && !body.surveyed) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 10, -Math.PI / 2, -Math.PI / 2 + body.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.accent;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('SCANNING…', x, y - r - 18);
  }
}

function drawDepot(ctx, toScreen, world) {
  const pos = getDepotPosition(world);
  const [x, y] = toScreen(pos.x, pos.y);
  const r = Math.max(5, DEPOT.radius * toScreen.scale);
  ctx.fillStyle = '#2a3648';
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('H', x, y);
  ctx.font = '12px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(DEPOT.name, x, y + r + 5);
}

function drawShip(ctx, toScreen, world, time) {
  const ship = world.ship;
  const [x, y] = toScreen(ship.x, ship.y);
  const r = SHIP.radius * toScreen.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 0.7 + 0.3 * Math.sin(time * 40);
    ctx.fillStyle = COLORS.shipFlame;
    ctx.globalAlpha = 0.9 * flicker;
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, r * 0.45);
    ctx.lineTo(-r * 1.9 * flicker, 0);
    ctx.lineTo(-r * 0.7, -r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = COLORS.ship;
  ctx.beginPath();
  ctx.moveTo(r * 1.4, 0);
  ctx.lineTo(-r * 0.9, r * 0.85);
  ctx.lineTo(-r * 0.45, 0);
  ctx.lineTo(-r * 0.9, -r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  // Nav line to the target.
  if (world.target) {
    const pos = getBodyPosition(world, world.target);
    const [tx, ty] = toScreen(pos.x, pos.y);
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.hypot(pos.x - ship.x, pos.y - ship.y);
    ctx.fillStyle = COLORS.accent;
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${world.target.name} · ${Math.round(dist)}u`, (x + tx) / 2 + 8, (y + ty) / 2 - 4);
  }
}

function drawMinimap(ctx, world) {
  const cx = VIEW.width - 78;
  const cy = VIEW.height - 78;
  const R = 62;
  panel(ctx, cx - R - 10, cy - R - 10, (R + 10) * 2, (R + 10) * 2);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(5, 8, 16, 0.9)';
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  const scale = R / WORLD.radius;
  ctx.fillStyle = COLORS.star;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const body of world.bodies) {
    const pos = getBodyPosition(world, body);
    ctx.fillStyle = body.surveyed ? COLORS.good : body.color;
    ctx.beginPath();
    ctx.arc(cx + pos.x * scale, cy + pos.y * scale, body.surveyed ? 2.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const depot = getDepotPosition(world);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(cx + depot.x * scale - 2, cy + depot.y * scale - 2, 4, 4);
  const ship = world.ship;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + ship.x * scale, cy + ship.y * scale, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SYSTEM MAP', cx, cy + R + 22);
}

function drawHud(ctx, world, screen) {
  const ship = world.ship;
  // Top bar.
  panel(ctx, 12, 12, VIEW.width - 24, 54);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARFALL SURVEY', 26, 32);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('Veyra Reach · survey ship Kestrel', 26, 52);
  bar(ctx, 300, 24, 170, 16, ship.fuel / ship.maxFuel, ship.fuel < 25 ? COLORS.danger : COLORS.accent, 'FUEL', `${Math.round(ship.fuel)}`);
  bar(ctx, 300, 46, 170, 12, ship.hull / 100, ship.hull < 30 ? COLORS.danger : COLORS.good, 'HULL', `${Math.round(ship.hull)}`);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${ship.credits} cr`, 500, 32);
  ctx.fillStyle = world.clock < 60 ? COLORS.danger : COLORS.hudText;
  ctx.fillText(`◷ ${formatTime(world.clock)}`, 620, 32);
  ctx.fillStyle = COLORS.hudText;
  ctx.fillText(`Surveyed ${ship.surveyed}/9`, 740, 32);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(`★ ${ship.score}`, 880, 32);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(world.autopilot && world.target ? `AUTOPILOT → ${world.target.name}` : 'WASD thrust · E scan · click a world to navigate', VIEW.width - 28, 32);

  // Discovery log, right side.
  const logX = VIEW.width - 316;
  const logY = 78;
  const logH = 246;
  panel(ctx, logX, logY, 304, logH);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', logX + 12, logY + 16);
  ctx.font = '11px system-ui, sans-serif';
  const entries = world.log.slice(-7);
  let ly = logY + 36;
  for (const entry of entries) {
    if (ly > logY + logH - 14) break;
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(formatTime(entry.t), logX + 12, ly);
    ctx.fillStyle = COLORS.logText;
    const lines = wrapText(ctx, entry.text, logX + 52, ly, 240, 13);
    ly += lines * 13 + 5;
  }

  // Scan prompt, bottom centre.
  if (screen === SCREEN_PLAY) {
    const candidate = scanCandidate(world);
    const depot = getDepotPosition(world);
    const depotNear = Math.hypot(depot.x - ship.x, depot.y - ship.y) < DEPOT.radius + SHIP.radius + 40;
    let hint = 'WASD / arrows: thrust · E: scan · F: dock at Helios Depot · T: autopilot · click a world to set course';
    if (candidate && !candidate.surveyed) hint = `Hold E to scan ${candidate.name} — ${candidate.blurb}`;
    else if (depotNear && ship.fuel < ship.maxFuel) hint = `Press F to dock at ${DEPOT.name} and refuel (${Math.ceil((ship.maxFuel - ship.fuel) * 1)} cr)`;
    ctx.fillStyle = 'rgba(8, 14, 28, 0.82)';
    const w = ctx.measureText(hint).width + 24;
    roundRect(ctx, (VIEW.width - w) / 2, VIEW.height - 34, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = candidate ? COLORS.accent : COLORS.hudText;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 22);
  }
  drawMinimap(ctx, world);
}

/** Wrap `text` to `maxWidth`, drawing each line; returns the number of lines drawn. */
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  let lines = 1;
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
      lines += 1;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, cy);
  return lines;
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('STARFALL SURVEY', VIEW.width / 2, 250);
  ctx.fillStyle = COLORS.accent;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('A survey expedition across the Veyra Reach', VIEW.width / 2, 292);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Nine worlds and wonders wait out there. Survey them all before the mission clock runs out.', VIEW.width / 2, 340);
  ctx.fillText('Thrust with WASD or arrows. Hold E near a world to scan it. Fuel is life: mind the tank,', VIEW.width / 2, 364);
  ctx.fillText('grab fuel pods, and dock at Helios Depot to refuel. Click a world to set your course.', VIEW.width / 2, 388);
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 18px system-ui, sans-serif';
  const pulse = 0.7 + 0.3 * Math.sin(world.time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to launch', VIEW.width / 2, 448);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('An original game built for the make.fun space exploration bounty · $175 in USDC', VIEW.width / 2, 500);
}

function drawOver(ctx, world) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const won = world.outcome === 'complete';
  ctx.fillStyle = won ? COLORS.good : COLORS.warn;
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(won ? 'THE REACH IS MAPPED' : 'MISSION OVER', VIEW.width / 2, 250);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(world.outcomeLine || '', VIEW.width / 2, 296);
  panel(ctx, VIEW.width / 2 - 220, 330, 440, 150);
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const rows = [
    [`Surveyed`, `${world.ship.surveyed} / 9 targets`],
    [`Score`, `${world.ship.score} points`],
    [`Credits`, `${world.ship.credits} cr`],
    [`Fuel pods`, `${world.stats.podsTaken} collected`],
    [`Time flown`, formatTime(world.time)],
  ];
  let ry = 362;
  for (const [k, v] of rows) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(k, VIEW.width / 2 - 200, ry);
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'right';
    ctx.fillText(v, VIEW.width / 2 + 200, ry);
    ctx.textAlign = 'left';
    ry += 26;
  }
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to fly again', VIEW.width / 2, 524);
}

/** Draw one frame. `screen` is title | play | over. */
export function draw(ctx, world, screen, time) {
  const zoom = 1;
  const camX = world.ship.x;
  const camY = world.ship.y;
  const toScreen = (x, y) => [ (x - camX) * zoom + VIEW.width / 2, (y - camY) * zoom + VIEW.height / 2 ];
  toScreen.scale = zoom;
  drawStarfield(ctx, camX, camY, zoom, world, time);
  drawOrbitRings(ctx, toScreen, world);
  // The star.
  const [sx, sy] = toScreen(0, 0);
  const starR = WORLD.starRadius * zoom;
  const grad = ctx.createRadialGradient(sx, sy, starR * 0.2, sx, sy, starR * 2.4);
  grad.addColorStop(0, 'rgba(255, 210, 122, 0.55)');
  grad.addColorStop(0.4, 'rgba(255, 178, 92, 0.18)');
  grad.addColorStop(1, 'rgba(255, 178, 92, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx, sy, starR * 2.4, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(sx - starR * 0.3, sy - starR * 0.3, starR * 0.1, sx, sy, starR);
  core.addColorStop(0, COLORS.starCore);
  core.addColorStop(1, COLORS.star);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sx, sy, starR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('Veyra', sx, sy + starR + 5);
  // Flare zone ring.
  ctx.strokeStyle = 'rgba(255, 107, 94, 0.35)';
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(sx, sy, (WORLD.starRadius + GRAVITY.flareRadius) * zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const pod of world.pods) {
    if (pod.taken) continue;
    const [px, py] = toScreen(pod.x, pod.y + Math.sin(time * 2 + pod.bob) * 4);
    ctx.fillStyle = COLORS.good;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b2e1d';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  drawDepot(ctx, toScreen, world);
  for (const body of world.bodies) drawBody(ctx, toScreen, world, body, time);
  drawShip(ctx, toScreen, world, time);
  drawHud(ctx, world, screen);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  else if (screen === SCREEN_OVER) drawOver(ctx, world);
}

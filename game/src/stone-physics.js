// stone-physics.js — granite on pebbled ice. Pure simulation, no DOM:
// the same code slides stones in the browser, draws the aim preview,
// lets the AI skip solve its throws, and runs under Node in tests.
//
// Coordinates are canvas pixels. The sheet runs left (hack) to right
// (house). A stone carries position, velocity, spin (+1 curls toward
// the bottom of the sheet, -1 toward the top) and rotation for drawing.

export const SHEET = {
  left: 70, right: 1210, top: 96, bottom: 648,
  centerY: 372,
  hackX: 170,
  hogX: 430,          // near hog line: stop short of it and the stone is out
  houseX: 1010, houseY: 372,
  houseR: 112,        // outer (12-foot) ring
  backX: 1146,        // back line: cross it fully and the stone is out
  sideTop: 118, sideBottom: 626,
};
export const STONE_R = 16;
export const FRICTION = 78;        // px/s^2, plain ice
export const SWEPT_FRICTION = 46;  // brushed ice is faster ice
const CURL = 10.5;                 // lateral accel at full curl, px/s^2
const RESTITUTION = 0.92;          // granite clacks, barely squashes
const STOP_SPEED = 4;              // below this a stone is at rest

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 0, angle: 0,
    moving: false, out: false, touched: false, swept: false,
    trail: [], fade: 1,
  };
}

export function launch(stone, angleRad, speed, spin) {
  stone.vx = Math.cos(angleRad) * speed;
  stone.vy = Math.sin(angleRad) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.touched = false;
  stone.trail.length = 0;
}

// Speed that stops a stone after travelling `dist` on plain ice —
// the draw-weight formula both the power meter and the AI lean on.
export function drawSpeed(dist) {
  return Math.sqrt(2 * FRICTION * Math.max(0, dist));
}

function stepStone(s, dt, sweeping) {
  if (!s.moving) return;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed <= STOP_SPEED) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  // Curl: lateral acceleration perpendicular to travel, growing as the
  // stone slows (that late bend is the whole sport). Sweeping straightens.
  const curlAmt = CURL * Math.min(1, Math.max(0.22, 1.15 - speed / 650))
    * (sweeping ? 0.55 : 1);
  const px = -uy * s.spin, py = ux * s.spin;
  s.vx += px * curlAmt * dt;
  s.vy += py * curlAmt * dt;
  const friction = sweeping ? SWEPT_FRICTION : FRICTION;
  const ns = Math.max(0, speed - friction * dt);
  if (ns <= STOP_SPEED && speed < 60) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  const scale = ns / speed;
  s.vx *= scale; s.vy *= scale;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * (0.35 + speed / 900);
  s.swept = sweeping;
}

function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy, min = STONE_R * 2;
  if (d2 >= min * min || d2 === 0) return false;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  // Separate the overlap, split evenly.
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  // Equal masses: exchange the normal component of velocity (x restitution).
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const rel = rvx * nx + rvy * ny;
  if (rel < 0) {
    const j = -(1 + RESTITUTION) / 2 * rel;
    a.vx -= j * nx; a.vy -= j * ny;
    b.vx += j * nx; b.vy += j * ny;
    a.moving = Math.hypot(a.vx, a.vy) > STOP_SPEED;
    b.moving = Math.hypot(b.vx, b.vy) > STOP_SPEED;
    // A struck stone picks up a whisper of the striker's rotation.
    b.spin = a.spin * 0.35;
  }
  a.touched = true; b.touched = true;
  return Math.abs(rel);
}

// Advance every stone. `sweepingId` is the stone being brushed (or null).
// Returns collision strengths this step, for the clack sound.
export function stepStones(stones, dt, sweepingId = null) {
  const clacks = [];
  const sub = 4, h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.out) continue;
      stepStone(s, h, s === sweepingId && s.moving);
    }
    for (let a = 0; a < stones.length; a++) {
      for (let b = a + 1; b < stones.length; b++) {
        if (stones[a].out || stones[b].out) continue;
        if (!stones[a].moving && !stones[b].moving) continue;
        const hit = collide(stones[a], stones[b]);
        if (hit) clacks.push(hit);
      }
    }
  }
  for (const s of stones) {
    if (s.out) continue;
    if (s.moving && (s.trail.length === 0 ||
        Math.hypot(s.x - s.trail[s.trail.length - 1].x,
                   s.y - s.trail[s.trail.length - 1].y) > 14)) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
    // Out of play: over the back line or off either side.
    if (s.x - STONE_R > SHEET.backX || s.y < SHEET.sideTop || s.y > SHEET.sideBottom) {
      s.out = true; s.moving = false;
    }
  }
  return clacks;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.out);
}

// Simulate a throw on empty ice (aim preview + AI solver). Returns the
// resting point and a sampled path.
export function simulateThrow(angleRad, speed, spin, fromX = SHEET.hackX, fromY = SHEET.centerY) {
  const ghost = makeStone('ghost', fromX, fromY);
  launch(ghost, angleRad, speed, spin);
  const path = [{ x: ghost.x, y: ghost.y }];
  let t = 0;
  while (ghost.moving && t < 14) {
    stepStone(ghost, 1 / 120, false);
    t += 1 / 120;
    if (path.length === 0 ||
        Math.hypot(ghost.x - path[path.length - 1].x,
                   ghost.y - path[path.length - 1].y) > 26) {
      path.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.x - STONE_R > SHEET.backX) break;
  }
  return { x: ghost.x, y: ghost.y, path, time: t };
}

// Who is counting, and by how much. Only stones touching the house count;
// the team with the closest stone scores one per stone closer than the
// opponent's best. Returns { team: 'red'|'blue'|null, points, counting[] }.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((s) => !s.out &&
      Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) <= SHEET.houseR + STONE_R)
    .map((s) => ({ s, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].s.team;
  const counting = [];
  for (const e of inHouse) {
    if (e.s.team !== winner) break;
    counting.push(e.s);
  }
  return { team: winner, points: counting.length, counting };
}

// The stone currently sitting shot (closest to the button), or null.
export function shotStone(stones) {
  let best = null, bestD = Infinity;
  for (const s of stones) {
    if (s.out) continue;
    const d = Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
    if (d <= SHEET.houseR + STONE_R && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

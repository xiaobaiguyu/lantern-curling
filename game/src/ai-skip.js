// ai-skip.js — Glacier Blue's skip. Reads the house like a curler:
// take out shot stone when red is counting, draw to the button when
// the house is open, tuck a guard in front when protecting a lead.
// Throws are solved against the real physics (simulate, correct the
// angle for curl, repeat), then honest human error is added.

import { SHEET, STONE_R, drawSpeed, simulateThrow, shotStone } from './stone-physics.js';
import { stonesLeft } from './match-state.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

// Solve angle+speed so an unobstructed stone rests at (tx, ty).
function solveDraw(tx, ty, spin) {
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.centerY);
  let speed = drawSpeed(dist);
  let angle = Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX);
  for (let i = 0; i < 5; i++) {
    const rest = simulateThrow(angle, speed, spin);
    const errY = ty - rest.y, errX = tx - rest.x;
    angle += errY / dist;                       // nudge line for curl
    speed += errX * 0.14;                       // nudge weight
  }
  return { angle, speed };
}

// Solve a takeout: arrive at the target still carrying pace.
function solveTakeout(tx, ty, spin, carry) {
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.centerY);
  let speed = Math.sqrt(drawSpeed(dist) ** 2 + carry * carry);
  let angle = Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX);
  for (let i = 0; i < 5; i++) {
    // Where would it be when it reaches the target's x? Approximate with
    // the resting point of a draw-weight version of the same line.
    const probe = simulateThrow(angle, drawSpeed(dist), spin);
    angle += (ty - probe.y) / dist;
  }
  return { angle, speed };
}

export function planThrow(m) {
  const shot = shotStone(m.stones);
  const blueLeft = stonesLeft(m, 'blue');
  const redCounting = shot && shot.team === 'red';
  const spin = Math.random() < 0.5 ? 1 : -1;
  let plan;

  if (redCounting && blueLeft <= 4) {
    // Hit and roll: knock shot stone out, try to stay.
    plan = { ...solveTakeout(shot.x, shot.y, spin, 210), spin, call: 'Takeout!' };
  } else if (shot && shot.team === 'blue' && m.score.blue >= m.score.red
             && blueLeft >= 4 && Math.random() < 0.55) {
    // Protecting shot stone: guard the front of the house.
    const gy = SHEET.centerY + (shot.y >= SHEET.centerY ? 34 : -34);
    plan = { ...solveDraw(SHEET.houseX - SHEET.houseR - 66, gy, spin), spin, call: 'Guard up' };
  } else if (redCounting) {
    // Early end: freeze / draw around rather than blast.
    const ty = shot.y + (shot.y >= SHEET.centerY ? -STONE_R * 2.1 : STONE_R * 2.1);
    plan = { ...solveDraw(shot.x - 6, ty, spin), spin, call: 'Draw around' };
  } else {
    // Open house: draw to the button, shaded to one side.
    const shade = (Math.random() - 0.5) * 36;
    plan = { ...solveDraw(SHEET.houseX - 8, SHEET.centerY + shade, spin), spin, call: 'Draw to the button' };
  }

  // Human error: line ~0.7 degrees, weight ~3.3%.
  plan.angle += gauss() * 0.0125;
  plan.speed *= 1 + gauss() * 0.033;
  plan.sweep = Math.random() < 0.7;   // blue's sweepers wake up sometimes
  return plan;
}

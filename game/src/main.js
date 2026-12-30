// main.js — LANTERN CURLING. You are Lantern Red; Glacier Blue's skip
// answers every stone. Aim with the mouse, hold to charge weight,
// release to throw, then sweep your stone home. Four ends, hammer to
// whoever didn't score, closest stone to the button takes the points.

import { SHEET, STONE_R, makeStone, launch, stepStones, anyMoving,
         scoreEnd, shotStone, drawSpeed } from './stone-physics.js';
import { newMatch, startEnd, placeStone, settleStone, bankEnd, TEAMS } from './match-state.js';
import { planThrow } from './ai-skip.js';
import { createInput } from './input-controller.js';
import { drawBackdrop, drawSheet, drawStone, drawAim, drawBrush, drawParticles }
  from './sheet-renderer.js';
import { drawHud, drawBottomBar, drawBanner, drawTitle, drawMatchOver,
         powerToSpeed, DRAW_POWER } from './hud-overlay.js';
import * as audio from './audio-synth.js';

const canvas = document.getElementById('curling-canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const speedMul = Math.min(6, Math.max(0.25, parseFloat(params.get('speed')) || 1));
const shotScene = params.get('shot');

const m = newMatch();
const particles = [];
let aimOffset = 0, mouseAimed = false, toast = '', toastT = 0;
let endScoreTimer = 0, pendingNext = null, frozen = false, sweepSoundT = 0;

function poseTitle() {
  m.phase = 'title';
  m.stones = [
    Object.assign(makeStone('red', 1000, 358), { angle: 0.6 }),
    Object.assign(makeStone('blue', 1048, 400), { angle: -0.4 }),
    Object.assign(makeStone('red', 956, 406), { angle: 1.2 }),
    Object.assign(makeStone('blue', 876, 336), { angle: 0.2 }),
    Object.assign(makeStone('red', 1072, 326), { angle: -1.0 }),
    Object.assign(makeStone('blue', 990, 452), { angle: 0.9 }),
  ];
  m.thrown = { red: 3, blue: 3 };
}

function startMatch() {
  Object.assign(m, newMatch());
  startEnd(m);
  aimOffset = 0;
}

function throwStone(team, angle, speed, spin) {
  const s = placeStone(m, team);
  launch(s, angle, speed, spin);
  m.phase = 'sliding';
  m.power = 0;
  audio.releaseSound();
  return s;
}

function currentAimAngle(input) {
  let base = 0;
  if (mouseAimed) {
    base = Math.atan2(input.mouseY - SHEET.centerY,
                      Math.max(60, input.mouseX - SHEET.hackX));
  }
  return Math.max(-0.24, Math.min(0.24, base + aimOffset));
}

const input = createInput(canvas, {
  press() {
    audio.ensureAudio();
    if (frozen) return;
    if (m.phase === 'title' || m.phase === 'matchOver') { startMatch(); return; }
    if (m.phase === 'aim') { m.phase = 'charge'; m.power = 0; }
    else if (m.phase === 'sliding') input.sweepHeld = true;
  },
  release() {
    if (frozen) return;
    if (m.phase === 'charge') {
      throwStone('red', currentAimAngle(input), powerToSpeed(Math.max(0.04, m.power)), m.aimSpin);
      aimOffset = 0;
    }
    input.sweepHeld = false;
  },
  key(k, down) {
    if (down) audio.ensureAudio();
    if (frozen) return;
    if (k === ' ' && down) {
      if (m.phase === 'title' || m.phase === 'matchOver') startMatch();
      else if (m.phase === 'aim') { m.phase = 'charge'; m.power = 0; }
      else if (m.phase === 'sliding') input.sweepHeld = true;
    }
    if (k === ' ' && !down) {
      if (m.phase === 'charge') {
        throwStone('red', currentAimAngle(input), powerToSpeed(Math.max(0.04, m.power)), m.aimSpin);
        aimOffset = 0;
      }
      input.sweepHeld = false;
    }
    if (!down) return;
    if (k === 'a') m.aimSpin = -1;
    if (k === 'd') m.aimSpin = 1;
    if (k === 'arrowleft') aimOffset -= 0.004;
    if (k === 'arrowright') aimOffset += 0.004;
    if (k === 'enter' && (m.phase === 'title' || m.phase === 'matchOver')) startMatch();
    if (k === 'r') startMatch();
    if (k === 'm') { toast = audio.toggleMute() ? 'Muted' : 'Sound on'; toastT = 1.6; }
  },
});
canvas.addEventListener('mousemove', () => { mouseAimed = true; });

function finishEnd() {
  const result = scoreEnd(m.stones);
  pendingNext = bankEnd(m, result);
  m.phase = 'endScore';
  endScoreTimer = 3.4;
  if (result.team) {
    m.banner = `${TEAMS[result.team].short} SCORES ${result.points}`;
    m.bannerSub = result.team === 'red'
      ? 'Blue takes the hammer next end'
      : 'You take the hammer next end';
    audio.scoreChime(result.points);
  } else {
    m.banner = 'BLANK END';
    m.bannerSub = `${TEAMS[m.hammer].name} keeps the hammer`;
  }
  m.bannerT = 3.2;
}

function update(dt) {
  m.time += dt;
  if (m.bannerT > 0) m.bannerT -= dt;
  if (toastT > 0) toastT -= dt;
  for (const s of m.stones) if (s.out && s.fade > 0) s.fade -= dt * 0.7;

  if (m.phase === 'charge') {
    m.power = Math.min(1, m.power + dt / 1.5);
  }

  if (m.phase === 'aiAim') {
    if (!m.aiPlan) {
      m.aiPlan = planThrow(m);
      toast = `Blue calls: ${m.aiPlan.call}`;
      toastT = 1.8;
    }
    m.aiTimer += dt;
    if (m.aiTimer >= 1.2) {
      const p = m.aiPlan;
      m.aiPlan = null;
      throwStone('blue', p.angle, p.speed, p.spin);
      m.active.aiSweep = p.sweep;
    }
  }

  if (m.phase === 'sliding') {
    const active = m.active;
    let sweeping = false;
    if (active && active.moving) {
      if (active.team === 'red' && input.sweepHeld && m.sweepEnergy > 0) {
        sweeping = true;
        m.sweepEnergy = Math.max(0, m.sweepEnergy - dt * 0.42);
      } else if (active.team === 'blue' && active.aiSweep) {
        const sp = Math.hypot(active.vx, active.vy);
        sweeping = sp < 230 && active.x < SHEET.houseX - 30
          && Math.sin(m.time * 2.4) > -0.2;
      }
      if (!sweeping && active.team === 'red') {
        m.sweepEnergy = Math.min(1, m.sweepEnergy + dt * 0.3);
      }
    }
    m.sweeping = sweeping;
    if (sweeping) {
      sweepSoundT -= dt;
      if (sweepSoundT <= 0) { audio.sweepTick(); sweepSoundT = 0.09; }
    }
    const clacks = stepStones(m.stones, dt, sweeping ? active : null);
    for (const c of clacks) if (c > 18) audio.clack(c);
    const sp = active ? Math.hypot(active.vx, active.vy) : 0;
    audio.setRumble(active && active.moving ? sp : 0, sweeping);

    if (!anyMoving(m.stones)) {
      audio.setRumble(0, false);
      const what = settleStone(m);
      if (m.message) { toast = m.message; toastT = 2.2; }
      if (what === 'score') finishEnd();
    }
  } else {
    audio.setRumble(0, false);
    m.sweeping = false;
  }

  if (m.phase === 'endScore') {
    endScoreTimer -= dt;
    if (endScoreTimer <= 0) {
      if (pendingNext === 'matchOver') {
        m.phase = 'matchOver';
        audio.fanfare(m.winner === 'red');
      } else {
        startEnd(m);
      }
      pendingNext = null;
    }
  }
}

function prompt() {
  switch (m.phase) {
    case 'title': return '🏮 You are LANTERN RED — click or press ENTER to play';
    case 'aim': return '🎯 YOUR THROW — mouse aims, A/D curl, HOLD mouse/SPACE for weight';
    case 'charge': return '💪 RELEASE to throw — green zone is draw weight to the button';
    case 'sliding':
      return m.active && m.active.team === 'red'
        ? '🧹 HOLD SPACE / mouse to SWEEP — faster, straighter ice!'
        : '🔵 Blue stone sliding…';
    case 'aiAim': return '🔵 Glacier Blue is lining up…';
    case 'endScore': return '📏 Measuring the house…';
    case 'matchOver': return m.winner === 'red' ? '🏆 You win the lantern!' : 'Blue takes this one — press R';
    default: return '';
  }
}

function render() {
  drawBackdrop(ctx, W, H, m.time);
  drawSheet(ctx);

  const counting = m.phase === 'endScore' && m.lastResult
    ? new Set(m.lastResult.counting) : new Set();
  const shot = (m.phase === 'aim' || m.phase === 'charge' || m.phase === 'aiAim')
    ? shotStone(m.stones) : null;

  // Aim preview under the stones.
  if (m.phase === 'aim' || m.phase === 'charge') {
    const speed = m.phase === 'charge'
      ? powerToSpeed(Math.max(0.04, m.power))
      : powerToSpeed(DRAW_POWER);
    drawAim(ctx, currentAimAngle(input), speed, m.aimSpin, 'rgba(226,59,59,.95)');
    const ghost = makeStone('red', SHEET.hackX, SHEET.centerY);
    ghost.angle = m.aimSpin * 0.5;
    drawStone(ctx, ghost);
  }
  if (m.phase === 'aiAim' && m.aiPlan) {
    drawAim(ctx, m.aiPlan.angle, m.aiPlan.speed, m.aiPlan.spin, 'rgba(43,111,226,.9)');
    const ghost = makeStone('blue', SHEET.hackX, SHEET.centerY);
    drawStone(ctx, ghost);
  }

  for (const s of m.stones) {
    drawStone(ctx, s, { counting: counting.has(s), shot: s === shot });
  }
  if (m.phase === 'sliding' && m.sweeping && m.active && m.active.moving) {
    drawBrush(ctx, m.active, m.time, particles);
  }
  drawParticles(ctx, particles, 1 / 60);

  drawHud(ctx, m, W);
  drawBottomBar(ctx, m, W, H, prompt());

  // Sweep energy while your stone slides.
  if (m.phase === 'sliding' && m.active && m.active.team === 'red') {
    const bw = 240, bx = W / 2 - bw / 2, by = H - 82;
    ctx.fillStyle = 'rgba(8,24,38,.8)';
    ctx.beginPath(); ctx.roundRect(bx - 8, by - 8, bw + 16, 30, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 13, 6); ctx.fill();
    ctx.fillStyle = m.sweeping ? '#ffb054' : '#5edc96';
    ctx.beginPath(); ctx.roundRect(bx, by, Math.max(8, m.sweepEnergy * bw), 13, 6); ctx.fill();
    ctx.fillStyle = '#fff7e6';
    ctx.font = 'bold 11px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SWEEP ENERGY', W / 2, by + 7);
  }

  if (toastT > 0 && toast) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, toastT);
    ctx.font = 'bold 19px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(toast).width + 36;
    ctx.fillStyle = 'rgba(8,24,38,.85)';
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 88, tw, 36, 10); ctx.fill();
    ctx.fillStyle = '#fff7e6';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(toast, W / 2, 107);
    ctx.restore();
  }

  drawBanner(ctx, m, W, H);
  if (m.phase === 'title') drawTitle(ctx, m, W, H, m.time);
  if (m.phase === 'matchOver') drawMatchOver(ctx, m, W, H);
}

// --- Screenshot scenes: real game states, posed (?shot=cover|aim|house|win)
function poseShot(name) {
  Object.assign(m, newMatch());
  if (name === 'cover') {
    m.end = 3; m.score = { red: 3, blue: 2 }; m.hammer = 'red';
    m.endScores = [{ red: 2, blue: 0 }, { red: 1, blue: 2 }];
    m.stones = [
      Object.assign(makeStone('blue', 1016, 366), { angle: 0.4 }),
      Object.assign(makeStone('red', 968, 412), { angle: -0.8 }),
      Object.assign(makeStone('blue', 1062, 420), { angle: 1.1 }),
      Object.assign(makeStone('red', 884, 330), { angle: 0.1 }),
      Object.assign(makeStone('blue', 930, 318), { angle: -0.3 }),
    ];
    m.thrown = { red: 3, blue: 3 };
    const s = placeStone(m, 'red');
    s.x = 596; s.y = 398;
    launch(s, -0.045, 292, -1);
    m.phase = 'sliding';
    m.sweeping = true; m.sweepEnergy = 0.78;
    input.sweepHeld = true;
    m.banner = ''; m.bannerT = 0;
  } else if (name === 'aim') {
    m.end = 2; m.score = { red: 2, blue: 1 }; m.hammer = 'blue';
    m.endScores = [{ red: 2, blue: 1 }];
    m.stones = [
      Object.assign(makeStone('blue', 1006, 380), { angle: 0.5 }),
      Object.assign(makeStone('red', 952, 338), { angle: -0.6 }),
      Object.assign(makeStone('blue', 884, 402), { angle: 0.9 }),
      Object.assign(makeStone('red', 1058, 344), { angle: 0.2 }),
    ];
    m.thrown = { red: 2, blue: 3 };
    m.turn = 'red';
    m.phase = 'charge';
    m.power = DRAW_POWER + 0.03;
    m.aimSpin = -1;
    input.mouseX = 1010; input.mouseY = 420; mouseAimed = true;
    frozen = true;
  } else if (name === 'house') {
    m.end = 3; m.score = { red: 5, blue: 2 }; m.hammer = 'blue';
    m.endScores = [{ red: 2, blue: 0 }, { red: 1, blue: 2 }, { red: 2, blue: 0 }];
    m.stones = [
      Object.assign(makeStone('red', 1004, 364), { angle: 0.7 }),
      Object.assign(makeStone('red', 962, 402), { angle: -0.5 }),
      Object.assign(makeStone('blue', 1046, 330), { angle: 1.0 }),
      Object.assign(makeStone('blue', 920, 316), { angle: 0.3 }),
      Object.assign(makeStone('red', 1080, 414), { angle: -1.2 }),
      Object.assign(makeStone('blue', 872, 430), { angle: 0.8 }),
    ];
    m.thrown = { red: 6, blue: 6 };
    m.lastResult = scoreEnd(m.stones);
    m.phase = 'endScore';
    m.banner = 'RED SCORES 2';
    m.bannerSub = 'Blue takes the hammer next end';
    m.bannerT = 2.0;
    frozen = true;
  } else if (name === 'win') {
    m.end = 4; m.score = { red: 6, blue: 4 }; m.hammer = 'blue';
    m.endScores = [
      { red: 2, blue: 0 }, { red: 0, blue: 2 },
      { red: 3, blue: 0 }, { red: 1, blue: 2 },
    ];
    m.winner = 'red';
    m.stones = [
      Object.assign(makeStone('red', 1008, 370), { angle: 0.6 }),
      Object.assign(makeStone('blue', 1052, 404), { angle: -0.4 }),
      Object.assign(makeStone('red', 958, 330), { angle: 1.1 }),
      Object.assign(makeStone('blue', 910, 428), { angle: 0.2 }),
    ];
    m.thrown = { red: 6, blue: 6 };
    m.phase = 'matchOver';
    frozen = true;
  }
}

if (shotScene) poseShot(shotScene);
else poseTitle();

// Test hook: state + programmatic throw, used by capture-and-test.mjs.
window.__lantern = {
  state: m,
  start: startMatch,
  throwNow(angle, power, spin) {
    if (m.phase !== 'aim' && m.phase !== 'charge') return false;
    throwStone('red', angle, powerToSpeed(power), spin);
    return true;
  },
  drawPower: DRAW_POWER,
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * speedMul;
  last = now;
  if (!frozen) update(dt);
  else m.time += dt;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

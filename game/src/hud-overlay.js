// hud-overlay.js — scoreboard, hammer, stones left, power meter and
// the prompts. Everything a viewer needs is on the first screen:
// which end, who is winning, who holds the hammer, what to do next.

import { SHEET, drawSpeed } from './stone-physics.js';
import { TEAMS, ENDS, STONES_PER_END, stonesLeft } from './match-state.js';

export const POWER_MIN = 200, POWER_MAX = 610;   // px/s at meter 0..1
export const powerToSpeed = (p) => POWER_MIN + p * (POWER_MAX - POWER_MIN);
export const DRAW_POWER = (drawSpeed(SHEET.houseX - SHEET.hackX) - POWER_MIN)
  / (POWER_MAX - POWER_MIN);

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,24,38,.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,84,.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function hammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d4b';
  ctx.fillRect(-2.5, -2, 5, 20);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(-11, -12, 22, 11, 3); ctx.fill();
  ctx.restore();
}

function stonePips(ctx, x, y, team, left) {
  for (let i = 0; i < STONES_PER_END; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 21, y, 7.5, 0, Math.PI * 2);
    if (i < left) {
      ctx.fillStyle = TEAMS[team].color; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
}

export function drawHud(ctx, m, W) {
  // Top scoreboard bar.
  panel(ctx, 70, 14, W - 140, 62);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb054';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText('🏮 LANTERN CURLING', 92, 38);
  ctx.fillStyle = 'rgba(255,247,230,.75)';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(m.extraEnd ? 'EXTRA END' : `END ${Math.min(m.end, ENDS)} / ${ENDS}`, 92, 62);

  // Red block.
  ctx.textAlign = 'right';
  ctx.fillStyle = TEAMS.red.color;
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('LANTERN RED (YOU)', 560, 34);
  stonePips(ctx, 452, 60, 'red', stonesLeft(m, 'red'));
  if (m.hammer === 'red') hammerIcon(ctx, 584, 34, '#ffb054');
  // Big score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${m.score.red} — ${m.score.blue}`, W / 2 + 24, 46);
  // Blue block.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6ea8ff';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('GLACIER BLUE', 740, 34);
  stonePips(ctx, 742, 60, 'blue', stonesLeft(m, 'blue'));
  if (m.hammer === 'blue') hammerIcon(ctx, 898, 34, '#ffb054');

  // Per-end mini table, top-right under the bar is crowded; put it in
  // the bar's right end as tiny columns.
  if (m.endScores.length) {
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    m.endScores.forEach((row, i) => {
      const x = W - 300 + i * 34;
      ctx.fillStyle = 'rgba(255,247,230,.55)';
      ctx.fillText(`E${i + 1}`, x, 28);
      ctx.fillStyle = row.red ? '#ff8a7a' : 'rgba(255,247,230,.4)';
      ctx.fillText(String(row.red), x, 46);
      ctx.fillStyle = row.blue ? '#6ea8ff' : 'rgba(255,247,230,.4)';
      ctx.fillText(String(row.blue), x, 64);
    });
  }
}

export function drawBottomBar(ctx, m, W, H, prompt) {
  panel(ctx, 70, H - 58, W - 140, 44);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(prompt, 92, H - 36);

  // Power meter with the draw-weight zone marked.
  const mx = W - 470, my = H - 46, mw = 300, mh = 18;
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.fill();
  const zoneX = mx + (DRAW_POWER - 0.045) * mw;
  ctx.fillStyle = 'rgba(94,220,150,.55)';
  ctx.fillRect(zoneX, my, 0.09 * mw, mh);
  if (m.power > 0) {
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#5edc96'); grad.addColorStop(0.55, '#ffb054'); grad.addColorStop(1, '#e23b3b');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(mx, my, Math.max(10, m.power * mw), mh, 8); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 8); ctx.stroke();
  ctx.fillStyle = 'rgba(255,247,230,.85)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('DRAW', zoneX + 0.045 * mw, my - 9);
  ctx.textAlign = 'right';
  ctx.fillText('WEIGHT', mx - 10, H - 36);

  // Curl indicator.
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = m.aimSpin < 0 ? '#ffb054' : 'rgba(255,247,230,.45)';
  ctx.fillText('A ↖ CURL', W - 150, H - 44);
  ctx.fillStyle = m.aimSpin > 0 ? '#ffb054' : 'rgba(255,247,230,.45)';
  ctx.fillText('D ↙ CURL', W - 150, H - 26);
}

export function drawBanner(ctx, m, W, H) {
  if (m.bannerT <= 0 || !m.banner) return;
  const a = Math.min(1, m.bannerT / 0.45);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,24,38,.72)';
  ctx.beginPath(); ctx.roundRect(W / 2 - 320, H / 2 - 78, 640, 118, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,84,.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffb054';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(m.banner, W / 2, H / 2 - 34);
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(m.bannerSub, W / 2, H / 2 + 12);
  ctx.restore();
}

export function drawTitle(ctx, m, W, H, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,30,.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffb054';
  ctx.font = `bold 76px ${FONT}`;
  ctx.shadowColor = 'rgba(255,150,60,.65)'; ctx.shadowBlur = 26;
  ctx.fillText('🏮 LANTERN CURLING', W / 2, 196);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Out-curl Glacier Blue over 4 ends. Closest stone to the button scores.', W / 2, 252);
  ctx.font = `19px ${FONT}`;
  ctx.fillStyle = 'rgba(255,247,230,.92)';
  const lines = [
    '🖱  Mouse aims — hold mouse / SPACE to charge weight, release to throw',
    'A / D choose the curl  ·  ← → nudge the line  ·  hold SPACE while sliding to SWEEP',
    'Sweeping makes ice faster and straighter. You hold the hammer in End 1.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 302 + i * 32));
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2);
  ctx.fillStyle = `rgba(255,176,84,${pulse})`;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('▶  CLICK OR PRESS ENTER TO PLAY', W / 2, 452);
  ctx.restore();
}

export function drawMatchOver(ctx, m, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,18,30,.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const won = m.winner === 'red';
  ctx.fillStyle = won ? '#ffb054' : '#6ea8ff';
  ctx.font = `bold 68px ${FONT}`;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 18;
  ctx.fillText(won ? '🏆 LANTERN RED WINS!' : 'GLACIER BLUE WINS', W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff7e6';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText(`Final score  ${m.score.red} — ${m.score.blue}`, W / 2, 278);
  // End-by-end table.
  const cols = m.endScores.length;
  const tw = 64, x0 = W / 2 - (cols * tw) / 2;
  ctx.font = `bold 17px ${FONT}`;
  m.endScores.forEach((row, i) => {
    const x = x0 + i * tw + tw / 2;
    ctx.fillStyle = 'rgba(255,247,230,.6)';
    ctx.fillText(i >= ENDS ? 'EX' : `END ${i + 1}`, x, 336);
    ctx.fillStyle = '#ff8a7a'; ctx.fillText(String(row.red), x, 368);
    ctx.fillStyle = '#6ea8ff'; ctx.fillText(String(row.blue), x, 398);
  });
  ctx.fillStyle = 'rgba(255,247,230,.9)';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(won ? 'The lanterns burn brighter tonight. 🏮'
                   : 'Blue steals the night — run it back?', W / 2, 462);
  ctx.fillStyle = '#ffb054';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Press R or click for a rematch', W / 2, 512);
  ctx.restore();
}

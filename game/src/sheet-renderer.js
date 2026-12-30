// sheet-renderer.js — the lantern-lit rink, top down. Pebbled ice,
// painted house, granite stones with coloured handles, the brush and
// its sparkle trail, and the dotted line a throw will bend along.

import { SHEET, STONE_R, simulateThrow } from './stone-physics.js';
import { TEAMS } from './match-state.js';

// Deterministic pebble speckle so the ice doesn't shimmer between frames.
const pebbles = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 2600; i++) {
    pebbles.push({
      x: SHEET.left + rnd() * (SHEET.right - SHEET.left),
      y: SHEET.top + rnd() * (SHEET.bottom - SHEET.top),
      r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, W, H, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b1e2e');
  g.addColorStop(0.5, '#10293d');
  g.addColorStop(1, '#081826');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Paper lanterns strung along both boards, breathing gently.
  for (const y of [44, H - 34]) {
    for (let i = 0; i < 9; i++) {
      const x = 90 + i * 138;
      const glow = 0.75 + 0.25 * Math.sin(time * 1.6 + i * 1.3 + y);
      const rg = ctx.createRadialGradient(x, y, 2, x, y, 46);
      const warm = i % 2 === 0;
      rg.addColorStop(0, warm ? `rgba(255,176,84,${0.5 * glow})` : `rgba(255,110,90,${0.45 * glow})`);
      rg.addColorStop(1, 'rgba(255,150,80,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = warm ? '#ffb054' : '#ff7a5c';
      ctx.beginPath(); ctx.ellipse(x, y, 11, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,50,20,.55)'; ctx.lineWidth = 1;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath(); ctx.ellipse(x, y, Math.max(2, 11 - Math.abs(dx)), 13, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#7a3b14';
      ctx.fillRect(x - 4, y - 16, 8, 4);
      ctx.fillRect(x - 4, y + 12, 8, 4);
    }
  }
}

export function drawSheet(ctx) {
  const { left, right, top, bottom } = SHEET;
  // Boards.
  ctx.fillStyle = '#5a3d22';
  roundRect(ctx, left - 16, top - 16, right - left + 32, bottom - top + 32, 18);
  ctx.fill();
  ctx.fillStyle = '#6f4c2a';
  roundRect(ctx, left - 10, top - 10, right - left + 20, bottom - top + 20, 14);
  ctx.fill();
  // Ice.
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef7');
  ice.addColorStop(0.55, '#eef7fc');
  ice.addColorStop(1, '#d4e9f4');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 10);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Faint skate/slide sheen down the middle.
  const sheen = ctx.createLinearGradient(0, SHEET.centerY - 130, 0, SHEET.centerY + 130);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,.28)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, SHEET.centerY - 130, right - left, 260);

  // House: 12ft blue, 8ft white, 4ft red, button white.
  const rings = [
    [SHEET.houseR, '#2b6fe2'], [74, '#f4f9fd'], [40, '#e23b3b'], [13, '#f4f9fd'],
  ];
  for (const [r, c] of rings) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,60,90,.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, SHEET.houseR, 0, Math.PI * 2); ctx.stroke();

  // Lines: centre, tee, hog, back, sides.
  ctx.strokeStyle = 'rgba(43,111,226,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(left, SHEET.centerY); ctx.lineTo(right, SHEET.centerY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.houseX, top); ctx.lineTo(SHEET.houseX, bottom); ctx.stroke();
  ctx.strokeStyle = 'rgba(226,59,59,.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.hogX, top + 4); ctx.lineTo(SHEET.hogX, bottom - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.backX, top + 4); ctx.lineTo(SHEET.backX, bottom - 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(30,60,90,.4)'; ctx.lineWidth = 2;
  for (const y of [SHEET.sideTop, SHEET.sideBottom]) {
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }
  // Far hog line, for looks.
  ctx.strokeStyle = 'rgba(226,59,59,.35)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(SHEET.houseX - 268, top + 4); ctx.lineTo(SHEET.houseX - 268, bottom - 4); ctx.stroke();

  // Faint club watermark on the empty ice.
  ctx.save();
  ctx.translate(352, SHEET.centerY);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = 'rgba(43,111,226,.10)';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏮 LANTERN CURLING', 0, 0);
  ctx.restore();

  // Hack: two footholds at the delivery end.
  ctx.fillStyle = '#31465c';
  for (const dy of [-26, 26]) {
    roundRect(ctx, SHEET.hackX - 30, SHEET.centerY + dy - 9, 34, 18, 5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(30,60,90,.55)';
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, top + 24);
  ctx.fillText('BACK LINE', SHEET.backX - 6, top + 24);
  ctx.restore();
}

export function drawStone(ctx, s, opts = {}) {
  if (s.out && s.fade <= 0) return;
  const team = TEAMS[s.team] || TEAMS.red;
  ctx.save();
  ctx.globalAlpha = s.out ? Math.max(0, s.fade) : 1;
  // Trail of polished ice behind a sliding stone.
  if (s.trail.length > 1 && s.moving) {
    ctx.strokeStyle = 'rgba(140,185,220,.5)';
    ctx.lineWidth = STONE_R * 1.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) ctx.lineTo(p.x, p.y);
    ctx.lineTo(s.x, s.y);
    ctx.stroke();
  }
  // Shadow, granite body, running band.
  ctx.fillStyle = 'rgba(20,45,70,.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 5, STONE_R, STONE_R * 0.92, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, '#9fb2c1');
  body.addColorStop(0.65, '#64798c');
  body.addColorStop(1, '#42566a');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,255,.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R - 3.5, 0, Math.PI * 2); ctx.stroke();
  // Handle: coloured grip rotating with the stone's spin.
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5); ctx.fill();
  ctx.fillStyle = team.color;
  roundRect(ctx, -11, -4.5, 22, 6, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.save();
    ctx.strokeStyle = '#ff9a2e'; ctx.lineWidth = 3.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (opts.shot) {
    ctx.save();
    ctx.fillStyle = '#ffb054';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ SHOT', s.x, s.y - STONE_R - 9);
    ctx.restore();
  }
}

// Dotted preview of the bending line, plus a ghost where it would rest.
export function drawAim(ctx, angle, speed, spin, color) {
  const sim = simulateThrow(angle, speed, spin);
  ctx.save();
  ctx.fillStyle = color;
  sim.path.forEach((p, i) => {
    if (i === 0) return;
    ctx.globalAlpha = 0.25 + 0.55 * (i / sim.path.length);
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(sim.x, sim.y, STONE_R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(sim.x - 6, sim.y); ctx.lineTo(sim.x + 6, sim.y);
  ctx.moveTo(sim.x, sim.y - 6); ctx.lineTo(sim.x, sim.y + 6);
  ctx.stroke();
  ctx.restore();
  return sim;
}

// The brush, working the ice just ahead of the stone, sparkles flying.
export function drawBrush(ctx, stone, time, particles) {
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const wiggle = Math.sin(time * 26) * 13;
  const bx = stone.x + ux * (STONE_R + 17) - uy * wiggle;
  const by = stone.y + uy * (STONE_R + 17) + ux * wiggle;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + Math.sin(time * 26) * 0.16);
  // Handle reaching back toward the sweeper.
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, 66); ctx.stroke();
  // Brush head + bristles.
  ctx.fillStyle = '#e23b3b';
  roundRect(ctx, -24, -6, 48, 12, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,.95)'; ctx.lineWidth = 2;
  for (let i = -20; i <= 20; i += 5) {
    ctx.beginPath(); ctx.moveTo(i, 6); ctx.lineTo(i + Math.sin(time * 30 + i) * 3, 15); ctx.stroke();
  }
  ctx.restore();
  // Ice sparkles kicked up by the brush.
  if (particles && Math.random() < 0.85) {
    particles.push({
      x: bx + (Math.random() - 0.5) * 44, y: by + (Math.random() - 0.5) * 16,
      vx: -ux * 30 + (Math.random() - 0.5) * 60,
      vy: -uy * 30 + (Math.random() - 0.5) * 60,
      life: 0.55, max: 0.55,
    });
  }
}

export function drawParticles(ctx, particles, dt) {
  ctx.save();
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = (p.life / p.max) * 0.9;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

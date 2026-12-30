// audio-synth.js — every sound synthesised with WebAudio: the low
// rumble of granite on pebble, the clack of a takeout, brush swishes,
// a chime when points are banked. No audio files, works offline.

let ctx = null, master = null, muted = false;
let rumbleGain = null, rumbleFilter = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise = stone rumble; gain follows stone speed.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;      // brown-ish
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass'; rumbleFilter.frequency.value = 320;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  src.connect(rumbleFilter).connect(rumbleGain).connect(master);
  src.start();
}

export function setRumble(speed, sweeping) {
  if (!ctx || muted) return;
  const g = Math.min(0.5, speed / 900) * (speed > 6 ? 1 : 0);
  rumbleGain.gain.setTargetAtTime(g, ctx.currentTime, 0.08);
  rumbleFilter.frequency.setTargetAtTime(
    240 + speed * 0.7 + (sweeping ? 500 : 0), ctx.currentTime, 0.08);
}

function blip(freq, dur, type = 'sine', vol = 0.25, slideTo = null) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(master);
  o.start(); o.stop(ctx.currentTime + dur);
}

export function clack(strength) {
  if (!ctx || muted) return;
  const v = Math.min(0.6, 0.12 + strength / 500);
  blip(1900 + Math.random() * 500, 0.07, 'triangle', v, 700);
  blip(340, 0.09, 'sine', v * 0.8, 180);
}

export function releaseSound() { blip(520, 0.16, 'sine', 0.14, 880); }
export function sweepTick() { blip(2600 + Math.random() * 800, 0.045, 'sawtooth', 0.028, 1500); }
export function scoreChime(points) {
  for (let i = 0; i < Math.max(1, points); i++) {
    setTimeout(() => blip(660 + i * 160, 0.32, 'sine', 0.22), i * 130);
  }
}
export function fanfare(win) {
  const notes = win ? [523, 659, 784, 1046] : [392, 370, 330, 262];
  notes.forEach((n, i) => setTimeout(() => blip(n, 0.42, 'triangle', 0.24), i * 170));
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

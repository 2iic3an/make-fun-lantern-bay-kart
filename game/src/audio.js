// Fully synthesized WebAudio: engine, drift, items, countdown, fanfare.
// No audio files; the bay hums on oscillators and filtered noise.

let ctx = null;
let master = null;
let engineOsc = null, engineGain = null, engineFilter = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Player engine: two detuned saws through a lowpass, pitch follows speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 70;
  const sub = ctx.createOscillator();
  sub.type = 'square';
  sub.frequency.value = 35;
  engineFilter = ctx.createBiquadFilter();
  engineFilter.type = 'lowpass';
  engineFilter.frequency.value = 500;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(engineFilter);
  sub.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(master);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub;
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function engineSound(speedRatio, drifting, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const rpm = 65 + speedRatio * 190 + (drifting ? 26 : 0);
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
  engineOsc._sub.frequency.setTargetAtTime(rpm / 2, t, 0.05);
  engineFilter.frequency.setTargetAtTime(420 + speedRatio * 1500, t, 0.08);
  engineGain.gain.setTargetAtTime(racing ? 0.055 + speedRatio * 0.05 : 0, t, 0.1);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, freqFrom, freqTo, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
  f.frequency.setValueAtTime(freqFrom, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, freqTo), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

export const sfx = {
  countdown(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12); },
  pickup() { tone(660, 0.12, 'triangle', 0.18); tone(990, 0.16, 'triangle', 0.18, null, 0.07); tone(1320, 0.2, 'sine', 0.14, null, 0.14); },
  boost() { noiseBurst(0.55, 0.22, 300, 2400); tone(220, 0.5, 'sawtooth', 0.06, 660); },
  driftTier(tier) { tone(tier > 1 ? 1180 : 840, 0.14, 'triangle', 0.14); },
  shield() { tone(520, 0.35, 'sine', 0.16, 780); },
  anchor() { tone(300, 0.2, 'square', 0.1, 140); noiseBurst(0.15, 0.1, 900, 300, 0.05); },
  gull() { tone(1500, 0.3, 'sawtooth', 0.05, 900); tone(1700, 0.22, 'sawtooth', 0.04, 1100, 0.12); },
  spin() { tone(700, 0.55, 'triangle', 0.16, 120); noiseBurst(0.4, 0.12, 1600, 300); },
  bump() { noiseBurst(0.12, 0.16, 500, 160); tone(110, 0.14, 'sine', 0.18, 60); },
  lap() { tone(784, 0.16, 'triangle', 0.16); tone(1046, 0.24, 'triangle', 0.16, null, 0.12); },
  finalLap() { [659, 784, 988, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, null, i * 0.11)); },
  overtake() { tone(880, 0.1, 'sine', 0.08, 1174); },
  fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      tone(f, 0.34, 'triangle', 0.17, null, i * 0.15));
    noiseBurst(0.8, 0.05, 3000, 5000, 0.3);
  },
  click() { tone(700, 0.07, 'triangle', 0.1); },
};

// LANTERN BAY KART GP — race state, kart physics, AI rivals, items.
// Eight karts, three laps, one pier shortcut, and a sunset to beat.
import { CENTERLINE, N, ROAD_HALF, TRACK_LENGTH, ITEM_ROWS, BOOST_PADS, nearestOnTrack, onShortcut, pointAt, seededRandom } from './track.js';
import { drawWorld, drawKart, drawParticles, drawHazards, drawHUD, drawBanner, ordinal, formatTime, ITEM_INFO } from './render.js';
import { ensureAudio, engineSound, setMuted, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280, H = 720;
canvas.width = W; canvas.height = H;

const TOTAL_LAPS = 3;
const RACERS = [
  { name: 'YOU', color: '#e83e4d', colorLight: '#ff8a94', colorDark: '#a11f2e', suit: '#ffd23c' },
  { name: 'Maren', color: '#2e9be6', colorLight: '#8fd4ff', colorDark: '#176a9e', suit: '#f2ead8' },
  { name: 'Tomas', color: '#37b24d', colorLight: '#8ce8a2', colorDark: '#1f7a33', suit: '#26303f' },
  { name: 'Ines', color: '#9775fa', colorLight: '#c5b3ff', colorDark: '#6642c4', suit: '#ffe3ec' },
  { name: 'Bodhi', color: '#f59b23', colorLight: '#ffc46b', colorDark: '#b56a0d', suit: '#2c4a3a' },
  { name: 'Sable', color: '#343a46', colorLight: '#7d8798', colorDark: '#171c24', suit: '#ffcf5c' },
  { name: 'Yuna', color: '#ff7eb6', colorLight: '#ffb8d4', colorDark: '#c44a82', suit: '#fff3d6' },
  { name: 'Otto', color: '#12b5a5', colorLight: '#6fe8da', colorDark: '#0a7a6f', suit: '#f2ead8' },
];

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const rng = seededRandom(Number(params.get('seed') || 7) * 7919 + 13);

const state = {
  phase: 'title', // title | countdown | racing | finished
  time: 0,
  raceTime: 0,
  countdownT: 0,
  totalLaps: TOTAL_LAPS,
  karts: [],
  crates: new Map(),
  anchors: [],
  gulls: [],
  particles: [],
  banner: null,
  bannerT: 0,
  shake: 0,
  paused: false,
  playerFinish: null,
};
const cam = { x: 900, y: 1500, w: W, h: H, zoom: 1 };
const keys = new Set();

function makeKart(def, i) {
  // Grid: two columns behind the line, player starts 4th — work to do.
  const order = [3, 0, 1, 2, 4, 5, 6, 7];
  const slot = order[i];
  const row = Math.floor(slot / 2), col = slot % 2;
  const back = 90 + row * 86;
  const idx = N - Math.round(back / (TRACK_LENGTH / N));
  const p = pointAt(idx, col === 0 ? -42 : 42);
  return {
    ...def,
    number: i + 1,
    isPlayer: i === 0,
    x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
    steerVis: 0, trackIndex: p.index, lateral: col === 0 ? -42 : 42,
    progress: -back - col * 3, lap: 1, position: slot + 1, finished: false, finishTime: null,
    item: null, rouletteT: 0, shield: false,
    boostT: 0, spinT: 0, spinAngle: 0, hopT: 0, invulnT: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTierAnnounced: 0,
    offroad: false, onPier: false,
    skill: i === 0 ? 1 : 0.90 + rng() * 0.085,
    lineOffset: (rng() - 0.5) * 70,
    aggression: 0.4 + rng() * 0.6,
    itemTimer: 2 + rng() * 5,
    lapStart: 0, bestLap: null, lastLap: null,
    aiSeed: rng() * 100,
  };
}

function resetRace() {
  state.karts = RACERS.map(makeKart);
  state.crates = new Map();
  state.anchors = [];
  state.gulls = [];
  state.particles = [];
  state.raceTime = 0;
  state.playerFinish = null;
  state.banner = null;
  updatePositions();
  snapCamera(true);
}

function snapCamera(instant = false) {
  const p = state.karts[0];
  const look = 130;
  const tx = p.x + Math.cos(p.angle) * look * Math.min(1, Math.abs(p.speed) / 380);
  const ty = p.y + Math.sin(p.angle) * look * Math.min(1, Math.abs(p.speed) / 380);
  if (instant) { cam.x = tx; cam.y = ty; }
  else { cam.x += (tx - cam.x) * 0.085; cam.y += (ty - cam.y) * 0.085; }
}

function showBanner(text, sub = '', color = '#ffd23c', dur = 2.2) {
  state.banner = { text, sub, color };
  state.bannerT = dur;
}

function spawnParticles(x, y, n, opts = {}) {
  for (let i = 0; i < n; i++) {
    const a = (opts.angle ?? rng() * Math.PI * 2) + (rng() - 0.5) * (opts.spread ?? Math.PI * 2);
    const sp = (opts.speed ?? 120) * (0.35 + rng() * 0.85);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp + (opts.vx || 0),
      vy: Math.sin(a) * sp + (opts.vy || 0),
      life: 0, maxLife: (opts.life ?? 0.6) * (0.6 + rng() * 0.8),
      size: (opts.size ?? 5) * (0.6 + rng() * 0.9),
      color: Array.isArray(opts.color) ? opts.color[Math.floor(rng() * opts.color.length)] : (opts.color || '#ffd98a'),
      kind: opts.kind || 'spark',
      rot: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 14,
      grav: opts.grav || 0,
    });
  }
  if (state.particles.length > 900) state.particles.splice(0, state.particles.length - 900);
}

// Comeback-weighted item roll: the further back, the better the crate.
function rollItem(kart) {
  const back = (kart.position - 1) / (state.karts.length - 1); // 0 leader → 1 last
  const table = [
    ['anchor', 0.30 - back * 0.14],
    ['bubble', 0.26 - back * 0.05],
    ['ember', 0.28 + back * 0.10],
    ['gull', 0.16 + back * 0.09],
  ];
  let r = rng();
  for (const [item, w] of table) { if ((r -= w) <= 0) return item; }
  return 'ember';
}

function useItem(kart) {
  if (!kart.item || kart.spinT > 0 || state.phase !== 'racing') return;
  const item = kart.item;
  kart.item = null;
  if (item === 'ember') {
    kart.boostT = Math.max(kart.boostT, 1.5);
    spawnParticles(kart.x, kart.y, 26, { color: ['#ff7a2f', '#ffc46b', '#fff3d6'], speed: 190, life: 0.55, angle: kart.angle + Math.PI, spread: 1.1 });
    if (kart.isPlayer) sfx.boost();
  } else if (item === 'bubble') {
    kart.shield = true;
    if (kart.isPlayer) sfx.shield();
  } else if (item === 'anchor') {
    const bx = kart.x - Math.cos(kart.angle) * 52;
    const by = kart.y - Math.sin(kart.angle) * 52;
    state.anchors.push({ x: bx, y: by, owner: kart, born: state.time });
    if (kart.isPlayer) sfx.anchor();
  } else if (item === 'gull') {
    const ahead = [...state.karts]
      .filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    state.gulls.push({
      x: kart.x, y: kart.y, angle: kart.angle, speed: 560,
      target: ahead || null, owner: kart, life: 5, seed: rng() * 10,
    });
    if (kart.isPlayer) sfx.gull();
  }
}

function hitKart(kart, cause) {
  if (kart.invulnT > 0 || kart.finished) return false;
  if (kart.shield) {
    kart.shield = false;
    kart.invulnT = 1.2;
    spawnParticles(kart.x, kart.y, 30, { color: ['#bfefff', '#6ecdf5', '#ffffff'], speed: 230, life: 0.6 });
    if (kart.isPlayer) { sfx.shield(); showBanner('SHIELD SAVED YOU!', cause, '#7ce7ff', 1.4); }
    return true;
  }
  kart.spinT = 1.05; // spins exactly once, then drives on
  kart.spinAngle = 0;
  kart.boostT = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.invulnT = 1.6;
  spawnParticles(kart.x, kart.y, 24, { color: ['#ffd23c', '#fff3d6', '#ff9d5c'], speed: 200, life: 0.7 });
  if (kart.isPlayer) { sfx.spin(); state.shake = 9; showBanner('SPUN OUT!', cause, '#ff8a7a', 1.4); }
  return true;
}

function updatePositions() {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => { k.position = i + 1; });
}

function playerInput() {
  const up = keys.has('arrowup') || keys.has('w');
  const down = keys.has('arrowdown') || keys.has('s');
  const left = keys.has('arrowleft') || keys.has('a');
  const right = keys.has('arrowright') || keys.has('d');
  const drift = keys.has(' ') || keys.has('shift');
  return { throttle: up ? 1 : down ? -0.72 : 0, steer: (right ? 1 : 0) - (left ? 1 : 0), drift };
}

function aiInput(kart, dt) {
  // Aim at a point ahead on the racing line; brake for curvature.
  const lookAhead = 26 + Math.abs(kart.speed) * 0.075;
  const target = pointAt(kart.trackIndex + lookAhead, kart.lineOffset * 0.72);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  let diff = desired - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const curveAhead = Math.abs(CENTERLINE[(kart.trackIndex + 34) % N].curve);
  const rubber = THREE_LAP_RUBBER(kart);
  const topSpeed = 432 * kart.skill * rubber;
  const cornerSpeed = topSpeed * Math.max(0.52, 1 - curveAhead * 0.85);
  const throttle = kart.speed < cornerSpeed ? 1 : kart.speed > cornerSpeed + 60 ? -0.4 : 0.25;
  const drift = curveAhead > 0.55 && Math.abs(kart.speed) > 300 && Math.abs(diff) > 0.24;
  // Wander the line a little so rivals don't drive in single file.
  kart.lineOffset += Math.sin(state.time * 0.35 + kart.aiSeed) * 14 * dt;
  kart.lineOffset = Math.max(-58, Math.min(58, kart.lineOffset));
  // Items: use them after a beat, gulls only with someone ahead.
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) {
    if (kart.item !== 'gull' || kart.position > 1) useItem(kart);
    kart.itemTimer = 2.5 + rng() * 4;
  }
  return { throttle, steer: Math.max(-1, Math.min(1, diff * 2.6)), drift };
}

// Gentle rubber-banding keeps the pack honest without teleporting anyone.
function THREE_LAP_RUBBER(kart) {
  const player = state.karts[0];
  const gap = kart.progress - player.progress;
  if (gap > 900) return 0.94;
  if (gap < -900) return 1.045;
  return 1;
}

function stepKart(kart, input, dt) {
  const near = nearestOnTrack(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.lateral = near.lateral;
  const pier = onShortcut(kart.x, kart.y);
  kart.onPier = !!pier;
  kart.offroad = !pier && near.dist > ROAD_HALF + 6;

  // Progress: unwrap the centreline distance so laps accumulate. The pier
  // shortcut legitimately jumps the hairpin, so big forward steps count.
  const rawS = near.s;
  const lapsDone = Math.floor((kart.progress - rawS) / TRACK_LENGTH + 0.5);
  let candidate = lapsDone * TRACK_LENGTH + rawS;
  if (candidate < kart.progress - TRACK_LENGTH * 0.5) candidate += TRACK_LENGTH;
  if (candidate > kart.progress + TRACK_LENGTH * 0.5) candidate -= TRACK_LENGTH;
  const prevProgress = kart.progress;
  kart.progress = candidate;

  // Lap bookkeeping for the player-facing counters (everyone tracked).
  const lapNow = Math.floor(Math.max(0, kart.progress) / TRACK_LENGTH) + 1;
  if (state.phase === 'racing' && lapNow > kart.lap && prevProgress > 0) {
    const lapTime = state.raceTime - kart.lapStart;
    kart.lastLap = lapTime;
    if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = state.raceTime;
    if (kart.isPlayer && lapNow <= TOTAL_LAPS) {
      if (lapNow === TOTAL_LAPS) { showBanner('FINAL LAP!', 'Bring it home', '#ff9d5c', 2.4); sfx.finalLap(); }
      else { showBanner(`LAP ${lapNow}`, `Last lap ${formatTime(lapTime)}`, '#bfe8ff', 1.8); sfx.lap(); }
    }
  }
  kart.lap = lapNow;
  if (state.phase === 'racing' && !kart.finished && kart.progress >= TOTAL_LAPS * TRACK_LENGTH) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    if (kart.isPlayer) finishRace();
  }

  // --- driving model: velocity with grip, drift breaks the rear loose ---
  const forward = { x: Math.cos(kart.angle), y: Math.sin(kart.angle) };
  const side = { x: -forward.y, y: forward.x };
  let vForward = kart.vx * forward.x + kart.vy * forward.y;
  let vSide = kart.vx * side.x + kart.vy * side.y;
  kart.speed = vForward;

  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.spinAngle += dt * Math.PI * 2 / 1.05; // one full turn, no more
    vForward *= Math.max(0, 1 - dt * 2.6);
    vSide *= Math.max(0, 1 - dt * 2.6);
    kart.vx = forward.x * vForward + side.x * vSide;
    kart.vy = forward.y * vForward + side.y * vSide;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    return;
  }

  const wantDrift = input.drift && input.steer !== 0 && vForward > 235;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
    kart.driftTierAnnounced = 0;
    kart.hopT = 0.32;
  }
  if (kart.drifting) {
    if (!input.drift || vForward < 150) {
      // Release: bank the charge as boost.
      if (kart.driftCharge >= 1.15) kart.boostT = Math.max(kart.boostT, 1.35);
      else if (kart.driftCharge >= 0.55) kart.boostT = Math.max(kart.boostT, 0.75);
      if (kart.boostT > 0 && kart.isPlayer) sfx.boost();
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt * (0.75 + Math.abs(input.steer) * 0.45);
      const tier = kart.driftCharge >= 1.15 ? 2 : kart.driftCharge >= 0.55 ? 1 : 0;
      if (tier > kart.driftTierAnnounced) {
        kart.driftTierAnnounced = tier;
        if (kart.isPlayer) sfx.driftTier(tier);
      }
      const sparkColor = tier === 2 ? '#ff8a2a' : tier === 1 ? '#4fc3e8' : '#d9ecff';
      spawnParticles(kart.x - forward.x * 18, kart.y - forward.y * 18, 3, {
        color: [sparkColor, '#ffffff'], speed: 130, life: 0.42, size: 4.5,
        angle: kart.angle + Math.PI - kart.driftDir * 0.7, spread: 0.8,
      });
      if (rng() < 0.55) {
        spawnParticles(kart.x - forward.x * 20, kart.y - forward.y * 20, 1, {
          color: 'rgba(240,244,248,0.55)', speed: 46, life: 0.85, size: 11, kind: 'smoke',
        });
      }
    }
  }

  const steerRate = kart.drifting ? 2.55 : 1.92;
  const speedFactor = Math.min(1, Math.abs(vForward) / 210) * (vForward < 0 ? -1 : 1);
  kart.angle += input.steer * steerRate * speedFactor * dt * (kart.drifting ? 1 : 0.92);
  kart.steerVis = input.steer;

  const boosting = kart.boostT > 0;
  if (boosting) {
    kart.boostT -= dt;
    spawnParticles(kart.x - forward.x * 28, kart.y - forward.y * 28, 3, {
      color: ['#ff7a2f', '#ffc46b', '#7ce7ff'], speed: 90, life: 0.4, size: 6,
      angle: kart.angle + Math.PI, spread: 0.45, vx: -kart.vx * 0.25, vy: -kart.vy * 0.25,
    });
  }
  const topSpeed = (kart.isPlayer ? 448 : 448 * kart.skill * THREE_LAP_RUBBER(kart))
    * (boosting ? 1.34 : 1) * (kart.offroad ? 0.46 : 1);
  const accel = boosting ? 560 : 385;
  if (input.throttle > 0) vForward += accel * input.throttle * dt * Math.max(0.12, 1 - vForward / (topSpeed * 1.22));
  else if (input.throttle < 0) vForward += 430 * input.throttle * dt;
  // Drag + rolling resistance; offroad (grass/sand) bites hard.
  const drag = kart.offroad ? 1.55 : 0.42;
  vForward -= vForward * drag * dt * (input.throttle > 0 ? 0.55 : 1);
  if (vForward > topSpeed) vForward = Math.max(topSpeed, vForward - 520 * dt);
  vForward = Math.max(-150, vForward);
  // Lateral grip: high normally, loose while drifting.
  const grip = kart.drifting ? 2.1 : 9.5;
  vSide *= Math.max(0, 1 - grip * dt);
  if (kart.drifting) vSide += kart.driftDir * 235 * dt;

  const nf = { x: Math.cos(kart.angle), y: Math.sin(kart.angle) };
  const ns = { x: -nf.y, y: nf.x };
  kart.vx = nf.x * vForward + ns.x * vSide;
  kart.vy = nf.y * vForward + ns.y * vSide;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = vForward;
  kart.hopT = Math.max(0, kart.hopT - dt);
  kart.invulnT = Math.max(0, kart.invulnT - dt);

  // Exhaust puffs at full chat.
  if (input.throttle > 0 && rng() < 0.3) {
    spawnParticles(kart.x - nf.x * 27, kart.y - nf.y * 27, 1, {
      color: 'rgba(230,236,242,0.5)', speed: 30, life: 0.55, size: 7, kind: 'smoke',
      vx: -kart.vx * 0.3, vy: -kart.vy * 0.3,
    });
  }
}

function kartCollisions(dt) {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 52) {
        const push = (52 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < -60) {
          a.vx += nx * rel * 0.42; a.vy += ny * rel * 0.42;
          b.vx -= nx * rel * 0.42; b.vy -= ny * rel * 0.42;
          if (a.isPlayer || b.isPlayer) { sfx.bump(); state.shake = Math.max(state.shake, 4); }
          spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, 8, { color: '#ffe9a8', speed: 130, life: 0.35, size: 4 });
        }
      }
    }
  }
  void dt;
}

function worldPickups(dt) {
  // Item crates.
  for (const kart of state.karts) {
    if (kart.item || kart.rouletteT > 0 || kart.spinT > 0) continue;
    for (const rowIndex of ITEM_ROWS) {
      for (const lateral of [-52, 0, 52]) {
        const key = `${rowIndex}:${lateral}`;
        const crate = state.crates.get(key);
        if (crate && crate.respawn > state.time) continue;
        const p = pointAt(rowIndex, lateral);
        if (Math.hypot(kart.x - p.x, kart.y - p.y) < 46) {
          state.crates.set(key, { respawn: state.time + 6 });
          kart.rouletteT = 0.85;
          kart.pendingItem = rollItem(kart);
          spawnParticles(p.x, p.y, 18, { color: ['#ffd76e', '#fff3d6', '#ff9d3c'], speed: 170, life: 0.55 });
          if (kart.isPlayer) sfx.pickup();
        }
      }
    }
  }
  for (const kart of state.karts) {
    if (kart.rouletteT > 0) {
      kart.rouletteT -= dt;
      if (kart.rouletteT <= 0) {
        kart.item = kart.pendingItem;
        kart.itemTimer = 1.2 + rng() * 3.4;
        if (kart.isPlayer) {
          const info = ITEM_INFO[kart.item];
          showBanner(`${info.icon} ${info.name}`, info.blurb, info.color, 1.5);
        }
      }
    }
  }
  // Boost pads.
  for (const kart of state.karts) {
    for (const idx of BOOST_PADS) {
      const p = pointAt(idx, 0);
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 62 && Math.abs(kart.lateral) < 66) {
        if (kart.boostT < 0.55) {
          kart.boostT = Math.max(kart.boostT, 0.85);
          if (kart.isPlayer) sfx.boost();
        }
      }
    }
  }
  // Anchors: armed after a moment so the dropper can escape.
  state.anchors = state.anchors.filter((h) => state.time - h.born < 26);
  for (const h of state.anchors) {
    if (state.time - h.born < 0.7) continue;
    for (const kart of state.karts) {
      if (kart === h.owner && state.time - h.born < 2.2) continue;
      if (Math.hypot(kart.x - h.x, kart.y - h.y) < 40) {
        if (hitKart(kart, 'An anchor caught your wheel')) {
          h.born = -999;
          break;
        }
      }
    }
  }
  state.anchors = state.anchors.filter((h) => h.born > 0);
  // Harbour gulls home on their target.
  for (const g of state.gulls) {
    g.life -= dt;
    if (g.target && !g.target.finished) {
      const desired = Math.atan2(g.target.y - g.y, g.target.x - g.x);
      let diff = desired - g.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      g.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff * 6 * dt));
      if (Math.hypot(g.target.x - g.x, g.target.y - g.y) < 44) {
        hitKart(g.target, 'The harbour gull found you');
        spawnParticles(g.x, g.y, 22, { color: ['#ffffff', '#f2ead8', '#ffd98a'], speed: 190, life: 0.7, size: 5 });
        g.life = 0;
      }
    }
    g.x += Math.cos(g.angle) * g.speed * dt;
    g.y += Math.sin(g.angle) * g.speed * dt;
    if (rng() < 0.5) {
      spawnParticles(g.x, g.y - 18, 1, { color: 'rgba(255,255,255,0.8)', speed: 26, life: 0.6, size: 4 });
    }
  }
  state.gulls = state.gulls.filter((g) => g.life > 0);
}

function finishRace() {
  const player = state.karts[0];
  state.phase = 'finished';
  updatePositions();
  state.playerFinish = { position: player.position, time: state.raceTime };
  const grade = player.position === 1 ? 'S' : player.position <= 3 ? 'A' : player.position <= 5 ? 'B' : 'C';
  state.playerFinish.grade = grade;
  sfx.fanfare();
  spawnParticles(player.x, player.y - 30, 130, {
    color: ['#ffd23c', '#ff7a59', '#4fc3e8', '#7ed491', '#ff9ecb'],
    speed: 330, life: 1.7, size: 9, kind: 'confetti', grav: 210,
  });
  statusEl.textContent = `Finished ${ordinal(player.position)} in ${formatTime(state.raceTime)}. Press R to race again.`;
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdownT = 3.6;
  state.lastCount = 4;
  statusEl.textContent = 'On the grid at Lantern Bay. Countdown started.';
}

let lastPosition = 4;
function step(dt) {
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  state.shake = Math.max(0, state.shake - dt * 26);
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt + (p.grav || 0) * p.life * dt;
    p.vx *= Math.max(0, 1 - dt * 1.4);
    p.vy *= Math.max(0, 1 - dt * 1.4);
    p.rot += p.vr * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);

  if (state.phase === 'countdown') {
    state.countdownT -= dt;
    const count = Math.ceil(state.countdownT - 0.6);
    if (count !== state.lastCount && count >= 0) {
      state.lastCount = count;
      sfx.countdown(count === 0);
      if (count === 0) {
        state.phase = 'racing';
        state.raceTime = 0;
        for (const k of state.karts) k.lapStart = 0;
        // A clean rev on the lights earns a launch boost; the best AI
        // starters get a smaller one, so the run to turn one is contested.
        const player = state.karts[0];
        if (playerInput().throttle > 0) {
          player.boostT = 0.85;
          spawnParticles(player.x, player.y, 22, {
            color: ['#ff7a2f', '#ffc46b', '#fff3d6'], speed: 180, life: 0.55,
            angle: player.angle + Math.PI, spread: 0.9,
          });
          showBanner('GO! LAUNCH BOOST!', 'Three laps — first across the line wins', '#7ed491', 1.6);
        } else {
          showBanner('GO!', 'Three laps — first across the line wins', '#7ed491', 1.6);
        }
        for (const k of state.karts.slice(1)) {
          if (rng() < k.aggression * 0.55) k.boostT = 0.45 + rng() * 0.3;
        }
      }
    }
    // Revving on the grid: tiny hops if the player holds the throttle.
    const p = state.karts[0];
    if (playerInput().throttle > 0 && rng() < 0.2) p.hopT = 0.2;
    p.hopT = Math.max(0, p.hopT - dt);
    snapCamera();
    return;
  }
  if (state.phase !== 'racing' && state.phase !== 'finished') return;

  if (state.phase === 'racing') state.raceTime += dt;
  for (const kart of state.karts) {
    const input = kart.finished
      ? aiInput(kart, dt)
      : kart.isPlayer ? playerInput() : aiInput(kart, dt);
    stepKart(kart, input, dt);
  }
  kartCollisions(dt);
  worldPickups(dt);
  const before = lastPosition;
  updatePositions();
  lastPosition = state.karts[0].position;
  if (state.phase === 'racing' && lastPosition < before) sfx.overtake();
  snapCamera();
  const p = state.karts[0];
  engineSound(Math.min(1.25, Math.abs(p.speed) / 448), p.drifting, state.phase === 'racing');
}

// ---------- screens ----------
function drawTitle() {
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(24,18,44,0.18)');
  grad.addColorStop(0.62, 'rgba(24,18,44,0.05)');
  grad.addColorStop(1, 'rgba(16,14,34,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(40,20,30,0.9)';
  ctx.strokeText('🏮 LANTERN BAY', W / 2, 118);
  const titleGrad = ctx.createLinearGradient(0, 66, 0, 168);
  titleGrad.addColorStop(0, '#fff3d6');
  titleGrad.addColorStop(0.55, '#ffd23c');
  titleGrad.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = titleGrad;
  ctx.fillText('🏮 LANTERN BAY', W / 2, 118);
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 11;
  ctx.strokeText('KART GRAND PRIX', W / 2, 188);
  ctx.fillStyle = '#bfe8ff';
  ctx.fillText('KART GRAND PRIX', W / 2, 188);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = '#fff3d6';
  ctx.lineWidth = 6;
  const lines = [
    '8 karts · 3 laps · drift to charge a boost · crates hold comebacks',
    'Cut the lighthouse hairpin on the pier — if you dare the planks',
  ];
  lines.forEach((line, i) => {
    ctx.strokeText(line, W / 2, 246 + i * 34);
    ctx.fillText(line, W / 2, 246 + i * 34);
  });
  // Controls card.
  ctx.fillStyle = 'rgba(22,26,38,0.82)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 430, H - 196, 860, 132, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText('W / ↑ drive    A D / ← → steer    SPACE drift (release = boost)', W / 2, H - 156);
  ctx.fillText('E or CLICK use item    M mute    P pause    R restart', W / 2, H - 118);
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, H - 82);
  ctx.restore();
}

function drawCountdown() {
  const count = Math.ceil(state.countdownT - 0.6);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Start lights.
  const lit = count >= 3 ? 1 : count === 2 ? 2 : count === 1 ? 3 : 0;
  for (let i = 0; i < 3; i++) {
    const x = W / 2 + (i - 1) * 92, y = 108;
    ctx.fillStyle = 'rgba(22,26,38,0.85)';
    ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.7)';
    ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = i < lit ? '#ff4d4d' : 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    if (i < lit) {
      const glow = ctx.createRadialGradient(x, y, 4, x, y, 58);
      glow.addColorStop(0, 'rgba(255,77,77,0.5)');
      glow.addColorStop(1, 'rgba(255,77,77,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 58, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (count > 0) drawBanner(ctx, W, H, String(count), 'Hold W to rev — release on GO', '#ffd23c');
  ctx.restore();
}

function drawFinish() {
  const f = state.playerFinish;
  if (!f) return;
  ctx.save();
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(20,16,40,0.34)');
  grad.addColorStop(1, 'rgba(20,16,40,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headline = f.position === 1 ? '🏆 YOU WIN THE LANTERN BAY GP!' : `${ordinal(f.position)} AT THE FLAG`;
  drawBanner(ctx, W, H * 0.72, headline,
    `Time ${formatTime(f.time)} · Best lap ${formatTime(state.karts[0].bestLap)} · Grade ${f.grade}`,
    f.position === 1 ? '#ffd23c' : '#bfe8ff');
  // Podium from the live standings.
  const sorted = [...state.karts].sort((a, b) => a.position - b.position).slice(0, 3);
  const heights = [150, 104, 76];
  const order = [1, 0, 2];
  order.forEach((placeIdx, slot) => {
    const kart = sorted[placeIdx];
    if (!kart) return;
    const x = W / 2 + (slot - 1) * 230;
    const baseY = H - 108;
    const h = heights[placeIdx];
    ctx.fillStyle = placeIdx === 0 ? '#d9a62e' : placeIdx === 1 ? '#aeb9c6' : '#b57a4a';
    ctx.beginPath();
    ctx.roundRect(x - 92, baseY - h, 184, h, 10);
    ctx.fill();
    ctx.fillStyle = '#26303f';
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(String(placeIdx + 1), x, baseY - h / 2);
    const ghost = { ...kart, x, y: baseY - h - 34, angle: -Math.PI / 2, spinT: 0, shield: false, hopT: 0, hideTag: true };
    drawKart(ctx, ghost, state.time);
    ctx.fillStyle = kart.isPlayer ? '#ffd23c' : '#fff3d6';
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(28,20,28,0.85)';
    const label = kart.isPlayer ? 'YOU' : kart.name;
    ctx.strokeText(label, x, baseY - h - 92);
    ctx.fillText(label, x, baseY - h - 92);
  });
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 4.4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO RACE AGAIN', W / 2, H - 52);
  ctx.restore();
}

function render() {
  ctx.save();
  ctx.fillStyle = '#173d5c';
  ctx.fillRect(0, 0, W, H);
  const zoom = state.phase === 'title' ? 0.82 : 1;
  cam.zoom = zoom;
  cam.w = W / zoom; cam.h = H / zoom;
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  const shakeX = state.shake > 0 ? (rng() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (rng() - 0.5) * state.shake : 0;
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
  drawWorld(ctx, cam, state.time, state);
  drawHazards(ctx, state, state.time);
  // Karts sorted by y so overlaps read naturally.
  for (const kart of [...state.karts].sort((a, b) => a.y - b.y)) {
    drawKart(ctx, kart, state.time);
  }
  drawParticles(ctx, state.particles);
  ctx.restore();

  // Sunset vignette over everything.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(255,150,70,0)');
  vig.addColorStop(1, 'rgba(60,24,54,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  if (state.phase === 'title') drawTitle();
  else {
    drawHUD(ctx, W, H, state);
    if (state.phase === 'countdown') drawCountdown();
    if (state.phase === 'finished') drawFinish();
    else if (state.banner && state.bannerT > 0) {
      drawBanner(ctx, W, H, state.banner.text, state.banner.sub, state.banner.color);
    }
  }
  if (state.paused) drawBanner(ctx, W, H, 'PAUSED', 'P to resume', '#bfe8ff');
}

// ---------- deterministic screenshot scenes (?shot=grid|drift|shortcut|finish)
function setupShot(name) {
  resetRace();
  state.phase = 'racing';
  state.time = 12.4;
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdownT = 2.4;
    state.raceTime = 0;
    // Nudge the camera so the gantry, grid and first crates all read.
    cam.x = state.karts[0].x + 305;
    cam.y = state.karts[0].y - 30;
  } else if (name === 'drift') {
    // Player mid-drift through the S, charge full, rivals around, gull out.
    const p = state.karts[0];
    const at = pointAt(N * 0.149, -18);
    p.x = at.x; p.y = at.y; p.angle = at.angle + 0.52;
    p.trackIndex = at.index; p.progress = TRACK_LENGTH + at.s;
    p.lap = 2; p.speed = 392; p.drifting = true; p.driftDir = 1; p.driftCharge = 1.3;
    p.item = 'gull';
    p.bestLap = 41.26;
    state.raceTime = 83.4;
    placeRivals(p, [300, 150, -180, -380, -600, -850, -1100]);
    state.gulls.push({ x: p.x + Math.cos(p.angle) * 210, y: p.y + Math.sin(p.angle) * 210 - 10, angle: p.angle, speed: 560, target: state.karts[2], owner: p, life: 4, seed: 3 });
    for (let i = 0; i < 46; i++) {
      spawnParticles(p.x - Math.cos(p.angle) * (20 + i * 4.4), p.y - Math.sin(p.angle) * (20 + i * 4.4) + Math.sin(i) * 9, 2, {
        color: ['#ff8a2a', '#ffc46b', '#ffffff'], speed: 60, life: 0.8, size: 5,
      });
      spawnParticles(p.x - Math.cos(p.angle) * (26 + i * 5.2), p.y - Math.sin(p.angle) * (26 + i * 5.2), 1, {
        color: 'rgba(240,244,248,0.5)', speed: 24, life: 1.1, size: 13, kind: 'smoke',
      });
    }
    for (const part of state.particles) part.life = part.maxLife * 0.35;
    showBanner('DRIFT BOOST READY!', 'Release SPACE to fire it', '#ff8a2a', 9);
    snapCamera(true);
  } else if (name === 'shortcut') {
    // Player on the pier planks, cutting the lighthouse hairpin.
    const p = state.karts[0];
    const entry = pointAt(N * 0.289, 0), exit = pointAt(N * 0.394, 0);
    p.x = entry.x + (exit.x - entry.x) * 0.42;
    p.y = entry.y + (exit.y - entry.y) * 0.42;
    p.angle = Math.atan2(exit.y - entry.y, exit.x - entry.x);
    p.trackIndex = Math.floor(N * 0.334);
    p.progress = TRACK_LENGTH + CENTERLINE[p.trackIndex].s;
    p.lap = 2; p.speed = 418; p.boostT = 0.9; p.item = 'ember';
    p.bestLap = 40.87;
    state.raceTime = 96.2;
    placeRivals(p, [420, -150, -320, -540, -760, -980, -1200]);
    // An anchor waits on the racing line behind, shield up on a rival.
    state.anchors.push({ x: p.x - Math.cos(p.angle) * 240, y: p.y - Math.sin(p.angle) * 240, owner: state.karts[1], born: state.time - 3 });
    state.karts[1].shield = true;
    spawnParticles(p.x - Math.cos(p.angle) * 30, p.y - Math.sin(p.angle) * 30, 34, {
      color: ['#ff7a2f', '#ffc46b', '#7ce7ff'], speed: 120, life: 0.7, size: 7,
      angle: p.angle + Math.PI, spread: 0.5,
    });
    for (const part of state.particles) part.life = part.maxLife * 0.3;
    showBanner('PIER SHORTCUT!', 'Lap 2 — cutting the lighthouse hairpin', '#ffd23c', 9);
    snapCamera(true);
  } else if (name === 'finish') {
    // Crossing the line first on the final lap, confetti in the air.
    const p = state.karts[0];
    const at = pointAt(14, -20);
    p.x = at.x; p.y = at.y; p.angle = at.angle;
    p.trackIndex = at.index;
    p.progress = TOTAL_LAPS * TRACK_LENGTH + 60;
    p.lap = TOTAL_LAPS; p.speed = 430; p.bestLap = 39.94;
    state.raceTime = 124.6;
    placeRivals(p, [-130, -260, -430, -620, -840, -1080, -1350]);
    state.phase = 'finished';
    state.playerFinish = { position: 1, time: 124.6, grade: 'S' };
    spawnParticles(p.x, p.y - 40, 150, {
      color: ['#ffd23c', '#ff7a59', '#4fc3e8', '#7ed491', '#ff9ecb'],
      speed: 320, life: 1.9, size: 10, kind: 'confetti', grav: 190,
    });
    for (const part of state.particles) {
      part.life = part.maxLife * (0.15 + rng() * 0.4);
      part.x += part.vx * part.life;
      part.y += part.vy * part.life;
    }
    snapCamera(true);
    cam.x += 60;
  }
  updatePositions();
}

function placeRivals(player, gaps) {
  gaps.forEach((gap, i) => {
    const kart = state.karts[i + 1];
    const targetProgress = player.progress + gap;
    const s = ((targetProgress % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    // Find the sample nearest that distance.
    let idx = Math.floor((s / TRACK_LENGTH) * N);
    while (CENTERLINE[idx].s < s && idx < N - 1) idx++;
    const p = pointAt(idx, (i % 3 - 1) * 40);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.trackIndex = idx;
    kart.progress = targetProgress;
    kart.lap = Math.floor(Math.max(0, targetProgress) / TRACK_LENGTH) + 1;
    kart.speed = 380;
  });
}

// ---------- input ----------
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  ensureAudio();
  if (key === 'enter' && state.phase === 'title') startCountdown();
  else if (key === 'r' && state.phase !== 'title') startCountdown();
  else if (key === 'e') useItem(state.karts[0]);
  else if (key === 'm') { setMuted(!isMuted()); showBanner(isMuted() ? 'MUTED' : 'SOUND ON', '', '#bfe8ff', 1); }
  else if (key === 'p' && (state.phase === 'racing' || state.paused)) state.paused = !state.paused;
  keys.add(key);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.phase === 'title' || state.phase === 'finished') startCountdown();
  else useItem(state.karts[0]);
});

// ---------- boot / loop ----------
resetRace();
if (shot) setupShot(shot);
else {
  // Title backdrop: the grid under the gantry, camera drifting slowly.
  state.phase = 'title';
  cam.x = state.karts[0].x + 260;
  cam.y = state.karts[0].y - 40;
}
statusEl.textContent = 'Lantern Bay Kart GP. Press Enter to race.';

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) { render(); return; }
  if (state.phase === 'title') {
    state.time += dt;
    cam.x += Math.sin(state.time * 0.16) * 22 * dt;
    render();
    return;
  }
  if (!state.paused) {
    accumulator += dt;
    const stepSize = 1 / 120;
    let guard = 0;
    while (accumulator >= stepSize && guard++ < 24) {
      step(stepSize);
      accumulator -= stepSize;
    }
  }
  render();
}
requestAnimationFrame(frame);

window.__lanternBay = { state, startCountdown, useItem, TRACK_LENGTH };

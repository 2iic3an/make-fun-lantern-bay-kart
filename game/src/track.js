// Lantern Bay circuit: a closed Catmull-Rom spline, sampled once.
// Everything that needs "where is the road" asks this module.

export const WORLD = { w: 2800, h: 1900 };
export const ROAD_HALF = 96;

// Control points run counter-clockwise from the start straight (bottom).
// The shape: long harbour straight, a climbing S, a lighthouse hairpin
// (the pier shortcut cuts it), a fast back sweep and a tight final corner.
const CONTROL = [
  [1150, 1580], [1680, 1540], [2050, 1380], [2180, 1120],
  [1980, 920], [2050, 660], [2320, 470], [2240, 250], [1880, 210],
  [1560, 330], [1330, 210], [980, 240], [700, 430], [820, 700],
  [600, 920], [430, 1180], [470, 1440], [620, 1560],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const SAMPLES_PER_SEG = 40;
export const CENTERLINE = [];
for (let i = 0; i < CONTROL.length; i++) {
  const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
  const p1 = CONTROL[i];
  const p2 = CONTROL[(i + 1) % CONTROL.length];
  const p3 = CONTROL[(i + 2) % CONTROL.length];
  for (let j = 0; j < SAMPLES_PER_SEG; j++) {
    const [x, y] = catmull(p0, p1, p2, p3, j / SAMPLES_PER_SEG);
    CENTERLINE.push({ x, y, s: 0, angle: 0, curve: 0 });
  }
}
export const N = CENTERLINE.length;
let total = 0;
for (let i = 0; i < N; i++) {
  const a = CENTERLINE[i], b = CENTERLINE[(i + 1) % N];
  a.s = total;
  total += Math.hypot(b.x - a.x, b.y - a.y);
  a.angle = Math.atan2(b.y - a.y, b.x - a.x);
}
export const TRACK_LENGTH = total;
for (let i = 0; i < N; i++) {
  const prev = CENTERLINE[(i - 6 + N) % N], next = CENTERLINE[(i + 6) % N];
  let d = next.angle - prev.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  CENTERLINE[i].curve = d;
}

export function pointAt(index, lateral = 0) {
  const i = ((Math.round(index) % N) + N) % N;
  const p = CENTERLINE[i];
  const nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
  return { x: p.x + nx * lateral, y: p.y + ny * lateral, angle: p.angle, index: i, s: p.s };
}

// Nearest centreline sample. `hint` keeps the search local while racing;
// without it we scan coarsely then refine (used at spawn / respawn).
export function nearestOnTrack(x, y, hint = -1) {
  let best = 0, bestD = Infinity;
  if (hint >= 0) {
    for (let k = -70; k <= 90; k++) {
      const i = ((hint + k) % N + N) % N;
      const p = CENTERLINE[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  } else {
    for (let i = 0; i < N; i += 4) {
      const p = CENTERLINE[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let k = -6; k <= 6; k++) {
      const i = ((best + k) % N + N) % N;
      const p = CENTERLINE[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = CENTERLINE[best];
  const nx = Math.cos(p.angle + Math.PI / 2), ny = Math.sin(p.angle + Math.PI / 2);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { index: best, s: p.s, dist: Math.sqrt(bestD), lateral, angle: p.angle, curve: p.curve };
}

// The pier shortcut: a plank causeway cutting the lighthouse hairpin.
// Riding it is fast but narrow, with water on both sides.
export const SHORTCUT = (() => {
  const a = pointAt(N * 0.279, 0);   // entry, before the hairpin climb
  const b = pointAt(N * 0.399, 0);   // exit, after the lighthouse loop
  return { ax: a.x, ay: a.y, bx: b.x, by: b.y, half: 52 };
})();

export function distToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((x - ax) * dx + (y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t, py = ay + dy * t;
  return { dist: Math.hypot(x - px, y - py), t, x: px, y: py };
}

export function onShortcut(x, y) {
  const d = distToSegment(x, y, SHORTCUT.ax, SHORTCUT.ay, SHORTCUT.bx, SHORTCUT.by);
  return d.dist < SHORTCUT.half ? d : null;
}

// Item crate rows and boost pads, placed by centreline fraction.
export const ITEM_ROWS = [0.04, 0.25, 0.55, 0.78].map((f) => Math.floor(N * f));
export const BOOST_PADS = [0.16, 0.47, 0.66, 0.92].map((f) => Math.floor(N * f));

// Scenery anchors (trees, houses, lanterns) scattered off the road.
// Deterministic pseudo-random so every load draws the same bay.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SCENERY = (() => {
  const rnd = seededRandom(20261223);
  const trees = [], houses = [], lanterns = [], rocks = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = 120 + rnd() * (WORLD.w - 240), y = 110 + rnd() * (WORLD.h - 220);
    if (nearestOnTrack(x, y).dist < ROAD_HALF + 55) continue;
    if (onShortcut(x, y)) continue;
    trees.push({ x, y, r: 20 + rnd() * 26, tone: rnd() });
  }
  guard = 0;
  while (houses.length < 16 && guard++ < 3000) {
    const x = 200 + rnd() * (WORLD.w - 400), y = 170 + rnd() * (WORLD.h - 340);
    if (nearestOnTrack(x, y).dist < ROAD_HALF + 110) continue;
    if (onShortcut(x, y)) continue;
    houses.push({ x, y, w: 64 + rnd() * 50, h: 48 + rnd() * 34, rot: (rnd() - 0.5) * 0.7, tone: rnd() });
  }
  for (let i = 0; i < N; i += 36) {
    const side = (i / 36) % 2 === 0 ? 1 : -1;
    const p = pointAt(i, side * (ROAD_HALF + 26));
    lanterns.push({ x: p.x, y: p.y });
  }
  guard = 0;
  while (rocks.length < 40 && guard++ < 2000) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (nearestOnTrack(x, y).dist < ROAD_HALF + 40) continue;
    rocks.push({ x, y, r: 8 + rnd() * 18, tone: rnd() });
  }
  return { trees, houses, lanterns, rocks };
})();

export const LIGHTHOUSE = (() => {
  const p = pointAt(N * 0.344, -(ROAD_HALF + 150));
  return { x: p.x, y: p.y };
})();

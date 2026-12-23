// All drawing for Lantern Bay: the sunset island, the circuit, the karts
// and the HUD. Canvas paths only — no images, no fonts but the system stack.
import { CENTERLINE, N, ROAD_HALF, WORLD, SCENERY, SHORTCUT, LIGHTHOUSE, ITEM_ROWS, BOOST_PADS, pointAt } from './track.js';

export const ITEM_INFO = {
  ember: { name: 'Ember Boost', icon: '🔥', color: '#ff7a2f', blurb: 'A lantern-flame surge of speed' },
  bubble: { name: 'Bubble Shield', icon: '🫧', color: '#4fc3e8', blurb: 'Blocks one hit, exactly once' },
  anchor: { name: 'Anchor Drop', icon: '⚓', color: '#9aa7b8', blurb: 'Dropped astern; spins whoever touches it' },
  gull: { name: 'Harbour Gull', icon: '🕊', color: '#f2ead8', blurb: 'Flies at the kart ahead and spins it' },
};

function path(ctx, pts, close = false) {
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  if (close) ctx.closePath();
}

function strokeCenterline(ctx, width, style, dash = null) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  path(ctx, CENTERLINE, true);
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx, cam, time, state) {
  const view = { x: cam.x - cam.w / 2 - 80, y: cam.y - cam.h / 2 - 80, w: cam.w + 160, h: cam.h + 160 };
  // Sea: dusk gradient with slow moving glints.
  const sea = ctx.createLinearGradient(0, view.y, 0, view.y + view.h);
  sea.addColorStop(0, '#1d4e6e');
  sea.addColorStop(0.55, '#256a8a');
  sea.addColorStop(1, '#173d5c');
  ctx.fillStyle = sea;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,190,120,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const gx = view.x + ((i * 337 + time * 14) % (view.w + 120)) - 60;
    const gy = view.y + ((i * 191) % view.h);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 26 + (i % 5) * 7, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Island: sand rim, then grass with mown patches.
  ctx.save();
  ctx.fillStyle = '#e8cf9e';
  roundRect(ctx, 70, 60, WORLD.w - 140, WORLD.h - 120, 260);
  ctx.fill();
  const grass = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grass.addColorStop(0, '#4e9a52');
  grass.addColorStop(0.5, '#5cab57');
  grass.addColorStop(1, '#3f8a4c');
  ctx.fillStyle = grass;
  roundRect(ctx, 120, 110, WORLD.w - 240, WORLD.h - 220, 230);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let i = 0; i < 26; i++) {
    const px = 200 + ((i * 521) % (WORLD.w - 400));
    const py = 180 + ((i * 389) % (WORLD.h - 360));
    ctx.beginPath();
    ctx.ellipse(px, py, 150 + (i % 4) * 46, 70 + (i % 3) * 30, i * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawShortcutPier(ctx, time);
  drawRoad(ctx, time);
  drawScenery(ctx, view, time);
  drawItemCrates(ctx, state, time);
  drawBoostPads(ctx, time);
  drawStartGantry(ctx, time);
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

function drawRoad(ctx, time) {
  // Kerbs first (red/white), then asphalt, then the centre dashes.
  strokeCenterline(ctx, ROAD_HALF * 2 + 30, '#c8433c');
  ctx.save();
  ctx.lineWidth = ROAD_HALF * 2 + 30;
  ctx.strokeStyle = '#f4efe4';
  ctx.lineJoin = 'round';
  ctx.setLineDash([46, 46]);
  ctx.lineDashOffset = 23;
  path(ctx, CENTERLINE, true);
  ctx.stroke();
  ctx.restore();
  const asphalt = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  asphalt.addColorStop(0, '#3c414d');
  asphalt.addColorStop(0.5, '#464c5a');
  asphalt.addColorStop(1, '#363b47');
  strokeCenterline(ctx, ROAD_HALF * 2, asphalt);
  strokeCenterline(ctx, 5, 'rgba(255,240,200,0.75)', [34, 40]);
  // Start/finish chequer band across the road at sample 0.
  const p = CENTERLINE[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const cell = 16;
  for (let row = 0; row < 3; row++) {
    for (let col = -6; col < 6; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f6f2e8' : '#20242e';
      ctx.fillRect(-cell * 1.5 + row * cell, col * cell, cell, cell);
    }
  }
  ctx.restore();
  void time;
}

function drawShortcutPier(ctx, time) {
  const { ax, ay, bx, by } = SHORTCUT;
  ctx.save();
  ctx.lineCap = 'round';
  // Water channel under the pier reads as a cut through the headland.
  ctx.strokeStyle = '#256a8a';
  ctx.lineWidth = SHORTCUT.half * 2 + 56;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = '#8a6844';
  ctx.lineWidth = SHORTCUT.half * 2 + 14;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = '#a87f52';
  ctx.lineWidth = SHORTCUT.half * 2;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  // Planks.
  const ang = Math.atan2(by - ay, bx - ax);
  const len = Math.hypot(bx - ax, by - ay);
  ctx.strokeStyle = 'rgba(70,48,28,0.55)';
  ctx.lineWidth = 3;
  for (let d = 14; d < len; d += 30) {
    const x = ax + Math.cos(ang) * d, y = ay + Math.sin(ang) * d;
    const nx = Math.cos(ang + Math.PI / 2), ny = Math.sin(ang + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(x - nx * SHORTCUT.half, y - ny * SHORTCUT.half);
    ctx.lineTo(x + nx * SHORTCUT.half, y + ny * SHORTCUT.half);
    ctx.stroke();
  }
  // Guide lanterns along both rails.
  for (let d = 30; d < len; d += 92) {
    for (const side of [-1, 1]) {
      const x = ax + Math.cos(ang) * d + Math.cos(ang + Math.PI / 2) * side * (SHORTCUT.half + 8);
      const y = ay + Math.sin(ang) * d + Math.sin(ang + Math.PI / 2) * side * (SHORTCUT.half + 8);
      drawLantern(ctx, x, y, time, 0.9);
    }
  }
  // A painted sign at the pier mouth: the shortcut advertises itself.
  ctx.translate(ax, ay);
  ctx.rotate(ang);
  ctx.fillStyle = '#5d4226';
  ctx.fillRect(-6, -SHORTCUT.half - 58, 12, 44);
  ctx.fillStyle = '#f6e7c8';
  roundRect(ctx, -86, -SHORTCUT.half - 104, 172, 50, 9);
  ctx.fill();
  ctx.strokeStyle = '#5d4226'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#7a3b1e';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('PIER SHORTCUT →', 0, -SHORTCUT.half - 78);
  ctx.restore();
}

function drawLantern(ctx, x, y, time, scale = 1) {
  const flicker = 0.82 + 0.18 * Math.sin(time * 7 + x * 0.05 + y * 0.03);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  glow.addColorStop(0, `rgba(255,196,96,${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2e22';
  ctx.fillRect(-2.5, 0, 5, 20);
  ctx.fillStyle = '#ffcf7d';
  roundRect(ctx, -8, -15, 16, 19, 5); ctx.fill();
  ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff3d0';
  ctx.beginPath(); ctx.arc(0, -5, 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScenery(ctx, view, time) {
  const inView = (x, y, m = 90) => x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m;
  // Houses with terracotta roofs and lit windows.
  for (const h of SCENERY.houses) {
    if (!inView(h.x, h.y, 160)) continue;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);
    ctx.fillStyle = 'rgba(30,40,30,0.25)';
    ctx.fillRect(-h.w / 2 + 7, -h.h / 2 + 9, h.w, h.h);
    ctx.fillStyle = h.tone > 0.5 ? '#f2e3c2' : '#e8d3ae';
    ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    ctx.fillStyle = h.tone > 0.33 ? '#b6543a' : '#9c4a34';
    ctx.beginPath();
    ctx.moveTo(-h.w / 2 - 7, -h.h / 2);
    ctx.lineTo(0, -h.h / 2 - h.h * 0.52);
    ctx.lineTo(h.w / 2 + 7, -h.h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(-h.w / 4 - 7, -6, 14, 16);
    ctx.fillRect(h.w / 4 - 7, -6, 14, 16);
    ctx.fillStyle = '#6b4630';
    ctx.fillRect(-8, h.h / 2 - 24, 16, 24);
    ctx.restore();
  }
  // Rocks.
  for (const r of SCENERY.rocks) {
    if (!inView(r.x, r.y)) continue;
    ctx.fillStyle = r.tone > 0.5 ? '#8d97a3' : '#79838f';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, r.tone * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(r.x - r.r * 0.3, r.y - r.r * 0.3, r.r * 0.45, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Trees: layered canopies with a sunset rim.
  for (const t of SCENERY.trees) {
    if (!inView(t.x, t.y, 120)) continue;
    ctx.fillStyle = 'rgba(24,44,28,0.3)';
    ctx.beginPath(); ctx.ellipse(t.x + 9, t.y + 11, t.r, t.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    const greens = ['#2e7d46', '#35914f', '#43a45a'];
    for (let layer = 0; layer < 3; layer++) {
      ctx.fillStyle = greens[layer];
      const rr = t.r * (1 - layer * 0.24);
      ctx.beginPath();
      ctx.arc(t.x - layer * 3, t.y - layer * 5, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(255,${170 + Math.floor(t.tone * 40)},90,0.35)`;
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.42, t.y - t.r * 0.4, t.r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lighthouse on the hairpin, beam sweeping the bay.
  const L = LIGHTHOUSE;
  if (inView(L.x, L.y, 520)) {
    ctx.save();
    const beamAng = time * 0.45;
    const grad = ctx.createRadialGradient(L.x, L.y - 66, 10, L.x, L.y - 66, 470);
    grad.addColorStop(0, 'rgba(255,232,160,0.34)');
    grad.addColorStop(1, 'rgba(255,232,160,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L.x, L.y - 66);
    ctx.arc(L.x, L.y - 66, 470, beamAng - 0.16, beamAng + 0.16);
    ctx.closePath(); ctx.fill();
    ctx.translate(L.x, L.y);
    ctx.fillStyle = 'rgba(30,40,30,0.28)';
    ctx.beginPath(); ctx.ellipse(10, 12, 40, 15, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#c8433c' : '#f4efe4';
      const wBot = 34 - i * 4, wTop = 30 - i * 4;
      ctx.beginPath();
      ctx.moveTo(-wBot / 2, -i * 26);
      ctx.lineTo(wBot / 2, -i * 26);
      ctx.lineTo(wTop / 2, -(i + 1) * 26);
      ctx.lineTo(-wTop / 2, -(i + 1) * 26);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#2c3442';
    ctx.fillRect(-15, -122, 30, 20);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, -112, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2c3442';
    ctx.beginPath();
    ctx.moveTo(-19, -122); ctx.lineTo(0, -142); ctx.lineTo(19, -122);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const l of SCENERY.lanterns) {
    if (inView(l.x, l.y)) drawLantern(ctx, l.x, l.y, time, 1);
  }
}

function drawItemCrates(ctx, state, time) {
  for (const rowIndex of ITEM_ROWS) {
    for (const lateral of [-52, 0, 52]) {
      const key = `${rowIndex}:${lateral}`;
      const crate = state.crates.get(key);
      if (crate && crate.respawn > state.time) continue;
      const p = pointAt(rowIndex, lateral);
      const bob = Math.sin(time * 3.2 + rowIndex * 0.1 + lateral) * 4;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.rotate(Math.sin(time * 2 + lateral) * 0.14);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
      glow.addColorStop(0, 'rgba(255,214,110,0.55)');
      glow.addColorStop(1, 'rgba(255,214,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(20,26,36,0.35)';
      ctx.beginPath(); ctx.ellipse(3, 24 - bob, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
      const body = ctx.createLinearGradient(-24, -24, 24, 24);
      body.addColorStop(0, '#ffd76e');
      body.addColorStop(0.55, '#ff9d3c');
      body.addColorStop(1, '#e8641e');
      ctx.fillStyle = body;
      roundRect(ctx, -24, -24, 48, 48, 11); ctx.fill();
      ctx.strokeStyle = '#fff2cf'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.strokeStyle = 'rgba(122,58,16,0.65)'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-24, 0); ctx.lineTo(24, 0);
      ctx.moveTo(0, -24); ctx.lineTo(0, 24);
      ctx.stroke();
      ctx.fillStyle = '#fff8e6';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 2);
      ctx.restore();
    }
  }
}

function drawBoostPads(ctx, time) {
  for (const idx of BOOST_PADS) {
    const p = pointAt(idx, 0);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    const pulse = 0.75 + 0.25 * Math.sin(time * 6 + idx);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(64,${205 + i * 14},255,${pulse - i * 0.16})`;
      const x = -42 + i * 34;
      ctx.beginPath();
      ctx.moveTo(x, -52);
      ctx.lineTo(x + 30, 0);
      ctx.lineTo(x, 52);
      ctx.lineTo(x + 14, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartGantry(ctx, time) {
  const p = CENTERLINE[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Posts and banner over the start/finish line.
  ctx.fillStyle = '#2c3442';
  ctx.fillRect(-9, -ROAD_HALF - 34, 18, 40);
  ctx.fillRect(-9, ROAD_HALF - 6, 18, 40);
  const banner = ctx.createLinearGradient(0, -ROAD_HALF, 0, ROAD_HALF);
  banner.addColorStop(0, '#7a2d4e');
  banner.addColorStop(0.5, '#a63d5f');
  banner.addColorStop(1, '#7a2d4e');
  ctx.fillStyle = banner;
  roundRect(ctx, -34, -ROAD_HALF - 16, 68, ROAD_HALF * 2 + 32, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN BAY GP', 0, 2);
  ctx.restore();
  // Bunting strings either side.
  const cols = ['#ffcf5c', '#ff7a59', '#4fc3e8', '#7ed491', '#ff9ecb'];
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = -120 * t, y = dir * (ROAD_HALF + 26 + Math.sin(t * Math.PI) * 26);
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.moveTo(x - 11, y);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 20 + Math.sin(time * 4 + i) * 2);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.scale(1.14, 1.14);
  // Shadow stays with the ground even while the kart hops.
  ctx.fillStyle = 'rgba(16,22,30,0.38)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 30, 17, kart.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(kart.angle + (kart.spinT > 0 ? kart.spinAngle : 0));
  const hop = kart.hopT > 0 ? Math.sin((kart.hopT / 0.32) * Math.PI) * 7 : 0;
  ctx.translate(0, -hop);
  const squash = kart.boostT > 0 ? 1.06 : 1;
  ctx.scale(squash, 2 - squash > 0 ? 1 / squash : 1);
  // Wheels.
  ctx.fillStyle = '#1d2129';
  for (const [wx, wy] of [[15, -17], [15, 17], [-16, -18], [-16, 18]]) {
    roundRect(ctx, wx - 9, wy - 6, 18, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#cfd6df';
    ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d2129';
  }
  // Body: nose, cockpit tub, rear wing.
  const bodyGrad = ctx.createLinearGradient(-26, 0, 30, 0);
  bodyGrad.addColorStop(0, kart.colorDark);
  bodyGrad.addColorStop(0.55, kart.color);
  bodyGrad.addColorStop(1, kart.colorLight);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(28, -15, 10, -16);
  ctx.lineTo(-14, -17);
  ctx.quadraticCurveTo(-27, -16, -27, 0);
  ctx.quadraticCurveTo(-27, 16, -14, 17);
  ctx.lineTo(10, 16);
  ctx.quadraticCurveTo(28, 15, 32, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,34,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Racing stripe and nose lantern.
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(-24, -4, 50, 8);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(27, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a2a'; ctx.stroke();
  // Seat and driver.
  ctx.fillStyle = '#262c38';
  roundRect(ctx, -16, -11, 24, 22, 8); ctx.fill();
  ctx.fillStyle = kart.suit;
  ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  // Helmet with visor.
  const helm = ctx.createRadialGradient(-7, -4, 2, -4, 0, 12);
  helm.addColorStop(0, '#ffffff');
  helm.addColorStop(0.35, kart.colorLight);
  helm.addColorStop(1, kart.colorDark);
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(-4, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d2735';
  ctx.beginPath();
  ctx.ellipse(2.5, 0, 5.5, 7.5, 0, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  // Arms to the wheel.
  ctx.strokeStyle = kart.suit;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -8); ctx.lineTo(9, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2, 8); ctx.lineTo(9, 6); ctx.stroke();
  ctx.strokeStyle = '#1d2129';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(11, 0, 6.5, 0, Math.PI * 2); ctx.stroke();
  // Rear wing + number roundel.
  ctx.fillStyle = kart.colorDark;
  roundRect(ctx, -31, -19, 9, 38, 4); ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath(); ctx.arc(-16, 0, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26303f';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.number), -16, 1);
  ctx.restore();

  // Bubble shield.
  if (kart.shield) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 4);
    const r = 42 + Math.sin(time * 5 + kart.number) * 2.5;
    const bub = ctx.createRadialGradient(-12, -14, 4, 0, 0, r);
    bub.addColorStop(0, 'rgba(210,245,255,0.5)');
    bub.addColorStop(0.7, 'rgba(110,205,245,0.16)');
    bub.addColorStop(1, 'rgba(110,205,245,0.42)');
    ctx.fillStyle = bub;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,238,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-15, -18, 10, 5.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Name tag (player gets a bouncing marker instead).
  if (kart.hideTag) return;
  ctx.save();
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  if (kart.isPlayer) {
    const bobY = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#ffd23c';
    ctx.strokeStyle = '#7a4a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y + 34 + bobY);
    ctx.lineTo(kart.x - 11, kart.y + 54 + bobY);
    ctx.lineTo(kart.x + 11, kart.y + 54 + bobY);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.strokeStyle = 'rgba(30,24,16,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText('YOU', kart.x, kart.y + 68 + bobY);
    ctx.fillText('YOU', kart.x, kart.y + 68 + bobY);
  } else {
    ctx.fillStyle = 'rgba(255,250,238,0.92)';
    ctx.strokeStyle = 'rgba(30,24,16,0.75)';
    ctx.lineWidth = 3.5;
    ctx.strokeText(kart.name, kart.x, kart.y - 40);
    ctx.fillText(kart.name, kart.x, kart.y - 40);
  }
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'smoke') {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function drawHazards(ctx, state, time) {
  for (const h of state.anchors) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(16,22,30,0.35)';
    ctx.beginPath(); ctx.ellipse(3, 6, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(time * 2.4 + h.x) * 0.16);
    ctx.font = '40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⚓', 0, 0);
    ctx.strokeStyle = 'rgba(255,90,80,0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(0, 0, 27 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  for (const g of state.gulls) {
    ctx.save();
    ctx.translate(g.x, g.y - 26);
    ctx.rotate(g.angle);
    const flap = Math.sin(time * 22 + g.seed) * 0.75;
    ctx.fillStyle = '#f6f1e2';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9bfa4'; ctx.lineWidth = 1.6; ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.rotate(side * flap * 0.7);
      ctx.fillStyle = '#efe6d0';
      ctx.beginPath();
      ctx.ellipse(-2, side * 17, 13, 6, side * 0.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#f6f1e2';
    ctx.beginPath(); ctx.arc(15, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f59b23';
    ctx.beginPath();
    ctx.moveTo(21, -3); ctx.lineTo(31, 0); ctx.lineTo(21, 3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#26303f';
    ctx.beginPath(); ctx.arc(16.5, -2.4, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// ---------- HUD ----------
function panel(ctx, x, y, w, h, r = 16) {
  ctx.save();
  ctx.fillStyle = 'rgba(22,26,38,0.78)';
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHUD(ctx, W, H, state) {
  const player = state.karts[0];
  ctx.save();
  ctx.textBaseline = 'middle';
  // Position + lap, top-left.
  panel(ctx, 18, 16, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23c';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(ordinal(player.position), 36, 56);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(`of ${state.karts.length}`, 150, 66);
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillStyle = player.lap >= state.totalLaps ? '#ff9d5c' : '#bfe8ff';
  ctx.fillText(`LAP ${Math.min(player.lap, state.totalLaps)}/${state.totalLaps}`, 36, 98);
  // Race clock + best lap, top-centre.
  panel(ctx, W / 2 - 128, 16, 256, 66);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3d6';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(formatTime(state.raceTime), W / 2, 42);
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillStyle = '#a9c6de';
  ctx.fillText(`BEST LAP  ${formatTime(player.bestLap)}`, W / 2, 68);
  // Standings, right.
  const sw = 216, sh = 34 + state.karts.length * 31;
  panel(ctx, W - sw - 18, 16, sw, sh);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('🏁 STANDINGS', W - sw + 2, 38);
  const sorted = [...state.karts].sort((a, b) => a.position - b.position);
  sorted.forEach((k, i) => {
    const y = 66 + i * 31;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,60,0.2)';
      roundRect(ctx, W - sw - 8, y - 14, sw - 20, 28, 8);
      ctx.fill();
    }
    ctx.fillStyle = '#fff3d6';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(`${k.position}.`, W - sw + 2, y);
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(W - sw + 44, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = k.isPlayer ? '#ffd23c' : '#f2ead8';
    ctx.font = `${k.isPlayer ? '900' : '700'} 17px system-ui, sans-serif`;
    ctx.fillText(k.isPlayer ? 'YOU' : k.name, W - sw + 60, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a9c6de';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(k.finished ? 'FIN' : `L${Math.min(k.lap, state.totalLaps)}`, W - 34, y);
    ctx.textAlign = 'left';
  });
  // Item slot, bottom-left.
  panel(ctx, 18, H - 128, 112, 112, 20);
  ctx.textAlign = 'center';
  if (player.item) {
    const info = ITEM_INFO[player.item];
    ctx.font = '54px system-ui, sans-serif';
    ctx.fillText(info.icon, 74, H - 82);
    ctx.fillStyle = info.color;
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(info.name.toUpperCase(), 74, H - 38);
  } else if (player.rouletteT > 0) {
    const keys = Object.keys(ITEM_INFO);
    const shown = keys[Math.floor(state.time * 14) % keys.length];
    ctx.font = '54px system-ui, sans-serif';
    ctx.fillText(ITEM_INFO[shown].icon, 74, H - 82);
    ctx.fillStyle = '#ffd98a';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('ROLLING…', 74, H - 38);
  } else {
    ctx.fillStyle = 'rgba(255,243,214,0.4)';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.fillText('★', 74, H - 84);
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('NO ITEM', 74, H - 40);
  }
  ctx.fillStyle = 'rgba(255,243,214,0.75)';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('[E] / CLICK', 74, H - 142);
  // Speed + drift charge, bottom-right.
  panel(ctx, W - 238, H - 128, 220, 112, 20);
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boostT > 0 ? '#7ce7ff' : '#fff3d6';
  ctx.font = '900 50px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 96, H - 86);
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillStyle = '#a9c6de';
  ctx.fillText('km/h', W - 40, H - 72);
  // Drift meter.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a9c6de';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('DRIFT', W - 218, H - 44);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, W - 218, H - 36, 180, 13, 6); ctx.fill();
  const charge = Math.min(1, player.driftCharge / 1.15);
  if (charge > 0.02) {
    ctx.fillStyle = player.driftCharge >= 1.15 ? '#ff8a2a' : player.driftCharge >= 0.55 ? '#4fc3e8' : '#bfe8ff';
    roundRect(ctx, W - 218, H - 36, 180 * charge, 13, 6); ctx.fill();
  }
  drawMinimap(ctx, W, H, state);
  ctx.restore();
}

function drawMinimap(ctx, W, H, state) {
  const mw = 236, mh = 158, mx = W / 2 - mw / 2, my = H - mh - 16;
  panel(ctx, mx, my, mw, mh, 16);
  const sx = (x) => mx + 14 + (x / WORLD.w) * (mw - 28);
  const sy = (y) => my + 12 + (y / WORLD.h) * (mh - 24);
  ctx.save();
  ctx.strokeStyle = 'rgba(244,239,228,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => (i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#a87f52';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT.ax), sy(SHORTCUT.ay));
  ctx.lineTo(sx(SHORTCUT.bx), sy(SHORTCUT.by));
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#ffd23c';
  ctx.fillRect(sx(CENTERLINE[0].x) - 2, sy(CENTERLINE[0].y) - 7, 4, 14);
  for (const k of [...state.karts].reverse()) {
    ctx.fillStyle = k.color;
    ctx.beginPath();
    ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6.5 : 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = k.isPlayer ? '#ffd23c' : 'rgba(20,24,34,0.8)';
    ctx.lineWidth = k.isPlayer ? 2.6 : 1.4;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBanner(ctx, W, H, text, sub, color = '#ffd23c') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let fontSize = 68;
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  const textWidth = ctx.measureText(text).width;
  if (textWidth > W - 90) {
    fontSize = Math.floor(fontSize * (W - 90) / textWidth);
    ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  }
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(28,20,28,0.85)';
  ctx.strokeText(text, W / 2, H * 0.34);
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, H * 0.34);
  if (sub) {
    ctx.font = '800 27px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeText(sub, W / 2, H * 0.34 + 58);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(sub, W / 2, H * 0.34 + 58);
  }
  ctx.restore();
}

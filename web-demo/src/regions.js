// v12 REGIONS - everything outside Navapur: SAGARPET (port town) and RAJGARH (hill city) built like Navapur,
// the highways and village roads, the sea bridge, the railway track and stations, and the countryside trees.
// The big places (fort, dam, lighthouse, port, island...) are in landmarks.js.
// All of it goes into world.js's merged chunks (stream.js shows near chunks in full, far ones simple). The land
// itself (terrain.js) and the trees are streamed in tiles around the camera.
import * as THREE from 'three';
import { TOWNS, ISLAND, PADS, LAKE, inNavapur } from './geo.js';
import { TerrainTiles, forestDensity, fieldAt, vnoise } from './terrain.js';
import { BOX, part, mergeParts, floorGeometry, signGeometry } from './mesh.js';
import { HALF_ROAD, FOOT_TOP, ROAD_TOP, STOP_BACK } from './world.js';
import { InstancePool } from './stream.js';
import { seededRandom } from './util.js';
import { buildLandmarks } from './landmarks.js';

export const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
export const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
export const CONE = new THREE.ConeGeometry(1, 1, 12);
export const PYRAMID = new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);   // a square roof (fits a box)
export const DOME = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
export const DISC = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);

// ---------- Name boards (one picture with all the texts) ----------
export const SIGNS = {
  sagarpet: ['SAGARPET', '#1c6b3c', '#fff'], rajgarh: ['RAJGARH', '#1c6b3c', '#fff'], navapur: ['NAVAPUR', '#1c6b3c', '#fff'],
  stnNavapur: ['NAVAPUR NORTH', '#f2c230', '#141414'], stnSagarpet: ['SAGARPET JN.', '#f2c230', '#141414'], stnRajgarh: ['RAJGARH', '#f2c230', '#141414'],
  toll: ['TOLL PLAZA - NH 48', '#1d4fa0', '#fff'], fuel: ['NAVA FUELS', '#d62828', '#fff'], dhaba: ['SHER-E-HIGHWAY DHABA', '#ffb703', '#7a1010'],
  fish: ['FISH MARKET', '#1d70b8', '#fff'], palace: ['LAKE PALACE HOTEL', '#7a1f2b', '#f5e6c8'], port: ['SAGARPET PORT', '#0b3d63', '#fff'],
  island: ['WELCOME TO KAALA DWEEP', '#2f6b2f', '#fff'], fort: ['RAJGARH QILA', '#6b3e1f', '#f5e6c8'], keepOut: ['DANGER - KEEP OUT', '#c81e1e', '#fff'],
  toRajgarh: ['RAJGARH  32 KM', '#1c6b3c', '#fff'], toSagarpet: ['SAGARPET  18 KM', '#1c6b3c', '#fff'], dam: ['RAJGARH DAM', '#1c6b3c', '#fff'],
  heli: ['HELIPAD', '#202020', '#ffd000'], ferry: ['FERRY', '#1d70b8', '#fff'], air: ['AIRSTRIP', '#202020', '#fff'],
  ghat: ['GHAT ROAD - DRIVE SLOW', '#f2c230', '#141414'], temple: ['SHRI GANESH MANDIR', '#e8711a', '#fff8e0'],
  toNavapur: ['NAVAPUR  25 KM', '#1c6b3c', '#fff'], lighthouse: ['SAGARPET LIGHTHOUSE', '#ffffff', '#b01818'],
};
const SIGN_KEYS = Object.keys(SIGNS);
function makeSignAtlas() {
  const cols = 2, cw = 512, ch = 96, rows = Math.ceil(SIGN_KEYS.length / cols);
  const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = 2 ** Math.ceil(Math.log2(rows * ch));
  const g = cv.getContext('2d'), rects = {};
  SIGN_KEYS.forEach((k, i) => {
    const [text, bg, fg] = SIGNS[k], cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
    g.fillStyle = bg; g.fillRect(cx, cy, cw, ch);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(cx + 7, cy + 7, cw - 14, ch - 14);
    let size = 58;
    g.font = `bold ${size}px Arial, sans-serif`;
    while (g.measureText(text).width > cw - 44 && size > 20) { size -= 2; g.font = `bold ${size}px Arial, sans-serif`; }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cx + cw / 2, cy + ch / 2 + 2);
    rects[k] = [cx / cv.width, 1 - (cy + ch) / cv.height, cw / cv.width, ch / cv.height];
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, rects, aspect: cw / ch };
}

// ---------- The railway track (ballast, sleepers, two rails) ----------
function trackTexture() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d'), r = seededRandom(5);
  g.fillStyle = '#6d655c'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 900; i++) { const v = 70 + r() * 70; g.fillStyle = `rgb(${v + 8},${v},${v - 6})`; g.fillRect(r() * 64, r() * 128, 2, 2); }
  for (let k = 0; k < 4; k++) { g.fillStyle = '#4a3626'; g.fillRect(6, k * 32 + 10, 52, 12); g.fillStyle = '#5a4532'; g.fillRect(6, k * 32 + 10, 52, 3); }
  for (const u of [17, 45]) { g.fillStyle = '#3c3f44'; g.fillRect(u - 2, 0, 5, 128); g.fillStyle = '#b9bec4'; g.fillRect(u - 1, 0, 2, 128); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// Falling water (waterfall, dam spillway): stripes that slide down.
function fallTexture() {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d'), r = seededRandom(9);
  g.fillStyle = 'rgba(210,235,245,0.55)'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; g.fillRect(r() * 64, r() * 128, 1 + r() * 3, 14 + r() * 40); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const C = (hex) => new THREE.Color(hex);

export class Regions {
  constructor(game) {
    this.g = game;
    const W = this.W = game.world;
    this.T = W.terrain;
    this.r = seededRandom(1212);
    this.q = game.quality;
    this.anim = [];          // things that move (lighthouse beam, toll barriers, crossing gates, boats)
    this.places = [];        // map icons: {x, z, kind, name}
    this.foodCarts = [];     // street food (eat to get health back)
    this.gates = [];         // level-crossing barriers (railway.js closes them)
    this.stations = [];      // where the train stops
    this.signs = makeSignAtlas();
    this.fallTex = fallTexture();
    W.extraMats = {
      rail: new THREE.MeshStandardMaterial({ map: trackTexture(), roughness: 0.95 }),
      rsign: new THREE.MeshStandardMaterial({ map: this.signs.tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: this.signs.tex, emissiveIntensity: 0.3 }),
      fall: new THREE.MeshBasicMaterial({ map: this.fallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xe8f6ff, fog: true }),
    };
    W.templeYard = (x0, z0, x1, z1) => this.templeYard(x0, z0, x1, z1);
    const t0 = performance.now();
    // The towns use world.js's own random numbers for their shops and flats: lend it ours, so Navapur and
    // everything built after this stays exactly as before.
    const ownRandom = W.random;
    W.random = this.r;
    for (const k of Object.keys(TOWNS)) this.buildTown(TOWNS[k]);
    for (const L of this.T.lines) if (L.rail) this.railLine(L); else this.road(L);
    buildLandmarks(this);
    W.random = ownRandom;
    this.buildMs = performance.now() - t0;
  }

  // ---------- little building helpers (used by landmarks.js too) ----------
  gy(x, z) { return this.T.height(x, z); }
  box(x, y, z, sx, sy, sz, c, ry = 0, key = 'landmark') { this.W.add(key, part(BOX, c, x, y, z, sx, sy, sz, 0, ry, 0), x, z); }
  mesh(geo, c, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, key = 'landmark') { this.W.add(key, part(geo, c, x, y, z, sx, sy, sz, rx, ry, rz), x, z); }
  glow(geo, rgb, x, y, z, sx = 1, sy = 1, sz = 1) { this.W.add('glow', part(geo, new THREE.Color(...rgb), x, y, z, sx, sy, sz), x, z); }
  // A wall / beam from A to B (any direction).
  seg(ax, az, bx, bz, y, h, t, c, key = 'landmark') {
    const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
    this.W.add(key, part(BOX, c, (ax + bx) / 2, y, (az + bz) / 2, len, h, t, 0, ry, 0), (ax + bx) / 2, (az + bz) / 2);
  }
  // Something solid from height y0 up h metres (people and cars bump into it; boats too when it reaches the water).
  solid(x0, z0, x1, z1, y0, h, opts = {}) { return this.W.addSolid(x0, z0, x1, z1, h, { ...opts, y0: y0 - FOOT_TOP }); }
  // A solid wall along a slanted line: a row of small boxes.
  segSolid(ax, az, bx, bz, t, y0, h, opts = {}) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / Math.max(1.5, t)));
    if (Math.abs(ax - bx) < 0.01 || Math.abs(az - bz) < 0.01) {
      return this.solid(Math.min(ax, bx) - t / 2, Math.min(az, bz) - t / 2, Math.max(ax, bx) + t / 2, Math.max(az, bz) + t / 2, y0, h, opts);
    }
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u, s = Math.max(t, len / n) / 2;
      this.solid(x - s, z - s, x + s, z + s, y0, h, { ...opts, nomap: k > 0 || opts.nomap });
    }
  }
  // A floor people can walk on (platforms, jetties, piers): top at height `top`.
  walkway(x0, z0, x1, z1, top) {
    const W = this.W, s = { x0, z0, x1, z1, y0: top - FOOT_TOP, stamp: 0 };
    W.slabs.push(s);
    W.register('s', W.slabs.length - 1, x0, z0, x1, z1);
  }
  circle(x, z, r) { this.W.addCircle(x, z, r); }
  // A name board on two posts, facing (nx, nz).
  sign(key, cx, cz, w, nx, nz, y = null, posts = true) {
    const R = this.signs.rects[key], h = w / this.signs.aspect, gy = y ?? this.gy(cx, cz) + 2.2 + h / 2;
    this.W.add('rsign', signGeometry(cx + nx * 0.06, gy, cz + nz * 0.06, w, h, nx, nz, R), cx, cz);
    this.W.add('rsign', signGeometry(cx - nx * 0.06, gy, cz - nz * 0.06, w, h, -nx, -nz, R), cx, cz);
    this.box(cx, gy, cz, nx ? 0.1 : w + 0.15, h + 0.15, nx ? w + 0.15 : 0.1, 0x3a3d42);
    if (posts) {
      const ground = this.gy(cx, cz), ph = gy - h / 2 - ground;
      for (const s of [-1, 1]) {
        const px = cx + nz * s * w * 0.4, pz = cz - nx * s * w * 0.4;
        if (ph > 0.2) this.box(px, ground + ph / 2, pz, 0.12, ph, 0.12, 0x6b6f75);
      }
    }
  }
  place(x, z, kind, name) { this.places.push({ x, z, kind, name }); }

  // ---------- A town: streets in a grid, blocks of shops and flats (built by world.js like Navapur) ----------
  buildTown(TN) {
    const W = this.W, xs = TN.xs, zs = TN.zs, HR = HALF_ROAD;
    const R = { x0: xs[0] - HR, x1: xs[xs.length - 1] + HR, z0: zs[0] - HR, z1: zs[zs.length - 1] + HR, y: TN.y, name: TN.name, xs, zs };
    W.towns.push(R); this.T.holes.push(R);
    W.yOff = TN.y;
    for (const z of zs) {
      for (let x = R.x0; x < R.x1 - 0.1; x += 80) { const x1 = Math.min(R.x1, x + 80); W.add('asphalt', floorGeometry(x, z - HR, x1, z + HR, ROAD_TOP, 8), (x + x1) / 2, z); }
      W.mapRects.push({ x0: R.x0, z0: z - HR, x1: R.x1, z1: z + HR, kind: 'road' });
    }
    for (const x of xs) for (let j = 0; j < zs.length - 1; j++) {
      const z0 = zs[j] + HR, z1 = zs[j + 1] - HR;
      W.add('asphalt', floorGeometry(x - HR, z0, x + HR, z1, ROAD_TOP, 8), x, (z0 + z1) / 2);
      W.mapRects.push({ x0: x - HR, z0, x1: x + HR, z1, kind: 'road' });
    }
    // Lane dashes, edge lines and zebra crossings.
    const y = ROAD_TOP + 0.006;
    for (const [lines, cross, alongX] of [[zs, xs, true], [xs, zs, false]]) {
      for (const k of lines) for (let j = 0; j < cross.length - 1; j++) {
        const a = cross[j] + STOP_BACK + 1, b = cross[j + 1] - STOP_BACK - 1;
        for (let s = a; s < b - 1; s += 6) {
          const e = Math.min(s + 3, b);
          if (alongX) W.addBox((s + e) / 2, y, k, e - s, 0.01, 0.16, 0xf0f0f0); else W.addBox(k, y, (s + e) / 2, 0.16, 0.01, e - s, 0xf0f0f0);
        }
      }
    }
    for (const cx of xs) for (const cz of zs) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ox = cx + dx * (HR + 2.2), oz = cz + dz * (HR + 2.2);
      if (ox < xs[0] - 1 || ox > xs[xs.length - 1] + 1 || oz < zs[0] - 1 || oz > zs[zs.length - 1] + 1) continue;
      for (let s = -HR + 0.6; s < HR - 0.3; s += 1.0) {
        if (dx !== 0) W.addBox(ox, y, cz + s, 3.2, 0.01, 0.5, 0xf2f2f2); else W.addBox(cx + s, y, oz, 0.5, 0.01, 3.2, 0xf2f2f2);
      }
    }
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      W.buildBlockAt(xs[i] + HR, zs[j] + HR, xs[i + 1] - HR, zs[j + 1] - HR, TN.types[j][i]);
    }
    W.yOff = 0;
    // Welcome boards on the roads into town.
    this.townR = this.townR || {}; this.townR[TN.name] = R;
  }

  // The middle of a temple block: a whitewashed temple with a tall orange shikhara, a bell and a flag.
  templeYard(x0, z0, x1, z1) {
    const W = this.W, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = FOOT_TOP;
    W.add('paving', floorGeometry(x0, z0, x1, z1, FOOT_TOP + 0.005, 2), cx, cz);
    this.templeAt(cx, cz, y, 1, 'static');
    W.addSolid(cx - 5, cz - 5, cx + 5, cz + 5, 7);
  }
  // A temple (scale s) standing at height y (world.yOff is added by world.add for towns).
  templeAt(cx, cz, y, s = 1, key = 'landmark') {
    const W = this.W, add = (geo, c, x, yy, z, sx, sy, sz, ry = 0) => W.add(key, part(geo, c, x, yy, z, sx, sy, sz, 0, ry, 0), x, z);
    add(BOX, 0xe9e1cf, cx, y + 0.4 * s, cz, 10 * s, 0.8 * s, 10 * s);            // plinth
    add(BOX, 0xf3ead8, cx, y + 2.6 * s, cz + 1 * s, 7 * s, 3.6 * s, 6 * s);      // the hall
    for (const dx of [-3, -1, 1, 3]) add(CYL6, 0xf6efe0, cx + dx * s, y + 2.4 * s, cz - 2.6 * s, 0.3 * s, 3.2 * s, 0.3 * s);   // pillars at the front
    add(BOX, 0xd8cdb6, cx, y + 4.15 * s, cz - 0.5 * s, 8 * s, 0.5 * s, 7.6 * s);
    // Shikhara: tapering tiers, orange-gold at the top, a kalash and a saffron flag.
    for (let k = 0; k < 5; k++) add(BOX, k < 3 ? 0xf0e6d2 : 0xe8a33a, cx, y + (4.8 + k * 1.3) * s, cz + 1.2 * s, (5.6 - k * 1.0) * s, 1.3 * s, (5.6 - k * 1.0) * s);
    add(CONE, 0xe07a1f, cx, y + 11.6 * s, cz + 1.2 * s, 0.9 * s, 1.6 * s, 0.9 * s);
    add(BOX, 0x8a8a8a, cx + 0.2 * s, y + 13.4 * s, cz + 1.2 * s, 0.05, 2.4 * s, 0.05);
    W.add(key, part(BOX, 0xff7a00, cx + 0.75 * s, y + 14.2 * s, cz + 1.2 * s, 1.1 * s, 0.7 * s, 0.03), cx, cz);
    add(BOX, 0xd4a017, cx, y + 3.3 * s, cz - 2.9 * s, 0.5 * s, 0.6 * s, 0.4 * s);   // the bell
    if (!this.templeSpots) this.templeSpots = [];
    this.templeSpots.push({ x: cx, z: cz - 4 * s });
  }

  // ---------- Highways, ghat roads and village tracks ----------
  road(L) {
    const pts = L.pts, n = pts.length, hw = L.w / 2, W = this.W;
    const nx = new Float32Array(n), nz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      nx[i] = dz / l; nz[i] = -dx / l;
    }
    const inTown = (p) => W.towns.some((t) => p.x > t.x0 + 0.3 && p.x < t.x1 - 0.3 && p.z > t.z0 + 0.3 && p.z < t.z1 - 0.3);
    const lift = L.dirt ? 0.035 : 0.05, big = L.w >= 9;
    const dirtC = new THREE.Color(0x8a6c4c), white = new THREE.Color(0xeeeeee), yellow = new THREE.Color(0xf2c230);
    const ghat = L.id === 'A' || L.id === 'C' || L.id === 'F';
    for (let k0 = 0; k0 < n - 1; k0 += 24) {
      const k1 = Math.min(n - 1, k0 + 24);
      const pos = [], nor = [], uv = [], col = [], idx = [];
      const mp = [], mn = [], mc = [], mi = [];
      const s0 = pts[k0].s;
      let any = false;
      for (let k = k0; k <= k1; k++) {
        const p = pts[k], y = p.h + lift;
        pos.push(p.x + nx[k] * hw, y, p.z + nz[k] * hw, p.x - nx[k] * hw, y, p.z - nz[k] * hw);
        nor.push(0, 1, 0, 0, 1, 0);
        uv.push(hw / 8, (p.s - s0) / 8, -hw / 8, (p.s - s0) / 8);
        if (L.dirt) for (let v = 0; v < 2; v++) { const f = 0.9 + 0.2 * vnoise(p.x * 0.3 + v, p.z * 0.3); col.push(dirtC.r * f, dirtC.g * f, dirtC.b * f); }
        if (k < k1 && !(inTown(p) && inTown(pts[k + 1]))) {
          const a = (k - k0) * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);   // wound to face up
          any = true;
          // Markings: dashed centre line (solid yellow on the ghats), white edge lines.
          if (!L.dirt) {
            const q = pts[k + 1], yy = Math.max(y, q.h + lift) + 0.012;
            const strip = (off, w, c) => {
              const b = mp.length / 3;
              mp.push(p.x + nx[k] * (off + w), yy, p.z + nz[k] * (off + w), p.x + nx[k] * (off - w), yy, p.z + nz[k] * (off - w),
                q.x + nx[k + 1] * (off + w), yy, q.z + nz[k + 1] * (off + w), q.x + nx[k + 1] * (off - w), yy, q.z + nz[k + 1] * (off - w));
              for (let v = 0; v < 4; v++) { mn.push(0, 1, 0); mc.push(c.r, c.g, c.b); }
              mi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
            };
            if (big || L.w >= 7) { strip(hw - 0.35, 0.07, white); strip(-hw + 0.35, 0.07, white); }
            const steep = ghat && Math.abs(q.h - p.h) > 0.12;
            if (steep) { strip(0.12, 0.05, yellow); strip(-0.12, 0.05, yellow); }
            else if (Math.floor(p.s / 4) % 2 === 0) strip(0, 0.07, white);
          }
        }
      }
      if (!any) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (L.dirt) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mid = pts[Math.floor((k0 + k1) / 2)];
      W.add(L.dirt ? 'landmark' : 'asphalt', geo, mid.x, mid.z);
      if (mi.length) {
        const mg = new THREE.BufferGeometry();
        mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3));
        mg.setAttribute('normal', new THREE.Float32BufferAttribute(mn, 3));
        mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3));
        mg.setIndex(mi);
        W.add('static', mg, mid.x, mid.z);
      }
      for (let k = k0; k < k1; k += 3) {   // the big map
        const p = pts[k];
        if (!inTown(p)) W.mapRects.push({ x0: p.x - hw, z0: p.z - hw, x1: p.x + hw, z1: p.z + hw, kind: L.dirt ? 'dirt' : 'road' });
      }
    }
    this.bridges(L);
    // Kilometre stones (white with a yellow top) every 200 m on the highways, ghat warning boards.
    if (big) {
      for (let k = 25; k < n - 25; k += 50) {
        const p = pts[k];
        if (p.bridge || inTown(p) || inNavapur(p.x, p.z)) continue;
        const sx = p.x + nx[k] * (hw + 1.2), sz = p.z + nz[k] * (hw + 1.2), gy = this.gy(sx, sz);
        this.box(sx, gy + 0.35, sz, 0.45, 0.7, 0.2, 0xf4f4f0, Math.atan2(nx[k], nz[k]), 'static');
        this.box(sx, gy + 0.78, sz, 0.45, 0.18, 0.21, 0xf2c230, Math.atan2(nx[k], nz[k]), 'static');
      }
    }
  }

  // Bridges over water (sea bridge, rail bridge, the dam crest): deck, railings, pillars, lamps.
  bridges(L) {
    const P = L.pts;
    let a = -1;
    for (let i = 0; i <= P.length; i++) {
      const on = i < P.length && P[i].bridge;
      if (on && a < 0) a = i;
      if (!on && a >= 0) { this.bridge(L, P[a], P[Math.min(P.length - 1, i)]); a = -1; }
    }
  }
  bridge(L, A, B) {
    const len = Math.hypot(B.x - A.x, B.z - A.z), ux = (B.x - A.x) / len, uz = (B.z - A.z) / len, nx = uz, nz = -ux;
    const top = A.h, hw = L.w / 2, dam = L.id === 'C', rail = L.rail;
    const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
    if (!dam) this.seg(A.x, A.z, B.x, B.z, top - 0.75, 1.4, L.w + 1.6, 0x9c9a94);   // the deck
    // Railings (concrete on road bridges, steel on the rail bridge) - solid for cars and people.
    for (const s of [-1, 1]) {
      const ox = nx * s * (hw + 0.55), oz = nz * s * (hw + 0.55);
      if (!rail) {
        this.seg(A.x + ox, A.z + oz, B.x + ox, B.z + oz, top + 0.5, 1.0, 0.4, 0xd9d4c8);
        this.seg(A.x + ox, A.z + oz, B.x + ox, B.z + oz, top + 1.04, 0.1, 0.5, 0xf0ece2);
      }
      this.segSolid(A.x + ox, A.z + oz, B.x + ox, B.z + oz, 0.5, top, 1.0, { nomap: true });
    }
    // Pillars down to the river bed (boats bump into them).
    if (!dam) for (let d = 18; d < len - 10; d += 34) {
      const x = A.x + ux * d, z = A.z + uz * d, bed = Math.min(this.gy(x, z), -0.6) - 1;
      const h = top - 1.45 - bed;
      for (const s of [-1, 1]) {
        const px = x + nx * s * hw * 0.55, pz = z + nz * s * hw * 0.55;
        this.mesh(CYL, 0xb3aea4, px, bed + h / 2, pz, 1.3, h, 1.3);
        this.solid(px - 1.3, pz - 1.3, px + 1.3, pz + 1.3, bed, h, { nosight: true, nomap: true });
      }
      this.box(x, top - 1.6, z, ux ? 3 : L.w + 1, 0.9, ux ? L.w + 1 : 3, 0xa8a399);
    }
    if (rail) {   // a steel truss over the rail bridge
      for (const s of [-1, 1]) {
        const ox = nx * s * 2.7, oz = nz * s * 2.7;
        this.seg(A.x + ox, A.z + oz, B.x + ox, B.z + oz, top + 6.2, 0.45, 0.45, 0x7c3a2a);
        this.seg(A.x + ox, A.z + oz, B.x + ox, B.z + oz, top + 0.35, 0.45, 0.45, 0x7c3a2a);
        for (let d = 0; d <= len; d += 10) {
          const x = A.x + ux * d + ox, z = A.z + uz * d + oz;
          this.box(x, top + 3.2, z, 0.35, 6.2, 0.35, 0x7c3a2a);
          if (d + 10 <= len) {
            const x2 = x + ux * 10, z2 = z + uz * 10, mx = (x + x2) / 2, mz = (z + z2) / 2;
            this.mesh(BOX, 0x8a4532, mx, top + 3.2, mz, 11.7, 0.28, 0.28, 0, Math.atan2(-uz, ux), (d / 10) % 2 ? 0.55 : -0.55);
          }
        }
      }
      for (let d = 0; d <= len; d += 10) this.box(A.x + ux * d, top + 6.3, A.z + uz * d, ux ? 0.3 : 5.6, 0.3, ux ? 5.6 : 0.3, 0x7c3a2a);
      return;
    }
    if (dam) return;
    // Lamps along the sea bridge, and two tall towers with fan cables (a cable-stayed sea link).
    for (let d = 10, k = 0; d < len - 5; d += 30, k++) {
      const s = k % 2 ? 1 : -1, px = A.x + ux * d + nx * s * (hw + 0.55), pz = A.z + uz * d + nz * s * (hw + 0.55);
      this.box(px, top + 4.2, pz, 0.16, 7, 0.16, 0x50545a);
      this.box(px - nx * s * 0.9, top + 7.6, pz - nz * s * 0.9, nx ? 1.8 : 0.15, 0.12, nz ? 1.8 : 0.15, 0x50545a);
      this.glow(BOX, [3.2, 2.5, 1.4], px - nx * s * 1.6, top + 7.5, pz - nz * s * 1.6, nx ? 0.5 : 0.25, 0.06, nz ? 0.5 : 0.25);
    }
    const cables = this.cables || (this.cables = []);
    for (const f of [0.3, 0.7]) {
      const x = A.x + ux * len * f, z = A.z + uz * len * f, H = 44;
      for (const s of [-1, 1]) {
        const px = x + nx * s * (hw + 1.2), pz = z + nz * s * (hw + 1.2);
        this.box(px, top + H / 2, pz, 1.6, H, 1.6, 0xcfcac0);
        this.solid(px - 0.8, pz - 0.8, px + 0.8, pz + 0.8, -8, top + H + 8, { nomap: true });
        for (let c = 1; c <= 6; c++) for (const dir of [-1, 1]) {
          const d = dir * c * 9.5;
          cables.push(px, top + H - 1 - c * 1.6, pz, px + ux * d, top + 0.9, pz + uz * d);
        }
      }
      this.box(x, top + H - 3, z, ux ? 1.4 : L.w + 4.2, 1.6, ux ? L.w + 4.2 : 1.4, 0xcfcac0);
      this.box(x, top + 12, z, ux ? 1.2 : L.w + 4, 1.2, ux ? L.w + 4 : 1.2, 0xcfcac0);
      this.glow(BOX, [4, 0.3, 0.2], x, top + H + 0.6, z, 0.5, 0.5, 0.5);
    }
  }

  // ---------- The railway ----------
  railLine(L) {
    const pts = L.pts, n = pts.length, W = this.W, hw = 1.7;
    const steel = new THREE.Color(0x8f949b);
    for (let k0 = 0; k0 < n - 1; k0 += 24) {
      const k1 = Math.min(n - 1, k0 + 24);
      const pos = [], nor = [], uv = [], idx = [], rp = [], rn = [], rc = [], ri = [];
      const s0 = pts[k0].s;
      for (let k = k0; k <= k1; k++) {
        const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
        const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
        const y = p.h + 0.09;
        pos.push(p.x + nx * hw, y, p.z + nz * hw, p.x - nx * hw, y, p.z - nz * hw);
        nor.push(0, 1, 0, 0, 1, 0);
        uv.push(1, (p.s - s0) / 2.4, 0, (p.s - s0) / 2.4);
        if (k < k1) {
          const i = (k - k0) * 2;
          idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);   // wound to face up
          const q = pts[k + 1], q2 = pts[Math.min(n - 1, k + 2)], ex = q2.x - p.x, ez = q2.z - p.z, el = Math.hypot(ex, ez) || 1, mx = ez / el, mz = -ex / el;
          for (const g of [-0.72, 0.72]) {   // the two rails stand up a little
            const bb = rp.length / 3, yy = y + 0.13, yq = q.h + 0.22;
            rp.push(p.x + nx * (g + 0.04), yy, p.z + nz * (g + 0.04), p.x + nx * (g - 0.04), yy, p.z + nz * (g - 0.04),
              q.x + mx * (g + 0.04), yq, q.z + mz * (g + 0.04), q.x + mx * (g - 0.04), yq, q.z + mz * (g - 0.04));
            for (let v = 0; v < 4; v++) { rn.push(0, 1, 0); rc.push(steel.r, steel.g, steel.b); }
            ri.push(bb, bb + 1, bb + 2, bb + 1, bb + 3, bb + 2);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const mid = pts[Math.floor((k0 + k1) / 2)];
      W.add('rail', geo, mid.x, mid.z);
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
      rg.setAttribute('normal', new THREE.Float32BufferAttribute(rn, 3));
      rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
      rg.setIndex(ri);
      W.add('landmark', rg, mid.x, mid.z);
      for (let k = k0; k < k1; k += 3) { const p = pts[k]; W.mapRects.push({ x0: p.x - 1.5, z0: p.z - 1.5, x1: p.x + 1.5, z1: p.z + 1.5, kind: 'rail' }); }
    }
    this.railPts = pts;
    this.bridges(L);
  }

  // ---------- After world.finishStatic: water, land tiles, trees ----------
  afterStatic() {
    const g = this.g, W = this.W;
    this.tiles = new TerrainTiles(g, this.T);
    this.props = new PropField(this);
    // The lake behind the dam (the same moving water as the sea).
    const seaMat = W.seaMesh.material;
    const lake = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
    const LK = LAKE;
    lake.scale(LK.rx, 1, LK.rz); lake.translate(LK.x, LK.level, LK.z);
    const uvA = lake.attributes.uv, pA = lake.attributes.position;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, pA.getX(i) / 7000, pA.getZ(i) / 7000);
    const lm = new THREE.Mesh(lake, seaMat); lm.receiveShadow = false;
    g.scene.add(lm);
    for (const w of this.pools || []) {   // small still pools (the waterfall's)
      const d = new THREE.CircleGeometry(w.r, 24).rotateX(-Math.PI / 2).translate(w.x, w.y, w.z);
      const uvB = d.attributes.uv, pB = d.attributes.position;
      for (let i = 0; i < uvB.count; i++) uvB.setXY(i, pB.getX(i) / 7000, pB.getZ(i) / 7000);
      g.scene.add(new THREE.Mesh(d, seaMat));
    }
    if (this.cables && this.cables.length) {
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(this.cables, 3));
      g.scene.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0xe8e4dc })));
    }
    for (const a of this.anim) if (a.init) a.init();
  }

  // Called by stream.js every frame.
  stream(cam, view) {
    if (!this.tiles) return;
    this.tiles.update(cam, view);
    this.props.update(cam);
  }
  loadedCount() { return this.tiles ? this.tiles.count() : 0; }

  update(dt) {
    this.fallTex.offset.y += dt * 1.6;
    for (const a of this.anim) a.update(dt);
  }
}

// ---------- Trees, palms, bushes, rocks and haystacks: instanced, streamed in 100 m tiles ----------
const PT = 100;
function palmCrown() {
  const parts = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    parts.push(part(BOX, 0xffffff, Math.sin(a) * 1.5, -0.35, Math.cos(a) * 1.5, 0.55, 0.06, 3.2, 0.42, a, 0));
  }
  parts.push(part(new THREE.IcosahedronGeometry(0.4, 0), 0xffffff, 0, -0.15, 0));
  const g = mergeParts(parts);
  g.deleteAttribute('color');
  return g;
}
class PropField {
  constructor(R) {
    this.R = R; this.T = R.T; this.W = R.W;
    const g = R.g, q = g.quality;
    this.range = { low: 230, medium: 310, high: 400 }[q] || 300;
    this.dens = { low: 0.45, medium: 0.7, high: 1 }[q] || 0.7;
    const sh = q !== 'low';
    const mat = (rough) => new THREE.MeshStandardMaterial({ roughness: rough, flatShading: true });
    const trunkG = new THREE.CylinderGeometry(0.16, 0.26, 1, 6).translate(0, 0.5, 0);
    const N = { low: 1600, medium: 2600, high: 3800 }[q] || 2600;
    this.pools = {
      trunk: new InstancePool(g.scene, trunkG, mat(0.95), N, { shadow: sh, colors: true }),
      crown: new InstancePool(g.scene, new THREE.IcosahedronGeometry(1, 0), mat(0.85), N, { shadow: sh, colors: true }),
      ptrunk: new InstancePool(g.scene, new THREE.CylinderGeometry(0.13, 0.2, 1, 6).translate(0, 0.5, 0), mat(0.9), 900, { shadow: sh, colors: true }),
      pcrown: new InstancePool(g.scene, palmCrown(), new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), 900, { shadow: sh, colors: true }),
      bush: new InstancePool(g.scene, new THREE.IcosahedronGeometry(1, 0), mat(0.9), 1500, { colors: true }),
      rock: new InstancePool(g.scene, new THREE.DodecahedronGeometry(1, 0), mat(1), 700, { shadow: sh, colors: true }),
      hay: new InstancePool(g.scene, new THREE.ConeGeometry(1, 1, 8).translate(0, 0.5, 0), mat(1), 300, { colors: true }),
    };
    this.tiles = new Map();   // shown tiles: key -> list of [pool, index]
    this.cache = new Map();   // generated tiles: key -> props (colliders registered once)
    this.t = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    // Places where no trees grow: the cities, flat places (pads), the landmarks' yards.
    this.keepOut = [...R.W.towns.map((t) => ({ x0: t.x0 - 8, z0: t.z0 - 8, x1: t.x1 + 8, z1: t.z1 + 8 })), ...(R.keepOut || [])];
    for (const p of PADS) {
      if (p.r) this.keepOut.push({ x0: p.r[0] - 5, z0: p.r[1] - 5, x1: p.r[2] + 5, z1: p.r[3] + 5 });
      else this.keepOut.push({ cx: p.c[0], cz: p.c[1], rad: p.c[2] + 6 });
    }
  }

  blocked(x, z) {
    if (x > -260 && x < 260 && z > -290 && z < 262) return true;   // Navapur
    for (const k of this.keepOut) {
      if (k.rad) { if ((x - k.cx) ** 2 + (z - k.cz) ** 2 < k.rad * k.rad) return true; }
      else if (x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1) return true;
    }
    return false;
  }

  gen(ti, tj) {
    const T = this.T, out = [], r = seededRandom(ti * 7919 + tj * 104729 + 7);
    const x0 = ti * PT, z0 = tj * PT, step = 7;
    for (let a = 0; a < PT / step; a++) for (let b = 0; b < PT / step; b++) {
      const x = x0 + (a + r()) * step, z = z0 + (b + r()) * step, roll = r(), roll2 = r(), size = r(), yaw = r() * 6.28;
      if (this.blocked(x, z)) continue;
      const h = T.height(x, z), w = T.water(x, z);
      if (h < w + 0.25) continue;
      const rd = T.roadDist(x, z);
      if (rd < 6) continue;
      const hx = T.height(x + 2, z) - T.height(x - 2, z), hz = T.height(x, z + 2) - T.height(x, z - 2), slope = Math.hypot(hx, hz) / 4;
      const island = Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r * 1.3;
      const coast = h < w + 2.6 && (island || z < 60);
      if (coast) { if (roll < 0.11 * this.dens + (island ? 0.1 : 0)) out.push({ k: 'palm', x, y: h, z, s: 0.85 + size * 0.4, yaw }); continue; }
      if (slope > 0.75) { if (roll < 0.05) out.push({ k: 'rock', x, y: h, z, s: 0.8 + size * 1.6, yaw }); continue; }
      const d = forestDensity(T, x, z, h, slope) * this.dens;
      if (fieldAt(x, z) >= 0) { if (roll < 0.012) out.push({ k: 'hay', x, y: h, z, s: 1 + size * 0.5, yaw }); continue; }
      if (roll < d) out.push({ k: island && roll2 < 0.35 ? 'palm' : 'tree', x, y: h, z, s: 0.8 + size * 0.7, yaw, t: roll2 });
      else if (roll < d + 0.05 * this.dens) out.push({ k: slope > 0.35 && roll2 < 0.5 ? 'rock' : 'bush', x, y: h, z, s: 0.5 + size * 0.8, yaw });
    }
    for (const p of out) {   // trunks and rocks are solid (cars crash into trees)
      if (p.k === 'tree') this.W.addCircle(p.x, p.z, 0.3 * p.s);
      else if (p.k === 'palm') this.W.addCircle(p.x, p.z, 0.25);
      else if (p.k === 'rock' && p.s > 1.2) this.W.addCircle(p.x, p.z, 0.7 * p.s);
    }
    return out;
  }

  put(list, pool, x, y, z, sx, sy, sz, rx, ry, rz, color) {
    this.q.setFromEuler(this.e.set(rx, ry, rz));
    this.m.compose(this.v.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    const i = this.pools[pool].take(this.m, color);
    if (i >= 0) list.push(pool, i);
  }

  show(props) {
    const list = [], c = this.c;
    for (const p of props) {
      const { x, y, z, s, yaw } = p;
      if (p.k === 'tree') {
        const kind = p.t;   // 0..1: neem/mango (round), a few tall ones
        const tall = kind > 0.8;
        this.put(list, 'trunk', x, y - 0.2, z, s, (tall ? 4.6 : 2.8) * s, s, 0, yaw, 0, c.setRGB(0.36 + kind * 0.08, 0.27, 0.19));
        const g = 0.32 + kind * 0.16;
        c.setRGB(0.16 + kind * 0.12, g + 0.12, 0.1 + kind * 0.05);
        if (tall) this.put(list, 'crown', x, y + 5.2 * s, z, 1.5 * s, 2.4 * s, 1.5 * s, 0, yaw, 0, c);
        else this.put(list, 'crown', x, y + 3.5 * s, z, 2.1 * s, 1.55 * s, 2.1 * s, 0, yaw, 0, c);
      } else if (p.k === 'palm') {
        const H = 7 * s + 2, lx = Math.sin(yaw) * 0.12, lz = Math.cos(yaw) * 0.12;
        this.put(list, 'ptrunk', x, y - 0.2, z, 1, H, 1, lz, 0, -lx, c.setRGB(0.5, 0.4, 0.29));
        this.put(list, 'pcrown', x + lx * H, y + H - 0.3, z + lz * H, s, s, s, 0, yaw, 0, c.setRGB(0.28, 0.5, 0.18));
      } else if (p.k === 'bush') {
        this.put(list, 'bush', x, y + 0.35 * s, z, 1.2 * s, 0.8 * s, 1.2 * s, 0, yaw, 0, c.setRGB(0.24, 0.4, 0.16));
      } else if (p.k === 'rock') {
        this.put(list, 'rock', x, y + 0.2 * s, z, s, 0.7 * s, s * 1.2, 0.2, yaw, 0.1, c.setRGB(0.48, 0.44, 0.4));
      } else if (p.k === 'hay') {
        this.put(list, 'hay', x, y - 0.1, z, 1.6 * s, 2.2 * s, 1.6 * s, 0, yaw, 0, c.setRGB(0.82, 0.68, 0.32));
      }
    }
    return list;
  }

  update(cam) {
    this.t -= 1 / 60;
    if (this.t > 0) return;
    this.t = 0.25;
    const R = this.range, keep = R + 60;
    const ti0 = Math.floor((cam.x - R) / PT), ti1 = Math.floor((cam.x + R) / PT), tj0 = Math.floor((cam.z - R) / PT), tj1 = Math.floor((cam.z + R) / PT);
    for (const [k, list] of this.tiles) {
      const ti = Math.floor(k / 10000) - 50, tj = (k % 10000) - 50;
      const d = Math.hypot(Math.max(ti * PT - cam.x, 0, cam.x - ti * PT - PT), Math.max(tj * PT - cam.z, 0, cam.z - tj * PT - PT));
      if (d > keep) { for (let i = 0; i < list.length; i += 2) this.pools[list[i]].give(list[i + 1]); this.tiles.delete(k); }
    }
    let budget = 3;
    const todo = [];
    for (let tj = tj0; tj <= tj1; tj++) for (let ti = ti0; ti <= ti1; ti++) {
      const k = (ti + 50) * 10000 + (tj + 50);
      if (this.tiles.has(k)) continue;
      const d = Math.hypot(Math.max(ti * PT - cam.x, 0, cam.x - ti * PT - PT), Math.max(tj * PT - cam.z, 0, cam.z - tj * PT - PT));
      if (d <= R) todo.push({ k, ti, tj, d });
    }
    todo.sort((a, b) => a.d - b.d);
    for (const w of todo) {
      if (budget-- <= 0) break;
      let props = this.cache.get(w.k);
      if (!props) { props = this.gen(w.ti, w.tj); this.cache.set(w.k, props); }
      this.tiles.set(w.k, this.show(props));
    }
    for (const p of Object.values(this.pools)) p.flush();
  }
}

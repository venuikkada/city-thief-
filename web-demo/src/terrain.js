// v12 TERRAIN - the land around Navapur: coast and sea, the creek, fields, the ghat escarpment, the Rajgarh
// plateau with its lake, and the island. One height map (a sample every 4 m) is made at load time; roads and
// the railway are pressed flat into it (cuttings and embankments). Everything that stands on the ground asks
// it: Vikram, people, cars, police, boats (world.groundAt).
// Drawing: 200 x 200 m tiles, built only near the camera - fine (4 m) near, rough (8 m / 20 m) far, none past
// the fog. Tiles far away are thrown away again (memory on phones).
import * as THREE from 'three';
import { BOUNDS, NAVAPUR, ROADS, RAIL, PADS, LAKE, ISLAND, SEA, smooth, spline, inNavapur } from './geo.js';

const RES = 4;          // metres between height samples
const TILE = 200;       // metres per drawn tile
const WALL_Z = -237.5, SAND_END = -272;   // Navapur's beach (world.js)

// ---------- noise ----------
function hash2(i, j) {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, oct = 3) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { s += a * vnoise(x * f, z * f); n += a; f *= 2.03; a *= 0.5; x += 17.3; }
  return s / n;
}

// ---------- the shape of the land ----------
export function creekX(z) { return -560 + 30 * Math.sin(z / 230); }
export function creekHW(z) { return 34 + 116 * (1 - smooth(-260, 120, z)); }
export function coastZ(x) {
  if (x >= -300 && x <= 300) return -252;
  if (x > 300) return -252 - (x - 300) * 0.32 + 10 * Math.sin(x / 85) * smooth(300, 420, x);
  return -252 + 125 * smooth(-300, -950, x) + 9 * Math.sin(x / 70) * smooth(-300, -420, x) - 62 * Math.exp(-(((x + 1352) / 48) ** 2));
}
export const plateauEdge = (x) => 960 + 40 * Math.sin(x / 150) + 22 * Math.sin(x / 57 + 1.3);
const seaFloor = (d) => -0.9 - Math.min(13, d * 0.045);

function landH(x, z) {
  let h = 1.6 + 3.4 * fbm(x * 0.0035 + 11, z * 0.0035 + 7, 3) + 0.8 * vnoise(x * 0.025, z * 0.025);
  h += 30 * smooth(420, 760, x) * (0.55 + 0.45 * fbm(x * 0.006, z * 0.006, 2));           // western ridge
  h += 26 * smooth(-1330, -1520, x) * (0.55 + 0.45 * fbm(x * 0.006 + 3, z * 0.006, 2));    // eastern hills
  // The plateau (Rajgarh) behind a wavy escarpment.
  const edge = plateauEdge(x);
  const p = smooth(edge - 120, edge + 90, z);
  if (p > 0) {
    const top = 45 + 6 * (fbm(x * 0.006 + 5, z * 0.006 + 9, 3) - 0.5) + 16 * smooth(1590, 1760, z) * fbm(x * 0.01, z * 0.01, 2);
    h = h * (1 - p) + top * p;
  }
  const df = Math.hypot(x - 420, z - 1420);   // the fort's hill
  if (df < 280) h += 30 * Math.exp(-(df * df) / (95 * 95));
  // Flat around Navapur (the old city stands at 0 m).
  const dn = Math.hypot(Math.max(NAVAPUR.x0 - x, 0, x - NAVAPUR.x1), Math.max(0, z - NAVAPUR.z1));
  return 0.12 + (h - 0.12) * smooth(0, 110, dn);
}

export function islandH(x, z) {
  const dx = x - ISLAND.x, dz = z - ISLAND.z, r = Math.hypot(dx, dz);
  if (r > 380) return -99;
  const a = Math.atan2(dz, dx);
  const R = ISLAND.r + 30 * Math.sin(3 * a + 0.4) + 18 * Math.sin(5 * a + 1.7);
  const q = r / R;
  if (q > 1.3) return -99;
  const shore = smooth(1.2, 0.86, q);
  const pk = (x + 470) ** 2 + (z + 950) ** 2;
  const inland = 2.0 + 29 * Math.exp(-pk / (125 * 125)) + 3.5 * fbm(x * 0.02, z * 0.02, 2) * smooth(1.0, 0.7, q);
  return -13.9 * (1 - shore) + inland * shore;
}

export function baseHeight(x, z) {
  let h = landH(x, z);
  // The sea and its beaches.
  const d = coastZ(x) - z;
  if (d > -55) { const t = smooth(-55, 4, d); h = h * (1 - t) + seaFloor(Math.max(0, d)) * t; }
  // The creek (a sea inlet), narrowing into the river gorge below the dam.
  if (z > -460 && z < 1152) {
    const dc = Math.abs(x - creekX(z)) - creekHW(z);
    if (dc < 36) {
      const t = smooth(36, -3, dc);
      const bed = -1.3 - 3.9 * smooth(0, creekHW(z) * 0.7, -dc);
      h = h * (1 - t) + Math.min(h, bed) * t;
    }
  }
  // The lake behind the dam (its shores stay above the water).
  const e = ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2;
  if (e < 2.2 && z > 1146) {
    h = Math.max(h, LAKE.level + 1.6);
    if (e < 1.35) { const t = smooth(1.35, 0.96, e); h = h * (1 - t) + (LAKE.level - 1.4 - 6 * Math.max(0, 1 - e)) * t; }
  }
  // Kaala Dweep.
  const ih = islandH(x, z);
  if (ih > h) h = ih;
  return h;
}

// The height Navapur itself has (its streets are 0, the beach slopes into the sea) - kept exactly as before.
function navapurH(x, z) {
  if (z < WALL_Z - 0.6) { const t = Math.min(1, Math.max(0, (WALL_Z - z) / (WALL_Z - SAND_END))); return -0.15 - t * 1.15; }
  return 0;
}

export class Terrain {
  constructor() {
    const B = BOUNDS;
    this.x0 = B.x0; this.z0 = B.z0;
    this.nx = Math.round((B.x1 - B.x0) / RES) + 1;
    this.nz = Math.round((B.z1 - B.z0) / RES) + 1;
    const N = this.nx * this.nz;
    this.h = new Float32Array(N);
    this.road = new Uint8Array(N).fill(255);   // distance to the nearest road edge (m, 255 = far)
    this.kind = new Uint8Array(N);              // 1 asphalt, 2 dirt, 3 rail
    this.pad = new Uint8Array(N);               // ground of flat places: 1 concrete, 2 bare earth, 3 sand
    this.holes = [];                            // town footprints (their own streets are drawn by world.js)
    const t0 = performance.now();
    for (let j = 0; j < this.nz; j++) {
      const z = this.z0 + j * RES;
      for (let i = 0; i < this.nx; i++) this.h[j * this.nx + i] = baseHeight(this.x0 + i * RES, z);
    }
    this.stampPads();
    this.lines = [];   // roads + rail with heights (for drawing, traffic lanes, the map)
    this.decks = [];   // bridge decks: segments with a top height
    for (const R of ROADS) this.lines.push(this.profile(R, R.w, R.dirt ? 2 : 1));
    this.lines.push(this.profile({ id: 'rail', pts: RAIL.pts, bridge: RAIL.bridge }, 5, 3));
    this.stampLines();
    this.navapurHole();
    this.buildDeckGrid();
    this.buildMs = performance.now() - t0;
  }

  idx(i, j) { return j * this.nx + i; }
  // Height at a grid sample (clamped to the map).
  at(i, j) {
    i = i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i; j = j < 0 ? 0 : j >= this.nz ? this.nz - 1 : j;
    return this.h[j * this.nx + i];
  }
  // Height of the ground (the same triangles the tiles draw).
  height(x, z) {
    const gx = (x - this.x0) / RES, gz = (z - this.z0) / RES;
    let i = Math.floor(gx), j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= this.nx - 1 || j >= this.nz - 1) return this.at(i, j);
    const fx = gx - i, fz = gz - j, k = j * this.nx + i, H = this.h;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + this.nx], h11 = H[k + this.nx + 1];
    return fx > fz ? h00 + (h10 - h00) * fx + (h11 - h10) * fz : h00 + (h01 - h00) * fz + (h11 - h01) * fx;
  }
  roadDist(x, z) {
    const i = Math.round((x - this.x0) / RES), j = Math.round((z - this.z0) / RES);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 255;
    return this.road[j * this.nx + i];
  }
  water(x, z) {   // the water level here (the lake is higher than the sea)
    if (z > 1140 && ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2 < 1.5) return LAKE.level;
    return SEA;
  }

  // Flat places (towns, airstrips, the fort top...).
  stampPads() {
    for (const p of PADS) {
      let x0, z0, x1, z1, cx, cz, rad = 0;
      if (p.r) { [x0, z0, x1, z1] = p.r; cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; } else { [cx, cz, rad] = p.c; x0 = cx - rad; x1 = cx + rad; z0 = cz - rad; z1 = cz + rad; }
      const target = p.h ?? Math.max(0.5, this.height(cx, cz));
      p.y = target;
      const b = p.blend;
      const i0 = Math.max(0, Math.floor((x0 - b - this.x0) / RES)), i1 = Math.min(this.nx - 1, Math.ceil((x1 + b - this.x0) / RES));
      const j0 = Math.max(0, Math.floor((z0 - b - this.z0) / RES)), j1 = Math.min(this.nz - 1, Math.ceil((z1 + b - this.z0) / RES));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = this.x0 + i * RES, z = this.z0 + j * RES;
        const d = rad ? Math.max(0, Math.hypot(x - cx, z - cz) - rad) : Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
        if (d >= b) continue;
        const k = 1 - smooth(0, b, d), id = j * this.nx + i;
        this.h[id] = this.h[id] * (1 - k) + target * k;
        if (p.g && d < b * 0.25) this.pad[id] = p.g;
      }
    }
  }

  // A road / the railway: a smooth line with a height at every point (it climbs evenly on the ghats,
  // follows the land on the plains, stays level on bridges).
  profile(R, w, kind) {
    const pts = spline(R.pts, 4);
    const n = R.pts.length;
    const sAt = new Array(n).fill(0);
    for (const p of pts) if (p.t === 0) sAt[p.seg] = p.s;
    sAt[n - 1] = pts[pts.length - 1].s;
    // The land under the road, smoothed along it.
    const raw = pts.map((p) => this.height(p.x, p.z));
    const sm = raw.map((_, i) => {
      let s = 0, c = 0;
      for (let k = Math.max(0, i - 8); k <= Math.min(raw.length - 1, i + 8); k++) { s += raw[k]; c++; }
      return Math.max(0.6, s / c);
    });
    const smAt = (s) => { let k = pts.findIndex((p) => p.s >= s); if (k < 0) k = pts.length - 1; return sm[k]; };
    const H = R.pts.map((p, i) => p[2] ?? smAt(sAt[i]));
    const linear = new Array(n).fill(false);
    const ranges = [R.bridge, R.climb, R.descend].filter(Boolean);
    for (const [a, b] of ranges) for (let i = a; i < b; i++) linear[i] = [a, b];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], sg = Math.min(p.seg, n - 2);
      const L = linear[sg];
      if (L) { const [a, b] = L; p.h = H[a] + (H[b] - H[a]) * (p.s - sAt[a]) / Math.max(1, sAt[b] - sAt[a]); }
      else {
        const u = (p.s - sAt[sg]) / Math.max(1, sAt[sg + 1] - sAt[sg]);
        const both = R.pts[sg][2] !== undefined && R.pts[sg + 1][2] !== undefined;
        p.h = both ? H[sg] + (H[sg + 1] - H[sg]) * u : sm[i] + (H[sg] - smAt(sAt[sg])) * (1 - u) + (H[sg + 1] - smAt(sAt[sg + 1])) * u;
      }
      p.bridge = !!(R.bridge && sg >= R.bridge[0] && sg < R.bridge[1]);
    }
    return { id: R.id, name: R.name, w, kind, pts, fast: R.fast || 1, dirt: !!R.dirt, island: !!R.island, rail: kind === 3 };
  }

  // Press the roads and the railway into the land.
  stampLines() {
    const N = this.nx * this.nz, best = new Float32Array(N).fill(1e9), target = new Float32Array(N), bw = new Uint8Array(N);
    for (const L of this.lines) {
      const hw = L.w / 2, blend = L.rail ? 9 : L.w >= 9 ? 15 : 9;
      for (let k = 0; k < L.pts.length - 1; k++) {
        const a = L.pts[k], b = L.pts[k + 1];
        if (a.bridge && b.bridge) continue;
        const r = hw + blend;
        const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r - this.x0) / RES)), i1 = Math.min(this.nx - 1, Math.ceil((Math.max(a.x, b.x) + r - this.x0) / RES));
        const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - r - this.z0) / RES)), j1 = Math.min(this.nz - 1, Math.ceil((Math.max(a.z, b.z) + r - this.z0) / RES));
        const dx = b.x - a.x, dz = b.z - a.z, ll = dx * dx + dz * dz || 1;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const x = this.x0 + i * RES, z = this.z0 + j * RES;
          let u = ((x - a.x) * dx + (z - a.z) * dz) / ll; u = u < 0 ? 0 : u > 1 ? 1 : u;
          const d = Math.hypot(x - a.x - dx * u, z - a.z - dz * u) - hw;
          const id = j * this.nx + i;
          if (d >= blend || d >= best[id]) continue;
          best[id] = d; target[id] = a.h + (b.h - a.h) * u; bw[id] = blend;
          const q = Math.max(0, Math.round(d));
          if (q < this.road[id]) { this.road[id] = q; this.kind[id] = L.kind; }
          if (d <= 0) { this.road[id] = 0; this.kind[id] = L.kind; }
        }
      }
      L.blend = blend;
    }
    // Blend: flat under the road, sloping banks (cuttings / embankments) beside it.
    for (let id = 0; id < N; id++) {
      const d = best[id];
      if (d > 15) continue;
      const k = 1 - smooth(0.6, bw[id], d);
      this.h[id] = this.h[id] * (1 - k) + target[id] * k;
    }
  }

  // Under Navapur the land drops away (the city's own streets and beach are drawn by world.js).
  navapurHole() {
    for (let j = 0; j < this.nz; j++) {
      const z = this.z0 + j * RES;
      if (z < NAVAPUR.z0 || z > NAVAPUR.z1) continue;
      for (let i = 0; i < this.nx; i++) {
        const x = this.x0 + i * RES;
        if (x < NAVAPUR.x0 || x > NAVAPUR.x1) continue;
        const id = j * this.nx + i;
        if (this.road[id] === 0) continue;   // the exit roads keep their height
        this.h[id] = navapurH(x, z) - 0.65;
      }
    }
  }

  // Bridge decks: the top height where a road / the railway is lifted over water.
  buildDeckGrid() {
    this.deckGrid = new Map();
    for (const L of this.lines) {
      for (let k = 0; k < L.pts.length - 1; k++) {
        const a = L.pts[k], b = L.pts[k + 1];
        if (!(a.bridge && b.bridge)) continue;
        const seg = { ax: a.x, az: a.z, bx: b.x, bz: b.z, ah: a.h, bh: b.h, hw: L.w / 2 + 0.8, rail: L.rail };
        this.decks.push(seg);
        for (let cx = Math.floor((Math.min(a.x, b.x) - 8) / 24); cx <= Math.floor((Math.max(a.x, b.x) + 8) / 24); cx++) {
          for (let cz = Math.floor((Math.min(a.z, b.z) - 8) / 24); cz <= Math.floor((Math.max(a.z, b.z) + 8) / 24); cz++) {
            const key = cx * 10000 + cz;
            if (!this.deckGrid.has(key)) this.deckGrid.set(key, []);
            this.deckGrid.get(key).push(seg);
          }
        }
      }
    }
  }
  // The deck top at (x, z) if there is one (and you are not far below it), else null.
  deck(x, z, y) {
    const list = this.deckGrid.get(Math.floor(x / 24) * 10000 + Math.floor(z / 24));
    if (!list) return null;
    for (const s of list) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, ll = dx * dx + dz * dz || 1;
      let u = ((x - s.ax) * dx + (z - s.az) * dz) / ll; u = u < 0 ? 0 : u > 1 ? 1 : u;
      if (Math.hypot(x - s.ax - dx * u, z - s.az - dz * u) > s.hw) continue;
      const top = s.ah + (s.bh - s.ah) * u;
      if (y !== undefined && y < top - 2.5) return null;   // underneath (a boat under the bridge)
      return top;
    }
    return null;
  }
}

// ---------- drawing the land ----------
const C = (r, g, b) => [r, g, b];
const SAND = C(0.86, 0.77, 0.58), WET = C(0.6, 0.53, 0.4), DRY = C(0.6, 0.58, 0.33), GREEN = C(0.36, 0.5, 0.22),
  LUSH = C(0.2, 0.42, 0.16), RED = C(0.62, 0.42, 0.29), ROCK = C(0.5, 0.45, 0.4), DUST = C(0.6, 0.53, 0.42),
  ASPH = C(0.27, 0.27, 0.29), DIRT = C(0.55, 0.42, 0.3), BALLAST = C(0.42, 0.39, 0.36);
const CROPS = [C(0.36, 0.56, 0.2), C(0.8, 0.7, 0.22), C(0.5, 0.38, 0.26), C(0.24, 0.42, 0.16), C(0.68, 0.6, 0.36), C(0.42, 0.6, 0.24)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// Farm fields: patchwork on the plains between Navapur and the ghats, and around the hill villages.
export function fieldAt(x, z) {
  const plains = z > 285 && z < 860 && x > -470 && x < 620 && Math.abs(x - creekX(z)) > creekHW(z) + 45;
  const hill = (Math.hypot(x - 560, z - 1200) < 170 || Math.hypot(x + 300, z - 1610) < 140) && Math.hypot(x - 420, z - 1420) > 130;
  if (!plains && !hill) return -1;
  const fx = Math.floor((x + 3) / 38), fz = Math.floor((z + 7) / 29);
  const r = hash2(fx + 91, fz + 37);
  if (r < 0.16) return -1;   // some grass and scrub between the fields
  return Math.floor(hash2(fx, fz) * CROPS.length);
}

// How wooded the land is here (0 open .. 1 jungle). Trees are placed with it (regions.js) and far away,
// where no trees are drawn, the ground is a little darker where the forest is (it still looks wooded).
export function forestDensity(T, x, z, h, slope) {
  if (h < T.water(x, z) + 0.6) return 0;
  if (Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r * 1.3) return h < 2.4 ? 0.12 : 0.62;   // jungle
  const n = fbm(x * 0.0075 + 3, z * 0.0075 - 5, 2);
  let d = 0.04 + 0.5 * smooth(0.56, 0.8, n);                                  // groves on the plains
  const e = plateauEdge(x);
  d += 0.42 * Math.max(0, 1 - Math.abs(z - e) / 140) * smooth(0.12, 0.3, slope + 0.1);   // the ghats are wooded
  d += 0.45 * smooth(470, 680, x) + 0.4 * smooth(-1340, -1470, x);           // western ridge, eastern hills
  if (fieldAt(x, z) >= 0) d *= 0.15;
  return Math.min(0.75, d);
}

const CONC = C(0.56, 0.55, 0.52), EARTH = C(0.58, 0.47, 0.34);
export function groundColor(T, x, z, h, slope) {
  const w = T.water(x, z);
  let c;
  if (h < w + 0.12) c = WET;
  else if (h < w + 1.7 && T.water(x, z) === SEA && (coastZ(x) - z > -70 || islandH(x, z) > -99)) c = SAND;
  else {
    const n = fbm(x * 0.012, z * 0.012, 2), n2 = vnoise(x * 0.07, z * 0.07);
    const island = Math.hypot(x - ISLAND.x, z - ISLAND.z) < ISLAND.r * 1.35;
    c = island ? mix(LUSH, GREEN, n * 0.6) : mix(DRY, GREEN, smooth(0.35, 0.7, n));
    if (h > 30 && !island) c = mix(c, RED, smooth(0.45, 0.8, n2) * 0.6);   // red laterite soil up on the plateau
    const f = fieldAt(x, z);
    if (f >= 0) c = mix(c, CROPS[f], 0.85);
    c = mix(c, [c[0] * 0.82, c[1] * 0.86, c[2] * 0.8], n2 * 0.6);
  }
  if (slope > 0.45) c = mix(c, ROCK, smooth(0.45, 0.95, slope));
  const cell = Math.round((z - T.z0) / RES) * T.nx + Math.round((x - T.x0) / RES);
  const pk = T.pad[cell] || 0;
  if (pk) c = pk === 1 ? mix(CONC, c, 0.12) : pk === 2 ? mix(EARTH, c, 0.25) : SAND;
  else { const fd = forestDensity(T, x, z, h, slope); if (fd > 0.2) c = mix(c, [c[0] * 0.55, c[1] * 0.7, c[2] * 0.5], smooth(0.2, 0.6, fd) * 0.8); }
  const rd = T.roadDist(x, z), kd = T.kind[cell] || 0;
  if (rd < 255) {
    if (rd === 0) c = kd === 1 ? ASPH : kd === 3 ? BALLAST : DIRT;
    else if (rd < 4) c = mix(c, DUST, 0.7 - rd * 0.15);
  }
  return c;
}

let detailTex = null;
function makeDetailTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), img = g.createImageData(64, 64);
  for (let i = 0; i < 64 * 64; i++) {
    const x = i % 64, y = (i / 64) | 0;
    const v = 200 + 55 * (0.55 * vnoise(x / 4, y / 4) + 0.45 * hash2(x, y + 99));
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.min(255, v); img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Streams the land tiles in and out around the camera.
export class TerrainTiles {
  constructor(game, terrain) {
    this.g = game; this.T = terrain;
    if (!detailTex) detailTex = makeDetailTexture();
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTex, roughness: 0.97, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    this.tiles = new Map();
    this.ntx = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / TILE); this.ntz = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / TILE);
    this.shadows = game.quality !== 'low';
  }

  // LOD by distance: 0 = 4 m, 1 = 8 m, 2 = 20 m.
  update(cam, view) {
    const T = this.T, want = new Map();
    const reach = view + 120;
    const ti0 = Math.max(0, Math.floor((cam.x - reach - BOUNDS.x0) / TILE)), ti1 = Math.min(this.ntx - 1, Math.floor((cam.x + reach - BOUNDS.x0) / TILE));
    const tj0 = Math.max(0, Math.floor((cam.z - reach - BOUNDS.z0) / TILE)), tj1 = Math.min(this.ntz - 1, Math.floor((cam.z + reach - BOUNDS.z0) / TILE));
    const up = Math.max(0, cam.y - 40);
    for (let tj = tj0; tj <= tj1; tj++) for (let ti = ti0; ti <= ti1; ti++) {
      const x0 = BOUNDS.x0 + ti * TILE, z0 = BOUNDS.z0 + tj * TILE;
      const d = Math.hypot(Math.max(x0 - cam.x, 0, cam.x - x0 - TILE), Math.max(z0 - cam.z, 0, cam.z - z0 - TILE));
      if (d > reach) continue;
      const lod = d < 170 + up * 0.5 ? 0 : d < 420 + up ? 1 : 2;
      want.set(ti * 1000 + tj, { ti, tj, lod, d });
    }
    // Throw away tiles that are too far (or need another level of detail - rebuilt below).
    for (const [k, t] of this.tiles) {
      const w = want.get(k);
      if (!w) { this.drop(k, t); continue; }
      if (w.lod === t.lod) want.delete(k);
    }
    // Build the nearest missing ones first (two per frame; a hole right under the camera is filled at once).
    const todo = [...want.values()].sort((a, b) => a.d - b.d);
    let budget = this.burst ? 999 : 2;
    this.burst = false;
    for (const w of todo) {
      const k = w.ti * 1000 + w.tj, old = this.tiles.get(k);
      if (budget <= 0 && (old || w.d > 40)) continue;   // the old (rougher) tile stays until there is time
      budget--;
      if (old) this.drop(k, old);
      this.tiles.set(k, this.build(w.ti, w.tj, w.lod));
    }
  }

  drop(k, t) {
    if (t.mesh) { this.g.scene.remove(t.mesh); t.mesh.geometry.dispose(); }
    this.tiles.delete(k);
  }

  build(ti, tj, lod) {
    const T = this.T, step = lod === 0 ? 1 : lod === 1 ? 2 : 5;
    const per = TILE / RES;   // samples per tile edge
    const i0 = ti * per, j0 = tj * per;
    const n = Math.floor(per / step) + 1;
    const pos = [], col = [], nor = [], uv = [], idx = [];
    const vid = new Int32Array(n * n).fill(-1);
    const keep = new Uint8Array(n * n);
    const xs = [], zs = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
      const i = i0 + a * step, j = j0 + b * step;
      const x = T.x0 + i * RES, z = T.z0 + j * RES;
      xs[b * n + a] = x; zs[b * n + a] = z;
    }
    // Which quads to draw: not deep under the sea, not under Navapur's own ground.
    const deep = SEA - 1.6;
    for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
      const c = [b * n + a, b * n + a + 1, (b + 1) * n + a, (b + 1) * n + a + 1];
      let allDeep = true, allIn = true;
      for (const q of c) {
        const hh = T.at(i0 + (q % n) * step, j0 + Math.floor(q / n) * step);
        if (hh > deep) allDeep = false;
        if (!inNavapur(xs[q], zs[q]) || xs[q] <= NAVAPUR.x0 + 0.1 || xs[q] >= NAVAPUR.x1 - 0.1 || zs[q] >= NAVAPUR.z1 - 0.1) {
          if (!T.holes.some((H) => xs[q] > H.x0 + 0.1 && xs[q] < H.x1 - 0.1 && zs[q] > H.z0 + 0.1 && zs[q] < H.z1 - 0.1)) allIn = false;
        }
      }
      if (allDeep || allIn) continue;
      for (const q of c) keep[q] = 1;
      idx.push(c);
    }
    if (!idx.length) return { lod, mesh: null };
    const addV = (q) => {
      const a = q % n, b = Math.floor(q / n), i = i0 + a * step, j = j0 + b * step;
      const x = xs[q], z = zs[q];
      let h = T.at(i, j);
      if (T.holes.length && T.holes.some((H) => x > H.x0 && x < H.x1 && z > H.z0 && z < H.z1)) h -= 0.3;   // under a town's streets
      const hx = (T.at(i + step, j) - T.at(i - step, j)) / (2 * step * RES), hz = (T.at(i, j + step) - T.at(i, j - step)) / (2 * step * RES);
      const nl = Math.hypot(hx, 1, hz);
      pos.push(x, h, z); nor.push(-hx / nl, 1 / nl, -hz / nl); uv.push(x / 7, z / 7);
      const slope = Math.hypot(hx, hz);
      const c = groundColor(T, x, z, h, slope);
      col.push(c[0], c[1], c[2]);
      return pos.length / 3 - 1;
    };
    for (let q = 0; q < n * n; q++) if (keep[q]) vid[q] = addV(q);
    const index = [];
    for (const c of idx) {
      // Same diagonal as Terrain.height(): (0,0)-(1,1).
      const v00 = vid[c[0]], v10 = vid[c[1]], v01 = vid[c[2]], v11 = vid[c[3]];
      index.push(v00, v11, v10, v00, v01, v11);
    }
    // Skirts hide the little cracks between tiles of different detail.
    const edge = (q0, q1) => {
      const a = vid[q0], b = vid[q1];
      if (a < 0 || b < 0) return;
      const base = pos.length / 3;
      for (const v of [a, b]) { pos.push(pos[v * 3], pos[v * 3 + 1] - 3, pos[v * 3 + 2]); nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); uv.push(uv[v * 2], uv[v * 2 + 1]); col.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); }
      index.push(a, b, base, b, base + 1, base, a, base, b, b, base, base + 1);
    };
    for (let a = 0; a < n - 1; a++) { edge(a, a + 1); edge((n - 1) * n + a, (n - 1) * n + a + 1); }
    for (let b = 0; b < n - 1; b++) { edge(b * n, (b + 1) * n); edge(b * n + n - 1, (b + 1) * n + n - 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.mat);
    mesh.receiveShadow = this.shadows;
    mesh.matrixAutoUpdate = false;
    this.g.scene.add(mesh);
    return { lod, mesh };
  }

  count() { return this.tiles.size; }
}

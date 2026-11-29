// v11 PROPS - small low-poly pieces the new missions build for their WOW moment, then take away again:
// drying saris over rooftops, the local train and its foot bridges, vegetable carts that fly, a toll plaza,
// monkeys, an open-air cinema, tiffin racks, speed breakers, Kaali's hill fort and cannon, a flyover with a
// gap, a museum crown case, a ropeway with cable cars... Every prop is one merged mesh (one draw call) where
// possible, uses the shared vertex-colour material, and is removed with the mission (m.track).
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial, vertexColorGlow } from './mesh.js';
import { FOOT_TOP } from './world.js';
import { dist } from './util.js';

const PI = Math.PI;
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const CYL6 = new THREE.CylinderGeometry(1, 1, 1, 6);
const SPH = new THREE.IcosahedronGeometry(1, 0);
const CONE = new THREE.ConeGeometry(1, 1, 8);

// ---------- Helpers ----------
export function addMesh(g, m, geo, x, y, z, yaw = 0, mat = vertexColorMaterial) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z); o.rotation.y = yaw;
  o.castShadow = !!g.shadows; o.receiveShadow = false;
  g.scene.add(o); m.track(o);
  return o;
}
export function addGroup(g, m, G) { g.scene.add(G); m.track(G); return G; }
// Animate something every frame while the mission runs: fn(dt, g, m).
export function anim(m, fn) { (m.anims = m.anims || []).push(fn); }
const ground = (g, x, z) => g.world.groundAt(x, z);

// A flat platform Vikram can stand on, with its own box mesh (top surface at y = top).
export function slab(g, m, x, z, w, d, top, color = 0x8a7a66, thick = 0.5, o = {}) {
  const geo = mergeParts([part(BOX, color, 0, -thick / 2, 0, w, thick, d)]);
  const mesh = addMesh(g, m, geo, x, top, z);
  const p = g.platforms.add({ x, z, w, d, top, thick, mesh, move: o.move, solid: o.solid, tag: o.tag });
  return { mesh, p };
}

// ---------- Rooftops (real buildings become walkable) + drying saris ----------
// Every building box whose footprint contains one of the points becomes a rooftop platform.
export function rooftops(g, m, points) {
  const out = [];
  for (const [x, z] of points) {
    const b = g.world.buildings.find((q) => !q.off && x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
    if (!b) continue;
    const top = FOOT_TOP + b.h + 0.05;
    out.push(g.platforms.add({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0, top, thick: 1.5, solid: false, tag: 'roof' }));
  }
  return out;
}
const SARI_COLORS = [0xe8467c, 0xff8c1a, 0x2f9e44, 0xf5d000, 0x1f6fb2, 0xd9302f, 0x8e44ad, 0x16a085];
// Saris drying on a line from (x0, z0) to (x1, z1) at height y. They sway in the wind.
export function sariLine(g, m, x0, z0, x1, z1, y, n = 4) {
  const G = new THREE.Group();
  const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
  const rope = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0x3a2f25 }));
  rope.scale.set(0.03, 0.03, len); rope.position.set(0, 0, len / 2); G.add(rope);
  const cloths = [];
  for (let i = 0; i < n; i++) {
    const w = len / n * 0.9, h = 1.9 + Math.random() * 0.6;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, -h / 2, 0),
      new THREE.MeshStandardMaterial({ color: SARI_COLORS[(i + Math.floor(x0)) % SARI_COLORS.length], roughness: 0.8, side: THREE.DoubleSide }));
    c.rotation.y = PI / 2; c.position.set(0, 0, (i + 0.5) * len / n);
    G.add(c); cloths.push(c);
  }
  G.position.set(x0, y, z0); G.rotation.y = yaw;
  addGroup(g, m, G);
  const ph = Math.random() * 6;
  anim(m, (dt, gg) => { const t = gg.time; cloths.forEach((c, i) => { c.rotation.x = Math.sin(t * 2.1 + ph + i) * 0.18; }); });
  return G;
}

// A water tank on a roof (a landmark: "the bag is on the water tank").
export function waterTank(g, m, x, z, y) {
  const geo = mergeParts([part(CYL, 0x111a2a, 0, 1.0, 0, 1.0, 1.6, 1.0), part(CYL, 0x0d1420, 0, 1.85, 0, 1.05, 0.12, 1.05), part(BOX, 0x666b70, 0, 0.1, 0, 1.6, 0.2, 1.6)]);
  return addMesh(g, m, geo, x, y, z);
}

// A ladder (to a rooftop, a water tank, a crane): visual only - the CLIMB button moves Vikram up.
export function ladder(g, m, x, z, yaw, h) {
  const parts = [part(BOX, 0x6b6e73, -0.28, h / 2, 0, 0.06, h, 0.06), part(BOX, 0x6b6e73, 0.28, h / 2, 0, 0.06, h, 0.06)];
  for (let y = 0.3; y < h; y += 0.42) parts.push(part(BOX, 0x8a8d92, 0, y, 0, 0.56, 0.05, 0.05));
  return addMesh(g, m, mergeParts(parts), x, ground(g, x, z), z, yaw);
}

// ---------- The local train (mission 3) ----------
// Carriages are moving platforms: Vikram rides the roof, jumps the gaps, ducks under foot bridges.
const COACH_L = 18, COACH_W = 3.1, COACH_H = 3.5;
function coachGeo(color) {
  const parts = [
    part(BOX, color, 0, COACH_H / 2 + 0.5, 0, COACH_W, COACH_H, COACH_L),                // body
    part(BOX, 0xe8e2d0, 0, COACH_H * 0.62 + 0.5, 0, COACH_W + 0.02, 0.9, COACH_L - 1.2),  // window band
    part(BOX, 0x9a9da2, 0, COACH_H + 0.56, 0, COACH_W - 0.3, 0.12, COACH_L - 0.4),       // roof
    part(BOX, 0x2b2f36, 0, 0.3, 0, COACH_W - 0.4, 0.6, COACH_L - 2),                    // underframe
  ];
  for (const zz of [-COACH_L / 2 + 2, COACH_L / 2 - 2]) for (const xx of [-1.1, 1.1]) parts.push(part(CYL, 0x1d1e22, xx, 0.42, zz, 0.42, 0.25, 0.42, 0, 0, PI / 2));
  for (let k = -3; k <= 3; k++) parts.push(part(BOX, 0x1d2b3a, COACH_W / 2 + 0.02, COACH_H * 0.62 + 0.5, k * 2.4, 0.03, 0.62, 1.4), part(BOX, 0x1d2b3a, -COACH_W / 2 - 0.02, COACH_H * 0.62 + 0.5, k * 2.4, 0.03, 0.62, 1.4));
  return mergeParts(parts);
}
// The train runs along x (dir -1 = going west) on the line z, at rail height y0. o: { n, x, speed, color }
export function localTrain(g, m, o) {
  const T = { x: o.x, speed: 0, target: o.speed || 11, dir: o.dir || -1, coaches: [], z: o.z, y0: o.y0, run: false, stopAt: o.stopAt ?? null };
  const geoA = coachGeo(o.color || 0x8b1e2d), geoB = coachGeo(0x8b1e2d);
  const top = o.y0 + COACH_H + 0.62;
  for (let i = 0; i < (o.n || 4); i++) {
    const mesh = addMesh(g, m, i === 0 ? geoA : geoB, 0, o.y0, o.z, PI / 2);
    const off = i * (COACH_L + 1.6);
    const c = { off, mesh, p: null };
    c.p = g.platforms.add({ x: T.x + off * -T.dir, z: o.z, w: COACH_L, d: COACH_W - 0.2, top, thick: 0.4, solid: false, tag: 'train',
      move: () => ({ x: T.x - c.off * T.dir, z: o.z, top }) });
    T.coaches.push(c);
  }
  T.top = top;
  T.length = (o.n || 4) * (COACH_L + 1.6);
  T.update = (dt) => {
    const want = T.run ? T.target : 0;
    if (T.stopAt != null && T.run) {
      const left = (T.stopAt - T.x) * T.dir;   // metres to the stop
      if (left < 60) T.target = Math.max(1.5, Math.min(o.speed || 11, left * 0.22));
      if (left <= 0.5) { T.run = false; T.stopped = true; }
    }
    T.speed += Math.max(-4 * dt, Math.min(2.2 * dt, want - T.speed));
    if (!T.run && T.speed < 0.05) T.speed = 0;
    T.x += T.dir * T.speed * dt;
    for (const c of T.coaches) c.mesh.position.set(T.x - c.off * T.dir, o.y0, o.z);
  };
  anim(m, (dt) => T.update(dt));
  T.update(0);
  return T;
}
// A foot bridge over the line (deck bottom at y = deck): stand up under it and it knocks you down.
export function footBridge(g, m, x, z, deck, span = 9) {
  const gy = ground(g, x, z);
  const parts = [
    part(BOX, 0x7d8085, 0, deck + 0.25, 0, 2.6, 0.5, span),                 // deck
    part(BOX, 0x5a5d62, -1.25, deck + 1.0, 0, 0.08, 1.0, span), part(BOX, 0x5a5d62, 1.25, deck + 1.0, 0, 0.08, 1.0, span),   // railings
  ];
  for (const zz of [-span / 2 + 0.4, span / 2 - 0.4]) for (const xx of [-0.9, 0.9]) parts.push(part(BOX, 0x6b6e73, xx, (deck + gy) / 2, zz, 0.35, deck - gy, 0.35));
  parts.push(part(BOX, 0xffc531, 0, deck + 0.02, 0, 2.62, 0.08, span + 0.02));   // yellow warning edge
  return addMesh(g, m, mergeParts(parts.map((p) => p)), x, 0, z);
}
// A station platform (walkable) with a canopy and a sign.
export function station(g, m, x, z, len, top, name) {
  const s = slab(g, m, x, z, len, 4, top, 0xb8b0a0, top - ground(g, x, z) + 0.2);
  const parts = [part(BOX, 0x8b1e2d, 0, 3.2, 0, len * 0.6, 0.15, 4.4)];
  for (let k = -2; k <= 2; k++) parts.push(part(BOX, 0x5a5d62, k * len * 0.14, 1.6, 1.4, 0.15, 3.2, 0.15));
  parts.push(part(BOX, 0xf4f4f4, 0, 2.6, 1.6, 3.2, 0.7, 0.1));
  addMesh(g, m, mergeParts(parts), x, top, z);
  return s;
}

// ---------- Things that FLY when a car smashes them (carts, toll barriers, crates) ----------
const VEG = [0xd9302f, 0xff8c1a, 0x2f9e44, 0xf5d000, 0x8e44ad, 0x7cc142];
export function vegCart(seed = 0) {
  const parts = [part(BOX, 0x8a5a2b, 0, 0.75, 0, 1.4, 0.12, 2.2), part(BOX, 0x6b4520, 0, 0.95, -1.05, 1.4, 0.35, 0.08), part(BOX, 0x6b4520, 0, 0.95, 1.05, 1.4, 0.35, 0.08),
    part(CYL, 0x3d2a17, -0.78, 0.42, 0.3, 0.42, 0.08, 0.42, 0, 0, PI / 2), part(CYL, 0x3d2a17, 0.78, 0.42, 0.3, 0.42, 0.08, 0.42, 0, 0, PI / 2),
    part(BOX, 0x6b4520, 0, 0.7, -1.7, 0.08, 0.08, 1.3)];
  for (let i = 0; i < 9; i++) parts.push(part(SPH, VEG[(i + seed) % VEG.length], -0.5 + (i % 3) * 0.5, 0.95, -0.7 + Math.floor(i / 3) * 0.7, 0.24, 0.2, 0.24));
  return mergeParts(parts);
}
export function smashables(g, m, list, o = {}) {
  const items = list.map(([x, z, yaw, geo, w]) => {
    const mesh = addMesh(g, m, geo, x, ground(g, x, z), z, yaw || 0);
    return { x, z, mesh, r: w || 1.4, hit: false, vx: 0, vy: 0, vz: 0, spin: 0, t: 0, colors: o.colors || VEG };
  });
  const S = { items, count: 0 };
  anim(m, (dt, gg) => {
    const car = gg.player.inCar ? gg.driving.car : null;
    for (const it of items) {
      if (!it.hit && car && Math.abs(car.x - it.x) < 4 && Math.abs(car.z - it.z) < 4 && dist(car.x, car.z, it.x, it.z) < it.r + car.halfW + 0.3 && gg.driving.speed > (o.minSpeed || 3)) {
        it.hit = true; S.count++;
        const sp = Math.max(6, gg.driving.speed), fx = gg.driving.vx / (gg.driving.speed || 1), fz = gg.driving.vz / (gg.driving.speed || 1);
        it.vx = fx * sp * 0.8 + (Math.random() - 0.5) * 4; it.vz = fz * sp * 0.8 + (Math.random() - 0.5) * 4; it.vy = 5 + sp * 0.25; it.spin = (Math.random() - 0.5) * 12;
        gg.audio.crash(0.55); gg.camera3p.shake(0.35);
        for (let k = 0; k < 14; k++) { const c = new THREE.Color(it.colors[k % it.colors.length]); gg.fx.puffs.emit(it.x, 1.1, it.z, (Math.random() - 0.5) * 7 + fx * 4, 3 + Math.random() * 4, (Math.random() - 0.5) * 7 + fz * 4, c.r, c.g, c.b, 0.9, -9); }
        if (o.onSmash) o.onSmash(gg, it, S.count);
        if (gg.driving.speed > 4) { gg.driving.vx *= o.slow ?? 0.88; gg.driving.vz *= o.slow ?? 0.88; }
      }
      if (it.hit && it.t < 2.5) {
        it.t += dt; it.vy -= 18 * dt;
        it.mesh.position.x += it.vx * dt; it.mesh.position.z += it.vz * dt; it.mesh.position.y = Math.max(ground(gg, it.mesh.position.x, it.mesh.position.z), it.mesh.position.y + it.vy * dt);
        it.mesh.rotation.x += it.spin * dt; it.mesh.rotation.z += it.spin * 0.7 * dt;
        if (it.t > 2.2) it.mesh.visible = false;
      }
    }
  });
  return S;
}
// A toll plaza across a road along z (cars drive in x): booths on the median and barrier arms per lane.
export function tollPlaza(g, m, x, z) {
  const parts = [];
  for (const dz of [-5.4, 5.4]) parts.push(part(BOX, 0xd8d2c4, 0, 1.3, dz, 2.2, 2.6, 1.8), part(BOX, 0x1d2b3a, 0, 1.6, dz, 2.25, 0.9, 1.4), part(BOX, 0xffc531, 0, 2.7, dz, 2.6, 0.25, 2.2));
  parts.push(part(BOX, 0x2e6fb0, 0, 5.4, 0, 3, 0.6, 14), part(BOX, 0x5a5d62, 0, 2.7, -6.8, 0.3, 5.4, 0.3), part(BOX, 0x5a5d62, 0, 2.7, 6.8, 0.3, 5.4, 0.3));
  addMesh(g, m, mergeParts(parts), x, 0, z);
  const arm = () => mergeParts([part(BOX, 0xf4f4f4, 0, 1.1, 0, 0.16, 0.16, 4.2), part(BOX, 0xd9302f, 0, 1.1, -1.0, 0.17, 0.17, 0.7), part(BOX, 0xd9302f, 0, 1.1, 1.0, 0.17, 0.17, 0.7), part(BOX, 0x333333, 0, 0.55, -2.1, 0.3, 1.1, 0.3)]);
  return smashables(g, m, [[x + 1.4, z - 2.25, 0, arm(), 2.3], [x + 1.4, z + 2.25, 0, arm(), 2.3]], { minSpeed: 9, colors: [0xffffff, 0xd9302f, 0xffc531], slow: 0.96 });
}

// ---------- Monkeys that cross the road (mission 6) ----------
const MONKEY = mergeParts([part(SPH, 0x7a5a3a, 0, 0.45, 0, 0.26, 0.24, 0.34), part(SPH, 0x7a5a3a, 0, 0.72, 0.28, 0.16, 0.16, 0.16), part(SPH, 0xe0b48a, 0, 0.7, 0.4, 0.09, 0.08, 0.05),
  part(BOX, 0x6b4c30, 0, 0.55, -0.42, 0.05, 0.05, 0.5, 0.6, 0, 0), part(BOX, 0x6b4c30, -0.14, 0.2, 0.1, 0.07, 0.4, 0.07), part(BOX, 0x6b4c30, 0.14, 0.2, 0.1, 0.07, 0.4, 0.07),
  part(BOX, 0x6b4c30, -0.14, 0.2, -0.15, 0.07, 0.4, 0.07), part(BOX, 0x6b4c30, 0.14, 0.2, -0.15, 0.07, 0.4, 0.07)]);
export function monkeyTroop(g, m, crossings) {
  const troop = [];
  for (const c of crossings) for (let i = 0; i < (c.n || 3); i++) {
    const mesh = addMesh(g, m, MONKEY, c.x, ground(g, c.x, c.z), c.z, 0);
    mesh.visible = false;
    troop.push({ c, i, mesh, t: -1, done: false });
  }
  anim(m, (dt, gg) => {
    const T = gg.dispatch.target;
    for (const k of troop) {
      if (k.done) continue;
      if (k.t < 0 && dist(T.x, T.z, k.c.x, k.c.z) < 55) { k.t = 0; k.mesh.visible = true; if (k.i === 0) { gg.hud.toast('MONKEYS ON THE ROAD!'); gg.audio.horn(0.6); } }
      if (k.t >= 0) {
        k.t += dt;
        const u = Math.min(1, (k.t - k.i * 0.35) / 2.6), along = -6 + Math.max(0, u) * 12;
        const x = k.c.x + (k.c.ax || 0) * along, z = k.c.z + (k.c.az ?? 1) * along;
        k.mesh.position.set(x, ground(gg, x, z) + Math.abs(Math.sin(k.t * 9)) * 0.25, z);
        k.mesh.rotation.y = Math.atan2(k.c.ax || 0, k.c.az ?? 1);
        const car = gg.player.inCar ? gg.driving.car : null;
        if (car && !k.bumped && dist(car.x, car.z, x, z) < 2.4) { k.bumped = true; gg.driving.vx *= 0.45; gg.driving.vz *= 0.45; gg.hud.popup('BANDAR! SLOW DOWN', 'bad'); k.t = Math.max(k.t, 2.6 + k.i * 0.35); }
        if (u >= 1) { k.done = true; k.mesh.visible = false; }
      }
    }
  });
  return troop;
}

// ---------- Open-air cinema (mission 7): screen + benches ----------
function textTexture(lines, w = 512, h = 256, bg = '#101820', fg = '#ffd166') {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => { x.font = `900 ${i ? 34 : 64}px sans-serif`; x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * 70); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function cinemaScreen(g, m, x, z, yaw, lines) {
  const G = new THREE.Group();
  const frame = new THREE.Mesh(mergeParts([part(BOX, 0x2b2f36, 0, 4.2, 0, 13, 7, 0.4), part(BOX, 0x5a5d62, -5.8, 1.8, 0, 0.4, 3.6, 0.4), part(BOX, 0x5a5d62, 5.8, 1.8, 0, 0.4, 3.6, 0.4)]), vertexColorMaterial);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: textTexture(lines), toneMapped: false }));
  screen.position.set(0, 4.2, 0.22);
  G.add(frame, screen); G.position.set(x, ground(g, x, z), z); G.rotation.y = yaw;
  return addGroup(g, m, G);
}
export function benches(g, m, x, z, yaw, rows, cols, gap = 2.2) {
  const parts = [];
  for (let r = 0; r < rows; r++) parts.push(part(BOX, 0x7a5230, 0, 0.45, r * gap, cols * 1.1, 0.1, 0.5), part(BOX, 0x5a3a20, 0, 0.75, r * gap + 0.25, cols * 1.1, 0.5, 0.08));
  return addMesh(g, m, mergeParts(parts), x, ground(g, x, z), z, yaw);
}

// ---------- Tiffin rack (mission 8): identical boxes, one with a red thread ----------
export function tiffinGeo(mark) {
  const parts = [part(CYL, 0xc8ccd2, 0, 0.18, 0, 0.16, 0.12, 0.16), part(CYL, 0xb8bcc2, 0, 0.31, 0, 0.16, 0.12, 0.16), part(CYL, 0xc8ccd2, 0, 0.44, 0, 0.16, 0.12, 0.16), part(BOX, 0x8a8d92, 0, 0.6, 0, 0.04, 0.14, 0.26)];
  if (mark) parts.push(part(CYL, 0xd9302f, 0, 0.37, 0, 0.17, 0.03, 0.17));
  return mergeParts(parts);
}

// ---------- Speed breakers (mission 9): yellow-black humps; the car hops over them ----------
export function speedBreakers(g, m, list) {
  const geo = mergeParts([part(BOX, 0x1d1e22, 0, 0.05, 0, 9, 0.1, 0.9), ...[-3.6, -1.2, 1.2, 3.6].map((dx) => part(BOX, 0xffc531, dx, 0.11, 0, 1.0, 0.02, 0.92))]);
  const humps = list.map(([x, z, yaw]) => ({ x, z, yaw, mesh: addMesh(g, m, geo, x, 0.02, z, yaw), cool: 0 }));
  anim(m, (dt, gg) => {
    const car = gg.player.inCar ? gg.driving.car : null;
    for (const h of humps) {
      h.cool -= dt;
      if (!car || h.cool > 0 || dist(car.x, car.z, h.x, h.z) > 4) continue;
      const along = Math.abs((car.x - h.x) * Math.sin(h.yaw) + (car.z - h.z) * Math.cos(h.yaw));
      if (along > 0.9) continue;
      h.cool = 1.2;
      const kmh = gg.driving.kmh;
      if (kmh > 25 && !gg.driving.air) { gg.driving.vy = Math.min(5.5, kmh / 14); gg.driving.air = true; gg.driving.airT = 0; gg.driving.jumpX = car.x; gg.driving.jumpZ = car.z; car.y += 0.05; }
      gg.camera3p.shake(Math.min(0.6, kmh / 120)); gg.audio.thump(0.45, 70, 0.2);
      gg.hud.popup(kmh > 60 ? 'BUMP! AIR TIME' : 'BUMP!', 'bonus');
    }
  });
  return humps;
}

// ---------- Kaali's hill fort (mission 10): terraces with steps, walls, a cannon on top ----------
// Returns { top, terraces: [{x, z, y}], cannon: {x, z, y} }. Built around (cx, cz), steps go up along +z.
export function hillFort(g, m, cx, cz) {
  const gy = ground(g, cx, cz), out = { terraces: [] };
  const levels = [[0, 30, 30, 1.6], [6, 22, 18, 3.4], [11, 14, 10, 5.4]];   // [z offset, width, depth, top height]
  for (const [dz, w, d, h] of levels) {
    slab(g, m, cx, cz + dz, w, d, gy + h, 0xa88d6a, h);
    out.terraces.push({ x: cx, z: cz + dz, y: gy + h, w, d });
    // battlements on the back and sides
    const parts = [];
    for (let k = -w / 2 + 1; k <= w / 2 - 1; k += 2.2) parts.push(part(BOX, 0x8e7656, k, 0.55, d / 2 - 0.3, 1.2, 1.1, 0.5));
    for (let k = -d / 2 + 1; k <= d / 2 - 1; k += 2.2) parts.push(part(BOX, 0x8e7656, -w / 2 + 0.3, 0.55, k, 0.5, 1.1, 1.2), part(BOX, 0x8e7656, w / 2 - 0.3, 0.55, k, 0.5, 1.1, 1.2));
    addMesh(g, m, mergeParts(parts), cx, gy + h, cz + dz);
  }
  // Steps: from the ground to each terrace, in front of it (0.4 m per step).
  // (the last step touches the terrace edge, so you walk straight up - no gap to fall into)
  const stepRun = (fromY, toY, edgeZ, x) => {
    const n = Math.ceil((toY - fromY) / 0.38), z0 = edgeZ - 0.36 - n * 0.7;
    for (let i = 1; i <= n; i++) slab(g, m, x, z0 + i * 0.7, 3.2, 0.74, fromY + (toY - fromY) * i / n, 0xb89c78, (toY - fromY) * i / n + 0.2);
  };
  stepRun(gy, gy + 1.6, cz - 15, cx);
  stepRun(gy + 1.6, gy + 3.4, cz + 6 - 9, cx - 6);
  stepRun(gy + 3.4, gy + 5.4, cz + 11 - 5, cx + 4);
  // A flag on top.
  addMesh(g, m, mergeParts([part(BOX, 0x5a5d62, 0, 3, 0, 0.12, 6, 0.12), part(BOX, 0xff6a00, 0.7, 5.4, 0, 1.4, 0.9, 0.03)]), cx - 5, gy + 5.4, cz + 14);
  out.top = gy + 5.4;
  out.cannon = { x: cx + 3, z: cz + 13.5, y: gy + 5.4 };
  addMesh(g, m, mergeParts([part(CYL, 0x2b2f36, 0, 0.7, 0.4, 0.3, 2.2, 0.3, PI / 2.3, 0, 0), part(CYL, 0x5a3a20, -0.5, 0.4, 0, 0.42, 0.12, 0.42, 0, 0, PI / 2), part(CYL, 0x5a3a20, 0.5, 0.4, 0, 0.42, 0.12, 0.42, 0, 0, PI / 2),
    part(BOX, 0x6b4520, 0, 0.45, 0, 0.8, 0.3, 1.2)]), out.cannon.x, out.cannon.y, out.cannon.z, PI);
  return out;
}

// Telegraphed blasts (cannon balls, rockets, falling boulders): a red ring warns, then BOOM.
export function blasts(g, m) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xff2b1c, transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false }));
  const B = { list: [] };
  B.fire = (x, z, delay = 1.2, o = {}) => {
    const r = ring.clone(); r.material = ring.material.clone(); r.position.set(x, ground(g, x, z) + 0.06 + (o.y || 0), z);
    g.scene.add(r); m.track(r);
    B.list.push({ x, z, t: delay, r, y: o.y || 0, size: o.size || 1, dmg: o.dmg ?? 1 });
  };
  anim(m, (dt, gg) => {
    for (const b of B.list) {
      if (b.t <= 0) continue;
      b.t -= dt; b.r.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(b.t * 12));
      if (b.t <= 0) {
        gg.scene.remove(b.r);
        gg.fx.explosion(b.x, ground(gg, b.x, b.z) + 0.6 + b.y, b.z, 0.8 * b.size);
        gg.audio.explosion(0.8);
        gg.camera3p.shake(0.5);
        const P = gg.player, d = dist(P.x, P.z, b.x, b.z);
        if (d < 4.2 * b.size && Math.abs((P.y || 0) - (ground(gg, b.x, b.z) + b.y)) < 3) P.takeDamage(32 * b.dmg * (1 - d / (4.4 * b.size)), b.x, b.z);
      }
    }
    B.list = B.list.filter((b) => b.t > 0);
  });
  return B;
}

// ---------- Flyover with a gap (mission 16): a long ramp that ends in the air ----------
// Uses the world's ramp system (cars climb it and fly off the end). Removed with the mission.
export function flyoverRamp(g, m, x, z, fx, fz, len, h, w = 8) {
  const r = { x, z, fx, fz, len, h, w, y0: 0.02 };
  g.world.ramps.push(r);
  (m.vars.__ramps = m.vars.__ramps || []).push(r);
  const yaw = Math.atan2(fx, fz), slope = Math.atan2(h, len);
  const parts = [part(BOX, 0x9a958c, 0, 0, 0, w, 0.5, Math.hypot(len, h))];
  const deck = new THREE.Mesh(mergeParts(parts), vertexColorMaterial);
  deck.rotation.order = 'YXZ'; deck.rotation.y = yaw; deck.rotation.x = -slope;
  deck.position.set(x + fx * len / 2, h / 2 - 0.25, z + fz * len / 2);
  g.scene.add(deck); m.track(deck);
  // pillars + an unfinished end with rebar
  const pp = [];
  for (let k = 0.25; k <= 1; k += 0.25) pp.push(part(BOX, 0x8a857c, 0, (h * k) / 2, len * k, 1.2, h * k, 1.2));
  for (let k = -3; k <= 3; k++) pp.push(part(BOX, 0x8b4a2b, k * w / 7, h + 0.2, len + 0.4, 0.06, 0.06, 1.2));
  addMesh(g, m, mergeParts(pp), x, 0, z, yaw);
  return r;
}
export function removeRamps(g, m) { if (m.vars.__ramps) { g.world.ramps = g.world.ramps.filter((r) => !m.vars.__ramps.includes(r)); m.vars.__ramps = []; } }

// ---------- Museum crown case (mission 17) ----------
export function crownCase(g, m, x, z) {
  addMesh(g, m, mergeParts([part(BOX, 0x3d2a17, 0, 0.5, 0, 1.0, 1.0, 1.0), part(BOX, 0xc9a13b, 0, 1.02, 0, 1.04, 0.04, 1.04),
    part(CYL, 0xffc531, 0, 1.22, 0, 0.22, 0.22, 0.22), ...[0, 1, 2, 3, 4].map((i) => part(CONE, 0xffd84d, Math.cos(i * 1.256) * 0.18, 1.42, Math.sin(i * 1.256) * 0.18, 0.05, 0.16, 0.05)),
    part(SPH, 0xd9302f, 0, 1.3, 0.21, 0.04, 0.04, 0.03)]), x, ground(g, x, z), z);
  const glass = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
  glass.scale.set(0.9, 0.7, 0.9); glass.position.set(x, ground(g, x, z) + 1.4, z);
  g.scene.add(glass); m.track(glass);
  return glass;
}

// ---------- Ropeway (mission 20): two towers, a cable, cable cars that move as platforms ----------
// The line runs along x from x0 to x1 at height y, at z. Cars shuttle back and forth.
export function ropeway(g, m, o) {
  const { x0, x1, z, y } = o, gy = ground(g, (x0 + x1) / 2, z);
  for (const x of [x0, x1]) addMesh(g, m, mergeParts([part(BOX, 0x6b6e73, 0, (y + 3) / 2, 0, 1.4, y + 3, 1.4), part(BOX, 0x8a8d92, 0, y + 2.6, 0, 3, 0.6, 5)]), x, gy, z);
  for (const dz of [-1.6, 1.6]) { const cable = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0x222222 })); cable.scale.set(Math.abs(x1 - x0), 0.06, 0.06); cable.position.set((x0 + x1) / 2, gy + y + 2.4, z + dz); g.scene.add(cable); m.track(cable); }
  const carGeo = (c) => mergeParts([part(BOX, c, 0, -0.1, 0, 3.4, 0.2, 2.6), part(BOX, c, 0, 1.0, -1.25, 3.4, 2.2, 0.1), part(BOX, c, -1.65, 1.0, 0, 0.1, 2.2, 2.6), part(BOX, c, 1.65, 1.0, 0, 0.1, 2.2, 2.6),
    part(BOX, 0xbfe6ff, 0, 1.6, -1.27, 3.0, 0.9, 0.03), part(BOX, c, 0, 2.15, 0, 3.4, 0.12, 2.6), part(BOX, 0x333333, 0, 3.0, 0, 0.12, 1.7, 0.12)]);
  const cars = [];
  const colors = [0xd9302f, 0x1f6fb2, 0xffc531, 0x2f9e44];
  const span = Math.abs(x1 - x0) - 10, base = Math.min(x0, x1) + 5;
  (o.cars || [[0, 1], [0.33, -1], [0.66, 1], [0.95, -1]]).forEach(([phase, dir], i) => {
    const lane = dir > 0 ? -1.6 : 1.6;
    const mesh = addMesh(g, m, carGeo(colors[i % 4]), 0, 0, z + lane);
    const C = { i, phase, dir, lane, mesh, p: null };
    const pos = (t) => { const u = ((phase + t * (o.speed || 0.025)) % 2 + 2) % 2, k = u < 1 ? u : 2 - u; return base + (dir > 0 ? k : 1 - k) * span; };
    C.p = g.platforms.add({ x: pos(0), z: z + lane, w: 3.3, d: 2.5, top: gy + y, thick: 0.3, solid: false, tag: 'cablecar', move: (t) => ({ x: pos(t), z: z + lane, top: gy + y }) });
    C.p.mesh = mesh; C.p.meshY = 0;
    mesh.position.set(C.p.x, gy + y, z + lane);
    cars.push(C);
  });
  return { cars, top: gy + y, z };
}

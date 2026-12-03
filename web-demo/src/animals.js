// v13: street animals, all made in code (no model files): stray dogs, cows, goats, pigeons and crows.
// Each kind is drawn with a handful of instanced meshes (body, head, legs, tail, horns / wings), so 40
// animals cost about 20 draw calls. They live near the player like the street crowd does: on the footpaths
// of the towns (and in the open countryside for cows and goats) and come back near him when he moves on.
// Dogs bark at Vikram when he runs past or the police are after him, pigeons and crows fly up when he comes
// close or a gun goes off, cows and goats walk, graze and look at him. Nobody can hurt them: a shot or a car
// only makes them run.
import * as THREE from 'three';
import { BOX, part, mergeParts } from './mesh.js';
import { dist } from './util.js';

const SPH = new THREE.SphereGeometry(1, 10, 7), CYL = new THREE.CylinderGeometry(1, 1, 1, 8), CONE = new THREE.ConeGeometry(1, 1, 7);
const DARK = 0x1a1612, WHITE = 0xffffff;
const geo = (list) => mergeParts(list);

// ---------- Four-legged animals (body origin = the ground under the middle of the body, facing +z) ----------
const LEG = new THREE.CylinderGeometry(1, 0.62, 1, 8);          // thicker at the top
const TAPER = new THREE.CylinderGeometry(0.5, 1, 1, 8).rotateX(Math.PI / 2);   // narrow end forward (+z): snouts, muzzles
const QUADS = {
  dog: {
    speed: { walk: 1.1, flee: 6.5 }, r: 0.35, colors: [0xb98a55, 0x8a5a33, 0xd9c29b, 0x2b2622, 0xc9a06a, 0x6d4b33],
    body: () => geo([part(SPH, WHITE, 0, 0.47, 0, 0.12, 0.13, 0.29), part(SPH, WHITE, 0, 0.48, 0.17, 0.13, 0.15, 0.15), part(SPH, WHITE, 0, 0.48, -0.19, 0.115, 0.125, 0.13)]),
    neck: [0, 0.55, 0.27],
    head: () => geo([part(LEG, WHITE, 0, 0.05, 0.03, 0.06, 0.15, 0.055, 0.55), part(SPH, WHITE, 0, 0.13, 0.1, 0.075, 0.07, 0.085), part(TAPER, WHITE, 0, 0.105, 0.2, 0.045, 0.04, 0.13),
      part(SPH, DARK, 0, 0.115, 0.27, 0.022, 0.018, 0.016), part(CONE, WHITE, 0.048, 0.215, 0.08, 0.03, 0.085, 0.018, 0, 0, -0.25), part(CONE, WHITE, -0.048, 0.215, 0.08, 0.03, 0.085, 0.018, 0, 0, 0.25),
      part(SPH, DARK, 0.04, 0.15, 0.165, 0.012, 0.012, 0.01), part(SPH, DARK, -0.04, 0.15, 0.165, 0.012, 0.012, 0.01)]),
    hips: [[0.07, 0.43, 0.2], [-0.07, 0.43, 0.2], [0.07, 0.43, -0.2], [-0.07, 0.43, -0.2]],
    leg: () => geo([part(LEG, WHITE, 0, -0.205, 0, 0.034, 0.41, 0.034), part(SPH, 0xbbbbbb, 0, -0.415, 0.018, 0.028, 0.018, 0.04)]),
    tailAt: [0, 0.53, -0.3],
    tail: () => geo([part(new THREE.CylinderGeometry(0.45, 1, 1, 6), WHITE, 0, 0.1, -0.06, 0.024, 0.24, 0.024, -0.5)]),
  },
  cow: {
    speed: { walk: 0.7, flee: 3 }, r: 0.75, colors: [0xe9e5dc, 0xd8d2c6, 0xbfb8ac, 0xd9c7a5, 0xa67c52, 0xe2dccd],
    body: () => geo([part(SPH, WHITE, 0, 0.99, -0.04, 0.32, 0.34, 0.7), part(SPH, WHITE, 0, 1.0, 0.4, 0.31, 0.35, 0.34), part(SPH, WHITE, 0, 1.01, -0.5, 0.3, 0.32, 0.3),
      part(SPH, WHITE, 0, 1.28, 0.4, 0.15, 0.2, 0.19), part(SPH, WHITE, 0, 0.76, 0.6, 0.05, 0.24, 0.24)]),
    neck: [0, 1.1, 0.7],
    head: () => geo([part(SPH, WHITE, 0, 0.0, 0.14, 0.13, 0.14, 0.2, 0.45), part(TAPER, 0x9d958a, 0, -0.15, 0.36, 0.1, 0.1, 0.16, 0.45),
      part(SPH, WHITE, 0.17, -0.01, 0.08, 0.11, 0.025, 0.055, 0, 0, -0.55), part(SPH, WHITE, -0.17, -0.01, 0.08, 0.11, 0.025, 0.055, 0, 0, 0.55),
      part(SPH, DARK, 0.105, 0.05, 0.22, 0.02, 0.022, 0.02), part(SPH, DARK, -0.105, 0.05, 0.22, 0.02, 0.022, 0.02)]),
    horns: () => geo([part(CONE, 0xd9cfb6, 0.1, 0.17, 0.06, 0.035, 0.24, 0.035, -0.25, 0, -0.45), part(CONE, 0xd9cfb6, -0.1, 0.17, 0.06, 0.035, 0.24, 0.035, -0.25, 0, 0.45)]),
    hips: [[0.18, 0.82, 0.42], [-0.18, 0.82, 0.42], [0.18, 0.82, -0.5], [-0.18, 0.82, -0.5]],
    leg: () => geo([part(LEG, WHITE, 0, -0.39, 0, 0.07, 0.78, 0.065), part(CYL, 0x2a2622, 0, -0.8, 0.0, 0.05, 0.05, 0.055)]),
    tailAt: [0, 1.18, -0.82],
    tail: () => geo([part(CYL, WHITE, 0, -0.34, -0.06, 0.02, 0.68, 0.02, 0.18), part(SPH, 0x3a332c, 0, -0.7, -0.12, 0.045, 0.09, 0.045)]),
  },
  goat: {
    speed: { walk: 0.8, flee: 4.5 }, r: 0.35, colors: [0x262220, 0x2e2925, 0x7a4a2a, 0x5b3a24, 0xe6e0d4, 0x9b6b43],
    body: () => geo([part(SPH, WHITE, 0, 0.57, 0, 0.14, 0.16, 0.3), part(SPH, WHITE, 0, 0.58, 0.19, 0.145, 0.17, 0.15), part(SPH, WHITE, 0, 0.58, -0.21, 0.135, 0.15, 0.13)]),
    neck: [0, 0.67, 0.28],
    head: () => geo([part(LEG, WHITE, 0, 0.04, 0.02, 0.055, 0.14, 0.05, 0.6), part(SPH, WHITE, 0, 0.08, 0.09, 0.06, 0.07, 0.08, 0.5), part(TAPER, WHITE, 0, 0.02, 0.17, 0.045, 0.05, 0.12, 0.6),
      part(SPH, WHITE, 0.08, 0.03, 0.06, 0.02, 0.085, 0.035, 0, 0, 0.35), part(SPH, WHITE, -0.08, 0.03, 0.06, 0.02, 0.085, 0.035, 0, 0, -0.35),
      part(CONE, 0x2a2622, 0, -0.06, 0.17, 0.018, 0.08, 0.018, Math.PI), part(SPH, DARK, 0.05, 0.11, 0.13, 0.011, 0.011, 0.01), part(SPH, DARK, -0.05, 0.11, 0.13, 0.011, 0.011, 0.01)]),
    horns: () => geo([part(CONE, 0x8d8579, 0.035, 0.17, 0.02, 0.02, 0.15, 0.02, -0.85), part(CONE, 0x8d8579, -0.035, 0.17, 0.02, 0.02, 0.15, 0.02, -0.85)]),
    hips: [[0.07, 0.52, 0.19], [-0.07, 0.52, 0.19], [0.07, 0.52, -0.21], [-0.07, 0.52, -0.21]],
    leg: () => geo([part(LEG, WHITE, 0, -0.255, 0, 0.03, 0.51, 0.03), part(CYL, 0x2a2622, 0, -0.51, 0.0, 0.025, 0.03, 0.03)]),
    tailAt: [0, 0.68, -0.3],
    tail: () => geo([part(CONE, WHITE, 0, 0.05, -0.02, 0.03, 0.11, 0.025, -0.5)]),
  },
};

// ---------- Birds (origin = the bird's middle, facing +z; wings spread along +x / -x) ----------
const BIRDS = {
  pigeon: {
    len: 1, colors: [0x8e939d, 0x7d828c, 0x9aa0aa, 0xd9d9d6, 0x6f7179],
    body: () => geo([part(SPH, WHITE, 0, 0, 0, 0.065, 0.06, 0.12), part(SPH, WHITE, 0, 0.06, 0.09, 0.045, 0.045, 0.045), part(CONE, 0x3a3532, 0, 0.055, 0.14, 0.01, 0.03, 0.01, Math.PI / 2),
      part(BOX, WHITE, 0, 0.0, -0.13, 0.07, 0.012, 0.1), part(SPH, 0x5b6f63, 0, 0.035, 0.07, 0.045, 0.03, 0.035)]),
    wing: (s) => geo([part(BOX, WHITE, s * 0.13, 0, -0.01, 0.26, 0.01, 0.1)]),
  },
  crow: {
    len: 1.35, colors: [0x1b1b1d, 0x232325, 0x18181a],
    body: () => geo([part(SPH, WHITE, 0, 0, 0, 0.07, 0.065, 0.15), part(SPH, 0x55565a, 0, 0.06, 0.08, 0.05, 0.05, 0.06), part(SPH, WHITE, 0, 0.07, 0.13, 0.045, 0.045, 0.05),
      part(CONE, WHITE, 0, 0.065, 0.2, 0.014, 0.06, 0.014, Math.PI / 2), part(BOX, WHITE, 0, 0.0, -0.17, 0.07, 0.012, 0.13)]),
    wing: (s) => geo([part(BOX, WHITE, s * 0.17, 0, -0.01, 0.34, 0.01, 0.13)]),
  },
};

const SC = new THREE.Vector3(), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const C = new THREE.Color();
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const local = (out, x, y, z, rx = 0, ry = 0, rz = 0) => out.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S1);

export class Animals {
  constructor(game) {
    this.game = game;
    const low = game.quality === 'low';
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    const shadow = game.quality === 'high';
    const inst = (g, n, colored = true) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false;
      for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO);
      if (colored) { for (let i = 0; i < n; i++) m.setColorAt(i, C.setHex(0xffffff)); }
      game.scene.add(m);
      return m;
    };
    const counts = low ? { dog: 4, cow: 3, goat: 4 } : { dog: 7, cow: 5, goat: 6 };
    this.quads = [];
    this.kinds = {};
    for (const [k, def] of Object.entries(QUADS)) {
      const n = counts[k];
      const K = this.kinds[k] = { def, n, body: inst(def.body(), n), head: inst(def.head(), n), legs: inst(def.leg(), n * 4), tail: inst(def.tail(), n), horns: def.horns ? inst(def.horns(), n, false) : null };
      for (let i = 0; i < n; i++) {
        const a = { k, K, i, hidden: true, x: 0, z: 0, y: 0, yaw: 0, state: 'idle', t: 0, speed: 0, ph: Math.random() * 9, head: { p: 0, y: 0 }, tailPh: Math.random() * 9, barkT: rnd(2, 6), respawnT: rnd(0, 2), lie: 0 };
        const col = def.colors[(i * 7 + 3) % def.colors.length];
        K.body.setColorAt(i, C.setHex(col)); K.head.setColorAt(i, C); K.tail.setColorAt(i, C);
        C.multiplyScalar(0.92); for (let l = 0; l < 4; l++) K.legs.setColorAt(i * 4 + l, C);
        this.quads.push(a);
      }
      for (const m of [K.body, K.head, K.legs, K.tail]) m.instanceColor.needsUpdate = true;
    }
    // Birds: flocks of pigeons (on the footpaths) and crows.
    this.flocks = [];
    this.birdKinds = {};
    const flockPlan = low ? [['pigeon', 6], ['pigeon', 6], ['crow', 4]] : [['pigeon', 8], ['pigeon', 7], ['pigeon', 8], ['crow', 5], ['crow', 4]];
    const perKind = {};
    for (const [k, n] of flockPlan) perKind[k] = (perKind[k] || 0) + n;
    for (const [k, n] of Object.entries(perKind)) {
      const def = BIRDS[k];
      const B = this.birdKinds[k] = { def, n, used: 0, body: inst(def.body(), n), wl: inst(def.wing(1), n), wr: inst(def.wing(-1), n) };
      for (let i = 0; i < n; i++) {
        C.setHex(def.colors[(i * 5 + 1) % def.colors.length]);
        B.body.setColorAt(i, C); B.wl.setColorAt(i, C); B.wr.setColorAt(i, C);
      }
      for (const m of [B.body, B.wl, B.wr]) m.instanceColor.needsUpdate = true;
    }
    for (const [k, n] of flockPlan) {
      const B = this.birdKinds[k], f = { k, B, birds: [], state: 'gone', t: 0, cx: 0, cz: 0, cy: 0, respawnT: rnd(0, 2), orbit: 0 };
      for (let j = 0; j < n; j++) f.birds.push({ i: B.used++, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, ph: Math.random() * 9, gx: 0, gz: 0, walkT: 0, peck: 0, pitch: 0, bank: 0, air: 0 });
      this.flocks.push(f);
    }
    this.frame = 0;
  }

  // ---------- Where an animal can be: a footpath in a town, or open dry land ----------
  townSpot(minD, maxD) {
    const g = this.game, P = g.player, cam = g.camera.position, loops = g.pedLoops;
    if (!loops || !loops.length) return null;
    for (let tries = 0; tries < 14; tries++) {
      const loop = loops[Math.floor(Math.random() * loops.length)];
      const i = Math.floor(Math.random() * loop.length), A = loop[i], Bp = loop[(i + 1) % loop.length], t = Math.random();
      const x = A[0] + (Bp[0] - A[0]) * t, z = A[1] + (Bp[1] - A[1]) * t;
      const d = dist(x, z, P.x, P.z);
      if (d < minD || d > maxD || dist(x, z, cam.x, cam.z) < minD * 0.8) continue;
      const sx = Bp[0] - A[0], sz = Bp[1] - A[1], sl = Math.hypot(sx, sz) || 1;
      return { x, z, loop, i, dx: sx / sl, dz: sz / sl };
    }
    return null;
  }
  wildSpot(minD, maxD) {
    const g = this.game, W = g.world, P = g.player;
    for (let tries = 0; tries < 10; tries++) {
      const a = Math.random() * Math.PI * 2, r = rnd(minD, maxD), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r;
      const y = W.groundAt(x, z);
      if (!(y > W.waterAt(x, z) + 0.4)) continue;
      if (W.near('b', x - 3, z - 3, x + 3, z + 3, (b) => !b.off && x > b.x0 - 2 && x < b.x1 + 2 && z > b.z0 - 2 && z < b.z1 + 2)) continue;
      if ((W.mapRects || []).some((m) => (m.kind === 'road' || m.kind === 'dirt') && x > m.x0 - 3 && x < m.x1 + 3 && z > m.z0 - 3 && z < m.z1 + 3)) continue;
      if (Math.abs(W.groundAt(x + 1.5, z) - y) > 0.6 || Math.abs(W.groundAt(x, z + 1.5) - y) > 0.6) continue;   // too steep
      return { x, z, loop: null };
    }
    return null;
  }

  placeQuad(a) {
    const s = (a.k === 'dog' ? this.townSpot(45, 95) : null) || (a.k === 'goat' ? (this.wildSpot(40, 90) || this.townSpot(45, 95)) : (this.townSpot(45, 95) || (a.k === 'cow' ? this.wildSpot(40, 90) : null)));
    if (!s) { a.hidden = true; a.respawnT = 3; return; }
    a.hidden = false; a.x = a.hx = s.x; a.z = a.hz = s.z; a.spot = s;
    if (s.loop) { const o = rnd(-0.6, 0.6); a.x += -s.dz * o; a.z += s.dx * o; a.yaw = Math.atan2(s.dx, s.dz) + (Math.random() < 0.5 ? 0 : Math.PI); }
    else a.yaw = Math.random() * Math.PI * 2;
    a.y = this.game.world.groundAt(a.x, a.z);
    a.state = a.k === 'dog' && Math.random() < 0.35 ? 'lie' : 'idle'; a.t = rnd(2, 6); a.lie = a.state === 'lie' ? 1 : 0;
  }

  placeFlock(f) {
    const s = f.k === 'pigeon' ? this.townSpot(35, 85) : (this.townSpot(35, 85) || this.wildSpot(35, 85));
    if (!s) { f.state = 'gone'; f.respawnT = 3; this.hideFlock(f); return; }
    f.cx = s.x; f.cz = s.z; f.cy = this.game.world.groundAt(s.x, s.z); f.state = 'ground'; f.t = 0; f.spot = s;
    for (const b of f.birds) this.groundTarget(f, b, true);
  }
  groundTarget(f, b, now) {
    const s = f.spot, r = f.k === 'crow' ? 3 : 2.2;
    let x, z;
    if (s && s.loop) { const along = rnd(-r * 1.6, r * 1.6), across = rnd(-0.7, 0.7); x = f.cx + s.dx * along - s.dz * across; z = f.cz + s.dz * along + s.dx * across; }
    else { const a = Math.random() * 6.28, rr = Math.random() * r; x = f.cx + Math.sin(a) * rr; z = f.cz + Math.cos(a) * rr; }
    b.gx = x; b.gz = z; b.walkT = rnd(1, 4);
    if (now) { b.x = x; b.z = z; b.y = this.game.world.groundAt(x, z); b.yaw = Math.random() * 6.28; b.air = 0; b.vx = b.vy = b.vz = 0; }
  }
  hideFlock(f) { for (const b of f.birds) { f.B.body.setMatrixAt(b.i, ZERO); f.B.wl.setMatrixAt(b.i, ZERO); f.B.wr.setMatrixAt(b.i, ZERO); } this.dirtyBirds = true; }

  // A loud noise (gunshot, explosion): animals run, birds fly up.
  scare(x, z, r = 40) {
    for (const a of this.quads) if (!a.hidden && dist(a.x, a.z, x, z) < r) this.flee(a, x, z, rnd(3, 5));
    for (const f of this.flocks) if (f.state === 'ground' && dist(f.cx, f.cz, x, z) < r * 1.3) this.takeOff(f, x, z);
  }
  flee(a, fx, fz, t) {
    a.state = 'flee'; a.t = t; a.lie = 0;
    let ax = a.x - fx, az = a.z - fz;
    if (a.spot && a.spot.loop) { const s = (ax * a.spot.dx + az * a.spot.dz) >= 0 ? 1 : -1; ax = a.spot.dx * s; az = a.spot.dz * s; }   // run along the footpath
    a.fleeYaw = Math.atan2(ax, az);
    if (a.k === 'dog' && Math.random() < 0.6) this.sound('dog', a.x, a.z, 0.7);
  }
  takeOff(f, fx, fz) {
    f.state = 'fly'; f.t = rnd(14, 22); f.orbit = Math.random() * 6.28; f.orbitR = rnd(9, 15); f.alt = f.cy + rnd(10, 17);
    for (const b of f.birds) {
      const ax = b.x - fx, az = b.z - fz, al = Math.hypot(ax, az) || 1;
      b.vx = (ax / al) * rnd(2, 4) + rnd(-1, 1); b.vz = (az / al) * rnd(2, 4) + rnd(-1, 1); b.vy = rnd(3.5, 5.5); b.air = 1; b.ph = Math.random() * 6;
    }
    if (f.k === 'crow') this.sound('crow', f.cx, f.cz, 0.5);
  }
  sound(name, x, z, vol) {
    const g = this.game, cam = g.camera.position, d = dist(x, z, cam.x, cam.z);
    if (d > 45 || !g.audio || !g.audio.play) return;
    g.camera.getWorldDirection(V);
    const dx = x - cam.x, dz = z - cam.z, dl = Math.hypot(dx, dz) || 1;
    g.audio.play(name, { vol: vol * clamp(1 - d / 45, 0, 1) * 0.5, pan: (dx * -V.z + dz * V.x) / dl * 0.8, vary: 0.12 });
  }

  update(dt) {
    const g = this.game, P = g.player, cam = g.camera.position;
    this.frame++;
    const car = P.inCar && g.driving && g.driving.car;
    const pRun = !P.inCar && Math.hypot(P.vx || 0, P.vz || 0) > 4.5;
    const wanted = g.dispatch && g.dispatch.active;
    // ---- four-legged animals ----
    for (const a of this.quads) {
      if (a.hidden) { a.respawnT -= dt; if (a.respawnT <= 0) this.placeQuad(a); if (a.hidden) { this.hideQuad(a); continue; } }
      const dPl = dist(a.x, a.z, P.x, P.z);
      if (dPl > 125) { a.hidden = true; a.respawnT = rnd(0.5, 2); this.hideQuad(a); continue; }
      const dCam = dist(a.x, a.z, cam.x, cam.z);
      if (dCam > 80 && (this.frame + a.i) % 4) continue;   // far away: move them now and then
      const step = dCam > 80 ? dt * 4 : dt;
      this.thinkQuad(a, step, dPl, car, pRun, wanted);
      this.drawQuad(a, step, dPl);
    }
    // ---- birds ----
    for (const f of this.flocks) {
      if (f.state === 'gone') { f.respawnT -= dt; if (f.respawnT <= 0) this.placeFlock(f); continue; }
      const dPl = dist(f.cx, f.cz, P.x, P.z);
      if (dPl > 120 && f.state === 'ground') { f.state = 'gone'; f.respawnT = rnd(0.5, 2); this.hideFlock(f); continue; }
      if (f.state === 'ground') {
        const near = car ? (dist(f.cx, f.cz, car.x, car.z) < 9 && Math.hypot(g.driving.vx || 0, g.driving.vz || 0) > 3) : dPl < (pRun ? 9 : 4.5);
        let anyNear = near;
        if (!anyNear && !P.inCar) for (const b of f.birds) if (dist(b.x, b.z, P.x, P.z) < (pRun ? 5 : 2.6)) { anyNear = true; break; }
        if (anyNear) this.takeOff(f, car ? car.x : P.x, car ? car.z : P.z);
        else if (f.k === 'crow' && Math.random() < dt / 45) this.takeOff(f, f.cx + rnd(-1, 1), f.cz + rnd(-1, 1));   // crows fly about on their own
      } else if (f.state === 'fly') {
        f.t -= dt; f.orbit += dt * 0.45;
        if (f.t <= 0) {
          if (dPl > 10 && !(car && dist(f.cx, f.cz, car.x, car.z) < 15)) { f.state = 'land'; for (const b of f.birds) this.groundTarget(f, b, false); }
          else f.t = 4;
        }
      } else if (f.state === 'land' && f.birds.every((b) => !b.air)) f.state = 'ground';
      const dCam = dist(f.cx, f.cz, cam.x, cam.z);
      if (dCam > 90 && f.state === 'ground' && (this.frame % 6)) continue;
      for (const b of f.birds) this.stepBird(f, b, dt);
    }
    for (const K of Object.values(this.kinds)) { K.body.instanceMatrix.needsUpdate = true; K.head.instanceMatrix.needsUpdate = true; K.legs.instanceMatrix.needsUpdate = true; K.tail.instanceMatrix.needsUpdate = true; if (K.horns) K.horns.instanceMatrix.needsUpdate = true; }
    for (const B of Object.values(this.birdKinds)) { B.body.instanceMatrix.needsUpdate = true; B.wl.instanceMatrix.needsUpdate = true; B.wr.instanceMatrix.needsUpdate = true; }
  }

  thinkQuad(a, dt, dPl, car, pRun, wanted) {
    const g = this.game, P = g.player, def = QUADS[a.k];
    a.t -= dt;
    // A car coming straight at it: jump out of the way.
    if (car && a.state !== 'flee') {
      const dc = dist(a.x, a.z, car.x, car.z), sp = Math.hypot(g.driving.vx || 0, g.driving.vz || 0);
      if (dc < 7 && sp > 2.5) this.flee(a, car.x, car.z, 2.5);
    }
    // Vikram walks into it: it stays solid (pushes him out), and the dog or goat moves away.
    if (!P.inCar && dPl < def.r + 0.35) {
      const k = (def.r + 0.35 - dPl) / Math.max(0.05, dPl);
      P.x += (P.x - a.x) * k; P.z += (P.z - a.z) * k;
    }
    if (a.k === 'dog') {
      a.barkT -= dt;
      if (a.state !== 'flee' && dPl < 9 && (pRun || wanted || (P.aiming))) {
        a.state = 'bark'; a.t = Math.max(a.t, 1.5); a.lie = 0;
        if (a.barkT <= 0) { a.barkT = rnd(1.2, 2.6); this.sound('dog', a.x, a.z, 1); a.barkPop = 0.25; }
      }
    }
    switch (a.state) {
      case 'idle': case 'graze': case 'lie': case 'bark':
        a.speed = Math.max(0, a.speed - dt * 3);
        if (a.t <= 0) {
          const r = Math.random();
          if (a.state === 'lie' && r < 0.6) { a.t = rnd(5, 12); break; }
          if (r < 0.45) { a.state = 'walk'; a.t = rnd(2, 6); a.walkYaw = this.wanderYaw(a); }
          else if (r < 0.75 && a.k !== 'dog') { a.state = 'graze'; a.t = rnd(3, 8); }
          else if (r < 0.85 && a.k === 'dog') { a.state = 'lie'; a.t = rnd(6, 14); }
          else { a.state = 'idle'; a.t = rnd(2, 5); }
        }
        break;
      case 'walk': {
        a.speed = Math.min(def.speed.walk, a.speed + dt * 1.5);
        a.yaw += clamp(wrap(a.walkYaw - a.yaw), -dt * 1.5, dt * 1.5);
        if (a.t <= 0 || dist(a.x, a.z, a.hx, a.hz) > (a.spot && a.spot.loop ? 14 : 9)) { a.state = 'idle'; a.t = rnd(2, 5); if (dist(a.x, a.z, a.hx, a.hz) > 8) a.walkYaw = Math.atan2(a.hx - a.x, a.hz - a.z); }
        break;
      }
      case 'flee':
        a.speed = Math.min(def.speed.flee, a.speed + dt * 8);
        a.yaw += clamp(wrap(a.fleeYaw - a.yaw), -dt * 5, dt * 5);
        if (a.t <= 0) { a.state = 'idle'; a.t = rnd(2, 4); a.hx = a.x; a.hz = a.z; }
        break;
    }
    a.lie += ((a.state === 'lie' ? 1 : 0) - a.lie) * Math.min(1, dt * 2);
    if (a.speed > 0.01) {
      let nx = a.x + Math.sin(a.yaw) * a.speed * dt, nz = a.z + Math.cos(a.yaw) * a.speed * dt;
      // Stay on its footpath (towns) / stop at walls and water (countryside).
      if (a.spot && a.spot.loop) {
        const s = a.spot, ox = nx - s.x, oz = nz - s.z, along = ox * s.dx + oz * s.dz, across = clamp(-ox * s.dz + oz * s.dx, -0.8, 0.8);
        nx = s.x + s.dx * along - s.dz * across; nz = s.z + s.dz * along + s.dx * across;
        if (Math.abs(along) > 16) { a.speed = 0; a.state = 'idle'; a.t = rnd(1, 3); a.walkYaw = a.yaw + Math.PI; return; }
      } else {
        const W = g.world, ny = W.groundAt(nx, nz);
        if (!(ny > W.waterAt(nx, nz) + 0.2) || Math.abs(ny - a.y) > 0.5 || W.near('b', nx - 1, nz - 1, nx + 1, nz + 1, (b) => !b.off && nx > b.x0 - 0.5 && nx < b.x1 + 0.5 && nz > b.z0 - 0.5 && nz < b.z1 + 0.5)) { a.speed = 0; a.state = 'idle'; a.t = rnd(1, 3); a.yaw += Math.PI * 0.7; return; }
      }
      a.x = nx; a.z = nz; a.y = g.world.groundAt(a.x, a.z);
    }
    // Head: look at Vikram when he is close, graze, or look about.
    let hp = 0, hy = 0;
    if (a.state === 'graze') { hp = 0.95; hy = Math.sin(a.ph * 0.3) * 0.25; }
    else if (dPl < 8 && a.state !== 'flee') { hy = clamp(wrap(Math.atan2(P.x - a.x, P.z - a.z) - a.yaw), -1.0, 1.0); hp = a.state === 'bark' ? -0.25 : -0.05; }
    else if (a.state === 'lie') { hp = 0.35; hy = 0.2; }
    else hy = Math.sin(a.ph * 0.21 + a.i) * 0.35;
    if (a.state === 'bark' && dPl < 9) a.yaw += clamp(wrap(Math.atan2(P.x - a.x, P.z - a.z) - a.yaw), -dt * 3, dt * 3);
    a.head.p += (hp - a.head.p) * Math.min(1, dt * 4); a.head.y += (hy - a.head.y) * Math.min(1, dt * 4);
  }
  wanderYaw(a) {
    if (a.spot && a.spot.loop) return Math.atan2(a.spot.dx, a.spot.dz) + (Math.random() < 0.5 ? 0 : Math.PI);
    return a.yaw + rnd(-1.6, 1.6);
  }

  hideQuad(a) {
    const K = a.K;
    K.body.setMatrixAt(a.i, ZERO); K.head.setMatrixAt(a.i, ZERO); K.tail.setMatrixAt(a.i, ZERO); if (K.horns) K.horns.setMatrixAt(a.i, ZERO);
    for (let l = 0; l < 4; l++) K.legs.setMatrixAt(a.i * 4 + l, ZERO);
  }

  drawQuad(a, dt, dPl) {
    const K = a.K, def = QUADS[a.k], sp = a.speed;
    const gaitHz = a.k === 'cow' ? 1.3 : a.k === 'goat' ? 1.9 : 2.2;
    a.ph += dt * (0.4 + sp * gaitHz * (a.state === 'flee' ? 0.75 : 1)) * 2.5;
    const swing = clamp(sp / def.speed.walk, 0, 1) * (a.state === 'flee' ? 0.75 : 0.45);
    const bob = Math.abs(Math.sin(a.ph)) * swing * 0.03 * (a.k === 'cow' ? 1.5 : 1);
    const lie = a.lie, drop = lie * (a.k === 'dog' ? 0.27 : a.k === 'goat' ? 0.32 : 0.5);
    const breathe = Math.sin(a.ph * 0.35 + a.i) * 0.006;
    // Body.
    M.compose(V.set(a.x, a.y + bob - drop + breathe, a.z), Q.setFromEuler(E.set(Math.sin(a.ph * 2) * swing * 0.02, a.yaw, 0, 'YXZ')), S1);
    K.body.setMatrixAt(a.i, M);
    // Head (neck joint).
    const n = def.neck;
    M2.multiplyMatrices(M, local(M3, n[0], n[1], n[2], a.head.p + (a.barkPop > 0 ? -0.15 : 0), a.head.y, 0));
    if (a.barkPop > 0) a.barkPop -= dt;
    K.head.setMatrixAt(a.i, M2); if (K.horns) K.horns.setMatrixAt(a.i, M2);
    // Legs: diagonal pairs swing together (trot); lying down they fold under the body.
    for (let l = 0; l < 4; l++) {
      const h = def.hips[l], diag = (l === 0 || l === 3) ? 0 : Math.PI;
      const rx = lie > 0.01 ? (l < 2 ? -1.35 : 1.35) * lie : Math.sin(a.ph + diag) * swing;
      M2.multiplyMatrices(M, local(M3, h[0], h[1], h[2], rx, 0, 0));
      K.legs.setMatrixAt(a.i * 4 + l, M2);
    }
    // Tail: wags (dogs wag fast when looking at Vikram), swishes slowly for cows.
    const ta = def.tailAt;
    a.tailPh += dt * (a.k === 'dog' ? (dPl < 8 && a.state !== 'bark' ? 14 : 4) : a.k === 'cow' ? 1.3 : 3);
    const wag = Math.sin(a.tailPh) * (a.k === 'dog' ? (a.state === 'bark' ? 0.08 : 0.45) : a.k === 'cow' ? 0.25 : 0.3);
    M2.multiplyMatrices(M, local(M3, ta[0], ta[1], ta[2], a.k === 'dog' && a.state === 'flee' ? -1.9 : 0, wag, a.k === 'cow' ? wag * 0.5 : 0));
    K.tail.setMatrixAt(a.i, M2);
  }

  stepBird(f, b, dt) {
    const g = this.game, def = BIRDS[f.k], B = f.B, len = def.len;
    let fold = 1.45, flap = -0.1;
    if (b.air) {
      // Fly: climb away, then circle the spot; when landing, glide down to a free spot on the ground.
      let tx, ty, tz;
      if (f.state === 'fly') {
        const ang = f.orbit + b.i * 0.7;
        tx = f.cx + Math.sin(ang) * f.orbitR + Math.sin(b.ph * 0.13) * 2; tz = f.cz + Math.cos(ang) * f.orbitR + Math.cos(b.ph * 0.11) * 2; ty = f.alt + Math.sin(b.ph * 0.2 + b.i) * 1.5;
      } else { tx = b.gx; tz = b.gz; ty = g.world.groundAt(b.gx, b.gz); }
      const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, dl = Math.hypot(dx, dy, dz) || 1;
      const want = f.state === 'land' ? Math.min(6, dl * 1.2 + 0.5) : 7.5;
      const k = Math.min(1, dt * (f.state === 'land' ? 2.5 : 1.4));
      b.vx += ((dx / dl) * want - b.vx) * k; b.vy += ((dy / dl) * want - b.vy) * k; b.vz += ((dz / dl) * want - b.vz) * k;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const hs = Math.hypot(b.vx, b.vz);
      if (hs > 0.3) { const ny = Math.atan2(b.vx, b.vz); b.bank = clamp(wrap(ny - b.yaw) * 4, -0.8, 0.8); b.yaw = ny; }
      b.pitch = clamp(-Math.atan2(b.vy, Math.max(0.5, hs)), -0.7, 0.7);
      b.ph += dt * (b.vy > 0.5 || f.state === 'land' ? 16 : f.k === 'crow' ? 7 : 11);
      const glide = f.state === 'fly' && f.k === 'crow' && Math.sin(b.ph * 0.07 + b.i) > 0.3;
      fold = 0; flap = glide ? 0.08 : Math.sin(b.ph) * 0.95;
      if (f.state === 'land' && dl < 0.35) { b.air = 0; b.y = ty; b.pitch = 0; b.bank = 0; b.vx = b.vy = b.vz = 0; }
    } else {
      // On the ground: walk about in little steps, peck.
      b.walkT -= dt;
      const dx = b.gx - b.x, dz = b.gz - b.z, dl = Math.hypot(dx, dz);
      if (dl > 0.08 && b.walkT > 0) {
        b.yaw += clamp(wrap(Math.atan2(dx, dz) - b.yaw), -dt * 6, dt * 6);
        const s = Math.min(dl, dt * 0.45 * len);
        b.x += Math.sin(b.yaw) * s; b.z += Math.cos(b.yaw) * s;
        b.ph += dt * 9;
      } else if (b.walkT <= 0) this.groundTarget(f, b, false);
      b.peck = Math.max(0, b.peck - dt * 3);
      if (Math.random() < dt * 0.6) b.peck = 1;
      b.pitch = b.peck * 0.6 + Math.abs(Math.sin(b.ph)) * 0.05;
      b.bank = 0;
      b.y = g.world.groundAt(b.x, b.z);
    }
    const lift = b.air ? 0 : 0.06 * len;
    M.compose(V.set(b.x, b.y + lift, b.z), Q.setFromEuler(E.set(b.pitch, b.yaw, b.bank, 'YXZ')), SC.setScalar(len));
    B.body.setMatrixAt(b.i, M);
    M2.multiplyMatrices(M, local(M3, 0, 0.02, 0.0, 0, fold * 0.9, flap)); B.wl.setMatrixAt(b.i, M2);   // left wing (+x): sweep back = +y turn
    M2.multiplyMatrices(M, local(M3, 0, 0.02, 0.0, 0, -fold * 0.9, -flap)); B.wr.setMatrixAt(b.i, M2);
  }
}

// v13: tyre marks and tyre smoke for the car HE drives: drifts, handbrake turns, hard braking and burnouts.
// All marks are ONE mesh (a ring of small quads, so old marks make room for new ones and fade away);
// the smoke uses the shared puff particles. Nothing to download.
import * as THREE from 'three';
import { ROAD_TOP } from './world.js';
import { ParticlePool } from './weapons.js';

export class Skids {
  constructor(game) {
    this.game = game;
    this.n = game.quality === 'low' ? 420 : 1100;   // quads (about 0.3-0.9 m each)
    this.pos = new Float32Array(this.n * 12).fill(0);
    this.col = new Float32Array(this.n * 16);
    this.a0 = new Float32Array(this.n);
    this.born = new Float32Array(this.n).fill(-1e9);
    this.i = 0;
    const idx = new Uint16Array(this.n * 6);
    for (let q = 0; q < this.n; q++) { const v = q * 4, o = q * 6; idx[o] = v; idx[o + 1] = v + 2; idx[o + 2] = v + 1; idx[o + 3] = v + 1; idx[o + 4] = v + 2; idx[o + 5] = v + 3; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo = g;
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
    game.scene.add(this.mesh);
    this.wheels = [{ on: false }, { on: false }, { on: false }];   // rear left, rear right, bike rear
    this.fadeT = 0; this.smokeT = 0;
    // Big soft tyre-smoke clouds (their own small pool, so gun smoke and sparks are never pushed out).
    this.smoke = new ParticlePool(game.scene, game.quality === 'low' ? 70 : 140, 1.6, false, game.fx.puffs.mat.map);
  }

  // One tyre's mark continues at (x, y, z); a: darkness (0..1).
  mark(w, x, y, z, a, len) {
    const W = this.wheels[w];
    if (!W.on || Math.hypot(x - W.x, z - W.z) > 4) { W.on = true; W.x = x; W.y = y; W.z = z; W.lx = null; return; }
    const dx = x - W.x, dz = z - W.z, d = Math.hypot(dx, dz);
    if (d < len) return;
    const h = 0.12, px = (-dz / d) * h, pz = (dx / d) * h;
    const q = this.i; this.i = (this.i + 1) % this.n;
    const P = this.pos, o = q * 12;
    const ax = W.lx !== null ? W.lx : W.x + px, az = W.lx !== null ? W.lz : W.z + pz;
    const bx = W.lx !== null ? W.rx : W.x - px, bz = W.lx !== null ? W.rz : W.z - pz;
    P[o] = ax; P[o + 1] = W.y; P[o + 2] = az; P[o + 3] = bx; P[o + 4] = W.y; P[o + 5] = bz;
    P[o + 6] = x + px; P[o + 7] = y; P[o + 8] = z + pz; P[o + 9] = x - px; P[o + 10] = y; P[o + 11] = z - pz;
    W.lx = x + px; W.lz = z + pz; W.rx = x - px; W.rz = z - pz; W.x = x; W.y = y; W.z = z;
    const C = this.col, c = q * 16;
    for (let k = 0; k < 4; k++) { C[c + k * 4] = 0.008; C[c + k * 4 + 1] = 0.008; C[c + k * 4 + 2] = 0.01; C[c + k * 4 + 3] = a; }
    this.a0[q] = a; this.born[q] = this.game.time;
    this.dirty = true;
  }
  stop(w) { this.wheels[w].on = false; }

  // Called every frame while he drives. k: how hard the tyres slide/spin (0 = gripping).
  drive(dt, car, k, dust) {
    const g = this.game;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), rx = -fz, rz = fx;
    const y = (car.y || 0) + ROAD_TOP + 0.012;
    const back = car.halfL * 0.68, side = car.twoWheel ? 0 : car.halfW * 0.78;
    const tyres = car.twoWheel ? [2] : [0, 1];
    if (k <= 0.05) { for (const w of tyres) this.stop(w); return; }
    const len = Math.max(0.3, Math.min(0.9, (car.speed || 0) * 0.045));
    for (const w of tyres) {
      const s = w === 0 ? 1 : w === 1 ? -1 : 0;
      this.mark(w, car.x - fx * back + rx * side * s, y, car.z - fz * back + rz * side * s, Math.min(0.88, 0.4 + k * 0.5), len);
    }
    // Smoke (or dust on sand): a few puffs from each back tyre.
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = g.quality === 'low' ? 0.09 : 0.06;
      for (const w of tyres) {
        const s = w === 0 ? 1 : w === 1 ? -1 : 0;
        const x = car.x - fx * (back + 0.2) + rx * side * s, z = car.z - fz * (back + 0.2) + rz * side * s;
        const c = dust ? 0.62 : 0.78, r = dust ? 0.12 : 0;
        this.smoke.emit(x + (Math.random() - 0.5) * 0.3, y + 0.35, z + (Math.random() - 0.5) * 0.3,
          (Math.random() - 0.5) * 1.4 - fx * 0.8, 0.4 + Math.random() * 0.8 * k, (Math.random() - 0.5) * 1.4 - fz * 0.8,
          c + r, c, c - r * 0.6, 0.7 + k * 1.0 + Math.random() * 0.4, 0.3);
      }
    }
  }

  update(dt) {
    this.smoke.update(dt);
    // Old marks fade out (from 25 s to 40 s).
    this.fadeT -= dt;
    if (this.fadeT <= 0) {
      this.fadeT = 1;
      const t = this.game.time, C = this.col;
      let any = false;
      for (let q = 0; q < this.n; q++) {
        if (this.a0[q] <= 0) continue;
        const age = t - this.born[q];
        if (age < 25) continue;
        const a = age > 40 ? 0 : this.a0[q] * (1 - (age - 25) / 15);
        if (a <= 0) this.a0[q] = 0;
        for (let k = 0; k < 4; k++) C[q * 16 + k * 4 + 3] = a;
        any = true;
      }
      if (any) this.geo.attributes.color.needsUpdate = true;
    }
    if (this.dirty) {
      this.dirty = false;
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.color.needsUpdate = true;
    }
  }

  // A new game / mission: clear all marks.
  clear() {
    this.a0.fill(0); this.col.fill(0);
    for (const W of this.wheels) W.on = false;
    this.geo.attributes.color.needsUpdate = true;
  }
}

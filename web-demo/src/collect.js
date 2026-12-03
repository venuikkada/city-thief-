// v12 COLLECTIBLES: 25 GOLDEN COCONUTS hidden on Kaala Dweep and 25 OLD COINS (Rajgarh's lost treasure) round the old
// fort on its hill. Walk (or drive) into one to take it: cash each, and a big reward for all 25 of a kind.
// They glint when you are close. The places are the same in every game (a fixed seed), so the save keeps track.
import * as THREE from 'three';
import { ISLAND, PLACES, SEA } from './geo.js';
import { FOOT_TOP } from './world.js';

function seeded(n) { let s = n >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const KINDS = {
  coco: { name: 'GOLDEN COCONUT', save: 'coco', each: 250, all: 15000, color: 0xffc531 },
  relic: { name: 'OLD COIN', save: 'relic', each: 300, all: 15000, color: 0xe8b04a },
};

export class Collect {
  constructor(side) {
    this.side = side; this.game = side.game;
    const g = this.game, W = g.world;
    const clear = (x, z, r) => !W.near('b', x - r, z - r, x + r, z + r, (b) => !b.off && x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r && (b.y0 || 0) + FOOT_TOP + b.h > W.groundAt(x, z) + 0.4)
      && !W.near('c', x - r, z - r, x + r, z + r, (o) => Math.hypot(o.x - x, o.z - z) < o.r + r);
    const flatish = (x, z) => Math.abs(W.groundAt(x + 1, z) - W.groundAt(x - 1, z)) + Math.abs(W.groundAt(x, z + 1) - W.groundAt(x, z - 1)) < 1.6;
    // Golden coconuts: anywhere on the island's land (beaches, the hills, by the waterfall, the smuggler base...).
    const coco = [], r1 = seeded(20261203);
    for (let k = 0; k < 4000 && coco.length < 25; k++) {
      const a = r1() * Math.PI * 2, d = Math.sqrt(r1()) * ISLAND.r * 1.05, x = ISLAND.x + Math.cos(a) * d, z = ISLAND.z + Math.sin(a) * d;
      const y = W.groundAt(x, z);
      if (y < SEA + 0.8 || W.isDeepWater(x, z, 99) || !flatish(x, z) || !clear(x, z, 0.8)) continue;
      if (coco.some((p) => Math.hypot(p.x - x, p.z - z) < 28)) continue;
      coco.push({ x, z, y });
    }
    // Old coins: on the fort's hill top and its slopes.
    const F = PLACES.fort, relic = [], r2 = seeded(7861);
    for (let k = 0; k < 4000 && relic.length < 25; k++) {
      const a = r2() * Math.PI * 2, d = Math.sqrt(r2()) * 78, x = F.x + Math.cos(a) * d, z = F.z + Math.sin(a) * d;
      const y = W.groundAt(x, z);
      if (y < F.y - 22 || !flatish(x, z) || !clear(x, z, 0.7)) continue;
      if (relic.some((p) => Math.hypot(p.x - x, p.z - z) < 8.5)) continue;
      relic.push({ x, z, y });
    }
    this.sets = {};
    const cocoGeo = new THREE.SphereGeometry(0.34, 14, 10).scale(1, 1.15, 1);
    const coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 18).rotateX(Math.PI / 2);
    for (const [key, pts, geo] of [['coco', coco, cocoGeo], ['relic', relic, coinGeo]]) {
      const K = KINDS[key];
      const mat = new THREE.MeshStandardMaterial({ color: K.color, metalness: 0.85, roughness: 0.25, emissive: K.color, emissiveIntensity: 0.35 });
      const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, pts.length));
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      g.scene.add(mesh);
      this.sets[key] = { K, pts, mesh };
    }
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(1, 1, 1);
    this.t = 0; this.sparkT = 0; this.near = { coco: false, relic: false };
  }

  update(dt) {
    const g = this.game, P = g.player, S = this.side.S;
    this.t += dt;
    const me = this.side.me(), cam = g.camera.position;
    this.sparkT -= dt;
    const spark = this.sparkT <= 0;
    if (spark) this.sparkT = 0.35;
    for (const [key, set] of Object.entries(this.sets)) {
      const got = S[set.K.save], mesh = set.mesh;
      // Only near the island / the fort.
      const c0 = set.pts[0];
      const far = !c0 || Math.abs(cam.x - c0.x) + Math.abs(cam.z - c0.z) > 900;
      mesh.visible = !far;
      if (far) continue;
      let n = 0;
      for (let i = 0; i < set.pts.length; i++) {
        if (got.includes(i)) continue;
        const p = set.pts[i];
        const d = Math.hypot(me.x - p.x, me.z - p.z);
        if (d < (P.inCar ? 3.2 : 1.6) && !P.dead && Math.abs((me.y ?? P.y ?? 0) - p.y) < 3) { this.take(key, i); continue; }
        const bob = Math.sin(this.t * 2.2 + i) * 0.12;
        this.v.set(p.x, p.y + 0.85 + bob, p.z);
        this.q.setFromEuler(this.e.set(0, this.t * 1.8 + i, 0));
        this.m.compose(this.v, this.q, this.s);
        mesh.setMatrixAt(n++, this.m);
        if (spark && d < 45 && Math.random() < 0.5) g.fx.sparks.emit(p.x + (Math.random() - 0.5) * 0.6, p.y + 1.1, p.z + (Math.random() - 0.5) * 0.6, 0, 0.6, 0, 2.4, 2, 0.6, 0.35, 0);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      // The first visit: tell him they are here.
      const tip = 'tip_' + key;
      if (!S[tip] && Math.hypot(me.x - c0.x, me.z - c0.z) < (key === 'coco' ? 320 : 140)) {
        S[tip] = 1; this.side.dirty = true;
        g.hud.toast(key === 'coco' ? '25 GOLDEN COCONUTS are hidden on Kaala Dweep. Look for the glint!' : 'Legend says 25 OLD COINS of the Rajgarh kings lie round this fort. Find them!', 4.5);
      }
    }
  }

  take(key, i) {
    const g = this.game, set = this.sets[key], K = set.K, got = this.side.S[K.save];
    got.push(i);
    const n = got.length, total = set.pts.length;
    g.hud.showBig(`${K.name} ${n}/${total}`, '#ffc531', 1.8);
    this.side.pay(K.each, K.name);
    if (g.audio.chime) g.audio.chime(0.8);
    for (let k = 0; k < 24; k++) g.fx.sparks.emit(set.pts[i].x, set.pts[i].y + 1, set.pts[i].z, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5, 2.4, 2, 0.6, 0.6, -6);
    if (n === total) setTimeout(() => { g.hud.showBig(`ALL ${total} FOUND!`, '#ffc531', 3); this.side.pay(K.all, `ALL ${K.name}S`); }, 1400);
    this.side.dirty = true;
  }

  progress() {
    const S = this.side.S;
    return Object.entries(this.sets).map(([k, set]) => ({ group: 'COLLECT', icon: k === 'coco' ? '🥥' : '🪙', name: `${set.K.name}S (${k === 'coco' ? 'Kaala Dweep' : 'Rajgarh fort'})`, value: `${S[set.K.save].length}/${set.pts.length}`, x: set.pts[0] ? (k === 'coco' ? ISLAND.x : PLACES.fort.x) : 0, z: k === 'coco' ? ISLAND.z : PLACES.fort.z }));
  }
}

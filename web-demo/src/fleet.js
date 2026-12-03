// v12 FLEET: vehicles that always stand in the same places of the big world - helicopters on the helipads, planes on
// the airstrips, boats at the jetties, the harbour and the lake, tractors in the villages, motorbikes and scooters in
// the towns, a fire engine and an ambulance in Navapur - and the FERRY "Sagar Rani" that sails between Sagarpet and
// Kaala Dweep (walk on at the pier, ride across, walk off).
// Each vehicle appears when you come near (~230 m) and goes when you are far away. Take one and it is yours; another
// one stands there again a little later. Cheap: the list is checked twice a second.
import { PLACES } from './geo.js';
import { makeFerryMesh } from './vehicles.js';
import { dist } from './util.js';

const NEAR = 230, FAR = 330;
const HELI_COLORS = [0xd9dde2, 0x1d3f72, 0xb3121a, 0xf2c230];
const VILLAGES = [[330, 560], [-330, 690], [560, 1200], [-300, 1610]];

function slots() {
  const S = [];
  PLACES.helipads.forEach((h, i) => S.push({ type: 'heli', color: HELI_COLORS[i % 4], x: h.x, z: h.z, yaw: 0 }));
  for (const a of PLACES.airstrips) S.push({ type: 'plane', color: 0xf4f4f2, x: a.x0 + 12, z: a.z, yaw: Math.PI / 2 });
  S.push({ type: 'boat', color: 0xf2f2f2, x: 115.5, z: -270, yaw: Math.PI });          // Navapur beach jetty
  S.push({ type: 'bus', color: 0x2a6fb3, x: 112, z: 300, yaw: Math.PI / 2, find: true });   // v12: the BUS job waits by the mela ground
  S.push({ type: 'boat', color: 0xf2f2f2, x: -1144.5, z: -170, yaw: Math.PI });        // Sagarpet ferry pier
  S.push({ type: 'fishboat', color: 0x1d70b8, x: -1026.5, z: -160, yaw: Math.PI });    // fishing harbour
  S.push({ type: 'fishboat', color: 0xd62828, x: -989.5, z: -160, yaw: Math.PI });
  S.push({ type: 'boat', color: 0xf2f2f2, x: -416.5, z: -750, yaw: 0 });               // Kaala Dweep jetty
  S.push({ type: 'boat', color: 0xf2f2f2, x: -445, z: 1360, yaw: Math.PI / 2, lake: true });   // Rajgarh lake
  VILLAGES.forEach(([x, z], i) => {
    S.push({ type: 'tractor', color: [0xc8361e, 0x2f7d32, 0x1d5fa8, 0xc8361e][i], x: x + 14, z: z + 8, yaw: i * 1.3, find: true });
    S.push({ type: i % 2 ? 'scooter' : 'bike', color: [0x1d1e22, 0x9e1b1b, 0x22468f, 0xf2f2f2][i], x: x - 10, z: z - 7, yaw: i * 2.1, find: true });
  });
  S.push({ type: 'bike', color: 0x1d1e22, x: 24, z: 572, yaw: 0, find: true });         // the highway dhaba
  S.push({ type: 'bike', color: 0x9e1b1b, x: 30, z: 572, yaw: 0, find: true });
  S.push({ type: 'scooter', color: 0xf2f2f2, x: 36, z: 572, yaw: 0, find: true });
  for (const [x, z, t, c] of [[-1153.8, 80, 'scooter', 0x2e5e45], [-1073.8, 0, 'bike', 0x1d1e22], [-1000 + 6.2, 160, 'scooter', 0xd9d2c2],   // Sagarpet
    [46.2, 1370, 'bike', 0x7a1f2b], [126.2, 1290, 'scooter', 0x22468f], [-33.8, 1450, 'bike', 0x1d1e22],                                   // Rajgarh
    [-1073.8, 80, 'taxi', 0xf2c230], [126.2, 1370, 'auto', 0x2f7d32]]) {                                                                    // v12: job vehicles
    S.push({ type: t, color: c, x, z, yaw: Math.PI / 2, find: true });
  }
  // Navapur: on kerb parking places close to these points
  for (const [x, z, t, c] of [[-150, 150, 'firetruck', 0xb3121a], [150, -150, 'ambulance', 0xffffff], [0, 40, 'bike', 0x1d1e22],
    [110, 100, 'scooter', 0x9e1b1b], [-90, -110, 'bike', 0x22468f], [40, -190, 'scooter', 0xf2f2f2], [-190, 30, 'bike', 0x7a1f2b],
    [60, 40, 'taxi', 0xf2c230], [-40, 190, 'taxi', 0xf2c230], [-150, -40, 'auto', 0x2f7d32]]) {   // v12: taxis + an auto for the TAXI job
    S.push({ type: t, color: c, x, z, yaw: 0, kerb: true });
  }
  return S;
}

export class Fleet {
  constructor(game) {
    this.game = game; this.t = 0; this.slots = slots(); this.placed = false;
    this.ferry = null; this.swimT = 0;
    try { this.ferry = new Ferry(game); } catch (e) { console.warn('ferry', e); this.ferry = null; }
  }

  // Where each vehicle really stands (once, after the world is built): kerb places in Navapur, free ground elsewhere.
  place() {
    const g = this.game, W = g.world;
    const kerb = W.parkingSpots();
    const used = [];
    for (const s of this.slots) {
      if (s.kerb) {
        let best = null, bd = Infinity;
        for (const k of kerb) {
          const d = Math.hypot(k.x - s.x, k.z - s.z);
          if (d < bd && !used.some((u) => Math.hypot(u.x - k.x, u.z - k.z) < 12)) { bd = d; best = k; }
        }
        if (best) { s.x = best.x; s.z = best.z; s.yaw = best.yaw; used.push(best); } else s.off = true;
      } else if (s.find) {
        const r = s.type === 'tractor' ? 2.4 : 1.4;
        let ok = false;
        for (let k = 0; k < 40 && !ok; k++) {
          const a = k * 2.4, d = k * 0.9, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
          const t = { x, z };
          W.resolveCircle(t, r, W.groundAt(x, z) + 0.2, true);
          if (Math.abs(t.x - x) + Math.abs(t.z - z) > 0.01 || W.isDeepWater(x, z, 99)) continue;
          if (Math.abs(W.groundAt(x + 1.5, z) - W.groundAt(x - 1.5, z)) + Math.abs(W.groundAt(x, z + 1.5) - W.groundAt(x, z - 1.5)) > 0.9) continue;   // too steep
          s.x = x; s.z = z; ok = true;
        }
        if (!ok) s.off = true;
      } else if (s.type === 'boat' || s.type === 'fishboat') {
        if (!W.isDeepWater(s.x, s.z, 99)) {   // (the lake shore moves with the land: go out until it is deep)
          let ok = false;
          for (let k = 1; k < 30 && !ok; k++) {
            const x = s.lake ? s.x - k * 4 : s.x, z = s.lake ? s.z : s.z + (s.yaw ? -k * 3 : k * 3);
            if (W.isDeepWater(x, z, 99)) { s.x = x; s.z = z; ok = true; }
          }
          if (!ok) s.off = true;
        }
      }
    }
    this.placed = true;
  }

  spawn(s) {
    const g = this.game, W = g.world;
    const c = g.spawnParkedCar(s.type, s.color, s.x, s.z, s.yaw);
    c.fleet = true;
    if (c.floats) { s.water = W.waterAt(s.x, s.z); c.y = s.water - 0.2; c.syncMesh(); }
    if (s.kerb && g.noPark) g.noPark(s.x, s.z, c.halfL + 1);
    s.car = c;
  }

  update(dt) {
    const g = this.game;
    if (g.mode !== 'play' && g.mode !== 'mission') return;
    if (!this.placed) this.place();
    if (this.ferry) this.ferry.update(dt);
    // Parked boats bob on the water; a helicopter he just left slowly stops its rotor.
    const cam = g.camera.position;
    for (const s of this.slots) {
      const c = s.car;
      if (c && c.floats && c.parked && !c.inactive && Math.abs(c.x - cam.x) + Math.abs(c.z - cam.z) < 150) { c.y = s.water - 0.2 + Math.sin(g.time * 1.7 + s.x) * 0.06; c.syncMesh(); }
    }
    for (const c of g.cars) {
      if (c.type !== 'heli' || !(c.spinLeft > 0) || c.playerControlled) continue;
      c.spinLeft = Math.max(0, c.spinLeft - dt / 7);
      c.vehicle.rotor.rotation.y += c.spinLeft * 40 * dt; c.vehicle.tailRotor.rotation.x += c.spinLeft * 70 * dt;
      c.vehicle.rotor.userData.disc.material.opacity = Math.max(0, c.spinLeft - 0.5) * 0.3;
    }
    this.swim(dt);
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.5;
    const P = g.player, px = P.x, pz = P.z;
    for (const s of this.slots) {
      if (s.off) continue;
      const d = dist(px, pz, s.x, s.z), c = s.car;
      if (c) {
        const taken = c.playerControlled || !c.parked || c.exploded || c.wrecked || c.sinking || Math.abs(c.x - s.x) + Math.abs(c.z - s.z) > 4;
        if (c.inactive) { s.car = null; continue; }                                   // removed (a mission started / ended)
        if (taken) { c.fleet = false; s.car = null; s.readyAt = g.time + 120; continue; }   // his now (or wrecked): another one later
        if (d > FAR) { g.removeCar(c); s.car = null; }
        continue;
      }
      if (d > NEAR || g.time < (s.readyAt || 0)) continue;
      if (s.readyAt && d < 70) continue;   // (not popping up in front of him)
      if (g.cars.some((o) => Math.abs(o.x - s.x) < 4 && Math.abs(o.z - s.z) < 4)) continue;
      this.spawn(s);
    }
  }

  // Fell off the ferry (or into deep water some other way): he swims to the nearest shore.
  swim(dt) {
    const g = this.game, P = g.player, W = g.world;
    if (P.inCar || P.dead || P.plat || !W.isDeepWater(P.x, P.z, P.y + 0.3) || P.y > W.waterAt(P.x, P.z) + 0.4) { this.swimT = 0; return; }
    this.swimT += dt;
    if (this.swimT < 1.2) return;
    this.swimT = 0;
    const S = W.nearestShore(P.x, P.z);
    P.x = S.x; P.z = S.z; P.y = S.y; P.vy = 0; P.vx = P.vz = 0;
    g.hud.toast('Vikram swam back to the shore', 2.5);
  }

  // Ferry state for a save-free world: nothing to keep.
}

// ---------- The ferry: a flat deck you can walk on, sailing Sagarpet pier <-> Kaala Dweep jetty ----------
const WAIT = 22, SPEED = 15;
class Ferry {
  constructor(game) {
    this.game = game;
    const A = PLACES.jetties.find((j) => j.name.includes('Ferry')), B = PLACES.jetties.find((j) => j.name.includes('Kaala'));
    // docked at the end of each pier (the deck is 12 m wide, 16 m long)
    this.A = { x: A.x, z: A.z - A.len - 8 };
    this.B = { x: B.x, z: B.z + B.len + 8 };
    this.L = Math.hypot(this.B.x - this.A.x, this.B.z - this.A.z);
    this.T = this.L / SPEED + 8;
    this.mesh = makeFerryMesh();
    game.scene.add(this.mesh);
    this.x = this.A.x; this.z = this.A.z; this.leg = 0; this.t = WAIT * 0.5;   // starts docked at Sagarpet
    const P = game.platforms;
    this.deck = P.add({ x: this.x, z: this.z, w: 12, d: 16, top: 1.0, thick: 1.6, solid: false, keep: true, tag: 'ferry', move: () => ({ x: this.x, z: this.z, top: 1.0 }) });
    this.cabin = P.add({ x: this.x, z: this.z, w: 4, d: 5, top: 3.6, thick: 2.6, solid: true, keep: true, tag: 'ferrycabin', move: () => ({ x: this.x, z: this.z, top: 3.6 }) });
    this.told = -99;
    this.sync();
  }
  // leg 0: waiting at Sagarpet, 1: sailing to the island, 2: waiting at the island, 3: sailing back
  update(dt) {
    const g = this.game, P = g.player;
    this.t += dt;
    const sailing = this.leg === 1 || this.leg === 3;
    if (!sailing && this.t >= WAIT) { this.leg = (this.leg + 1) % 4; this.t = 0; this.horn(); }
    else if (sailing && this.t >= this.T) { this.leg = (this.leg + 1) % 4; this.t = 0; this.horn(); }
    const from = this.leg === 3 || this.leg === 0 ? this.B : this.A, to = this.leg === 3 || this.leg === 0 ? this.A : this.B;
    if (this.leg === 0) { this.x = this.A.x; this.z = this.A.z; }
    else if (this.leg === 2) { this.x = this.B.x; this.z = this.B.z; }
    else {
      const u = Math.min(1, this.t / this.T), k = u * u * (3 - 2 * u);   // gentle start and stop
      this.x = from.x + (to.x - from.x) * k; this.z = from.z + (to.z - from.z) * k;
    }
    this.sync();
    // When he walks on: say where it goes.
    if (P.plat === this.deck && g.time - this.told > 40) {
      this.told = g.time;
      g.hud.toast(this.leg === 0 || this.leg === 3 ? 'FERRY to Kaala Dweep - stand on the deck' : 'FERRY to Sagarpet - stand on the deck', 3.5);
    }
  }
  sync() {
    const g = this.game;
    this.mesh.position.set(this.x, Math.sin((g.time || 0) * 1.1) * 0.04, this.z);
    // (the platforms take their place from move() every frame)
  }
  horn() {
    const g = this.game, cam = g.camera.position;
    const d = Math.hypot(cam.x - this.x, cam.z - this.z);
    if (d < 160 && g.audio.horn) g.audio.horn(Math.max(0.2, 1 - d / 160), true);
  }
}

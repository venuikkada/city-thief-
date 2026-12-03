// v12 RAILWAY - a passenger train runs Sagarpet Junction - Navapur North - Rajgarh and back, all day long.
// It slows into each station, waits there, then goes on (an engine at each end, so it simply reverses at the
// end of the line). The level-crossing gates come down before it arrives and lift after it has passed; it
// honks at anything on the track, and cars or people still standing there get knocked aside.
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial } from './mesh.js';
import { CYL } from './regions.js';

const CAR_L = 17, GAP = 1.4, N_CARS = 6, HALF_W = 1.6;
const MAX_V = 21, ACC = 0.8, DEC = 1.0, DWELL = 18;
const TRAIN_LEN = N_CARS * CAR_L + (N_CARS - 1) * GAP;

// One rail car, 17 m long along +z, standing on the rails (y = 0 at the top of the rails).
function carGeometry(engine) {
  const H = 3.6, body = engine ? 0x1f5fa8 : 0x8b1e2d, P = [];
  P.push(part(BOX, 0x2a2c30, 0, 0.55, 0, 2.6, 0.5, CAR_L - 2.4));                    // underframe
  for (const zz of [-CAR_L / 2 + 2.6, CAR_L / 2 - 2.6]) {                              // bogies + wheels
    P.push(part(BOX, 0x1c1d20, 0, 0.42, zz, 2.2, 0.36, 2.8));
    for (const s of [-1, 1]) for (const dz of [-0.85, 0.85]) P.push(part(CYL, 0x121315, s * 0.76, 0.46, zz + dz, 0.46, 0.14, 0.46, 0, 0, Math.PI / 2));
  }
  P.push(part(BOX, body, 0, 0.8 + H / 2, 0, 3.1, H, CAR_L - 0.2));                    // body
  P.push(part(BOX, 0xe9e2cc, 0, 0.8 + H * 0.64, 0, 3.12, 0.95, CAR_L - 1.4));         // window band
  P.push(part(BOX, 0xf2c230, 0, 0.8 + 0.45, 0, 3.12, 0.16, CAR_L - 0.3));             // yellow stripe
  P.push(part(BOX, 0x9fa3a8, 0, 0.8 + H + 0.08, 0, 2.8, 0.18, CAR_L - 0.6));          // roof
  for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) {
    if (engine && k > 1) continue;
    P.push(part(BOX, 0x1b2733, s * 1.57, 0.8 + H * 0.64, k * 2.2 - (engine ? 1.5 : 0), 0.03, 0.66, 1.3));   // windows
  }
  for (const s of [-1, 1]) P.push(part(BOX, 0x3c3f44, s * 1.57, 0.8 + H * 0.42, engine ? -CAR_L / 2 + 1.6 : 0, 0.04, 2.3, 1.1));   // doors
  if (engine) {   // the cab: a sloped yellow nose, windscreen, headlights, a pantograph on the roof
    P.push(part(BOX, 0xf2c230, 0, 0.8 + H * 0.35, CAR_L / 2 - 0.05, 3.0, H * 0.7, 0.3));
    P.push(part(BOX, 0x1b2733, 0, 0.8 + H * 0.78, CAR_L / 2 - 0.12, 2.6, 0.9, 0.2));
    P.push(part(BOX, 0x50545a, 0, 0.8 + H + 0.55, -2, 0.12, 0.9, 0.12), part(BOX, 0x50545a, 0, 0.8 + H + 1.0, -2, 1.6, 0.06, 0.4));
  }
  return mergeParts(P);
}

export class Railway {
  constructor(game, regions) {
    this.g = game; this.R = regions;
    this.P = regions.railPts || [];
    this.ok = this.P.length > 2 && regions.stations && regions.stations.length >= 2;
    if (!this.ok) return;
    this.total = this.P[this.P.length - 1].s;
    this.stations = [...regions.stations].sort((a, b) => a.s - b.s);
    const engG = carGeometry(true), coachG = carGeometry(false);
    this.cars = [];
    for (let i = 0; i < N_CARS; i++) {
      const engine = i === 0 || i === N_CARS - 1;
      const m = new THREE.Mesh(engine ? engG : coachG, vertexColorMaterial);
      m.rotation.order = 'YXZ';
      m.castShadow = !!game.shadows; m.receiveShadow = false;
      game.scene.add(m);
      const lamp = engine ? new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff1c0, toneMapped: false })) : null;
      if (lamp) { lamp.position.set(0, 1.6, CAR_L / 2 + 0.06); m.add(lamp); }
      this.cars.push({ m, engine, flip: i === N_CARS - 1, x: 0, z: 0, fx: 0, fz: 1 });
    }
    // Start waiting at Navapur North, going towards Rajgarh.
    const mid = this.stations[Math.min(1, this.stations.length - 1)];
    this.dir = 1; this.v = 0;
    this.head = mid.s + TRAIN_LEN / 2;
    this.state = 'stop'; this.wait = 8; this.target = null;
    this.hornT = 0; this.hitT = new Map();
    this.place();
  }

  // Where the rails are at arc length s (clamped to the line): x, y (top of the rails), z.
  at(s) {
    const P = this.P;
    s = Math.max(0, Math.min(this.total, s));
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], t = (s - a.s) / ((b.s - a.s) || 1);
    return { x: a.x + (b.x - a.x) * t, y: a.h + (b.h - a.h) * t + 0.22, z: a.z + (b.z - a.z) * t };
  }

  // The next station ahead (where the middle of the train will stop), or null.
  nextStop() {
    const mid = this.head - this.dir * TRAIN_LEN / 2;
    let best = null;
    for (const S of this.stations) {
      const ahead = (S.s - mid) * this.dir;
      if (ahead > 1 && (!best || ahead < best.ahead)) best = { S, ahead };
    }
    return best;
  }

  update(dt) {
    if (!this.ok) return;
    if (this.state === 'stop') {
      this.v = 0;
      this.wait -= dt;
      if (this.wait <= 0) {
        const ns = this.nextStop();
        this.target = ns ? ns.S : null;
        this.state = 'run';
        this.hornT = 0; this.horn(1);
      }
    } else {
      const mid = this.head - this.dir * TRAIN_LEN / 2;
      const left = this.target ? (this.target.s - mid) * this.dir : Infinity;
      const want = Math.min(MAX_V, Math.sqrt(Math.max(0, 2 * DEC * (left - 0.5))) + 0.6);
      this.v += Math.max(-DEC * 1.6 * dt, Math.min(ACC * dt, want - this.v));
      if (this.v < 0) this.v = 0;
      this.head += this.dir * this.v * dt;
      const rear = this.head - this.dir * TRAIN_LEN;
      if (this.target && left - this.v * dt <= 0.6) { this.head = this.target.s + this.dir * TRAIN_LEN / 2; this.arrive(); }
      else if (Math.min(this.head, rear) < 0 || Math.max(this.head, rear) > this.total) this.arrive();
    }
    this.place();
    this.gates();
    this.watchTrack(dt);
  }

  // Stopped at a station (or the end of the track). At the end of the line the train turns round
  // straight away (the engine at the other end will lead), so the crossing gates know which way it goes next.
  arrive() {
    this.state = 'stop'; this.wait = DWELL; this.v = 0; this.target = null;
    this.head = Math.max(0, Math.min(this.total, this.head));
    if (!this.nextStop()) { this.dir = -this.dir; this.head += this.dir * TRAIN_LEN; }
  }

  // Put the cars on the rails: each one sits between its two bogies (so it follows curves and hills).
  place() {
    for (let i = 0; i < N_CARS; i++) {
      const C = this.cars[i];
      const cs = this.head - this.dir * (CAR_L / 2 + i * (CAR_L + GAP));
      const f = this.at(cs + this.dir * CAR_L * 0.38), b = this.at(cs - this.dir * CAR_L * 0.38);
      const dx = f.x - b.x, dz = f.z - b.z, l = Math.hypot(dx, dz) || 1;
      C.x = (f.x + b.x) / 2; C.z = (f.z + b.z) / 2; C.fx = dx / l; C.fz = dz / l;
      C.m.position.set(C.x, (f.y + b.y) / 2, C.z);
      // The engine at the back faces backwards (it leads when the train turns round).
      const yaw = Math.atan2(dx, dz) + (i === N_CARS - 1 ? Math.PI : 0);
      C.m.rotation.y = yaw;
      C.m.rotation.x = (i === N_CARS - 1 ? 1 : -1) * Math.atan2(f.y - b.y, l);
    }
  }

  // Level crossings: down well before the train comes, up again once it has gone by.
  gates() {
    const front = this.head, rear = this.head - this.dir * TRAIN_LEN, stopped = this.state === 'stop';
    for (const G of this.R.gates || []) {
      const ahead = (G.s - front) * this.dir;                  // metres until the front reaches the crossing
      const behind = (G.s - rear) * this.dir;                   // < 0 once the last car is past
      const soon = stopped ? this.wait < 7 && ahead < 70 : ahead < 190;
      G.want = (ahead <= 0 && behind > -14) || (ahead > 0 && soon) ? 1 : 0;
    }
  }

  // Honk at anything on the track ahead; knock aside cars and people the train runs into.
  watchTrack(dt) {
    const g = this.g, front = this.cars[0];
    this.hornT -= dt;
    if (this.hitT.size > 300) this.hitT.clear();
    const moving = this.v > 1.5;
    const P = g.player, cam = g.camera.position;
    const camD = Math.hypot(cam.x - front.x, cam.z - front.z);
    // Something on the line in the next 140 m: two long blasts.
    if (moving && this.hornT <= 0 && camD < 400) {
      const ahead = this.head + this.dir * 20;
      for (let d = 0; d < 140; d += 14) {
        const p = this.at(ahead + this.dir * d);
        const busy = (Math.abs(P.x - p.x) < 3 && Math.abs(P.z - p.z) < 3) || (g.cars || []).some((c) => Math.abs(c.x - p.x) < 3.5 && Math.abs(c.z - p.z) < 3.5);
        if (busy) { this.horn(Math.max(0.2, 1 - camD / 400)); break; }
      }
    }
    // Only check for hits when someone is near the train.
    if (!moving) return;
    const midC = this.cars[N_CARS >> 1];
    if (Math.hypot(P.x - midC.x, P.z - midC.z) > TRAIN_LEN && !(g.cars || []).some((c) => Math.hypot(c.x - midC.x, c.z - midC.z) < TRAIN_LEN)) return;
    const now = g.time;
    for (const C of this.cars) {
      const hit = (o, halfL, halfW, isCar) => {
        const dx = o.x - C.x, dz = o.z - C.z;
        const along = dx * C.fx + dz * C.fz, lat = -dx * C.fz + dz * C.fx;
        if (Math.abs(along) > CAR_L / 2 + halfL * 0.6 || Math.abs(lat) > HALF_W + halfW) return false;
        if ((this.hitT.get(o) ?? -9) > now - 0.6) return true;
        this.hitT.set(o, now);
        const s = lat >= 0 ? 1 : -1, push = HALF_W + halfW + 0.4 - Math.abs(lat);
        o.x += -C.fz * s * push + C.fx * this.dir * 0.8; o.z += C.fx * s * push + C.fz * this.dir * 0.8;
        if (g.fx && g.fx.tyreSparks) for (let q = 0; q < 4; q++) g.fx.tyreSparks(o.x, (o.y || 0) + 1, o.z);
        g.audio.crash(0.9); g.camera3p.shake(0.5);
        if (isCar) {
          if (o.playerControlled && g.driving && g.driving.car === o) g.driving.crash(16);
          else if (o.takeDamage) o.takeDamage(30);
          if (o.speed !== undefined) o.speed = 0;
        } else if (o === P) {
          P.takeDamage(35, C.x, C.z, 'train');
          g.hud.toast('Hit by the train! Stay off the tracks when the gates are down');
        } else if (o.panicFrom) o.panicFrom(C.x, C.z);
        return true;
      };
      for (const c of g.cars || []) if (Math.abs(c.x - C.x) < 14 && Math.abs(c.z - C.z) < 14) hit(c, c.halfL, c.halfW, true);
      if (!P.inCar && !P.dead && Math.abs(P.x - C.x) < 12 && Math.abs(P.z - C.z) < 12) hit(P, 0.4, 0.4, false);
      for (const o of g.walkers || []) if (o !== P && Math.abs(o.x - C.x) < 12 && Math.abs(o.z - C.z) < 12) hit(o, 0.4, 0.4, false);
    }
  }

  horn(volume) {
    if (this.hornT > 0) return;
    this.hornT = 3.5;
    const cam = this.g.camera.position, C = this.cars[0];
    const d = Math.hypot(cam.x - C.x, cam.z - C.z);
    const v = volume * Math.max(0, 1 - d / 650);
    if (v > 0.03 && this.g.audio.trainHorn) this.g.audio.trainHorn(v);
  }

  // For the map: where the train is now.
  get pos() { const C = this.cars[N_CARS >> 1]; return C ? { x: C.x, z: C.z } : null; }
}

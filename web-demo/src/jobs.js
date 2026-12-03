// v12 JOBS - get into a taxi (or an auto), a scooter / bike, an ambulance, the fire engine, a bus or a fishing boat,
// stop, and START JOB on the card. One trip after another: each pays (quick and careful = a tip) and the next one is a
// level higher (less time, more money). Leave the vehicle for 12 s, wreck it, get chased by the police or run out of
// time and the job ends - the money you made stays yours.
import * as THREE from 'three';
import { rupees, fmtTime, rand, pickOne, cityOf, nearestCity, footOf, doorOf } from './sideutil.js';
import { dist } from './util.js';

export const JOB_OF = { taxi: 'taxi', auto: 'taxi', scooter: 'delivery', bike: 'delivery', ambulance: 'ambulance', firetruck: 'fire', bus: 'bus', fishboat: 'fish' };
export const JOBS = {
  taxi: { title: 'TAXI DRIVER', icon: '🚕', color: '#ffc531', brief: 'Pick up passengers and drive them where they want to go. Quick and careful = big tips.' },
  delivery: { title: 'FOOD DELIVERY', icon: '🛵', color: '#ff7a2f', brief: 'Pick up hot food at the restaurant and deliver it before it goes cold.' },
  ambulance: { title: 'AMBULANCE', icon: '🚑', color: '#ff5a5a', brief: 'Rush injured people to the hospital. Every second - and every bump - counts.' },
  fire: { title: 'FIRE ENGINE', icon: '🚒', color: '#ff4438', brief: 'Race to the fire, stop close, face it and hold SPRAY until it is out.' },
  bus: { title: 'BUS DRIVER', icon: '🚌', color: '#3ad27a', brief: 'Drive the route and stop at every bus stop so people can get on and off. Do not be late.' },
  fish: { title: 'FISHERMAN', icon: '🐟', color: '#4fc3ff', brief: 'Sail to the birds circling over the sea, stop and CAST NET. Sell the catch at the Sagarpet fish market.' },
};
const FOOD = ['Annapurna Hotel', 'Biryani Junction', 'Momo Corner', 'Dosa Plaza', 'Sher-e-Punjab Dhaba', 'Pizza Wala', 'Chaat Bhandar', 'Udupi Cafe'];
const DISHES = ['hot biryani', 'masala dosa', 'butter chicken', 'veg thali', 'pav bhaji', 'chole bhature', 'momos', 'paneer tikka'];
const RIDE = ['Bhaiya, jaldi chalo - train pakadni hai!', 'Station chalo, meter se!', 'Office late ho raha hai, fast please!', 'Dhire chalana, pehli baar Navapur aaya hoon.',
  'Hospital jaana hai, jaldi!', 'Bas yahin se seedha, phir left.', 'Shaadi mein jaana hai, late mat karna!'];
const CRASH = ['Arre dhire! Maarna hai kya?', 'Bhai, gaadi hai ya rocket?', 'Mera chai gir gaya!', 'Sambhal ke!'];
const FISH = [['Pomfret', 95], ['Surmai', 110], ['Bangda', 35], ['Prawns', 85], ['Rawas', 90], ['Bombil', 30]];   // ₹ per kg at the auction
const HOSPITAL = { navapur: [112.5, 6.6, 'CITY HOSPITAL'], sagarpet: [-1120, 120, 'SAGARPET GOVT HOSPITAL'], rajgarh: [80, 1410, 'RAJGARH CIVIL HOSPITAL'] };
const MARKET = { x: -1008, z: -160, name: 'SAGARPET FISH MARKET' };
const STOPS = 5;

// Birds circling over a shoal of fish (one small mesh).
function gullMesh() {
  const G = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xf4f4f0, side: THREE.DoubleSide });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -0.75, 0.18, -0.1, 0, 0, -0.15, 0, 0, 0.25, 0.75, 0.18, -0.1, 0, 0, -0.15], 3));
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(shape, mat), a = i * Math.PI / 2;
    b.userData = { a, r: 4 + i * 1.6, h: 6 + i * 1.3 };
    G.add(b);
  }
  return G;
}

export class Jobs {
  constructor(side) {
    this.side = side; this.game = side.game;
    this.job = null; this.leaving = []; this.hud = '';
    this.gulls = gullMesh(); this.gulls.visible = false;
    this.game.scene.add(this.gulls);
  }

  // The card while he sits (stopped) in a job vehicle.
  offer() {
    const g = this.game, P = g.player, c = g.driving.car;
    if (!P.inCar || !c || c.wrecked || c.sinking) return null;
    const kind = JOB_OF[c.type];
    if (!kind || Math.abs(g.driving.speed) > 3) return null;
    const J = JOBS[kind], best = (this.side.S.jobs[kind] || {}).best || 0, wanted = g.dispatch.active;
    return { key: 'job:' + kind, no: 'SIDE JOB' + (best ? ` · BEST LEVEL ${best}` : ''), title: `${J.icon} ${c.type === 'auto' ? 'AUTO RICKSHAW' : J.title}`,
      brief: wanted ? 'The police are after you! Lose them first, then start the job.' : J.brief,
      btn: wanted ? 'LOSE THE POLICE FIRST' : '▶ START JOB', off: wanted, color: J.color, go: () => this.start(kind, c) };
  }

  start(kind, car) {
    const g = this.game;
    const city = kind === 'fish' ? null : (cityOf(car.x, car.z, 60) || nearestCity(car.x, car.z));
    this.job = { kind, car, city, level: 1, earned: 0, trips: 0, away: 0 };
    this.side.begin({ kind: 'job', job: kind, update: (dt, input) => this.tick(dt, input), end: (why) => this.end(why) });
    g.hud.showBig(JOBS[kind].title, JOBS[kind].color, 1.8);
    if (city && cityOf(car.x, car.z, 60) !== city) g.hud.toast(`The work is in ${city.toUpperCase()} - drive there`, 3.5);
    this.next();
  }

  // ---------- one trip after another ----------
  next() {
    const J = this.job, S = this.side, c = J.car, L = J.level;
    S.clearExtras(); this.leaving = [];
    const T = J.trip = { stage: 0, t: 0, timer: null, crash0: c.crashes || 0 };
    if (J.kind === 'taxi') {
      T.a = S.pickKerb(J.city, c.x, c.z, 50, 230);
      T.who = this.wait(T.a, 'wait');
      T.obj = 'Pick up the passenger waiting at the yellow marker';
    } else if (J.kind === 'delivery') {
      T.a = S.pickKerb(J.city, c.x, c.z, 40, 200); T.shop = pickOne(FOOD); T.dish = pickOne(DISHES);
      T.obj = `Pick up the order at ${T.shop} (yellow marker)`;
    } else if (J.kind === 'ambulance') {
      T.a = S.pickKerb(J.city, c.x, c.z, 90, 300);
      const H = HOSPITAL[J.city] || HOSPITAL.navapur;
      T.h = this.nearestKerb(J.city, H[0], H[1]); T.hName = H[2];
      const f = footOf(T.a, J.city);
      T.who = S.extra(f.x, f.z, f.face, { gesture: 'wait' }); T.who.rig.die(0, 1); T.who.dead = true;   // lying on the footpath
      T.helper = S.extra(f.x + 1.2, f.z + 0.8, f.face, { gesture: 'phone' });
      T.hp = 100;
      T.timer = (dist(c.x, c.z, T.a.x, T.a.z) + dist(T.a.x, T.a.z, T.h.x, T.h.z)) / (8.2 + L * 0.25) + Math.max(14, 28 - L * 2);
      T.obj = 'Somebody is hurt! Drive to the yellow marker';
    } else if (J.kind === 'fire') {
      T.a = S.pickKerb(J.city, c.x, c.z, 110, 320);
      T.hpMax = T.hp = 100 + L * 25;
      T.burn = this.burningCar(T.a);
      T.timer = dist(c.x, c.z, T.a.x, T.a.z) / 9 + Math.max(24, 42 - L * 2);
      T.obj = 'FIRE! Drive to the smoke (yellow marker)';
      S.game.hud.toast('Control room: fire reported - go, go, go!', 3);
    } else if (J.kind === 'bus') {
      T.stops = []; let px = c.x, pz = c.z, prev = null;
      for (let i = 0; i < STOPS; i++) { const k = S.pickKerb(J.city, px, pz, 110, 260, prev) || S.pickKerb(J.city, px, pz, 40, 400); T.stops.push(k); prev = k; px = k.x; pz = k.z; }
      T.i = 0; T.on = 0; T.a = T.stops[0];
      this.busStop(T);
    } else if (J.kind === 'fish') {
      T.need = Math.min(5, 2 + L); T.catch = [];
      T.a = this.fishSpot(c.x, c.z);
      T.obj = `Sail to the birds - there are fish under them (catch 1/${T.need})`;
    }
  }

  // A person waiting on the footpath next to a kerb place.
  wait(k, gesture) {
    const f = footOf(k, this.job.city);
    return this.side.extra(f.x, f.z, f.face, { gesture });
  }

  nearestKerb(city, x, z) {
    let best = null, bd = Infinity;
    for (const k of this.side.kerbs(city)) { const d = Math.hypot(k.x - x, k.z - z); if (d < bd) { bd = d; best = k; } }
    return best || { x, z };
  }

  burningCar(k) {
    const g = this.game;
    let c = g.cars.find((o) => !o.inactive && !o.exploded && !o.playerControlled && Math.hypot(o.x - k.x, o.z - k.z) < 4);
    if (!c) c = g.spawnParkedCar(pickOne(['hatchback', 'sedan', 'van', 'auto']), pickOne([0xf2f2f2, 0x9e1b1b, 0x22468f, 0xd9d2c2]), k.x, k.z, k.yaw);
    c.noTheft = true;
    return c;
  }

  busStop(T) {
    const n = 1 + Math.floor(Math.random() * (2 + Math.min(3, this.job.level)));
    T.waiting = [];
    const f = footOf(T.a, this.job.city);
    for (let i = 0; i < Math.min(4, n); i++) T.waiting.push(this.side.extra(f.x + (i - 1.5) * 1.1, f.z + (i % 2) * 0.6, f.face, { gesture: i % 2 ? 'phone' : 'wait' }));
    T.count = n + Math.floor(Math.random() * 3);
    T.timer = dist(this.job.car.x, this.job.car.z, T.a.x, T.a.z) / (7 + this.job.level * 0.2) + Math.max(14, 24 - this.job.level);
    T.hold = 0;
    T.obj = `Drive to bus stop ${T.i + 1}/${STOPS} and stop there`;
  }

  // Deep water with room round it, 100-350 m away.
  fishSpot(x, z) {
    const W = this.game.world;
    for (let k = 0; k < 80; k++) {
      const a = Math.random() * Math.PI * 2, r = rand(100, 340), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (pz > -130) continue;   // the bay is south of the harbour
      let ok = W.isDeepWater(px, pz, 99);
      for (const [dx, dz] of [[16, 0], [-16, 0], [0, 16], [0, -16]]) if (ok && !W.isDeepWater(px + dx, pz + dz, 99)) ok = false;
      if (ok) return { x: px, z: pz };
    }
    return { x: x - 60, z: Math.min(z - 120, -260) };
  }

  // ---------- every frame while the job runs ----------
  tick(dt, input) {
    const J = this.job, g = this.game, P = g.player, S = this.side;
    if (!J) { S.stop('quit'); return; }
    for (const l of [...this.leaving]) { l.t -= dt; if (l.t <= 0) { this.leaving.splice(this.leaving.indexOf(l), 1); S.dropExtra(l.p); } }
    const c = J.car, T = J.trip;
    if (P.dead) { S.stop('fail'); return; }
    if (c.exploded || c.wrecked || (c.sinking && !c.floats)) { this.fail('The vehicle is wrecked'); return; }
    if (g.dispatch.active) { this.fail('The police are after you - no more work today'); return; }
    if (!P.inCar || g.driving.car !== c) {
      J.away += dt;
      if (g.special && g.special.side) g.setSpecial(null);
      this.show(`Get back in the ${c.type === 'auto' ? 'auto' : c.type} (${Math.ceil(12 - J.away)})`);
      if (J.away > 12) { S.stop('quit'); }
      return;
    }
    J.away = 0;
    if (T.gap != null) { T.gap -= dt; if (T.gap <= 0) this.next(); this.show(T.obj); return; }
    if (T.timer != null && T.stage < 9) {
      T.timer -= dt;
      if (T.timer <= 0) { this.fail(T.late || 'Too late!'); return; }
    }
    // Crashes: the passenger / patient complains.
    const cr = c.crashes || 0;
    if (cr > T.crash0) {
      const n = cr - T.crash0; T.crash0 = cr;
      if (J.kind === 'taxi' && T.stage === 1) { T.bumps = (T.bumps || 0) + n; g.hud.toast(`Passenger: "${pickOne(CRASH)}"`, 2.2); }
      if (J.kind === 'delivery' && T.stage === 1) { T.bumps = (T.bumps || 0) + n; }
      if (J.kind === 'ambulance' && T.stage === 1) {
        T.hp -= 18 * n;
        if (T.hp <= 0) { this.fail('The patient did not make it... drive carefully!'); return; }
        g.hud.toast(`Careful! The patient is hurt (${Math.max(0, Math.round(T.hp))}%)`, 2.2);
      }
    }
    this[J.kind](dt, T, c);
    if (this.job) this.show(T.obj);
  }

  taxi(dt, T, c) {
    const S = this.side, J = this.job;
    if (T.stage === 0) {
      this.mark(T.a, 4.5);
      if (S.stoppedAt(T.a.x, T.a.z, 8)) {
        T.stage = 1;
        const d = doorOf(c); T.who.walkTo = d; T.who.walkSpeed = 1.7; T.who.rig.setGesture(null); this.leaving.push({ p: T.who, t: 1.6 });
        T.b = S.pickKerb(J.city, T.a.x, T.a.z, 140, 430, T.a);
        const len = dist(T.a.x, T.a.z, T.b.x, T.b.z);
        T.fare = 50 + len * 0.55 + J.level * 15;
        T.timer = T.full = len / (7.6 + J.level * 0.3) + Math.max(12, 22 - J.level);
        T.late = 'Too late! The passenger got out and walked off without paying';
        T.obj = 'Drive the passenger to the yellow marker';
        this.game.hud.toast(`Passenger: "${pickOne(RIDE)}"`, 3);
      }
    } else if (T.stage === 1) {
      this.mark(T.b, 4.5);
      if (S.stoppedAt(T.b.x, T.b.z, 8)) {
        const tip = Math.max(0, Math.round(T.timer * 4 * Math.max(0, 1 - (T.bumps || 0) * 0.3)));
        this.paid(T.fare, tip, (T.bumps || 0) === 0 ? 'SMOOTH RIDE' : 'FARE');
        const d = doorOf(c), f = footOf(T.b, J.city), p = S.extra(d.x, d.z, c.yaw, { gesture: null });
        p.walkTo = { x: f.x, z: f.z }; this.leaving.push({ p, t: 4 });
        T.stage = 9; T.gap = 1.6; T.obj = 'Next passenger...';
      }
    }
  }

  delivery(dt, T, c) {
    const S = this.side, J = this.job, g = this.game;
    if (T.stage === 0) {
      this.mark(T.a, 4);
      if (S.stoppedAt(T.a.x, T.a.z, 7)) {
        T.hold = (T.hold || 0) + dt; T.obj = `Packing your order... ${Math.round(Math.min(1, T.hold / 1.5) * 100)}%`;
        if (T.hold >= 1.5) {
          T.stage = 1; T.hold = 0;
          T.b = S.pickKerb(J.city, T.a.x, T.a.z, 130, 400, T.a);
          T.who = this.wait(T.b, 'phone');
          const len = dist(T.a.x, T.a.z, T.b.x, T.b.z);
          T.pay = 40 + len * 0.45 + J.level * 12;
          T.timer = len / (8.6 + J.level * 0.3) + Math.max(10, 18 - J.level);
          T.late = 'Too late - the food went cold and the customer cancelled';
          T.obj = `Deliver the ${T.dish} to the customer (yellow marker) - hot!`;
          g.hud.toast(`${T.shop}: "${T.dish} ready, bhaiya! Jaldi jao!"`, 2.6);
        }
      } else if (T.hold) { T.hold = 0; T.obj = `Pick up the order at ${T.shop} (yellow marker)`; }
    } else if (T.stage === 1) {
      this.mark(T.b, 4);
      if (S.stoppedAt(T.b.x, T.b.z, 7)) {
        const tip = Math.max(0, Math.round(T.timer * 5 * Math.max(0, 1 - (T.bumps || 0) * 0.25)));
        this.paid(T.pay, tip, 'DELIVERED');
        T.who.rig.setGesture('cheer'); this.leaving.push({ p: T.who, t: 3 });
        T.stage = 9; T.gap = 1.6; T.obj = 'Next order...';
      }
    }
  }

  ambulance(dt, T, c) {
    const S = this.side;
    if (T.stage === 0) {
      this.mark(T.a, 5);
      if (S.stoppedAt(T.a.x, T.a.z, 9)) {
        T.hold = (T.hold || 0) + dt; T.obj = `Loading the patient... ${Math.round(Math.min(1, T.hold / 2) * 100)}%`;
        if (T.hold >= 2) {
          T.stage = 1; S.dropExtra(T.who); T.who = null;
          if (T.helper) { T.helper.rig.setGesture('cheer'); this.leaving.push({ p: T.helper, t: 3 }); }
          T.late = 'Too late... the patient did not make it';
          T.obj = `Rush the patient to ${T.hName} (yellow marker)`;
          this.game.audio.warnBeep(1, 0.4);
        }
      } else if (T.hold) { T.hold = 0; T.obj = 'Somebody is hurt! Drive to the yellow marker'; }
    } else if (T.stage === 1) {
      this.mark(T.h, 5.5);
      if (S.stoppedAt(T.h.x, T.h.z, 9)) {
        this.paid(150 + this.job.level * 40, Math.round(T.timer * 4 * T.hp / 100), 'PATIENT SAVED');
        T.stage = 9; T.gap = 2; T.obj = 'Waiting for the next call...';
      }
    }
  }

  fire(dt, T, c) {
    const g = this.game, S = this.side, B = T.burn, L = this.job.level;
    // Flames and smoke (a little each frame) while it burns.
    T.fx = (T.fx || 0) - dt;
    const by = (B.y || 0);
    if (T.stage < 9 && T.fx <= 0 && Math.hypot(B.x - g.camera.position.x, B.z - g.camera.position.z) < 260) {
      T.fx = 0.05;
      const k = Math.max(0.25, T.hp / T.hpMax);
      for (let i = 0; i < (k > 0.6 ? 2 : 1); i++) g.fx.carFire(B.x + rand(-1, 1) * B.halfW, by + 0.9 + Math.random() * 0.6, B.z + rand(-1, 1) * B.halfL * 0.7);
      if (Math.random() < 0.35) g.fx.smoke(B.x, by + 2.4, B.z, true);
    }
    if (T.stage === 9) { if (T.smoke > 0) { T.smoke -= dt; if (Math.random() < 0.3) g.fx.smoke(B.x, by + 1.6, B.z, false); } return; }
    this.mark({ x: B.x, z: B.z }, 6);
    const d = dist(c.x, c.z, B.x, B.z);
    const near = d < 32;
    if (near && !(g.special && g.special.side)) g.setSpecial({ label: 'SPRAY', icon: '💦', side: true, pulse: true });
    if (!near && g.special && g.special.side) g.setSpecial(null);
    T.obj = near ? `Face the fire and hold SPRAY (Q) - ${Math.round(100 - T.hp / T.hpMax * 100)}% out` : 'FIRE! Drive to the smoke (yellow marker)';
    if (near && g.special && g.special.held) {
      // The water cannon on the roof: an arc of spray in front of the truck.
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      const to = Math.atan2(B.x - c.x, B.z - c.z), off = Math.abs(Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw)));
      const aimYaw = off < 0.8 ? to : c.yaw, ax = Math.sin(aimYaw), az = Math.cos(aimYaw);
      const nx = c.x + fx * (c.halfL - 1.2), nz = c.z + fz * (c.halfL - 1.2), ny = (c.y || 0) + 3.1;
      const sp = Math.min(19, Math.max(9, d * 0.9));
      for (let i = 0; i < 3; i++) g.fx.puffs.emit(nx, ny, nz, ax * sp + rand(-0.8, 0.8), 4.2 + rand(-0.5, 0.8), az * sp + rand(-0.8, 0.8), 0.75, 0.88, 1, 1.1, -9);
      T.sprayT = (T.sprayT || 0) - dt;
      if (off < 0.8 && d < 24) {
        T.hp -= (30 + L * 1.5) * dt;
        if (Math.random() < 0.2) g.fx.smoke(B.x, by + 1.8, B.z, false);
        if (T.hp <= 0) {
          T.stage = 9; T.smoke = 6; T.gap = 2.5; T.obj = 'Fire out! Back to the station radio...';
          g.setSpecial(null);
          this.paid(180 + L * 45, Math.round(T.timer * 3), 'FIRE OUT');
        }
      } else if (T.sprayT <= 0) { T.sprayT = 2.5; g.hud.toast(off >= 0.8 ? 'Turn the fire engine to face the fire' : 'Get closer to the fire', 1.6); }
    }
  }

  bus(dt, T, c) {
    const S = this.side, J = this.job, g = this.game;
    if (T.stage !== 0) return;
    this.mark(T.a, 5);
    if (S.stoppedAt(T.a.x, T.a.z, 9, 2)) {
      T.hold += dt;
      T.obj = `Passengers getting on and off... ${Math.round(Math.min(1, T.hold / 2.5) * 100)}%`;
      if (T.hold >= 2.5) {
        const off = T.on ? Math.floor(Math.random() * (T.on + 1)) : 0;
        T.on = Math.min(40, T.on - off + T.count);
        const d = doorOf(c, 0.6);
        for (const p of T.waiting) { p.walkTo = { x: d.x, z: d.z }; p.walkSpeed = 1.8; p.rig.setGesture(null); this.leaving.push({ p, t: 1.8 }); }
        this.paid(T.count * 12, 0, `${T.count} ON · ${off} OFF`);
        T.i++;
        if (T.i >= STOPS) {
          this.paid(150 + J.level * 50, Math.round(T.timer * 3), 'ROUTE DONE');
          T.stage = 9; T.gap = 2; T.obj = 'Route done! A new route...';
          return;
        }
        T.a = T.stops[T.i];
        this.busStop(T);
        T.late = 'Late! The passengers complained to the depot';
      }
    } else if (T.hold > 0) { T.hold = 0; T.obj = `Drive to bus stop ${T.i + 1}/${STOPS} and stop there`; }
    T.late = T.late || 'Late! The passengers complained to the depot';
  }

  fish(dt, T, c) {
    const g = this.game, G = this.gulls;
    if (T.stage === 0) {
      this.mark({ x: T.a.x, z: T.a.z, y: g.world.waterAt(T.a.x, T.a.z) }, 8);
      G.visible = true; G.position.set(T.a.x, g.world.waterAt(T.a.x, T.a.z), T.a.z);
      for (const b of G.children) { const u = b.userData; u.a += dt * 0.9; b.position.set(Math.cos(u.a) * u.r, u.h + Math.sin(u.a * 3) * 0.3, Math.sin(u.a) * u.r); b.rotation.y = -u.a; b.scale.y = 0.6 + Math.abs(Math.sin(g.time * 7 + u.r)) * 0.8; }
      T.bub = (T.bub || 0) - dt;
      if (T.bub <= 0 && dist(c.x, c.z, T.a.x, T.a.z) < 200) { T.bub = 0.25; g.fx.wake(T.a.x + rand(-3, 3), g.world.waterAt(T.a.x, T.a.z), T.a.z + rand(-3, 3)); }
      const here = dist(c.x, c.z, T.a.x, T.a.z) < 12 && Math.abs(g.driving.speed) < 2.4;
      if (here && !T.net) {
        if (!(g.special && g.special.side)) g.setSpecial({ label: 'CAST NET', icon: '🕸', side: true, pulse: true, onPress: () => { T.net = 2.6; g.setSpecial(null); } });
        T.obj = 'Stop and CAST NET (Q)';
      } else if (!here && !T.net) { if (g.special && g.special.side) g.setSpecial(null); T.obj = `Sail to the birds - there are fish under them (catch ${T.catch.length + 1}/${T.need})`; }
      if (T.net) {
        T.net -= dt; T.obj = 'Pulling the net in...';
        if (Math.random() < 0.4) g.fx.wake(c.x + rand(-2, 2), g.world.waterAt(c.x, c.z), c.z + rand(-2, 2));
        if (T.net <= 0) {
          T.net = 0;
          const [name, price] = pickOne(FISH), kg = Math.round(rand(3, 8) * (1 + this.job.level * 0.15));
          T.catch.push({ name, kg, price });
          g.hud.popup(`${name.toUpperCase()} ${kg} KG`, 'bonus'); if (g.audio.chime) g.audio.chime(0.5);
          if (T.catch.length >= T.need) { T.stage = 1; G.visible = false; T.obj = `Sell the catch at the ${MARKET.name} (yellow marker)`; }
          else { T.a = this.fishSpot(c.x, c.z); }
        }
      }
    } else if (T.stage === 1) {
      this.mark({ x: MARKET.x, z: MARKET.z, y: g.world.waterAt(MARKET.x, MARKET.z) }, 9);
      const kg = T.catch.reduce((s, f) => s + f.kg, 0);
      T.obj = `Sell ${kg} kg of fish at the ${MARKET.name} (yellow marker)`;
      if (dist(c.x, c.z, MARKET.x, MARKET.z) < 16 && Math.abs(g.driving.speed) < 2.4) {
        const cash = T.catch.reduce((s, f) => s + f.kg * f.price, 0);
        this.paid(cash, 0, `SOLD ${kg} KG`);
        T.stage = 9; T.gap = 2; T.obj = 'Back to sea for more...';
      }
    }
  }

  // ---------- money, HUD, the end ----------
  paid(base, tip, label) {
    const J = this.job, g = this.game;
    this.side.pay(base, label);
    if (tip > 0) setTimeout(() => { if (this.job === J) this.side.pay(tip, 'TIP'); }, 450);
    J.earned += base + tip;
    if (/DELIVERED|SMOOTH|FARE|SAVED|FIRE OUT|ROUTE|SOLD/.test(label)) {
      J.trips++; J.level++;
      const R = this.side.S.jobs[J.kind] = this.side.S.jobs[J.kind] || { best: 0, trips: 0, earned: 0 };
      R.best = Math.max(R.best, J.level - 1); R.trips++;
      if (J.level === 5 || J.level === 10) { g.hud.showBig(`LEVEL ${J.level}!`, JOBS[J.kind].color, 1.6); this.side.pay(J.level * 100, 'LEVEL BONUS'); }
    }
  }

  mark(p, r) { this.game.setMarker({ x: p.x, z: p.z, r, y: p.y }); }

  show(obj) {
    const J = this.job, g = this.game, T = J.trip;
    const title = `${JOBS[J.kind].icon} ${J.car.type === 'auto' ? 'AUTO RICKSHAW' : JOBS[J.kind].title} · LEVEL ${J.level}`;
    const clock = (T && T.timer != null && T.stage < 9 ? `⏱ ${fmtTime(T.timer)} · ` : '') + `EARNED ${rupees(J.earned)}`;
    const key = title + obj;
    if (key !== this.hud) { this.hud = key; g.hud.setMission(title, obj); }
    g.hud.setClock(clock);
  }

  fail(msg) {
    const g = this.game;
    g.hud.showBig('JOB OVER', '#ff5a5a', 2);
    g.hud.toast(msg, 3.2);
    this.side.stop('fail');
  }

  end(why) {
    const J = this.job, g = this.game;
    this.job = null; this.hud = ''; this.gulls.visible = false;
    for (const l of this.leaving) this.side.dropExtra(l.p);
    this.leaving = [];
    if (!J) return;
    const R = this.side.S.jobs[J.kind] = this.side.S.jobs[J.kind] || { best: 0, trips: 0, earned: 0 };
    R.earned = (R.earned || 0) + J.earned;
    if (why === 'quit' || why === 'fail') setTimeout(() => g.hud.toast(`${JOBS[J.kind].title}: ${J.trips} trip${J.trips === 1 ? '' : 's'}, you earned ${rupees(J.earned)}`, 3.5), why === 'fail' ? 3300 : 0);
  }

  reset() { this.gulls.visible = false; }

  progress() {
    const S = this.side.S.jobs;
    return Object.entries(JOBS).map(([k, J]) => ({ group: 'JOBS', icon: J.icon, name: J.title, value: S[k] ? `best level ${S[k].best} · ${rupees(S[k].earned || 0)}` : 'not tried yet' }));
  }
}

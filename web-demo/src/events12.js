// v12 RANDOM STREET EVENTS in the free world. One at a time, every minute or two, only in the three cities, never
// during a job / race and never in a police chase. Each one is optional: walk away and it ends by itself.
//   CHOR! CHOR!    a chain snatcher runs off - catch him (on foot, or knock him down with your car)
//   HAFTA VASOOLI  two goons are troubling a street-food seller - beat them
//   BREAKDOWN      a car has broken down - help the driver fix it (FIX CAR button)
//   BARAAT         a wedding procession dances by the road - join in for shagun
import { cityOf, footOf, rand, pickOne, rupees } from './sideutil.js';
import { CARTS } from './shops12.js';
import { loadedCrowd } from './characters.js';
import { CAR_COLORS } from './vehicles.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class StreetEvents {
  constructor(side) {
    this.side = side; this.game = side.game;
    this.ev = null;
    this.nextT = rand(45, 80);
    this.last = '';
  }

  update(dt) {
    const g = this.game, P = g.player, side = this.side;
    if (this.ev) {
      if (side.act) { this.end(); return; }
      this.ev.t += dt;
      try { this.tick(dt, this.ev); } catch (e) { console.warn('event', e); this.end(); }
      return;
    }
    this.nextT -= dt;
    if (this.nextT > 0) return;
    if (side.act || g.dispatch.active || P.dead || side.overlay || (g.free && g.free.near)) { this.nextT = 10; return; }
    const me = side.me(), city = cityOf(me.x, me.z);
    if (!city || (P.inCar && (g.driving.car.flies || g.driving.car.floats))) { this.nextT = 15; return; }
    const kinds = (P.inCar ? ['breakdown', 'baraat', 'goons'] : ['snatch', 'goons', 'breakdown', 'baraat']).filter((k) => k !== this.last);
    const kind = pickOne(kinds);
    let ok = false;
    try { ok = this['start_' + kind](city); } catch (e) { console.warn('event start', e); ok = false; }
    if (ok) { this.last = kind; this.nextT = rand(70, 150); } else { this.end(); this.nextT = 12; }
  }

  // ---------- the events ----------
  start_snatch(city) {
    const g = this.game, side = this.side, me = side.me();
    const k = side.pickKerb(city, me.x, me.z, 26, 50);
    if (!k) return false;
    const f = footOf(k, city);
    const victim = side.extra(f.x, f.z, f.face, { model: pickOne(loadedCrowd(true)), gesture: 'phone' });
    let ux = k.ux, uz = k.uz;
    if ((f.x + ux * 10 - me.x) ** 2 + (f.z + uz * 10 - me.z) ** 2 < (f.x - ux * 10 - me.x) ** 2 + (f.z - uz * 10 - me.z) ** 2) { ux = -ux; uz = -uz; }   // away from Vikram
    const thief = side.extra(f.x + ux * 1.5, f.z + uz * 1.5, Math.atan2(ux, uz), { model: pickOne(loadedCrowd(false)), invincible: false, calm: true });
    thief.walkTo = { x: f.x + ux * 70, z: f.z + uz * 70 }; thief.walkSpeed = 4.3;
    this.ev = { kind: 'snatch', t: 0, city, victim, thief, ux, uz, legs: 0 };
    g.hud.showBig('CHOR! CHOR!', '#ff4d4d', 1.6);
    g.hud.setMission('CHOR! CHOR!', 'A chain snatcher! Catch him before he gets away (run into him, or knock him down with your car).');
    if (g.audio.warnBeep) g.audio.warnBeep(2, 0.6);
    return true;
  }

  start_goons(city) {
    const g = this.game, side = this.side, me = side.me();
    const list = CARTS.filter((C) => cityOf(C.x, C.z) === city && Math.hypot(C.x - me.x, C.z - me.z) > 40 && Math.hypot(C.x - me.x, C.z - me.z) < 170);
    if (!list.length) return false;
    const C = pickOne(list), men = loadedCrowd(false);
    const goons = [-1.4, 1.4].map((s) => g.spawnOfficer(C.x + s, C.z - 2.6, 0, null,
      { gang: true, hostile: true, post: true, weapon: 'pistol', damage: 0.4, health: 70, model: pickOne(men.filter((m) => m === 'm_jacket' || m === 'm_hoodie' || m === 'm_denim')) || pickOne(men) }));
    this.ev = { kind: 'goons', t: 0, city, C, goons, farT: 0 };
    g.hud.toast(`HAFTA VASOOLI: goons are troubling the ${C.food.toLowerCase()} seller. Teach them a lesson!`, 4);
    g.hud.setMission('HAFTA VASOOLI', `Two goons want money from the ${C.food.toLowerCase()} seller. Beat them up (yellow marker).`);
    return true;
  }

  start_breakdown(city) {
    const g = this.game, side = this.side, me = side.me();
    const k = side.pickKerb(city, me.x, me.z, 45, 120);
    if (!k) return false;
    // A car already parked here breaks down (or a new one pulls in).
    const here = g.cars.filter((c) => !c.wrecked && Math.hypot(c.x - k.x, c.z - k.z) < 5);
    const own = here.find((c) => c.parked && !c.playerControlled && !c.fleet && !c.racer && !c.noTheft && Math.hypot(c.x - k.x, c.z - k.z) < 2.5 && !['bike', 'scooter', 'bus', 'truck'].includes(c.type));
    if (here.length && !own) return false;
    const car = own || g.spawnParkedCar(pickOne(['hatchback', 'sedan', 'hatchback', 'suv']), pickOne(CAR_COLORS), k.x, k.z, k.yaw);
    if (!car) return false;
    car.noTheft = true;
    const f = footOf(k, city);
    const driver = side.extra(f.x, f.z, f.face, { gesture: 'phone' });
    this.ev = { kind: 'breakdown', t: 0, city, car, driver, fix: 0, smokeT: 0 };
    g.hud.toast('A car has broken down - the driver needs help.', 3.5);
    g.hud.setMission('BREAKDOWN', 'Walk up to the smoking car and press FIX CAR.');
    return true;
  }

  start_baraat(city) {
    const g = this.game, side = this.side, me = side.me();
    const k = side.pickKerb(city, me.x, me.z, 45, 100);
    if (!k) return false;
    const f = footOf(k, city, 2.6), people = [];
    const along = (s, a) => ({ x: f.x + k.ux * s + Math.cos(f.face) * a, z: f.z + k.uz * s - Math.sin(f.face) * a });
    const groom = along(0, 0);
    people.push(side.extra(groom.x, groom.z, f.face, { model: loadedCrowd(false).includes('m_office') ? 'm_office' : undefined, gesture: 'cheer', calm: true }));
    for (let i = 0; i < 8; i++) {
      const p = along(rand(-5, 5), rand(-1, 1));
      if (Math.hypot(p.x - groom.x, p.z - groom.z) < 0.9) continue;
      people.push(side.extra(p.x, p.z, rand(0, 6.28), { gesture: i < 6 ? 'dance' : 'cheer', calm: true }));
    }
    this.ev = { kind: 'baraat', t: 0, city, at: groom, people, join: 0, paid: false };
    g.hud.toast('A BARAAT! A wedding procession is dancing down the street.', 3.5);
    g.hud.setMission('BARAAT', 'Join the wedding dance: stand with the baraat (on foot) for 8 seconds.');
    return true;
  }

  // ---------- every frame ----------
  tick(dt, E) {
    const g = this.game, P = g.player, side = this.side, me = side.me();
    if (P.dead) { this.end(); return; }
    if (E.kind === 'snatch') {
      const T = E.thief, V = E.victim;
      if (T.removed) { this.end(); return; }
      g.setMarker({ x: T.x, z: T.z, r: 1.5, y: T.groundY + 2.2 });
      if (!T.walkTo && !T.dead) {   // he reached the end of a street: turn and run on
        E.legs++;
        const s = Math.random() < 0.5 ? 1 : -1, nx = E.legs % 2 ? -E.uz * s : E.ux, nz = E.legs % 2 ? E.ux * s : E.uz;
        T.walkTo = { x: T.x + nx * 60, z: T.z + nz * 60 }; T.walkSpeed = 4.3;
      }
      const d = dist(me, T);
      const car = P.inCar ? g.driving.car : null;
      const caught = T.dead || (!P.inCar && d < 1.7) || (car && d < car.halfL + 0.8 && Math.abs(g.driving.speed) > 2);
      if (caught && !E.done) {
        E.done = true;
        if (!T.dead) { T.walkTo = null; T.dead = true; T.rig.die(); }
        const pay = Math.round(rand(300, 600) / 50) * 50;
        g.hud.showBig('CHAIN RECOVERED!', '#4dff66', 1.8);
        g.hud.toast(`"Shukriya beta!" - she gives you ${rupees(pay)}`, 3.5);
        side.pay(pay, 'CHAIN RECOVERED');
        if (!V.removed) V.rig.setGesture('cheer');
        E.leaveT = 6;
      }
      if (E.done) { E.leaveT -= dt; if (E.leaveT <= 0) this.end(); return; }
      if (d > 85 || E.t > 50) this.end('He got away... (the chain snatcher)');
    } else if (E.kind === 'goons') {
      const alive = E.goons.filter((o) => !o.dead);
      const near = Math.min(...E.goons.map((o) => dist(me, o)));
      const C = E.C;
      if (!E.done) g.setMarker({ x: C.x, z: C.z - 2.6, r: 3, y: (C.y ?? g.world.groundAt(C.x, C.z)) + 2.6 });
      if (!alive.length && !E.done) {
        E.done = true; E.leaveT = 8;
        g.hud.showBig('GOONS BEATEN!', '#4dff66', 1.8);
        g.hud.toast(`The ${C.food.toLowerCase()} seller: "Bhagwan aapka bhala kare!" - ${rupees(500)} and free food`, 4);
        side.pay(500, 'GOONS BEATEN');
        P.health = P.maxHealth;
        g.setMarker(null);
      }
      if (E.done) { E.leaveT -= dt; if (E.leaveT <= 0) this.end(); return; }
      E.farT = near > 220 ? E.farT + dt : 0;
      if (E.farT > 4 || E.t > 180) this.end('The goons left.');
    } else if (E.kind === 'breakdown') {
      const c = E.car, D = E.driver;
      if (!c || c.wrecked || c.exploded || g.cars.indexOf(c) < 0 || D.removed) { this.end(); return; }
      if (!E.done) {
        g.setMarker({ x: c.x, z: c.z, r: 2.5, y: c.y + 2.4 });
        E.smokeT -= dt;
        if (E.smokeT <= 0) { E.smokeT = 0.18; const fx = c.x + Math.sin(c.yaw) * c.halfL * 0.75, fz = c.z + Math.cos(c.yaw) * c.halfL * 0.75; g.fx.smoke(fx, c.y + 1.1, fz, false); }
        D.faceTarget = P;
        const close = !P.inCar && dist(P, c) < c.halfL + 2.2;
        if (close && !(g.special && g.special.side && g.special.ev === E)) {
          g.setSpecial({ label: 'FIX CAR', icon: '🔧', pulse: true, side: true, onPress: () => { E.fixing = true; } });
          if (g.special) g.special.ev = E;
        } else if (!close && g.special && g.special.ev === E) { g.setSpecial(null); E.fixing = false; }
        if (E.fixing && close) {
          E.fix += dt;
          g.hud.setMission('BREAKDOWN', `Fixing the engine... ${Math.max(0, 3 - E.fix).toFixed(1)} s`);
          if (E.fix >= 3) {
            E.done = true; E.leaveT = 4;
            if (g.special && g.special.ev === E) g.setSpecial(null);
            c.noTheft = false;
            g.hud.showBig('FIXED!', '#4dff66', 1.6);
            g.hud.toast(`The driver: "Aap toh mechanic nikle! Thank you!" - ${rupees(250)}`, 3.5);
            side.pay(250, 'CAR FIXED');
            if (D.rig) D.rig.setGesture('cheer');
            g.setMarker(null);
          }
        }
      } else { E.leaveT -= dt; if (E.leaveT <= 0) this.end(); return; }
      if (dist(me, c) > 170 || E.t > 150) this.end();
    } else if (E.kind === 'baraat') {
      const d = dist(me, E.at);
      if (!E.paid) {
        g.setMarker({ x: E.at.x, z: E.at.z, r: 6, y: g.world.groundAt(E.at.x, E.at.z) + 2.6 });
        if (!P.inCar && d < 7) {
          E.join += dt;
          g.hud.setMission('BARAAT', `Dancing with the baraat... ${Math.max(0, 8 - E.join).toFixed(0)} s`);
          if (E.join >= 8) {
            E.paid = true; E.leaveT = 25;
            g.hud.showBig('SHAGUN!', '#ffc531', 1.8);
            g.hud.toast(`The groom's uncle hugs you and gives you ${rupees(200)} shagun - and laddoos!`, 4);
            side.pay(200, 'BARAAT SHAGUN');
            P.health = Math.min(P.maxHealth, P.health + 25);
            g.setMarker(null);
            this.side.freeHud();
          }
        }
      } else { E.leaveT -= dt; if (E.leaveT <= 0 && d > 40) { this.end(); return; } }
      if (d > 160 || E.t > 120) this.end();
    }
  }

  end(msg) {
    const g = this.game, E = this.ev;
    this.ev = null;
    if (!E) return;
    for (const p of [E.victim, E.thief, E.driver, ...(E.people || [])]) if (p) this.side.dropExtra(p);
    for (const o of E.goons || []) if (!o.inactive) { try { o.remove(); } catch (e) { /* */ } }
    if (g.special && g.special.ev === E) g.setSpecial(null);
    if (E.car && !E.done && E.car.noTheft) E.car.noTheft = false;
    if (!this.side.act) { g.setMarker(null); if (!g.mission && g.mode !== 'menu') this.side.freeHud(); }
    if (msg) g.hud.toast(msg, 3);
  }

  reset() { if (this.ev) this.end(); this.nextT = rand(60, 120); }

  progress() { return []; }
}

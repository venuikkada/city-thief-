// Player driving: steal any car (or a police SUV!) and drive.
// Controls (phone):
//   BUTTONS mode (default): left/right arrows steer, the up arrow is GAS, the down arrow is BRAKE / reverse.
//   JOYSTICK mode (Settings or the small switch button): up = gas, down = brake, left-right = steer.
//   Always: BOOST (nitro), DRIFT (handbrake), FIRE (shoot from the window), HORN, camera, EXIT.
// Physics: engine, brakes, reverse, tyre grip, speed-sensitive steering that centres itself,
// anti-spin help, drifts, kerbs, ramps and jumps, crashes, burst tyres, police ramming, cars on fire.
// Bonus cash: drifts, near misses, stunt jumps.
// Indian cars are right-hand drive: you get out on the right side.
// v10.9 TOUGH CARS: one accident takes only a small bite of the car (a bump 1.5%, a real crash 3.3%, the
// hardest 5%), so a car lasts about 20-30 crashes. Vikram warns before it blows: badly damaged (35% left),
// about to explode (15%), and ON FIRE - GET OUT (a 6 second countdown).
import { AmbientPerson } from './ambient.js';
import { CharacterRig } from './characters.js';
import { dist, clamp, moveTowards, pushOutOfBox } from './util.js';
import { howLine } from './i18n.js';
import { FOOT_TOP } from './world.js';

// v11.6: open vehicles show who rides in them - Vikram at the handlebar / wheel, a companion on the back seat
// (closed cars keep them out of sight behind the doors). Offsets in the vehicle's own space: x right, y up, z forward.
const SEATS = {
  auto: { d: [0, 0.3, 0.18], p: [0, 0.52, -0.66] },
  tractor: { d: [0, 1.07, -0.56] },
  camelcart: { d: [0, 0.57, -0.35], p: [0, 0.57, -1.95] },
  boat: { d: [0.28, 0.95, -0.3], p: [-0.28, 0.95, -0.3] },
  bike: { d: [0, 0.46, -0.3], p: [0, 0.5, -0.72] },      // v12: two-wheelers (a pillion rider behind)
  scooter: { d: [0, 0.4, -0.3], p: [0, 0.44, -0.68] },
  fishboat: { d: [0, 1.2, -3.2], p: [0.5, 0.82, 0.4] },
};
export const seatOf = (car) => (car ? SEATS[car.type] || null : null);

const SPEC = {
  hatchback: { accel: 8, top: 31, grip: 9, wheelBase: 2.4, mass: 1, lat: 15 },
  sedan: { accel: 9, top: 35, grip: 9, wheelBase: 2.7, mass: 1.1, lat: 15.5 },
  suv: { accel: 8.5, top: 33, grip: 8.5, wheelBase: 2.8, mass: 1.35, lat: 14 },
  police: { accel: 10, top: 38, grip: 9.5, wheelBase: 2.8, mass: 1.35, lat: 16 },
  sports: { accel: 12, top: 43, grip: 10, wheelBase: 2.6, mass: 1.05, lat: 17 },
  auto: { accel: 5, top: 18, grip: 7, wheelBase: 1.9, mass: 0.6, lat: 11 },
  taxi: { accel: 8, top: 31, grip: 8.5, wheelBase: 2.6, mass: 1.05, lat: 14.5 },
  van: { accel: 7, top: 29, grip: 8, wheelBase: 3.1, mass: 1.5, lat: 13 },
  ambulance: { accel: 8, top: 33, grip: 8.5, wheelBase: 3.2, mass: 1.6, lat: 13.5 },
  truck: { accel: 5, top: 25, grip: 7.5, wheelBase: 4.8, mass: 3.2, lat: 11 },
  bus: { accel: 4.5, top: 24, grip: 7.5, wheelBase: 6.5, mass: 4, lat: 10.5 },
  boat: { accel: 7.5, top: 23, grip: 2.4, wheelBase: 3.2, mass: 1.3, lat: 10 },
  govcar: { accel: 7.5, top: 30, grip: 8.5, wheelBase: 2.6, mass: 1.1, lat: 14 },     // v11
  tractor: { accel: 4.5, top: 16, grip: 8.5, wheelBase: 2.1, mass: 2.4, lat: 10 },    // v11: slow, heavy, hard to stop
  camelcart: { accel: 2.6, top: 9, grip: 7, wheelBase: 2.6, mass: 1.4, lat: 8 },      // v11: a camel does not hurry
  bike: { accel: 12, top: 40, grip: 9.5, wheelBase: 1.4, mass: 0.35, lat: 17 },       // v12: quick and nimble
  scooter: { accel: 7, top: 24, grip: 9, wheelBase: 1.3, mass: 0.3, lat: 15 },
  policejeep: { accel: 9.5, top: 36, grip: 9, wheelBase: 2.5, mass: 1.4, lat: 15 },
  firetruck: { accel: 5.5, top: 27, grip: 7.5, wheelBase: 4.6, mass: 3.4, lat: 11 },
  fishboat: { accel: 4.5, top: 13, grip: 2.2, wheelBase: 4, mass: 2, lat: 7 },
  heli: { accel: 7, top: 42, grip: 3, wheelBase: 3, mass: 1.6, lat: 10 },             // (flying: see fly())
  plane: { accel: 6.5, top: 62, grip: 3, wheelBase: 3, mass: 1.4, lat: 10 },
};
const GRAVITY = 18;

export class Driving {
  constructor(game) {
    this.game = game;
    this.car = null;
    this.vx = 0; this.vz = 0; this.vy = 0; this.steer = 0;
    this.crashCooldown = 0; this.ramCooldown = 0;
    this.nitro = 1; this.boosting = false; this.mode = 'buttons';
    this.air = false; this.airT = 0;
    this.driftPts = 0; this.driftT = 0; this.driftIdle = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vz); }
  get kmh() { return Math.round(this.speed * 3.6); }

  // Car the player could get into (within reach of a door).
  nearestCar(px, pz) {
    let best = null, bd = Infinity;
    for (const c of this.game.cars) {
      if (c.inactive || c.exploded || c.sinking || c.wrecked) continue;   // (not into a burning car)
      if (Math.abs(c.x - px) > 8 || Math.abs(c.z - pz) > 8) continue;
      const d = dist(px, pz, c.x, c.z) - c.halfL;
      if (d < 1.6 && d < bd) { bd = d; best = c; }
    }
    return best;
  }

  enter(car) {
    const g = this.game, P = g.player;
    g.audio.carDoor();
    this.car = car;
    const parked = car.parked;
    car.playerControlled = true;
    car.parked = false;
    if (car.riderOff) car.riderOff();   // v12: the AI rider of a two-wheeler is gone (he runs)
    this.spin = car.spinLeft || 0; this.turnRate = 0; this.pitch = 0; this.mayday = false; this.lastVF = 0; this.lean = 0;   // v12 flying
    car.pursuing = false; car.hold = false; car.direct = null; car.upcoming = [];
    if (car.setLights) car.setLights(false, false);
    this.vx = Math.sin(car.yaw) * car.speed; this.vz = Math.cos(car.yaw) * car.speed; this.vy = 0;
    car.y = car.y || 0;
    car.mesh.rotation.order = 'YXZ';
    this.steer = 0; this.air = false; this.driftPts = 0;
    this.spec = SPEC[car.type] || SPEC.sedan;
    car.warnLvl = 0; this.fireSec = -1;   // v10.9: a car that is already badly damaged: he says so at once
    this.carry = null;
    P.inCar = true; P.gunMesh.visible = false;
    this.seatPlayer();   // v11.6: seen in an open vehicle (auto, tractor, camel cart, boat), hidden in a closed car
    P.aiming = false; P.crouching = false;
    if (g.controls.sprintLock) g.controls.cancelSprintLock();

    // The driver jumps out and runs (unless the car was parked / is a mission car).
    if (!parked && !car.missionCar) {
      const rx = -Math.cos(car.yaw), rz = Math.sin(car.yaw);
      const d = new AmbientPerson(g, car.x + rx * (car.halfW + 0.8), car.z + rz * (car.halfW + 0.8), car.yaw, { flee: true, fromX: P.x, fromZ: P.z });
      if (car.isPolice) d.rig.root.visible = false;   // police crew is handled by the police code
      d.temp = true;
      g.ambient.push(d);
      g.dispatch.crime(car.isPolice ? 'steal_police' : 'carjack', car.x, car.z);
    }
    if (car !== this.lastCar) g.dispatch.newCar();
    this.lastCar = car;
    g.audio.engine(true);
    if (g.audio.engineType) g.audio.engineType(car.type);   // v13: every kind of vehicle sounds different
    this.pitchS = 0; this.pitchV = 0; this.bodyPitch = 0; this.carVF = null; this.skidK = 0;
    if (g.radio) g.radio.carOn(car);   // v13: the car radio
    if (g.mission && g.mission.onEnterCar) g.mission.onEnterCar(car);
  }

  exit(force = false) {
    const g = this.game, P = g.player, car = this.car;
    if (car && car.flies && this.air && !force && g.time - (this.landTold || -9) > 2) { this.landTold = g.time; g.hud.toast('Land first - then get out (hold DOWN)', 2.5); }
    if (!car || (this.air && !force)) return;
    if (car.flies) { car.spinLeft = this.spin || 0; g.audio.myHeli = 0; g.audio.heli(0); this.mayday = false; }   // v12
    this.carry = null;
    const v = this.speed || 0;   // BAIL OUT at speed (v9.5): he tumbles out, the car rolls on and crashes
    this.bankDrift();
    // Right-hand drive: try the right side first, then the left.
    for (const side of [1, -1]) {
      const rx = -Math.cos(car.yaw) * side, rz = Math.sin(car.yaw) * side;
      const test = { x: car.x + rx * (car.halfW + 0.75), z: car.z + rz * (car.halfW + 0.75) };
      const before = { ...test };
      g.world.resolveCircle(test, 0.4);
      if (dist(before.x, before.z, test.x, test.z) < 0.3 || side === -1) { P.x = test.x; P.z = test.z; break; }
    }
    P.y = g.world.groundAt(P.x, P.z);
    P.yaw = car.yaw; P.speed = 0; P.vx = P.vz = 0;
    this.unseatPlayer(); this.dropPassenger();
    P.inCar = false; P.mesh.visible = true;
    car.playerControlled = false; car.parked = true; car.speed = 0;
    car.mesh.rotation.x = 0; car.mesh.rotation.z = 0;
    this.car = null; this.boosting = false; this.air = false;
    g.audio.carDoor(); g.audio.screech(0); g.audio.nitro(false);
    g.audio.engine(false);
    if (g.radio) g.radio.carOff();
    g.camera3p.snapBehind();
    // (not with a car the mission needs: it would roll away and crash)
    const needed = car.missionCar || car.isPolice || (g.mission && (g.mission.ents.includes(car) || Object.values(g.mission.vars).includes(car)));
    if (!force && v > 11 && !needed) {
      const side = dist(P.x, P.z, car.x - Math.cos(car.yaw) * 2, car.z + Math.sin(car.yaw) * 2) < dist(P.x, P.z, car.x + Math.cos(car.yaw) * 2, car.z - Math.sin(car.yaw) * 2) ? 1 : -1;
      const rx = -Math.cos(car.yaw) * side, rz = Math.sin(car.yaw) * side;
      P.vx = Math.sin(car.yaw) * v * 0.45 + rx * 3; P.vz = Math.cos(car.yaw) * v * 0.45 + rz * 3; P.speed = Math.hypot(P.vx, P.vz);
      P.rollT = 0.9; P.rollDir = side; P.aiming = false;
      P.takeDamage(Math.min(14, v * 0.6), car.x, car.z);
      g.slowmo(1.1, 0.3);
      g.hud.showBig('BAIL OUT!', '#ffc531', 1.4);
      if (g.rewards) g.rewards.event('BAIL OUT', 200, 10);
      car.coastV = v; this.coasting = (this.coasting || []).filter((c) => c !== car); this.coasting.push(car);
    }
    if (car.wrecked && !car.exploded && !(P.rollT > 0)) g.hud.showBig('RUN!', '#ff4438', 1.4);   // v10.9: out of the burning car
    if (g.mission && g.mission.onExitCar) g.mission.onExitCar(car);
  }

  // A car he bailed out of rolls on by itself: it slows down, runs people over, and crashes into
  // walls and cars (a hard crash wrecks it: it burns, then blows up).
  coast(dt) {
    const g = this.game;
    if (!this.coasting || !this.coasting.length) return;
    for (const c of [...this.coasting]) {
      if (c.exploded || c.playerControlled || !(c.coastV > 0.6)) { c.coastV = 0; this.coasting = this.coasting.filter((x) => x !== c); continue; }
      const nx = c.x + Math.sin(c.yaw) * c.coastV * dt, nz = c.z + Math.cos(c.yaw) * c.coastV * dt;
      const t = { x: nx, z: nz };
      g.world.resolveCircle(t, c.halfW + 0.15, 0, true);
      let hit = dist(t.x, t.z, nx, nz) > 0.05;
      c.x = t.x; c.z = t.z;
      for (const o of g.cars) {
        if (o === c || o.exploded || Math.abs(o.x - c.x) > 5 || Math.abs(o.z - c.z) > 5) continue;
        if (dist(o.x, o.z, c.x, c.z) < (c.halfL + o.halfL) * 0.75) { hit = true; o.takeDamage(c.coastV * 9, true, 'ram'); }
      }
      for (const h of g.humans()) if (!h.dead && Math.abs(h.x - c.x) < 3 && Math.abs(h.z - c.z) < 3 && dist(h.x, h.z, c.x, c.z) < c.halfL) h.takeDamage(c.coastV * 14, true, c.x, c.z);
      if (hit) {
        c.takeDamage(c.coastV > 9 ? 999 : c.coastV * 12, true);
        g.camera3p.shake(Math.max(0, 0.6 - dist(c.x, c.z, g.camera.position.x, g.camera.position.z) / 60));
        g.audio.thump(1, 55, 0.35);
        c.coastV = 0;
      } else c.coastV *= Math.max(0, 1 - 0.3 * dt);
      c.syncMesh();
    }
  }

  // v11.6: Vikram sits in an open vehicle (his body rides on its seat and plays the sitting pose).
  seatPlayer() {
    const P = this.game.player, car = this.car, s = seatOf(car);
    if (!s || !car) { P.seated = false; P.mesh.visible = false; return; }
    P.seated = true;
    car.mesh.add(P.mesh); P.mesh.position.set(s.d[0], s.d[1], s.d[2]); P.mesh.rotation.set(0, 0, 0);
    P.mesh.visible = true; P.rig.setGesture('sit'); P.rig.setMotion(0);
  }
  unseatPlayer() {
    const P = this.game.player;
    if (!P.seated) return;
    P.seated = false; this.game.scene.add(P.mesh); P.mesh.rotation.set(0, P.yaw || 0, 0); P.rig.setGesture(null);
  }
  // A companion riding with him (an escort): a seated copy on the back seat of an open vehicle. The mission calls
  // this every frame while he drives; when it stops (or he gets out) the copy goes.
  passenger(who) {
    const car = this.car, s = seatOf(car), g = this.game;
    if (!s || !s.p || !who) return false;
    if (!this.pas || this.pas.who !== who || this.pas.car !== car) {
      this.dropPassenger();
      const rig = new CharacterRig((who.rig && who.rig.id) || 'm_hoodie', { castShadow: g.shadows });
      rig.setGesture('sit'); rig.setMotion(0);
      car.mesh.add(rig.root); rig.root.position.set(s.p[0], s.p[1], s.p[2]);
      this.pas = { who, car, rig, t: g.time };
    }
    this.pas.t = g.time;
    return true;
  }
  dropPassenger() { if (!this.pas) return; this.pas.rig.root.removeFromParent(); this.pas.rig.dispose(); this.pas = null; }

  // v10.9 TOUGH CARS. One accident (v = how hard it hit, m/s) takes a small bite of the car: a bump
  // (15-25 km/h) 1.5%, a real crash 3.3%, the hardest crash 5% - so a car lasts about 20-30 crashes before
  // it catches fire. Trucks and buses are tougher. After "about to explode", each crash: a short reminder.
  crash(v) {
    const car = this.car, g = this.game;
    if (!car || car.wrecked || car.exploded) return;
    car.crashes = (car.crashes || 0) + 1;
    g.vibrate(v < 7 ? 30 : 45 + Math.min(40, v * 2), v < 7 ? 0.3 : 0.7);   // v13
    car.takeDamage((v < 7 ? 1.5 : 3.3 + 1.7 * clamp((v - 7) / 13, 0, 1)) * this.toughK());
    if (car.warnLvl === 2 && !car.wrecked && g.time - (this.warnAt ?? -99) > 8) {
      this.warnAt = g.time;
      const line = howLine('carlast');
      g.hud.toast(line, 3.5); g.audio.warnBeep(2, 0.9); g.voice.shout(line, true);
    }
  }
  toughK() { return clamp(1.15 - 0.15 * (this.spec ? this.spec.mass : 1), 0.6, 1.1); }
  // An explosion next to his car (k: 1 = right beside it): a big hit (5-22%), never instant death - the
  // warning and the GET OUT countdown still come first.
  blastHit(k) {
    const car = this.car;
    if (!car || car.wrecked || car.exploded) return;
    car.takeDamage((5 + 17 * clamp(k, 0, 1)) * this.toughK());
  }
  // Vikram warns before the car blows up: big text, warning beeps and his voice (in the player's language).
  //   35% left: badly damaged.  15% left: about to explode.  On fire: GET OUT - with a countdown to the blast.
  damageWatch() {
    const car = this.car, g = this.game;
    if (!car || car.sinking || car.exploded) return;
    const h = car.health, lvl = car.wrecked ? 3 : h <= 15 ? 2 : h <= 35 ? 1 : 0;
    if (lvl > (car.warnLvl || 0)) {
      car.warnLvl = lvl;
      const line = howLine(['', 'cardamaged', 'carcritical', 'carfire'][lvl]);
      const nm = car.type === 'heli' ? 'HELI' : car.flies ? 'PLANE' : car.floats ? 'BOAT' : 'CAR';   // v13.1
      g.hud.showBig(['', nm + ' BADLY DAMAGED!', nm + ' ABOUT TO EXPLODE!', nm + ' ON FIRE - GET OUT!'][lvl], ['', '#ffb020', '#ff4438', '#ff7a2a'][lvl], lvl === 1 ? 2.2 : 2.6);
      g.hud.toast(line, lvl === 3 ? 4 : 5);
      g.audio.warnBeep(lvl === 1 ? 2 : 3, 1);
      g.audio.duck(0.45, 3);
      g.voice.shout(line, true);   // (the mission task is said again after it)
      this.warnAt = g.time; this.fireSec = lvl === 3 ? Math.ceil(car.burnT) : -1;   // (countdown beeps from the next second)
    }
    // On fire: GET OUT! 5 ... 4 ... 3 ... (a beep each second) until he jumps out or it blows.
    if (car.wrecked && car.burnT > 0) {
      const s = Math.ceil(car.burnT);
      if (s !== this.fireSec) {
        this.fireSec = s;
        if (g.time - this.warnAt > 1.6) g.hud.showBig(`GET OUT! ${s}`, '#ff4438', 1.1);
        g.audio.warnBeep(1, 0.8);
      }
    }
  }

  // Spike strip: tyres burst - slow and slidey from now on.
  burstTyres() {
    const car = this.car;
    if (!car || car.spiked) return;
    car.spiked = true;
    this.crash(7);   // v10.9: counts as one accident
    this.game.hud.showBig('TYRES BURST!', '#ff4438', 2);
    this.game.audio.crash(0.6);
    this.game.camera3p.shake(0.8);
  }

  update(dt, input) {
    const car = this.car, g = this.game, W = g.world;
    if (!car) return;
    if (this.pas) { if (this.pas.car !== car || g.time - this.pas.t > 0.6) this.dropPassenger(); else this.pas.rig.update(dt, 0); }
    if (car.flies) { this.fly(dt, input); return; }   // v12: helicopter / plane
    const s = this.spec;
    const dead = car.wrecked;
    // v11: riding on top of something (the flyover truck): no driving physics, the car goes where it goes.
    if (this.carry) {
      const c = this.carry, o = c.obj;
      car.x = o.x + Math.sin(o.yaw) * c.back; car.z = o.z + Math.cos(o.yaw) * c.back; car.y = c.top; car.yaw = o.yaw;
      this.vx = Math.sin(o.yaw) * (o.speed || 0); this.vz = Math.cos(o.yaw) * (o.speed || 0); this.vy = 0; this.air = false;
      car.speed = o.speed || 0; car.syncMesh();
      c.t -= dt;
      if (c.t <= 0) {   // then he drives off the back of it
        this.carry = null;
        car.x = o.x - Math.sin(o.yaw) * 9; car.z = o.z - Math.cos(o.yaw) * 9; car.y = this.game.world.groundAt(car.x, car.z); car.syncMesh();
      }
      g.audio.engineLevel(0.2, 0);
      return;
    }
    this.damageWatch();   // v10.9: warnings before it blows (and the GET OUT countdown)

    // ---- Inputs ----
    let throttle = 0, brake = 0, steerIn = 0;
    if (this.mode === 'buttons') {
      throttle = input.gas ? 1 : 0; brake = input.brake ? 1 : 0;
      steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (!steerIn) steerIn = clamp(input.move.x, -1, 1);
      if (!throttle && !brake) { if (input.move.y > 0.3) throttle = input.move.y; if (input.move.y < -0.3) brake = -input.move.y; }
    } else {
      const y = input.move.y;
      if (y > 0.12) throttle = Math.min(1, (y - 0.12) / 0.6);
      if (y < -0.25) brake = Math.min(1, (-y - 0.25) / 0.5);
      steerIn = clamp(input.move.x, -1, 1);
      if (input.gas) throttle = 1;
      if (input.brake) brake = 1;
      if (input.left || input.right) steerIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    }
    if (dead || car.sinking) { throttle = 0; brake = 0; }
    if (g.raceHold) { throttle = 0; brake = 0; }   // waiting for the race to start (held still below - v11)
    if (car.broken) { throttle = 0; if (!car.brokenTold) { car.brokenTold = true; g.hud.toast('The engine is dead - get out (ENTER) and run, or steal another car'); } }   // v11.5 breakdown twist
    const hand = input.handbrake;
    const drain = g.rewards && g.rewards.has('nitro') ? 0.14 : 0.28;
    this.boosting = !dead && !this.air && input.boost && this.nitro > 0.02 && throttle > 0;
    this.game.audio.nitro(this.boosting);
    if (this.boosting) this.nitro = Math.max(0, this.nitro - drain * dt);
    else this.nitro = Math.min(1, this.nitro + 0.07 * dt);

    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), rx = -fz, rz = fx;
    let vF = this.vx * fx + this.vz * fz;
    let vL = this.vx * rx + this.vz * rz;
    let yawRate = 0;

    if (!this.air) {
      // ---- Engine / brakes / reverse ----
      const spikes = car.spiked ? 0.5 : 1;
      const top = s.top * (this.boosting ? 1.3 : 1) * spikes;
      const accel = s.accel * (this.boosting ? 1.9 : 1) * spikes;
      if (throttle > 0) {
        if (vF < -0.5) vF += 16 * throttle * dt;
        else vF += accel * throttle * Math.max(0, 1 - vF / top) * dt;
      }
      if (brake > 0) {
        if (vF > 0.5) vF -= 18 * brake * dt;
        else vF = Math.max(-8, vF - 6 * brake * dt);
      }
      if (g.raceHold) { vF = moveTowards(vF, 0, 20 * dt); vL = moveTowards(vL, 0, 20 * dt); }   // v11: wait at the line - the brake no longer turns into reverse
      vF -= vF * 0.1 * dt + Math.sign(vF) * (throttle + brake === 0 ? 1.6 : 0.3) * dt;   // rolling + air drag
      if (Math.abs(vF) < 0.05 && throttle + brake === 0) vF = 0;
      if (vF > top) vF = moveTowards(vF, top, 6 * dt);
      if (hand) vF = moveTowards(vF, 0, 5 * dt);

      // ---- Steering: less wheel angle at speed; centres itself fast when you let go ----
      const maxSteer = 0.6 / (1 + Math.abs(vF) / 16);
      const centring = steerIn === 0 || Math.sign(steerIn) !== Math.sign(this.steer);
      this.steer = moveTowards(this.steer, steerIn * maxSteer, (centring ? 6 : 3.4) * dt);
      yawRate = (vF / s.wheelBase) * Math.tan(this.steer);
      // Tyres only grip so much: limit the turn at high speed (no spinning out), more with the handbrake.
      const latMax = (hand ? s.lat * 1.6 : s.lat) * (car.spiked ? 0.6 : 1);
      const maxRate = latMax / Math.max(4, Math.abs(vF));
      yawRate = clamp(yawRate, -maxRate, maxRate) * (hand ? 1.35 : 1);
      // (+x is on the car's LEFT in this world: steering right makes the heading angle smaller.)
      car.yaw -= yawRate * dt;
      // Grip kills sideways sliding; the handbrake lets the back slide (drift).
      vL *= Math.exp(-(hand ? 1.4 : s.grip * (car.spiked ? 0.55 : 1)) * dt);
    }

    const nfx = Math.sin(car.yaw), nfz = Math.cos(car.yaw), nrx = -nfz, nrz = nfx;
    this.vx = nfx * vF + nrx * vL;
    this.vz = nfz * vF + nrz * vL;
    car.x += this.vx * dt;
    car.z += this.vz * dt;
    car.speed = Math.abs(vF);

    this.vertical(dt, vF);
    this.collide(dt);
    // v13: tyres sliding or spinning: black marks on the road, tyre smoke and the screech.
    let sk = 0;
    const slideA = Math.abs(vL), spA = Math.abs(vF);
    if (!this.air && !car.floats && !car.sinking && !dead) {
      if (slideA > 2 && spA > 4) sk = Math.min(1, (slideA - 2) / 5);
      if (hand && spA > 5) sk = Math.max(sk, 0.55);
      if (brake > 0.6 && vF > 10) sk = Math.max(sk, 0.4);
      if (throttle > 0.9 && vF >= 0 && vF < 4.5 && !car.twoWheel && s.mass <= 1.4) sk = Math.max(sk, 0.55 * (1 - vF / 4.5));   // burnout
    }
    this.skidK = sk;
    if (g.skids) g.skids.drive(dt, car, sk, car.z < -238);
    this.scoring(dt, vF, vL);
    car.syncMesh();
    // Body: pitch with the jump, roll in turns and slides.
    const slope = this.air || car.floats ? 0 : this.slopePitch(car);
    this.bodyPitch = this.air ? -Math.atan2(this.vy, Math.max(4, Math.abs(vF))) * 0.6 : (this.bodyPitch || 0) + (slope - (this.bodyPitch || 0)) * Math.min(1, dt * 9);
    // v13: weight on the springs - the nose dips when braking and lifts when speeding up (heavy ones move slower).
    const accF = this.carVF == null ? 0 : (vF - this.carVF) / Math.max(dt, 1e-3); this.carVF = vF;
    const wantP = this.air || car.floats ? 0 : clamp(-accF * 0.004, -0.04, 0.05) * (car.twoWheel ? 0.4 : 1);
    const kS = 70 / Math.sqrt(s.mass || 1), kD = 2 * Math.sqrt(kS) * 0.5;
    this.pitchV = (this.pitchV || 0) + ((wantP - (this.pitchS || 0)) * kS - this.pitchV * kD) * dt;
    this.pitchS = clamp((this.pitchS || 0) + this.pitchV * dt, -0.07, 0.08);
    car.mesh.rotation.x = this.bodyPitch + this.pitchS;
    if (slope && !this.air) { const k = 9.8 * Math.sin(-slope) * 0.55 * dt; this.vx -= nfx * k; this.vz -= nfz * k; }   // v12: hills pull a little
    car.mesh.rotation.z = -vL * 0.012 + yawRate * Math.abs(vF) * 0.0025;
    if (car.twoWheel) {   // v12: a bike leans into the turn
      this.lean = moveTowards(this.lean || 0, clamp(yawRate * Math.abs(vF) * 0.04, -0.5, 0.5), 2.6 * dt);
      car.mesh.rotation.z = this.lean;
    }

    // Nitro flames, sparks from burst tyres.
    if (this.boosting || car.spiked) {
      this.fxT = (this.fxT || 0) - dt;
      if (this.fxT <= 0) {
        this.fxT = 0.03;
        const bx = car.x - nfx * (car.halfL + 0.1), bz = car.z - nfz * (car.halfL + 0.1);
        if (this.boosting) g.fx.flame(bx, 0.45 + car.y, bz, -nfx, -nfz);
        if (car.spiked && Math.abs(vF) > 3) g.fx.tyreSparks(car.x + nfx * car.halfL * 0.6 + nrx * car.halfW, 0.2 + car.y, car.z + nfz * car.halfL * 0.6 + nrz * car.halfW);
      }
    }

    if (this.crashCooldown > 0) this.crashCooldown -= dt;
    if (this.ramCooldown > 0) this.ramCooldown -= dt;
    g.audio.engineLevel(Math.abs(vF) / s.top, Math.max(throttle, this.boosting ? 1.4 : 0));
    if (input.horn) g.audio.horn(1, true, car.type);   // your own horn (not limited like the traffic's); v13: the horn of this kind of vehicle
  }

  // v12: how much the road tilts under the car (nose up = negative, like the jump pitch). Flat in Navapur.
  slopePitch(car) {
    const W = this.game.world;
    if (Math.abs(car.x) < 249 && car.z > -272 && car.z < 249) return 0;
    const L = Math.max(1.2, (car.halfL || 2) * 0.8), fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const hF = W.groundAt(car.x + fx * L, car.z + fz * L, car.y), hB = W.groundAt(car.x - fx * L, car.z - fz * L, car.y);
    return clamp(-Math.atan2(hF - hB, 2 * L), -0.45, 0.45);
  }

  // Kerbs, ramps, jumps, landing; water at the beach. Boats float on the flood.
  vertical(dt, vF) {
    const g = this.game, W = g.world, car = this.car;
    const flood = g.atmo && g.atmo.floodLevel != null ? g.atmo.floodLevel : null;
    if (car.floats) {
      const water = flood ?? W.waterAt(car.x, car.z), ground = W.groundAt(car.x, car.z, car.y);   // v12: the sea or the lake
      this.groundY = water;
      if (water > ground + 0.3) car.y = water - 0.2 + Math.sin(g.time * 2.3) * 0.05;
      else { car.y = ground; this.vx *= 0.9; this.vz *= 0.9; }   // run aground
      if (Math.abs(vF) > 3) { this.sprayT = (this.sprayT || 0) - dt; if (this.sprayT <= 0) { this.sprayT = 0.06; g.fx.wake(car.x - Math.sin(car.yaw) * car.halfL, water, car.z - Math.cos(car.yaw) * car.halfL); } }
      if (vF > 6 && water > ground + 0.3) {   // v13: spray from the bow at speed
        this.bowT = (this.bowT || 0) - dt;
        if (this.bowT <= 0) {
          this.bowT = g.quality === 'low' ? 0.08 : 0.045;
          const k = Math.min(1, (vF - 6) / 14), fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), rx = -fz, rz = fx;
          for (const sd of [-1, 1]) {
            const bx = car.x + fx * car.halfL * 0.62 + rx * sd * car.halfW * 0.95, bz = car.z + fz * car.halfL * 0.62 + rz * sd * car.halfW * 0.95;
            for (let n = 0; n < 2; n++) g.fx.puffs.emit(bx, water + 0.25, bz, rx * sd * (1.5 + 3.5 * k * Math.random()) + fx * vF * 0.35, 1.6 + 3 * k * Math.random(), rz * sd * (1.5 + 3.5 * k * Math.random()) + fz * vF * 0.35, 0.92, 0.96, 1, 0.45 + Math.random() * 0.3, -9);
          }
        }
      }
      return;
    }
    if (flood !== null && flood - W.groundAt(car.x, car.z) > 0.45) {   // car in deep flood water: barely moves
      const k = Math.exp(-2.5 * dt); this.vx *= k; this.vz *= k;
    }
    const rampH = W.rampAt(car.x, car.z);
    const ground = Math.max(W.groundAt(car.x, car.z, car.y), rampH);
    this.groundY = ground;   // v12: (bumps with cars and people use the height above THIS ground: the hill towns are 46 m up)
    if (this.air) {
      this.vy -= GRAVITY * dt; car.y += this.vy * dt; this.airT += dt;
      if (car.y <= ground) {
        const impact = -this.vy;
        car.y = ground; this.vy = 0; this.air = false;
        if (impact > 6) {
          g.camera3p.shake(Math.min(1, impact / 14)); g.audio.crash(Math.min(1, impact / 18));
          if (impact > 11) this.crash(impact - 2);   // a hard landing = one accident (v10.9)
        }
        if (this.airT > 0.55 && g.rewards) g.rewards.stunt(this.airT, dist(this.jumpX, this.jumpZ, car.x, car.z));
      }
    } else if (rampH > 0 && rampH >= car.y - 0.3) {
      this.vy = (rampH - car.y) / Math.max(dt, 1e-3);   // climbing the ramp
      car.y = rampH;
    } else if (car.y > ground + 0.35) {
      // Flew off the top of a ramp.
      this.air = true; this.airT = 0; this.jumpX = car.x; this.jumpZ = car.z;
      this.vy = Math.min(this.vy, 9);
      if (Math.abs(vF) > 14) { g.slowmo(0.9, 0.4); g.music.whoosh(); }
    } else { car.y = ground; this.vy = 0; }
    // Into the sea: the car sinks, you wade out.
    const water = W.waterAt(car.x, car.z);
    if (!this.air && ground < water + 0.05 && !car.sinking) {
      car.sinking = true; car.takeDamage(999); car.sinkTo = water - 1.05;
      g.hud.showBig('SPLASH!', '#6fd3ff', 2);
      g.fx.splash(car.x, water + 0.05, car.z);
      setTimeout(() => {
        if (this.car !== car) return;
        this.exit(true);
        const P = g.player, S = W.nearestShore(car.x, car.z);   // v12: wade out to the nearest dry land
        P.x = S.x; P.z = S.z; P.y = S.y; P.vy = 0;
      }, 700);
    }
    if (car.sinking) car.y = Math.max(car.sinkTo ?? -1.6, car.y - dt * 0.6);
  }

  // ---------- v12 FLYING: the helicopter and the small plane ----------
  // Phone buttons: GAS = forward (plane: more throttle), BRAKE = back / slow down, LEFT / RIGHT = turn,
  // UP (the DRIFT button, Space) = climb, DOWN (the BOOST button, Shift) = go down.
  // No button = it holds its height and levels out by itself (steady on a phone).
  // A hard hit (a wall at speed, the ground too fast) = MAYDAY: it falls; on the ground it blows up and
  // Vikram is thrown clear (hurt). Into the sea: it sinks and he swims to the shore.
  flyFloor(x, z, y) {   // what is under it: the land, a bridge deck, the water or a roof
    const W = this.game.world;
    let f = Math.max(W.groundAt(x, z, y + 0.5), W.waterAt(x, z));
    W.near('b', x, z, x, z, (b) => {
      if (b.off || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return false;
      const t = (b.y0 || 0) + FOOT_TOP + b.h;
      if (t <= y + 0.8 && t > f) f = t;
      return false;
    });
    return f;
  }

  fly(dt, input) {
    const car = this.car, g = this.game, W = g.world, V = car.vehicle, heli = car.type === 'heli';
    if (!this.mayday) this.damageWatch();
    let gas = input.gas ? 1 : 0, back = input.brake ? 1 : 0, turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (!turn) turn = clamp(input.move.x, -1, 1);
    if (!gas && !back) { if (input.move.y > 0.3) gas = Math.min(1, input.move.y); if (input.move.y < -0.3) back = Math.min(1, -input.move.y); }
    let up = input.handbrake ? 1 : 0, down = input.boost ? 1 : 0;
    const lost = this.mayday || car.wrecked || car.sinking;
    // v13.1 GUNNER seat: Ravi flies - a slow, steady circle 24-42 m up while Vikram is on the side gun (heligun.js).
    if (heli && g.heliGuns && g.heliGuns.mode === 'gunner') {
      const hh = car.y - this.flyFloor(car.x, car.z, car.y);
      gas = 0.32; back = 0; turn = 0.22; up = hh < 24 ? 1 : 0; down = hh > 42 ? 1 : 0;
    }
    if (lost || g.raceHold) gas = back = turn = up = down = 0;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), rx = -fz, rz = fx;
    let vF = this.vx * fx + this.vz * fz, vL = this.vx * rx + this.vz * rz;
    const floor = this.flyFloor(car.x, car.z, car.y), h = car.y - floor;
    let pitchVis = 0, bankVis = 0;
    if (heli) {
      this.spin = moveTowards(this.spin || 0, lost && h < 0.1 ? 0 : 1, dt / 2.6);   // the rotor takes ~2.5 s to spin up
      const lift = this.spin > 0.85 && !lost;
      if (!lift && this.spin < 0.85 && (gas || up) && g.time - (this.spoolTold || -9) > 3) { this.spoolTold = g.time; g.hud.toast('Rotor spinning up...', 1.6); }
      let want = (up - down) * 9;
      if (lift && !down && h < 4 && (gas || back || up)) want = Math.max(want, 4.5);   // GAS on the pad lifts it off; it keeps clear of the ground
      if (down && h < 8) want = Math.max(want, -(1.5 + h * 0.7));   // landing: it slows down near the ground (a soft touch-down)
      if (lift) this.vy = moveTowards(this.vy, want, 14 * dt);
      else this.vy -= 18 * dt;
      if (car.y > 330 && this.vy > 0) this.vy = 0;   // as high as it goes
      if (h > 0.3 && lift) {
        vF = moveTowards(vF, gas ? 42 * gas : back ? -12 * back : 0, (gas || back ? 7 : 3.5) * dt);
        this.turnRate = moveTowards(this.turnRate || 0, turn * 1.25, 3.2 * dt);
      } else {
        vF = moveTowards(vF, 0, 12 * dt);
        this.turnRate = moveTowards(this.turnRate || 0, lift ? turn * 0.7 : 0, 3.2 * dt);
      }
      if (lost && h > 0.3) this.turnRate = 2.6;   // MAYDAY: it spins as it falls
      vL *= Math.exp(-2.4 * dt);
      const acc = (vF - (this.lastVF ?? vF)) / Math.max(dt, 1e-3);
      pitchVis = clamp((vF / 42) * 0.16 + acc * 0.02, -0.22, 0.3);
      bankVis = clamp(this.turnRate * 0.22 * Math.min(1, Math.abs(vF) / 10) + vL * 0.02, -0.4, 0.4);
      V.rotor.rotation.y += this.spin * 40 * dt; V.tailRotor.rotation.x += this.spin * 70 * dt;
      if (this.spin > 0.4 && h < 16) {   // v13: rotor wash - dust or water spray blown out under it
        this.washT = (this.washT || 0) - dt;
        if (this.washT <= 0) {
          this.washT = g.quality === 'low' ? 0.07 : 0.035;
          const k = this.spin * (1 - h / 16), wet = W.waterAt(car.x, car.z) > W.groundAt(car.x, car.z) + 0.3;
          for (let n = 0; n < 3; n++) {
            const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 3, ox = Math.sin(a), oz = Math.cos(a), sp = 4 + 6 * k;
            const c = wet ? 0.93 : 0.58;
            (g.skids ? g.skids.smoke : g.fx.puffs).emit(car.x + ox * r, floor + 0.4, car.z + oz * r, ox * sp, wet ? 1.5 + Math.random() * 2 : 0.3 + Math.random() * 0.8, oz * sp, wet ? c - 0.02 : c + 0.1, wet ? c : c + 0.02, wet ? 1 : c - 0.08, 0.8 + Math.random() * 0.6, wet ? -6 : 0.15);
          }
        }
      }
      V.rotor.userData.disc.material.opacity = Math.max(0, this.spin - 0.5) * 0.3;
      g.audio.myHeli = this.spin * 0.8; g.audio.heli(0);
      g.audio.engineLevel(0, 0);   // (the rotor is the sound)
    } else {
      // Plane: on the ground it rolls and steers; from ~100 km/h UP lifts the nose (by ~130 km/h it lifts by itself).
      const air = h > 0.3;
      if (!air) {
        if (gas) vF = Math.min(52, vF + 6.5 * gas * dt);
        else if (back) vF = Math.max(0, vF - 9 * back * dt);
        else vF = Math.max(0, vF - 1.2 * dt);
        if (lost) vF = Math.max(0, vF - 10 * dt);
        this.turnRate = turn * clamp(vF / 6, 0, 1) * (vF > 20 ? 0.25 : 0.7);
        this.pitch = moveTowards(this.pitch || 0, (up && vF > 28) || vF > 36 ? 0.16 : 0, 0.5 * dt);
      } else {
        if (gas) vF = Math.min(62, vF + 5 * gas * dt);
        else if (back) vF = Math.max(15, vF - 5 * back * dt);
        this.pitch = moveTowards(this.pitch || 0, up ? 0.38 : down ? -0.42 : 0, 0.7 * dt);
        vF = clamp(vF - 9.8 * Math.sin(this.pitch) * 0.45 * dt, 0, 75);   // climbing costs speed, diving adds it
        this.turnRate = moveTowards(this.turnRate || 0, turn * 0.55, 1.6 * dt);
        if (lost) { this.pitch = moveTowards(this.pitch, -0.6, 0.8 * dt); this.turnRate = 0.9; }
      }
      const stall = air && vF < 24;
      this.vy = vF * Math.sin(this.pitch || 0) - (stall ? (24 - vF) * 0.9 : 0);
      if (car.y > 330 && this.vy > 0) this.vy = 0;
      if (stall && !lost) {
        this.pitch = moveTowards(this.pitch, -0.25, 0.5 * dt); this.stallT = (this.stallT || 0) + dt;
        if (this.stallT > 0.4 && g.time - (this.stallTold || -9) > 5) { this.stallTold = g.time; g.hud.showBig('STALL - SPEED UP!', '#ffb020', 1.4); }
      } else this.stallT = 0;
      vL *= Math.exp(-3 * dt);
      pitchVis = -(this.pitch || 0);
      bankVis = air ? clamp(this.turnRate * 0.9, -0.55, 0.55) : 0;
      V.prop.rotation.z += (6 + vF * 1.5 + (gas ? 25 : 0)) * dt;
      g.audio.engineLevel(clamp(vF / 55, 0, 1), gas ? 1 : 0.4);
      if (air && !lost && vF > 20) {   // PULL UP: the ground ahead comes up fast
        const ax = car.x + fx * vF * 2.5, az = car.z + fz * vF * 2.5;
        if (this.flyFloor(ax, az, car.y) > car.y - 6 && g.time - (this.pullT || -9) > 3) { this.pullT = g.time; g.hud.showBig('PULL UP!', '#ff4438', 1.2); g.audio.warnBeep(2, 0.8); }
      }
    }
    this.lastVF = vF;
    car.yaw -= (this.turnRate || 0) * dt;
    const nfx = Math.sin(car.yaw), nfz = Math.cos(car.yaw);
    this.vx = nfx * vF - nfz * vL; this.vz = nfz * vF + nfx * vL;
    const stick = !heli && h <= 0.3 && vF < 30;   // a plane rolling on the ground follows the ground
    car.x += this.vx * dt; car.z += this.vz * dt; car.y += this.vy * dt;
    car.speed = Math.abs(vF);
    const f2 = this.flyFloor(car.x, car.z, car.y);
    this.groundY = f2;
    if (stick && !car.sinking) { car.y = f2; this.vy = 0; }
    if (car.y - f2 < 1.2) this.collide(dt); else this.flyCollide();
    if (car.y <= f2 && !car.sinking) {   // touching down
      const impact = -this.vy, water = W.isDeepWater(car.x, car.z, car.y + 0.5) && W.waterAt(car.x, car.z) >= f2 - 0.05;
      car.y = f2;
      if (!car.sinking) {
        const hard = lost || impact > (heli ? 7 : 6.5) || (heli && Math.abs(vF) > 14) || (!heli && (Math.abs(car.mesh.rotation.z) > 0.38 || vF > 50 || (this.pitch || 0) < -0.15));
        if (water) this.ditch();
        else if (hard) { this.crashAircraft(); return; }
        else { if (impact > 3) { g.audio.thump(0.6, 70, 0.3); g.camera3p.shake(0.3); } this.vy = 0; if (!heli) this.pitch = Math.max(0, Math.min(this.pitch || 0, 0.16)); }
      }
    }
    if (!this.car) return;
    if (car.sinking) car.y = Math.max(car.sinkTo ?? -2.5, car.y - dt * 0.8);
    this.air = car.y - this.flyFloor(car.x, car.z, car.y) > 0.25 || this.mayday;
    car.syncMesh();
    car.mesh.rotation.x += (pitchVis - car.mesh.rotation.x) * Math.min(1, dt * 5);
    car.mesh.rotation.z += (bankVis - car.mesh.rotation.z) * Math.min(1, dt * 5);
    if (input.horn) g.audio.horn(1, true);
  }

  // Up in the air: only walls taller than it is high. At speed = MAYDAY, slowly = it bounces off.
  flyCollide() {
    const g = this.game, car = this.car, W = g.world, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    let px = 0, pz = 0;
    for (const [k, r] of [[0, car.type === 'heli' ? 1.4 : 1.2], [0.8, 0.6], [-0.8, 0.6]]) {
      const q = { x: car.x + fx * car.halfL * k, z: car.z + fz * car.halfL * k }, bx = q.x, bz = q.z;
      W.resolveCircle(q, r, car.y + 0.4, true);
      if (Math.abs(q.x - bx) + Math.abs(q.z - bz) > Math.abs(px) + Math.abs(pz)) { px = q.x - bx; pz = q.z - bz; }
    }
    if (Math.abs(px) + Math.abs(pz) < 0.001) return;
    car.x += px; car.z += pz;
    const sp = this.speed;
    if (sp > 12 && !this.mayday) {
      this.mayday = true; this.vx *= -0.2; this.vz *= -0.2;
      g.audio.crash(1); g.camera3p.shake(1); g.fx.explosion(car.x, car.y + 1.5, car.z, 0.5);
      g.hud.showBig('MAYDAY!', '#ff4438', 1.8); g.slowmo(0.8, 0.4);
    } else { this.vx *= -0.3; this.vz *= -0.3; if (sp > 3) { g.audio.crash(0.5); g.camera3p.shake(0.4); } }
  }

  // A crash: Vikram is thrown clear (badly hurt, but alive), the wreck blows up.
  crashAircraft() {
    const g = this.game, car = this.car, P = g.player, W = g.world;
    if (!car || car.exploded) return;
    const yaw = car.yaw, x = car.x, z = car.z;
    this.mayday = false;
    this.exit(true);
    let spot = null;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0, Math.PI * 0.75, -Math.PI * 0.75]) {
      const t = { x: x + Math.sin(yaw + a) * 10.5, z: z + Math.cos(yaw + a) * 10.5 };
      W.resolveCircle(t, 0.5);
      if (!W.isDeepWater(t.x, t.z, 999)) { spot = t; break; }
    }
    if (spot) { P.x = spot.x; P.z = spot.z; P.y = W.groundAt(P.x, P.z); }
    P.vx = P.vz = 0; P.vy = 0; P.speed = 0; P.rollT = 0.9; P.rollDir = 1;
    P.takeDamage(Math.max(0, Math.min(45, P.health - 12)), x, z);
    car.health = 0; car.wrecked = true;
    car.explode();
    car.spinLeft = 0;
    g.hud.showBig('CRASHED!', '#ff4438', 2.2);
    g.slowmo(1.2, 0.3); g.camera3p.shake(1);
  }

  // Into the sea (or the lake): it sinks, he swims to the shore.
  ditch() {
    const g = this.game, car = this.car, W = g.world;
    if (!car || car.sinking) return;
    const water = W.waterAt(car.x, car.z);
    car.sinking = true; car.sinkTo = water - 2.6; car.spinLeft = 0;
    this.mayday = false; this.vy = 0; this.vx *= 0.2; this.vz *= 0.2;
    g.hud.showBig('SPLASH!', '#6fd3ff', 2);
    g.fx.splash(car.x, water + 0.05, car.z);
    setTimeout(() => {
      if (this.car !== car) return;
      this.exit(true);
      const P = g.player, S = W.nearestShore(car.x, car.z);
      P.x = S.x; P.z = S.z; P.y = S.y; P.vy = 0;
    }, 900);
  }

  // Bonus cash for style: drifts and near misses.
  scoring(dt, vF, vL) {
    const g = this.game;
    if (!g.rewards) return;
    const slide = Math.abs(vL), sp = Math.abs(vF);
    g.audio.screech((this.skidK || 0) > 0.12 ? Math.min(1, 0.15 + this.skidK * 0.85) : 0);   // tyres squeal: slides, handbrake, hard braking, burnouts (v13)
    if (!this.air && slide > 2.4 && sp > 7 && !this.car.wrecked) {
      this.driftT += dt; this.driftIdle = 0;
      this.driftMult = Math.min(5, 1 + Math.floor(this.driftT / 1.5));
      this.driftPts += slide * sp * dt * 2 * this.driftMult;
      g.hud.setDrift(this.driftPts, this.driftMult);
    } else if (this.driftPts > 0) {
      this.driftIdle += dt;
      if (this.driftIdle > 0.45) this.bankDrift();
    }
  }

  bankDrift() {
    const g = this.game;
    if (this.driftPts > 60 && g.rewards) g.rewards.drift(this.driftPts);
    this.driftPts = 0; this.driftT = 0; this.driftIdle = 0;
    g.hud.setDrift(0);
  }

  // Walls, other cars, people.
  collide(dt) {
    const g = this.game, car = this.car;
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), rx = -fz, rz = fx;
    const r = car.halfW + 0.05;
    let pushX = 0, pushZ = 0;
    const sp = this.speed;
    for (const k of [-0.62, 0, 0.62]) {
      const c = { x: car.x + fx * car.halfL * k, z: car.z + fz * car.halfL * k };
      const bx = c.x, bz = c.z;
      g.world.resolveCircle(c, r, car.y, true);
      for (const o of g.cars) {
        if (o === car || o.inactive) continue;
        if (Math.abs(c.x - o.x) > 6 || Math.abs(c.z - o.z) > 6) continue;
        if (car.y - (this.groundY ?? 0) > 1.6) continue;   // flying over it
        const ox = c.x, oz = c.z;
        if (pushOutOfBox(c, r, o.x, o.z, o.yaw, o.halfL, o.halfW)) {
          // Shove the other car a little and stop it.
          const heavy = o.roadblock ? 0.15 : 0.35;
          o.x -= (c.x - ox) * heavy; o.z -= (c.z - oz) * heavy; o.syncMesh();
          if (o.isPolice && o.pursuing && o.speed > 5 && this.ramCooldown <= 0) {
            // Police ramming: a hard knock sideways.
            this.ramCooldown = 0.8;
            this.vx += Math.sin(o.yaw) * o.speed * 0.35; this.vz += Math.cos(o.yaw) * o.speed * 0.35;
            this.crash(Math.max(4.5, o.speed * 0.7));   // one accident (v10.9)
            g.audio.crash(0.7); g.camera3p.shake(0.7);
            o.speed *= 0.3;
          } else o.speed = 0;
          if (sp > 6) o.takeDamage(sp * 1.5, true, 'ram');
          this.nearOK = false;
          if (this.driftPts > 0) { this.driftPts = 0; this.driftT = 0; g.hud.setDrift(0); g.hud.popup('DRIFT LOST', 'bad'); }
        }
      }
      pushX += c.x - bx; pushZ += c.z - bz;
    }
    // Near misses: flash past another car at speed without touching it.
    if (sp > 15 && g.rewards && !this.air) {
      for (const o of g.cars) {
        if (o === car || o.inactive || o.parked || o.wrecked) continue;
        const dx = o.x - car.x, dz = o.z - car.z;
        if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
        const along = dx * fx + dz * fz, lat = Math.abs(dx * rx + dz * rz);
        const gap = lat - car.halfW - o.halfW;
        if (Math.abs(along) < car.halfL * 0.6 && gap > 0.05 && gap < 1.0 && g.time - (o.nearT || -9) > 3) {
          o.nearT = g.time;
          g.rewards.nearMiss();
        }
      }
    }
    const pl = Math.hypot(pushX, pushZ);
    if (pl > 0.0001) {
      car.x += pushX / 3; car.z += pushZ / 3;
      const nx = pushX / pl, nz = pushZ / pl;
      const vn = this.vx * nx + this.vz * nz;
      if (vn < 0) {
        // Bounce a little, lose speed, take damage on hard hits.
        this.vx -= 1.25 * vn * nx; this.vz -= 1.25 * vn * nz;
        this.vx *= 0.82; this.vz *= 0.82;
        if (-vn > 4 && this.crashCooldown <= 0) {
          this.crash(-vn);   // one accident: a small bite, not a third of the car (v10.9)
          g.audio.crash(Math.min(1, -vn / 15));
          g.camera3p.shake(Math.min(1, -vn / 12));
          this.crashCooldown = 0.4;
          if (this.driftPts > 0) { this.driftPts = 0; this.driftT = 0; g.hud.setDrift(0); g.hud.popup('DRIFT LOST', 'bad'); }
        }
      }
    }
    // People in the way: they dive aside if they can; at speed, they get hit.
    if (car.y - (this.groundY ?? 0) > 1.4) return;
    for (const h of g.humans()) {
      if (h.dead || h.isRavi) continue;
      if (Math.abs(h.x - car.x) > car.halfL + 12 || Math.abs(h.z - car.z) > car.halfL + 12) continue;
      const along = (h.x - car.x) * fx + (h.z - car.z) * fz;
      const lat = Math.abs((h.x - car.x) * -fz + (h.z - car.z) * fx);
      if (lat < car.halfW + 0.3 && Math.abs(along) < car.halfL + 0.3) {
        if (sp > 4) {
          h.takeDamage(sp * 6, true, car.x, car.z);
          if (h.dead) g.dispatch.crime(h.isOfficer && !h.gang ? 'kill_cop' : 'run_over', h.x, h.z);
          this.vx *= 0.9; this.vz *= 0.9;
        } else {
          pushOutOfBox(h, 0.3, car.x, car.z, car.yaw, car.halfL, car.halfW);
        }
      } else if (along > 0 && along < 10 && lat < 2.5 && sp > 5 && h.panicFrom) h.panicFrom(car.x, car.z);
    }
  }
}

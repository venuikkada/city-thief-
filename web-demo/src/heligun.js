// v13.1 helicopter guns.
//  PILOT : FIRE while flying = the front gun. Turn the helicopter to aim left / right, look up / down to aim lower or
//          higher; the crosshair shows where the bullets go (a little aim help pulls onto a target near the cross).
//  GUNNER: Ravi, his crew friend, rides along. GUNNER hands him the controls - he holds the helicopter steady in a
//          slow circle - and Vikram aims the side gun anywhere with the camera (the cross in the middle).
//  Police helicopters can be shot down (and from the ground too): smoke, then a spin, a fall and a blast.
//  People, cars and boats on the ground can be hit from the air. His own helicopter shows its health (the
//  vehicle bar) and smokes when badly hit. The flying controls do not change while shooting.
import * as THREE from 'three';
import { castShot } from './weapons.js';
import { clamp } from './util.js';

const RATE = 0.09, RANGE = 190;
const DMG = { human: 18, car: 10, object: 12 };
const _d = new THREE.Vector3(), _m = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Vector3();

export class HeliGuns {
  constructor(game) {
    this.game = game; this.mode = 'pilot'; this.cool = 0; this.firing = false; this.shots = 0; this.hits = 0; this.smokeT = 0;
    this.falling = [];   // shot-down helicopters on their way to the ground
    const hud = document.getElementById('hud');
    this.cross = document.createElement('div'); this.cross.id = 'heli-cross'; this.cross.className = 'hidden';
    this.btn = document.createElement('button'); this.btn.id = 'btn-gunner'; this.btn.className = 'hud-btn round car-only hidden';
    this.btn.setAttribute('aria-label', 'Gunner seat'); this.btn.dataset.label = 'GUNNER';
    this.btn.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke="currentColor" stroke-width="2.2"/></svg><span>GUNNER</span>';
    if (hud) hud.append(this.cross, this.btn);
    this.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(); });
    this.btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  }

  label(t) { this.btn.querySelector('span').textContent = t; this.btn.dataset.label = t; }

  heli() { const P = this.game.player, c = this.game.driving.car; return P.inCar && c && c.type === 'heli' ? c : null; }

  toggle() {
    const g = this.game;
    if (!this.heli()) return;
    this.mode = this.mode === 'pilot' ? 'gunner' : 'pilot';
    this.label(this.mode === 'gunner' ? 'PILOT' : 'GUNNER');
    g.hud.toast(this.mode === 'gunner' ? 'Ravi flies now - you are on the side gun. Aim anywhere and FIRE!' : 'You fly again - FIRE = front gun', 2.6);
  }

  // Every frame (also on foot: falling helicopters finish their fall).
  update(dt, input) {
    const g = this.game, car = this.heli();
    for (const h of [...this.falling]) h.update(dt);
    const on = !!car && g.mode === 'play';
    if (this.btn.classList.contains('hidden') === on) this.btn.classList.toggle('hidden', !on);
    if (!on) {
      if (this.mode !== 'pilot') { this.mode = 'pilot'; this.label('GUNNER'); }
      if (!this.cross.classList.contains('hidden')) this.cross.classList.add('hidden');
      this.firing = false;
      return;
    }
    this.smoke(car, dt);
    this.firing = !!(input && input.fire) && !car.wrecked;
    this.aim(car);
    this.place();
    this.cool -= dt;
    if (this.firing && this.cool <= 0) { this.cool = RATE; this.fire(car); }
  }

  // Where the gun points: muzzle _m, direction _d, the point it hits _p (kind / target in this.hit).
  aim(car) {
    const g = this.game, cam = g.camera, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), y = car.y || 0;
    cam.getWorldDirection(_c);
    if (this.mode === 'pilot') {
      _m.set(car.x + fx * 3.1, y + 0.75, car.z + fz * 3.1);
      const p = clamp(Math.asin(clamp(_c.y, -1, 1)) + 0.06, -0.95, 0.3);   // up / down follows the camera
      _d.set(fx * Math.cos(p), Math.sin(p), fz * Math.cos(p));
      this.assist(car);
    } else {
      // Side door (his side); the bullets go where the middle of the screen points.
      _m.set(car.x - fz * 1.45 + fx * 0.6, y + 1.2, car.z + fx * 1.45 + fz * 0.6);
      const r = this.cast(cam.position, _c, 260, car);
      _q.copy(r.point).sub(_m);
      if (_q.dot(_c) < 0 || _q.lengthSq() < 4) _q.copy(_c);   // (behind the gun: just fire along the view)
      _d.copy(_q).normalize();
    }
    this.hit = this.cast(_m, _d, RANGE, car);
    _p.copy(this.hit.point);
  }

  // Aim help (pilot): a target within ~14 deg of the gun line pulls the gun onto it (he can only aim by turning).
  assist(car) {
    const g = this.game;
    let best = null, bd = 0.03;   // (1 - cos: about 14 deg)
    const look = (x, y, z) => {
      _q.set(x - _m.x, y - _m.y, z - _m.z);
      const L = _q.length(); if (L < 4 || L > RANGE) return;
      const off = 1 - _q.dot(_d) / L;
      if (off < bd) { bd = off; best = [x, y, z]; }
    };
    for (const h of g.humans()) if (!h.dead && h !== g.player && (h.hostile || h.isPolice || h.gang)) look(h.x, (h.groundY || 0) + 1.1, h.z);
    for (const c of g.cars) if (c !== car && !c.exploded && (c.isPolice || c.hostile || c.pursuing)) look(c.x, (c.y || 0) + 0.9, c.z);
    for (const h of g.airTargets || []) if (!h.down) look(h.x, h.y + 1.6, h.z);
    if (best) _d.set(best[0] - _m.x, best[1] - _m.y, best[2] - _m.z).normalize();
  }

  cast(o, d, range, car) {
    return castShot(this.game, o, d, range, car, 0.5);
  }

  // The cross on the screen: pilot = where the front gun hits; gunner = the middle of the screen.
  place() {
    const g = this.game, e = this.cross;
    let x = 50, y = 50, show = true;
    if (this.mode === 'pilot') {
      const cam = g.camera; cam.getWorldDirection(_c);
      show = _q.copy(_p).sub(cam.position).dot(_c) > 0.5;   // in front of the camera (also past its far plane)
      _q.copy(_p).project(cam);
      show = show && Math.abs(_q.x) < 1.05 && Math.abs(_q.y) < 1.05;
      x = (_q.x * 0.5 + 0.5) * 100; y = (0.5 - _q.y * 0.5) * 100;
    }
    if (e.classList.contains('hidden') === show) e.classList.toggle('hidden', !show);
    const on = this.hit && (this.hit.kind === 'human' || this.hit.kind === 'car' || this.hit.kind === 'object');
    if (this.onT !== on) { this.onT = on; e.classList.toggle('on', !!on); }
    const k = x.toFixed(1) + ',' + y.toFixed(1);
    if (k !== this.crossAt) { this.crossAt = k; e.style.left = x.toFixed(1) + '%'; e.style.top = y.toFixed(1) + '%'; }
  }

  fire(car) {
    const g = this.game, hit = this.hit;
    this.shots++;
    g.fx.muzzle(_m, 1.25);
    g.fx.tracer(_m, hit.point, 1);
    g.audio.gunshot('smg', 0.85);
    g.camera3p.shake(0.06);
    if (hit.kind === 'human') {
      const t = hit.target, alive = !t.dead;
      t.takeDamage(DMG.human * (hit.head ? 2 : 1), true, car.x, car.z);
      g.fx.hitPerson(hit.point); g.hud.hitMarker(t.dead, hit.head);
      if (alive && t.dead) { g.hud.killFeed(t, 'HELI GUN', hit.head); if (g.rewards) g.rewards.kill(t, hit.head); }
      this.hits++;
    } else if (hit.kind === 'car') {
      hit.target.takeDamage(DMG.car, true);
      g.fx.impact(hit.point, _q.copy(_d).negate(), true); g.audio.ping();
      this.hits++;
    } else if (hit.kind === 'object') {
      hit.target.takeDamage(DMG.object, true);
      g.fx.impact(hit.point, _q.copy(_d).negate(), true); g.hud.hitMarker(hit.target.dead || hit.target.down);
      this.hits++;
    } else if (hit.t < RANGE) {
      g.fx.impact(hit.point, hit.normal || _q.copy(_d).negate(), false);
    }
    g.noise(car.x, car.z, 60);
  }

  // His helicopter badly hit: black smoke from the engine (thicker as it gets worse).
  smoke(car, dt) {
    const h = car.health ?? 100;
    if (h >= 40 || car.exploded) return;
    this.smokeT -= dt;
    if (this.smokeT > 0) return;
    this.smokeT = h < 20 ? 0.05 : 0.1;
    const g = this.game, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const P = g.skids ? g.skids.smoke : g.fx.puffs;
    const c = h < 20 ? 0.12 : 0.25;
    P.emit(car.x - fx * 1.6, (car.y || 0) + 2.4, car.z - fz * 1.6, (Math.random() - 0.5) * 1.2, 1.6 + Math.random(), (Math.random() - 0.5) * 1.2, c, c, c, 1.6, 1.2);
  }
}

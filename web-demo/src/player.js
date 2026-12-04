// Vikram: movement on foot, health, guns (like PUBG: fists, 2 main guns + a pistol, sights and scopes),
// aiming down the sight, reload, cars, pick-ups.
// Plus the third-person camera (on foot, aiming, and a chase camera behind cars).
//
// Aiming help for touch screens (can be turned off in Settings):
// - the camera slows down and gently follows a police officer under the crosshair,
// - pressing AIM snaps onto the nearest officer close to the crosshair,
// - bullets bend a tiny bit onto an officer you are almost on.
import * as THREE from 'three';
import { clamp, lerp, moveTowards, rotateTowards, yawOf, DEG, pushOutOfBox, angleDiff } from './util.js';
import { CharacterRig, strafeYaw, twistTo } from './characters.js';
import { WEAPONS, WEAPON_ORDER, SIGHTS, SIGHT_ORDER, makeGunRig, setGunSight, castShot } from './weapons.js';
import { placeGun } from './police.js';
import { FOOT_TOP } from './world.js';
import { chapterOf, BOSS_IDS } from './hard11.js';

const _dir = new THREE.Vector3(), _aim = new THREE.Vector3(), _muz = new THREE.Vector3(), _hp = new THREE.Vector3(), _hd = new THREE.Vector3(), _to = new THREE.Vector3();
const _bp = new THREE.Vector3(), _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3(), _bm = new THREE.Matrix4();
const _vmOff = new THREE.Vector3(), _tip = new THREE.Vector3(), _qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const _qKick = new THREE.Quaternion(), _xAxis = new THREE.Vector3(1, 0, 0);

const TOUGH = 0.65;        // all damage to Vikram x0.65 (v9.3: he lasts longer in a fight)
const PUNCH_DAMAGE = 50;
const GRACE_FLOOR = 12;    // health he keeps against the police in the 2-minute grace
// v13.1 fight health: from full health Vikram lasts about 2 minutes in a normal gunfight (3-5 enemies), armour adds about
// a minute, and later chapters / bosses hit harder but can never take him down in under 60 s. Every hit still shows and
// hurts, but health can only fall so fast: a little at once ('bank' seconds of fight), then a steady rate. After 6 s
// with no fighting (no hits, no shots) health refills to 100% in about 20 s.
const FIGHT = { time: 120, armorTime: 60, bank: 8, maxMul: 1.7, quiet: 6, refill: 20 };
const FIGHT_SRC = { police: 1, gang: 1, enemy: 1, blast: 1, heli: 1 };

// v11.2: how far along the line (x, z) + t (fx, fz) the box R (x0, z0, x1, z1) starts (1 if it is not on the line).
function rayIn(x, z, fx, fz, R) {
  let t0 = 0, t1 = 99;
  for (const [o, d, lo, hi] of [[x, fx, R.x0, R.x1], [z, fz, R.z0, R.z1]]) {
    if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return 1; continue; }
    let a = (lo - o) / d, b = (hi - o) / d;
    if (a > b) { const t = a; a = b; b = t; }
    t0 = Math.max(t0, a); t1 = Math.min(t1, b);
  }
  return t0 <= t1 ? t0 : 1;
}

export class Player {
  constructor(game, x, z, yaw) {
    this.game = game;
    this.spawn = { x, z, yaw };
    this.x = x; this.z = z; this.y = game.world.groundAt(x, z); this.yaw = yaw;
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.radius = 0.35; this.rLong = 0.35; this.rLat = 0.35;
    this.grounded = true; this.crouching = false; this.sprinting = false; this.aiming = false;
    this.controlsEnabled = true;
    this.inCar = false; this.dead = false;
    this.health = 100; this.armor = 0; this.lastHurt = -99;
    this.punchCd = 0; this.punchT = 0; this.punchAt = null;   // hand fight (FIGHT button)
    this.dive = null; this.rollT = 0; this.rollDir = 1; this.bombs = 6; this.throwT = 0; this.throwCd = 0;   // crazy moves (v9.5)
    this.climbWall = null; this.leapTo = null; this.jumpHint = null; this.hintT = 0; this.roofT = 0;   // v11 PUBG-style: climb buildings, leap roof to roof
    this.lastGrounded = 0; this.lastJumpPress = -99;
    // Real-life speeds (m/s), like GTA: walk, jog (full push), sprint (push past the ring / sprint lock / Shift).
    this.walkSpeed = 1.55; this.jogSpeed = 3.4; this.sprintSpeed = 5.9; this.crouchSpeed = 1.3; this.aimSpeed = 1.9; this.hipSpeed = 2.6;
    this.speed = 0;   // forward speed along the way he faces

    this.rig = new CharacterRig('vikram', { castShadow: game.shadows });
    this.mesh = this.rig.root;
    game.scene.add(this.mesh);
    this.crouchBlend = 0;

    // Guns like PUBG: slots 1 + 2 = main guns, slot 3 = pistol. He starts with bare FISTS (his pistol in
    // the holster) and runs faster with empty hands; guns are picked up from the ground or from fallen
    // enemies. Tap a slot to take that gun out, tap the gun in your hands to put it away.
    this.slots = { 1: null, 2: null, 3: 'pistol' };
    this._weapon = 'fists'; this.lastGun = 'pistol';
    this.sights = new Set(['iron']);   // red dots / scopes he picked up (any gun they fit can use them)
    this.sightOf = {};                 // the sight on each gun
    this.bloom = 0; this.spreadNow = 0.01; this.scopeHide = false; this.fp = false; this.vmKick = 0;
    this.ammo = {};
    for (const id of [...WEAPON_ORDER, 'fists']) this.ammo[id] = { mag: 0, reserve: 0 };
    this.ammo.pistol = { mag: 12, reserve: 96 };   // v13.1: more bullets (was 48)
    this.maxHealth = 100; this.armor = 0;
    this.cooldown = 0; this.reloadT = 0; this.lastShot = -99;
    this.guns = {};
    for (const id of WEAPON_ORDER) { const m = makeGunRig(id); m.visible = false; game.scene.add(m); this.guns[id] = m; }
    this.gunMesh = this.guns.pistol;
    this.sync();
  }

  get weaponDef() { return WEAPONS[this._weapon] || WEAPONS.fists; }
  // The gun in the hands ('fists' = nothing). Setting a gun he does not have yet puts it in a slot first.
  get weapon() { return this._weapon; }
  set weapon(id) {
    if (!WEAPONS[id]) id = 'fists';
    if (id !== 'fists' && !this.slotOf(id)) { const old = this.putInSlot(id); if (old) this.dropGun(old); }
    this._weapon = id;
    if (id !== 'fists') this.lastGun = id;
  }
  get armed() { return this._weapon !== 'fists'; }
  // The guns he carries (slot 1, slot 2, slot 3).
  get owned() { return [this.slots[1], this.slots[2], this.slots[3]].filter(Boolean); }
  slotOf(id) { for (const n of [1, 2, 3]) if (this.slots[n] === id) return n; return 0; }
  // Magazine size (the BIG MAGAZINES upgrade from the shop adds 50%).
  magSize(id = this.weapon) { const r = this.game.rewards; return Math.round(WEAPONS[id].mag * (r && r.has('mags') ? 1.5 : 1)); }

  // A gun goes into a free slot (main guns: 1 or 2, pistols: 3). Both full: it takes the place of the
  // main gun in his hands (or slot 1). Gives back the gun it pushed out (or null).
  putInSlot(id) {
    const w = WEAPONS[id];
    const n = w.kind === 'side' ? 3 : !this.slots[1] ? 1 : !this.slots[2] ? 2 : (this.slotOf(this._weapon) === 2 ? 2 : 1);
    const old = this.slots[n];
    this.slots[n] = id;
    if (w.sight !== 'iron') this.sights.add(w.sight);   // a scoped gun brings its scope
    if (!this.sightOf[id] || !this.sightChoices(id).includes(this.sightOf[id])) this.sightOf[id] = w.sight;
    return old && old !== id ? old : null;
  }

  // Missions and the shop hand over a gun (with bullets). It goes in a slot; it is not drawn.
  giveWeapon(id, ammo) {
    if (!this.slotOf(id)) { const old = this.putInSlot(id); if (old) this.dropGun(old); }
    const a = this.ammo[id];
    a.reserve += ammo;
    // A new gun comes loaded.
    const take = Math.min(this.magSize(id) - a.mag, a.reserve);
    a.mag += take; a.reserve -= take;
  }

  // PICK UP a gun from the ground (like PUBG): into a free slot, or it swaps with the gun in his hands
  // (that one drops where he stands). A gun he already has: he just takes its bullets.
  pickGun(id, ammo) {
    const g = this.game, w = WEAPONS[id], a = this.ammo[id];
    const bullets = ammo ? ammo.mag + ammo.reserve : this.magSize(id) + w.mag * 4;
    if (this.slotOf(id)) { a.reserve += bullets; g.hud.popup(`+${bullets} ${w.name} BULLETS`, 'bonus'); return; }
    const inHand = this._weapon, hadMain = !!(this.slots[1] || this.slots[2]);
    const old = this.putInSlot(id);
    if (old) this.dropGun(old);
    a.mag = ammo ? ammo.mag : this.magSize(id); a.reserve = ammo ? ammo.reserve : w.mag * 4;   // v13.1: 4 spare magazines (was 2)
    // His first main gun (or the gun that just left his hands) comes straight into his hands.
    if (old === inHand || (w.kind === 'main' && !hadMain && inHand === 'fists')) this.draw(id, true);
    const n = this.slotOf(id), sid = this.sightOf[id];
    g.hud.showBig(w.name, '#ffc531', 1.4);
    g.hud.toast(this._weapon === id ? `${w.name} in your hands${sid !== 'iron' ? ' (' + SIGHTS[sid].name + ')' : ''} - tap its slot to put it away` : `${w.name} is in SLOT ${n} - tap it to use`);
  }

  // The gun leaves his slots and falls on the ground next to him (with its bullets).
  dropGun(id) {
    const g = this.game, a = this.ammo[id], n = this.slotOf(id);
    if (n) this.slots[n] = null;
    const r = this.yaw + 2.3;
    if (g.loot) g.loot.drop(id, this.x + Math.sin(r) * 0.9, this.z + Math.cos(r) * 0.9, { mag: a.mag, reserve: a.reserve });
    this.ammo[id] = { mag: 0, reserve: 0 };
    if (this._weapon === id) this._weapon = 'fists';
  }

  // Take a gun out (or 'fists' = put the gun away). 0.35 s to bring a gun up.
  draw(id, quiet = false) {
    if (id === this._weapon) return;
    this.weapon = id;
    this.reloadT = 0; this.cooldown = id === 'fists' ? 0.1 : 0.35; this.bloom = 0;
    if (id === 'fists') this.aiming = false;
    if (!quiet) this.game.audio.equip();
  }
  holster() {
    if (!this.armed) return;
    this.draw('fists');
    if (!this.game.holsterTipDone) { this.game.holsterTipDone = true; this.game.hud.toast('Gun away - empty hands, he runs faster. FIRE = punch.'); }
  }

  // Tap a slot: take that gun out. Tap the gun already in his hands: put it away (empty hands = faster).
  selectSlot(n) {
    const id = this.slots[n];
    if (!id) { this.game.hud.toast(n === 3 ? 'No pistol - pick one up' : 'Empty slot - pick up a gun (look for the yellow light on the ground)'); return; }
    if (id === this._weapon) { if (!this.inCar) this.holster(); return; }
    this.draw(id);
  }
  // Q / mouse wheel: the next gun (slot 1 -> 2 -> 3 -> empty hands). In a car: guns only.
  switchWeapon() {
    const order = [this.slots[1], this.slots[2], this.slots[3]].filter(Boolean);
    if (!this.inCar) order.push('fists');
    if (!order.length) return;
    const i = order.indexOf(this._weapon);
    this.draw(order[(i + 1) % order.length]);
  }
  // The best gun to grab in a hurry (AIM with empty hands, shooting from a car).
  bestGun(forCar = false) {
    const list = forCar ? [this.slots[3], this.lastGun, this.slots[1], this.slots[2]] : [this.lastGun, this.slots[1], this.slots[2], this.slots[3]];
    return list.find((id) => id && id !== 'fists' && this.slotOf(id)) || null;
  }

  // ---- Sights (iron sight / red dot / 2X / 4X / 8X scope) ----
  get sightId() { return this.armed ? this.sightOf[this._weapon] || WEAPONS[this._weapon].sight : 'iron'; }
  get sight() { return SIGHTS[this.sightId]; }
  // The sights this gun can use now (the ones he has and that fit it).
  sightChoices(id = this._weapon) { return (WEAPONS[id].takes || []).filter((s) => s === 'iron' || this.sights.has(s)); }
  // SIGHT button (PC: V): the next sight that fits the gun in his hands.
  cycleSight() {
    if (!this.armed) return;
    const list = this.sightChoices();
    if (list.length < 2) { this.game.hud.toast('No other sight for this gun - pick up a red dot or a scope'); return; }
    this.sightOf[this._weapon] = list[(list.indexOf(this.sightId) + 1) % list.length];
    this.game.audio.equip();
    this.game.hud.popup(this.sight.name, 'bonus');
  }
  // A red dot / scope picked up: it goes on the gun in his hands if it fits and zooms more (or another gun).
  addSight(sid) {
    this.sights.add(sid);
    const z = (s) => SIGHT_ORDER.indexOf(s || 'iron');
    const better = (id) => id && WEAPONS[id].takes.includes(sid) && z(sid) > z(this.sightOf[id]);
    const on = this.armed && better(this._weapon) ? this._weapon : [this.slots[1], this.slots[2], this.slots[3]].find(better);
    if (on) this.sightOf[on] = sid;
    return on || null;
  }

  reload(instant = false) {
    if (!this.armed) return;
    const a = this.ammo[this.weapon], w = this.weaponDef;
    if (a.mag >= this.magSize() || a.reserve <= 0 || this.reloadT > 0) return;
    if (instant) { this.finishReload(); return; }
    this.reloadT = this.reloadTotal = w.reload * (this.game.rewards && this.game.rewards.rank >= 3 ? 0.75 : 1);
    this.game.audio.reload(this.reloadT, this._weapon);
  }

  finishReload() {
    const a = this.ammo[this.weapon];
    const take = Math.min(this.magSize() - a.mag, a.reserve);
    a.mag += take; a.reserve -= take;
  }

  // Guns tick (cool-down, reload) - also while driving.
  tickGuns(dt) {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) { this.reloadT = 0; this.finishReload(); } }
  }

  respawn() {
    this.x = this.spawn.x; this.z = this.spawn.z; this.yaw = this.spawn.yaw;
    this.y = this.game.world.groundAt(this.x, this.z);
    this.vx = this.vz = this.vy = 0; this.speed = 0;
    this.crouching = false; this.aiming = false; this.dead = false;
    this.climbWall = null; this.leapTo = null; this.mesh.rotation.x = 0;   // (v11.2: no climb or leap carries on after a move)
    this.health = this.maxHealth; this.controlsEnabled = true;
    if (this.rig.dead) {   // fresh body after dying
      this.mesh.removeFromParent(); this.seated = false;
      this.rig.dispose();
      this.rig = new CharacterRig(this.outfit || 'vikram', { castShadow: this.game.shadows });
      this.mesh = this.rig.root;
      this.game.scene.add(this.mesh);
    }
    this.mesh.visible = true;
    this.game.camera3p.snapBehind();
  }

  // Change clothes (disguise missions): another body model, same Vikram. null = his own clothes.
  setOutfit(id) {
    const g = this.game;
    this.outfit = id || null;
    const vis = this.mesh.visible;
    this.mesh.removeFromParent();
    this.rig.dispose();
    this.rig = new CharacterRig(id || 'vikram', { castShadow: g.shadows });
    this.mesh = this.rig.root;
    this.mesh.visible = vis;
    if (this.inCar && this.seated) g.driving.seatPlayer(); else g.scene.add(this.mesh);   // (v11.6: on his seat)
    this.sync();
  }

  takeDamage(amount, fromX, fromZ, src) {
    if (this.dead || this.game.godMode) return;
    amount *= TOUGH;                   // Vikram is tough: he does not go down after a few hits
    const m0 = this.game.mission; if (m0 && m0.easy) amount *= 0.6;   // v10.6: missions 1-5 are easy - he takes 40% less damage
    if (this.dive && !this.dive.land) amount *= 0.25;   // hard to hit in the middle of a dive
    if (this.inCar) amount *= 0.45;   // the car body protects you a bit
    if (FIGHT_SRC[src]) amount = this.governHit(amount, src === 'blast');
    else if (this.armor > 0) { const a = Math.min(this.armor, amount * 0.7); this.armor -= a; amount -= a; }
    // v9.7: the first 2 minutes of a police chase, police bullets cannot finish him - time to fight back.
    const D = this.game.dispatch;
    if (src === 'police' && D && D.graceLeft > 0 && this.health - amount < GRACE_FLOOR) {
      amount = Math.max(0, this.health - GRACE_FLOOR);
      if (!this.graceTipT || this.game.time - this.graceTipT > 20) { this.graceTipT = this.game.time; this.game.hud.toast(`The police can't finish you for ${Math.ceil(D.graceLeft)}s - fight back, take them all down!`); }
    }
    this.health -= amount;
    this.lastHurt = this.lastFight = this.game.time;
    this.game.hud.hurt(fromX, fromZ, amount);
    this.game.audio.hurt();
    if (amount > 1) this.game.vibrate(amount > 20 ? 70 : 28, amount > 20 ? 0.8 : 0.35);   // v13: a buzz when hit
    if (!this.inCar && this.rig.hit) this.rig.hit(fromX, fromZ, amount);   // v13: flinch
    if (this.health <= 0) this.die(fromX, fromZ);
  }

  // v13.1: how much of a gunfight hit really comes off (see FIGHT). Armour takes the hits first and lasts about a minute.
  governHit(amount, blast) {
    const now = this.game.time;
    this.fightBank = Math.min(FIGHT.bank, (this.fightBank ?? FIGHT.bank) + Math.max(0, now - (this.fightBankT ?? now)));
    this.fightBankT = now;
    const mul = this.fightMul(), floor = blast ? -16 : 0;   // (a blast may take a bigger bite - then the next hits glance off for a while)
    const room = () => Math.max(0, this.fightBank - floor);
    if (this.armor > 0) {
      const r = (100 / FIGHT.armorTime) * mul, a = Math.min(this.armor, amount, room() * r);
      this.armor -= a; this.fightBank -= a / r;
      if (this.armor > 0.05) return 0;
      this.armor = 0; amount -= a;
    }
    const r = (100 / FIGHT.time) * mul, h = Math.min(Math.max(0, amount), room() * r);
    this.fightBank -= h / r;
    return h;
  }
  // Later chapters and bosses hit harder (x1 .. x1.7: 2 minutes down to never under 60 s).
  fightMul() {
    const m = this.game.mission, id = m && m.def && m.def.id;
    if (!id || m.done) return 1;
    return Math.min(FIGHT.maxMul, 1 + (chapterOf(id) - 1) * 0.08 + (BOSS_IDS.includes(id) ? 0.12 : 0));
  }

  die(fromX = this.x, fromZ = this.z - 1) {
    if (this.dead) return;
    this.health = 0; this.dead = true; this.controlsEnabled = false;
    if (this.inCar) this.game.driving.exit();
    this.rig.die(this.x - fromX, this.z - fromZ);
    this.gunMesh.visible = false;
    this.game.onPlayerDied();
  }

  update(dt, input, camYaw) {
    const g = this.game, t = g.time;
    if (this.inCar) {
      const c = g.driving.car;
      this.x = c.x; this.z = c.z; this.y = c.y || 0; this.yaw = c.yaw;
      this.tickGuns(dt);
      this.spreadNow = this.weaponDef.spread * 1.6 + this.bloom;
      this.bloom = Math.max(0, this.bloom - dt * (0.03 + this.bloom * 4));
      const heliGun = this.game.heliGuns && this.game.driving.car && this.game.driving.car.type === 'heli';   // v13.1: the heli's own guns (heligun.js)
      if (this.controlsEnabled && !heliGun && (this.weaponDef.auto ? input.fire : input.firePressed)) this.driveBy();
      if (this.controlsEnabled && input.switchPressed) this.switchWeapon();
      if (this.controlsEnabled && input.slot1Pressed) this.selectSlot(1);
      if (this.controlsEnabled && input.slot2Pressed) this.selectSlot(2);
      if (this.controlsEnabled && input.slot3Pressed) this.selectSlot(3);
      if (this.seated) { this.rig.setMotion(0); this.rig.update(dt, 0); }   // v11.6: sitting in an open vehicle
      this.regen(dt);
      return;
    }
    if (this.dead) { this.rig.update(dt, 0); return; }
    if (this.climbWall) { this.updateWallClimb(dt); return; }   // v11: climbing a building wall
    if (this.punchCd > 0) this.punchCd -= dt;
    if (this.punchT > 0) this.punchT -= dt;
    if (this.kickT > 0) this.kickT -= dt;
    if (this.throwT > 0) this.throwT -= dt;
    if (this.throwCd > 0) this.throwCd -= dt;

    const on = this.controlsEnabled;
    const move = on ? input.move : { x: 0, y: 0 };
    const strength = Math.min(1, Math.hypot(move.x, move.y));

    // AIM = look down the sight. With empty hands it takes his last gun out first.
    const wantAim = on && input.aimPressed ? !this.aiming : on && input.mouseAimChanged ? input.mouseAim : null;
    if (wantAim !== null) {
      if (wantAim && !this.armed) {
        const id = this.bestGun();
        if (id) this.draw(id); else g.hud.toast('No gun! Pick one up (yellow light on the ground) or take one from a fallen enemy');
      }
      this.aiming = wantAim && this.armed;
      if (this.aiming) g.camera3p.snapToTarget();
      if (this.aiming && !g.diveTipDone && g.mode === 'play') { g.diveTipDone = true; g.hud.toast('TIP: while aiming, press JUMP = slow-motion dive!'); }
    }
    if (on && input.slot1Pressed) this.selectSlot(1);
    if (on && input.slot2Pressed) this.selectSlot(2);
    if (on && input.slot3Pressed) this.selectSlot(3);
    if (on && input.holsterPressed) this.holster();
    if (on && input.sightPressed) this.cycleSight();
    if (on && input.crouchPressed) this.crouching = !this.crouching;
    if (on && input.reloadPressed) this.reload();
    if (on && input.switchPressed) this.switchWeapon();
    if ((this.aiming || input.fire) && g.controls.sprintLock) g.controls.cancelSprintLock();

    const wantSprint = on && input.sprint && strength > 0.5 && !this.aiming && !input.fire;
    if (wantSprint && this.crouching) this.crouching = false;
    this.sprinting = wantSprint;

    // Camera-relative direction. Forward = (sin, cos), right = (-cos, sin).
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = -fz, rz = fx;
    let wx = fx * move.y + rx * move.x, wz = fz * move.y + rz * move.x;
    const wl = Math.hypot(wx, wz);
    if (wl > 0.001) { wx /= wl; wz /= wl; }

    const firingStance = this.aiming || t - this.lastShot < 0.8;
    const strafe = firingStance || input.fire;
    const air = this.grounded ? 1 : 0.3;
    if (this.dive || this.rollT > 0) {
      // In the air (dive) he flies on; on the ground (landing, bail-out roll) he slides to a stop.
      const k = this.dive && !this.dive.land ? 1 - 0.15 * dt : Math.max(0, 1 - 5 * dt);
      this.vx *= k; this.vz *= k; this.speed = Math.hypot(this.vx, this.vz);
    } else if (strafe) {
      // Combat walk: step any way (camera-relative); the chest stays on the crosshair.
      const max = (this.crouching ? this.crouchSpeed : this.aiming ? this.aimSpeed : this.hipSpeed) * Math.min(1.05, this.weaponDef.move || 1);
      const k = Math.min(1, strength * 1.25);
      const tvx = wx * max * k, tvz = wz * max * k;
      const up = tvx * tvx + tvz * tvz > this.vx * this.vx + this.vz * this.vz;
      const rate = (up ? 9 : 12) * air;
      const dvx = tvx - this.vx, dvz = tvz - this.vz, dl = Math.hypot(dvx, dvz);
      if (dl <= rate * dt) { this.vx = tvx; this.vz = tvz; }
      else { this.vx += (dvx / dl) * rate * dt; this.vz += (dvz / dl) * rate * dt; }
      this.speed = Math.hypot(this.vx, this.vz);
    } else {
      // GTA-style: he turns towards the stick and moves the way he faces, with weight:
      // he speeds up and slows down over a moment, slows in sharp turns, and skids round for a U-turn.
      let want = 0;
      if (strength > 0.12) {
        // Empty hands = faster (x1.18); a heavy sniper slows him a little (PUBG).
        const mv = this.weaponDef.move || 1;
        want = this.crouching ? this.crouchSpeed : this.sprinting ? this.sprintSpeed * mv
          : strength < 0.62 ? this.walkSpeed * Math.max(0.55, strength / 0.62) * Math.min(mv, 1.1) : this.jogSpeed * mv;
        if (this.carrying) want = Math.min(want, 2.6);   // heavy gold bag
        const diff = angleDiff(this.yaw, yawOf(wx, wz)), ad = Math.abs(diff);
        const turn = (this.speed < 2 ? 520 : this.speed < 4.5 ? 340 : 210) * DEG * dt * air;
        const dyaw = clamp(diff, -turn, turn);
        this.yaw += dyaw;
        this.turnRate = dyaw / Math.max(dt, 1e-4);
        if (ad > 2.2 && this.speed > 2.4) want = Math.min(want, 0.8);
        else want *= 1 - 0.45 * clamp((ad - 0.35) / 2.2, 0, 1);
      }
      const up = want > this.speed;
      const rate = (up ? (this.speed < this.walkSpeed ? 6 : this.speed < this.jogSpeed ? 4.2 : 3.2) : 9) * air;
      this.speed = moveTowards(this.speed, want, rate * dt);
      this.vx = Math.sin(this.yaw) * this.speed; this.vz = Math.cos(this.yaw) * this.speed;
      // Lean into speeding up (sprint start), straighten when slowing.
      this.rig.lean += (clamp((want - this.speed) * 0.05, -0.05, 0.12) - this.rig.lean) * Math.min(1, dt * 6);
    }

    if (this.grounded) this.lastGrounded = t;
    // v11.3: the separate CLIMB button - climbs the nearest wall (he runs to it), or LEAPS from a roof edge
    if (on && input.climbPressed && !this.dive && !(this.rollT > 0) && !this.leapTo) { if (this.climbButton()) { this.sync(dt, false); return; } }
    if (on && input.jumpPressed && !this.dive && !(this.rollT > 0) && !this.leapTo) {
      // v11 PUBG-style: JUMP at a low building = climb it; at a roof edge = leap to the next roof; else a jump.
      const jt = this.grounded && !this.carrying ? this.jumpTarget() : null;
      if (jt && jt.kind === 'climb') this.startWallClimb(jt);
      else if (jt && jt.kind === 'leap') this.startLeap(jt);
      else if (this.aiming && this.grounded && !this.carrying && strength > 0.5) this.startDive(wx, wz, camYaw, wl > 0.001);   // (aiming + moving)
      else this.lastJumpPress = t;
    }
    // v11.2: easier jumps - a bit higher (1.3 m) and more forgiving timing (pressed a moment early, or just off an edge)
    if (t - this.lastJumpPress <= 0.2 && t - this.lastGrounded <= 0.2) {
      this.lastJumpPress = -99;
      if (this.crouching) this.crouching = false;
      else { this.vy = Math.sqrt(2 * 1.3 * 22); this.lastGrounded = -99; this.grounded = false; }
    }
    // v11.2: sprinting off a roof edge toward a roof close by = an automatic LEAP (walk off slowly to drop down)
    if (on && !this.leapTo && !this.climbWall && this.grounded && this.plat && !this.plat.move && this.y > 1.5 && !this.carrying && Math.hypot(this.vx, this.vz) > 4.4) {
      const A = this.plat, nx = this.x + this.vx * 0.12, nz = this.z + this.vz * 0.12;
      if (nx < A.x0 || nx > A.x1 || nz < A.z0 || nz > A.z1) { const jt = this.leapAhead(A); if (jt && jt.gap <= 6) this.startLeap(jt); }
    }

    // v11: standing on a moving platform (train roof, cable car, giant wheel): it carries him along.
    const PL = g.platforms, plOn = PL && PL.list.length;
    if (plOn && this.plat && PL.list.includes(this.plat)) { this.x += this.plat.dx; this.z += this.plat.dz; if (this.grounded) this.y += this.plat.dy; }
    if (this.leapTo && this.leapTo.lx !== undefined && Math.abs(this.x - this.leapTo.lx) + Math.abs(this.z - this.leapTo.lz) > 2.5) this.leapTo = null;   // moved by a mission: no leap
    if (this.leapTo) {   // v11: a roof-to-roof leap flies straight to the next roof
      const L = this.leapTo; L.t += dt; this.vx = L.vx; this.vz = L.vz;
      if ((this.grounded && L.t > 0.12) || L.t > L.T + 1.5) { this.leapTo = null; if (this.grounded) { try { g.audio.land(0.8); g.camera3p.shake(0.18); } catch (e) { /* no sound */ } } }
    }
    const sx = this.x, sz = this.z;
    this.x += this.vx * dt; this.z += this.vz * dt;
    this.vy = Math.max(this.vy - 22 * dt, -40);
    this.y += this.vy * dt;
    if (plOn && !this.grounded && this.y > 2) { const mp = PL.mantle(this, this.radius, this.y, this.vy); if (mp) { this.y = mp.top; this.vy = 0; } }   // v11: grab the ledge

    // (v11: up on a roof / deck the buildings below his feet do not push him; in the street nothing changes)
    g.world.resolveCircle(this, this.radius, this.plat || this.y > 2 ? Math.max(this.y, this.plat ? this.plat.top : 0) : 0);   // (v11.2: also on a low crate / wall top)
    if (plOn) PL.collide(this, this.radius, this.y);
    for (const c of g.cars) if (Math.abs(c.x - this.x) < 4 && Math.abs(c.z - this.z) < 4) pushOutOfBox(this, this.radius, c.x, c.z, c.yaw, c.halfL, c.halfW);
    for (const o of g.walkers) {
      if (o === this || o.inactive || o.dead) continue;
      const dx = this.x - o.x, dz = this.z - o.z;
      if (Math.abs(dx) > 1 || Math.abs(dz) > 1) continue;
      const d = Math.hypot(dx, dz), min = this.radius + o.radius;
      if (d < min && d > 0.0001) { this.x += (dx / d) * (min - d); this.z += (dz / d) * (min - d); }
    }
    const rvx = (this.x - sx) / dt, rvz = (this.z - sz) / dt;
    if (rvx * rvx + rvz * rvz < this.vx * this.vx + this.vz * this.vz) {
      this.vx = rvx; this.vz = rvz;
      if (!strafe) this.speed = Math.min(this.speed, Math.max(0, rvx * Math.sin(this.yaw) + rvz * Math.cos(this.yaw)) + 0.3);   // ran into a wall
    }

    let ground = g.world.groundAt(this.x, this.z);
    this.plat = null;
    if (plOn) { const pp = PL.under(this.x, this.z, this.y); if (pp && pp.top > ground) { ground = pp.top; this.plat = pp; } }   // v11: rooftops, steps, decks
    if (this.y <= ground && !this.grounded && this.vy < -6 && !this.dive) g.audio.land(Math.min(1, -this.vy / 13));   // feet hit the ground after a jump / fall
    if (this.y <= ground && !this.grounded && this.vy < -13 && !this.dive) { this.crouchBlend = 1; try { g.camera3p.shake(Math.min(0.6, -this.vy / 40)); g.audio.thump(0.3, 70, 0.15); } catch (e) { /* */ } }   // v11: a big drop - land like a pro (no damage)
    if (this.y <= ground) { this.y = ground; if (this.vy < 0) this.vy = 0; this.grounded = true; }
    else this.grounded = this.y - ground < 0.02 && this.vy <= 0;
    if (this.leapTo) { this.leapTo.lx = this.x; this.leapTo.lz = this.z; }
    if (this.dive) {
      this.dive.t += dt;
      if (!this.dive.land && this.grounded && this.dive.t > 0.15) { this.dive.land = 0.5; g.camera3p.shake(0.25); g.audio.thump(0.3, 80, 0.15); g.audio.land(1); g.audio.bodyfall(0.6); }
      else if (this.dive.land && (this.dive.land -= dt) <= 0) this.dive = null;
    }
    if (this.rollT > 0 && (this.rollT -= dt) <= 0) { this.rollT = 0; this.bank = 0; }   // two full turns = upright again

    // Aiming / shooting: chest faces the crosshair, legs walk where you move (strafe, walk backwards).
    if (strafe) {
      this.yaw = rotateTowards(this.yaw, strafeYaw(this.rig, camYaw, this.vx, this.vz), 720 * DEG * dt);
      twistTo(this.rig, this.yaw, camYaw);
      this.rig.lean += (0 - this.rig.lean) * Math.min(1, dt * 6);
    } else {
      this.rig.reverse = false;
      this.rig.twist = moveTowards(this.rig.twist, 0, 6 * dt);
    }
    // Lean into turns when running (like a real runner), straight when slow or aiming.
    const wantBank = strafe || strength < 0.12 ? 0 : clamp(-(this.turnRate || 0) * this.speed * 0.028, -0.2, 0.2);
    this.bank = (this.bank || 0) + (wantBank - (this.bank || 0)) * Math.min(1, dt * 7);
    this.turnRate = 0;
    // Crazy moves: lying flat in the air (dive), or rolling over and over on the road (bail out).
    if (this.dive) this.bank = this.dive.roll * (this.dive.land && this.dive.land < 0.2 ? 1.3 * this.dive.land / 0.2 : Math.min(1.3, this.dive.t * 7));
    else if (this.rollT > 0) this.bank = this.rollDir * (1 - this.rollT / 0.9) * Math.PI * 4;
    // Footsteps (sand is softer, the sea splashes).
    if (this.grounded) {
      const sp = Math.hypot(this.vx, this.vz);
      this.stride = sp < 2 ? 0.72 : sp < 4.5 ? 1.05 : 1.45;
      this.stepDist = (this.stepDist || 0) + sp * dt;
      if (this.stepDist > this.stride) {
        this.stepDist -= this.stride;
        const surface = this.z < -238 ? (this.y < -0.5 ? 'water' : 'sand') : g.indoors ? 'hard' : g.groundKind(this.x, this.z, this.plat);   // v13: grass, dirt, metal too
        g.audio.footstep(0.18 + sp * 0.05, surface === 'hard' && g.indoors ? 'tile' : surface, sp > 4.5);   // real steps: stone, shop tiles, sand, water; running steps
      }
    }

    // ---- Guns ----
    this.tickGuns(dt);
    const w = this.weaponDef;
    // Accuracy (the crosshair shows it): tight when still / crouched / aiming, wide when running,
    // jumping or spraying (every shot adds "bloom", which settles again when you stop).
    this.bloom = Math.max(0, this.bloom - dt * (0.03 + this.bloom * 4));
    const ads = g.camera3p.aimBlend, sp2 = Math.hypot(this.vx, this.vz);
    // Looking down the sight is far more accurate (a sniper is near perfect, but only when scoped).
    const stance = lerp(1.25, w.adsMul ?? 0.42, ads) * (this.crouching ? 0.72 : 1) * (!this.grounded ? 2.4 : this.sprinting ? 2.0 : sp2 > 1 ? (ads > 0.5 ? 2.2 : 1.45) : 1);
    this.spreadNow = w.spread * stance + this.bloom;
    if (on && (w.auto ? input.fire : input.firePressed)) this.fire();

    this.regen(dt);
    // v11.3: the CLIMB button turns yellow (CLIMB / LEAP) when there is something to climb; roofs next to his roof become standable.
    this.hintT -= dt;
    if (this.hintT <= 0) {
      this.hintT = 0.25;
      if (this.grounded || !on || this.inCar) {
        const ct = on && !this.carrying && !this.climbWall && !this.leapTo ? this.climbTarget() : null;
        const kind = ct ? ct.kind : null;
        if (kind !== this.shownHint) {
          this.showClimbState(kind);
          // the first times: say where the CLIMB button is
          if (kind && (g.climbTips || 0) < 2 && g.time - (g.climbTipAt ?? -99) > 25) {
            g.climbTips = (g.climbTips || 0) + 1; g.climbTipAt = g.time;
            const pc = g.controls && !g.controls.isTouch;
            g.hud.toast(kind === 'leap' ? (pc ? 'Next roof! Press L (or SPACE) to LEAP across' : 'Next roof! Tap the yellow LEAP button (next to CROUCH) to jump across')
              : (pc ? 'You can climb here! Press L (or SPACE)' : 'You can climb here! Tap the yellow CLIMB button (next to CROUCH)'), 4);
          }
        }
      }
    }
    this.roofT -= dt;
    if (this.roofT <= 0 && g.platforms) {
      this.roofT = 0.5;
      const PL = g.platforms;
      if (this.plat && this.plat.tag === 'roof' && this.y > 2) this.roofsNear();
      else if (this.y < 1.5) for (const q of [...PL.list]) if (q.free && Math.hypot(q.x - this.x, q.z - this.z) > 70) PL.remove(q);
    }
    this.sync(dt, this.armed && (firingStance || input.fire));
  }

  // ---------- v11.2 PUBG-style building moves: climb ANY wall, leap roof to roof ----------
  // v11.3: the CLIMB button shows what it will do: grey (nothing to climb here), yellow CLIMB or LEAP.
  showClimbState(kind) {
    this.shownHint = kind; this.jumpHint = kind;
    try {
      const b = document.getElementById('btn-climb'), sp = b && b.querySelector('span');
      if (sp) sp.textContent = kind === 'leap' ? 'LEAP' : 'CLIMB';
      if (b) b.classList.toggle('ready', !!kind);
    } catch (e) { /* no HUD */ }
  }
  // The CLIMB button was pressed: climb / leap if there is something, else say how. true = he started moving.
  climbButton() {
    const g = this.game;
    if (this.climbWall || this.inCar) return false;
    if (this.carrying) { this.climbMsg('You cannot climb while carrying that - put it down first'); return false; }
    const jt = this.grounded ? this.climbTarget() : (this.wallAhead() || this.wallNear(1.2));
    if (!jt) {
      if ((g.interiors && g.interiors.current) || (g.rooms && g.rooms.inside)) this.climbMsg('Not inside a building - use the stairs, or go out to climb its walls');
      else this.climbMsg('Nothing to climb here - walk next to a wall or building (the CLIMB button turns yellow), then tap it');
      return false;
    }
    if (jt.kind === 'leap') this.startLeap(jt); else this.startWallClimb(jt);
    return true;
  }
  climbMsg(t) { const g = this.game; if (g.time - (this.climbMsgT ?? -99) > 3) { this.climbMsgT = g.time; g.hud.toast(t, 3); } }
  // What the CLIMB button would do here: a wall in front, a roof to leap to, or the nearest wall around (2.5 m).
  climbTarget() {
    const g = this.game, PL = g.platforms;
    if (this.inCar || !PL || (g.interiors && g.interiors.current) || (g.rooms && g.rooms.inside)) return null;
    const A = this.plat;
    if (A && A.move) return null;
    return this.wallAhead(true) || (A && this.y > 1.5 ? this.leapAhead(A) : null) || this.wallNear(2.5);
  }
  // The nearest wall he can climb within maxD on any side (he turns, runs to it and climbs): a building, a
  // shop wall, a shed, a stall, a crate, the sea wall or a mission's solid block, at least 0.6 m above his feet.
  wallNear(maxD = 2.5) {
    const g = this.game, PL = g.platforms, x = this.x, z = this.z, y = this.y;
    let best = null;
    const consider = (R, top, ref) => {
      if (top - y < 0.6) return;
      const cx = clamp(x, R.x0, R.x1), cz = clamp(z, R.z0, R.z1), d = Math.hypot(cx - x, cz - z);
      if (d > maxD || d < 1e-3 || (best && d >= best.d)) return;
      best = { d, cx, cz, R, top, ...ref };
    };
    const boxes = [];
    g.world.near('b', x - maxD, z - maxD, x + maxD, z + maxD, (b) => { boxes.push(b); return false; });
    for (const b of boxes) {
      if (b.off || b.carOnly || b.x1 - b.x0 >= 120 || b.z1 - b.z0 >= 120) continue;
      if (b.i !== undefined && b.h < 3) continue;   // a shop counter or shelf
      consider(b, this.roofTop(b), { w: b });
    }
    for (const q of PL.list) if (q.solid && !q.move) consider(q, q.top, { p: q });
    if (!best) return null;
    const a = Math.atan2(best.cx - x, best.cz - z);
    if (best.p) return { kind: 'climb', p: best.p, R: best.p, top: best.p.top, yaw: a, score: best.d };
    const b = this.buildingAt(best.cx + Math.sin(a) * 0.05, best.cz + Math.cos(a) * 0.05);   // an opened shop: its whole roof
    const R = b && Math.abs(b.h - best.w.h) < 0.3 ? b : best.w;
    return { kind: 'climb', b: R, R, top: this.roofTop(R), yaw: a, score: best.d };
  }
  // Where his feet go on top of a box: the roof slab, a deco building's crown, a tower's roof, a crate's top.
  roofTop(b) { return b.roofY ?? (b.y0 || 0) + FOOT_TOP + b.h + 0.05; }   // v12: (y0) towns up on the hills
  // The box at (x, z): the tallest one there (big boxes like the sea are not walls to climb).
  // activeOnly: only boxes that block right now (an opened shop's thin walls, not its door gap or its
  // furniture). Otherwise an opened shop counts as its whole box (switched off while open): the full roof.
  buildingAt(x, z, activeOnly = false) {
    let best = null;
    this.game.world.near('b', x, z, x, z, (b) => {
      if (b.carOnly || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1 || b.x1 - b.x0 >= 120 || b.z1 - b.z0 >= 120) return false;
      if (b.off && (activeOnly || b.i !== undefined)) return false;
      if (activeOnly && b.i !== undefined && b.h < 3) return false;   // a shop counter or shelf inside an open shop
      if (!best || b.h > best.h + 0.3 || (b.h > best.h - 0.3 && (b.x1 - b.x0) * (b.z1 - b.z0) > (best.x1 - best.x0) * (best.z1 - best.z0))) best = b;
      return false;
    });
    return best;
  }
  // The platform on a box's top (made when needed, so any roof, wall or crate can be stood on). A mission's
  // own roof platform on that building is used when there is one.
  roofOf(b) {
    const PL = this.game.platforms, top = this.roofTop(b), low = (b.y0 || 0) + FOOT_TOP + b.h + 0.05, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    return PL.list.find((q) => !q.move && (Math.abs(q.top - top) < 0.35 || Math.abs(q.top - low) < 0.35) && cx >= q.x0 && cx <= q.x1 && cz >= q.z0 && cz <= q.z1)
      || PL.add({ x: cx, z: cz, w: b.x1 - b.x0, d: b.z1 - b.z0, top, thick: 1.5, solid: false, tag: 'roof', free: true });
  }
  // On a roof: the roofs of the buildings around (not much higher, not too far below) become standable.
  roofsNear() {
    const A = this.plat, R = 18, near = [];
    this.game.world.near('b', this.x - R, this.z - R, this.x + R, this.z + R, (b) => {
      if (b.i !== undefined || b.carOnly || b.x1 - b.x0 >= 120 || b.z1 - b.z0 >= 120 || b.h < 3 || (b.x1 - b.x0) * (b.z1 - b.z0) < 4) return false;
      const dx = Math.max(b.x0 - this.x, 0, this.x - b.x1), dz = Math.max(b.z0 - this.z, 0, this.z - b.z1);
      const top = this.roofTop(b);
      if (dx * dx + dz * dz <= R * R && top < A.top + 2.5 && top > A.top - 12) near.push(b);
      return false;
    });
    for (const b of near) this.roofOf(b);
  }
  // What would JUMP do here? { kind: 'leap' | 'climb', ... } or null (a normal jump).
  jumpTarget() {
    const g = this.game, PL = g.platforms;
    if (this.inCar || !PL || (g.interiors && g.interiors.current) || (g.rooms && g.rooms.inside)) return null;
    const A = this.plat;
    if (!(A && A.move)) { const c = this.wallAhead(); if (c) return c; }
    if (A && !A.move && this.y > 1.5) return this.leapAhead(A);
    return null;
  }
  // A wall to climb in front of him - straight ahead or up to ~50 degrees to a side (he turns to it): any
  // building, shop, tower, shed, stall, crate or the sea wall, or a mission's solid block, any height.
  wallAhead(button = false) {
    const PL = this.game.platforms;
    let best = null;
    for (const da of [0, 0.45, -0.45, 0.9, -0.9]) {
      const a = this.yaw + da, fx = Math.sin(a), fz = Math.cos(a);
      for (let s = 0.35; s <= 1.31; s += 0.12) {
        const score = s + Math.abs(da) * 0.6;
        if (best && score >= best.score) break;
        const wx = this.x + fx * s, wz = this.z + fz * s, w = this.buildingAt(wx, wz, true);
        const q = w ? null : PL.list.find((o) => o.solid && !o.move && wx >= o.x0 && wx <= o.x1 && wz >= o.z0 && wz <= o.z1);
        if (!w && !q) {
          if (da === 0 && !button && this.buildingAt(wx, wz)) return null;   // straight ahead is an open shop door: JUMP walks in, it does not climb
          continue;
        }
        if (q) {
          if (q.top - this.y >= 0.6) best = { kind: 'climb', p: q, R: q, top: q.top, yaw: a, score };
          break;
        }
        const b = this.buildingAt(wx, wz);   // an opened shop: climb onto its whole roof, not the thin wall by the door
        const R = b && Math.abs(b.h - w.h) < 0.3 ? b : w, top = this.roofTop(R);
        if (top - this.y >= 0.6) best = { kind: 'climb', b: R, R, top, yaw: a, score };   // (lower: a kerb, a step, his own roof)
        break;
      }
    }
    return best;
  }
  // On a roof near its edge: another roof ahead (or a little to a side) across a gap of up to 10 m.
  leapAhead(A) {
    const PL = this.game.platforms;
    let best = null;
    for (const da of [0, 0.3, -0.3]) {
      const a = this.yaw + da, fx = Math.sin(a), fz = Math.cos(a);
      let out = -1;
      for (let s = 0.4; s <= 14; s += 0.4) {
        const qx = this.x + fx * s, qz = this.z + fz * s;
        if (qx >= A.x0 && qx <= A.x1 && qz >= A.z0 && qz <= A.z1) { if (s > 3.6) break; continue; }   // not near the edge this way
        if (out < 0) out = s;
        const gap = s - out;
        if (gap < 0.8) continue;                 // a small step is just walking
        if (gap > 10) break;
        let B = PL.list.find((q) => q !== A && !q.move && qx >= q.x0 && qx <= q.x1 && qz >= q.z0 && qz <= q.z1 && q.top < A.top + 2.5 && q.top > A.top - 12);
        if (!B) {
          const b = this.buildingAt(qx, qz);
          if (b && b.h >= 3 && (b.x1 - b.x0) * (b.z1 - b.z0) >= 9) { const top = this.roofTop(b); if (top < A.top + 2.5 && top > A.top - 12) B = this.roofOf(b); }
        }
        if (B) {
          const score = gap + Math.abs(da) * 9 + Math.max(0, A.top - B.top) * 0.05;   // straight ahead first
          if (!best || score < best.score) best = { kind: 'leap', p: B, x: clamp(qx + fx * 1.4, B.x0 + 0.6, B.x1 - 0.6), z: clamp(qz + fz * 1.4, B.z0 + 0.6, B.z1 - 0.6), y: B.top, gap, score };
          break;
        }
      }
    }
    return best;
  }
  startWallClimb(jt) {
    const g = this.game, R = jt.R, a = jt.yaw, fx = Math.sin(a), fz = Math.cos(a);
    const p = jt.p || this.roofOf(jt.b), top = p.top, h = top - this.y;
    const tin = rayIn(this.x, this.z, fx, fz, R), hug = Math.max(0, tin - 0.34);   // his chest against the wall
    const mx = Math.min(0.6, (R.x1 - R.x0) / 2), mz = Math.min(0.6, (R.z1 - R.z0) / 2);
    this.climbWall = { t: 0, ta: hug > 0.3 ? hug / 4.5 : 0, T: clamp(0.45 + h * 0.085, 0.5, 4.2), x0: this.x, z0: this.z, hx: this.x + fx * hug, hz: this.z + fz * hug, y0: this.y, top, p, yaw: a,
      x1: clamp(this.x + fx * (tin + 1.0), R.x0 + mx, R.x1 - mx), z1: clamp(this.z + fz * (tin + 1.0), R.z0 + mz, R.z1 - mz) };
    this.yaw = a; this.aiming = false; this.crouching = false; this.vx = this.vz = this.vy = 0; this.speed = 0; this.lastJumpPress = -99; this.showClimbState(null);
    try { g.audio.thump(0.25, 140, 0.08); } catch (e) { /* no sound */ }
    if (h > 3 && !g.climbTipDone) { g.climbTipDone = true; g.hud.toast('Climb any wall: walk near it and tap the CLIMB button next to CROUCH (L on a PC). On a roof edge it says LEAP - or just sprint off the edge!', 5); }
  }
  updateWallClimb(dt) {
    const C = this.climbWall, g = this.game;
    if (C.lx !== undefined && Math.abs(this.x - C.lx) + Math.abs(this.z - C.lz) + Math.abs(this.y - C.ly) > 1.5) {   // something moved him (a mission, a cutscene): stop climbing
      this.climbWall = null; this.mesh.rotation.x = 0; this.vx = this.vz = 0; this.crouching = false;
      return;
    }
    C.t += dt;
    if (C.ta && C.t < C.ta) {   // a few quick steps to the wall first
      const r = C.t / C.ta;
      this.x = C.x0 + (C.hx - C.x0) * r; this.z = C.z0 + (C.hz - C.z0) * r; this.y = C.y0;
      this.vx = Math.sin(C.yaw) * 4.5; this.vz = Math.cos(C.yaw) * 4.5; this.yaw = C.yaw; this.vy = 0; this.speed = 0;
      this.grounded = true; this.crouching = false; this.mesh.rotation.x = 0;
      C.lx = this.x; C.lz = this.z; C.ly = this.y;
      this.sync(dt, false);
      return;
    }
    const k = Math.min(1, (C.t - (C.ta || 0)) / C.T), toWall = C.ta ? 1 : Math.min(1, k / 0.12), u = clamp((k - 0.08) / 0.77, 0, 1), up = u * u * (3 - 2 * u), over = Math.max(0, (k - 0.85) / 0.15);
    const hx = C.x0 + (C.hx - C.x0) * toWall, hz = C.z0 + (C.hz - C.z0) * toWall;
    this.x = hx + (C.x1 - hx) * over; this.z = hz + (C.z1 - hz) * over;
    this.y = C.y0 + (C.top - C.y0) * up;
    this.yaw = C.yaw; this.grounded = false; this.vy = 0; this.speed = 0;
    // climbing pose: leaning into the wall, legs and arms working (the walk, sped up); a crouch over the top
    const climbing = k > 0.08 && k < 0.85;
    this.vx = climbing ? Math.sin(C.yaw) * 2.6 : 0; this.vz = climbing ? Math.cos(C.yaw) * 2.6 : 0;
    this.crouching = !climbing && k < 0.97;
    this.mesh.rotation.x = climbing ? 0.15 : 0;
    if (climbing && Math.floor(C.t / 0.28) !== Math.floor((C.t - dt) / 0.28)) { try { g.audio.footstep(0.32, 'hard', false); } catch (e) { /* no sound */ } }
    C.lx = this.x; C.lz = this.z; C.ly = this.y;
    if (k >= 1) {
      this.climbWall = null; this.crouching = false; this.mesh.rotation.x = 0; this.vx = this.vz = 0;
      this.y = C.top + 0.02; this.vy = 0; this.grounded = true; this.lastGrounded = g.time; this.plat = C.p;
      try { g.audio.land(0.5); } catch (e) { /* no sound */ }
    }
    this.sync(dt, false);
  }
  startLeap(jt) {
    const g = this.game, dx = jt.x - this.x, dz = jt.z - this.z, d = Math.hypot(dx, dz), dy = jt.y - this.y;
    let T = clamp(0.42 + d / 12, 0.55, 1.15), vy = (dy + 11 * T * T) / T;
    if (vy < 4) { vy = 4; T = (vy + Math.sqrt(vy * vy - 44 * dy)) / 22; }   // always a real hop, even down to a much lower roof
    this.leapTo = { t: 0, T, vx: dx / T, vz: dz / T };
    this.vy = vy; this.grounded = false; this.lastGrounded = -99; this.lastJumpPress = -99;
    this.yaw = Math.atan2(dx, dz); this.aiming = false; this.crouching = false; this.showClimbState(null);
    try { if (g.music.whoosh) g.music.whoosh(); g.audio.thump(0.2, 160, 0.06); } catch (e) { /* no sound */ }
    if (jt.gap > 2.5) g.slowmo(0.4, 0.55);
  }

  // BULLET-TIME DIVE: AIM + JUMP. He throws himself through the air (the way you push, or sideways),
  // time slows right down, and he keeps shooting. Bullets rarely hit him while he flies.
  startDive(wx, wz, camYaw, pushing) {
    const g = this.game;
    let dx = wx, dz = wz;
    const rx = -Math.cos(camYaw), rz = Math.sin(camYaw);   // the camera's right
    if (!pushing) { const s = Math.random() < 0.5 ? 1 : -1; dx = rx * s; dz = rz * s; }
    const side = dx * rx + dz * rz;
    this.dive = { t: 0, land: 0, roll: side >= 0 ? 1 : -1 };
    this.vx = dx * 7.4; this.vz = dz * 7.4; this.vy = 5.4; this.grounded = false; this.lastGrounded = -99; this.lastJumpPress = -99;
    this.crouching = false;
    g.slowmo(1.25, 0.3);
    if (g.rewards && g.mode === 'play') g.hud.popup('BULLET TIME', 'bonus');
  }

  // v13.1: health comes back after a fight - 6 s with no hits and no shots, then 100% in about 20 s (hard missions too).
  regen(dt) {
    const t = this.game.time, quiet = t - Math.max(this.lastHurt, this.lastFight ?? -99) > FIGHT.quiet;
    this.regenOn = !this.dead && quiet && this.health < this.maxHealth;
    if (this.regenOn) this.health = Math.min(this.maxHealth, this.health + (this.maxHealth / FIGHT.refill) * dt);
  }

  // Hand fight: a punch (or a hit with the gun) at a cop or gangster right next to him.
  // Two punches knock out a constable, three a SWAT officer. Each hit knocks him back for a moment.
  punch(o) {
    const g = this.game;
    if (this.punchCd > 0 || this.dead || this.inCar || !o || o.dead) return false;
    // v13: every 3rd hit of a quick combo is a front kick (harder, pushes him further back).
    const t = this.game.time;
    this.combo = t - (this.lastHitT || -9) < 1.3 ? (this.combo || 0) + 1 : 0; this.lastHitT = t;
    const kick = this.combo % 3 === 2;
    this.punchCd = kick ? 0.6 : 0.45; this.punchAt = o;
    if (kick) { this.kickT = 0.34; this.punchT = 0; } else this.punchT = 0.24;
    this.yaw = yawOf(o.x - this.x, o.z - this.z);
    this.vx += Math.sin(this.yaw) * 1.6; this.vz += Math.cos(this.yaw) * 1.6;   // a step into the punch
    o.takeDamage(PUNCH_DAMAGE * (kick ? 1.5 : 1), true, this.x, this.z);
    if (!o.dead && o.stun) o.stun(kick ? 1.3 : 0.9, this.x, this.z);
    g.audio.punch();
    g.camera3p.kick(0.5);
    g.hud.hitMarker(o.dead, false);
    if (o.dead) { g.slowmo(0.4, 0.4); if (g.rewards) g.rewards.event('KNOCKOUT!', 150, 15); }
    return true;
  }

  // FIRE with empty hands: punch the cop or gangster in front of him (or a punch in the air).
  punchSwing() {
    const g = this.game;
    if (this.punchCd > 0 || this.dead || this.inCar) return;
    const fx = Math.sin(g.camera3p.yaw), fz = Math.cos(g.camera3p.yaw);
    let best = null, bd = 2.3;
    for (const o of g.officers) {
      if (o.dead || o.inactive) continue;
      const dx = o.x - this.x, dz = o.z - this.z, d = Math.hypot(dx, dz);
      if (d < bd && dx * fx + dz * fz > -0.3 * d) { bd = d; best = o; }
    }
    if (best) { this.punch(best); return; }
    this.punchCd = 0.38; this.punchT = 0.22; this.punchAt = null; this.swingDir = { x: fx, z: fz };
    this.yaw = Math.atan2(fx, fz);
    g.audio.swing();   // whoosh
  }

  // Can we shoot now? Uses a bullet (or reloads / clicks when empty).
  useBullet() {
    const g = this.game, w = this.weaponDef, a = this.ammo[this.weapon];
    if (this.cooldown > 0 || this.reloadT > 0) return false;
    if (a.mag <= 0) { if (a.reserve > 0) this.reload(); else g.audio.click(); this.cooldown = 0.3; return false; }
    a.mag--;
    this.cooldown = w.rate;
    this.lastShot = g.time;
    return true;
  }

  // On foot: shoot from the camera through the crosshair (or through the sight when aiming).
  fire() {
    this.lastFight = this.game.time;   // (v13.1: no health refill in the middle of a fight)
    const g = this.game, w = this.weaponDef;
    if (!this.armed) { this.punchSwing(); return; }
    if (!this.useBullet()) return;
    const cam = g.camera;
    cam.getWorldDirection(_aim);
    const spread = this.spreadNow;
    // Bullet magnetism (aim help): almost on an enemy = hit him.
    let target = null;
    if (g.aimAssist) target = g.camera3p.findTarget(cam.position, _aim, this.aiming ? 2.6 : 3.6, w.range);
    // Start the ray just past Vikram so he never shoots himself.
    const startAt = Math.max(0, (this.x - cam.position.x) * _aim.x + (this.y + 1.4 - cam.position.y) * _aim.y + (this.z - cam.position.z) * _aim.z) + 0.6;
    if (this.fp && this.gunMesh.visible) this.gunMesh.localToWorld(_muz.set(0, w.tip[0], w.tip[1] + 0.02));   // the muzzle in front of the eye
    else if (this.fp) _muz.copy(cam.position).addScaledVector(_aim, 0.5).y -= 0.06;
    else { this.rig.handPose(_hp, _hd); _muz.copy(_hp).addScaledVector(_aim, w.muzzle + 0.05); _muz.y += 0.04; }
    this.shoot(cam.position, _aim, spread, target, startAt, _muz, null);
    g.camera3p.recoilKick(w.recoil[0], w.recoil[1]);
    this.vmKick = Math.min(1.4, this.vmKick + (w.bolt ? 1.3 : w.pellets ? 1.1 : 0.55));
    if (w.bolt) setTimeout(() => this.game.audio.bolt && this.game.audio.bolt(), 420);   // work the bolt
    if (w.pellets) setTimeout(() => this.game.audio.pump && this.game.audio.pump(), 380);   // rack the pump
    this.bloom = Math.min(w.bloomMax, this.bloom + w.bloom);
    g.noise(this.x, this.z, 38);
  }

  // From the car window: aim where the camera looks, help onto police / enemies / their cars.
  driveBy() {
    this.lastFight = this.game.time;
    const g = this.game, car = g.driving.car;
    if (!this.armed) {   // empty hands: grab a gun first (pistol first: one hand on the wheel)
      const id = this.bestGun(true);
      if (id) this.draw(id); else if (!g.noGunTip || g.time - g.noGunTip > 4) { g.noGunTip = g.time; g.hud.toast('No gun to shoot with - pick one up first'); }
      return;
    }
    const w = this.weaponDef;
    if (!car || !this.useBullet()) return;
    const cam = g.camera;
    cam.getWorldDirection(_aim);
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    // Driver sits on the right (right-hand drive): the window is on the right side.
    _muz.set(car.x - fz * (car.halfW + 0.15) + fx * 0.3, (car.y || 0) + 1.25, car.z + fx * (car.halfW + 0.15) + fz * 0.3);
    const target = g.camera3p.findTarget(_muz, _aim, 16, w.range, true);
    this.shoot(_muz, _aim, this.spreadNow, target, 0.2, _muz, car);
    g.camera3p.recoilKick(w.recoil[0] * 0.5, w.recoil[1] * 0.5);
    this.bloom = Math.min(w.bloomMax, this.bloom + w.bloom);
    g.noise(this.x, this.z, 38);
  }

  // One trigger pull (a shotgun fires several pellets).
  shoot(origin, aimDir, spread, target, startAt, muzzle, ignore) {
    const g = this.game, w = this.weaponDef;
    const pellets = w.pellets || 1;
    for (let p = 0; p < pellets; p++) {
      if (target) {
        const ty = target.isCar ? (target.y || 0) + 0.9 : (target.groundY || 0) + 1.25 + (Math.random() - 0.5) * 0.4;
        _dir.set(target.x - origin.x, ty - origin.y, target.z - origin.z).normalize();
        if (pellets > 1) _dir.x += (Math.random() - 0.5) * spread, _dir.y += (Math.random() - 0.5) * spread, _dir.z += (Math.random() - 0.5) * spread;
      } else {
        _dir.copy(aimDir);
        _dir.x += (Math.random() - 0.5) * spread * 2; _dir.y += (Math.random() - 0.5) * spread * 2; _dir.z += (Math.random() - 0.5) * spread * 2;
      }
      _dir.normalize();
      const hit = castShot(g, origin, _dir, w.range, ignore || this, startAt);
      if (p < 3) g.fx.tracer(muzzle, hit.point, pellets > 1 ? 0.6 : 1);
      if (hit.kind === 'human') {
        const dmg = w.damage * (hit.head ? 2.5 : 1);
        const wasAlive = !hit.target.dead;
        hit.target.takeDamage(dmg, true, this.x, this.z);
        g.fx.hitPerson(hit.point);
        const killed = wasAlive && hit.target.dead;
        g.hud.hitMarker(hit.target.dead, hit.head);
        g.hud.damageNumber(hit.point, Math.round(dmg), hit.head, killed);
        g.audio.hit(hit.head, killed);
        if (killed) g.hud.killFeed(hit.target, w.name, hit.head);
        if (wasAlive && hit.target.dead && g.rewards) g.rewards.kill(hit.target, hit.head);
      } else if (hit.kind === 'car') {
        hit.target.takeDamage(w.damage * 0.35, true);
        g.fx.impact(hit.point, _dir.clone().negate(), true);
        if (p === 0) g.audio.ping();
      } else if (hit.kind === 'object') {
        hit.target.takeDamage(w.damage, true);
        g.fx.impact(hit.point, _dir.clone().negate(), true);
        g.hud.hitMarker(hit.target.dead);
      } else if (hit.t < w.range) {
        g.fx.impact(hit.point, hit.normal || _dir.clone().negate(), false);
        if (hit.normal && p < 2) g.fx.hole(hit.point, hit.normal);
        if (p === 0) g.audio.impact(Math.max(0, 1 - hit.t / 60));
      }
    }
    g.fx.muzzle(muzzle, w.sound === 'shotgun' ? 1.6 : w.sound === 'sniper' ? 1.7 : w.sound === 'rifle' || w.sound === 'dmr' ? 1.3 : w.sound === 'smg' ? 1.05 : 0.85);
    if (!ignore || ignore === this) g.fx.shell(muzzle.x - aimDir.x * (w.muzzle * 0.8), muzzle.y, muzzle.z - aimDir.z * (w.muzzle * 0.8), aimDir.x, aimDir.z);
    g.audio.gunshot(w.sound, 1);
    if (!this.inCar && (!w.auto || Math.random() < 0.45)) g.audio.casings(w.pellets ? 1 : Math.random() < 0.3 ? 2 : 1);   // shells on the ground
    g.dispatch.crime('gunfire', this.x, this.z);
    g.alarm(this.x, this.z, 35);
    g.stats.shots++;
  }

  sync(dt = 0, holdingGun = false) {
    if (this.seated) { for (const m of Object.values(this.guns)) m.visible = false; return; }   // v11.6: on a vehicle's seat (the vehicle carries him)
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.y = this.yaw;
    this.mesh.rotation.z = this.bank || 0;
    if (!this.inCar && (this.dive || this.rollT > 0)) {
      // Turn around the hips, not the feet (lying flat in the air / rolling on the road).
      // (bail out: two cartwheels; dive landing: down flat on the ground)
      const a = this.bank || 0, h = 0.9, sx = h * Math.sin(a), flat = this.dive && this.dive.land ? 0.7 * Math.abs(Math.sin(a)) : 0;
      this.mesh.position.x += sx * Math.cos(this.yaw); this.mesh.position.z -= sx * Math.sin(this.yaw);
      this.mesh.position.y += h * (1 - Math.cos(a)) - flat;
    }
    // Guns: the one in his hands, the others on his back (main guns) and at his hip (pistol).
    // Looking down the sight (first person): no body - only the gun in front of the eye (placeViewmodel).
    const show = !this.inCar && !this.dead && !this.fp;
    for (const [id, m] of Object.entries(this.guns)) { m.visible = show && !!this.slotOf(id); setGunSight(m, id, this.sightOf[id] || WEAPONS[id].sight); }
    if (!this.inCar) this.mesh.visible = !this.fp;
    this.gunMesh = this.guns[this.armed ? this._weapon : this.guns[this.lastGun] ? this.lastGun : 'pistol'];
    if (dt > 0) {
      this.crouchBlend = moveTowards(this.crouchBlend, this.crouching ? 1 : 0, 5 * dt);
      this.rig.setMotion(Math.hypot(this.vx, this.vz), this.crouchBlend);
      // Arms point where the camera aims while aiming/shooting.
      const cam = this.game.camera;
      cam.getWorldDirection(_dir);
      // Punching: the arms shoot out at the man in front (fast), then come back. Throwing a bomb: the same, forwards.
      const o = this.punchT > 0 ? this.punchAt || this.swingDir : null;
      if (o && this.punchAt) _dir.set(o.x - this.x, 0.1, o.z - this.z).normalize();
      else if (o) _dir.set(o.x, 0.1, o.z).normalize();   // a punch in the air
      else if (this.throwT > 0 && this.throwDir) _dir.set(this.throwDir.x, 0.5, this.throwDir.z).normalize();
      const swing = !!o || this.throwT > 0;
      this.aimW = swing ? moveTowards(this.aimW || 0, 1, 30 * dt) : moveTowards(this.aimW || 0, holdingGun && this.reloadT <= 0 ? 1 : 0, 8 * dt);
      this.rig.setAim(this.aimW, _dir);
      this.rig.kickW = this.kickT > 0 ? Math.sin(Math.PI * (1 - this.kickT / 0.34)) : 0;   // v13 front kick
      this.rig.update(dt, 0);
      // rig.update() turns the body back on, so hide it again while looking down the sight.
      if (!this.inCar) this.mesh.visible = !this.fp;
      if (show) for (const n of [1, 2, 3]) {
        const id = this.slots[n];
        if (!id) continue;
        if (id === this._weapon) placeGun(this.rig, this.guns[id], this.aimW > 0.5 ? _dir : null);
        else this.placeHolster(this.guns[id], n);
      }
    }
  }

  // Guns he is not holding ride along: slot 1 across the back (barrel over the right shoulder),
  // slot 2 crossed the other way, the pistol (slot 3) in the hip holster.
  placeHolster(gun, n) {
    const b = this.rig.bones, fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), rx = -fz, rz = fx;
    if (n !== 3) {
      const s = n === 1 ? 1 : -1, back = n === 1 ? 0.2 : 0.25;
      if (b.Spine2) b.Spine2.getWorldPosition(_bp); else _bp.set(this.x, this.y + 1.35, this.z);
      _bp.x -= fx * back; _bp.z -= fz * back; _bp.y -= 0.05;
      _bz.set(rx * 0.62 * s, 0.78, rz * 0.62 * s).normalize();    // barrel: up over a shoulder
      _by.set(-fx, 0, -fz);                                         // sights point away from the back
    } else {
      if (b.Pelvis) b.Pelvis.getWorldPosition(_bp); else _bp.set(this.x, this.y + 0.95, this.z);
      _bp.x += rx * 0.2 + fx * 0.03; _bp.z += rz * 0.2 + fz * 0.03; _bp.y -= 0.12;
      _bz.set(fx * 0.25, -1, fz * 0.25).normalize();                // barrel down
      _by.set(rx, 0, rz);
    }
    _by.addScaledVector(_bz, -_by.dot(_bz)).normalize();
    _bx.crossVectors(_by, _bz);
    _bm.makeBasis(_bx, _by, _bz);
    gun.position.copy(_bp); gun.quaternion.setFromRotationMatrix(_bm);
  }
}

// Placed by the camera (after it moved) - see placeViewmodel below.
Player.prototype.placeViewmodel = function placeViewmodel(dt) {
  // Looking down the sight: the gun sits in front of the eye with its sights on the middle of the
  // screen (iron sights: the notch/ring and the post line up; red dot: the frame around the dot).
  // A 2X/4X/8X scope fills the screen instead (the HUD draws the lens).
  const g = this.game, cam = g.camera, id = this._weapon, w = WEAPONS[id], m = this.guns[id];
  this.vmKick = Math.max(0, this.vmKick - dt * 8);
  if (!m || !this.fp) return;
  const sid = this.sightId, S = SIGHTS[sid], ab = g.camera3p.aimBlend;
  m.visible = sid === 'iron' || sid === 'dot' || ab < 0.85;
  if (!m.visible) return;
  let ey, ez;   // where the eye is, in the gun's own numbers
  if (sid === 'iron') { ey = w.sightY; ez = w.rearZ - w.eye; } else { ey = w.rail[0] + S.up; ez = w.rail[1] - (S.back || 0.17); }
  const k = clamp((ab - 0.55) / 0.4, 0, 1), e = 1 - (1 - k) * (1 - k);   // slides up into place
  const t = g.time, mv = Math.min(1, Math.hypot(this.vx, this.vz) / 2);
  const bob = Math.sin(((this.stepDist || 0) / (this.stride || 1)) * Math.PI * 2) * 0.0025 * mv;
  // Camera space: x right, y up, -z forward. The gun is turned round so it points forward.
  _vmOff.set(Math.sin(t * 1.1) * 0.0008 + (1 - e) * 0.045, -ey - (1 - e) * 0.08 + Math.sin(t * 1.7) * 0.0005 + bob, ez + this.vmKick * 0.03);
  m.position.copy(_vmOff).applyQuaternion(cam.quaternion).add(cam.position);
  _qKick.setFromAxisAngle(_xAxis, -this.vmKick * 0.045);   // the muzzle jumps up with each shot
  m.quaternion.copy(cam.quaternion).multiply(_qFlip).multiply(_qKick);
};

// Over-the-shoulder camera, aim zoom, recoil kick, crash shake, aim help, and a chase camera for cars.
export class ThirdPersonCamera {
  constructor(game, camera) {
    this.game = game; this.cam = camera;
    this.yaw = 0; this.pitch = 10 * DEG;
    this.dist = 3.4; this.aimBlend = 0; this.pivotH = 1.55;
    this.sensitivity = 1; this.aimSensitivity = 0.6; this.invert = false;
    this.recoil = 0; this.shakeT = 0; this.carLookT = 0; this.snapT = 0; this.fovKick = 0;
    this.pivot = null; this.lookIdle = 0;
  }

  snapBehind() { this.yaw = this.game.player.yaw; this.pitch = 10 * DEG; this.pivot = null; }
  kick(k) { this.recoil = Math.min(3, this.recoil + k); this.pitch -= 0.9 * DEG * k; this.yaw += (Math.random() - 0.5) * 0.5 * DEG * k; }
  // Gun recoil (degrees): the view climbs with every shot and a bit to the side; when you stop
  // firing it comes most of the way back down. Aiming and crouching tame it.
  recoilKick(up, side) {
    const P = this.game.player, k = (P.aiming ? 0.72 : 1) * (P.crouching ? 0.8 : 1);
    const u = up * DEG * k;
    this.pitch -= u; this.recoilAcc = (this.recoilAcc || 0) + u;
    this.yaw += (Math.random() - 0.45) * 2 * side * DEG * k;
    this.recoil = Math.min(3, this.recoil + up * 0.35);
    this.fovKick = Math.min(4, this.fovKick + up * 0.35);
  }
  shake(k) { this.shakeT = Math.max(this.shakeT, 0.35 * k); }
  snapToTarget() { if (this.game.aimAssist) this.snapT = 0.2; }

  // Closest enemy (police / gang) within maxDeg of the ray from "from" along "dir", in clear view.
  // withCars: also police cars and enemy mission cars (shooting from a car).
  findTarget(from, dir, maxDeg, range = 80, withCars = false) {
    const g = this.game, P = g.player;
    let best = null, bestCos = Math.cos(maxDeg * DEG);
    const test = (o, y) => {
      _to.set(o.x - from.x, y - from.y, o.z - from.z);
      const d = _to.length();
      if (d > range || d < 1) return;
      const c = _to.dot(dir) / d;
      if (c > bestCos && !g.world.segmentBlocked(P.x, P.z, o.x, o.z)) { bestCos = c; best = o; }
    };
    for (const o of g.officers) if (!o.dead && !o.inactive) test(o, (o.groundY || 0) + 1.25);
    if (withCars) for (const c of g.cars) if ((c.isPolice || c.hostile) && !c.exploded && !c.playerControlled) test(c, (c.y || 0) + 0.9);
    return best;
  }

  // v13: the special car cameras. Returns true when it placed the camera itself.
  carView(dt, car, D, sp) {
    const g = this.game, W = g.world, cam = this.cam, fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    const base = (car.y || 0);
    let fov = 62;
    if (g.carCam === 'hood') {
      const h = car.flies ? 1.7 : car.twoWheel ? 1.45 : Math.max(1.15, car.halfL > 3 ? 2.4 : 1.25);
      let fwd = car.twoWheel ? 0.2 : car.halfL * 0.45;
      fwd = Math.max(0, Math.min(fwd, W.rayCast(car.x, base + h, car.z, fx, 0, fz, fwd + 0.4) - 0.4));   // never inside a wall
      cam.position.set(car.x + fx * fwd, base + h, car.z + fz * fwd);
      const pitch = (car.mesh.rotation.x || 0), roll = (car.mesh.rotation.z || 0);
      cam.up.set(Math.cos(car.yaw) * roll * 0.6, 1, -Math.sin(car.yaw) * roll * 0.6).normalize();
      cam.lookAt(cam.position.x + fx * 10, cam.position.y - 0.6 - pitch * 10, cam.position.z + fz * 10);
      cam.up.set(0, 1, 0);
      fov = 70 + Math.min(12, sp * 0.35) + this.fovKick;
      this.fovKick = moveTowards(this.fovKick, D.boosting ? 12 : 0, 30 * dt);
    } else {
      // Cinematic: a spot ahead beside the road; the camera waits there and follows him as he goes past.
      this.cineT = (this.cineT || 0) - dt;
      const S = this.cine;
      const far = !S || Math.hypot(S.x - car.x, S.z - car.z) > 42 || this.cineT <= 0;
      if (far) {
        const kind = Math.floor(Math.random() * 3), ahead = 14 + Math.min(26, sp * 1.4), side = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 4);
        let x = car.x + fx * ahead - fz * side, z = car.z + fz * ahead + fx * side;
        if (kind === 2) { x = car.x - fz * side * 0.6 - fx * 3; z = car.z + fx * side * 0.6 - fz * 3; }   // close side shot that tracks along
        const gy = W.groundAt(x, z, base + 3);
        this.cine = { x, z, y: Math.max(gy, base) + (kind === 1 ? 6 + Math.random() * 5 : car.flies ? 4 : 1.1), kind, side };
        this.cineT = kind === 2 ? 3.2 : 5.5;
      }
      const C = this.cine;
      if (C.kind === 2) { C.x += (car.x - fz * C.side * 0.6 - fx * 2 - C.x) * Math.min(1, dt * 3); C.z += (car.z + fx * C.side * 0.6 - fz * 2 - C.z) * Math.min(1, dt * 3); }
      if (W.rayCast(C.x, C.y, C.z, (car.x - C.x), (base + 1 - C.y), (car.z - C.z), 1) < 0.98) this.cineT = Math.min(this.cineT, 0.6);   // a wall in the way: cut soon
      cam.position.set(C.x, C.y, C.z);
      cam.lookAt(car.x + fx * 1.5, base + 0.9, car.z + fz * 1.5);
      fov = C.kind === 1 ? 45 : C.kind === 2 ? 58 : 38 + Math.min(14, Math.hypot(C.x - car.x, C.z - car.z) * 0.4);
    }
    if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-6 * dt)); cam.updateProjectionMatrix(); }
    return true;
  }

  update(dt, look) {
    const g = this.game, P = g.player, W = g.world;
    const firing = g.time - P.lastShot < 0.8;
    this.aimBlend = moveTowards(this.aimBlend, P.aiming && !P.inCar ? 1 : 0, 6 * dt);
    this.recoil = Math.max(0, this.recoil - dt * 4);
    // Recoil recovery: after 0.12 s without a shot, 70% of the climb comes back.
    if ((this.recoilAcc || 0) > 0 && g.time - P.lastShot > 0.12) {
      const r = Math.min(this.recoilAcc, this.recoilAcc * dt * 7 + dt * 0.002);
      this.pitch += r * 0.7; this.recoilAcc -= r;
    }
    const S0 = P.sight, zf = lerp(1, S0.fov / 46, this.aimBlend);   // zf: smaller with a bigger zoom
    // Looking down the sight (first person, like PUBG) - not in the middle of a dive or a roll.
    P.fp = this.aimBlend > 0.55 && !P.inCar && P.armed && !P.dive && !(P.rollT > 0);
    P.scopeHide = P.fp;

    // Aim help: slow the camera over a target and follow it a little.
    let slow = 1;
    if (g.aimAssist && !P.inCar && !P.dead && (P.aiming || firing || this.snapT > 0)) {
      this.cam.getWorldDirection(_dir);
      const t = this.findTarget(this.cam.position, _dir, (this.snapT > 0 ? 12 : P.aiming ? 7 : 4.5) * zf);
      if (t) {
        slow = 0.55;
        _to.set(t.x - this.cam.position.x, (t.groundY || 0) + 1.25 - this.cam.position.y, t.z - this.cam.position.z);
        const wantYaw = Math.atan2(_to.x, _to.z), wantPitch = -Math.atan2(_to.y, Math.hypot(_to.x, _to.z));
        const rate = (this.snapT > 0 ? 70 : P.aiming ? 9 : 6) * DEG * dt * zf;
        this.yaw += clamp(angleDiff(this.yaw, wantYaw), -rate, rate);
        this.pitch += clamp(wantPitch - this.pitch, -rate, rate);
      }
    }
    if (this.snapT > 0) this.snapT -= dt;

    const k = 0.12 * DEG * this.sensitivity * lerp(1, this.aimSensitivity * Math.min(1, S0.fov / 44), this.aimBlend) * slow;
    this.yaw -= look.x * k;
    this.pitch += (this.invert ? -look.y : look.y) * k;
    this.lookIdle = Math.abs(look.x) + Math.abs(look.y) > 0.5 ? 0 : this.lookIdle + dt;
    // On foot, running with no camera input: the camera slowly swings in behind him (GTA style).
    if (!P.inCar && !P.aiming && !firing && this.lookIdle > 1.1 && P.speed > 2.2) {
      const d = angleDiff(this.yaw, P.yaw);
      if (Math.abs(d) < 2.0) this.yaw += d * Math.min(1, dt * 1.1);
    }
    // v11.3: climbing a wall - the camera swings in behind him (he may have turned round to the wall) and levels out
    if (P.climbWall && !P.inCar) {
      this.yaw += angleDiff(this.yaw, P.yaw) * Math.min(1, dt * 4.5);
      this.pitch = lerp(this.pitch, 4 * DEG, Math.min(1, dt * 2.5));
    }

    let px, py, pz, wantDist, wantShoulder, fovBase;
    if (P.inCar && g.driving.car) {
      // Chase camera: swings behind the car (looking a little into the slide/turn) unless you look around.
      const car = g.driving.car, D = g.driving, sp = D.speed;
      if (Math.abs(look.x) + Math.abs(look.y) > 0.5) this.carLookT = 1.6;
      this.carLookT -= dt;
      const gunner = g.heliGuns && g.heliGuns.mode === 'gunner';   // v13.1: on the side gun the camera stays where he aims
      if (this.carLookT <= 0 && (sp > 1 || car.flies) && !gunner) {   // (v13.1: a hovering helicopter too - the front gun's cross stays on screen)
        const back = !car.flies && D.vx * Math.sin(car.yaw) + D.vz * Math.cos(car.yaw) < -0.5;
        let behind = back ? car.yaw + Math.PI : car.yaw;
        if (!back && sp > 4) behind += angleDiff(car.yaw, Math.atan2(D.vx, D.vz)) * 0.6 - D.steer * 0.35;   // look into the turn
        this.yaw += angleDiff(this.yaw, behind) * Math.min(1, dt * 3.2);
        this.pitch = lerp(this.pitch, (car.flies ? 15 : 11) * DEG, dt * 2);
      }
      // Big vehicles (bus, truck) get the camera further back and higher. (v12: aircraft a bit more)
      const big = Math.max(0, car.halfL - 2.3);
      px = car.x; py = (car.y || 0) + 1.7 + big * 0.45 + (car.flies ? 1.2 : 0); pz = car.z;   // v12: (car.y) roads up in the hills
      wantDist = (g.carCam === 'far' ? 9.5 : 6.4) + big * 1.6 + Math.min(3, sp * 0.08) + (car.flies ? 4.5 : 0);
      // v13: HOOD view (from the bonnet, looking ahead) and CINEMATIC view (roadside shots that cut every few seconds).
      if (g.carCam === 'hood' || g.carCam === 'cine') { if (this.carView(dt, car, D, sp)) { P.placeViewmodel(dt); return; } }
      wantShoulder = 0;
      this.fovKick = moveTowards(this.fovKick, D.boosting ? 12 : 0, 30 * dt);
      fovBase = 62 + Math.min(14, sp * 0.45) + this.fovKick;
    } else {
      const wantH = P.crouching ? 1.05 : 1.55;
      this.pivotH = lerp(this.pivotH, wantH, 1 - Math.exp(-10 * dt));
      // The camera follows a point that trails him a little: smooth, with a feeling of weight.
      if (!this.pivot || Math.hypot(this.pivot.x - P.x, this.pivot.z - P.z) > 4) this.pivot = { x: P.x, y: P.y, z: P.z };
      const f = 1 - Math.exp(-13 * dt);
      this.pivot.x += (P.x - this.pivot.x) * f; this.pivot.z += (P.z - this.pivot.z) * f;
      this.pivot.y += (P.y - this.pivot.y) * (1 - Math.exp(-9 * dt));
      px = this.pivot.x; py = this.pivot.y + this.pivotH; pz = this.pivot.z;
      // A small bob of the camera with each running step.
      if (P.grounded && P.speed > 3) py += Math.sin(((P.stepDist || 0) / (P.stride || 1)) * Math.PI * 2) * 0.022 * Math.min(1, P.speed / 5.9);
      const ab = Math.min(1, this.aimBlend * 1.8);   // aiming: the camera gets to his eye early
      wantDist = lerp(firing ? 2.6 : 3.4, 0.1, ab);
      if (g.rooms && g.rooms.inside) wantDist = Math.min(wantDist, g.rooms.inside.T.small ? 2.1 : 2.7);   // v13.1: closer in rooms
      wantShoulder = lerp(firing ? 0.6 : 0.5, 0.06, ab);
      fovBase = lerp(P.sprinting && P.speed > 4.5 ? (P.armed ? 65 : 68) : 60, S0.fov, this.aimBlend) + this.fovKick * 0.5 * zf;
      this.fovKick = Math.max(0, this.fovKick - dt * 14);
    }
    this.pitch = clamp(this.pitch, -40 * DEG, 65 * DEG);

    // A scope sways a little with his breathing (much less when crouching).
    let swY = 0, swP = 0;
    if (P.fp && S0.fov < 20) { const a = (P.crouching ? 0.35 : 1) * (S0.fov < 10 ? 0.4 : 0.22) * DEG; swY = Math.sin(g.time * 0.8) * a; swP = Math.sin(g.time * 1.27 + 1) * a * 0.7; }
    const cp = Math.cos(this.pitch + swP), spch = Math.sin(this.pitch + swP);
    const fx = Math.sin(this.yaw + swY), fz = Math.cos(this.yaw + swY);
    const dx = fx * cp, dy = -spch, dz = fz * cp;
    const rx = -fz, rz = fx;

    const side = Math.max(0, W.rayCast(px, py, pz, rx, 0, rz, wantShoulder + 0.22) - 0.22);
    const shoulder = Math.min(wantShoulder, side);
    const sx = px + rx * shoulder, sz = pz + rz * shoulder;
    const hit = W.rayCast(sx, py, sz, -dx, -dy, -dz, wantDist + 0.22);
    const allowed = Math.max(0.4, Math.min(wantDist, hit - 0.22));
    this.dist = allowed < this.dist ? allowed : lerp(this.dist, allowed, 1 - Math.exp(-6 * dt));

    let shx = 0, shy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; shx = (Math.random() - 0.5) * this.shakeT * 0.6; shy = (Math.random() - 0.5) * this.shakeT * 0.6; }
    this.cam.position.set(sx - dx * this.dist + shx, py - dy * this.dist + shy, sz - dz * this.dist);
    // v12: outside Navapur the land goes up and down - keep the camera above the ground.
    const cpos = this.cam.position;
    if (cpos.x < -249 || cpos.x > 249 || cpos.z < -272 || cpos.z > 249) {
      const gy = W.groundAt(cpos.x, cpos.z, py) + 0.45;
      if (cpos.y < gy) cpos.y = gy;
    }
    this.cam.lookAt(this.cam.position.x + dx, this.cam.position.y + dy, this.cam.position.z + dz);

    if (Math.abs(this.cam.fov - fovBase) > 0.02) {
      this.cam.fov = lerp(this.cam.fov, fovBase, 1 - Math.exp(-(P.fp ? 16 : 8) * dt));
      this.cam.updateProjectionMatrix();
    }
    P.placeViewmodel(dt);
  }
}

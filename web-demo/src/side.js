// v12 PHASE 5 - THINGS TO DO in the free world. None of it is a story mission: it only runs in free roam, it never
// changes the story progress, and starting a mission ends whatever is running.
//   JOBS      (jobs.js)    taxi, delivery (scooter / bike), ambulance, fire engine, bus, fishing boat: stop, START JOB
//   RACES     (races.js)   street, bike, boat and heli races from the chequered flags; UNIQUE STUNT JUMPS on the ramps
//   COLLECT   (collect.js) 25 golden coconuts on Kaala Dweep, 25 old coins at the Rajgarh fort
//   MELA      (mela.js)    the fair north of Navapur: cricket nets, kite fight, balloon shooting, a giant wheel
//   SHOPS     (shops12.js) street food carts heal you; clothes, Salim's guns, Ravi's garage (safehouses: places.js)
//   EVENTS    (events12.js) a chain snatcher, goons at a stall, a broken-down car, a wedding baraat
//   PHONE     (phone.js)   map, contacts (Ravi sends a car, Salim sends a gun), missions & activities, settings
import { AmbientPerson } from './ambient.js';
import { randomPersonRig } from './characters.js';
import { CharacterRig } from './characters.js';
import { NAVAPUR, TOWNS } from './geo.js';
import { HALF_ROAD } from './world.js';
import { rupees } from './sideutil.js';
import { writeSave } from './missions.js';
import { t as tr } from './i18n.js';
import { Jobs } from './jobs.js';
import { Races } from './races.js';
import { Collect } from './collect.js';
import { Mela } from './mela.js';
import { Shops } from './shops12.js';
import { StreetEvents } from './events12.js';
import { Phone } from './phone.js';

const $ = (id) => document.getElementById(id);

export class Side {
  constructor(game) {
    this.game = game;
    const s = game.save;
    const S = this.S = s.side = (s.side && typeof s.side === 'object') ? s.side : {};
    for (const k of ['jobs', 'races']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
    for (const k of ['jumps', 'coco', 'relic', 'looks']) if (!Array.isArray(S[k])) S[k] = [];
    this.act = null;          // the job or race that is running
    this.extras = [];         // people put in the street by an activity
    this.kerbCache = {};
    this.card = { el: $('acard'), key: '', offer: null, shown: false };
    this.t = 0;
    this.saveT = 0;
    // The parts. Each one is safe on its own: one that fails to build is left out (the game goes on).
    const part = (name, Make) => { try { return new Make(this); } catch (e) { console.warn('side:', name, e); return null; } };
    this.jobs = part('jobs', Jobs);
    this.races = part('races', Races);
    this.collect = part('collect', Collect);
    this.mela = part('mela', Mela);
    this.shops = part('shops', Shops);
    this.events = part('events', StreetEvents);
    this.phone = part('phone', Phone);
    this.parts = [this.jobs, this.races, this.collect, this.mela, this.shops, this.events].filter(Boolean);
    const sp = $('side-panel');
    if (sp) {
      $('sp-close').addEventListener('click', (e) => { e.stopPropagation(); this.closeOverlay(); });
      sp.addEventListener('pointerdown', (e) => { if (e.target === sp) this.closeOverlay(); });
    }
  }

  get on() { const g = this.game; return g.mode === 'play' && !g.mission; }
  get busy() { return !!this.act; }

  // ---------- every frame (play mode, after the safehouses) ----------
  update(dt, input) {
    const g = this.game;
    this.t += dt;
    for (const p of this.parts) if (p.always) { try { p.always(dt); } catch (e) { /* only looks */ } }
    if (!this.on) {
      if (this.act) this.stop('mission');
      this.hideCard();
      if (g.mission) for (const p of this.parts) if (p.idle) p.idle();
      return;
    }
    if (input.phonePressed && this.phone && !g.player.dead) { this.phone.open(); return; }
    for (const p of this.parts) if (p.update) { try { p.update(dt, input); } catch (e) { console.warn("side update", e); } }
    if (this.act) {
      try { this.act.update(dt, input); } catch (e) { console.warn('activity', e); this.stop('error'); }
    }
    // The card: whatever the parts offer right here (a job, a race, a shop, a stall...).
    let offer = null;
    if (!this.act && !g.player.dead && !(g.free && g.free.near) && !(g.places && g.places.near)) {
      for (const p of this.parts) { if (p.offer) { offer = p.offer(); if (offer) break; } }
    }
    this.showCard(offer);
    if (offer && input.mstartPressed && !offer.off) {
      input.mstartPressed = false;
      try { offer.go(); } catch (e) { console.warn('offer', e); }
      this.card.key = '';
    }
    this.saveT -= dt;
    if (this.saveT <= 0 && this.dirty) { this.saveT = 4; this.dirty = false; writeSave(g.save); }
  }

  // The overlays (phone, shop lists, mela games) run while the world waits (mode 'side').
  overlayUpdate(dt) {
    if (!this.overlay) { this.closeOverlay(); const g = this.game; if (g.mode === 'side') { g.mode = 'play'; g.controls.enabled = true; } return; }
    try {
      if (this.phone && this.phone.isOpen) this.phone.frame(dt);
      if (this.mela && this.mela.mg) this.mela.frame(dt);
    } catch (e) { console.warn('overlay', e); this.closeOverlay(); }
  }

  // ---------- the activity card ----------
  showCard(o) {
    const C = this.card;
    if (!o) { if (C.shown) this.hideCard(); return; }
    const key = o.key + '|' + (o.off ? 1 : 0) + '|' + o.btn + '|' + o.brief;
    if (!C.shown) { C.el.classList.remove('hidden'); C.shown = true; if (this.game.audio.chime) this.game.audio.chime(0.22); }
    if (key !== C.key) {
      C.key = key;
      $('acard-no').textContent = o.no || '';
      $('acard-title').textContent = o.title || '';
      $('acard-brief').textContent = o.brief || '';
      $('acard-go').textContent = o.btn || 'START';
      $('btn-acard').classList.toggle('off', !!o.off);
      C.el.style.borderColor = o.color || '';
    }
    C.offer = o;
  }

  hideCard() { const C = this.card; if (C.el) C.el.classList.add('hidden'); C.shown = false; C.key = ''; C.offer = null; }

  // ---------- running one activity at a time ----------
  begin(act) {
    const g = this.game;
    if (this.act) this.stop('replaced');
    this.act = act;
    g.waypoint = null;
    this.hideCard();
  }

  // why: 'done' | 'fail' | 'quit' | 'mission' | 'error' | 'replaced'
  stop(why = 'quit') {
    const g = this.game, a = this.act;
    this.act = null;
    if (a && a.end) { try { a.end(why); } catch (e) { console.warn('activity end', e); } }
    this.clearExtras();
    g.setMarker(null);
    if (g.special && g.special.side) g.setSpecial(null);
    g.hud.setClock('');
    if (!g.mission && g.mode !== 'menu') this.freeHud();
    this.dirty = true;
  }

  freeHud() {
    const g = this.game, o = g.free && g.free.offer;
    g.hud.setMission(tr('FREE ROAM'), (o ? `Your next mission is the orange M: MISSION ${o.def.id} · ${o.def.title.toUpperCase()}. ` : '')
      + 'Do what you want: jobs (get in a taxi, ambulance, fire engine, bus, scooter or fishing boat), races (chequered flags), the mela, stunt jumps, hidden coconuts and coins. Phone: TAB.');
  }

  // A mission starts / the city resets: everything stops and the street extras go.
  reset() {
    if (this.act) this.stop('mission');
    this.clearExtras();
    for (const p of this.parts) if (p.reset) { try { p.reset(); } catch (e) { console.warn('side reset', e); } }
    this.hideCard();
  }

  // ---------- money ----------
  pay(n, label) {
    const g = this.game;
    if (n <= 0) return;
    g.rewards.addCash(n, label, 'bonus');
    this.dirty = true;
  }

  spend(n) {
    const g = this.game;
    if (g.save.coins < n) { g.hud.toast(`Not enough money - you need ${rupees(n)}`); return false; }
    g.save.coins -= n;
    g.hud.popup(`-${rupees(n)}`, 'cash');
    this.dirty = true;
    return true;
  }

  // ---------- people put in the street for an activity ----------
  extra(x, z, yaw, opts = {}) {
    const g = this.game;
    let rig;
    try { rig = opts.model ? new CharacterRig(opts.model, { castShadow: g.shadows }) : randomPersonRig(g.shadows); } catch (e) { rig = undefined; }
    const p = new AmbientPerson(g, x, z, yaw, { gesture: opts.gesture || 'wait', invincible: opts.invincible ?? true, rig });
    if (opts.fixedY != null) { p.fixedY = opts.fixedY; p.groundY = opts.fixedY; }
    p.mesh.position.set(x, p.groundY, z); p.mesh.rotation.y = yaw;
    p.calm = !!opts.calm;
    p.sideExtra = true;
    g.ambient.push(p);
    this.extras.push(p);
    return p;
  }

  dropExtra(p) {
    if (!p) return;
    const i = this.extras.indexOf(p);
    if (i >= 0) this.extras.splice(i, 1);
    if (!p.removed) p.remove();
  }

  clearExtras() { for (const p of [...this.extras]) this.dropExtra(p); this.extras = []; }

  // ---------- places along the kerb (where a car can stop) ----------
  kerbs(city) {
    if (this.kerbCache[city]) return this.kerbCache[city];
    const g = this.game, W = g.world;
    let out = [];
    if (city === 'navapur') out = W.parkingSpots().filter((k) => k.x > NAVAPUR.x0 + 6 && k.x < NAVAPUR.x1 - 6 && k.z > NAVAPUR.z0 + 30 && k.z < NAVAPUR.z1 - 6);
    else if (TOWNS[city]) {
      const T = TOWNS[city], off = HALF_ROAD - 1.4;
      const busy = (v, lines) => lines.some((L) => Math.abs(v - L) < 11);
      for (const x of T.xs) for (let z = T.zs[0] + 14; z < T.zs[T.zs.length - 1] - 10; z += 16) {
        if (busy(z, T.zs)) continue;
        out.push({ x: x + off, z, yaw: 0, ux: 0, uz: 1 }, { x: x - off, z, yaw: Math.PI, ux: 0, uz: -1 });
      }
      for (const z of T.zs) for (let x = T.xs[0] + 14; x < T.xs[T.xs.length - 1] - 10; x += 16) {
        if (busy(x, T.xs)) continue;
        out.push({ x, z: z - off, yaw: Math.PI / 2, ux: 1, uz: 0 }, { x, z: z + off, yaw: -Math.PI / 2, ux: -1, uz: 0 });
      }
    }
    this.kerbCache[city] = out;
    return out;
  }

  // A kerb place in this city between dMin and dMax metres (straight line) from (x, z); never the same as avoid.
  pickKerb(city, x, z, dMin, dMax, avoid) {
    const list = this.kerbs(city);
    if (!list.length) return null;
    const ok = list.filter((k) => { const d = Math.hypot(k.x - x, k.z - z); return d >= dMin && d <= dMax && (!avoid || Math.hypot(k.x - avoid.x, k.z - avoid.z) > 30); });
    if (ok.length) return ok[Math.floor(Math.random() * ok.length)];
    let best = null, bd = -1;
    for (const k of list) { const d = Math.hypot(k.x - x, k.z - z); if (d <= dMax * 1.5 && d > bd) { bd = d; best = k; } }
    return best || list[Math.floor(Math.random() * list.length)];
  }

  // Is the player's vehicle stopped within r metres of (x, z)?
  stoppedAt(x, z, r, maxSpeed = 2.6) {
    const g = this.game, P = g.player, c = g.driving.car;
    if (!P.inCar || !c) return false;
    return Math.hypot(c.x - x, c.z - z) < r && Math.abs(g.driving.speed) < maxSpeed;
  }

  // The vehicle (or Vikram) - whatever moves.
  me() { const g = this.game, P = g.player; return P.inCar && g.driving.car ? g.driving.car : P; }

  // ---------- pop-up screens (shop lists, the phone, the mela games): the world waits (mode 'side') ----------
  openOverlay(el, onClose) {
    const g = this.game;
    if (g.mode !== 'play' && g.mode !== 'side') return false;
    if (this.overlay && this.overlay.el !== el) this.overlay.el.classList.add('hidden');
    this.overlay = { el, onClose };
    g.mode = 'side';
    g.controls.enabled = false; g.controls.releaseAll();
    document.exitPointerLock?.();
    el.classList.remove('hidden');
    this.hideCard();
    return true;
  }

  closeOverlay() {
    const g = this.game, o = this.overlay;
    if (!o) return;
    this.overlay = null;
    o.el.classList.add('hidden');
    if (o.onClose) { try { o.onClose(); } catch (e) { console.warn('overlay close', e); } }
    if (g.mode === 'side') { g.mode = 'play'; g.controls.enabled = true; g.clock.getDelta(); g.controls.lockMouse(); }
    this.dirty = true;
  }

  // A list with a BUY / WEAR button on every row (shops). spec = { title, sub, rows: () => [{icon,name,desc,btn,off,act}] }
  openList(spec) {
    const el = $('side-panel');
    if (!el) return;
    const draw = () => {
      $('sp-title').textContent = spec.title;
      $('sp-sub').textContent = spec.sub || '';
      $('sp-cash').textContent = rupees(this.game.save.coins);
      const box = $('sp-rows');
      box.textContent = '';
      for (const r of spec.rows()) {
        const row = document.createElement('div'); row.className = 'sp-row';
        const ic = document.createElement('div'); ic.className = 'sp-ic'; ic.textContent = r.icon || '';
        const tx = document.createElement('div'); tx.className = 'sp-tx';
        const nm = document.createElement('b'); nm.textContent = r.name;
        const ds = document.createElement('span'); ds.textContent = r.desc || '';
        tx.append(nm, ds);
        row.append(ic, tx);
        if (r.btn) {
          const b = document.createElement('button'); b.className = 'sp-btn' + (r.off ? ' off' : ''); b.textContent = r.btn;
          b.addEventListener('click', (e) => { e.stopPropagation(); if (r.off || !r.act) return; try { r.act(); } catch (er) { console.warn('shop', er); } draw(); });
          row.append(b);
        }
        box.append(row);
      }
    };
    this.listDraw = draw;
    draw();
    this.openOverlay(el, () => { this.listDraw = null; });
  }

  // ---------- the big map ----------
  mapIcons(icon, text, sc, X, Y) {
    for (const p of this.parts) if (p.mapIcons) { try { p.mapIcons(icon, text, sc, X, Y); } catch (e) { /* the map never breaks */ } }
  }

  // ---------- the phone's list of things to do ----------
  progress() {
    const out = [];
    for (const p of this.parts) if (p.progress) { try { out.push(...p.progress()); } catch (e) { /* */ } }
    return out;
  }
}

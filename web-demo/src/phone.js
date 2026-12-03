// v12 PHONE (TAB on a PC, the phone button on a touch screen). Free roam only; the world waits while it is open.
//   MAP        the big map
//   CONTACTS   RAVI (mechanic) parks a car next to you · SALIM (dealer) sends a gun by courier · MUMMY (just to talk)
//   TO DO      the next story mission and every job, race, collectible, shop and mela game - tap one for GPS
//   SETTINGS   the settings screen
import { rupees, pickOne, cityOf } from './sideutil.js';
import { GUNS } from './shops12.js';
import { WEAPONS } from './weapons.js';
import { CAR_COLORS } from './vehicles.js';

const MUMMY = [
  'Beta, khaana khaya? Don\'t eat outside food every day.',
  'Where are you? Come home early today, okay?',
  'Your Sharma uncle\'s son got a government job. And you?',
  'Beta, wear a helmet on that bike. I worry.',
  'Don\'t keep bad company. Love you, beta.',
];
const RAVI_CARS = [['sedan', 'a clean sedan'], ['sports', 'a sports car (don\'t ask where from)'], ['hatchback', 'a small hatchback'], ['suv', 'a big SUV']];

export class Phone {
  constructor(side) {
    this.side = side; this.game = side.game;
    const el = this.el = document.createElement('div');
    el.id = 'phone'; el.className = 'hidden';
    el.innerHTML = '<div class="ph-body"><div class="ph-status"><span id="ph-time"></span><span id="ph-cash"></span></div>'
      + '<div id="ph-screen"></div><div class="ph-bar"><button id="ph-back" aria-label="Back">◀</button><button id="ph-home" aria-label="Home">●</button><button id="ph-close" aria-label="Close">✕</button></div></div>';
    document.body.appendChild(el);
    this.screen = el.querySelector('#ph-screen');
    el.querySelector('#ph-back').addEventListener('click', (e) => { e.stopPropagation(); if (this.page === 'home') this.close(); else this.show(this.parent || 'home'); });
    el.querySelector('#ph-home').addEventListener('click', (e) => { e.stopPropagation(); this.show('home'); });
    el.querySelector('#ph-close').addEventListener('click', (e) => { e.stopPropagation(); this.close(); });
    el.addEventListener('pointerdown', (e) => { if (e.target === el) this.close(); });
    window.addEventListener('keydown', (e) => { if (this.isOpen && e.key === 'Tab') { e.preventDefault(); this.close(); } });
    this.t = 0; this.raviT = 0;
  }

  get isOpen() { return this.side.overlay && this.side.overlay.el === this.el; }

  open() {
    if (!this.side.openOverlay(this.el, () => {})) return;
    this.show('home');
    if (this.game.audio.click) this.game.audio.click();
  }

  close() { if (this.isOpen) this.side.closeOverlay(); }

  frame(dt) {
    this.t -= dt;
    this.raviT -= dt;
    if (this.t > 0) return;
    this.t = 1;
    const g = this.game, A = g.atmo;
    let clock = '';
    try { const h = A && A.hour != null ? A.hour : new Date().getHours() + new Date().getMinutes() / 60; clock = `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; } catch (e) { clock = ''; }
    this.el.querySelector('#ph-time').textContent = clock;
    this.el.querySelector('#ph-cash').textContent = rupees(g.save.coins);
  }

  // ---------- pages ----------
  show(page) {
    this.page = page; this.parent = page === 'home' ? null : page === 'salim' ? 'contacts' : 'home';
    this.t = 0; this.frame(0);
    const S = this.screen; S.textContent = '';
    if (page === 'home') {
      const grid = document.createElement('div'); grid.className = 'ph-apps';
      for (const [id, icon, name, col] of [['map', '🗺️', 'MAP', '#2f8f5b'], ['contacts', '📞', 'CONTACTS', '#2a6fb3'], ['todo', '⭐', 'TO DO', '#e07b1e'], ['settings', '⚙️', 'SETTINGS', '#555c66']]) {
        const b = document.createElement('button'); b.className = 'ph-app';
        const ic = document.createElement('span'); ic.className = 'ph-ic'; ic.textContent = icon; ic.style.background = col;
        const nm = document.createElement('span'); nm.textContent = name;
        b.append(ic, nm);
        b.addEventListener('click', (e) => { e.stopPropagation(); this.app(id); });
        grid.append(b);
      }
      const tip = document.createElement('div'); tip.className = 'ph-tip';
      tip.textContent = 'Free roam: do anything, anytime. Missions are optional.';
      S.append(this.head('CITY THIEF'), grid, tip);
    } else if (page === 'contacts') {
      S.append(this.head('CONTACTS'));
      this.rows(S, [
        { icon: '🔧', name: 'RAVI (mechanic)', desc: 'Parks a car right next to you', btn: `CALL ${rupees(500)}`, off: this.raviT > 0 || this.game.save.coins < 500, act: () => this.callRavi() },
        { icon: '🔫', name: 'SALIM (dealer)', desc: 'Guns by courier (shop price + ₹300)', btn: 'CALL', act: () => this.show('salim') },
        { icon: '👩', name: 'MUMMY', desc: 'Just to talk', btn: 'CALL', act: () => { this.close(); this.game.hud.toast(`Mummy: "${pickOne(MUMMY)}"`, 4.5); } },
      ]);
    } else if (page === 'salim') {
      const g = this.game, P = g.player;
      S.append(this.head('SALIM'), this.note('"Bolo boss, kya chahiye? My boy brings it on his scooter - ₹300 extra."'));
      this.rows(S, GUNS.map(([id, price, label]) => {
        const W = WEAPONS[id], cost = price + 300;
        return { icon: '🔫', name: label || W.name, desc: P.slotOf(id) ? 'You have it - more bullets' : '', btn: rupees(cost), off: g.save.coins < cost,
          act: () => { if (!this.side.spend(cost)) return; P.pickGun(id, id === 'pistol' ? { mag: 0, reserve: 48 } : undefined); this.close(); g.hud.toast(`Salim's boy rides up on a scooter: "${W.name}, boss. Salim bhai says enjoy."`, 4); if (g.audio.reload) g.audio.reload(0.6, W.kind === 'side' ? 'pistol' : 'rifle'); } };
      }));
    } else if (page === 'todo') {
      const g = this.game;
      S.append(this.head('THINGS TO DO'));
      const list = [];
      const o = g.free && g.free.offer;
      if (o) list.push({ icon: '🟠', name: `MISSION ${o.def.id}: ${o.def.title.toUpperCase()}`, desc: 'The next story mission (orange M)', btn: 'GPS', act: () => this.gps(o.x, o.z) });
      let group = '';
      for (const r of this.side.progress()) {
        if (r.group !== group) { group = r.group; list.push({ sep: group }); }
        list.push({ icon: r.icon, name: r.name, desc: r.value || '', btn: r.x != null ? 'GPS' : '', act: r.x != null ? () => this.gps(r.x, r.z) : null });
      }
      this.rows(S, list);
    }
  }

  app(id) {
    const g = this.game;
    if (id === 'map') { this.close(); g.openMap(); return; }
    if (id === 'settings') { this.close(); g.pause(); const b = document.getElementById('btn-pause-settings'); if (b) b.click(); return; }
    this.show(id);
  }

  head(text) { const h = document.createElement('div'); h.className = 'ph-head'; h.textContent = text; return h; }
  note(text) { const n = document.createElement('div'); n.className = 'ph-note'; n.textContent = text; return n; }

  rows(S, list) {
    const box = document.createElement('div'); box.className = 'ph-list';
    for (const r of list) {
      if (r.sep) { const s = document.createElement('div'); s.className = 'ph-sep'; s.textContent = r.sep; box.append(s); continue; }
      const row = document.createElement('div'); row.className = 'ph-row';
      const ic = document.createElement('span'); ic.className = 'ph-ri'; ic.textContent = r.icon || '';
      const tx = document.createElement('span'); tx.className = 'ph-rt';
      const b1 = document.createElement('b'); b1.textContent = r.name;
      const s1 = document.createElement('small'); s1.textContent = r.desc || '';
      tx.append(b1, s1); row.append(ic, tx);
      if (r.btn) {
        const b = document.createElement('button'); b.className = 'ph-btn' + (r.off ? ' off' : ''); b.textContent = r.btn;
        b.addEventListener('click', (e) => { e.stopPropagation(); if (!r.off && r.act) { try { r.act(); } catch (er) { console.warn('phone', er); } } });
        row.append(b);
      }
      box.append(row);
    }
    S.append(box);
  }

  gps(x, z) {
    const g = this.game;
    g.waypoint = { x, z };
    this.close();
    g.hud.toast('GPS set - follow the line on the mini-map.', 2.5);
  }

  // RAVI: a car on the kerb nearby (in a city), or beside you on open ground.
  callRavi() {
    const g = this.game, P = g.player, side = this.side;
    if (P.inCar) { this.close(); g.hud.toast('Ravi: "You already have a gaadi, bhai!"', 3); return; }
    const city = cityOf(P.x, P.z);
    let spot = null;
    if (city) {
      const list = side.kerbs(city).filter((k) => { const d = Math.hypot(k.x - P.x, k.z - P.z); return d > 8 && d < 45 && !g.cars.some((c) => !c.wrecked && Math.hypot(c.x - k.x, c.z - k.z) < 5.5); });
      list.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
      spot = list[0] || null;
    }
    if (!spot) {
      const W = g.world;
      for (let i = 0; i < 16 && !spot; i++) {
        const a = P.yaw + Math.PI / 2 + i * 0.4, d = 5 + (i % 3) * 2, x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
        if (W.isDeepWater && W.isDeepWater(x, z, 99)) continue;
        if (Math.abs(W.groundAt(x, z) - W.groundAt(P.x, P.z)) > 1.2) continue;
        if (W.pathBlocked && W.pathBlocked(P.x, P.z, x, z, 1.4)) continue;
        if (g.cars.some((c) => !c.wrecked && Math.hypot(c.x - x, c.z - z) < 5.5)) continue;
        spot = { x, z, yaw: P.yaw };
      }
    }
    if (!spot) { this.close(); g.hud.toast('Ravi: "No place to park here, bhai - try a bigger road."', 3.5); return; }
    if (!side.spend(500)) return;
    const [type, what] = pickOne(RAVI_CARS);
    const car = g.spawnParkedCar(type, pickOne(CAR_COLORS), spot.x, spot.z, spot.yaw);
    if (car) car.fleet = true;   // stays where Ravi left it
    this.raviT = 60;
    this.close();
    g.waypoint = { x: spot.x, z: spot.z };
    g.hud.toast(`Ravi: "Gaadi aa gayi! ${what}, keys inside. Parked right there."`, 4);
  }
}

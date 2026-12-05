// HUD: mini-map (turns with the camera, GPS route, police search circle), full-screen map
// (tap to set a waypoint), compass, wanted stars, mission panel, timer, weapon + ammo, health,
// car speed + nitro, context buttons (ENTER / PICK UP), subtitles, messages, hit effects.
import * as THREE from 'three';
import { WEAPONS, GUN_ICONS, SIGHTS } from './weapons.js';
import { t as tr, localTask, localNext, localLast, localAct, getLang, trLine, trName } from './i18n.js';
import { BOUNDS, LABELS as WLABELS, PLACES, NAVAPUR } from './geo.js';
import { groundColor } from './terrain.js';
const $ = (id) => document.getElementById(id);
const _v3 = new THREE.Vector3();

// Scope reticles (drawn in a lens 200 wide, middle at 0,0). 2X: red dot in a ring. 4X: a red chevron
// with bullet-drop marks. 8X: fine cross-hairs with thick posts and range dots (a sniper scope).
const RETICLES = {
  x2: '<circle r="15" fill="none" stroke="#ff3030" stroke-width="0.9" opacity="0.9"/><circle r="1.7" fill="#ff2a2a"/>'
    + '<path d="M0 -15v-5M0 15v5M-15 0h-5M15 0h5" stroke="#ff3030" stroke-width="1.2"/>',
  x4: '<path d="M-100 0h86M14 0h86M0 9v91" stroke="#111" stroke-width="0.9"/>'
    + '<path d="M-5 22h10M-4 32h8M-3 42h6M-2 52h4" stroke="#111" stroke-width="1.1"/>'
    + '<path d="M0 0l-5.5 9h2.6L0 3.6 2.9 9h2.6z" fill="#ff2a2a" stroke="#600" stroke-width="0.3"/>',
  x8: '<path d="M-100 0h100h100M0 -100v200" stroke="#111" stroke-width="0.45"/>'
    + '<path d="M-100 0h48M52 0h48M0 52v48M0 -100v48" stroke="#111" stroke-width="3.2"/>'
    + [10, 20, 30, 40].map((d) => `<circle cx="${d}" r="1.1"/><circle cx="${-d}" r="1.1"/><circle cy="${d}" r="1.1"/><circle cy="${-d}" r="1.1"/>`).join('')
    + '<circle r="0.9" fill="#ff2a2a"/>',
};

// The whole city drawn once into a picture (fast: one drawImage per frame).
const MAP = { x0: -282, z0: -300, x1: 282, z1: 282, s: 1.6 };
// v12: the whole world (all four places) in one smaller picture: 0.5 pixel per metre.
const WMAP = { x0: BOUNDS.x0, z0: BOUNDS.z0, x1: BOUNDS.x1, z1: BOUNDS.z1, s: 0.5 };
const MAP_COLORS = { water: '#2f6f8f', sand: '#cdb88f', block: '#5a5f57', park: '#4f7a3c', road: '#a3a6ae', building: '#2b2f36' };
const LABELS = [
  ['MARINE DRIVE', 0, -244], ['NAVAPUR BAY', 0, -286], ['DOWNTOWN', 0, -37.5], ['BAZAAR', -187.5, -112.5], ['BAZAAR', 112.5, -112.5],
  ['BAZAAR', 37.5, 112.5], ['PARK', -112.5, 37.5], ['GARDENS', 187.5, 37.5], ['TOWERS', 112.5, 112.5], ['NORTH PARK', -37.5, 187.5],
  ['WAREHOUSE', -37.5, 37.5], ['OLD TOWN', -150, 150], ['OLD TOWN', 150, 187.5],
];

// v13.1: each speaker's name has its own colour in the subtitles (Vikram yellow, Ravi blue, police red ...).
const SUB_COL = { VIKRAM: '#ffd23a', RAVI: '#5ab8ff', RANA: '#ff6b5e', 'POLICE RADIO': '#ff6b5e', POLICE: '#ff6b5e', 'THE COMMISSIONER': '#ff6b5e', SUNNY: '#c9a0ff', KAALI: '#ff8a3d' };
const SUB_PAL = ['#7dff8a', '#ff8ad8', '#ffa64d', '#8af0ff', '#c9a0ff', '#ff9d9d', '#b8ff5a', '#ffe08a'];
function subColor(who) {
  const k = String(who || '').toUpperCase().replace(/\s*\(.*\)$/, '');
  if (SUB_COL[k]) return SUB_COL[k];
  let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
  return SUB_PAL[h % SUB_PAL.length];
}

export class Hud {
  constructor(game) {
    this.game = game;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.root = $('hud');
    this.map = $('minimap'); this.mapSize = 150;
    this.map.width = this.mapSize * this.dpr; this.map.height = this.mapSize * this.dpr;
    this.ctx = this.map.getContext('2d');
    this.compass = $('compass');
    this.compass.width = 300 * this.dpr; this.compass.height = 27 * this.dpr;
    this.cctx = this.compass.getContext('2d');
    this.el = {
      status: $('status'), big: $('big-msg'), fps: $('fps'), stars: $('stars'), cross: $('crosshair'),
      hit: $('hitmarker'), aim: $('btn-aim'), crouch: $('btn-crouch'), slots: [$('btn-slot1'), $('btn-slot2'), $('btn-slot3')], scope: $('scope'), scopeSvg: document.querySelector('#scope svg'), scopeZoom: document.querySelector('#scope .zoom'), reddot: $('reddot'), sightBtn: $('btn-sight'), ring: $('reload-ring'),
      dmg: $('dmg-nums'), kf: $('killfeed'),
      reloading: $('reloading'), health: $('health-fill'), carHealth: $('car-health-fill'), speedo: $('speedo'),
      enter: $('btn-enter'), pickup: $('btn-pickup'), objective: $('objective-text'), mTitle: $('mission-title'),
      timer: $('timer'), money: $('money'), subtitle: $('subtitle'), hurt: $('hurt'), panel: $('mission-panel'),
      boost: $('boost-fill'), toast: $('toast'), bigmap: $('bigmap'), bigCanvas: $('bigmap-canvas'),
      popups: $('popups'), drift: $('drift-hud'), progress: $('progress'), progLabel: $('progress-label'), progFill: $('progress-fill'),
      boss: $('bossbar'), bossName: $('boss-name'), bossFill: $('boss-fill'), race: $('race-hud'), raceBig: $('race-pos'), raceSub: $('race-sub'),
      count: $('countdown'), card: $('mission-card'), rank: $('rankup'), armor: $('armor-fill'), takedown: $('btn-takedown'),
      dmgDir: $('dmg-dir'), tip: $('tip-card'), tipTitle: $('tip-title'), tipText: $('tip-text'),
    };
    this.dmgArrows = []; this.tipT = 0;
    if (this.el.tip) $('tip-ok').addEventListener('click', () => { this.tipT = 0; this.el.tip.classList.add('hidden'); });
    this.bigT = 0; this.frames = 0; this.fpsT = 0; this.flashT = 0; this.flash = false; this.toastT = 0;
    this.ppm = 0.8;
    this.cache = {};
    this.subQueue = []; this.subT = 0;
    this.el.subtitle.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.skipSub(); });   // v13.1: tap = skip the line
    this.hurtT = 0; this.hitT = 0;
    this.el.lowhp = $('lowhp'); this.el.hpBar = $('health'); this.beatT = 0;   // v13.1
    this.route = null; this.routeT = 0; this.routeFor = null;
    this.buildMapImage();
    this.buildWorldImage();
    this.bm = { x: 0, z: 0, sc: 0.5 }; this.ptrs = new Map(); this.drag = null;
    $('map-wrap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); game.openMap(); });
    // v12 big map: drag to move, pinch / mouse wheel / + - to zoom, tap = waypoint, tap a safehouse = fast travel.
    const bc = this.el.bigCanvas;
    bc.addEventListener('pointerdown', (e) => this.bmDown(e));
    bc.addEventListener('pointermove', (e) => this.bmMove(e));
    bc.addEventListener('pointerup', (e) => this.bmUp(e));
    bc.addEventListener('pointercancel', (e) => this.bmUp(e, true));
    bc.addEventListener('wheel', (e) => { e.preventDefault(); this.bmZoom(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY); }, { passive: false });
    const tapBtn = (id, fn) => { const b = $(id); if (b) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); }); };
    tapBtn('bm-in', () => this.bmZoom(1.6)); tapBtn('bm-out', () => this.bmZoom(1 / 1.6));
    tapBtn('bm-me', () => { const P = game.player; this.bm.x = P.x; this.bm.z = P.z; this.drawBigMap(); });
    tapBtn('bm-travel-no', () => $('bm-travel').classList.add('hidden'));
    tapBtn('bm-travel-go', () => this.travelGo());
    $('bigmap-close').addEventListener('pointerdown', (e) => { e.stopPropagation(); game.closeMap(); });
    // v10.1: STEPS opens the whole mission, step by step (and Vikram says the current step again).
    $('btn-steps').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggleSteps(undefined, 0, true); });
    $('step-list').addEventListener('pointerdown', (e) => e.stopPropagation());   // (the game's touch controls ignore it; it can scroll)
    $('step-list').addEventListener('click', (e) => { e.stopPropagation(); this.toggleSteps(false); });   // tap the list: close it
  }

  buildMapImage() {
    const W = Math.round((MAP.x1 - MAP.x0) * MAP.s), H = Math.round((MAP.z1 - MAP.z0) * MAP.s);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#3b4136'; g.fillRect(0, 0, W, H);
    g.setTransform(MAP.s, 0, 0, MAP.s, -MAP.x0 * MAP.s, -MAP.z0 * MAP.s);
    const rects = this.game.world.mapRects;
    for (const kind of ['water', 'sand', 'block', 'park', 'road', 'building']) {
      g.fillStyle = MAP_COLORS[kind];
      for (const r of rects) if (r.kind === kind) g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
    }
    this.mapImage = c;
  }

  // v12: the whole world - land colours with hill shading, towns, highways, village roads, the railway, and
  // Navapur's own detailed picture on top. Built once (about 0.1-0.3 s).
  buildWorldImage() {
    const W = this.game.world, T = W.terrain;
    const cw = Math.round((WMAP.x1 - WMAP.x0) * WMAP.s), ch = Math.round((WMAP.z1 - WMAP.z0) * WMAP.s);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d');
    g.fillStyle = '#2f6f8f'; g.fillRect(0, 0, cw, ch);
    if (T) {
      const STEP = 8, nx = Math.ceil((WMAP.x1 - WMAP.x0) / STEP), nz = Math.ceil((WMAP.z1 - WMAP.z0) / STEP);
      const lc = document.createElement('canvas'); lc.width = nx; lc.height = nz;
      const lg = lc.getContext('2d'), img = lg.createImageData(nx, nz), D = img.data;
      const gam = (v) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, v)), 0.4545));
      for (let j = 0; j < nz; j++) {
        const z = WMAP.z0 + (j + 0.5) * STEP;
        for (let i = 0; i < nx; i++) {
          const x = WMAP.x0 + (i + 0.5) * STEP, h = T.height(x, z), w = T.water(x, z), k = (j * nx + i) * 4;
          D[k + 3] = 255;
          if (h < w + 0.05) {   // water: darker where it is deep
            const deep = Math.min(1, (w + 0.05 - h) / 9);
            D[k] = 58 - deep * 26; D[k + 1] = 128 - deep * 42; D[k + 2] = 158 - deep * 32;
            continue;
          }
          const hx = T.height(x + STEP, z) - T.height(x - STEP, z), hz = T.height(x, z + STEP) - T.height(x, z - STEP);
          const c = groundColor(T, x, z, h, Math.hypot(hx, hz) / (2 * STEP));
          const shade = Math.max(0.6, Math.min(1.35, 1 - (hx + hz) / (2 * STEP) * 1.4));   // light from the north-west
          D[k] = gam(c[0] * shade); D[k + 1] = gam(c[1] * shade); D[k + 2] = gam(c[2] * shade);
        }
      }
      lg.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = true;
      g.drawImage(lc, 0, 0, nx * STEP * WMAP.s, nz * STEP * WMAP.s);
    }
    g.setTransform(WMAP.s, 0, 0, WMAP.s, -WMAP.x0 * WMAP.s, -WMAP.z0 * WMAP.s);
    const away = (r) => r.x1 < NAVAPUR.x0 - 20 || r.x0 > NAVAPUR.x1 + 20 || r.z1 < NAVAPUR.z0 - 20 || r.z0 > NAVAPUR.z1 + 20;
    for (const kind of ['block', 'park', 'road', 'building']) {
      g.fillStyle = MAP_COLORS[kind];
      for (const r of W.mapRects) if (r.kind === kind && away(r)) g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0);
    }
    if (T) {
      g.lineCap = 'round'; g.lineJoin = 'round';
      const path = (pts) => { g.beginPath(); g.moveTo(pts[0].x, pts[0].z); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].z); };
      for (const L of T.lines) {
        if (L.rail) continue;
        path(L.pts);
        g.strokeStyle = 'rgba(20,22,26,0.55)'; g.lineWidth = Math.max(L.w + 3, 9); g.stroke();
        g.strokeStyle = L.dirt ? '#c4a173' : L.fast > 1.6 ? '#f0c463' : '#d3d6dc'; g.lineWidth = Math.max(L.w, 6); g.stroke();
      }
      const rail = T.lines.find((L) => L.rail);
      if (rail) {
        path(rail.pts); g.strokeStyle = '#2c2c32'; g.lineWidth = 6; g.stroke();
        g.setLineDash([14, 12]); g.strokeStyle = '#eeeeee'; g.lineWidth = 2.6; g.stroke(); g.setLineDash([]);
      }
    }
    // Navapur: its own detailed picture.
    g.setTransform(1, 0, 0, 1, 0, 0);
    const sx = (NAVAPUR.x0 - MAP.x0) * MAP.s, sy = (NAVAPUR.z0 - MAP.z0) * MAP.s, sw = (NAVAPUR.x1 - NAVAPUR.x0) * MAP.s, sh = (NAVAPUR.z1 - NAVAPUR.z0) * MAP.s;
    g.drawImage(this.mapImage, sx, sy, sw, sh, (NAVAPUR.x0 - WMAP.x0) * WMAP.s, (NAVAPUR.z0 - WMAP.z0) * WMAP.s, sw / MAP.s * WMAP.s, sh / MAP.s * WMAP.s);
    this.worldImage = cv;
  }

  set(key, el, value, prop = 'textContent') {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    el[prop] = value;
  }

  showBig(text, color, seconds) {
    const b = this.el.big;
    b.textContent = tr(text); b.style.color = color; b.style.setProperty('--c', color);   // in the player's language when we have it
    b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    this.bigT = seconds;
  }

  // Small message under the stars (roadblock ahead, new car, ...).
  toast(text, seconds = 2.6) {
    const t = this.el.toast;
    t.textContent = tr(text); t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    this.toastT = seconds;   // (v10.9: a warning stays longer - time to read a whole sentence)
  }

  // Sutli bombs left (the BOMB button hides at 0).
  setBombs(n) {
    const b = $('btn-bomb'), c = $('bomb-count');
    if (c) c.textContent = n;
    if (b) b.classList.toggle('hidden', !(n > 0));
  }
  // "STEP 3/9": every mission is one step after another (v9.5 tasks, v10.1 numbered steps). A tick when done.
  setTask(text) {
    const e = this.el.task || (this.el.task = $('task-no'));
    if (!e) return;
    e.textContent = typeof text === 'number' ? `TASK ${text}` : text; e.className = '';
    void e.offsetWidth; e.className = 'pop';
    if (this.game.audio && this.game.audio.chime) this.game.audio.chime(0.35);
  }
  taskDone(text) {
    const e = this.el.task || (this.el.task = $('task-no'));
    if (!e) return;
    e.textContent = typeof text === 'number' ? `TASK ${text} ✓` : text; e.className = '';
    void e.offsetWidth; e.className = 'done pop';
  }

  // v10.1: the mission step by step. info = { n, N, next, plan } from the mission (null = no mission):
  // NEXT ▸ the step after this one, and the list of all steps (done ✓ / NOW / to do) behind STEPS.
  setSteps(info) {
    const E = this.stepEl || (this.stepEl = { next: $('next-step'), list: $('step-list'), btn: $('btn-steps') });
    if (!info || !info.N) {
      E.next.classList.add('hidden'); E.btn.classList.add('hidden'); E.list.classList.add('hidden'); E.btn.classList.remove('open');
      this.el.panel.classList.remove('has-steps', 'steps-open'); this.stepsOpen = false; this.stepsKey = ''; clearTimeout(this.stepsT);
      this.hideHow();
      return;
    }
    E.btn.classList.remove('hidden'); this.el.panel.classList.add('has-steps');
    const nx = info.next ? localNext(info.next.label) : localLast();
    if (E.next.textContent !== nx) E.next.textContent = nx;
    E.next.classList.remove('hidden');
    const key = `${info.n}/${info.N}/${info.plan.length}/${getLang()}`;
    if (key === this.stepsKey) return;
    this.stepsKey = key;
    E.list.textContent = '';
    let n = 0;
    for (const p of info.plan) {
      const li = document.createElement('li');
      if (p.head) { li.className = 'head'; li.textContent = p.act ? localAct(p.act) : p.head; E.list.appendChild(li); continue; }
      n++;
      li.className = n < info.n ? 'done' : n === info.n ? 'now' : '';
      const b = document.createElement('b'); b.textContent = n < info.n ? '✓' : String(n);
      li.appendChild(b); li.appendChild(document.createTextNode(localTask(p.label)));
      E.list.appendChild(li);
      // v10.3: under the step being done - HOW to do it.
      if (n === info.n && info.how && info.how.lines.length) {
        const h = document.createElement('li'); h.className = 'howli';
        for (const l of info.how.lines) { const d = document.createElement('div'); d.textContent = l; h.appendChild(d); }
        E.list.appendChild(h);
      }
    }
    if (this.stepsOpen) this.scrollToNow();
  }
  // v10.3: the help box (left, under the map): HOW to do the current task. sec = how long it stays.
  showHow(h, sec = 10) {
    const box = this.howEl || (this.howEl = $('howbox'));
    if (!box || !h || !h.lines || !h.lines.length) return;
    box.textContent = '';
    const t = document.createElement('div'); t.className = 'ht'; t.textContent = `❓ ${h.title}`; box.appendChild(t);
    const ol = document.createElement('ol');
    for (const l of h.lines) { const li = document.createElement('li'); li.textContent = l; ol.appendChild(li); }
    box.appendChild(ol);
    box.classList.remove('hidden', 'pop'); void box.offsetWidth; box.classList.add('pop');
    clearTimeout(this.howT); this.howT = setTimeout(() => box.classList.add('hidden'), sec * 1000);
  }
  hideHow() { clearTimeout(this.howT); const box = this.howEl || $('howbox'); if (box) box.classList.add('hidden'); }
  scrollToNow() {
    const E = this.stepEl, now = E && E.list.querySelector('.now');
    if (now) E.list.scrollTop = Math.max(0, now.offsetTop - E.list.clientHeight / 2 + now.offsetHeight / 2);
  }
  // Open / close the list. sec > 0: close again by itself (the plan at the start of a mission).
  // ask: Vikram says the current step again (the player tapped STEPS).
  toggleSteps(open = !this.stepsOpen, sec = 0, ask = false) {
    const E = this.stepEl || (this.stepEl = { next: $('next-step'), list: $('step-list'), btn: $('btn-steps') });
    if (E.btn.classList.contains('hidden')) open = false;
    this.stepsOpen = open;
    E.list.classList.toggle('hidden', !open); E.btn.classList.toggle('open', open); this.el.panel.classList.toggle('steps-open', open);
    clearTimeout(this.stepsT);
    if (open) { this.scrollToNow(); if (sec > 0) this.stepsT = setTimeout(() => this.toggleSteps(false), sec * 1000); }
    if (open && ask && this.game.mission && this.game.voice) this.game.voice.repeatObjective();
  }

  setMission(title, objective) {
    const tn = this.el.task || (this.el.task = $('task-no'));
    if (tn) tn.className = 'hidden';
    this.setSteps(null);
    this.el.mTitle.textContent = title;
    this.setObjective(objective);
  }

  // "ACT 2/3 · THE JOB · 03:12" under the mission title ('' hides it).
  setClock(text) {
    const e = this.clockEl || (this.clockEl = document.getElementById('mission-clock'));
    if (!e) return;
    if (e.textContent !== text) e.textContent = text;
    e.classList.toggle('hidden', !text);
  }

  setObjective(text) {
    const o = this.el.objective;
    if (o.textContent !== text) {
      // A new objective is shown in full (highlighted) for a few seconds, then shrinks to 2 lines.
      o.textContent = text;
      this.el.panel.classList.add('fresh');
      clearTimeout(this.freshT);
      this.freshT = setTimeout(() => { this.el.panel.classList.remove('fresh'); document.documentElement.style.setProperty('--mp-h', this.el.panel.offsetHeight + 6 + 'px'); }, 7000);
    }
    requestAnimationFrame(() => document.documentElement.style.setProperty('--mp-h', this.el.panel.offsetHeight + 6 + 'px'));
  }

  // Subtitles: [[speaker, text], ...] shown one after another.
  // v13.1: a small see-through strip at the bottom: at most 2 lines at a time (a long line comes in parts),
  // the speaker's name in their own colour, in the player's language (Hindi / Telugu lines are spoken in that
  // language too). It sits where it covers no button, the mini-map or the crosshair. Tap it to skip the line.
  say(lines) {
    for (const l of lines) if (l && l[1]) this.subQueue.push({ who: l[0] || '', text: String(l[1]) });
    if (this.subT <= 0) this.nextSub();
  }
  nextSub() {
    const el = this.el.subtitle;
    let l = this.subQueue.shift();
    if (!l) { el.classList.add('hidden'); this.subT = 0; return; }
    if (!l.cont) {   // a new line: translate it, say it once, cut it into 2-line parts
      const loc = trLine(l.text), V = this.game.voice;
      const parts = this.subParts(trName(l.who), loc);
      const spoken = !!(V && V.enabled && (loc !== l.text ? V.say(l.who, loc, { prio: 3, lang: getLang(), en: l.text }) : V.say(l.who, l.text, { prio: 3 })));
      this.subQueue.unshift(...parts.slice(1).map((t, i, a) => ({ who: l.who, text: t, cont: true, last: i === a.length - 1, spoken })));
      l = { who: l.who, text: parts[0], last: parts.length === 1, spoken };
    }
    const name = trName(l.who), b = document.createElement('b');
    b.textContent = name ? name + ':' : ''; b.style.color = subColor(l.who);
    el.replaceChildren(...(name ? [b] : []), document.createTextNode((name ? ' ' : '') + l.text));
    el.classList.remove('hidden');
    const n = l.text.length;
    this.subT = l.spoken ? Math.max(1.3, n * (l.last ? 0.04 : 0.055)) : Math.max(2.2, n * 0.065);   // the last part waits for the voice (update)
  }
  // Cut a line into parts of at most 2 lines for the strip's width (measured with the strip's own font).
  subParts(name, text) {
    const w = this.placeSub() - 20;
    const c = (this.subCtx ||= document.createElement('canvas').getContext('2d')), st = getComputedStyle(this.el.subtitle);
    const font = `${st.fontSize} ${st.fontFamily}`;
    c.font = `800 ${font}`; const nameW = name ? c.measureText(name + ': ').width : 0;
    c.font = `600 ${font}`;
    const words = text.split(/\s+/).filter(Boolean), parts = [];
    let part = [], lines = 1, x = nameW;
    for (const wd of words) {
      const ww = c.measureText(wd + ' ').width;
      if (x + ww > w && part.length) {
        if (lines === 2) { parts.push(part.join(' ')); part = []; lines = 1; x = nameW; } else { lines = 2; x = 0; }
      }
      part.push(wd); x += ww;
    }
    if (part.length) parts.push(part.join(' '));
    return parts.length ? parts : [text];
  }
  // Find the lowest free band at the bottom of the screen (no buttons, joystick, mini-map or crosshair) and put
  // the strip there. Returns its width in pixels.
  placeSub() {
    const el = this.el.subtitle, s = el.style, W = innerWidth, H = innerHeight;
    const reset = () => { s.left = s.width = s.bottom = s.transform = s.transformOrigin = s.maxWidth = ''; };
    if (document.body.classList.contains('cutscene') || W < 50) { reset(); return Math.min(W * 0.8, 700); }
    const lh = parseFloat(getComputedStyle(el).fontSize) * 1.35, h = lh * 2 + 10;
    const rects = [];
    for (const q of document.querySelectorAll('#hud .hud-btn, #btn-weapon, #map-wrap, #interact, #health, #armor, #speedo, #car-health, #stick-base, #heli-cross, #mission-panel, #choice, #mstart, #rhythm')) {
      const r = q.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const cs = getComputedStyle(q);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) continue;
      rects.push(r);
    }
    rects.push({ left: W / 2 - 46, right: W / 2 + 46, top: H / 2 - 46, bottom: H / 2 + 46 });   // the crosshair
    const maxW = Math.min(640, W * 0.72), minW = Math.min(W * 0.4, 330), M = 8;
    for (let b = 8; b < H - h - 50; b += 4) {
      const top = H - b - h, bot = H - b;
      const iv = rects.filter((r) => r.bottom > top - 3 && r.top < bot + 3).map((r) => [r.left - M, r.right + M]).sort((p, q) => p[0] - q[0]);
      let x = 12, best = null;
      const gap = (a, z) => { if (z - a < minW) return; const mid = Math.min(Math.max(W / 2, a + 1), z - 1), d = Math.abs(mid - W / 2); if (!best || d < best.d || (d === best.d && z - a > best.z - best.a)) best = { a, z, d }; };
      for (const [a, z] of iv) { if (a > x) gap(x, a); x = Math.max(x, z); }
      gap(x, W - 12);
      if (best) {
        const w = Math.min(maxW, best.z - best.a), x0 = Math.min(Math.max(W / 2 - w / 2, best.a), best.z - w);
        const flip = document.body.classList.contains('lefty') && !document.body.classList.contains('editing');   // (the HUD is mirrored)
        const cx = x0 + w / 2;   // centred on its band, as wide as the words (at most the band)
        s.transform = s.transformOrigin = ''; s.width = 'max-content'; s.maxWidth = Math.round(w) + 'px';
        s.left = Math.round(flip ? W - cx : cx) + 'px'; s.bottom = b + 'px';
        return w;
      }
    }
    reset(); return Math.min(W * 0.8, 700);
  }
  skipSub() {
    const V = this.game.voice;
    if (V && V.skip) V.skip();
    while (this.subQueue[0] && this.subQueue[0].cont) this.subQueue.shift();
    this.subT = 0; this.nextSub();
  }
  clearSubs() { this.subQueue = []; this.subT = 0; this.el.subtitle.classList.add('hidden'); }

  // Hit: red screen edges (stronger for a big hit) and, v13, an arrow on the screen edge pointing at who hit him.
  hurt(fromX, fromZ, amount = 10) {
    this.hurtT = 0.35 + Math.min(0.3, amount / 60);
    const e = this.el.hurt;
    e.style.opacity = Math.min(1, 0.45 + amount / 35).toFixed(2);
    e.classList.remove('hidden');
    const P = this.game.player;
    if (!this.el.dmgDir || !Number.isFinite(fromX) || !Number.isFinite(fromZ) || Math.hypot(fromX - P.x, fromZ - P.z) < 0.8) return;   // a fall or a blast at his feet: no arrow
    let a = this.dmgArrows.find((r) => r.t > 0 && Math.hypot(r.x - fromX, r.z - fromZ) < 3);
    if (!a) a = this.dmgArrows.find((r) => r.t <= 0);
    if (!a && this.dmgArrows.length < 4) { const el = document.createElement('div'); el.className = 'dmg-arrow'; this.el.dmgDir.append(el); a = { el, t: 0 }; this.dmgArrows.push(a); }
    if (!a) a = this.dmgArrows.reduce((p, q) => (p.t < q.t ? p : q));
    a.x = fromX; a.z = fromZ; a.t = 1.6; a.k = Math.min(1, 0.55 + amount / 30);
  }
  // A one-time tip card (main.js tipOnce decides when).
  showTip(title, text) {
    if (!this.el.tip) return;
    this.el.tipTitle.textContent = title; this.el.tipText.textContent = text;   // v13.4: tips are English (menus / help)
    this.el.tip.classList.remove('hidden'); this.tipT = 9;
  }
  // White X = hit, yellow = headshot, red = kill.
  hitMarker(kill, head) {
    const e = this.el.hit;
    this.hitT = 0.22; e.classList.toggle('kill', !!kill); e.classList.toggle('head', !!head && !kill);
    e.classList.remove('hidden'); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = '';
  }
  // A number floats up where the bullet hit.
  damageNumber(point, n, head, kill) {
    const box = this.el.dmg;
    if (!box || box.children.length > 8) return;
    _v3.copy(point).project(this.game.camera);
    if (_v3.z > 1) return;
    const d = document.createElement('div');
    d.className = 'dmg' + (kill ? ' kill' : head ? ' head' : '');
    d.textContent = n;
    d.style.left = ((_v3.x + 1) / 2 * 100 + (Math.random() - 0.5) * 3) + '%';
    d.style.top = ((1 - _v3.y) / 2 * 100) + '%';
    d.addEventListener('animationend', () => d.remove());
    box.appendChild(d);
  }
  // Kill feed: "VIKRAM [gun] SWAT OFFICER  HEADSHOT".
  killFeed(target, gunName, head) {
    const box = this.el.kf;
    if (!box) return;
    while (box.children.length > 2) box.firstChild.remove();
    const who = target.bossName ? target.bossName.toUpperCase() : target.swat ? 'SWAT OFFICER' : target.gang ? 'GANG MEMBER' : target.isOfficer ? 'POLICE OFFICER' : 'ENEMY';
    const id = Object.keys(WEAPONS).find((k) => WEAPONS[k].name === gunName) || 'pistol';
    const d = document.createElement('div');
    d.className = 'kf';
    d.innerHTML = `VIKRAM<svg viewBox="0 0 24 12"><path d="${GUN_ICONS[id]}"/></svg>${who}${head ? '<span class="hs">HEADSHOT</span>' : ''}`;
    d.addEventListener('animationend', (e) => { if (e.animationName === 'kfout') d.remove(); });
    box.appendChild(d);
  }

  // ---------- Juice: pop-ups, meters, cards ----------
  // Floating reward text (+₹500, HEADSHOT, DOUBLE KILL...).
  popup(text, kind = 'cash') {
    const box = this.el.popups;
    while (box.children.length > 5) box.firstChild.remove();
    const d = document.createElement('div');
    d.className = 'pop ' + kind; d.textContent = text;
    d.addEventListener('animationend', () => d.remove());
    box.appendChild(d);
  }
  setDrift(points, mult = 1) {
    const e = this.el.drift;
    if (!points) { e.classList.add('hidden'); return; }
    e.classList.remove('hidden');
    e.innerHTML = `DRIFT <b>${Math.round(points).toLocaleString('en-IN')}</b>${mult > 1 ? ` <i>x${mult}</i>` : ''}`;
  }
  setProgress(label, frac, color = '#ffc531') {
    const E = this.el;
    E.progress.classList.remove('hidden');
    this.set('pl', E.progLabel, label);
    E.progFill.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
    E.progFill.style.background = color;
    this.progressOn = true;
  }
  hideProgress() { this.el.progress.classList.add('hidden'); this.progressOn = false; }
  setBoss(name, frac) {
    const E = this.el;
    if (!name) { E.boss.classList.add('hidden'); return; }
    E.boss.classList.remove('hidden');
    this.set('bn', E.bossName, name);
    E.bossFill.style.width = Math.round(Math.max(0, frac) * 100) + '%';
  }
  setRace(big, sub) {
    const E = this.el;
    if (!big) { E.race.classList.add('hidden'); return; }
    E.race.classList.remove('hidden');
    this.set('rb', E.raceBig, big); this.set('rs', E.raceSub, sub || '');
  }
  countdown(text) {
    const c = this.el.count;
    c.textContent = text; c.classList.remove('hidden');
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    clearTimeout(this.countT); this.countT = setTimeout(() => c.classList.add('hidden'), 900);
  }
  // Big cinematic title when a mission starts.
  card(small, title, brief) {
    const c = this.el.card;
    c.innerHTML = `<div class="small">${small}</div><div class="title">${title}</div><div class="brief">${brief}</div>`;
    c.classList.remove('hidden');
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    clearTimeout(this.cardT); this.cardT = setTimeout(() => c.classList.add('hidden'), 3600);
  }
  rankUp(rank) {
    const r = this.el.rank;
    r.innerHTML = `<div class="small">RANK UP!</div><div class="title">${rank.name}</div>${rank.perk ? `<div class="perk">Unlocked: ${rank.perk}</div>` : ''}`;
    r.classList.remove('hidden');
    r.style.animation = 'none'; void r.offsetWidth; r.style.animation = '';
    clearTimeout(this.rankT); this.rankT = setTimeout(() => r.classList.add('hidden'), 3800);
  }

  // Where the GPS leads: the waypoint you set on the map, else the mission marker.
  get goal() { const g = this.game; return g.waypoint || g.marker || (!g.mission && g.freeOffer) || null; }

  update(dt) {
    const g = this.game, D = g.dispatch, P = g.player, E = this.el;

    // Mode: on foot / in car.
    const flying = P.inCar && g.driving.car && g.driving.car.flies, mode = P.inCar ? (flying ? 'fly' : 'car') : 'foot';
    if (this.cache.mode !== mode) {
      this.cache.mode = mode; this.root.classList.toggle('car', P.inCar); this.root.classList.toggle('foot', !P.inCar); document.body.classList.toggle('in-car', P.inCar);
      // v12: flying - the DRIFT button is UP (climb), BOOST is DOWN
      document.body.classList.toggle('flying', !!flying);
      const hbB = document.getElementById('btn-handbrake'), bbB = document.getElementById('btn-boost');
      const hb = hbB && hbB.querySelector('span'), bb = bbB && bbB.querySelector('span');
      if (hb) hb.textContent = flying ? 'UP' : 'DRIFT';
      if (bb) bb.textContent = flying ? 'DOWN' : 'BOOST';
      if (hbB) hbB.dataset.label = flying ? 'UP' : 'BRAKE';
      if (bbB) bbB.dataset.label = flying ? 'DOWN' : 'BOOST';
      if (flying && !g.save.flyTold) { g.save.flyTold = 1; this.toast('FLYING: GAS = forward, UP / DOWN = height, arrows = turn. No button = it hovers.', 7); }
    }
    this.root.classList.toggle('free', !g.mission);

    // Chase status: how to escape.
    let s = '', color = '#fff';
    if (D.active && D.arrestT > 0) {
      // A cop has him: the one-minute fight.
      s = `${tr('FIGHT BACK!')} ${Math.ceil(D.arrestT)}s · ${tr('beat the cops or get away')}`; color = '#ff3b30';
    } else if (D.responding) {
      // v10: the police are on the way - this is the time to finish the job or get ready.
      const left = Math.max(0, Math.ceil(D.respondT));
      s = `🚓 ${tr('COPS IN')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${D.losingTask() ? tr('leave the red circle to lose them') : tr('finish the job - a new SIM or shirt can lose them')}`; color = '#ffb020';   // short first part: phones show only ~20 letters
    } else if (D.active && D.graceLeft > 0 && D.sinceSeen < 1 && !D.lullOn) {
      // The first 2 minutes after the police arrive: they cannot kill or arrest him yet.
      const left = Math.ceil(D.graceLeft);
      s = `🛡 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${tr('police can\'t stop you yet - take them down!')}`; color = '#7dd3ff';
    } else if (D.active && D.lullOn) {
      // The breather: the police backup comes when this reaches 0:00.
      const left = Math.max(0, Math.ceil(D.lullT));
      s = `${tr('BACKUP IN')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${tr('finish the job fast!')}`; color = '#ffb020';
    } else if (D.active) {
      const T = D.target;
      const outside = Math.hypot(T.x - D.circle.x, T.z - D.circle.z) > D.circle.r;
      if (D.sinceSeen < 1) { s = tr(D.stars >= 2 ? 'UNDER FIRE · get out of sight' : 'SPOTTED · run, don\'t get caught'); color = '#ff6a5c'; }
      else if (outside) { s = `${tr('OUT OF AREA · hide')} ${Math.max(0, D.escapeTime - D.outsideT).toFixed(1)}s`; color = '#7dff8a'; }
      else { s = `${tr('HIDDEN · leave red circle')} ${Math.ceil(D.loseTime - D.sinceSeen)}s`; color = '#ffd633'; }
    }
    if (this.cache.status !== s) { this.cache.status = s; E.status.textContent = s; E.status.style.color = color; E.status.style.setProperty('--c', color); E.status.classList.toggle('on', !!s); }

    // Wanted stars.
    const lost = D.active && !D.responding && D.sinceSeen >= 1;   // blinking stars = they lost sight of him
    const key = D.stars * 10 + (lost ? 1 : 0);
    if (this.cache.stars !== key) {
      this.cache.stars = key;
      [...E.stars.children].forEach((el, i) => el.classList.toggle('on', i < D.stars));
      E.stars.classList.toggle('blink', lost);
    }

    // Gun slots (1 + 2 main guns, 3 pistol): picture, name, bullets, its sight; the one in his hands is lit.
    for (let n = 1; n <= 3; n++) {
      const el = E.slots[n - 1], id = P.slots[n];
      if (!el) continue;
      const sd = id ? P.sightOf[id] || WEAPONS[id].sight : '';
      const key = id ? `${id}|${P.ammo[id].mag}|${P.ammo[id].reserve}|${P.weapon === id ? 1 : 0}|${sd}` : 'empty';
      if (this.cache['slot' + n] === key) continue;
      this.cache['slot' + n] = key;
      el.classList.toggle('empty', !id); el.classList.toggle('on', !!id && P.weapon === id);
      el.querySelector('path').setAttribute('d', id ? GUN_ICONS[id] : '');
      el.querySelector('.nm').textContent = id ? WEAPONS[id].name : n === 3 ? 'PISTOL' : 'EMPTY';
      el.querySelector('.am').textContent = id ? `${P.ammo[id].mag} | ${P.ammo[id].reserve}` : n === 3 ? '-' : 'PICK UP';
      const tag = el.querySelector('.sg'); if (tag) tag.textContent = id && sd !== 'iron' ? SIGHTS[sd].label : '';
      el.classList.toggle('low', !!id && P.ammo[id].mag <= Math.ceil(WEAPONS[id].mag * 0.2));
    }
    // Empty hands: FIRE = PUNCH (a fist on the button), no crosshair lines.
    if (this.cache.armed !== P.armed) { this.cache.armed = P.armed; this.root.classList.toggle('unarmed', !P.armed); }
    // SIGHT button: shown when the gun in his hands has more than one sight to choose from.
    const sid = P.sightId, sKey = P.armed && P.sightChoices().length > 1 ? SIGHTS[sid].label : '';
    if (this.cache.sightBtn !== sKey) { this.cache.sightBtn = sKey; E.sightBtn.classList.toggle('hidden', !sKey); E.sightBtn.querySelector('b').textContent = sKey; }
    E.reloading.classList.toggle('hidden', P.reloadT <= 0);
    // Reload circle + crosshair (opens with spread, red over an enemy, red dot / scope while aiming).
    if (P.reloadT > 0 && !P.inCar) { E.ring.classList.remove('hidden'); E.ring.style.setProperty('--p', (1 - P.reloadT / (P.reloadTotal || 1)).toFixed(3)); }
    else E.ring.classList.add('hidden');
    const cam3 = g.camera3p, w = P.weaponDef, ads = cam3.aimBlend;
    const fovR = (g.camera.fov * Math.PI) / 360;
    const gap = Math.max(3, Math.min(70, (P.spreadNow / Math.tan(fovR)) * (innerHeight / 2)));
    const gapPx = Math.round(gap) + 'px';
    if (this.cache.gap !== gapPx) { this.cache.gap = gapPx; E.cross.style.setProperty('--gap', gapPx); }
    this.crossT = (this.crossT || 0) - dt;
    if (this.crossT <= 0) {
      this.crossT = 0.1;
      g.camera.getWorldDirection(_v3);
      const t = !P.inCar && !P.dead ? cam3.findTarget(g.camera.position, _v3, ads > 0.5 ? 1.0 : 1.6, w.range) : null;
      E.cross.classList.toggle('enemy', !!t);
    }
    // Looking down the sight there is no crosshair: the iron sight, the red dot or the scope is the aim.
    const fp = P.fp && !P.inCar, scopeOn = fp && ads > 0.85 && !!RETICLES[sid];
    if (this.cache.reticle !== sid && RETICLES[sid]) { this.cache.reticle = sid; E.scopeSvg.innerHTML = RETICLES[sid]; E.scopeZoom.textContent = SIGHTS[sid].label; }
    E.scope.classList.toggle('hidden', !scopeOn);
    E.reddot.classList.toggle('hidden', !(fp && sid === 'dot' && ads > 0.8));
    E.cross.classList.toggle('gone', fp);
    this.set('hp', E.health.style, Math.max(0, P.health / P.maxHealth * 100).toFixed(0) + '%', 'width');
    this.set('ar', E.armor.style, Math.max(0, Math.min(100, P.armor / 60 * 100)).toFixed(0) + '%', 'width');
    E.health.classList.toggle('low', P.health < 35);
    // v13.1: below 25% - red screen edges and a heartbeat; a green '+' pulses by the bar while health refills.
    const lowHp = !P.dead && P.health > 0 && P.health < P.maxHealth * 0.25 && g.mode === 'play';
    if (this.lowOn !== lowHp && E.lowhp) { this.lowOn = lowHp; E.lowhp.classList.toggle('on', lowHp); }
    const regen = !!P.regenOn && g.mode === 'play';
    if (this.regenShown !== regen && E.hpBar) { this.regenShown = regen; E.hpBar.classList.toggle('regen', regen); }
    if (lowHp) { this.beatT -= dt; if (this.beatT <= 0) { this.beatT = 0.62 + (P.health / P.maxHealth) * 1.4; try { g.audio.heartbeat(); } catch (e) { /* (sound is optional) */ } } } else this.beatT = 0;
    this.set('money', E.money, '₹ ' + g.save.coins.toLocaleString('en-IN'));

    // Car.
    if (P.inCar && g.driving.car) {
      const fc = g.driving.car;   // v12: aircraft also show their height above the ground
      this.set('kmh', E.speedo, fc.flies ? `${g.driving.kmh}<span>km/h · ${Math.max(0, Math.round(fc.y - (g.driving.groundY ?? fc.y)))} m up</span>` : `${g.driving.kmh}<span>km/h</span>`, 'innerHTML');
      const car = g.driving.car, ch = car.health;
      this.set('ch', E.carHealth.style, Math.max(0, Math.min(100, ch)).toFixed(0) + '%', 'width');
      // v10.9: the car bar turns orange when it is badly damaged and flashes red when it is about to blow.
      this.set('chc', E.carHealth, car.wrecked || ch <= 15 ? 'crit' : ch <= 35 ? 'low' : '', 'className');
      this.set('boost', E.boost.style, Math.round(g.driving.nitro * 100) + '%', 'width');
      E.boost.classList.toggle('on', g.driving.boosting);
    }

    // Context buttons.
    const canEnter = !P.inCar && !P.dead && g.mode === 'play' && (!!(g.rooms && g.rooms.near) || !!g.driving.nearestCar(P.x, P.z));
    E.enter.classList.toggle('hidden', !canEnter);
    // PICK UP shows what it is (the gun's name).
    const pk = !P.inCar && !P.dead ? g.pickups.near(P.x, P.z) : null;
    E.pickup.classList.toggle('hidden', !pk);
    const pl = pk ? (WEAPONS[pk.type] ? WEAPONS[pk.type].name : 'PICK UP') : '';
    if (this.cache.pickLbl !== pl) { this.cache.pickLbl = pl; const sp = E.pickup.querySelector('span'); if (sp) sp.textContent = pl; E.pickup.classList.toggle('gun', !!(pk && WEAPONS[pk.type])); }
    // TAKEDOWN (behind an unaware guard) or FIGHT (a cop or gangster right next to him).
    const fight = !g.takedownTarget && !!g.punchTarget, tdKey = (g.takedownTarget ? 't' : fight ? 'f' : '-') + tr('FIGHT');
    if (this.cache.takedown !== tdKey) {
      this.cache.takedown = tdKey;
      E.takedown.classList.toggle('hidden', !g.takedownTarget && !fight);
      E.takedown.classList.toggle('fight', fight);
      const sp = E.takedown.querySelector('span'); if (sp) sp.textContent = tr(fight ? 'FIGHT' : 'TAKEDOWN');
    }

    E.aim.classList.toggle('active', P.aiming);
    E.crouch.classList.toggle('active', P.crouching);

    // Timer.
    const m = g.mission;
    if (m && m.timeLeft !== null && !m.done) {
      const t = Math.max(0, Math.ceil(m.timeLeft));
      this.set('timer', E.timer, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
      E.timer.classList.remove('hidden');
      E.timer.classList.toggle('low', t <= 20);
    } else E.timer.classList.add('hidden');

    if (this.bigT > 0) { this.bigT -= dt; if (this.bigT <= 0) E.big.classList.add('hidden'); }
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) E.toast.classList.add('hidden'); }
    if (this.subT > 0) {
      this.subT -= dt;
      if (this.subT <= 0) { const V = this.game.voice, nx = this.subQueue[0]; if (!(nx && nx.cont) && V && V.cur && V.cur.prio === 3 && V.speaking) this.subT = 0.05; else this.nextSub(); }
    }
    if (this.hurtT > 0) { this.hurtT -= dt; if (this.hurtT <= 0) E.hurt.classList.add('hidden'); }
    if (this.tipT > 0) { this.tipT -= dt; if (this.tipT <= 0) E.tip.classList.add('hidden'); }
    if (this.dmgArrows.length) {   // the arrows turn with the camera, so they keep pointing at the shooter
      const m = this.game.camera.matrixWorld.elements, P = this.game.player;
      let fx = -m[8], fz = -m[10]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      const rx = m[0], rz = m[2];
      for (const r of this.dmgArrows) {
        if (r.t <= 0) { if (r.on) { r.on = false; r.el.style.opacity = '0'; } continue; }
        r.t -= dt; r.on = true;
        const dx = r.x - P.x, dz = r.z - P.z;
        r.el.style.transform = `rotate(${Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz).toFixed(3)}rad)`;
        r.el.style.opacity = (Math.min(1, r.t / 0.5) * r.k).toFixed(2);
      }
    }
    if (this.hitT > 0) { this.hitT -= dt; if (this.hitT <= 0) E.hit.classList.add('hidden'); }

    this.flashT -= dt;
    if (this.flashT <= 0) { this.flashT = 0.3; this.flash = !this.flash; }
    this.updateRoute(dt);
    this.drawMap(dt);
    this.drawCompass();
  }

  // GPS: road route to the goal, worked out once a second.
  updateRoute(dt) {
    const g = this.game, goal = this.goal, P = g.player;
    this.routeT -= dt;
    if (!goal || Math.hypot(goal.x - P.x, goal.z - P.z) < 30) { this.route = null; return; }
    if (this.routeT > 0 && this.routeFor && Math.hypot(goal.x - this.routeFor.x, goal.z - this.routeFor.z) < 8) return;
    this.routeT = 1; this.routeFor = { x: goal.x, z: goal.z };
    const net = g.network, car = g.driving.car;
    const from = car ? net.nearest(car.x, car.z, Math.sin(car.yaw), Math.cos(car.yaw)) : net.nearest(P.x, P.z);
    const to = net.nearest(goal.x, goal.z);
    const path = from >= 0 && to >= 0 ? net.findPath(from, to) : null;
    this.route = path ? path.map((i) => net.nodes[i]) : null;
  }

  drawMap(dt) {
    const g = this.game, P = g.player, c = this.ctx, S = this.mapSize, D = g.dispatch;
    const wantPpm = P.inCar ? Math.max(0.45, 0.8 - g.driving.speed * 0.012) : 0.8;
    this.ppm += (wantPpm - this.ppm) * Math.min(1, dt * 2);
    const k = this.ppm;
    const yaw = g.camera3p.yaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const a = -fz * k, b = -fx * k, cc = fx * k, d = -fz * k;
    const cx = S / 2, cy = S / 2;
    const e = cx - (a * P.x + cc * P.z), f = cy - (b * P.x + d * P.z);
    const R = this.dpr;
    c.setTransform(R, 0, 0, R, 0, 0);
    c.fillStyle = '#2f6f8f'; c.fillRect(0, 0, S, S);
    const ms = MAP.s, ws = WMAP.s;
    if (this.worldImage) {   // v12: the whole world, then Navapur's sharper picture when he is near it
      c.setTransform(R * a / ws, R * b / ws, R * cc / ws, R * d / ws, R * (a * WMAP.x0 + cc * WMAP.z0 + e), R * (b * WMAP.x0 + d * WMAP.z0 + f));
      c.drawImage(this.worldImage, 0, 0);
    }
    if (!this.worldImage || (P.x > NAVAPUR.x0 - 160 && P.x < NAVAPUR.x1 + 160 && P.z > NAVAPUR.z0 - 160 && P.z < NAVAPUR.z1 + 160)) {
      c.setTransform(R * a / ms, R * b / ms, R * cc / ms, R * d / ms, R * (a * MAP.x0 + cc * MAP.z0 + e), R * (b * MAP.x0 + d * MAP.z0 + f));
      if (this.worldImage) {
        const sx = (NAVAPUR.x0 - MAP.x0) * ms, sy = (NAVAPUR.z0 - MAP.z0) * ms, sw = (NAVAPUR.x1 - NAVAPUR.x0) * ms, sh = (NAVAPUR.z1 - NAVAPUR.z0) * ms;
        c.drawImage(this.mapImage, sx, sy, sw, sh, sx, sy, sw, sh);
      } else c.drawImage(this.mapImage, 0, 0);
    }
    c.setTransform(a * R, b * R, cc * R, d * R, e * R, f * R);
    if (g.railway && g.railway.pos) { const T = g.railway.pos; c.fillStyle = '#3d7bff'; c.strokeStyle = '#fff'; c.lineWidth = 1.2 / k; c.beginPath(); c.arc(T.x, T.z, 5 / k, 0, Math.PI * 2); c.fill(); c.stroke(); }
    // Police search circle (not while they are still on the way - unless the task is to get away from them).
    if (D.active && (!D.responding || D.losingTask())) {
      c.fillStyle = D.sinceSeen < 1 ? 'rgba(255,40,40,0.22)' : 'rgba(255,60,60,0.14)';
      c.strokeStyle = this.flash ? 'rgba(255,70,70,0.95)' : 'rgba(80,120,255,0.95)'; c.lineWidth = 2 / k;
      c.beginPath(); c.arc(D.circle.x, D.circle.z, D.circle.r, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    // GPS route.
    if (this.route && this.route.length > 1) {
      c.strokeStyle = g.waypoint ? '#c86bff' : g.marker ? '#ffc531' : '#ff8a1f'; c.lineWidth = 3.5 / k; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(P.x, P.z);
      for (const n of this.route) c.lineTo(n.x, n.z);
      c.stroke();
    }
    for (const p of g.pickups.list) { c.fillStyle = p.type === 'health' ? '#ff6b6b' : p.type === 'ammo' ? '#8fff6b' : p.type.startsWith('sight_') ? '#6fd3ff' : '#ffc531'; c.fillRect(p.x - 2 / k, p.z - 2 / k, 4 / k, 4 / k); }
    for (const p of g.policeCars) {
      if (p.inactive) continue;
      c.fillStyle = p.pursuing || p.roadblock ? (this.flash ? '#ff2a2a' : '#2a5cff') : '#4d7dff';
      c.beginPath(); c.arc(p.x, p.z, 5 / k, 0, Math.PI * 2); c.fill();
    }
    // Guards' eyes (stealth): what they can see.
    for (const o of g.officers) {
      if (o.dead || !o.guard || o.guard.alerted) continue;
      c.fillStyle = o.guard.seen > 0.12 ? 'rgba(255,210,30,0.35)' : 'rgba(255,255,255,0.18)';
      const range = P.crouching ? 10 : 18;
      c.beginPath(); c.moveTo(o.x, o.z);
      c.arc(o.x, o.z, range, Math.PI / 2 - o.yaw - 0.96, Math.PI / 2 - o.yaw + 0.96);
      c.closePath(); c.fill();
    }
    for (const o of g.officers) { if (o.dead) continue; c.fillStyle = o.boss ? '#ffc531' : o.gang ? '#ff3b30' : '#ff5a4d'; c.beginPath(); c.arc(o.x, o.z, (o.boss ? 4.5 : 3.2) / k, 0, Math.PI * 2); c.fill(); }
    for (const cr of g.cars) { if (!cr.hostile || cr.exploded) continue; c.fillStyle = '#ff3b30'; c.fillRect(cr.x - 3.5 / k, cr.z - 3.5 / k, 7 / k, 7 / k); }
    for (const pn of g.pins || []) { c.fillStyle = pn.color; c.strokeStyle = '#000'; c.lineWidth = 1 / k; c.beginPath(); c.arc(pn.x, pn.z, 4 / k, 0, Math.PI * 2); c.fill(); c.stroke(); }
    if (D.heli) { c.fillStyle = '#fff'; c.beginPath(); c.arc(D.heli.x, D.heli.z, 5 / k, 0, Math.PI * 2); c.fill(); }
    // Mission marker + waypoint (clamped to the edge if far away).
    c.setTransform(R, 0, 0, R, 0, 0);
    const pin = (mk, color, letter) => {
      let mx = a * mk.x + cc * mk.z + e, my = b * mk.x + d * mk.z + f;
      const ddx = mx - cx, ddy = my - cy, dl = Math.hypot(ddx, ddy), lim = S / 2 - 8;
      if (dl > lim) { mx = cx + ddx / dl * lim; my = cy + ddy / dl * lim; }
      c.fillStyle = color; c.strokeStyle = '#000'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(mx, my, letter ? 7.5 : 6, 0, Math.PI * 2); c.fill(); c.stroke();
      if (letter) { c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, mx, my + 0.5); c.textBaseline = 'alphabetic'; }
    };
    if (g.freeOffer && !g.mission) pin(g.freeOffer, '#ff8a1f', 'M');   // v10.3: the next mission
    if (g.marker) pin(g.marker, '#ffc531');
    if (g.waypoint) pin(g.waypoint, '#c86bff');
    const pfx = Math.sin(P.yaw), pfz = Math.cos(P.yaw);
    const ax = a * pfx + cc * pfz, ay = b * pfx + d * pfz, al = Math.hypot(ax, ay) || 1;
    const ux = ax / al, uy = ay / al;
    c.fillStyle = '#ffffff'; c.strokeStyle = '#000'; c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cx + ux * 9, cy + uy * 9);
    c.lineTo(cx - ux * 6 - uy * 6, cy - uy * 6 + ux * 6);
    c.lineTo(cx - ux * 3, cy - uy * 3);
    c.lineTo(cx - ux * 6 + uy * 6, cy - uy * 6 - ux * 6);
    c.closePath(); c.fill(); c.stroke();
  }

  // ---------- Full-screen map (north up; v12: the whole world, drag + zoom) ----------
  bigMapLayout() {
    const cv = this.el.bigCanvas, R = this.dpr;
    const w = window.innerWidth, h = window.innerHeight;
    if (cv.width !== Math.round(w * R) || cv.height !== Math.round(h * R)) { cv.width = Math.round(w * R); cv.height = Math.round(h * R); }
    const B = this.bm;
    // North (+z) is up on screen; in this world east is -x, so x grows to the LEFT.  X = ox - x * sc, Y = oy - z * sc.
    return { sc: B.sc, ox: w / 2 + B.x * B.sc, oy: h / 2 + B.z * B.sc, w, h };
  }

  bmFit() { return Math.min((window.innerWidth - 20) / (WMAP.x1 - WMAP.x0), (window.innerHeight - 20) / (WMAP.z1 - WMAP.z0)); }
  bmClamp() {
    const B = this.bm, fit = this.bmFit();
    B.sc = Math.max(fit, Math.min(5, B.sc));
    B.x = Math.max(WMAP.x0, Math.min(WMAP.x1, B.x)); B.z = Math.max(WMAP.z0, Math.min(WMAP.z1, B.z));
  }

  // Opens on the player, zoomed in on the area around him (zoom out to see all four places).
  openBigMap() {
    const P = this.game.player, car = this.game.driving.car, T = P.inCar && car ? car : P;
    this.bm.x = T.x; this.bm.z = T.z;
    if (!this.bmUsed) this.bm.sc = 0.75;
    this.bmUsed = true;
    this.bmClamp();
    const t = $('bm-travel'); if (t) t.classList.add('hidden');
    this.drawBigMap();
  }

  bmZoom(f, X, Y) {
    const B = this.bm, w = window.innerWidth, h = window.innerHeight;
    if (X === undefined) { X = w / 2; Y = h / 2; }
    const x = B.x - (X - w / 2) / B.sc, z = B.z - (Y - h / 2) / B.sc;
    B.sc *= f; this.bmClamp();
    B.x = x + (X - w / 2) / B.sc; B.z = z + (Y - h / 2) / B.sc; this.bmClamp();
    this.drawBigMap();
  }

  bmDown(e) {
    e.preventDefault(); e.stopPropagation();
    try { this.el.bigCanvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.ptrs.size === 1) this.drag = { moved: 0, t: performance.now(), x: e.clientX, y: e.clientY };
    else { this.drag = null; this.pinch = this.pinchInfo(); }
  }
  pinchInfo() { const [a, b] = [...this.ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, sc: this.bm.sc }; }
  bmMove(e) {
    const p = this.ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.ptrs.size === 1 && this.drag) {
      this.drag.moved += Math.hypot(dx, dy);
      if (this.drag.moved > 6) { this.bm.x += dx / this.bm.sc; this.bm.z += dy / this.bm.sc; this.bmClamp(); this.drawBigMap(); }
    } else if (this.ptrs.size === 2 && this.pinch) {
      const q = this.pinchInfo(), want = this.pinch.sc * q.d / this.pinch.d;
      this.bmZoom(want / this.bm.sc, q.x, q.y);
    }
  }
  bmUp(e, cancel) {
    const had = this.ptrs.delete(e.pointerId);
    if (!had) return;
    e.preventDefault(); e.stopPropagation();
    if (this.ptrs.size < 2) this.pinch = null;
    const d = this.drag;
    if (!cancel && d && this.ptrs.size === 0 && d.moved <= 6 && performance.now() - d.t < 700) this.bmTap(e.clientX, e.clientY);
    if (this.ptrs.size === 0) this.drag = null;
  }

  bmTap(cx, cy) {
    const g = this.game, L = this.bigMapLayout();
    const r = this.el.bigCanvas.getBoundingClientRect(), X = cx - r.left, Y = cy - r.top;
    // A safehouse? Ask about fast travel.
    for (const S of (g.places && g.places.list) || []) {
      if (Math.hypot(X - (L.ox - S.x * L.sc), Y - (L.oy - S.z * L.sc)) < 20) { this.travelAsk(S); return; }
    }
    const x = (L.ox - X) / L.sc, z = (L.oy - Y) / L.sc;
    if (x < WMAP.x0 || x > WMAP.x1 || z < WMAP.z0 || z > WMAP.z1) return;
    const tapR = 18 / L.sc;
    if (g.waypoint && Math.hypot(g.waypoint.x - x, g.waypoint.z - z) < tapR) g.waypoint = null;
    else g.waypoint = { x, z };
    this.routeT = 0;
    this.drawBigMap();
  }

  travelAsk(S) {
    const g = this.game, owned = g.places.owns(S.id), box = $('bm-travel');
    if (!box) return;
    this.travelTo = S.id;
    $('bm-travel-title').textContent = S.name + ' SAFEHOUSE';
    const why = g.mission ? 'Not during a mission.' : g.dispatch.active ? 'Lose the police first.' : '';
    $('bm-travel-text').textContent = !owned ? `Not yours yet. Go to its door and buy it for ₹${S.price.toLocaleString('en-IN')}.` : why || 'Fast travel there now? (Vikram goes on foot.)';
    $('bm-travel-go').classList.toggle('hidden', !owned || !!why);
    box.classList.remove('hidden');
  }

  travelGo() {
    const g = this.game, box = $('bm-travel');
    const msg = g.places.fastTravel(this.travelTo);
    if (msg) { $('bm-travel-text').textContent = msg; return; }
    if (box) box.classList.add('hidden');
    g.closeMap();
  }

  drawBigMap() {
    const g = this.game, c = this.el.bigCanvas.getContext('2d'), R = this.dpr, D = g.dispatch, P = g.player;
    const L = this.bigMapLayout(), sc = L.sc;
    c.setTransform(R, 0, 0, R, 0, 0);
    c.fillStyle = '#2f6f8f'; c.fillRect(0, 0, L.w, L.h);
    // World -> screen: X = ox - x * sc, Y = oy - z * sc (the map pictures are flipped both ways).
    if (this.worldImage) {
      const ws = WMAP.s;
      c.imageSmoothingEnabled = true;
      c.setTransform(-R * sc / ws, 0, 0, -R * sc / ws, R * (L.ox - WMAP.x0 * sc), R * (L.oy - WMAP.z0 * sc));
      c.drawImage(this.worldImage, 0, 0);
    }
    if (!this.worldImage || sc > 0.7) {   // zoomed in on Navapur: its sharper picture
      const ms = MAP.s;
      c.setTransform(-R * sc / ms, 0, 0, -R * sc / ms, R * (L.ox - MAP.x0 * sc), R * (L.oy - MAP.z0 * sc));
      const sx = (NAVAPUR.x0 - MAP.x0) * ms, sy = (NAVAPUR.z0 - MAP.z0) * ms, sw = (NAVAPUR.x1 - NAVAPUR.x0) * ms, sh = (NAVAPUR.z1 - NAVAPUR.z0) * ms;
      c.drawImage(this.mapImage, sx, sy, sw, sh, sx, sy, sw, sh);
    }
    c.setTransform(-R * sc, 0, 0, -R * sc, R * L.ox, R * L.oy);
    if (D.active && (!D.responding || D.losingTask())) {
      c.fillStyle = 'rgba(255,50,50,0.2)'; c.strokeStyle = 'rgba(255,70,70,0.9)'; c.lineWidth = 2 / sc;
      c.beginPath(); c.arc(D.circle.x, D.circle.z, D.circle.r, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    if (this.route && this.route.length > 1) {
      c.strokeStyle = g.waypoint ? '#c86bff' : g.marker ? '#ffc531' : '#ff8a1f'; c.lineWidth = 3.5 / sc; c.lineJoin = 'round'; c.lineCap = 'round';
      c.beginPath(); c.moveTo(P.x, P.z); for (const n of this.route) c.lineTo(n.x, n.z); c.stroke();
    }
    for (const p of g.policeCars) { if (p.inactive) continue; c.fillStyle = p.pursuing ? '#ff3b3b' : '#4d7dff'; c.beginPath(); c.arc(p.x, p.z, 4 / sc, 0, Math.PI * 2); c.fill(); }
    c.setTransform(R, 0, 0, R, 0, 0);
    const X = (x) => L.ox - x * sc, Y = (z) => L.oy - z * sc;
    const text = (t, x, y, font, fill, stroke = 'rgba(0,0,0,0.8)', lw = 3) => { c.font = font; c.lineWidth = lw; c.strokeStyle = stroke; c.strokeText(t, x, y); c.fillStyle = fill; c.fillText(t, x, y); };
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    // Names: cities always, places and villages once zoomed in a bit, Navapur's areas when zoomed right in.
    for (const [t, x, z, kind] of WLABELS) {
      if (kind === 'city') text(t, X(x), Y(z), `900 ${Math.round(Math.max(12, Math.min(22, 26 * sc)))}px sans-serif`, '#fff', 'rgba(0,0,0,0.85)', 4);
      else if (sc > 0.32) text(t, X(x), Y(z), `${kind === 'village' ? 'italic 700' : '700'} ${Math.round(Math.max(10, Math.min(14, 15 * sc)))}px sans-serif`, kind === 'village' ? '#ffe7b0' : '#e8eef5');
    }
    if (sc > 1.1) for (const [t, x, z] of LABELS) text(t, X(x), Y(z), `bold ${Math.round(Math.min(13, 9 * sc))}px sans-serif`, 'rgba(255,255,255,0.85)', 'rgba(0,0,0,0.6)', 2);
    const icon = (x, z, bg, glyph, r = 9, fg = '#fff') => {
      const px = X(x), py = Y(z);
      if (px < -20 || py < -20 || px > L.w + 20 || py > L.h + 20) return;
      c.fillStyle = bg; c.strokeStyle = '#000'; c.lineWidth = 1.8;
      c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = fg; c.font = `bold ${Math.round(r * 1.25)}px sans-serif`; c.fillText(glyph, px, py + 1);
    };
    for (const H of PLACES.helipads) icon(H.x, H.z, '#3b4a5c', 'H', 8);
    for (const A of PLACES.airstrips) icon((A.x0 + A.x1) / 2, A.z, '#3b4a5c', '\u2708', 9);
    if (g.side) g.side.mapIcons(icon, text, sc, X, Y);   // v12: jobs, races, jumps, shops, mela
    if (g.rooms) g.rooms.mapIcons(icon, sc);   // v13.1: buildings you can enter
    for (const S of (g.places && g.places.list) || []) {
      const own = g.places.owns(S.id);
      icon(S.x, S.z, own ? '#2fbf66' : '#59606b', '\u2302', 11);
      if (!own && sc > 0.3) text('₹' + S.price.toLocaleString('en-IN'), X(S.x), Y(S.z) + 19, 'bold 11px sans-serif', '#cfd6df');
    }
    if (g.railway && g.railway.pos) { const T = g.railway.pos; icon(T.x, T.z, '#3d7bff', '\u25AC', 8); }
    if (g.marker) icon(g.marker.x, g.marker.z, '#ffc531', '', 8);
    if (g.waypoint) icon(g.waypoint.x, g.waypoint.z, '#c86bff', '', 8);
    if (g.freeOffer && !g.mission) {   // v10.3: the next mission (orange M) with its name
      const o = g.freeOffer;
      icon(o.x, o.z, '#ff8a1f', 'M', 11);
      text(`MISSION ${o.def.id} · ${o.def.title.toUpperCase()}`, X(o.x), Y(o.z) + 23, 'bold 12px sans-serif', '#ffb36b');
    }
    c.textBaseline = 'alphabetic';
    // Player arrow (world forward (sin yaw, cos yaw) -> screen (-sin, -cos)).
    const car = g.driving.car, me = P.inCar && car ? car : P;
    const px = X(me.x), py = Y(me.z), ux = -Math.sin(me.yaw), uy = -Math.cos(me.yaw);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(px + ux * 12, py + uy * 12); c.lineTo(px - ux * 8 - uy * 8, py - uy * 8 + ux * 8);
    c.lineTo(px - ux * 4, py - uy * 4); c.lineTo(px - ux * 8 + uy * 8, py - uy * 8 - ux * 8); c.closePath(); c.fill(); c.stroke();
  }

  drawCompass() {
    const g = this.game, c = this.cctx, R = this.dpr, W = 300, H = 27;
    c.setTransform(R, 0, 0, R, 0, 0);
    c.clearRect(0, 0, W, H);
    const grad = c.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.2, 'rgba(0,0,0,0.35)');
    grad.addColorStop(0.8, 'rgba(0,0,0,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grad; c.fillRect(0, 0, W, H);
    let heading = (-g.camera3p.yaw * 180 / Math.PI) % 360;
    if (heading < 0) heading += 360;
    const pxPerDeg = 2.2;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let deg = Math.floor(heading - 70); deg <= heading + 70; deg++) {
      if (deg % 15 !== 0) continue;
      const x = W / 2 + (deg - heading) * pxPerDeg;
      const dd = ((deg % 360) + 360) % 360;
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[dd];
      c.globalAlpha = Math.max(0, 1 - Math.abs(x - W / 2) / (W / 2));
      if (label) { c.fillStyle = label === 'N' ? '#ffc531' : '#fff'; c.font = 'bold 13px sans-serif'; c.fillText(label, x, 13); }
      else { c.fillStyle = '#fff'; c.fillRect(x - 0.5, 9, 1, dd % 45 === 0 ? 9 : 5); }
    }
    c.globalAlpha = 1;
    // Mission marker / waypoint on the compass with distance.
    const P = g.player;
    const mark = (mk, color) => {
      const ang = Math.atan2(mk.x - P.x, mk.z - P.z);
      let md = (-ang * 180 / Math.PI) - heading;
      md = ((md + 540) % 360) - 180;
      const x = Math.max(8, Math.min(W - 8, W / 2 + md * pxPerDeg));
      c.fillStyle = color;
      c.beginPath(); c.moveTo(x, 20); c.lineTo(x - 5, 26); c.lineTo(x + 5, 26); c.fill();
      c.font = 'bold 9px sans-serif';
      c.fillText(Math.round(Math.hypot(mk.x - P.x, mk.z - P.z)) + 'm', x, 4);
    };
    if (g.marker) mark(g.marker, '#ffc531');
    if (g.waypoint) mark(g.waypoint, '#c86bff');
    if (g.freeOffer && !g.mission && !g.marker) mark(g.freeOffer, '#ff8a1f');   // v10.3: the next mission
    c.fillStyle = '#ffc531';
    c.beginPath(); c.moveTo(W / 2 - 4, 0); c.lineTo(W / 2 + 4, 0); c.lineTo(W / 2, 5); c.fill();
  }
}

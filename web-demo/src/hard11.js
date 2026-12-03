// v11.5 HARD MISSIONS - every story mission becomes a tense 5-12 minute job in three acts that can really be
// failed, but always fairly:
//   ACT 1 THE PLAN    a stealth (or skill) task - being spotted raises the ALARM (police sooner, more guards)
//   ACT 2 THE JOB     the job under a clock, with backup squads and (chapter 8) snipers - or a boss in 3 phases
//   ACT 3 THE GETAWAY the police by chapter (roadblocks, spikes, ramming, the helicopter) and a far safehouse
// plus a mid-mission TWIST (two in chapters 7-8), an optional 3-star CHALLENGE shown before the start,
// tougher, smarter enemies by chapter (cover, flanking, grenades, backup calls) and no free help.
import * as THREE from 'three';
import { dist, pick, clamp, yawOf } from './util.js';
import * as K from './mkit.js';
import { dhamaka } from './stunts.js';

const PI = Math.PI;
export const chapterOf = (id) => (id <= 10 ? 1 : id <= 20 ? 2 : id <= 26 ? 3 : id <= 36 ? 4 : id <= 46 ? 5 : id <= 56 ? 6 : id <= 66 ? 7 : 8);
export const BOSS_IDS = [10, 20, 36, 46, 56, 66, 76];

// ---------- The ramp: enemies, police and timers by chapter ----------
// enemies: [min, max] in the whole mission (the mission's own men + lookouts + backup squads)
// police: seconds until the police arrive after an alarm (x0.55 when the plan was spotted)
// grace: seconds the police cannot finish you after they arrive (free roam: 120)
const T0 = { armour: 0, rbStars: 0, spikes: false, ram: 0, flank: false, grenades: false, cameras: 0, instantAlarm: false, crowds: false, snipers: 0, twists: 1 };
export const TIER = {
  1: { ...T0, enemies: [6, 10], police: 60, grace: 45, dmg: 1.0, react: 1.0, hp: 1.0, look: 2, getaway: 2, jobTime: 420, stealthTime: 180, safeFar: 160, alarmExtra: 2, backups: 1 },
  2: { ...T0, enemies: [10, 14], police: 45, grace: 40, armour: 0.2, dmg: 1.08, react: 0.92, hp: 1.08, look: 3, getaway: 2, jobTime: 420, stealthTime: 180, safeFar: 180, alarmExtra: 3, backups: 1 },
  3: { ...T0, enemies: [12, 16], police: 45, grace: 35, armour: 0.25, rbStars: 2, grenades: true, weather: true, dmg: 1.16, react: 0.86, hp: 1.14, look: 3, getaway: 3, jobTime: 390, stealthTime: 170, safeFar: 200, alarmExtra: 3, backups: 2 },
  4: { ...T0, enemies: [14, 18], police: 40, grace: 30, armour: 0.3, rbStars: 2, grenades: true, flank: true, dmg: 1.24, react: 0.8, hp: 1.2, look: 4, getaway: 3, jobTime: 390, stealthTime: 170, safeFar: 220, alarmExtra: 3, backups: 2 },
  5: { ...T0, enemies: [16, 20], police: 40, grace: 25, armour: 0.35, rbStars: 2, grenades: true, flank: true, cameras: 2, instantAlarm: true, dmg: 1.32, react: 0.75, hp: 1.26, look: 4, getaway: 3, jobTime: 360, stealthTime: 160, safeFar: 230, alarmExtra: 4, backups: 2 },
  6: { ...T0, enemies: [18, 22], police: 35, grace: 20, armour: 0.4, rbStars: 2, spikes: true, ram: 4, grenades: true, flank: true, cameras: 2, instantAlarm: true, dmg: 1.4, react: 0.7, hp: 1.32, look: 4, getaway: 4, jobTime: 360, stealthTime: 160, safeFar: 240, alarmExtra: 4, backups: 2 },
  7: { ...T0, enemies: [20, 25], police: 35, grace: 20, armour: 0.45, rbStars: 2, spikes: true, ram: 5, grenades: true, flank: true, cameras: 2, instantAlarm: true, crowds: true, twists: 2, dmg: 1.48, react: 0.66, hp: 1.38, look: 5, getaway: 4, jobTime: 360, stealthTime: 160, safeFar: 250, alarmExtra: 4, backups: 3 },
  8: { ...T0, enemies: [25, 30], police: 30, grace: 15, armour: 0.5, rbStars: 2, spikes: true, ram: 6, grenades: true, flank: true, cameras: 3, instantAlarm: true, crowds: true, snipers: 2, twists: 2, dmg: 1.56, react: 0.62, hp: 1.44, look: 5, getaway: 5, jobTime: 360, stealthTime: 160, safeFar: 260, alarmExtra: 5, backups: 3 },
};

// ---------- Twists ----------
export const TWIST_NAME = { betray: 'The contact betrays you', squad: 'A henchman squad arrives', breakdown: 'The getaway car breaks down', kidnap: 'A friend is kidnapped',
  escape: 'The target escapes - chase', weather: 'Rain / night / power cut', fakeloot: 'The loot is fake', blocked: 'The route is blocked' };
// When it happens: start2 = the job begins, end2 = the job is done, start3 = the getaway begins, mid3 = on the way
export const TWIST_SLOT = { weather: 'start2', squad: 'end2', escape: 'end2', betray: 'start3', kidnap: 'start3', fakeloot: 'start3', breakdown: 'mid3', blocked: 'mid3' };
const ORDER = ['betray', 'squad', 'weather', 'kidnap', 'breakdown', 'escape', 'fakeloot', 'blocked'];
// A few that fit the story best (the rest rotate). Never the same twist two missions in a row.
const PREF = { 2: ['breakdown'], 3: ['escape'], 5: ['blocked'], 9: ['kidnap'], 10: ['weather'], 20: ['betray'], 36: ['fakeloot'], 46: ['breakdown'],
  56: ['kidnap'], 66: ['weather', 'blocked'], 76: ['betray', 'kidnap'] };

// ---------- Optional 3-star challenges (shown before the mission starts) ----------
export const CHALLENGES = {
  noalarm: { text: 'GHOST: never raise the alarm', check: (m) => !m.vars.alarm },
  heads: { text: 'SHARPSHOOTER: 5 headshots', check: (m) => (m.stats.heads || 0) >= 5 },
  tough: { text: 'IRON BODY: never drop below half health', check: (m) => (m.hard ? m.hard.minHp : 1) >= 0.5 },
  carok: { text: 'CLEAN WHEELS: getaway car under 30% damage', check: (m) => (m.hard ? m.hard.carDmg : 0) <= 0.3 },
  quick: { text: 'FAST HANDS: finish the job with 60 s on the clock', check: (m) => m.hard && m.hard.left2 != null && m.hard.left2 >= 60 },
  smoke: { text: 'SMOKE: lose the police within 60 s', check: (m) => m.hard && m.hard.loseT != null && m.hard.loseT <= 60 },
  silent: { text: 'SILENT PLAN: no shots fired in Act 1', check: (m) => m.hard && !m.hard.shots1 },
  untouch: { text: 'UNTOUCHABLE: take less than 150 damage', check: (m) => (m.stats.hurt || 0) < 150 },
};
const CH_ORDER = ['noalarm', 'heads', 'carok', 'tough', 'smoke', 'silent', 'quick', 'untouch'];

// ---------- One plan per mission ----------
// v11.5 play-test: minutes a fast, skilled test run took (it sprints, never gets lost, no mistakes). A good player
// needs about 1.3-1.7x that: the mission card shows that range, and the par time (2 stars) is 1.6x.
const PACE = { 1: 3.7, 2: 3.7, 3: 3.9, 4: 4.4, 5: 5.3, 6: 4.1, 7: 3.7, 8: 4, 9: 4.8, 10: 4.3, 11: 4.8, 12: 5.5, 13: 5.5, 14: 3.8, 15: 3.9, 16: 5, 17: 4.4, 18: 3.7, 19: 5, 20: 3.8, 21: 4.5, 22: 3.8, 23: 4.5, 24: 5, 25: 4.3, 26: 4.4, 27: 5, 28: 5.4, 29: 3.7, 30: 4.4, 31: 4.1, 32: 4.7, 33: 5.8, 34: 5.8, 35: 4.7, 36: 5.6, 37: 5.3, 38: 6.7, 39: 4.7, 40: 4.8, 41: 5.1, 42: 4.3, 43: 5.8, 44: 4.6, 45: 4.8, 46: 5.6, 47: 7.6, 48: 5, 49: 5.1, 50: 5, 51: 5.4, 52: 4.9, 53: 5.2, 54: 5.1, 55: 4.5, 56: 5.7, 57: 4.9, 58: 5.9, 59: 5.6, 60: 5.7, 61: 6.5, 62: 8.1, 63: 5.5, 64: 6.5, 65: 9.6, 66: 6.2, 67: 7.1, 68: 7.3, 69: 6, 70: 5.5, 71: 6.6, 72: 7.8, 73: 7.4, 74: 6.4, 75: 5.9, 76: 7.3 };
// Missions that came out short in the play-test get more of the fight: hold = extra seconds of HOLD OUT /
// GUARD (and one more wave), boss = tougher boss (more health in each of his 3 phases).
const PAD = { 1: { hold: 45 }, 2: { hold: 20 }, 3: { hold: 20 }, 7: { hold: 30 }, 8: { hold: 20 }, 10: { boss: 1.6 }, 65: { hold: -30 }, 68: { hold: -40 } };
const half = (x) => Math.round(x * 2) / 2;
function buildPlans() {
  const out = {};
  let prev = [];
  for (let id = 1; id <= 76; id++) {
    const ch = chapterOf(id), T = TIER[ch], boss = BOSS_IDS.includes(id);
    const rot = ORDER.map((_, i) => ORDER[(i + id * 3) % ORDER.length]);
    const list = [];
    for (const t of [...(PREF[id] || []), ...rot]) {
      if (list.length >= T.twists) break;
      if (prev.includes(t) || list.includes(t)) continue;
      if (boss && t === 'squad') continue;                       // bosses bring their men anyway
      if (list.length && TWIST_SLOT[list[0]] === TWIST_SLOT[t]) continue;   // two twists: two moments
      list.push(t);
    }
    let ck = CH_ORDER[(id * 5) % CH_ORDER.length];
    if (id <= 3 && (ck === 'noalarm' || ck === 'silent')) ck = id === 1 ? 'tough' : id === 2 ? 'carok' : 'untouch';   // 1-3 start in the action
    if (boss && (ck === 'noalarm' || ck === 'silent')) ck = 'heads';
    // Expected minutes for a good player (chapter 7-8: 7-12) and the par time for 2 stars.
    const base = [0, [5, 7], [5, 7.5], [5.5, 8], [5.5, 8], [6, 8.5], [6, 9], [7, 10.5], [8, 12]][ch];
    const r = PACE[id];
    const exp = r ? [half(r * 1.3), half(r * 1.7)] : boss ? [base[0] + 1, Math.min(12, base[1] + 1)] : base;
    const climax = boss ? null : list.includes('kidnap') ? 'hold' : id % 2 ? 'hold' : 'guard';   // (a kidnap is already a guard job)
    out[id] = { id, ch, twists: list, challenge: ck, exp, pad: PAD[id] || null, par: Math.round(((r ? r * 1.6 : exp[1]) * 60) / 10) * 10, getaway: T.getaway, boss, climax };
    prev = list;
  }
  return out;
}
export const PLANS = buildPlans();
export const planOf = (id) => PLANS[id] || null;

// What failed, and what to do better (shown on the fail screen).
export function failTip(reason) {
  const r = String(reason || '');
  const T = [
    [/moved the real loot/i, 'Go for the nearest hiding spot first - fight only the guards standing in your way.'],
    [/friend|contact|vip|protect|kidnap|desai|sonu|raju/i, 'Take out the men closest to your friend first - they are the ones hurting him. Stay next to him.'],
    [/killed|died|khatam/i, 'Use cover: stay behind walls and cars, peek out to shoot. Do not stand in the open.'],
    [/arrest|busted/i, 'Lose the police before going to the safehouse: break their line of sight, then hide.'],
    [/shift|locked down/i, 'Take the lookouts one by one from BEHIND - do not wait for them to come to you.'],
    [/time|too slow|clock/i, 'Do not stop between tasks: follow the yellow line, sprint, BOOST on straight roads.'],
    [/got away|escaped|lost|ran away/i, 'Sprint (push the stick to the edge) and cut the corners - stay close.'],
    [/destroyed|wrecked|explod|burn/i, 'Watch the car bar: slow down in traffic, do not ram walls.'],
    [/flew|took off/i, 'Go straight for the target - no detours.'],
    [/spotted|saw you|seen|noticed/i, 'CROUCH, come from behind and wait for the guard to turn away.'],
  ];
  for (const [re, tip] of T) if (re.test(r)) return tip;
  return 'Read the mission box and the STEPS list - every task says what to do and where.';
}

// ---------- Small helpers ----------
// v12: can a person stand here? (not deep water, and the walls do not push them more than a step away)
const standable = (g, x, z) => {
  const W = g.world;
  if (W.isDeepWater && W.isDeepWater(x, z, 1)) return false;
  if (!g.nav.spawnOk(g.nav.idx(x, z))) return false;
  const o = { x, z, y: W.groundAt(x, z) };
  for (let i = 0; i < 6; i++) W.resolveCircle(o, g.player.radius || 0.35, 0);
  return Math.hypot(o.x - x, o.z - z) < 0.8;
};
const free = (g, x, z) => { const n = g.nav; for (let r = 0; r < 12; r += 1.5) for (let k = 0; k < 12; k++) { const a = (k / 12) * PI * 2, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (n.spawnOk(n.idx(qx, qz))) return { x: qx, z: qz }; } return { x, z }; };
function ringAround(g, cx, cz, r0, r1, n) {
  const out = [];
  for (let tries = 0; tries < n * 14 && out.length < n; tries++) {
    const a = Math.random() * PI * 2, r = r0 + Math.random() * (r1 - r0), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (!g.nav.spawnOk(g.nav.idx(x, z))) continue;
    if (out.some((p) => dist(p.x, p.z, x, z) < 4)) continue;
    out.push({ x, z });
  }
  while (out.length < n) out.push(free(g, cx + (Math.random() - 0.5) * r1 * 2, cz + (Math.random() - 0.5) * r1 * 2));
  return out;
}
const VILLAIN = (ch) => ['', 'KAALI', 'RANA', 'BABU', 'BABU', 'NETA', 'KAPOOR', 'RANA', 'THE COMMISSIONER'][ch];
const HENCH = (ch) => ['', 'BHURA', 'HAVALDAR SHINDE', 'TIGER', 'TIGER', 'PEHELWAN', 'CHAKKU', 'HAVALDAR SHINDE', 'COMMANDER DAS'][ch];

// ---------- ACT 1: the stealth plan ----------
// Lookouts patrol around the job (chapter 5+: CCTV cameras too). Take them out quietly from behind. Spotted:
// the ALARM - more guards at the job and the police come faster (chapter 5+: the police are called at once).
// A real way to fail: the guards change shift when the clock runs out.
export function stealthStage(def, site) {
  let cams = [], total = 0, seenT = 0, car0 = null;
  return {
    kind: 'kill', group: 'look', how: 'stealth', hard: 'stealth',
    label: 'Sneak in: take out the lookouts quietly (from behind: TAKEDOWN)',
    start: (g, m) => {
      const H = m.hard, T = H.T, P = g.player, c = site || { x: P.x, z: P.z };
      const n = Math.max(1, Math.round(T.look * (m.easyRetry ? 0.75 : 1)));
      const pts = ringAround(g, c.x, c.z, 12, 32, n);
      const list = pts.map((p) => { const a = Math.random() * PI * 2, q = free(g, p.x + Math.cos(a) * 7, p.z + Math.sin(a) * 7); return [p.x, p.z, a, [[p.x, p.z], [q.x, q.z]]]; });
      K.guards(g, m, list, null, { group: 'look' });
      total = list.length; seenT = 0;
      car0 = P.inCar && g.driving.car ? g.driving.car : null;   // you came by car: you will need it for the job
      cams = [];
      for (const p of ringAround(g, c.x, c.z, 8, 26, T.cameras)) cams.push(new Cctv(g, m, p.x, p.z, yawOf(c.x - p.x, c.z - p.z)));
      m.timer(Math.round(T.stealthTime + (m.easyRetry ? 30 : 0)));
      m.timerWhy = 'The guards changed shift - the place is locked down';
      m.objective(`Sneak in: take out the ${total} lookouts quietly (from behind: TAKEDOWN)${cams.length ? ' - stay out of the camera beams' : ''}`);
      if (H.id <= 5 && !g.stealthTaught) { g.stealthTaught = true; g.hud.toast('LESSON - STEALTH: CROUCH, walk up BEHIND a lookout and tap TAKEDOWN. If one sees you (red !), the ALARM rings.', 6); }
    },
    update: (g, m, dt) => {
      const left = g.officers.filter((e) => e.group === 'look' && !e.dead);
      for (const c of cams) if (c.update(dt)) raiseAlarm(g, m, 'A CAMERA SAW YOU');
      if (!m.vars.alarm && left.some((e) => e.guard && e.guard.alerted)) raiseAlarm(g, m, 'A LOOKOUT SAW YOU');
      g.pins = left.map((e) => ({ x: e.x, z: e.z, color: '#ff5a4d' }));
      const T2 = g.dispatch.target, n = left.slice().sort((a, b) => dist(a.x, a.z, T2.x, T2.z) - dist(b.x, b.z, T2.x, T2.z))[0];
      if (n) m.marker(n.x, n.z, 1.5, true);
      m.objective(`${m.vars.alarm ? 'ALARM! Take them down before help comes' : 'Take out the lookouts quietly (from behind: TAKEDOWN)'}: ${total - left.length} / ${total}`);
      seenT += dt;
      if (left.length) return false;
      const P = g.player;
      m.timeLeft = null; m.timerWhy = null;   // the lookouts are down: the plan's clock stops
      if (car0 && !car0.wrecked && !car0.exploded && !P.inCar && g.cars.includes(car0)) {   // back to the car before the job
        m.marker(car0.x, car0.z, 2.5, true); g.pins = [];
        m.objective('Get back in the car (walk up, tap ENTER)');
        return false;
      }
      return true;
    },
    end: (g, m) => { for (const c of cams) c.remove(); cams = []; g.pins = []; m.marker(null); m.timeLeft = null; m.timerWhy = null; },
  };
}

export function raiseAlarm(g, m, why) {
  if (m.vars.alarm || m.done) return;
  m.vars.alarm = true;
  const T = m.hard.T;
  for (const o of g.officers) if (!o.dead && o.group === 'look' && o.guard && !o.guard.alerted) o.alert();
  g.hud.showBig('ALARM!', '#ff4438', 1.6);
  try { g.audio.play('alarm', { vol: 0.7 }) || g.audio.thump(0.5, 300, 0.4); } catch (e) { /* */ }
  if (T.instantAlarm) {
    g.dispatch.setStars(Math.max(1, g.dispatch.stars));
    g.hud.toast(`${why}! The police are already on the way - and the job will be guarded`, 5);
  } else g.hud.toast(`${why}! They know you are coming: more guards at the job, and the police will come faster`, 5);
}

// A CCTV camera on a pole: it sweeps; inside its red beam for a moment = the alarm. Shoot it to blind it.
class Cctv {
  constructor(g, m, x, z, yaw) {
    this.g = g; this.x = x; this.z = z; this.base = yaw; this.t = Math.random() * 6; this.seen = 0; this.dead = false; this.radius = 0.5; this.y = 3.6;
    const G = this.G = new THREE.Group(), gy = g.world.groundAt(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 6), new THREE.MeshStandardMaterial({ color: 0x555b60 })); pole.position.y = 1.8; G.add(pole);
    this.head = new THREE.Group(); this.head.position.y = 3.6; G.add(this.head);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.55), new THREE.MeshStandardMaterial({ color: 0xe8e8e8 })); box.position.z = 0.2; this.head.add(box);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.42) * 13, 13, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
    beam.rotation.x = -PI / 2 - 0.42; beam.position.set(0, -2.2, 6.2); this.head.add(beam); this.beam = beam;
    G.position.set(x, gy, z); g.scene.add(G); m.track(G);
    this.y = gy + 3.6;
    K.addHittable(g, this);
  }
  takeDamage() { if (this.dead) return; this.dead = true; this.beam.visible = false; this.g.hud.popup('CAMERA DOWN', 'bonus'); K.removeHittable(this.g, this); }
  update(dt) {
    if (this.dead) return false;
    this.t += dt;
    const yaw = this.base + Math.sin(this.t * 0.6) * 0.75;
    this.head.rotation.y = yaw;
    const P = this.g.player, dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz);
    const inBeam = !P.inCar && d < 13 && d > 1 && Math.acos(clamp((dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d, -1, 1)) < 0.42 && !this.g.world.segmentBlocked(this.x, this.z, P.x, P.z);
    this.seen = inBeam ? this.seen + dt : Math.max(0, this.seen - dt * 0.5);
    this.beam.material.opacity = inBeam ? 0.32 : 0.13;
    return this.seen > 0.7;
  }
  remove() { K.removeHittable(this.g, this); this.g.scene.remove(this.G); }
}

// ---------- Twists ----------
const instant = (fn) => ({ kind: 'act', start: fn, update: () => true });
// Steps for one moment of the mission (start2 / end2 / start3); breakdown + blocked are armed at the getaway.
export function twistSteps(slot, def, A, H) {
  const P = PLANS[def.id];
  if (!P) return [];
  const out = [];
  for (const t of P.twists) {
    if (TWIST_SLOT[t] !== slot) continue;
    if (t === 'weather') out.push(weatherStep());
    else if (t === 'squad') out.push(squadStep());
    else if (t === 'escape') out.push(...escapeSteps(A));
    else if (t === 'betray') out.push(betrayStep(A));
    else if (t === 'kidnap') out.push(kidnapStep(A));
    else if (t === 'fakeloot') out.push(fakeLootStep(A));
  }
  return out;
}

function weatherStep() {
  return instant((g, m) => {
    const was = g.atmo.mode;
    const mode = was === 'night' || was === 'storm' ? 'blackout' : Math.random() < 0.5 ? 'storm' : 'night';
    g.atmo.set(mode, false);
    const txt = mode === 'blackout' ? ['POWER CUT!', 'The lights went out - you can hardly see them (they hardly see you)'] : mode === 'storm' ? ['HEAVY RAIN!', 'A storm hits Navapur - harder to see, the roads are slippery'] : ['NIGHT FALLS', 'It is dark now - harder to see who is waiting for you'];
    g.hud.showBig(txt[0], '#8fe3ff', 1.8); g.hud.toast(`TWIST: ${txt[1]}`, 5);
    m.hard.twistsDone.push('weather');
  });
}

function squadStep() {
  let boss = null;
  return {
    label: 'A henchman squad arrives: take them all down', how: 'fight', hard: 'squad',
    start: (g, m) => {
      const ch = m.hard.ch, P = g.player, name = HENCH(ch);
      const pts = ringAround(g, P.x, P.z, 16, 26, 1 + 2 + Math.floor(ch / 2));
      boss = g.spawnOfficer(pts[0].x, pts[0].z, yawOf(P.x - pts[0].x, P.z - pts[0].z), null, { gang: true, hostile: true, name, weapon: ch >= 4 ? 'smg' : 'pistol', health: 260 + ch * 30, group: 'hsquad', marker: true });
      m.track(boss); boss.setMarker && boss.setMarker('boss');
      K.thugs(g, m, pts.slice(1).map((p) => [p.x, p.z]), { group: 'hsquad', weapon: ch >= 3 ? 'smg' : 'pistol' });
      g.say([[name, pick([`${VILLAIN(ch)} sent me. Nobody walks away with his money!`, 'You thought it was over? Boys - finish him!', 'Hand it over, Vikram, and maybe you live.'])]]);
      g.hud.showBig(`TWIST: ${name}!`, '#ff4438', 1.8);
      m.objective(`TWIST: ${name} and his squad are here - take them all down`);
      m.music = 3; m.hard.twistsDone.push('squad');
    },
    update: (g, m) => {
      const left = g.officers.filter((e) => e.group === 'hsquad' && !e.dead);
      g.pins = left.map((e) => ({ x: e.x, z: e.z, color: '#ff5a4d' }));
      if (boss && !boss.dead) g.hud.setBoss(boss.bossName || 'HENCHMAN', Math.max(0, boss.health) / boss.maxHealth); else g.hud.setBoss(null);
      m.objective(`Take down ${HENCH(m.hard.ch)}'s squad: ${left.length} left`);
      return left.length === 0;
    },
    end: (g, m) => { g.pins = []; g.hud.setBoss(null); m.music = 1; },
  };
}

function escapeSteps() {
  const name = 'hardRunner';
  const chase = K.footChase(name, (g) => {
    const P = g.player, pts = [];
    let x = P.x, z = P.z, a = Math.random() * PI * 2;
    for (let i = 0; i < 9; i++) { a += (Math.random() - 0.5) * 1.3; const q = free(g, x + Math.cos(a) * 16, z + Math.sin(a) * 16); pts.push([q.x, q.z]); x = q.x; z = q.z; }
    return pts;
  }, 'TWIST: he grabbed the loot and ran! Chase him and tackle him', { speed: 4.7, lose: 70, lost: 'He got away with the loot', rig: 'm_hoodie', toast: 'CATCH HIM - he has the loot!' });
  return [
    instant((g, m) => {
      const P = g.player, q = free(g, P.x + 7, P.z + 5);
      const r = K.person(g, m, q.x, q.z, 0, 'm_hoodie', {});
      m.vars[name] = r;
      g.say([['VIKRAM', 'Hey! That is mine! Ruk ja!']]);
      g.hud.showBig('TWIST: THIEF!', '#ff4438', 1.6);
      m.hard.twistsDone.push('escape');
    }),
    chase,
    instant((g) => { g.say([['VIKRAM', 'Next time, steal from someone else.']]); }),
  ];
}

function betrayStep(A) {
  return instant((g, m) => {
    const who = A.meet ? A.meet[1] : A.end ? A.end[0] : 'RAJU';
    const D = g.dispatch, T = m.hard.T;
    g.say([[`${who} (phone)`, pick(['Sorry, Vikram. The police pay better than you.', 'I had no choice, Vikram... they have my family. They know where you are.', 'Business is business, Vikram. Run.'])]]);
    D.setStars(Math.min(5, Math.max(D.stars + 1, T.getaway + 1)), undefined, undefined, true);
    g.hud.showBig('BETRAYED!', '#ff4438', 1.8);
    g.hud.toast(`TWIST: ${who} sold you out - the police are coming NOW`, 5);
    m.hard.twistsDone.push('betray');
  });
}

function kidnapStep(A) {
  let fr = null, near = false;
  return {
    label: 'TWIST: they grabbed your friend - rescue him before you leave', how: 'rescue', hard: 'kidnap',
    start: (g, m) => {
      const P = g.player, ch = m.hard.ch;
      const who = A.meet && !/DADI|POLICE/.test(A.meet[1]) ? A.meet[1] : 'SONU', rig = A.meet && !/DADI|POLICE/.test(A.meet[1]) ? A.meet[2] : 'm_hoodie';
      let q = null;
      for (let k = 0; k < 20 && !q; k++) { const a = Math.random() * PI * 2, r = 60 + Math.random() * 50, c = free(g, P.x + Math.cos(a) * r, P.z + Math.sin(a) * r); if (dist(c.x, c.z, P.x, P.z) > 45) q = c; }
      q = q || free(g, P.x + 70, P.z);
      fr = K.person(g, m, q.x, q.z, 0, rig, { gesture: 'wait' });
      fr.calm = true; fr.vipHP = 100; fr.vipName = who; m.vars.hardFriend = fr;
      const n = Math.max(2, Math.round((3 + Math.floor(ch / 2)) * (m.easyRetry ? 0.75 : 1)));
      K.thugs(g, m, ringAround(g, q.x, q.z, 4, 9, n).map((p) => [p.x, p.z]), { group: 'kidnap', weapon: ch >= 3 ? 'smg' : 'pistol' });
      g.say([[`${who} (phone)`, pick(['Vikram! They grabbed me - help!', 'Bhai, bachao! They are taking me away!'])]]);
      g.hud.showBig('TWIST: KIDNAPPED!', '#ff4438', 1.8);
      m.objective(`TWIST: they grabbed ${who[0] + who.slice(1).toLowerCase()} - rescue him (take down the kidnappers)`);
      m.music = 3; near = false; m.hard.twistsDone.push('kidnap');
    },
    update: (g, m, dt) => {
      const P = g.player, left = g.officers.filter((e) => e.group === 'kidnap' && !e.dead);
      const nm = fr.vipName[0] + fr.vipName.slice(1).toLowerCase();
      if (dist(P.x, P.z, fr.x, fr.z) < 45) near = true;
      if (near && left.length) {   // they hurt him once you are close (not before you can do anything)
        let hurt = 0;
        for (const e of left) if (dist(e.x, e.z, fr.x, fr.z) < 18) hurt++;
        fr.vipHP -= hurt * dt * 0.9;
      }
      if (fr.vipHP <= 0) { m.fail(`Your friend ${nm} was killed`); return false; }
      g.hud.setBoss(`PROTECT ${fr.vipName}`, Math.max(0, fr.vipHP) / 100);
      g.pins = left.map((e) => ({ x: e.x, z: e.z, color: '#ff5a4d' }));
      m.marker(fr.x, fr.z, 2.5, true);
      if (left.length) { m.objective(`Rescue ${nm}: take down the kidnappers (${left.length} left)`); return false; }
      m.objective(`Get to ${nm}`);
      if (dist(P.x, P.z, fr.x, fr.z) < 3.5) { g.say([[fr.vipName, 'Thank you, bhai! I owe you my life.']]); fr.walkTo = free(g, fr.x + 25, fr.z + 10); return true; }
      return false;
    },
    end: (g, m) => { g.pins = []; g.hud.setBoss(null); m.marker(null); m.music = 1; },
  };
}

function fakeLootStep(A) {
  let spots = [], need = 2, searched = 0, holdT = 0;
  const loot = A.loot && A.loot !== 'nothing' ? A.loot : 'the loot';
  return {
    label: `TWIST: ${loot} is fake - search the 3 hiding spots for the real one`, how: 'collect', hard: 'fakeloot',
    start: (g, m) => {
      const P = g.player, ch = m.hard.ch;
      spots = [];
      for (let k = 0; k < 3; k++) {
        let q = null;
        for (let tries = 0; tries < 12 && !q; tries++) {   // v12: only where a person can stand (not in the sea, not inside a cart or stall)
          const a = (k / 3) * PI * 2 + Math.random() + tries * 0.5, r = (tries < 8 ? 35 + Math.random() * 35 : 14 + Math.random() * 10), c = free(g, P.x + Math.cos(a) * r, P.z + Math.sin(a) * r);
          if (standable(g, c.x, c.z)) q = c;
        }
        if (!q) q = { x: P.x + Math.cos(k * 2.1) * 4, z: P.z + Math.sin(k * 2.1) * 4 };
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.7), new THREE.MeshStandardMaterial({ color: 0x7a5530 }));
        box.position.set(q.x, g.world.groundAt(q.x, q.z) + 0.35, q.z); g.scene.add(box); m.track(box);
        spots.push({ x: q.x, z: q.z, done: false, box });
        K.thugs(g, m, ringAround(g, q.x, q.z, 3, 7, 1 + (ch >= 4 ? 1 : 0)).map((p) => [p.x, p.z]), { group: 'fake', noCylinders: true });
      }
      need = Math.random() < 0.5 ? 2 : 3; searched = 0; holdT = 0;
      g.say([['VIKRAM', pick(['Newspaper?! This is FAKE! Somebody switched it...', 'Arre! Stones in the bag! The real one must be hidden nearby.'])]]);
      g.hud.showBig('TWIST: FAKE!', '#ff4438', 1.6);
      m.hard.twistsDone.push('fakeloot');
      m.timer(Math.round((ch >= 5 ? 180 : 200) + (m.easyRetry ? 30 : 0)));   // a real way to fail: they move the real one
      m.timerWhy = 'They moved the real loot - it is lost';
      g.hud.toast(`Find the real one in ${Math.round(m.timeLeft)} s - before ${VILLAIN(ch)}'s men move it!`, 4);
    },
    update: (g, m, dt) => {
      const P = g.player, open = spots.filter((s) => !s.done);
      g.pins = open.map((s) => ({ x: s.x, z: s.z, color: '#ffc531' }));
      const s = open.slice().sort((a, b) => dist(a.x, a.z, P.x, P.z) - dist(b.x, b.z, P.x, P.z))[0];
      if (!s) return true;
      m.marker(s.x, s.z, 2.2);
      m.objective(`Search the hiding spots for the real loot: ${3 - open.length} / 3 checked`);
      if (P.inCar && dist(P.x, P.z, s.x, s.z) < 10) g.hud.setProgress('GET OUT OF THE CAR to search (on foot)', 0, '#ffc531');
      if (!P.inCar && dist(P.x, P.z, s.x, s.z) < 2.4) {
        holdT += dt;
        g.hud.setProgress('SEARCHING...', Math.min(1, holdT / 1.6), '#ffc531');
        if (holdT >= 1.6) {
          holdT = 0; s.done = true; searched++; g.hud.hideProgress();
          if (s.box) s.box.visible = false;
          if (searched >= need) { g.hud.showBig('THE REAL ONE!', '#4dff66', 1.4); g.rewards.event('FOUND IT', 300, 20); return true; }
          g.hud.popup('EMPTY! Try the next spot', 'bad');
        }
      } else if (holdT > 0) { holdT = 0; g.hud.hideProgress(); }
      return false;
    },
    end: (g, m) => { g.pins = []; m.marker(null); g.hud.hideProgress(); m.timeLeft = null; m.timerWhy = null; },
  };
}

// Mission 46: Neta's bodyguard is the boss fight (three phases, he retreats once) before the chase.
export function bodyguardSteps() {
  return [
    instant((g, m) => {
      const q = free(g, 188, 52);
      const b = g.spawnOfficer(q.x, q.z, PI, null, { gang: true, hostile: true, boss: true, name: 'BHIM (NETA\'S BODYGUARD)', model: 'm_office', weapon: 'shotgun', health: 700, damage: 1.1 });
      m.track(b); m.vars.bhim = b;
      g.say([['BHIM', 'Neta-ji is not going anywhere without me. And you are not going anywhere at all.']]);
    }),
    {
      label: 'Neta\'s bodyguard BHIM blocks the way - take him down', how: 'boss',
      start: (g, m) => { m.objective('Take down Neta\'s bodyguard BHIM'); m.music = 3; },
      update: (g, m) => { const b = m.vars.bhim; if (!b || b.dead) { g.hud.setBoss(null); return true; } g.hud.setBoss(b.bossName, Math.max(0, b.health) / b.maxHealth); return false; },
      end: (g, m) => { g.hud.setBoss(null); m.music = 1; },
    },
  ];
}

// ---------- Enemy grenades (chapter 3+) ----------
// ---------- ACT 2 climax: HOLD the spot / GUARD the contact ----------
// The job is not done when the loot is in your hands: the villain's men come back for it in waves.
// HOLD: stay near the spot for N seconds (the clock stops when you leave), then finish the last of them.
// GUARD: your contact works on the lock / the loot - the men hurt him only when they get close to him.
const HOLD_SECS = [0, 70, 70, 75, 75, 80, 85, 90, 100];
export function holdStage(def, A) {
  let zone = null, held = 0, waves = [], wi = 0, vip = null, mode = 'hold', N = 60, nm = '', skip = false, after = 0;
  const who = () => (A.meet && !/DADI|POLICE/.test(A.meet[1]) ? [A.meet[1], A.meet[2]] : A.end && !/DADI|POLICE/.test(A.end[0]) ? [A.end[0], A.end[1]] : ['SONU', 'm_hoodie']);
  return {
    label: 'HOLD OUT: they want the loot back - defend the spot (or guard your contact)', how: 'waves', hard: 'hold',
    start: (g, m) => {
      const h = m.hard, ch = h.ch, P = g.player;
      mode = h.plan.climax || 'hold'; held = 0; wi = 0; after = 0; skip = false; vip = null;
      const pad = (h.plan.pad && h.plan.pad.hold) || 0;
      N = Math.round((HOLD_SECS[ch] + pad) * (m.easyRetry ? 0.8 : 1));
      // the spot: where Vikram is, on a street the men can reach
      const ok = (x, z) => g.nav.spawnOk(g.nav.idx(x, z));
      let q = P.y < 3 && ok(P.x, P.z) ? { x: P.x, z: P.z } : null;
      if (!q) { const c = free(g, P.x, P.z); if (ok(c.x, c.z)) q = c; }
      for (let k = 0; k < 60 && !q; k++) { const a = Math.random() * PI * 2, r = 12 + Math.random() * 30, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r; if (ok(x, z)) q = { x, z }; }
      if (!q) { skip = true; return; }
      zone = q;
      const nW = (ch >= 6 ? 4 : 3) + (pad >= 20 ? 1 : 0), cap = 2 + Math.floor(ch / 2);
      const size = Math.max(2, Math.min(cap, Math.round((Math.max(0, h.target - h.spawned) * 0.65) / nW)));
      waves = [];
      for (let i = 0; i < nW; i++) waves.push({ at: Math.round(N * (0.04 + (0.8 * i) / nW)), n: Math.max(2, Math.round(size * (m.easyRetry ? 0.75 : 1))) });
      h.holding = true;
      if (mode === 'guard') {
        const [w, rig] = who(), c = free(g, q.x + 1.8, q.z + 0.9);
        vip = K.person(g, m, c.x, c.z, Math.random() * PI * 2, rig || 'm_hoodie', { gesture: 'sit' });
        vip.calm = true; vip.vipHP = 100; vip.vipName = w; m.vars.hardGuard = vip; nm = w[0] + w.slice(1).toLowerCase();
        g.say([[w, pick(['Give me one minute, Vikram - keep them off me!', 'I need time to open it! Cover me, bhai!', 'Almost there... do not let them reach me!'])]]);
      } else g.say([['VIKRAM', pick(['They want it back... let them come.', 'Here they come. Hold, Vikram. Hold.', 'Not one step closer!'])]]);
      g.hud.showBig(mode === 'guard' ? `GUARD ${w0(nm)}!` : 'HOLD OUT!', '#ffb02e', 1.5);
      g.hud.toast(mode === 'guard' ? `${nm} needs ${N} s. ${VILLAIN(ch)}'s men hurt him only when they get close - stop them early` : `Stay near the spot for ${N} s - the clock stops when you leave. Use cover!`, 5);
      if (h.id === 1) setTimeout(() => { if (g.mission === m && !m.done) g.hud.toast('LESSON - COVER: stand behind a wall or a car - bullets cannot reach you there. Peek out to shoot.', 7); }, 2500);
      m.music = 3;
    },
    update: (g, m, dt) => {
      if (skip) return true;
      const h = m.hard, P = g.player, inZone = dist(P.x, P.z, zone.x, zone.z) < (mode === 'guard' ? 14 : 12);
      if (inZone) held = Math.min(N, held + dt);
      while (wi < waves.length && held >= waves[wi].at) {
        const w = waves[wi++], pts = ringAround(g, zone.x, zone.z, 26, 38, w.n);
        K.thugs(g, m, pts.map((p) => [p.x, p.z]), { group: 'hold', weapon: h.ch >= 3 ? 'smg' : 'pistol' });
        g.hud.toast(wi === waves.length ? `LAST WAVE: ${w.n} men!` : `WAVE ${wi}/${waves.length}: ${w.n} men coming`, 3);
        try { g.audio.thump(0.45, 200, 0.2); } catch (e) { /* */ }
      }
      let left = g.officers.filter((e) => e.group === 'hold' && !e.dead);
      if (vip) {
        let near = 0;   // they hurt him only when they REACH him (stop them on the way in)
        for (const e of left) if (dist(e.x, e.z, vip.x, vip.z) < 9) near++;
        vip.vipHP -= (Math.min(3, near * 1.2 * h.T.dmg) + (inZone ? 0 : 1.2)) * dt * (m.easyRetry ? 0.75 : 1);
        if (vip.vipHP <= 0) { m.fail(`Your contact ${nm} was killed`); return false; }
        g.hud.setBoss(`PROTECT ${vip.vipName}`, Math.max(0, vip.vipHP) / 100);
      }
      g.pins = left.map((e) => ({ x: e.x, z: e.z, color: '#ff5a4d' }));
      if (held < N) {
        m.marker(zone.x, zone.z, 5);
        const rest = Math.ceil(N - held);
        if (!inZone) m.objective(mode === 'guard' ? `Get back to ${nm} - he is alone!` : 'Get back to the spot - the clock stops when you leave');
        else m.objective(mode === 'guard' ? `GUARD ${nm}: ${rest} s more - ${left.length} men` : `HOLD OUT: ${rest} s more - ${left.length} men`);
        g.hud.setProgress(inZone ? (mode === 'guard' ? `${nm} is working: ${rest} s` : `HOLD: ${rest} s`) : 'GO BACK - the clock stopped', held / N, inZone ? '#ffc531' : '#ff5a4d');
        return false;
      }
      // the clock is done: finish the last of them (stragglers far away run off)
      after += dt;
      for (const e of left) if (dist(e.x, e.z, zone.x, zone.z) > 70 || after > 45) e.group = 'fled';   // (no hunt for a lost straggler)
      left = left.filter((e) => e.group === 'hold');
      if (left.length) { m.marker(null); m.objective(`Finish them: ${left.length} left`); g.hud.setProgress('Finish the last of them', 1, '#7dff8a'); return false; }
      return true;
    },
    end: (g, m) => {
      g.pins = []; g.hud.setBoss(null); g.hud.hideProgress(); m.marker(null); m.music = 1; if (m.hard) m.hard.holding = false;
      if (vip && !vip.dead && vip.vipHP > 0) { g.say([[vip.vipName, pick(['Done! Go, go - I will find you later!', 'Got it! Run, Vikram!'])]]); vip.walkTo = free(g, vip.x + 22, vip.z + 9); }
    },
  };
}
const w0 = (s) => String(s || '').toUpperCase();

const GREN_GEO = new THREE.SphereGeometry(0.12, 8, 6), GREN_MAT = new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.6 });
const RING_GEO = new THREE.RingGeometry(3.6, 4.2, 28), RING_MAT = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });

// ---------- The runtime of one hard mission ----------
export class HardRun {
  constructor(g, m) {
    this.g = g; this.m = m;
    this.id = m.def.id; this.ch = chapterOf(this.id); this.T = TIER[this.ch]; this.plan = PLANS[this.id];
    this.minHp = 1; this.shots1 = false; this.carDmg = 0; this.left2 = null; this.loseT = null;
    this.spawned = 0; this.target = this.T.enemies[0] + Math.floor(Math.random() * (this.T.enemies[1] - this.T.enemies[0] + 1));
    this.fightStart = null; this.backups = 0; this.grenades = []; this.snipers = []; this.lasers = [];
    this.actT = 0; this.reinfDone = 0; this.warn = {}; this.twistsDone = []; this.bosses = []; this.lastShot = -99;
    this.breakdownArmed = false; this.driveT = 0; this.crowd = [];
    const D = g.dispatch;
    D.graceTime = this.T.grace; D.rbStars = this.T.rbStars || 3; D.spikes = this.T.spikes; D.ramBonus = this.T.ram;
    g.aimAssist = false;   // no free aim help in a hard mission
    for (const p of [...g.pickups.list]) if (p.type === 'health' && !p.taken) g.pickups.take(p);   // no free health packs
    if ((m.fromAct || 1) <= 1 && g.rewards && g.rewards.useAmmoBox && g.rewards.useAmmoBox()) {   // ammo is limited: buy AMMO BOXES in the shop
      const P = g.player;
      for (const id of Object.values(P.slots)) { if (!id || !P.ammo[id]) continue; const a = P.ammo[id], ms = P.magSize ? P.magSize(id) : 30; a.mag = ms; a.reserve = Math.max(a.reserve, ms * 3); }
      setTimeout(() => { if (g.mission === m) g.hud.toast(`AMMO BOX used: full ammo for every gun (${g.save.ammoBoxes || 0} left)`, 4); }, 3000);
    }
  }
  get boss() { return this.plan && this.plan.boss; }
  policeIn() { return this.T.police * (this.m.vars.alarm ? 0.55 : 1) * (this.m.easyRetry ? 1.3 : 1); }

  // Every enemy the mission spawns: tougher by chapter, some armoured, smart ones from chapter 3-4.
  onTrack(e) {
    if (!e || !e.isOfficer || e.hardDone) return;
    if (!(e.gang || e.forceHostile || e.boss)) return;
    e.hardDone = true;
    const T = this.T, easy = this.m.easyRetry ? 0.75 : 1;
    let hp = T.hp;
    if (e.boss) hp *= 1.15 * ((this.plan.pad && this.plan.pad.boss) || 1);
    else if (!e.guard && Math.random() < T.armour) { e.armoured = true; hp *= 1.7; }
    e.health = e.maxHealth = Math.max(30, Math.round(e.maxHealth * hp * easy));
    e.dmgMul = (e.dmgMul || 1) * T.dmg * (this.m.easyRetry ? 0.8 : 1);
    e.fireT = (e.fireT || 1) * T.react;
    if (T.flank && !e.anchor && e.fixedY == null) e.tactics = true;
    if (T.grenades && !e.guard && !e.boss && Math.random() < 0.3) e.grenadier = true;
    if (e.boss) this.attachBoss(e);
    this.spawned++;
  }

  startAct(n) {
    const g = this.g, m = this.m, T = this.T, P = g.player;
    this.actT = 0; this.reinfDone = 0; this.fightStart = null;
    if (T.weather && !this.wet) {   // chapter 3: bad weather on every job (rain - or night if it already rains)
      this.wet = true;
      if (!['storm', 'night', 'blackout'].includes(g.atmo.mode)) { g.atmo.set('storm', false); setTimeout(() => { if (g.mission === m && !m.done) g.hud.toast('HEAVY RAIN tonight: harder to see, slippery roads - drive with care', 5); }, 5000); }
    }
    if (n === 1 && m.def.acts && m.def.acts.plan) {   // missions that start in the action: the plan act has a clock
      m.timer(Math.round(T.stealthTime + 20 + (m.easyRetry ? 30 : 0)));
      m.timerWhy = 'Too slow - they cornered you';
      const L = { 1: 'LESSON - PARKOUR: on a roof edge the CLIMB button says LEAP: tap it to fly to the next roof. Now do it with the police behind you!', 2: 'LESSON - CHASE: stay close, BOOST on straight roads, and do not hit the carts.', 3: 'LESSON - COVER: CROUCH under the bridges and behind walls - then fight from cover.' }[this.id];
      if (L) setTimeout(() => { if (g.mission === m && !m.done) g.hud.toast(L, 7); }, 4500);
    }
    if (n === 2) {
      const undercover = m.steps.some((st) => st && st.disguise);
      if (m.vars.alarm && undercover) g.hud.toast('They heard the alarm: the police will come faster - stay in character', 4);
      else if (m.vars.alarm) {   // they knew you were coming
        const pts = ringAround(g, P.x, P.z, 14, 26, Math.round(T.alarmExtra * (m.easyRetry ? 0.75 : 1)));
        K.thugs(g, m, pts.map((p) => [p.x, p.z]), { group: 'alarm', weapon: this.ch >= 3 ? 'smg' : 'pistol' });
        g.hud.toast(`They heard the alarm: ${pts.length} extra guards at the job!`, 4);
      }
      if (!m.def.timer && !this.boss) {   // the job's clock: by chapter, but never shorter than the mission's own scenes need
        m.timer(Math.round(Math.max(T.jobTime, (m.def.target || 0) * 0.85) + (m.easyRetry ? 30 : 0))); m.timerWhy = 'Too slow - the job fell apart';
      }
      if (this.id === 1 && !g.coverTaught && !this.plan.climax) { g.coverTaught = true; setTimeout(() => { if (g.mission === m && !m.done) g.hud.toast('LESSON - COVER: stand behind a wall or a car - bullets cannot reach you there. Peek out to shoot.', 7); }, 6000); }
      if (T.snipers && !this.boss) this.spawnSnipers();
    }
    if (n === 3) {
      if (this.plan.twists.includes('breakdown')) this.breakdownArmed = true;
      if (this.plan.twists.includes('blocked')) { m.vars.hardBlocked = true; this.twistsDone.push('blocked'); }
      if (T.crowds) this.spawnCrowds();
      if (T.snipers) this.spawnSnipers();
    }
  }

  // Backup squad: the mission's own men + this reach the chapter's enemy count (not during a quiet job).
  reinforce(why) {
    const g = this.g, m = this.m, P = g.player;
    const want = Math.round((this.target - this.spawned) * (m.easyRetry ? 0.75 : 1));
    if (want <= 0) return false;
    if (g.officers.some((o) => o.guard && !o.guard.alerted && !o.dead) || g.disguise || (P.inCar && g.driving.speed > 8) || P.y > 3) return false;
    const n = Math.min(5, want), pts = ringAround(g, P.x, P.z, 24, 34, n);
    K.thugs(g, m, pts.map((p) => [p.x, p.z]), { group: 'hard_backup', weapon: this.ch >= 3 ? 'smg' : 'pistol' });
    g.hud.toast(why || `BACKUP: ${n} of ${VILLAIN(this.ch)}'s men are coming!`, 4);
    return true;
  }

  spawnSnipers() {
    const g = this.g, m = this.m, P = g.player;
    let made = 0;
    g.world.near('b', P.x - 60, P.z - 60, P.x + 60, P.z + 60, (b) => {
      if (made >= this.T.snipers || b.off || b.carOnly || b.i !== undefined || b.h < 6 || b.h > 26) return false;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, d = dist(cx, cz, P.x, P.z);
      if (d < 28 || d > 60) return false;
      const top = b.roofY ?? (0.15 + b.h + 0.05);
      const o = g.spawnOfficer(cx, cz, yawOf(P.x - cx, P.z - cz), null, { gang: true, hostile: true, weapon: 'rifle', health: 70, group: 'sniper', fixedY: top, anchor: true, marker: true });
      o.sightRange = 85; o.engageRange = 80; o.fireMul = 3.4; o.sniper = true;
      m.track(o); this.snipers.push(o); made++;
      return false;
    });
    if (made) g.hud.toast(`SNIPERS on the roofs (${made})! Watch for the red laser - get behind cover`, 5);
  }

  spawnCrowds() {
    const g = this.g, m = this.m, P = g.player;
    for (const c of ringAround(g, P.x, P.z, 35, 70, 2)) {
      for (const q of ringAround(g, c.x, c.z, 0, 5, 7)) {
        const p = K.person(g, m, q.x, q.z, Math.random() * PI * 2, pick(['m_tee', 'f_pink', 'm_sweater', 'f_coat', 'm_hoodie']), { gesture: pick(['talk', 'look', 'phone']) });
        p.calm = true; this.crowd.push(p);
      }
    }
    g.hud.toast('A festival crowd fills the streets - push through or go round', 4);
  }

  // ---------- Bosses: three phases, minions, new attacks, one retreat you must chase ----------
  attachBoss(b) {
    const H = b.hard3 = { phase: 1, retreated: false, invuln: false };
    this.bosses.push(b);
    const orig = b.takeDamage.bind(b);
    b.takeDamage = (amount, byPlayer, fx, fz) => {
      if (b.dead) return;
      if (H.invuln) { if (byPlayer && Math.random() < 0.3) this.g.hud.popup('HE IS RUNNING - CHASE HIM!', 'bad'); return; }
      const max = b.maxHealth, gate = H.phase === 1 ? max * 2 / 3 : H.phase === 2 && !H.retreated ? max * 0.5 : H.phase === 2 ? max / 3 : 0;
      if (gate > 0 && b.health - amount < gate) amount = Math.max(0, b.health - gate + 0.5);   // never skip a phase
      orig(amount, byPlayer, fx, fz);
      if (b.dead || gate <= 0 || b.health > gate + 0.6) return;
      if (H.phase === 1) this.bossPhase(b, 2);
      else if (!H.retreated) this.bossRetreat(b);
      else this.bossPhase(b, 3);
    };
  }
  minions(b, n) {
    const g = this.g, m = this.m;
    n = Math.max(1, Math.round((n + ((this.plan.pad && this.plan.pad.boss) ? 2 : 0)) * (m.easyRetry ? 0.75 : 1)));   // (a padded boss brings 2 more men)
    if (b.fixedY != null) {
      const p = g.platforms && g.platforms.under(b.x, b.z, b.fixedY + 0.5);
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(p ? { x: clamp(b.x + (Math.random() - 0.5) * 8, p.x0 + 0.8, p.x1 - 0.8), z: clamp(b.z + (Math.random() - 0.5) * 8, p.z0 + 0.8, p.z1 - 0.8) } : { x: b.x + (Math.random() - 0.5) * 4, z: b.z + (Math.random() - 0.5) * 4 });
      for (const q of pts) { const o = g.spawnOfficer(q.x, q.z, b.yaw, null, { gang: true, hostile: true, weapon: 'pistol', group: 'bossmen', fixedY: b.fixedY, anchor: true }); m.track(o); if (p && p.riders && p.move) p.riders.push(o); }
    } else K.thugs(g, m, ringAround(g, b.x, b.z, 6, 13, n).map((q) => [q.x, q.z]), { group: 'bossmen', weapon: this.ch >= 3 ? 'smg' : 'pistol' });
  }
  bossPhase(b, n) {
    const g = this.g, H = b.hard3;
    H.phase = n;
    const name = (b.bossName || 'THE BOSS').replace(/\s*\(.*\)/, '');
    if (n === 2) {
      b.grenadier = true; b.grenT = 3;
      this.minions(b, 2 + Math.floor(this.ch / 3));
      g.hud.showBig(`PHASE 2 - ${name} CALLS HIS MEN`, '#ff7a3d', 1.8);
      g.hud.toast(`${name} is throwing grenades now - watch for the red rings on the ground and move!`, 5);
    } else {
      b.dmgMul = (b.dmgMul || 1) * 1.3; b.fireMul = 0.7; b.grenT = 1;
      this.minions(b, 3 + Math.floor(this.ch / 3));
      g.hud.showBig(`FINAL PHASE - ${name} IS FURIOUS`, '#ff3a2d', 1.8);
      g.hud.toast(`${name} hits harder and faster now - keep moving between cover`, 5);
    }
    g.slowmo(0.6, 0.4); g.camera3p.shake(0.4);
  }
  bossRetreat(b) {
    const g = this.g, m = this.m, H = b.hard3, P = g.player;
    H.retreated = true; H.invuln = true; H.t = 0;
    const name = (b.bossName || 'THE BOSS').replace(/\s*\(.*\)/, '');
    if (b.fixedY == null && !b.anchor) {   // on the ground: he runs - chase him
      let best = null;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * PI * 2, r = 32 + Math.random() * 14, q = free(g, b.x + Math.cos(a) * r, b.z + Math.sin(a) * r);
        const score = dist(q.x, q.z, P.x, P.z) - (g.nav.lineFree(b.x, b.z, q.x, q.z) ? 0 : 6);
        if (!best || score > best.s) best = { x: q.x, z: q.z, s: score };
      }
      b.retreatTo = best; b.engaged = true;
      g.hud.showBig(`${name} RUNS!`, '#ffc531', 1.6);
      g.hud.toast(`${name} is running away - CHASE HIM (he cannot be hurt until you catch up)`, 5);
    } else {   // up on a platform: smoke bomb - he appears on the far side
      const p = g.platforms && g.platforms.under(b.x, b.z, b.fixedY + 0.5);
      try { g.fx.explosion(b.x, b.fixedY + 1, b.z, 0.5); } catch (e) { /* */ }
      if (p) {
        const corners = [[p.x0 + 0.9, p.z0 + 0.9], [p.x1 - 0.9, p.z0 + 0.9], [p.x0 + 0.9, p.z1 - 0.9], [p.x1 - 0.9, p.z1 - 0.9]];
        const far = corners.sort((a, c) => dist(c[0], c[1], P.x, P.z) - dist(a[0], a[1], P.x, P.z))[0];
        b.x = far[0]; b.z = far[1];
      }
      this.minions(b, 2);
      g.hud.showBig('SMOKE BOMB!', '#ffc531', 1.4);
      g.hud.toast(`${name} slipped away in the smoke - get close to him again!`, 5);
    }
    m.music = 3;
  }
  updateBosses(dt) {
    const g = this.g, m = this.m, P = g.player;
    for (const b of this.bosses) {
      const H = b.hard3;
      if (!H || b.dead || !H.invuln) continue;
      H.t += dt;
      m.marker(b.x, b.z, 3, true);
      if (b.retreatTo && dist(b.x, b.z, b.retreatTo.x, b.retreatTo.z) < 2) { b.retreatTo = null; b.anchor = true; b.holdAnchor = true; }
      const caught = dist(P.x, P.z, b.x, b.z) < (b.fixedY != null ? 7 : 9);
      if (caught || H.t > (b.fixedY != null ? 10 : 60)) {
        H.invuln = false; b.retreatTo = null; if (b.holdAnchor) { b.anchor = false; b.holdAnchor = false; }
        m.marker(null);
        g.hud.showBig('CORNERED!', '#ff7a3d', 1.2);
      }
    }
  }

  // ---------- Grenades ----------
  throwGrenade(o, T) {
    const g = this.g, x = T.x + (Math.random() - 0.5) * 3, z = T.z + (Math.random() - 0.5) * 3, gy = g.world.groundAt(x, z);
    const n = { x0: o.x, z0: o.z, y0: (o.groundY || 0) + 1.6, x, z, gy, t: 0, fly: 0.9, fuse: 1.8 };
    n.mesh = new THREE.Mesh(GREN_GEO, GREN_MAT); g.scene.add(n.mesh);
    n.ring = new THREE.Mesh(RING_GEO, RING_MAT.clone()); n.ring.rotation.x = -PI / 2; n.ring.position.set(x, gy + 0.05, z); n.ring.visible = false; g.scene.add(n.ring);
    this.grenades.push(n);
    try { g.music.whoosh(); } catch (e) { /* */ }
  }
  updateGrenades(dt) {
    const g = this.g;
    for (const n of [...this.grenades]) {
      n.t += dt;
      if (n.t < n.fly) {
        const k = n.t / n.fly;
        n.mesh.position.set(n.x0 + (n.x - n.x0) * k, n.y0 + (n.gy - n.y0) * k + Math.sin(k * PI) * 3.2, n.z0 + (n.z - n.z0) * k);
      } else {
        n.mesh.position.set(n.x, n.gy + 0.12, n.z);
        n.ring.visible = true; n.ring.material.opacity = 0.35 + 0.35 * Math.abs(Math.sin(n.t * 9));
        if (Math.floor(n.t * 4) !== Math.floor((n.t - dt) * 4)) { try { g.audio.thump(0.18, 900, 0.05); } catch (e) { /* */ } }
        if (n.t >= n.fly + n.fuse) {
          g.scene.remove(n.mesh); g.scene.remove(n.ring); this.grenades = this.grenades.filter((q) => q !== n);
          try { dhamaka(g, n.x, n.gy + 0.4, n.z, 4.2, 1.1, false); } catch (e) { try { g.blast(n.x, n.z, 4.2, null, false); } catch (e2) { /* */ } }
        }
      }
    }
  }

  // ---------- Every frame ----------
  update(dt) {
    const g = this.g, m = this.m, P = g.player, T = this.T;
    if (m.done || g.mode !== 'play') return;
    this.actT += dt;
    this.minHp = Math.min(this.minHp, P.health / (P.maxHealth || 100));
    if (m.act <= 1 && P.lastShot > this.lastShot && P.lastShot > 0) this.shots1 = true;
    this.lastShot = P.lastShot;
    if (m.act === 3 && P.inCar && g.driving.car) { const c = g.driving.car, mx = c.maxHealth || 100; this.carDmg = Math.max(this.carDmg, 1 - Math.max(0, c.health) / mx); }
    // The last 5 seconds of a clock: red text + a beep every second (never a fail you cannot see coming).
    if (m.timeLeft != null && m.timeLeft > 0 && m.timeLeft <= 5.05) {
      const s = Math.ceil(m.timeLeft);
      if (this.warn.sec !== s) { this.warn.sec = s; try { g.audio.thump(0.5, 880, 0.12); } catch (e) { /* */ } if (s === 5) g.hud.showBig('5 SECONDS LEFT!', '#ff3a2d', 1.2); else g.hud.popup(`${s}`, 'bad'); }
    } else this.warn.sec = null;
    // A friend / VIP about to die: warn (sound + red text) before it happens.
    for (const v of [m.vars.hardFriend, ...Object.values(m.vars).filter((q) => q && q.vipHP !== undefined && q !== m.vars.hardFriend)]) {
      if (!v || v.vipHP === undefined || v.dead) continue;
      if (v.vipHP < 30 && v.vipHP > 0 && g.time - (this.warn['v' + (v.vipName || '')] || -99) > 6) {
        this.warn['v' + (v.vipName || '')] = g.time; try { g.audio.thump(0.5, 660, 0.15); } catch (e) { /* */ }
        g.hud.showBig(`${(v.vipName || 'THEY ARE')} BADLY HURT!`, '#ff3a2d', 1.3); g.hud.toast('Protect them NOW - take out the men nearest to them', 3);
      }
    }
    // A runner about to escape.
    const run = g.ambient.find((q) => q.runner && !q.dead);
    if (run && dist(run.x, run.z, P.x, P.z) > 50 && g.time - (this.warn.run || -99) > 5) { this.warn.run = g.time; try { g.audio.thump(0.4, 520, 0.12); } catch (e) { /* */ } g.hud.showBig('HE IS GETTING AWAY!', '#ff3a2d', 1.1); }
    // Act 2: backup squads up to the chapter's enemy count.
    if (m.act === 2 && !this.boss && !this.holding && ((this.reinfDone === 0 && this.actT > 40) || (this.reinfDone === 1 && this.actT > 100))) { if (this.reinforce()) this.reinfDone++; else if (this.actT > 160) this.reinfDone = 2; }
    // Enemies call backup if the fight is not over within 20 seconds.
    const engaged = g.officers.filter((o) => !o.dead && (o.gang || o.forceHostile) && o.engaged && o.seesPlayer && o.group !== 'look' && dist(o.x, o.z, P.x, P.z) < 45);
    if (engaged.length >= 2) {
      if (this.fightStart == null) this.fightStart = g.time;
      if (g.time - this.fightStart > 20 && this.backups < T.backups && !this.boss) {
        this.backups++; this.fightStart = g.time + 25;
        const pts = ringAround(g, P.x, P.z, 26, 36, Math.round((2 + Math.floor(this.ch / 3)) * (m.easyRetry ? 0.75 : 1)));
        K.thugs(g, m, pts.map((q) => [q.x, q.z]), { group: 'called', weapon: this.ch >= 3 ? 'smg' : 'pistol' });
        g.hud.showBig('THEY CALLED BACKUP!', '#ff4438', 1.4); g.hud.toast(`${pts.length} more coming - finish fights faster next time`, 4);
      }
    } else if (engaged.length === 0) this.fightStart = null;
    // Grenade throwers (chapter 3+) and bosses from phase 2.
    for (const o of g.officers) {
      if (o.dead || !o.grenadier || !o.seesPlayer || P.inCar || P.y > 3 || P.plat) continue;   // (not at a player up on a roof, a ride or a moving deck)
      o.grenT = (o.grenT ?? 4 + Math.random() * 4) - dt;
      const d = dist(o.x, o.z, P.x, P.z);
      if (o.grenT <= 0 && d > 7 && d < 22) { o.grenT = (o.boss ? 6 : 9) + Math.random() * 5; this.throwGrenade(o, P); }
    }
    this.updateGrenades(dt);
    // Snipers: a red laser before each shot.
    for (const o of this.snipers) {
      let L = o.laser;
      const show = !o.dead && o.seesPlayer && o.fireT < 1.2;
      if (show && !L) { L = o.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xff2020 })); g.scene.add(L); }
      if (L) { L.visible = show; if (show) { const a = L.geometry.attributes.position; a.setXYZ(0, o.x, (o.groundY || 0) + 1.5, o.z); a.setXYZ(1, P.x, P.y + 1.2, P.z); a.needsUpdate = true; } }
    }
    this.updateBosses(dt);
    // Breakdown twist: the getaway car dies a few seconds into the drive.
    if (this.breakdownArmed && m.act === 3 && !P.inCar && this.actT > 30) {   // escaping on foot: no car to break down
      this.breakdownArmed = false; m.vars.hardBlocked = true; m.vars.needBackup = true; this.twistsDone.push('blocked');
    }
    if (this.breakdownArmed && m.act === 3 && P.inCar && g.driving.car) {
      this.driveT += g.driving.speed > 5 ? dt : 0;
      if (this.driveT > 7) {
        this.breakdownArmed = false;
        const c = g.driving.car; c.broken = true;   // (v11.6: the engine dies - the car's health stays as it was)
        g.hud.showBig('ENGINE DEAD!', '#ff4438', 1.6); g.hud.toast('TWIST: the car broke down - get out and run (or steal another one)', 5);
        g.say([['VIKRAM', 'No no no... not now! Chalo, on foot.']]);
        this.twistsDone.push('breakdown');
      }
    }
  }

  cleanup() {
    const g = this.g;
    for (const n of this.grenades) { g.scene.remove(n.mesh); g.scene.remove(n.ring); }
    for (const o of this.snipers) if (o.laser) g.scene.remove(o.laser);
    this.grenades = []; this.snipers = [];
    const D = g.dispatch; D.graceTime = null; D.rbStars = null; D.spikes = false; D.ramBonus = 0;
    if (g.aimAssistSetting !== undefined) g.aimAssist = g.aimAssistSetting;   // the player's own setting again
  }
}

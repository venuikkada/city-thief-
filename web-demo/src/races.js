// v12 RACES and UNIQUE STUNT JUMPS.
// RACES start at the chequered flags (map: 🏁). Bring the right vehicle, stop at the flag, pay the entry and START:
//   STREET RACE  "Navapur Night Run"   - any car, round the city, 3 rivals
//   BIKE RACE    "Ghat Road Rally"     - motorbike or scooter, up NH-48 and its hairpins to Rajgarh, 3 rivals
//   BOAT RACE    "Sagarpet Sea Sprint" - a boat, round the lighthouse and back, 2 rivals
//   HELI RACE    "Kaala Dweep Sky Race" - a helicopter, through rings in the sky to the island, against the clock
// Rivals follow the course (they slow for corners and keep the race close); you can bump them.
// STUNT JUMPS: the yellow ramps. Fly far enough off one to tick it off (map: ▲, green = done). All of them: a big bonus.
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial } from './mesh.js';
import { ROADS, spline } from './geo.js';
import { TWO_WHEEL, FLOATS } from './vehicles.js';
import { rupees, rand } from './sideutil.js';
import { dist } from './util.js';

const PI = Math.PI;
const NOT_CAR = new Set(['bus', 'truck', 'tractor', 'firetruck', 'camelcart', 'boat', 'fishboat', 'heli', 'plane', 'bike', 'scooter']);
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// Course builders: a list of [x, z, y?] points along the way (y only for the sky race).
function cornersPath(c, step) {
  const out = [];
  for (let i = 0; i < c.length - 1; i++) {
    const [ax, az] = c[i], [bx, bz] = c[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 0; k < n; k++) out.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  out.push(c[c.length - 1]);
  return out;
}

// Round the sharp corners off (a few averaging passes; the ends stay put).
function smoothPath(pts, passes = 5) {
  let a = pts.map((p) => [p[0], p[1]]);
  for (let k = 0; k < passes; k++) {
    const b = a.map((p) => [p[0], p[1]]);
    for (let i = 2; i < a.length - 2; i++) for (const j of [0, 1]) b[i][j] = (a[i - 2][j] + a[i - 1][j] * 2 + a[i][j] * 3 + a[i + 1][j] * 2 + a[i + 2][j]) / 9;
    a = b;
  }
  return a;
}

const RACES = [
  { id: 'street', kind: 'STREET RACE', name: 'NAVAPUR NIGHT RUN', color: '#ffc531', need: 'a car', entry: 200, prize: 1800, vmax: 27.5, width: 4.2,
    test: (c) => !NOT_CAR.has(c.type), rivals: [['sports', 0x9e1b1b], ['sedan', 0x1d1e22], ['suv', 0x22468f]],
    flag: [150, -158], start: [150, -150], cp: 75, pass: 11,
    course: () => [[150, -150], [-225, -150], [-225, 225], [0, 225], [0, 75], [225, 75], [225, -150], [150, -150]], corners: true },
  { id: 'bike', kind: 'BIKE RACE', name: 'GHAT ROAD RALLY', color: '#ff7a2f', need: 'a motorbike or scooter', entry: 150, prize: 1500, vmax: 27, width: 3,
    test: (c) => TWO_WHEEL.has(c.type), rivals: [['bike', 0x1d1e22], ['bike', 0x9e1b1b], ['scooter', 0xf2f2f2]],
    flag: [9, 765], start: [0, 765], cp: 60, pass: 10,
    course: () => [[0, 765], ...ROADS[0].pts.filter((p) => p[1] >= 800).map((p) => [p[0], p[1]])] },
  { id: 'boat', kind: 'BOAT RACE', name: 'SAGARPET SEA SPRINT', color: '#4fc3ff', need: 'a boat', entry: 200, prize: 1600, vmax: 19.5, width: 5, water: true,
    test: (c) => FLOATS.has(c.type), rivals: [['boat', 0xd62828], ['boat', 0x1d70b8]],
    flag: null, start: [-1135, -205], cp: 70, pass: 15,
    course: () => [[-1135, -205], [-1230, -250], [-1330, -250], [-1400, -215], [-1385, -300], [-1250, -335], [-1110, -300], [-1000, -245], [-1060, -215], [-1135, -205]] },
  { id: 'heli', kind: 'HELI RACE', name: 'KAALA DWEEP SKY RACE', color: '#c86bff', need: 'a helicopter', entry: 300, prize: 2500, air: true,
    test: (c) => c.type === 'heli', rivals: [],
    flag: [-1256, 20], start: [-1272, 20], pass: 11,
    rings: [[-1220, -60, 35], [-1120, -230, 42], [-960, -380, 48], [-800, -520, 50], [-640, -660, 45], [-470, -780, 30], [-400, -880, 34],
      [-330, -960, 26], [-270, -1010, 22], [-380, -1100, 16], [-520, -1100, 12], [-330, -1064, 10]] },
];

export class Races {
  constructor(side) {
    this.side = side; this.game = side.game;
    this.race = null; this.hud = '';
    const g = this.game, W = g.world;
    // Start flags: a tall pole with a chequered flag (and a ring on the ground / a buoy on the water).
    const flagTex = (() => {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 40; const c = cv.getContext('2d');
      for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#fff'; c.fillRect(i * 8, j * 8, 8, 8); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
    })();
    const flagMat = new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide });
    const poleGeo = mergeParts([part(BOX, 0xdddddd, 0, 4, 0, 0.18, 8, 0.18), part(BOX, 0x333333, 0, 0.1, 0, 0.8, 0.2, 0.8)]);
    this.flags = [];
    for (const R of RACES) {
      const [fx, fz] = R.flag || R.start;
      const y = R.water ? W.waterAt(fx, fz) - 0.3 : W.groundAt(fx, fz);
      const G = new THREE.Group();
      G.add(new THREE.Mesh(poleGeo, vertexColorMaterial));
      if (R.water) G.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0xff6a1f, roughness: 0.6 })));
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6), flagMat); fl.position.set(1.4, 7.1, 0); G.add(fl);
      G.position.set(fx, y, fz);
      g.scene.add(G);
      this.flags.push({ R, G, fl });
    }
    // Checkpoint gates: arches on the ground / rings in the sky (current one bright, the one after dim).
    const gm = (op) => new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: op, toneMapped: false, depthWrite: false });
    this.gates = [new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40, PI), gm(0.9)), new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 40, PI), gm(0.35))];
    this.rings = [new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), gm(0.9)), new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 48), gm(0.35))];
    for (const m of [...this.gates, ...this.rings]) { m.visible = false; g.scene.add(m); }
    this.buildJumps();
  }

  // ---------- the card at a start flag ----------
  offer() {
    const g = this.game, P = g.player, c = g.driving.car;
    const me = P.inCar && c ? c : P;
    for (const R of RACES) {
      const [sx, sz] = R.start;
      if (Math.abs(me.x - sx) > 40 || Math.abs(me.z - sz) > 40) continue;
      if (Math.hypot(me.x - sx, me.z - sz) > (R.water ? 22 : R.air ? 20 : 16)) continue;
      const best = this.side.S.races[R.id], bestTxt = best && best.best ? ` · BEST ${clock(best.best)}` : '';
      const base = { key: 'race:' + R.id, no: `${R.kind}${bestTxt}`, title: `🏁 ${R.name}`, color: R.color };
      const info = R.air ? `Fly through ${R.rings.length} rings to Kaala Dweep, against the clock.` : `${R.rivals.length} rivals. Entry ${rupees(R.entry)}, win ${rupees(R.prize)}.`;
      if (!P.inCar || !c || !R.test(c)) return { ...base, brief: `${info} Come here in ${R.need}.`, btn: `BRING ${R.need.toUpperCase()}`, off: true };
      if (R.air && g.driving.air) return { ...base, brief: `${info} Land on the helipad first.`, btn: 'LAND FIRST', off: true };
      if (g.driving.speed > 3) return null;
      if (g.dispatch.active) return { ...base, brief: 'The police are after you! Lose them first.', btn: 'LOSE THE POLICE FIRST', off: true };
      const rich = g.save.coins >= R.entry;
      return { ...base, brief: `${info} ${R.air ? `Entry ${rupees(R.entry)}, gold ${rupees(R.prize)}.` : ''}`, btn: rich ? `▶ RACE · ENTRY ${rupees(R.entry)}` : `NEED ${rupees(R.entry)}`, off: !rich, go: () => this.start(R, c) };
    }
    return null;
  }

  // ---------- a race ----------
  start(R, car) {
    const g = this.game, W = g.world;
    if (!this.side.spend(R.entry)) return;
    // The course: dense points the rivals follow, and the checkpoints on it.
    let pts;
    if (R.air) pts = R.rings.map((r) => [r[0], r[1], r[2]]);
    else if (R.corners) pts = smoothPath(cornersPath(R.course(), 4));
    else pts = spline(R.course(), 4).map((p) => [p.x, p.z]);
    if (R.water) pts = pts.map(([x, z]) => { let zz = z; for (let k = 0; k < 25 && !W.isDeepWater(x, zz, 99); k++) zz -= 8; return [x, zz]; });
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1];
    let cps;
    if (R.air) cps = pts.map((p, i) => ({ x: p[0], z: p[1], y: Math.max(p[2], W.groundAt(p[0], p[1]) + 9), s: cum[i] }));
    else {
      cps = [];
      for (let s = R.cp; s < total - R.cp * 0.5; s += R.cp) cps.push(this.at({ pts, cum }, s));
      cps.push(this.at({ pts, cum }, total));
    }
    const race = this.race = { R, car, pts, cum, total, cps, i: 0, t: -3.2, count: 3, rivals: [], away: 0, place: 1, done: false };
    // The grid: the player and the rivals side by side at the start.
    if (!R.air) {
      const grid = [[2, -R.width * 0.5], [2, R.width * 0.5], [-7, R.width * 0.5], [-7, -R.width * 0.5]];
      const me = this.pose(race, grid[3][0] + 9, grid[3][1]);
      this.put(car, me, R);
      g.driving.vx = 0; g.driving.vz = 0;
      R.rivals.forEach(([type, color], k) => {
        const p = this.pose(race, grid[k][0] + 9, grid[k][1]);
        const c = g.spawnParkedCar(type, color, p.x, p.z, p.yaw);
        c.fleet = true; c.racer = true;
        const b = c.vehicle && c.vehicle.body;
        if (b && b.userData.riderGeo) b.geometry = b.userData.riderGeo;   // two-wheelers: a rider on board
        this.put(c, p, R);
        race.rivals.push({ c, s: grid[k][0] + 9, lane: grid[k][1], laneTo: grid[k][1], v: 0, skill: [1.0, 0.95, 0.91][k] || 0.9, done: false, avoidT: 0, lastYaw: p.yaw });
      });
    }
    this.side.begin({ kind: 'race', update: (dt, input) => this.tick(dt, input), end: (why) => this.end(why) });
    g.hud.showBig(R.name, R.color, 1.6);
    if (g.audio.chime) g.audio.chime(0.5);
  }

  // Where on the course is distance s (with a sideways lane offset)?
  at(race, s, lane = 0) {
    const { pts, cum } = race;
    let lo = 1, hi = cum.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m + 1; else hi = m; }
    const i = lo;
    const a = pts[i - 1], b = pts[i], seg = Math.max(0.001, cum[i] - cum[i - 1]), k = Math.min(1, Math.max(0, (s - cum[i - 1]) / seg));
    const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return { x: x + Math.cos(yaw) * lane, z: z - Math.sin(yaw) * lane, yaw, s };
  }

  pose(race, s, lane) { return this.at(race, Math.max(0, s), lane); }

  put(c, p, R) {
    const W = this.game.world;
    c.x = p.x; c.z = p.z; c.yaw = p.yaw;
    c.y = R.water ? W.waterAt(p.x, p.z) - 0.2 : W.groundAt(p.x, p.z, (c.y || 0) + 2);
    c.syncMesh();
  }

  // How sharp is the course in the next `ahead` metres? (radians of turning)
  bend(race, s, ahead) {
    const a = this.at(race, s), b = this.at(race, s + ahead * 0.5), c = this.at(race, s + ahead);
    const d1 = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)), d2 = Math.atan2(Math.sin(c.yaw - b.yaw), Math.cos(c.yaw - b.yaw));
    return Math.abs(d1) + Math.abs(d2);
  }

  tick(dt, input) {
    const r = this.race, g = this.game, P = g.player, R = r.R, car = r.car;
    if (!r) { this.side.stop('quit'); return; }
    if (P.dead) { this.side.stop('fail'); return; }
    if (car.exploded || car.wrecked) { this.over('Your vehicle is wrecked - race over'); return; }
    if (!P.inCar || g.driving.car !== car) {
      r.away += dt;
      if (r.away > 8) { this.over('You left the race'); return; }
      this.show(`Get back on - ${Math.ceil(8 - r.away)}`);
    } else r.away = 0;
    // 3-2-1-GO (hold still on the grid).
    if (r.t < 0) {
      r.t += dt;
      const n = Math.ceil(-r.t);
      if (n !== r.count && n >= 1 && n <= 3) { r.count = n; g.hud.showBig(String(n), '#ffffff', 0.8); g.audio.warnBeep(1, 0.5); }
      if (r.t >= 0) { g.hud.showBig('GO!', '#4dff66', 1); g.audio.warnBeep(2, 0.8); }
      input.gas = false; input.brake = false; input.boost = false; input.handbrake = !R.air;
      this.gatesShow(r);
      this.show(R.air ? 'Get ready...' : 'Get ready... wait for GO');
      return;
    }
    r.t += dt;
    // Checkpoints.
    const cp = r.cps[r.i];
    if (cp) {
      const me = car;
      const close = R.air ? Math.hypot(me.x - cp.x, me.z - cp.z, (me.y || 0) - cp.y) < R.pass : Math.hypot(me.x - cp.x, me.z - cp.z) < R.pass;
      if (close) {
        r.i++;
        if (g.audio.chime) g.audio.chime(0.35);
        if (r.i >= r.cps.length) { this.finish(); return; }
      }
    }
    // Rivals.
    const myS = r.i < r.cps.length ? r.cps[r.i].s - Math.min(R.cp || 999, Math.hypot(car.x - r.cps[r.i].x, car.z - r.cps[r.i].z)) : r.total;
    r.myS = myS;
    let ahead = 0;
    for (const v of r.rivals) {
      this.drive(r, v, dt, myS);
      if (v.done || v.s > myS) ahead++;
    }
    r.place = ahead + 1;
    this.gatesShow(r);
    const n = r.cps.length;
    this.show(R.air ? `Fly through ring ${r.i + 1}/${n}` : `CHECKPOINT ${r.i + 1}/${n} · POSITION ${r.place}/${r.rivals.length + 1}`);
  }

  drive(r, v, dt, myS) {
    const g = this.game, R = r.R, c = v.c;
    if (c.inactive || c.playerControlled || c.exploded) { v.done = true; v.gone = true; return; }
    if (v.done) { v.v = Math.max(0, v.v - 8 * dt); } else {
      const bend = this.bend(r, v.s, 34);
      let want = R.vmax * v.skill * (1 - Math.min(0.62, bend * 0.75));
      const gap = v.s - myS;
      if (gap > 45) want *= 0.8; else if (gap < -45) want *= 1.18; else if (gap < -15) want *= 1.06;
      // Something in the way (not the player): move over and ease off.
      v.avoidT -= dt;
      if (v.avoidT <= 0) {
        v.avoidT = 0.3;
        const look = this.at(r, v.s + 12, v.lane);
        const block = g.cars.some((o) => o !== c && !o.racer && !o.playerControlled && !o.inactive && Math.abs(o.x - look.x) < 3.2 && Math.abs(o.z - look.z) < 3.2);
        if (block) { v.laneTo = -v.lane || R.width * 0.5; v.slowT = 1; }
      }
      if (v.slowT > 0) { v.slowT -= dt; want *= 0.65; }
      v.v += Math.max(-14 * dt, Math.min(6.5 * dt, want - v.v));
    }
    v.lane += Math.max(-2.5 * dt, Math.min(2.5 * dt, v.laneTo - v.lane));
    v.s += v.v * dt;
    if (!v.done && v.s >= r.total) { v.done = true; v.finishT = r.t; v.s = r.total; }
    const p = this.at(r, Math.min(v.s, r.total), v.lane);
    this.put(c, p, R);
    c.speed = v.v;
    if (R.water) { c.y += Math.sin(g.time * 3 + v.skill * 9) * 0.05; c.syncMesh(); if (v.v > 6 && Math.random() < 0.5) g.fx.wake(c.x - Math.sin(c.yaw) * c.halfL, g.world.waterAt(c.x, c.z), c.z - Math.cos(c.yaw) * c.halfL); }
    if (TWO_WHEEL.has(c.type)) {
      const turn = Math.atan2(Math.sin(p.yaw - v.lastYaw), Math.cos(p.yaw - v.lastYaw)) / Math.max(dt, 1e-3);
      v.lean = (v.lean || 0) + (Math.max(-0.5, Math.min(0.5, -turn * v.v * 0.04)) - (v.lean || 0)) * Math.min(1, dt * 6);
      c.mesh.rotation.z = v.lean;
    }
    v.lastYaw = p.yaw;
  }

  gatesShow(r) {
    const g = this.game, W = g.world, R = r.R;
    const list = R.air ? this.rings : this.gates;
    for (const m of [...this.gates, ...this.rings]) m.visible = false;
    for (let k = 0; k < 2; k++) {
      const cp = r.cps[r.i + k], m = list[k];
      if (!cp) continue;
      m.visible = true;
      if (R.air) { m.position.set(cp.x, cp.y, cp.z); m.scale.setScalar(10); const nx = r.cps[r.i + k + 1] || cp, prev = r.cps[r.i + k - 1] || { x: r.car.x, z: r.car.z }; m.rotation.set(0, Math.atan2((nx.x - prev.x) || 1e-3, (nx.z - prev.z) || 1e-3), 0); }
      else {
        const y = R.water ? W.waterAt(cp.x, cp.z) : W.groundAt(cp.x, cp.z);
        m.position.set(cp.x, y, cp.z); m.rotation.set(0, cp.yaw, 0);
        m.scale.setScalar(R.width + (R.water ? 6 : 3.4));
      }
    }
    const cp = r.cps[r.i];
    if (cp) g.setMarker({ x: cp.x, z: cp.z, r: R.air ? 4 : 3, y: R.air ? cp.y - 4 : R.water ? W.waterAt(cp.x, cp.z) : undefined });
  }

  finish() {
    const r = this.race, g = this.game, R = r.R;
    const place = R.air ? 1 : r.place, t = r.t;
    const rec = this.side.S.races[R.id] = this.side.S.races[R.id] || { best: 0, wins: 0 };
    const newBest = !rec.best || t < rec.best;
    if (newBest) rec.best = Math.round(t * 10) / 10;
    let prize = 0, title;
    if (R.air) {
      const par = r.total / 31;   // gold: an average of 31 m/s
      const medal = t <= par ? 'GOLD' : t <= par * 1.25 ? 'SILVER' : t <= par * 1.55 ? 'BRONZE' : '';
      prize = medal === 'GOLD' ? R.prize : medal === 'SILVER' ? R.prize * 0.45 : medal === 'BRONZE' ? R.entry * 1.5 : 0;
      title = medal ? `${medal}! ${clock(t)}` : `TOO SLOW · ${clock(t)}`;
      if (medal === 'GOLD') rec.wins++;
    } else {
      prize = place === 1 ? R.prize : place === 2 ? R.prize * 0.35 : place === 3 ? R.entry : 0;
      title = place === 1 ? 'YOU WIN!' : `${place}${['ST', 'ND', 'RD', 'TH'][Math.min(3, place - 1)]} PLACE`;
      if (place === 1) rec.wins++;
    }
    g.hud.showBig(title, place === 1 ? '#ffc531' : '#ffffff', 2.6);
    if (place === 1) { g.slowmo(1, 0.4); if (g.music.passed) g.music.passed(); }
    if (prize) this.side.pay(Math.round(prize), `${R.kind} · ${title}`);
    g.hud.toast(`${R.name}: ${clock(t)}${newBest ? ' · NEW BEST!' : ''}`, 3.5);
    this.side.stop('done');
  }

  over(msg) {
    const g = this.game;
    g.hud.showBig('RACE OVER', '#ff5a5a', 2);
    g.hud.toast(msg, 3);
    this.side.stop('fail');
  }

  end() {
    const r = this.race, g = this.game;
    this.race = null; this.hud = '';
    for (const m of [...this.gates, ...this.rings]) m.visible = false;
    if (!r) return;
    for (const v of r.rivals) {
      const c = v.c;
      if (c.inactive) continue;
      c.racer = false; c.fleet = false; c.speed = 0; c.mesh.rotation.z = 0;
      if (Math.hypot(c.x - g.player.x, c.z - g.player.z) > 45) g.removeCar(c);   // far away: gone; close by: left parked
    }
  }

  show(obj) {
    const r = this.race, g = this.game, R = r.R;
    const title = `🏁 ${R.kind} · ${R.name}`;
    if (title + obj !== this.hud) { this.hud = title + obj; g.hud.setMission(title, obj); }
    g.hud.setClock(r.t < 0 ? 'GET READY' : `⏱ ${clock(r.t)}`);
  }

  // ---------- UNIQUE STUNT JUMPS ----------
  buildJumps() {
    const g = this.game, W = g.world;
    this.jumps = W.ramps.map((r, i) => ({ id: 'n' + i, ramp: r, need: Math.round(12 + r.h * 7), name: 'NAVAPUR' }));
    // New ramps in the big world (each one is checked: flat run-up, a clear landing, no water).
    const CAND = [
      { id: 'w1', x: -40, z: 1642, yaw: PI / 2, len: 9, h: 3, w: 6, name: 'RAJGARH AIRSTRIP' },
      { id: 'w2', x: -575, z: -1100, yaw: PI / 2, len: 9, h: 3, w: 6, name: 'KAALA DWEEP AIRSTRIP' },
      { id: 'w3', x: 11, z: 600, yaw: 0, len: 7, h: 2, w: 4.4, name: 'HIGHWAY SHOULDER' },
      { id: 'w4', x: -11, z: 470, yaw: PI, len: 7, h: 2, w: 4.4, name: 'PETROL PUMP RUN' },
      { id: 'w5', x: -120, z: 658, yaw: -PI / 2, len: 7, h: 1.8, w: 4.2, name: 'DHANPUR DIRT ROAD' },
      { id: 'w6', x: 360, z: 1226, yaw: PI / 2, len: 7, h: 1.8, w: 4.2, name: 'BHILWARA DIRT ROAD' },
      { id: 'w7', x: -330, z: -885, yaw: 2.42, len: 7, h: 1.6, w: 4.2, name: 'ISLAND TRACK' },
      { id: 'w8', x: -1030, z: 330, yaw: 0, len: 7, h: 2, w: 4.4, name: 'SAGARPET OUTSKIRTS' },
    ];
    const tris = [], cols = [];
    let made = 0;
    for (const C of CAND) {
      const ok = this.rampSpot(C);
      if (!ok) continue;
      const fx = Math.sin(C.yaw), fz = Math.cos(C.yaw), rx = -fz, rz = fx, y0 = W.groundAt(ok.x, ok.z);
      const P = (u, v, y) => [ok.x + fx * u + rx * v, y0 + y, ok.z + fz * u + rz * v], hw = C.w / 2;
      const a = P(0, -hw, 0.02), b = P(0, hw, 0.02), c = P(C.len, hw, C.h), d = P(C.len, -hw, C.h), e = P(C.len, hw, -0.4), f = P(C.len, -hw, -0.4), a2 = P(0, -hw, -0.4), b2 = P(0, hw, -0.4);
      const t = [a, b, c, a, c, d, d, c, e, d, e, f, a, d, f, a, f, a2, b, e, c, b, b2, e];
      for (let i = 0; i < t.length; i++) { tris.push(...t[i]); cols.push(...(i < 6 ? [0.95, 0.72, 0.08] : [0.22, 0.22, 0.24])); }
      for (let k = 0; k < 4; k++) {
        const u0 = C.len * (0.12 + k * 0.22), u1 = u0 + 0.5, yy = (u) => C.h * u / C.len + 0.03;
        const q = [P(u0, -hw * 0.9, yy(u0)), P(u0, hw * 0.9, yy(u0)), P(u1, hw * 0.9, yy(u1)), P(u1, -hw * 0.9, yy(u1))];
        for (const v of [q[0], q[1], q[2], q[0], q[2], q[3]]) { tris.push(...v); cols.push(0.08, 0.08, 0.08); }
      }
      const R = { x: ok.x, z: ok.z, fx, fz, len: C.len, h: C.h, w: C.w, y0 };
      W.ramps.push(R);
      const PF = g.regions && g.regions.props, land = C.len + 12 + C.h * 9, m = C.w / 2 + 3;   // no trees on the run-up or the landing
      if (PF && PF.keepOut) {
        const xs = [ok.x - fx * 40, ok.x + fx * land], zs = [ok.z - fz * 40, ok.z + fz * land];
        PF.keepOut.push({ x0: Math.min(...xs) - m, z0: Math.min(...zs) - m, x1: Math.max(...xs) + m, z1: Math.max(...zs) + m });
      }
      this.jumps.push({ id: C.id, ramp: R, need: Math.round(12 + C.h * 7), name: C.name });
      made++;
    }
    if (made) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, vertexColorMaterial);
      m.receiveShadow = true;
      g.scene.add(m);
    }
    this.air = false; this.rampId = null; this.rampT = -9;
  }

  // A good place for a ramp near C: a flat run-up behind it, a clear, dry landing in front. Returns {x, z} or null.
  rampSpot(C) {
    const W = this.game.world, fx = Math.sin(C.yaw), fz = Math.cos(C.yaw);
    for (const shift of [0, -12, 12, -24, 24]) {
      const x = C.x + fx * shift, z = C.z + fz * shift, y0 = W.groundAt(x, z);
      let bad = W.isDeepWater(x, z, 99);
      for (let u = -40; u <= 0 && !bad; u += 5) if (Math.abs(W.groundAt(x + fx * u, z + fz * u) - y0) > 1.2 || W.isDeepWater(x + fx * u, z + fz * u, 99)) bad = true;
      const land = C.len + 12 + C.h * 9;
      for (let u = C.len; u <= land && !bad; u += 5) { const gy = W.groundAt(x + fx * u, z + fz * u); if (gy > y0 + C.h + 0.5 || gy < y0 - 5 || W.isDeepWater(x + fx * u, z + fz * u, 99)) bad = true; }
      if (!bad && W.pathBlocked(x - fx * 40, z - fz * 40, x + fx * land, z + fz * land, C.w / 2 + 0.5)) bad = true;
      for (let u = -40; u <= land && !bad; u += 4) {   // trees and rocks on the way
        const px = x + fx * u, pz = z + fz * u, rr = C.w / 2 + 1;
        if (W.near('c', px - rr, pz - rr, px + rr, pz + rr, (o) => Math.hypot(o.x - px, o.z - pz) < o.r + rr)) bad = true;
      }
      if (!bad) return { x, z };
    }
    return null;
  }

  // Every frame in the free world: which ramp did he fly off, and how far did he go?
  update(dt) {
    const g = this.game, D = g.driving, c = D.car, P = g.player;
    // Flags wave; far ones are not drawn.
    for (const F of this.flags) {
      const d = Math.abs(F.G.position.x - g.camera.position.x) + Math.abs(F.G.position.z - g.camera.position.z);
      F.G.visible = d < 600 && !this.race;
      if (F.G.visible && d < 200) F.fl.rotation.y = Math.sin(g.time * 2.2 + F.G.position.x) * 0.25;
    }
    if (!P.inCar || !c || c.flies || c.floats) { this.air = false; return; }
    if (!D.air) {
      for (const J of this.jumps) {
        const r = J.ramp, dx = c.x - r.x, dz = c.z - r.z, u = dx * r.fx + dz * r.fz;
        if (u < -1 || u > r.len + 1 || Math.abs(-dx * r.fz + dz * r.fx) > r.w / 2 + 0.5) continue;
        this.rampId = J.id; this.rampT = g.time; break;
      }
    }
    if (D.air && !this.air) { this.air = true; this.jump = g.time - this.rampT < 0.5 ? this.jumps.find((j) => j.id === this.rampId) : null; this.jx = c.x; this.jz = c.z; }
    if (!D.air && this.air) {
      this.air = false;
      const J = this.jump; this.jump = null;
      if (!J || c.wrecked) return;
      const d = dist(this.jx, this.jz, c.x, c.z), S = this.side.S;
      if (S.jumps.includes(J.id)) return;
      if (d >= J.need) {
        S.jumps.push(J.id);
        g.hud.showBig(`UNIQUE STUNT JUMP ${S.jumps.length}/${this.jumps.length}`, '#ffc531', 2.4);
        this.side.pay(500, `STUNT JUMP ${Math.round(d)} m`);
        if (S.jumps.length === this.jumps.length) setTimeout(() => { g.hud.showBig('STUNT MASTER!', '#ffc531', 3); this.side.pay(10000, 'ALL STUNT JUMPS'); }, 1500);
        this.side.dirty = true;
      } else g.hud.toast(`Stunt jump: ${Math.round(d)} m - fly ${J.need} m to tick it off. Faster!`, 2.6);
    }
  }

  reset() { if (this.race) this.end(); }

  mapIcons(icon, text, sc, X, Y) {
    for (const R of RACES) {
      const [x, z] = R.start;
      icon(x, z, '#111', '🏁', 11);
      if (sc > 0.5) text(R.kind, X(x), Y(z) + 20, 'bold 10px sans-serif', R.color);
    }
    if (sc > 0.45) for (const J of this.jumps) icon(J.ramp.x, J.ramp.z, this.side.S.jumps.includes(J.id) ? '#2fbf66' : '#e0a400', '▲', 6);
  }

  progress() {
    const S = this.side.S;
    const out = RACES.map((R) => { const r = S.races[R.id]; return { group: 'RACES', icon: '🏁', name: `${R.kind}: ${R.name}`, value: r && r.best ? `best ${clock(r.best)} · ${r.wins} win${r.wins === 1 ? '' : 's'}` : `bring ${R.need}`, x: R.start[0], z: R.start[1] }; });
    out.push({ group: 'STUNTS', icon: '▲', name: 'UNIQUE STUNT JUMPS', value: `${S.jumps.length}/${this.jumps.length}` });
    return out;
  }
}

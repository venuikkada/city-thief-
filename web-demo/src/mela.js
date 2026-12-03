// v12 MELA - the fair on the Mela Ground just north of Navapur (past the last road, before the station).
// A painted gate, a giant wheel that turns (its bulbs glow at night), stalls, a crowd, and three games of skill:
//   CRICKET NETS      6 balls: hit when the ball crosses the GREEN band. ₹15 a run (SIX SIXES = ₹1,000 more)
//   PATANG (KITES)    cut 5 rival kites: PULL when the needle is in the green. 3 misses and your kite is cut
//   BALLOON SHOOTING  20 seconds: tap the balloons. ₹5 each
// The games are pop-up screens (the world waits). Street food at the two mela stalls is in shops12.js.
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial, vertexColorGlow } from './mesh.js';
import { rupees, rand, pickOne } from './sideutil.js';
import { AmbientPerson } from './ambient.js';

export const MELA = { x0: 140, z0: 262, x1: 232, z1: 316, cx: 186, cz: 289 };
const WHEEL = { x: 216, z: 302, r: 8.5, h: 10.5 };
const CAGE = { x0: 154, z0: 289, x1: 162, z1: 305 };
const GAMES = {
  cricket: { x: 158, z: 286.5, name: 'CRICKET NETS', icon: '🏏', entry: 50, color: '#3ad27a',
    brief: '6 balls. Tap when the ball crosses the GREEN band = SIX! ₹15 a run. SIX SIXES = ₹1,000 more.' },
  kite: { x: 198, z: 274, name: 'PATANG - KITE FIGHT', icon: '🪁', entry: 50, color: '#ff8a3d',
    brief: 'Cut 5 rival kites: PULL when the needle is in the green. 3 misses and YOUR kite is cut. ₹60 a kite.' },
  balloon: { x: 174, z: 274, name: 'BALLOON SHOOTING', icon: '🎈', entry: 30, color: '#ff5ab4',
    brief: '20 seconds. Tap / click the balloons to pop them. ₹5 a balloon - 30 or more = ₹100 extra.' },
};
const BOOTHS = [{ x: 174, z: 278.5, c: 0x2a6fb3, kind: 'balloon' }, { x: 198, z: 278.5, c: 0xe07b1e, kind: 'kite' }];
const TENTS = [[148, 311, 0xc0392b], [182, 312, 0xe3b23c], [201, 313, 0x2a6fb3], [228, 286, 0x7b3fa0]];
const SPOTS = [[170, 268], [186, 270], [204, 268], [166, 284], [186, 282], [210, 284], [224, 276], [147, 280], [176, 296],
  [196, 296], [186, 305], [207, 313], [170, 309], [149, 297], [222, 294], [192, 289], [180, 289]];
const BALLOON_COLORS = ['#ff3b3b', '#ffd23d', '#3dd16b', '#3d8bff', '#ff5ab4', '#ff8a3d', '#b05aff'];
const KITE_COLORS = ['#3d8bff', '#3dd16b', '#b05aff', '#ff3b3b', '#1d1e22'];

function signTex(text) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96;
  const c = cv.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#c2185b'); gr.addColorStop(0.5, '#ff8a00'); gr.addColorStop(1, '#c2185b');
  c.fillStyle = gr; c.fillRect(0, 0, 512, 96);
  c.strokeStyle = '#ffe066'; c.lineWidth = 6; c.strokeRect(5, 5, 502, 86);
  c.fillStyle = '#fff8e0'; c.font = 'bold 54px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 256, 52);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Mela {
  constructor(side) {
    this.side = side; this.game = side.game;
    const g = this.game, W = g.world, S = side.S;
    if (!S.mela || typeof S.mela !== 'object') S.mela = {};
    const y0 = this.y0 = W.groundAt(MELA.cx, MELA.cz);
    const P = [], G = [];
    const at = (x, z) => W.groundAt(x, z);
    // The gate (south side, facing the city).
    const gx = 186, gz = 264, gy = at(gx, gz);
    for (const s of [-5.6, 5.6]) {
      P.push(part(BOX, 0xb33a2a, gx + s, gy + 3.6, gz, 1.1, 7.2, 1.1), part(BOX, 0xffd23d, gx + s, gy + 7.4, gz, 1.5, 0.5, 1.5));
      W.addSolid(gx + s - 0.6, gz - 0.6, gx + s + 0.6, gz + 0.6, gy + 7.6, { nomap: true });
    }
    P.push(part(BOX, 0x8e2a1e, gx, gy + 7.0, gz, 12.4, 1.5, 0.7));
    for (let i = 0; i <= 12; i++) G.push(part(BOX, i % 2 ? 0xfff2a8 : 0xff7a3d, gx - 6 + i, gy + 6.15, gz - 0.4, 0.18, 0.18, 0.18));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.95), new THREE.MeshBasicMaterial({ map: signTex('NAVAPUR MELA'), side: THREE.DoubleSide }));
    sign.position.set(gx, gy + 7.0, gz - 0.38); sign.rotation.y = Math.PI;
    g.scene.add(sign);
    // Cricket nets: a long cage with a pitch and stumps.
    const C = CAGE, cy = at((C.x0 + C.x1) / 2, (C.z0 + C.z1) / 2), cxm = (C.x0 + C.x1) / 2;
    for (const x of [C.x0, C.x1]) for (let z = C.z0; z <= C.z1 + 0.01; z += 4) P.push(part(BOX, 0x5a5a5a, x, cy + 1.6, z, 0.1, 3.2, 0.1));
    for (const x of [C.x0, C.x1]) P.push(part(BOX, 0x5a5a5a, x, cy + 3.2, (C.z0 + C.z1) / 2, 0.08, 0.08, C.z1 - C.z0));
    for (let z = C.z0; z <= C.z1 + 0.01; z += 4) P.push(part(BOX, 0x5a5a5a, cxm, cy + 3.2, z, C.x1 - C.x0, 0.08, 0.08));
    P.push(part(BOX, 0xc9a56b, cxm, cy + 0.03, (C.z0 + C.z1) / 2, 2.6, 0.06, C.z1 - C.z0 - 1));
    for (const z of [C.z0 + 1.6, C.z1 - 1.2]) for (const s of [-0.11, 0, 0.11]) P.push(part(BOX, 0xf4efe0, cxm + s, cy + 0.38, z, 0.04, 0.72, 0.04));
    const netGeo = [];
    const nh = 3.2, nl = C.z1 - C.z0, nw = C.x1 - C.x0, zc = (C.z0 + C.z1) / 2;
    netGeo.push(new THREE.PlaneGeometry(nl, nh).rotateY(Math.PI / 2).translate(C.x0, cy + nh / 2, zc));
    netGeo.push(new THREE.PlaneGeometry(nl, nh).rotateY(Math.PI / 2).translate(C.x1, cy + nh / 2, zc));
    netGeo.push(new THREE.PlaneGeometry(nw, nh).translate(cxm, cy + nh / 2, C.z1));
    netGeo.push(new THREE.PlaneGeometry(nw, nl).rotateX(Math.PI / 2).translate(cxm, cy + nh, zc));
    const net = new THREE.Mesh(mergeGeo(netGeo), new THREE.MeshBasicMaterial({ color: 0x1b1b1b, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    g.scene.add(net);
    W.addSolid(C.x0 - 0.2, C.z0 + 1.5, C.x0 + 0.2, C.z1, cy + 3.2, { nomap: true });
    W.addSolid(C.x1 - 0.2, C.z0 + 1.5, C.x1 + 0.2, C.z1, cy + 3.2, { nomap: true });
    W.addSolid(C.x0, C.z1 - 0.2, C.x1, C.z1 + 0.2, cy + 3.2, { nomap: true });
    // Game booths (balloons, kites).
    for (const B of BOOTHS) {
      const by = at(B.x, B.z);
      P.push(part(BOX, 0x7a5230, B.x, by + 0.55, B.z - 1.9, 5.6, 1.1, 0.7));             // counter
      P.push(part(BOX, B.c, B.x, by + 0.62, B.z - 2.27, 5.62, 0.7, 0.04));                // painted front
      P.push(part(BOX, 0xe9dcc0, B.x, by + 1.6, B.z + 1.6, 5.6, 3.2, 0.2));               // back board
      for (const s of [-2.75, 2.75]) for (const dz of [-1.9, 1.6]) P.push(part(BOX, 0x5a3b20, B.x + s, by + 1.6, B.z + dz, 0.14, 3.2, 0.14));
      P.push(part(BOX, B.c, B.x, by + 3.3, B.z - 0.1, 6.0, 0.18, 4.3));                    // roof
      P.push(part(BOX, 0xfff2a8, B.x, by + 3.12, B.z - 2.25, 6.0, 0.25, 0.06));
      if (B.kind === 'balloon') for (let i = 0; i < 18; i++) {
        const col = new THREE.Color(BALLOON_COLORS[i % BALLOON_COLORS.length]);
        P.push(part(this.ballGeo || (this.ballGeo = new THREE.SphereGeometry(0.2, 8, 6)), col, B.x - 2.3 + (i % 6) * 0.92, by + 1.0 + Math.floor(i / 6) * 0.75, B.z + 1.42, 1, 1.2, 1));
      } else for (let i = 0; i < 5; i++) {
        const col = new THREE.Color(KITE_COLORS[i]);
        P.push(part(BOX, col, B.x - 2 + i, by + 1.9 + (i % 2) * 0.5, B.z + 1.45, 0.62, 0.62, 0.03, 0, 0, Math.PI / 4));
      }
      W.addSolid(B.x - 2.9, B.z - 2.3, B.x + 2.9, B.z - 1.5, by + 1.1, { nomap: true });
      W.addSolid(B.x - 2.9, B.z + 1.4, B.x + 2.9, B.z + 1.8, by + 3.3, { nomap: true });
    }
    // Tents.
    const cone = new THREE.ConeGeometry(1, 1, 8), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
    for (const [x, z, c] of TENTS) {
      const ty = at(x, z);
      P.push(part(cyl, 0xf4efe0, x, ty + 1.1, z, 2.6, 2.2, 2.6), part(cone, c, x, ty + 3.0, z, 3.1, 1.7, 3.1), part(BOX, 0xffd23d, x, ty + 4.0, z, 0.08, 0.7, 0.08));
      W.addSolid(x - 2.4, z - 2.4, x + 2.4, z + 2.4, ty + 2.3, { nomap: true });
    }
    // The giant wheel: legs, hub (still) ...
    const wy = at(WHEEL.x, WHEEL.z), hubY = wy + WHEEL.h, lean = Math.atan2(4.6, WHEEL.h), legL = Math.hypot(4.6, WHEEL.h);
    for (const dz of [-1.5, 1.5]) for (const s of [-1, 1]) P.push(part(BOX, 0xd8d8d0, WHEEL.x + s * 2.3, wy + WHEEL.h / 2, WHEEL.z + dz, 0.32, legL, 0.32, 0, 0, s * lean));
    P.push(part(cyl, 0x9a9a9a, WHEEL.x, hubY, WHEEL.z, 0.6, 3.4, 0.6, Math.PI / 2, 0, 0));
    P.push(part(BOX, 0x7a5230, WHEEL.x, wy + 0.25, WHEEL.z - 2.6, 3.2, 0.5, 1.4));       // the boarding step
    W.addSolid(WHEEL.x - 5.2, WHEEL.z - 1.9, WHEEL.x + 5.2, WHEEL.z + 1.9, wy + 3, { nomap: true });
    // ... and the turning part (rims, spokes, bulbs) with the cabins that always hang straight down.
    const R = WHEEL.r, rim = new THREE.TorusGeometry(R, 0.13, 6, 48), RP = [], RG = [];
    for (const dz of [-0.8, 0.8]) RP.push(part(rim, 0xe8e8e8, 0, 0, dz));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      for (const dz of [-0.8, 0.8]) RP.push(part(BOX, 0xc0392b, Math.cos(a) * R / 2, Math.sin(a) * R / 2, dz, R, 0.1, 0.1, 0, 0, a));
    }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; RG.push(part(BOX, i % 3 ? 0xfff2a8 : 0xff5ab4, Math.cos(a) * R, Math.sin(a) * R, -0.95, 0.22, 0.22, 0.22)); }
    this.wheel = new THREE.Group();
    this.wheel.position.set(WHEEL.x, hubY, WHEEL.z);
    this.wheel.add(new THREE.Mesh(mergeParts(RP), vertexColorMaterial), new THREE.Mesh(mergeParts(RG), vertexColorGlow));
    g.scene.add(this.wheel);
    const cab = mergeParts([part(BOX, 0xffffff, 0, -1.25, 0, 1.3, 0.95, 1.1), part(BOX, 0xeeeeee, 0, -0.62, 0, 1.45, 0.12, 1.25), part(BOX, 0x888888, 0, -0.3, 0, 0.08, 0.6, 0.08)]);
    this.cabins = new THREE.InstancedMesh(cab, vertexColorMaterial, 12);
    const cabCol = new THREE.Color();
    for (let i = 0; i < 12; i++) this.cabins.setColorAt(i, cabCol.set(BALLOON_COLORS[i % BALLOON_COLORS.length]));
    this.cabins.frustumCulled = false;
    g.scene.add(this.cabins);
    const still = new THREE.Mesh(mergeParts(P), vertexColorMaterial);
    still.castShadow = !!g.shadows; still.receiveShadow = true;
    g.scene.add(still, new THREE.Mesh(mergeParts(G), vertexColorGlow));
    this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s1 = new THREE.Vector3(1, 1, 1);
    this.rot = 0; this.crowd = []; this.crowdT = 0;
    this.buildOverlay();
  }

  // ---------- the world ----------
  always(dt) {
    this.rot += dt * 0.16;
    const g = this.game, cam = g.camera.position, far = Math.abs(cam.x - WHEEL.x) + Math.abs(cam.z - WHEEL.z) > 1100;
    this.wheel.visible = this.cabins.visible = !far;
    if (far) return;
    this.wheel.rotation.z = this.rot;
    for (let i = 0; i < 12; i++) {
      const a = this.rot + (i / 12) * Math.PI * 2;
      this.v.set(WHEEL.x + Math.cos(a) * WHEEL.r, this.wheel.position.y + Math.sin(a) * WHEEL.r, WHEEL.z);
      this.m.compose(this.v, this.q, this.s1);
      this.cabins.setMatrixAt(i, this.m);
    }
    this.cabins.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    const g = this.game, S = this.side.S, me = this.side.me();
    const d = Math.hypot(me.x - MELA.cx, me.z - MELA.cz);
    if (!S.tip_mela && d < 60) { S.tip_mela = 1; this.side.dirty = true; g.hud.toast('THE MELA! Cricket nets, kite fights, balloon shooting - and street food.', 4.5); }
    this.crowdT -= dt;
    if (this.crowdT > 0) return;
    this.crowdT = 0.5;
    if (d > 190) { if (this.crowd.length) this.clearCrowd(); return; }
    if (d < 150 && !this.crowd.length) this.makeCrowd();
    for (const c of this.crowd) {
      const p = c.p;
      if (p.removed || p.dead) continue;
      if (p.state && p.state !== 'idle') continue;   // running from gunfire: leave him alone
      if (c.keeper) continue;
      if (!p.walkTo) {
        c.wait -= 0.5;
        if (c.wait <= 0) {
          const [x, z] = pickOne(SPOTS);
          p.walkTo = { x: x + rand(-2, 2), z: z + rand(-2, 2) }; p.walkSpeed = rand(1.0, 1.35);
          p.rig.setGesture(null);
          c.wait = rand(3, 9);
        } else if (!c.posed) { c.posed = true; p.rig.setGesture(pickOne(['look', 'talk', 'wait', 'cheer', 'drink'])); }
      } else c.posed = false;
    }
  }

  makeCrowd() {
    const g = this.game, n = g.quality === 'low' ? 6 : g.quality === 'medium' ? 9 : 12;
    const add = (x, z, yaw, keeper, gesture) => {
      const p = new AmbientPerson(g, x, z, yaw, { gesture: gesture || 'wait', invincible: true });
      p.calm = !keeper ? false : true;
      p.mesh.position.set(x, p.groundY, z); p.mesh.rotation.y = yaw;
      g.ambient.push(p);
      this.crowd.push({ p, keeper, wait: rand(0, 4) });
    };
    add(174, 280.2, Math.PI, true, 'talk');                    // balloon stall
    add(198, 280.2, Math.PI, true, 'wait');                    // kite stall
    add(156.2, 287.2, Math.PI * 0.75, true, 'listen');         // the cricket coach
    for (let i = 0; i < n; i++) { const [x, z] = pickOne(SPOTS); add(x + rand(-2, 2), z + rand(-2, 2), rand(0, 6.28), false); }
  }

  clearCrowd() { for (const c of this.crowd) if (!c.p.removed) c.p.remove(); this.crowd = []; }

  offer() {
    const g = this.game, P = g.player;
    if (P.inCar) return null;
    for (const [k, G] of Object.entries(GAMES)) {
      if (Math.abs(P.x - G.x) > 3 || Math.abs(P.z - G.z) > 3 || Math.hypot(P.x - G.x, P.z - G.z) > 2.6) continue;
      const best = this.side.S.mela[k], rich = g.save.coins >= G.entry;
      const bestTxt = best ? ` Your best: ${best}${k === 'cricket' ? ' runs' : k === 'kite' ? ' kites' : ' balloons'}.` : '';
      return { key: 'mela-' + k, no: 'MELA', title: `${G.icon} ${G.name}`, brief: G.brief + bestTxt, btn: rich ? `PLAY ${rupees(G.entry)}` : `NEED ${rupees(G.entry)}`, off: !rich, color: G.color, go: () => this.play(k) };
    }
    return null;
  }

  reset() { this.clearCrowd(); }
  idle() { if (this.crowd.length) this.clearCrowd(); }

  mapIcons(icon) { icon(MELA.cx, MELA.cz, '#ff5ab4', '🎡', 11); }

  progress() {
    const S = this.side.S.mela;
    return Object.entries(GAMES).map(([k, G]) => ({ group: 'MELA', icon: G.icon, name: G.name, value: S[k] ? `best ${S[k]}` : 'not played', x: G.x, z: G.z }));
  }

  // ---------- the pop-up games ----------
  buildOverlay() {
    const el = this.el = document.createElement('div');
    el.id = 'mela-game'; el.className = 'hidden';
    el.innerHTML = '<canvas id="mg-cv"></canvas><div id="mg-top"><b id="mg-title"></b><span id="mg-info"></span>'
      + '<button id="mg-close" aria-label="Close">✕</button></div><div id="mg-hint"></div>'
      + '<div id="mg-end" class="hidden"><b id="mg-end-title"></b><span id="mg-end-text"></span>'
      + '<div class="mg-row"><button id="mg-again"></button><button id="mg-done">DONE</button></div></div>';
    document.body.appendChild(el);
    const q = (id) => el.querySelector('#' + id);
    this.cv = q('mg-cv'); this.ctx = this.cv.getContext('2d');
    this.ui = { title: q('mg-title'), info: q('mg-info'), hint: q('mg-hint'), end: q('mg-end'), endTitle: q('mg-end-title'), endText: q('mg-end-text'), again: q('mg-again') };
    const pt = (e) => { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    this.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.mg) { const [x, y] = pt(e); this.aim = { x, y }; this.tap(x, y); } });
    this.cv.addEventListener('pointermove', (e) => { const [x, y] = pt(e); this.aim = { x, y }; });
    q('mg-close').addEventListener('click', (e) => { e.stopPropagation(); this.side.closeOverlay(); });
    q('mg-done').addEventListener('click', (e) => { e.stopPropagation(); this.side.closeOverlay(); });
    q('mg-again').addEventListener('click', (e) => { e.stopPropagation(); if (this.mg) this.play(this.mg.kind); });
    window.addEventListener('keydown', (e) => {
      if (!this.mg || this.game.mode !== 'side' || this.side.overlay?.el !== this.el) return;
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); if (this.mg.phase !== 'over') this.tap(null, null); else if (e.key === 'Enter') this.side.closeOverlay(); }
    });
  }

  play(kind) {
    const G = GAMES[kind], g = this.game;
    if (!this.side.spend(G.entry)) return;
    const S = this.side.S.mela;
    S.plays = (S.plays || 0) + 1;
    if (kind === 'cricket') this.mg = { kind, ball: 0, runs: 0, phase: 'wait', t: 0, p: 0, log: [], earned: 0 };
    else if (kind === 'kite') this.mg = { kind, cut: 0, miss: 0, phase: 'fight', t: 0, needle: 0, dir: 1, kiteT: 8, zc: 0.5, flash: 0, earned: 0, enemy: this.newKite(), fall: null, msg: '', msgT: 0 };
    else this.mg = { kind, left: 20, pops: 0, list: [], spawnT: 0.2, bursts: [], phase: 'play', t: 0, earned: 0, miss: 0 };
    if (kind === 'kite') this.mg.zc = rand(0.3, 0.7);
    this.ui.title.textContent = `${G.icon} ${G.name}`;
    this.ui.hint.textContent = kind === 'cricket' ? 'TAP (or SPACE) when the ball is in the GREEN band' : kind === 'kite' ? 'TAP (or SPACE) to PULL when the needle is in the GREEN' : 'TAP / CLICK the balloons';
    this.ui.end.classList.add('hidden');
    this.ui.hint.classList.remove('hidden');
    if (!this.side.overlay) this.side.openOverlay(this.el, () => this.onClose());
    if (g.audio.chime) g.audio.chime(0.3);
  }

  onClose() {
    const mg = this.mg;
    if (mg && mg.phase !== 'over') this.finish(true);
    this.mg = null;
  }

  newKite() { return { x: rand(0.58, 0.78), y: rand(0.2, 0.38), ph: rand(0, 6), col: pickOne(KITE_COLORS) }; }

  tap(x, y) {
    const mg = this.mg, g = this.game;
    if (!mg || mg.phase === 'over') return;
    if (mg.kind === 'cricket') {
      if (mg.phase !== 'bowl' || mg.tapped) return;
      mg.tapped = true;
      const e = mg.p - 1, a = Math.abs(e);
      const runs = a <= 0.05 ? 6 : a <= 0.095 ? 4 : a <= 0.14 ? 2 : a <= 0.19 ? 1 : 0;
      if (runs) {
        mg.runs += runs; mg.log.push(runs); mg.earned = mg.runs * 15;
        mg.phase = 'hit'; mg.t = 0; mg.hitDir = (e < 0 ? -1 : 1) * rand(0.2, 1);
        mg.msg = runs === 6 ? 'SIX!' : runs === 4 ? 'FOUR!' : runs === 2 ? 'TWO RUNS' : 'ONE RUN';
        if (runs >= 4) { if (g.audio.chime) g.audio.chime(0.7); } else g.audio.click();
      } else { mg.msg = e < 0 ? 'TOO EARLY!' : 'TOO LATE!'; g.audio.click(); }
    } else if (mg.kind === 'kite') {
      if (mg.phase !== 'fight') return;
      const zw = Math.max(0.06, 0.13 - mg.cut * 0.016);
      if (Math.abs(mg.needle - mg.zc) <= zw) {
        mg.cut++; mg.earned = mg.cut * 60;
        mg.fall = { x: mg.enemy.x, y: mg.enemy.y, col: mg.enemy.col, t: 0 };
        mg.phase = 'cut'; mg.t = 0; mg.msg = 'KAI PO CHE!'; mg.msgT = 1.2;
        if (g.audio.chime) g.audio.chime(0.8);
      } else this.kiteMiss('MISSED - YOUR MANJHA IS FRAYING!');
    } else {
      if (x == null) return;
      let hit = null;
      for (let i = mg.list.length - 1; i >= 0; i--) { const b = mg.list[i]; if (Math.hypot(x - b.x, (y - b.y) * 0.85) < b.r * 1.2) { hit = i; break; } }
      if (hit == null) { mg.miss++; mg.bursts.push({ x, y, t: 0, col: '#ffffff', small: true }); return; }
      const b = mg.list.splice(hit, 1)[0];
      mg.pops++; mg.earned = mg.pops * 5;
      mg.bursts.push({ x: b.x, y: b.y, t: 0, col: b.col });
      if (g.audio.coin) g.audio.coin(); else g.audio.click();
    }
  }

  kiteMiss(msg) {
    const mg = this.mg, g = this.game;
    mg.miss++; mg.flash = 0.5; mg.msg = msg; mg.msgT = 1.3; mg.kiteT = 8;
    if (g.audio.warnBeep) g.audio.warnBeep(1, 0.5);
    if (mg.miss >= 3) { mg.phase = 'lost'; mg.t = 0; mg.msg = 'YOUR KITE IS CUT!'; mg.msgT = 2; }
  }

  finish(quiet) {
    const mg = this.mg, g = this.game, S = this.side.S.mela;
    if (!mg || mg.phase === 'over') return;
    mg.phase = 'over';
    let pay = mg.earned, bonus = 0, title = 'WELL PLAYED', text = '', score = 0;
    if (mg.kind === 'cricket') {
      score = mg.runs;
      if (mg.runs >= 36) { bonus = 1000; title = 'SIX SIXES!!'; } else if (mg.runs >= 24) { bonus = 200; title = 'BOUNDARY KING'; } else if (mg.out) title = 'BOWLED!';
      text = `${mg.runs} runs off ${mg.log.length + (mg.out ? 1 : 0)} balls (${mg.log.join(' ') || 'no runs'}).`;
    } else if (mg.kind === 'kite') {
      score = mg.cut;
      if (mg.cut >= 5) { bonus = 300; title = 'PATANG KING!'; } else if (mg.miss >= 3) title = 'YOUR KITE WAS CUT';
      text = `You cut ${mg.cut} of 5 kites.`;
    } else {
      score = mg.pops;
      if (mg.pops >= 30) { bonus = 100; title = 'SHARP SHOOTER!'; }
      text = `You popped ${mg.pops} balloons.`;
    }
    pay += bonus;
    if (score > (S[mg.kind] || 0)) { S[mg.kind] = score; text += ' NEW BEST!'; }
    if (pay > 0) this.side.pay(pay, GAMES[mg.kind].name);
    this.side.dirty = true;
    if (quiet) return;
    this.ui.endTitle.textContent = title;
    this.ui.endText.textContent = `${text} You win ${rupees(pay)}${bonus ? ` (with a ${rupees(bonus)} bonus)` : ''}.`;
    this.ui.again.textContent = `PLAY AGAIN ${rupees(GAMES[mg.kind].entry)}`;
    this.ui.again.classList.toggle('off', g.save.coins < GAMES[mg.kind].entry);
    this.ui.end.classList.remove('hidden');
    this.ui.hint.classList.add('hidden');
    if (pay >= 300 && g.music && g.music.cash) g.music.cash();
  }

  // ---------- every frame while a game is open ----------
  frame(dt) {
    const mg = this.mg; if (!mg) return;
    const cv = this.cv, w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    mg.t += dt;
    if (mg.kind === 'cricket') this.cricket(c, w, h, dt, mg);
    else if (mg.kind === 'kite') this.kite(c, w, h, dt, mg);
    else this.balloons(c, w, h, dt, mg);
  }

  bigText(c, w, h, text, color, yk = 0.42) {
    const fs = Math.min(w, h) * 0.11;
    c.font = `900 ${fs}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = fs * 0.12; c.strokeStyle = 'rgba(0,0,0,0.75)'; c.strokeText(text, w / 2, h * yk);
    c.fillStyle = color; c.fillText(text, w / 2, h * yk);
  }

  cricket(c, w, h, dt, mg) {
    // Run the over.
    const T = Math.max(0.62, 1.05 - mg.ball * 0.075);
    if (mg.phase === 'wait' && mg.t > 0.9) { mg.phase = 'bowl'; mg.t = 0; mg.p = 0; mg.tapped = false; mg.msg = ''; mg.swing = rand(-1, 1); mg.stumps = Math.random() < 0.4; }
    else if (mg.phase === 'bowl') {
      mg.p += dt / T;
      if (mg.p >= 1.2) {
        if (mg.stumps) { mg.out = true; mg.msg = 'BOWLED!'; mg.phase = 'show'; mg.t = 0; if (this.game.audio.warnBeep) this.game.audio.warnBeep(2, 0.6); }
        else { mg.log.push(0); mg.msg = mg.tapped ? mg.msg || 'MISSED' : 'BEATEN! DOT BALL'; mg.phase = 'show'; mg.t = 0; }
      }
    } else if ((mg.phase === 'hit' || mg.phase === 'show') && mg.t > 1.4) {
      mg.ball++;
      if (mg.out || mg.ball >= 6) { this.finish(false); } else { mg.phase = 'wait'; mg.t = 0; }
    }
    // Draw: the ground from behind the batsman.
    const sky = c.createLinearGradient(0, 0, 0, h * 0.3); sky.addColorStop(0, '#1c2b4a'); sky.addColorStop(1, '#3f5f8f');
    c.fillStyle = sky; c.fillRect(0, 0, w, h * 0.3);
    c.fillStyle = '#2a2f3a'; c.fillRect(0, h * 0.2, w, h * 0.1);                      // the stand
    for (let i = 0; i < 60; i++) { c.fillStyle = BALLOON_COLORS[i % 7]; c.fillRect((i * 97) % w, h * 0.21 + ((i * 37) % 30) * h * 0.0025, 4, 4); }
    const fld = c.createLinearGradient(0, h * 0.3, 0, h); fld.addColorStop(0, '#2f7d3a'); fld.addColorStop(1, '#3f9a48');
    c.fillStyle = fld; c.fillRect(0, h * 0.3, w, h * 0.7);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)'; c.fillRect(0, h * (0.3 + i * 0.0875), w, h * 0.0875); }
    const yTop = h * 0.33, yBat = h * 0.8, cx = w / 2;
    const Y = (p) => yTop + (yBat - yTop) * Math.pow(Math.max(0, p), 1.3);
    const half = (y) => (w * 0.05) + (w * 0.13) * ((y - yTop) / (yBat - yTop));
    c.fillStyle = '#c9a56b';
    c.beginPath(); c.moveTo(cx - half(yTop), yTop); c.lineTo(cx + half(yTop), yTop); c.lineTo(cx + half(h * 0.98), h * 0.98); c.lineTo(cx - half(h * 0.98), h * 0.98); c.fill();
    // The timing bands at the batsman's crease.
    for (const [k, col] of [[0.19, 'rgba(255,140,40,0.35)'], [0.14, 'rgba(255,220,60,0.4)'], [0.095, 'rgba(255,255,120,0.45)'], [0.05, 'rgba(60,230,110,0.75)']]) {
      const ya = Y(1 - k), yb = Y(1 + k);
      c.fillStyle = col; c.fillRect(cx - half(yb) - 6, ya, half(yb) * 2 + 12, yb - ya);
    }
    c.strokeStyle = '#fff'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(cx - half(yTop + 8) - 10, yTop + 8); c.lineTo(cx + half(yTop + 8) + 10, yTop + 8); c.stroke();
    // Stumps (far and near).
    const stump = (y, s) => { c.fillStyle = '#f4efe0'; for (const dx of [-1, 0, 1]) c.fillRect(cx + dx * 5 * s - 1.5 * s, y - 26 * s, 3 * s, 26 * s); c.fillStyle = '#e3b23c'; c.fillRect(cx - 7 * s, y - 27 * s, 14 * s, 2 * s); };
    stump(yTop + 4, 0.55);
    const bowled = mg.out && mg.phase === 'show';
    if (!bowled) stump(Y(1.17), 1.6);
    else { c.save(); c.translate(cx, Y(1.17)); c.rotate(0.5); c.translate(-cx, -Y(1.17)); stump(Y(1.17), 1.6); c.restore(); }
    // The bowler running in.
    if (mg.phase === 'wait' || (mg.phase === 'bowl' && mg.p < 0.08)) {
      const k = Math.min(1, mg.t / 0.9), by = yTop - 6, bx = cx + 30 - 30 * k, s = 0.7;
      c.fillStyle = '#f4efe0'; c.fillRect(bx - 5 * s, by - 34 * s, 10 * s, 22 * s); c.fillStyle = '#2a2f3a'; c.fillRect(bx - 4 * s, by - 12 * s, 8 * s, 14 * s);
      c.fillStyle = '#8d5a3b'; c.beginPath(); c.arc(bx, by - 39 * s, 5 * s, 0, 7); c.fill();
    }
    // The batsman (you): right of the near stumps.
    const bx = cx + w * 0.07, by = h * 0.97, sc = Math.min(w, h) / 500;
    c.fillStyle = '#1f5fbf'; c.fillRect(bx - 16 * sc, by - 120 * sc, 32 * sc, 60 * sc);
    c.fillStyle = '#f4efe0'; c.fillRect(bx - 15 * sc, by - 60 * sc, 12 * sc, 58 * sc); c.fillRect(bx + 3 * sc, by - 60 * sc, 12 * sc, 58 * sc);
    c.fillStyle = '#1d3f7a'; c.beginPath(); c.arc(bx, by - 133 * sc, 15 * sc, 0, 7); c.fill();
    const swingK = mg.phase === 'hit' ? Math.min(1, mg.t * 6) : 0;
    c.save(); c.translate(bx - 10 * sc, by - 95 * sc); c.rotate(-0.4 - swingK * 2.2);
    c.fillStyle = '#e8c98e'; c.fillRect(-5 * sc, 0, 10 * sc, 70 * sc); c.fillStyle = '#5a3b20'; c.fillRect(-2.5 * sc, -22 * sc, 5 * sc, 24 * sc);
    c.restore();
    // The ball.
    if (mg.phase === 'bowl' || mg.phase === 'show') {
      const p = Math.min(mg.p, 1.2), y = Y(p), x = cx + mg.swing * Math.sin(Math.min(1, p) * Math.PI) * half(y) * 0.5, r = 3 + 9 * Math.min(1.2, p);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, y + r * 0.9, r, r * 0.35, 0, 0, 7); c.fill();
      c.fillStyle = '#fbfbf5'; c.beginPath(); c.arc(x, y - r * 0.4 - (1 - Math.abs(p - 0.55) * 1.6) * 14, r, 0, 7); c.fill();
    } else if (mg.phase === 'hit') {
      const k = mg.t / 1.4, x = cx + mg.hitDir * w * 0.45 * k, y = Y(1) - h * 0.9 * k + h * 0.55 * k * k;
      c.fillStyle = '#fbfbf5'; c.beginPath(); c.arc(x, y, Math.max(2, 12 - 9 * k), 0, 7); c.fill();
    }
    if (mg.msg && mg.phase !== 'wait') this.bigText(c, w, h, mg.msg, mg.msg === 'SIX!' ? '#3dff7a' : mg.msg === 'FOUR!' ? '#ffd23d' : mg.msg === 'BOWLED!' ? '#ff4d4d' : '#ffffff');
    this.ui.info.textContent = `RUNS ${mg.runs} · BALL ${Math.min(6, mg.ball + (mg.phase === 'over' ? 0 : 1))}/6 · ${rupees(mg.runs * 15)}`;
  }

  kite(c, w, h, dt, mg) {
    if (mg.phase === 'fight') {
      const speed = 0.85 + mg.cut * 0.22;
      mg.needle += mg.dir * speed * dt;
      if (mg.needle > 1) { mg.needle = 1; mg.dir = -1; } else if (mg.needle < 0) { mg.needle = 0; mg.dir = 1; }
      mg.kiteT -= dt;
      if (mg.kiteT <= 0) this.kiteMiss('THE RIVAL PULLED FIRST!');
    } else if (mg.phase === 'cut' && mg.t > 1.2) {
      if (mg.cut >= 5) this.finish(false);
      else { mg.phase = 'fight'; mg.t = 0; mg.kiteT = 8; mg.enemy = this.newKite(); mg.zc = rand(0.3, 0.7); mg.fall = null; }
    } else if (mg.phase === 'lost' && mg.t > 1.8) this.finish(false);
    mg.msgT -= dt; mg.flash = Math.max(0, mg.flash - dt);
    // Sky, sun, roofs.
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5aa8ff'); sky.addColorStop(1, '#ffe2b0');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,240,170,0.9)'; c.beginPath(); c.arc(w * 0.85, h * 0.14, Math.min(w, h) * 0.06, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 4; i++) { const x = ((i * 0.3 + mg.t * 0.01) % 1.2 - 0.1) * w, y = h * (0.12 + i * 0.07); c.beginPath(); c.ellipse(x, y, w * 0.07, h * 0.025, 0, 0, 7); c.fill(); }
    c.fillStyle = '#6b4a3a';
    for (let i = 0; i < 12; i++) { const bw = w / 12, bh = h * (0.1 + ((i * 53) % 7) * 0.018); c.fillRect(i * bw, h - bh, bw - 2, bh); }
    c.fillStyle = '#4a3328'; c.fillRect(0, h * 0.94, w, h * 0.06);
    const kiteAt = (x, y, s, col, tilt) => {
      c.save(); c.translate(x, y); c.rotate(tilt);
      c.fillStyle = col; c.beginPath(); c.moveTo(0, -s); c.lineTo(s * 0.8, 0); c.lineTo(0, s); c.lineTo(-s * 0.8, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -s); c.lineTo(0, s); c.moveTo(-s * 0.8, 0); c.lineTo(s * 0.8, 0); c.stroke();
      c.fillStyle = col; c.beginPath(); c.moveTo(0, s); c.lineTo(-s * 0.25, s * 1.45); c.lineTo(s * 0.25, s * 1.45); c.fill();
      c.restore();
    };
    const S = Math.min(w, h) * 0.07;
    // My kite (saffron) and its string down to the roof on the left.
    const mx = w * (0.3 + Math.sin(mg.t * 1.1) * 0.03), myk = h * (0.32 + Math.cos(mg.t * 1.4) * 0.03) + (mg.phase === 'lost' ? mg.t * h * 0.4 : 0);
    const shake = mg.flash > 0 ? Math.sin(mg.t * 60) * 6 : 0;
    c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(w * 0.08, h * 0.92); c.quadraticCurveTo(w * 0.2, h * 0.7, mx + shake, myk + S); c.stroke();
    kiteAt(mx + shake, myk, S, '#ff9933', Math.sin(mg.t * 2) * 0.15 + (mg.phase === 'lost' ? mg.t * 3 : 0));
    // The rival's kite.
    const E = mg.enemy;
    if (mg.phase === 'fight' || mg.phase === 'lost') {
      const ex = w * (E.x + Math.sin(mg.t * 1.3 + E.ph) * 0.05), ey = h * (E.y + Math.cos(mg.t * 1.7 + E.ph) * 0.04);
      c.strokeStyle = '#444'; c.beginPath(); c.moveTo(w * 0.95, h * 0.9); c.quadraticCurveTo(w * 0.5, h * 0.6, ex, ey + S); c.stroke();
      kiteAt(ex, ey, S * 0.95, E.col, Math.sin(mg.t * 2.4 + E.ph) * 0.2);
    }
    if (mg.fall) { const f = mg.fall, k = mg.t; kiteAt(w * (f.x + Math.sin(k * 6) * 0.04), h * f.y + k * k * h * 0.5, S * 0.95, f.col, k * 4); }
    // The pull meter.
    const mx0 = w * 0.15, mw = w * 0.7, my = h * 0.82, mh = Math.max(18, h * 0.035), zw = Math.max(0.06, 0.13 - mg.cut * 0.016);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(mx0 - 4, my - 4, mw + 8, mh + 8);
    c.fillStyle = '#c0392b'; c.fillRect(mx0, my, mw, mh);
    c.fillStyle = '#3dd16b'; c.fillRect(mx0 + (mg.zc - zw) * mw, my, zw * 2 * mw, mh);
    c.fillStyle = '#fff'; c.fillRect(mx0 + mg.needle * mw - 3, my - 8, 6, mh + 16);
    // Kites cut, misses left, time.
    c.font = `800 ${Math.max(14, h * 0.028)}px sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillStyle = '#b3121a';
    c.fillText(`STRING: ${'❤'.repeat(Math.max(0, 3 - mg.miss))}${'·'.repeat(Math.min(3, mg.miss))}`, mx0, my + mh + 12);
    c.textAlign = 'right'; c.fillText(mg.phase === 'fight' ? `${Math.ceil(mg.kiteT)}s` : '', mx0 + mw, my + mh + 12);
    if (mg.msgT > 0 && mg.msg) this.bigText(c, w, h, mg.msg, mg.msg === 'KAI PO CHE!' ? '#ffd23d' : '#ff4d4d', 0.6);
    this.ui.info.textContent = `KITES CUT ${mg.cut}/5 · ${rupees(mg.cut * 60)}`;
  }

  balloons(c, w, h, dt, mg) {
    if (mg.phase === 'play') {
      mg.left -= dt;
      mg.spawnT -= dt;
      if (mg.spawnT <= 0) {
        mg.spawnT = rand(0.28, 0.5);
        const r = Math.min(w, h) * rand(0.045, 0.06);
        mg.list.push({ x: rand(0.08, 0.92) * w, y: h + r * 1.5, r, vy: -h * rand(0.17, 0.3) * (1 + (20 - mg.left) * 0.02), ph: rand(0, 6), col: pickOne(BALLOON_COLORS) });
      }
      for (const b of mg.list) { b.y += b.vy * dt; b.x += Math.sin(mg.t * 2 + b.ph) * 18 * dt; }
      mg.list = mg.list.filter((b) => b.y > -b.r * 2);
      if (mg.left <= 0) { mg.left = 0; this.finish(false); }
    }
    // The stall's back board.
    c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#2a6fb3' : '#f4efe0'; c.fillRect((i / 14) * w, 0, w / 14, h * 0.06); }
    c.fillStyle = '#7a5230'; c.fillRect(0, h * 0.9, w, h * 0.1);
    for (const b of mg.list) {
      c.strokeStyle = 'rgba(60,60,60,0.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(b.x, b.y + b.r * 1.15); c.quadraticCurveTo(b.x + 6, b.y + b.r * 2, b.x, b.y + b.r * 2.8); c.stroke();
      c.fillStyle = b.col; c.beginPath(); c.ellipse(b.x, b.y, b.r, b.r * 1.18, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(b.x - b.r * 0.15, b.y + b.r * 1.15); c.lineTo(b.x + b.r * 0.15, b.y + b.r * 1.15); c.lineTo(b.x, b.y + b.r * 1.3); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.2, b.r * 0.32, -0.5, 0, 7); c.fill();
    }
    for (const p of mg.bursts) {
      p.t += dt;
      const k = p.t / 0.35;
      c.strokeStyle = p.col; c.lineWidth = p.small ? 1.5 : 3; c.globalAlpha = Math.max(0, 1 - k);
      for (let i = 0; i < (p.small ? 5 : 9); i++) { const a = (i / 9) * 6.28; c.beginPath(); c.moveTo(p.x + Math.cos(a) * 8 * k, p.y + Math.sin(a) * 8 * k); c.lineTo(p.x + Math.cos(a) * (p.small ? 14 : 34) * k, p.y + Math.sin(a) * (p.small ? 14 : 34) * k); c.stroke(); }
      c.globalAlpha = 1;
    }
    mg.bursts = mg.bursts.filter((p) => p.t < 0.35);
    if (this.aim) {
      const { x, y } = this.aim;
      c.strokeStyle = 'rgba(200,0,0,0.85)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 16, 0, 7); c.moveTo(x - 24, y); c.lineTo(x - 8, y); c.moveTo(x + 8, y); c.lineTo(x + 24, y); c.moveTo(x, y - 24); c.lineTo(x, y - 8); c.moveTo(x, y + 8); c.lineTo(x, y + 24); c.stroke();
    }
    this.ui.info.textContent = `⏱ ${Math.ceil(mg.left)}s · POPPED ${mg.pops} · ${rupees(mg.pops * 5)}`;
  }
}

function mergeGeo(list) {
  // Plain geometries (no colours) merged into one (positions + normals + uvs).
  let n = 0; for (const g of list) n += g.index ? g.index.count : g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

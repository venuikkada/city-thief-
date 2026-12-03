// v12 SAFEHOUSES - small houses in each city (and one on Kaala Dweep). Buy one with your cash; at the door you can
// REST: the game is saved, health is full and (at night) you sleep till morning. From the big map you can fast travel
// to any safehouse you own (not during a mission, not while the police are after you).
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial } from './mesh.js';
import { PLACES } from './geo.js';
import { writeSave } from './missions.js';

const $ = (id) => document.getElementById(id);
export const SAFEHOUSES = PLACES.safehouses;
const W_ = 8, D_ = 6, H_ = 3.4, RING = 1.9;
const rupees = (n) => '₹' + n.toLocaleString('en-IN');

function houseGeometry() {
  const P = [];
  P.push(part(BOX, 0x8a8178, 0, -0.7, 0, W_ + 0.6, 1.6, D_ + 0.6));                 // plinth (hides a sloping ground)
  P.push(part(BOX, 0xe8dcc0, 0, H_ / 2 + 0.1, 0, W_, H_, D_));                      // walls
  P.push(part(BOX, 0xb9a98c, 0, H_ + 0.25, 0, W_ + 0.5, 0.3, D_ + 0.5));          // roof slab
  for (const s of [-1, 1]) {
    P.push(part(BOX, 0xd8cbb0, s * (W_ / 2 + 0.1), H_ + 0.6, 0, 0.2, 0.5, D_ + 0.5));   // parapet
    P.push(part(BOX, 0xd8cbb0, 0, H_ + 0.6, s * (D_ / 2 + 0.1), W_ + 0.5, 0.5, 0.2));
  }
  P.push(part(BOX, 0x2d5d8a, 0, 1.15, D_ / 2 + 0.03, 1.2, 2.1, 0.08));              // blue door (front = +z)
  P.push(part(BOX, 0x6e5a3c, 0, 2.3, D_ / 2 + 0.04, 1.5, 0.16, 0.12));
  for (const s of [-1, 1]) {
    P.push(part(BOX, 0x1d2a36, s * 2.4, 1.7, D_ / 2 + 0.03, 1.3, 1.0, 0.06));       // windows with green shutters
    P.push(part(BOX, 0x3f7a4a, s * 2.4 - 0.85, 1.7, D_ / 2 + 0.05, 0.35, 1.1, 0.06), part(BOX, 0x3f7a4a, s * 2.4 + 0.85, 1.7, D_ / 2 + 0.05, 0.35, 1.1, 0.06));
  }
  P.push(part(BOX, 0x9a9a9a, 0, 0.12, D_ / 2 + 0.9, 2.2, 0.25, 1.6));               // door step
  P.push(part(BOX, 0x5a5048, W_ / 2 - 1, H_ + 1.3, -1, 1.4, 1.2, 1.4));            // water tank on the roof
  return mergeParts(P);
}

function signTexture() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#1f7a45'; c.fillRect(0, 0, 256, 64);
  c.strokeStyle = '#f4e9c8'; c.lineWidth = 5; c.strokeRect(4, 4, 248, 56);
  c.fillStyle = '#ffffff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('SAFEHOUSE', 128, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Places {
  constructor(game) {
    this.game = game;
    const g = game, W = g.world;
    if (!Array.isArray(g.save.safehouses)) g.save.safehouses = ['navapur'];
    if (!g.save.safehouses.includes('navapur')) g.save.safehouses.unshift('navapur');
    const geo = houseGeometry(), signMat = new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false });
    const signGeo = new THREE.PlaneGeometry(2.6, 0.65);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4dff8a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false, depthWrite: false });
    const ringGeo = new THREE.RingGeometry(RING - 0.22, RING, 40).rotateX(-Math.PI / 2);
    this.list = SAFEHOUSES.map((S) => {
      const yaw = S.face === 'n' ? Math.PI : 0;                 // the door looks along +z (south side faces -z)
      const fz = S.face === 'n' ? 1 : -1;                         // where the door is
      // Floor = the highest ground under the house (the plinth hides the rest).
      let floor = -1e9;
      for (const dx of [-W_ / 2, 0, W_ / 2]) for (const dz of [-D_ / 2, 0, D_ / 2]) floor = Math.max(floor, W.groundAt(S.x + dx, S.z + dz));
      floor += 0.15;
      const m = new THREE.Mesh(geo, vertexColorMaterial);
      m.position.set(S.x, floor, S.z); m.rotation.y = S.face === 'n' ? 0 : Math.PI;
      m.castShadow = !!g.shadows; m.receiveShadow = true;
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, H_ - 0.35, D_ / 2 + 0.06);
      m.add(sign);
      g.scene.add(m);
      W.addSolid(S.x - W_ / 2, S.z - D_ / 2, S.x + W_ / 2, S.z + D_ / 2, floor + H_ + 0.4, { nomap: true });
      const door = { x: S.x, z: S.z + fz * (D_ / 2 + 2.2) };
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(door.x, W.groundAt(door.x, door.z) + 0.12, door.z);
      g.scene.add(ring);
      void yaw;
      return { ...S, door, mesh: m, ring, floor, out: fz };
    });
    this.near = null; this.t = 0; this.key = '';
    this.card = $('pcard');
  }

  owns(id) { return this.game.save.safehouses.includes(id); }

  update(dt, input) {
    const g = this.game, P = g.player;
    this.t += dt;
    const on = g.mode === 'play' && !g.mission;
    let here = null;
    for (const S of this.list) {
      S.ring.visible = on;
      if (!on) continue;
      S.ring.scale.setScalar(1 + Math.sin(this.t * 3.5) * 0.05);
      const T = P.inCar && g.driving.car ? g.driving.car : P;
      if (!P.dead && Math.hypot(T.x - S.door.x, T.z - S.door.z) < RING + (P.inCar ? 2.5 : 0.4) && (!P.inCar || g.driving.speed < 4)) here = S;
    }
    if (here !== this.near) { this.near = here; this.key = ''; if (here) this.show(); else this.hide(); }
    if (!here) return;
    const wanted = g.dispatch.active, owned = this.owns(here.id), rich = g.save.coins >= here.price;
    const key = here.id + (wanted ? 'w' : '') + (owned ? 'o' : '') + (rich ? 'r' : '');
    if (key !== this.key) { this.key = key; this.fill(here, wanted, owned, rich); }
    if (input.mstartPressed && !wanted) { if (owned) this.rest(here); else if (rich) this.buy(here); }
  }

  fill(S, wanted, owned, rich) {
    $('pcard-no').textContent = owned ? 'YOUR SAFEHOUSE' : 'SAFEHOUSE FOR SALE';
    $('pcard-title').textContent = S.name;
    $('pcard-brief').textContent = wanted ? 'The police are after you! Lose them first, then come back.'
      : owned ? 'Rest here: your game is saved and your health is full (at night you sleep till morning). Fast travel here from the big map.'
        : `Buy it for ${rupees(S.price)}. Then rest here (game saved, full health) and fast travel here from the big map.`;
    const b = $('btn-pcard');
    b.classList.toggle('off', wanted || (!owned && !rich));
    $('pcard-go').textContent = wanted ? 'LOSE THE POLICE FIRST' : owned ? '🛏 REST' : rich ? `BUY ${rupees(S.price)}` : `NEED ${rupees(S.price)}`;
  }

  show() { if (this.card) this.card.classList.remove('hidden'); if (this.game.audio.chime) this.game.audio.chime(0.25); }
  hide() { if (this.card) this.card.classList.add('hidden'); }

  buy(S) {
    const g = this.game;
    if (this.owns(S.id) || g.save.coins < S.price) return;
    g.save.coins -= S.price;
    g.save.safehouses.push(S.id);
    writeSave(g.save);
    g.hud.popup(`SAFEHOUSE  -${rupees(S.price)}`, 'bonus');
    g.hud.showBig('SAFEHOUSE BOUGHT', '#4dff8a', 2.2);
    if (g.audio.chime) g.audio.chime(0.6);
    this.key = '';
  }

  rest(S) {
    const g = this.game, P = g.player, A = g.atmo;
    P.health = P.maxHealth;
    let msg = 'GAME SAVED';
    if (A.live && (A.clock > 20 || A.clock < 5.5)) { A.clock = 7; A.set('live', true); msg = 'GOOD MORNING!'; }
    writeSave(g.save);
    g.hud.showBig(msg, '#4dff8a', 2);
    g.hud.toast('Health full. Game saved.');
    this.key = '';
  }

  // From the big map. Returns a message when it can't.
  fastTravel(id) {
    const g = this.game, P = g.player, S = this.list.find((q) => q.id === id);
    if (!S) return 'No safehouse there';
    if (!this.owns(id)) return `Buy this safehouse first (${rupees(S.price)}) - go there once`;
    if (g.mission) return 'Not during a mission';
    if (g.dispatch.active) return 'Lose the police first';
    if (P.inCar) g.driving.exit(true);
    const x = S.door.x, z = S.door.z + S.out * 1.5;
    g.placePlayer(x, z, S.out > 0 ? 0 : Math.PI);
    g.hud.toast(`Fast travel: ${S.name} safehouse`);
    return null;
  }
}

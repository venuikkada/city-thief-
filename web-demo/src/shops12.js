// v12 SHOPS in the free world:
//   STREET FOOD  carts in every town (and at the dhaba, the island beach and the mela): eat to get health back
//   STYLE BAZAAR the clothes stall in Navapur: buy a look once, wear it any time (free roam)
//   SALIM        his "back room" in Navapur: guns, bullets and body armour, straight into your hands
//   RAVI MOTORS  Ravi's garage: drive in for a REPAIR, a RESPRAY (the police lose your car if nobody sees) or NITRO
// (Safehouses are in places.js.)
import * as THREE from 'three';
import { BOX, part, mergeParts, vertexColorMaterial } from './mesh.js';
import { loadedCrowd } from './characters.js';
import { carMaterial, CAR_COLORS } from './vehicles.js';
import { WEAPONS } from './weapons.js';
import { rupees, pickOne } from './sideutil.js';
import { AmbientPerson } from './ambient.js';
import { CharacterRig } from './characters.js';

const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const CONE = new THREE.ConeGeometry(1, 1, 10);

export const CARTS = [
  { x: 81.5, z: 37.5, food: 'VADA PAV', price: 30, heal: 30, icon: '🍔', c: 0xd9822b },
  { x: -6.5, z: -112.5, food: 'PANI PURI', price: 25, heal: 30, icon: '🥟', c: 0x2f8f5b },
  { x: 6.5, z: 112.5, food: 'CUTTING CHAI', price: 15, heal: 30, icon: '☕', c: 0xb33a2a },
  { x: -81.5, z: 37.5, food: 'BHUTTA (ROAST CORN)', price: 20, heal: 30, icon: '🌽', c: 0xe3b23c },
  { x: 68.5, z: -187.5, food: 'PAV BHAJI', price: 60, heal: 30, icon: '🍛', c: 0xc0392b },
  { x: -143.5, z: 187.5, food: 'SAMOSA', price: 20, heal: 30, icon: '🥟', c: 0x8e5a2b },
  { x: -1086.5, z: 80, food: 'FISH FRY', price: 80, heal: 30, icon: '🐟', c: 0x2a6fb3 },
  { x: -1153.5, z: 160, food: 'CUTTING CHAI', price: 15, heal: 30, icon: '☕', c: 0xb33a2a },
  { x: 46.5, z: 1290, food: 'KACHORI', price: 25, heal: 30, icon: '🥟', c: 0xd9822b },
  { x: 113.5, z: 1450, food: 'LASSI', price: 40, heal: 30, icon: '🥛', c: 0xf2efe6 },
  { x: 52, z: 603, food: 'ALOO PARATHA', price: 50, heal: 30, icon: '🫓', c: 0x8e5a2b },
  { x: -445, z: -790, food: 'NARIYAL PANI', price: 40, heal: 30, icon: '🥥', c: 0x3f8f3a },
  { x: 150, z: 272, food: 'PANI PURI', price: 25, heal: 30, icon: '🥟', c: 0x2f8f5b },
  { x: 226, z: 272, food: 'JALEBI', price: 30, heal: 30, icon: '🍩', c: 0xe08a1e },
];
const STALLS = {
  clothes: { x: -6.5, z: -37.5, name: 'STYLE BAZAAR', icon: '👕', c: 0x7b3fa0 },
  guns: { x: -143.5, z: -37.5, name: "SALIM'S BACK ROOM", icon: '🔫', c: 0x3b3b3b },
};
const GARAGE = { x: -68.5, z: -37, name: 'RAVI MOTORS' };

export const LOOKS = [
  ['vikram', 'VIKRAM CLASSIC', 0], ['m_kurta', 'KURTA PYJAMA', 600], ['m_tee', 'PLAIN T-SHIRT', 500], ['m_red', 'RED SHIRT', 800],
  ['m_sweater', 'SWEATER', 900], ['m_hoodie', 'BLACK HOODIE', 1200], ['m_denim', 'DENIM JACKET', 1500], ['m_jacket', 'LEATHER JACKET', 2500],
  ['m_office', 'OFFICE SUIT', 3000], ['m_delivery', 'DELIVERY UNIFORM', 400], ['m_worker', 'WORKER OVERALLS', 400],
];
export const GUNS = [
  ['pistol', 300, 'PISTOL + 48 BULLETS'], ['smg', 2500, null], ['shotgun', 3000, null], ['rifle', 6000, null], ['dmr', 7500, null], ['sniper', 9000, null],
];

function cartGeo(color) {
  return [
    part(BOX, 0x7a5230, 0, 0.95, 0, 1.7, 0.8, 0.95),                   // the cart
    part(BOX, color, 0, 1.0, 0.49, 1.72, 0.5, 0.04),                    // painted front board
    part(BOX, 0xd8d8d0, 0, 1.42, 0, 1.6, 0.06, 0.85),                   // steel top
    part(CYL, 0x222222, -0.62, 0.32, 0.48, 0.32, 0.08, 0.32, Math.PI / 2, 0, 0), part(CYL, 0x222222, -0.62, 0.32, -0.48, 0.32, 0.08, 0.32, Math.PI / 2, 0, 0),
    part(BOX, 0x5a3b20, 0.75, 0.45, 0, 0.08, 0.9, 0.08),                // the leg
    part(CYL, 0x888888, 0.55, 2.0, 0, 0.03, 1.2, 0.03),                 // umbrella pole
    part(CONE, color, 0.55, 2.75, 0, 1.25, 0.45, 1.25),                 // umbrella
    part(CONE, 0xf4efe0, 0.55, 2.71, 0, 1.2, 0.36, 1.2),
  ];
}

function signTex(text, bg, fg) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 256, 64); c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(4, 4, 248, 56);
  c.fillStyle = fg; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Shops {
  constructor(side) {
    this.side = side; this.game = side.game;
    const g = this.game, W = g.world, P = [];
    const place = (o, r = 1) => {   // nudge off walls, lamps and benches; stand on the ground there
      const t = { x: o.x, z: o.z };
      W.resolveCircle(t, r, W.groundAt(o.x, o.z) + 0.5);
      o.x = t.x; o.z = t.z; o.y = W.groundAt(o.x, o.z);
    };
    for (const C of CARTS) {
      place(C, 1.1);
      for (const q of cartGeo(C.c)) P.push(q.applyMatrix4(new THREE.Matrix4().makeTranslation(C.x, C.y, C.z)));
      W.addSolid(C.x - 0.9, C.z - 0.55, C.x + 0.9, C.z + 0.55, C.y + 1.45, { nomap: true });
    }
    for (const S of Object.values(STALLS)) {
      place(S, 1.4);
      const k = [part(BOX, 0x6e4a2a, 0, 1.2, 0, 2.4, 2.4, 1.6), part(BOX, S.c, 0, 2.55, 0, 2.7, 0.3, 1.9), part(BOX, 0x2a2a2a, 0, 1.3, 0.81, 2.0, 1.4, 0.04)];
      if (S === STALLS.clothes) for (let i = 0; i < 5; i++) k.push(part(BOX, [0xc0392b, 0x2a6fb3, 0xe3b23c, 0x2f8f5b, 0xf2efe6][i], -0.8 + i * 0.4, 1.4, 0.86, 0.32, 0.6, 0.05));
      else k.push(part(BOX, 0x4a5a3a, -0.6, 0.35, 1.2, 0.8, 0.7, 0.6), part(BOX, 0x4a5a3a, 0.4, 0.3, 1.3, 0.7, 0.6, 0.55));   // ammo crates
      for (const q of k) P.push(q.applyMatrix4(new THREE.Matrix4().makeTranslation(S.x, S.y, S.z)));
      W.addSolid(S.x - 1.2, S.z - 0.8, S.x + 1.2, S.z + 0.8, S.y + 2.6, { nomap: true });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map: signTex(S.name, S === STALLS.guns ? '#1c1c1c' : '#5b2a80', '#ffd34d'), side: THREE.DoubleSide }));
      sign.position.set(S.x, S.y + 3.0, S.z + 0.96); g.scene.add(sign);
    }
    const mesh = new THREE.Mesh(mergeParts(P), vertexColorMaterial);
    mesh.castShadow = !!g.shadows; mesh.receiveShadow = true;
    g.scene.add(mesh);
    // Ravi's garage: the kerb place nearest to it, a sign and a stack of tyres on the footpath.
    this.garage = null;
    this.vendors = [];
    this.vendorT = 0;
  }

  garageSpot() {
    if (this.garage) return this.garage;
    const g = this.game, list = this.side.kerbs('navapur');
    let best = null, bd = Infinity;
    for (const k of list) { const d = Math.hypot(k.x - GARAGE.x, k.z - GARAGE.z); if (d < bd) { bd = d; best = k; } }
    const G = this.garage = best ? { x: best.x, z: best.z } : { x: GARAGE.x, z: GARAGE.z };
    const y = g.world.groundAt(G.x, G.z);
    const sign = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: signTex('🔧 RAVI MOTORS', '#c81e1e', '#ffffff'), side: THREE.DoubleSide }));
    board.position.y = 3.3; sign.add(board);
    for (const s of [-1.4, 1.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.3, 0.12), vertexColorMaterial); p.geometry = part(BOX, 0x555555, s, 1.65, 0, 0.12, 3.3, 0.12); sign.add(p); }
    sign.position.set(G.x, y, G.z); sign.rotation.y = best ? best.yaw : 0;
    g.scene.add(sign);
    g.noPark && g.noPark(G.x, G.z, 6);
    return G;
  }

  // ---------- every frame: vendors at the carts near him ----------
  update(dt) {
    const g = this.game, P = g.player;
    this.vendorT -= dt;
    if (this.vendorT > 0) return;
    this.vendorT = 0.7;
    const me = this.side.me();
    const want = [...CARTS, ...Object.values(STALLS)].map((C) => ({ C, d: Math.hypot(C.x - me.x, C.z - me.z) })).filter((o) => o.d < 70).sort((a, b) => a.d - b.d).slice(0, 4).map((o) => o.C);
    for (const v of [...this.vendors]) {
      if (!want.includes(v.C) || v.p.removed) { if (!v.p.removed) v.p.remove(); this.vendors.splice(this.vendors.indexOf(v), 1); }
    }
    for (const C of want) {
      if (this.vendors.some((v) => v.C === C)) continue;
      const model = C === STALLS.guns ? 'm_jacket' : null;
      let rig;
      try { rig = model ? new CharacterRig(model, { castShadow: g.shadows }) : undefined; } catch (e) { rig = undefined; }
      const p = new AmbientPerson(g, C.x, C.z - 1.25, 0, { gesture: 'wait', invincible: true, rig });
      p.calm = true; p.faceTarget = P;
      p.mesh.position.set(p.x, p.groundY, p.z);
      g.ambient.push(p);
      this.vendors.push({ C, p });
    }
    void P;
  }

  // ---------- the card ----------
  offer() {
    const g = this.game, P = g.player;
    if (P.inCar) {
      const c = g.driving.car;
      if (!c || c.flies || c.floats) return null;
      const G = this.garageSpot();
      if (Math.hypot(c.x - G.x, c.z - G.z) > 7 || g.driving.speed > 3) return null;
      return { key: 'garage', no: 'GARAGE', title: '🔧 RAVI MOTORS', brief: 'Ravi: "Aao bhai! Repair, a new colour (the police lose your car) or nitro - bolo?"', btn: 'OPEN GARAGE', color: '#ff5a5a', go: () => this.openGarage(c) };
    }
    for (const C of CARTS) {
      if (Math.abs(P.x - C.x) > 3 || Math.abs(P.z - C.z) > 3 || Math.hypot(P.x - C.x, P.z - C.z) > 2.8) continue;
      const full = P.health >= P.maxHealth, rich = g.save.coins >= C.price;
      return { key: 'food' + C.x, no: 'STREET FOOD', title: `${C.icon} ${C.food}`, brief: full ? 'You are full - but it smells so good...' : `Eat: +${C.heal} health.`, btn: rich ? `BUY ${rupees(C.price)}` : `NEED ${rupees(C.price)}`, off: !rich, color: '#3ad27a', go: () => this.eat(C) };
    }
    const S = Object.values(STALLS).find((s) => Math.hypot(P.x - s.x, P.z - s.z) < 3.2);
    if (S === STALLS.clothes) return { key: 'clothes', no: 'CLOTHES', title: '👕 STYLE BAZAAR', brief: 'New look, new Vikram. Buy clothes once and wear them any time.', btn: 'OPEN SHOP', color: '#c86bff', go: () => this.openClothes() };
    if (S === STALLS.guns) return { key: 'guns', no: 'WEAPONS', title: "🔫 SALIM'S BACK ROOM", brief: 'Salim: "Maal ekdum fresh hai, boss. Cash only. No questions."', btn: 'SEE THE GUNS', color: '#ffb020', go: () => this.openGuns() };
    return null;
  }

  eat(C) {
    const g = this.game, P = g.player;
    if (!this.side.spend(C.price)) return;
    const before = P.health;
    P.health = Math.min(P.maxHealth, P.health + C.heal);
    g.hud.popup(`${C.food}  +${Math.round(P.health - before)} HEALTH`, 'bonus');
    if (g.audio.chime) g.audio.chime(0.4);
    const v = this.vendors.find((o) => o.C === C);
    if (v) { v.p.rig.setGesture('talk'); setTimeout(() => { if (!v.p.removed) v.p.rig.setGesture('wait'); }, 1800); }
  }

  // ---------- STYLE BAZAAR ----------
  openClothes() {
    const g = this.game, S = this.side.S, P = g.player;
    const have = new Set(['vikram', ...loadedCrowd(false)]);
    this.side.openList({
      title: '👕 STYLE BAZAAR', sub: 'Buy a look once - wear it any time in the free world. (Missions have their own clothes.)',
      rows: () => LOOKS.filter(([id]) => have.has(id)).map(([id, name, price]) => {
        const owned = price === 0 || S.looks.includes(id), wearing = (P.outfit || 'vikram') === id;
        return { icon: '👕', name, desc: owned ? (wearing ? 'You are wearing this' : 'Yours') : rupees(price), btn: wearing ? 'WEARING' : owned ? 'WEAR' : `BUY ${rupees(price)}`, off: wearing || (!owned && g.save.coins < price),
          act: () => {
            if (!owned) { if (!this.side.spend(price)) return; S.looks.push(id); }
            S.look = id;
            P.setOutfit(id === 'vikram' ? null : id);
            g.hud.popup(`NEW LOOK: ${name}`, 'bonus');
            this.side.dirty = true;
          } };
      }),
    });
  }

  // Free roam: put his own look back on (after a mission).
  wearLook() {
    const P = this.game.player, id = this.side.S.look;
    if (!id) return;
    const want = id === 'vikram' ? null : id;
    if ((P.outfit || null) !== want && (!want || loadedCrowd(false).includes(want))) P.setOutfit(want);
  }

  // ---------- SALIM ----------
  openGuns() {
    const g = this.game, P = g.player;
    this.side.openList({
      title: "🔫 SALIM'S BACK ROOM", sub: 'Guns go straight into your hands (a full slot swaps with the gun you hold).',
      rows: () => {
        const rows = GUNS.map(([id, price, label]) => {
          const W = WEAPONS[id], has = !!P.slotOf(id);
          return { icon: '🔫', name: label || W.name, desc: has ? 'You have it - buying adds bullets' : `${W.kind === 'side' ? 'Pistol slot' : 'Main gun'} · ${W.mag} rounds`, btn: `BUY ${rupees(price)}`, off: g.save.coins < price,
            act: () => { if (!this.side.spend(price)) return; P.pickGun(id, id === 'pistol' ? { mag: 0, reserve: 96 } : undefined); g.hud.popup(`${W.name}`, 'bonus'); g.audio.reload(0.6, W.kind === 'side' ? 'pistol' : 'rifle'); } };
        });
        rows.push({ icon: '📦', name: 'AMMO FOR EVERY GUN', desc: 'Five more magazines for each gun + 3 sutli bombs', btn: `BUY ${rupees(600)}`, off: g.save.coins < 600,
          act: () => { if (!this.side.spend(600)) return; for (const n of [1, 2, 3]) { const id = P.slots[n]; if (id && P.ammo[id]) P.ammo[id].reserve += WEAPONS[id].mag * 5; } P.bombs = Math.min(15, (P.bombs || 0) + 3); g.hud.setBombs(P.bombs); g.hud.popup('+AMMO +3 BOMBS', 'bonus'); g.audio.reload(0.6, 'rifle'); } });
        rows.push({ icon: '🦺', name: 'BODY ARMOUR', desc: `Armour now: ${Math.round(P.armor || 0)}`, btn: `BUY ${rupees(800)}`, off: g.save.coins < 800 || (P.armor || 0) >= 100,
          act: () => { if (!this.side.spend(800)) return; P.armor = Math.min(100, (P.armor || 0) + 60); g.hud.popup('+ARMOUR', 'bonus'); } });
        return rows;
      },
    });
  }

  // ---------- RAVI MOTORS ----------
  openGarage(c) {
    const g = this.game;
    const copsNear = () => g.policeCars.some((p) => !p.inactive && Math.hypot(p.x - c.x, p.z - c.z) < 45) || g.officers.some((o) => !o.dead && !o.gang && Math.hypot(o.x - c.x, o.z - c.z) < 35);
    this.side.openList({
      title: '🔧 RAVI MOTORS', sub: 'Ravi fixes anything with wheels. Quick, cheap, no paperwork.',
      rows: () => {
        const wanted = g.dispatch.active, price = wanted ? 900 : 500;
        return [
          { icon: '🔧', name: 'REPAIR', desc: `Car health ${Math.round(c.health)}%`, btn: `REPAIR ${rupees(250)}`, off: c.health >= 99 || g.save.coins < 250,
            act: () => { if (!this.side.spend(250)) return; c.health = 100; c.crashes = 0; c.warnLvl = 0; if (c.damageLook) c.damageLook(); g.hud.popup('CAR REPAIRED', 'bonus'); g.audio.reload(0.8, 'rifle'); } },
          { icon: '🎨', name: 'RESPRAY', desc: wanted ? 'A new colour - the police lose your car (if no cop sees you here)' : 'A new colour for your ride', btn: `RESPRAY ${rupees(price)}`, off: g.save.coins < price,
            act: () => {
              if (wanted && copsNear()) { g.hud.toast('Too hot! The cops are watching - lose them first', 2.6); return; }
              if (!this.side.spend(price)) return;
              const hex = pickOne(CAR_COLORS.filter((h) => h !== c.color)), mat = carMaterial(hex);
              c.mesh.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.paint !== undefined && o.material.userData.paint !== 0xffffff) o.material = mat; });
              c.color = hex;
              if (c.vehicle && c.vehicle.body) { const d = c.health < 40 ? 2 : c.health < 75 ? 1 : 0, bm = c.vehicle.body.material; if (d && bm.userData && bm.userData.paint === hex) c.vehicle.body.material = carMaterial(hex, d); }   // v13: the dents stay
              g.hud.popup('NEW COLOUR', 'bonus');
              if (wanted) { g.dispatch.clear(false); g.hud.showBig('THE POLICE LOST YOUR CAR', '#4dff66', 2.2); }
            } },
          { icon: '⚡', name: 'NITRO REFILL', desc: `Nitro ${Math.round((g.driving.nitro || 0) * 100)}%`, btn: `REFILL ${rupees(150)}`, off: (g.driving.nitro || 0) > 0.98 || g.save.coins < 150,
            act: () => { if (!this.side.spend(150)) return; g.driving.nitro = 1; g.hud.popup('NITRO FULL', 'bonus'); } },
        ];
      },
    });
  }

  reset() { for (const v of this.vendors) if (!v.p.removed) v.p.remove(); this.vendors = []; }
  idle() { if (this.vendors.length) this.reset(); }

  mapIcons(icon, text, sc) {
    if (sc > 0.55) for (const C of CARTS) icon(C.x, C.z, '#2f8f5b', '🍴', 7);
    icon(STALLS.clothes.x, STALLS.clothes.z, '#7b3fa0', '👕', 9);
    icon(STALLS.guns.x, STALLS.guns.z, '#3b3b3b', '🔫', 9);
    const G = this.garage || GARAGE;
    icon(G.x, G.z, '#c81e1e', '🔧', 9);
  }

  progress() {
    const S = this.side.S;
    return [
      { group: 'SHOPS', icon: '👕', name: 'STYLE BAZAAR (clothes)', value: `${S.looks.length} bought`, x: STALLS.clothes.x, z: STALLS.clothes.z },
      { group: 'SHOPS', icon: '🔫', name: "SALIM'S BACK ROOM (guns)", value: 'Navapur', x: STALLS.guns.x, z: STALLS.guns.z },
      { group: 'SHOPS', icon: '🔧', name: 'RAVI MOTORS (garage)', value: 'repair · respray · nitro', x: (this.garage || GARAGE).x, z: (this.garage || GARAGE).z },
      { group: 'SHOPS', icon: '🍴', name: 'STREET FOOD', value: `${CARTS.length} carts`, x: CARTS[0].x, z: CARTS[0].z },
    ];
  }
}

// v13.1 ENTER BUILDINGS - in Navapur, Sagarpet, Rajgarh and on Kaala Dweep.
// A glowing ring on the ground marks a door: walk up and tap ENTER. Only then is the inside built - from a
// small kit of floors, walls, stairs and furniture sets in different sizes, layouts and colours (nothing to
// download) - and it is taken away again when he leaves. The rooms stand far off the map, behind the
// scenes, so they never fight with the street outside (the walk-in shops of interiors.js stay as they are).
//  - homes, chai stalls, general stores, kirana stores, dhabas, police station (lock-up, armoury), hospital
//    (full health for money), temple, school, cinema hall, mall, hotel, the Lake Palace hotel, bank (vault),
//    godown, fish market hall, garage (sells a crowbar), fort rooms, lighthouse, smuggler sheds, beach huts,
//    a cave behind the island waterfall
//  - tall buildings: stairs to every floor and a ROOF door that lets him out on the real roof
//  - LOCKED doors: the right key (pickpocket people - sometimes there is a key in the wallet) or a crowbar
//  - people inside react: shopkeepers greet him, guards and smugglers shoot, police arrest a wanted man
//  - the camera comes closer in small rooms; the big map shows every door
import * as THREE from 'three';
import { fmt } from './i18n.js';
import { BOX, part, mergeParts, vertexColorMaterial, vertexColorGlow } from './mesh.js';
import { AmbientPerson } from './ambient.js';
import { NAVAPUR, TOWNS, PLACES } from './geo.js';
import { seededRandom } from './util.js';

const OX = 2600, OZ = 2600, BASE = 0.2, FH = 4, NEAR = 2.4;
export const KEYS = { godown: 'GODOWN KEY', vault: 'BANK VAULT KEY', armoury: 'ARMOURY KEY', smuggler: 'SMUGGLER SHED KEY' };

// The kinds of inside. f = floors, w x d = size (m), h = ceiling, walls / floors = colour choices, set = furniture,
// who = people, buy = what the counter sells, lock = the key for the front door, inner = a locked back room,
// roof = a door out onto the roof, small = the camera comes in closer.
const TYPES = {
  home: { n: 'HOUSE', f: 2, w: 10, d: 12, h: 3.2, walls: [0xf2e3c6, 0xd6e4ef, 0xf1d2cc, 0xdfe9cf], floors: [0xb98b5b, 0xcfc4b4, 0x9c7a58], who: 'family', roof: true, small: true, hi: 'Arre! Kaun ho aap? Bina bataye ghar mein ghus gaye?' },
  chai: { n: 'CHAI STALL', w: 8, d: 7, h: 3, walls: [0xdcead2, 0xf0e0b8], floors: [0xa8957a, 0x8e7a62], who: 'cafe', small: true, buy: { label: 'CHAI ₹20', price: 20, heal: 30 }, cash: [400, 900], hi: 'Garam garam chai! Ek cutting, bhai?' },
  shop: { n: 'GENERAL STORE', w: 10, d: 8, h: 3.2, walls: [0xe9eef4, 0xf3e6c9], floors: [0xd8d2c6, 0xc2baa9], who: 'shop', small: true, buy: { label: 'SNACKS ₹30', price: 30, heal: 30 }, cash: [800, 2000], hi: 'Aaiye aaiye! Sab kuch milega yahan.' },
  kirana: { n: 'KIRANA STORE', w: 9, d: 8, h: 3, walls: [0xf4e7c1, 0xe3edd2], floors: [0xbca98c, 0xa8957a], who: 'shop', small: true, buy: { label: 'BISCUIT + SODA ₹30', price: 30, heal: 30 }, cash: [600, 1600], hi: 'Atta, daal, chawal... kya chahiye bhaiya?' },
  dhaba: { n: 'DHABA', w: 14, d: 11, h: 3.4, walls: [0xf0c987, 0xe6b07a], floors: [0x8a6a4a, 0x9a7a55], who: 'cafe', buy: { label: 'THALI ₹80', price: 80, heal: 30 }, cash: [900, 2200], hi: 'Garam roti, dal makhani! Baithiye ji.' },
  police: { n: 'POLICE STATION', f: 2, w: 16, d: 14, walls: [0xe6e0c8, 0xd9d4bf], floors: [0x9a958a, 0x8a8a80], who: 'police', inner: 'armoury', roof: true, hi: 'Kya kaam hai? FIR likhwani hai?' },
  hospital: { n: 'HOSPITAL', f: 3, w: 16, d: 14, walls: [0xeef4f4, 0xe2f0ee], floors: [0xd9dee0, 0xcfd8da], who: 'hospital', roof: true, buy: { label: 'TREATMENT ₹500', price: 500, fx: 'full' }, cash: [2000, 4000], hi: 'Doctor sahab andar hain. Kahan chot lagi?' },
  temple: { n: 'TEMPLE', w: 12, d: 14, h: 5, walls: [0xf7efe0, 0xf3e2c2], floors: [0xf1ece2, 0xe4dccb], who: 'temple', buy: { label: 'PRASAD ₹10', price: 10, heal: 30 }, cash: [500, 1500], hi: 'Jai Shri Ganesh! Prasad le lijiye, beta.' },
  school: { n: 'SCHOOL', f: 2, w: 16, d: 12, walls: [0xf3e6b3, 0xdfe9f2], floors: [0xb5a58a, 0xa49376], who: 'school', roof: true, hi: 'Shhh! Class chal rahi hai. Kisse milna hai?' },
  cinema: { n: 'CINEMA HALL', w: 20, d: 22, h: 8, walls: [0x5a1f2a, 0x3c2a4a], floors: [0x3a2a2a, 0x2c2430], who: 'cinema', buy: { label: 'MOVIE TICKET ₹150', price: 150, fx: 'movie' }, cash: [3000, 6000], hi: 'Housefull hone wala hai! Balcony ya stall?' },
  mall: { n: 'MALL', f: 3, w: 22, d: 18, walls: [0xf2f2f4, 0xeae6f2], floors: [0xe4e2dc, 0xd8d6ce], who: 'mall', roof: true, buy: { label: 'NEW CLOTHES ₹1,500', price: 1500, fx: 'look' }, cash: [3000, 7000], hi: 'Sale chal rahi hai! Naya look try kijiye.' },
  hotel: { n: 'HOTEL', f: 3, w: 16, d: 14, walls: [0xf4ead8, 0xe8dcc8], floors: [0x8a3a2a, 0x6a2a3a], who: 'hotel', roof: true, buy: { label: 'ROOM ₹400 (REST + SAVE)', price: 400, fx: 'rest' }, cash: [2000, 5000], hi: 'Welcome sir! Room chahiye? AC, TV, sab hai.' },
  palace: { n: 'LAKE PALACE HOTEL', f: 3, w: 22, d: 18, h: 4.2, walls: [0xfbf6ea, 0xf4ecd8], floors: [0xf0e8d8, 0xe8dcc0], who: 'palace', roof: true, buy: { label: 'ROYAL SUITE ₹2,000 (REST + SAVE)', price: 2000, fx: 'rest' }, cash: [6000, 12000], hi: 'Padhariye! Lake Palace mein aapka swagat hai.' },
  bank: { n: 'BANK', w: 16, d: 14, walls: [0xe8edf2, 0xdde6ea], floors: [0xcfd3d6, 0xbfc4c8], who: 'bank', inner: 'vault', cash: [5000, 9000], hi: 'Token lijiye, sir. Counter number do.' },
  godown: { n: 'GODOWN', w: 22, d: 18, h: 7, walls: [0x8a8f94, 0x7a8288], floors: [0x6a6a66, 0x5e5e5a], who: 'thugs', lock: 'godown' },
  fish: { n: 'FISH MARKET HALL', w: 18, d: 14, h: 5, walls: [0xd7e6ea, 0xcfe0e0], floors: [0x8a9a9a, 0x7a8c8c], who: 'fish', buy: { label: 'FISH FRY ₹60', price: 60, heal: 30 }, cash: [1500, 3500], hi: 'Taaza pomfret, surmai! Aaj ka best maal!' },
  garage: { n: 'GARAGE', w: 14, d: 12, h: 5, walls: [0xb8bcc0, 0xa8aeb4], floors: [0x6e6e6a, 0x5c5c58], who: 'garage', buy: { label: 'CROWBAR ₹350', price: 350, fx: 'crowbar' }, cash: [1500, 3000], hi: 'Gaadi ka kaam? Ya kuch aur... tools bhi milte hain.' },
  fort: { n: 'FORT DURBAR HALL', f: 2, w: 18, d: 14, h: 4.4, walls: [0xc29a6b, 0xb08a5e], floors: [0x9a7a55, 0x8a6a48], who: 'dacoits', roof: true },
  lighthouse: { n: 'LIGHTHOUSE', f: 4, w: 8, d: 12, h: 3.4, walls: [0xf4f4f0, 0xf0ece4], floors: [0x7a6a5a, 0x6a5a4a], who: 'keeper', roof: true, small: true, hi: 'Arre, aaiye! Upar se samundar dekhiye - kya nazara hai!' },
  smuggler: { n: 'SMUGGLER SHED', w: 18, d: 14, h: 5.5, walls: [0x6f7a6b, 0x5e6a5c], floors: [0x5a5448, 0x4e4a40], who: 'smugglers' },
  hut: { n: 'BEACH HUT', w: 6, d: 6, h: 2.8, walls: [0xb08850, 0xa07a44], floors: [0x8a6a42, 0x7a5a38], who: 'fisher', small: true, hi: 'Machhli pakadne ka time hai... aap kaun?' },
  cave: { n: 'CAVE', w: 16, d: 20, h: 6, walls: [0x7a7066, 0x6e665c], floors: [0x5e574e, 0x564f47], who: 'none' },
};
const ICON = { home: ['#7a8a9a', '⌂'], police: ['#2b59c3', 'P'], hospital: ['#e03a3a', '+'], bank: ['#2f9e5a', '₹'], temple: ['#ff8a1f', 'ॐ'],
  school: ['#c8a020', 'S'], cinema: ['#8a3ac8', '▶'], mall: ['#d04a9a', 'M'], hotel: ['#3a8ac8', 'H'], palace: ['#b0903a', '♛'], godown: ['#6a6a6a', 'G'],
  fish: ['#2a8ab0', 'F'], garage: ['#5a5a5a', '⚒'], fort: ['#9a6a3a', '♜'], lighthouse: ['#c8202a', 'L'], smuggler: ['#3a3a3a', '☠'], hut: ['#a07a44', '⌂'],
  cave: ['#4a443e', 'C'], chai: ['#8a5a2a', 'c'], shop: ['#4a7ab0', 's'], kirana: ['#4a7ab0', 'k'], dhaba: ['#c87a2a', 'D'] };

const ringGeo = new THREE.RingGeometry(0.55, 0.85, 24).rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.6, 0.4), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
const leafGeo = mergeParts([
  part(BOX, 0x5a3a22, 0, 1.2, 0, 1.3, 2.4, 0.12), part(BOX, 0x3a2414, -0.68, 1.25, 0.02, 0.1, 2.5, 0.16), part(BOX, 0x3a2414, 0.68, 1.25, 0.02, 0.1, 2.5, 0.16),
  part(BOX, 0x3a2414, 0, 2.5, 0.02, 1.46, 0.12, 0.16), part(BOX, 0xd8b040, 0.45, 1.15, 0.08, 0.08, 0.08, 0.06),
]);
// Rooms are lit the same day and night (like the walk-in shops): an unlit material with simple baked light -
// tops bright, sides a little darker, undersides dark.
const roomMat = new THREE.MeshBasicMaterial({ vertexColors: true });
function baked(parts) {
  const geo = mergeParts(parts), n = geo.attributes.normal, c = geo.attributes.color;
  for (let i = 0; i < n.count; i++) {
    const ny = n.getY(i), nx = n.getX(i), k = ny > 0.5 ? 1 : ny < -0.5 ? 0.62 : Math.abs(nx) > 0.5 ? 0.84 : 0.92;
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
  return geo;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);

// ---------- The kit: boxes, glowing panels, walls, floors, stairs ----------
class Kit {
  constructor(T, seed) {
    this.T = T; this.r = seededRandom(seed);
    this.W = T.w; this.D = T.d; this.h = T.h || 3.6; this.F = T.f || 1;
    const c = (a) => a[Math.floor(this.r() * a.length)];
    this.wallC = c(T.walls); this.floorC = c(T.floors);
    this.parts = []; this.glows = []; this.solids = []; this.plats = []; this.ceils = []; this.spots = []; this.loot = []; this.marks = [];
  }
  // A box: centre x / z (room metres), bottom y above floor fl.
  box(x, y, z, sx, sy, sz, c, solid = false, fl = 0) {
    const y0 = BASE + fl * FH + y;
    this.parts.push(part(BOX, c, OX + x, y0 + sy / 2, OZ + z, sx, sy, sz));
    if (solid) this.solid(x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2, y0, sy);
  }
  glow(x, y, z, sx, sy, sz, c, fl = 0) { this.glows.push(part(BOX, c, OX + x, BASE + fl * FH + y + sy / 2, OZ + z, sx, sy, sz)); }
  solid(x0, z0, x1, z1, y0, h) { this.solids.push({ x0: OX + x0, z0: OZ + z0, x1: OX + x1, z1: OZ + z1, y0, h }); }
  spot(x, z, yaw, role, fl = 0, o = {}) { this.spots.push({ x: OX + x, z: OZ + z, yaw, role, fl, ...o }); }
  // Lights, windows and a skirting band on every floor.
  dress(fl) {
    const { W, D } = this, top = fl === this.F - 1 ? this.h : FH - 0.4;
    for (const x of W > 12 ? [W * 0.25, W * 0.5, W * 0.75] : [W * 0.33, W * 0.67]) this.glow(x, top - 0.08, D / 2, 1.3, 0.05, 0.16, 0xfff4dc, fl);
    const dark = shade(this.wallC, 0.72);
    for (const [x, z, sx, sz] of [[0.16, D / 2, 0.04, D - 0.4], [W - 0.16, D / 2, 0.04, D - 0.4], [W / 2, D - 0.16, W - 0.4, 0.04], [W / 2, 0.16, W - 0.4, 0.04]]) this.box(x, 0, z, sx, 0.9, sz, dark, false, fl);
    if (this.T.who === 'none') return;
    for (let z = 3; z < D - 2; z += 4.5) for (const x of [0.17, W - 0.17]) this.glow(x, 1.2, z, 0.03, 1.2, 1.4, 0xb9d6ee, fl);
  }
}
const ch = (v, k) => Math.min(255, Math.round(v * k));
const shade = (c, k) => (ch((c >> 16) & 255, k) << 16) | (ch((c >> 8) & 255, k) << 8) | ch(c & 255, k);

// The empty building: floor, walls, ceilings, upper floors with stairs, the doors inside.
function shell(K) {
  const { W, D, F, h } = K, H = (F - 1) * FH + h, t = 0.3;
  K.parts.push(part(BOX, K.floorC, OX + W / 2, BASE - 0.15, OZ + D / 2, W + 0.6, 0.3, D + 0.6));
  K.parts.push(part(BOX, shade(K.floorC, 1.12), OX + W / 2, BASE + 0.005, OZ + D / 2, W * 0.55, 0.01, D * 0.55));   // a lighter middle (rug / tiles)
  for (const [x0, z0, x1, z1] of [[-t, -t, W + t, 0], [-t, D, W + t, D + t], [-t, 0, 0, D], [W, 0, W + t, D]]) {
    K.parts.push(part(BOX, K.wallC, OX + (x0 + x1) / 2, BASE + H / 2, OZ + (z0 + z1) / 2, x1 - x0, H + 0.4, z1 - z0));
    K.solid(x0, z0, x1, z1, -1, H + 2);
  }
  K.parts.push(part(BOX, shade(K.wallC, 0.92), OX + W / 2, BASE + H + 0.15, OZ + D / 2, W + 0.6, 0.3, D + 0.6));
  K.ceils.push({ x0: OX - 1, z0: OZ - 1, x1: OX + W + 1, z1: OZ + D + 1, y0: BASE + H, y1: BASE + H + 1 });
  for (let f = 0; f < F; f++) K.dress(f);
  // Upper floors: a slab with a hole where the stairs come up; stairs go up in two columns (switchback).
  const col = (f) => (f % 2 === 0 ? [W - 2.5, W - 0.3] : [W - 4.9, W - 2.7]);
  for (let f = 0; f < F - 1; f++) {
    const [a, b] = col(f), base = BASE + f * FH;
    for (let k = 0; k < 10; k++) {
      const z0 = 2 + k * 0.7, top = base + (k + 1) * 0.4;
      K.parts.push(part(BOX, k % 2 ? 0x8a8478 : 0x9a9488, OX + (a + b) / 2, (base + top) / 2, OZ + z0 + 0.35, b - a, top - base, 0.7));
      K.plats.push({ x: OX + (a + b) / 2, z: OZ + z0 + 0.35, w: b - a, d: 0.7, top, thick: top - base + 0.01 });
    }
    const fl = f + 1, top = BASE + fl * FH;
    for (const [x0, z0, x1, z1] of [[0, 0, a, D], [b, 0, W, D], [a, 0, b, 2], [a, 9, b, D]]) {
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05) continue;
      K.parts.push(part(BOX, K.floorC, OX + (x0 + x1) / 2, top - 0.17, OZ + (z0 + z1) / 2, x1 - x0, 0.34, z1 - z0));
      K.plats.push({ x: OX + (x0 + x1) / 2, z: OZ + (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, top, thick: 0.34 });
      K.ceils.push({ x0: OX + x0, z0: OZ + z0, x1: OX + x1, z1: OZ + z1, y0: top - 0.34, y1: top });
    }
    // A rail round the stair hole (open where the stairs arrive).
    K.box(a - 0.05, 0, 5.5, 0.08, 1.0, 7, 0x6a6a6a, false, fl); K.solid(a - 0.12, 2, a + 0.02, 9, top, 1);
    K.box((a + b) / 2, 0, 1.95, b - a, 1.0, 0.08, 0x6a6a6a, false, fl); K.solid(a, 1.88, b, 2.02, top, 1);
  }
  // Doors inside: the way out (and the roof door on the top floor).
  K.box(W / 2, 0, 0.08, 1.4, 2.4, 0.1, 0x5a3a22);
  K.glow(W / 2, 0.01, 0.95, 1.3, 0.02, 1.1, 0xffd060);
  K.marks.push({ kind: 'exit', x: OX + W / 2, z: OZ + 0.9, y: BASE });
  if (K.T.roof && F >= 2) {
    K.box(W / 2 - 2, 0, D - 0.08, 1.4, 2.4, 0.1, 0x4a5a6a, false, F - 1);
    K.glow(W / 2 - 2, 0.01, D - 0.95, 1.3, 0.02, 1.1, 0x7ad0ff, F - 1);
    K.marks.push({ kind: 'roof', x: OX + W / 2 - 2, z: OZ + D - 0.9, y: BASE + (F - 1) * FH });
  }
}

// A locked back room across the back wall (bank vault, police armoury): a partition with a strong door.
function backRoom(K, kind) {
  const { W, D } = K, z = D - 4, dc = kind === 'vault' ? 0x8a9298 : 0x4a5240;
  K.box(W / 2 - 3.5, 0, z, W - 7, K.h, 0.3, shade(K.wallC, 0.85), true);
  K.box(W - 2.5, 0, z, 5, K.h, 0.3, shade(K.wallC, 0.85), true);
  K.inner = { kind, x: OX + W / 2 + 0.75 + 0.5, z: OZ + z, solid: { x0: OX + W - 7, z0: OZ + z - 0.15, x1: OX + W - 5, z1: OZ + z + 0.15 }, parts: [part(BOX, dc, OX + W - 6, BASE + 1.2, OZ + z, 2, 2.4, 0.32), part(BOX, 0xd0d4d8, OX + W - 5.6, BASE + 1.2, OZ + z - 0.2, 0.3, 0.3, 0.1)] };
  K.solids.push({ ...K.inner.solid, y0: BASE, h: K.h });
  K.glow(W - 6, 0.01, z - 0.9, 1.3, 0.02, 1.0, 0xff6040);
  K.marks.push({ kind: 'inner', x: OX + W - 6, z: OZ + z - 0.9, y: BASE });
  if (kind === 'vault') {
    for (let i = 0; i < 6; i++) K.box(3 + i * 1.4, 0, D - 1.2, 1.1, 0.6 + (i % 3) * 0.3, 0.9, 0x2f6a3a);   // stacks of notes
    K.loot.push({ type: 'cash', x: 4, z: D - 2.2, value: 0, vault: true });
  } else {
    K.box(2, 0, D - 0.6, 3, 2, 0.5, 0x4a4a42);   // gun rack
    for (let i = 0; i < 4; i++) K.box(1 + i * 0.7, 0.6, D - 0.85, 0.12, 1.2, 0.08, 0x1a1a1a);
    K.loot.push({ type: 'rifle', x: 3, z: D - 2.2, armoury: true }, { type: 'ammo', x: 5, z: D - 2.2, armoury: true });
  }
}

// ---------- Furniture sets (one per kind; the seeded dice change the layout) ----------
const SETS = {
  home(K) {
    const { W, D, r } = K, sofa = [0x8a3a3a, 0x3a5a8a, 0x5a7a3a][Math.floor(r() * 3)];
    K.box(2.4, 0, D - 2.2, 2.4, 0.5, 0.9, sofa, true); K.box(2.4, 0.5, D - 1.8, 2.4, 0.5, 0.2, sofa);
    K.box(2.4, 0, D - 3.6, 1.2, 0.45, 0.6, 0x6a4a2a, true);
    K.box(2.4, 0, 1.1, 1.8, 0.7, 0.4, 0x4a3a2a, true); K.glow(2.4, 0.75, 1.15, 1.2, 0.7, 0.04, 0x6aa0d0);   // TV
    K.box(W - 4, 0, D / 2 + 1, 1.6, 0.75, 1, 0x7a5a3a, true);
    for (const dz of [-0.8, 0.8]) K.box(W - 4, 0, D / 2 + 1 + dz, 0.45, 0.45, 0.45, 0x5a3a22);
    K.box(1.0, 0, D / 2, 0.7, 0.9, 3, 0xd0c8b8, true); K.box(1.0, 0.9, D / 2 - 0.8, 0.5, 0.15, 0.5, 0x2a2a2a);   // kitchen + stove
    K.spot(2.0, D - 2.2, Math.PI, 'sit'); K.spot(1.6, D / 2 + 1.6, Math.PI / 2, 'stand');
    if (K.F > 1) {
      K.box(2.2, 0, D - 2, 2, 0.5, 2.2, 0xe8e0d0, true, 1); K.box(2.2, 0.5, D - 0.95, 2, 0.6, 0.1, 0x6a4a2a, false, 1);
      K.box(0.5, 0, 3, 0.6, 2, 1.6, 0x7a5a3a, true, 1);
    }
  },
  cafe(K, menu) {
    const { W, D, r } = K;
    // The counter (and the stove) along the back wall; tables in front, a clear lane from the door.
    K.box(W / 2, 0, D - 1.6, Math.min(W - 3, 4), 1.0, 0.7, 0x7a5a3a, true); K.glow(W / 2 - 1, 1.0, D - 1.6, 0.4, 0.02, 0.3, 0xff8040);
    K.till = { x: W / 2, z: D - 0.9 }; K.spot(W / 2, D - 0.9, Math.PI, 'vendor');
    for (let x = 1.6; x < W - 1.4; x += 2.6) for (let z = 2.8; z < D - 2.8; z += 2.4) {
      if (r() < 0.2 || Math.abs(x - W / 2) < 1.3) continue;
      K.box(x, 0, z, 1.0, 0.72, 0.8, menu ? 0x8a6a42 : 0x6a4a2a, true);
      K.spot(x - 0.85, z, Math.PI / 2, 'seat');
    }
  },
  shop(K) {
    const { W, D, r } = K, goods = [0xd04a3a, 0x3a8ad0, 0xe0c040, 0x4ab05a, 0xf0f0f0];
    for (const x of [0.5, W - 0.5]) for (let z = 3; z < D - 0.6; z += 1.6) {
      K.box(x, 0, z, 0.8, 2.1, 1.5, 0x8a6a46, true);
      for (let s = 0; s < 3; s++) K.box(x + (x < 1 ? 0.12 : -0.12), 0.35 + s * 0.6, z, 0.5, 0.35, 1.3, goods[Math.floor(r() * goods.length)]);
    }
    K.box(W / 2, 0, D - 1.6, W - 3.5, 1.0, 0.7, 0x7a5a3a, true); K.till = { x: W / 2, z: D - 0.9 };
    K.spot(W / 2, D - 0.9, Math.PI, 'vendor'); K.spot(W / 2 + 1.5, D / 2, 0, 'stand');
    K.box(W / 2 - 1.8, 0, 3.2, 0.7, 0.8, 0.7, 0xc8b070); K.box(W / 2 + 1.8, 0, 3.4, 0.8, 0.6, 0.8, 0xe0d0a0);   // sacks
  },
  police(K) {
    const { W, D } = K;
    for (const x of [3, 7]) { K.box(x, 0, 4.5, 1.8, 0.78, 0.9, 0x5a4a3a, true); K.spot(x, 5.4, Math.PI, 'police'); }
    // The lock-up: bars along a cell in the corner (a prisoner inside).
    K.box(2.5, 0, D - 7.5, 5, 0.12, 0.12, 0x2a2a2a); K.solid(0, D - 7.6, 5, D - 7.4, BASE, 3);
    for (let x = 0.3; x < 5; x += 0.35) K.box(x, 0, D - 7.5, 0.05, 2.8, 0.05, 0x3a3a3a);
    K.box(2.5, 2.8, D - 7.5, 5, 0.1, 0.1, 0x2a2a2a);
    for (let z = D - 7.5; z < D - 4.2; z += 0.35) K.box(5, 0, z, 0.05, 2.8, 0.05, 0x3a3a3a);
    K.solid(4.9, D - 7.5, 5.1, D - 4.2, BASE, 3);
    K.spot(1.5, D - 6.2, Math.PI, 'prisoner');
    K.box(W - 3, 1.2, 0.2, 2.4, 1.4, 0.05, 0x3a6a3a);   // notice board
    K.spot(W / 2, D - 5, Math.PI, 'police');
    backRoom(K, 'armoury');
    if (K.F > 1) for (const x of [3, 7, 11]) K.box(x, 0, 6, 1.6, 0.78, 0.8, 0x5a4a3a, true, 1);
  },
  hospital(K) {
    const { W, D } = K;
    K.box(W / 2 - 2, 0, 3, 4, 1.05, 0.8, 0xf4f4f4, true); K.till = { x: W / 2 - 2, z: 3.7 }; K.spot(W / 2 - 2, 3.7, Math.PI, 'vendor');
    K.glow(W / 2 - 2, 2.6, 0.2, 2.4, 0.6, 0.04, 0xff4040);   // the red cross sign
    for (let i = 0; i < 4; i++) { const z = 6 + i * 2; K.box(1.4, 0, z, 2, 0.6, 1, 0xf0f0f0, true); K.box(0.45, 0.6, z, 0.1, 0.5, 1, 0x9ab0c0); if (i % 2 === 0) K.spot(1.6, z, -Math.PI / 2, 'patient'); }
    K.spot(4.2, 8, -Math.PI / 2, 'medic');
    for (let f = 1; f < K.F; f++) for (let i = 0; i < 4; i++) K.box(1.4, 0, 3 + i * 2.4, 2, 0.6, 1, 0xf0f0f0, true, f);
  },
  temple(K) {
    const { W, D } = K;
    K.box(W / 2, 0, D - 1.6, 4, 0.8, 2.2, 0xf2efe6, true);
    K.box(W / 2, 0.8, D - 1.7, 1.2, 1.6, 0.8, 0x2a2a2a); K.box(W / 2, 2.4, D - 1.7, 0.9, 0.6, 0.6, 0x2a2a2a);   // the murti
    K.glow(W / 2, 0.8, D - 1.1, 1.6, 1.6, 0.06, 0xff8a20);
    for (const x of [W / 2 - 2.6, W / 2 + 2.6]) { K.glow(x, 1.0, D - 2.4, 0.15, 0.2, 0.15, 0xffc040); K.box(x, 0, D - 2.4, 0.2, 1.0, 0.2, 0xc8a040); }
    K.box(W / 2, 3.6, D / 2, 0.3, 0.4, 0.3, 0xc8a040);   // bell
    for (let z = 3; z < D - 4; z += 1.6) K.box(W / 2, 0, z, 5, 0.02, 1.0, 0xb03a2a);
    K.till = { x: W / 2 + 1.5, z: D - 3.2 }; K.spot(W / 2 + 1.5, D - 3.2, Math.PI, 'vendor');
    for (let i = 0; i < 3; i++) K.spot(W / 2 - 1.5 + i * 1.5, 4 + i, 0, 'seat');
  },
  school(K) {
    const { W, D } = K;
    K.box(W / 2, 1, D - 0.2, 6, 1.6, 0.08, 0x1e4a2e); K.spot(W / 2 - 3.5, D - 1.4, Math.PI, 'stand');
    for (let x = 2.5; x < W - 3; x += 3) for (let z = 3; z < D - 3.5; z += 2) { K.box(x, 0, z, 1.8, 0.7, 0.6, 0x8a6a42, true); if ((x + z) % 3 < 1) K.spot(x, z - 0.6, 0, 'seat'); }
    if (K.F > 1) for (let x = 2.5; x < W - 3; x += 3) for (let z = 3; z < D - 3.5; z += 2) K.box(x, 0, z, 1.8, 0.7, 0.6, 0x8a6a42, true, 1);
  },
  cinema(K) {
    const { W, D } = K;
    K.glow(W / 2, 1.6, D - 0.25, W - 4, 4.6, 0.05, 0xdde8ff);   // the screen
    for (let z = 5; z < D - 5; z += 1.6) for (let x = 2; x < W - 2; x += 1.0) { if (Math.abs(x - W / 2) < 0.6) continue; K.box(x, 0, z, 0.8, 0.9, 0.7, 0x8a1a2a); }
    for (let z = 5; z < D - 5; z += 1.6) { K.solid(1.5, z - 0.4, W / 2 - 0.7, z + 0.4, BASE, 0.9); K.solid(W / 2 + 0.7, z - 0.4, W - 1.5, z + 0.4, BASE, 0.9); }
    K.box(3, 0, 2, 3, 1.05, 0.8, 0x4a2a3a, true); K.till = { x: 3, z: 2.7 }; K.spot(3, 2.7, Math.PI, 'vendor');
    for (let i = 0; i < 8; i++) K.spot(2 + ((i * 3.3) % (W - 4)), 5 + Math.floor(i / 2) * 3.2 - 0.5, 0, 'seat');
  },
  mall(K) {
    const { W, D, r } = K, shopC = [0xd04a7a, 0x3a8ad0, 0xe0a040, 0x4ab08a, 0x8a5ad0];
    for (let f = 0; f < K.F; f++) for (let z = 3; z < D - 2; z += 5) {
      const c = shopC[Math.floor(r() * shopC.length)];
      K.box(1.2, 0, z, 2.2, 2.8, 4, shade(c, 0.6), true, f); K.glow(2.35, 2.9, z, 0.05, 0.5, 3, c, f);
    }
    K.box(W / 2, 0, D / 2, 3, 0.5, 3, 0xd8d8e0, true); K.glow(W / 2, 0.5, D / 2, 2.6, 0.05, 2.6, 0x60c0ff);   // fountain
    K.box(W / 2 + 3, 0, 4, 3, 1.05, 0.8, 0xf0f0f0, true); K.till = { x: W / 2 + 3, z: 4.7 }; K.spot(W / 2 + 3, 4.7, Math.PI, 'vendor');
    for (let i = 0; i < 4; i++) K.spot(5 + i * 2.6, D / 2 + (i % 2 ? 3 : -3), i, 'stand');
  },
  hotel(K, royal) {
    const { W, D } = K, wood = royal ? 0xc8a040 : 0x6a3a22;
    K.box(W / 2, 0, D - 3, 5, 1.1, 0.9, wood, true); K.till = { x: W / 2, z: D - 2.3 }; K.spot(W / 2, D - 2.3, Math.PI, 'vendor');
    K.glow(W / 2, (royal ? K.h : 3.6) - 0.6, D / 2, 1.2, 0.5, 1.2, 0xffe0a0);   // chandelier
    for (const x of [2.5, W - 6]) { K.box(x, 0, 4, 2.2, 0.45, 0.9, royal ? 0x8a1a2a : 0x3a4a6a, true); K.spot(x, 4, 0, 'sit'); }
    if (royal) { for (const x of [3, W - 3]) for (const z of [3, D - 5]) K.box(x, 0, z, 0.7, K.h, 0.7, 0xf4efe6, true); K.box(W / 2, 0, D / 2, 2, 0.01, D - 4, 0x9a1a2a); }
    for (let f = 1; f < K.F; f++) for (let x = 2; x < W - 6; x += 4) { K.box(x, 0, D - 2.5, 2, 0.5, 2.2, 0xf0ece4, true, f); K.box(x + 1.7, 0, 4, 0.15, 3, 4, shade(K.wallC, 0.9), true, f); }
  },
  bank(K) {
    const { W } = K;
    K.box(W / 2 - 2, 0, 5, 9, 1.1, 0.8, 0x5a5a62, true); K.glow(W / 2 - 2, 1.1, 5, 9, 1.2, 0.04, 0x9ad0e8);
    K.till = { x: W / 2 - 4, z: 5.7 }; K.spot(W / 2 - 4, 5.7, Math.PI, 'vendor'); K.spot(W / 2, 5.7, Math.PI, 'stand');
    for (let x = 2; x < W - 4; x += 1.2) K.box(x, 0, 2.6, 0.6, 0.45, 0.6, 0x3a5a8a);
    K.spot(W - 2, 2, Math.PI * 0.75, 'guard');
    backRoom(K, 'vault');
  },
  godown(K) {
    const { W, D, r } = K;
    for (let x = 3; x < W - 2; x += 4.2) for (let z = 4; z < D - 2; z += 4.2) {
      if (r() < 0.25) continue;
      const n = 1 + Math.floor(r() * 3);
      K.box(x, 0, z, 2.4, 1.1 * n, 2.4, [0x8a6a3c, 0x7a5a32, 0x9a7a4a][n - 1], true);
    }
    K.loot.push({ type: 'cash', x: W / 2, z: D - 1.5, value: 2500 }, { type: 'smg', x: W / 2 + 2, z: D - 1.5 });
    K.spot(4, 2.5, 0, 'guard', 0, { patrol: [[4, 2.5], [4, D - 2]] }); K.spot(W - 3, 6, Math.PI, 'guard', 0, { patrol: [[W - 3, 6], [W / 2, 6]] }); K.spot(W / 2, D - 3, Math.PI, 'guard');
  },
  fish(K) {
    const { W, D } = K, fishC = [0xc0c6cc, 0xd9a3a0, 0xb8c2a8, 0xe0d3b0];
    for (let x = 2.5; x < W - 2; x += 4) for (const z of [3.5, D - 3]) {
      K.box(x, 0, z, 3, 0.9, 1.5, 0x6e6e6e, true); K.box(x, 0.9, z, 2.8, 0.06, 1.3, 0xe6f2f7);
      for (let k = 0; k < 5; k++) K.box(x - 1 + k * 0.5, 0.97, z, 0.4, 0.08, 0.16, fishC[k % 4]);
      K.spot(x, z + (z < D / 2 ? -1.1 : 1.1), z < D / 2 ? 0 : Math.PI, 'stand');
    }
    K.till = { x: 2.5, z: 2.4 }; K.spots[0].role = 'vendor';
  },
  garage(K) {
    const { W, D } = K;
    K.box(W / 2, 1.6, D / 2, 2, 0.15, 4.4, 0x3a3a3a); for (const dz of [-1.8, 1.8]) K.box(W / 2, 0, D / 2 + dz, 0.25, 1.6, 0.25, 0xd0a020, true);
    K.box(W / 2, 1.75, D / 2, 1.8, 0.7, 4, 0x2a5a9a); K.box(W / 2, 2.45, D / 2 + 0.3, 1.6, 0.5, 2, 0x2a4a7a);   // a car up on the lift
    K.box(1, 0, D / 2, 1, 0.9, 4, 0x5a5a5a, true); K.box(W - 1.2, 0, 3, 1.2, 1.2, 1.2, 0x1a1a1a, true);
    K.till = { x: 1.9, z: D / 2 }; K.spot(1.9, D / 2, Math.PI / 2, 'vendor');
  },
  fort(K) {
    const { W, D } = K;
    for (const x of [3, W - 3]) for (let z = 3; z < D - 2; z += 4) K.box(x, 0, z, 0.8, K.h, 0.8, 0xb08a5e, true);
    K.box(W / 2, 0, D - 1.5, 3, 0.5, 2, 0x8a6a42, true); K.box(W / 2, 0.5, D - 1.4, 1.2, 1.4, 0.8, 0xa01a2a);   // the old throne
    for (const x of [5, W - 5]) K.glow(x, 2.2, 0.25, 0.2, 0.4, 0.1, 0xff8a20);
    K.box(W / 2 - 3, 0, 3, 2.2, 0.8, 0.8, 0x2a2a2a);   // a cannon
    K.loot.push({ type: 'shotgun', x: W / 2 + 2, z: D - 2 }, { type: 'ammo', x: W / 2 - 2, z: D - 2 });
    K.spot(5, 5, 0, 'guard', 0, { patrol: [[5, 5], [5, D - 3]] }); K.spot(W - 5, D - 4, Math.PI, 'guard', 0, { patrol: [[W - 5, D - 4], [W - 5, 4]] });
  },
  lighthouse(K) {
    const { W, D } = K;
    K.box(1.4, 0, D - 2, 1.6, 0.75, 1, 0x6a4a2a, true); K.spot(1.4, D - 3, Math.PI, 'stand');
    K.glow(W / 2 - 1.5, 0.5, D / 2 + 2, 1.6, 1.6, 1.6, 0xfff2b0, K.F - 1);   // the great lamp
  },
  smuggler(K) {
    const { W, D, r } = K;
    for (let i = 0; i < 9; i++) { const x = 2 + r() * (W - 4), z = 4 + r() * (D - 6); K.box(x, 0, z, 1.2, 1.2, 1.2, 0x8a6a3c, true); }
    for (let i = 0; i < 5; i++) K.box(W - 1.4, 0, 3 + i * 1.1, 0.8, 1.1, 0.8, [0x2a5a2a, 0x8a2a1a, 0x1a3a6a][i % 3]);   // oil drums
    K.box(W / 2, 0, D - 2, 2.4, 0.8, 1.2, 0x5a4a32, true); K.box(W / 2, 0.8, D - 2, 1.6, 0.25, 0.8, 0x3a7a3a);   // a table of cash
    K.loot.push({ type: 'cash', x: W / 2, z: D - 3.2, value: 4000 }, { type: 'smg', x: W / 2 + 2.5, z: D - 3 });
    K.spot(3, 3, 0, 'guard', 0, { patrol: [[3, 3], [3, D - 3]] }); K.spot(W - 3, D - 3, Math.PI, 'guard', 0, { patrol: [[W - 3, D - 3], [W / 2, 3]] }); K.spot(W / 2, D - 3.5, Math.PI, 'guard');
  },
  hut(K) {
    const { W, D } = K;
    K.box(W / 2, 0, D - 1.5, 2.6, 0.04, 1.6, 0xc8a050); K.box(1, 0, 1.5, 0.6, 0.5, 0.6, 0x9a5a2a); K.glow(W - 1, 1.6, D - 1, 0.2, 0.3, 0.2, 0xffb040);
    K.box(W - 1.2, 0.3, D / 2, 0.1, 1.6, 2.4, 0x6a8a6a);   // a fishing net
    K.spot(W / 2, D - 1.6, Math.PI, 'sit');
  },
  cave(K) {
    const { W, D, r } = K;
    for (let i = 0; i < 16; i++) { const side = i % 2, z = 2 + r() * (D - 4), s = 1 + r() * 2; K.box(side ? W - s / 2 : s / 2, 0, z, s, 1 + r() * 4, s, shade(0x7a7066, 0.8 + r() * 0.4), true); }
    for (let i = 0; i < 6; i++) K.box(3 + r() * (W - 6), K.h - 1.2, 3 + r() * (D - 6), 0.4, 1.2, 0.4, 0x3a3632);
    K.glow(W / 2, 0.02, D / 2, 4, 0.02, 3, 0x2a6a8a); K.box(W / 2, 0, D - 2, 1.2, 0.8, 0.8, 0xc8a020, true);   // a pool and an old chest
    for (const z of [5, D - 5]) K.glow(1.2, 2, z, 0.15, 0.3, 0.15, 0xff8a20);
    K.loot.push({ type: 'cash', x: W / 2, z: D - 3.2, value: 5000, once: true });
  },
};
const SET_OF = { home: 'home', chai: 'cafe', dhaba: 'cafe', shop: 'shop', kirana: 'shop', police: 'police', hospital: 'hospital', temple: 'temple', school: 'school',
  cinema: 'cinema', mall: 'mall', hotel: 'hotel', palace: 'hotel', bank: 'bank', godown: 'godown', fish: 'fish', garage: 'garage', fort: 'fort',
  lighthouse: 'lighthouse', smuggler: 'smuggler', hut: 'hut', cave: 'cave' };

export class Rooms {
  constructor(game) {
    this.game = game; this.W = game.world; this.inside = null; this.near = null; this.nearT = 0; this.told = null;
    this.unlocked = new Set(); this.taken = new Set(); this.enterT = -99; this.copsT = 0;
    this.doors = this.collect();
    this.W.pocketAt = (x, z) => (this.inside && x > OX - 8 && x < OX + this.inside.K.W + 8 && z > OZ - 8 && z < OZ + this.inside.K.D + 8 ? BASE : null);
    this.buildMarkers();
  }

  // ---------- Where the doors are ----------
  collect() {
    const g = this.game, W = this.W, out = [];
    const add = (o) => { if (!TYPES[o.type]) return; o.id = out.length; o.name = o.name || `${o.place ? o.place + ' ' : ''}${TYPES[o.type].n}`; out.push(o); };
    const fromDoor = (D, type, place, y = 0) => { D.pocket = true; add({ x: D.x, z: D.z, y, nx: D.nx, nz: D.nz, type, place, roof: D.solid, leaf: false }); };
    // Navapur: some towers become the big public buildings, a few shop doors are homes (the rest stay walk-in shops).
    const nav = W.doors.filter((D) => D.x > NAVAPUR.x0 && D.x < NAVAPUR.x1 && D.z > NAVAPUR.z0 && D.z < NAVAPUR.z1);
    const towers = nav.filter((D) => D.kind === 'tower'), shops = nav.filter((D) => D.kind === 'shop');
    const bigN = ['police', 'hospital', 'bank', 'mall', 'cinema', 'hotel', 'school'];
    bigN.forEach((t, i) => { const D = towers[Math.floor((i + 0.5) * towers.length / bigN.length)]; if (D && !D.pocket) fromDoor(D, t, 'NAVAPUR'); });
    for (let i = 7; i < shops.length; i += 23) fromDoor(shops[i], i % 2 ? 'home' : 'kirana', 'NAVAPUR');
    // Sagarpet (built at sea level: its street doors are in world.doors too).
    const S = TOWNS.sagarpet, sx0 = S.xs[0] - 8, sx1 = S.xs[S.xs.length - 1] + 8, sz0 = S.zs[0] - 8, sz1 = S.zs[S.zs.length - 1] + 8;
    const sag = W.doors.filter((D) => D.x > sx0 && D.x < sx1 && D.z > sz0 && D.z < sz1);
    const typesS = ['police', 'hospital', 'bank', 'hotel', 'school', 'home', 'dhaba', 'home', 'chai', 'home'];
    typesS.forEach((t, i) => { const D = sag[Math.floor((i + 0.5) * sag.length / typesS.length)]; if (D && !D.pocket) fromDoor(D, t, 'SAGARPET'); });
    // Rajgarh (up on the plateau): every street door opens into a building of its own.
    const typesR = ['home', 'kirana', 'police', 'chai', 'hospital', 'home', 'temple', 'dhaba', 'bank', 'school', 'home', 'hotel', 'shop', 'garage', 'cinema', 'home'];
    (W.townDoors || []).forEach((D, i) => add({ x: D.x, z: D.z, y: D.y, nx: D.nx, nz: D.nz, type: typesR[i % typesR.length], place: 'RAJGARH', roof: D.solid, leaf: true }));
    // Landmarks.
    const gy = (x, z) => W.groundAt(x, z);
    const L = PLACES.lighthouse, F = PLACES.fort;
    add({ x: L.x + 3.15, z: L.z, y: gy(L.x + 4, L.z), nx: 1, nz: 0, type: 'lighthouse', name: 'SAGARPET LIGHTHOUSE', leaf: true, roofAt: { x: L.x, z: L.z, at: { x: L.x + 2.4, z: L.z } } });
    add({ x: -1112.2, z: -100, y: gy(-1114, -100), nx: -1, nz: 0, type: 'godown', name: 'SAGARPET PORT GODOWN', lock: 'godown', leaf: true });
    add({ x: -1053.2, z: -97, y: gy(-1055, -97), nx: -1, nz: 0, type: 'fish', name: 'SAGARPET FISH MARKET HALL', leaf: true });
    add({ x: F.x + 12, z: F.z - 1.6, y: F.y, nx: 0, nz: -1, type: 'fort', name: 'RAJGARH FORT DURBAR HALL', leaf: true, roofAt: { x: F.x + 12, z: F.z + 4 } });
    const pd = g.regions && g.regions.palaceDoor;
    add({ x: pd ? pd.x - 1.5 : -346.1, z: pd ? pd.z : 1360, y: pd ? pd.y : 47, nx: 1, nz: 0, type: 'palace', name: 'LAKE PALACE HOTEL', leaf: true, roofAt: { x: -372, z: 1360 } });
    add({ x: -288.9, z: -1023, y: 3, nx: 1, nz: 0, type: 'smuggler', name: 'SMUGGLER SHED', leaf: true });
    add({ x: -262.1, z: -1021, y: 3, nx: -1, nz: 0, type: 'smuggler', name: 'SMUGGLER STASH', lock: 'smuggler', leaf: true });
    for (const x of [-464, -428, -378]) add({ x, z: -787.9, y: gy(x, -786.6), nx: 0, nz: 1, type: 'hut', name: 'BEACH HUT', leaf: false });
    const cx = PLACES.waterfall.x - 0.83 * 10 - 0.56 * 5, cz = PLACES.waterfall.z - 0.56 * 10 + 0.83 * 5;
    add({ x: cx, z: cz, y: gy(cx + 0.83 * 2, cz + 0.56 * 2), nx: 0.83, nz: 0.56, type: 'cave', name: 'WATERFALL CAVE', leaf: false });
    add({ x: -56.9, z: 468, y: gy(-55, 468), nx: 1, nz: 0, type: 'garage', name: 'NAVA FUELS GARAGE', leaf: true });
    for (const T of (g.regions && g.regions.templeSpots) || []) add({ x: T.x, z: T.z, y: gy(T.x, T.z - 1), nx: 0, nz: -1, type: 'temple', name: 'SHRI GANESH MANDIR', leaf: false });
    for (const E of out) E.ry = W.groundAt(E.x + E.nx * 1.3, E.z + E.nz * 1.3);   // the ring sits on the pavement / ground in front
    return out;
  }

  // The glowing rings (all doors: one draw call) and wooden doors where the wall has none (one more).
  buildMarkers() {
    const g = this.game, n = this.doors.length, leaves = this.doors.filter((d) => d.leaf);
    this.rings = new THREE.InstancedMesh(ringGeo, ringMat, Math.max(1, n));
    this.leaves = new THREE.InstancedMesh(leafGeo, vertexColorMaterial, Math.max(1, leaves.length));
    this.doors.forEach((E, i) => {
      _m.compose(_v.set(E.x + E.nx * 1.3, E.ry + 0.05, E.z + E.nz * 1.3), _q.identity(), _s.set(1, 1, 1));
      this.rings.setMatrixAt(i, _m);
    });
    leaves.forEach((E, i) => {
      _q.setFromAxisAngle(_up, Math.atan2(E.nx, E.nz));
      _m.compose(_v.set(E.x + E.nx * 0.04, (E.y || 0) + 0.02, E.z + E.nz * 0.04), _q, _s.set(1, 1, 1));
      this.leaves.setMatrixAt(i, _m);
    });
    this.rings.count = n; this.leaves.count = leaves.length;
    for (const m of [this.rings, this.leaves]) { m.frustumCulled = false; m.instanceMatrix.needsUpdate = true; g.scene.add(m); }
  }

  // ---------- Every frame ----------
  update(dt) {
    const g = this.game, P = g.player;
    ringMat.opacity = 0.55 + 0.3 * Math.sin(g.time * 3.2);
    this.near = null;
    if (g.mode !== 'play' || P.dead || P.inCar) return;
    if (this.inside) {
      if (P.x < OX - 30 || P.z < OZ - 30) { this.clear(); return; }   // (moved out some other way: a mission, a respawn)
      this.updateInside(dt); return;
    }
    let best = null, bd = NEAR;
    for (const E of this.doors) {
      const dx = P.x - (E.x + E.nx * 1.3), dz = P.z - (E.z + E.nz * 1.3);
      if (Math.abs(dx) > bd || Math.abs(dz) > bd || Math.abs(P.y - E.ry) > 2.5) continue;
      const d = Math.hypot(dx, dz);
      if (d < bd) { bd = d; best = E; }
    }
    if (best) {
      this.near = { kind: 'door', E: best };
      if (this.told !== best) { this.told = best; g.hud.toast(fmt(best.lock && !this.isOpen(best) ? '{name} (LOCKED) - tap ENTER' : '{name} - tap ENTER', { name: best.name }), 2.2); }
    } else this.told = null;
  }

  updateInside(dt) {
    const g = this.game, P = g.player, I = this.inside, D = g.dispatch;
    for (const M of I.K.marks) {
      if (M.done || Math.abs(P.y - M.y) > 1.6) continue;
      if (Math.hypot(P.x - M.x, P.z - M.z) < 1.5) { this.near = { kind: M.kind, M }; break; }
    }
    if (this.near && this.told !== this.near.M) {
      this.told = this.near.M;
      g.hud.toast(this.near.kind === 'exit' ? 'ENTER - go out' : this.near.kind === 'roof' ? 'ENTER - out onto the roof' : fmt('{key} needed (or a crowbar) - ENTER', { key: KEYS[I.K.inner.kind] }), 1.8);
    } else if (!this.near) this.told = null;
    // Police: a wanted man in the police station is arrested; others follow him inside after a while.
    if (D.stars > 0) {
      for (const o of I.cops) if (!o.dead && !o.engaged) o.engaged = true;
      this.copsT += dt;
      if (this.copsT > (I.T.who === 'police' ? 4 : 18) && I.called < 3 && D.stars >= 1) {
        this.copsT = 0; I.called++;
        const o = g.spawnOfficer(OX + I.K.W / 2 + (Math.random() - 0.5), OZ + 1.6, 0, null, {});
        o.engaged = true; I.npcs.push(o); I.cops.push(o);
        if (I.called === 1) g.hud.toast('POLICE! They followed you inside!', 2.2);
        g.refreshLists();
      }
    } else this.copsT = 0;
  }

  isOpen(E) { return !E.lock || this.unlocked.has(E.id); }
  hasKey(k) { return !!(this.game.save.keys || []).includes(k); }

  // ENTER pressed (on foot): go in / out / up on the roof / open a locked room. True when it was for us.
  tryEnter() {
    const g = this.game, P = g.player, N = this.near;
    if (!N || P.inCar || P.dead) return false;
    if (N.kind === 'exit') { this.leave(false); return true; }
    if (N.kind === 'roof') { this.leave(true); return true; }
    if (N.kind === 'inner') { this.openInner(); return true; }
    const E = N.E;
    if (g.mission && g.officers.some((o) => !o.dead && (o.gang || o.forceHostile) && Math.hypot(o.x - P.x, o.z - P.z) < 45)) { g.hud.toast('Not now - enemies are right behind you!', 1.8); return true; }
    if (!this.isOpen(E)) {
      if (this.hasKey(E.lock)) { this.unlocked.add(E.id); g.hud.popup(`${KEYS[E.lock]} - UNLOCKED`, 'bonus'); g.audio.click(); }
      else if (g.save.crowbar) { this.unlocked.add(E.id); g.hud.popup('CROWBAR - DOOR FORCED OPEN', 'bonus'); g.audio.thump(0.5, 90, 0.2); g.noise(P.x, P.z, 30); }
      else { g.hud.toast(fmt('LOCKED. You need the {key} (pickpocket people) or a CROWBAR (garages sell them).', { key: KEYS[E.lock] }), 3.2); return true; }
    }
    this.enter(E);
    return true;
  }

  // ---------- In and out ----------
  enter(E) {
    const g = this.game, P = g.player, T = TYPES[E.type];
    if (this.inside) this.clear();
    const K = new Kit(T, 1000 + E.id * 7.31);
    shell(K);
    (SETS[SET_OF[E.type]] || (() => {}))(K, E.type === 'dhaba' || E.type === 'palace');
    const meshes = [];
    for (const [ps, mat] of [[K.parts, roomMat], [K.glows, vertexColorGlow]]) {
      if (!ps.length) continue;
      const m = new THREE.Mesh(mat === roomMat ? baked(ps) : mergeParts(ps), mat); m.matrixAutoUpdate = false; m.frustumCulled = false;
      g.scene.add(m); meshes.push(m);
    }
    let innerMesh = null;
    if (K.inner) { innerMesh = new THREE.Mesh(baked(K.inner.parts), roomMat); innerMesh.matrixAutoUpdate = false; g.scene.add(innerMesh); meshes.push(innerMesh); }
    const I = this.inside = { E, T, K, meshes, innerMesh, solids: [], plats: [], ceils: K.ceils, npcs: [], cops: [], called: 0, from: { x: P.x, z: P.z, yaw: P.yaw } };
    for (const s of K.solids) I.solids.push(this.W.addTempSolid(s.x0, s.z0, s.x1, s.z1, s.h, { y0: s.y0 }));
    if (K.inner) I.innerSolid = I.solids[I.solids.length - 1 - (K.solids.length - 1 - K.solids.findIndex((s) => s.x0 === K.inner.solid.x0 && s.z0 === K.inner.solid.z0))];
    for (const p of K.plats) I.plats.push(g.platforms.add({ ...p, keep: true, tag: 'room' }));
    this.W.ceilings.push(...K.ceils);
    // Move him in (no fade needed: the room is all around him at once).
    this.move(OX + K.W / 2, OZ + 1.7, 0, BASE);
    this.people(I);
    this.loot(I);
    g.indoors = true; this.enterT = g.time; this.copsT = 0; this.told = I.K.marks[0];
    g.hud.toast(T.buy ? fmt('{name} - {item} at the counter', { name: E.name, item: T.buy.label }) : E.name, 2.6);
    if (T.hi && !g.dispatch.stars) {
      const o = I.npcs.find((q) => q.vendor) || I.npcs.find((q) => !q.dead && q.rig && !q.gang);
      if (o && g.interact) g.interiors.later(0.6, () => { if (this.inside === I && !o.dead && !o.removed) g.interact.speak(o, T.hi, 'happy'); });
    }
    if (E.type === 'police' && g.dispatch.stars) g.hud.showBig('WANTED MAN IN THE STATION!', '#ff4438', 1.6);
    g.emit && g.emit('enterBuilding', E);
  }

  leave(roof) {
    const g = this.game, I = this.inside;
    if (!I) return;
    const E = I.E;
    this.clear();
    const R = roof && this.roofOf(E);
    if (R) {
      g.platforms.add({ x: R.x, z: R.z, w: Math.max(2, R.w - 0.4), d: Math.max(2, R.d - 0.4), top: R.top, thick: 1.5, solid: false, tag: 'roof', free: true });
      this.move(R.at.x, R.at.z, Math.atan2(E.nx, E.nz), R.top);
      g.hud.toast('On the roof - jump across, or climb down', 2);
    } else {
      this.move(E.x + E.nx * 1.6, E.z + E.nz * 1.6, Math.atan2(E.nx, E.nz), null);
    }
  }

  // The real roof of the building outside (its box in the world): where the ROOF door lets him out.
  roofOf(E) {
    const P = this.game.player, A = E.roofAt, b = E.roof || (A && P.buildingAt(A.x, A.z));
    if (!b) return null;
    const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
    return { x, z, w: b.x1 - b.x0, d: b.z1 - b.z0, top: P.roofTop(b), at: (A && A.at) || { x, z } };
  }

  // Take the inside away (leaving, a new game, a mission reset).
  clear() {
    const g = this.game, I = this.inside;
    if (!I) return;
    for (const m of I.meshes) { g.scene.remove(m); m.geometry.dispose(); }
    for (const s of I.solids) this.W.removeTempSolid(s);
    for (const p of I.plats) g.platforms.remove(p);
    this.W.ceilings = this.W.ceilings.filter((c) => !I.ceils.includes(c));
    for (const p of I.npcs) { try { if (!p.removed && p.remove) p.remove(); } catch (e) { /* fine */ } }
    if (I.it) I.it.D.openIt = null;
    const x0 = OX - 8, x1 = OX + I.K.W + 8, z0 = OZ - 8, z1 = OZ + I.K.D + 8;
    for (const k of [...g.pickups.list]) if (k.x > x0 && k.x < x1 && k.z > z0 && k.z < z1) g.pickups.take(k);
    this.inside = null; this.near = null; g.indoors = false;
    g.refreshLists();
  }
  reset() { this.clear(); this.unlocked.clear(); }

  move(x, z, yaw, y) {
    const g = this.game, P = g.player;
    P.x = x; P.z = z; P.yaw = yaw; P.vx = P.vz = 0; P.vy = 0; P.speed = 0; P.plat = null; P.climbWall = null; P.leapTo = null;
    P.y = y ?? g.world.groundAt(x, z);
    if (P.mesh) P.mesh.position.set(P.x, P.y, P.z);
    if (g.camera3p) { g.camera3p.yaw = yaw; g.camera3p.pitch = 0.18; g.camera3p.pivot = null; g.camera3p.dist = 1.5; }
  }

  // ---------- People inside ----------
  people(I) {
    const g = this.game, T = I.T, K = I.K;
    const it = { D: { id: 'room' + I.E.id, openIt: true }, S: { name: I.E.name, kind: I.E.type, buy: T.buy, hi: T.hi, cash: T.cash || [500, 1500] }, npcs: I.npcs,
      B: { till: K.till && { u: K.till.x, v: K.till.z + 1 }, owner: K.till && { u: K.till.x, v: K.till.z + 1 }, wx: (u) => OX + u, wz: (u, v) => OZ + v } };
    I.it = it;
    let vendor = false;
    for (const s of K.spots) {
      if (s.fl) continue;
      if (s.role === 'police' || (s.role === 'guard' && (T.who === 'bank' || T.who === 'palace'))) {
        const o = g.spawnOfficer(s.x, s.z, s.yaw, null, { post: true, anchor: true });
        I.npcs.push(o); I.cops.push(o); continue;
      }
      if (s.role === 'guard') {
        const o = g.spawnOfficer(s.x, s.z, s.yaw, null, { gang: true, weapon: Math.random() < 0.5 ? 'smg' : 'pistol', patrol: s.patrol ? s.patrol.map(([x, z]) => [OX + x, OZ + z]) : [[s.x, s.z]], group: 'room' + I.E.id });
        I.npcs.push(o); continue;
      }
      const sit = s.role === 'sit' || s.role === 'seat' || s.role === 'patient' || s.role === 'prisoner';
      const p = new AmbientPerson(g, s.x, s.z, s.yaw, { gesture: sit ? 'sit' : s.role === 'vendor' ? 'look' : 'wait' });
      p.home = null;
      if (sit) { p.rig.setGesture('sit'); p.seated = true; }
      if (s.role === 'vendor' && !vendor && (T.buy || T.cash)) { vendor = true; p.vendor = 'shop'; p.shop = it.S; p.interior = it; p.calm = false; }
      g.ambient.push(p); I.npcs.push(p);
    }
    g.refreshLists();
  }

  loot(I) {
    const g = this.game;
    for (const L of I.K.loot) {
      if (L.vault || L.armoury) continue;   // behind the locked door
      const key = I.E.id + ':' + L.type;
      if (L.once && this.taken.has(key)) continue;
      if (L.type === 'cash') { g.pickups.spawn('cash', OX + L.x, OZ + L.z, { value: L.value }); this.taken.add(key); }
      else g.pickups.spawn(L.type, OX + L.x, OZ + L.z);
    }
  }

  // The bank vault / the armoury: a key or the crowbar.
  openInner() {
    const g = this.game, I = this.inside, K = I.K, kind = K.inner.kind;
    if (!this.hasKey(kind) && !g.save.crowbar) { g.hud.toast(fmt('LOCKED. You need the {key} (pickpocket people) or a CROWBAR (garages sell them).', { key: KEYS[kind] }), 3); return; }
    const M = K.marks.find((m) => m.kind === 'inner'); M.done = true;
    if (I.innerMesh) I.innerMesh.visible = false;
    if (I.innerSolid) I.innerSolid.off = true;
    g.audio.thump(0.5, 70, 0.25);
    for (const L of K.loot) {
      if (!L.vault && !L.armoury) continue;
      if (L.vault) {
        const cash = 15000 + Math.floor(Math.random() * 20) * 500;
        for (let i = 0; i < 3; i++) g.pickups.spawn('cash', OX + L.x + i * 1.5, OZ + L.z, { value: Math.round(cash / 3) });
        g.hud.showBig('VAULT OPEN!', '#ffc531', 1.6);
        g.dispatch.setStars(Math.max(3, g.dispatch.stars), g.player.x, g.player.z);
        g.hud.toast('The vault alarm is ringing - grab the cash and run!', 2.6);
      } else g.pickups.spawn(L.type, OX + L.x, OZ + L.z);
    }
    if (kind === 'armoury') { g.hud.showBig('ARMOURY OPEN!', '#ffc531', 1.4); if (I.T.who === 'police') g.dispatch.setStars(Math.max(2, g.dispatch.stars), g.player.x, g.player.z); }
  }

  // Pickpocketing: sometimes there is a key in the wallet.
  pickKey() {
    const g = this.game, have = g.save.keys || (g.save.keys = []);
    if (Math.random() > 0.3) return;
    const left = Object.keys(KEYS).filter((k) => !have.includes(k));
    if (!left.length) return;
    const k = left[Math.floor(Math.random() * left.length)];
    have.push(k);
    g.hud.popup(`+ ${KEYS[k]}`, 'combo');
    g.hud.toast(fmt('A key in the wallet: the {key}!', { key: KEYS[k] }), 2.4);
  }

  // The big map: every door (big public buildings always, the rest when zoomed in).
  mapIcons(icon, sc) {
    for (const E of this.doors) {
      const big = ['police', 'hospital', 'bank', 'mall', 'cinema', 'hotel', 'palace', 'fort', 'lighthouse', 'godown', 'smuggler', 'cave', 'temple'].includes(E.type);
      if (!big && sc < 0.9) continue;
      const [bg, glyph] = ICON[E.type] || ['#666', '?'];
      icon(E.x, E.z, bg, glyph, big ? 7 : 5);
    }
  }
}

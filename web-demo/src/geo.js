// v12 WORLD MAP DATA - where everything is (all fictional places).
// Directions in this world: +z = NORTH, -z = SOUTH (the sea), +x = WEST, -x = EAST.
//
//            RAJGARH (hill city on a plateau, 46 m) - old fort (west), lake + dam (east), airstrip (north)
//                 |  ghat road with hairpin bends           \  highway over the dam, down to Sagarpet
//            toll plaza, dhaba, petrol pump, villages, fields \
//   NAVAPUR (the old city, missions) ==== SEA BRIDGE over the creek ==== SAGARPET (port, harbour, lighthouse)
//            (the sea)                 KAALA DWEEP island (jungle, waterfall, smuggler base, airstrip)
// The railway runs Sagarpet -> Navapur North -> Rajgarh (level crossings on two highways).

export const SEA = -0.55;          // sea level (same as world.js SEA_LEVEL)
export const LAKE = { x: -590, z: 1350, rx: 170, rz: 205, level: 41 };   // the lake behind the dam
export const BOUNDS = { x0: -1500, x1: 760, z0: -1380, z1: 1760 };      // the edge of the world
export const NAVAPUR = { x0: -248.5, x1: 248.5, z0: -272, z1: 248.5 };   // the old city (missions) - built by world.js
export const ISLAND = { x: -420, z: -1000, r: 245 };

// Towns built like Navapur (blocks with shops and flats) - road lines from east to west / south to north.
export const TOWNS = {
  sagarpet: { name: 'SAGARPET', xs: [-1240, -1160, -1080, -1000], zs: [-40, 40, 120, 200], y: 0,
    types: [['market', 'old', 'market'], ['old', 'park', 'old'], ['ware', 'old', 'temple']] },
  rajgarh: { name: 'RAJGARH', xs: [-40, 40, 120, 200], zs: [1250, 1330, 1410, 1490], y: 46,
    types: [['old', 'market', 'old'], ['temple', 'park', 'market'], ['old', 'old', 'old']] },
};

// Roads: control points [x, z, height?] (no height = follow the land). bridge: [from, to] point indexes on a deck.
// w = width (highways 10 m = one lane each way, driving on the LEFT; village roads 6 m).
export const ROADS = [
  { id: 'A', name: 'NH-48 Rajgarh Highway', w: 10, fast: 1.7, pts: [
    [0, 229.5, 0.0], [0, 262, 0.1], [0, 330, 1.0], [0, 420], [0, 520], [0, 620], [0, 720], [0, 800],
    [8, 840], [60, 868], [122, 892], [142, 910], [138, 928], [115, 940],
    [40, 965], [-30, 990], [-55, 1005], [-58, 1022], [-40, 1035],
    [40, 1062], [110, 1090], [128, 1106], [124, 1122], [100, 1134],
    [60, 1150], [42, 1176, 46], [40, 1212, 46], [40, 1250, 46]], climb: [7, 25] },
  { id: 'B', name: 'Sea Link Road', w: 10, fast: 1.7, pts: [
    [-229.5, 0, 0.0], [-262, 0, 0.1], [-330, 0, 1.0], [-450, 0, 9], [-670, 0, 9], [-790, 0, 1.2],
    [-860, 8], [-930, 32], [-1000, 40, 0.05]], bridge: [3, 4] },
  { id: 'C', name: 'Dam Ghat Road', w: 9, fast: 1.5, pts: [
    [-40, 1330, 46], [-120, 1318, 46.4], [-230, 1290, 46.4], [-340, 1240, 46.4], [-430, 1190, 46.2], [-480, 1162, 46],
    [-512, 1151, 46], [-668, 1151, 46], [-700, 1146, 46], [-750, 1118], [-800, 1075], [-850, 1010], [-890, 940],
    [-925, 860], [-950, 760], [-965, 650], [-975, 520], [-990, 400], [-1000, 300], [-1000, 262, 0.8], [-1000, 200, 0.05]],
    bridge: [6, 7], descend: [8, 15] },
  { id: 'K', name: 'Kesarpur Road', w: 6, dirt: true, pts: [[5, 560], [80, 562], [180, 572], [290, 560]] },
  { id: 'D', name: 'Dhanpur Road', w: 6, dirt: true, pts: [[-5, 650], [-90, 655], [-200, 672], [-300, 690]] },
  { id: 'F', name: 'Fort Road', w: 7, pts: [[204.5, 1410, 46], [300, 1382, 52], [350, 1362, 57], [368, 1380, 61],
    [332, 1400, 66], [345, 1420, 70], [376, 1420, 76], [386, 1420, 76]] },
  { id: 'V', name: 'Bhilwara Road', w: 6, dirt: true, pts: [[204.5, 1250, 46], [300, 1236], [430, 1214], [540, 1200]] },
  { id: 'R', name: 'Airport Road', w: 7, pts: [[120, 1494.5, 46], [120, 1540], [119, 1590], [118, 1622, 48]] },
  { id: 'I', name: 'Island Track', w: 6, dirt: true, island: true, pts: [[-420, -772, 1.3], [-405, -830], [-345, -880],
    [-292, -940], [-272, -1000], [-284, -1062], [-300, -1100, 2.6]] },
];

// Railway: [x, z, height?]. bridge: [from, to]. Stations: where the train stops (s = point index).
export const RAIL = { pts: [
  [-1225, 250, 0.9], [-1080, 250, 0.9], [-1000, 262, 0.8], [-900, 300], [-780, 360, 1.2], [-615, 400, 7], [-445, 400, 7],
  [-330, 394, 1.2], [-200, 360], [-60, 334], [0, 330, 1.0], [60, 330, 1.0], [170, 330, 1.0], [235, 360], [262, 430],
  [265, 560], [265, 1150, 45.5], [265, 1260, 46.2], [265, 1372, 46.2]], bridge: [5, 6], climb: [15, 16],
  stations: [{ name: 'Sagarpet Junction', a: 0, b: 1 }, { name: 'Navapur North', a: 11, b: 12 }, { name: 'Rajgarh', a: 17, b: 18 }] };
export const CROSSINGS = [{ x: 0, z: 330, road: 'A' }, { x: -1000, z: 262, road: 'C' }];   // level crossings (gates)

// Flat ground for places (h: height, null = the land's own height at the centre). Rects [x0, z0, x1, z1].
// g: what the ground looks like there (1 concrete, 2 bare earth, 3 sand).
export const PADS = [
  { r: [-1252, -52, -988, 212], h: 0, blend: 14, g: 1 },                // Sagarpet town
  { r: [-1252, -152, -1062, -52], h: 0.15, blend: 5, g: 1 },
  { c: [-1352, -152, 14], h: null, blend: 10, g: 2 },              // lighthouse             // Sagarpet port (quay)
  { r: [-1062, -138, -955, -52], h: 0.15, blend: 6, g: 1 },              // fishing harbour
  { r: [-1235, 232, -1060, 268], h: 0.9, blend: 10, g: 1 },              // Sagarpet station
  { r: [-52, 1238, 212, 1502], h: 46, blend: 26, g: 1 },                 // Rajgarh town
  { r: [-90, 1622, 370, 1662], h: 48, blend: 24, g: 2 },                 // Rajgarh airstrip
  { r: [250, 1255, 282, 1385], h: 46.2, blend: 14, g: 1 },               // Rajgarh station
  { r: [-410, 1300, -300, 1420], h: 47, blend: 16 },               // Lake Palace hotel
  { c: [420, 1420, 50], h: 76, blend: 26, g: 2 },                        // the old fort on its hill
  { r: [-615, -1114, -255, -1086], h: 2.6, blend: 16, g: 2 },            // island airstrip
  { r: [-305, -1045, -228, -962], h: 3.0, blend: 12, g: 2 },             // smuggler base
  { r: [-470, -800, -360, -768], h: 1.4, blend: 10, g: 3 },              // beach huts
  { r: [-72, 455, -12, 505], h: null, blend: 10, g: 1 },                 // petrol pump
  { r: [12, 572, 60, 610], h: null, blend: 10, g: 2 },                   // dhaba
  { r: [-26, 698, 26, 742], h: null, blend: 12, g: 1 },                  // toll plaza
  { r: [30, 336, 180, 352], h: 1.0, blend: 8, g: 1 },                    // Navapur North station
  { c: [70, 286, 16], h: null, blend: 10, g: 1 },                        // Navapur helipad
  { r: [140, 262, 232, 316], h: null, blend: 10, g: 2 },                 // v12: the mela ground
  { c: [-1272, 20, 16], h: 0, blend: 8, g: 1 },                          // Sagarpet helipad
  { c: [-340, 1452, 15], h: 47, blend: 10, g: 1 },                       // palace helipad
  { c: [-330, -1064, 14], h: 3.0, blend: 8, g: 1 },                      // island helipad
  { r: [-575, -1082, -525, -1058], h: 2.6, blend: 10, g: 1 },            // island hangar
  { r: [290, 1596, 345, 1622], h: 48, blend: 12, g: 1 },                 // Rajgarh hangar
  { c: [-386, -893, 13], h: 2.4, blend: 9 },                       // waterfall pool
  { c: [330, 560, 55], h: null, blend: 30, g: 2 },                       // Kesarpur village
  { c: [-330, 690, 50], h: null, blend: 30, g: 2 },                      // Dhanpur village
  { c: [560, 1200, 50], h: null, blend: 30, g: 2 },                      // Bhilwara village
  { c: [-300, 1610, 45], h: null, blend: 25, g: 2 },                     // Jheelpur village (by the lake)
];

// Places shown on the map and used by activities (helipads, airstrips, safehouses...).
export const PLACES = {
  helipads: [{ x: 70, z: 286, name: 'Navapur Heliport' }, { x: -1272, z: 20, name: 'Sagarpet Helipad' },
    { x: -340, z: 1452, name: 'Lake Palace Helipad' }, { x: -330, z: -1064, name: 'Kaala Dweep Helipad' }],
  airstrips: [{ x0: -600, x1: -270, z: -1100, h: 2.6, name: 'Kaala Dweep Airstrip' }, { x0: -70, x1: 350, z: 1642, h: 48, name: 'Rajgarh Airstrip' }],
  lighthouse: { x: -1352, z: -152 },
  dam: { x0: -662, x1: -516, z: 1150, top: 46 },
  waterfall: { x: -386, z: -893, top: 17, pool: 3.0 },
  fort: { x: 420, z: 1420, y: 76 },
  // v12 safehouses: buy one, then rest there (game saved, full health) and fast travel to it from the big map.
  // (x, z) = the middle of the house, door on the side that faces `face` (s = south / n = north).
  safehouses: [{ id: 'navapur', name: 'NAVAPUR', x: -120, z: 266, face: 's', price: 0 },
    { id: 'sagarpet', name: 'SAGARPET', x: -1203, z: 218, face: 's', price: 8000 },
    { id: 'rajgarh', name: 'RAJGARH', x: 104, z: 1519, face: 's', price: 12000 },
    { id: 'island', name: 'KAALA DWEEP', x: -405, z: -784, face: 'n', price: 20000 }],
  jetties: [{ x: -1150, z: -150, len: 40, name: 'Sagarpet Ferry Pier' }, { x: -420, z: -768, len: 34, name: 'Kaala Dweep Jetty' }, { x: 112, z: -244, len: 40, name: 'Navapur Beach Jetty' }],
};

export const LABELS = [
  ['NAVAPUR', 0, 60, 'city'], ['SAGARPET', -1120, 80, 'city'], ['RAJGARH', 80, 1370, 'city'], ['KAALA DWEEP', -420, -1000, 'city'],
  ['Sea Bridge', -560, 22, 'place'], ['Toll Plaza', 0, 735, 'place'], ['Dhaba', 36, 600, 'place'], ['Petrol Pump', -40, 470, 'place'],
  ['Old Fort', 420, 1445, 'place'], ['Lake Palace', -355, 1385, 'place'], ['Dam', -590, 1135, 'place'], ['Rajgarh Lake', -590, 1360, 'place'],
  ['Lighthouse', -1352, -170, 'place'], ['Port', -1160, -120, 'place'], ['Fish Market', -1010, -88, 'place'],
  ['Waterfall', -398, -890, 'place'], ['Smuggler Base', -268, -1010, 'place'], ['Airstrip', -440, -1120, 'place'], ['Airstrip', 140, 1665, 'place'],
  ['Kesarpur', 330, 590, 'village'], ['Dhanpur', -330, 720, 'village'], ['Bhilwara', 560, 1230, 'village'], ['Jheelpur', -300, 1640, 'village'],
  ['Navapur North Stn', 105, 356, 'place'], ['Ghat Road', -60, 980, 'place'], ['Mela Ground', 186, 296, 'place'],
];

// ---------- helpers ----------
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const inRect = (x, z, R, m = 0) => x >= R.x0 - m && x <= R.x1 + m && z >= R.z0 - m && z <= R.z1 + m;
export const inNavapur = (x, z) => x >= NAVAPUR.x0 && x <= NAVAPUR.x1 && z >= NAVAPUR.z0 && z <= NAVAPUR.z1;

// Smooth curve through control points (Catmull-Rom), a point every `step` metres. Keeps the given heights
// (fixed[i] = true where a height was given) - the rest is filled in later from the land.
export function spline(pts, step = 4) {
  const out = [];
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), z: f(p0[1], p1[1], p2[1], p3[1]), seg: i, t });
    }
  }
  const L = pts[pts.length - 1];
  out.push({ x: L[0], z: L[1], seg: pts.length - 2, t: 1 });
  let s = 0;
  for (let i = 0; i < out.length; i++) { if (i) s += Math.hypot(out[i].x - out[i - 1].x, out[i].z - out[i - 1].z); out[i].s = s; }
  return out;
}

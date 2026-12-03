// v12 Phase 5: small helpers shared by the free-world activities (side.js and its parts).
import { NAVAPUR, TOWNS } from './geo.js';
import { LINES, HALF_ROAD } from './world.js';

export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const rand = (a, b) => a + Math.random() * (b - a);
export const pickOne = (a) => a[Math.floor(Math.random() * a.length)];

// Which city is (x, z) in? (with a margin round each)
export function cityOf(x, z, m = 30) {
  if (x > NAVAPUR.x0 - m && x < NAVAPUR.x1 + m && z > NAVAPUR.z0 - m && z < NAVAPUR.z1 + m) return 'navapur';
  for (const [id, T] of Object.entries(TOWNS)) {
    if (x > T.xs[0] - m && x < T.xs[T.xs.length - 1] + m && z > T.zs[0] - m && z < T.zs[T.zs.length - 1] + m) return id;
  }
  return null;
}

export const CENTRES = { navapur: [0, 0], sagarpet: [-1120, 80], rajgarh: [80, 1370] };
export function nearestCity(x, z) {
  let best = 'navapur', bd = Infinity;
  for (const [k, [cx, cz]] of Object.entries(CENTRES)) { const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = k; } }
  return best;
}

const nearestOf = (list, v) => { let b = list[0]; for (const L of list) if (Math.abs(L - v) < Math.abs(b - v)) b = L; return b; };

// The footpath next to a kerb place (the side away from the road's centre line), and which way to face the road.
export function footOf(k, city, out = 2.8) {
  const T = city === 'navapur' ? { xs: LINES, zs: LINES } : TOWNS[city] ? TOWNS[city] : null;
  if (!T) return { x: k.x, z: k.z, face: 0 };
  if (Math.abs(k.ux) < 0.5) {   // the road runs along z: its centre line is an x
    const L = nearestOf(T.xs, k.x), s = Math.sign(k.x - L) || 1;
    return { x: L + s * (HALF_ROAD + out), z: k.z, face: s > 0 ? -Math.PI / 2 : Math.PI / 2 };
  }
  const L = nearestOf(T.zs, k.z), s = Math.sign(k.z - L) || 1;
  return { x: k.x, z: L + s * (HALF_ROAD + out), face: s > 0 ? Math.PI : 0 };
}

// The kerb-side door of a vehicle (India: the left side = local +x).
export function doorOf(c, out = 0.9) {
  const hw = (c.halfW || 0.9) + out;
  return { x: c.x + Math.cos(c.yaw) * hw, z: c.z - Math.sin(c.yaw) * hw };
}

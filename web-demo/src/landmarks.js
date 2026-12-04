// v12 LANDMARKS - the big places of the new world (all fictional): railway stations and level crossings,
// helipads, Sagarpet's lighthouse, port, fishing harbour and fish market, the ferry jetties, Rajgarh's old
// fort, the Lake Palace hotel and the dam, Kaala Dweep's waterfall, smuggler base, airstrip and beach huts,
// the highway dhaba, petrol pump and toll plaza, four villages, road signs, and a temple + street food carts
// in Navapur. Built from simple coloured shapes into world.js's merged chunks (cheap to draw).
import * as THREE from 'three';
import { PLACES } from './geo.js';
import { BOX, part, mergeParts, floorGeometry, vertexColorMaterial } from './mesh.js';
import { FOOT_TOP, LINES, HALF_ROAD, PROMENADE, blockRect } from './world.js';
import { CYL, CYL6, CONE, PYRAMID, DOME, DISC } from './regions.js';

export function buildLandmarks(R) {
  R.keepOut = R.keepOut || [];
  R.pools = R.pools || [];
  stations(R); crossings(R); helipads(R); lighthouse(R); port(R); harbour(R); jetties(R);
  fort(R); palace(R); dam(R); waterfall(R); smugglerBase(R); airstrips(R); beachHuts(R);
  dhaba(R); petrolPump(R); tollPlaza(R); villages(R); roadSigns(R); navapurTemple(R); foodCarts(R);
}

const rnd = (R) => R.r();
const RING = new THREE.RingGeometry(0.86, 1, 32).rotateX(-Math.PI / 2);
const HALF_CYL = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);   // axis along x, arch up
const ROCK = new THREE.DodecahedronGeometry(1, 0);
const LAMP_BALL = new THREE.SphereGeometry(0.16, 8, 6);
// A red-and-white striped barrier arm, 1 m long along +x (scaled to the road width).
function stripedArm(n) {
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(part(BOX, i % 2 ? 0xffffff : 0xd62828, (i + 0.5) / n, 0, 0, 1 / n, 0.14, 0.12));
  return mergeParts(parts);
}
let ARM7 = null, ARM5 = null;

// Distance along the railway (for the train) of the rail point nearest to (x, z).
function railS(R, x, z) {
  const P = R.railPts;
  if (!P) return 0;
  let best = 0, bd = 1e18;
  for (let i = 0; i < P.length; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } }
  return P[best].s;
}

// ---------- Railway stations (platform, shelter, station building, name boards) ----------
function stations(R) {
  const list = [
    { key: 'stnNavapur', name: 'Navapur North', axis: 'x', track: 330, a: 42, b: 168, side: 1, top: 1.0 },
    { key: 'stnSagarpet', name: 'Sagarpet Junction', axis: 'x', track: 250, a: -1208, b: -1097, side: -1, top: 0.9 },
    { key: 'stnRajgarh', name: 'Rajgarh', axis: 'z', track: 265, a: 1272, b: 1362, side: -1, top: 46.2 },
  ];
  for (const S of list) {
    const e0 = 1.95, e1 = e0 + 6, b1 = e1 + 8, top = S.top + 0.6, mid = (S.a + S.b) / 2;
    // A point: u along the track, v away from it (towards the platform side).
    const at = (u, v) => (S.axis === 'x' ? [u, S.track + S.side * v] : [S.track + S.side * v, u]);
    const rect = (u0, u1, v0, v1) => {
      const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1);
      return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
    };
    const boxUV = (u0, u1, v0, v1, y0, y1, c, key) => { const [x0, z0, x1, z1] = rect(u0, u1, v0, v1); R.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, 0, key); };
    boxUV(S.a, S.b, e0, e1, S.top - 0.5, top, 0xc9c2b4);              // the platform
    boxUV(S.a, S.b, e0, e0 + 0.45, top, top + 0.012, 0xf2c230);        // yellow edge line
    const [px0, pz0, px1, pz1] = rect(S.a, S.b, e0, e1);
    R.walkway(px0, pz0, px1, pz1, top);
    R.solid(px0, pz0, px1, pz1, S.top - 0.5, 1.1, { nomap: true, carOnly: true });
    R.W.mapRects.push({ x0: px0, z0: pz0, x1: px1, z1: pz1, kind: 'block' });
    // Shelter over the middle of the platform.
    for (let u = mid - 30; u <= mid + 30; u += 10) for (const v of [e0 + 1.4, e1 - 1.2]) { const [x, z] = at(u, v); R.box(x, top + 1.8, z, 0.25, 3.6, 0.25, 0x4f6b7a, 0, 'static'); }
    boxUV(mid - 32, mid + 32, e0 + 0.6, e1 + 0.3, top + 3.6, top + 3.85, 0x7b8f99);
    for (let u = mid - 24; u <= mid + 24; u += 12) {   // benches
      const [x, z] = at(u, e1 - 1.6), along = S.axis === 'x';
      R.box(x, top + 0.45, z, along ? 2 : 0.5, 0.1, along ? 0.5 : 2, 0x6b4a2b, 0, 'static');
      R.box(x, top + 0.22, z, along ? 1.8 : 0.3, 0.44, along ? 0.3 : 1.8, 0x333333, 0, 'static');
    }
    // The station building behind the platform (cream walls, a red band, a tiled roof).
    const g0 = R.gy(...at(mid, e1 + 4));
    boxUV(mid - 14, mid + 14, e1, b1, g0, top + 4.6, 0xeadfc6);
    boxUV(mid - 14.3, mid + 14.3, e1 - 0.3, b1 + 0.3, top + 3.2, top + 3.6, 0xa33b2a);
    boxUV(mid - 15, mid + 15, e1 - 1.2, b1 + 1.2, top + 4.6, top + 5.0, 0x8c3b2b);
    for (let u = mid - 10; u <= mid + 10; u += 5) boxUV(u - 0.8, u + 0.8, e1 - 0.02, e1, top, top + 2.4, 0x3a2b1f);   // doors to the platform
    const [bx0, bz0, bx1, bz1] = rect(mid - 14, mid + 14, e1, b1);
    R.solid(bx0, bz0, bx1, bz1, g0, top + 4.6 - g0);
    // Name boards: at both ends of the platform, and a big one on the building.
    const [nx, nz] = S.axis === 'x' ? [0, -S.side] : [-S.side, 0];
    for (const u of [S.a + 8, S.b - 8]) { const [x, z] = at(u, e0 + 3); R.sign(S.key, x, z, 4.6, nx, nz, top + 2.6); }
    const [fx, fz] = at(mid, e1 - 0.12);
    R.sign(S.key, fx, fz, 9, nx, nz, top + 4.0, false);
    const [cx, cz] = at(mid, e0 + 3), [tx, tz] = at(mid, 0);
    R.stations.push({ name: S.name, axis: S.axis, x: cx, z: cz, top, s: railS(R, tx, tz) });
    R.place(cx, cz, 'station', S.name + ' Station');
  }
}

// ---------- Level crossings: striped barrier arms that come down when a train is near ----------
// Found by crossing every road with the railway (the highway, the dam road and two village roads).
function findCrossings(T) {
  const rail = T.lines.find((l) => l.rail), out = [];
  if (!rail) return out;
  const RP = rail.pts;
  for (const L of T.lines) {
    if (L.rail) continue;
    const P = L.pts;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1];
      if (a.bridge && b.bridge) continue;
      const minx = Math.min(a.x, b.x), maxx = Math.max(a.x, b.x), minz = Math.min(a.z, b.z), maxz = Math.max(a.z, b.z);
      for (let j = 0; j < RP.length - 1; j++) {
        const c = RP[j], d = RP[j + 1];
        if (Math.max(c.x, d.x) < minx || Math.min(c.x, d.x) > maxx || Math.max(c.z, d.z) < minz || Math.min(c.z, d.z) > maxz) continue;
        const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, den = rx * sz - rz * sx;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const x = a.x + rx * t, z = a.z + rz * t;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 20)) continue;
        out.push({ x, z, road: L.id, k: i, s: c.s + (d.s - c.s) * u, rs: a.s + (b.s - a.s) * t });
      }
    }
  }
  return out;
}
function crossings(R) {
  const T = R.T;
  ARM7 = ARM7 || stripedArm(7);
  R.crossings = findCrossings(T);
  for (const c of R.crossings) {
    const L = T.lines.find((l) => l.id === c.road);
    const a = L.pts[Math.max(0, c.k - 2)], b = L.pts[Math.min(L.pts.length - 1, c.k + 3)], l = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, nx = uz, nz = -ux, hw = L.w / 2, y = L.pts[c.k].h;
    const G = { x: c.x, z: c.z, s: c.s, rs: c.rs, road: c.road, arms: [], lights: [], closed: 0, want: 0, ux, uz };
    for (const s of [-1, 1]) {
      // Traffic drives on the left: the post stands on the left of the cars coming towards the line.
      const side = -s, cx = c.x + ux * s * 6.5, cz = c.z + uz * s * 6.5;
      const px = cx + nx * side * (hw + 0.7), pz = cz + nz * side * (hw + 0.7), gy = Math.max(R.gy(px, pz), y);
      R.box(px, gy + 0.6, pz, 0.5, 1.2, 0.5, 0x2c2f33);
      R.box(px, gy + 1.9, pz, 0.12, 3.8, 0.12, 0x2c2f33);
      const ry = Math.atan2(-nz, nx);   // the X boards face the traffic
      for (const tilt of [-0.75, 0.75]) R.mesh(BOX, 0xf2f2f2, px, gy + 3.35, pz, 1.25, 0.22, 0.05, 0, ry, tilt);
      const arm = new THREE.Mesh(ARM7, vertexColorMaterial);
      const dx = -nx * side, dz = -nz * side;
      arm.position.set(px, gy + 1.1, pz);
      arm.scale.x = L.w + 0.6;
      arm.rotation.set(0, Math.atan2(-dz, dx), 1.35);
      R.g.scene.add(arm);
      G.arms.push(arm);
      for (const o of [-0.25, 0.25]) {
        const lamp = new THREE.Mesh(LAMP_BALL, new THREE.MeshBasicMaterial({ color: 0x330000, toneMapped: false }));
        lamp.position.set(px + nx * o - ux * s * 0.1, gy + 2.6, pz + nz * o - uz * s * 0.1);
        R.g.scene.add(lamp);
        G.lights.push(lamp);
      }
    }
    // The gatekeeper's hut.
    const hx = c.x + nx * (hw + 5) + ux * 9, hz = c.z + nz * (hw + 5) + uz * 9, hy = R.gy(hx, hz);
    R.box(hx, hy + 1.3, hz, 3, 2.6, 3, 0xe2d6b8); R.mesh(PYRAMID, 0x9a4a2f, hx, hy + 3.1, hz, 2.5, 1.1, 2.5);
    R.solid(hx - 1.5, hz - 1.5, hx + 1.5, hz + 1.5, hy, 2.6);
    R.keepOut.push({ cx: c.x, cz: c.z, rad: 18 });
    let blink = 0;
    G.update = (dt) => {
      G.closed += Math.sign(G.want - G.closed) * Math.min(Math.abs(G.want - G.closed), dt * 0.4);
      for (const arm of G.arms) arm.rotation.z = 1.35 * (1 - G.closed);
      blink += dt;
      const on = Math.floor(blink * 2.5) % 2 === 0;
      G.lights.forEach((lp, i) => lp.material.color.setHex(G.want > 0 && (on ? i % 2 === 0 : i % 2 === 1) ? 0xff2a1a : 0x330000));
    };
    R.gates.push(G);
    R.anim.push(G);
  }
}

// ---------- Helipads (concrete circle, yellow ring, a big H, lights, a windsock) ----------
function helipads(R) {
  for (const H of PLACES.helipads) {
    const y = R.gy(H.x, H.z) + 0.05;
    R.mesh(DISC, 0x8f918f, H.x, y, H.z, 11.5, 1, 11.5);
    R.mesh(RING, 0xf2c230, H.x, y + 0.02, H.z, 9.6, 1, 9.6);
    R.box(H.x - 2.6, y + 0.02, H.z, 0.9, 0.02, 7, 0xffffff); R.box(H.x + 2.6, y + 0.02, H.z, 0.9, 0.02, 7, 0xffffff); R.box(H.x, y + 0.02, H.z, 4.4, 0.02, 0.9, 0xffffff);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; R.glow(BOX, [0.4, 3, 0.6], H.x + Math.sin(a) * 11.2, y + 0.12, H.z + Math.cos(a) * 11.2, 0.25, 0.15, 0.25); }
    const wx = H.x + 14, wz = H.z + 8, wy = R.gy(wx, wz);
    R.box(wx, wy + 3, wz, 0.1, 6, 0.1, 0xdddddd);
    R.mesh(CONE, 0xff6a00, wx + 1.1, wy + 5.7, wz, 0.35, 2.2, 0.35, 0, 0, -Math.PI / 2);
    R.sign('heli', H.x - 13, H.z - 8, 3.2, 0, -1);
    R.place(H.x, H.z, 'heli', H.name);
    H.y = y;
  }
}

// ---------- Sagarpet lighthouse (red and white tower; at night its beam sweeps the sea) ----------
function lighthouse(R) {
  const { x, z } = PLACES.lighthouse, y = R.gy(x, z);
  const H = 3.2;
  for (let k = 0; k < 8; k++) {
    const rb = 3.1 - k * 0.12, rt = 3.1 - (k + 1) * 0.12;
    R.W.add('landmark', part(new THREE.CylinderGeometry(rt, rb, H, 16), k % 2 ? 0xf4f4f0 : 0xc8202a, x, y + H * k + H / 2, z), x, z);
  }
  const top = y + H * 8;
  R.mesh(CYL, 0x2a2d31, x, top + 0.2, z, 3.0, 0.4, 3.0);                   // gallery
  R.mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), 0x2a2d31, x, top + 0.9, z, 2.9, 1.0, 2.9);
  R.glow(CYL, [3.5, 3.1, 2.2], x, top + 2.1, z, 1.6, 2.2, 1.6);             // the lamp room
  R.mesh(CONE, 0xc8202a, x, top + 4.0, z, 2.0, 1.8, 2.0);
  R.box(x + 7, y + 1.6, z + 5, 7, 3.2, 5, 0xf1ece0); R.mesh(PYRAMID, 0xa33b2a, x + 7, y + 3.9, z + 5, 5.2, 1.4, 4.2);
  R.solid(x - 3, z - 3, x + 3, z + 3, y, H * 8 + 0.4);   // v13.1: up to the gallery (the roof door of rooms13.js lets him out up there)
  R.solid(x - 1.7, z - 1.7, x + 1.7, z + 1.7, y + H * 8 + 0.4, 4.6);   // the lamp room
  R.solid(x + 3.5, z + 2.5, x + 10.5, z + 7.5, y, 3.2);
  R.sign('lighthouse', x - 9, z + 6, 5, 0, 1);
  R.place(x, z, 'lighthouse', 'Sagarpet Lighthouse');
  // The sweeping beam (night only).
  const beam = new THREE.Mesh(new THREE.ConeGeometry(6, 120, 16, 1, true).translate(0, -60, 0).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xfff1c0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(x, top + 2.1, z);
  beam.visible = false;
  R.g.scene.add(beam);
  R.anim.push({ update: (dt) => { beam.rotation.y += dt * 0.7; beam.visible = !!(R.g.atmo && R.g.atmo.isNight); } });
}

// ---------- Sagarpet port: quay, gantry cranes, container stacks, a warehouse and a cargo ship ----------
const BOX_COLS = [0xc0392b, 0x1f6fb2, 0x2f8f4e, 0xe3a21a, 0x7b4b94, 0xd35400, 0x34495e, 0x16a085, 0xb03a2e];
function port(R) {
  const y = 0.15, qz = -152;
  R.box(-1157, -1.4, qz - 0.4, 190, 3.2, 0.8, 0x8d8a84);                    // quay wall
  R.box(-1157, y + 0.01, qz + 0.6, 190, 0.02, 0.3, 0xf2c230, 0, 'static');
  for (let x = -1246; x < -1064; x += 12) R.mesh(CYL, 0x2b2b2b, x, y + 0.35, qz + 1.2, 0.3, 0.7, 0.3, 0, 0, 0, 'static');   // bollards
  // Gantry cranes on the quay edge, booms out over the ship.
  for (const cx of [-1232, -1190]) {
    for (const [dx, dz] of [[-7, 0], [7, 0], [-7, 14], [7, 14]]) {
      R.box(cx + dx, y + 15, qz + 3 + dz, 1.2, 30, 1.2, 0xf2b705);
      R.solid(cx + dx - 0.6, qz + 3 + dz - 0.6, cx + dx + 0.6, qz + 3 + dz + 0.6, y, 30, { nomap: true });
    }
    R.box(cx, y + 30.5, qz + 10, 16, 1.6, 16, 0xf2b705);
    R.box(cx, y + 32, qz - 8, 3, 1.4, 60, 0xf2b705);                         // boom over the water
    R.box(cx, y + 31, qz + 22, 5, 3, 6, 0x6b6b6b);                           // counterweight
    R.box(cx + 1.5, y + 28.6, qz - 4, 3, 2.4, 3, 0xe8e8e8);                  // driver's cabin
    R.box(cx, y + 24, qz - 18, 0.15, 14, 0.15, 0x222222); R.box(cx, y + 16.6, qz - 18, 2.6, 0.5, 6.1, 0xd62828);   // hanging container
  }
  // Container stacks (20-foot boxes, up to three high).
  for (const [bx, bz] of [[-1244, -128], [-1206, -128], [-1244, -98], [-1206, -98], [-1168, -128], [-1168, -98]]) {
    for (let row = 0; row < 4; row++) {
      let maxH = 0;
      for (let k = 0; k < 5; k++) {
        const n = 1 + Math.floor(rnd(R) * 3), x = bx + k * 6.4 + 3.2, z = bz + row * 2.8 + 1.3;
        for (let lv = 0; lv < n; lv++) {
          R.box(x, y + 1.3 + lv * 2.6, z, 6.1, 2.55, 2.44, BOX_COLS[Math.floor(rnd(R) * BOX_COLS.length)]);
          R.box(x, y + 1.3 + lv * 2.6, z, 6.15, 0.12, 2.5, 0x2a2a2a, 0, 'static');
        }
        maxH = Math.max(maxH, n * 2.6);
      }
      R.solid(bx, bz + row * 2.8 + 0.08, bx + 32, bz + row * 2.8 + 2.52, y, maxH, { nomap: row > 0 });
    }
  }
  // Warehouse.
  R.box(-1090, y + 6, -95, 44, 12, 50, 0x5d7f99);
  R.box(-1090, y + 12.4, -95, 46, 0.8, 52, 0x8a9aa6);
  for (const z of [-118, -100, -82]) R.box(-1112.1, y + 3, z, 0.1, 6, 8, 0x3d4f5c);   // shutters
  R.solid(-1112, -120, -1068, -70, y, 12.4);
  R.sign('port', -1150, -48, 7, 0, 1);
  R.place(-1160, -100, 'port', 'Sagarpet Port');
  // The cargo ship alongside the quay.
  const sx0 = -1250, sx1 = -1168, sz = -164;
  R.box((sx0 + sx1) / 2, -1.6, sz, sx1 - sx0, 3, 16, 0x7a1f1f);
  R.box((sx0 + sx1) / 2, 2.9, sz, sx1 - sx0, 6, 16, 0x1d2a36);
  R.mesh(BOX, 0x1d2a36, sx1 + 3.2, 1.6, sz + 3.5, 10, 8.6, 6, 0, -0.6, 0);
  R.mesh(BOX, 0x1d2a36, sx1 + 3.2, 1.6, sz - 3.5, 10, 8.6, 6, 0, 0.6, 0);
  R.box(sx0 + 8, 11.5, sz, 12, 11, 14, 0xf2f2f2);
  R.box(sx0 + 8, 14, sz, 12.2, 1.2, 14.2, 0x2f4f6f);
  R.box(sx0 + 5, 19, sz, 3, 4, 3, 0xd62828);
  for (let x = sx0 + 18; x < sx1 - 6; x += 6.5) for (const dz of [-4.5, -1.5, 1.5, 4.5]) {
    const n = 1 + Math.floor(rnd(R) * 2);
    for (let lv = 0; lv < n; lv++) R.box(x, 7.2 + lv * 2.6, sz + dz, 6.1, 2.55, 2.44, BOX_COLS[Math.floor(rnd(R) * BOX_COLS.length)]);
  }
  R.solid(sx0, sz - 8.5, sx1 + 8, sz + 8.5, -4, 10);
  R.keepOut.push({ x0: -1270, z0: -190, x1: -1050, z1: -40 });
}

// ---------- Fishing harbour: jetties with bobbing boats, and the fish market shed ----------
function harbour(R) {
  const y = 0.15, W = R.W;
  R.box(-1008.5, -1.4, -138.4, 107, 3.2, 0.8, 0x8d8a84);
  const boatCols = [0xd62828, 0x1d70b8, 0x2f9e44, 0xf2c230, 0xffffff, 0xe8711a];
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7 }), wood = new THREE.MeshStandardMaterial({ color: 0x5a4330 }), orange = new THREE.MeshStandardMaterial({ color: 0xff7a00 });
  for (const jx of [-1045, -1008, -971]) {
    R.box(jx, 0.6, -157, 3.6, 0.3, 38, 0x8a6a46);
    for (let z = -140; z > -176; z -= 4) for (const s of [-1.6, 1.6]) R.mesh(CYL6, 0x5a4330, jx + s, -1.6, z, 0.18, 4.6, 0.18, 0, 0, 0, 'static');
    R.walkway(jx - 1.8, -176, jx + 1.8, -138, 0.75);
    W.mapRects.push({ x0: jx - 1.8, z0: -176, x1: jx + 1.8, z1: -138, kind: 'block' });
    for (const s of [-1, 1]) {   // a fishing boat on each side
      const g = new THREE.Group();
      const hull = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: boatCols[Math.floor(rnd(R) * boatCols.length)], roughness: 0.6 }));
      hull.scale.set(2.6, 1.2, 9); hull.position.y = 0.1;
      const bow = new THREE.Mesh(BOX, hull.material); bow.scale.set(1.8, 1.2, 1.8); bow.position.set(0, 0.25, 4.9); bow.rotation.y = Math.PI / 4;
      const cabin = new THREE.Mesh(BOX, white); cabin.scale.set(2, 1.6, 2.4); cabin.position.set(0, 1.4, -2);
      const mast = new THREE.Mesh(BOX, wood); mast.scale.set(0.15, 5, 0.15); mast.position.set(0, 3, 1.5);
      const flag = new THREE.Mesh(BOX, orange); flag.scale.set(0.05, 0.6, 1); flag.position.set(0, 5.2, 1);
      g.add(hull, bow, cabin, mast, flag);
      g.position.set(jx + s * 3.9, -0.55, -152 - rnd(R) * 18);
      g.rotation.y = Math.PI + (rnd(R) - 0.5) * 0.1;
      R.g.scene.add(g);
      W.animated.push({ obj: g, t: rnd(R) * 6 });
    }
  }
  // Fish market: an open shed with stalls of fish on ice.
  const fx0 = -1052, fx1 = -990, fz0 = -112, fz1 = -82;
  for (let x = fx0; x <= fx1 + 0.1; x += 62 / 6) for (const z of [fz0, fz1]) { R.box(x, y + 2.3, z, 0.35, 4.6, 0.35, 0x8d8a84); R.circle(x, z, 0.25); }
  R.box((fx0 + fx1) / 2, y + 4.8, (fz0 + fz1) / 2, fx1 - fx0 + 3, 0.3, fz1 - fz0 + 3, 0x5b7c8a);
  R.box((fx0 + fx1) / 2, y + 5.3, (fz0 + fz1) / 2, fx1 - fx0 + 1, 0.8, 1.5, 0x4a6774);
  const fish = [0xc0c6cc, 0xd9a3a0, 0xb8c2a8, 0xe0d3b0];
  for (let x = fx0 + 5; x < fx1 - 3; x += 7) for (const z of [fz0 + 7, fz1 - 7]) {
    R.box(x, y + 0.45, z, 4.2, 0.9, 1.8, 0x6e6e6e, 0, 'static');
    R.box(x, y + 0.93, z, 4, 0.06, 1.6, 0xe6f2f7, 0, 'static');
    for (let k = 0; k < 6; k++) R.box(x - 1.5 + k * 0.6, y + 1.02, z + (rnd(R) - 0.5) * 0.9, 0.5, 0.1, 0.18, fish[k % 4], rnd(R), 'static');
    R.mesh(CYL, 0x2f7fb5, x + 2.6, y + 0.35, z, 0.45, 0.7, 0.45, 0, 0, 0, 'static');
    R.solid(x - 2.1, z - 0.9, x + 2.1, z + 0.9, y, 1.0, { nosight: true, nomap: true });
    const front = z < (fz0 + fz1) / 2 ? 1 : -1;
    W.spots.market.push({ x, z: z + front * 1.6, yaw: front > 0 ? Math.PI : 0 });
  }
  for (let k = 0; k < 4; k++) {   // nets drying on poles
    const x = -1080 + k * 6, z = -60;
    R.box(x, y + 1.2, z, 0.1, 2.4, 0.1, 0x5a4330, 0, 'static'); R.box(x + 3, y + 1.2, z, 0.1, 2.4, 0.1, 0x5a4330, 0, 'static');
    R.box(x + 1.5, y + 1.6, z, 3, 1.6, 0.04, 0x3e5a4a, 0, 'static');
  }
  R.sign('fish', -1021, fz1 + 1.6, 6, 0, 1, y + 6.4, false);
  R.place(-1021, -97, 'market', 'Fish Market');
  R.keepOut.push({ x0: -1065, z0: -180, x1: -950, z1: -48 });
}

// ---------- Jetties: Sagarpet ferry pier, Kaala Dweep jetty, Navapur beach jetty ----------
function jetties(R) {
  for (const J of PLACES.jetties) {
    const ferry = J.name.includes('Ferry'), island = J.name.includes('Kaala');
    const dir = island ? 1 : -1, w = ferry ? 8 : 4, top = ferry ? 1.0 : island ? 0.9 : 0.45;
    const z0 = J.z, z1 = J.z + dir * J.len, zc = (z0 + z1) / 2;
    R.box(J.x, top - 0.18, zc, w, 0.36, J.len, ferry ? 0xa7a39a : 0x8a6a46);
    for (let z = z0 + dir * 2; dir > 0 ? z <= z1 : z >= z1; z += dir * 4) for (const s of [-1, 1]) {
      R.mesh(ferry ? CYL : CYL6, ferry ? 0x9a968e : 0x5a4330, J.x + s * (w / 2 - 0.3), top - 3, z, ferry ? 0.45 : 0.18, 5.6, ferry ? 0.45 : 0.18, 0, 0, 0, 'static');
    }
    for (const s of [-1, 1]) R.box(J.x + s * (w / 2 - 0.1), top + 0.5, zc, 0.1, 0.06, J.len, 0x6b5033, 0, 'static');   // rail
    R.walkway(J.x - w / 2, Math.min(z0, z1), J.x + w / 2, Math.max(z0, z1), top);
    R.W.mapRects.push({ x0: J.x - w / 2, z0: Math.min(z0, z1), x1: J.x + w / 2, z1: Math.max(z0, z1), kind: 'block' });
    R.sign('ferry', J.x + w / 2 + 1.2, z1 - dir * 2, 2.6, 0, dir, top + 2.2);
    R.place(J.x, z1, 'ferry', J.name);
    J.end = { x: J.x, z: z1, top, dir };
  }
}

// ---------- Rajgarh fort (Qila): eight walls with bastions on a hill, a gate facing the road ----------
function fort(R) {
  const { x: cx, z: cz, y } = PLACES.fort, rad = 40, H = 9, sand = 0xc29a6b, dark = 0xa47b52;
  const vr = rad / Math.cos(Math.PI / 8), V = [];
  for (let k = 0; k < 8; k++) { const a = Math.PI + Math.PI / 8 + k * Math.PI / 4; V.push([cx + Math.cos(a) * vr, cz + Math.sin(a) * vr]); }
  const G0 = 0.39, G1 = 0.61;   // the gate gap (about 7 m), on the east wall where the road comes up
  for (let k = 0; k < 8; k++) {
    const [ax, az] = V[k], [bx, bz] = V[(k + 1) % 8];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, gate = mx < cx - rad + 1;
    const pieces = gate ? [[0, G0], [G1, 1]] : [[0, 1]];
    for (const [u0, u1] of pieces) {
      const px = ax + (bx - ax) * u0, pz = az + (bz - az) * u0, qx = ax + (bx - ax) * u1, qz = az + (bz - az) * u1;
      R.seg(px, pz, qx, qz, y + H / 2, H, 3, sand);
      R.seg(px, pz, qx, qz, y + 0.6, 1.2, 3.3, dark);
      R.segSolid(px, pz, qx, qz, 3, y - 2, H + 3.2);
      const len = Math.hypot(qx - px, qz - pz), n = Math.floor(len / 2.4);
      for (let i = 0; i < n; i++) {   // battlements
        const u = (i + 0.5) / n, x = px + (qx - px) * u, z = pz + (qz - pz) * u;
        R.mesh(BOX, dark, x, y + H + 0.55, z, 1.2, 1.1, 0.8, 0, Math.atan2(-(qz - pz), qx - px), 0);
      }
    }
    if (gate) {   // an arch over the gate, two big wooden doors standing open, cannons outside
      const g0x = ax + (bx - ax) * G0, g0z = az + (bz - az) * G0, g1x = ax + (bx - ax) * G1, g1z = az + (bz - az) * G1;
      R.seg(g0x, g0z, g1x, g1z, y + H - 1.2, 3.4, 3.6, dark);
      for (const [gx, gz, s] of [[g0x, g0z, -1], [g1x, g1z, 1]]) R.box(gx + 1.5 + 1.4, y + 3.2, gz + s * 0.25, 2.8, 6.4, 0.25, 0x5a3a1e);
      for (const dz of [-6, 6]) R.mesh(CYL, 0x2b2b2b, mx - 4, y + 0.9, mz + dz, 0.35, 2.6, 0.35, 0, 0, Math.PI / 2 - 0.15);
    }
  }
  for (const [vx, vz] of V) {   // round bastions at the corners
    R.mesh(CYL, sand, vx, y + 5.5, vz, 5, 11, 5);
    R.mesh(CYL, dark, vx, y + 11.3, vz, 5.4, 0.6, 5.4);
    R.solid(vx - 4.5, vz - 4.5, vx + 4.5, vz + 4.5, y - 2, 13.6, { nomap: true });
  }
  // The old palace inside (a ruin), a small temple, the flag on the highest bastion.
  R.box(cx + 12, y + 4.5, cz + 4, 18, 9, 11, 0xd2ae7e);
  for (const dz of [-4, 0, 4]) R.box(cx + 2.95, y + 2.4, cz + 4 + dz, 0.12, 3.6, 2.2, 0x3b2a1c);
  R.mesh(DOME, 0xe9dcc3, cx + 12, y + 9, cz + 4, 3, 2.4, 3);
  for (const [dx, dz] of [[-7, -4], [7, -4], [-7, 12], [7, 12]]) R.mesh(DOME, 0xe9dcc3, cx + 12 + dx * 0.9, y + 9.2, cz + 4 + dz * 0.5, 1.2, 1.2, 1.2);
  R.solid(cx + 3, cz - 1.5, cx + 21, cz + 9.5, y, 9);
  R.templeAt(cx - 4, cz - 22, y, 0.55);
  R.solid(cx - 7, cz - 25, cx - 1, cz - 19, y, 4);
  const [fx, fz] = V[3];
  R.box(fx, y + 15, fz, 0.15, 8, 0.15, 0x7a7a7a);
  R.box(fx + 1.3, y + 18.3, fz, 2.4, 1.5, 0.05, 0xff7a00);
  R.sign('fort', 352, 1412, 5.5, 0, -1);
  R.place(cx, cz, 'fort', 'Rajgarh Fort');
  R.fortSpots = [[cx + 25, cz - 20], [cx - 20, cz + 15], [cx + 12, cz + 18], [cx - 25, cz - 5], [cx + 2, cz - 30]].map(([x, z]) => ({ x, z, y: y + 0.2 }));
  R.keepOut.push({ cx, cz, rad: 56 });
}

// ---------- The Lake Palace hotel (white marble, domes, steps down to the lake) ----------
function palace(R) {
  const y = 47, x0 = -398, x1 = -346, z0 = 1336, z1 = 1384, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, white = 0xf4eee2, sand = 0xe2cfa8;
  R.box(cx, y + 6.5, cz, x1 - x0, 13, z1 - z0, white);
  R.box(cx, y + 0.4, cz, x1 - x0 + 2, 0.8, z1 - z0 + 2, sand);
  for (const f of [4.3, 8.6]) R.box(cx, y + f, cz, x1 - x0 + 0.4, 0.3, z1 - z0 + 0.4, sand);
  R.box(cx, y + 13.3, cz, x1 - x0 + 0.6, 0.6, z1 - z0 + 0.6, sand);
  // Arched windows on the lake side (east, -x) and the long sides.
  for (let fl = 0; fl < 3; fl++) {
    for (let z = z0 + 3; z < z1 - 2; z += 4) R.box(x0 - 0.05, y + 1.8 + fl * 4.3, z, 0.1, 2.4, 1.6, 0x6b4a32, 0, 'static');
    for (let x = x0 + 3; x < x1 - 2; x += 4) for (const zz of [z0 - 0.05, z1 + 0.05]) R.box(x, y + 1.8 + fl * 4.3, zz, 1.6, 2.4, 0.1, 0x6b4a32, 0, 'static');
  }
  R.box(x1 + 0.06, y + 2, cz, 0.1, 4, 4, 0x5a3a22);   // the main door (garden side)
  R.mesh(DOME, white, cx, y + 13.6, cz, 8, 7, 8);
  R.mesh(CONE, 0xd4a017, cx, y + 21.4, cz, 0.6, 1.8, 0.6);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {   // chhatris on the corners
    const px = cx + dx * (x1 - x0) / 2.3, pz = cz + dz * (z1 - z0) / 2.3;
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) R.box(px + ox, y + 14.8, pz + oz, 0.3, 2.4, 0.3, white);
    R.box(px, y + 16.1, pz, 3.6, 0.3, 3.6, sand);
    R.mesh(DOME, white, px, y + 16.2, pz, 1.8, 1.7, 1.8);
  }
  R.solid(x0, z0, x1, z1, y, 13.6);
  // Steps (a ghat) down to the water.
  for (let k = 0; k < 10; k++) {
    const top = y - 0.6 * k, bot = 39.5;
    R.box(x0 - 3.1 - k * 2.2, (top + bot) / 2, cz, 2.2, top - bot, 26, k % 2 ? 0xe7dcc6 : 0xdcd0b8);
  }
  // Garden with fountains and palms on the land side.
  R.W.add('grass', floorGeometry(-345, 1340, -305, 1380, y + 0.06, 4), -325, 1360);
  for (const fz of [1348, 1372]) { R.mesh(CYL, 0xe7dcc6, -325, y + 0.4, fz, 3, 0.8, 3); R.glow(CYL, [1.4, 2.0, 2.6], -325, y + 0.82, fz, 2.6, 0.04, 2.6); R.circle(-325, fz, 3); }
  for (const [px, pz] of [[-342, 1332], [-342, 1388], [-306, 1332], [-306, 1388], [-310, 1360]]) R.W.palm(px, pz, 8 + rnd(R) * 3);
  R.sign('palace', -352, 1300, 7, 0, -1);
  R.place(cx, cz, 'hotel', 'Lake Palace Hotel');
  R.palaceDoor = { x: x1 + 1.5, z: cz, y };
}

// ---------- Rajgarh dam (the road runs on top; water pours down the stepped spillway) ----------
function fallSheet(R, x, w, y0, y1, z) {
  const hh = y1 - y0;
  if (hh < 0.5) return;
  const geo = new THREE.PlaneGeometry(w, hh), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * hh / 6);
  geo.translate(x, y0 + hh / 2, z);
  R.W.add('fall', geo, x, z);
}
function dam(R) {
  const D = PLACES.dam, top = D.top, x0 = D.x0, x1 = D.x1, zc = D.z + 1, mx = (x0 + x1) / 2, conc = 0xb9b4aa;
  R.box(mx, (top - 0.05 - 8) / 2, zc, x1 - x0, top + 8 - 0.05, 16, conc);    // the wall (its top is the road)
  R.box(mx, 6, zc - 14, x1 - x0, 28, 12, 0xaaa59b);                         // stepped face downstream
  R.box(mx, 24, zc - 10.5, x1 - x0, 20, 5, 0xb2ada3);
  R.solid(x0, zc - 20, x1, zc + 8, -8, top + 8 - 0.2);
  // Gate towers and lights along the top.
  for (let x = x0 + 18; x < x1 - 10; x += 18) {
    R.box(x, top + 2.6, zc - 6.8, 2.6, 5.2, 2.6, 0xd8d3c8);
    R.box(x, top + 5.4, zc - 6.8, 3.2, 0.4, 3.2, 0x8c3b2b);
    R.solid(x - 1.3, zc - 8.1, x + 1.3, zc - 5.5, top, 5.2, { nomap: true });
    R.glow(BOX, [3.2, 2.5, 1.4], x, top + 4.8, zc - 5.3, 0.4, 0.2, 0.4);
  }
  // The spillway: four gates of falling water down the three steps, foam at the bottom.
  for (let k = 0; k < 4; k++) {
    const x = -606 + k * 8, w = 6.5, base = Math.max(R.gy(x, zc - 23), -0.5);
    fallSheet(R, x, w, 34, top - 0.4, zc - 8.1);
    fallSheet(R, x, w, 20, 34, zc - 13.1);
    fallSheet(R, x, w, base, 20, zc - 20.1);
    for (const [fy, fz] of [[34.05, zc - 10.5], [20.05, zc - 16.5]]) R.box(x, fy, fz, w, 0.1, 4.6, 0xeef6fa, 0, 'static');
    R.box(x, base + 0.15, zc - 22.5, w + 2, 0.5, 4.5, 0xf4f8fa, 0, 'static');
  }
  R.sign('dam', -690, 1159, 5, 1, 0);
  R.place(mx, zc, 'dam', 'Rajgarh Dam');
  R.keepOut.push({ x0: x0 - 10, z0: zc - 30, x1: x1 + 10, z1: zc + 12 });
}

// ---------- Kaala Dweep waterfall (a rock face, falling water, a cool pool) ----------
function waterfall(R) {
  const Wf = PLACES.waterfall, dx = -0.83, dz = -0.56;   // the cliff is on the uphill side
  const cx = Wf.x + dx * 13, cz = Wf.z + dz * 13, ry = Math.atan2(dx, dz), ax = dz, az = -dx;   // a = along the face
  // The cliff: a dark wet core behind the water, rough boulders stacked either side, a mossy lip on top.
  R.mesh(BOX, 0x433e38, cx, 9.5, cz, 13, 19, 6, 0, ry, 0);
  const shades = [0x5c544b, 0x675e53, 0x6e665c, 0x544d45];
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
    const off = 5.4 + rnd(R) * 2.4 + (k % 2) * 1.3, back = 0.4 + rnd(R) * 1.8, y = 1.6 + k * 3.9;
    R.mesh(ROCK, shades[(k + (s > 0 ? 1 : 0)) % 4], cx + ax * s * off + dx * back, y, cz + az * s * off + dz * back,
      3.3 + rnd(R) * 1.5, 2.6 + rnd(R) * 1.1, 3 + rnd(R) * 1.3, rnd(R), rnd(R) * 3, rnd(R) * 0.5);
  }
  for (let k = -3; k <= 3; k++) {   // the lip the water pours over (moss on the sides)
    const x = cx + ax * k * 2.6 - dx * 0.8, z = cz + az * k * 2.6 - dz * 0.8;
    R.mesh(ROCK, Math.abs(k) < 1 ? 0x4a4540 : 0x56703f, x, Wf.top + 0.2 + Math.abs(k) * 0.35, z, 2.3, 1.2, 2.6, rnd(R) * 0.4, rnd(R) * 3, 0);
  }
  for (const s of [-1, 1]) {   // wet boulders at the foot, either side of the splash
    const x = cx - dx * 4.6 + ax * s * 4.2, z = cz - dz * 4.6 + az * s * 4.2;
    R.mesh(ROCK, 0x4d4841, x, Wf.pool + 0.4, z, 1.8, 1.3, 1.6, 0.3, rnd(R) * 3, 0);
  }
  const fx = cx - dx * 3.1, fz = cz - dz * 3.1, w = 5, hh = Wf.top - Wf.pool;
  const geo = new THREE.PlaneGeometry(w, hh), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 4, uv.getY(i) * hh / 6);
  geo.rotateY(ry).translate(fx, Wf.pool + hh / 2, fz);
  R.W.add('fall', geo, fx, fz);
  R.mesh(DISC, 0xf4f8fa, fx - dx * 1.5, Wf.pool + 0.04, fz - dz * 1.5, 3.4, 1, 3.4, 0, 0, 0, 'static');
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + 0.3, r = 12 + rnd(R) * 3, rx = Wf.x + Math.sin(a) * r, rz = Wf.z + Math.cos(a) * r;
    R.mesh(ROCK, 0x6e665c, rx, R.gy(rx, rz) + 0.3, rz, 1 + rnd(R) * 1.4, 0.8 + rnd(R), 1 + rnd(R) * 1.4, 0, rnd(R) * 3, 0);
  }
  R.segSolid(cx - ax * 10, cz - az * 10, cx + ax * 10, cz + az * 10, 6, 0, 20, { nomap: true });
  R.pools.push({ x: Wf.x, z: Wf.z, r: 12.5, y: Wf.pool });
  R.place(Wf.x, Wf.z, 'waterfall', 'Waterfall');
}

// ---------- The old smuggler base (fence, sheds, a watchtower, crates and drums) ----------
function smugglerBase(R) {
  const x0 = -303, x1 = -230, z0 = -1043, z1 = -964, y = 3.0;
  const gateN = -284.7, gateS = -280.7;   // where the island track goes through
  const fence = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 4));
    for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; R.box(x, y + 1.3, z, 0.12, 2.6, 0.12, 0x5e6266, 0, 'static'); }
    R.seg(ax, az, bx, bz, y + 2.6, 0.06, 0.06, 0x7c8186);
    R.seg(ax, az, bx, bz, y + 1.35, 2.4, 0.03, 0x9aa0a6);
    R.segSolid(ax, az, bx, bz, 0.4, y, 2.6, { nosight: true });
  };
  fence(x0, z1, gateN - 4, z1); fence(gateN + 4, z1, x1, z1);
  fence(x0, z0, gateS - 4, z0); fence(gateS + 4, z0, x1, z0);
  fence(x0, z0, x0, z1); fence(x1, z0, x1, z1);
  // Sheds (corrugated roofs) with doors to the yard, a watchtower, crates and oil drums.
  for (const [sx0, sz0, sx1, sz1, doorX] of [[-301, -1036, -289, -1010, -288.95], [-262, -1030, -236, -1012, -262.05]]) {
    const cx = (sx0 + sx1) / 2, cz = (sz0 + sz1) / 2;
    R.box(cx, y + 3, cz, sx1 - sx0, 6, sz1 - sz0, 0x6f7a6b);
    R.box(cx, y + 6.3, cz, sx1 - sx0 + 1, 0.4, sz1 - sz0 + 1, 0x8b8f86);
    R.box(doorX, y + 2.2, cz, 0.1, 4.4, 5, 0x3f4540);
    R.solid(sx0, sz0, sx1, sz1, y, 6.5);
  }
  const tx = -237, tz = -972;
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { R.box(tx + ox, y + 4, tz + oz, 0.25, 8, 0.25, 0x5a4330); R.circle(tx + ox, tz + oz, 0.2); }
  R.box(tx, y + 8, tz, 4.4, 0.3, 4.4, 0x6b4a2b); R.box(tx, y + 8.6, tz, 4.4, 0.9, 4.4, 0x6b4a2b);
  R.mesh(PYRAMID, 0x5b5b52, tx, y + 10.3, tz, 3.4, 1.6, 3.4);
  for (let k = 0; k < 14; k++) {
    const x = -296 + rnd(R) * 54, z = -1004 + rnd(R) * 28;
    if (Math.abs(x + 282) < 6) continue;   // keep the track clear
    if (rnd(R) < 0.5) { R.box(x, y + 0.6, z, 1.2, 1.2, 1.2, 0x8a6a3c); R.solid(x - 0.6, z - 0.6, x + 0.6, z + 0.6, y, 1.2, { nomap: true }); }
    else { R.mesh(CYL, [0x2f5d8a, 0xb03a2e, 0x3c6b3c][k % 3], x, y + 0.45, z, 0.32, 0.9, 0.32); R.circle(x, z, 0.35); }
  }
  R.sign('keepOut', gateN + 7, z1 + 1, 4, 0, 1);
  R.place(-266, -1004, 'base', 'Smuggler Base');
  R.baseSpots = [[-295, -1000], [-245, -990], [-250, -1038], [-296, -1040], [-240, -1005]].map(([x, z]) => ({ x, z, y }));
}

// ---------- Airstrips (runway, markings, hangar, windsock, control tower) ----------
function airstrips(R) {
  const hangars = [{ x0: -572, x1: -528, z0: -1080, z1: -1060, open: -1 }, { x0: 296, x1: 340, z0: 1598, z1: 1620, open: 1 }];
  PLACES.airstrips.forEach((A, i) => {
    const y = A.h + 0.05, z = A.z, x0 = A.x0, x1 = A.x1;
    R.W.add('asphalt', floorGeometry(x0, z - 12, x1, z + 12, y, 8), (x0 + x1) / 2, z);
    for (let x = x0 + 30; x < x1 - 30; x += 30) R.box(x, y + 0.012, z, 15, 0.01, 0.6, 0xf2f2f2, 0, 'static');
    for (const s of [-1, 1]) R.box((x0 + x1) / 2, y + 0.012, z + s * 11.2, x1 - x0, 0.01, 0.4, 0xf2f2f2, 0, 'static');
    for (const end of [x0 + 8, x1 - 8]) for (let k = -4; k <= 4; k++) if (k) R.box(end, y + 0.012, z + k * 2.2, 10, 0.01, 1.1, 0xf2f2f2, 0, 'static');
    for (let x = x0; x <= x1; x += 20) for (const s of [-1, 1]) R.glow(BOX, [3, 2.6, 1.6], x, y + 0.15, z + s * 12.5, 0.3, 0.2, 0.3);
    R.W.mapRects.push({ x0, z0: z - 12, x1, z1: z + 12, kind: 'road' });
    R.keepOut.push({ x0: x0 - 40, z0: z - 34, x1: x1 + 40, z1: z + 34 });   // no trees near the runway
    // The hangar: walls and a round roof, the big door facing the runway.
    const H = hangars[i], hx = (H.x0 + H.x1) / 2, hz = (H.z0 + H.z1) / 2, hy = R.gy(hx, hz), hw = (H.z1 - H.z0) / 2, len = H.x1 - H.x0;
    R.box(hx, hy + 3, hz, len, 6, hw * 2, 0x8c96a0);
    R.W.add('landmark', part(HALF_CYL, 0x9aa4ad, hx, hy + 6, hz, len, hw * 0.45, hw), hx, hz);
    R.box(hx, hy + 2.8, H.open > 0 ? H.z1 + 0.06 : H.z0 - 0.06, len - 8, 5.4, 0.1, 0x2b2f33);
    R.solid(H.x0, H.z0, H.x1, H.z1, hy, 6 + hw * 0.45);
    const wx = H.x0 - 8, wz = hz, wy = R.gy(wx, wz);
    R.box(wx, wy + 3.5, wz, 0.1, 7, 0.1, 0xdddddd);
    R.mesh(CONE, 0xff6a00, wx, wy + 6.6, wz + 1.2, 0.4, 2.4, 0.4, Math.PI / 2, 0, 0);
    R.box(H.x1 + 8, hy + 3, hz, 4, 6, 4, 0xe8e2d4); R.glow(BOX, [1.6, 2.4, 3.0], H.x1 + 8, hy + 6.8, hz, 4.2, 1.4, 4.2);
    R.solid(H.x1 + 6, hz - 2, H.x1 + 10, hz + 2, hy, 7.5);
    R.sign('air', (x0 + x1) / 2, z + 18 * H.open, 4, 0, H.open);
    R.place((x0 + x1) / 2, z, 'air', A.name);
    A.hangar = { x: hx, z: H.open > 0 ? H.z1 + 8 : H.z0 - 8, y: hy };
  });
}

// ---------- Beach huts on Kaala Dweep (either side of the island track) ----------
function beachHuts(R) {
  const y = 1.4;
  [-464, -446, -428, -398, -378].forEach((x, k) => {
    const z = -790, side = x < -415 ? -1 : 1;
    R.box(x, y + 0.25, z, 5, 0.5, 5, 0x6b5033);
    R.box(x, y + 1.8, z, 4, 2.6, 4, 0xb08850);
    R.box(x, y + 1.5, z + 2.02, 1.1, 2, 0.06, 0x4a3524);
    R.mesh(PYRAMID, 0x9c7a3c, x, y + 4.0, z, 3.7, 1.9, 3.7);
    R.solid(x - 2.5, z - 2.5, x + 2.5, z + 2.5, y, 4.5);
    const ux = x + side * 6;   // a beach umbrella and a deck chair
    R.mesh(CONE, [0xff5d8f, 0x2ec4b6, 0xffd166][k % 3], ux, y + 2.4, z + 4, 1.5, 0.5, 1.5, 0, 0, 0, 'static');
    R.box(ux, y + 1.2, z + 4, 0.06, 2.4, 0.06, 0xeeeeee, 0, 'static');
    R.box(ux + side, y + 0.25, z + 2.8, 0.7, 0.12, 1.8, 0xf5f5f5, 0, 'static');
  });
  R.mesh(CYL6, 0x3a3a3a, -437, y + 0.15, -778, 1.4, 0.3, 1.4, 0, 0, 0, 'static');   // bonfire ring
  // v12: tourists on the beach and round the bonfire.
  [[-434, -778, 'talk', -1.5], [-440, -778, 'listen', 1.5], [-437, -775, 'cheer', Math.PI], [-452, -784, 'phone', 0], [-388, -784, 'look', 3], [-412, -799, 'drink', Math.PI]]
    .forEach(([x, z, gesture, yaw]) => R.W.spots.extra.push({ x, z, yaw, gesture }));
  for (const [px, pz] of [[-470, -775], [-449, -799], [-430, -776], [-404, -799], [-383, -775], [-366, -797]]) R.W.palm(px, pz, 8 + rnd(R) * 3);
  R.sign('island', -428, -770, 6, 0, 1);
  R.place(-415, -785, 'huts', 'Beach Huts');
}

// ---------- The highway: dhaba, petrol pump, toll plaza ----------
function dhaba(R) {
  const y = R.gy(36, 591), x0 = 14, x1 = 46, z0 = 578, z1 = 600;
  for (let x = x0; x <= x1; x += 8) for (const z of [z0, z1]) { R.box(x, y + 2, z, 0.2, 4, 0.2, 0x6b6f75); R.circle(x, z, 0.2); }
  R.mesh(BOX, 0x9aa3a8, (x0 + x1) / 2, y + 4.1, (z0 + z1) / 2, x1 - x0 + 3, 0.15, z1 - z0 + 3, 0.05, 0, 0);
  const bulbs = [[3, 1, 0.6], [3, 2.6, 0.5], [0.6, 2.6, 1], [0.8, 1.2, 3]];
  for (let x = x0, i = 0; x < x1; x += 1.2, i++) R.glow(BOX, bulbs[i % 4], x, y + 3.85, z0 - 1.3, 0.12, 0.12, 0.12);
  for (let k = 0; k < 6; k++) {   // charpais (rope cots)
    const x = x0 + 4 + (k % 3) * 9, z = z0 + 5 + Math.floor(k / 3) * 9;
    R.box(x, y + 0.42, z, 2, 0.12, 1.05, 0x7a5232, 0, 'static'); R.box(x, y + 0.49, z, 1.8, 0.03, 0.9, 0xe4d3a5, 0, 'static');
    for (const [ox, oz] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) R.box(x + ox, y + 0.2, z + oz, 0.08, 0.4, 0.08, 0x5a3a1e, 0, 'static');
    R.solid(x - 1, z - 0.55, x + 1, z + 0.55, y, 0.5, { nomap: true, nosight: true });
  }
  R.box(x1 - 3, y + 0.6, z1 - 3, 6, 1.2, 1.4, 0xb8b0a0); R.mesh(CYL, 0xa0522d, x1 - 1.5, y + 1.6, z1 - 3, 0.6, 0.8, 0.6);   // the counter and the tandoor
  R.solid(x1 - 6, z1 - 3.7, x1, z1 - 2.3, y, 1.2, { nomap: true });
  // v12: truck drivers drinking chai between the charpais, the dhaba boy at the counter.
  [[x0 + 6.5, z0 + 5, 'drink', 1.6], [x0 + 7.6, z0 + 6.2, 'talk', -1.6], [x0 + 15.5, z0 + 14, 'drink', 3], [x0 + 24.5, z0 + 5.2, 'phone', 0.4], [x1 - 3, z1 - 5.2, 'wait', Math.PI]]
    .forEach(([x, z, gesture, yaw]) => R.W.spots.extra.push({ x, z, yaw, gesture }));
  // A painted truck parked beside it.
  const tx = 52, tz = 590, ty = R.gy(tx, tz);
  R.box(tx, ty + 1.5, tz, 2.5, 2.2, 7, 0xe8711a); R.box(tx, ty + 1.5, tz + 4.6, 2.5, 2.4, 2.2, 0x1d70b8); R.box(tx, ty + 3.0, tz, 2.6, 0.8, 7, 0xd62828);
  for (const [ox, oz] of [[-1.3, -2.5], [1.3, -2.5], [-1.3, 4.5], [1.3, 4.5]]) R.mesh(CYL, 0x1a1a1a, tx + ox, ty + 0.5, tz + oz, 0.5, 0.35, 0.5, 0, 0, Math.PI / 2, 'static');
  R.solid(tx - 1.3, tz - 3.5, tx + 1.3, tz + 5.8, ty, 3.4);
  R.sign('dhaba', 9, 589, 7, -1, 0);
  R.foodCarts.push({ x: 30, z: 590, y, name: 'Dhaba thali' });
  R.place(30, 590, 'food', 'Sher-e-Highway Dhaba');
}

function petrolPump(R) {
  const y = R.gy(-40, 480), cx = -38, cz = 480;
  for (const [dx, dz] of [[-10, -5], [10, -5], [-10, 5], [10, 5]]) { R.box(cx + dx, y + 2.8, cz + dz, 0.5, 5.6, 0.5, 0xf2f2f2); R.solid(cx + dx - 0.25, cz + dz - 0.25, cx + dx + 0.25, cz + dz + 0.25, y, 5.6, { nomap: true }); }
  R.box(cx, y + 5.9, cz, 26, 0.7, 15, 0xf4f4f4); R.box(cx, y + 5.9, cz, 26.2, 0.4, 15.2, 0xd62828);
  for (const dx of [-5, 5]) for (const dz of [-3, 3]) R.glow(BOX, [3, 3, 2.8], cx + dx, y + 5.5, cz + dz, 2, 0.08, 0.5);
  for (const dx of [-5, 5]) {
    R.box(cx + dx, y + 0.15, cz, 1.2, 0.3, 6, 0xd9d4c8);
    for (const dz of [-1.6, 1.6]) { R.box(cx + dx, y + 1.05, cz + dz, 0.7, 1.6, 0.5, 0xd62828); R.box(cx + dx, y + 1.5, cz + dz, 0.72, 0.4, 0.52, 0xf2f2f2); }
    R.solid(cx + dx - 0.6, cz - 3, cx + dx + 0.6, cz + 3, y, 1.9, { nomap: true });
  }
  R.box(-62, y + 1.8, 468, 10, 3.6, 8, 0xf2f2f2); R.box(-62, y + 3.7, 468, 10.4, 0.4, 8.4, 0xd62828);
  R.box(-56.95, y + 1.2, 468, 0.1, 2.2, 1.4, 0x3a5f7a);
  R.solid(-67, 464, -57, 472, y, 3.9);
  R.box(-16, y + 4, 500, 0.4, 8, 0.4, 0x6b6f75);
  R.sign('fuel', -16, 500, 4.4, 0, -1, y + 8.6, false);
  R.place(-38, 480, 'fuel', 'Nava Fuels');
  R.fuel = { x: cx, z: cz, y };
}

function tollPlaza(R) {
  const y = R.gy(0, 720), z0 = 702, z1 = 738;
  ARM5 = ARM5 || stripedArm(5);
  for (const [a, b] of [[-20, -5.2], [5.2, 20]]) R.W.add('asphalt', floorGeometry(a, z0, b, z1, y + 0.045, 8), (a + b) / 2, 720);
  for (const [a, b] of [[-1, 1], [7.5, 9.5], [-9.5, -7.5], [16, 18], [-18, -16]]) {
    R.box((a + b) / 2, y + 0.15, 720, b - a, 0.3, 24, 0xe8d24a);
    R.box((a + b) / 2, y + 1.4, 720, b - a - 0.2, 2.2, 2.6, 0xf2f2f2);
    R.glow(BOX, [1.6, 2.2, 2.6], (a + b) / 2, y + 1.9, 720, b - a - 0.1, 0.6, 2.0);
    R.solid(a, 708, b, 732, y, 2.6);
    R.box((a + b) / 2, y + 3.6, 720, 0.4, 7.2, 0.4, 0x9aa0a6);
  }
  R.box(0, y + 7.4, 720, 42, 0.8, 12, 0xf2f2f2);
  R.box(0, y + 7.0, 720, 42.2, 0.3, 12.2, 0x1d4fa0);
  R.sign('toll', 0, 713.9, 14, 0, -1, y + 7.4, false);
  R.sign('toll', 0, 726.1, 14, 0, 1, y + 7.4, false);
  // Two barrier arms (one each way): they lift when a car comes.
  const arms = [];
  for (const [px, z, dirx] of [[7.4, 726, -1], [-7.4, 714, 1]]) {
    const g = new THREE.Mesh(ARM5, vertexColorMaterial);
    g.scale.x = 6.25;
    g.position.set(px, y + 1.1, z);
    g.rotation.set(0, dirx > 0 ? 0 : Math.PI, 0);
    R.g.scene.add(g);
    arms.push({ g, x: px + dirx * 3, z, lift: 0 });
  }
  R.anim.push({
    update(dt) {
      const cars = R.g.cars || [];
      for (const a of arms) {
        let want = 0;
        for (const c of cars) if (Math.abs(c.x - a.x) < 4 && Math.abs(c.z - a.z) < 22) { want = 1; break; }
        a.lift += Math.sign(want - a.lift) * Math.min(Math.abs(want - a.lift), dt * 2.5);
        a.g.rotation.z = a.lift * 1.3;
      }
    },
  });
  R.toll = { z: 720, x0: -7.5, x1: 7.5 };
  R.place(0, 720, 'toll', 'Toll Plaza');
}

// ---------- Villages: huts round a well and a big banyan, haystacks, a little temple ----------
function villages(R) {
  const V = [{ name: 'Kesarpur', x: 330, z: 560, from: Math.PI }, { name: 'Dhanpur', x: -330, z: 690, from: 0 },
    { name: 'Bhilwara', x: 560, z: 1200, from: Math.PI }, { name: 'Jheelpur', x: -300, z: 1610, from: -1 }];
  const walls = [0xe6d3b0, 0xd9b98c, 0xc9d3dc, 0xe8c9a8, 0xd2c2a0], roofs = [0x8c4a2f, 0x9c7a3c, 0x7a3b2b];
  R.villages = [];
  for (const v of V) {
    const y = R.gy(v.x, v.z);
    R.mesh(CYL, 0xb8b0a2, v.x, y + 0.45, v.z, 1.4, 0.9, 1.4); R.mesh(CYL, 0x2a4a5a, v.x, y + 0.92, v.z, 1.15, 0.04, 1.15);   // the well
    for (const s of [-1, 1]) R.box(v.x + s * 1.2, y + 1.5, v.z, 0.12, 2, 0.12, 0x5a4330);
    R.box(v.x, y + 2.5, v.z, 2.6, 0.12, 0.12, 0x5a4330);
    R.solid(v.x - 1.4, v.z - 1.4, v.x + 1.4, v.z + 1.4, y, 1.0, { nomap: true });
    const taken = [[v.x + 9, v.z + 7, 6]];   // the banyan
    R.W.tree(v.x + 9, v.z + 7, 2.3);
    const ta = (v.from >= 0 ? v.from : 1) + Math.PI, tx = v.x + Math.cos(ta) * 13, tz = v.z + Math.sin(ta) * 13, ty = R.gy(tx, tz);
    R.templeAt(tx, tz, ty, 0.45);
    R.solid(tx - 2.5, tz - 2.5, tx + 2.5, tz + 2.5, ty, 4);
    taken.push([tx, tz, 5]);
    const huts = [];
    for (let k = 0; k < 14 && huts.length < 9; k++) {
      const a = k * 2.4 + rnd(R) * 0.5, r = 17 + rnd(R) * 18;
      if (v.from >= 0 && Math.abs(Math.atan2(Math.sin(a - v.from), Math.cos(a - v.from))) < 0.45) continue;   // keep the road in clear
      const hx = v.x + Math.cos(a) * r, hz = v.z + Math.sin(a) * r;
      if (huts.some((h) => Math.hypot(h[0] - hx, h[1] - hz) < 9) || taken.some((t) => Math.hypot(t[0] - hx, t[1] - hz) < t[2] + 4)) continue;
      huts.push([hx, hz]);
      const hy = R.gy(hx, hz), w = 5 + rnd(R) * 2, d = 4 + rnd(R) * 1.5;
      const facing = Math.abs(v.x - hx) > Math.abs(v.z - hz) ? [Math.sign(v.x - hx), 0] : [0, Math.sign(v.z - hz)];
      R.box(hx, hy + 1.35, hz, w, 2.7, d, walls[k % walls.length]);
      R.box(hx, hy + 0.2, hz, w + 0.3, 0.4, d + 0.3, 0xb5a58a);
      R.box(hx + facing[0] * (w / 2 + 0.02), hy + 1.1, hz + facing[1] * (d / 2 + 0.02), facing[0] ? 0.06 : 1, 2, facing[0] ? 1 : 0.06, 0x4a3524);
      R.mesh(PYRAMID, roofs[k % roofs.length], hx, hy + 3.5, hz, w * 0.78, 1.7, d * 0.78);
      R.solid(hx - w / 2, hz - d / 2, hx + w / 2, hz + d / 2, hy, 3.4);
      if (rnd(R) < 0.6) {   // a charpai outside
        const cx = hx + facing[0] * (w / 2 + 2), cz = hz + facing[1] * (d / 2 + 2);
        R.box(cx, hy + 0.42, cz, 2, 0.12, 1, 0x7a5232, 0, 'static'); R.box(cx, hy + 0.49, cz, 1.8, 0.03, 0.85, 0xe4d3a5, 0, 'static');
      }
    }
    for (let k = 0; k < 5; k++) {
      const a = rnd(R) * 6.28, r = 40 + rnd(R) * 8, hx = v.x + Math.cos(a) * r, hz = v.z + Math.sin(a) * r;
      if (v.from >= 0 && Math.abs(Math.atan2(Math.sin(a - v.from), Math.cos(a - v.from))) < 0.3) continue;
      R.mesh(CONE, 0xd4b052, hx, R.gy(hx, hz) + 1.2, hz, 1.8, 2.6, 1.8); R.circle(hx, hz, 1.6);
    }
    // v12: villagers - a group round the well, people at their doors, someone at the temple.
    const E = R.W.spots.extra, look = (x, z, ax, az) => Math.atan2(ax - x, az - z);
    [[2.6, 0.4, 'talk'], [-2.4, 1.2, 'listen'], [0.6, -2.7, 'look']].forEach(([ox, oz, gst]) => E.push({ x: v.x + ox, z: v.z + oz, yaw: look(v.x + ox, v.z + oz, v.x, v.z), gesture: gst }));
    huts.slice(0, 4).forEach(([hx, hz], k) => {
      const ax = Math.abs(v.x - hx) > Math.abs(v.z - hz), fx = ax ? Math.sign(v.x - hx) : 0, fz = ax ? 0 : Math.sign(v.z - hz);
      const px = hx + fx * 4.0 + (ax ? 0 : 1.9), pz = hz + fz * 3.6 + (ax ? 1.9 : 0);   // beside the door (the charpai is in front)
      E.push({ x: px, z: pz, yaw: look(px, pz, v.x, v.z), gesture: ['wait', 'phone', 'drink', 'look'][k] });
    });
    E.push({ x: tx + (v.x - tx) * 0.3, z: tz + (v.z - tz) * 0.3, yaw: look(tx + (v.x - tx) * 0.3, tz + (v.z - tz) * 0.3, tx, tz), gesture: 'wait' });
    R.place(v.x, v.z, 'village', v.name);
    R.villages.push({ ...v, y, huts, temple: { x: tx, z: tz } });
  }
}

// ---------- Road signs (green boards) ----------
function roadSigns(R) {
  R.sign('toRajgarh', 8.5, 300, 5, 0, -1);
  R.sign('toSagarpet', -300, 8.5, 5, 1, 0);
  R.sign('ghat', 7.5, 812, 6, 0, -1);
  R.sign('ghat', -742, 1110, 6, 0, 1);
  R.sign('toNavapur', 33, 1214, 5, 0, 1);
  R.sign('sagarpet', -988, 49, 5, 1, 0);
  R.sign('rajgarh', 48, 1232, 5, 0, -1);
  R.sign('navapur', 8.5, 262, 5, 0, 1);
}

// Is there room for something of radius r at (x, z)? (no walls, lamps, trees, benches in the way)
function roomAt(W, x, z, r) {
  if (W.near('b', x - r, z - r, x + r, z + r, (b) => !b.off && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1)) return false;
  return !W.near('c', x - r - 1, z - r - 1, x + r + 1, z + r + 1, (c) => Math.hypot(c.x - x, c.z - z) < c.r + r);
}

// ---------- Navapur: a small temple in the park north of the market ----------
function navapurTemple(R) {
  const W = R.W, r = blockRect(2, 5), x0 = r.x0 + 9, x1 = r.x1 - 9, z0 = r.z0 + 9, z1 = r.z1 - 9;
  const cx0 = (r.x0 + r.x1) / 2, cz0 = (r.z0 + r.z1) / 2;
  let best = null, bestD = -1;
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
    if (Math.abs(x - cx0) < 9 || Math.abs(z - cz0) < 9) continue;   // not on the paths or by the fountain
    let dmin = 12;
    W.near('c', x - 12, z - 12, x + 12, z + 12, (c) => { dmin = Math.min(dmin, Math.hypot(c.x - x, c.z - z) - c.r); return false; });
    W.near('b', x - 12, z - 12, x + 12, z + 12, (b) => { dmin = Math.min(dmin, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))); return false; });
    if (dmin > bestD) { bestD = dmin; best = [x, z]; }
  }
  if (!best || bestD < 3.4) return;
  const [tx, tz] = best;
  R.templeAt(tx, tz, FOOT_TOP, 0.55, 'static');
  W.addSolid(tx - 2.8, tz - 2.8, tx + 2.8, tz + 2.8, 4);
  R.place(tx, tz, 'temple', 'Shri Ganesh Mandir');
  R.navTemple = { x: tx, z: tz - 3 };
}

// ---------- Street food carts (vada pav, pani puri, chai...) - eat to get health back ----------
function foodCarts(R) {
  const W = R.W, spots = [];
  const pz = (PROMENADE.z0 + PROMENADE.z1) / 2 + 1.2;
  for (const x of [-93, 24, 154]) spots.push([x, pz, 0, 'Vada pav', 1, 0]);
  spots.push([LINES[3] + HALF_ROAD + 1.4, (LINES[2] + LINES[3]) / 2 + 6, 0, 'Pani puri', 0, 1]);
  spots.push([LINES[1] - HALF_ROAD - 1.4, (LINES[3] + LINES[4]) / 2 + 9, 0, 'Chai', 0, 1]);
  for (const name of ['SAGARPET', 'RAJGARH']) {
    const T = R.townR && R.townR[name];
    if (!T) continue;
    spots.push([T.xs[1] + HALF_ROAD + 1.4, (T.zs[1] + T.zs[2]) / 2 + 7, T.y, name === 'SAGARPET' ? 'Fish fry' : 'Kachori', 0, 1]);
    spots.push([T.xs[2] - HALF_ROAD - 1.4, (T.zs[0] + T.zs[1]) / 2 - 7, T.y, 'Chai', 0, 1]);
  }
  const cols = [0x1d70b8, 0x2f9e44, 0xd62828, 0xe8711a];
  spots.forEach(([sx, sz, y0, name, ax, az], i) => {
    let x = null, z = null;
    for (let k = 0; k <= 20 && x === null; k++) {   // slide along the footpath until there is room
      const d = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3;
      if (roomAt(W, sx + ax * d, sz + az * d, 1.3)) { x = sx + ax * d; z = sz + az * d; }
    }
    if (x === null) return;
    const y = y0 + FOOT_TOP;
    R.box(x, y + 0.85, z, 1.7, 0.8, 1.0, cols[i % 4], 0, 'static');
    R.box(x, y + 1.45, z, 1.5, 0.4, 0.8, 0xdfe9ee, 0, 'static');
    R.box(x, y + 1.3, z, 1.5, 0.1, 0.8, 0xd99a3c, 0, 'static');
    for (const s of [-0.8, 0.8]) R.mesh(CYL, 0x222222, x + s * 0.7, y + 0.35, z, 0.35, 0.06, 0.35, Math.PI / 2, 0, 0, 'static');
    R.box(x, y + 2.0, z, 0.06, 1.6, 0.06, 0x666666, 0, 'static');
    R.mesh(CONE, i % 2 ? 0xffd166 : 0xef476f, x, y + 2.9, z, 1.3, 0.5, 1.3, 0, 0, 0, 'static');
    R.glow(BOX, [3.2, 2.6, 1.6], x, y + 2.55, z, 0.18, 0.18, 0.18);
    W.addCircle(x, z, 0.9);
    R.foodCarts.push({ x, z, y, name });
    R.place(x, z, 'food', name);
  });
}

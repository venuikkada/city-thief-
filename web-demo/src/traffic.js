// Traffic: lane network (LEFT-hand traffic, like India), signals, AI cars and pedestrians.
import * as THREE from 'three';
import { LINES, HALF_ROAD, LANE_OFF, STOP_BACK, FOOT_W, FOOT_TOP, ROAD_TOP, ROAD_W } from './world.js';
import { clamp, lerp, moveTowards, rotateTowards, yawOf, dist, DEG, pick, angleDiff } from './util.js';
import { makeVehicle, makeBeams, VEHICLE_SIZE, TRAFFIC_TYPES, CAR_COLORS, FLOATS, FLIES, TWO_WHEEL, carMaterial } from './vehicles.js';

// Head-light height (beam start) and cruising speed per vehicle type.
const LIGHT_Y = { auto: 0.95, truck: 1.0, bus: 0.95, van: 0.75, ambulance: 0.75, suv: 0.78, police: 0.78, sports: 0.55, bike: 0.93, scooter: 1.1, policejeep: 0.92, firetruck: 1.05, plane: 2.1 };
const CRUISE = { auto: 8.5, truck: 8, bus: 8, van: 10, ambulance: 12, sports: 12.5, taxi: 10.5, bike: 12, scooter: 9.5, firetruck: 9, tractor: 6 };
import { randomPersonRig } from './characters.js';
import { TOWNS, inNavapur } from './geo.js';
import { holdAndPush } from './ambient.js';

const LIGHT_COLORS = [0x22ff44, 0xffcc11, 0xff2222];
const BURNT = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 1, metalness: 0 });

// ---------------------------------------------------------------------------
// Traffic light: north-south (axis 0) and east-west (axis 1) take turns.
// ---------------------------------------------------------------------------
class Signal {
  constructor(offset) {
    this.offset = offset;
    this.green = 10; this.yellow = 2.5; this.allRed = 1.5;
    this.shown = [-1, -1];
    this.lamps = [[], []];   // instance ids of the lamps for each axis
  }
  light(axis, t) {
    const half = this.green + this.yellow + this.allRed;
    const tt = (t + this.offset + (axis === 1 ? half : 0)) % (half * 2);
    if (tt < this.green) return 0;
    if (tt < this.green + this.yellow) return 1;
    return 2;
  }
}

// ---------------------------------------------------------------------------
// Lane network
// ---------------------------------------------------------------------------
export class Network {
  constructor() { this.nodes = []; this.signals = []; }

  add(x, z, spawnable) {
    this.nodes.push({ x, z, next: [], signal: -1, axis: 0, spawnable });
    return this.nodes.length - 1;
  }
  link(a, b) { if (!this.nodes[a].next.includes(b)) this.nodes[a].next.push(b); }

  mustStop(i, t) {
    const n = this.nodes[i];
    if (n && n.gate) return n.gate.want > 0 || n.gate.closed > 0.05;   // v12: the railway gate is down / closing
    if (!n || n.signal < 0) return false;
    return this.signals[n.signal].light(n.axis, t) !== 0;
  }

  // Closest node; with a heading, only lanes going the same way and ahead.
  nearest(x, z, hx, hz) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (hx !== undefined) {
        if (!n.next.length) continue;
        const m = this.nodes[n.next[0]];
        const lx = m.x - n.x, lz = m.z - n.z, ll = Math.hypot(lx, lz) || 1;
        if ((lx * hx + lz * hz) / ll < 0.3) continue;
        if ((n.x - x) * hx + (n.z - z) * hz < 0) continue;
      }
      const d = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0 && hx !== undefined) return this.nearest(x, z);
    return best;
  }

  // A* shortest drive (binary heap). Returns the list of nodes from start to goal, or null.
  findPath(start, goal) {
    const n = this.nodes.length, N = this.nodes, G = N[goal];
    if (!this.g || this.g.length !== n) { this.g = new Float32Array(n); this.came = new Int32Array(n); this.seen = new Uint32Array(n); this.gen = 0; }
    const g = this.g, came = this.came, seen = this.seen;
    const gen = ++this.gen;
    const heap = new MinHeap();
    g[start] = 0; came[start] = -1; seen[start] = gen;
    heap.push(start, Math.hypot(N[start].x - G.x, N[start].z - G.z));
    let guard = 0;
    while (heap.size && guard++ < 20000) {
      const cur = heap.pop();
      if (cur === goal) {
        const path = [];
        for (let c = goal; c !== -1; c = came[c]) path.push(c);
        return path.reverse();
      }
      const C = N[cur];
      for (const nb of C.next) {
        const cost = g[cur] + Math.hypot(N[nb].x - C.x, N[nb].z - C.z);
        if (seen[nb] !== gen || cost < g[nb]) {
          seen[nb] = gen; g[nb] = cost; came[nb] = cur;
          heap.push(nb, cost + Math.hypot(N[nb].x - G.x, N[nb].z - G.z));
        }
      }
    }
    return null;
  }

  // Traffic lights: recolour the lamps only when a light changes.
  updateSignals(t) {
    if (!this.lampMesh) return;
    let dirty = false;
    for (const s of this.signals) {
      for (let a = 0; a < 2; a++) {
        const l = s.light(a, t);
        if (l === s.shown[a]) continue;
        s.shown[a] = l;
        _lc.setHex(LIGHT_COLORS[l]).multiplyScalar(2.5);   // brighter than white = glows
        for (const id of s.lamps[a]) this.lampMesh.setColorAt(id, _lc);
        dirty = true;
      }
    }
    if (dirty) this.lampMesh.instanceColor.needsUpdate = true;
  }
}

const _lc = new THREE.Color();

// Small priority queue (lowest f first) for A*.
export class MinHeap {
  constructor() { this.ids = []; this.keys = []; }
  get size() { return this.ids.length; }
  push(id, key) {
    const I = this.ids, K = this.keys;
    let i = I.length; I.push(id); K.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= key) break;
      I[i] = I[p]; K[i] = K[p]; i = p;
    }
    I[i] = id; K[i] = key;
  }
  pop() {
    const I = this.ids, K = this.keys, top = I[0];
    const lastI = I.pop(), lastK = K.pop();
    const n = I.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && K[c + 1] < K[c]) c++;
        if (K[c] >= lastK) break;
        I[i] = I[c]; K[i] = K[c]; i = c;
      }
      I[i] = lastI; K[i] = lastK;
    }
    return top;
  }
}

// The lanes and crossings of one street grid (Navapur, or a v12 town): xs = the road lines across x, zs = across z,
// y = the street height (Rajgarh is up on its plateau). Navapur's grid is built exactly as before.
function gridNet(net, world, xs, zs, y, lamps, seed) {
  const nx = xs.length, nz = zs.length;
  const incoming = [], outgoing = [], signalAt = new Int32Array(nx * nz).fill(-1);
  for (let i = 0; i < nx * nz; i++) { incoming.push([]); outgoing.push([]); }
  const idx = (i, j) => i * nz + j;
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  // 1) One lane per direction on every road piece.
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (const [di, dj] of D) {
    const ni = i + di, nj = j + dj;
    if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue;
    const ax = xs[i], az = zs[j], bx = xs[ni], bz = zs[nj];
    const len = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    const lx = dz, lz = -dx;   // driver's LEFT (we drive on the left)
    const sx = ax + dx * STOP_BACK + lx * LANE_OFF, sz = az + dz * STOP_BACK + lz * LANE_OFF;
    const ex = bx - dx * STOP_BACK + lx * LANE_OFF, ez = bz - dz * STOP_BACK + lz * LANE_OFF;
    const s = net.add(sx, sz, false);
    const m1 = net.add(lerp(sx, ex, 1 / 3), lerp(sz, ez, 1 / 3), true);
    const m2 = net.add(lerp(sx, ex, 2 / 3), lerp(sz, ez, 2 / 3), true);
    const e = net.add(ex, ez, false);
    net.link(s, m1); net.link(m1, m2); net.link(m2, e);
    outgoing[idx(i, j)].push({ node: s, dx, dz });
    incoming[idx(ni, nj)].push({ node: e, dx, dz });
  }

  // 2) Turns in each crossing + traffic lights where 3 or more roads meet.
  const ownY = world.yOff;
  world.yOff = y;   // (poles and stop lines up on the plateau in Rajgarh)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const ins = incoming[idx(i, j)], outs = outgoing[idx(i, j)];
    let signal = null, sIndex = -1;
    if (ins.length >= 3) {
      signal = new Signal(seed + (i * 3 + j) * 3.7);
      net.signals.push(signal);
      sIndex = net.signals.length - 1;
      signalAt[idx(i, j)] = sIndex;
    }
    for (const a of ins) {
      for (const b of outs) turnLink(net, a, b);
      if (signal) signalPole(net, world, a, sIndex, lamps, y);
    }
  }
  world.yOff = ownY;
  return { xs, zs, y, incoming, outgoing, idx, signalAt };
}

// Link an arriving lane end (a) to a leaving lane start (b) at a crossing: straight on, or a curve (no U-turns).
function turnLink(net, a, b) {
  const dot = a.dx * b.dx + a.dz * b.dz;
  if (dot < -0.9) return;                                  // no U-turns
  if (dot > 0.9) { net.link(a.node, b.node); return; }     // straight on
  const E = net.nodes[a.node], S = net.nodes[b.node];
  const along = (S.x - E.x) * a.dx + (S.z - E.z) * a.dz;
  const cx = E.x + a.dx * along, cz = E.z + a.dz * along;
  const mid = net.add(0.25 * E.x + 0.5 * cx + 0.25 * S.x, 0.25 * E.z + 0.5 * cz + 0.25 * S.z, false);
  net.link(a.node, mid); net.link(mid, b.node);
}

// A traffic light for the lane arriving at node a.node: pole on the left footpath, the lamp, a white stop line.
function signalPole(net, world, a, sIndex, lamps, y = 0) {
  const signal = net.signals[sIndex], axis = Math.abs(a.dx) > 0.5 ? 1 : 0;
  const node = net.nodes[a.node];
  node.signal = sIndex; node.axis = axis;
  const lx = a.dz, lz = -a.dx;
  const px = node.x + lx * (HALF_ROAD - LANE_OFF + 0.7) - a.dx * 0.5;
  const pz = node.z + lz * (HALF_ROAD - LANE_OFF + 0.7) - a.dz * 0.5;
  world.addBox(px, FOOT_TOP + 1.9, pz, 0.14, 3.8, 0.14, 0x2b2d31);
  world.addBox(px, FOOT_TOP + 4.0, pz, 0.5, 1.2, 0.5, 0x1b1c1f);   // signal housing
  signal.lamps[axis].push(lamps.length);
  lamps.push([px, FOOT_TOP + 4.0 + y, pz]);
  world.addBox(node.x + a.dx * 0.3, ROAD_TOP + 0.004, node.z + a.dz * 0.3,
    Math.abs(a.dx) > 0.5 ? 0.4 : ROAD_W * 0.45, 0.01, Math.abs(a.dx) > 0.5 ? ROAD_W * 0.45 : 0.4, 0xf2f2f2);
}

// v12: lanes on the highways and village roads (one each way, on the LEFT), joined to the street grids of
// Navapur and the towns, to each other at T-junctions, a U-turn at dead ends; cars wait at closed railway gates.
function highwayNet(net, world, R, grids, lamps) {
  const T = R.T, lanes = new Map(), later = [];
  const atGrid = (x, z) => {
    for (const G of grids) for (let i = 0; i < G.xs.length; i++) for (let j = 0; j < G.zs.length; j++) {
      if (Math.hypot(G.xs[i] - x, G.zs[j] - z) < 8) return { G, i, j, cx: G.xs[i], cz: G.zs[j] };
    }
    return null;
  };
  const roadOf = (L, x, z) => {   // another road this end touches (a T-junction)
    for (const L2 of T.lines) {
      if (L2 === L || L2.rail || L2.island) continue;
      let best = Infinity, bs = 0;
      for (const p of L2.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; bs = p.s; } }
      if (best < L2.w / 2 + 3) return { L2, s: bs };
    }
    return null;
  };
  // A point on the line at arc length s, with its direction.
  const at = (L, s) => {
    const P = L.pts;
    let k = 0;
    while (k < P.length - 2 && P[k + 1].s < s) k++;
    const a = P[k], b = P[k + 1], t = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
    return { x: a.x + dx * t, z: a.z + dz * t, ux: dx / l, uz: dz / l };
  };
  for (const L of T.lines) {
    if (L.rail || L.island) continue;
    const P = L.pts, total = P[P.length - 1].s, off = L.w / 4;
    const ends = [0, 1].map((e) => {
      const p = e ? P[P.length - 1] : P[0];
      const g = atGrid(p.x, p.z);
      if (g) return { kind: 'grid', g, trim: Math.max(2, STOP_BACK - Math.hypot(p.x - g.cx, p.z - g.cz)) };
      const j = roadOf(L, p.x, p.z);
      if (j) return { kind: 'join', j, trim: Math.max(2, j.L2.w / 2 + 2.5 - Math.hypot(p.x - at(j.L2, j.s).x, p.z - at(j.L2, j.s).z)) };
      return { kind: 'dead', trim: 4 };
    });
    const sA = ends[0].trim, sB = total - ends[1].trim;
    if (sB - sA < 20) continue;
    // Where the lane nodes go: every <= 15 m, closer in tight bends; fixed stops 10 m either side of a railway gate.
    const gates = (R.gates || []).filter((G) => G.road === L.id && G.rs > sA + 12 && G.rs < sB - 12);
    const ss = [sA];
    let lastDir = at(L, sA);
    for (let s = sA + 3; s < sB - 4; s += 3) {
      if (gates.some((G) => Math.abs(s - G.rs) < 10)) continue;
      const d = at(L, s), turned = Math.acos(Math.max(-1, Math.min(1, d.ux * lastDir.ux + d.uz * lastDir.uz)));
      if (s - ss[ss.length - 1] >= 15 || (turned > 0.32 && s - ss[ss.length - 1] >= 5)) { ss.push(s); lastDir = d; }
    }
    for (const G of gates) ss.push(G.rs - 10, G.rs + 10);
    ss.push(sB);
    ss.sort((a, b) => a - b);
    const fwd = [], bwd = [];
    for (const s of ss) {
      const d = at(L, s), lx = d.uz, lz = -d.ux;   // the driver's left going "forward" (increasing s)
      const nearEnd = s - sA < 25 || sB - s < 25 || gates.some((G) => Math.abs(s - G.rs) < 16);
      fwd.push({ node: net.add(d.x + lx * off, d.z + lz * off, !nearEnd), s });
      bwd.push({ node: net.add(d.x - lx * off, d.z - lz * off, !nearEnd), s });
    }
    bwd.reverse();
    for (let i = 0; i + 1 < fwd.length; i++) net.link(fwd[i].node, fwd[i + 1].node);
    for (let i = 0; i + 1 < bwd.length; i++) net.link(bwd[i].node, bwd[i + 1].node);
    for (const G of gates) {   // the stop before the gate, each way
      net.nodes[fwd.find((f) => Math.abs(f.s - (G.rs - 10)) < 0.01).node].gate = G;
      net.nodes[bwd.find((b) => Math.abs(b.s - (G.rs + 10)) < 0.01).node].gate = G;
    }
    for (const n of [...fwd, ...bwd]) net.nodes[n.node].fast = L.fast || 1;
    lanes.set(L, { fwd, bwd });
    // The two ends: leaving / arriving lanes there, and which way is "out of the junction".
    for (const e of [0, 1]) {
      const E = ends[e], p = at(L, e ? sB : sA);
      const out = e ? bwd[0] : fwd[0], inn = e ? fwd[fwd.length - 1] : bwd[bwd.length - 1];
      const ox = e ? -p.ux : p.ux, oz = e ? -p.uz : p.uz;   // pointing away from the junction, along the road
      if (E.kind === 'grid') {
        const { G, i, j } = E.g, k = G.idx(i, j);
        const hwOut = { node: out.node, dx: ox, dz: oz }, hwIn = { node: inn.node, dx: -ox, dz: -oz };
        for (const a of G.incoming[k]) turnLink(net, a, hwOut);
        for (const b of G.outgoing[k]) turnLink(net, hwIn, b);
        if (G.signalAt[k] >= 0) {
          const ownY = world.yOff; world.yOff = G.y;
          signalPole(net, world, hwIn, G.signalAt[k], lamps, G.y);
          world.yOff = ownY;
        }
      } else if (E.kind === 'join') later.push({ E, out, inn });
      else {   // dead end: turn round
        const mid = net.add(p.x + (e ? p.ux : -p.ux) * 1.5, p.z + (e ? p.uz : -p.uz) * 1.5, false);
        net.link(inn.node, mid); net.link(mid, out.node);
      }
    }
  }
  // T-junctions (village roads off the highway): turn in from both directions, turn out both ways.
  for (const { E, out, inn } of later) {
    const ln = lanes.get(E.j.L2);
    if (!ln) continue;
    const sJ = E.j.s, F = ln.fwd, B = ln.bwd;
    const fBefore = [...F].reverse().find((f) => f.s < sJ - 7), fAfter = F.find((f) => f.s > sJ + 7);
    const bBefore = [...B].reverse().find((b) => b.s > sJ + 7), bAfter = B.find((b) => b.s < sJ - 7);
    for (const n of [fBefore, bBefore]) if (n) net.link(n.node, out.node);
    for (const n of [fAfter, bAfter]) if (n) net.link(inn.node, n.node);
  }
}

export function buildNetwork(world, scene, regions = null) {
  const net = new Network(), lamps = [];
  const grids = [gridNet(net, world, LINES, LINES, 0, lamps, 0)];   // Navapur (exactly as before)
  if (regions) {   // v12: the towns and the roads between them
    for (const TN of Object.values(TOWNS)) grids.push(gridNet(net, world, TN.xs, TN.zs, TN.y, lamps, 40 + grids.length * 13));
    highwayNet(net, world, regions, grids, lamps);
  }
  // All signal lamps in ONE draw call.
  const lampMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.36, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false }), lamps.length);
  const m = new THREE.Matrix4();
  lamps.forEach((p, i) => { lampMesh.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])); lampMesh.setColorAt(i, _lc.setHex(0x333333)); });
  lampMesh.instanceMatrix.needsUpdate = true;
  scene.add(lampMesh);
  net.lampMesh = lampMesh;
  return net;
}

// ---------------------------------------------------------------------------
// AI car: follows lanes, stops at red lights, brakes for anything ahead,
// pulls over for police chases. Police cars reuse it with extra orders.
// ---------------------------------------------------------------------------
export class Car {
  constructor(game, type, colorHex) {
    this.game = game;
    this.isCar = true;
    this.type = type;
    const size = VEHICLE_SIZE[type];
    this.halfL = size.l / 2;
    this.halfW = size.w / 2;
    this.rLong = this.halfL;
    this.rLat = this.halfW;
    this.vehicle = makeVehicle(type, colorHex, game.shadows);
    this.mesh = this.vehicle.group;
    this.floats = FLOATS.has(type); this.flies = FLIES.has(type); this.twoWheel = TWO_WHEEL.has(type);   // v12
    if (!this.floats && type !== 'heli') {
      this.beam = makeBeams(this.halfL, this.halfW, LIGHT_Y[type] || 0.66);
      this.beam.visible = !!(game.atmo && game.atmo.isNight);
      this.mesh.add(this.beam);
    }
    this.mesh.rotation.order = 'YXZ';   // v12: yaw, then the slope of the road (pitch)
    game.scene.add(this.mesh);
    if (game.wheels) game.wheels.add(this);

    // Autos, trucks and buses are slower; everyone varies a little.
    this.cruise = (CRUISE[type] || 11) * (0.9 + Math.random() * 0.2);
    this.accel = type === 'auto' ? 2.6 : type === 'bus' || type === 'truck' ? 2.2 : 3.5; this.brake = 8; this.corner = 6;
    this.obeySignals = true; this.pursuing = false; this.hold = false;
    this.x = 0; this.z = 0; this.yaw = 0; this.speed = 0;
    this.prev = -1; this.target = -1; this.upcoming = [];
    this.segX = 0; this.segZ = 0;
    this.direct = null; this.directStop = 0;
    this.lateral = 0; this.targetLateral = 0;
    this.overtake = 0; this.ignoreCars = 0; this.blocked = 0;
    this.sensorT = Math.random() * 0.1; this.yieldT = 0; this.yielding = false;
    this.obstacle = null; this.obstacleGap = Infinity;
    this.health = 100; this.wrecked = false;
  }

  get net() { return this.game.network; }

  init(node) {
    const N = this.net.nodes;
    this.prev = node;
    this.target = this.pickNext(node);
    this.x = N[node].x; this.z = N[node].z;
    this.segX = this.x; this.segZ = this.z;
    this.yaw = yawOf(N[this.target].x - this.x, N[this.target].z - this.z);
    this.speed = this.cruise * 0.5;
    this.slopeT = 0; this.followGround();
    this.syncMesh();
  }

  pickNext(node) {
    const opts = this.net.nodes[node].next;
    return opts.length ? pick(opts) : -1;
  }

  peekNext() {
    if (!this.upcoming.length && this.target >= 0) {
      const n = this.pickNext(this.target);
      if (n >= 0) this.upcoming.push(n);
    }
    return this.upcoming.length ? this.upcoming[0] : -1;
  }

  advance() {
    this.prev = this.target;
    this.segX = this.net.nodes[this.prev].x; this.segZ = this.net.nodes[this.prev].z;
    this.target = this.upcoming.length ? this.upcoming.shift() : this.pickNext(this.prev);
  }

  routeTo(goal) {
    if (this.target < 0 || goal < 0) return;
    const path = this.net.findPath(this.target, goal);
    if (path) this.upcoming = path.slice(1);
  }

  setDirect(x, z, stop) { this.direct = { x, z }; this.directStop = stop; }

  clearDirect() {
    if (!this.direct) return;
    this.direct = null;
    this.rejoin();
  }

  rejoin() {
    this.upcoming = [];
    this.prev = -1;
    this.segX = this.x; this.segZ = this.z;
    this.target = this.net.nearest(this.x, this.z, Math.sin(this.yaw), Math.cos(this.yaw));
  }

  stopSpeed(d) { return d <= 0 ? 0 : Math.sqrt(2 * this.brake * 0.7 * d); }

  // Bullets and crashes damage cars. A wrecked car catches fire, then EXPLODES (chain reactions!).
  takeDamage(amount, byPlayer = false, how = 'hit') {
    if (this.exploded) return;
    if (byPlayer && this.isPolice && amount > 0 && this.game.dispatch) this.game.dispatch.policeCarHit(this, how);   // v13.2: the police respond
    // v11.6: the car HE drives does not burn before 20 crashes - until then it stops at "badly damaged" (16%),
    // whatever hits it (blasts, rams, spikes, a broken engine). From crash 20 on it can catch fire as before.
    if (this.playerControlled && (this.crashes || 0) < 20) this.health = Math.max(this.health - amount, Math.min(this.health, 16));
    else this.health -= amount;
    if (byPlayer) this.lastHitByPlayer = this.game.time;
    if (this.health <= 0 && !this.wrecked) {
      this.wrecked = true; this.hold = true; this.pursuing = false;
      // v10.9: HIS car burns longer (6 s): time to hear Vikram's warning and jump out.
      this.burnT = this.playerControlled ? 6 : this.fastBurn ? 0.7 : 3.2;
      if (this.isPolice) this.state = 'patrol';
      this.riderOff();   // v12: the rider of a two-wheeler jumps off
      if (this.onWrecked) this.onWrecked();
    }
    if (this.wrecked && this.health < -70 && this.burnT > 0.3 && !this.playerControlled) this.burnT = 0.3;   // shot a lot more: it blows now
    this.damageLook();
  }

  // v13: dents and cracked glass you can see (below 75% health), smashed below 40%. Glass bursts out when it gets worse.
  damageLook() {
    const b = this.vehicle && this.vehicle.body, m = b && b.material;
    if (!m || this.exploded || !m.userData || m.userData.paint === undefined || FLIES.has(this.type)) return;
    const lvl = this.health < 40 ? 2 : this.health < 75 ? 1 : 0, was = m.userData.dmg || 0;
    if (lvl === was) return;
    b.material = carMaterial(m.userData.paint, lvl);
    if (lvl > was) {
      const g = this.game, cam = g.camera.position;
      if (Math.hypot(cam.x - this.x, cam.z - this.z) < 70) {
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), y = (this.y || 0) + 1.25;
        for (let k = 0; k < (lvl === 2 ? 26 : 14); k++) {
          const e = Math.random() < 0.5 ? 1 : -1, s = (Math.random() - 0.5) * 2;
          g.fx.sparks.emit(this.x + fx * this.halfL * 0.35 * e - fz * this.halfW * s, y + Math.random() * 0.3, this.z + fz * this.halfL * 0.35 * e + fx * this.halfW * s,
            (Math.random() - 0.5) * 3, 0.5 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.75, 0.85, 0.95, 0.5 + Math.random() * 0.4);
        }
        if (g.audio.glass) g.audio.glass(Math.max(0.25, 1 - Math.hypot(cam.x - this.x, cam.z - this.z) / 70));
      }
    }
  }

  // v12: an AI two-wheeler shows its rider; a parked / stolen / wrecked one does not.
  riderOff() {
    const b = this.vehicle && this.vehicle.body, e = b && b.userData.emptyGeo;
    if (e && b.geometry !== e) b.geometry = e;
  }

  explode() {
    if (this.exploded) return;
    const g = this.game;
    this.exploded = true; this.speed = 0;
    const byPlayer = g.time - (this.lastHitByPlayer ?? -99) < 8 || this.playerControlled;
    g.fx.explosion(this.x, (this.y || 0) + 0.9, this.z, 1);
    g.blast(this.x, this.z, 8, this, byPlayer);
    // Burnt shell: black and charred, lights out, it hops up and crashes down.
    if (this.beam) { this.mesh.remove(this.beam); this.beam = null; }
    this.mesh.traverse((o) => { if (o.isMesh) { o.material = BURNT; o.castShadow = false; } });
    this.hopT = 0;
    if (this.onExploded) this.onExploded();
    if (this.isPolice && byPlayer && g.rewards) { g.rewards.event('POLICE CAR DESTROYED', 300, 25); g.emit('policecar'); }
    if (this.isPolice && byPlayer && !this.playerControlled && g.dispatch) g.dispatch.crime('wreck_police', this.x, this.z);   // v13.2
    g.emit('explosion');
  }

  update(dt) {
    if (this.health < 45) {
      this.smokeT = (this.smokeT || 0) - dt;
      if (this.smokeT <= 0) {
        const crit = this.health <= 15;   // v10.9: about to blow - thick black smoke (you can SEE the danger)
        this.smokeT = this.wrecked ? 0.06 : crit ? 0.09 : 0.15;
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        const ex = this.x + fx * (this.halfL - 0.6), ez = this.z + fz * (this.halfL - 0.6), ey = 1.2 + (this.y || 0);
        this.game.fx.smoke(ex, ey, ez, this.wrecked || crit);
        if (this.wrecked && !this.exploded) this.game.fx.carFire(ex, ey - 0.3, ez);
      }
    }
    if (this.wrecked && !this.exploded) { this.burnT -= dt; if (this.burnT <= 0) this.explode(); }
    if (this.hopT !== undefined && this.hopT < 1.2) {
      this.hopT += dt;
      const k = Math.min(1, this.hopT / 1.2);
      this.mesh.position.y = ROAD_TOP + (this.y || 0) + Math.sin(k * Math.PI) * 1.6 * (1 - k * 0.3);
      this.mesh.rotation.z = Math.sin(k * Math.PI) * 0.5 * (this.hopSide || (this.hopSide = Math.random() < 0.5 ? 1 : -1));
      if (this.hopT >= 1.2) { this.mesh.position.y = ROAD_TOP + (this.y || 0); this.mesh.rotation.z = 0.08 * this.hopSide; }
      return;
    }
    if (this.playerControlled || this.parked) return;   // the player is driving / left it parked (see driving.js)
    if (this.wrecked) { this.speed = 0; return; }
    const N = this.net.nodes;
    let desired = this.cruise;
    let aimX, aimZ;
    const fastK = this.target >= 0 && N[this.target] && N[this.target].fast;   // v12: open highway - drive faster
    if (fastK && !this.pursuing) desired *= fastK;

    if (this.direct) {
      aimX = this.direct.x; aimZ = this.direct.z;
      desired = Math.min(desired, this.stopSpeed(dist(this.x, this.z, aimX, aimZ) - this.directStop));
      // Big turn ahead: slow down first (no impossible spins).
      const off = Math.abs(angleDiff(this.yaw, yawOf(aimX - this.x, aimZ - this.z)));
      desired = Math.min(desired, lerp(this.cruise, 7, clamp(off / (80 * DEG), 0, 1)));
    } else {
      if (this.target < 0) this.rejoin();
      if (this.target < 0) return;
      let seg = this.segDir();
      let tp = this.targetPoint(seg);
      let d = dist(this.x, this.z, tp.x, tp.z);
      let mustStop = this.obeySignals && this.net.mustStop(this.target, this.game.time);
      const passed = (this.x - tp.x) * seg.x + (this.z - tp.z) * seg.z > 0;
      if (passed || (d < 2.5 && !mustStop)) {
        this.advance();
        if (this.target < 0) return;
        seg = this.segDir(); tp = this.targetPoint(seg);
        d = dist(this.x, this.z, tp.x, tp.z);
        mustStop = this.obeySignals && this.net.mustStop(this.target, this.game.time);
      }
      aimX = tp.x; aimZ = tp.z;

      // Slow down before a turn.
      const nx = this.peekNext();
      if (nx >= 0) {
        const T = N[this.target], X = N[nx];
        const ndx = X.x - T.x, ndz = X.z - T.z, nl = Math.hypot(ndx, ndz) || 1;
        const cos = (seg.x * ndx + seg.z * ndz) / nl;
        if (cos < Math.cos(25 * DEG)) {
          desired = Math.min(desired, lerp(this.corner, this.cruise, clamp((d - 6) / 19, 0, 1)));
        }
      }
      // Red / yellow light: stop at the line if we still can.
      if (mustStop && (this.speed * this.speed) / (2 * this.brake) < d + 1) {
        desired = Math.min(desired, this.stopSpeed(d - 0.5));
      }
    }

    // Look ahead for anything in the way.
    this.sensorT -= dt;
    if (this.sensorT <= 0) { this.sensorT = 0.1; this.sense(); }
    if (this.obstacle && !(this.bypassT > 0 && this.obstacle === this.bypassing)) desired = Math.min(desired, this.stopSpeed(this.obstacleGap - 2));
    if (this.bypassT > 0) desired = Math.min(desired, 4);   // creep round the stuck car

    const blockedByCar = this.obstacle && this.obstacle.isCar;
    this.blocked = this.obstacle && this.speed < 0.5 ? this.blocked + dt : 0;
    if (blockedByCar && this.blocked > 4) {
      const ob = this.obstacle;
      // Waiting in a queue is normal. Only a car that will never move (crashed, parked, held) is driven
      // round on the other side; two cars blocking each other (a real deadlock) squeeze past.
      if (ob.hold || ob.parked || ob.wrecked || ob.exploded) { this.bypassT = 4; this.bypassing = ob; this.blocked = 0; }
      else if (ob.obstacle === this || this.blocked > 25) { this.ignoreCars = 1.5; this.blocked = 0; }
    }
    if (this.bypassT > 0) this.bypassT -= dt;
    // Someone standing in front of the car: a honk now and then (Indian traffic!) - not non-stop.
    if (this.hornT > 0) this.hornT -= dt;
    if (this.obstacle === this.game.player && this.blocked > 1.5 && !(this.hornT > 0)) {
      this.hornT = 4 + Math.random() * 4;
      const cam = this.game.camera.position;
      this.game.audio.horn(1 - dist(this.x, this.z, cam.x, cam.z) / 50);
    }
    if (this.ignoreCars > 0) this.ignoreCars -= dt;

    if (this.pursuing) {
      // Police: use the other lane to get past slow traffic.
      if (blockedByCar && this.speed < 3) this.overtake = 3;
      this.overtake -= dt;
      this.targetLateral = this.overtake > 0 ? -3.8 : 0;
    } else {
      // Traffic: pull over to the left for a police chase coming from behind.
      this.yieldT -= dt;
      if (this.yieldT <= 0) { this.yieldT = 0.3; this.yielding = this.pursuerBehind(); }
      this.targetLateral = this.bypassT > 0 ? -3.6 : this.yielding ? 1.6 : 0;
      if (this.yielding) desired = Math.min(desired, 1.5);
    }
    this.lateral = moveTowards(this.lateral, this.targetLateral, 2.5 * dt);
    if (this.hold) desired = 0;

    let rate = desired > this.speed ? this.accel : this.brake;
    if (this.obstacle && this.obstacleGap < 3) rate = this.brake * 2;
    this.speed = moveTowards(this.speed, Math.max(0, desired), rate * dt);

    // Steer: a faster car turns faster; a stopped car cannot spin on the spot.
    const tx = aimX - this.x, tz = aimZ - this.z;
    if (tx * tx + tz * tz > 0.04 && this.speed > 0.1) {
      const turnRate = Math.min(140, Math.max(25, this.speed * 14)) * DEG;
      this.yaw = rotateTowards(this.yaw, yawOf(tx, tz), turnRate * dt);
    }
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    this.followGround();
    this.syncMesh();
  }

  // v12: out on the highways the land goes up and down (ghat roads, the bridges): stay on it, tilt with it.
  followGround() {
    if (inNavapur(this.x, this.z)) {
      if (this.offGrid) { this.offGrid = false; this.y = 0; this.mesh.rotation.x = 0; }
      return;
    }
    const W = this.game.world;
    this.offGrid = true;
    this.y = W.groundAt(this.x, this.z, this.y);
    this.slopeT = (this.slopeT || 0) - 1;
    if (this.slopeT <= 0) {
      this.slopeT = 4;
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), L = this.halfL * 0.8;
      const hF = W.groundAt(this.x + fx * L, this.z + fz * L, this.y), hB = W.groundAt(this.x - fx * L, this.z - fz * L, this.y);
      this.pitch = clamp(-Math.atan2(hF - hB, 2 * L), -0.4, 0.4);
    }
    this.mesh.rotation.x = this.pitch || 0;
  }

  sense() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const range = 3 + this.speed * 1.1;
    let best = Infinity, hit = null;
    for (const o of this.game.agents) {
      if (o === this || o.inactive) continue;
      if (this.ignoreCars > 0 && o.isCar) continue;
      const dx = o.x - this.x, dz = o.z - this.z;
      const along = dx * fx + dz * fz;
      if (along <= 0) continue;
      const lat = Math.abs(-dx * fz + dz * fx);
      if (lat > this.halfW * 0.85 + o.rLat) continue;
      const gap = along - this.halfL - o.rLong;
      if (gap < range && gap < best) { best = gap; hit = o; }
    }
    this.obstacle = hit;
    this.obstacleGap = best;
  }

  pursuerBehind() {
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    for (const p of this.game.policeCars) {
      if (!p.pursuing) continue;
      const dx = p.x - this.x, dz = p.z - this.z;
      if (dx * dx + dz * dz < 625 && dx * fx + dz * fz < 0) return true;
    }
    return false;
  }

  segDir() {
    const T = this.net.nodes[this.target];
    let dx = T.x - this.segX, dz = T.z - this.segZ;
    const l = Math.hypot(dx, dz);
    if (l < 0.01) return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
    return { x: dx / l, z: dz / l };
  }

  // Target node, moved sideways when pulling over (+, left) or overtaking (-, right).
  targetPoint(seg) {
    const T = this.net.nodes[this.target];
    return { x: T.x + seg.z * this.lateral, z: T.z - seg.x * this.lateral };
  }

  syncMesh() {
    this.mesh.position.set(this.x, ROAD_TOP + (this.y || 0), this.z);
    this.mesh.rotation.y = this.yaw;
  }
}

export function randomTrafficType() { return pick(TRAFFIC_TYPES); }
export function randomCarColor() { return pick(CAR_COLORS); }

// ---------------------------------------------------------------------------
// Pedestrians: walk round the blocks, keep left, run from police chases.
// ---------------------------------------------------------------------------
export function buildLoops() {
  const loops = [];
  const mid = FOOT_W / 2;
  for (let i = 0; i < LINES.length - 1; i++) for (let j = 0; j < LINES.length - 1; j++) {
    const x0 = LINES[i] + HALF_ROAD + mid, x1 = LINES[i + 1] - HALF_ROAD - mid;
    const z0 = LINES[j] + HALF_ROAD + mid, z1 = LINES[j + 1] - HALF_ROAD - mid;
    const loop = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    loop.block = [i, j];
    loops.push(loop);
  }
  const r = LINES[LINES.length - 1] + HALF_ROAD + mid;
  loops.push([[-r, -r], [r, -r], [r, r], [-r, r]]);
  // v12: the town blocks of Sagarpet and Rajgarh (people walk round them at the town's height; no road crossing).
  for (const T of Object.values(TOWNS)) for (let i = 0; i < T.xs.length - 1; i++) for (let j = 0; j < T.zs.length - 1; j++) {
    const x0 = T.xs[i] + HALF_ROAD + mid, x1 = T.xs[i + 1] - HALF_ROAD - mid, z0 = T.zs[j] + HALF_ROAD + mid, z1 = T.zs[j + 1] - HALF_ROAD - mid;
    const loop = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    loop.y = T.y; loop.town = T.name;
    loops.push(loop);
  }
  return loops;
}

export class Pedestrian {
  constructor(game, loop, startPos, target, dir) {
    this.game = game;
    this.loop = loop;
    this.target = target;
    this.dir = dir;
    this.x = startPos[0]; this.z = startPos[1];
    this.yaw = 0;
    this.rLong = 0.3; this.rLat = 0.3; this.radius = 0.3;
    this.walk = 1.1 + Math.random() * 0.5;
    this.side = 0.5 + Math.random() * 0.4;   // keep left
    this.panic = 0; this.wait = 0; this.senseT = Math.random() * 0.2; this.blocked = false;
    this.rig = randomPersonRig(game.shadows);
    this.mesh = this.rig.root;
    game.scene.add(this.mesh);
    this.speed = 0;
    this.health = 40; this.dead = false; this.groundY = FOOT_TOP;
  }

  // Run away from danger (gunshots, police chase).
  panicFrom(x, z) {
    if (this.dead) return;
    if (this.panic <= 0) { this.fleeFrom(x, z); if (this.game.folk) this.game.folk.onPanic(this, x, z); }
    this.panic = 6;
  }

  takeDamage(amount, byPlayer, fromX = this.x, fromZ = this.z) {
    if (this.dead) return;
    this.health -= amount;
    if (this.health > 0 && this.rig.hit) this.rig.hit(fromX, fromZ, amount);   // v13: flinch
    if (this.health <= 0) {
      this.dead = true; this.deadT = 0;
      this.rig.die(this.x - fromX, this.z - fromZ);
      if (byPlayer) this.game.dispatch.crime('kill_ped', this.x, this.z);
      this.game.alarm(this.x, this.z, 30);
    }
  }

  point(i) { const n = this.loop.length; return this.loop[((i % n) + n) % n]; }

  update(dt) {
    const g = this.game, P = g.player;
    if (this.dead) {
      this.deadT += dt;
      this.rig.update(dt, dist(this.x, this.z, g.camera.position.x, g.camera.position.z));
      if (this.deadT > 25) this.respawnElsewhere();
      return;
    }
    // Too far from the player: come back near him.
    this.farT = (this.farT || 0) - dt;
    if (this.farT <= 0) {
      this.farT = 1 + Math.random();
      if (dist(this.x, this.z, P.x, P.z) > 120 && this.respawnElsewhere()) return;
    }

    if (holdAndPush(this, dt, dist(this.x, this.z, g.camera.position.x, g.camera.position.z))) return;
    if (g.dispatch.active && dist(this.x, this.z, P.x, P.z) < 14) this.panicFrom(P.x, P.z);
    this.panic -= dt;
    const panicking = this.panic > 0;

    const from = this.point(this.target - this.dir), to = this.point(this.target);
    let sx = to[0] - from[0], sz = to[1] - from[1];
    const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
    if (this.crossing) { this.crossRoad(dt, panicking); return; }
    const tx = to[0] + sz * this.side, tz = to[1] - sx * this.side;   // left of walking direction
    if (dist(this.x, this.z, tx, tz) < 0.6) {
      // At a street corner: sometimes cross the road at the zebra crossing to the next block.
      if (!panicking && Math.random() < 0.4 && this.startCrossing()) return;
      this.target += this.dir; return;
    }

    // Someone in the way? Wait, then try the other side.
    this.senseT -= dt;
    if (this.senseT <= 0) {
      this.senseT = 0.2;
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      this.blocked = false;
      for (const o of g.walkers) {
        if (o === this || o.inactive) continue;
        const dx = o.x - this.x, dz = o.z - this.z;
        const along = dx * fx + dz * fz;
        if (along > 0 && along < 1.1 && Math.abs(-dx * fz + dz * fx) < 0.6) { this.blocked = true; break; }
      }
      // A car parked on the footpath ahead: step round it.
      for (const c of g.cars) {
        if (!c.parked || c.inactive) continue;
        const dx = c.x - this.x, dz = c.z - this.z;
        if (dx * dx + dz * dz > 49) continue;
        const along = dx * sx + dz * sz;
        if (along < -c.halfL - 0.5 || along > c.halfL + 4) continue;
        const carOff = (c.x - to[0]) * sz - (c.z - to[1]) * sx;   // where the car is, measured like "side"
        const lo = carOff - c.halfW - 0.55, hi = carOff + c.halfW + 0.55;
        if (this.side > lo && this.side < hi) {
          this.side = Math.max(-1.7, Math.min(1.7, Math.abs(this.side - lo) < Math.abs(hi - this.side) ? lo : hi));
          this.avoidT = 2.2;
        }
      }
      if (this.avoidT > 0) { this.avoidT -= 0.2; if (this.avoidT <= 0) this.side = 0.5 + Math.random() * 0.4; }
    }
    let speed = panicking ? 4.2 : this.walk;
    if (this.blocked && !panicking) {
      speed = 0; this.wait += dt;
      if (this.wait > 1.5) { this.side = this.side > 0 ? -0.4 : 0.8; this.wait = 0; }
    } else this.wait = 0;

    this.yaw = rotateTowards(this.yaw, yawOf(tx - this.x, tz - this.z), 6.3 * dt);
    this.speed = moveTowards(this.speed, speed, 6 * dt);
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    const fy = (this.loop.y || 0) + FOOT_TOP;   // v12: town footpaths (Rajgarh is up in the hills)
    this.groundY += (fy - this.groundY) * Math.min(1, dt * 10);
    this.mesh.position.set(this.x, this.groundY, this.z);
    this.mesh.rotation.y = this.yaw;
    this.rig.setMotion(this.speed);
    this.rig.update(dt, dist(this.x, this.z, g.camera.position.x, g.camera.position.z));
  }

  // Corner reached: pick the zebra crossing to a neighbouring block (if there is one).
  startCrossing() {
    const loop = this.loop, b = loop.block;
    if (!b) return false;
    const n = this.game.pedLoops, L = LINES.length - 1;
    const c = ((this.target % 4) + 4) % 4;
    const NB = [[[-1, 0, 1], [0, -1, 3]], [[1, 0, 0], [0, -1, 2]], [[0, 1, 1], [1, 0, 3]], [[0, 1, 0], [-1, 0, 2]]][c];
    const opts = NB.filter(([di, dj]) => b[0] + di >= 0 && b[0] + di < L && b[1] + dj >= 0 && b[1] + dj < L);
    if (!opts.length) return false;
    const [di, dj, corner] = opts[Math.floor(Math.random() * opts.length)];
    const next = n[(b[0] + di) * L + (b[1] + dj)];
    if (!next || !next.block) return false;
    const A = loop[c], B = next[corner];
    // Walk on the zebra stripes (a little off the corner, towards the road).
    const off = 0.4 * (Math.random() < 0.5 ? 1 : -1);
    const along = Math.abs(A[0] - B[0]) > Math.abs(A[1] - B[1]);
    this.crossing = { ax: along ? A[0] : A[0] + off, az: along ? A[1] + off : A[1], bx: along ? B[0] : B[0] + off, bz: along ? B[1] + off : B[1],
      next, corner, wait: 0, go: false };
    return true;
  }

  crossRoad(dt, panicking) {
    const g = this.game, C = this.crossing;
    // Step 1: walk to the kerb. Step 2: wait for a gap in the traffic. Step 3: cross.
    let tx = C.go ? C.bx : C.ax, tz = C.go ? C.bz : C.az;
    let speed = panicking ? 4.2 : this.walk * (C.go ? 1.15 : 1);
    if (!C.go && dist(this.x, this.z, tx, tz) < 0.5) {
      speed = 0; C.wait += dt;
      const mx = (C.ax + C.bx) / 2, mz = (C.az + C.bz) / 2;
      const busy = g.cars.some((c) => !c.parked && !c.inactive && (c.speed > 1.5 || c.playerControlled) && Math.abs(c.x - mx) < 16 && Math.abs(c.z - mz) < 16);
      if (!busy || C.wait > 7 || panicking) C.go = true;
      this.yaw = rotateTowards(this.yaw, yawOf(C.bx - this.x, C.bz - this.z), 4 * dt);
    }
    if (C.go) { tx = C.bx; tz = C.bz; }
    if (C.go && dist(this.x, this.z, C.bx, C.bz) < 0.6) {
      // Arrived on the other side: carry on round the new block.
      this.loop = C.next; this.dir = Math.random() < 0.5 ? 1 : -1;
      this.target = C.corner + this.dir; this.crossing = null;
      return;
    }
    if (speed > 0) this.yaw = rotateTowards(this.yaw, yawOf(tx - this.x, tz - this.z), 6.3 * dt);
    this.speed = moveTowards(this.speed, speed, 6 * dt);
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    // Road is lower than the footpath.
    const onRoad = this.game.world.groundAt(this.x, this.z) < FOOT_TOP * 0.5;
    this.groundY += ((onRoad ? ROAD_TOP : FOOT_TOP) - this.groundY) * Math.min(1, dt * 10);
    this.mesh.position.set(this.x, this.groundY, this.z);
    this.mesh.rotation.y = this.yaw;
    this.rig.setMotion(this.speed);
    this.rig.update(dt, dist(this.x, this.z, g.camera.position.x, g.camera.position.z));
  }

  // Quietly come back as a new person somewhere near the player, but out of sight
  // (the city is big: people are only simulated around Vikram).
  respawnElsewhere() {
    const g = this.game, cam = g.camera.position, P = g.player;
    const loops = g.pedLoops;
    for (let tries = 0; tries < 12; tries++) {
      const loop = loops[Math.floor(Math.random() * loops.length)];
      const i = Math.floor(Math.random() * loop.length);
      const A = loop[i], B = loop[(i + 1) % loop.length], t = Math.random();
      const x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
      const d = dist(x, z, P.x, P.z);
      if (d < 45 || d > 95 || dist(x, z, cam.x, cam.z) < 40) continue;
      g.scene.remove(this.mesh);
      this.rig.dispose();   // the old body is gone for good
      this.rig = randomPersonRig(g.shadows);
      this.mesh = this.rig.root;
      g.scene.add(this.mesh);
      this.loop = loop; this.x = x; this.z = z;
      this.dir = Math.random() < 0.5 ? 1 : -1;
      this.target = this.dir === 1 ? i + 1 : i;
      this.dead = false; this.health = 40; this.panic = 0; this.speed = 0; this.crossing = null; this.groundY = (loop.y || 0) + FOOT_TOP;
      this.walkBase = undefined; this.talks = 0; this.stopT = undefined; this.stuckX = undefined; this.holdT = 0;
      // A brand new person: new name, full wallet, has not seen anything.
      this.profile = null; this.seed = undefined; this.robbed = false; this.robbedT = 0; this.given = false; this.alert = false;
      return true;
    }
    this.deadT = Math.min(this.deadT || 0, 15);
    return false;
  }

  fleeFrom(px, pz) {
    const ahead = this.point(this.target), behind = this.point(this.target - this.dir);
    if (dist(behind[0], behind[1], px, pz) > dist(ahead[0], ahead[1], px, pz)) {
      const old = this.dir;
      this.dir = -this.dir;
      this.target -= old;   // turn round: the point we came from is the new target
    }
  }
}

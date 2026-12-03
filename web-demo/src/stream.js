// v12 STREAMING + LEVEL OF DETAIL - keeps a big open world fast on budget phones.
//   CHUNKS   the world is cut into 200 x 200 m chunks. Navapur's chunks always exist (they are small); the new
//            areas (regions.js) are BUILT when you come near and THROWN AWAY when you are far (memory).
//   LOD      near chunks: full detail. Mid chunks: only big shapes (walls, glass, roads) - no signs, lamps,
//            bunting, trees. Past the fog: nothing at all (it could not be seen anyway).
//   PEOPLE   at most 40 people move near the player (street sellers, bench sitters, walkers); the rest wait,
//            hidden, until you come near again. Traffic: at most 20 cars (main.js COUNTS).
//   SPEED    dynamic resolution: when the phone cannot keep 30 FPS the picture is drawn a little smaller
//            (and sharper again when there is time). An FPS counter can be shown (Settings).
import * as THREE from 'three';

// Distances (metres) by graphics level: small parts, big walls, the new areas' build radius.
export const LOD = {
  low: { detail: 150, big: 380, load: 430, people: 30, walkers: 14, spots: 8, pr: 1, minPr: 0.6 },
  medium: { detail: 220, big: 520, load: 560, people: 36, walkers: 18, spots: 10, pr: 1.35, minPr: 0.7 },
  high: { detail: 320, big: 680, load: 700, people: 40, walkers: 20, spots: 10, pr: 2, minPr: 0.8 },
};

// Distance from a point to a box on the ground (0 inside).
function boxDist(x, z, b) {
  const dx = Math.max(b.min.x - x, 0, x - b.max.x), dz = Math.max(b.min.z - z, 0, z - b.max.z);
  return Math.hypot(dx, dz);
}

export class Streamer {
  constructor(game) {
    this.game = game;
    this.L = LOD[game.quality] || LOD.medium;
    this.items = (game.world.chunkMeshes || []).slice();
    this.t = 0; this.pt = 0;
    this.regions = null;   // set by regions.js (the new cities, highways, island)
    this.fps = 60; this.slowT = 0; this.fastT = 0;
    this.maxPr = Math.min(window.devicePixelRatio || 1, this.L.pr);
    this.pr = this.maxPr;
    this.fpsEl = document.getElementById('fps');
    this.frames = 0; this.fpsT = 0;
    this.stats = { chunksOn: 0, chunksOff: 0, peopleOn: 0, peopleOff: 0 };
  }

  // How far the camera can see now (fog, plus more from high up in a helicopter).
  viewDist() {
    const g = this.game, fog = g.scene.fog;
    return Math.min(this.L.big, fog ? fog.far + 40 : this.L.big);
  }

  update(dt, rawDt) {
    this.measure(rawDt);
    this.t -= dt;
    if (this.t <= 0) { this.t = 0.2; this.lod(); }
    this.pt -= dt;
    if (this.pt <= 0) { this.pt = 0.5; this.budget(); }
    if (this.regions) this.regions.stream(this.game.camera.position, this.viewDist());
  }

  // Navapur chunks: near = all, mid = big shapes only, far = nothing.
  lod() {
    const g = this.game, cam = g.camera.position, view = this.viewDist();
    const high = Math.max(0, cam.y - 30);   // from a helicopter you see further
    const detail = this.L.detail + high * 1.5, far = view + high;
    let on = 0, off = 0;
    for (const it of this.items) {
      const d = boxDist(cam.x, cam.z, it.box);
      const vis = d < (it.detail ? detail : far);
      if (it.mesh.visible !== vis) it.mesh.visible = vis;
      if (vis) on++; else off++;
    }
    this.stats.chunksOn = on; this.stats.chunksOff = off;
  }

  // At most N people near the player move and are drawn; far street sellers / bench sitters wait hidden.
  budget() {
    const g = this.game, P = g.player;
    if (!P) return;
    const cap = this.L.people;
    const walkers = g.peds.filter((p) => !p.dead).length;
    const free = [];
    for (const a of g.ambient) {
      if (!a.home || a.dead || a.follower || a.temp) continue;   // only street life (fixed places) can wait
      free.push(a);
    }
    let spots = 0;
    for (const a of g.ambient) if (!a.home && !a.temp && !a.follower && !a.dead && a.spotLife) spots++;
    const room = Math.max(0, cap - walkers - spots);
    for (const a of free) a._d = (a.x - P.x) ** 2 + (a.z - P.z) ** 2;
    free.sort((a, b) => a._d - b._d);
    let on = 0, off = 0;
    free.forEach((a, i) => {
      const sleep = i >= room || a._d > 160 * 160;
      if (!!a.sleep !== sleep) {
        a.sleep = sleep;
        if (a.mesh) a.mesh.visible = !sleep;
      }
      if (sleep) off++; else on++;
    });
    this.stats.peopleOn = walkers + spots + on; this.stats.peopleOff = off;
  }

  // FPS meter + dynamic resolution (the picture gets a little smaller when the phone is too slow).
  measure(raw) {
    if (!(raw > 0)) return;
    this.fps += (1 / raw - this.fps) * Math.min(1, raw * 2);
    this.frames++; this.fpsT += raw;
    const g = this.game;
    if (g.mode === 'play') {
      if (this.fps < 27) { this.slowT += raw; this.fastT = 0; } else if (this.fps > 52) { this.fastT += raw; this.slowT = 0; } else { this.slowT = 0; this.fastT = 0; }
      if (this.slowT > 3 && this.pr > this.L.minPr) { this.setPr(Math.max(this.L.minPr, this.pr - 0.15)); this.slowT = 0; }
      if (this.fastT > 8 && this.pr < this.maxPr) { this.setPr(Math.min(this.maxPr, this.pr + 0.1)); this.fastT = 0; }
    }
    if (this.fpsT >= 0.5) {
      const shown = Math.round(this.frames / this.fpsT);
      this.frames = 0; this.fpsT = 0;
      this.shownFps = shown;
      if (this.fpsEl && !this.fpsEl.classList.contains('hidden')) {
        const info = g.renderer.info.render;
        this.fpsEl.textContent = `${shown} FPS · ${info.calls} draws · ${Math.round(info.triangles / 1000)}k tris`;
        this.fpsEl.style.color = shown >= 30 ? '#7dff8a' : shown >= 24 ? '#ffd54a' : '#ff6b6b';
      }
    }
  }

  setPr(pr) {
    const g = this.game;
    this.pr = Math.round(pr * 100) / 100;
    g.renderer.setPixelRatio(this.pr);
    g.renderer.setSize(window.innerWidth, window.innerHeight);
    if (g.composer) g.composer.setSize(window.innerWidth, window.innerHeight);
  }

  showFps(on) { if (this.fpsEl) this.fpsEl.classList.toggle('hidden', !on); }

  // For the test robots: what is being drawn right now.
  report() {
    const g = this.game, info = g.renderer.info.render;
    return { fps: this.shownFps || Math.round(this.fps), calls: info.calls, tris: info.triangles, pr: this.pr, ...this.stats,
      cars: g.cars.filter((c) => !c.parked && !c.inactive && !c.playerControlled && !c.wrecked).length,
      tiles: this.regions ? this.regions.loadedCount() : 0 };
  }
}

// ---------- Instancing (v12): one draw call for every tree, lamp, hut... of one kind ----------
// A pool: tiles take slots when they are built and give them back when they are thrown away.
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export class InstancePool {
  constructor(scene, geo, mat, max, opts = {}) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !!opts.shadow; this.mesh.receiveShadow = !!opts.receive;
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, ZERO);
    if (opts.colors) { const c = new THREE.Color(1, 1, 1); for (let i = 0; i < max; i++) this.mesh.setColorAt(i, c); }
    this.mesh.count = 0;
    this.max = max; this.free = []; this.used = 0;
    scene.add(this.mesh);
  }
  take(matrix, color) {
    const i = this.free.length ? this.free.pop() : this.used < this.max ? this.used++ : -1;
    if (i < 0) return -1;
    this.mesh.setMatrixAt(i, matrix);
    if (color && this.mesh.instanceColor) this.mesh.setColorAt(i, color);
    this.mesh.count = this.used;
    this.dirty = true;
    return i;
  }
  give(i) {
    if (i < 0) return;
    this.mesh.setMatrixAt(i, ZERO);
    this.free.push(i);
    this.dirty = true;
  }
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

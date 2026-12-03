// v11 PLATFORMS - things Vikram can stand on above the street: rooftops, the local train roof, fort steps,
// cable cars, the giant wheel, a ferry deck, crane and clock tower stairs. Each one is an axis-aligned box
// with a top height; some MOVE (train, cable cars, wheel gondolas, swings) and carry whoever stands on them.
// Cheap on phones: a handful of boxes, checked only while a mission has built some.
export class Platforms {
  constructor(g) { this.g = g; this.list = []; this.t = 0; }

  // o: { x, z, w, d, top, thick?, solid?, move?(t, dt, p) -> { x, z, top }, mesh?, meshY?, tag? }
  add(o) {
    const p = {
      x: o.x, z: o.z, w: o.w, d: o.d, top: o.top, bottom: o.bottom ?? o.top - (o.thick ?? 0.6), solid: o.solid !== false,
      move: o.move || null, mesh: o.mesh || null, meshY: o.meshY ?? 0, riders: [], dx: 0, dz: 0, dy: 0, tag: o.tag || null, free: !!o.free,   // free: a roof made for climbing (removed when far)
      keep: !!o.keep,   // v12: part of the world (the ferry): stays when a mission ends
    };
    this.bounds(p);
    this.list.push(p);
    return p;
  }
  bounds(p) { p.x0 = p.x - p.w / 2; p.x1 = p.x + p.w / 2; p.z0 = p.z - p.d / 2; p.z1 = p.z + p.d / 2; }
  remove(p) { this.list = this.list.filter((q) => q !== p); }
  clear() { this.list = this.list.filter((p) => p.keep); this.t = 0; }

  // Moving platforms move first (before Vikram), so he rides along without sliding off.
  update(dt) {
    if (!this.list.length) return;
    this.t += dt;
    for (const p of this.list) {
      if (!p.move) { p.dx = p.dz = p.dy = 0; continue; }
      let q;
      try { q = p.move(this.t, dt, p); } catch (e) { q = null; }
      if (!q) { p.dx = p.dz = p.dy = 0; continue; }
      p.dx = q.x - p.x; p.dz = q.z - p.z; p.dy = q.top - p.top;
      p.x = q.x; p.z = q.z; p.top = q.top; p.bottom += p.dy;
      this.bounds(p);
      if (p.mesh) p.mesh.position.set(p.x, p.top + p.meshY, p.z);
      for (const r of p.riders) {
        if (!r || r.dead || r.removed) continue;
        r.x += p.dx; r.z += p.dz;
        if (r.fixedY != null) r.fixedY = p.top;
      }
    }
  }

  // The highest platform top under (x, z) that something at height y can stand on (it may step up a little).
  under(x, z, y, step = 0.45) {
    let best = null;
    for (const p of this.list) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1 || p.top > y + step) continue;
      if (!best || p.top > best.top) best = p;
    }
    return best;
  }

  // Ledge grab: falling just short of a platform edge (a little below its top) pulls you up onto it.
  // Makes rooftop jumps forgiving on a phone. Returns the platform, or null.
  mantle(o, r, y, vy) {
    if (vy > 1) return null;
    for (const p of this.list) {
      if (y > p.top + 0.05 || y < p.top - 0.75) continue;
      if (o.x < p.x0 - r - 0.35 || o.x > p.x1 + r + 0.35 || o.z < p.z0 - r - 0.35 || o.z > p.z1 + r + 0.35) continue;
      // only a jump TOWARD it is caught: walking off a roof edge on purpose lets you drop down
      const nx = Math.max(p.x0, Math.min(o.x, p.x1)) - o.x, nz = Math.max(p.z0, Math.min(o.z, p.z1)) - o.z;
      if ((nx || nz) && (o.vx || 0) * nx + (o.vz || 0) * nz <= 0) continue;
      o.x = Math.max(p.x0 + r * 0.6, Math.min(p.x1 - r * 0.6, o.x)); o.z = Math.max(p.z0 + r * 0.6, Math.min(p.z1 - r * 0.6, o.z));
      return p;
    }
    return null;
  }

  // Solid sides: walking into a step or a wall below its top pushes you back out.
  collide(o, r, y, step = 0.45) {
    for (const p of this.list) {
      if (!p.solid || y >= p.top - step || y + 1.7 < p.bottom) continue;
      const cx = Math.max(p.x0, Math.min(o.x, p.x1)), cz = Math.max(p.z0, Math.min(o.z, p.z1));
      const dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); o.x += (dx / d) * (r - d); o.z += (dz / d) * (r - d); continue; }
      const L = o.x - p.x0, R = p.x1 - o.x, D = o.z - p.z0, U = p.z1 - o.z, m = Math.min(L, R, D, U);
      if (m === L) o.x = p.x0 - r; else if (m === R) o.x = p.x1 + r; else if (m === D) o.z = p.z0 - r; else o.z = p.z1 + r;
    }
  }
}

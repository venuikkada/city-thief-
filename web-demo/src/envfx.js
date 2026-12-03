// v13 ENVIRONMENT extras - all made in code, nothing to download:
//   - wind in the trees, palms and bushes (stronger in rain and storms, with gusts)
//   - rain drops on the camera lens when it rains
//   - morning sea mist near the coast and a warm heat haze at noon (live clock only)
//   - ONE small particle atlas (leaf, marigold petal, glow, powder puff) for falling leaves, fireflies at
//     night in the countryside, spray at the Kaala Dweep waterfall, Holi colours and Diwali fireworks
//   - festival days: every few game days the city celebrates HOLI (colours by day) or DIWALI (fireworks at night)
import * as THREE from 'three';
import { PLACES } from './geo.js';

export const WIND = { uTime: { value: 0 }, uWind: { value: 0.35 } };
const WDX = 0.8, WDZ = 0.6;   // the wind blows this way

// Make an instanced plant material sway: amt = how far (per local unit of height), base = local height of the
// trunk top (0 below), radial = sway by distance from the middle (palm fronds) instead of height.
export function windify(mat, amt = 0.05, base = 1, radial = false) {
  const h = radial ? 'length(position.xz) * 0.6 + max(0.0, position.y)' : `max(0.0, position.y + ${base.toFixed(2)})`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWindT = WIND.uTime; sh.uniforms.uWind = WIND.uWind;
    sh.vertexShader = 'uniform float uWindT;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 wIp = instanceMatrix[3].xyz;
#else
  vec3 wIp = vec3(0.0);
#endif
  float wPh = wIp.x * 0.37 + wIp.z * 0.23;
  float wS = (sin(uWindT * 1.3 + wPh) * 0.7 + sin(uWindT * 3.1 + wPh * 1.7) * 0.3 + 0.35) * uWind * ${amt.toFixed(3)} * (${h});
  transformed.x += wS * ${WDX.toFixed(2)}; transformed.z += wS * ${WDZ.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => `wind${amt}_${base}_${radial}`;
  mat.needsUpdate = true;
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const MIST = new THREE.Color(0xcfd8de), HAZE = new THREE.Color(0xe9dcc3);
const LEAF = 0, PETAL = 1, GLOW = 2, PUFF = 3;   // atlas cells
const K_LEAF = 0, K_FLY = 1, K_SPRAY = 2, K_POWDER = 3, K_SPARK = 4, K_PETAL = 5;
const HOLI = [[1, 0.2, 0.6], [0.2, 0.85, 0.3], [1, 0.85, 0.1], [0.25, 0.45, 1], [0.7, 0.25, 1], [1, 0.45, 0.1]];
const FIRE = [[1, 0.8, 0.3], [1, 0.3, 0.3], [0.4, 1, 0.5], [0.45, 0.6, 1], [1, 0.45, 1], [1, 1, 0.85]];

// The atlas: 4 cells of 64 x 64 drawn on a canvas.
function atlas() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  // leaf
  x.save(); x.translate(32, 32); x.rotate(-0.6);
  let gr = x.createLinearGradient(-20, 0, 20, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#c8c8c8');
  x.fillStyle = gr; x.beginPath(); x.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2); x.fill();
  x.strokeStyle = 'rgba(90,90,90,0.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-22, 0); x.lineTo(22, 0); x.stroke(); x.restore();
  // marigold petal cluster
  x.save(); x.translate(96, 32);
  for (let i = 0; i < 7; i++) { x.rotate(Math.PI * 2 / 7); x.fillStyle = i % 2 ? '#fff' : '#e6e6e6'; x.beginPath(); x.ellipse(9, 0, 11, 6, 0, 0, Math.PI * 2); x.fill(); }
  x.restore();
  // glow
  gr = x.createRadialGradient(32, 96, 0, 32, 96, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 64, 64, 64);
  // powder puff (soft, lumpy)
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, r = i ? 11 : 0, px = 96 + Math.cos(a) * r, py = 96 + Math.sin(a) * r;
    gr = x.createRadialGradient(px, py, 0, px, py, 17); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(64, 64, 64, 64);
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class EnvParticles {
  constructor(scene, n) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3).fill(-9999); this.col = new Float32Array(n * 4); this.size = new Float32Array(n); this.cell = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color4', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('cell', new THREE.BufferAttribute(this.cell, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: atlas() }, scale: { value: 400 } },
      vertexShader: `attribute vec4 color4; attribute float size; attribute float cell; uniform float scale;
        varying vec4 vC; varying float vCell; varying float vNear;
        void main() { vC = color4; vCell = cell; vec4 mv = modelViewMatrix * vec4(position, 1.0); float z = -mv.z;
          vNear = smoothstep(0.8, 3.5, z);   // fade out right in front of the lens (no screen-filling blobs)
          gl_PointSize = min(size * scale / max(0.5, z), scale * 0.3); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; varying float vCell; varying float vNear;
        void main() { vec2 uv = (gl_PointCoord + vec2(mod(vCell, 2.0), floor(vCell / 2.0))) * 0.5;
          vec4 t = texture2D(map, uv); float a = vC.a * t.a * vNear; if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb * t.rgb, a); }`,
      transparent: true, depthWrite: false,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 2;
    scene.add(this.pts);
    // simulation
    this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.kind = new Uint8Array(n);
    this.rgb = new Float32Array(n * 3); this.a0 = new Float32Array(n); this.s0 = new Float32Array(n); this.ph = new Float32Array(n);
    this.next = 0; this.alive = 0;
  }
  free() {
    for (let k = 0; k < this.n; k++) { const i = (this.next + k) % this.n; if (this.life[i] <= 0) { this.next = (i + 1) % this.n; return i; } }
    return -1;
  }
  add(kind, x, y, z, vx, vy, vz, r, g, b, a, size, life, cell) {
    const i = this.free(); if (i < 0) return -1;
    this.kind[i] = kind; this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b; this.a0[i] = a; this.s0[i] = size;
    this.life[i] = this.max[i] = life; this.cell[i] = cell; this.ph[i] = Math.random() * 6.28;
    return i;
  }
  count(kind) { let c = 0; for (let i = 0; i < this.n; i++) if (this.life[i] > 0 && this.kind[i] === kind) c++; return c; }
  update(dt, t, wind, scale) {
    this.mat.uniforms.scale.value = scale;
    const P = this.pos, V = this.v, C = this.col;
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = this.kind[i], j = i * 3, u = 1 - this.life[i] / this.max[i];   // u: 0 new .. 1 gone
      if (this.life[i] <= 0) { P[j + 1] = -9999; C[i * 4 + 3] = 0; continue; }
      alive++;
      let a = this.a0[i], s = this.s0[i];
      if (k === K_LEAF || k === K_PETAL) {
        const w = wind * (k === K_LEAF ? 2.2 : 1.2);
        V[j] += (WDX * w - V[j]) * dt * 0.8; V[j + 2] += (WDZ * w - V[j + 2]) * dt * 0.8;
        P[j] += (V[j] + Math.sin(t * 2.7 + this.ph[i]) * 0.7) * dt; P[j + 2] += (V[j + 2] + Math.cos(t * 2.1 + this.ph[i]) * 0.5) * dt;
        P[j + 1] += (V[j + 1] + Math.sin(t * 4 + this.ph[i]) * 0.25) * dt;
        a *= Math.min(1, u * 6, (1 - u) * 4);
      } else if (k === K_FLY) {
        V[j] += (Math.random() - 0.5) * dt * 3; V[j + 1] += (Math.random() - 0.5) * dt * 2; V[j + 2] += (Math.random() - 0.5) * dt * 3;
        const sp = Math.hypot(V[j], V[j + 1], V[j + 2]); if (sp > 0.7) { V[j] *= 0.7 / sp; V[j + 1] *= 0.7 / sp; V[j + 2] *= 0.7 / sp; }
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
        const blink = Math.max(0, Math.sin(t * 2.3 + this.ph[i])); a *= (0.2 + 0.8 * blink * blink) * Math.min(1, u * 5, (1 - u) * 5);
      } else {
        const drag = k === K_SPARK ? 0.55 : k === K_POWDER ? 1.8 : 1.1, grav = k === K_SPARK ? 3.2 : k === K_SPRAY ? 1.2 : -0.15;
        const f = Math.max(0, 1 - drag * dt);
        V[j] *= f; V[j + 2] *= f; V[j + 1] = V[j + 1] * f - grav * dt;
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
        if (k === K_SPARK) { a *= (1 - u) * (0.75 + 0.25 * Math.sin(t * 30 + this.ph[i])); s *= 1 - u * 0.5; }
        else { a *= Math.min(1, u * 8) * (1 - u); s *= 1 + u * (k === K_POWDER ? 2.6 : 1.8); }
      }
      C[i * 4] = this.rgb[j]; C[i * 4 + 1] = this.rgb[j + 1]; C[i * 4 + 2] = this.rgb[j + 2]; C[i * 4 + 3] = a;
      this.size[i] = s;
    }
    this.alive = alive;
    const A = this.geo.attributes;
    A.position.needsUpdate = true; A.color4.needsUpdate = true; A.size.needsUpdate = true; A.cell.needsUpdate = true;
  }
}

// Rain drops on the camera: a few glassy blobs that appear, sometimes run down, and dry up.
class Lens {
  constructor(fancy) {
    this.box = document.createElement('div'); this.box.id = 'lens';
    if (fancy) this.box.classList.add('fancy');
    document.body.appendChild(this.box);
    this.drops = []; this.t = 0;
  }
  update(dt, rain) {
    this.t -= dt;
    if (rain > 0.25 && this.t <= 0 && this.drops.length < 14) {
      this.t = (0.35 + Math.random() * 0.9) / rain;
      const el = document.createElement('div'); el.className = 'lens-drop';
      const r = 8 + Math.random() * 18;
      el.style.width = el.style.height = r + 'px';
      this.box.appendChild(el);
      this.drops.push({ el, x: Math.random() * (innerWidth - r), y: Math.random() * innerHeight * 0.85, r, life: 2.5 + Math.random() * 4, max: 0, v: 0, s: 0.4 });
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (!d.max) d.max = d.life;
      d.life -= dt * (rain > 0.25 ? 1 : 2.5);
      if (!d.v && d.r > 16 && Math.random() < dt * 0.35) d.v = 40 + Math.random() * 90;   // a big drop runs down
      d.y += d.v * dt; d.s = Math.min(1, d.s + dt * 6);
      const o = Math.max(0, Math.min(1, d.life / 1.2));
      d.el.style.transform = `translate(${d.x.toFixed(1)}px, ${d.y.toFixed(1)}px) scale(${d.s.toFixed(2)}, ${(d.s * (d.v ? 1.25 : 1)).toFixed(2)})`;
      d.el.style.opacity = o.toFixed(2);
      if (d.life <= 0 || d.y > innerHeight) { d.el.remove(); this.drops.splice(i, 1); }
    }
  }
  clear() { for (const d of this.drops) d.el.remove(); this.drops = []; }
}

export class EnvFx {
  constructor(game) {
    this.game = game;
    const low = game.quality === 'low';
    this.parts = new EnvParticles(game.scene, low ? 180 : 380);
    this.lens = new Lens(game.quality === 'high');
    this.t = 0; this.leafT = 0; this.sprayT = 0; this.festT = 0; this.boomT = 2;
    const doy = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 864e5);
    this.day = 1 + (doy % 6);   // the game day (changes at midnight on the live clock); festivals on days 3 and 6 of 6
    this.lastClock = null; this.force = undefined; this.told = '';
    this.windDone = false;
  }
  // Trees, palms and bushes sway (regions.js pools; they may be made a moment after the game starts).
  applyWind() {
    const g = this.game, R = g.regions && g.regions.props && g.regions.props.pools;
    if (!R) return;
    if (R.crown) windify(R.crown.mesh.material, 0.05, 1);
    if (R.bush) windify(R.bush.mesh.material, 0.035, 1);
    if (R.pcrown) windify(R.pcrown.mesh.material, 0.03, 0, true);
    this.windDone = true;
  }
  // 'holi' (day), 'diwali' (night) or null.
  get festival() {
    if (this.force !== undefined) return this.force;
    const d = this.day % 6;
    return d === 3 ? 'holi' : d === 0 ? 'diwali' : null;
  }
  setFestival(f) { this.force = f; this.told = ''; }

  update(dt) {
    const g = this.game, A = g.atmo, c = A.cur || {}, cam = g.camera.position, P = g.player;
    this.t += dt;
    if (!this.windDone) this.applyWind();
    const n = c.night || 0, rain = c.rain || 0, storm = c.storm || 0;
    const gust = 0.25 * Math.max(0, Math.sin(this.t * 0.37) * Math.sin(this.t * 0.11 + 1));
    const wind = 0.35 + rain * 0.35 + storm * 0.7 + gust;
    WIND.uTime.value = this.t; WIND.uWind.value = wind;
    const play = g.mode === 'play', outside = !g.indoors;

    // Game days (live clock): a new day at midnight.
    if (A.live && typeof A.clock === 'number') {
      if (this.lastClock !== null && A.clock < this.lastClock - 12) { this.day++; this.told = ''; }
      this.lastClock = A.clock;
    }
    const fest = A.live && !g.mission ? this.festival : null;
    if (fest && play && this.told !== fest + this.day && g.hud) {
      this.told = fest + this.day;
      g.hud.toast(fest === 'holi' ? '🎨 FESTIVAL DAY: HOLI! Colours everywhere today' : '🪔 FESTIVAL DAY: DIWALI! Fireworks over the city tonight', 5);
    }

    // Fog: morning sea mist near the coast, noon heat haze (live clock only).
    if (A.live && typeof A.clock === 'number' && outside) {
      const h = A.clock, fog = g.scene.fog, dry = 1 - Math.min(1, rain * 2);
      const mist = smooth(4.5, 6, h) * (1 - smooth(8.5, 10, h)) * smooth(-90, -250, cam.z) * dry;
      const haze = smooth(11, 12.5, h) * (1 - smooth(15, 16.5, h)) * dry * (1 - (c.fogW || 0));
      if (mist > 0.01) { fog.near *= 1 - 0.7 * mist; fog.far *= 1 - 0.5 * mist; fog.color.lerp(MIST, 0.6 * mist * (1 - n)); }
      if (haze > 0.01) { fog.far *= 1 - 0.16 * haze; fog.color.lerp(HAZE, 0.3 * haze); }
      this.mist = mist; this.haze = haze;
    }

    // Rain on the lens (not inside, not on the menu).
    this.lens.update(dt, play && outside && !g.camera3p?.scoped ? rain : 0);

    const E = this.parts;
    if (play && outside) {
      const place = g.audio.place;
      // Falling leaves on a breezy day (more in the countryside and parks).
      this.leafT -= dt;
      if (n < 0.5 && this.leafT <= 0) {
        this.leafT = 1 / ((place === 'open' ? 2.4 : 0.7) * (0.4 + wind));
        const a = Math.random() * 6.28, d = 4 + Math.random() * 20;
        const r = Math.random();
        E.add(K_LEAF, cam.x + Math.cos(a) * d - WDX * 6, P.y + 5 + Math.random() * 5, cam.z + Math.sin(a) * d - WDZ * 6, 0, -0.7 - Math.random() * 0.5, 0,
          0.35 + r * 0.45, 0.42 + r * 0.15, 0.12, 0.95, 0.5, 7 + Math.random() * 4, LEAF);
      }
      // Fireflies on a dry night in the countryside.
      if (n > 0.6 && rain < 0.1 && place === 'open' && E.count(K_FLY) < (g.quality === 'low' ? 14 : 30)) {
        const a = Math.random() * 6.28, d = 2 + Math.random() * 13;
        E.add(K_FLY, P.x + Math.cos(a) * d, P.y + 0.4 + Math.random() * 2.2, P.z + Math.sin(a) * d, 0, 0, 0, 0.9, 1, 0.45, 1, 0.5, 6 + Math.random() * 5, GLOW);
      }
      // Spray and mist at the Kaala Dweep waterfall.
      const W = PLACES.waterfall;
      if (W && Math.hypot(cam.x - W.x, cam.z - W.z) < 180) {
        this.sprayT -= dt;
        while (this.sprayT <= 0) {
          this.sprayT += g.quality === 'low' ? 0.08 : 0.035;
          const a = Math.random() * 6.28, sp = 1 + Math.random() * 2.2;
          const sx = W.x - 0.83 * 8.4, sz = W.z - 0.56 * 8.4;   // where the water hits the pool (landmarks.js)
          E.add(K_SPRAY, sx + (Math.random() - 0.5) * 4, (W.pool || 3) + 0.4, sz + (Math.random() - 0.5) * 4, Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp,
            0.88, 0.94, 1, 0.6, 2.4 + Math.random() * 1.5, 1.6 + Math.random() * 1.2, Math.random() < 0.6 ? PUFF : GLOW);
        }
      }
      // Festivals.
      if (fest === 'holi' && n < 0.5) {
        this.festT -= dt;
        if (this.festT <= 0) {
          this.festT = 0.5 + Math.random() * 0.8;
          const near = [...(g.peds || []), ...(g.ambient || [])].filter((p) => !p.dead && !p.removed && p.mesh && p.mesh.visible !== false && Math.abs(p.x - P.x) < 30 && Math.abs(p.z - P.z) < 30);
          const p = near.length ? near[Math.floor(Math.random() * near.length)] : null;
          if (p) {
            const col = HOLI[Math.floor(Math.random() * HOLI.length)];
            for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28, sp = 1 + Math.random() * 2.5; E.add(K_POWDER, p.x, (p.y || 0) + 1.4, p.z, Math.cos(a) * sp, 0.6 + Math.random() * 1.2, Math.sin(a) * sp, col[0], col[1], col[2], 0.6, 0.9, 1.4 + Math.random() * 0.8, PUFF); }
          }
          if (Math.random() < 0.5) { const a = Math.random() * 6.28, d = 3 + Math.random() * 10; E.add(K_PETAL, P.x + Math.cos(a) * d, P.y + 4 + Math.random() * 3, P.z + Math.sin(a) * d, 0, -0.6, 0, 1, 0.55 + Math.random() * 0.25, 0.05, 1, 0.3, 6, PETAL); }
        }
      }
      if (fest === 'diwali' && n > 0.5) {
        this.boomT -= dt;
        if (this.boomT <= 0) {
          this.boomT = 1.4 + Math.random() * 2.4;
          const ear = g.audio.ear, a = (ear ? Math.atan2(ear.fz, ear.fx) : 0) + (Math.random() - 0.5) * 2.2;   // mostly where he is looking
          const d = 70 + Math.random() * 80, x = cam.x + Math.cos(a) * d, z = cam.z + Math.sin(a) * d, y = 45 + Math.random() * 30;
          const col = FIRE[Math.floor(Math.random() * FIRE.length)], k = g.quality === 'low' ? 34 : 60;
          for (let i = 0; i < k; i++) {
            const u = Math.random() * 2 - 1, th = Math.random() * 6.28, sp = 10 + Math.random() * 5, s = Math.sqrt(1 - u * u);
            E.add(K_SPARK, x, y, z, Math.cos(th) * s * sp, u * sp, Math.sin(th) * s * sp, col[0], col[1], col[2], 1, 4.5, 1.6 + Math.random() * 0.8, GLOW);
          }
          const s = g.audio.spot(x, z, 260);
          if (g.audio.enabled && s.v > 0) setTimeout(() => { g.audio.thump(0.16 * s.v + 0.04, 52, 0.6); g.audio.burst(0.05 * s.v + 0.02, 3200, 700, 0.7); }, d * 2.9);   // the sound arrives late
        }
      }
    }
    const scale = (g.renderer.domElement.height || innerHeight) * 0.5;
    E.update(dt, this.t, wind, scale);
  }
}

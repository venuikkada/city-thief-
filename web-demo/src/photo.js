// v13 PHOTO MODE: the world stops, the camera flies around Vikram (drag = turn, pinch / wheel = closer),
// pick a filter, then SAVE or SHARE the picture (WhatsApp, Instagram...). Filters are CSS filters on the
// game picture; the photo is copied to a small canvas with a "CITY THIEF" corner mark. Nothing to download.
import * as THREE from 'three';

export const FILTERS = [
  ['NORMAL', ''],
  ['WARM', 'sepia(0.25) saturate(1.35) contrast(1.05)'],
  ['VIVID', 'saturate(1.7) contrast(1.12)'],
  ['B&W', 'grayscale(1) contrast(1.2)'],
  ['OLD FILM', 'sepia(0.65) contrast(0.92) brightness(1.06)'],
  ['MONSOON', 'saturate(0.8) hue-rotate(15deg) brightness(1.05) contrast(1.05)'],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PITCH_MIN = -0.2, PITCH_MAX = 1.35, NEAR = 1.4, FAR = 18;

export class PhotoMode {
  constructor(game) {
    this.game = game; this.on = false; this.f = 0; this.data = null;
    this.yaw = 0; this.pitch = 0.2; this.dist = 5; this.ptrs = new Map(); this.c = new THREE.Vector3();
    const $ = (id) => document.getElementById(id);
    this.ui = $('photo-ui'); this.pv = $('photo-preview'); this.img = $('photo-img'); this.note = $('photo-note');
    this.fbtn = $('photo-filter'); this.flash = $('photo-flash');
    $('photo-exit').addEventListener('click', () => this.close());
    this.fbtn.addEventListener('click', () => this.setFilter(this.f + 1));
    $('photo-shot').addEventListener('click', () => this.shot());
    $('photo-share').addEventListener('click', () => this.share());
    $('photo-save').addEventListener('click', () => this.save());
    $('photo-back').addEventListener('click', () => this.pv.classList.add('hidden'));
    const pad = $('photo-pad');
    pad.addEventListener('pointerdown', (e) => { this.ptrs.set(e.pointerId, [e.clientX, e.clientY]); try { pad.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } });
    pad.addEventListener('pointermove', (e) => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) return;
      if (this.ptrs.size === 1) {
        this.yaw -= (e.clientX - p[0]) * 0.008;
        this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, PITCH_MIN, PITCH_MAX);
        p[0] = e.clientX; p[1] = e.clientY;
      } else {   // two fingers: pinch to come closer / go farther
        const gap = () => { const [a, b] = [...this.ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
        const d0 = gap(); p[0] = e.clientX; p[1] = e.clientY; const d1 = gap();
        if (d0 > 10 && d1 > 10) this.dist = clamp(this.dist * d0 / d1, NEAR, FAR);
      }
    });
    const up = (e) => this.ptrs.delete(e.pointerId);
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = clamp(this.dist * (e.deltaY > 0 ? 1.1 : 0.9), NEAR, FAR); }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (!this.on) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { if (!this.pv.classList.contains('hidden')) this.pv.classList.add('hidden'); else this.close(); }
      else if (k === 'arrowleft' || k === 'a') this.yaw += 0.08;
      else if (k === 'arrowright' || k === 'd') this.yaw -= 0.08;
      else if (k === 'arrowup' || k === 'w') this.pitch = clamp(this.pitch + 0.06, PITCH_MIN, PITCH_MAX);
      else if (k === 'arrowdown' || k === 's') this.pitch = clamp(this.pitch - 0.06, PITCH_MIN, PITCH_MAX);
      else if (k === '+' || k === '=') this.dist = clamp(this.dist * 0.9, NEAR, FAR);
      else if (k === '-') this.dist = clamp(this.dist * 1.1, NEAR, FAR);
      else if (k === 'f' || k === 'tab') this.setFilter(this.f + 1);
      else if (k === ' ' || k === 'enter' || k === 'k') this.shot();
      else return;
      e.preventDefault();
    });
  }

  // Open from free roam (K key) or the pause menu.
  open() {
    const g = this.game;
    if (this.on || !(g.mode === 'play' || g.mode === 'paused') || g.player.dead) return false;
    this.on = true;
    g.showScreen(null);
    g.mode = 'photo';
    g.controls.enabled = false; g.controls.releaseAll();
    document.exitPointerLock?.();
    g.audio.setMuted(true); g.voice.pause(true);
    // Start from where the camera is now.
    const P = g.player, car = P.inCar && g.driving.car;
    if (car) this.c.set(car.x, (car.y || 0) + 1.0, car.z); else this.c.set(P.x, P.y + 1.15, P.z);
    const cp = g.camera.position, dx = cp.x - this.c.x, dy = cp.y - this.c.y, dz = cp.z - this.c.z;
    this.dist = clamp(Math.hypot(dx, dy, dz), NEAR, FAR);
    this.yaw = Math.atan2(dx, dz);
    this.pitch = clamp(Math.asin(clamp(dy / (this.dist || 1), -1, 1)), PITCH_MIN, PITCH_MAX);
    document.body.classList.add('photo');
    this.ui.classList.remove('hidden'); this.pv.classList.add('hidden');
    this.setFilter(this.f);
    return true;
  }

  close() {
    if (!this.on) return;
    this.on = false; this.ptrs.clear();
    document.body.classList.remove('photo');
    this.ui.classList.add('hidden');
    this.game.renderer.domElement.style.filter = '';
    document.getElementById('btn-resume').click();   // back to the game the normal way (sound, controls, mouse)
  }

  setFilter(i) {
    this.f = (i + FILTERS.length) % FILTERS.length;
    this.game.renderer.domElement.style.filter = FILTERS[this.f][1];
    this.fbtn.textContent = 'FILTER: ' + FILTERS[this.f][0];
  }

  // Every frame while open: the camera circles the point, never under the ground or behind a wall.
  update() {
    const g = this.game, c = this.c, cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;
    let d = this.dist;
    const W = g.world;
    if (W && W.rayCast) d = Math.max(0.6, Math.min(d, W.rayCast(c.x, c.y, c.z, dx, dy, dz, d + 0.25) - 0.25));
    const x = c.x + dx * d, z = c.z + dz * d;
    let y = c.y + dy * d;
    const gy = W && W.groundAt ? W.groundAt(x, z) : 0;
    if (y < gy + 0.3) y = gy + 0.3;
    g.camera.position.set(x, y, z);
    g.camera.lookAt(c);
  }

  // Take the picture: draw a fresh frame and copy it right away (before the screen swaps it out).
  shot() {
    const g = this.game, src = g.renderer.domElement, R = g.renderer, C = g.composer;
    // A sharper frame just for the photo (~1600 px wide), then back to the normal size.
    const pr0 = R.getPixelRatio(), cpr0 = C && C._pixelRatio, prHi = Math.min(2, Math.max(pr0, 1600 / Math.max(1, window.innerWidth)));
    const setPr = (pr, cpr) => { R.setPixelRatio(pr); R.setSize(window.innerWidth, window.innerHeight); if (C) { if (C.setPixelRatio && cpr) C.setPixelRatio(cpr); else C.setSize(window.innerWidth, window.innerHeight); } };
    const hi = prHi > pr0 * 1.05;
    if (hi) { try { setPr(prHi, cpr0 ? cpr0 * prHi / pr0 : 0); } catch (e) { /* keep the normal size */ } }
    g.render();
    const k = Math.min(1, 1920 / src.width), w = Math.round(src.width * k), h = Math.round(src.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    const f = FILTERS[this.f][1];
    if (f && 'filter' in x) x.filter = f;
    x.drawImage(src, 0, 0, w, h);
    x.filter = 'none';
    if (hi) { try { setPr(pr0, cpr0); } catch (e) { /* fine */ } }
    // Corner mark: the game's name travels with every shared photo.
    const s = Math.max(14, Math.round(h * 0.036));
    x.textAlign = 'right'; x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = s * 0.35;
    x.font = `900 ${s}px system-ui, sans-serif`; x.fillStyle = '#ffc53d';
    x.fillText('CITY THIEF', w - s * 0.8, h - s * 1.35);
    x.font = `600 ${Math.round(s * 0.5)}px system-ui, sans-serif`; x.fillStyle = 'rgba(255,255,255,0.92)';
    x.fillText('by Venu Brushwood', w - s * 0.8, h - s * 0.7);
    try { this.data = cv.toDataURL('image/jpeg', 0.9); } catch (e) { this.data = null; }
    if (!this.data) { this.say('Could not take the photo on this device.'); return; }
    this.img.src = this.data;
    this.pv.classList.remove('hidden');
    this.say(window.AndroidPhoto ? 'SHARE to WhatsApp / Instagram, or SAVE to your gallery.' : 'SHARE it, or SAVE it to your device.');
    this.flash.classList.remove('go'); void this.flash.offsetWidth; this.flash.classList.add('go');
    try { g.audio.setMuted(false); g.audio.click(); setTimeout(() => { if (this.on) g.audio.setMuted(true); }, 250); } catch (e) { /* no sound */ }
    this.shots = (this.shots || 0) + 1;
  }

  say(t) { this.note.textContent = t; }
  b64() { return this.data ? this.data.slice(this.data.indexOf(',') + 1) : ''; }
  name() { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `CityThief_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`; }

  // SHARE: the Android app's share sheet, the phone browser's share sheet, or (PC) save the file.
  share() {
    if (!this.data) return;
    const text = 'My photo from CITY THIEF 📸';
    if (window.AndroidPhoto) { window.AndroidPhoto.share(this.b64(), text); return; }
    try {
      const bin = atob(this.b64()), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const file = new File([u8], this.name(), { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], text }).catch((e) => { if (!e || e.name !== 'AbortError') this.save(); });
        return;
      }
    } catch (e) { /* no share sheet */ }
    this.save();
  }

  save() {
    if (!this.data) return;
    if (window.AndroidPhoto) {
      let ok = false;
      try { ok = window.AndroidPhoto.save(this.b64()); } catch (e) { ok = false; }
      if (ok) this.say('✓ Saved to your gallery (Pictures / CityThief).');
      else { this.say('Pick "Save" or a gallery app in the share list.'); window.AndroidPhoto.share(this.b64(), ''); }
      return;
    }
    const a = document.createElement('a');
    a.href = this.data; a.download = this.name();
    document.body.append(a); a.click(); a.remove();
    this.say('✓ Saved: ' + a.download);
  }
}

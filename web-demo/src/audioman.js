// v13.1 ONE audio manager. Sound effects (audio.js), music (music.js), the car radio (radio.js), the street
// soundscape (ambience.js) and the voices (voice.js) are unlocked, woken, checked and kept alive from here:
//  - the first tap unlocks the sound; every tap, key and every return to the game (minimise, a phone call,
//    another tab: visibilitychange, focus, pageshow) resumes it
//  - every 2 s: a sound engine that is 'suspended' / 'interrupted' is resumed, music that stopped (ended or
//    failed) starts again, a stuck phone voice is cleared and a paused one resumed
//  - at most ~24 sounds play at once (audio.js admit(): the quietest one makes room - never music or voice)
//  - every method of the audio classes runs inside try/catch (guard): a sound problem never stops the game
const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');
const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// v13.4: "only the voice plays, no guns / steps / cars". An iPhone's ring/silent switch silences web game sound
// but not the voice. Tell the phone this game PLAYS sound (newer iPhones), and on older iPhones keep a silent
// sound playing (it does the same). Only on a tap, only while the sound is on.
export function playbackSession() {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* not there */ }
}
let silentEl = null;
function silentLoop(on) {
  if (!isIOS || typeof document === 'undefined') return;
  try {
    if (!silentEl) {
      if (!on) return;
      const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer);   // 0.5 s of silence (8 kHz, 8-bit WAV)
      const put = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
      put(0, 'RIFF'); v.setUint32(4, 36 + n, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); put(36, 'data'); v.setUint32(40, n, true);
      b.fill(128, 44);
      let bin = ''; for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
      silentEl = document.createElement('audio');
      silentEl.setAttribute('playsinline', ''); silentEl.setAttribute('x-webkit-airplay', 'deny');
      silentEl.loop = true; silentEl.preload = 'auto'; silentEl.disableRemotePlayback = true;
      silentEl.src = 'data:audio/wav;base64,' + btoa(bin);
    }
    if (on) { if (silentEl.paused) { const r = silentEl.play(); if (r && r.catch) r.catch(() => {}); } } else if (!silentEl.paused) silentEl.pause();
  } catch (e) { /* fine */ }
}

// Wrap every method of a class in try/catch (getters too are left alone). A failure is reported once (warning).
const told = new Set();
export function guard(cls, name) {
  const P = cls && cls.prototype;
  if (!P || Object.prototype.hasOwnProperty.call(P, '__guarded')) return;
  for (const k of Object.getOwnPropertyNames(P)) {
    if (k === 'constructor') continue;
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (!d || typeof d.value !== 'function') continue;
    const f = d.value;
    P[k] = function guarded(...a) {
      try { return f.apply(this, a); } catch (e) {
        if (!told.has(name + k)) { told.add(name + k); console.warn('[audio-guard] ' + name + '.' + k + ': ' + (e && e.message)); }
        return undefined;
      }
    };
  }
  Object.defineProperty(P, '__guarded', { value: true });
}

export class AudioManager {
  constructor(game, soundOn) {
    this.game = game; this.soundOn = soundOn || (() => true);
    this.stats = { checks: 0, resumes: 0, musicRestarts: 0, speechFixes: 0, wakes: 0 };
    // v13.4: a finger going DOWN may only resume the sound; a finger going UP, a click or a key is the real "tap"
    // that phones need to switch the sound on (an engine made on finger-down can stay silent).
    const press = () => this.wake('press'), tap = () => this.wake('tap');
    for (const ev of ['pointerdown', 'touchstart']) document.addEventListener(ev, press, { capture: true, passive: true });
    for (const ev of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(ev, tap, { capture: true, passive: true });
    // v13.4: after every voice line the sound engine is checked at once (a phone's voice can pause the game sound)
    if (game.voice) game.voice.onDone = () => this.wake('voice');
    document.addEventListener('visibilitychange', () => (document.hidden ? this.away() : this.wake('visible')));
    window.addEventListener('focus', () => this.wake('focus'));
    window.addEventListener('pageshow', () => this.wake('pageshow'));
    window.addEventListener('pagehide', () => this.away());
    this.timer = setInterval(() => this.check(), 2000);
  }

  // The game went to the background (minimised, a call, another tab): clear the phone voice so it can't get stuck.
  away() {
    this.awayAt = performance.now();
    silentLoop(false);
    try { const v = this.game.voice; if (v && v.web) { v.web.cancel(); if (v.done) v.done(); } } catch (e) { /* fine */ }
  }

  // A tap / key / return to the game: unlock (first tap) and resume everything.
  wake(why) {
    const g = this.game, A = g.audio;
    this.stats.wakes++;
    const tap = why === 'tap', on = this.soundOn();
    try {
      if (tap && on) { playbackSession(); silentLoop(true); }
      if (A && !A.ctx && tap && on) A.start();   // the first tap unlocks the sound
      if (A && A.ctx) A.wake(tap);
    } catch (e) { /* fine */ }
    if (!on) silentLoop(false);
    try { const s = g.voice && g.voice.web; if (s && s.paused && g.mode !== 'paused') s.resume(); } catch (e) { /* fine */ }
    if (!tap && why !== 'press') { try { this.check(); } catch (e) { /* fine */ } }
  }

  // Every 2 s (and on every return): is everything still playing?
  check() {
    const g = this.game, A = g.audio, now = performance.now();
    this.stats.checks++;
    if (typeof document !== 'undefined' && document.hidden) return;
    // 1) The sound engine: 'suspended' / 'interrupted' -> resume (a phone may need a tap: audio.js shows TAP FOR SOUND).
    try {
      const c = A && A.ctx;
      if (c && c.state !== 'running' && c.state !== 'closed') { A.wake(); this.stats.resumes++; }
    } catch (e) { /* fine */ }
    // 1b) v13.4: a broken sample jammed the mix (only the voice was left) -> a fresh sound engine.
    try {
      if (A && A.poisoned && A.poisoned() && (this.stats.unjams || 0) < 5 && now - (this.unjamAt || -1e9) > 10000) {
        this.unjamAt = now; this.stats.unjams = (this.stats.unjams || 0) + 1;
        for (const M of [g.music, g.radio]) if (M) M.plucks = null;   // made again (cleanly) in the new engine
        console.warn('[audio] the mix was jammed by a broken sample - sound engine rebuilt');
        A.rebuild();
      }
    } catch (e) { /* fine */ }
    // 2) The music: never silent while playing. Stopped (ended / failed / its timer gone) -> start it again.
    try {
      const M = g.music, run = A && A.enabled && A.ctx && A.ctx.state === 'running';
      if (M && run && g.mode === 'play') {
        if (!M.started) M.start();
        else if (!M.timer || now - (M.lastSched || now) > 1500) { M.restart(); this.stats.musicRestarts++; }
        // the radio said it was playing but the car is gone: give the music back
        if (M.radioOn && !(g.radio && g.radio.on)) M.radioDuck(false);
      }
    } catch (e) { /* fine */ }
    // 3) The voice (Web Speech): resume a paused voice, clear a stuck one, keep long lines alive.
    try {
      const v = g.voice, s = v && v.web;
      if (s) {
        if (s.paused && g.mode !== 'paused') { s.resume(); this.stats.speechFixes++; }
        if (s.speaking || s.pending) this.speakSeen = this.speakSeen || now; else this.speakSeen = 0;
        // says it is still speaking but our line ended long ago: stuck - clear it
        if (this.speakSeen && !v.cur && now - this.speakSeen > 6000) { s.cancel(); this.speakSeen = 0; this.stats.speechFixes++; }
        // desktop Chrome cuts long speech after ~15 s: a pause + resume keeps it going (on Android it would stop it)
        else if (!isAndroid && s.speaking && this.speakSeen && now - this.speakSeen > 10000) { s.pause(); s.resume(); this.speakSeen = now; }
      }
    } catch (e) { /* fine */ }
  }
}

// v13.1 ONE audio manager. Sound effects (audio.js), music (music.js), the car radio (radio.js), the street
// soundscape (ambience.js) and the voices (voice.js) are unlocked, woken, checked and kept alive from here:
//  - the first tap unlocks the sound; every tap, key and every return to the game (minimise, a phone call,
//    another tab: visibilitychange, focus, pageshow) resumes it
//  - every 2 s: a sound engine that is 'suspended' / 'interrupted' is resumed, music that stopped (ended or
//    failed) starts again, a stuck phone voice is cleared and a paused one resumed
//  - at most ~24 sounds play at once (audio.js admit(): the quietest one makes room - never music or voice)
//  - every method of the audio classes runs inside try/catch (guard): a sound problem never stops the game
const isAndroid = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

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
    const tap = () => this.wake('tap');
    for (const ev of ['pointerdown', 'touchstart', 'touchend', 'keydown', 'click']) document.addEventListener(ev, tap, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? this.away() : this.wake('visible')));
    window.addEventListener('focus', () => this.wake('focus'));
    window.addEventListener('pageshow', () => this.wake('pageshow'));
    window.addEventListener('pagehide', () => this.away());
    this.timer = setInterval(() => this.check(), 2000);
  }

  // The game went to the background (minimised, a call, another tab): clear the phone voice so it can't get stuck.
  away() {
    this.awayAt = performance.now();
    try { const v = this.game.voice; if (v && v.web) { v.web.cancel(); if (v.done) v.done(); } } catch (e) { /* fine */ }
  }

  // A tap / key / return to the game: unlock (first tap) and resume everything.
  wake(why) {
    const g = this.game, A = g.audio;
    this.stats.wakes++;
    try {
      if (A && !A.ctx && why === 'tap' && this.soundOn()) A.start();   // the first tap unlocks the sound
      if (A && A.ctx) A.wake();
    } catch (e) { /* fine */ }
    try { const s = g.voice && g.voice.web; if (s && s.paused && g.mode !== 'paused') s.resume(); } catch (e) { /* fine */ }
    if (why !== 'tap') { try { this.check(); } catch (e) { /* fine */ } }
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

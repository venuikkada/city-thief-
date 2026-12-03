// v13: the car radio - 4 stations of ORIGINAL music made in code (nothing to download), heard through a small
// car speaker. It plays while he is in a vehicle; RADIO (or the N key) changes the station; OFF is a choice too.
// The game's own score goes quiet while the radio plays (like a real car), and the radio dips when Vikram talks.
import { Music } from './music.js';

const MINOR = [0, 2, 3, 5, 7, 8, 10, 12], MIXO = [0, 2, 4, 5, 7, 9, 10, 12], DORIAN = [0, 2, 3, 5, 7, 9, 10, 12], YAMAN = [0, 2, 4, 6, 7, 9, 11, 12];
const _ = -1;
export const STATIONS = [
  {   // 1. Bollywood dance-pop: four-on-the-floor, a shehnai hook, dholak fills.
    name: 'NAVAPUR FM 92.7', tag: 'Filmy hits', bpm: 104, root: 82.41, scale: MINOR,
    kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: 2,
    chords: [0, 5, 6, 4], bass: [0, _, _, 0, _, _, 7, _, 0, _, _, 0, _, 7, _, 5],
    lead: [4, _, 4, 3, 4, _, 2, _, 4, _, 5, 4, 3, _, _, _, 3, _, 3, 2, 3, _, 1, _, 2, _, 3, 2, 0, _, _, _,
      4, _, 4, 3, 4, _, 6, _, 7, _, 6, 5, 4, _, _, _, 5, _, 4, 3, 2, _, 1, _, 0, _, _, _, _, _, _, _],
    tabla: ['', '', 'd', '', '', 'd', '', 'd', '', '', 'd', '', 'B', 'd', '', 'd'],
  },
  {   // 2. Bhangra: dhol chaal, a bouncing tumbi riff, a fat bass.
    name: 'DHOL DHAMAKA 98.3', tag: 'Bhangra beats', bpm: 128, root: 73.42, scale: MIXO,
    kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: 0,
    chords: [0, 0, 6, 4], bass: [0, _, 0, _, 4, _, 0, _, 0, _, 0, _, 6, _, 4, _],
    dhol: ['D', '', 't', 'D', '', 't', 'D', '', 't', '', 'D', 't', '', 't', '', ''],
    tumbi: [7, _, 7, 9, _, 7, _, 10, 9, _, 7, _, 9, 7, _, _, 7, _, 7, 9, _, 11, _, 10, 9, _, 7, _, 4, _, _, _],
  },
  {   // 3. Late-night chai lo-fi: lazy swing, soft santoor chords, vinyl crackle.
    name: 'CHAI LO-FI 101.1', tag: 'Late-night chill', bpm: 76, root: 110, scale: DORIAN, swing: 0.32,
    kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], hat: 2, soft: 0.55,
    chords: [0, 3, 5, 4], bass: [0, _, _, _, _, _, _, _, 4, _, _, _, _, _, 2, _], keys: true,
    lead: [_, _, 7, _, 9, _, _, 7, _, _, 6, _, 4, _, _, _, _, _, _, _, 4, _, 6, _, 7, _, _, _, _, _, _, _],
  },
  {   // 4. Raag Radio: tanpura drone, teentaal on the tabla, a sitar wandering through raag Yaman.
    name: 'RAAG RADIO 89.9', tag: 'Classical fusion', bpm: 84, root: 69.3, scale: YAMAN, raag: true,
    kick: null, snare: null, hat: 0, chords: [0], bass: null,
    teentaal: ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha'],
  },
];

export class Radio extends Music {
  constructor(audio, settings, save) {
    super(audio);
    this.settings = settings; this.save = save;
    this.st = settings.radio ?? 1;   // 0 = off
    this.on = false; this.car = null;
  }

  vol() { return this.on && this.st ? 0.6 * (this.vd ? 0.4 : 1) : 0; }
  get bpm() { return STATIONS[(this.st || 1) - 1].bpm; }
  hzOf(S, deg, oct = 0) { return S.root * Math.pow(2, (S.scale[((deg % 7) + 7) % 7] + 12 * (oct + Math.floor(deg / 7))) / 12); }

  start() {
    const A = this.audio;
    if (this.started || !A.enabled || !A.ctx) return;
    const ctx = this.ctx = A.ctx;
    this.out = ctx.createGain(); this.out.gain.value = 0;
    // A small car speaker: no deep bass, no sparkle, a little "boxy" middle.
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1800; pk.gain.value = 3; pk.Q.value = 0.8;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
    this.bus = ctx.createGain();
    this.bus.connect(hp).connect(pk).connect(lp).connect(comp).connect(this.out).connect(A.musicBus || A.master);
    this.sfx = ctx.createGain(); this.sfx.gain.value = 0.5; this.sfx.connect(this.out);
    // Tanpura drone for Raag Radio (Sa - Pa - Sa'), only heard on that station.
    this.drone = ctx.createGain(); this.drone.gain.value = 0;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 2;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.21;
    const lg = ctx.createGain(); lg.gain.value = 380; lfo.connect(lg).connect(f.frequency); lfo.start();
    const R = STATIONS[3].root * 2;
    for (const fr of [R, R * 1.5, R * 2, R * 2.004]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); }
    f.connect(this.drone).connect(this.bus);
    this.step = 0; this.bar = 0; this.nextT = ctx.currentTime + 0.15;
    this.started = true;
  }
  restart() { if (this.timer) clearInterval(this.timer); this.timer = null; this.started = false; if (this.on) { this.start(); this.run(); } }

  run() {
    if (!this.started) return;
    if (this.on && this.st && !this.timer) { this.nextT = this.ctx.currentTime + 0.1; this.step = 0; this.timer = setInterval(() => this.schedule(), 25); }
    if ((!this.on || !this.st) && this.timer) { clearInterval(this.timer); this.timer = null; }
    this.out.gain.setTargetAtTime(this.vol(), this.ctx.currentTime, 0.25);
    this.drone.gain.setTargetAtTime(this.on && this.st === 4 ? 0.022 : 0, this.ctx.currentTime, 0.4);
    if (this.game && this.game.music && this.game.music.radioDuck) this.game.music.radioDuck(this.on && this.st > 0);
  }

  // He gets into a vehicle / out of it.
  carOn(car) {
    this.car = car; this.on = true;
    if (!this.audio.enabled) return;
    this.start();
    this.run();
    if (this.st) this.announce();
  }
  carOff() { this.on = false; this.car = null; if (this.started) this.run(); }

  // RADIO button: station 1 -> 2 -> 3 -> 4 -> OFF -> 1 ...
  next() {
    this.st = (this.st + 1) % (STATIONS.length + 1);
    this.settings.radio = this.st; this.save();
    if (!this.started) this.start();
    if (!this.started) return;
    this.tune();
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.bar = 0;
    this.run();
    this.announce();
  }
  announce() {
    const g = this.game;
    if (!g || !g.hud) return;
    if (!this.st) { g.hud.toast('📻 RADIO OFF', 1.4); return; }
    const S = STATIONS[this.st - 1];
    g.hud.toast(`📻 ${S.name} · ${S.tag}`, 2);
  }
  // A short burst of static between stations.
  tune() {
    const ctx = this.ctx, t = ctx.currentTime, n = ctx.createBufferSource(); n.buffer = this.audio.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.3);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
    n.connect(f).connect(g).connect(this.audio.musicBus || this.audio.master); n.start(t, Math.random()); n.stop(t + 0.4);
  }

  play(s, t) {
    if (!this.on || !this.st) return;
    const S = STATIONS[this.st - 1], bar = this.bar, beat = 60 / S.bpm / 4, soft = S.soft || 1;
    if (S.swing && s % 2 === 1) t += beat * S.swing;
    const breakBar = bar % 8 === 7 && s >= 8;   // a short break at the end of every 8 bars
    const chord = S.chords[Math.floor(bar / 2) % S.chords.length];
    if (S.kick && S.kick[s] && !breakBar) this.kick(t, 0.75 * soft);
    if (S.snare && S.snare[s]) this.snare(t, 0.38 * soft);
    if (S.hat && s % S.hat === S.hat - 1) this.hat(t, 0.07 * soft, 0.03);
    if (S.bass && S.bass[s] >= 0 && !breakBar) this.bass(t, this.hzOf(S, chord + S.bass[s], 0), beat * 1.7, 0.22 * soft, false);
    if (S.tabla) { const tb = S.tabla[s]; if (tb === 'B') this.bayan(t, 0.32); else if (tb === 'd') this.dayan(t, 0.22); }
    if (S.dhol) { const d = S.dhol[s]; if (d === 'D') this.dhol(t, 0.36, false); else if (d === 't') this.dhol(t, 0.2, true); }
    if (S.lead) {
      const n = S.lead[(bar % (S.lead.length / 16)) * 16 + s];
      if (n >= 0 && bar % 4 !== 3) { if (S.keys) this.pluck(t, this.hzOf(S, n, 2), 0.16); else this.lead(t, this.hzOf(S, n, 2), beat * 2.2, 0.055); }
    }
    if (S.tumbi) { const n = S.tumbi[(bar % 2) * 16 + s]; if (n >= 0) this.pluck(t, this.hzOf(S, n, 2), 0.17); }
    if (S.keys && s % 4 === 0) for (const k of [0, 2, 4]) this.pluck(t + k * 0.012, this.hzOf(S, chord + k, 1), 0.07);   // soft chord
    if (S.keys && Math.random() < 0.12) this.hat(t + Math.random() * beat, 0.018, 0.008);   // vinyl crackle
    if (S.teentaal && s % 2 === 0) {   // one bol per 8th note: the 16-beat cycle spans 2 bars
      const bol = S.teentaal[(bar % 2) * 8 + s / 2];
      if (bol === 'Dha' || bol === 'Dhin') this.bayan(t, bol === 'Dha' ? 0.34 : 0.26);
      if (bol !== '') this.dayan(t, bol === 'Ta' || bol === 'Tin' ? 0.2 : 0.26);
    }
    if (S.raag) {   // the sitar: a slow walk through the raag, resting on Sa, Ga, Pa and Ni
      if (s % 2 === 0 && Math.random() < (s % 8 === 0 ? 0.85 : 0.35)) {
        this.raagNote = Math.max(-1, Math.min(9, (this.raagNote ?? 4) + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
        if (bar % 4 === 3 && s >= 8) this.raagNote = 0;   // back home to Sa at the end of a phrase
        this.pluck(t, this.hzOf(S, this.raagNote, 2), 0.2);
      }
    }
  }
}

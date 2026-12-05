// Voices: Vikram and the people of Navapur SPEAK, using the text-to-speech voices already inside
// the phone or computer (free, works offline on most phones). Story dialogue is Indian English;
// Vikram's reminders, greetings, shopkeepers and police speak the player's language (Hindi, Telugu,
// Tamil, Kannada, Malayalam, Gujarati, Marathi, Bengali, Odia) with the phone's own voice for it.
//   - Mission dialogue: every subtitle line is spoken in that character's voice.
//   - Objectives: Vikram says what to do next ("Okay, first I have to go to Ravi's garage").
//   - Reminders: stand around too long and Vikram reminds you what to do first.
//   - Meeting people: Vikram greets them, they answer in their own voice.
// In the Android app the phone's own TTS engine is used through a small bridge (window.AndroidTTS).
import { pick } from './util.js';
import { getLang, storySpoken, langTag, sayObjective, sayReminder, sayGreeting, spoken, stepWord, localTask, remindText, speakTask, remindSpeech } from './i18n.js';

// Who sounds how. sex: m / f, pitch and rate tweak the same voice so characters sound different.
const CAST = {
  VIKRAM: { sex: 'm', pitch: 0.9, rate: 1.0 },
  RAVI: { sex: 'm', pitch: 1.12, rate: 1.06 },
  SUNNY: { sex: 'm', pitch: 1.22, rate: 1.12 },
  RANA: { sex: 'm', pitch: 0.72, rate: 0.95 },
  'INSPECTOR RANA': { sex: 'm', pitch: 0.72, rate: 0.95 },
  KAPOOR: { sex: 'm', pitch: 0.8, rate: 0.92 },
  'CHHOTA BABU': { sex: 'm', pitch: 1.3, rate: 1.15 },
  NETA: { sex: 'm', pitch: 0.78, rate: 0.9 },
  'THE COMMISSIONER': { sex: 'm', pitch: 0.68, rate: 0.9 },
  COMMISSIONER: { sex: 'm', pitch: 0.68, rate: 0.9 },
  PAPPU: { sex: 'm', pitch: 1.25, rate: 1.18 },
  SALIM: { sex: 'm', pitch: 0.95, rate: 1.05 },
  KAALI: { sex: 'm', pitch: 0.75, rate: 1.0 },
  POLICE: { sex: 'm', pitch: 0.85, rate: 1.12 },
  DADI: { sex: 'f', pitch: 1.05, rate: 0.9 },
  MEENA: { sex: 'f', pitch: 1.15, rate: 1.05 },
  'CAMP LADY': { sex: 'f', pitch: 1.1, rate: 1.0 },
  PRIYA: { sex: 'f', pitch: 1.15, rate: 1.05 },
  '': { sex: 'n', pitch: 1.0, rate: 0.98 },   // the narrator (flashbacks)
};
const FEMALE_WORDS = /\b(DADI|LADY|AUNTY|DIDI|MADAM|WOMAN|GIRL|MEENA|PRIYA|ASSISTANT|NURSE|BRIDE|MOTHER|MAA)\b/;
// Voice names that tell us male / female (Windows, Edge, Apple, Android).
const MALE_NAMES = /ravi|prabhat|rishi|hemant|madhur|kunal|aarav|arjun|mohan|valluvar|gagan|midhun|niranjan|manohar|bashkar|sukant|\bmale|en-in-x-end|hi-in-x-hi[de]|-x-..m-/i;
const FEMALE_NAMES = /heera|neerja|veena|lekha|kalpana|swara|aditi|raveena|shruti|pallavi|sapna|sobhana|dhwani|aarohi|tanishaa|subhasini|female|en-in-x-ene|en-in-x-ahp|en-in-x-cxx|hi-in-x-hi[ac]|-x-..f-/i;

const GREET_M = ['Namaste ji.', 'Bhai, one minute.', 'Excuse me, boss.', 'Hello uncle, how are you?', 'Arre bhai, suniye.', 'Sir ji, quick question.'];
const GREET_F = ['Namaste ji.', 'Didi, one minute.', 'Excuse me, madam.', 'Hello aunty, how are you?', 'Suniye ji, one question.'];
const SAY_OBJ = ['Okay. First, I have to {x}.', 'Right. Now I need to {x}.', 'Chalo, let me {x}.', 'Next, I must {x}.', 'Okay Vikram, {x}.'];
// v10.1: a new numbered step ("Step 3. Now I need to ...").
const SAY_STEP = ['I have to {x}.', 'Now I need to {x}.', 'Next, I must {x}.', 'Chalo, {x}.'];
const SAY_REMIND = ['Arre, focus Vikram. I still have to {x}.', 'No time to waste. I need to {x}.', 'Ravi is counting on me. First I have to {x}.',
  'Chalo chalo, I have to {x}.', 'What am I doing? I must {x} first.'];

// "Drive to Ravi's garage (follow the yellow line)" -> "drive to Ravi's garage"
export function objectiveToSpeech(text) {
  let t = String(text || '').replace(/\([^)]*\)/g, ' ').replace(/·.*$/, ' ').replace(/\b(Mr|Mrs|Dr|St)\./g, '$1');
  t = t.split(/[:!?.]|\s-\s/)[0].replace(/\s+/g, ' ').trim();
  if (!t || /^\d/.test(t)) return '';
  // ALL-CAPS words read badly: "WIN THE RACE" -> "win the race", "CHHOTA BABU" -> "Chhota Babu".
  if (t === t.toUpperCase()) t = t.toLowerCase();
  else t = t.replace(/\b([A-Z]{3,})\b/g, (w) => w[0] + w.slice(1).toLowerCase());
  return t[0].toLowerCase() + t.slice(1);
}
const keyOf = (text) => objectiveToSpeech(text).toLowerCase();

export class Voice {
  constructor(game, settings) {
    this.game = game;
    this.enabled = settings.voice !== false;
    this.native = typeof window !== 'undefined' && window.AndroidTTS ? window.AndroidTTS : null;
    this.web = !this.native && typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;
    this.voices = { m: null, f: null, n: null, list: [] };
    this.lv = { m: null, f: null, n: null, ok: false, sexed: false };   // voices for the chosen language
    this.nativeLang = { tag: '', ok: false, sexed: false, at: -1e9 };
    this.busyUntil = 0; this.cur = null; this.id = 0; this.queue = [];
    this.lastObjKey = ''; this.pendingObj = null; this.objDelay = 0;
    this.idleT = 0; this.reminders = 0; this.lastSpokeObj = -99;
    if (this.web) {
      this.pickVoices();
      if (this.web.addEventListener) this.web.addEventListener('voiceschanged', () => this.pickVoices());
    }
    if (this.native) {
      window.__ttsDone = (id) => { if (this.cur && this.cur.id === Number(id)) this.done(); };
      try {
        const names = JSON.parse(this.native.voices() || '[]'); this.voices.list = names;
        this.voices.sexed = names.some((n) => MALE_NAMES.test(n)) && names.some((n) => FEMALE_NAMES.test(n));
      } catch (e) { /* old app */ }
    }
  }

  get available() { return !!(this.native || (this.web && this.voices.list.length)); }

  // Best Indian English voices: en-IN first, then Hindi voices (they read English with an Indian
  // accent), then any English voice.
  pickVoices() {
    const all = this.web.getVoices() || [];
    const score = (v) => {
      const l = (v.lang || '').toLowerCase().replace('_', '-');
      let s = l === 'en-in' ? 100 : l.startsWith('hi') ? 60 : l === 'en-gb' ? 30 : l.startsWith('en') ? 20 : 0;
      if (/natural|online|neural|premium|enhanced/i.test(v.name)) s += 8;   // the nicer cloud voices (Edge, Apple)
      if (v.localService) s += 1;
      return s;
    };
    const ok = all.filter((v) => score(v) > 0).sort((a, b) => score(b) - score(a));
    this.voices.list = ok;
    const best = ok[0] || null;
    const of = (re) => ok.find((v) => re.test(v.name) && score(v) >= score(best) - 10) || null;
    this.voices.m = of(MALE_NAMES) || best;
    this.voices.f = of(FEMALE_NAMES) || best;
    this.voices.n = best;
    this.voices.sexed = !!(of(MALE_NAMES) && of(FEMALE_NAMES));
    // The chosen Indian language: the best voice the device has for it (the natural cloud voices first).
    const tag = langTag().toLowerCase(), base = tag.slice(0, 2);
    const ls = (v) => {
      const l = (v.lang || '').toLowerCase().replace('_', '-');
      let s = l === tag ? 100 : l.slice(0, 2) === base || (base === 'or' && l.startsWith('ory')) ? 90 : 0;
      if (!s) return 0;
      if (/natural|online|neural|premium|enhanced|wavenet/i.test(v.name)) s += 8;
      if (v.localService) s += 1;
      return s;
    };
    const lok = getLang() === 'en' ? [] : all.filter((v) => ls(v) > 0).sort((a, b) => ls(b) - ls(a));
    const lbest = lok[0] || null, lof = (re) => lok.find((v) => re.test(v.name)) || null;
    this.lv = { m: lof(MALE_NAMES) || lbest, f: lof(FEMALE_NAMES) || lbest, n: lbest, ok: !!lbest, sexed: !!(lof(MALE_NAMES) && lof(FEMALE_NAMES)) };
  }

  // The player picked a language: find the voices for it.
  setLang() {
    if (this.web) this.pickVoices();
    this.nativeLang.at = -1e9;
  }

  // Can this device speak the chosen language? (English always works.)
  langOk() {
    if (getLang() === 'en') return true;
    if (this.native) {
      const N = this.nativeLang, tag = langTag(), now = performance.now();
      if (N.tag !== tag || (!N.ok && now - N.at > 3000)) {   // ask the phone again (its voice engine starts slowly)
        N.tag = tag; N.at = now;
        let r = '';
        try { r = this.native.hasLang ? String(this.native.hasLang(tag) || '') : ''; } catch (e) { r = ''; }
        N.ok = !!r; N.sexed = r.includes('m') && r.includes('f');
      }
      return N.ok;
    }
    return !!(this.web && this.lv.ok);
  }
  // 'ok' / 'missing' for the settings screen, 'app' when the Android app can download the voice.
  voiceStatus() {
    if (getLang() === 'en' || this.langOk()) return 'ok';
    return this.native && this.native.installVoice ? 'app' : 'missing';
  }
  installVoice() { try { if (this.native && this.native.installVoice) this.native.installVoice(); } catch (e) { /* old app */ } }

  // A short line in the player's language: { text, en, lang } (English mode: the game's own line).
  line(key, en) {
    const list = Array.isArray(en) ? en : [en], loc = spoken(key);
    if (!loc) { const s = pick(list); return { text: s, en: s, lang: 'en' }; }
    const i = Math.floor(Math.random() * loc.length);
    return { text: loc[i], en: list[i % list.length], lang: getLang() };
  }
  sayLine(who, key, en, o = {}) { const L = this.line(key, en); return this.say(who, L.text, { ...o, lang: L.lang, en: L.en }); }
  // Vikram says hello in the new language (the language picker).
  sample() { this.stop(); return this.sayLine('VIKRAM', 'intro', ['Namaste! I am Vikram. Chalo, let us rule Navapur.'], { prio: 3 }); }

  castOf(who, sexHint) {
    const name = String(who || '').toUpperCase().replace(/\(.*?\)/g, '').trim();
    const c = CAST[name] || (name.includes('RAVI') ? CAST.RAVI : name.includes('RANA') ? CAST.RANA : name.includes('POLICE') || name.includes('CONSTABLE') || name.includes('OFFICER') ? CAST.POLICE : null);
    if (c) return c;
    const f = sexHint ? sexHint === 'f' : FEMALE_WORDS.test(name);
    // Everyone else: a voice that depends on the name, so the same person always sounds the same.
    let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
    return { sex: f ? 'f' : 'm', pitch: (f ? 1.1 : 0.88) + (h % 7) * 0.035, rate: 0.98 + (h % 5) * 0.03 };
  }

  // Speak one line. prio: 3 = story dialogue, 2 = Vikram's objective lines, 1 = small talk / shouts.
  say(who, text, o = {}) {
    if (!this.enabled || !text) return false;
    // ONE language only. In Hindi, Telugu, Tamil ... mode only lines written in that language are
    // spoken, always with that language's own voice (never English or Hindi in between); story scenes
    // and the Hinglish lines stay as text. No voice for it on this device: silent (Settings says how to get it).
    let lang = o.lang || 'en';
    if (lang !== getLang()) return false;
    if (lang !== 'en' && !this.langOk()) {
      // v11.4: no voice for the chosen language on this phone - Vikram speaks ENGLISH instead of nothing
      // (only when the line has an English version; the text on screen stays in your language).
      if (!this.noVoiceTold && this.game.hud && this.game.mode === 'play') { this.noVoiceTold = true; try { this.game.hud.toast('No voice for your language on this phone - Vikram speaks English. To hear your language: phone Settings > Languages > Text-to-speech > install it', 7); } catch (e) { /* */ } }
      const en = o.en && !/[^\x00-\x7F₹]/.test(o.en) ? o.en : null;
      if (!en) return false;
      text = en; lang = 'en';
    }
    if (this.native && this.native.ttsStatus) {   // v11.4: no voice engine at all on this phone - say how to get one (once)
      let st = ''; try { st = String(this.native.ttsStatus()); } catch (e) { st = ''; }
      if (st === 'none') { if (!this.noEngineTold && this.game.hud && this.game.mode === 'play') { this.noEngineTold = true; try { this.game.hud.toast('This phone has no text-to-speech voice - install "Speech Services by Google" from the Play Store to hear Vikram', 7); } catch (e) { /* */ } } return false; }
    }
    const prio = o.prio ?? 1, now = performance.now();
    if (this.cur && this.speaking && prio <= this.cur.prio) {
      // Busy: small talk waits its turn (a greeting, then the answer); old lines are dropped.
      if (o.queue && this.queue.length < 3) this.queue.push([who, text, { ...o, queue: false, at: now }]);
      return false;
    }
    if (prio >= 2) this.queue = [];
    const clean = String(text).replace(/[“”"]/g, '').replace(/₹\s?([\d,]+)/g, lang === 'en' ? '$1 rupees' : '$1').replace(/[^\p{L}\p{M}\p{N}\s.,!?'%।\u200c\u200d-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return false;
    const c = o.cast || this.castOf(who, o.sex);
    // Big pitch changes sound robotic: when the device has a real man's and a real woman's voice,
    // characters differ only a little (natural); with one voice for everybody, pitch tells them apart.
    const sexed = lang === 'en' ? !!this.voices.sexed : (this.native ? this.nativeLang.sexed : this.lv.sexed);
    const soft = (v, k) => 1 + ((v || 1) - 1) * k;
    const rate = soft(c.rate, lang === 'en' ? 1 : 0.5) * (o.rate || 1), pitch = sexed || lang !== 'en' ? soft(c.pitch, sexed ? 0.35 : 0.6) : c.pitch || 1;
    const id = ++this.id;
    // Safety: even if the speech engine never reports "done", the game goes on.
    const est = (0.75 + clean.length * 0.062 / rate) * 1000;
    this.cur = { id, prio, who };
    this.busyUntil = now + est;
    this.hardEnd = now + est * 2 + 2500;
    if (this.native) {
      try {
        const fem = (c.sex || 'm') === 'f' ? 1 : 0;
        if (this.native.speak2) this.native.speak2(clean, pitch, rate, id, fem, langTag(lang));
        else this.native.speak(clean, pitch, rate, id, fem);
      } catch (e) { this.done(); return false; }
      return true;
    }
    if (!this.web) { this.done(); return false; }   // v11.4: an empty voice list still speaks (the browser's own voice)
    if (!this.webOk && (this.webFail || 0) >= 3) { this.done(); return false; }   // v11.4: this browser's speech never starts - stop waiting for it
    try {
      this.web.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      const V = lang === 'en' ? this.voices : this.lv;
      const v = c.sex === 'f' ? V.f : c.sex === 'n' ? V.n : V.m;
      u.lang = (v && v.lang) || langTag(lang);
      if (v) { try { u.voice = v; } catch (e) { /* some browsers refuse the voice object: the language alone still speaks */ } }
      u.pitch = pitch; u.rate = rate; u.volume = this.game.settingsVolume ?? 1;
      this.cur.t0 = now;
      u.onstart = () => { this.webOk = true; if (this.cur && this.cur.id === id) this.cur.started = true; };
      u.onend = () => { if (this.cur && this.cur.id === id) this.done(); };
      u.onerror = () => { if (this.cur && this.cur.id === id) this.done(); };
      this.web.speak(u);
    } catch (e) { this.done(); return false; }
    return true;
  }

  done() { const was = !!this.cur; this.cur = null; this.busyUntil = 0; if (was && this.onDone) this.onDone(); }   // v13.4: onDone - the audio manager checks the game sound
  // v13.1: the player tapped the subtitle - stop this story line only (queued lines and the next task stay).
  skip() { if (!this.cur || this.cur.prio !== 3) return; this.done(); try { if (this.native) this.native.stop(); else if (this.web) this.web.cancel(); } catch (e) { /* ignore */ } }

  // Is a line still being spoken? (subtitles wait for it)
  get speaking() {
    if (!this.cur) return false;
    const now = performance.now();
    if (now > this.hardEnd) { this.done(); return false; }
    // v11.4: the browser took the line but never started speaking (no speech engine): do not hold the subtitles
    if (this.web && !this.cur.started && this.cur.t0 && now - this.cur.t0 > (this.webOk ? 2000 : 3500)) { this.webFail = (this.webFail || 0) + 1; this.done(); return false; }
    if (this.web && !this.web.speaking && !this.web.pending && now > this.busyUntil - 200) { this.done(); return false; }
    return true;
  }

  stop() {
    this.cur = null; this.busyUntil = 0; this.pendingObj = null; this.queue = [];
    try { if (this.native) this.native.stop(); else if (this.web) this.web.cancel(); } catch (e) { /* ignore */ }
  }
  pause(on) { try { if (this.web) { if (on) this.web.pause(); else this.web.resume(); } else if (this.native && on) this.native.stop(); } catch (e) { /* ignore */ } }

  // ---------- Vikram talks about what to do ----------
  // The objective changed: say it (once per new goal, not for counters like "3 / 8").
  // step: the number of a new mission step (0 = same step) - said first: "Step 3. Now I need to ...".
  objective(text, step = 0) {
    const k = keyOf(text) || String(text || '').toLowerCase().trim();
    this.idleT = 0;   // the text changed (a counter went up): that is progress
    if (step) this.pendingStep = step;
    if (!k || (k === this.lastObjKey && !step)) return;   // a NEW step is always said, even with the same words
    this.lastObjKey = k; this.idleT = 0; this.reminders = 0;
    // v10.4: in EVERY language Vikram says each new task (the same words as the mission box).
    this.pendingObj = text; this.objDelay = 0.9;
  }
  // The player tapped STEPS: say the current step again, at once.
  repeatObjective() {
    const m = this.game.mission;
    if (!m || m.done || !m.objectiveText) return;
    if (getLang() !== 'en') this.game.hud.toast(localTask(m.objectiveText));
    if (!this.enabled) return;
    this.lastObjKey = ''; this.pendingObj = m.objectiveText; this.objDelay = 0; this.pendingStep = m.stepInfo ? m.stepInfo().n : 0;
  }
  // v10.4: a short spoken hint (how to do the task) when he looks stuck. Button names in capitals are
  // read as words ("TAKEDOWN" -> "takedown"), not letter by letter.
  hint(text, prio = 2) {
    if (!this.enabled || !text || this.speaking) return false;
    const t = String(text).replace(/\b[A-Z]{2,}\b/g, (w) => w.toLowerCase());
    return this.say('VIKRAM', t, { prio, lang: getLang(), en: t });
  }
  // v10.8: an URGENT line (surrounded by the police): said at once, over anything else, loud and clear.
  // keepTask (v10.9 car warnings): a mission task waiting to be said is said right after it.
  shout(text, keepTask = false) {
    if (!this.enabled || !text) return false;
    const t = String(text).replace(/\b[A-Z]{2,}\b/g, (w) => w.toLowerCase());
    this.queue = []; if (!keepTask) this.pendingObj = null;
    try { if (this.native) this.native.stop(); else if (this.web) this.web.cancel(); } catch (e) { /* fine */ }
    this.cur = null;
    return this.say('VIKRAM', t, { prio: 3, lang: getLang(), en: t, rate: 1.04 });
  }
  // Some progress happened (kills, pickups...): no reminder needed for a while.
  progress() { this.idleT = 0; }

  update(dt) {
    const g = this.game;
    if (this.web && !this.voices.list.length && (this.repick || 0) < 20) { this.repickT = (this.repickT || 0) - dt; if (this.repickT <= 0) { this.repickT = 2; this.repick = (this.repick || 0) + 1; try { this.pickVoices(); } catch (e) { /* */ } } }   // v11.4
    if (!this.enabled || g.mode !== 'play') return;
    if (this.queue.length && !this.speaking) {
      const [who, text, o] = this.queue.shift();
      if (performance.now() - o.at < 6000) this.say(who, text, o);
    }
    const m = g.mission;
    if (this.pendingObj) {
      this.objDelay -= dt;
      const subsBusy = storySpoken() ? (g.hud.subQueue.length || g.hud.subT > 0) : false;   // v13.1: English, Hindi and Telugu story lines are spoken - wait for them (other languages: text only)
      if (this.objDelay <= 0 && !subsBusy && !this.speaking) {
        const raw = this.pendingObj, x = objectiveToSpeech(raw), n = this.pendingStep || 0;
        this.pendingObj = null; this.pendingStep = 0;
        if (m && !m.done) {
          // A new step: "Step 3." first, so the player hears the mission one step after another.
          if (getLang() === 'en') {
            if (x) { const en = n ? `Step ${n}. ${(n === 1 ? 'First, I have to {x}.' : pick(SAY_STEP)).replace('{x}', x)}` : pick(SAY_OBJ).replace('{x}', x); this.say('VIKRAM', en, { prio: 2, lang: 'en', en }); }
          } else {
            // v10.4: other languages - the mission box sentence, spoken ("స్టెప్ 3. రవి, వెళ్ళి అతనితో మాట్లాడాలి.").
            const s = speakTask(raw);
            const en = x ? (n ? `Step ${n}. ${(n === 1 ? 'First, I have to {x}.' : pick(SAY_STEP)).replace('{x}', x)}` : pick(SAY_OBJ).replace('{x}', x)) : null;
            if (s) this.say('VIKRAM', (n ? stepWord(n) + ' ' : '') + s, { prio: 2, lang: getLang(), en });
          }
          this.lastSpokeObj = g.time;
        }
      }
      return;
    }
    // Reminder: nothing changed for a while (and he is not busy fighting or driving fast).
    if (!m || m.done || !m.objectiveText) { this.idleT = 0; return; }
    const P = g.player;
    const sp = Math.hypot(P.vx || 0, P.vz || 0);
    const busy = (g.dispatch.stars > 0 && sp > 1) || (P.inCar && g.driving.speed > 6) || sp > 3.5;   // (v11.1: standing still = stuck, even with police about: remind at the normal pace)
    this.idleT += busy ? dt * 0.35 : dt;
    const subsWait = storySpoken() ? (g.hud.subQueue.length || g.hud.subT > 0) : g.hud.subQueue.length > 0;
    if (this.idleT > 22 + this.reminders * 12 && this.reminders < 3 && !subsWait && !this.speaking) {
      const x = objectiveToSpeech(m.objectiveText);
      // v10.4: every language - Vikram says the reminder (and the text); from the 2nd reminder on he also
      // says HOW to do it (the first line of the task's guide).
      const how = this.reminders > 0 && m.stepInfo ? m.stepInfo().how : null;
      const tip = how && how.lines && how.lines[0] ? ' ' + String(how.lines[0]).replace(/\b[A-Z]{2,}\b/g, (w) => w.toLowerCase()) : '';
      if (getLang() === 'en') { if (x) { const en = pick(SAY_REMIND).replace('{x}', x) + tip; this.say('VIKRAM', en, { prio: 2, lang: 'en', en }); } }
      else this.say('VIKRAM', remindSpeech(m.objectiveText) + tip, { prio: 2, lang: getLang(), en: x ? pick(SAY_REMIND).replace('{x}', x) : null });
      g.hud.toast(getLang() === 'en' ? m.objectiveText : remindText(m.objectiveText));
      this.idleT = 0; this.reminders++;
    }
  }

  // ---------- Meeting people ----------
  greet(person) {
    const f = person && person.rig && person.rig.sex === 'f', en = pick(f ? GREET_F : GREET_M);
    this.say('VIKRAM', getLang() === 'en' ? en : sayGreeting(), { prio: 1, lang: getLang(), en });
  }
  // A person answers (their voice depends on who they are).
  person(p, text, o = {}) {
    if (!p) return;
    const f = p.rig && p.rig.sex === 'f';
    const seed = Math.floor((p.seed ?? 0) % 997);
    const cast = { sex: f ? 'f' : 'm', pitch: (f ? 1.12 : 0.86) + (seed % 7) * 0.04, rate: 1.0 + (seed % 5) * 0.03 };
    this.say(p.profile?.name || 'PERSON', text, { prio: o.prio ?? 1, cast, queue: o.queue ?? true, lang: o.lang, en: o.en });
  }
}

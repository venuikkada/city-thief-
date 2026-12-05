// City Thief - browser demo: story missions, free roam, guns, cars, police, street life.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { World } from './world.js';
import { buildNetwork, buildLoops, Car, randomTrafficType, randomCarColor, Pedestrian } from './traffic.js';
import { NavGrid } from './nav.js';
import { Dispatch, PoliceCar, Officer } from './police.js';
import { Player, ThirdPersonCamera } from './player.js';
import { Controls } from './controls.js';
import { Hud } from './hud.js';
import { GameAudio } from './audio.js';
import { loadCharacters, loadMoreCrowd, setCharacterQuality, CharacterRig, LOOK } from './characters.js';
import { Effects } from './weapons.js';
import { Driving } from './driving.js';
import { Platforms } from './platforms.js';
import { buildStreetLife, buildWarehouse, Pickups, SpotLife, AmbientPerson } from './ambient.js';
import { MISSIONS, CHAPTERS, MissionRunner, loadSave, writeSave, missionCar, targetOf, clockOf, dailyJob, dailyInfo, todayKey, DAILY_ID, DAILY_UNLOCK, CHALLENGES } from './missions.js';
import { failTip } from './hard11.js';   // v11.5
import { Director } from './director.js';
import { Music } from './music.js';
import { Radio } from './radio.js';
import { Skids } from './skids.js';
import { Rewards, RANKS, SHOP, DAILY, rankOf, rankProgress } from './rewards.js';
import { WEAPONS, SIGHTS } from './weapons.js';
import { Loot } from './loot.js';
import { makeSky } from './sky.js';
import { Atmosphere } from './atmosphere.js';
import { EnvFx } from './envfx.js';
import { PhotoMode } from './photo.js';
import { WheelSystem, carLod, CAR_COLORS } from './vehicles.js';
import { Interact } from './interact.js';
import { Interiors } from './interiors.js';
import { Rooms } from './rooms13.js';
import { Cylinders, Bombs } from './stunts.js';
import { HeliGuns } from './heligun.js';
import { Ambience } from './ambience.js';
import { Voice } from './voice.js';
import { AudioManager, guard } from './audioman.js';
guard(GameAudio, 'audio'); guard(Music, 'music'); guard(Radio, 'radio'); guard(Ambience, 'ambience'); guard(Voice, 'voice');   // v13.1: sound problems never stop the game
import { LayoutEditor, applyLayout } from './layout.js';
import { inNavapur, TOWNS } from './geo.js';
import { LANGS, setLang, getLang, firstLang, t as tr, applyLanguage, howGuide, howLine } from './i18n.js';
import { FreeWorld } from './freeworld.js';
import { Streamer } from './stream.js';
import { Regions } from './regions.js';
import { Railway } from './railway.js';
import { Places } from './places.js';
import { Side } from './side.js';
import { Folk } from './folk.js';
import { Animals } from './animals.js';   // v13: dogs, cows, goats, pigeons, crows
import { Fleet } from './fleet.js';

// Cinematic colour grade, done inside the normal tone mapping (no extra screen pass, cheap on phones):
// filmic curve + a little more colour and contrast + teal shadows and warm highlights.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c = ACESFilmicToneMapping( color );
    float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c = mix( vec3( l ), c, 1.1 );
    c = ( c - 0.5 ) * 1.05 + 0.5;
    c += vec3( -0.004, 0.0, 0.008 ) * ( 1.0 - l ) * l * 4.0 + vec3( 0.018, 0.006, -0.012 ) * l * l;
    return clamp( c, 0.0, 1.0 );
  }`);
import { dist, yawOf } from './util.js';

// ---------- Settings + quality ----------
const SETTINGS_KEY = 'cityThief.settings.v1';
const TIPS_KEY = 'cityThief.tips.v1';   // v13: one-time tips already shown
const isTouch = matchMedia('(pointer: coarse)').matches;
// v13: the towns outside Navapur (for the footstep and echo place) - their streets plus a margin.
const TOWN_BOX = Object.values(TOWNS).map((t) => [Math.min(...t.xs) - 30, Math.max(...t.xs) + 30, Math.min(...t.zs) - 30, Math.max(...t.zs) + 30]);
const DEFAULTS = { look: 1, aim: 0.6, btn: 1, invert: false, sound: true, music: true, voice: true, diff: 1, gfx: null, assist: isTouch, drive: 'buttons', v: 5, time: 'live', vib: true, lefty: false, keymap: {}, volMaster: 1, volSfx: 1, volMusic: 1, volVoice: 1, subs: true, subSize: 'M' };
function loadSettings() {
  try { return Object.assign({ ...DEFAULTS }, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); }
  catch (e) { return { ...DEFAULTS }; }
}
const settings = loadSettings();
// v13.1: the first launch uses the phone's language (Telugu / Hindi / else English); Settings > Language changes it.
if (settings.lang === undefined) { settings.lang = firstLang(); try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ } }
setLang(settings.lang || 'en');   // v13.4: mission steps, Vikram's voice, what people say (menus stay English)
if (settings.v !== 5) { settings.drive = 'buttons'; settings.music = true; settings.v = 5; }   // v5: arrow buttons for cars by default
if (!settings.v12) { settings.time = 'live'; settings.v12 = 1; }   // v12: the day/night clock runs in free roam
// v13.4: "only the voice plays" - a Sound switch or effects slider turned off in an older version stays off for good.
// Switch the effects back on once (the player can still turn them off again in Settings).
if (!settings.v134) {
  settings.sound = true; settings.v134 = 1;
  for (const k of ['volMaster', 'volSfx']) if (!(Number(settings[k]) >= 0.35)) settings[k] = 1;
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ }
}
const params = new URLSearchParams(location.search);
const mem = navigator.deviceMemory || 8;
// v12: AUTO graphics - picked from the phone's memory, cores and graphics chip (Settings can change it).
const GPU = (() => { try { const c = document.createElement('canvas').getContext('webgl'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? String(c.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; } catch (e) { return ''; } })();
const weakGpu = /Mali-(4|T6|T7|T8|G5[12]|G31)|Adreno \(TM\) (2|3|4|50|51|52|53)|PowerVR|SGX|SwiftShader/i.test(GPU);
const cores = navigator.hardwareConcurrency || 8;
const autoQuality = isTouch ? (mem <= 4 || cores <= 4 || weakGpu ? 'low' : 'medium') : (weakGpu ? 'medium' : 'high');
let quality = settings.gfx || autoQuality;
for (const q of ['low', 'medium', 'high']) if (params.has(q)) quality = q;

// How many cars / people live around the player (the city is big; they follow you around).
// v12: at most 20 moving cars (traffic + police patrols) and 40 people near the player (stream.js keeps the
// street sellers / bench sitters that are further away waiting, hidden).
const COUNTS = {
  low: { cars: 10, police: 2, people: 14, life: 12, spots: 8, park: 46, parkP: 0.45 },
  medium: { cars: 15, police: 2, people: 18, life: 24, spots: 10, park: 66, parkP: 0.55 },
  high: { cars: 18, police: 2, people: 20, life: 99, spots: 10, park: 86, parkP: 0.6 },
};
// Evening sun over the sea (south-west).
const SUN_DIR = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
const START = { x: 6.6, z: 19.5, yaw: -Math.PI / 2 };
const EMPTY_INPUT = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 } };
const _fwd = new THREE.Vector3();

class Game {
  constructor() {
    this.quality = quality;
    this.shadows = quality !== 'low';
    setCharacterQuality(quality);
    this.time = 0;
    this.mode = 'loading';
    this.mission = null;
    this.difficulty = Number(settings.diff) || 1;
    this.save = loadSave();
    this.stats = { kills: 0, shots: 0 };
    this.marker = null; this.pins = [];
    this.timeScale = 1; this.slowT = 0; this.raceGo = true; this.raceHold = false; this.takedownTarget = null;

    this.renderer = new THREE.WebGLRenderer({ antialias: quality === 'high', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, { low: 1, medium: 1.5, high: 2 }[quality]));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.CustomToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.shadowMap.enabled = this.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('game').appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xe3b48c, 150, 560);
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1600);

    this.sun = new THREE.DirectionalLight(0xffd2a1, 2.6);
    this.sun.castShadow = this.shadows;
    const size = quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    const sc = this.sun.shadow.camera;
    sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 220;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffe4c4, 0x4a4036, 0.6);
    this.scene.add(this.hemi);

    if (quality === 'high') {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.45, 0.5, 1.0));
      this.composer.addPass(new OutputPass());
      this.renderer.info.autoReset = false;   // count the whole frame (city + glow passes), not only the last pass
    }
    this.audio = new GameAudio();
    window.addEventListener('resize', () => this.resize());
  }

  async load(onProgress) {
    const manager = new THREE.LoadingManager();
    manager.onProgress = (url, loaded, total) => onProgress(loaded / total);
    const [sky, seaTex] = await Promise.all([
      new RGBELoader(manager).loadAsync('assets/sky/sky_256.hdr')   /* v13: 130 KB (was a 1.4 MB 1024x512) */,
      new THREE.TextureLoader(manager).loadAsync('assets/tex/waternormals.jpg'),
      loadCharacters(manager),
    ]);
    sky.mapping = THREE.EquirectangularReflectionMapping;
    this.scene.environment = sky;
    this.skyDome = makeSky(SUN_DIR);
    this.scene.add(this.skyDome);

    this.world = new World(this.scene, quality);
    this.regions = new Regions(this);   // v12: Sagarpet, Rajgarh, the highways, railway, island and landmarks
    buildWarehouse(this);
    this.network = buildNetwork(this.world, this.scene, this.regions);   // v12: + the towns and highways
    this.world.finishStatic();
    this.world.buildSea(seaTex);
    this.regions.afterStatic();          // v12: the land, the lake and the trees (streamed round the camera)
    this.railway = new Railway(this, this.regions);   // v12: the train (Sagarpet - Navapur North - Rajgarh)
    this.atmo = new Atmosphere(this, this.skyDome);
    this.nav = new NavGrid(this.world, -282, -300, 282, 282);
    const navFrom = this.world.buildings.length;
    this.pedLoops = buildLoops();   // v12: + the town blocks of Sagarpet and Rajgarh
    this.waypoint = null;

    this.fx = new Effects(this.scene, quality);
    this.skids = new Skids(this);   // v13: tyre marks + tyre smoke
    this.envfx = new EnvFx(this);   // v13 (after the regions: it makes their trees sway)
    this.photo = new PhotoMode(this);   // v13 photo mode
    this.cine = false; this.tipT = 0;
    this.cars = []; this.policeCars = []; this.peds = []; this.officers = []; this.ambient = [];
    this.wheels = new WheelSystem(this);
    this.pickups = new Pickups(this);
    this.driving = new Driving(this);
    this.platforms = new Platforms(this);   // v11: rooftops, train roof, cable cars... (mission props)
    this.player = new Player(this, START.x, START.z, START.yaw);
    this.camera3p = new ThirdPersonCamera(this, this.camera);
    this.camera3p.snapBehind();
    this.dispatch = new Dispatch(this);
    this.controls = new Controls();
    this.controls.onPad = (on) => { this.hud.toast(on ? '🎮 GAMEPAD CONNECTED' : '🎮 GAMEPAD DISCONNECTED', 2.5); };   // v13
    this.controls.onPause = () => { if (this.mode === 'play') this.pause(); };
    this.hud = new Hud(this);
    this.heliGuns = new HeliGuns(this);                                // v13.1: helicopter guns
    this.voice = new Voice(this, settings);   // Vikram and everyone else speak (story: Indian English; reminders: the player's language)
    this.music = new Music(this.audio);
    this.radio = new Radio(this.audio, settings, () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ } });   // v13: car radio
    this.radio.game = this;
    this.rewards = new Rewards(this);
    this.interact = new Interact(this);
    this.folk = new Folk(this);             // v12: personalities, routines, reactions, panic spreading, stuck rule
    this.animals = new Animals(this);       // v13: street animals (made in code)
    this.fleet = new Fleet(this);           // v12: helicopters, planes, boats, tractors, bikes in fixed places + the ferry
    this.interiors = new Interiors(this);   // walk into any shop or office tower
    this.rooms = new Rooms(this);           // v13.1: ENTER homes, police stations, hospitals, banks, forts, huts, caves...
    this.saveNow = () => writeSave(this.save);
    this.cylinders = new Cylinders(this); this.cylinders.placeCity();   // red gas cylinders that blow up (v9.5)
    this.bombs = new Bombs(this);                                       // sutli bombs
    this.director = new Director(this, missionCar);                     // the city makes crazy things happen (v9.6)
    this.loot = new Loot(this); this.loot.placeCity();                  // guns and scopes lying around, like PUBG (v9.7)
    this.ambience = new Ambience(this);     // far-away city hum, passing cars, birds, crickets, sea, police radio, shop fans
    // v10.7: the phone stopped the sound engine and a new one was built: music and background start again in it.
    this.audio.onRebuild = () => { this.music.restart(); this.radio.restart(); this.music.setEnabled(!!settings.music); this.ambience.reset(); this.audio.setMuted(!settings.sound || this.mode === 'paused'); };

    const n = COUNTS[quality];
    this.spawnTraffic(n.cars, n.police);
    this.spawnPeople(n.people);
    this.spotLife = new SpotLife(this, n.spots);
    this.streetLife = buildStreetLife(this);
    for (const p of this.streetLife) { p.home = { x: p.x, z: p.z, yaw: p.yaw, gesture: p.gesture }; this.ambient.push(p); }
    // Fewer bystanders on phones (the chai stall, dancer and bus stop come first in the list).
    for (const p of this.streetLife.slice(n.life)) { p.remove(); p.home = null; }
    this.streetLife = this.streetLife.slice(0, n.life);
    this.refreshLists();
    this.stream = new Streamer(this);   // v12: chunks, level of detail, people budget, FPS
    this.stream.regions = this.regions;
    this.stream.showFps(!!settings.fps || /[?&]fps\b/.test(location.search));   // Settings > Show FPS, or ?fps in the address
    window.__perf = () => this.stream.report();

    this.dispatch.onStars = (n, was) => {
      if (!(n > 0 && was === 0)) return;
      const D = this.dispatch;
      if (D.responding) {   // v10.1: after the first chase the police need 4 minutes to get there
        const t = Math.ceil(D.respondT), mm = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
        this.hud.showBig(`POLICE COMING IN ${mm}`, '#ffb020', 2.4);
        this.hud.toast(`The police come back in ${Math.round(t / 60)} minutes - finish the job, grab a car, or buy a new SIM / shirt!`);
      } else this.hud.showBig('COPS ARE COMING!', '#ff4438', 2);
    };
    this.dispatch.onArrive = () => {
      if (this.player.dead) return;
      this.hud.showBig('POLICE ARE HERE!', '#ff4438', 2.4);
      this.voice.sayLine('POLICE', 'backup', ['All units, move in! Get him now!'], { prio: 2 });
    };
    this.dispatch.onEscaped = () => this.hud.showBig('YOU LOST THE POLICE', '#4dff66', 2.5);
    this.dispatch.onMessage = (t) => this.hud.toast(t);
    // He beat the cops who came for him: 4 minutes without police (v10.1), then the backup (v13.3: free roam only -
    // in a story mission the police pull back instead, and it is the same stars, at most 20 police).
    this.dispatch.onLull = (on, quiet) => {
      if (on) {
        this.hud.showBig('POLICE DOWN! BACKUP COMING', '#ffb020', 2.4);
        this.hud.toast('The police regroup - get away before the backup comes!');
        this.voice.sayLine('VIKRAM', 'lull', ['They will be back. Chalo, time to disappear!'], { prio: 2 });
      } else if (!quiet && !this.player.dead) {
        this.hud.showBig('POLICE BACKUP IS HERE!', '#ff4438', 2.4);
        this.voice.sayLine('POLICE', 'backup', ['All units, move in! Get him now!'], { prio: 2 });
      }
    };
    // A cop grabbed Vikram: one minute to fight his way out (punch / shoot), or get away.
    this.dispatch.onArrest = (on, quiet) => {
      if (on) { this.hud.showBig('FIGHT BACK!', '#ff3b30', 1.8); this.hud.toast('A COP GRABBED YOU! 1 minute: punch (FIGHT) or shoot to break free'); this.audio.thump(0.8, 70, 0.2); }
      else if (!quiet && !this.player.dead) { this.hud.showBig('YOU BROKE FREE!', '#4dff66', 2); if (this.rewards) this.rewards.event('BROKE FREE', 200, 20); }
    };
    this.dispatch.onBusted = () => {
      const m = this.mission;
      this.endScreen('PAKDE GAYE!', tr('Busted by the Navapur police'));
      setTimeout(() => {
        if (this.mission !== m) return;   // a new mission already started
        this.endScreen(null);
        if (m) m.fail('You were arrested by the Navapur police');
        else if (this.mode === 'play') {
          // Free roam: a fine (10% of your cash, at least ₹200) and you are out again.
          const fine = Math.min(this.save.coins, Math.max(200, Math.round(this.save.coins * 0.1)));
          this.save.coins -= fine; writeSave(this.save);
          this.respawnFree();
          if (fine > 0) this.hud.popup(`POLICE FINE  -₹${fine}`, 'bonus');
        }
      }, 2800);
    };

    // Mission marker: tall glowing beam + ring on the ground.
    this.markerMesh = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 40, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffc531, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.position.y = 20;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2;
    this.markerMesh.add(beam, ring);
    this.markerMesh.visible = false;
    this.scene.add(this.markerMesh);
    this.free = new FreeWorld(this);   // v10.3: the next mission waits in the city (orange M)
    this.places = new Places(this);    // v12: safehouses (buy, rest, fast travel)
    try { this.side = new Side(this); } catch (e) { console.warn('side', e); this.side = null; }   // v12 phase 5: things to do
    this.nav.addSolids(this.world, navFrom);   // (the safehouses, carts, stalls and mela came after the walking grid)
    this.nav.blockWater(this.world);

    this.applySettings();
    applyLayout();
    this.layoutEditor = new LayoutEditor(this);
    this.clock = new THREE.Clock();
    this.loop = this.loop.bind(this);
    this.mode = 'menu';
    requestAnimationFrame(this.loop);
    loadMoreCrowd();   // more kinds of people, in the background
  }

  // ---------- Lists ----------
  humans() { return this._humans; }
  get agents() { return this._agents; }
  get walkers() { return this._walkers; }
  refreshLists() {
    this._humans = [...this.peds, ...this.ambient, ...this.officers];
    const onFoot = this.player && !this.player.inCar && !this.player.dead ? [this.player] : [];
    this._agents = [...this.cars, ...this.peds, ...this.officers, ...this.ambient.filter((a) => !a.dead), ...onFoot];
    this._walkers = [...this.peds, ...this.officers, ...this.ambient, ...onFoot];
  }

  // Scare everyone near (x, z): they run.
  alarm(x, z, r) {
    for (const h of this.humans()) {
      if (!h.dead && h.panicFrom && !h.isOfficer && dist(h.x, h.z, x, z) < r) h.panicFrom(x, z);
    }
  }

  // ---------- Spawning ----------
  // Lane points between min and max metres from the player, away from other cars
  // (and out of the camera's view when hidden = true). Random order.
  freeSpots(minFromPlayer, maxFromPlayer = 9999, hidden = false) {
    const N = this.network.nodes, P = this.player, cam = this.camera.position;
    this.camera.getWorldDirection(_fwd);
    return N.map((nd, i) => (nd.spawnable ? i : -1)).filter((i) => {
      if (i < 0) return false;
      const d = dist(N[i].x, N[i].z, P.x, P.z);
      if (d < minFromPlayer || d > maxFromPlayer) return false;
      if (this.cars.some((c) => Math.abs(c.x - N[i].x) < 8 && Math.abs(c.z - N[i].z) < 8)) return false;
      if (hidden) {
        const dx = N[i].x - cam.x, dz = N[i].z - cam.z, dc = Math.hypot(dx, dz);
        if (dc < 130 && (dx * _fwd.x + dz * _fwd.z) / dc > 0.25 && !this.world.segmentBlocked(cam.x, cam.z, N[i].x, N[i].z)) return false;
      }
      return true;
    }).sort(() => Math.random() - 0.5);
  }

  // Keep the streets around the player busy: far cars come back near him, out of sight.
  recycle() {
    const P = this.player, n = COUNTS[quality];
    for (const c of [...this.cars]) {
      if (c.playerControlled || c.missionCar || c.roadblock) continue;
      const d = dist(c.x, c.z, P.x, P.z);
      if (c.parked || c.wrecked) { if (d > 230 && !c.fleet) this.removeCar(c); continue; }   // (v12: the fleet looks after its own)
      if (c.isPolice && c.pursuing) continue;
      if (d < 115) continue;
      const spot = this.freeSpots(25, 100, true)[0];
      if (spot === undefined) continue;
      c.upcoming = []; c.direct = null; c.lateral = 0; c.obstacle = null;
      c.init(spot);
    }
    const traffic = this.cars.filter((c) => !c.isPolice && !c.parked && !c.wrecked && !c.playerControlled && !c.missionCar).length;
    for (let k = 0; k < 3 && traffic + k < n.cars; k++) {
      const spot = this.freeSpots(25, 100, true)[0];
      if (spot !== undefined) { const c = new Car(this, randomTrafficType(), randomCarColor()); c.init(spot); this.cars.push(c); }
    }
    this.updateParking();
    const police = this.policeCars.filter((c) => !c.wrecked && !c.roadblock && !c.parked && !c.playerControlled).length;
    if (police < n.police) this.spawnPoliceCar(false);
  }

  // Keep a place free of kerb-parked cars (mission stops, stages...). Cleared when the city resets.
  noPark(x, z, r) {
    (this.noParkZones = this.noParkZones || []).push({ x, z, r });
    for (const c of [...this.cars]) if (c.kerbParked && !c.playerControlled && Math.hypot(c.x - x, c.z - z) < r + c.halfL) this.removeCar(c);
  }

  // Parked cars along the kerbs near the player (the same car always stands in the same place).
  updateParking() {
    const n = COUNTS[quality], P = this.player, R = n.park;
    if (!this.parkSpots) {
      this.parkSpots = this.world.parkingSpots().map((sp, i) => {
        const h = (Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1, r = Math.abs(h);
        const types = ['hatchback', 'hatchback', 'sedan', 'sedan', 'suv', 'auto', 'taxi', 'van', 'hatchback', 'sedan'];
        return { ...sp, on: r < n.parkP, type: types[Math.floor(Math.abs(Math.sin(i * 7.31)) * 1e4) % types.length],
          color: CAR_COLORS[Math.floor(Math.abs(Math.sin(i * 3.7)) * 1e4) % CAR_COLORS.length], flip: Math.sin(i * 1.3) > 0, car: null };
      });
    }
    for (const sp of this.parkSpots) {
      if (!sp.on) continue;
      const d = Math.abs(sp.x - P.x) + Math.abs(sp.z - P.z);
      const c = sp.car;
      if (c) {
        // Stolen, wrecked or pushed away: the place is free for this visit.
        if (c.inactive) { sp.car = null; continue; }                      // removed (city reset): park again later
        if (!c.parked || c.wrecked || Math.abs(c.x - sp.x) + Math.abs(c.z - sp.z) > 2.5) { sp.car = null; sp.on = false; continue; }   // stolen / wrecked / pushed
        if (d > R * 1.35 + 20) { this.removeCar(c); sp.car = null; }
        continue;
      }
      if (d > R * 1.35) continue;
      if (this.cars.some((o) => Math.abs(o.x - sp.x) < 5 && Math.abs(o.z - sp.z) < 5)) continue;
      if (this.noParkZones && this.noParkZones.some((zn) => Math.hypot(zn.x - sp.x, zn.z - sp.z) < zn.r + 2.5)) continue;
      const car = this.spawnParkedCar(sp.type, sp.color, sp.x, sp.z, sp.yaw + (sp.flip ? Math.PI : 0));
      car.kerbParked = true;
      sp.car = car;
    }
  }

  spawnTraffic(carCount, policeCount) {
    for (let i = 0; i < policeCount; i++) this.spawnPoliceCar(false);
    for (let i = 0; i < carCount; i++) {
      const node = this.freeSpots(15, 150)[0];
      if (node === undefined) break;
      const c = new Car(this, randomTrafficType(), randomCarColor());
      c.init(node);
      this.cars.push(c);
    }
  }

  spawnPoliceCar(toChase, near = false) {
    let spots = near ? this.freeSpots(40, 90, true) : [];   // near: the first car of a police response
    if (!spots.length) spots = this.freeSpots(toChase ? 70 : 45, toChase ? 160 : 170, true);
    if (!spots.length) return null;
    // v12: some patrols are police jeeps (more of them out on the highway and in the hill towns)
    const n0 = this.network.nodes[spots[0]], outside = n0 && (Math.abs(n0.x) > 249 || n0.z > 249 || n0.z < -272);
    const p = new PoliceCar(this, Math.random() < (outside ? 0.5 : 0.25) ? 'policejeep' : 'police');
    p.init(spots[0]);
    this.cars.push(p); this.policeCars.push(p);
    if (this.dispatch && this.dispatch.chasing && (toChase || this.dispatch.room(this.dispatch.crewSize))) p.beginPursuit();   // not while the police are still on the way / in the breather (v13.3: a patrol joins only within the 20)
    return p;
  }

  spawnOfficer(x, z, yaw, car, opts) {
    const o = new Officer(this, x, z, yaw, car, opts);
    this.officers.push(o);
    return o;
  }

  spawnParkedCar(type, color, x, z, yaw) {
    const c = new Car(this, type, color);
    c.riderOff();   // v12: a parked two-wheeler has nobody on it
    c.x = x; c.z = z; c.yaw = yaw; c.parked = true; c.speed = 0; c.y = this.world.groundAt(x, z);
    c.syncMesh();
    this.cars.push(c);
    return c;
  }

  // A parked police SUV (police parking, missions).
  spawnPoliceCarParked(x, z, yaw) {
    const c = new PoliceCar(this);
    c.x = x; c.z = z; c.yaw = yaw; c.parked = true; c.speed = 0; c.y = this.world.groundAt(x, z);
    c.syncMesh();
    this.cars.push(c); this.policeCars.push(c);
    return c;
  }

  // ---------- Big moments ----------
  // Slow motion for a moment (explosions, last kills, stunt jumps).
  slowmo(sec, scale = 0.35) {
    if (this.slowT > 0 && this.timeScale <= scale) return;
    this.slowT = sec; this.slowScale = scale;
    this.music.whoosh();
  }

  // An explosion at (x, z): hurts people and cars around it (cars can blow up in a chain).
  blast(x, z, r, source, byPlayer, y) {
    if (this.animals) this.animals.scare(x, z, 60);   // v13: animals run, birds fly up
    const P = this.player, cam = this.camera.position;
    const dc = dist(cam.x, cam.z, x, z);
    this.camera3p.shake(Math.max(0, 1.2 - dc / 40));
    this.audio.explosion(Math.max(0.15, 1 - dc / 120), this.audio.spot(x, z, 120));
    if (dc < 45) this.vibrate(60 + 110 * (1 - dc / 45), 0.4 + 0.6 * (1 - dc / 45));   // v13
    if (dc < 35 && this.mode === 'play') this.slowmo(0.7, 0.4);
    // v13.1: high up in a helicopter / plane, a blast down below can't reach him (height counts).
    const pc = P.inCar ? this.driving.car : null, up = pc && pc.flies ? Math.max(0, (pc.y || 0) - (y ?? this.world.groundAt(x, z))) : 0;
    if (P.inCar && this.driving.car === source) { P.health = 0; P.die(x, z - 1); }
    else if (!P.dead) {
      const d = P.inCar ? Math.hypot(dist(pc.x, pc.z, x, z), up) : dist(P.x, P.z, x, z);
      if (d < r) P.takeDamage(110 * (1 - d / r) * (P.inCar ? 0.8 : 1), x, z, 'blast');   // v10.9: the tough car shields him (was x1.5)
    }
    for (const h of this.humans()) {
      if (h.dead) continue;
      const d = dist(h.x, h.z, x, z);
      if (d < r) {
        const wasAlive = !h.dead;
        h.takeDamage(240 * (1 - d / r), byPlayer, x, z);
        if (byPlayer && wasAlive && h.dead && this.rewards && h.isOfficer) this.rewards.kill(h, false);
      }
    }
    for (const c of this.cars) {
      if (c === source || c.exploded) continue;
      const d = c === pc ? Math.hypot(dist(c.x, c.z, x, z), up) : dist(c.x, c.z, x, z);
      if (d < r * 0.9) {
        const k = 1 - d / (r * 0.9);
        // v10.9: HIS car is tough - a blast beside it is a big hit, not the end (warning + time to jump out).
        if (c.playerControlled && c === this.driving.car) { this.driving.blastHit(k); continue; }
        c.takeDamage(140 * k, byPlayer); if (c.wrecked && c.burnT > 0.8) c.burnT = 0.5 + Math.random() * 0.5;
      }
    }
    this.alarm(x, z, 60);
    if (byPlayer) this.dispatch.crime('gunfire', x, z);
    if (this.cylinders) this.cylinders.blast(x, z, r);   // gas cylinders nearby go too (a chain)
  }

  // A loud noise (gunshot): guards nearby come running.
  noise(x, z, r) {
    if (this.animals) this.animals.scare(x, z, r * 1.3);
    for (const o of this.officers) if (o.guard && !o.guard.alerted && !o.dead && dist(o.x, o.z, x, z) < r) o.alert();
  }

  onRankUp(i, rank) { this.hud.rankUp(rank); this.music.rankUp(); }

  // Game events (kills, stunts, explosions...) for the live stream and missions.
  emit(type, data) {
    if (type === 'target' && this.onTarget) this.onTarget();
    if (this.mission && this.mission.onEvent) this.mission.onEvent(type, data);
    if (this.live) this.live.event(type, data);
  }

  // Holi: throw a packet of gulal a few metres ahead (or drop it behind the car).
  throwColor() {
    const P = this.player, car = this.driving.car;
    if (!this.holi || this.colorBombs <= 0) return;
    this.colorBombs--;
    const yaw = car ? car.yaw + Math.PI : P.yaw, d = car ? car.halfL + 2.5 : 5;
    const x = (car ? car.x : P.x) + Math.sin(yaw) * d, z = (car ? car.z : P.z) + Math.cos(yaw) * d;
    this.holi.burst(x, z, 6, 10);
    this.audio.burst(0.35, 900, 300, 0.4);
    this.emit('color');
  }

  // Rank perks and shop items: max health, armour, guns you own.
  applyPerks() {
    const P = this.player, r = this.rewards.rank;
    P.maxHealth = 100 + (r >= 1 ? 20 : 0) + (r >= 5 ? 20 : 0);
    if (P.health > P.maxHealth || !this.mission) P.health = Math.min(P.maxHealth, Math.max(P.health, 0));
    // Guns are picked up now (like PUBG); only the GOLDEN PISTOL from the shop is kept - it takes the pistol's slot.
    if (this.save.weapons.includes('gold') && P.slots[3] !== 'gold') {
      P.slots[3] = 'gold'; P.ammo.gold = { mag: P.magSize('gold'), reserve: WEAPONS.gold.mag * 3 };
      if (P.weapon === 'pistol') P.weapon = 'gold';
      if (P.lastGun === 'pistol') P.lastGun = 'gold';
    }
  }

  // Something picked up: the PICK UP button (guns), or walked over (scopes, ammo, first aid).
  collect(pk) {
    const P = this.player, t = pk.type;
    if (t === 'health') { P.health = Math.min(P.maxHealth, P.health + P.maxHealth * 0.5); this.hud.popup('MEDICAL KIT +50% HEALTH', 'bonus'); }   // v13.1
    else if (t === 'ammo') {
      for (const id of P.owned) P.ammo[id].reserve += Math.round(WEAPONS[id].mag * 4);   // v13.1: more (was 2 magazines, 1 bomb)
      P.bombs = Math.min(15, (P.bombs || 0) + 2); this.hud.setBombs(P.bombs); this.hud.popup('+AMMO +2 BOMBS', 'bonus');
    } else if (t.startsWith('sight_')) {
      const sid = t.slice(6), S = SIGHTS[sid], on = P.addSight(sid);
      const fits = P.owned.some((id) => WEAPONS[id].takes.includes(sid));
      this.hud.showBig(S.name, '#6fd3ff', 1.3);
      this.hud.toast(on ? `${S.name} on the ${WEAPONS[on].name} - AIM to look through it` : fits ? `${S.name} - tap the SIGHT button to put it on` : `${S.name} kept - it goes on a gun it fits (${sid === 'x8' ? 'DMR / sniper' : sid === 'dot' ? 'any gun' : 'AR / DMR / sniper'})`);
    } else if (WEAPONS[t]) P.pickGun(t, pk.ammo);
    if (!pk.taken) this.pickups.take(pk);
    if (!pk.auto && pk.onTake) pk.onTake(pk);   // (auto pick-ups already called it)
    this.audio.pickup();
  }

  // Big end text (death / busted) with grey slow motion.
  endScreen(title, sub) {
    const e = document.getElementById('death');
    if (!title) { e.classList.add('hidden'); document.body.classList.remove('dead'); this.slowT = 0; return; }
    e.innerHTML = `<div class="t">${title}</div><div class="s">${sub}</div>`;
    e.classList.remove('hidden'); document.body.classList.add('dead');
    this.slowT = 2.6; this.slowScale = 0.3;
  }

  removeCar(c) {
    c.inactive = true; c.pursuing = false;
    this.scene.remove(c.mesh);
    this.wheels.remove(c);
    this.cars = this.cars.filter((x) => x !== c);
    this.policeCars = this.policeCars.filter((x) => x !== c);
  }

  spawnPeople(count) {
    const loops = this.pedLoops;
    let placed = 0;
    for (let a = 0; a < count * 60 && placed < count; a++) {
      const loop = loops[Math.floor(Math.random() * loops.length)];
      const i = Math.floor(Math.random() * loop.length);
      const A = loop[i], B = loop[(i + 1) % loop.length], t = Math.random();
      const pos = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
      const d = dist(pos[0], pos[1], START.x, START.z);
      if (d < 5 || d > 90) continue;
      const dir = Math.random() < 0.5 ? 1 : -1;
      this.peds.push(new Pedestrian(this, loop, pos, dir === 1 ? i + 1 : i, dir));
      placed++;
    }
  }

  placePlayer(x, z, yaw) {
    const P = this.player;
    P.spawn = { x, z, yaw };
    P.respawn();
  }

  setMarker(m) {
    if (m && this.marker && this.marker.x === m.x && this.marker.z === m.z && this.marker.r === m.r && this.marker.y === m.y) return;
    this.marker = m;
    this.markerMesh.visible = !!m;
    if (m) {
      this.markerMesh.position.set(m.x, m.y ?? this.world.groundAt(m.x, m.z), m.z);   // (v11: m.y = up on a roof / deck)
      const r = m.moving ? Math.max(1.5, m.r) : m.r;
      this.markerMesh.scale.set(r, m.moving ? 0.25 : 1, r);
    }
  }

  say(lines) { this.hud.say(lines); }

  // v11: the mission's own button. o = { label, icon?, onPress?(g), pulse? } (held state: this.special.held), or null.
  setSpecial(o) {
    this.special = o || null;
    const b = document.getElementById('btn-special');
    if (!b) return;
    b.classList.toggle('hidden', !o);
    b.classList.remove('held'); this.specialHeldShown = false;
    if (!o) return;
    document.getElementById('special-label').textContent = o.label || 'ACTION';
    document.getElementById('special-ic').innerHTML = o.icon || '&#9733;';
    b.classList.toggle('pulse', !!o.pulse);
  }

  // ---------- Resetting the city between missions ----------
  // keep (v10.3 KEEP EXPLORING): Vikram stays where he is, in his car, with his guns.
  resetCity(keep = false) {
    this.voice.stop(); this.voice.lastObjKey = '';
    const P = this.player;
    const myCar = keep && P.inCar ? this.driving.car : null;
    if (this.free && !keep) this.free.setOffer(null);
    if (this.side) this.side.reset();
    if (this.interact) this.interact.reset();
    if (this.interiors) this.interiors.closeAll();
    if (this.rooms && this.rooms.inside) this.rooms.leave(false);
    if (this.cylinders) this.cylinders.reset();
    if (this.director) this.director.reset();
    if (this.bombs) this.bombs.clear();
    if (this.heliGuns) for (const h of [...this.heliGuns.falling]) h.remove();
    if (this.loot) this.loot.reset();
    if (this.driving) this.driving.coasting = [];
    P.bombs = 6; P.dive = null; P.rollT = 0; this.hud.setBombs(6);   // v13.1: 6 bombs (was 3)
    if (P.outfit && !keep) P.setOutfit(null);   // a shirt bought in a shop: back to Vikram's own clothes
    this.noParkZones = [];
    // No half-finished cutscene or flashback may survive a reset.
    if (this.intro) this.intro.abort();
    if (this.cut) { this.cut = null; this.hud.clearSubs(); }
    document.body.classList.remove('cutscene', 'flashback');
    document.getElementById('letterbox').classList.add('hidden');
    document.getElementById('flashback').classList.add('hidden');
    if (this.mission) { this.mission.cleanup(); this.mission = null; }
    this.platforms.clear(); P.plat = null;   // v11: mission platforms go with the mission
    this.endScreen(null);
    if (P.inCar && !myCar) this.driving.exit(true);
    this.dispatch.clear(false);
    this.dispatch.reportTimer = -1; this.dispatch.busting = false; this.dispatch.raid = null; this.dispatch.raidAt = -99;
    for (const o of [...this.officers]) o.remove();
    // Remove stolen / parked / wrecked cars and extra police; keep the traffic count.
    for (const c of [...this.cars]) if ((c.parked || c.wrecked || c.missionCar) && c !== myCar) this.removeCar(c);
    if (myCar) myCar.missionCar = false;   // his car now (a mission car would be taken away later)
    for (const c of this.cars) { c.hold = false; c.bypassT = 0; }   // a mission may have stopped the traffic
    for (let i = this.policeCars.length - 1; i >= 0 && this.policeCars.length > 2; i--) if (this.policeCars[i] !== myCar) this.removeCar(this.policeCars[i]);
    for (const c of this.policeCars) { if (c === myCar) continue; c.crew = []; c.hold = false; c.state = 'patrol'; c.endPursuit(); }
    const n = COUNTS[quality];
    const trafficNow = this.cars.length - this.policeCars.length;
    if (trafficNow < n.cars) this.spawnTraffic(n.cars - trafficNow, 2 - this.policeCars.length);
    // Street life back to normal.
    for (const a of [...this.ambient]) {
      if (!a.home) { a.remove(); continue; }
      if (a.dead) { this.scene.remove(a.mesh); a.rig.dispose(); const fresh = new a.constructor(this, a.home.x, a.home.z, a.home.yaw, { gesture: a.home.gesture }); fresh.home = a.home; this.ambient[this.ambient.indexOf(a)] = fresh; continue; }
      a.x = a.home.x; a.z = a.home.z; a.yaw = a.home.yaw; a.state = 'idle'; a.speed = 0; a.rig.setGesture(a.home.gesture);
    }
    for (const p of this.peds) if (p.dead) { p.deadT = 99; p.respawnElsewhere(); }
    this.pickups.clear();
    for (const rb of [...this.dispatch.roadblocks]) rb.remove();
    if (this.dispatch.heli) this.dispatch.heli.remove();
    this.waypoint = null;
    this.ravi = null;
    // Like PUBG: empty hands at the start (he runs faster), only his pistol in the holster.
    if (!keep) {
      P.slots = { 1: null, 2: null, 3: 'pistol' }; P._weapon = 'fists'; P.lastGun = 'pistol';
      P.sights = new Set(['iron']); P.sightOf = {};
      for (const id of Object.keys(P.ammo)) P.ammo[id] = { mag: 0, reserve: 0 };
      P.ammo.pistol = { mag: P.magSize('pistol'), reserve: 96 };
    }
    P.bloom = 0; P.fp = false;
    this.fx.clearHoles();
    P.reloadT = 0; P.aiming = false; P.carrying = false;
    this.applyPerks();
    P.armor = this.rewards.has('armour') ? 60 : 0;
    P.health = P.maxHealth;
    this.pins = []; this.raceGo = true; this.raceHold = false; this.takedownTarget = null; this.punchTarget = null; this.driving.nitro = 1;
    if (this.dispatch) { const D = this.dispatch; D.arrestT = 0; D.freeT = 0; D.lullOn = false; D.lullT = 0; D.lastCopKill = -999; D.lullEnd = -999; D.chaseStart = -999; D.respondT = 0; D.trackT = 0; D.responses = 0; }
    this.setMarker(null);
    this.hud.clearSubs();
    this.stats = { kills: 0, shots: 0 };
    this.refreshLists();
  }

  // ---------- Modes ----------
  showScreen(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
    if (id) document.getElementById(id).classList.remove('hidden');
  }

  enterPlay() {
    this.showScreen(null);
    document.getElementById('hud').classList.remove('hidden');
    this.controls.enabled = true;
    this.mode = 'play';
    this.clock.getDelta();
    this.audio.start();
    this.music.start();
    try {   // v11.4: the first times - where the sound is controlled
      const n = Number(localStorage.getItem('cityThief.soundTip') || 0);
      if (n < 2) { localStorage.setItem('cityThief.soundTip', String(n + 1)); setTimeout(() => this.hud.toast('\u{1F50A} Music and sound are ON. Hear nothing? Press your phone\'s volume UP button (MEDIA volume). Settings > TEST SOUND checks it.', 6), 2500); }
    } catch (e) { /* private mode */ }
    this.music.setEnabled(!!settings.music);
    this.audio.setMuted(!settings.sound);
    this.controls.lockMouse();
    if (isTouch) {
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  }

  startFreeRoam() {
    this.resetCity();
    this.atmo.set(settings.time || 'live', true);
    this.placePlayer(START.x, START.z, START.yaw);
    // Like PUBG: empty hands. A rifle and a red dot lie right next to him to start with.
    this.loot.starter(START.x, START.z, 'rifle', 'sight_dot');
    this.pickups.spawn('shotgun', 41, 41, { yaw: 0.6 });
    this.pickups.spawn('health', 6.4, 35);
    this.pickups.spawn('ammo', 6.4, 45);
    this.startFreeWorld();
  }

  // v10.3 free world: explore and do what you want; the next story mission waits in the city (orange M).
  startFreeWorld() {
    this.hud.setClock('');
    if (this.atmo.mode !== (settings.time || 'live')) this.atmo.set(settings.time || 'live');   // v12: back to the live clock after a mission
    this.free.setOffer(nextMission());
    const o = this.free.offer;
    this.hud.setMission(tr('FREE ROAM'), (o ? `Go anywhere: Navapur, Sagarpet port, Rajgarh hills. Do what you want. Your next mission is the orange M on the map: MISSION ${o.def.id} · ${o.def.title.toUpperCase()} (${o.label}). Go there when you are ready. ` : 'Go anywhere: Navapur, Sagarpet port, Rajgarh hills. Do what you want. ')
      + 'Guns lie around (yellow light): walk up and PICK UP. Walk into any shop, steal cars, drive to the beach. Want a chase? Pause > CALL THE COPS.');
    if (this.side) { this.side.freeHud(); if (this.side.shops) this.side.shops.wearLook(); }   // v12
    this.enterPlay();
    this.voice.pause(false);
    // v10.4: no box over the game - Vikram says where the next mission is (J on a PC shows the free-world help).
    if (o) setTimeout(() => { if (!this.mission && this.mode === 'play') this.voice.hint(howGuide('free').lines[1]); }, 1800);
  }

  // v10.8: the police surround Vikram (3+ cops close, or one grabbed him): he SHOUTS what to do - run into
  // any building, throw a bomb and fire - in the player's language, with a big message (not again for 35 s).
  surroundCheck(dt) {
    const P = this.player, D = this.dispatch;
    this.surT = (this.surT || 0) - dt;
    if (this.surT > 0 || P.dead || P.inCar || !D.active || D.responding || this.mode !== 'play') return;
    let n = 0;
    for (const o of this.officers) if (!o.dead && !o.inactive && !o.gang && Math.hypot(o.x - P.x, o.z - P.z) < 15 && Math.abs((o.groundY ?? o.y ?? 0) - P.y) < 3) n++;   // (v11.1: cops in the street below a roof do not surround him)
    if (n < 3 && !(D.arrestT > 0)) return;
    this.surT = 35;
    const line = howLine('surrounded');
    this.hud.showBig(tr('SURROUNDED!') || 'SURROUNDED!', '#ff4438', 1.8);
    this.hud.toast(line);
    this.audio.duck(0.6, 3.5);   // the background goes down: the line is loud and clear
    this.voice.shout(line);
  }

  // v10.8: the police helicopter watches him (its spotlight on him, or right above): Vikram says it loud -
  // "the police helicopter is watching you from above, escape from the red circle" - and again every 45 s.
  heliCheck(dt) {
    const P = this.player, H = this.dispatch.heli;
    this.heliT = (this.heliT || 0) - dt;
    if (!H || H.leaving) { if (!H) this.heliSeen = false; return; }
    if (this.heliT > 0 || P.dead || this.mode !== 'play') return;
    const watching = (H.sees && H.sees()) || Math.hypot(H.x - P.x, H.z - P.z) < 60;
    if (!watching || this.surT > 30) return;   // (he just shouted "surrounded": wait a moment)
    this.heliT = 45;
    if (!this.heliSeen) { this.heliSeen = true; this.hud.showBig('POLICE HELICOPTER ABOVE!', '#ffb020', 1.6); }
    const line = howLine('helicopter');
    this.hud.toast(line);
    this.audio.duck(0.5, 3.5);
    this.voice.shout(line);
  }

  // v10.3: after a mission (or leaving one from the pause menu): keep exploring right here.
  continueFree() {
    const P = this.player;
    const down = P.dead || this.dispatch.busting || this.dispatch.arrestT > 0;   // killed or arrested: back home
    this.resetCity(true);
    if (down) { if (P.inCar) this.driving.exit(true); this.placePlayer(START.x, START.z, START.yaw); }
    P.health = P.maxHealth;
    this.startFreeWorld();
  }

  startMission(id, opts = {}) {
    const def = id === DAILY_ID ? dailyJob(opts.date) : MISSIONS.find((m) => m.id === id);   // v11: 0 = Aaj ka Kaam
    if (!def) { this.goMenu(); return; }
    // v10.3: started from the orange M in the city - he keeps the guns he picked up.
    const P = this.player, kit = opts.here ? { slots: { ...P.slots }, ammo: JSON.parse(JSON.stringify(P.ammo)), sights: new Set(P.sights), sightOf: { ...P.sightOf }, lastGun: P.lastGun } : null;
    this.resetCity();
    if (kit) { Object.assign(P, kit); P._weapon = 'fists'; }
    this.atmo.set(def.atmo || 'day', true);
    this.mission = new MissionRunner(this, def, opts);   // opts.fromAct: restart at a checkpoint
    this.hud.setMission(def.daily ? def.title.toUpperCase() : `MISSION ${def.id} · ${def.title.toUpperCase()}`, '');
    this.enterPlay();
    this.mission.start();   // after enterPlay: a flashback can switch to cutscene mode
  }

  respawnFree() {
    this.dispatch.clear(false);
    for (const o of [...this.officers]) o.remove();
    this.placePlayer(START.x, START.z, START.yaw);
  }

  onPlayerDied() {
    const m = this.mission;
    this.endScreen('KHATAM!', tr('Vikram was killed'));
    setTimeout(() => {
      if (this.mission !== m) return;   // a new mission already started
      this.endScreen(null);
      if (m) m.fail('Vikram was killed'); else if (this.mode === 'play' || this.mode === 'cutscene') this.respawnFree();
    }, 3000);
  }

  missionPassed(def, res) {
    this.hud.showBig('MISSION PASSED', '#ffc531', 2.5);
    this.music.passed();
    this.vibrate(90, 0.5);
    this.slowmo(1.2, 0.35);
    if (def.daily) { this.dailyPassed(def, res); return; }
    if (res.stars === 3 && (this.save.stars[def.id] || 0) < 3 && def.hardPlan) {   // v11.5: the first 3 stars pay +25%
      const sum = res.bonuses.reduce((a, b) => a + b[1], 0);
      res = { ...res, bonuses: [...res.bonuses, ['FIRST 3 STARS +25%', Math.round(sum * 0.25)]] };
    }
    this.logMission(def, true);
    const total = res.bonuses.reduce((a, b) => a + b[1], 0);
    const xpBefore = this.save.xp;
    this.save.coins += total;
    this.save.stars[def.id] = Math.max(this.save.stars[def.id] || 0, res.stars);
    this.save.unlocked = Math.max(this.save.unlocked, def.id + 1);
    // v11: the best time counts only a whole run (not one restarted from a checkpoint).
    const best = this.save.best[def.id], R = this.mission.result || {};
    const took = Math.round(R.time || this.mission.totalElapsed || this.mission.elapsed);
    const newBest = R.fresh !== false && (!best || took < best);
    if (newBest) this.save.best[def.id] = took;
    res = { ...res, time: took, target: R.target || targetOf(def), best: this.save.best[def.id] || null, newBest: newBest && !!best, firstTime: !best, clean: R.clean };
    this.rewards.addXP(res.xp);
    writeSave(this.save);
    const text = res.chapterEnd ? `CHAPTER ${res.chapterEnd} COMPLETE! ${def.next}` : def.next;
    const m = this.mission;
    setTimeout(() => {
      if (this.mission !== m) return;
      this.dispatch.clear(false);
      this.showResult(true, res.stars, text, def, { ...res, total, xpBefore, xpAfter: this.save.xp });
    }, 2200);
  }

  // v11 Aaj ka Kaam: cash once a day; the story progress, stars and best times are not touched.
  dailyPassed(def, res) {
    const key = todayKey(), J = this.save.job || (this.save.job = { day: '', done: false, count: 0 });
    const paidToday = J.day === key && J.done;
    const bonuses = paidToday ? [['ALREADY DONE TODAY', 0]] : [['AAJ KA KAAM', def.reward], ['STARS BONUS', res.stars * 50]];
    const total = bonuses.reduce((a, b) => a + b[1], 0), xpBefore = this.save.xp;
    this.save.coins += total;
    if (!paidToday) { J.day = key; J.done = true; J.count = (J.count || 0) + 1; this.rewards.addXP(60 + res.stars * 20); }
    writeSave(this.save);
    const R = this.mission.result || {}, took = Math.round(R.time || this.mission.elapsed);
    const m = this.mission;
    setTimeout(() => {
      if (this.mission !== m) return;
      this.dispatch.clear(false);
      this.showResult(true, res.stars, paidToday ? 'Done again! The cash is paid once a day - new job tomorrow.' : `Today's job done - ₹${total.toLocaleString('en-IN')}! Come back tomorrow for a new one.`, def,
        { ...res, bonuses, total, xpBefore, xpAfter: this.save.xp, time: took, target: R.target || targetOf(def), best: null, newBest: false, firstTime: true, clean: R.clean });
    }, 2200);
  }

  missionFailed(def, reason) {
    this.hud.showBig('MISSION FAILED', '#ff4a3d', 2.5);
    this.music.failed();
    const m = this.mission;
    // v11.5: fails per mission and act (this session): after 3 on the same act, EASY RETRY is offered
    const act = m && m.act ? m.act : 1;
    const F = this.actFails || (this.actFails = {}), k = `${def.id}:${act}`;
    F[k] = (F[k] || 0) + 1;
    this.missionFails = this.missionFails || {}; this.missionFails[def.id] = (this.missionFails[def.id] || 0) + 1;
    this.lastFailAct = act; this.lastFailReason = reason;
    this.logMission(def, false);
    setTimeout(() => { if (this.mission === m) this.showResult(false, 0, reason + '.', def, { act, fails: F[k], tip: failTip(reason) }); }, 2200);
  }

  // v11.5 hidden timer log (for testing): mission id, play time and fails, in the browser console.
  logMission(def, passed) {
    const m = this.mission;
    if (!m || def.daily) return;
    const t = Math.round(m.totalElapsed || m.elapsed || 0);
    console.log(`[CITY THIEF] mission ${def.id} ${passed ? 'PASSED' : 'FAILED'} time ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} (${t} s) act ${m.act || 1} fails ${(this.missionFails && this.missionFails[def.id]) || 0}${m.easyRetry ? ' easy-retry' : ''}`);
  }

  showResult(passed, stars, text, def, res) {
    this.mode = 'result';
    this.controls.enabled = false; this.controls.releaseAll();
    document.exitPointerLock?.();
    document.getElementById('hud').classList.add('hidden');
    const t = document.getElementById('result-title');
    t.textContent = tr(passed ? 'MISSION PASSED' : 'MISSION FAILED');
    t.classList.toggle('fail', !passed);
    [...document.getElementById('result-stars').children].forEach((el, i) => el.classList.toggle('on', i < stars));
    document.getElementById('result-text').textContent = text;
    // v11: the result card - mission name, time against the target, best time, and SHARE ("Can you beat me?").
    document.getElementById('result-name').textContent = def ? (def.daily ? def.title : `MISSION ${def.id} · ${def.title}`) : '';
    const tEl = document.getElementById('result-time');
    if (passed && res && res.time != null) {
      const why = stars >= 3 ? '' : stars === 2 ? (res.clean === false ? 'Finish with no retry or mistakes for 3 stars' : '') : `Beat ${clockOf(res.target)} for 2 stars`;
      tEl.innerHTML = `TIME ${clockOf(res.time)} <span class="tgt">· TARGET ${clockOf(res.target)}</span>${res.newBest ? '<span class="newbest">NEW BEST!</span>' : res.best && !res.firstTime ? ` <span class="tgt">· BEST ${clockOf(res.best)}</span>` : ''}${why ? `<span class="why">${why}</span>` : ''}`;
    } else tEl.textContent = '';
    this.lastShare = passed && res ? { id: def.id, title: def.title, time: res.time, stars, daily: !!def.daily } : null;
    document.getElementById('result-share').classList.toggle('hidden', !this.lastShare);
    animateResult(this, passed, stars, res);
    const next = document.getElementById('btn-next');
    next.classList.toggle('hidden', !passed || !!def.daily || !MISSIONS.find((m) => m.id === def.id + 1));
    this.lastDef = def;
    // Failed? v11.5: the act starts again (not the whole mission). Act 1 = from the start.
    const cp = this.checkpoint, cpBtn = document.getElementById('btn-retry-cp'), easyBtn = document.getElementById('btn-easy-retry');
    const hardFail = !passed && def && def.hardPlan && res && res.act;
    const actN = hardFail ? res.act : cp && cp.id === def.id ? cp.act : 1;
    const useCp = !passed && (hardFail || (cp && cp.id === def.id && cp.act >= 2));
    cpBtn.classList.toggle('hidden', !useCp);
    if (useCp) cpBtn.textContent = hardFail ? `RETRY ACT ${actN}` : `RETRY FROM CHECKPOINT (ACT ${cp.act})`;
    this.retryAct = actN;
    document.getElementById('btn-retry').textContent = !passed ? 'RESTART MISSION' : 'RETRY';
    if (easyBtn) { const showEasy = hardFail && res.fails >= 3; easyBtn.classList.toggle('hidden', !showEasy); if (showEasy) easyBtn.textContent = `EASY RETRY (ACT ${actN}) · max 1 star`; }
    const tipEl = document.getElementById('result-tip');
    if (tipEl) { tipEl.textContent = !passed && res && res.tip ? `TIP: ${res.tip}` : passed && res && res.challenge ? `${res.challenge.ok ? '✓' : '✗'} CHALLENGE: ${res.challenge.text}${res.easyRetry ? ' · EASY RETRY = 1 star' : res.retried ? ' · checkpoint restart = no 2nd star' : ''}` : ''; tipEl.classList.toggle('hidden', !tipEl.textContent); }
    this.showScreen('result-screen');
  }

  goMenu() {
    if (this.mission) { this.mission.cleanup(); this.mission = null; }
    this.mode = 'menu';
    this.controls.enabled = false; this.controls.releaseAll();
    document.exitPointerLock?.();
    document.getElementById('hud').classList.add('hidden');
    this.resetCity();
    updateMenu();
    this.showScreen('menu');
    this.audio.engine(false);
    this.music.setLevel(0);
    this.atmo.set('night', true);   // the menu flies over the neon seafront at night
    if (!this.dailyChecked) { this.dailyChecked = true; setTimeout(showDaily, 600); }
  }

  // v13 cinematic view: no HUD, film bars (buttons stay, faint). F2 or Pause > CINEMATIC VIEW.
  setCine(on) {
    this.cine = !!on;
    document.body.classList.toggle('cine', this.cine);
    if (!this.cine) this.hud.toast('HUD ON', 1.2);
  }

  // v13 one-time tips: each one shows once, ever (remembered on this device).
  tipOnce(id, title, text) {
    if (!this.tipsSeen) { try { this.tipsSeen = new Set(JSON.parse(localStorage.getItem(TIPS_KEY) || '[]')); } catch (e) { this.tipsSeen = new Set(); } }
    if (this.tipsSeen.has(id)) return false;
    this.tipsSeen.add(id);
    try { localStorage.setItem(TIPS_KEY, JSON.stringify([...this.tipsSeen])); } catch (e) { /* fine */ }
    this.hud.showTip(title, text);
    return true;
  }
  checkTips() {
    if (this.mode !== 'play' || this.cine || this.hud.tipT > 0 || this.intro || (navigator.webdriver && !/tips/.test(location.search))) return;
    const P = this.player, t = this.controls.isTouch, K = (d) => keyName(this.controls.keyFor(d));
    if (P.dead) return;
    if (P.inCar) this.tipOnce('car', '🚗 DRIVING', t ? 'Hold DRIFT while you turn to slide the car - drifts earn cash. The camera button changes the view.'
      : `${K('w')} / ${K('s')} gas and brake, ${K('a')} / ${K('d')} steer, ${K(' ')} handbrake to drift - drifts earn cash. ${K('v')} changes the camera.`);
    else if (this.dispatch.stars > 0) this.tipOnce('wanted', '🚨 WANTED', 'The police are after you. Get out of their sight and hide - they give up when they cannot find you.');
    else if (P.health < 40) this.tipOnce('health', '❤ LOW HEALTH', 'Get away from the fight - health comes back by itself when nobody hits you for a few seconds.');
    else if (P.weapon && P.weapon !== 'fists') this.tipOnce('gun', '🔫 GUNS', t ? 'Tap AIM, then FIRE. Aim help can be turned on or off in Settings.'
      : `Right mouse to aim, left mouse to fire, ${K('r')} to reload, ${K('q')} to switch guns.`);
    else if (!this.mission && this.time > 60) this.tipOnce('photo', '📷 PHOTO MODE', (t ? 'Pause > PHOTO MODE' : `Press ${K('k')} (or Pause > PHOTO MODE)`) + ' to stop the world, pick a filter and share a picture on WhatsApp. ' + (t ? 'Pause > CINEMATIC VIEW hides the HUD.' : `${K('f2')} hides the HUD for a film look.`));
    else if (this.atmo && this.atmo.cur.rain > 0.5) this.tipOnce('rain', '🌧 RAIN', 'Wet roads are slippery - brake earlier in cars and bikes.');
  }

  pause() {
    if (this.mode !== 'play') return;
    this.mode = 'paused';
    this.controls.enabled = false; this.controls.releaseAll();
    document.exitPointerLock?.();
    document.getElementById('btn-restart').classList.toggle('hidden', !this.mission);
    document.getElementById('btn-pause-explore').classList.toggle('hidden', !this.mission);   // v10.3
    document.getElementById('btn-pause-cops').classList.toggle('hidden', !!this.mission);
    document.getElementById('time-row').classList.toggle('hidden', !!this.mission);
    document.getElementById('btn-pause-cine').textContent = this.cine ? '🎬 SHOW HUD' : '🎬 CINEMATIC VIEW';   // v13
    for (const x of document.querySelectorAll('[data-time]')) x.classList.toggle('on', x.dataset.time === (settings.time || 'live'));
    // What you are doing right now (shown beside the pause buttons).
    document.getElementById('pause-mtitle').textContent = document.getElementById('mission-title').textContent;
    document.getElementById('pause-obj').textContent = document.getElementById('objective-text').textContent;
    this.showScreen('pause-screen');
    this.audio.setMuted(true);
    this.voice.pause(true);
  }

  // Full-screen map (game waits while it is open).
  openMap() {
    if (this.mode !== 'play') return;
    this.mode = 'map';
    this.controls.enabled = false; this.controls.releaseAll();
    document.exitPointerLock?.();
    document.getElementById('bigmap').classList.remove('hidden');
    this.hud.openBigMap();
  }

  closeMap() {
    if (this.mode !== 'map') return;
    document.getElementById('bigmap').classList.add('hidden');
    this.mode = 'play';
    this.controls.enabled = true;
    this.clock.getDelta();
    this.controls.lockMouse();
  }

  // Short in-engine cutscene: fixed camera, letterbox, subtitles.
  cutscene(opts) {
    this.mode = 'cutscene';
    this.controls.enabled = false; this.controls.releaseAll();
    // Leave the first-person sight view (the body must be seen in the scene).
    const Pl = this.player; Pl.aiming = false; Pl.fp = false; Pl.scopeHide = false; this.camera3p.aimBlend = 0;
    if (Pl.mesh && !Pl.inCar) Pl.mesh.visible = true;
    document.body.classList.add('cutscene');
    document.getElementById('letterbox').classList.remove('hidden');
    this.cut = { from: new THREE.Vector3(...opts.from), at: new THREE.Vector3(...opts.at), t: 0, onDone: opts.onDone,
      to: opts.to ? new THREE.Vector3(...opts.to) : null, dur: opts.dur || 4 };
    for (const [a, b] of opts.faces || []) {
      if (a === this.player) a.yaw = yawOf(b.x - a.x, b.z - a.z);
      else a.faceTarget = b;
    }
    this.hud.clearSubs();
    this.hud.say(opts.lines);
  }

  // "EARLIER..." flashback before a mission: what Vikram did before the theft.
  // shots: [{ at: [x, z], yaw, act: gesture | 'crouch', cam: 'front'|'side'|'back'|'high'|'wide', where, who, text, with: [{ rig, dx, dz, act }] }]
  playIntro(shots, onDone) {
    const P = this.player, comps = [];
    const fb = document.getElementById('flashback');
    document.body.classList.add('flashback'); fb.classList.remove('hidden');
    let i = 0;
    const clear = () => { for (const c of comps.splice(0)) c.remove(); };
    const finish = () => {
      clear();
      document.body.classList.remove('flashback'); fb.classList.add('hidden');
      P.rig.setGesture(null); P.crouching = false;
      this.intro = null;
      onDone();
    };
    const next = () => {
      clear();
      if (!this.intro || i >= shots.length) { finish(); return; }
      const s = shots[i++];
      this.placePlayer(s.at[0], s.at[1], s.yaw ?? 0);
      P.crouching = s.act === 'crouch';
      P.rig.setGesture(s.act && s.act !== 'crouch' ? s.act : null);
      for (const w of s.with || []) {
        const fx0 = Math.sin(P.yaw), fz0 = Math.cos(P.yaw);
        const x = P.x + fx0 * (w.f || 0) + Math.cos(P.yaw) * (w.r || 0), z = P.z + fz0 * (w.f || 0) - Math.sin(P.yaw) * (w.r || 0);
        const a = new AmbientPerson(this, x, z, yawOf(P.x - x, P.z - z), { rig: new CharacterRig(w.rig, { castShadow: this.shadows }), gesture: w.act || 'talk' });
        a.calm = true; a.noInteract = true;
        if (w.face !== false) a.faceTarget = P;
        this.ambient.push(a); comps.push(a);
      }
      this.refreshLists();
      document.getElementById('flashback-where').textContent = s.where || '';
      const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      const CAMS = { front: [[3.3, 1.0, 1.75], [2.3, 0.45, 1.6]], side: [[0.8, 3.6, 1.6], [1.6, 2.5, 1.7]], back: [[-3.4, 0.9, 2.0], [-2.4, 0.4, 1.8]],
        high: [[-5.5, 2.5, 7], [-4, 1.6, 4.6]], wide: [[6, 4, 2.8], [4.6, 2.2, 2.3]] };
      const [ca, cb] = CAMS[s.cam || 'front'];
      const pt = ([f, r, u]) => [P.x + fx * f + rx * r, P.y + u, P.z + fz * f + rz * r];
      this.cutscene({ from: pt(ca), to: pt(cb), at: [P.x + fx * 0.3, P.y + (P.crouching ? 0.9 : 1.35), P.z + fz * 0.3], lines: [[s.who ?? '', s.text]], dur: Math.max(3, s.text.length * 0.065), onDone: next });
    };
    this.intro = {
      skip: () => { i = shots.length; },
      // Quit / restart in the middle of a flashback: clean everything away.
      abort: () => { clear(); document.body.classList.remove('flashback'); fb.classList.add('hidden'); P.rig.setGesture(null); P.crouching = false; this.intro = null; },
    };
    next();
  }

  endCutscene() {
    if (this.mode !== 'cutscene') return;
    document.body.classList.remove('cutscene');
    document.getElementById('letterbox').classList.add('hidden');
    this.hud.clearSubs();
    this.mode = 'play';
    this.controls.enabled = true;
    this.camera3p.snapBehind();
    const done = this.cut.onDone; this.cut = null;
    if (done) done();
  }

  // ---------- Settings ----------
  applySettings() {
    this.camera3p.sensitivity = Number(settings.look);
    this.camera3p.aimSensitivity = Number(settings.aim);
    this.camera3p.invert = !!settings.invert;
    this.difficulty = Number(settings.diff) || 1;
    this.aimAssist = !!settings.assist; this.aimAssistSetting = this.aimAssist;
    this.driving.mode = settings.drive === 'buttons' ? 'buttons' : 'joystick';
    document.body.classList.toggle('drive-buttons', this.driving.mode === 'buttons');
    document.documentElement.style.setProperty('--bs', settings.btn);
    document.body.classList.toggle('subs-off', settings.subs === false);   // v13.1: subtitles on / off and size
    for (const z of ['s', 'l']) document.body.classList.toggle('subs-' + z, String(settings.subSize || 'M').toLowerCase() === z);
    if (this.audio.enabled) this.audio.setMuted(!settings.sound);
    if (this.music) this.music.setEnabled(!!settings.music);
    if (this.voice) { this.voice.enabled = settings.voice !== false; if (!this.voice.enabled) this.voice.stop(); }
    // v13: volume sliders (main, effects, music + radio, voices)
    this.audio.setVolumes({ master: Number(settings.volMaster ?? 1), sfx: Number(settings.volSfx ?? 1), music: Number(settings.volMusic ?? 1) });
    this.settingsVolume = Number(settings.volVoice ?? 1);
    try { if (this.voice && this.voice.native && this.voice.native.setVolume) this.voice.native.setVolume(this.settingsVolume); } catch (e) { /* old app */ }
    // v13: left-handed layout, re-bound keys
    this.controls.lefty = !!settings.lefty; document.body.classList.toggle('lefty', !!settings.lefty);
    this.controls.keymap = settings.keymap || {};
  }

  // v13: what is under his feet (footstep sounds) - or, with place = true, 'city' / 'open' for the echo.
  groundKind(x, z, plat, place = false) {
    if (plat) return plat.move ? 'metal' : 'hard';
    const town = inNavapur(x, z) || TOWN_BOX.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3]);
    if (place) return town ? 'city' : 'open';
    if (this.player.y > 1.2) return 'hard';
    let kind = null;
    for (const r of this.world.mapRects || []) {
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      if (r.kind === 'park' || r.kind === 'dirt' || r.kind === 'sand') return r.kind === 'park' ? 'grass' : r.kind;
      kind = 'hard';
    }
    return kind || (town ? 'hard' : 'grass');
  }

  // v13: a short buzz (phone) or rumble (gamepad) - hits, crashes, blasts. ms: how long; k: 0..1 strength.
  vibrate(ms, k = 0.6) {
    if (!settings.vib || this.mode !== 'play') return;
    const t = performance.now();
    if (t - (this.vibAt || 0) < 70) return;
    this.vibAt = t;
    try { if (navigator.vibrate && this.controls.isTouch) navigator.vibrate(Math.round(ms)); } catch (e) { /* fine */ }
    try { const g = this.controls.padOn && this.controls.pad(); if (g && g.vibrationActuator) g.vibrationActuator.playEffect('dual-rumble', { duration: ms * 1.5, strongMagnitude: k, weakMagnitude: Math.min(1, k + 0.2) }); } catch (e) { /* fine */ }
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.composer) this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  render() {
    const P = this.player;
    // Car wheels (spin + steer) and near/far car detail, right before drawing.
    const now = performance.now(), wdt = Math.min(0.1, (now - (this.lastWheelT || now)) / 1000 * (this.timeScale || 1));
    this.lastWheelT = now;
    this.wheels.update(wdt);
    const cp = this.camera.position;
    for (const c of this.cars) carLod(c, cp.x, cp.z);
    const fx = P.inCar && this.driving.car ? this.driving.car.x : P.x, fz = P.inCar && this.driving.car ? this.driving.car.z : P.z;
    const fy = this.world.groundAt(fx, fz);   // v12: Rajgarh is up on the hills - the sun's shadows follow
    const SD = this.atmo ? this.atmo.sunDir : SUN_DIR;   // v12: the sun moves with the clock
    this.sun.position.set(fx + SD.x * 100, fy + SD.y * 100, fz + SD.z * 100);
    this.sun.target.position.set(fx, fy, fz);
    this.skyDome.position.copy(this.camera.position);
    if (this.composer) { this.renderer.info.reset(); this.composer.render(); } else this.renderer.render(this.scene, this.camera);
  }

  // World that keeps living in every mode (traffic, people, police, effects).
  simulate(dt) {
    { const P = this.player; LOOK.x = P.x; LOOK.z = P.z; LOOK.y = (P.y || 0) + (P.inCar ? 1.2 : 1.6); LOOK.on = !P.dead; }   // v13: people look at Vikram
    this.network.updateSignals(this.time);
    this.world.update(dt, this.time);
    if (this.regions) this.regions.update(dt);
    if (this.railway) this.railway.update(dt);
    for (const c of this.cars) c.update(dt);
    for (const p of this.peds) p.update(dt);
    if (this.animals) this.animals.update(dt);
    if (this.skids) this.skids.update(dt);
    for (const a of [...this.ambient]) if (!a.sleep) a.update(dt);   // (v12: far street life waits)
    for (const o of [...this.officers]) o.update(dt);
    this.pickups.update(dt);
    if (this.loot) this.loot.update(dt);
    if (this.cylinders) this.cylinders.update(dt);
    if (this.bombs) this.bombs.update(dt);
    if (this.director) this.director.update(dt);
    if (this.driving.coast) this.driving.coast(dt);   // a car he bailed out of rolls on by itself
    this.rewards.update(dt);
    this.interiors.update(dt);
    if (this.rooms) this.rooms.update(dt);
    this.spotLife.update(dt);
    this.recycleT = (this.recycleT || 0) - dt;
    if (this.recycleT <= 0) { this.recycleT = 0.5; this.recycle(); }
    this.fx.update(dt);
    this.atmo.update(dt);
    if (this.envfx) this.envfx.update(dt);   // v13: wind, lens rain, mist / haze, leaves, fireflies, spray, festivals
    if (this.live) this.live.update(dt);
    if (this.holi) this.holi.update(dt);
    if (this.markerMesh.visible) {
      const mk = this.markerMesh, cam = this.camera.position;
      mk.children[1].scale.setScalar(1 + Math.sin(this.time * 4) * 0.08);
      // Fade the tall beam when the camera is inside or close to it (no yellow wall in your face).
      const d = Math.hypot(cam.x - mk.position.x, cam.z - mk.position.z);
      mk.children[0].material.opacity = 0.22 * Math.min(1, Math.max(0, (d - mk.scale.x) / 6));
    }
  }

  // v11.4: is the sound really on? The phone paused it (tap to wake) or its MEDIA volume is 0 (Android app: button).
  checkSound() {
    const el = document.getElementById('sound-alert');
    if (!el) return;
    const A = this.audio, N = window.AndroidTTS;
    let msg = '', btn = false;
    if ((this.mode === 'play' || this.mode === 'menu') && settings.sound) {
      if (N && N.mediaVolume) { try { if (Number(N.mediaVolume()) === 0) { msg = 'Your phone\'s MEDIA volume is 0 - no sound'; btn = true; } } catch (e) { /* old app */ } }
      if (!msg && A.ctx && A.needsTap && A.ctx.state !== 'running') msg = 'Sound paused by the phone - TAP HERE';
    }
    el.classList.toggle('hidden', !msg);
    if (msg) { document.getElementById('sound-alert-text').textContent = '\u{1F507} ' + msg; document.getElementById('sound-alert-btn').classList.toggle('hidden', !btn); }
  }

  loop() {
    requestAnimationFrame(this.loop);
    const raw0 = this.clock.getDelta(), raw = Math.min(raw0, 0.05);
    if (this.stream) this.stream.update(raw, raw0);   // v12: what is drawn near and far
    this.soundT = (this.soundT || 0) - raw;
    if (this.soundT <= 0) { this.soundT = 0.5; try { this.checkSound(); } catch (e) { /* never break the game */ } }
    if (this.slowT > 0) { this.slowT -= raw; this.timeScale += ((this.slowT > 0 ? this.slowScale : 1) - this.timeScale) * Math.min(1, raw * 12); }
    else this.timeScale += (1 - this.timeScale) * Math.min(1, raw * 6);
    const dt = raw * this.timeScale;
    this.refreshLists();

    if (this.mode === 'menu' || this.mode === 'result') {
      this.time += dt;
      // Slow flight along the seafront at sunset.
      const a = this.time * 0.035, x = Math.sin(a) * 160;
      this.camera.position.set(x, 15, -268);
      this.camera.lookAt(x + 40, 9, -218);
      this.simulate(dt);
      this.ambience.update(dt);
      this.render();
      return;
    }
    if (this.mode === 'side') { if (this.side) this.side.overlayUpdate(raw); else this.mode = 'play'; this.render(); return; }   // v12: phone / shop / mela game
    if (this.mode === 'photo') { this.photo.update(); this.render(); return; }   // v13: the world stands still for the photo
    if (this.mode === 'paused' || this.mode === 'map' || this.mode === 'layout') { this.render(); return; }

    this.time += dt;
    const P = this.player;

    if (this.mode === 'cutscene') {
      this.cut.t += dt;
      if (this.cut.to) {   // slow camera move (flashback shots)
        const k = Math.min(1, this.cut.t / this.cut.dur), e = k * k * (3 - 2 * k);
        this.camera.position.copy(this.cut.from).lerp(this.cut.to, e);
      } else this.camera.position.copy(this.cut.from).lerp(this.cut.at, Math.min(0.12, this.cut.t * 0.01));
      this.camera.lookAt(this.cut.at);
      this.simulate(dt);
      P.update(dt, EMPTY_INPUT, P.yaw);
      if (this.hud.subT <= 0 && !this.hud.subQueue.length) this.endCutscene();
      this.hud.update(dt);
      this.render();
      return;
    }

    const input = this.controls.poll();
    // v11: the mission's own action button (FLASH, SPRAY, JUMP...). Q works as it while it shows.
    if (this.special) {
      const sp = this.special, pressed = input.specialPressed || input.switchPressed;
      input.switchPressed = false;
      sp.held = !!input.special; sp.pressed = pressed;
      if (this.specialHeldShown !== sp.held) { this.specialHeldShown = sp.held; document.getElementById('btn-special').classList.toggle('held', sp.held); }
      if (pressed && sp.onPress && !P.dead) { try { sp.onPress(this); } catch (e) { /* a button can never break the game */ } }
    }
    if (input.enterPressed && !P.dead) {
      if (!P.inCar && this.rooms && this.rooms.tryEnter()) { /* a door: in / out / up / unlock */ }
      else if (P.inCar) this.driving.exit();
      else { const car = this.driving.nearestCar(P.x, P.z); if (car) this.driving.enter(car); }
    }
    // Silent takedown: behind an unaware guard.
    this.takedownTarget = null;
    if (!P.inCar && !P.dead) {
      for (const o of this.officers) {
        if (!o.guard || o.guard.alerted || o.dead) continue;
        const dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz);
        if (d < 1.8 && (dx * Math.sin(o.yaw) + dz * Math.cos(o.yaw)) / (d || 1) < -0.15) { this.takedownTarget = o; break; }
      }
    }
    // Hand fight (v9.3): a cop or gangster right next to Vikram -> FIGHT (punch). Calm police and
    // guards who have not seen him are left alone (sneak up behind a guard for a TAKEDOWN instead).
    this.punchTarget = null;
    if (!P.inCar && !P.dead && !this.takedownTarget) {
      let best = 2.4;
      for (const o of this.officers) {
        if (o.dead || o.inactive || (o.guard && !o.guard.alerted)) continue;
        if (!o.gang && !this.dispatch.active && !o.forceHostile) continue;
        const d = Math.hypot(o.x - P.x, o.z - P.z);
        if (d < best) { best = d; this.punchTarget = o; }
      }
    }
    if (input.takedownPressed && this.takedownTarget) { this.takedownTarget.takedown(); this.takedownTarget = null; }
    else if (input.fightPressed && this.punchTarget) P.punch(this.punchTarget);
    if (input.bombPressed) this.bombs.throw();   // sutli bomb (v9.5)
    if (!this.rhythm) this.interact.update(dt, input); else this.interact.bar.classList.add('hidden');
    this.folk.update(dt);
    this.voice.update(dt);
    if (input.photoPressed) { if (this.mission || this.photoMode || !this.photo.open()) this.photoPressed = true; }   // v13: K in free roam = photo mode
    this.tipT -= raw;
    if (this.tipT <= 0) { this.tipT = 0.5; try { this.checkTips(); } catch (e) { /* never break the game */ } }
    if (input.colorPressed) this.throwColor();
    // Mission-only buttons (only touch the page when something changed).
    const extra = `${this.holi && this.colorBombs > 0 ? this.colorBombs : 0}|${this.rhythm ? 1 : 0}`;
    if (extra !== this.extraBtns) {
      this.extraBtns = extra;
      document.getElementById('btn-color').classList.toggle('hidden', !(this.holi && this.colorBombs > 0));
      document.getElementById('color-count').textContent = this.colorBombs || 0;
      document.getElementById('btn-dance').classList.toggle('hidden', !this.rhythm);
    }
    if (input.drivemodePressed) {
      settings.drive = this.driving.mode === 'buttons' ? 'joystick' : 'buttons';
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ }
      this.applySettings();
      this.hud.toast(settings.drive === 'buttons' ? 'CAR CONTROLS: ARROW BUTTONS' : 'CAR CONTROLS: JOYSTICK');
    }
    // A mission starts: a small gun kit lies next to Vikram (he starts with empty hands, like PUBG).
    if (this.mission && !this.mission.kitDone && !P.inCar && this.mode === 'play' && P.controlsEnabled) {
      this.mission.kitDone = true;
      const bought = ['rifle', 'shotgun'].find((id) => this.save.weapons.includes(id));   // a gun from the SHOP always waits here
      if (!P.slots[1] && !P.slots[2]) {
        this.loot.starter(P.x, P.z, bought);
        // v10.4: the hint only the first few times (it was on every mission), in the player's language.
        this.save.kitTips = (this.save.kitTips || 0) + 1;
        if (this.save.kitTips <= 3) { this.hud.toast(howLine('kitnear')); writeSave(this.save); }
      }
    }
    if (input.pickupPressed && !P.inCar) {
      const pk = this.pickups.near(P.x, P.z);
      if (pk) this.collect(pk);
    }
    // X: throw colour in the Holi mission, otherwise put the gun away.
    if (input.holsterPressed && this.holi && this.colorBombs > 0) { this.throwColor(); input.holsterPressed = false; }
    if (input.callCopsPressed && !this.mission) this.dispatch.setStars(Math.max(1, this.dispatch.stars), undefined, undefined, true);   // you asked for them: at once
    if (input.stepsPressed && this.mission) this.hud.toggleSteps(undefined, 0, true);   // J: all mission steps (v10.1)
    else if (input.stepsPressed) this.hud.showHow(howGuide('free'), 10);                 // free roam: how the free world works
    this.free.update(dt, input);   // v10.3: the next mission waits in the city (orange M)
    this.places.update(dt, input);  // v12: safehouses
    if (this.side) this.side.update(dt, input);   // v12: jobs, races, shops, mela, street events, phone
    if (this.mode !== 'play') return;   // it started a mission (a flashback = cutscene mode)
    if (input.mapPressed) { this.openMap(); return; }
    if (input.camPressed && P.inCar) {   // v13: CHASE -> FAR -> HOOD -> CINEMATIC
      const M = ['near', 'far', 'hood', 'cine'], i = (M.indexOf(this.carCam || 'near') + 1) % M.length;
      this.carCam = M[i]; this.camera3p.cine = null;
      this.hud.toast(['CAMERA: CHASE', 'CAMERA: FAR CHASE', 'CAMERA: HOOD', 'CAMERA: CINEMATIC'][i], 1.3);
    }
    if (input.radioPressed && P.inCar) this.radio.next();   // v13: next radio station

    this.simulate(dt);
    this.fleet.update(dt);       // v12: parked fleet + the ferry (before the platforms: the ferry deck moves first)
    this.platforms.update(dt);   // v11: moving platforms first - Vikram rides along on them
    if (P.inCar) this.driving.update(dt, input);
    P.update(dt, input, this.camera3p.yaw);
    this.heliGuns.update(dt, input);
    this.camera3p.update(dt, input.look);
    this.dispatch.update(dt);
    this.surroundCheck(dt);   // v10.8
    this.heliCheck(dt);       // v10.8
    if (this.mission) this.mission.update(dt);
    this.hud.update(dt);

    let siren = Infinity;
    for (const p of this.policeCars) if (p.pursuing) siren = Math.min(siren, dist(p.x, p.z, P.x, P.z));
    this.audio.update(siren);
    { const e = this.camera.matrixWorld.elements, c = this.camera.position; this.audio.listen(c.x, c.z, -e[8], -e[10], e[0], e[2]); }   // v13: 3D sound
    this.placeT = (this.placeT || 0) - dt;
    if (this.placeT <= 0) { this.placeT = 0.5; this.audio.setPlace(this.indoors ? 'inside' : this.groundKind(P.x, P.z, null, true)); }
    this.ambience.update(dt);
    const D = this.dispatch, heat = D.stars && !D.lullOn ? (D.responding ? 1 : 2) : 0;   // on the way: tense; the breather: calm
    const mLevel = this.mission ? Math.max(this.mission.music ?? 1, heat) : heat;
    this.music.setLevel(Math.min(3, mLevel + (this.dispatch.stars >= 4 ? 1 : 0)));
    this.render();
  }
}

// ---------- Boot + menus ----------
const game = new Game();
window.__cityThief = game;
const $ = (id) => document.getElementById(id);

// ---------- Language (v9.3): English + 9 Indian languages ----------
function refreshLangUI() {
  const L = LANGS.find((l) => l.id === getLang()) || LANGS[0];
  $('lang-cur').textContent = L.name;
  $('set-lang').textContent = '🔊 ' + L.name + (L.id === 'en' ? '' : ` · ${L.en}`);
}
// Does the phone / computer have a voice for this language? (Android app: a button downloads it.)
function voiceNote() {
  const st = game.voice ? game.voice.voiceStatus() : 'ok', el = $('lang-voice'), btn = $('btn-getvoice');
  btn.classList.toggle('hidden', st !== 'app');
  if (getLang() === 'en') { el.textContent = ''; el.className = 'lang-voice'; return; }
  el.textContent = (st === 'ok' ? tr('VOICE_OK') : tr('VOICE_MISSING') + (st === 'missing' && !window.AndroidTTS ? ' ' + tr('VOICE_TIP') : '')) + ' ' + tr('STORY_NOTE');
  el.className = 'lang-voice ' + (st === 'ok' ? 'ok' : 'miss');
}
function renderLangGrid() {
  const grid = $('lang-grid'); grid.innerHTML = '';
  for (const L of LANGS) {
    const b = document.createElement('button');
    b.className = L.id === getLang() && settings.lang !== undefined ? 'on' : '';
    b.innerHTML = `<b>${L.name}</b><small>${L.en}</small>`;
    b.addEventListener('click', () => chooseLang(L.id));
    grid.appendChild(b);
  }
}
function openLangPicker() { renderLangGrid(); voiceNote(); $('lang-pop').classList.remove('hidden'); }
function chooseLang(id) {
  settings.lang = id; setLang(id);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ }
  applyLanguage(); refreshLangUI(); renderLangGrid(); updateMenu();
  if (game.voice) { game.voice.setLang(); if (game.voice.enabled) game.voice.sample(); }   // Vikram says hello in the new language
  voiceNote(); setTimeout(voiceNote, 1200);         // some phones find their voices a moment later
}
$('btn-lang').addEventListener('click', openLangPicker);
$('set-lang').addEventListener('click', (e) => { e.preventDefault(); openLangPicker(); });
$('btn-lang-done').addEventListener('click', () => { if (settings.lang === undefined) chooseLang(getLang()); $('lang-pop').classList.add('hidden'); });
$('btn-getvoice').addEventListener('click', () => game.voice && game.voice.installVoice());
applyLanguage(); refreshLangUI();

// The opening shows "BUILT BY VENU BRUSHWOOD" for at least 2.5 seconds, even when loading is fast.
const openedAt = performance.now();
// v13: short tips while the game loads (a new one every few seconds).
const LOAD_TIPS = [
  'Drifts earn cash - hold the handbrake (DRIFT) while you turn.',
  'Health comes back by itself when nobody hits you for a few seconds.',
  'Lost? Open the big map and tap anywhere to set a route.',
  'Pause > PHOTO MODE: stop the world, add a filter and share the picture.',
  'Pause > CINEMATIC VIEW hides the HUD - great for videos.',
  'The police lose you when you get out of their sight and hide.',
  'Your game saves by itself after every mission.',
  'Left-handed? Settings > left-handed mode swaps the controls.',
  'Every few game days there is a festival - Holi colours or Diwali fireworks.',
  'A gamepad works on PC - just plug it in. Keys can be changed in Settings.',
  'Rain makes the roads slippery - brake early.',
];
let loadTipI = Math.floor(Math.random() * LOAD_TIPS.length);
const showLoadTip = () => { const e = $('load-tip'); if (e) e.textContent = '💡 ' + LOAD_TIPS[loadTipI++ % LOAD_TIPS.length]; };   // v13.4: English
showLoadTip();
const loadTipTimer = setInterval(showLoadTip, 3500);
game.load((p) => { const pc = Math.round(p * 100) + '%'; $('load-bar').style.width = pc; const e = $('load-pct'); if (e) e.textContent = pc; })
  .then(() => new Promise((ok) => setTimeout(ok, Math.max(0, 2500 - (performance.now() - openedAt)))))
  .then(() => { clearInterval(loadTipTimer); $('loading').classList.add('hidden'); game.goMenu(); })
  .catch((e) => { console.error(e); $('load-text').textContent = 'Could not load the game. Please check your internet and refresh.'; });

function renderMissionList() {
  const list = $('mission-list');
  list.innerHTML = '';
  const stars = Object.values(game.save.stars).reduce((a, b) => a + b, 0);
  $('missions-meta').innerHTML = `&#9733; ${stars} / ${MISSIONS.length * 3}`;
  for (const ch of CHAPTERS) {
    const h = document.createElement('div');
    h.className = 'chapter' + (ch.soon ? ' soon' : '');
    const total = ch.soon ? 0 : MISSIONS.filter((m) => m.id >= ch.from && m.id <= ch.to).reduce((a, m) => a + (game.save.stars[m.id] || 0), 0);
    const count = ch.soon ? 0 : ch.to - ch.from + 1;
    h.innerHTML = `<b>CHAPTER ${ch.id}</b> ${ch.title}${ch.isNew ? ' <span class="new">NEW</span>' : ''}${ch.soon ? ' <span class="tag">COMING SOON</span>' : ` <span class="tag">&#9733; ${total} / ${count * 3}</span>`}${ch.teaser ? `<div class="teaser">${ch.teaser}</div>` : ''}`;
    list.appendChild(h);
    if (ch.soon) continue;
    for (const m of MISSIONS.filter((x) => x.id >= ch.from && x.id <= ch.to)) {
      const locked = m.id >= 21 ? !(m.id === ch.from || (game.save.stars[m.id - 1] || 0) > 0) : m.id > game.save.unlocked;
      const st = game.save.stars[m.id] || 0, best = game.save.best[m.id];
      const card = document.createElement('div');
      card.className = 'mcard' + (locked ? ' locked' : '');
      card.innerHTML = `<div class="num">${m.id}</div><div><div class="t">${m.title}${locked ? ' &#128274;' : ''}${m.hardPlan ? ` <span class="easy hard">HARD · ${m.hardPlan.exp[0]}-${m.hardPlan.exp[1]} MIN</span>` : m.id <= 5 ? ' <span class="easy">EASY · 5-10 MIN</span>' : ''}</div><div class="d">${locked ? 'Finish the mission before to unlock.' : m.brief}${!locked && m.hardPlan && CHALLENGES[m.hardPlan.challenge] ? `<div class="chal">&#9733;&#9733;&#9733; ${CHALLENGES[m.hardPlan.challenge].text}</div>` : ''}</div></div>
        <div class="s">${[0, 1, 2].map((i) => `<span class="${i < st ? '' : 'off'}">&#9733;</span>`).join('')}${best ? `<span class="best">BEST ${clockOf(best)}</span>` : ''}<div class="cash">&#8377;${m.reward.toLocaleString('en-IN')}</div></div>`;
      if (!locked) card.addEventListener('click', () => game.startMission(m.id));
      list.appendChild(card);
    }
  }
}

// Is a mission open to play? (chapters 1-2 open one by one; later chapters start open)
function missionOpen(m) {
  const s = game.save;
  if (m.id < 21) return m.id <= s.unlocked;
  const ch = CHAPTERS.find((c) => !c.soon && m.id >= c.from && m.id <= c.to);
  return !!ch && (m.id === ch.from || (s.stars[m.id - 1] || 0) > 0);
}
function nextMission() {
  const s = game.save;
  return MISSIONS.find((m) => missionOpen(m) && !(s.stars[m.id] > 0)) || MISSIONS.filter(missionOpen).pop() || MISSIONS[0];
}

// Menu: wallet, rank and XP bar, story progress, the PLAY button.
function updateMenu() {
  const s = game.save, r = rankOf(s.xp);
  const done = MISSIONS.filter((m) => (s.stars[m.id] || 0) > 0).length, nm = nextMission();
  $('menu-story-sub').textContent = `${done} / ${MISSIONS.length} ${tr('done')} · ★ ${Object.values(s.stars).reduce((a, b) => a + b, 0)}`;
  $('continue-sub').textContent = `${tr('MISSION')} ${nm.id} · ${nm.title.toUpperCase()}`;
  $('menu-coins').textContent = s.coins.toLocaleString('en-IN');
  // v11 Aaj ka Kaam: today's job on the menu (locked until mission 5 is passed, done = come back tomorrow)
  const J = dailyInfo(), jobDone = !!(s.job && s.job.day === J.key && s.job.done), locked = (s.unlocked || 1) < DAILY_UNLOCK;
  $('menu-job-sub').textContent = locked ? 'Unlocks after mission 5' : jobDone ? 'Done today ✓ · new job tomorrow' : `${J.title} · ₹${J.reward}`;
  $('btn-job').classList.toggle('locked', locked); $('btn-job').classList.toggle('done', jobDone);
  $('menu-rank').textContent = RANKS[r].name;
  $('menu-xp-fill').style.width = Math.round(rankProgress(s.xp) * 100) + '%';
  $('menu-xp-text').textContent = r < RANKS.length - 1 ? `${s.xp} / ${RANKS[r + 1].xp} XP` : `${s.xp} XP · MAX RANK`;
}

// Shop: spend your cash on guns and upgrades (no real money).
function renderShop() {
  const list = $('shop-list'), R = game.rewards;
  $('shop-coins').textContent = game.save.coins.toLocaleString('en-IN');
  list.innerHTML = '';
  for (const it of SHOP) {
    const owned = !it.consumable && R.has(it.id), rankOk = R.rank >= it.rank;
    const d = document.createElement('div');
    d.className = 'scard' + (owned ? ' owned' : '');
    let btn;
    if (owned) btn = `<span class="own">${tr('OWNED')} &#10003;</span>`;
    else if (!rankOk) btn = `<span class="need">RANK: ${RANKS[it.rank].name}</span>`;
    else btn = `<button class="buy${game.save.coins >= it.price ? '' : ' poor'}">&#8377;${it.price.toLocaleString('en-IN')}</button>`;
    d.innerHTML = `<div class="ic">${it.icon}</div><div class="nm">${it.name}${it.consumable ? ` <small>(you have ${game.save.ammoBoxes || 0})</small>` : ''}</div><div class="ds">${it.desc}</div>${btn}`;
    const b = d.querySelector('button');
    if (b) b.addEventListener('click', () => {
      if (R.buy(it.id)) { game.music.start(); game.music.cash(); renderShop(); updateMenu(); }
      else b.textContent = tr('NOT ENOUGH CASH');
    });
    list.appendChild(d);
  }
}

// Daily reward: a bigger present every day in a row.
function showDaily() {
  const r = game.rewards.dailyAvailable();
  if (!r || game.mode !== 'menu') return;
  const box = $('daily-days');
  box.innerHTML = DAILY.map((a, i) => `<div class="day${i + 1 === Math.min(r.day, 7) ? ' today' : i + 1 < r.day ? ' got' : ''}"><small>${tr('DAY')} ${i + 1}</small>&#8377;${a.toLocaleString('en-IN')}</div>`).join('');
  $('daily-title').textContent = `${tr('DAILY REWARD')} · ${tr('DAY')} ${r.day}`;
  $('daily').classList.remove('hidden');
}
$('btn-daily').addEventListener('click', () => {
  const r = game.rewards.claimDaily();
  $('daily').classList.add('hidden');
  if (r) { updateMenu(); flashCoins(`+₹${r.amount.toLocaleString('en-IN')}`); }
});
function flashCoins(text) {
  const f = $('coin-burst');
  f.textContent = text; f.classList.remove('hidden');
  f.style.animation = 'none'; void f.offsetWidth; f.style.animation = '';
  setTimeout(() => f.classList.add('hidden'), 1800);
}

// Results: stars pop in, cash counts up line by line, XP bar fills.
function animateResult(g, passed, stars, res) {
  const cashEl = $('result-cash'), list = $('result-bonus'), xpBox = $('result-xp');
  [...$('result-stars').children].forEach((el, i) => { el.classList.remove('on'); if (i < stars) setTimeout(() => { el.classList.add('on'); g.music.checkpoint(); }, 400 + i * 350); });
  list.innerHTML = ''; cashEl.textContent = ''; xpBox.classList.add('hidden');
  if (!passed || !res) return;
  let shown = 0;
  res.bonuses.forEach(([label, amount], i) => setTimeout(() => {
    const row = document.createElement('div'); row.className = 'brow';
    row.innerHTML = `<span>${label}</span><b>+&#8377;${amount.toLocaleString('en-IN')}</b>`;
    list.appendChild(row);
    const from = shown; shown += amount;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 350);
      cashEl.textContent = '₹' + Math.round(from + (shown - from) * k).toLocaleString('en-IN');
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick); g.music.cash();
  }, 1500 + i * 380));
  setTimeout(() => {
    xpBox.classList.remove('hidden');
    const r0 = rankOf(res.xpBefore), r1 = rankOf(res.xpAfter);
    $('result-xp-text').textContent = `+${res.xp} XP` + (r1 > r0 ? ` · RANK UP: ${RANKS[r1].name}!` : ` · ${RANKS[r1].name}`);
    const fill = $('result-xp-fill');
    fill.style.transition = 'none'; fill.style.width = (r1 > r0 ? 0 : Math.round(rankProgress(res.xpBefore) * 100)) + '%';
    void fill.offsetWidth; fill.style.transition = 'width 1s ease-out';
    fill.style.width = Math.round(rankProgress(res.xpAfter) * 100) + '%';
    if (res.earned) { const row = document.createElement('div'); row.className = 'brow dim'; row.innerHTML = `<span>Picked up during the mission</span><b>&#8377;${res.earned.toLocaleString('en-IN')}</b>`; list.appendChild(row); }
  }, 1600 + res.bonuses.length * 380);
}

let settingsReturn = 'menu';
function openSettings(from) {
  settingsReturn = from;
  $('set-look').value = settings.look; $('set-aim').value = settings.aim; $('set-btn').value = settings.btn;
  $('set-invert').checked = !!settings.invert; $('set-sound').checked = !!settings.sound;
  $('set-diff').value = String(settings.diff); $('set-gfx').value = settings.gfx || 'auto';
  $('set-fps').checked = !!settings.fps;
  $('set-assist').checked = !!settings.assist; $('set-drive').value = settings.drive; $('set-music').checked = !!settings.music;
  $('set-voice').checked = settings.voice !== false; $('set-subs').checked = settings.subs !== false; $('set-subsize').value = settings.subSize || 'M';
  $('set-vib').checked = settings.vib !== false; $('set-lefty').checked = !!settings.lefty;
  $('set-vmaster').value = settings.volMaster ?? 1; $('set-vsfx').value = settings.volSfx ?? 1; $('set-vmusic').value = settings.volMusic ?? 1; $('set-vvoice').value = settings.volVoice ?? 1;
  game.showScreen('settings-screen');
}
function saveSettings() {
  settings.look = $('set-look').value; settings.aim = $('set-aim').value; settings.btn = $('set-btn').value;
  settings.invert = $('set-invert').checked; settings.sound = $('set-sound').checked; settings.diff = $('set-diff').value;
  settings.assist = $('set-assist').checked; settings.drive = $('set-drive').value; settings.music = $('set-music').checked;
  settings.voice = $('set-voice').checked; settings.subs = $('set-subs').checked; settings.subSize = $('set-subsize').value;
  settings.vib = $('set-vib').checked; settings.lefty = $('set-lefty').checked;
  settings.volMaster = Number($('set-vmaster').value); settings.volSfx = Number($('set-vsfx').value); settings.volMusic = Number($('set-vmusic').value); settings.volVoice = Number($('set-vvoice').value);
  const gfxSel = $('set-gfx').value, gfx = gfxSel === 'auto' ? autoQuality : gfxSel;
  const gfxChanged = gfx !== quality;
  settings.gfx = gfxSel === 'auto' ? null : gfxSel;
  settings.fps = $('set-fps').checked;
  if (game.stream) game.stream.showFps(settings.fps);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ }
  game.applySettings();
  if (gfxChanged) location.href = location.pathname;   // new graphics level needs a reload
}
for (const id of ['set-look', 'set-aim', 'set-btn', 'set-invert', 'set-sound', 'set-diff', 'set-assist', 'set-drive', 'set-music', 'set-voice', 'set-subs', 'set-subsize', 'set-fps', 'set-vib', 'set-lefty', 'set-vmaster', 'set-vsfx', 'set-vmusic', 'set-vvoice']) $(id).addEventListener('change', saveSettings);
// v13: PC KEYS - change any key (tap the key, press the new one; the two keys swap jobs, nothing is lost).
const KEY_ACTIONS = [['Move forward / gas', 'w'], ['Move back / brake', 's'], ['Move left', 'a'], ['Move right', 'd'], ['Sprint / nitro', 'shift'],
  ['Jump / handbrake', ' '], ['Climb', 'l'], ['Crouch', 'c'], ['Reload', 'r'], ['Switch gun', 'q'], ['Get in / out', 'e'], ['Pick up', 'g'],
  ['Fight / takedown', 't'], ['Aim (toggle)', 'z'], ['Put gun away', 'x'], ['Horn / hire', 'h'], ['Car camera', 'v'], ['Radio station', '.'],
  ['Map', 'm'], ['Phone', 'tab'], ['Photo (free roam: photo mode)', 'k'], ['Talk', 'y'], ['Rob', 'u'], ['Buy', 'i'], ['Push', 'o'], ['Dance', 'b'], ['Throw bomb', 'n'],
  ['Mission steps', 'j'], ['Call the police', 'p'], ['Cinematic view (hide HUD)', 'f2']];
const keyName = (k) => (k === ' ' ? 'SPACE' : k === null ? '-' : k.length === 1 ? k.toUpperCase() : k.replace('arrow', '').toUpperCase());
function drawKeys() {
  const box = $('keys-list');
  box.innerHTML = '';
  for (const [label, def] of KEY_ACTIONS) {
    const row = document.createElement('div'); row.className = 'key-row';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'mini-btn key-btn'; b.textContent = keyName(game.controls.keyFor(def));
    b.addEventListener('click', () => {
      b.textContent = 'PRESS A KEY'; game.controls.binding = true;
      const take = (e) => {
        e.preventDefault(); e.stopPropagation();
        window.removeEventListener('keydown', take, true);
        game.controls.binding = false;
        if (e.key !== 'Escape') { game.controls.bind(def, e.key); settings.keymap = { ...game.controls.keymap }; try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (err) { /* fine */ } }
        drawKeys();
      };
      window.addEventListener('keydown', take, true);
    });
    const span = document.createElement('span'); span.textContent = label;
    row.append(span, b); box.append(row);
  }
}
$('btn-keys').addEventListener('click', () => { const p = $('keys-panel'); p.classList.toggle('hidden'); if (!p.classList.contains('hidden')) drawKeys(); });
$('btn-keys-reset').addEventListener('click', () => { game.controls.keymap = {}; settings.keymap = {}; try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ } drawKeys(); });
$('btn-shop').addEventListener('click', () => { renderShop(); game.showScreen('shop-screen'); });
$('btn-layout').addEventListener('click', () => game.layoutEditor.open(settingsReturn === 'pause' ? 'pause' : 'settings'));
$('btn-pause-layout').addEventListener('click', () => game.layoutEditor.open('pause'));
$('set-gfx').addEventListener('change', saveSettings);

$('btn-story').addEventListener('click', () => { renderMissionList(); game.showScreen('missions-screen'); });
$('btn-free').addEventListener('click', () => game.startFreeRoam());
$('btn-job').addEventListener('click', () => { if ((game.save.unlocked || 1) < DAILY_UNLOCK) { game.hud.toast('Aaj ka Kaam unlocks after mission 5'); return; } game.startMission(DAILY_ID); });
// v10.7: every touch, key and return to the game wakes the sound up (phones can pause it at any time).
$('sound-alert').addEventListener('click', () => {
  const A = game.audio, N = window.AndroidTTS;
  try { if (!A.ctx) A.start(); A.wake(); } catch (e) { /* */ }
  try { if (N && N.volumeUp) N.volumeUp(); } catch (e) { /* old app */ }
  A.needsTap = false; game.checkSound();
});
// v13.1: ONE audio manager unlocks, wakes, checks (every 2 s) and keeps alive the sound, music and voice (audioman.js).
game.audioMan = new AudioManager(game, () => !!settings.sound);
window.__wakeAudio = () => game.audioMan.wake('app');   // the Android app calls it after the phone's voice speaks and when the app comes back
// TEST SOUND (settings): a gunshot, footsteps and a car horn - and what to do if nothing is heard.
$('btn-testsound').addEventListener('click', () => {
  const A = game.audio;
  A.start(); A.wake();
  A.setMuted(false);
  A.gunshot('pistol', 1);
  setTimeout(() => A.footstep(0.4, 'hard', false), 450); setTimeout(() => A.footstep(0.4, 'hard', false), 800); setTimeout(() => A.horn(1, true), 1200);
  setTimeout(() => { A.setMuted(!settings.sound || game.mode === 'paused'); }, 2400);
  const st = A.ctx ? A.ctx.state : 'none';
  $('testsound-note').textContent = !settings.sound ? 'SOUND is OFF above - turn it ON.' : st === 'running' ? 'Playing: a gunshot, footsteps, a horn. Nothing? Turn up the phone\'s MEDIA volume.' : 'The phone paused the sound - tap TEST SOUND again.';
});
// A soft tick on every menu button.
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.big-btn,.mode,.play-btn,.mini-btn,.back-btn,.icon-btn,.mcard,.buy,.time-row button')) game.audio.click(); }, true);
// PLAY: carry on with the story (the first open mission not finished yet).
$('btn-continue').addEventListener('click', () => game.startMission(nextMission().id));
$('btn-settings').addEventListener('click', () => openSettings('menu'));
for (const b of document.querySelectorAll('[data-back]')) {
  b.addEventListener('click', () => {
    if (b.closest('#settings-screen') && settingsReturn === 'pause') game.showScreen('pause-screen');
    else game.showScreen('menu');
  });
}
$('btn-pause').addEventListener('pointerdown', (e) => { e.stopPropagation(); game.pause(); });
document.addEventListener('keydown', (e) => {
  if (game.choiceHook && (e.key === '1' || e.key === '2' || e.key === '3')) game.choiceHook(e.key === '1' ? 'a' : e.key === '2' ? 'b' : 'c');
  if (e.key === 'Escape' && game.mode === 'play' && !document.pointerLockElement) game.pause();
  if (game.mode === 'play' && !game.controls.binding && game.controls.mapKey(e.key) === 'f2') { e.preventDefault(); game.setCine(!game.cine); }   // v13
  if (game.mode === 'map' && (e.key === 'Escape' || e.key.toLowerCase() === 'm')) game.closeMap();
  if (game.mode === 'side' && e.key === 'Escape' && game.side) game.side.closeOverlay();
});
$('btn-resume').addEventListener('click', () => { game.showScreen(null); game.mode = 'play'; game.controls.enabled = true; game.clock.getDelta(); game.audio.setMuted(!settings.sound); game.voice.pause(false); game.controls.lockMouse(); });
$('btn-restart').addEventListener('click', () => { if (game.mission) game.startMission(game.mission.def.id); });
$('btn-pause-settings').addEventListener('click', () => openSettings('pause'));
// Free roam: start a police chase from the pause menu (the HUD only shows walking / driving buttons).
$('btn-pause-photo').addEventListener('click', () => { game.photo.open(); });   // v13
$('btn-pause-cine').addEventListener('click', () => { $('btn-resume').click(); game.setCine(!game.cine); });
$('btn-cine').addEventListener('click', () => game.setCine(false));
$('btn-pause-cops').addEventListener('click', () => { $('btn-resume').click(); if (!game.mission) game.dispatch.setStars(Math.max(1, game.dispatch.stars), undefined, undefined, true); });
for (const b of document.querySelectorAll('[data-time]')) {
  b.addEventListener('click', () => {
    settings.time = b.dataset.time;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* fine */ }
    game.atmo.set(settings.time);
    for (const x of document.querySelectorAll('[data-time]')) x.classList.toggle('on', x === b);
  });
}
$('btn-quit').addEventListener('click', () => game.goMenu());
// v10.3 free world: leave the mission / after the result, stay in the city and explore.
$('btn-pause-explore').addEventListener('click', () => game.continueFree());
$('btn-explore').addEventListener('click', () => game.continueFree());
$('btn-next').addEventListener('click', () => game.startMission(game.lastDef.id + 1));
$('btn-retry').addEventListener('click', () => game.startMission(game.lastDef.id));
$('btn-retry-cp').addEventListener('click', () => { const cp = game.checkpoint, d = game.lastDef; const act = d.hardPlan && game.retryAct ? game.retryAct : cp && cp.id === d.id ? cp.act : 1; game.startMission(d.id, { fromAct: act > 1 && cp && cp.id === d.id ? act : 1 }); });
$('btn-easy-retry').addEventListener('click', () => { const cp = game.checkpoint, d = game.lastDef, act = game.retryAct || 1; game.startMission(d.id, { fromAct: act > 1 && cp && cp.id === d.id ? act : 1, easyRetry: true }); });   // v11.5
$('btn-result-menu').addEventListener('click', () => game.goMenu());
// v11: SHARE the result - "Can you beat me? Play City Thief" - with the phone's share sheet, else WhatsApp.
$('btn-share-result').addEventListener('click', () => shareResult());
function shareResult() {
  const r = game.lastShare;
  if (!r) return;
  const stars = '★'.repeat(r.stars) + '☆'.repeat(3 - r.stars);
  const text = `CITY THIEF · ${r.daily ? r.title : `Mission ${r.id}: ${r.title}`}\n⏱ ${clockOf(r.time)}  ${stars}\nCan you beat me? Play City Thief: ${PLAY_URL}`;
  // (the Android app opens a link it does not own in WhatsApp; the PC app and browsers open a new window)
  const wa = () => { const url = waLink(text); try { if (window.AndroidTTS) location.href = url; else window.open(url, '_blank', 'noopener'); } catch (e) { /* nothing to open it with */ } };
  try {
    if (navigator.share && !IN_APP) { navigator.share({ title: 'City Thief', text }).catch((e) => { if (!e || e.name !== 'AbortError') wa(); }); return; }
  } catch (e) { /* no share sheet: WhatsApp */ }
  wa();
}
$('btn-skip').addEventListener('click', () => { if (game.intro) game.intro.skip(); game.hud.clearSubs(); game.endCutscene(); });

// ---------- Feedback + share on WhatsApp (friends test the game and tell Venu what to fix) ----------
const SITE_URL = 'https://worldly-mediumturquoise-anteater-68.hostingersite.com';
const PLAY_URL = /^https?:$/.test(location.protocol) && !/appassets|localhost/.test(location.host) ? location.origin : SITE_URL;
const waLink = (text) => 'https://wa.me/?text=' + encodeURIComponent(text);
$('btn-feedback').href = waLink(`CITY THIEF feedback (v13.4)\nRating (1-5): \nWhat I liked: \nWhat to fix: \nMy phone / PC: \nPlay: ${PLAY_URL}`);
$('btn-share').href = waLink(`Play CITY THIEF - a free 3D Indian crime game by Venu Brushwood. 76 missions, police chases, walk into any shop. No download needed: ${PLAY_URL}`);

// ---------- App: install, full screen, offline (v8) ----------
// Inside the Android app or the Windows app the game is already an app (no install button).
const IN_APP = !!window.AndroidTTS || /CityThiefApp/.test(navigator.userAgent);
if (IN_APP) document.body.classList.add('in-app');
// Offline cache (websites only): the game works without internet after the first visit.
if (!IN_APP && 'serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* fine */ }));
}
// "Install app" (Chrome / Edge on PC and Android): the browser offers it, we show the button.
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; $('btn-install').classList.remove('hidden'); });
$('btn-install').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  try { await installEvent.userChoice; } catch (err) { /* fine */ }
  installEvent = null; $('btn-install').classList.add('hidden');
});
window.addEventListener('appinstalled', () => $('btn-install').classList.add('hidden'));
// Full screen (PC: like a real game window; phones: hides the browser bars).
$('btn-fullscreen').addEventListener('click', () => {
  const d = document;
  if (d.fullscreenElement) d.exitFullscreen?.();
  else (d.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.resolve()).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
});
document.addEventListener('fullscreenchange', () => { $('btn-fullscreen').textContent = tr(document.fullscreenElement ? 'EXIT FULL SCREEN' : 'FULL SCREEN'); });
if (IN_APP && window.AndroidTTS) $('btn-fullscreen').classList.add('hidden');   // the Android app is always full screen

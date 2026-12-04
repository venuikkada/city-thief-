// City Thief offline cache (made by tools/make-sw.py - do not edit by hand). Version 5c41c7b16d.
// v13: each file has a hash of its contents - an update downloads only the files that changed.
const CACHE = 'citythief-files';
const FILES = {
  "./assets/CREDITS.txt": "2be31bd0f5",
  "./assets/icons/icon-180.png": "f9381de3fd",
  "./assets/icons/icon-192.png": "e6a505c83f",
  "./assets/icons/icon-32.png": "d9d0d2d9b8",
  "./assets/icons/icon-512.png": "0f859e4b65",
  "./assets/people/anim_f.glb": "22b29c8052",
  "./assets/people/anim_m.glb": "cdd1fa8139",
  "./assets/people/f_coat.glb": "067e1875fb",
  "./assets/people/f_green.glb": "f96bb7d2fb",
  "./assets/people/f_grey.glb": "c04c567cbf",
  "./assets/people/f_pink.glb": "cb2d6f091b",
  "./assets/people/f_purple.glb": "0b4a48d367",
  "./assets/people/f_salwar.glb": "c85ba0d7bc",
  "./assets/people/f_sporty.glb": "8fdf9bd614",
  "./assets/people/m_delivery.glb": "b534d1dcaa",
  "./assets/people/m_denim.glb": "eb8a2db8bc",
  "./assets/people/m_hoodie.glb": "d28a85c03a",
  "./assets/people/m_jacket.glb": "2bbd65481f",
  "./assets/people/m_kurta.glb": "18f17763e2",
  "./assets/people/m_office.glb": "e6a8e822e5",
  "./assets/people/m_red.glb": "7d3056ce76",
  "./assets/people/m_sweater.glb": "c1a23c518e",
  "./assets/people/m_tee.glb": "e33a7b0ecd",
  "./assets/people/m_worker.glb": "68d396cc7f",
  "./assets/people/police.glb": "a9141c3f56",
  "./assets/people/ravi.glb": "8a25081ee9",
  "./assets/people/swat.glb": "e8bc78b0f4",
  "./assets/people/vikram.glb": "f553a5e195",
  "./assets/sfx/CREDITS.txt": "61f98ab158",
  "./assets/sfx/body_hit.mp3": "fc2bb80373",
  "./assets/sfx/bodyfall_0.mp3": "fac11e6788",
  "./assets/sfx/bodyfall_1.mp3": "ede68b05c9",
  "./assets/sfx/bolt.mp3": "5047d9463f",
  "./assets/sfx/bump.mp3": "0ab4fea2f6",
  "./assets/sfx/car_door.mp3": "f9047cc5da",
  "./assets/sfx/casing.mp3": "0ebece700a",
  "./assets/sfx/coin.mp3": "e28399b363",
  "./assets/sfx/crash.mp3": "6c88ce2e73",
  "./assets/sfx/crow_0.mp3": "b3af3ea831",
  "./assets/sfx/crow_1.mp3": "8ba7f2894b",
  "./assets/sfx/dog_0.mp3": "49f89d3156",
  "./assets/sfx/dog_1.mp3": "76f769dc0c",
  "./assets/sfx/dry.mp3": "5a1a296437",
  "./assets/sfx/engine.mp3": "22fda5011d",
  "./assets/sfx/expl_big.mp3": "3925cb925c",
  "./assets/sfx/expl_bomb.mp3": "a586beb7f9",
  "./assets/sfx/expl_small.mp3": "241605c6dd",
  "./assets/sfx/fuse.mp3": "7005134732",
  "./assets/sfx/gun_dmr.mp3": "87425eb643",
  "./assets/sfx/gun_far_0.mp3": "98c5225c02",
  "./assets/sfx/gun_far_1.mp3": "b93a3a4739",
  "./assets/sfx/gun_gold.mp3": "c4b1c58918",
  "./assets/sfx/gun_pistol.mp3": "7bfcc207c7",
  "./assets/sfx/gun_rifle.mp3": "79ab8ef55e",
  "./assets/sfx/gun_shotgun.mp3": "a8a38bc969",
  "./assets/sfx/gun_smg.mp3": "91fa90ccba",
  "./assets/sfx/gun_sniper.mp3": "679b59e07e",
  "./assets/sfx/hiss.mp3": "06e6af18b1",
  "./assets/sfx/holster.mp3": "747798f828",
  "./assets/sfx/horn_0.mp3": "549000811d",
  "./assets/sfx/horn_1.mp3": "9dd3d0eb14",
  "./assets/sfx/horn_2.mp3": "e21e1b51d2",
  "./assets/sfx/impact_metal.mp3": "e9d264afb3",
  "./assets/sfx/land.mp3": "6a8b058929",
  "./assets/sfx/pump.mp3": "e3faccbeb9",
  "./assets/sfx/punch_0.mp3": "96fb6a7a4d",
  "./assets/sfx/punch_1.mp3": "800dab0557",
  "./assets/sfx/punch_2.mp3": "d24850d734",
  "./assets/sfx/radio.mp3": "8643006c74",
  "./assets/sfx/radio_chirp.mp3": "01489d5726",
  "./assets/sfx/reload_pistol.mp3": "f14074850c",
  "./assets/sfx/reload_rifle.mp3": "d9395b08a1",
  "./assets/sfx/ricochet.mp3": "2e8b1cdd95",
  "./assets/sfx/screech.mp3": "ca7a604938",
  "./assets/sfx/step_hard_0.mp3": "ec7e19cd16",
  "./assets/sfx/step_hard_1.mp3": "2e106c54b2",
  "./assets/sfx/step_hard_2.mp3": "0f92ce37d7",
  "./assets/sfx/step_hard_3.mp3": "cfda901043",
  "./assets/sfx/step_hard_4.mp3": "9b8cda0f65",
  "./assets/sfx/step_hard_5.mp3": "43140d6aef",
  "./assets/sfx/step_run_0.mp3": "eed7f460bb",
  "./assets/sfx/step_run_1.mp3": "d092dc8ff0",
  "./assets/sfx/step_run_2.mp3": "f50e040758",
  "./assets/sfx/step_run_3.mp3": "8367aea3a0",
  "./assets/sfx/step_run_4.mp3": "5fd26126d1",
  "./assets/sfx/step_sand_0.mp3": "4a48780d9f",
  "./assets/sfx/step_sand_1.mp3": "33450cd448",
  "./assets/sfx/step_sand_2.mp3": "dd0133602a",
  "./assets/sfx/step_sand_3.mp3": "1465690f53",
  "./assets/sfx/step_sand_4.mp3": "01d14dba09",
  "./assets/sfx/step_sand_5.mp3": "b586d9ff56",
  "./assets/sfx/step_tile_0.mp3": "74dddad124",
  "./assets/sfx/step_tile_1.mp3": "e265a5ed35",
  "./assets/sfx/step_tile_2.mp3": "7dfdadc3ee",
  "./assets/sfx/step_tile_3.mp3": "cda1618493",
  "./assets/sfx/step_tile_4.mp3": "d1fa721dc2",
  "./assets/sfx/step_tile_5.mp3": "20f8734ff0",
  "./assets/sfx/step_water_0.mp3": "8a646b03c3",
  "./assets/sfx/step_water_1.mp3": "52a16fe343",
  "./assets/sfx/step_water_2.mp3": "178a5b20d9",
  "./assets/sfx/step_water_3.mp3": "d7be0fbfbd",
  "./assets/sfx/step_water_4.mp3": "52105c8ca4",
  "./assets/sfx/swing_0.mp3": "117bc81ba8",
  "./assets/sfx/swing_1.mp3": "137334bee9",
  "./assets/sfx/till.mp3": "43f6b733fd",
  "./assets/sfx/whiz.mp3": "6933113504",
  "./assets/sky/sky_256.hdr": "afacf90268",
  "./assets/tex/waternormals.jpg": "5002479bc9",
  "./css/game.css": "2dff2e4030",
  "./index.html": "ef3805a88c",
  "./js/vendor/THREE-LICENSE.txt": "ab826c12f6",
  "./js/vendor/addons/libs/meshopt_decoder.module.js": "56d88825d1",
  "./js/vendor/addons/loaders/GLTFLoader.js": "be14318c78",
  "./js/vendor/addons/loaders/RGBELoader.js": "ba926de15c",
  "./js/vendor/addons/postprocessing/EffectComposer.js": "4fb2e598b5",
  "./js/vendor/addons/postprocessing/MaskPass.js": "073ba17b3f",
  "./js/vendor/addons/postprocessing/OutputPass.js": "11b8fb9b6f",
  "./js/vendor/addons/postprocessing/Pass.js": "7d7a080e24",
  "./js/vendor/addons/postprocessing/RenderPass.js": "3dc862c72e",
  "./js/vendor/addons/postprocessing/ShaderPass.js": "5e27d49c30",
  "./js/vendor/addons/postprocessing/UnrealBloomPass.js": "5658041de1",
  "./js/vendor/addons/shaders/CopyShader.js": "4a948e9acb",
  "./js/vendor/addons/shaders/LuminosityHighPassShader.js": "2aa7448714",
  "./js/vendor/addons/shaders/OutputShader.js": "e3ec02c31a",
  "./js/vendor/addons/utils/BufferGeometryUtils.js": "75fd8f4da9",
  "./js/vendor/addons/utils/SkeletonUtils.js": "7d6e9193ba",
  "./js/vendor/three.module.min.js": "2992ecd75d",
  "./manifest.webmanifest": "0e5f9e0e74",
  "./src/acts.js": "55b455c647",
  "./src/ambience.js": "dd044b992e",
  "./src/ambient.js": "76f91626ed",
  "./src/animals.js": "646dafe19a",
  "./src/atmosphere.js": "cf56f869ec",
  "./src/audio.js": "d312bba45f",
  "./src/audioman.js": "7b042f6ffe",
  "./src/characters.js": "5f856e14b7",
  "./src/collect.js": "9ae99de1d1",
  "./src/controls.js": "51a63aaaae",
  "./src/daily11.js": "5e65a04405",
  "./src/director.js": "693e5a8c1e",
  "./src/dlg131.js": "87fcdd4008",
  "./src/driving.js": "5049e46256",
  "./src/envfx.js": "037d9566c9",
  "./src/events12.js": "a3d980237e",
  "./src/fleet.js": "127bd53bef",
  "./src/folk.js": "32e663ffce",
  "./src/freeworld.js": "b605144598",
  "./src/geo.js": "8f17290100",
  "./src/hard11.js": "62dc84457e",
  "./src/heligun.js": "8483fb95c2",
  "./src/hud.js": "901dc1a550",
  "./src/i18n.js": "d336dc82f8",
  "./src/interact.js": "efb0f7aa4f",
  "./src/interiors.js": "bc583311c1",
  "./src/jobs.js": "e70d9cf745",
  "./src/kit11.js": "36e492b73a",
  "./src/landmarks.js": "08ff9e18c5",
  "./src/layout.js": "b7e2ee976f",
  "./src/loot.js": "ced5d86117",
  "./src/main.js": "2811d16656",
  "./src/mcars.js": "f7cf6261d1",
  "./src/mela.js": "600c2fc23d",
  "./src/mesh.js": "18b4f7c5a8",
  "./src/missions.js": "673338aa45",
  "./src/missions2.js": "ed0258c3d9",
  "./src/mkit.js": "be9228a62b",
  "./src/music.js": "ce29c90be4",
  "./src/nav.js": "873dc24ba1",
  "./src/phone.js": "2864da8d04",
  "./src/photo.js": "b39e25f0ab",
  "./src/places.js": "ff985b1699",
  "./src/platforms.js": "39d3e53cea",
  "./src/player.js": "5c1c12f0cb",
  "./src/police.js": "fa7ebb9e73",
  "./src/props11.js": "457a9c8517",
  "./src/races.js": "e3930b3475",
  "./src/radio.js": "e12a97d0a5",
  "./src/railway.js": "158fefbe1b",
  "./src/regions.js": "4890c9b2c9",
  "./src/rewards.js": "655b7585e9",
  "./src/rooms13.js": "add2c4706e",
  "./src/setpieces.js": "ce872cdf59",
  "./src/sfxlist.js": "de1ccac99a",
  "./src/shops12.js": "187c4a09c9",
  "./src/side.js": "5ea64b415c",
  "./src/sideutil.js": "2e602c3a7c",
  "./src/skids.js": "29477c1281",
  "./src/sky.js": "c8e2b6309a",
  "./src/specials.js": "2416ad7598",
  "./src/story11.js": "4921f45d06",
  "./src/story11a.js": "1ca442c8c0",
  "./src/story11b.js": "46a48e2601",
  "./src/story11c.js": "f5890c2d4f",
  "./src/story11d.js": "dcaaa2f57d",
  "./src/story11e.js": "6549b53a57",
  "./src/story11f.js": "d2ba517071",
  "./src/story11g.js": "790534ee78",
  "./src/stream.js": "9ff2e56829",
  "./src/stunts.js": "594c69b326",
  "./src/synth.js": "56cc1680c0",
  "./src/synthwork.js": "c53579f8cc",
  "./src/terrain.js": "5c15228ef5",
  "./src/textures.js": "e3adca0037",
  "./src/traffic.js": "4b1e77dd65",
  "./src/util.js": "525b17eeb2",
  "./src/vehicles.js": "fbc67ba314",
  "./src/voice.js": "ae2ae4f342",
  "./src/weapons.js": "5aabaaf7e4",
  "./src/world.js": "bc07c7eb99"
  };
const scope = () => new URL(self.registration.scope);
const keyOf = (p) => new URL(p, scope()).href + '?h=' + FILES[p];
const sha = async (res) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', await res.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), have = new Set((await c.keys()).map((r) => r.url));
    const todo = Object.keys(FILES).filter((p) => !have.has(keyOf(p)));
    let i = 0;
    const one = async () => {
      while (i < todo.length) {
        const p = todo[i++];
        // Same file already saved by an older version (any cache)? Reuse it when its contents match.
        const old = await caches.match(new URL(p, scope()).href, { ignoreSearch: true });
        if (old && old.ok && (await sha(old.clone())) === FILES[p]) { await c.put(keyOf(p), old); continue; }
        const res = await fetch(p, { cache: 'no-cache' });   // asks the server "changed?" - no second download of what the page just loaded
        if (!res.ok) throw new Error(p);
        await c.put(keyOf(p), res);
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);   // caches of old versions
    const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(keyOf));
    for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);   // files no longer used
    await self.clients.claim();
  })());
});
const CODE = /\.(html|js|css|webmanifest)$/;
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  let p = './' + url.pathname.slice(scope().pathname.length);
  if (req.mode === 'navigate' || p === './') p = './index.html';
  const cached = () => (FILES[p] ? caches.open(CACHE).then((c) => c.match(keyOf(p))) : Promise.resolve(undefined));
  if (req.mode === 'navigate' || CODE.test(url.pathname)) {
    // Fresh when online, cached when offline.
    e.respondWith(fetch(req).catch(() => cached().then((r) => r || caches.match(req, { ignoreSearch: true }))));
  } else {
    e.respondWith(cached().then((r) => r || fetch(req)));
  }
});

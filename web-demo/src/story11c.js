// v11.0 CHAPTER 3: NAVAPUR NIGHTS (21-26) and CHAPTER 4: STREET SMART (27-36, boss Chhota Babu).
//  21 Go Live (kept)           22 Holi Hai! (kept)          23 60 Seconds (kept)
//  24 Torchlight - blackout: FLASH the phone light to lure the hunters away from their torch beams
//  25 Monsoon Rescue (kept)    26 Fake Wedding - dance as the groom in the baraat, open the rich house locker
//  27 Gossip Chain - barber -> paan shop -> tailor, each wants a small favour first
//  28 Ferry Fingers - pickpocket on a rocking ferry (the waves push you)
//  29 Purse Snatcher - catch the thief, then return or keep the purse (Dadi remembers - saved)
//  30 Crew Up - hire 2 of 4 (driver, fighter, lookout, talker): your choice changes the defence
//  31 Cutting Chai Spy - serve chai to Babu's men, pick the 1 true clue out of 3
//  32 Kaali Peeli Hostage - the taxi passenger is a hitman: spot the clues, crash into the police yard
//  33 Rickshaw Rumble - auto race; fast turns tip the auto onto two wheels
//  34 Paan Shop Code - swap the message folded in a betel leaf while nobody looks
//  35 Bazaar on Fire - drive the water tanker, spray the burning stalls
//  36 Babu's Circus - boss: tightrope, trapeze, the well of death, then Babu
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, pick } from './util.js';
import { part, mergeParts, BOX } from './mesh.js';
import { addMesh, anim, slab, ladder } from './props11.js';
import { putOn, parkour, climb, holdButton, choose3, timed, near } from './kit11.js';

const PI = Math.PI;
const STALL = mergeParts([part(BOX, 0x8a5a2b, 0, 0.45, 0, 1.8, 0.9, 1.0), part(BOX, 0xe8467c, 0, 2.2, 0, 2.2, 0.08, 1.4), part(BOX, 0x5a3a20, -0.95, 1.1, -0.55, 0.06, 2.2, 0.06), part(BOX, 0x5a3a20, 0.95, 1.1, -0.55, 0.06, 2.2, 0.06)]);
const FERRY = mergeParts([part(BOX, 0x2e6fb0, 0, -0.9, 0, 26, 1.8, 8), part(BOX, 0xf4f4f4, 0, 0.02, 0, 25.6, 0.06, 7.6), part(BOX, 0xd9302f, 0, -0.2, 0, 26.1, 0.25, 8.1),
  part(BOX, 0xf4f4f4, 4, 1.4, 0, 8, 2.8, 5), part(BOX, 0x1d2b3a, 4, 1.8, 2.52, 7, 0.9, 0.04), part(BOX, 0x5a5d62, -11, 0.6, 3.7, 4, 1.2, 0.08), part(BOX, 0x5a5d62, -11, 0.6, -3.7, 4, 1.2, 0.08)]);

export function chapter34(H) {
  const { place, act, say, waitFor, goTo, getIn, killGroup, collect, destroy, hold, countdown, race, bossFight, cutscene, loseCops,
    parkedCar, missionCar, gang, allyFight, spawnRavi, AmbientPerson, CharacterRig, RACE_CPS } = H;
  const LOSE = 'Lose the police: stay out of sight for 10 seconds';
  // Walk up to someone and talk (they are spawned by an earlier act step in m.vars[name]).
  const talkTo = (name, text, lines, o = {}) => ({
    label: text, how: 'talk',
    start: (g, m) => { m.objective(text); },
    update: (g, m) => {
      const p = m.vars[name], P = g.player, key = 'said_' + (o.key || name);
      if (!p) return true;
      if (m.vars[key]) return g.hud.subT <= 0 && !g.hud.subQueue.length;
      m.marker(p.x, p.z, 2, true);
      if (P.inCar) { m.objective('Get out of the car and walk up to them'); return false; }
      m.objective(text);
      if (dist(P.x, P.z, p.x, p.z) < 2.4) { m.vars[key] = true; p.faceTarget = P; if (p.rig) p.rig.setGesture('talk'); g.say(lines); if (o.onTalk) o.onTalk(g, m, p); m.marker(null); }
      return false;
    },
    end: (g, m) => m.marker(null),
  });

  return {
    // =========================================================== 21-23, 25: kept jobs, new plan + getaway
    21: { keepCore: true, title: 'Go Live', target: 660,
      A: { meet: ['promenade', 'SUNNY', 'm_red', ['Tonight we go LIVE, bhai. One million viewers!', 'Stunts, drifts, near misses, chases - the chat will tell you what to do.'], 'Lights, camera, chori.'],
        site: 'Marine Drive', siteXZ: [-6, -219], siteCar: true, heat: 1, stash: ['chai'], loot: 'the phone',
        end: ['SUNNY', 'm_red', 'A million viewers! And Rana is showing off his golden pichkari for Holi...'] } },
    22: { keepCore: true, title: 'Holi Hai!', target: 600,
      A: { meet: ['chai', 'RAJU', 'm_kurta', ['Holi! Everyone in colour, nobody can see faces.', 'Rana shows off his Golden Pichkari on the bazaar stage. The COLOR button throws gulal - police cannot see through it!'], 'Bura na mano, Holi hai!'],
        site: 'the Holi bazaar', siteXZ: [6.6, 19.5], heat: 0, stash: ['garage'], loot: 'the Golden Pichkari',
        end: ['RAVI', 'ravi', 'The Golden Pichkari! And now time itself is acting strange...'] } },
    23: { keepCore: true, title: '60 Seconds', target: 720,
      A: { meet: ['plaza', 'RAVI', 'ravi', ['Something is wrong with time, Vikram.', 'The old watchmaker knows. Pay him a visit.'], 'Time is money.'],
        prep: [{ t: 'bribe', who: 'WATCHMAKER', rig: 'm_kurta', price: 200, line: 'Every minute the night starts again. Remember everything you see!' }],
        site: 'the vault street', siteXZ: [37.5, -72], heat: 2, stash: ['warehouse'], loot: 'the vault code',
        end: ['RAVI', 'ravi', 'Rana cut the power of the whole city. Be ready.'] } },
    25: { keepCore: true, title: 'Monsoon Rescue', target: 600,
      brief: 'A monsoon storm floods Navapur. Ravi is stuck on his car roof at the bazaar as the water rises. Drive the rescue speedboat through the flooded streets!',
      A: { meet: ['promenade', 'SUNNY', 'm_red', ['The flood is rising fast! Ravi is stuck on his car roof in the West Bazaar.', 'The rescue speedboat is at the seafront. Go, go!'], 'Hold on, Ravi.'],
        site: 'the seafront', siteXZ: [2, -219], siteCar: true, heat: 0, stash: ['hospital'], loot: 'Ravi',
        end: ['DOCTOR', 'm_office', 'Ravi will be fine. But police checkpoints are on every road now.'] } },

    // =========================================================== 24
    24: {
      title: 'Torchlight', atmo: 'blackout', target: 660,
      brief: 'Rana cut the city\'s power to hunt you in the dark. His hunters carry torches. FLASH your phone light to lure them away from their beams, switch the 3 fuse boxes back on - then take them down.',
      next: 'The monsoon is coming. And it is BIG.',
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['No power anywhere. Rana\'s hunters carry torches.', 'Your phone has a light, beta. Flash it somewhere - they will go to look. Then you walk past.'], 'Darkness is my friend.'],
        site: 'the dark lanes near the chai stall', siteXZ: [6.6, 19.5], heat: 2, stash: ['garage'], loot: 'the fuse keys',
        end: ['RAVI', 'ravi', 'Lights are back! But a monsoon is coming. A big one.'],
      },
      steps: () => [
        act((g, m) => {
          g.player.crouching = true;
          const routes = [[[2, 46], [2, 72]], [[22, 75.5], [-18, 75.5]], [[-28, 100.5], [-47, 100.5]], [[-27, 119], [-48, 119]], [[100, 45], [121, 45]], [[104, 27], [104, 50]]];
          for (const r of routes) m.track(g.spawnOfficer(r[0][0], r[0][1], 0, null, { gang: true, model: pick(['m_jacket', 'm_hoodie', 'm_denim']), weapon: 'smg', patrol: r, group: 'hunt', flashlight: true }));
          m.vars.huntN = routes.length;
          m.vars.flashT = 0;
          g.setSpecial({ label: 'FLASH', icon: '&#128294;', onPress: (gg) => {
            if (m.vars.flashT > 0) { gg.hud.popup('PHONE LIGHT CHARGING...', 'bad'); return; }
            m.vars.flashT = 5;
            const P = gg.player, fx = P.x + Math.sin(P.yaw) * 6, fz = P.z + Math.cos(P.yaw) * 6;
            for (let k = 0; k < 12; k++) gg.fx.glows.emit(P.x + Math.sin(P.yaw) * 0.6, (P.y || 0) + 1.4, P.z + Math.cos(P.yaw) * 0.6, Math.sin(P.yaw) * 9 + (Math.random() - 0.5) * 3, Math.random(), Math.cos(P.yaw) * 9 + (Math.random() - 0.5) * 3, 0.5, 1, 1, 0.5, 0);
            let n = 0;
            for (const o of gg.officers) {
              if (o.dead || o.group !== 'hunt' || !o.guard || o.guard.alerted || dist(o.x, o.z, P.x, P.z) > 26) continue;
              if (!o.homePath) o.homePath = o.guard.path;
              o.guard.path = [[fx + (Math.random() - 0.5) * 2, fz + (Math.random() - 0.5) * 2]]; o.guard.i = 0; o.guard.wait = 0; o.lureT = 9; n++;
            }
            gg.hud.popup(n ? `LURED ${n} HUNTER${n > 1 ? 'S' : ''}` : 'FLASH! (nobody near)', n ? 'combo' : 'bonus');
            if (n) gg.say([['HUNTER', pick(['Kaun hai wahan?', 'Light dekhi? Chalo, dekho!', 'Oye! Who is there?'])]]);
          } });
          anim(m, (dt, gg) => {
            m.vars.flashT = Math.max(0, m.vars.flashT - dt);
            for (const o of gg.officers) if (o.lureT > 0) { o.lureT -= dt; if (o.lureT <= 0 && o.homePath && o.guard) { o.guard.path = o.homePath; o.guard.i = 0; } }
          });
          for (const [x, z] of [[7.9, 60], [-37.5, 104], [108, 41]]) addMesh(g, m, mergeParts([part(BOX, 0x5a5d62, 0, 0.8, 0, 0.6, 1.0, 0.3), part(BOX, 0xff3b2a, 0, 1.1, 0.16, 0.12, 0.12, 0.02)]), x, g.world.groundAt(x, z), z);
        }),
        say([['RAJU (phone)', 'Tap FLASH: your phone light pulls the hunters to that spot. Slip past their torch beams!']]),
        H.defuse([[7.9, 60], [-37.5, 104], [108, 41]], 3, 'Switch the 3 fuse boxes back on (FLASH to lure the hunters away)', {
          label: 'POWER RESTORED', doing: 'SWITCHING ON',
          onEach: (g, m, i, n) => { g.atmo.target.lights = n / 3; g.hud.toast(`POWER: ${n} / 3`); },
        }),
        act((g, m) => { g.setSpecial(null); g.atmo.set('night'); g.slowmo(1.4, 0.3); g.hud.showBig('NAVAPUR SHINES AGAIN', '#ffc531', 2.5); for (const o of g.officers) if (o.group === 'hunt' && o.alert) o.alert(); }),
        say([['RAJU', 'Lights are back! They can see you now - but you can see them too. Finish them!']]),
        killGroup('hunt', 'Take down Rana\'s hunters'),
      ],
    },

    // =========================================================== 26
    26: {
      keepCore: true, title: 'Fake Wedding', target: 720,
      brief: 'Dress up as the groom and dance at the front of a fake baraat - on the dhol beat - right into a rich man\'s house. Then slip inside and open his locker.',
      next: 'Ravi has vanished...',
      wrap: (old) => (m) => [
        ...old(m).filter((st) => !(st.label && /spotted you/i.test(st.label))),
        act((g, m) => { addMesh(g, m, mergeParts([part(BOX, 0xc9a13b, 0, 1.6, 0, 0.3, 3.2, 0.3), part(BOX, 0xc9a13b, 0, 3.2, 3, 0.3, 0.3, 6.3), part(BOX, 0xc9a13b, 0, 1.6, 6, 0.3, 3.2, 0.3), part(BOX, 0xff8c1a, 0, 3.0, 3, 0.1, 0.6, 6)]), -59, g.world.groundAt(-59, 3), 3); }),
        say([['RAJU (phone)', 'The baraat is at Seth Ji\'s gate! Everyone is dancing - slip inside, the locker is in the courtyard.']]),
        goTo(-62, 6.6, 2.2, 'Slip through the gate of Seth Ji\'s house (yellow marker)', { foot: true }),
        hold(-62, 6.6, 2.4, 8, 'Open Seth Ji\'s locker: stay at it', { label: 'CRACKING THE LOCKER' }),
        act((g) => { g.rewards.event('WEDDING GOLD', 1500, 60); g.hud.showBig('SHAGUN MUBARAK!', '#ffc531', 1.6); }),
      ],
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['A fake baraat tonight - and YOU are the groom!', 'Dance on the dhol beat at the front. The police checkpoints see only a happy dulha. The baraat ends at Seth Ji\'s house...'], 'Dulha Vikram, ready.'],
        site: 'the wedding procession', siteXZ: [73, 1.3], heat: 1, stash: ['hideout'], loot: 'the locker gold',
        end: ['SALIM', 'm_jacket', 'You danced into a rich man\'s house and out with his gold? Legend. But... Ravi did not come home tonight.'],
      },
    },

    // =========================================================== 27
    27: {
      title: 'Gossip Chain', atmo: 'day', target: 600,
      brief: 'Ravi has vanished. In the North Bazaar the gossip goes barber, then the paan shop, then the tailor - and each one wants a small favour before talking.',
      next: 'Chhota Babu, the pickpocket king, wants to meet you.',
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Ravi did not come for chai today. He never misses chai.', 'In the bazaar, gossip goes barber, paan wala, tailor. Ask them - but nobody talks for free.'], 'I will find him.'],
        site: 'the North Bazaar', siteXZ: [30, 100], heat: 0, stash: ['hideout'], loot: 'the clues',
        end: ['SALIM', 'm_jacket', 'Chhota Babu has Ravi? Then we play Babu\'s game. He wants to test your fingers.'],
      },
      steps: () => [
        act((g, m) => {
          m.vars.barber = K.person(g, m, 28, 106, PI / 2, 'm_kurta', { gesture: 'wait' });
          m.vars.paan = K.person(g, m, 46, 104, -PI / 2, 'm_worker', { gesture: 'drink' });
          m.vars.tailor = K.person(g, m, 40, 121, PI, 'm_sweater', { gesture: 'talk' });
          for (const k of ['barber', 'paan', 'tailor']) m.vars[k].calm = true;
        }),
        talkTo('barber', 'Ask the barber about Ravi (walk up to him)', [['VIKRAM', 'Bhaiya, you cut Ravi\'s hair. Seen him?'], ['BARBER', 'First bring my newspaper from the news stand. No news, no gossip!']]),
        collect('paper', [[33, 96]], 'Pick up the barber\'s newspaper at the news stand', { type: 'intel', car: false }),
        talkTo('barber', 'Give the newspaper to the barber', [['BARBER', 'Shabash. Ravi? A black car took him last night. The paan wala saw the driver.']], { key: 'barber2' }),
        talkTo('paan', 'Ask the paan wala about the black car', [['PAAN WALA', 'Deliver this paan to the man in the white kurta at the tea stall first, then we talk.']]),
        act((g, m) => { m.vars.kurta = K.person(g, m, 20, 117, 0, 'm_kurta', { gesture: 'drink' }); m.vars.kurta.calm = true; }),
        talkTo('kurta', 'Deliver the paan to the man in the white kurta at the tea stall', [['MAN', 'Ah, my meetha paan! Tell him thanks.']]),
        talkTo('paan', 'Go back to the paan wala', [['PAAN WALA', 'The driver works for Chhota Babu. The tailor stitches Babu\'s suits - ask him where Babu keeps people.']], { key: 'paan2' }),
        talkTo('tailor', 'Ask the tailor where Babu keeps people', [['TAILOR', 'Arre, my three thread spools fell in the lane! Bring them back and I tell you.']]),
        collect('spools', [[44, 127], [49, 118], [33, 125]], 'Pick up the tailor\'s three thread spools in the lane', { type: 'intel', car: false }),
        talkTo('tailor', 'Give the spools back to the tailor', [['TAILOR', 'Babu\'s men keep Ravi in the old godown by the park. And Babu himself wants to meet you...']], { key: 'tailor2' }),
      ],
    },

    // =========================================================== 28
    28: {
      title: 'Ferry Fingers', atmo: 'day', target: 600,
      brief: 'Chhota Babu bets you cannot pickpocket four rich tourists on the harbour ferry. The ferry rocks on the waves and pushes you about - sneak up from BEHIND and tap ROB.',
      next: 'A thief in the East Bazaar...',
      onEvent: (g, m, type, data) => K.countRobs(g, m, type, data),
      build: (g, m) => {
        const top = 1.2;
        m.vars.ferryMesh = addMesh(g, m, FERRY, 162, top, -250);
        g.platforms.add({ x: 162, z: -250, w: 25.6, d: 7.6, top, thick: 2, solid: false, tag: 'ferry' });
        // gangway from the sea wall steps (x = 150) up to the deck
        const gy = g.world.groundAt(151, -241.5);
        for (let i = 0; i < 4; i++) slab(g, m, 151, -240.2 - i * 1.3, 2.2, 1.3, gy + (top - gy) * (i + 1) / 4, 0x8a7a66, (top - gy) * (i + 1) / 4 + 0.3);
        anim(m, (dt, gg) => { const t = gg.time; if (m.vars.ferryMesh) { m.vars.ferryMesh.rotation.z = Math.sin(t * 1.1) * 0.035; m.vars.ferryMesh.rotation.x = Math.sin(t * 0.7) * 0.02; } });
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Babu wants to test your fingers: four rich tourists on the harbour ferry.', 'The sea is rough today. Keep your balance - and always come from behind.'], 'Light fingers, steady feet.'],
        site: 'the harbour ferry by the docks', siteXZ: [150, -233.5], heat: 1, stash: ['bazaarE'], loot: 'the wallets',
        end: ['CHHOTA BABU', 'm_tee', 'Hmph. Four wallets on a rocking boat. Ravi is alive... for now.'],
      },
      steps: () => {
        const top = 1.2;
        return [
          goTo(151, -242, 2.5, 'Walk down the sea wall steps and up the gangway onto the ferry', { foot: true }),
          act((g, m) => {
            anim(m, (dt, gg) => {
              const P = gg.player;
              if (P.plat && P.plat.tag === 'ferry') { const push = Math.sin(gg.time * 1.1) * 1.3; P.z += push * dt; P.x += Math.sin(gg.time * 0.7) * 0.4 * dt; }
              if (!m.vars.robbing) return;
              if (P.y < 0.4 && dist(P.x, P.z, 162, -250) < 16 && !P.inCar) { putOn(gg, 158, -250, top + 0.1); gg.hud.toast('Splash! You climbed back on board - mind the waves'); m.vars.falls = (m.vars.falls || 0) + 1; }
            });
          }),
          K.pickpocket([
            { at: [156, -251], yaw: 0, rig: 'm_office', name: 'Mr. Kapur', cash: 900, walk: [[156, -251], [168, -251]] },
            { at: [166, -248], yaw: PI, rig: 'f_coat', name: 'Mrs. Shah', cash: 1100, alert: true },
            { at: [170, -252], yaw: PI / 2, rig: 'm_sweater', name: 'Tourist', cash: 700, walk: [[170, -252], [160, -252]] },
            { at: [152, -248.5], yaw: -PI / 2, rig: 'f_pink', name: 'Rich lady', cash: 1300 },
          ], 'Pickpocket the 4 tourists on the rocking ferry (from BEHIND, tap ROB)', { need: 4 }),
        ].map((st) => (st.how === 'rob' ? { ...st, start: (g, m) => { st.start(g, m); m.vars.robbing = true; for (const p of m.vars.marks) { p.fixedY = top; p.groundY = top; } } } : st));
      },
      clean: (g, m) => !(m.vars.falls > 0),
    },

    // =========================================================== 29
    29: {
      title: 'Purse Snatcher', atmo: 'day', target: 480,
      brief: 'A thief grabs an old lady\'s purse and runs through the East Bazaar. Catch him on foot - then decide: give it back, or keep it? Dadi will remember.',
      next: 'You need a crew if you want to fight Babu.',
      A: {
        meet: null, spot: 'bazaarE', startAt: [110, -101, PI], noSite: true, site: 'the East Bazaar', heat: 0, stash: ['chai'], loot: 'the purse',
        end: ['RAJU', 'm_kurta', 'You need a crew to fight Babu, Vikram.'],
        plan: () => [
          act((g, m) => { const lady = K.person(g, m, 108, -104, -PI / 2, 'f_grey', { gesture: 'talk' }); m.vars.lady = lady; lady.calm = true; m.vars.snatcher = K.person(g, m, 112, -106, PI, 'm_hoodie'); }),
          say([['DADI', 'Chor! Chor! Mera purse! Koi pakdo usko!']]),
        ],
      },
      steps: () => [
        K.footChase('snatcher', [[120, -118], [125, -125], [143.5, -125], [143.5, -95], [143.5, -81.5], [110, -81.5], [81.5, -81.5], [81.5, -110], [81.5, -124.8], [92, -124.8], [110, -118]], 'Catch the purse snatcher: sprint after him and tackle', { speed: 4.8, lose: 90, lost: 'The thief got away' }),
        say([['SNATCHER', 'Bas bas! Le lo purse!']]),
        K.choose('The purse has ₹2,000 and a photo of her grandson.', 'GIVE IT BACK (Dadi remembers)', 'KEEP IT (+₹2,000)',
          () => [goTo(108, -104, 2.5, 'Give the purse back to Dadi (yellow marker)'), act((g) => { g.save.choices.purse = 'return'; g.rewards.event('GOOD DEED', 800, 80); }),
            say([['DADI', 'Jeete raho beta! If the police ever chase you, come to my house in the East Bazaar. I will hide you.']])],
          () => [act((g) => { g.save.choices.purse = 'keep'; g.rewards.addCash(2000, 'KEPT THE PURSE', 'cash'); g.dispatch.setStars(1); }), say([['VIKRAM', 'Sorry, Dadi. Navapur is not kind to anyone.']])]),
      ],
    },

    // =========================================================== 30
    30: {
      title: 'Crew Up', atmo: 'day', target: 600,
      brief: 'Babu\'s goons are coming to burn Raju\'s chai stall. Four people on the street want work - hire TWO: a driver, a fighter, a lookout or a talker. Your choice changes the fight.',
      next: 'Babu\'s men talk too much over chai...',
      watch: (g, m, dt) => { if (m.vars.fighter) allyFight(g, m, m.vars.fighter, dt); },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Babu\'s goons will burn my stall tonight.', 'Four people on this street want work. You can pay two. Choose well, beta.'], 'Let them come.'],
        site: 'the chai stall street', siteXZ: [6.6, 19.5], heat: 2, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'Good crew. And Babu\'s men talk too much over chai - use that.'],
      },
      steps: () => {
        const ROLES = [
          { k: 'driver', name: 'MOTU (DRIVER)', rig: 'm_jacket', at: [12, 22], line: 'Car ready, engine warm. After the fight I take you away - no police.' },
          { k: 'fighter', name: 'PEHELWAN (FIGHTER)', rig: 'm_worker', at: [13, 27], line: 'I fight next to you. Nobody touches the stall.' },
          { k: 'lookout', name: 'CHOTU (LOOKOUT)', rig: 'm_tee', at: [12, 32], line: 'I see them coming before anyone. I mark them on your map.' },
          { k: 'talker', name: 'BABLOO (TALKER)', rig: 'm_office', at: [13, 37], line: 'Half of Babu\'s boys owe me money. I talk, they go home.' },
        ];
        return [
          act((g, m) => {
            m.vars.cands = ROLES.map((r) => { const p = K.person(g, m, r.at[0], r.at[1], -PI / 2, r.rig, { gesture: 'wait' }); p.calm = true; p.role = r; return p; });
            m.vars.hired = [];
            g.setSpecial({ label: 'HIRE', icon: '&#129309;', onPress: (gg) => {
              const P = gg.player, c = m.vars.cands.find((p) => !p.hired && dist(P.x, P.z, p.x, p.z) < 2.4);
              if (!c) { gg.hud.popup('WALK UP TO SOMEONE FIRST', 'bad'); return; }
              if (m.vars.hired.length >= 2) return;
              c.hired = true; m.vars.hired.push(c.role.k); gg.say([[c.role.name, c.role.line]]); gg.hud.popup(`HIRED: ${c.role.name}`, 'combo');
              if (c.role.k === 'fighter') { c.follower = true; c.noInteract = true; c.walkSpeed = 1.6; c.maxHealth = c.health = 260; gg.interact.followers.push(c); m.vars.fighter = c; }
            } });
          }),
          {
            label: 'Hire 2 of the 4: walk up to one and tap HIRE', how: 'hire',
            start: (g, m) => m.objective('Hire 2 of the 4: walk up to one and tap HIRE'),
            update: (g, m) => {
              const left = m.vars.cands.filter((p) => !p.hired);
              g.pins = left.map((p) => ({ x: p.x, z: p.z, color: '#8fe3ff' }));
              const P = g.player, close = left.some((p) => dist(P.x, P.z, p.x, p.z) < 2.4);
              document.getElementById('btn-special').classList.toggle('pulse', close);
              m.objective(`Hire 2 of the 4: walk up to one and tap HIRE (${m.vars.hired.length} / 2)`);
              return m.vars.hired.length >= 2;
            },
            end: (g, m) => { g.pins = []; g.setSpecial(null); const h = m.vars.hired; for (const p of m.vars.cands) if (!p.hired) p.walkTo = { x: p.x + 20, z: p.z + 20 }; m.vars.noHeat = h.includes('driver'); },
          },
          say([['RAJU', 'Here they come! Protect the stall!']]),
          {
            label: 'Defend the chai stall from Babu\'s goons (3 waves)', how: 'waves',
            start: (g, m) => {
              m.vars.wi = -1; m.vars.gap = 2; m.music = 3;
              m.vars.W = [[[30, 8], [38, 8], [-6.9, 45]], [[-6.9, 52], [20, 66], [30, 60]], [[30, 8], [38, 8], [-6.9, 45], [20, 66]]];
              if (m.vars.hired.includes('talker')) m.vars.skip = 1;
            },
            update: (g, m, dt) => {
              const alive = g.officers.filter((e) => e.group === 'cw' && !e.dead);
              m.objective(`Defend the chai stall from Babu's goons: wave ${Math.max(1, m.vars.wi + 1)} / 3`);
              if (alive.length) { if (m.vars.hired.includes('lookout')) g.pins = alive.map((e) => ({ x: e.x, z: e.z, color: '#ff5a4d' })); return false; }
              if (m.vars.wi >= 2) return true;
              m.vars.gap -= dt;
              if (m.vars.gap <= 3 && m.vars.hired.includes('lookout') && !m.vars['lk' + m.vars.wi]) { m.vars['lk' + m.vars.wi] = true; g.hud.toast('CHOTU: They are coming - I marked them on your map!'); g.pins = m.vars.W[m.vars.wi + 1].map(([x, z]) => ({ x, z, color: '#ff5a4d' })); }
              if (m.vars.gap > 0) return false;
              m.vars.wi++; m.vars.gap = 4;
              if (m.vars.skip === m.vars.wi) { g.say([['BABLOO', 'Oye Pintu! Your mother is calling you. And you owe me 500. GO HOME!'], ['GOON', 'Arre... sorry Babloo bhai.']]); g.hud.showBig('TALKED DOWN!', '#4dff66', 1.4); return false; }
              gang(g, m, m.vars.W[m.vars.wi], { group: 'cw', weapon: m.vars.wi === 2 ? 'smg' : 'pistol' });
              g.hud.showBig(`WAVE ${m.vars.wi + 1} / 3`, '#ff4438', 1.2);
              return false;
            },
            end: (g, m) => { m.music = 1; g.pins = []; },
          },
          act((g, m) => { if (m.vars.noHeat) { g.say([['MOTU', 'Jump in! Nobody follows Motu.']]); g.dispatch.clear(false); } }),
        ];
      },
    },

    // =========================================================== 31
    31: {
      title: 'Cutting Chai Spy', atmo: 'day', target: 600,
      brief: 'Dress as Raju\'s chai boy and serve cutting chai to Babu\'s men in Lotus Park. Each one lets a clue slip - only ONE is true. Pick the right one.',
      next: 'A taxi job... with a dangerous passenger.',
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Babu\'s men drink chai in Lotus Park every afternoon.', 'Wear my chai boy kurta. Serve them, listen - they talk too much.'], 'One cutting chai, coming up.'],
        site: 'Lotus Park', siteXZ: [-104, 25], heat: 1, stash: ['chai'], loot: 'the secrets',
        end: ['RAJU', 'm_kurta', 'The printing press! A taxi job is coming your way... with a dangerous passenger.'],
      },
      steps: () => {
        const MEN = [[-108, 34, 'm_jacket', 'Tonight Babu\'s deal is at the docks, at midnight. Big money.'], [-100, 40, 'm_denim', 'Babu? He never goes near water. He cannot even swim, ha ha!'], [-112, 45, 'm_hoodie', 'Babu loves the old printing press. Every deal there, every time.']];
        return [
          K.disguise('m_kurta', 'chai', 'CHAI BOY'),
          act((g, m) => { m.vars.men = MEN.map(([x, z, rig]) => { const p = K.person(g, m, x, z, Math.random() * 6, rig, { gesture: 'drink' }); p.calm = true; return p; }); m.vars.served = 0; }),
          {
            label: 'Serve cutting chai to Babu\'s 3 men (stand next to each one)', how: 'serve',
            start: (g, m) => { m.objective('Serve cutting chai to Babu\'s 3 men (stand next to each one)'); m.vars.serveT = 0; },
            update: (g, m, dt) => {
              const P = g.player, left = m.vars.men.filter((p) => !p.served);
              g.pins = left.map((p) => ({ x: p.x, z: p.z, color: '#ffc531' }));
              if (!left.length) return g.hud.subT <= 0 && !g.hud.subQueue.length;
              const c = left.find((p) => dist(P.x, P.z, p.x, p.z) < 2.2);
              if (c && !P.inCar) {
                m.vars.serveT += dt; g.hud.setProgress('SERVING CHAI...', m.vars.serveT / 1.6, '#ffc531');
                if (m.vars.serveT >= 1.6) { m.vars.serveT = 0; g.hud.hideProgress(); c.served = true; m.vars.served++; const i = m.vars.men.indexOf(c); c.faceTarget = P; g.say([['BABU\'S MAN', MEN[i][3]]]); g.hud.popup(`CLUE ${m.vars.served} / 3`, 'bonus'); }
              } else { m.vars.serveT = 0; g.hud.hideProgress(); }
              m.objective(`Serve cutting chai to Babu's 3 men (stand next to each one): ${m.vars.served} / 3`);
              return false;
            },
            end: (g) => { g.pins = []; g.hud.hideProgress(); },
          },
          K.undisguise(),
          choose3({ q: 'Where is Babu\'s deal tonight? (only one clue is true)', options: ['1  THE DOCKS', '2  THE PRINTING PRESS', '3  THE BUS DEPOT'], right: 1, text: 'Choose the true clue: where is the deal?',
            onPick: (g, m, k, ok) => {
              m.vars.right = ok;
              if (ok) { g.hud.showBig('RIGHT CLUE!', '#4dff66', 1.4); g.rewards.event('SHARP EARS', 600, 30); return; }
              g.hud.showBig('WRONG! THEY SAW THROUGH YOU', '#ff4438', 1.6);
              gang(g, m, [[-95, 30], [-120, 30], [-108, 52]], { group: 'spyAmb' });
              m.steps.splice(m.si + 1, 0, killGroup('spyAmb', 'They saw through you! Fight off Babu\'s men'));
            } }),
        ];
      },
      clean: (g, m) => m.vars.right === true,
    },

    // =========================================================== 32
    32: {
      title: 'Kaali Peeli Hostage', atmo: 'day', target: 660,
      brief: 'Drive a black-and-yellow taxi for the day. Two easy fares... then a passenger with a gun. Spot the clues, then crash the taxi straight into the police yard.',
      next: 'Sunny has a crazy idea: an auto-rickshaw race.',
      A: {
        meet: ['busDepot', 'JOSEPH', 'm_sweater', ['Drive my kaali peeli for a day, Vikram. Keep the fares.', 'But be careful who you pick up. Babu is hunting a witness.'], 'Meter down, Joseph bhai.'],
        site: 'the taxi stand', siteXZ: [-70, -5.6], heat: 1, stash: ['hideout'], loot: 'the fares',
        end: ['SALIM', 'm_jacket', 'You drove a hitman into the police yard? Bhai, that is crazy. Sunny wants an auto race now.'],
      },
      steps: () => [
        act((g, m) => { const t = parkedCar(g, m, 'taxi', 0x111111, -70, -2.25, PI / 2, 'taxi'); g.placePlayer(-70, -5.6, PI / 2); g.driving.enter(t); g.camera3p.snapBehind(); }),
        K.passengers('taxi', [
          { at: [-40, 6.6], dest: [37.5, 77.75], destName: 'North Bazaar' },
          { at: [44, 81.5], dest: [77.75, -40], destName: 'Downtown towers' },
        ], 'Taxi', { fare: 250 }),
        act((g, m) => { m.vars.hit = K.person(g, m, 81.5, -55, 0, 'm_office', { gesture: 'phone' }); m.vars.hit.calm = true; }),
        {
          label: 'Pick up the last passenger downtown (stop next to him)', how: 'passengers',
          start: (g, m) => m.objective('Pick up the last passenger downtown (stop next to him)'),
          update: (g, m) => {
            const p = m.vars.hit, car = m.vars.taxi; m.marker(p.x, p.z, 4);
            if (g.driving.car !== car) { m.objective('Get back in the taxi (walk up, tap ENTER)'); return false; }
            if (dist(car.x, car.z, p.x, p.z) < 9 && g.driving.speed < 2.5) { p.mesh.visible = false; return true; }
            return false;
          },
        },
        say([['PASSENGER', 'Docks. Fast.'], ['VIKRAM', '(He has no bag... and his hand is inside his jacket.)']]),
        timed({ text: 'Drive towards the docks... and watch your passenger', sec: 14, bar: 'WATCHING HIM',
          tick: (g, m, dt, t) => {
            if (t > 4 && !m.vars.c2) { m.vars.c2 = true; g.say([['PASSENGER', 'Do not look at me. Look at the road.'], ['VIKRAM', '(A police scanner is crackling in his pocket. Babu\'s men use those.)']]); }
            if (t > 9 && !m.vars.c3) { m.vars.c3 = true; g.say([['PASSENGER', 'Change of plan. Take me to the witness\'s house - and no tricks.'], ['VIKRAM', '(The gun. He is the hitman. The police yard is close...)']]); }
          } }),
        say([['VIKRAM', 'Hold on tight, saab. Shortcut!']]),
        {
          label: 'Crash the taxi into the police yard at full speed (yellow marker)', how: 'deliver',
          start: (g, m) => { m.objective('Crash the taxi into the police yard at full speed (yellow marker)'); m.timer(70); },
          update: (g, m) => {
            const car = m.vars.taxi; m.marker(-112.5, 103, 7);
            if (g.driving.car !== car) { m.objective('Get back in the taxi!'); return false; }
            if (dist(car.x, car.z, -112.5, 103) < 9) {
              if (g.driving.kmh < 30) { m.objective('FASTER - crash in at full speed (over 30 km/h)!'); return false; }
              m.timeLeft = null; g.driving.vx *= 0.1; g.driving.vz *= 0.1; g.slowmo(1.2, 0.3); g.audio.crash(1); g.camera3p.shake(1);
              g.hud.showBig('HITMAN ARRESTED!', '#4dff66', 2); g.rewards.event('HITMAN IN THE POLICE YARD', 1500, 60);
              return true;
            }
            return false;
          },
          end: (g, m) => m.marker(null),
        },
      ],
    },

    // =========================================================== 33
    33: {
      keepCore: true, title: 'Rickshaw Rumble', target: 540,
      brief: 'Sunny\'s new idea: an auto-rickshaw race through city traffic. Take the corners fast and the auto tips onto two wheels - balance it for bonus points!',
      watch: (g, m, dt) => {
        const car = g.player.inCar ? g.driving.car : null;
        if (!car || car.type !== 'auto') return;
        const yr = Math.abs(g.driving.steer || 0) * g.driving.speed;
        m.vars.tilt = Math.max(0, Math.min(0.42, (m.vars.tilt || 0) + (yr > 2.3 ? dt * 0.9 : -dt * 1.4)));
        car.mesh.rotation.z += (m.vars.tilt * Math.sign(g.driving.steer || 1)) * 0.6;
        if (m.vars.tilt > 0.3) { m.vars.twoT = (m.vars.twoT || 0) + dt; if (m.vars.twoT > 0.8 && !m.vars.twoShow) { m.vars.twoShow = true; g.hud.popup('TWO WHEELS!', 'combo'); g.rewards.event('TWO WHEELS', 120, 6); } }
        else { m.vars.twoT = 0; m.vars.twoShow = false; }
      },
      A: { meet: ['promenade', 'SUNNY', 'm_red', ['Auto-rickshaw race! Three autos, one lap, no brakes worth mentioning.', 'Take a corner fast and she goes up on two wheels. The crowd loves it!'], 'Teen pahiye, full speed.'],
        site: 'the race start on Marine Drive', siteXZ: [197, -219], siteCar: true, heat: 1, stash: ['chai'], loot: 'the prize',
        end: ['SUNNY', 'm_red', 'Two wheels round the corner! Ten thousand views! And a paan wala is carrying more than paan...'] },
    },

    // =========================================================== 34
    34: {
      title: 'Paan Shop Code', atmo: 'day', target: 540,
      brief: 'Babu sends secret orders folded in a betel leaf. At the paan shop, swap the leaf for a fake while the paan wala and the messenger are both looking away.',
      next: 'Babu\'s men are coming to burn the bazaar!',
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Babu sends his orders folded inside a paan leaf. The messenger picks it up at the North Bazaar paan shop.', 'Swap it for this fake - when nobody is looking.'], 'Meetha paan, with a twist.'],
        site: 'the paan shop in the North Bazaar', siteXZ: [40, 100], heat: 1, stash: ['hideout'], loot: 'Babu\'s orders',
        end: ['SALIM', 'm_jacket', 'The orders say: burn the North Bazaar tonight! We have to stop them.'],
      },
      steps: () => [
        act((g, m) => {
          addMesh(g, m, STALL, 46, g.world.groundAt(46, 104), 104, -PI / 2);
          m.vars.pw = K.person(g, m, 47.6, 104, -PI / 2, 'm_worker', { gesture: 'talk' });
          m.vars.msg = K.person(g, m, 44, 107.5, PI, 'm_hoodie', { gesture: 'phone' });
          for (const p of [m.vars.pw, m.vars.msg]) p.calm = true;
          m.vars.look = [{ p: m.vars.pw, t: 2, watch: true }, { p: m.vars.msg, t: 3.5, watch: false }];
          m.vars.caught = 0; m.vars.sw = 0;
        }),
        say([['RAJU (phone)', 'Watch them. When BOTH look away - eyes on the phone, back to you - stand at the counter and swap it.']]),
        {
          label: 'Swap the betel leaf at the paan counter while BOTH look away', how: 'swap',
          start: (g, m) => m.objective('Swap the betel leaf at the paan counter while BOTH look away'),
          update: (g, m, dt) => {
            const P = g.player;
            for (const L of m.vars.look) {
              L.t -= dt;
              if (L.t <= 0) { L.watch = !L.watch; L.t = L.watch ? 1.6 + Math.random() * 1.4 : 2.4 + Math.random() * 1.8; if (L.p.rig) L.p.rig.setGesture(L.watch ? 'look' : L.p === m.vars.msg ? 'phone' : 'talk'); if (L.watch) L.p.faceTarget = P; else L.p.faceTarget = null; }
            }
            const watching = m.vars.look.some((L) => L.watch), at = !P.inCar && dist(P.x, P.z, 45.2, 104.5) < 1.8;
            m.marker(45.2, 104.5, 1.4);
            if (at && watching && m.vars.sw > 0.2) { m.vars.sw = 0; m.vars.caught++; g.hud.popup('THEY LOOKED! (back off)', 'bad'); if (m.vars.caught === 3) { g.say([['MESSENGER', 'Oye! What are you doing at the counter?']]); } }
            if (at && !watching) m.vars.sw += dt;
            g.hud.setProgress(watching ? 'SOMEONE IS LOOKING...' : at ? `SWAPPING... ${Math.ceil(Math.max(0, 2.5 - m.vars.sw))}s` : 'BOTH LOOK AWAY - GO!', Math.min(1, m.vars.sw / 2.5), watching ? '#ff5a4d' : '#7dff8a');
            return m.vars.sw >= 2.5;
          },
          end: (g) => g.hud.hideProgress(),
        },
        act((g) => { g.rewards.event('LEAF SWAPPED', 600, 30); g.hud.showBig('SWAPPED!', '#ffc531', 1.3); }),
        goTo(30, 88, 3, 'Walk away from the paan shop calmly (yellow marker)', { foot: true }),
      ],
      clean: (g, m) => (m.vars.caught || 0) === 0,
    },

    // =========================================================== 35
    35: {
      title: 'Bazaar on Fire', atmo: 'night', target: 600,
      brief: 'Babu\'s men set the North Bazaar stalls on fire. Drive the fire brigade\'s water tanker round the bazaar and hold SPRAY to put out every burning stall before the bazaar burns down.',
      next: 'Time to end Chhota Babu - at his circus.',
      build: (g, m) => {
        m.vars.fires = [[6.5, 92], [6.5, 118], [20, 147.5], [52, 147.5], [68.5, 128], [68.5, 96]].map(([x, z]) => {
          addMesh(g, m, STALL, x, g.world.groundAt(x, z), z, Math.random() * PI);
          return { x, z, hp: 3, out: false };
        });
        anim(m, (dt, gg) => {
          m.vars.fireT = (m.vars.fireT || 0) - dt;
          if (m.vars.fireT > 0) return; m.vars.fireT = 0.09;
          for (const f of m.vars.fires) if (!f.out && dist(f.x, f.z, gg.camera.position.x, gg.camera.position.z) < 160) gg.fx.carFire(f.x, g.world.groundAt(f.x, f.z) + 1.2, f.z);
        });
      },
      A: {
        meet: ['bazaarN', 'SHOPKEEPER', 'm_kurta', ['Babu\'s men threw petrol on our stalls - they are burning!', 'The fire brigade\'s water tanker is parked right there. Please, beta!'], 'Nobody burns this bazaar.'],
        site: 'the burning North Bazaar', siteXZ: [37.5, 77], heat: 1, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'The bazaar is saved. Babu is hiding at the mela - in his circus tent.'],
      },
      steps: () => [
        act((g, m) => { const t = parkedCar(g, m, 'truck', 0xd9302f, 40, 77.25, PI / 2, 'tanker'); t.health = 300; }),
        getIn('tanker', 'Get in the red water tanker (walk up, tap ENTER)'),
        act((g, m) => { m.timer(170); }),
        {
          label: 'Drive round the bazaar and hold SPRAY next to each burning stall', how: 'spray',
          start: (g, m) => { m.objective('Drive round the bazaar and hold SPRAY next to each burning stall'); g.setSpecial({ label: 'SPRAY', icon: '&#128167;' }); },
          update: (g, m, dt) => {
            const car = m.vars.tanker, left = m.vars.fires.filter((f) => !f.out);
            g.pins = left.map((f) => ({ x: f.x, z: f.z, color: '#ff7a2a' }));
            if (!left.length) return true;
            if (g.driving.car !== car) { m.objective('Get back in the water tanker!'); return false; }
            const T = car, f = left.sort((a, b) => dist(a.x, a.z, T.x, T.z) - dist(b.x, b.z, T.x, T.z))[0], d = dist(f.x, f.z, T.x, T.z);
            m.marker(f.x, f.z, 3, true);
            const held = g.special && g.special.held;
            document.getElementById('btn-special').classList.toggle('pulse', d < 14 && !held);
            if (held) {
              const dx = (f.x - T.x) / (d || 1), dz = (f.z - T.z) / (d || 1);
              for (let k = 0; k < 3; k++) g.fx.puffs.emit(T.x + dx * 2, 2.4, T.z + dz * 2, dx * Math.min(16, d * 1.4) + (Math.random() - 0.5) * 2, 2 + Math.random(), dz * Math.min(16, d * 1.4) + (Math.random() - 0.5) * 2, 0.7, 0.85, 1, 0.9, -6);
              if (d < 14) { f.hp -= dt; g.hud.setProgress(`SPRAYING... ${Math.ceil(Math.max(0, f.hp))}s`, 1 - f.hp / 3, '#8fe3ff'); if (f.hp <= 0) { f.out = true; g.hud.hideProgress(); g.hud.popup(`FIRE OUT ${m.vars.fires.filter((q) => q.out).length} / ${m.vars.fires.length}`, 'combo'); g.rewards.event('FIRE OUT', 200, 10); } }
            } else if (d < 14) g.hud.setProgress('HOLD SPRAY!', 1 - f.hp / 3, '#ffc531');
            else g.hud.hideProgress();
            m.objective(`Drive round the bazaar and hold SPRAY next to each burning stall: ${m.vars.fires.length - left.length} / ${m.vars.fires.length}`);
            return false;
          },
          end: (g) => { g.pins = []; g.hud.hideProgress(); g.setSpecial(null); },
        },
        act((g, m) => { m.timeLeft = null; g.hud.showBig('BAZAAR SAVED!', '#4dff66', 1.8); }),
      ],
    },

    // =========================================================== 36
    36: {
      title: 'Babu\'s Circus', atmo: 'night', target: 780, chapterEnd: 4,
      brief: 'Chhota Babu hides in his circus at the mela. Cross the tightrope, leap the trapeze, ride the well of death three times - then finish Babu in the ring.',
      next: 'Ravi is home. Now a politician is printing fake money... CHAPTER 5: UNDERCOVER',
      build: (g, m) => {
        const gy = g.world.groundAt(-50, 172), H1 = 4.6;
        // tightrope: two poles with small platforms, a rope between them (the walkable strip is a bit wider than it looks)
        for (const x of [-58, -38]) {
          addMesh(g, m, mergeParts([part(BOX, 0xd9302f, 0, (H1) / 2, 0, 0.35, H1, 0.35), part(BOX, 0xffffff, 0, H1 * 0.7, 0, 0.36, 0.5, 0.36)]), x, gy, 172);
          slab(g, m, x, 172, 2.6, 2.6, gy + H1, 0x8a5a2b, 0.25);
        }
        ladder(g, m, -59.6, 172, PI / 2, H1);
        g.platforms.add({ x: -48, z: 172, w: 17.4, d: 0.9, top: gy + H1, thick: 0.15, solid: false, tag: 'rope' });
        addMesh(g, m, mergeParts([part(BOX, 0xe8e2d0, 0, -0.04, 0, 17.4, 0.06, 0.06)]), -48, gy + H1, 172);
        // trapeze: a swing that goes from the end pole to the far platform and back
        slab(g, m, -22, 172, 3, 3, gy + H1, 0x8a5a2b, 0.25);
        addMesh(g, m, mergeParts([part(BOX, 0xd9302f, 0, H1 / 2, 0, 0.35, H1, 0.35)]), -22, gy, 172);
        const sw = slab(g, m, -36, 172, 2.2, 1.4, gy + H1 - 0.1, 0x2e6fb0, 0.15, { move: (t) => ({ x: -30 - Math.cos(t * 0.9) * 5.4, z: 172, top: gy + H1 - 0.1 }), solid: false, tag: 'swing' });
        m.vars.swing = sw.p;
        const rope = addMesh(g, m, mergeParts([part(BOX, 0x333333, 0, 3, 0, 0.05, 6, 0.05)]), -30, gy + H1, 172);
        anim(m, () => { rope.position.x = m.vars.swing.x; });
        // the well of death: a ring of red-white cones round the arena
        const cones = [];
        for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; cones.push(part(new THREE.ConeGeometry(0.3, 0.8, 8), i % 2 ? 0xffffff : 0xd9302f, Math.cos(a) * 16, 0.4, Math.sin(a) * 16)); }
        for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; cones.push(part(new THREE.ConeGeometry(0.3, 0.8, 8), 0xffc531, Math.cos(a) * 8, 0.4, Math.sin(a) * 8)); }
        addMesh(g, m, mergeParts(cones), -37.5, g.world.groundAt(-37.5, 200), 200);
        m.vars.gy = gy; m.vars.H1 = H1;
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Babu hides in his circus tent at the mela. His men say: pass his three tricks, and he fights you himself.', 'Imran comes with you. Show off a little.'], 'Babu\'s day is over.'],
        prep: [{ t: 'crew', who: 'IMRAN', rig: 'm_denim', at: 'parkW' }],
        site: 'Babu\'s circus at the mela ground', siteXZ: [-62, 165], heat: 3, stash: ['garage'], loot: 'Babu\'s keys',
        end: ['RAVI', 'ravi', 'You came for me, bhai! Now a politician is printing fake money...'],
      },
      steps: () => {
        return [
          say([['BABU (loudspeaker)', 'Welcome to the greatest show in Navapur! Trick one: the TIGHTROPE!']]),
          climb({ x: -59.6, z: 172, to: (m) => [-58, 172, m.vars.gy + m.vars.H1], text: 'Climb the ladder to the tightrope (tap CLIMB at the ladder)' }),
          {
            label: 'Walk the tightrope to the far pole (the wind pushes you!)', how: 'balance',
            start: (g, m) => { m.objective('Walk the tightrope to the far pole (the wind pushes you!)'); m.vars.gust = 0; m.vars.gT = 2; m.vars.ropeFalls = 0; },
            update: (g, m, dt) => {
              const P = g.player, y = m.vars.gy + m.vars.H1;
              m.marker(-38, 172, 1.4, false, y);
              m.vars.gT -= dt;
              if (m.vars.gT <= 0) { m.vars.gT = 2.5 + Math.random() * 2; m.vars.gust = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6); g.hud.popup(m.vars.gust > 0 ? 'WIND ->' : '<- WIND', 'bad'); }
              if (P.plat && P.plat.tag === 'rope') P.z += m.vars.gust * dt;
              m.vars.gust *= Math.max(0, 1 - dt * 0.8);
              if (P.y < y - 2.5) { putOn(g, -58, 172, y + 0.05, PI / 2); m.vars.ropeFalls++; g.hud.toast('You fell! Back to the start of the rope - lean against the wind'); }
              return dist(P.x, P.z, -38, 172) < 1.3 && P.y > y - 0.5;
            },
          },
          say([['BABU (loudspeaker)', 'Not bad! Trick two: the TRAPEZE! Jump on the swing, ride it, jump off on the far side!']]),
          {
            label: 'Jump onto the moving swing, then onto the far platform (tap LEAP when it is close)', how: 'leap',
            start: (g, m) => {
              m.objective('Jump onto the moving swing, then onto the far platform (tap LEAP when it is close)');
              g.setSpecial({ label: 'LEAP', icon: '&#129336;', onPress: (gg) => {
                const P = gg.player, s = m.vars.swing, y = m.vars.gy + m.vars.H1;
                if (P.plat === s && dist(P.x, P.z, -22, 172) < 4.5) { putOn(gg, -22, 172, y + 0.05); gg.slowmo(0.5, 0.4); return; }
                if (P.plat !== s && dist(P.x, P.z, s.x, s.z) < 3.2) { putOn(gg, s.x, s.z, s.top + 0.05); gg.slowmo(0.5, 0.4); return; }
                gg.hud.popup('WAIT FOR THE SWING!', 'bad');
              } });
            },
            update: (g, m) => {
              const P = g.player, s = m.vars.swing, y = m.vars.gy + m.vars.H1;
              m.marker(-22, 172, 1.4, false, y);
              const close = (P.plat === s && dist(P.x, P.z, -22, 172) < 4.5) || (P.plat !== s && dist(P.x, P.z, s.x, s.z) < 3.2);
              document.getElementById('btn-special').classList.toggle('pulse', close);
              if (P.y < y - 2.5) { putOn(g, -38, 172, y + 0.05); g.hud.toast('You fell! Back on the pole - wait for the swing'); }
              return dist(P.x, P.z, -22, 172) < 1.6 && P.y > y - 0.5;
            },
            end: (g) => g.setSpecial(null),
          },
          act((g, m) => { putOn(g, -20, 176, g.world.groundAt(-20, 176) + 0.05); g.hud.toast('You slide down the pole into the arena'); const a = parkedCar(g, m, 'auto', 0xffc531, -37.5, 214, PI / 2, 'auto'); }),
          say([['BABU (loudspeaker)', 'Trick three: the WELL OF DEATH! Three laps in my auto, round the ring - fast!']]),
          getIn('auto', 'Get in Babu\'s yellow auto in the ring (walk up, tap ENTER)'),
          {
            label: 'Ride the well of death: three fast laps round the ring of cones', how: 'race',
            start: (g, m) => { m.vars.ang = 0; m.vars.lastA = null; m.objective('Ride the well of death: three fast laps round the ring of cones'); },
            update: (g, m) => {
              const car = g.player.inCar ? g.driving.car : null;
              if (!car) { m.objective('Get back in the auto!'); return false; }
              const dx = car.x + 37.5, dz = car.z - 200, r = Math.hypot(dx, dz), a = Math.atan2(dz, dx);
              if (m.vars.lastA != null && r > 7 && r < 19 && g.driving.kmh > 18) { let da = a - m.vars.lastA; if (da > PI) da -= 2 * PI; if (da < -PI) da += 2 * PI; m.vars.ang += Math.abs(da); }
              m.vars.lastA = a;
              const laps = m.vars.ang / (2 * PI);
              g.hud.setProgress(r < 7 || r > 19 ? 'Stay between the cones!' : g.driving.kmh <= 18 ? 'FASTER! (over 18 km/h)' : `WELL OF DEATH · LAP ${Math.min(3, Math.floor(laps) + 1)} / 3`, Math.min(1, laps / 3), '#ffc531');
              m.objective(`Ride the well of death: three fast laps round the ring of cones (${Math.min(3, Math.floor(laps))} / 3)`);
              return laps >= 3;
            },
            end: (g) => g.hud.hideProgress(),
          },
          act((g, m) => { g.driving.exit(true); }),
          act((g, m) => {
            const b = g.spawnOfficer(-37.5, 205, 0, null, { gang: true, hostile: true, boss: true, name: 'CHHOTA BABU', model: 'm_tee', weapon: 'smg', health: 650, damage: 1.1 });
            m.track(b); m.vars.babu = b;
            gang(g, m, [[-44, 208], [-31, 208], [-37.5, 192]], { group: 'babuMen' });
          }),
          say([['CHHOTA BABU', 'You did my show? Fine. Now the last act: YOU DIE!']]),
          bossFight('babu', 'Take down CHHOTA BABU in the ring'),
          act((g) => { g.slowmo(1.4, 0.25); g.hud.showBig('BABU IS FINISHED', '#ffc531', 2.5); g.rewards.event('BABU TAKEN DOWN', 2000, 150); }),
        ].filter(Boolean);
      },
      clean: (g, m) => !(m.vars.ropeFalls > 0),
    },
  };
}

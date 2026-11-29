// v11.0 CHAPTER 1: STREET ESCAPE (boss Kaali) - missions 1-10, each with ONE wow moment.
//   1 Rooftop Run        - start mid-chase, jump the bazaar rooftops through drying saris, police below
//   2 Auto Through the Market - steal an auto, chase Kaali's runner round the market, carts fly
//   3 Local Train Chase  - ride the roof of a moving local train, CROUCH under the foot bridges
//   4 Spice Godown Shootout - shoot chilli sacks: red clouds blind Kaali's men for 3 seconds
//   5 Toll Plaza Smash   - first 3-star getaway: smash through the toll gate at full speed
//   6 Ghat Road Race     - race Sunny round the hairpins, monkeys cross the road
//   7 The Informer       - find Pappu in the open-air cinema crowd before the interval ends
//   8 Dabbawala Swap     - pick the one tiffin with the red thread among identical ones
//   9 Speed Breaker      - keep the bomb van above 50 km/h over the speed breakers, jump into the sea
//  10 Kaali's Fort       - boss fight up the fort steps while Kaali fires his cannon from the top
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, pick } from './util.js';
import { part, mergeParts, BOX, vertexColorMaterial } from './mesh.js';
import { FOOT_TOP } from './world.js';
import { rooftops, sariLine, waterTank, localTrain, footBridge, station, vegCart, smashables, tollPlaza, monkeyTroop, cinemaScreen, benches, speedBreakers, hillFort, blasts, addMesh, anim } from './props11.js';
import { parkour, putOn, routeCar, crowdFind, pickRight, boardMoving, timed, near } from './kit11.js';

const PI = Math.PI;
const BAG = mergeParts([part(BOX, 0x5a3a20, 0, 0.22, 0, 0.55, 0.44, 0.32), part(BOX, 0x3d2a17, 0, 0.5, 0, 0.3, 0.08, 0.08), part(BOX, 0xc9a13b, 0, 0.26, 0.17, 0.12, 0.08, 0.02)]);
const SACK = mergeParts([part(BOX, 0xb3261e, 0, 0.42, 0, 0.75, 0.84, 0.55), part(BOX, 0x8a1c16, 0, 0.86, 0, 0.5, 0.08, 0.4), part(BOX, 0xf2c94c, 0, 0.5, 0.28, 0.4, 0.25, 0.01)]);
const ROOF = FOOT_TOP + 10.6 + 0.05;   // the North Bazaar's north row of rooftops

export function chapter1(H) {
  const { place, act, say, waitFor, goTo, getIn, killGroup, collect, destroy, hold, countdown, race, bossFight, speedBomb, cutscene,
    parkedCar, missionCar, gang, allyFight, spawnRavi, AmbientPerson, CharacterRig, ColorClouds, RACE_CPS } = H;
  // Street police that come for him at once (no 2-minute wait - the mission starts in the chase).
  const copsNow = (g, n) => g.dispatch.setStars(n, undefined, undefined, true);
  const streetCops = (g, m, list) => { for (const [x, z] of list) m.track(g.spawnOfficer(x, z, 0, null, {})); };

  return {
    // =========================================================== 1
    1: {
      title: 'Rooftop Run', atmo: 'day', target: 360,
      brief: 'The jewel heist went wrong and the police are right behind you. Run across the bazaar rooftops, jump the gaps through the drying saris, grab your hidden bag and drop into the market.',
      next: 'Kaali\'s runner saw where you landed...',
      build: (g, m) => {
        rooftops(g, m, [[17, 134], [37.5, 134], [58, 134]]);
        for (const [x0, z0, x1, z1] of [[24, 129.5, 30.5, 129.5], [24, 138, 30.5, 138], [44.5, 131, 51, 131], [44.5, 137.5, 51, 137.5], [33, 132, 43, 132], [52, 136, 63, 136], [12, 131, 22, 131]]) sariLine(g, m, x0, z0, x1, z1, ROOF + 2.7, 3);
        waterTank(g, m, 61, 138.5, ROOF);
        m.vars.bagMesh = addMesh(g, m, BAG, 58, ROOF, 132.5, 0.4);
        for (const [x0, z0, x1, z1] of [[50, 142.5, 64, 142.5]]) sariLine(g, m, x0, z0, x1, z1, ROOF - 0.4, 5);   // awning saris on the street side
      },
      A: {
        meet: null, spot: 'bazaarN', startAt: [11, 134, PI / 2, ROOF + 0.05], site: 'the bazaar rooftops', noSite: true, heat: 1,
        stash: ['yard', 'chai'], loot: 'the jewel bag', at2: [33, 134, PI / 2, ROOF + 0.05], at3: [62, 150, 0],
        end: ['SALIM', 'm_jacket', 'You flew over the bazaar like a kite! But Kaali\'s runner Bunty saw you land. Careful.'],
        plan: () => [
          act((g, m) => { copsNow(g, 1); streetCops(g, m, [[20, 147], [40, 147.5], [59, 147]]); }),
          say([['RAVI (phone)', 'Vikram! The police saw you at the jeweller! Over the rooftops - sprint and JUMP the gaps!']]),
          parkour({ text: 'Run over the rooftops: sprint and JUMP the gap to the next roof', goal: { x: 33, z: 134, r: 3.5, y: ROOF }, cps: [[11, 134, ROOF], [33, 134, ROOF]], fallY: ROOF - 4 }),
        ],
      },
      steps: () => [
        say([['RAVI (phone)', 'Your bag is behind the water tank on the last roof. Get it!']]),
        parkour({ text: 'Jump to the last roof through the saris and grab your bag by the water tank', goal: { x: 58, z: 132.5, r: 2, y: ROOF }, cps: [[33, 134, ROOF], [51.5, 134, ROOF]], fallY: ROOF - 4 }),
        act((g, m) => { m.vars.bagMesh.visible = false; g.rewards.event('JEWEL BAG', 400, 20); g.hud.showBig('GOT THE BAG!', '#ffc531', 1.4); }),
        say([['VIKRAM', 'Got it! Now down - the saris will break my fall!']]),
        waitFor('Jump off the roof into the street below (north side)', (g, m) => {
          const P = g.player; m.marker(60, 147.5, 3);
          if (P.y < ROOF - 2 && !m.vars.slowed) { m.vars.slowed = true; g.slowmo(1.1, 0.35); }
          return P.y < 1.4;
        }),
      ],
    },

    // =========================================================== 2
    2: {
      title: 'Auto Through the Market', atmo: 'day', target: 360,
      brief: 'Kaali\'s runner Bunty snatched your jewel bag and escaped in an auto-rickshaw. Steal another auto and chase him round the vegetable market - carts will fly!',
      next: 'A police raid is coming to the chai stall...',
      build: (g, m) => {
        const carts = [[-2.4, 92], [2.4, 104], [-2.4, 118], [2.4, 131], [16, 152.4], [30, 147.6], [46, 152.4], [60, 147.6], [77.4, 136], [72.6, 121], [77.4, 104], [72.6, 90]];
        m.vars.carts = smashables(g, m, carts.map(([x, z], i) => [x, z, Math.random() * PI, vegCart(i), 1.5]), { minSpeed: 3, onSmash: (gg, it, n) => { gg.hud.popup(`CART SMASHED x${n}`, 'combo'); gg.rewards.event('VEGETABLES EVERYWHERE', 60, 3); } });
      },
      A: {
        meet: null, spot: 'chai', startAt: [6.6, 44, 0], site: 'the market road', noSite: true, heat: 1, stash: ['garage', 'warehouse'], loot: 'the jewel bag',
        at2: [5, 60, 0], at3: [5, 60, 0],
        end: ['RAJU', 'm_kurta', 'Vikram! The police are raiding the chai stall street! Run to the beach - the local train!'],
        plan: () => [
          act((g, m) => {
            parkedCar(g, m, 'auto', 0x2f9e44, 4.6, 52, 0, 'myAuto');
            const b = missionCar(g, m, 'auto', 0xf5d000, { mode: 'tail', name: 'bunty', speed: 13, dest: { x: 0, z: 120 }, health: 110 }, { node: true, x: 2.25, z: 66, hx: 0, hz: 1 });
            b.maxHealth = 110; b.hostile = true; b.fastBurn = false;
            b.hold = true;
          }),
          say([['RAJU', 'Vikram! That boy in the yellow auto just grabbed your bag! It\'s Kaali\'s runner, Bunty!']]),
          getIn('myAuto', 'Steal the green auto-rickshaw at the kerb (walk up, tap ENTER)'),
        ],
      },
      steps: () => [
        act((g, m) => {
          const b = m.vars.bunty; b.hold = false;
          routeCar(g, m, b, [[0, 140], [37, 150], [75, 140], [75, 85], [37, 75], [0, 85], [0, 140], [37, 150], [75, 140], [75, 85]], { speed: 13.5, loop: true });
        }),
        destroy('bunty', 'Chase Bunty\'s yellow auto round the market - ram it until it stops', { label: "BUNTY'S AUTO", lost: 'Bunty got away with the bag', maxDist: 220 }),
        act((g, m) => {
          const c = m.vars.bunty || { x: g.player.x + 4, z: g.player.z };
          const p = new AmbientPerson(g, c.x + 2.2, c.z + 2, 0, { rig: new CharacterRig('m_tee', { castShadow: g.shadows }), flee: true, fromX: g.player.x, fromZ: g.player.z, invincible: true });
          g.ambient.push(p); m.track(p); m.vars.runner = p;
          g.slowmo(0.9, 0.35);
        }),
        waitFor('Bunty jumped out! Catch him on foot (get out, sprint)', (g, m) => {
          const p = m.vars.runner; if (!p) return true;
          m.marker(p.x, p.z, 2, true);
          return !g.player.inCar && dist(p.x, p.z, g.player.x, g.player.z) < 2;
        }),
        act((g, m) => { const p = m.vars.runner; if (p) { p.state = 'cower'; p.cowerT = 99; } g.hud.showBig('TACKLED!', '#ffc531', 1.4); g.rewards.event('BAG BACK', 400, 20); }),
        say([['BUNTY', 'Le lo, le lo! Kaali bhai will kill me...'], ['VIKRAM', 'Tell Kaali: Vikram wants his money back.']]),
      ],
    },

    // =========================================================== 3
    3: {
      title: 'Local Train Chase', atmo: 'day', target: 360,
      brief: 'A police raid! Run down to the beach line and jump on the moving local train. Ride its roof along the sea - and CROUCH under every foot bridge.',
      next: 'Kaali keeps your money in his spice godown...',
      build: (g, m) => {
        const z = -246.5, y0 = g.world.groundAt(0, z);
        const gyS = g.world.groundAt(165, -242);
        station(g, m, 165, -242, 30, gyS + 0.4, 'NAVAPUR BEACH');
        station(g, m, -165, -242, 30, g.world.groundAt(-165, -242) + 0.4, 'NAVAPUR CENTRAL');
        const T = m.vars.train = localTrain(g, m, { n: 4, x: 238, z, y0, speed: 11.5, dir: -1, stopAt: 160 });
        m.vars.bridges = [112, 52, -12, -72, -122].map((x) => { footBridge(g, m, x, z, T.top + 1.45); return x; });
        // rails
        addMesh(g, m, mergeParts([part(BOX, 0x6b6e73, 0, 0.05, -0.75, 500, 0.1, 0.12), part(BOX, 0x6b6e73, 0, 0.05, 0.75, 500, 0.1, 0.12), part(BOX, 0x8a7a66, 0, -0.02, 0, 500, 0.06, 2.6)]), 0, y0, z);
      },
      A: {
        meet: null, spot: 'promenade', startAt: [168, -233, PI], site: 'the beach line', noSite: true, heat: 1, stash: ['bazaarW', 'busDepot'], loot: 'nothing',
        at2: [168, -241, PI], at3: [-165, -242, 0],
        end: ['RAVI', 'ravi', 'You rode on the ROOF? Pagal hai tu! Listen: Kaali hides our money in his spice godown.'],
        plan: () => [
          act((g, m) => { copsNow(g, 1); streetCops(g, m, [[176, -228], [150, -226]]); m.vars.train.run = true; m.vars.train.target = 5; }),
          say([['RAJU (phone)', 'Police everywhere! The local train is pulling in at the beach station - JUMP ON!']]),
          goTo(150, -236.5, 3.5, 'Run down the sea wall steps to the beach station (yellow marker)', { foot: true }),
          boardMoving({
            text: 'Jump on the train roof: stand at the platform edge, tap JUMP ON', button: 'JUMP ON', reach: 6.5, big: 'ON THE ROOF!',
            target: (m, g) => {   // the nearest point on the nearest coach roof
              const T = m.vars.train, P = g.player;
              let best = null;
              for (const c of T.coaches) { const p = c.p, x = Math.max(p.x0 + 1, Math.min(p.x1 - 1, P.x)); if (!best || Math.abs(x - P.x) < Math.abs(best.x - P.x)) best = { x, z: p.z, y: p.top, yaw: -PI / 2, speed: T.speed }; }
              return best;
            },
          }),
        ],
      },
      steps: () => {
        let hitT = 0, warned = {};
        return [
          act((g, m) => { const T = m.vars.train; T.run = true; T.target = 11.5; T.stopAt = -165; T.stopped = false; m.vars.hits = 0; }),
          say([['RAJU (phone)', 'Foot bridges ahead! CROUCH when you pass under them, or they knock you down!']]),
          {
            label: 'Ride the train roof to Navapur Central - CROUCH under every bridge', how: 'crouch',
            start: (g, m) => { m.objective('Ride the train roof to Navapur Central - CROUCH under every bridge'); hitT = 0; warned = {}; },
            update: (g, m, dt) => {
              const P = g.player, T = m.vars.train;
              hitT -= dt;
              const onTrain = P.plat && P.plat.tag === 'train';
              // fell off: back on the roof (a little health lost)
              if (!onTrain && P.y < T.top - 2 && !T.stopped) {
                const c = T.coaches.reduce((a, b) => (Math.abs(b.p.x - P.x) < Math.abs(a.p.x - P.x) ? b : a));
                putOn(g, c.p.x, c.p.z, c.p.top + 0.1, -PI / 2); P.health = Math.max(15, P.health - 8);
                g.hud.toast('You fell off! Back on the roof - hold on!');
              }
              for (const bx of m.vars.bridges) {
                const ahead = (P.x - bx) * -T.dir;   // metres before he reaches it
                if (onTrain && ahead > 0 && ahead < 26 && !warned[bx]) { warned[bx] = true; g.hud.showBig('BRIDGE AHEAD - CROUCH!', '#ffc531', 1.2); document.getElementById('btn-crouch')?.classList.add('flash'); g.audio.warnBeep?.(2, 0.8); }
                if (onTrain && Math.abs(P.x - bx) < 1.5 && !P.crouching && hitT <= 0) {
                  hitT = 1.2; m.vars.hits++; P.takeDamage(22, bx, P.z); g.camera3p.shake(0.8); g.slowmo(0.6, 0.4); g.hud.showBig('DUCK! CROUCH!', '#ff4438', 1.2); g.audio.thump(0.6, 70, 0.2);
                }
                if (Math.abs(P.x - bx) < 1.5) document.getElementById('btn-crouch')?.classList.remove('flash');
              }
              const left = Math.max(0, (T.x - T.stopAt) * -T.dir * -1);
              g.hud.setProgress(T.stopped ? 'STOPPED - jump off now!' : `NAVAPUR CENTRAL IN ${Math.round(Math.abs(T.x - T.stopAt))} m`, 1 - Math.min(1, Math.abs(T.x - T.stopAt) / 420), '#8fe3ff');
              return T.stopped;
            },
            end: (g) => { g.hud.hideProgress(); document.getElementById('btn-crouch')?.classList.remove('flash'); },
          },
          waitFor('Jump off onto the Navapur Central platform', (g, m) => { const P = g.player; m.marker(-165, -242, 6); return Math.abs(P.x + 165) < 16 && P.y < 2 && dist(P.x, P.z, -165, -242) < 18; }),
        ];
      },
      clean: (g, m) => (m.vars.hits || 0) === 0,
    },

    // =========================================================== 4
    4: {
      title: 'Spice Godown Shootout', atmo: 'day', target: 420,
      brief: 'Kaali\'s men guard your money in his spice godown. Shoot the chilli sacks: the red clouds blind them for 3 seconds. Ravi fights with you.',
      next: 'Rana\'s police block the highway out of town...',
      watch: (g, m, dt) => allyFight(g, m, g.ravi, dt),
      build: (g, m) => {
        g.holi = g.holi || new ColorClouds(g);
        g.world.colorBlock = (a, b, c, d) => g.holi.blocks(a, b, c, d);
        g.world.colorInside = (x, z) => g.holi.clouds.some((c) => dist(x, z, c.x, c.z) < c.r * 0.85);
        m.vars.sacks = [[-44, 27], [-46, 35], [-47, 21], [-28, 21], [-42, 32], [-34, 31], [-38, 28], [-26, 27], [-26, 33], [-50, 28]].map(([x, z]) => {
          const gy = g.world.groundAt(x, z), mesh = addMesh(g, m, SACK, x, gy, z, Math.random() * PI);
          const s = { x, y: gy + 0.45, z, radius: 0.62, dead: false, mesh, takeDamage() {
            if (s.dead) return;
            s.dead = true; K.removeHittable(g, s); mesh.scale.set(1.1, 0.25, 1.1);
            g.holi.burst(x, z, 4.6, 4, [0.95, 0.12, 0.08]);
            g.audio.burst?.(0.25, 900, 200, 0.4);
            let n = 0;
            for (const o of g.officers) if (!o.dead && (o.gang || o.forceHostile) && dist(o.x, o.z, x, z) < 5) { o.blindT = 3; n++; if (o.rig) o.rig.setGesture?.('cheer'); }
            if (n) { g.hud.popup(n > 1 ? `${n} BLINDED!` : 'BLINDED!', 'combo'); g.rewards.event('CHILLI CLOUD', 80 * n, 5); }
          } };
          K.addHittable(g, s);
          return s;
        });
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Kaali keeps our money in his spice godown, behind the warehouse.', 'His boys have guns. But the godown is full of red chilli sacks... think about it.'], 'Mirchi time.'],
        site: 'Kaali\'s spice godown', siteXZ: [-35, 31], heat: 1, stash: ['garage', 'hideout'], loot: 'the cash box',
        end: ['RAVI', 'ravi', 'Our money is back! But Rana\'s police have blocked the highway. Sunny has a plan.'],
      },
      steps: () => [
        act((g, m) => { g.player.giveWeapon('smg', 150); g.player.weapon = 'smg'; g.ravi = m.track(spawnRavi(g)); g.ravi.x = -40; g.ravi.z = 33; g.ravi.calm = true; }),
        say([['RAVI', 'There they come! Shoot the chilli sacks next to them - red cloud, they cannot see!']]),
        act((g, m) => gang(g, m, [[-47.6, 15], [-27.3, 15], [-47.6, 19], [-27.3, 19]], { group: 'w1' })),
        killGroup('w1', 'Take down Kaali\'s men - shoot the chilli sacks next to them'),
        say([['RAVI', 'More from the back lanes! Mirchi them!']]),
        act((g, m) => gang(g, m, [[-58, 25], [-17, 25], [-48, 30]], { group: 'w2', weapon: 'smg' })),
        killGroup('w2', 'Take down the second wave - the red clouds blind them for 3 seconds'),
        act((g, m) => { m.vars.box = m.track(g.pickups.spawn('bag', -38, 36, { auto: true, car: false })); }),
        waitFor('Grab your cash box from the godown floor', (g, m) => { const b = m.vars.box; m.marker(b.x, b.z, 1.5, true); return b.taken; }),
        act((g) => { g.rewards.event('CASH BOX', 500, 25); }),
      ],
    },

    // =========================================================== 5
    5: {
      title: 'Toll Plaza Smash', atmo: 'day', target: 420,
      brief: 'Rana\'s police put up a toll plaza on the road out of town to trap you. Take Sunny\'s black SUV and smash right through the gate - your first 3-star getaway.',
      next: 'Sunny wants a race down the ghat road...',
      build: (g, m) => {
        m.vars.toll = tollPlaza(g, m, 110, 150);
        for (const [x, z] of [[128, 147.75], [128, 152.25]]) { const c = g.spawnPoliceCarParked(x, z, PI / 2); c.missionCar = true; m.track(c); }
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['Rana\'s men built a toll plaza on the north road to catch us.', 'My black SUV is parked right here. Hit that gate at full speed - do not stop!'], 'Full speed. Got it.'],
        prep: [{ t: 'steps', steps: () => [act((g, m) => { const s = m.vars.contact || g.player; parkedCar(g, m, 'suv', 0x1d1e22, s.x + 4, s.z + 9, PI / 2, 'car'); }), getIn('car', 'Get in Sunny\'s black SUV (walk up, tap ENTER)')] }],
        site: 'the road to the toll plaza', siteXZ: [60, 150], siteCar: true, heat: 0, stash: ['parkE', 'docks'], loot: 'the getaway car',
        end: ['SUNNY', 'm_red', 'You SMASHED it! Bhai, you drive like me. Race me down the ghat road!'],
      },
      steps: () => [
        act((g, m) => { copsNow(g, 3); g.hud.showBig('3 STARS!', '#ff4438', 1.4); }),
        say([['SUNNY (phone)', 'They saw you! The toll gate is ahead on the north road. Hit it at FULL speed!']]),
        waitFor('Smash through the toll gate at full speed (over 40 km/h)', (g, m) => {
          m.marker(110, 150, 5);
          const S = m.vars.toll, car = g.player.inCar ? g.driving.car : null;
          if (car && Math.abs(car.x - 112) < 3 && Math.abs(car.z - 150) < 5 && g.driving.kmh < 32 && !S.count) {
            g.driving.vx *= -0.3; g.driving.vz *= -0.3; if (!m.vars.slowSaid) { m.vars.slowSaid = true; g.hud.toast('TOO SLOW! Back up and hit the gate at full speed'); }
          }
          if (S.count > 0 && !m.vars.smashed) { m.vars.smashed = true; g.slowmo(1.2, 0.3); g.hud.showBig('TOLL SMASH!', '#ffc531', 1.6); g.rewards.event('TOLL FREE', 600, 30); }
          return S.count > 0;
        }),
        H.loseCops('Lose the police: stay out of sight for 10 seconds'),
      ],
    },

    // =========================================================== 6
    6: {
      title: 'Ghat Road Race', atmo: 'day', target: 480,
      brief: 'Sunny races you through the hairpin bends of the old town. Watch out - monkeys cross the road!',
      next: 'Sunny heard who sold you to the police...',
      build: (g, m) => {
        monkeyTroop(g, m, [{ x: -225, z: 37.5, ax: 1, az: 0, n: 4 }, { x: -187.5, z: 150, ax: 0, az: 1, n: 3 }, { x: -75, z: 187.5, ax: 1, az: 0, n: 4 }, { x: -37.5, z: 150, ax: 0, az: 1, n: 3 }]);
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['A real race, bhai: the hairpins of the old town, like a ghat road.', 'And the monkeys there have no traffic sense. Ha!'], 'Monkeys and Sunny. Easy.'],
        site: 'the race start in the old town', siteXZ: [-150, -36], siteCar: true, heat: 1, stash: ['chai', 'garage'], loot: 'the prize money',
        end: ['SUNNY', 'm_red', 'You beat me fair and square. And I found out who sold you to the police: Pappu.'],
      },
      steps: () => {
        const CPS = [[-150, 0], [-225, 0], [-225, 75], [-150, 75], [-150, 150], [-225, 150], [-225, 225], [-150, 225], [-75, 225], [-75, 150], [0, 150], [0, 225]].map(([x, z]) => ({ x, z }));
        return [
          act((g, m) => {
            g.raceGo = false; g.raceHold = true;
            const car = parkedCar(g, m, 'sports', 0xf2c21b, -152.25, -38, 0, 'mine');
            g.placePlayer(-148, -38, 0); g.driving.enter(car);
            const colors = [0xd62828, 0x1d70b8, 0x2a9d8f];
            m.vars.racers = [[-147.75, -38], [-152.25, -46], [-147.75, -46]].map(([x, z], i) =>
              missionCar(g, m, 'sports', colors[i], { mode: 'race', cps: CPS, top: 30 + i * 1.5, skill: 0.9 + i * 0.03, lane: i === 1 ? 0 : (i ? 2.2 : -2.2), health: 400, name: i === 0 ? 'sunny' : undefined }, { x, z, yaw: 0 }));
            g.camera3p.snapBehind();
          }),
          say([['SUNNY', 'Red car is me. First to the north end wins. Use BOOST - and do not hit the monkeys!']]),
          countdown(),
          race(CPS, 'Win the race through the hairpins: follow the checkpoints'),
          act((g) => g.slowmo(1.1, 0.35)),
        ];
      },
    },

    // =========================================================== 7
    7: {
      title: 'The Informer', atmo: 'night', target: 480,
      brief: 'Pappu sold you to the police. He is in the crowd at the open-air cinema in Lotus Park. Find him before the interval ends - then make him talk.',
      next: 'Kaali\'s money moves in tiffins...',
      build: (g, m) => {
        cinemaScreen(g, m, -112.5, 62, PI, ['NAVAPUR TALKIES', 'INTERVAL - 10 MINUTES']);
        benches(g, m, -112.5, 40, 0, 5, 8, 2.6);
        addMesh(g, m, mergeParts([part(BOX, 0xd9302f, 0, 1.2, 0, 3, 2.4, 1.6), part(BOX, 0xffc531, 0, 2.6, 0, 3.4, 0.4, 2)]), -97, g.world.groundAt(-97, 36), 36);   // snack stall
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Pappu sold you to the police, beta. Everyone knows now.', 'He is watching the evening show at the open-air talkies in Lotus Park.'], 'Interval time, Pappu.'],
        site: 'the open-air cinema in Lotus Park', siteXZ: [-112.5, 28], heat: 1, stash: ['hideout'], loot: 'Pappu\'s phone',
        end: ['RAVI', 'ravi', 'Rana pays Pappu? Then Rana is behind all of it. And Kaali pays his men in tiffins...'],
      },
      steps: () => {
        // 5 rows x 8 seats, a few standing at the snack stall
        const crowd = [];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) if ((r * 8 + c) % 3 !== 1) crowd.push([-112.5 - 3.85 + c * 1.1, 40 + r * 2.6 - 0.15, 0, 'sit', null]);
        for (const [x, z] of [[-99, 34], [-96, 33.5], [-98, 38.5], [-95, 37.5], [-101, 36]]) crowd.push([x, z, Math.random() * 6, 'talk', null]);
        const target = 8 + Math.floor(Math.random() * 8);
        crowd[target] = [crowd[target][0], crowd[target][1], 0, 'phone', 'm_red'];
        crowd[target + 6] = [crowd[target + 6][0], crowd[target + 6][1], 0, 'sit', 'm_red'];   // decoy: red shirt, no phone
        crowd[target - 5] = [crowd[target - 5][0], crowd[target - 5][1], 0, 'phone', 'm_hoodie'];   // decoy: phone, no red
        return [
          say([['RAJU (phone)', 'It is the interval. Pappu wears a RED shirt and he is always on his phone. Walk up to people - find him!']]),
          crowdFind({ crowd, target, clue: 'red shirt AND on the phone', text: 'Find Pappu in the cinema crowd: walk up to people', sec: 80, wrongCost: 6, onFound: (g, m, p) => { m.vars.pappu = p; g.say([['PAPPU', 'Vikram?! BHAAGO!']]); } }),
          K.footChase('pappu', [[-92, 30], [-84, 12], [-110, 8], [-135, 10], [-140, 40], [-130, 66], [-100, 70], [-84, 50]], 'Pappu is running! Sprint and tackle him', { speed: 4.6, lose: 80, lost: 'Pappu got away' }),
          say([['PAPPU', 'Don\'t hit me! It was Inspector RANA! He pays me to watch you!'], ['VIKRAM', 'Rana... the police boss himself.']]),
        ];
      },
    },

    // =========================================================== 8
    8: {
      title: 'Dabbawala Swap', atmo: 'day', target: 420,
      brief: 'Kaali pays his men in tiffins. At the bus depot sorting point, one tiffin with a red thread carries his cash list. Pick the right one among dozens of identical tiffins and swap it before the dabbawala is back.',
      next: 'Kaali found out about the swap...',
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Kaali pays his men in tiffins. The cash list rides in one with a RED THREAD knot.', 'The dabbawalas sort them at the bus depot at noon. Swap it - quietly.'], 'One tiffin, coming up.'],
        site: 'the dabbawala sorting point by Lotus Park', siteXZ: [-90, 8], heat: 1, stash: ['chai', 'garage'], loot: 'the cash list',
        end: ['RAJU', 'm_kurta', 'Vikram, bad news! Kaali found out - he put a bomb in Ravi\'s van!'],
      },
      steps: () => [
        act((g, m) => {
          m.vars.dabba = [[-86, 18], [-90, 19], [-84, 17]].map(([x, z], i) => { const p = K.person(g, m, x, z, PI, 'm_kurta', { gesture: i ? 'talk' : 'wait' }); p.calm = true; return p; });
          setTimeout(() => { for (const p of m.vars.dabba || []) if (!p.removed) { p.walkSpeed = 1.3; p.walkTo = { x: p.x - 25, z: p.z + 22 }; } }, 2500);
        }),
        say([['VIKRAM', 'Sixteen tiffins, all the same... the one with the red thread. Before they come back.']]),
        pickRight({ at: [-88, 14], n: 16, right: Math.floor(Math.random() * 16), text: 'Find the tiffin with the RED THREAD: stand close to check one', clue: 'a red thread knot round the middle', short: 'Find the red thread', sec: 75, hold: 1.1, wrongCost: 8,
          onWrong: (g, m, n) => { if (n === 2) g.say([['DABBAWALA (far)', 'Oye! Who is touching the tiffins?']]); } }),
        say([['VIKRAM', 'Swapped. Now walk away like nothing happened.']]),
        goTo(-100, 40, 4, 'Walk away from the sorting point calmly (yellow marker)', { foot: true }),
      ],
    },

    // =========================================================== 9
    9: {
      title: 'Speed Breaker', atmo: 'day', target: 480,
      brief: 'Kaali put a bomb in Ravi\'s van. Under 50 km/h it explodes - and the roads are full of speed breakers. Keep it fast, then jump it into the sea.',
      next: 'Kaali\'s men grabbed Sonu...',
      build: (g, m) => {
        const L = [];
        for (const x of [160, 120, 80, 40, -20, -60, -100, -140]) L.push([x, -222.75, PI / 2]);
        for (const z of [-190, -120, -40, 40]) L.push([0, z, 0], [75, z, 0], [-75, z, 0]);
        for (const x of [-110, 110]) L.push([x, -150, PI / 2], [x, -75, PI / 2]);
        speedBreakers(g, m, L);
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Kaali left a gift in my van on Marine Drive. It is TICKING.', 'The bomb man says: below 50 km/h, boom. And every road has speed breakers. Go!'], 'Keep calm, Ravi.'],
        site: 'Ravi\'s van on Marine Drive', siteXZ: [201, -219], siteCar: true, heat: 0, stash: ['chai', 'hideout'], loot: 'nothing',
        end: ['RAJU', 'm_kurta', 'Vikram! Kaali\'s men took Sonu to their fort on the hill!'],
      },
      steps: () => [
        act((g, m) => {
          const van = parkedCar(g, m, 'suv', 0xf4f4f4, 200, -222.8, -PI / 2, 'van');
          van.health = 260;
          g.placePlayer(201, -219, -PI / 2); g.driving.enter(van);
          g.driving.vx = -19.5; g.driving.vz = 0; g.camera3p.snapBehind();
        }),
        say([['RAVI (phone)', 'Under 50 km/h it blows! Speed breakers make you jump - keep the speed up!']]),
        speedBomb('van', 50, 95, [
          [20, (g) => { g.dispatch.setStars(2); g.hud.toast('POLICE: STOP THAT VAN!'); }],
          [55, (g) => g.say([['RAVI (phone)', 'Watch the traffic! Do NOT slow down!']])],
          [80, (g) => g.say([['RAVI (phone)', 'The bomb man says: throw it in the sea! The ramp on Marine Drive!']])],
        ]),
        goTo(112.5, -226, 4, 'Drive off the ramp on Marine Drive into the sea (keep speed!)', { withCar: 'van', carText: 'Get back in the van!' }),
        waitFor('JUMP!', (g) => g.driving.air || g.player.z < -238 || !g.player.inCar),
        act((g, m) => { const v = m.vars.van; v.fastBurn = false; v.health = 0; v.wrecked = true; v.burnT = 2.6; v.hold = true; g.hud.showBig('GET OUT NOW!', '#ff4438', 2); }),
        waitFor('Get out of the van NOW!', (g, m) => m.vars.van.exploded),
        act((g) => { if (g.player.dead) return; g.slowmo(1.0, 0.3); }),
        H.loseCops('Lose the police: stay out of sight for 10 seconds'),
      ],
    },

    // =========================================================== 10
    10: {
      title: 'Kaali\'s Fort', atmo: 'day', target: 600, chapterEnd: 1,
      brief: 'Kaali holds Sonu in his hill fort. Fight up the fort steps with Salim while Kaali fires his old cannon from the top - then finish him.',
      next: 'CHAPTER 2: The gold of Navapur...',
      watch: (g, m, dt) => {
        allyFight(g, m, m.vars.salim, dt);
        const k = m.vars.kaali;
        if (!k || k.dead || !m.vars.boom) return;
        m.vars.canT = (m.vars.canT ?? 3) - dt;
        if (m.vars.canT <= 0) {
          m.vars.canT = 3.4 + Math.random() * 1.2;
          const P = g.player, ax = P.x + (Math.random() - 0.5) * 3 + (P.vx || 0) * 0.8, az = P.z + (Math.random() - 0.5) * 3 + (P.vz || 0) * 0.8;
          const C = m.vars.fort.cannon;
          g.fx.explosion(C.x, C.y + 1.2, C.z - 1.5, 0.35); g.audio.explosion(0.5);
          m.vars.boom.fire(ax, az, 1.25, { y: Math.max(0, P.y - g.world.groundAt(ax, az)) });
          if (!m.vars.canSaid) { m.vars.canSaid = true; g.hud.toast('CANNON! Move out of the red ring!'); }
        }
      },
      build: (g, m) => { m.vars.fort = hillFort(g, m, -112.5, 30); m.vars.boom = blasts(g, m); },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Kaali took Sonu up to his hill fort in Lotus Park.', 'He has men on every terrace and an old cannon on top. I am coming with you.'], 'Chalo, Salim bhai.'],
        prep: [{ t: 'crew', who: 'SALIM', rig: 'm_jacket' }],
        site: 'Kaali\'s hill fort in Lotus Park', siteXZ: [-112.5, 4], heat: 2, stash: ['garage', 'chai'], loot: 'Sonu',
        end: ['RAVI', 'ravi', 'Kaali is finished and Sonu is home. Navapur is ours... almost.'],
      },
      steps: () => [
        act((g, m) => {
          g.player.giveWeapon('smg', 180); g.player.weapon = 'smg';
          m.vars.salim = m.vars.contact && m.vars.contact.follower ? m.vars.contact : g.interact.followers[0] || null;
          const F = m.vars.fort, t1 = F.terraces[0], t2 = F.terraces[1];
          gang(g, m, [[-122, 22], [-103, 22], [-112.5, 18]], { group: 'f1', fixedY: t1.y, anchor: true });
          gang(g, m, [[-119, 34], [-106, 34]], { group: 'f2', fixedY: t2.y, anchor: true, weapon: 'smg' });
        }),
        say([['SALIM', 'Up the steps! Stay out of the red rings - that cannon is real!']]),
        killGroup('f1', 'Climb the first steps and take down Kaali\'s men on the terrace'),
        killGroup('f2', 'Climb higher: take down the men on the second terrace'),
        act((g, m) => {
          const F = m.vars.fort;
          const k = g.spawnOfficer(F.cannon.x - 3, F.cannon.z - 1, PI, null, { gang: true, hostile: true, boss: true, name: 'KAALI', model: 'm_office', weapon: 'smg', health: 650, damage: 1.1, fixedY: F.top, anchor: true });
          m.track(k); m.vars.kaali = k;
        }),
        say([['KAALI', 'Vikram! You climbed all this way to die? FIRE THE CANNON!']]),
        bossFight('kaali', 'Climb to the top and take down KAALI'),
        act((g, m) => { g.slowmo(1.4, 0.25); g.hud.showBig('KAALI IS FINISHED', '#ffc531', 2.5); g.rewards.event('KAALI TAKEN DOWN', 1500, 120); m.vars.boom = null; }),
        say([['SONU', 'Vikram bhaiya! I knew you would come!'], ['SALIM', 'Now let us get out before Rana\'s police come.']]),
      ],
    },
  };
}

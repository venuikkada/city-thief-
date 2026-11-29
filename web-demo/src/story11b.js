// v11.0 CHAPTER 2: CITY OF GOLD (boss Inspector Rana) - missions 11-20.
//  11 Tail the Jeweller   - follow Mehta in a slow auto-rickshaw, keep a good distance
//  12 Parade Jeep         - drive a stolen police jeep IN the Independence Day parade line
//  13 Chai Stall Siege    - defend the stall; kettles (steam) and gas cylinders are traps
//  14 Monsoon Drift       - drift on wet roads; splashing through puddles gives bonus points
//  15 Gold Exchange Getaway - you drive, Ravi shoots back; every crash drops a gold bag
//  16 Flyover Jump        - fly off the unfinished flyover onto a moving truck
//  17 Museum Ghost        - sneak in at night, swap the gold crown before the guard's round
//  18 Bomb on Bus 9       - jump onto the moving bus from your car, defuse the bomb in time
//  19 Power Cut Bank      - cut the power; 90 seconds to crack the vault before backup power
//  20 Rana's Ropeway      - boss fight in the cable cars over the beach; jump between cars
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, pick } from './util.js';
import { part, mergeParts, BOX } from './mesh.js';
import { flyoverRamp, removeRamps, crownCase, ropeway, addMesh, anim, slab } from './props11.js';
import { putOn, boardMoving, holdButton, timed, routeCar, near } from './kit11.js';

const PI = Math.PI;
const KETTLE = mergeParts([part(new THREE.CylinderGeometry(1, 1, 1, 10), 0xb8bcc2, 0, 0.18, 0, 0.16, 0.26, 0.16), part(BOX, 0x8a8d92, 0.2, 0.22, 0, 0.18, 0.04, 0.04), part(BOX, 0x333333, 0, 0.36, 0, 0.12, 0.05, 0.05),
  part(new THREE.CylinderGeometry(1, 1, 1, 8), 0x2b2b2b, 0, -0.08, 0, 0.24, 0.08, 0.24)]);
const PUDDLE = new THREE.CircleGeometry(1, 16).rotateX(-PI / 2);

export function chapter2(H) {
  const { place, act, say, waitFor, goTo, getIn, killGroup, destroy, tail, hold, bossFight, driftChallenge, cutscene, loseCops,
    parkedCar, missionCar, gang, police, allyFight, spawnRavi, AmbientPerson, CharacterRig, GARAGE, GOLD_DOOR, GOLD_CAR } = H;
  const LOSE = 'Lose the police: stay out of sight for 10 seconds';

  return {
    // =========================================================== 11
    11: {
      title: 'Tail the Jeweller', atmo: 'day', target: 540,
      brief: 'Mehta runs the Gold Exchange. Follow his white car in a slow auto-rickshaw to his secret meeting - not too close, not too far.',
      next: 'The gold moves in three days. You need a police jeep...',
      A: {
        meet: ['plaza', 'RAVI', 'ravi', ['Mehta runs the Gold Exchange. Today he meets someone in secret.', 'A shiny car gets noticed. Take an old auto - and pay the parking boy for his car number.'], 'An auto it is.'],
        prep: [{ t: 'bribe', who: 'PARKING BOY', rig: 'm_delivery', price: 300, line: 'White sedan. He leaves at noon. You never met me!' }],
        site: 'Mehta\'s office street', siteXZ: [-25, -6], heat: 1, stash: ['garage'], loot: 'the photos',
        end: ['RAVI', 'ravi', 'Mehta and Rana together? Fifty kilos of gold, bhai. And tomorrow is the parade...'],
      },
      steps: () => [
        act((g, m) => {
          const car = parkedCar(g, m, 'auto', 0x2f9e44, -25, -2.25, PI / 2, 'mine');
          g.placePlayer(-25, -6, PI / 2); g.driving.enter(car); g.camera3p.snapBehind();
          missionCar(g, m, 'sedan', 0xf2f2f2, { mode: 'tail', name: 'mehta', speed: 10, dest: { x: 40, z: -222.75 }, health: 300 }, { node: true, x: GOLD_CAR.x + 4, z: GOLD_CAR.z, hx: 1, hz: 0 });
          m.vars.rana = m.track(new AmbientPerson(g, 44, -218.5, PI, { rig: new CharacterRig('police', { castShadow: g.shadows }), invincible: true }));
          m.vars.rana.calm = true; g.ambient.push(m.vars.rana);
        }),
        say([['RAVI (phone)', 'There - the white sedan is Mehta. Follow him in the auto. If he sees you, it is over.']]),
        tail('mehta', 14, 95, 'Follow Mehta\'s white car in the auto: keep a good distance'),
        cutscene((g, m) => {
          const r = m.vars.rana, c = m.vars.mehta; if (!r || !c) return null;
          return { from: [c.x - 8, 3.2, c.z + 10], at: [r.x, 1.4, r.z], faces: [],
            lines: [['RANA', 'Mehta. Is the gold ready?'], ['MEHTA', 'Fifty kilos, Inspector. It leaves the Marine Palace vault in three days.'], ['RANA', 'And if that thief Vikram comes near it... shoot him.'], ['VIKRAM (whisper)', 'Fifty kilos... Ravi, we are going to be rich.']] };
        }),
      ],
    },

    // =========================================================== 12
    12: {
      title: 'Parade Jeep', atmo: 'day', target: 540,
      brief: 'For the gold job you need a police jeep. Steal one, then hide in plain sight: drive it in the Independence Day parade line - and do not leave the line.',
      next: 'Kaali\'s last men want revenge at the chai stall...',
      build: (g, m) => {
        // flags and a cheering crowd along the parade road (z = -75)
        const parts = [];
        for (let x = 100; x >= -150; x -= 7) for (const z of [-82.5, -67.5]) parts.push(part(BOX, [0xff8c1a, 0xffffff, 0x2f9e44][Math.abs(Math.round(x / 7)) % 3], x, 3.6, z, 0.9, 0.6, 0.03));
        for (let x = 100; x >= -150; x -= 14) for (const z of [-83, -67]) parts.push(part(BOX, 0x6b6e73, x, 1.9, z, 0.08, 3.8, 0.08));
        addMesh(g, m, mergeParts(parts), 0, 0, 0);
      },
      A: {
        meet: ['chai', 'RAVI', 'ravi', ['For the gold van we need a police jeep.', 'Today is the parade: jeeps drive in a line down the downtown road. Steal one - and join the line. Nobody checks a jeep IN the parade.'], 'Jai Hind, Ravi.'],
        prep: [{ t: 'steps', steps: () => [
          act((g, m) => { for (const [x, i] of [[119.8, 0], [109.8, 1], [99.8, 2]]) { const c = g.spawnPoliceCarParked(x, -81.5, PI / 2); c.missionCar = true; m.track(c); if (i === 1) m.vars.pick = c; } }),
          waitFor('Steal a police jeep from the police parking (walk up, tap ENTER)', (g, m) => {
            const c = g.driving.car; if (c && c.isPolice) { m.vars.car = c; return true; }
            const k = m.vars.pick, P = g.player; m.marker(k.x, k.z, 3);
            m.objective(Math.hypot(P.x - k.x, P.z - k.z) < 7 ? 'Get in: walk up to the police jeep and tap ENTER' : 'Steal a police jeep from the police parking (walk up, tap ENTER)');
            return false;
          }),
          act((g) => { g.dispatch.clear(false); }),
        ] }],
        site: 'the parade road downtown', siteXZ: [112, -75], siteCar: true, heat: 0, stash: ['garage', 'warehouse'], loot: 'the police jeep',
        end: ['RAVI', 'ravi', 'A police jeep, straight out of the parade! Ha! But Kaali\'s last boys are coming for Raju\'s stall.'],
      },
      steps: () => {
        let out = 0, inT = 0;
        return [
          act((g, m) => {
            m.vars.parade = [0, 1, 2, 3].map((i) => {
              const c = missionCar(g, m, 'police', 0xffffff, { mode: 'tail', speed: 5.5, dest: { x: -150, z: -77.25 }, destDir: { x: -1, z: 0 }, health: 99999 }, { node: true, x: 96 - i * 14 - (i >= 2 ? 10 : 0), z: -77.25, hx: -1, hz: 0 });
              c.isPolice = false; c.obeySignals = false; c.cruise = 5.5; return c;
            });
            for (let i = 0; i < 16; i++) { const x = 90 - i * 15, z = i % 2 ? -84.5 : -65.5; const p = K.person(g, m, x, z, i % 2 ? 0 : PI, null, { gesture: 'cheer' }); p.calm = true; }
            m.vars.spotted = false;
          }),
          say([['RAVI (phone)', 'There\'s a gap after the second jeep. Slide in and stay in the line - same speed, same lane!']]),
          {
            label: 'Drive in the parade line behind the second jeep - do not leave it', how: 'tail',
            start: (g, m) => { out = 0; inT = 0; m.objective('Drive in the parade line behind the second jeep - do not leave it'); },
            update: (g, m, dt) => {
              const lead = m.vars.parade[1], P = g.player, car = P.inCar ? g.driving.car : null;
              const sx = lead.x - Math.sin(lead.yaw) * 9, sz = lead.z - Math.cos(lead.yaw) * 9;
              m.marker(sx, sz, 4, true);
              const ok = car && car === m.vars.car && dist(car.x, car.z, sx, sz) < 6;
              if (ok) { inT += dt; out = Math.max(0, out - dt); } else if (inT > 0) out += dt;
              if (out > 5 && !m.vars.spotted) { m.vars.spotted = true; g.dispatch.setStars(2, undefined, undefined, true); g.hud.showBig('THEY NOTICED YOU!', '#ff4438', 1.6); }
              g.hud.setProgress(inT <= 0 ? 'Get into the gap behind the second jeep' : ok ? `IN THE PARADE · ${Math.ceil(Math.max(0, 50 - inT))}s` : `BACK IN LINE! ${Math.ceil(Math.max(0, 5 - out))}s`, Math.min(1, inT / 50), ok ? '#7dff8a' : '#ff5a4d');
              return inT >= 50 || (lead.arrived && inT > 8);
            },
            end: (g) => g.hud.hideProgress(),
          },
          act((g, m) => { if (!m.vars.spotted) { g.hud.showBig('JAI HIND!', '#ff9933', 1.8); g.rewards.event('PARADE PERFECT', 600, 30); } }),
          goTo(GARAGE.x, GARAGE.z, 6, 'Peel off and drive the jeep to Ravi\'s garage', { withCar: 'car', carText: 'Get back in the police jeep!' }),
        ];
      },
      clean: (g, m) => !m.vars.spotted,
    },

    // =========================================================== 13
    13: {
      keepCore: true,
      title: 'Chai Stall Siege', atmo: 'day', target: 600,
      brief: 'Kaali\'s leftover gang comes for Raju\'s chai stall. Defend it with Ravi - shoot the boiling kettles for a burst of steam, and the red gas cylinders blow up the attackers.',
      next: 'The monsoon is here...',
      build: (g, m) => {
        for (const [x, z] of [[4, 40], [11, 26], [-4, 30]]) g.cylinders.add(x, z, true);
        m.vars.kettles = [[6.2, 30.5], [9.6, 32], [3.4, 36], [12.4, 38]].map(([x, z]) => {
          const gy = g.world.groundAt(x, z), mesh = addMesh(g, m, KETTLE, x, gy + 0.9, z, Math.random() * 6);
          addMesh(g, m, mergeParts([part(BOX, 0x5a3a20, 0, 0.45, 0, 0.6, 0.9, 0.6)]), x, gy, z);
          const k = { x, y: gy + 1.1, z, radius: 0.45, dead: false, takeDamage() {
            if (k.dead) return; k.dead = true; K.removeHittable(g, k); mesh.visible = false;
            for (let i = 0; i < 26; i++) g.fx.puffs.emit(x + (Math.random() - 0.5), gy + 1.2, z + (Math.random() - 0.5), (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.95, 0.95, 0.95, 1.4, -1);
            g.audio.burst?.(0.3, 4000, 1200, 0.7, 'highpass');
            let n = 0;
            for (const o of g.officers) if (!o.dead && (o.gang || o.forceHostile) && dist(o.x, o.z, x, z) < 4.5) { o.takeDamage(60, true, x, z); o.blindT = 2.5; n++; }
            if (n) g.hud.popup(`STEAM BURN x${n}`, 'combo');
          } };
          K.addHittable(g, k);
          return k;
        });
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Kaali\'s leftover boys want to burn my stall tonight.', 'Use what we have, beta: my kettles are boiling, and those red gas cylinders... careful!'], 'Nobody touches your stall, Raju bhai.'],
        site: 'the chai stall', siteXZ: [6.6, 26], heat: 2, stash: ['garage'], loot: 'the stall cash box',
        end: ['RAVI', 'ravi', 'The stall is safe. And the monsoon is here - Sunny says real drivers drift in the rain.'],
      },
    },

    // =========================================================== 14
    14: {
      title: 'Monsoon Drift', atmo: 'storm', target: 420,
      brief: 'The monsoon is here and the roads are wet. Sunny says real drivers drift in the rain: score 6,000 drift points - splash through the puddles for bonus points.',
      next: 'Ravi needs a getaway driver for the Gold Exchange...',
      build: (g, m) => {
        const mat = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.85 });
        m.vars.puddles = [[-40, -75], [-75, -40], [-75, 0], [-40, 0], [0, -40], [0, -75], [-20, -75], [-75, -20], [-57, 0], [0, -57]].map(([x, z], i) => {
          const r = 2.2 + (i % 3) * 0.5, o = addMesh(g, m, PUDDLE, x, 0.04, z, 0, mat); o.scale.set(r, 1, r * 0.8); o.castShadow = false;
          return { x, z, r, cool: 0 };
        });
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['Monsoon, bhai! Wet roads, perfect for drifting.', 'Puddles on the downtown loop - drift through them and the splash gives bonus points!'], 'Smoke and spray.'],
        site: 'the downtown loop', siteXZ: [-40, -73], siteCar: true, heat: 1, stash: ['promenade', 'chai'], loot: 'nothing',
        end: ['SUNNY', 'm_red', 'Smoke AND spray! The Gold Exchange crew needs a driver like you.'],
      },
      steps: () => [
        act((g, m) => {
          const car = parkedCar(g, m, 'sports', 0xff5d8f, -40, -77.25, PI / 2, 'mine');
          g.placePlayer(-40, -73, PI / 2); g.driving.enter(car); g.camera3p.snapBehind();
          m.vars.splash = 0;
        }),
        say([['SUNNY', 'Hold DRIFT in the corners. Slide THROUGH a puddle for a big splash bonus!']]),
        act((g, m) => {
          anim(m, (dt, gg) => {
            const car = gg.player.inCar ? gg.driving.car : null; if (!car) return;
            for (const p of m.vars.puddles) {
              p.cool -= dt;
              if (p.cool > 0 || dist(car.x, car.z, p.x, p.z) > p.r + 1) continue;
              p.cool = 3;
              for (let k = 0; k < 30; k++) gg.fx.puffs.emit(car.x + (Math.random() - 0.5) * 2, 0.3, car.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 8, 3 + Math.random() * 4, (Math.random() - 0.5) * 8, 0.75, 0.85, 0.95, 0.8, -12);
              gg.audio.burst?.(0.35, 2500, 600, 0.5);
              if (gg.driving.driftPts > 0) { m.stats.drift = (m.stats.drift || 0) + 500; m.vars.splash++; gg.hud.popup('SPLASH DRIFT +500', 'combo'); }
              else gg.hud.popup('SPLASH! (drift through it for +500)', 'bonus');
            }
          });
        }),
        driftChallenge(6000, 100),
        say([['SUNNY', 'What a splash! DRIFT KING of the monsoon!']]),
      ],
      clean: (g, m) => (m.vars.splash || 0) >= 2,
    },

    // =========================================================== 15
    15: {
      title: 'Gold Exchange Getaway', atmo: 'day', target: 600,
      brief: 'Ravi robs the Gold Exchange counter while you wait outside. Then drive: Ravi shoots back at the police - but every crash drops one of your six gold bags.',
      next: 'Sunny\'s package must cross the unfinished flyover...',
      watch: (g, m, dt) => {
        if (!m.vars.chase) return;
        const car = g.player.inCar ? g.driving.car : null;
        if (car) {
          // every crash: a gold bag falls out (it lies on the road - you can go back for it)
          const n = car.crashes || 0;
          if (m.vars.lastCrash == null) m.vars.lastCrash = n;
          if (n > m.vars.lastCrash && m.vars.bags > 0) {
            m.vars.lastCrash = n; m.vars.bags--;
            const bx = car.x - Math.sin(car.yaw) * 4, bz = car.z - Math.cos(car.yaw) * 4;
            m.track(g.pickups.spawn('gold', bx, bz, { auto: true, car: true, onTake: () => { m.vars.bags++; g.hud.popup('GOLD BAG BACK', 'bonus'); } }));
            g.hud.popup(`GOLD BAG DROPPED! ${m.vars.bags} / 6`, 'bad');
          }
          // Ravi leans out of the window and shoots at the closest police car
          m.vars.raviT = (m.vars.raviT ?? 1.5) - dt;
          if (m.vars.raviT <= 0) {
            m.vars.raviT = 1.1 + Math.random() * 0.6;
            const pc = g.policeCars.filter((c) => !c.wrecked && !c.exploded && c !== car && dist(c.x, c.z, car.x, car.z) < 32).sort((a, b) => dist(a.x, a.z, car.x, car.z) - dist(b.x, b.z, car.x, car.z))[0];
            if (pc) {
              const from = new THREE.Vector3(car.x, 1.6, car.z), to = new THREE.Vector3(pc.x, 1, pc.z);
              g.fx.muzzle(from); g.fx.tracer(from, to, 0.7); g.audio.gunshot('pistol', 0.55);
              if (Math.random() < 0.55) pc.takeDamage(18, true);
            }
          }
        }
        g.hud.setRace(`GOLD ${m.vars.bags} / 6`, 'Crashes drop gold bags!');
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Today Sonu and I hit the Gold Exchange counter. Six bags of gold.', 'You drive. I shoot back. And please - do NOT crash, the bags fly out!'], 'Smooth and fast.'],
        site: 'the Gold Exchange', siteXZ: [-30, -6], heat: 0, stash: ['hideout', 'press'], loot: 'the gold bags',
        end: ['SALIM', 'm_jacket', 'Gold counter money, very nice. Sunny has a delivery job - over the unfinished flyover.'],
      },
      steps: () => [
        act((g, m) => {
          const car = parkedCar(g, m, 'sports', 0x101010, -30, -2.25, PI / 2, 'car');
          g.placePlayer(-30, -6, PI / 2); g.driving.enter(car); g.camera3p.snapBehind();
        }),
        say([['RAVI', 'Park right outside the Gold Exchange. Engine running. Two minutes, bhai.']]),
        goTo(GOLD_CAR.x, GOLD_CAR.z, 5, 'Stop outside the Gold Exchange (yellow marker)', { withCar: 'car', carText: 'Get back in the car!' }),
        act((g, m) => {
          const c = m.vars.car;
          for (const [id, dx] of [['ravi', -0.6], ['m_tee', 0.6]]) {
            const p = new AmbientPerson(g, c.x + dx, c.z - 2.4, PI, { rig: new CharacterRig(id, { castShadow: g.shadows }), invincible: true });
            p.calm = true; p.walkTo = { x: GOLD_DOOR.x + dx, z: GOLD_DOOR.z }; g.ambient.push(p); m.track(p);
            (m.vars.crew = m.vars.crew || []).push(p);
          }
        }),
        hold(GOLD_CAR.x, GOLD_CAR.z, 7, 20, 'Wait in the car for Ravi - do NOT drive away', {
          car: true, label: 'RAVI INSIDE', failOnLeave: 'You left Ravi behind!', outText: 'GO BACK!',
          tick: (g, m, t) => {
            if (t > 3 && !m.vars.hidden) { m.vars.hidden = true; for (const p of m.vars.crew) p.mesh.visible = false; }
            if (t > 9 && !m.vars.alarm) { m.vars.alarm = true; g.hud.toast('ALARM! The police are coming!'); g.dispatch.setStars(2, undefined, undefined, true); }
            if (t > 16 && !m.vars.out) { m.vars.out = true; for (const p of m.vars.crew) { p.mesh.visible = true; p.walkTo = { x: m.vars.car.x, z: m.vars.car.z - 1 }; } }
          },
        }),
        act((g, m) => { for (const p of m.vars.crew) p.remove(); g.dispatch.setStars(4, undefined, undefined, true); g.hud.showBig('GO GO GO!', '#ffc531', 1.6); m.vars.bags = 6; m.vars.chase = true; m.vars.lastCrash = null; }),
        say([['RAVI', 'Six bags! DRIVE! I will keep the police busy - you just do not crash!']]),
        loseCops(LOSE),
        act((g, m) => { m.vars.chase = false; g.hud.setRace(null); g.rewards.event(`GOLD KEPT ${m.vars.bags}/6`, m.vars.bags * 150, m.vars.bags * 5); }),
      ],
      clean: (g, m) => m.vars.bags >= 6,
    },

    // =========================================================== 16
    16: {
      title: 'Flyover Jump', atmo: 'day', target: 480,
      unbuild: (g, m) => { removeRamps(g, m); g.driving.carry = null; },
      brief: 'Sunny\'s package must reach the docks, and the police are on you. The north flyover is not finished - drive off the end and land on the moving truck below.',
      next: 'Rana hides his gold crown in the old museum...',
      build: (g, m) => {
        flyoverRamp(g, m, -140, 75, 1, 0, 50, 7, 8.5);
        addMesh(g, m, mergeParts([part(BOX, 0xffc531, 0, 0.6, 0, 0.3, 1.2, 9), part(BOX, 0x1d1e22, 0, 0.6, 0, 0.32, 0.25, 9)]), -146, 0, 75);   // ROAD CLOSED barrier look
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['This package must reach the docks today. Police everywhere.', 'The north flyover is not finished - it ends in the air. A truck drives under it. You see where this goes, na?'], 'Pagal plan. I love it.'],
        site: 'the start of the unfinished flyover', siteXZ: [-150, 75], siteCar: true, heat: 0, stash: ['docks', 'promenade'], loot: 'the package',
        end: ['SUNNY', 'm_red', 'You landed ON the truck?! Bhai, they will make a film about you. Next: Rana\'s crown in the museum.'],
      },
      steps: () => {
        let phase = 0, t = 0;
        return [
          act((g, m) => {
            const car = parkedCar(g, m, 'sports', 0x2ec4b6, -168, 77.25, PI / 2, 'car');
            g.placePlayer(-168, 73, PI / 2); g.driving.enter(car); g.camera3p.snapBehind();
            g.dispatch.setStars(2, undefined, undefined, true);
            const tr = missionCar(g, m, 'truck', 0xc0392b, { mode: 'tail', name: 'truck', speed: 9, dest: { x: 140, z: 77.25 }, destDir: { x: 1, z: 0 }, health: 99999 }, { node: true, x: -95, z: 77.25, hx: 1, hz: 0 });
            tr.obeySignals = false; tr.hold = true;
          }),
          say([['SUNNY (phone)', 'Full speed up the flyover! The red truck goes under the end - land ON it!']]),
          {
            label: 'Drive up the unfinished flyover at full speed and land on the red truck', how: 'jump',
            start: (g, m) => { phase = 0; t = 0; m.objective('Drive up the unfinished flyover at full speed and land on the red truck'); },
            update: (g, m, dt) => {
              const car = g.player.inCar ? g.driving.car : null, tr = m.vars.truck;
              if (!car) { m.objective('Get back in the car (walk up, tap ENTER)'); return false; }
              m.marker(-140, 75, 5);
              // the truck starts rolling when he is on the ramp
              if (tr.hold && car.x > -142 && Math.abs(car.z - 75) < 5) { tr.hold = false; }
              const D = g.driving;
              if (D.air && car.x > -95 && !D.carry) {
                const top = (tr.y || 0) + 3.4, d = dist(car.x, car.z, tr.x, tr.z);
                if (d < 6.5 && car.y < top + 2.5 && D.vy < 0) {
                  D.carry = { obj: tr, back: -1, top, t: 3.2 };
                  D.air = false; g.slowmo(1.2, 0.3); g.hud.showBig('PERFECT LANDING!', '#ffc531', 1.8); g.rewards.event('FLYOVER JUMP', 1200, 60);
                  g.dispatch.clear(true);
                  return true;
                }
              }
              // missed: back to the start, the truck goes back too
              if (!D.air && !D.carry && car.x > -85 && car.y < 1 && !tr.hold) {
                t += dt;
                if (t > 1.5) {
                  t = 0; g.hud.toast('Missed the truck! Drive back to the flyover - it comes round again');
                  tr.placeAt(-95, 77.25, 1, 0); tr.hold = true; tr.routeTo(tr.destNode());
                  m.vars.misses = (m.vars.misses || 0) + 1;
                }
              }
              return false;
            },
          },
          waitFor('Ride the truck... then drive off the back of it', (g) => !g.driving.carry),
          goTo(150, -222.75, 8, 'Deliver Sunny\'s package to the docks', { car: true }),
        ];
      },
      clean: (g, m) => !(m.vars.misses > 0),
    },

    // =========================================================== 17
    17: {
      title: 'Museum Ghost', atmo: 'night', target: 540,
      brief: 'Rana keeps a gold crown in the old museum - his proof against you. Sneak in at night and swap it for a fake before the guard\'s round reaches the case.',
      next: 'Rana planted a bomb on Bus 9 to blame you!',
      onAlert: (g, m) => { if (!m.vars.detected) { m.vars.detected = true; g.hud.showBig('YOU WERE SEEN!', '#ff4438', 2); m.music = 3; } },
      build: (g, m) => { m.vars.glass = crownCase(g, m, -40.5, 35.6); },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Rana keeps a gold crown in the old museum behind the warehouse - he says you stole it.', 'Swap it for this fake. The guard checks the case every round - be quick and be a ghost.'], 'In and out like a ghost.'],
        site: 'the museum yard behind the warehouse', siteXZ: [-47.67, 6.2], heat: 1, stash: ['garage'], loot: 'the gold crown',
        end: ['RAVI', 'ravi', 'The real crown! Now Rana cannot frame you. But wait - the news says a bomb is on Bus 9!'],
      },
      steps: () => [
        act((g, m) => {
          const routes = [[[-49, 27], [-27, 27]], [[-49.5, 31], [-49.5, 22]], [[-25, 22], [-25, 31]], [[-47, 34], [-29, 34]]];
          for (const r of routes) m.track(g.spawnOfficer(r[0][0], r[0][1], 0, null, { gang: true, model: 'police', weapon: 'smg', patrol: r, group: 'guards' }));
          g.player.crouching = true; m.vars.round = 70;
        }),
        say([['SALIM (phone)', 'Stay low (CROUCH). The guards see in front of them - the cone on your map. The crown case is by the shed door.']]),
        {
          label: 'Sneak to the crown case by the shed door and swap the crown (stay unseen)', how: 'stealth',
          start: (g, m) => { m.objective('Sneak to the crown case by the shed door and swap the crown (stay unseen)'); m.vars.swapT = 0; },
          update: (g, m, dt) => {
            m.vars.round -= dt;
            const P = g.player, d = dist(P.x, P.z, -40.5, 35.6);
            m.marker(-40.5, 35.6, 1.6);
            if (m.vars.round <= 0 && !m.vars.roundHit) { m.vars.roundHit = true; g.hud.showBig('THE GUARD\'S ROUND!', '#ff4438', 1.6); for (const o of g.officers) if (o.group === 'guards' && o.alert) o.alert(); }
            if (d < 1.6 && !P.inCar) {
              m.vars.swapT += dt;
              g.hud.setProgress(`SWAPPING THE CROWN... ${Math.ceil(Math.max(0, 3 - m.vars.swapT))}s`, m.vars.swapT / 3, '#ffc531');
              if (m.vars.swapT >= 3) { g.hud.hideProgress(); return true; }
            } else { m.vars.swapT = 0; g.hud.setProgress(m.vars.round > 0 ? `GUARD'S ROUND IN ${Math.ceil(m.vars.round)}s` : 'THEY KNOW YOU ARE HERE!', Math.max(0, m.vars.round / 70), m.vars.round > 15 ? '#7dff8a' : '#ff5a4d'); }
            return false;
          },
          end: (g) => g.hud.hideProgress(),
        },
        act((g, m) => { g.rewards.event('CROWN SWAPPED', 600, 30); g.hud.showBig('SWAPPED!', '#ffc531', 1.3); }),
        goTo(-47.67, 4, 4, 'Get out the way you came in (south gate)'),
      ],
      clean: (g, m) => !m.vars.detected,
    },

    // =========================================================== 18
    18: {
      title: 'Bomb on Bus 9', atmo: 'day', target: 540,
      unbuild: (g, m) => { g.player.plat = null; },
      brief: 'Rana planted a bomb on Bus 9 to blame you. Drive right next to the moving bus, jump onto its roof and defuse the bomb before the timer ends.',
      next: 'Tonight: the Marine Palace vault...',
      A: {
        meet: ['chai', 'RAVI', 'ravi', ['Rana planted a bomb on Bus 9 - and told the news it was you!', 'The bus cannot stop or it blows. Catch it, get on it, cut the wires.'], 'No time to waste.'],
        site: 'Bus 9\'s route downtown', siteXZ: [6.4, 11], siteCar: true, heat: 0, stash: ['warehouse', 'garage'], loot: 'the bomb parts',
        end: ['RAVI', 'ravi', 'Every passenger is safe - and the news calls you a hero. Tonight: the Marine Palace vault.'],
      },
      steps: () => [
        act((g, m) => {
          const P = g.player;
          const car = parkedCar(g, m, 'sports', 0xef476f, P.x + 3, P.z, 0, 'car');
          const bus = missionCar(g, m, 'bus', 0xd9302f, { mode: 'tail', name: 'bus', speed: 10, dest: { x: 75, z: 0 }, health: 99999 }, { node: true, x: 37, z: -2.25, hx: 1, hz: 0 });
          routeCar(g, m, bus, [[75, 0], [75, -75], [0, -75], [0, 0], [75, 0], [75, -75], [0, -75], [0, 0]], { speed: 10, loop: true });
          // a small platform on the bus roof (moves with the bus)
          m.vars.busTop = g.platforms.add({ x: bus.x, z: bus.z, w: 2.6, d: 2.6, top: 3.25, thick: 0.3, solid: false, tag: 'bus', move: () => ({ x: bus.x, z: bus.z, top: (bus.y || 0) + 3.25 }) });
          m.timer(150);
        }),
        say([['RAVI (phone)', 'Bus 9 is going round downtown. Drive right next to it and JUMP ON!']]),
        getIn('car', 'Get in the pink car (walk up, tap ENTER)'),
        boardMoving({ text: 'Drive right next to Bus 9 and tap JUMP ON', button: 'JUMP ON', reach: 5.5, matchSpeed: 7, big: 'ON THE BUS!',
          target: (m) => { const b = m.vars.bus; return b ? { x: b.x, z: b.z, y: (b.y || 0) + 3.25, yaw: b.yaw, speed: b.speed } : null; } }),
        holdButton({ at: (m) => [m.vars.bus.x, m.vars.bus.z], r: 3.5, sec: 9, button: 'DEFUSE', icon: '&#9986;', doing: 'CUTTING THE WIRES', text: 'Defuse the bomb on the bus roof: hold DEFUSE', how: 'plant' }),
        act((g, m) => { m.timeLeft = null; const b = m.vars.bus; b.routeStop = true; b.hold = true; b.cruise = 0; g.hud.showBig('BOMB DEFUSED!', '#4dff66', 1.8); g.rewards.event('BUS SAVED', 1200, 60); }),
        waitFor('Jump off the bus roof', (g) => g.player.y < 1.5),
      ],
    },

    // =========================================================== 19
    19: {
      title: 'Power Cut Bank', atmo: 'night', target: 660,
      brief: 'The Marine Palace vault. Cut the area\'s power at three junction boxes - then you have 90 seconds in the dark to crack the vault before the backup power comes on. Grab the gold and run for the boat.',
      next: 'Rana is running to the ropeway!',
      watch: (g, m, dt) => {
        if (m.vars.waves && !m.vars.wavesDone) {
          m.vars.waveT = (m.vars.waveT ?? 5) - dt;
          if (m.vars.waveT <= 0) { m.vars.waveT = 10; police(g, m, [[27.33, -206], [47.67, -206]], { swat: true, group: 'swat', flashlight: true }); }
        }
        if (m.vars.dark != null && !m.vars.cracked) {
          m.vars.dark -= dt;
          if (m.vars.dark <= 0) { g.atmo.set('night'); m.fail('The backup power came on - the vault locked'); }
        }
      },
      A: {
        meet: ['warehouse', 'RAVI', 'ravi', ['The Marine Palace vault. Fifty kilos of gold.', 'Cut the power at the three junction boxes near the palace. Then we have ninety seconds before the backup power.'], 'Lights out. Let\'s get rich.'],
        sp: ['power', { who: 'RAVI', line: 'The palace runs on three junction boxes. Cut all three - hold each one a few seconds.' }],
        site: 'the Marine Palace', siteXZ: [60, -144], heat: 0, stash: ['docks', 'press'], loot: 'the gold',
        end: ['RAVI', 'ravi', 'Fifty kilos, bhai! But Rana is running - to the ropeway over the beach!'],
      },
      steps: () => [
        act((g, m) => {
          const c = g.spawnPoliceCarParked(60, -147.75, -PI / 2); c.missionCar = true; m.track(c); m.vars.car = c;
          g.placePlayer(60, -144, -PI / 2); g.driving.enter(c); g.camera3p.snapBehind();
          g.player.giveWeapon('smg', 150);
          m.vars.boat = m.track(g.world.makeBoat(75, -256, 0xffffff));
        }),
        say([['RAVI (phone)', 'Drive the police SUV to the palace. Nobody stops a police car.']]),
        goTo(47.67, -222.75, 7, 'Drive to the Marine Palace on the seafront', { withCar: 'car', carText: 'Get back in the police SUV' }),
        goTo(37.5, -198, 3, 'Walk through the lane to the vault door in the hotel courtyard', { foot: true }),
        act((g, m) => {
          g.atmo.set('blackout'); m.vars.dark = 90; g.dispatch.setStars(3, undefined, undefined, true); m.holdStars = true; m.vars.waves = true;
          g.hud.showBig('LIGHTS OUT - 90 SECONDS!', '#ffc531', 1.8);
        }),
        hold(37.5, -198, 3.5, 30, 'Crack the vault in the dark before the backup power (stay at the door)', { label: 'CRACKING THE VAULT', tick: (g, m) => g.hud.setRace(`BACKUP POWER IN ${Math.ceil(Math.max(0, m.vars.dark))}s`, 'Crack it in the dark!') }),
        act((g, m) => { m.vars.cracked = true; m.vars.wavesDone = true; g.hud.setRace(null); g.atmo.set('night'); m.vars.gold = m.track(g.pickups.spawn('gold', 37.5, -199.5, { auto: true, car: false })); }),
        waitFor('Grab the gold from the vault', (g, m) => { m.marker(37.5, -199.5, 1.5, true); return m.vars.gold.taken; }),
        act((g, m) => { m.marker(null); g.player.carrying = true; m.holdStars = false; g.dispatch.setStars(4); g.rewards.event('50 KG GOLD!', 2000, 80); }),
        goTo(75, -247.5, 5, 'Run to the boat on the beach (down the steps in the sea wall)', {}),
        act((g) => { g.player.carrying = false; g.dispatch.clear(false); g.hud.showBig('AWAY BY SEA!', '#4dff66', 1.6); }),
      ],
    },

    // =========================================================== 20
    20: {
      title: 'Rana\'s Ropeway', atmo: 'day', target: 660, chapterEnd: 2,
      brief: 'Rana runs for the beach ropeway with his last men. Fight cable car to cable car high over the sand - jump across when two cars pass - and finish him in his own car.',
      next: 'Navapur never sleeps. CHAPTER 3: NAVAPUR NIGHTS is open!',
      build: (g, m) => { m.vars.rope = ropeway(g, m, { x0: -70, x1: 70, z: -256, y: 14, speed: 0.02 }); },
      // fell off a cable car (any time in the job): back in the last car he stood in
      watch: (g, m) => {
        const P = g.player, R = m.vars.rope, h = m.vars.home;
        if (!R || !h || !m.vars.rana || m.vars.rana.dead || P.inCar) return;
        if (P.y < R.top - 3 && P.grounded) { putOn(g, h.p.x, h.p.z, h.p.top + 0.1); P.health = Math.max(15, P.health - 10); g.hud.toast('You fell! Back in your cable car'); }
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Rana is running to the beach ropeway with his last men.', 'Up there, every car is a fortress. Jump car to car - Imran\'s rifle cannot help you.'], 'Today it ends.'],
        site: 'the ropeway station on the beach', siteXZ: [-70, -244], heat: 2, stash: ['promenade', 'garage'], loot: 'Rana\'s badge',
        end: ['RAVI', 'ravi', 'Rana is finished. Navapur is free... for now.'],
      },
      steps: () => {
        let jumpCool = 0;
        const cabinOf = (g, m) => m.vars.rope.cars.find((c) => g.player.plat === c.p);
        return [
          act((g, m) => {
            g.player.giveWeapon('smg', 200); g.player.weapon = 'smg';
            const R = m.vars.rope, [A, B, C, D] = R.cars;
            putOn(g, A.p.x, A.p.z, A.p.top + 0.1, PI / 2);
            m.vars.home = A;
            const man = (cab, name, boss) => {
              const o = g.spawnOfficer(cab.p.x, cab.p.z, PI / 2, null, boss
                ? { gang: true, hostile: true, boss: true, name: 'INSPECTOR RANA', model: 'police', weapon: 'rifle', health: 700, damage: 1.1, fixedY: cab.p.top, anchor: true }
                : { gang: true, hostile: true, model: 'police', weapon: 'pistol', group: name, fixedY: cab.p.top, anchor: true });
              m.track(o); cab.p.riders.push(o); return o;
            };
            man(B, 'cabB'); man(C, 'cabC');
            const r = man(D, null, true); m.vars.rana = r;
            m.vars.cabBN = 1; m.vars.cabCN = 1;
            const hit = r.takeDamage.bind(r);
            r.takeDamage = (n, ...a) => { const P = g.player; if (dist(P.x, P.z, r.x, r.z) > 5) { if (!m.vars.glassSaid) { m.vars.glassSaid = true; g.hud.toast('BULLETPROOF GLASS! Jump into Rana\'s car to reach him'); } return; } hit(n, ...a); };
            g.setSpecial({ label: 'JUMP ACROSS', icon: '&#8644;', onPress: (gg) => {
              if (jumpCool > 0) return;
              const P = gg.player, here = cabinOf(gg, m);
              const next = m.vars.rope.cars.filter((c) => c !== here).map((c) => ({ c, d: dist(P.x, P.z, c.p.x, c.p.z) })).sort((a, b) => a.d - b.d)[0];
              if (!next || next.d > 5.2) { gg.hud.popup('WAIT FOR A CAR TO PASS', 'bad'); return; }
              jumpCool = 0.8; putOn(gg, next.c.p.x, next.c.p.z, next.c.p.top + 0.1); m.vars.home = next.c;
              gg.slowmo(0.5, 0.4); gg.hud.popup('JUMPED ACROSS!', 'combo');
            } });
          }),
          say([['RANA (radio)', 'Vikram! Come and get me, if you can fly!'], ['VIKRAM', 'Car to car... when they pass, I jump.']]),
          {
            label: 'Fight car to car: take down Rana\'s men, jump across when two cars pass', how: 'jumpacross',
            start: (g, m) => m.objective('Fight car to car: take down Rana\'s men, jump across when two cars pass'),
            update: (g, m, dt) => {
              jumpCool -= dt;
              const P = g.player;
              if (P.y < m.vars.rope.top - 3) { const h = m.vars.home; putOn(g, h.p.x, h.p.z, h.p.top + 0.1); P.health = Math.max(15, P.health - 10); g.hud.toast('You fell! Back in your cable car'); }
              const here = cabinOf(g, m); if (here) m.vars.home = here;
              const near2 = m.vars.rope.cars.some((c) => c !== here && dist(P.x, P.z, c.p.x, c.p.z) < 5.2);
              document.getElementById('btn-special').classList.toggle('pulse', near2);
              const left = g.officers.filter((o) => (o.group === 'cabB' || o.group === 'cabC') && !o.dead).length;
              m.objective(left ? `Take down Rana's men in the other cars (${left} left) - JUMP ACROSS when a car passes` : 'Now jump into Rana\'s cable car');
              return left === 0;
            },
          },
          bossFight('rana', 'Jump into Rana\'s cable car and take down INSPECTOR RANA'),
          act((g, m) => { g.setSpecial(null); g.slowmo(1.6, 0.25); g.hud.showBig('NAVAPUR IS FREE', '#ffc531', 3); g.rewards.event('RANA DEFEATED', 3000, 200); }),
          act((g, m) => { const P = g.player; putOn(g, -66, -244, g.world.groundAt(-66, -244) + 0.1); }),
          say([['RAVI (phone)', 'You did it, Vikram! Rana is finished!']], true),
        ];
      },
    },
  };
}

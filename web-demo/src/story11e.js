// v11.0 CHAPTER 6: FAST AND DESI (boss Collector Kapoor) - missions 47-56.
//  47 Strange Shopping List - steal a tractor, an old white government car and a camel cart; deliver them undamaged
//  48 Line 7 Hijack       - goons board your bus: swerve and brake so the passengers can throw them out
//  49 Golden Hour         - ambulance: every pothole hurts the patient; stop and SHOCK him when he crashes
//  50 Runway Drag         - drag race against Kapoor's small plane taking off from the beach airstrip
//  51 Highway Truck Jack  - drive next to the moving truck, jump into its back, take the wheel
//  52 Gridlock            - the city is jammed: footpaths, through the mall, off the promenade, along the beach
//  53 Tractor Derby       - tractor demolition derby at the village jatra
//  54 Lights Out Racing (kept) - headlights only
//  55 Landslide Convoy    - escort the food trucks; boulders crash down on the road - clear them
//  56 Scrapyard Showdown  - boss: dodge the magnet crane, lure Kapoor into the car crusher
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, angleDiff } from './util.js';
import { part, mergeParts, BOX, vertexColorMaterial } from './mesh.js';
import { addMesh, anim, smashables, vegCart } from './props11.js';
import { putOn, routeCar, holdButton, boardMoving, checkpoints, near } from './kit11.js';

const PI = Math.PI;
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const ROCK = new THREE.DodecahedronGeometry(1, 0);
const LOSE = 'Lose the police: stay out of sight for 10 seconds';
const KY = { x: 205, z: 58 };          // Kapoor Motors yard (Coconut Park, north-east)
const HOSP = { x: 112.5, z: 2.25 };    // City Hospital gate
const DOCKS = { x: 150, z: -225 };

// ---------- small props for this chapter ----------
function banner(g, m, x, z, yaw, w, color) {
  const gy = g.world.groundAt(x, z);
  return addMesh(g, m, mergeParts([part(BOX, 0x5a5d62, -w / 2, 2.2, 0, 0.18, 4.4, 0.18), part(BOX, 0x5a5d62, w / 2, 2.2, 0, 0.18, 4.4, 0.18),
    part(BOX, color, 0, 3.9, 0, w, 0.9, 0.08), part(BOX, 0xffffff, 0, 3.9, -0.05, w * 0.7, 0.2, 0.02)]), x, gy, z, yaw);
}
// Kapoor's small plane (built facing +z). Returns { G, prop }.
function plane(g, m) {
  const G = new THREE.Group();
  const body = new THREE.Mesh(mergeParts([
    part(BOX, 0xf4f4f4, 0, 1.3, 0, 1.25, 1.25, 6.4), part(BOX, 0x1f6fb2, 0, 1.3, 0, 1.27, 0.25, 6.42),
    part(BOX, 0xf4f4f4, 0, 1.25, 3.5, 1.0, 1.0, 0.8), part(BOX, 0x1d2b3a, 0, 1.75, 2.2, 1.05, 0.45, 1.3),   // nose, cockpit glass
    part(BOX, 0xf4f4f4, 0, 1.9, 0.6, 11, 0.14, 1.6), part(BOX, 0xd9302f, 5.3, 1.9, 0.6, 0.5, 0.15, 1.62), part(BOX, 0xd9302f, -5.3, 1.9, 0.6, 0.5, 0.15, 1.62),
    part(BOX, 0xf4f4f4, 0, 1.45, -3.3, 3.6, 0.1, 0.9), part(BOX, 0x1f6fb2, 0, 2.2, -3.3, 0.12, 1.5, 1.0),       // tail
    part(BOX, 0x1d1e22, 0, 0.35, 2.4, 0.12, 0.7, 0.12), part(BOX, 0x1d1e22, 0.9, 0.35, 0.2, 0.12, 0.7, 0.12), part(BOX, 0x1d1e22, -0.9, 0.35, 0.2, 0.12, 0.7, 0.12),
    part(CYL, 0x111111, 0, 0.25, 2.4, 0.25, 0.14, 0.25, 0, 0, PI / 2), part(CYL, 0x111111, 0.9, 0.25, 0.2, 0.25, 0.14, 0.25, 0, 0, PI / 2), part(CYL, 0x111111, -0.9, 0.25, 0.2, 0.25, 0.14, 0.25, 0, 0, PI / 2),
  ]), vertexColorMaterial);
  G.add(body);
  const prop = new THREE.Mesh(mergeParts([part(BOX, 0x222222, 0, 0, 0, 2.4, 0.18, 0.06), part(BOX, 0x222222, 0, 0, 0, 0.18, 2.4, 0.06)]), vertexColorMaterial);
  prop.position.set(0, 1.25, 3.95); G.add(prop);
  g.scene.add(G); m.track(G);
  return { G, prop };
}
// A pothole: a dark broken patch on the road.
function potholes(g, m, list) {
  const parts = [];
  for (const [x, z] of list) {
    const y = g.world.groundAt(x, z) + 0.03;
    parts.push(part(CYL, 0x1a1a1a, x, y, z, 0.95, 0.02, 0.75), part(CYL, 0x2b2b2b, x + 0.2, y + 0.005, z - 0.1, 0.6, 0.02, 0.45), part(BOX, 0x5a5a5a, x - 0.6, y + 0.02, z + 0.5, 0.25, 0.04, 0.2));
  }
  const mesh = new THREE.Mesh(mergeParts(parts), vertexColorMaterial);
  g.scene.add(mesh); m.track(mesh);
  return list.map(([x, z]) => ({ x, z, t: -9 }));
}
// A shed on the beach that police cannot see into (uses the same "cannot see" rule as the Holi colour clouds).
function hideShed(g, m, x, z, w, d) {
  const gy = g.world.groundAt(x, z);
  addMesh(g, m, mergeParts([part(BOX, 0x8a6a4a, -w / 2, 2, 0, 0.2, 4, d), part(BOX, 0x8a6a4a, w / 2, 2, 0, 0.2, 4, d), part(BOX, 0x6b4a2a, 0, 4.1, 0, w + 0.6, 0.2, d + 0.6),
    part(BOX, 0x8a6a4a, 0, 2, -d / 2, w, 4, 0.2), part(BOX, 0xd9302f, 0, 3.6, d / 2 + 0.05, w * 0.6, 0.5, 0.05)]), x, gy, z);
  const inside = (tx, tz) => Math.abs(tx - x) < w / 2 && Math.abs(tz - z) < d / 2;
  g.world.colorBlock = (ex, ez, tx, tz) => inside(tx, tz);
  g.world.colorInside = (tx, tz) => inside(tx, tz);
  return inside;
}
// Mission 50: no city traffic on the drag strip (Marine Drive between the start and the flags).
function clearStrip(g) {
  for (const c of [...g.cars]) if (!c.missionCar && !c.isPolice && !c.playerControlled && Math.abs(c.z + 225) < 7 && c.x > -115 && c.x < 225) g.removeCar(c);
}
function stackOfWrecks(seed) {
  const cols = [0x7a1f2b, 0x22468f, 0x6b6e73, 0x2e5e45, 0xb36b1e, 0x3d4a5c, 0x9e1b1b];
  const parts = [];
  const n = 2 + (seed % 3);
  for (let i = 0; i < n; i++) parts.push(part(BOX, cols[(seed + i) % cols.length], ((seed * 7 + i * 3) % 5 - 2) * 0.08, 0.45 + i * 0.85, 0, 4.0, 0.8, 1.8, 0, ((seed + i) % 4 - 1.5) * 0.12, 0));
  return mergeParts(parts);
}

export function chapter6(H) {
  const { act, say, waitFor, goTo, getIn, killGroup, hold, countdown, bossFight, loseCops, parkedCar, missionCar, gang } = H;

  // Park a delivered vehicle in Kapoor's yard (it stays there, no one drives it away).
  const parkIt = (name, pay, what) => act((g, m) => {
    const c = m.vars[name];
    if (g.driving.car === c) g.driving.exit(true);
    c.parked = true; c.hold = true;
    m.vars.minHp = Math.min(m.vars.minHp ?? 100, c.health);
    g.rewards.addCash(pay, `${what} DELIVERED`, 'bonus');
    g.hud.showBig(`${what} DELIVERED`, '#4dff66', 1.4);
  });

  return {
    // =========================================================== 47
    47: {
      title: 'Strange Shopping List', atmo: 'day', target: 720,
      brief: 'Collector Kapoor "collects" vehicles - and his new list is strange: a red tractor, an old white government car with a red beacon, and a camel cart. Steal each one and deliver it to Kapoor\'s yard in Coconut Park without a scratch.',
      next: 'Kapoor\'s cash rides on the Line 7 bus...',
      build: (g, m) => {
        banner(g, m, KY.x, KY.z - 8, 0, 9, 0xc9a13b);
        for (const [x, z] of [[KY.x - 6, KY.z + 6], [KY.x + 6, KY.z + 6]]) { const c = g.spawnParkedCar('sports', 0xf2c21b, x, z, PI); c.missionCar = true; m.track(c); }
        addMesh(g, m, mergeParts([part(BOX, 0xe0c060, 0, 0.6, 0, 2.2, 1.2, 1.2), part(BOX, 0xd8b850, 1.4, 0.45, 0.6, 1.2, 0.9, 1.0)]), -133, g.world.groundAt(-133, 62), 62);   // hay beside the tractor
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Collector Kapoor sent a shopping list. Very strange list, bhai.', 'A tractor, an old white government car and a camel cart. Not one scratch - he checks everything.'], 'A camel cart? Okay...'],
        noSite: true, siteXZ: [KY.x, KY.z], heat: 1, stash: ['garage'], loot: 'Kapoor\'s payment',
        end: ['RAVI', 'ravi', 'A camel cart in Kapoor\'s showroom, ha! Now his cash rides on the Line 7 bus...'],
      },
      steps: () => [
        act((g, m) => {
          parkedCar(g, m, 'tractor', 0xc0392b, -136, 58, PI / 2, 'tractor');
          parkedCar(g, m, 'govcar', 0xf4f4f4, -56, 6.4, PI / 2, 'gov');
          parkedCar(g, m, 'camelcart', 0x2e6fb0, -60, 162, PI, 'camel');
          m.vars.minHp = 100;
        }),
        getIn('tractor', 'Steal the red tractor in Lotus Park (walk up, tap ENTER)'),
        K.deliver('tractor', KY.x, KY.z, 7, 'Drive the tractor to Kapoor\'s yard in Coconut Park', { minHealth: 70, carText: 'Get back on the tractor (walk up, tap ENTER)' }),
        parkIt('tractor', 700, 'TRACTOR'),
        getIn('gov', 'Steal the old white government car outside the tehsil office (west of the bank road)'),
        K.deliver('gov', KY.x, KY.z, 7, 'Drive the government car to Kapoor\'s yard', { minHealth: 70, carText: 'Get back in the government car (walk up, tap ENTER)' }),
        parkIt('gov', 800, 'GOVERNMENT CAR'),
        act((g) => g.say([['RAVI (phone)', 'Last one: the camel cart at the mela ground. Go slow - a camel does not hurry, bhai!']])),
        getIn('camel', 'Take the camel cart at the mela ground (walk up, tap ENTER)'),
        K.deliver('camel', KY.x, KY.z, 7, 'Ride the camel cart to Kapoor\'s yard - gently!', { minHealth: 70, carText: 'Get back on the camel cart (walk up, tap ENTER)' }),
        parkIt('camel', 900, 'CAMEL CART'),
        say([['KAPOOR', 'A tractor, a lal-batti car and a camel. Ha! You have taste, Vikram.']]),
      ],
      clean: (g, m) => (m.vars.minHp ?? 0) >= 85,
    },

    // =========================================================== 48
    48: {
      title: 'Line 7 Hijack', atmo: 'day', target: 600,
      brief: 'Drive the Line 7 bus to swap Kapoor\'s money box. At the second stop his goons get on - swerve and brake hard so the passengers can throw them out of the door, then take the bus to the last stop at the docks.',
      next: 'A crash on the seafront. Someone needs a hospital NOW.',
      A: {
        meet: ['busDepot', 'CONDUCTOR', 'm_sweater', ['Kapoor moves his cash in the Line 7 money box.', 'The real driver is... sick today. Ha! You drive. And watch out - his goons ride the bus too.'], 'Tickets, please!'],
        site: 'the Line 7 bus at the depot', siteXZ: [-60, -5.6], heat: 0, stash: ['garage'], loot: 'the money box',
        end: ['RAVI', 'ravi', 'Money box swapped with ours! But there was a crash on the seafront - go!'],
      },
      steps: () => {
        const GOON_LINES = ['AUNTY HIT HIM WITH HER UMBRELLA!', 'THE COLLEGE BOYS THREW ONE OUT!', 'DADI\'S HANDBAG - KNOCKOUT!'];
        const throwOut = (g, m) => {
          m.vars.out++;
          const b = m.vars.bus, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), rx = -fz, rz = fx, side = m.vars.out % 2 ? 1 : -1;
          const p = K.person(g, m, b.x + rx * 2.6 * side - fx * 1.5, b.z + rz * 2.6 * side - fz * 1.5, b.yaw, 'm_jacket');
          p.calm = true; p.dead = true; p.rig.die(rx * side, rz * side);
          g.slowmo(0.5, 0.4); g.audio.thump(0.5, 80, 0.25); g.audio.bodyfall(1);
          g.hud.popup(GOON_LINES[(m.vars.out - 1) % 3], 'combo');
        };
        return [
          act((g, m) => { parkedCar(g, m, 'bus', 0, -60, -2.25, PI / 2, 'bus'); m.vars.out = 0; }),
          getIn('bus', 'Get in the driver\'s seat of the Line 7 bus (walk up, tap ENTER)'),
          act((g, m) => { m.vars.stop1 = [0, 1, 2].map((i) => { const p = K.person(g, m, -22 + i * 1.3, -7.2, PI, null, { gesture: 'wait' }); p.calm = true; return p; }); }),
          hold(-21, -3.5, 6, 3, 'Stop the bus at stop 1 so the passengers can get on', { car: true, label: 'PASSENGERS GETTING ON' }),
          act((g, m) => { for (const p of m.vars.stop1) p.mesh.visible = false; g.hud.popup('+3 PASSENGERS', 'bonus'); m.vars.stop2 = [0, 1, 2].map((i) => { const p = K.person(g, m, 42 + i * 1.3, -7.2, PI, 'm_jacket', { gesture: 'wait' }); p.calm = true; return p; }); }),
          hold(43, -3.5, 6, 3, 'Stop at stop 2 by the downtown plaza', { car: true, label: 'PASSENGERS GETTING ON' }),
          act((g, m) => { for (const p of m.vars.stop2) p.mesh.visible = false; g.say([['PASSENGER', 'Driver sahab! Those three men have knives!'], ['VIKRAM', 'Hold on to something, everyone!']]); }),
          {
            label: 'Goons on the bus! Swerve and brake hard so the passengers can throw them out (3 goons)', how: 'busfight',
            start: (g, m) => { m.vars.fight = 0; m.vars.py = null; m.vars.ps = 0; m.music = 3; g.hud.showBig('GOONS ON THE BUS!', '#ff4438', 1.5); m.objective('Goons on the bus! Swerve and brake hard so the passengers can throw them out (3 goons)'); },
            update: (g, m, dt) => {
              const b = m.vars.bus, D = g.driving;
              if (!b || b.exploded) { m.fail('The bus was destroyed'); return false; }
              if (D.car !== b) { m.objective('Get back in the driver\'s seat of the bus (walk up, tap ENTER)'); return false; }
              m.objective('Goons on the bus! Swerve and brake hard so the passengers can throw them out (3 goons)');
              const sp = Math.hypot(D.vx, D.vz), prev = m.vars.ps;
              if (m.vars.py == null) m.vars.py = b.yaw;
              const yawRate = angleDiff(m.vars.py, b.yaw) / Math.max(dt, 1e-3); m.vars.py = b.yaw; m.vars.ps = sp;
              const lat = Math.abs(yawRate) * sp, decel = (prev - sp) / Math.max(dt, 1e-3);
              let gain = dt * 1.5;                                  // the passengers fight anyway (slowly)
              if (sp > 4 && lat > 4) gain += dt * 16;               // a hard swerve throws the goons off balance
              if (decel > 5 && prev > 5) gain += dt * 18;           // so does a hard brake
              m.vars.fight = Math.min(100, m.vars.fight + gain);
              while (m.vars.out < Math.min(3, Math.floor(m.vars.fight * 3 / 100 + 1e-6))) throwOut(g, m);   // 33 / 66 / 100 -> 1 / 2 / 3
              g.hud.setProgress(`PASSENGERS vs GOONS · ${m.vars.out} / 3 thrown out`, m.vars.fight / 100, '#ffc531');
              return m.vars.out >= 3;
            },
            end: (g, m) => { g.hud.hideProgress(); m.music = 1; },
          },
          act((g) => { g.hud.showBig('BUS CLEARED!', '#4dff66', 1.6); g.rewards.event('PASSENGER POWER', 900, 50); g.say([['AUNTY', 'Next time buy a TICKET, badmaash!']]); }),
          K.deliver('bus', DOCKS.x, DOCKS.z, 9, 'Drive Line 7 to the last stop at the docks (seafront east)', { carText: 'Get back in the bus (walk up, tap ENTER)' }),
        ];
      },
    },

    // =========================================================== 49
    49: {
      title: 'Golden Hour', atmo: 'day', target: 540,
      brief: 'A crash on Marine Drive and no ambulance driver. Load the injured man and race to City Hospital - but every pothole hurts him. If his heart stops, pull over and SHOCK him back.',
      next: 'Kapoor challenges you to a drag race... against his plane.',
      build: (g, m) => {
        m.vars.holes = potholes(g, m, [
          [0, -222.75], [26, -227.25], [52, -222.75], [72.75, -196], [77.25, -168], [72.75, -140], [77.25, -112], [72.75, -84], [77.25, -52], [72.75, -24],
          [88, 2.25], [100, -2.25], [-2.25, -190], [2.25, -150], [-2.25, -110], [2.25, -60], [24, 2.25], [52, -2.25],
          [147.75, -195], [152.25, -150], [147.75, -105], [152.25, -60], [147.75, -20], [128, -2.25],
        ]);
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['A big crash near the beach! A man is badly hurt.', 'The ambulance driver ran away. You drive - and mind the potholes, every bump hurts him.'], 'Hold on, uncle.'],
        site: 'the crash on Marine Drive', siteXZ: [-26, -229], heat: 1, stash: ['chai'], loot: 'nothing',
        end: ['RAJU', 'm_kurta', 'You saved a life today, beta. Kapoor wants a drag race now - against his plane!'],
      },
      steps: () => [
        act((g, m) => {
          parkedCar(g, m, 'ambulance', 0, -12, -222.75, -PI / 2, 'amb');
          for (const [x, z, y] of [[-30, -224, 0.6], [-35, -226.5, -0.8]]) { const c = g.spawnParkedCar('sedan', 0x777777, x, z, y); c.missionCar = true; c.hold = true; m.track(c); }
          const w = K.person(g, m, -31, -230.4, 0, 'm_office'); w.calm = true; w.dead = true; w.rig.die(1, 0); m.vars.injured = w;
          anim(m, (dt, gg) => { m.vars.smokeT = (m.vars.smokeT ?? 0) - dt; if (m.vars.smokeT <= 0 && !m.vars.loaded) { m.vars.smokeT = 0.35; gg.fx.smoke(-32.5, 1.2, -225, true); } });
        }),
        getIn('amb', 'Get in the ambulance (walk up, tap ENTER)'),
        hold(-30, -227, 6, 3, 'Stop the ambulance next to the injured man to load him', { car: true, label: 'LOADING THE PATIENT' }),
        act((g, m) => { m.vars.injured.mesh.visible = false; m.vars.loaded = true; m.vars.hp = 100; m.vars.crashes0 = m.vars.amb.crashes || 0; g.say([['SUNNY (phone)', 'City Hospital - north-east, on the main road. Avoid the black potholes!']]); }),
        {
          label: 'Rush the patient to City Hospital - dodge the potholes (every bump hurts him)', how: 'ambulance',
          start: (g, m) => { m.objective('Rush the patient to City Hospital - dodge the potholes (every bump hurts him)'); m.marker(HOSP.x, HOSP.z, 7); m.music = 2; m.vars.beatT = 0; },
          update: (g, m, dt) => {
            const a = m.vars.amb, D = g.driving, P = g.player;
            if (!a || a.exploded) { m.fail('The ambulance was destroyed'); return false; }
            const sp = D.car === a ? Math.hypot(D.vx, D.vz) : 0;
            // golden hour: he gets weaker every second (faster while his heart has stopped)
            m.vars.hp -= dt * (m.vars.flat ? 1.4 : 0.28);
            if (D.car === a) {
              const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), rx = -fz, rz = fx;
              for (const h of m.vars.holes) {
                const dx = h.x - a.x, dz = h.z - a.z;
                if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || g.time - h.t < 2) continue;
                const u = dx * fx + dz * fz, v = dx * rx + dz * rz;
                if (Math.abs(u) < a.halfL && Math.abs(v) < a.halfW + 0.35 && sp > 5) {
                  h.t = g.time; const hit = sp > 15 ? 11 : 7; m.vars.hp -= hit; m.vars.bumps = (m.vars.bumps || 0) + 1;
                  g.hud.popup(`POTHOLE! PATIENT -${hit}`, 'bad'); g.camera3p.shake(0.5); g.audio.thump(0.6, 60, 0.2);
                }
              }
              const cr = a.crashes || 0;
              if (cr > m.vars.crashes0) { m.vars.hp -= 5 * (cr - m.vars.crashes0); m.vars.crashes0 = cr; g.hud.popup('CRASH! PATIENT -5', 'bad'); }
            }
            // WOW: his heart stops - pull over and hold SHOCK
            if (!m.vars.flatDone && !m.vars.flat && m.vars.hp < 35) {
              m.vars.flat = true; m.vars.shockT = 0;
              g.slowmo(0.6, 0.4); g.hud.showBig('HIS HEART STOPPED!', '#ff4438', 1.8); g.audio.warnBeep(3, 1);
              g.setSpecial({ label: 'SHOCK', icon: '&#9889;' });
            }
            if (m.vars.flat) {
              const held = g.special && g.special.held, stopped = D.car === a && sp < 1.5;
              document.getElementById('btn-special').classList.toggle('pulse', stopped && !held);
              if (held && stopped) m.vars.shockT += dt;
              m.objective(stopped ? 'Hold SHOCK to restart his heart!' : 'His heart stopped! STOP the ambulance and hold SHOCK');
              g.hud.setProgress(stopped ? `DEFIBRILLATOR ${Math.ceil(Math.max(0, 2.5 - m.vars.shockT))}s` : 'STOP THE AMBULANCE!', m.vars.shockT / 2.5, '#ff5a4d');
              if (m.vars.shockT >= 2.5) {
                m.vars.flat = false; m.vars.flatDone = true; m.vars.hp = Math.max(m.vars.hp, 55);
                g.setSpecial(null); g.hud.showBig('HE\'S BACK!', '#4dff66', 1.6); g.audio.chime(1); g.camera3p.shake(0.6);
                m.objective('Rush the patient to City Hospital - dodge the potholes (every bump hurts him)');
              }
            } else {
              m.vars.beatT -= dt;
              if (m.vars.beatT <= 0) { m.vars.beatT = m.vars.hp < 40 ? 0.45 : 0.9; if (m.vars.hp < 50) g.audio.warnBeep(1, 0.25); }
              g.hud.setProgress(`PATIENT ${Math.max(0, Math.round(m.vars.hp))}% · potholes hit: ${m.vars.bumps || 0}`, Math.max(0, m.vars.hp) / 100, m.vars.hp > 50 ? '#7dff8a' : m.vars.hp > 30 ? '#ffc531' : '#ff5a4d');
              if (D.car !== a && P) m.objective('Get back in the ambulance (walk up, tap ENTER)');
            }
            if (m.vars.hp <= 0) { m.fail('The patient did not make it'); return false; }
            m.marker(HOSP.x, HOSP.z, 7);
            return !m.vars.flat && D.car === a && near(g, HOSP.x, HOSP.z, 7);
          },
          end: (g, m) => { g.hud.hideProgress(); m.marker(null); g.setSpecial(null); m.music = 1; },
        },
        act((g) => { g.hud.showBig('PATIENT SAVED', '#4dff66', 1.8); g.rewards.event('GOLDEN HOUR', 1200, 60); g.say([['DOCTOR', 'He will live! Who ARE you?'], ['VIKRAM', 'Just a driver, doctor.']]); }),
        act((g, m) => { g.dispatch.setStars(1); g.say([['POLICE RADIO', 'The man who stole the ambulance is at City Hospital!']]); }),
      ],
      clean: (g, m) => (m.vars.hp ?? 0) > 60 && !m.vars.flatDone,
    },

    // =========================================================== 50
    50: {
      title: 'Runway Drag', atmo: 'night', target: 480,
      brief: 'Kapoor flies his small plane off the beach airstrip next to Marine Drive. His bet: no car can reach the finish flags before his plane takes off. Full gas, perfect BOOST - beat a plane.',
      next: 'Kapoor\'s stolen parts travel in a goods truck.',
      build: (g, m) => {
        banner(g, m, -80, -225, PI / 2, 10, 0xd9302f);
        const gy = g.world.groundAt(196, -246);
        const p = plane(g, m); p.G.position.set(198, gy, -246); p.G.rotation.y = -PI / 2;
        m.vars.plane = { ...p, x: 198, z: -246, gy, v: 0, air: 0 };
        // runway lights on the sand
        const parts = [];
        for (let x = 190; x > -110; x -= 14) for (const dz of [-3.5, 3.5]) parts.push(part(BOX, 0xffe08a, x, 0.12, -246 + dz, 0.25, 0.12, 0.25));
        addMesh(g, m, mergeParts(parts), 0, gy, 0);
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['Kapoor takes off from the beach airstrip every night.', 'His bet: no car can beat his plane to the flags. Car versus plane, bhai!'], 'Wheels versus wings.'],
        site: 'the airstrip start on Marine Drive', siteXZ: [197, -219], siteCar: true, heat: 2, stash: ['chai'], loot: 'Kapoor\'s bet money',
        end: ['SUNNY', 'm_red', 'You beat a PLANE! Kapoor is furious - his stolen parts ride in a goods truck.'],
      },
      steps: () => {
        const FIN = -80;
        return [
          act((g, m) => {
            g.raceGo = false; g.raceHold = true;
            clearStrip(g);
            const c = parkedCar(g, m, 'sports', 0x7a1f2b, 195, -222.75, -PI / 2, 'mine');
            g.placePlayer(195, -219.5, -PI / 2); g.driving.enter(c); g.camera3p.snapBehind();
          }),
          say([['KAPOOR (radio)', 'When my wheels leave the sand, you lose. Ready?']]),
          countdown(),
          {
            label: 'Beat Kapoor\'s plane to the finish flags before it takes off (full gas + BOOST)', how: 'race',
            start: (g, m) => { m.objective('Beat Kapoor\'s plane to the finish flags before it takes off (full gas + BOOST)'); m.music = 2; },
            update: (g, m, dt) => {
              const P = m.vars.plane, T = g.dispatch.target;
              m.vars.clearT = (m.vars.clearT || 0) - dt; if (m.vars.clearT <= 0) { m.vars.clearT = 0.5; clearStrip(g); }   // a drag strip has no traffic
              P.v = Math.min(50, P.v + 4.1 * dt); P.x -= P.v * dt;   // a clean run with BOOST wins by about 2-3 s
              P.air = Math.max(0, (FIN + 30 - P.x) * 0.24);
              P.G.position.set(P.x, P.gy + P.air, P.z); P.G.rotation.x = 0; P.G.rotation.z = 0;
              P.prop.rotation.z += dt * (8 + P.v);
              m.marker(FIN, -225, 10, true);
              const cd = T.x - FIN, pd = P.x - FIN;
              g.hud.setRace(cd < pd ? 'YOU LEAD!' : 'THE PLANE LEADS!', `${Math.max(0, Math.round(cd))} m to the flags`);
              if (T.x <= FIN && Math.abs(T.z + 225) < 14) return true;
              if (P.x <= FIN) { m.fail('The plane took off first! Stay off the brakes and BOOST on the straight'); return false; }
              return false;
            },
            end: (g) => g.hud.setRace(null),
          },
          act((g, m) => {
            g.slowmo(1.4, 0.3); g.hud.showBig('YOU BEAT A PLANE!', '#ffc531', 2.2); g.rewards.event('RUNWAY KING', 1500, 70);
            const P = m.vars.plane;
            anim(m, (dt) => { P.v = Math.min(50, P.v + 3 * dt); P.x -= P.v * dt; P.air += dt * 9; P.G.position.set(P.x, P.gy + P.air, P.z); P.prop.rotation.z += dt * 50; if (P.x < -260) P.G.visible = false; });
          }),
          say([['KAPOOR (radio)', 'Impossible! ...Fine. Take the money. For now.']]),
        ];
      },
    },

    // =========================================================== 51
    51: {
      title: 'Highway Truck Jack', atmo: 'day', target: 600,
      unbuild: (g) => { g.player.plat = null; },
      brief: 'Kapoor\'s stolen car parts ride in a goods truck on the west road. Drive right next to it, match its speed, JUMP into the back, climb to the cab - and take the wheel. Then drive it to the docks.',
      next: 'Kapoor jams the whole city to catch you.',
      watch: (g, m) => {
        // slipped off the moving truck? He grabs the rail and climbs back into the back
        if (m.vars.onTruck && !m.vars.tookWheel && !g.player.inCar && g.player.y < 0.7 && m.vars.truck) {
          const t = m.vars.truck, fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
          putOn(g, t.x - fx * 1.1, t.z - fz * 1.1, (t.y || 0) + 1.2, t.yaw);
          g.hud.toast('You slipped - but grabbed the rail and climbed back in!'); m.vars.slips = (m.vars.slips || 0) + 1;
        }
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Kapoor\'s stolen parts ride in a goods truck on the west road.', 'You cannot stop it - so get ON it. Drive next to it, jump into the back, take the wheel.'], 'Jump, climb, drive.'],
        site: 'the west road', siteXZ: [-145, 58], siteCar: true, heat: 2, stash: ['garage', 'hideout'], loot: 'the parts',
        end: ['RAVI', 'ravi', 'Parts worth 50 lakh! Kapoor is going to jam the whole city to catch you now.'],
      },
      steps: () => [
        act((g, m) => {
          const P = g.player;
          parkedCar(g, m, 'suv', 0x6b6e73, -147.75, P.z + 4, 0, 'car');
          const t = missionCar(g, m, 'truck', 0, { mode: 'tail', name: 'truck', speed: 11, dest: { x: -150, z: 150 }, health: 99999 }, { node: true, x: -152.25, z: 84, hx: 0, hz: 1 });
          routeCar(g, m, t, [[-150, 150], [-75, 150], [-75, 0], [-150, 0]], { speed: 11, loop: true });
          m.vars.bed = g.platforms.add({ x: t.x, z: t.z, w: 2.2, d: 2.2, top: 1.15, thick: 0.3, solid: false, tag: 'truck',
            move: () => { const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw); return { x: t.x - fx * 1.1, z: t.z - fz * 1.1, top: (t.y || 0) + 1.15 }; } });
        }),
        say([['RAVI (phone)', 'There - the orange truck! Drive right next to it and JUMP ON.']]),
        getIn('car', 'Get in the grey SUV (walk up, tap ENTER)'),
        boardMoving({ text: 'Drive right next to the truck, match its speed and tap JUMP ON', button: 'JUMP ON', reach: 6, matchSpeed: 6, big: 'IN THE TRUCK!',
          target: (m) => { const t = m.vars.truck; if (!t) return null; const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw); return { x: t.x - fx * 1.1, z: t.z - fz * 1.1, y: (t.y || 0) + 1.15, yaw: t.yaw, speed: t.speed }; },
          onBoard: (g, m) => { m.vars.onTruck = true; } }),
        holdButton({ at: (m) => { const t = m.vars.truck; return [t.x + Math.sin(t.yaw) * 1.2, t.z + Math.cos(t.yaw) * 1.2]; }, r: 3.4, sec: 4, button: 'TAKE WHEEL', icon: '&#9881;',
          doing: 'CLIMBING INTO THE CAB', text: 'Climb to the cab: hold TAKE WHEEL to swing in and kick the driver out', how: 'board' }),
        act((g, m) => {
          const t = m.vars.truck; m.vars.tookWheel = true;
          t.routeStop = true; g.platforms.remove(m.vars.bed); g.player.plat = null;
          const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
          const d = K.person(g, m, t.x - fz * 2.6, t.z + fx * 2.6, t.yaw, 'm_worker'); d.calm = true; d.dead = true; d.rig.die(-fz, fx);
          g.driving.enter(t); g.camera3p.snapBehind();
          g.slowmo(0.7, 0.35); g.hud.showBig('TRUCK JACKED!', '#ffc531', 1.6); g.rewards.event('HIGHWAY STUNT', 1200, 60);
        }),
        K.deliver('truck', DOCKS.x, DOCKS.z, 9, 'Drive the truck full of parts to the docks (seafront east)', { carText: 'Get back in the truck (walk up, tap ENTER)' }),
      ],
      clean: (g, m) => !(m.vars.slips > 0),
    },

    // =========================================================== 52
    52: {
      title: 'Gridlock', atmo: 'day', target: 600,
      brief: 'Kapoor paid the traffic police: every road in Navapur is jammed and 4 stars are on you. Escape the only way left - along the footpath, straight through the mall, off the promenade ramp and along the beach to the old boat shed.',
      next: 'A tractor derby at the village jatra!',
      unbuild: (g) => { for (const c of g.cars) if (!c.isPolice && !c.wrecked && !c.missionCar) c.hold = false; g.jammed = false; },
      build: (g, m) => {
        // the mall: a glass-roof arcade through the downtown plaza, glass doors at both ends, kiosks inside
        const Z = -37.5, gy = g.world.groundAt(37.5, -40);
        const parts = [part(BOX, 0x9fb8c8, 37.5, 6.6, Z, 50, 0.25, 14)];
        for (let x = 13; x <= 62; x += 7) for (const dz of [-6.8, 6.8]) parts.push(part(BOX, 0xd8d2c4, x, 3.3, Z + dz, 0.35, 6.6, 0.35));
        for (let x = 16; x <= 59; x += 7) for (const dz of [-7.4, 7.4]) parts.push(part(BOX, [0xe8467c, 0x2e6fb0, 0xffc531, 0x2f9e44][Math.floor(x / 7) % 4], x, 2.6, Z + dz, 5.5, 0.6, 0.3));
        addMesh(g, m, mergeParts(parts), 0, gy, 0);
        m.vars.doors = [12, 63].map((x) => {
          const pane = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }));
          pane.scale.set(0.12, 4.2, 13); pane.position.set(x, gy + 2.1, Z); g.scene.add(pane); m.track(pane);
          return { x, pane, broken: false };
        });
        smashables(g, m, [[22, -40, 0.3, vegCart(1)], [27, -34, -0.4, vegCart(3)], [48, -41, 0.5, vegCart(5)], [53, -34, 0, vegCart(2)]]);
        m.vars.shed = hideShed(g, m, -40, -254, 9, 7);
        anim(m, (dt, gg) => {
          const car = gg.player.inCar ? gg.driving.car : null;
          if (!car) return;
          for (const d of m.vars.doors) {
            if (d.broken || Math.abs(car.x - d.x) > 2 || Math.abs(car.z - Z) > 6.5) continue;
            d.broken = true; d.pane.visible = false;
            for (let k = 0; k < 6; k++) gg.fx.impact({ x: d.x, y: gy + 0.6 + k * 0.6, z: Z + (Math.random() - 0.5) * 10 }, { x: Math.sign(gg.driving.vx || 1), y: 0.4, z: 0 }, true);
            gg.audio.crash(0.6); gg.slowmo(0.4, 0.45); gg.hud.popup('THROUGH THE GLASS!', 'combo');
          }
        });
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Kapoor paid the traffic police. Every road is jammed!', 'Footpaths, the mall, the beach - that is your road today. And hide in the old boat shed at the end.'], 'Footpath express.'],
        noSite: true, siteXZ: [6.4, 26], heat: 0, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'Through a jammed city with four stars? Ha! Next: a tractor derby at the village jatra.'],
      },
      steps: () => [
        act((g, m) => {
          const c = parkedCar(g, m, 'hatchback', 0x9e1b1b, 6.4, 24, PI, 'car');
          g.placePlayer(6.4, 21, PI); g.driving.enter(c); g.camera3p.snapBehind();
          for (const x of g.cars) if (!x.missionCar && !x.isPolice) x.hold = true;
          g.jammed = true;
          g.dispatch.setStars(4, undefined, undefined, true);
          g.hud.showBig('GRIDLOCK!', '#ff4438', 1.6);
        }),
        checkpoints({ car: true, text: 'Escape the jam: footpath, through the mall, off the promenade ramp, along the beach', carText: 'Get back in a car (walk up to any car, tap ENTER)',
          cps: [[6.5, -18, 8, 'THE FOOTPATH'], [9.5, -37.5, 8, 'MALL - SMASH THE GLASS DOORS'], [66, -37.5, 8, 'OUT OF THE MALL'], [75, -150, 10, 'SOUTH TO THE SEA'],
            [112.5, -226, 8, 'THE PROMENADE RAMP - JUMP!'], [60, -252, 12, 'THE BEACH'], [-40, -254, 6, 'THE BOAT SHED']] }),
        act((g) => { g.hud.showBig('HIDE IN THE SHED!', '#5ab4ff', 1.4); g.hud.toast('Inside the boat shed the police cannot see you'); }),
        loseCops(),
        act((g) => { for (const c of g.cars) if (!c.isPolice && !c.wrecked && !c.missionCar) c.hold = false; g.jammed = false; }),
        say([['RAVI (phone)', 'Through the jam with four stars? You are not human, bhai!']]),
      ],
    },

    // =========================================================== 53
    53: {
      title: 'Tractor Derby', atmo: 'day', target: 540,
      brief: 'The village jatra has a tractor demolition derby - and Kapoor entered four tractors to win the prize money. Ram them until they break down. Stay inside the hay-bale ring. Last tractor standing wins.',
      next: 'Kapoor races at night with the lights off.',
      build: (g, m) => {
        const C = { x: -37.5, z: 187.5 }, parts = [];
        for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; parts.push(part(BOX, i % 2 ? 0xe0c060 : 0xd4b050, C.x + Math.cos(a) * 25.5, 0.55, C.z + Math.sin(a) * 25.5, 2.2, 1.1, 1.2, 0, -a, 0)); }
        addMesh(g, m, mergeParts(parts), 0, g.world.groundAt(C.x, C.z), 0);
        banner(g, m, C.x, C.z - 28, 0, 12, 0xe8467c);
        for (let i = 0; i < 14; i++) { const a = (i / 14) * PI * 2 + 0.1; const p = K.person(g, m, C.x + Math.cos(a) * 29, C.z + Math.sin(a) * 29, yawOf(-Math.cos(a), -Math.sin(a)), null, { gesture: i % 3 ? 'cheer' : 'wait' }); p.calm = true; }
      },
      A: {
        meet: ['mela', 'SARPANCH', 'm_kurta', ['Our jatra has a tractor derby this year, beta!', 'Kapoor\'s men entered four tractors to steal the prize money. Smash them all.'], 'Tractor? I was born on one.'],
        noSite: true, siteXZ: [-37.5, 167], heat: 0, stash: ['garage'], loot: 'the prize money',
        end: ['RAVI', 'ravi', 'Jatra champion! Kapoor is angry now - he races at night with the lights off.'],
      },
      steps: () => {
        const C = { x: -37.5, z: 187.5 };
        return [
          act((g, m) => {
            g.raceGo = false; g.raceHold = true;
            parkedCar(g, m, 'tractor', 0xc0392b, C.x, C.z - 20, 0, 'mine');
            m.vars.ai = [[C.x, C.z + 20, PI, 0x2e6fb0], [C.x - 20, C.z - 8, PI / 2, 0x2f9e44], [C.x + 20, C.z, -PI / 2, 0xffc531], [C.x - 14, C.z + 14, PI * 0.75, 0x6b4a2a]].map(([x, z, yaw, col]) => {
              const c = missionCar(g, m, 'tractor', col, { mode: 'race', cps: [{ x: C.x, z: C.z }], top: 12, skill: 1, health: 130 }, { x, z, yaw });
              c.maxHealth = 130; c.hitT = 0; c.tgt = null; c.pickT = 0; return c;
            });
          }),
          getIn('mine', 'Get on your red tractor in the ring (walk up, tap ENTER)'),
          say([['ANNOUNCER', 'Bhaiyon aur behno! The Navapur jatra TRACTOR DERBY begins!']]),
          countdown(),
          {
            label: 'Ram Kapoor\'s 4 tractors until they break down - stay inside the hay-bale ring', how: 'derby',
            start: (g, m) => { m.objective('Ram Kapoor\'s 4 tractors until they break down - stay inside the hay-bale ring'); m.music = 3; m.vars.outT = 0; },
            update: (g, m, dt) => {
              const me = m.vars.mine, D = g.driving;
              if (!me || me.exploded || me.wrecked) { m.fail('Your tractor broke down'); return false; }
              if (D.car !== me) { m.objective('Get back on your red tractor (walk up, tap ENTER)'); return false; }
              m.objective('Ram Kapoor\'s 4 tractors until they break down - stay inside the hay-bale ring');
              const live = m.vars.ai.filter((c) => !c.wrecked && !c.exploded && c.health > 0);
              for (const c of live) {
                // pick a target: mostly you, sometimes another tractor (it is a derby!)
                c.pickT -= dt;
                if (c.pickT <= 0 || !c.tgt || c.tgt.wrecked) { c.pickT = 3 + Math.random() * 3; const others = live.filter((o) => o !== c); c.tgt = Math.random() < 0.72 || !others.length ? me : others[Math.floor(Math.random() * others.length)]; }
                const t = c.tgt, dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz) || 1;
                c.cps[0] = { x: t.x + (dx / d) * 14, z: t.z + (dz / d) * 14 }; c.cpi = 0; c.finished = false;   // aim THROUGH the target
                // a hit on your tractor
                c.hitT -= dt;
                if (c.hitT <= 0 && dist(c.x, c.z, me.x, me.z) < c.halfL + me.halfL * 0.8 && c.speed > 4) {
                  c.hitT = 1; me.takeDamage(c.speed * 0.55); c.speed = 0; g.camera3p.shake(0.6); g.audio.crash(0.6);
                }
              }
              const out = dist(me.x, me.z, C.x, C.z) > 27;
              m.vars.outT = out ? m.vars.outT + dt : 0;
              if (m.vars.outT > 6) { m.fail('You left the ring - disqualified!'); return false; }
              g.hud.setProgress(out ? `BACK INTO THE RING! ${Math.ceil(6 - m.vars.outT)}s` : `TRACTORS LEFT: ${live.length} · your tractor ${Math.round(Math.max(0, me.health))}%`, 1 - live.length / 4, out ? '#ff5a4d' : '#ffc531');
              g.pins = live.map((c) => ({ x: c.x, z: c.z, color: '#ff5a4d' }));
              return live.length === 0;
            },
            end: (g, m) => { g.hud.hideProgress(); g.pins = []; m.music = 1; },
          },
          act((g) => { g.slowmo(1.2, 0.3); g.hud.showBig('JATRA CHAMPION!', '#ffc531', 2.2); g.rewards.event('TRACTOR DERBY', 1500, 70); }),
          say([['ANNOUNCER', 'Last tractor standing - the red one! Prize money to... the city boy!']]),
        ];
      },
    },

    // =========================================================== 54 (kept)
    54: { keepCore: true, title: 'Lights Out Racing', target: 420,
      A: { meet: ['promenade', 'SUNNY', 'm_red', ['Kapoor cut the street lights for his secret race.', 'Only your headlights tonight. Watch the turns - the other drivers know the road.'], 'Lights off, speed on.'],
        site: 'the race start on Marine Drive', siteXZ: [197, -219], siteCar: true, heat: 1, stash: ['chai'], loot: 'the prize money',
        end: ['SUNNY', 'm_red', 'You see in the dark like a cat! Now Kapoor wants the food trucks for the flood camp.'] } },

    // =========================================================== 55
    55: {
      title: 'Landslide Convoy', atmo: 'storm', target: 720,
      brief: 'Three trucks of food must reach the flood camp in the storm. Rocks are crashing down from the quarry hill and Kapoor\'s men want the food. When a boulder blocks the road, shoot it to pieces or ram it off - the trucks wait.',
      next: 'Final showdown with Collector Kapoor.',
      A: {
        meet: ['hospital', 'CAMP LADY', 'f_salwar', ['Three trucks of food for the flood camp. Two hundred families are waiting.', 'The quarry hill is falling in the rain, and Kapoor\'s men want the food. Please protect them, beta.'], 'The food will reach the camp.'],
        site: 'the convoy start', siteXZ: [153, 64], siteCar: true, heat: 0, stash: ['hospital'], loot: 'the camp list',
        end: ['CAMP LADY', 'f_salwar', 'Food for every family! And Kapoor... he is waiting for you in his scrapyard.'],
      },
      steps: () => {
        const CAMP = { x: -40, z: 2.25 };
        const dropBoulder = (g, m, lead) => {
          const fx = Math.sin(lead.yaw), fz = Math.cos(lead.yaw);
          const x = lead.x + fx * 36, z = lead.z + fz * 36, gy = g.world.groundAt(x, z);
          const mesh = addMesh(g, m, mergeParts([part(ROCK, 0x6b6560, 0, 0, 0, 1.8, 1.5, 1.7), part(ROCK, 0x5a544f, 0.9, 0.5, 0.4, 0.9, 0.8, 0.9)]), x, gy + 24, z);
          const ring = addMesh(g, m, mergeParts([part(CYL, 0xff3b30, 0, 0.05, 0, 2.4, 0.04, 2.4)]), x, gy, z);
          const B = { x, z, y: gy + 1.4, gy, mesh, ring, t: 0, landed: false, gone: false, radius: 1.9, dead: false, hp: 60,
            takeDamage(n) { if (B.gone || !B.landed) return; B.hp -= n; g.hud.popup(`BOULDER ${Math.max(0, Math.round(B.hp))}`, 'bonus'); if (B.hp <= 0) breakIt(g, m, B, true); } };
          K.addHittable(g, B); m.vars.boulders.push(B);
          g.hud.toast('ROCKS FALLING AHEAD!');
        };
        const breakIt = (g, m, B, shot) => {
          B.gone = true; B.dead = true; K.removeHittable(g, B); B.mesh.visible = false; B.ring.visible = false;
          g.fx.explosion(B.x, B.gy + 1, B.z, 0.5); g.audio.explosion(0.5);
          g.hud.showBig(shot ? 'BOULDER SMASHED!' : 'RAMMED OFF THE ROAD!', '#4dff66', 1.2); g.rewards.event('ROAD CLEAR', 300, 15);
        };
        return [
          act((g, m) => {
            const c = parkedCar(g, m, 'suv', 0x2e5e45, 150, 66, 0, 'car'); g.placePlayer(153, 64, 0); g.driving.enter(c); g.camera3p.snapBehind();
            m.vars.trucks = [0, 1, 2].map((i) => { const t = missionCar(g, m, 'truck', 0, { mode: 'tail', speed: 9, dest: CAMP, destDir: { x: -1, z: 0 }, health: 240 }, { node: true, x: 147.75, z: 90 + i * 16, hx: 0, hz: -1 }); t.maxHealth = 240; t.obeySignals = false; return t; });
            const lead = m.vars.trucks[0];
            for (const t of m.vars.trucks.slice(1)) { const path = g.network.findPath(t.target, lead.target); if (path) t.upcoming = [...path.slice(1), ...lead.upcoming]; }
            m.vars.boulders = []; m.vars.dropT = 14; m.vars.drops = 0; m.vars.attT = 20;
          }),
          {
            label: 'Escort the food trucks to the flood camp - clear the boulders (shoot or ram them)', how: 'convoy',
            start: (g, m) => { m.objective('Escort the food trucks to the flood camp - clear the boulders (shoot or ram them)'); m.music = 2; },
            update: (g, m, dt) => {
              const tr = m.vars.trucks, lead = tr[0];
              if (tr.some((t) => t.exploded)) { m.fail('A food truck was destroyed'); return false; }
              // the hill falls: a boulder lands in front of the convoy now and then
              m.vars.dropT -= dt;
              if (m.vars.dropT <= 0 && m.vars.drops < 4 && !m.vars.boulders.some((b) => !b.gone) && !lead.arrived && dist(lead.x, lead.z, CAMP.x, CAMP.z) > 60) {
                m.vars.dropT = 20; m.vars.drops++; dropBoulder(g, m, lead);
              }
              for (const B of m.vars.boulders) {
                if (B.gone) continue;
                if (!B.landed) {
                  B.t += dt; const k = Math.min(1, B.t / 1.1);
                  B.mesh.position.y = B.gy + 24 - 22.6 * k * k; B.mesh.rotation.x += dt * 4;
                  if (k >= 1) {
                    B.landed = true; B.ring.visible = false;
                    g.camera3p.shake(1); g.audio.explosion(0.8); g.slowmo(0.5, 0.45); g.hud.showBig('LANDSLIDE!', '#ff4438', 1.4);
                    for (let i = 0; i < 6; i++) g.fx.smoke(B.x + (Math.random() - 0.5) * 3, B.gy + 0.8, B.z + (Math.random() - 0.5) * 3, false);
                    for (const t of tr) if (dist(t.x, t.z, B.x, B.z) < 4) t.takeDamage(50);
                  }
                  continue;
                }
                // ram it off the road
                const car = g.player.inCar ? g.driving.car : null;
                if (car && dist(car.x, car.z, B.x, B.z) < 3.2 && Math.hypot(g.driving.vx, g.driving.vz) > 8) breakIt(g, m, B, false);
              }
              const block = m.vars.boulders.filter((b) => b.landed && !b.gone);
              for (const t of tr) {
                if (t.arrived) continue;
                const stop = block.some((b) => { const dx = b.x - t.x, dz = b.z - t.z; return Math.hypot(dx, dz) < 18 && (dx * Math.sin(t.yaw) + dz * Math.cos(t.yaw)) > 0; });
                t.hold = stop;
              }
              g.pins = block.map((b) => ({ x: b.x, z: b.z, color: '#ff5a4d' }));
              // Kapoor's hijackers now and then
              m.vars.attT -= dt;
              if (m.vars.attT <= 0 && m.ents.filter((e) => e.isCar && e.mode === 'deploy' && !e.exploded).length < 1) {
                m.vars.attT = 28; const t = tr[Math.floor(Math.random() * tr.length)];
                const c = missionCar(g, m, 'sedan', 0x111111, { mode: 'deploy', speed: 17, health: 90, hostile: true, fastBurn: true }, { node: true, x: t.x + 40, z: t.z, hx: -1, hz: 0 });
                c.pursuing = true; g.hud.toast('HIJACKERS INCOMING!');
              }
              m.marker(lead.x, lead.z, 4, true);
              g.hud.setBoss(block.length ? 'BOULDER ON THE ROAD - CLEAR IT!' : 'CONVOY', tr.reduce((a, t) => a + Math.max(0, t.health), 0) / (tr.length * 240));
              return tr.every((t) => t.arrived || Math.hypot(t.x - CAMP.x, t.z - CAMP.z) < 28);
            },
            end: (g, m) => { g.hud.setBoss(null); g.pins = []; m.marker(null); m.music = 1; for (const t of m.vars.trucks || []) t.hold = false; },
          },
          say([['CAMP LADY', 'The food is here! God bless you, beta.']]),
        ];
      },
    },

    // =========================================================== 56
    56: {
      title: 'Scrapyard Showdown', atmo: 'day', target: 600, chapterEnd: 6,
      brief: 'Collector Kapoor hides in his scrapyard behind Coconut Park. His magnet crane drops wrecked cars on you - watch the red ring and move. Lure him under the car crusher, then finish the Collector.',
      next: 'Festival season... and Rana is back.',
      build: (g, m) => {
        const gy = g.world.groundAt(187.5, 37.5);
        [[166, 20], [166, 52], [209, 20], [209, 52], [176, 14], [199, 62], [174, 32], [201, 44]].forEach(([x, z], i) => addMesh(g, m, stackOfWrecks(i), x, gy, z, i * 0.7));
        // magnet crane: tower + boom (turns toward the magnet) + cable + magnet
        const TX = 172, TZ = 62, TOP = 18;
        addMesh(g, m, mergeParts([part(BOX, 0xf2c21b, 0, TOP / 2, 0, 1.4, TOP, 1.4), part(BOX, 0x333333, 0, TOP + 0.6, 0, 2.2, 1.2, 2.2), part(BOX, 0x5a5d62, 0, 0.3, 0, 4, 0.6, 4)]), TX, gy, TZ);
        const boom = new THREE.Mesh(mergeParts([part(BOX, 0xf2c21b, 0, 0, 0.5, 0.8, 0.8, 1)]), vertexColorMaterial);
        boom.position.set(TX, gy + TOP + 1.4, TZ); g.scene.add(boom); m.track(boom);
        const cable = new THREE.Mesh(mergeParts([part(BOX, 0x222222, 0, -0.5, 0, 0.06, 1, 0.06)]), vertexColorMaterial); g.scene.add(cable); m.track(cable);
        const magnet = addMesh(g, m, mergeParts([part(CYL, 0x333333, 0, 0, 0, 1.4, 0.5, 1.4), part(CYL, 0xd9302f, 0, -0.3, 0, 1.45, 0.1, 1.45)]), TX, gy + 15, TZ - 10);
        const load = addMesh(g, m, stackOfWrecks(1), 0, 0, 0); load.visible = false;
        const ring = addMesh(g, m, mergeParts([part(CYL, 0xff3b30, 0, 0.06, 0, 2.6, 0.04, 2.6)]), 0, gy, 0); ring.visible = false;
        m.vars.crane = { TX, TZ, TOP, gy, boom, cable, magnet, load, ring, x: TX, z: TZ - 10, phase: 'seek', t: 4, tx: 0, tz: 0, drop: [] };
        // car crusher: a frame and a heavy press plate that slams every few seconds
        const CX = 200, CZ = 26;
        addMesh(g, m, mergeParts([part(BOX, 0x3d4a5c, -2, 3, 0, 0.5, 6, 5.6), part(BOX, 0x3d4a5c, 2, 3, 0, 0.5, 6, 5.6), part(BOX, 0x3d4a5c, 0, 6.2, 0, 4.5, 0.5, 5.6), part(BOX, 0x2b2f36, 0, 0.1, 0, 3.6, 0.2, 5.2)]), CX, gy, CZ);
        const plate = addMesh(g, m, mergeParts([part(BOX, 0x8a8d92, 0, 0, 0, 3.5, 0.6, 5.0), part(BOX, 0xffc531, 0, -0.32, 0, 3.52, 0.06, 5.02)]), CX, gy + 5.4, CZ);
        const lamp = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0x551111, toneMapped: false })); lamp.scale.set(0.5, 0.5, 0.5); lamp.position.set(CX, gy + 6.8, CZ); g.scene.add(lamp); m.track(lamp);
        m.vars.crusher = { CX, CZ, gy, plate, lamp, t: 0 };
      },
      watch: (g, m, dt) => {
        if (!m.inJob || !m.vars.crane) return;
        const P = g.player, C = m.vars.crane;
        // --- magnet crane: follow Vikram, warn with a red ring, drop a wreck ---
        const reach = dist(P.x, P.z, C.TX, C.TZ) < 34 && !P.inCar;
        C.t -= dt;
        if (C.phase === 'seek') { if (reach) { C.tx = P.x; C.tz = P.z; } if (C.t <= 0 && reach) { C.phase = 'warn'; C.t = 1.3; C.ring.position.set(C.tx, C.gy, C.tz); C.ring.visible = true; C.load.visible = true; g.audio.warnBeep(1, 0.5); } }
        else if (C.phase === 'warn') { if (C.t <= 0) { C.phase = 'fall'; C.t = 0.45; C.fy = C.gy + 13.6; } }
        else if (C.phase === 'fall') {
          C.fy -= dt * 30; C.load.position.set(C.tx, Math.max(C.gy + 0.1, C.fy), C.tz);
          if (C.t <= 0 || C.fy <= C.gy + 0.1) {
            C.phase = 'seek'; C.t = 5.5; C.ring.visible = false; C.load.visible = false;
            const w = addMesh(g, m, stackOfWrecks(3), C.tx, C.gy, C.tz, Math.random() * 3); C.drop.push({ w, t: 12 });
            g.camera3p.shake(0.9); g.audio.crash(0.9); g.fx.smoke(C.tx, C.gy + 0.5, C.tz, false);
            if (dist(P.x, P.z, C.tx, C.tz) < 2.7) { P.takeDamage(28, C.tx, C.tz); g.hud.showBig('FLATTENED!', '#ff4438', 1); }
          }
        }
        if (C.phase !== 'fall') { C.x += (C.tx - C.x) * Math.min(1, dt * 1.6); C.z += (C.tz - C.z) * Math.min(1, dt * 1.6); }
        const mx = C.phase === 'fall' ? C.tx : C.x, mz = C.phase === 'fall' ? C.tz : C.z, my = C.gy + 15;
        C.magnet.position.set(mx, my, mz);
        if (C.phase !== 'fall') { C.load.position.set(mx, my - 1.6, mz); }
        const bx = mx - C.TX, bz = mz - C.TZ, bl = Math.max(1, Math.hypot(bx, bz));
        C.boom.rotation.y = Math.atan2(bx, bz); C.boom.scale.set(1, 1, bl);
        C.cable.position.set(mx, C.gy + C.TOP + 1.2, mz); C.cable.scale.set(1, C.TOP + 1.2 - 15 + 0.25, 1);
        for (const d of C.drop) { d.t -= dt; if (d.t <= 0 && d.w.visible) d.w.visible = false; }
        // --- car crusher: slams every 4 s (lamp turns red 1 s before) ---
        const R = m.vars.crusher; R.t += dt;
        const cyc = R.t % 4, down = cyc > 3 && cyc < 3.35;
        R.plate.position.y = R.gy + (cyc < 3 ? 5.4 : down ? 5.4 - (cyc - 3) / 0.35 * 4.9 : 0.5 + (cyc - 3.35) / 0.65 * 4.9);
        R.lamp.material.color.setHex(cyc > 2 && cyc < 3.35 ? 0xff2222 : 0x551111);
        if (cyc > 3.3 && !R.slammed) {
          R.slammed = true; g.audio.crash(0.8); g.camera3p.shake(dist(P.x, P.z, R.CX, R.CZ) < 15 ? 0.7 : 0.2);
          const inside = (o) => Math.abs(o.x - R.CX) < 1.9 && Math.abs(o.z - R.CZ) < 2.7;
          if (inside(P)) { P.takeDamage(35, R.CX, R.CZ); P.x = R.CX + 3.2; g.hud.showBig('CRUSHED! GET OUT OF THE PRESS', '#ff4438', 1.2); }
          const b = m.vars.boss;
          if (b && !b.dead && inside(b)) { b.takeDamage(280, true, R.CX, R.CZ); b.x = R.CX - 3.2; g.slowmo(1, 0.3); g.hud.showBig('KAPOOR GOT CRUSHED!', '#ffc531', 1.8); g.rewards.event('CRUSHER COMBO', 1000, 60); }
          for (const o of g.officers) if (o !== b && !o.dead && o.gang && inside(o)) o.takeDamage(999, true, R.CX, R.CZ);
        }
        if (cyc < 3) R.slammed = false;
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Kapoor is hiding in his scrapyard behind Coconut Park.', 'His magnet crane drops cars - watch for the red ring. And lure him under the car crusher!'], 'Time to scrap the Collector.'],
        site: 'Kapoor\'s scrapyard', siteXZ: [170, 30], heat: 3, stash: ['garage'], loot: 'Kapoor\'s keys',
        end: ['RAVI', 'ravi', 'Kapoor is scrap metal now. Festival season is here... and Rana is back.'],
      },
      steps: () => [
        act((g, m) => {
          g.player.giveWeapon('smg', 180); g.player.weapon = 'smg';
          gang(g, m, [[180, 22], [196, 18], [205, 36], [190, 54]], { group: 'sy', weapon: 'smg' });
          const b = g.spawnOfficer(193, 44, PI, null, { gang: true, hostile: true, boss: true, name: 'COLLECTOR KAPOOR', model: 'm_office', weapon: 'shotgun', health: 900, damage: 1.1 });
          m.track(b); m.vars.boss = b;
        }),
        say([['KAPOOR', 'Welcome to my scrapyard, Vikram! Everything here was a car once. Like you will be... scrap!']]),
        bossFight('boss', 'Take down COLLECTOR KAPOOR - dodge the crane\'s red rings, lure him into the car crusher'),
        act((g) => { g.slowmo(1.4, 0.25); g.hud.showBig('THE COLLECTOR IS COLLECTED', '#ffc531', 2.5); g.rewards.event('KAPOOR FINISHED', 2500, 170); }),
      ],
    },
  };
}

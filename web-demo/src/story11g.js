// v11.0 CHAPTER 8: KING OF NAVAPUR (boss the Commissioner) - missions 67-76.
//  67 Crane View         - climb the construction crane, photograph the 4 ways into the bank from the top
//  68 Wheels for the Job - steal a car, a van and a speedboat; hide each one under a tarp
//  69 Stadium Key Card   - pickpocket the bank manager while the crowd jumps up for a SIX
//  70 Metro Tunnel Drill - jump on the tunnel machine as it passes, unbolt the drill, jump off in time
//  71 Mirror Twist       - play as Inspector Meera tailing Vikram's crew... and find the Commissioner is corrupt
//  72 Buffalo Jam        - open the tabela, herd the buffaloes onto the main road, the police jeeps get stuck
//  73 Heist Day (kept)
//  74 Drawbridge Getaway - 5 stars: jump the harbour bridge as it opens, the police are left behind
//  75 Betrayal (kept)
//  76 Clock Tower        - final boss up the clock tower in a storm; the bell rings with every hit
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf } from './util.js';
import { part, mergeParts, BOX, vertexColorMaterial } from './mesh.js';
import { addMesh, anim, slab, ladder, removeRamps } from './props11.js';
import { putOn, climb, holdButton, boardMoving, checkpoints, near } from './kit11.js';

const PI = Math.PI;
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const $ = (id) => document.getElementById(id);

// ---------- chapter props ----------
const BUFFALO = mergeParts([
  part(BOX, 0x1d1d1f, 0, 1.05, 0, 0.95, 0.85, 1.9), part(BOX, 0x1d1d1f, 0, 1.15, 1.15, 0.5, 0.5, 0.6), part(BOX, 0x2b2b2b, 0, 0.95, 1.45, 0.38, 0.3, 0.3),
  part(BOX, 0x8a8070, -0.38, 1.42, 1.1, 0.5, 0.08, 0.1, 0, 0, 0.5), part(BOX, 0x8a8070, 0.38, 1.42, 1.1, 0.5, 0.08, 0.1, 0, 0, -0.5),
  ...[[-0.32, 0.65], [0.32, 0.65], [-0.32, -0.65], [0.32, -0.65]].map(([x, z]) => part(BOX, 0x1d1d1f, x, 0.32, z, 0.16, 0.64, 0.16)),
  part(BOX, 0x1d1d1f, 0, 1.0, -1.0, 0.06, 0.6, 0.06)]);
function tarpOver(g, m, c) {
  return addMesh(g, m, mergeParts([part(BOX, 0x3d5a2a, 0, 0.9, 0, c.halfW * 2 + 0.4, 1.8, c.halfL * 2 + 0.4), part(BOX, 0x2f4a20, 0, 1.82, 0, c.halfW * 2 + 0.2, 0.08, c.halfL * 2 + 0.2)]), c.x, c.y || g.world.groundAt(c.x, c.z), c.z, c.yaw);
}
function tent(g, m, x, z, yaw, w, d, color) {
  const gy = g.world.groundAt(x, z);
  return addMesh(g, m, mergeParts([part(BOX, 0x5a5d62, -w / 2, 1.6, -d / 2, 0.15, 3.2, 0.15), part(BOX, 0x5a5d62, w / 2, 1.6, -d / 2, 0.15, 3.2, 0.15),
    part(BOX, 0x5a5d62, -w / 2, 1.6, d / 2, 0.15, 3.2, 0.15), part(BOX, 0x5a5d62, w / 2, 1.6, d / 2, 0.15, 3.2, 0.15),
    part(BOX, color, 0, 3.3, 0, w + 0.6, 0.15, d + 0.6), part(BOX, color, -w / 2, 2.4, 0, 0.06, 1.6, d), part(BOX, color, w / 2, 2.4, 0, 0.06, 1.6, d)]), x, gy, z, yaw);
}
// A photo step that works from up high (the crane): buildings below do not block the view from 12 m up.
function photoHigh(targets, text) {
  let list = [];
  return {
    label: text, how: 'photo',
    start: (g, m) => { list = targets.map((t) => ({ ...t, done: false })); m.objective(text); $('btn-photo').classList.remove('hidden'); g.photoMode = true; },
    update: (g, m) => {
      const left = list.filter((t) => !t.done);
      g.pins = left.map((t) => ({ x: t.x, z: t.z, color: '#ff7aa8' }));
      if (left[0]) m.marker(left[0].x, left[0].z, 1.5, true);
      m.objective(`${text}: ${list.length - left.length} / ${list.length} (aim at a pink marker, tap PHOTO)`);
      if (g.photoPressed) {
        g.photoPressed = false;
        const cam = g.camera, v = new THREE.Vector3(), w = new THREE.Vector3();
        $('flash').classList.remove('hidden'); $('flash').style.animation = 'none'; void $('flash').offsetWidth; $('flash').style.animation = '';
        g.audio.click();
        let got = 0;
        for (const t of left) {
          w.set(t.x, t.y, t.z); v.copy(w).project(cam);
          const d = cam.position.distanceTo(w);
          if (v.z < 1 && Math.abs(v.x) < 0.45 && Math.abs(v.y) < 0.55 && d < 75 && (cam.position.y > 12 || !g.world.segmentBlocked(cam.position.x, cam.position.z, t.x, t.z))) { t.done = true; got++; g.hud.popup(`PHOTO: ${t.label}`, 'bonus'); }
        }
        if (got) g.music.checkpoint(); else g.hud.toast('Nothing in the photo. Point the camera at a pink marker!');
      }
      return left.length === 0;
    },
    end: (g, m) => { g.pins = []; m.marker(null); $('btn-photo').classList.add('hidden'); g.photoMode = false; },
  };
}

export function chapter8(H) {
  const { act, say, waitFor, goTo, getIn, killGroup, collect, tail, hold, bossFight, loseCops, parkedCar, missionCar, gang } = H;

  return {
    // =========================================================== 67
    67: {
      title: 'Crane View', atmo: 'day', target: 480,
      brief: 'The big one: Navapur Central Bank. A construction crane stands in the bank square. Slip past the guard, climb the crane and photograph the 4 ways into the bank from the top: front door, side door, roof ladder, guard post.',
      next: 'Every heist needs wheels.',
      build: (g, m) => {
        const X = -32, Z = -33, gy = g.world.groundAt(X, Z), TOP = 22;
        addMesh(g, m, mergeParts([part(BOX, 0xf2c21b, 0, TOP / 2, 0, 1.4, TOP, 1.4), part(BOX, 0x5a5d62, 0, 0.4, 0, 4, 0.8, 4), part(BOX, 0x1d2b3a, 0, TOP + 1.3, 0, 2.4, 2.2, 2.4),
          part(BOX, 0xf2c21b, 0, TOP + 2.8, 6, 0.9, 0.9, 16), part(BOX, 0xf2c21b, 0, TOP + 2.8, -3, 0.9, 0.9, 6), part(BOX, 0x5a5d62, 0, TOP + 2.2, -5.5, 1.6, 1.6, 1.6),
          part(BOX, 0x222222, 0, TOP - 2, 12, 0.05, 9, 0.05), part(BOX, 0x333333, 0, TOP - 6.6, 12, 1.2, 0.4, 0.4)]), X, gy, Z);
        slab(g, m, X, Z, 3.2, 3.2, gy + TOP, 0x5a5d62, 0.3, { solid: false });
        ladder(g, m, X, Z - 1.2, 0, TOP);
        m.vars.crane = { X, Z, top: gy + TOP, gy };
        // the 4 ways in, as things you can see
        addMesh(g, m, mergeParts([part(BOX, 0xc9a13b, 0, 1.6, 0, 3.0, 3.2, 0.3), part(BOX, 0x3d2a17, 0, 1.4, 0.05, 2.2, 2.8, 0.3)]), -37.5, gy, -29);
        addMesh(g, m, mergeParts([part(BOX, 0x8a8d92, 0, 1.2, 0, 0.3, 2.4, 1.4)]), -46.2, gy, -37.5);
        ladder(g, m, -28.9, -48, PI / 2, 14);
        addMesh(g, m, mergeParts([part(BOX, 0x2e6fb0, 0, 1.2, 0, 1.6, 2.4, 1.6), part(BOX, 0xbfe6ff, 0, 1.6, 0.81, 1.2, 0.7, 0.02), part(BOX, 0xd9302f, 0, 2.5, 0, 1.8, 0.2, 1.8)]), -45, gy, -27);
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Navapur Central Bank. Gold for a hundred years. One job, and we never steal again.', 'There is a crane right in the bank square. From the top you can see every way in.'], 'Every plan starts with a view.'],
        site: 'the crane in the Central Bank square', siteXZ: [-37.5, -24], heat: 1, stash: ['hideout'], loot: 'the photos',
        end: ['SALIM', 'm_jacket', 'The side door has no camera - that is our way in. Now every heist needs wheels.'],
      },
      steps: () => [
        act((g, m) => { K.guards(g, m, [[-36, -40, 0, [[-36, -40], [-28, -40]]]], null, { group: 'cg', model: 'police' }); }),
        climb({ x: -32, z: -34.4, to: (m) => [-32, -33, m.vars.crane.top], time: 3, text: 'Sneak past the bank guard and climb the crane (tap CLIMB at the ladder)' }),
        act((g) => { g.hud.showBig('WHAT A VIEW!', '#ffc531', 1.4); g.hud.toast('Turn the camera and look down at the bank'); }),
        photoHigh([{ x: -37.5, y: 2, z: -29, label: 'FRONT DOOR' }, { x: -46.2, y: 1.6, z: -37.5, label: 'SIDE DOOR' }, { x: -28.9, y: 6, z: -48, label: 'ROOF LADDER' }, { x: -45, y: 1.6, z: -27, label: 'GUARD POST' }],
          'Photograph the 4 ways into the bank from the crane top'),
        climb({ x: -32, z: -33, button: 'CLIMB DOWN', to: (m) => [-32, -35.4, m.vars.crane.gy + 0.05], time: 2.5, text: 'Climb back down the crane (tap CLIMB DOWN)' }),
        goTo(-37.5, -12, 3, 'Walk out of the bank square calmly (north side)', { foot: true }),
      ],
      onAlert: (g, m) => { if (!m.vars.al) { m.vars.al = true; g.dispatch.setStars(2, undefined, undefined, true); } },
      clean: (g, m) => !m.vars.al,
    },

    // =========================================================== 68
    68: {
      title: 'Wheels for the Job', atmo: 'day', target: 720,
      brief: 'Steal a fast getaway car, a crew van and a speedboat - and hide each one under a tarp before anyone sees: the car in the tent by Ravi\'s garage, the van in the old warehouse yard, the boat in the boathouse on the coast.',
      next: 'The bank manager\'s key card...',
      build: (g, m) => {
        tent(g, m, -68.5, -52, 0, 3.2, 6, 0x6b4a2a);
        tent(g, m, -33, 34, PI / 2, 3.4, 6.4, 0x2e5e45);
        const gy = -0.4;
        addMesh(g, m, mergeParts([part(BOX, 0x6b4a2a, -4, 2, 0, 0.3, 5, 9), part(BOX, 0x6b4a2a, 4, 2, 0, 0.3, 5, 9), part(BOX, 0x4a3420, 0, 4.6, 0, 9, 0.3, 9.6), part(BOX, 0x6b4a2a, 0, 2, -4.5, 8, 5, 0.3)]), 100, gy, -254.5);
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['For the bank job we need three rides: a fast car, a van for the gold and a speedboat.', 'Steal them - and hide each one under a tarp. Nobody must see them before the big day.'], 'Three rides, three tarps.'],
        noSite: true, siteXZ: [-118, -78], heat: 2, stash: ['hideout'], loot: 'nothing',
        end: ['RAVI', 'ravi', 'Car, van, boat - all hidden. Now the bank manager\'s key card.'],
      },
      steps: () => {
        const cover = (name, what) => [
          holdButton({ at: (m) => [m.vars[name].x, m.vars[name].z], r: 3.6, sec: 2, button: 'COVER', icon: '&#9978;', doing: 'PULLING THE TARP OVER', text: `Get out and hold COVER to hide the ${what} under a tarp`, how: 'holdbtn' }),
          act((g, m) => { const c = m.vars[name]; c.parked = true; c.hold = true; m.vars.tarps = (m.vars.tarps || 0) + 1; tarpOver(g, m, c); g.hud.showBig(`${what.toUpperCase()} HIDDEN ${m.vars.tarps} / 3`, '#4dff66', 1.3); g.rewards.addCash(600, `${what.toUpperCase()} HIDDEN`, 'bonus'); }),
        ];
        return [
          act((g, m) => { parkedCar(g, m, 'sports', 0x1d1e22, -118, -81.3, PI / 2, 'car'); parkedCar(g, m, 'van', 0xc9ccd1, -156.3, -40, 0, 'van'); }),
          getIn('car', 'Steal the black getaway car on the west road (walk up, tap ENTER)'),
          K.deliver('car', -68.5, -52, 4, 'Drive the car into the tent by Ravi\'s garage', { minHealth: 50, carText: 'Get back in the black car (walk up, tap ENTER)' }),
          ...cover('car', 'getaway car'),
          getIn('van', 'Steal the grey crew van near the west bazaar road (walk up, tap ENTER)'),
          K.deliver('van', -33, 34, 4, 'Drive the van into the tent in the old warehouse yard', { minHealth: 50, carText: 'Get back in the van (walk up, tap ENTER)' }),
          ...cover('van', 'van'),
          goTo(150, -253, 3, 'Walk to the end of the docks jetty where the speedboat is tied', { foot: true }),
          act((g, m) => { const b = parkedCar(g, m, 'boat', 0xf4f4f4, 150, -255.5, -PI / 2, 'boat'); g.placePlayer(150, -252.5, -PI / 2); g.driving.enter(b); g.camera3p.snapBehind(); g.hud.showBig('JUMPED INTO THE BOAT!', '#ffc531', 1.2); }),
          K.deliver('boat', 100, -255.5, 6, 'Steer the speedboat west along the beach into the old boathouse', { carText: 'Get back in the boat' }),
          act((g, m) => {
            const c = m.vars.boat; g.driving.exit(true); c.parked = true; c.hold = true; tarpOver(g, m, c);
            putOn(g, 100, -247, g.world.groundAt(100, -247) + 0.05);
            m.vars.tarps = (m.vars.tarps || 0) + 1; g.hud.showBig('BOAT HIDDEN 3 / 3', '#4dff66', 1.3); g.rewards.addCash(600, 'BOAT HIDDEN', 'bonus');
          }),
          say([['SUNNY (phone)', 'Three rides, three tarps. The bank will never know what hit it!']]),
        ];
      },
    },

    // =========================================================== 69
    69: {
      title: 'Stadium Key Card', atmo: 'day', target: 540,
      brief: 'The bank manager Mr. Pillai never misses a cricket match - and his key card is in his back pocket. Sit behind him in the stand. When a batsman hits a SIX the whole crowd jumps up: that is the only moment to lift the card.',
      next: 'The drill for the vault is on a tunnel machine...',
      build: (g, m) => {
        const tiers = [[-91, 0.42], [-89, 0.84], [-87, 1.26]];
        m.vars.tiers = tiers.map(([x, top]) => slab(g, m, x, 37.5, 2.0, 26, g.world.groundAt(x, 37.5) + top, [0x8a8d92, 0x9a9da2, 0xaaadb2][Math.round(top / 0.42) - 1], top + 0.05).p.top);
        addMesh(g, m, mergeParts([part(BOX, 0x1f6fb2, 0, 4.2, 0, 7, 0.2, 27), part(BOX, 0xd8d2c4, -3.4, 2.1, -13, 0.2, 4.2, 0.2), part(BOX, 0xd8d2c4, -3.4, 2.1, 13, 0.2, 4.2, 0.2), part(BOX, 0xd8d2c4, 3.4, 2.1, -13, 0.2, 4.2, 0.2), part(BOX, 0xd8d2c4, 3.4, 2.1, 13, 0.2, 4.2, 0.2)]), -89, g.world.groundAt(-89, 37.5), 37.5);
        // the crowd: 3 rows, sitting; the manager sits in row 2
        m.vars.crowd = [];
        [-91, -89, -87].forEach((x, r) => { for (let i = 0; i < 7; i++) { const z = 27 + i * 3.3 + (r % 2) * 1.2; if (r === 1 && i === 3) continue; const p = K.person(g, m, x, z, -PI / 2, null, { gesture: 'sit' }); p.calm = true; p.fixedY = m.vars.tiers[r]; p.groundY = p.fixedY; m.vars.crowd.push(p); } });
        const mgr = K.person(g, m, -88.6, 37.4, -PI / 2, 'm_office', { gesture: 'sit' }); mgr.calm = true; mgr.fixedY = m.vars.tiers[1]; mgr.groundY = mgr.fixedY; m.vars.mgr = mgr;
        // the match on the field
        addMesh(g, m, mergeParts([part(BOX, 0xd8c8a0, 0, 0.02, 0, 2.6, 0.03, 20), part(BOX, 0xeeeeee, 0, 0.45, -9, 0.3, 0.9, 0.06), part(BOX, 0xeeeeee, 0, 0.45, 9, 0.3, 0.9, 0.06)]), -125, g.world.groundAt(-125, 24), 24);
        for (const [x, z, gs] of [[-125, 32.5, 'wait'], [-125, 15, 'wait'], [-132, 26, 'look'], [-118, 40, 'look'], [-135, 42, 'wait']]) { const p = K.person(g, m, x, z, PI, null, { gesture: gs }); p.calm = true; }
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['Mr. Pillai, the bank manager, never misses a match. Card in his back pocket.', 'He feels everything. Only when the crowd jumps up for a SIX will he not notice.'], 'Light fingers, big hits.'],
        site: 'the cricket stand in Lotus Park', siteXZ: [-97, 37.5], heat: 1, stash: ['garage'], loot: 'the key card',
        end: ['RAVI', 'ravi', 'Key card cloned! Now the drill for the vault... it is on the metro tunnel machine.'],
      },
      steps: () => [
        goTo(-87.2, 37.4, 1.2, 'Climb the stand from the front (step by step) and stand right behind Mr. Pillai in row 3', { foot: true }),
        {
          label: 'Wait for a SIX - when the crowd jumps up, hold LIFT behind Mr. Pillai', how: 'rob',
          start: (g, m) => { m.vars.sixT = 7; m.vars.up = 0; m.vars.liftT = 0; m.vars.sus = 0; g.setSpecial({ label: 'LIFT', icon: '&#128176;' }); m.objective('Wait for a SIX - when the crowd jumps up, hold LIFT behind Mr. Pillai'); },
          update: (g, m, dt) => {
            const P = g.player, mg = m.vars.mgr;
            m.vars.sixT -= dt;
            if (m.vars.sixT <= 0 && m.vars.up <= 0) { m.vars.up = 4.5; m.vars.sixT = 12 + Math.random() * 5; g.hud.showBig('SIX! THE CROWD JUMPS UP!', '#ffc531', 1.4); g.audio.thump(0.5, 300, 0.05); for (const p of [...m.vars.crowd, mg]) p.rig.setGesture('cheer'); }
            if (m.vars.up > 0) { m.vars.up -= dt; if (m.vars.up <= 0) for (const p of [...m.vars.crowd, mg]) p.rig.setGesture('sit'); }
            const behind = !P.inCar && dist(P.x, P.z, mg.x, mg.z) < 1.9 && P.x > mg.x + 0.4;
            const held = g.special && g.special.held;
            $('btn-special').classList.toggle('pulse', behind && m.vars.up > 0 && !held);
            if (behind && held) {
              if (m.vars.up > 0) m.vars.liftT += dt;
              else if (!m.vars.felt) { m.vars.felt = true; m.vars.sus++; g.say([['MR. PILLAI', m.vars.sus >= 2 ? 'THIEF! Security!' : 'Hm? Who is touching my pocket?']]); if (m.vars.sus >= 2) { m.fail('Pillai caught you. He will change the codes!'); return false; } }
            } else m.vars.felt = false;
            g.hud.setProgress(m.vars.up > 0 ? (behind ? 'NOW! Hold LIFT' : 'SIX! Get behind him NOW') : behind ? `Wait for a six... (${Math.ceil(m.vars.sixT)}s)` : 'Stand behind Mr. Pillai (row 3)', m.vars.liftT / 1.2, m.vars.up > 0 ? '#7dff8a' : '#ffc531');
            return m.vars.liftT >= 1.2;
          },
          end: (g, m) => { g.setSpecial(null); g.hud.hideProgress(); },
        },
        act((g) => { g.hud.showBig('KEY CARD LIFTED!', '#4dff66', 1.6); g.rewards.event('LIGHT FINGERS', 900, 50); }),
        goTo(-80, 14, 3, 'Walk out of the stadium calmly (south-east gate)', { foot: true }),
      ],
      clean: (g, m) => !(m.vars.sus > 0),
    },

    // =========================================================== 70
    70: {
      title: 'Metro Tunnel Drill', atmo: 'night', target: 540,
      unbuild: (g) => { g.player.plat = null; },
      brief: 'The diamond drill for the vault rides on the back of the metro tunnel machine at the mela ground. Dress as a worker, jump onto the machine as it crawls towards the tunnel, unbolt the drill - and jump off before it disappears into the tunnel.',
      next: 'Someone is following your crew...',
      build: (g, m) => {
        const X = -20, Z0 = 166, gy = g.world.groundAt(X, 190);
        const bars = [];
        for (let z = 160; z <= 210; z += 4) for (const dx of [-3.4, 3.4]) bars.push(part(BOX, 0xd8d2c4, X + dx, 0.45, z, 0.5, 0.9, 3.2), part(BOX, 0xd9302f, X + dx, 0.92, z, 0.52, 0.1, 3.2));
        addMesh(g, m, mergeParts(bars), 0, gy, 0);
        addMesh(g, m, mergeParts([part(BOX, 0x8a8d92, -6, 3.5, 0, 6, 7, 1.2), part(BOX, 0x8a8d92, 6, 3.5, 0, 6, 7, 1.2), part(BOX, 0x8a8d92, 0, 6.2, 0, 6, 1.6, 1.2),
          part(CYL, 0x111111, 0, 2.6, -0.62, 2.6, 0.06, 2.6, PI / 2, 0, 0)]), X, gy, 212.6);
        const T = { x: X, z: Z0, gy, top: gy + 2.35, v: 0.75, go: false };
        T.G = new THREE.Group(); T.G.position.set(X, gy, Z0);
        T.G.add(new THREE.Mesh(mergeParts([part(CYL, 0xf2c21b, 0, 2.1, 0, 2.1, 9, 2.1, PI / 2, 0, 0), part(BOX, 0x5a5d62, 0, 2.3, -1, 2.6, 0.1, 6), part(BOX, 0x2b2f36, 0, 0.3, -2, 3.6, 0.6, 7)]), vertexColorMaterial));
        T.head = new THREE.Mesh(mergeParts([part(CYL, 0x5a5d62, 0, 0, 0, 2.3, 0.5, 2.3, PI / 2, 0, 0), ...[0, 1, 2, 3, 4, 5].map((i) => part(BOX, 0xaaaaaa, Math.cos(i) * 1.2, Math.sin(i) * 1.2, 0.3, 0.3, 0.3, 0.3))]), vertexColorMaterial);
        T.head.position.set(0, 2.1, 4.7); T.G.add(T.head);
        T.drill = new THREE.Mesh(mergeParts([part(BOX, 0xff8c1a, 0, 0.45, 0, 0.8, 0.9, 1.2), part(CYL, 0xbfbfbf, 0, 0.45, 0.9, 0.12, 0.8, 0.12, PI / 2, 0, 0)]), vertexColorMaterial);
        T.drill.position.set(0, 2.35, 1.2); T.G.add(T.drill);
        g.scene.add(T.G); m.track(T.G);
        T.deck = g.platforms.add({ x: X, z: Z0, w: 2.4, d: 5.5, top: T.top, thick: 0.3, solid: false, tag: 'tbm', move: () => ({ x: T.x, z: T.z - 0.8, top: T.top }) });
        anim(m, (dt) => { if (T.go && !T.stop) { T.z = Math.min(206, T.z + T.v * dt); T.G.position.z = T.z; T.head.rotation.z += dt * 2.5; } });
        m.vars.T = T;
        parkedCar(g, m, 'van', 0xc9ccd1, -32, 166, 0, 'van');
      },
      watch: (g, m) => {
        const T = m.vars.T; if (!T || !m.inJob) return;
        if (T.z >= 206 && !m.vars.gotOff) {
          const P = g.player;
          if (P.plat && P.plat.tag === 'tbm') { putOn(g, T.x + 4.5, T.z - 3, T.gy + 0.05); P.takeDamage(10, T.x, T.z); }
          if (!m.vars.unbolted) m.fail('The tunnel machine carried the drill into the tunnel');
          else m.vars.gotOff = true;
        }
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['The vault needs a diamond drill. The metro company has one - on the back of their tunnel machine.', 'It crawls into the new tunnel at the mela ground tonight. Get on, unbolt it, get off - fast.'], 'A drill on a moving machine. Easy.'],
        site: 'the metro tunnel works at the mela ground', siteXZ: [-26, 160], heat: 1, stash: ['hideout'], loot: 'the diamond drill',
        end: ['SALIM', 'm_jacket', 'The drill is ours! But Ravi says someone is following the crew van...'],
      },
      steps: () => [
        K.disguise('m_worker', 'worker', 'METRO WORKER'),
        act((g, m) => {
          K.guards(g, m, [[-27, 176, 0, [[-27, 176], [-27, 202]]], [-13, 198, PI, [[-13, 198], [-13, 172]]]], 'worker', { group: 'tg', model: 'm_worker' });
          m.vars.T.go = true; g.hud.showBig('THE MACHINE IS MOVING!', '#ffc531', 1.4);
        }),
        boardMoving({ text: 'Walk next to the tunnel machine and tap JUMP ON (before it reaches the tunnel)', button: 'JUMP ON', reach: 3.8, big: 'ON THE MACHINE!',
          target: (m) => { const T = m.vars.T; return { x: T.x, z: T.z - 0.8, y: T.top, yaw: 0, speed: T.v }; } }),
        holdButton({ at: (m) => [m.vars.T.x, m.vars.T.z + 1.2], r: 2.4, sec: 4, button: 'UNBOLT', icon: '&#128295;', doing: 'UNBOLTING THE DIAMOND DRILL', text: 'Hold UNBOLT to free the diamond drill on its back', how: 'plant' }),
        act((g, m) => { m.vars.unbolted = true; m.vars.T.drill.visible = false; g.hud.showBig('GOT THE DRILL!', '#4dff66', 1.3); g.hud.toast('Now jump off - before the tunnel!'); }),
        waitFor('Jump off the machine before it enters the tunnel!', (g, m) => { const P = g.player; if (P.y < 1.2 && !(P.plat && P.plat.tag === 'tbm')) { m.vars.gotOff = true; return true; } return false; }),
        goTo(-32, 162, 3, 'Carry the drill to the crew van by the road (yellow marker)', { foot: true }),
        act((g) => { g.hud.popup('DRILL LOADED', 'bonus'); }),
        K.undisguise(),
      ],
      onAlert: (g, m) => { if (!m.vars.al) { m.vars.al = true; g.hud.toast('A guard saw you - run for it!'); } },
      clean: (g, m) => !m.vars.al,
    },

    // =========================================================== 71
    71: {
      title: 'Mirror Twist', atmo: 'day', target: 600,
      unbuild: (g) => { if (g.player.outfit) g.player.setOutfit(null); $('disguise-badge').classList.add('hidden'); },
      brief: 'MEANWHILE... You play as Inspector Meera, the one honest cop in Navapur. Tail Vikram\'s crew van to their secret base, search it - and discover who the real criminal in this city is.',
      next: 'Heist day needs the police far away...',
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Bhai, a lady inspector is asking about us. Inspector Meera. She is honest - dangerous.', 'Sunny is driving the van to the old printing press. Let\'s see if she follows...'], 'Meera, hmm...'],
        noSite: true, siteXZ: [-112.5, 108], heat: 0, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'Meera called you? And she knows about the Commissioner? Then heist day... we have a friend.'],
      },
      steps: () => [
        act((g, m) => {
          g.placePlayer(-112.5, 108, PI / 2);
          g.player.setOutfit('f_coat');
          const b = $('disguise-badge'); b.textContent = 'PLAYING AS: INSPECTOR MEERA'; b.classList.remove('hidden');
          g.hud.showBig('MEANWHILE... INSPECTOR MEERA', '#5ab4ff', 2.2);
          parkedCar(g, m, 'police', 0xffffff, -108, 104, PI / 2, 'jeep');
          missionCar(g, m, 'van', 0xc9ccd1, { mode: 'tail', name: 'crew', speed: 12, dest: { x: 187.5, z: -147.75 }, destDir: { x: 1, z: 0 }, health: 400 }, { node: true, x: -60, z: 77.25, hx: 1, hz: 0 });
        }),
        say([['MEERA', 'Vikram\'s crew. Always one step ahead of us... and always the Commissioner\'s enemies. Why?']]),
        getIn('jeep', 'Get in your police jeep - you are Inspector Meera (walk up, tap ENTER)'),
        tail('crew', 10, 75, 'Tail the crew van to their base - not too close, not too far'),
        act((g, m) => { const c = m.vars.crew; c.parked = true; c.hold = true; g.hud.showBig('THEIR BASE: THE OLD PRINTING PRESS', '#5ab4ff', 1.6); g.hud.toast('The van stopped by the printing press - search the courtyard on foot'); }),
        collect('ev', [[184, -118], [190, -106], [195, -116]], 'Search the printing press: find the 3 files (on foot)', { type: 'intel', car: false }),
        say([['MEERA', 'Payments... to Rana, to Neta, to Kapoor, to Chhota Babu. Every one signed by... the COMMISSIONER?']], true),
        act((g) => { g.slowmo(1.4, 0.3); g.hud.showBig('THE COMMISSIONER IS CORRUPT', '#ff4438', 2.6); g.audio.thunder(0.4); }),
        say([['MEERA (phone)', 'Vikram? Inspector Meera. I know what you are. And now I know what HE is. Let\'s talk.']], true),
        act((g) => { g.player.setOutfit(null); $('disguise-badge').classList.add('hidden'); g.hud.showBig('BACK TO VIKRAM', '#ffc531', 1.4); }),
      ],
    },

    // =========================================================== 72
    72: {
      title: 'Buffalo Jam', atmo: 'day', target: 540,
      unbuild: (g) => { for (const c of g.cars) if (c.buffHold) { c.buffHold = false; c.hold = false; } },
      brief: 'On heist day the police jeeps from the west station must not reach the bank. Open Gopal\'s tabela, herd his buffaloes onto the main road - walk behind them, they move away from you - and watch the police jeeps get stuck.',
      next: 'HEIST DAY.',
      build: (g, m) => {
        const X = -130, Z = 16, gy = g.world.groundAt(X, Z);
        addMesh(g, m, mergeParts([part(BOX, 0x8a6a4a, -6, 1.6, 0, 0.2, 3.2, 8), part(BOX, 0x8a6a4a, 6, 1.6, 0, 0.2, 3.2, 8), part(BOX, 0x8a6a4a, 0, 1.6, 4, 12, 3.2, 0.2), part(BOX, 0x6b4a2a, 0, 3.3, 0, 13, 0.2, 9),
          part(BOX, 0x8a6a4a, -3.8, 0.6, -4, 4.4, 1.2, 0.12), part(BOX, 0x8a6a4a, 3.8, 0.6, -4, 4.4, 1.2, 0.12)]), X, gy, Z);
        m.vars.gate = addMesh(g, m, mergeParts([part(BOX, 0xb08a5a, 0, 0.6, 0, 3.2, 1.2, 0.1)]), X, gy, Z - 4);
        m.vars.herd = [];
        for (let i = 0; i < 8; i++) {
          const mesh = addMesh(g, m, BUFFALO, X - 4 + (i % 4) * 2.6, gy, Z - 1 + Math.floor(i / 4) * 3, PI + (Math.random() - 0.5) * 0.6);
          m.vars.herd.push({ mesh, x: mesh.position.x, z: mesh.position.z, slot: { x: X - 6 + (i % 4) * 4, z: Math.floor(i / 4) ? 2.6 : -2.6 }, ph: i });
        }
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['On heist day the police jeeps from the west station must not reach the bank.', 'Gopal\'s buffaloes! Nothing stops traffic in Navapur like a herd of buffaloes on the road.'], 'Bhains ki shakti!'],
        site: 'Gopal\'s tabela in Lotus Park', siteXZ: [-130, 4], heat: 1, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'The jeeps are still stuck behind the buffaloes! Tomorrow... HEIST DAY.'],
      },
      steps: () => [
        holdButton({ at: [-130, 11.5], r: 2.4, sec: 2, button: 'OPEN', icon: '&#128682;', doing: 'OPENING THE TABELA GATE', text: 'Hold OPEN at the tabela gate', how: 'holdbtn' }),
        act((g, m) => { m.vars.gate.visible = false; g.hud.toast('Walk behind the buffaloes - they move away from you'); }),
        {
          label: 'Herd the buffaloes onto the main road - walk behind them', how: 'herd',
          start: (g, m) => m.objective('Herd the buffaloes onto the main road - walk behind them'),
          update: (g, m, dt) => {
            const P = g.player; let on = 0;
            for (const b of m.vars.herd) {
              const d = dist(P.x, P.z, b.x, b.z), ds = dist(b.x, b.z, b.slot.x, b.slot.z);
              if (ds < 1.2) { on++; b.mesh.position.y = g.world.groundAt(b.x, b.z) + Math.abs(Math.sin(g.time * 1.2 + b.ph)) * 0.03; continue; }
              if (d < 10 && !P.inCar) {
                const yaw = yawOf(b.slot.x - b.x, b.slot.z - b.z), sp = d < 5 ? 1.9 : 1.2;
                b.x += Math.sin(yaw) * sp * dt; b.z += Math.cos(yaw) * sp * dt;
                b.mesh.rotation.y = yaw; b.mesh.position.set(b.x, g.world.groundAt(b.x, b.z) + Math.abs(Math.sin(g.time * 6 + b.ph)) * 0.08, b.z);
              }
            }
            // traffic stops for the herd
            for (const c of g.cars) { if (c.isPolice || c.missionCar || c.playerControlled) continue; const near2 = Math.abs(c.z) < 12 && Math.abs(c.x + 130) < 16; if (near2 && !c.buffHold) { c.buffHold = true; c.hold = true; } }
            const far = m.vars.herd.find((b) => dist(b.x, b.z, b.slot.x, b.slot.z) >= 1.2);
            if (far) m.marker(far.x, far.z, 1.5, true);
            g.hud.setProgress(`BUFFALOES ON THE ROAD: ${on} / 8`, on / 8, '#ffc531');
            return on >= 8;
          },
          end: (g, m) => { g.hud.hideProgress(); m.marker(null); },
        },
        act((g, m) => {
          g.hud.showBig('ROAD BLOCKED!', '#ffc531', 1.4);
          m.vars.jeeps = [0, 1, 2].map((i) => missionCar(g, m, 'police', 0xffffff, { mode: 'tail', speed: 16, dest: { x: -40, z: 2.25 }, health: 300 }, { node: true, x: -205 - i * 14, z: 2.25, hx: 1, hz: 0 }));
          for (const j of m.vars.jeeps) j.obeySignals = false;
          g.say([['POLICE RADIO', 'All jeeps to the Central Bank, fast!']]);
        }),
        waitFor('Watch the police jeeps get stuck behind the buffaloes', (g, m, dt) => {
          let stuck = 0;
          for (const j of m.vars.jeeps) { if (Math.abs(j.z) < 10 && j.x > -160 && j.x < -110) { if (!j.hold) { j.hold = true; g.audio.horn(0.9); } stuck++; } }
          m.vars.waitT = (m.vars.waitT || 0) + (dt || 0.016);
          return stuck >= 3 || m.vars.waitT > 45;
        }),
        act((g) => { g.slowmo(1.2, 0.3); g.hud.showBig('POLICE STUCK BEHIND THE BUFFALOES!', '#ffc531', 2.2); g.rewards.event('BUFFALO JAM', 1200, 60); g.say([['GOPAL', 'Arre, my Rani never moves for anyone. Not even the police!']]); }),
      ],
    },

    // =========================================================== 73 (kept)
    73: { keepCore: true, title: 'Heist Day', target: 720,
      A: { meet: ['hideout', 'SALIM', 'm_jacket', ['This is it, bhai. Heist day. The police are stuck behind buffaloes.', 'Quiet as cleaners through the service way - or loud, holding the vault while the drill works. Your call.'], 'For Navapur.'],
        site: 'Central Bank', siteXZ: [-37.5, -2], heat: 0, stash: ['garage'], loot: 'the gold',
        end: ['RAVI', 'ravi', 'THE GOLD IS OURS! Now every police car in Navapur is coming. To the docks!'] } },

    // =========================================================== 74
    74: {
      title: 'Drawbridge Getaway', atmo: 'day', target: 420,
      unbuild: (g, m) => { removeRamps(g, m); },
      brief: 'Five stars, every police car in Navapur and a van full of gold. Race east along Marine Drive to the docks - the harbour bridge is opening in front of you. Do not brake: JUMP it, and the police are left behind.',
      next: 'Sunny has a speedboat waiting... but for whom?',
      build: (g, m) => {
        const y0 = g.world.groundAt(110, -225) + 0.02;
        const mk = (hx, dir) => { const r = { x: hx, z: -225, fx: dir, fz: 0, len: 10, h: 0, w: 9, y0 }; g.world.ramps.push(r); (m.vars.__ramps = m.vars.__ramps || []).push(r); return r; };
        const leaf = (hx, dir) => { const G = new THREE.Group(); G.position.set(hx, y0, -225); G.add(new THREE.Mesh(mergeParts([part(BOX, 0x5a5d62, dir * 5, -0.2, 0, 10, 0.4, 9), part(BOX, 0xffc531, dir * 9.6, 0.02, 0, 0.6, 0.04, 9), part(BOX, 0xd9302f, dir * 5, 0.4, 4.4, 10, 0.8, 0.2), part(BOX, 0xd9302f, dir * 5, 0.4, -4.4, 10, 0.8, 0.2)]), vertexColorMaterial)); g.scene.add(G); m.track(G); return G; };
        const B = { rA: mk(99, 1), rB: mk(127, -1), A: leaf(99, 1), Bm: leaf(127, -1), open: 0, t: 0, y0 };
        B.water = addMesh(g, m, mergeParts([part(BOX, 0x1f5f8b, 0, 0, 0, 8, 0.06, 9)]), 113, y0 + 0.03, -225); B.water.visible = false;
        addMesh(g, m, mergeParts([part(BOX, 0x8a8d92, 0, 4, 0, 1.2, 8, 1.2), part(BOX, 0x8a8d92, 0, 8.4, 0, 1.6, 0.8, 1.6)]), 99, y0, -230.5);
        addMesh(g, m, mergeParts([part(BOX, 0x8a8d92, 0, 4, 0, 1.2, 8, 1.2), part(BOX, 0x8a8d92, 0, 8.4, 0, 1.6, 0.8, 1.6)]), 127, y0, -230.5);
        m.vars.B = B;
      },
      watch: (g, m, dt) => {
        const B = m.vars.B; if (!B || !m.inJob) return;
        const T = g.dispatch.target;
        if (!B.opening && T.x > 15 && Math.abs(T.z + 225) < 30) { B.opening = true; g.hud.showBig('THE BRIDGE IS OPENING!', '#ff4438', 1.4); g.audio.warnBeep(3, 1); }
        if (B.opening) { B.t += dt; B.open = Math.min(1, B.t / 7); }
        const ang = B.open * 0.4, h = 10 * Math.sin(ang);
        B.rA.h = h; B.rB.h = h; B.A.rotation.z = ang; B.Bm.rotation.z = -ang; B.water.visible = B.open > 0.02;
        const car = g.player.inCar ? g.driving.car : null;
        if (car && B.open > 0.05 && car.x > 109.5 && car.x < 116.5 && Math.abs(car.z + 225) < 4.5 && !g.driving.air && car.y < B.y0 + 0.6 && !m.vars.splash) {
          m.vars.splash = true; g.fx.splash(car.x, B.y0, car.z); g.hud.showBig('SPLASH!', '#6fd3ff', 1.5); m.fail('The van fell into the harbour - full speed at the bridge!');
        }
        if (!m.vars.jumped && T.x > 128 && Math.abs(T.z + 225) < 8) {
          m.vars.jumped = true; g.slowmo(1.4, 0.3); g.hud.showBig('THEY CAN\'T FOLLOW YOU!', '#ffc531', 2); g.rewards.event('DRAWBRIDGE JUMP', 2500, 120);
          g.dispatch.clear(true);
        }
        if (m.vars.jumped) for (const c of g.policeCars) if (c.x < 110 && Math.abs(c.z + 225) < 12) { c.speed = 0; c.hold = true; }
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Every police car in Navapur is coming for the gold van. Five stars, bhai.', 'Marine Drive to the docks. The harbour bridge opens at noon - do NOT brake. Jump it.'], 'Hold on to the gold.'],
        noSite: true, siteXZ: [-20, -222.75], heat: 0, stash: ['docks'], loot: 'the gold van',
        end: ['SUNNY', 'm_red', 'Thanks for the gold, bhai. The speedboat is ready... for me.'],
      },
      steps: () => [
        act((g, m) => {
          const v = parkedCar(g, m, 'van', 0xc9ccd1, -20, -222.75, PI / 2, 'van'); v.health = 300; v.maxHealth = 300;
          g.placePlayer(-20, -219.5, PI / 2); g.driving.enter(v); g.camera3p.snapBehind();
          g.dispatch.setStars(5, undefined, undefined, true);
          g.hud.showBig('FIVE STARS!', '#ff4438', 1.6);
        }),
        checkpoints({ car: true, text: 'Race east along Marine Drive and JUMP the opening harbour bridge (full speed!)', carText: 'Get back in the gold van (walk up, tap ENTER)',
          cps: [[60, -225, 9, 'MARINE DRIVE'], [135, -225, 9, 'OVER THE HARBOUR BRIDGE']] }),
        K.deliver('van', 150, -225, 8, 'Drive the gold to the docks (just ahead)', { carText: 'Get back in the gold van (walk up, tap ENTER)' }),
        act((g) => { g.hud.showBig('AT THE DOCKS!', '#ffc531', 1.6); }),
      ],
    },

    // =========================================================== 75 (kept)
    75: { keepCore: true, title: 'Betrayal', target: 540,
      A: { meet: ['docks', 'RAVI', 'ravi', ['Sunny took the gold and the fast boat!', 'Take the second boat - he is heading west along the coast. The sea is wild tonight.'], 'Sunny, you snake.'],
        site: 'the jetty', siteXZ: [150, -233.5], heat: 0, stash: ['docks', 'promenade'], loot: 'the gold',
        end: ['RAVI', 'ravi', 'The Commissioner has Sunny\'s family. He waits for you at the old clock tower. Tonight it ends.'] } },

    // =========================================================== 76
    76: {
      title: 'Clock Tower', atmo: 'storm', target: 720, chapterEnd: 8,
      unbuild: (g) => { g.player.plat = null; },
      brief: 'The Commissioner - the man behind Rana, Neta, Kapoor and Babu - waits at the top of the old clock tower in Lotus Park, in the storm. Climb floor by floor through his task force. Every hit on him rings the great bell.',
      next: 'THE END... for now. Sagarpet is waiting.',
      build: (g, m) => {
        const X = -97, Z = 52, gy = g.world.groundAt(X, Z);
        const L = [gy, gy + 7, gy + 14, gy + 21];
        const parts = [];
        for (const [dx, dz] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) parts.push(part(BOX, 0x8a7a66, dx, 12.5, dz, 0.9, 25, 0.9));
        for (const y of [7, 14, 21]) parts.push(part(BOX, 0x6b5a46, 0, y - 0.25, -3.9, 8, 0.6, 0.3), part(BOX, 0x6b5a46, 0, y - 0.25, 3.9, 8, 0.6, 0.3), part(BOX, 0x6b5a46, -3.9, y - 0.25, 0, 0.3, 0.6, 8), part(BOX, 0x6b5a46, 3.9, y - 0.25, 0, 0.3, 0.6, 8));
        parts.push(part(BOX, 0x7a6a56, 0, 25.3, 0, 9, 0.6, 9), part(CONE, 0x4a3a2a, 0, 28.5, 0, 6.4, 6, 6.4), part(BOX, 0xffc531, 0, 32, 0, 0.2, 1.6, 0.2));
        for (const [rx, rz, ry] of [[0, -4.1, 0], [0, 4.1, PI], [-4.1, 0, PI / 2], [4.1, 0, -PI / 2]]) {
          parts.push(part(CYL, 0xf4f0e0, rx, 17.5, rz, 1.7, 0.12, 1.7, PI / 2, ry, 0), part(BOX, 0x111111, rx * 0.985, 18.1, rz * 0.985, 0.12, 1.2, 0.08, 0, ry, 0), part(BOX, 0x111111, rx * 0.985, 17.5, rz * 0.985, 0.9, 0.1, 0.08, 0, ry, 0));
        }
        addMesh(g, m, mergeParts(parts), X, gy, Z);
        m.vars.levels = L.slice(1).map((top, i) => slab(g, m, X, Z, 7.4, 7.4, top, [0x5a4a3a, 0x6b5a46, 0x7a6a56][i], 0.4, { solid: false }).p.top);
        ladder(g, m, X, Z - 4.4, 0, 7);
        const rungs = [part(BOX, 0x6b6e73, -0.28, 3.5, 0, 0.06, 7, 0.06), part(BOX, 0x6b6e73, 0.28, 3.5, 0, 0.06, 7, 0.06)];
        for (let y = 0.3; y < 7; y += 0.42) rungs.push(part(BOX, 0x8a8d92, 0, y, 0, 0.56, 0.05, 0.05));
        const RUNGS = mergeParts(rungs);
        addMesh(g, m, RUNGS, X + 2.5, L[1], Z + 3.2); addMesh(g, m, RUNGS, X - 2.5, L[2], Z - 3.2);
        m.vars.bell = addMesh(g, m, mergeParts([part(CONE, 0xb8862b, 0, -0.9, 0, 1.3, 1.8, 1.3), part(CYL, 0x8a6420, 0, -1.85, 0, 1.35, 0.15, 1.35), part(CYL, 0x333333, 0, 0.1, 0, 0.1, 0.4, 0.1)]), X, L[3] + 3.8, Z);
        m.vars.bellT = 0;
        anim(m, (dt) => { m.vars.bellT = Math.max(0, m.vars.bellT - dt); m.vars.bell.rotation.z = Math.sin(m.vars.bellT * 14) * 0.45 * (m.vars.bellT / 1.4); });
        m.vars.TW = { X, Z, L };
      },
      onBossHit: (g, m) => {
        if (g.time - (m.vars.lastBell ?? -9) < 0.4) return;
        m.vars.lastBell = g.time; m.vars.bellT = 1.4;
        let ok = false; try { ok = g.audio.play('bell', { vol: 0.95, vary: 0.03 }); } catch (e) { ok = false; }
        if (!ok) { try { g.audio.chime(1); } catch (e) { /* no sound */ } }
        g.hud.popup('DONGGG!', 'combo'); g.camera3p.shake(0.25);
      },
      watch: (g, m) => {
        const TW = m.vars.TW; if (!TW || !m.inJob) return;
        const P = g.player, lv = m.vars.lv || 0;
        if (lv > 0 && !P.inCar && P.y < m.vars.levels[lv - 1] - 2.5) { putOn(g, TW.X - 1.5, TW.Z, m.vars.levels[lv - 1] + 0.1); g.hud.toast('You grabbed the railing and pulled yourself back up!'); }
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['The Commissioner owns every cop in Navapur - and he is waiting at the top of the old clock tower.', 'His task force holds every floor. Inspector Meera has the arrest papers ready. Bring him down.'], 'Tonight Navapur gets a new king.'],
        site: 'the old clock tower in Lotus Park', siteXZ: [-97, 43], heat: 4, stash: ['garage'], loot: 'the Commissioner\'s badge',
        end: ['RAVI', 'ravi', 'King of Navapur! Meera arrested the Commissioner. But I hear Sagarpet has a lot of gold...'],
      },
      steps: () => {
        const spawnFloor = (g, m, k, pts) => { const top = m.vars.levels[k - 1]; for (const [dx, dz] of pts) { const o = g.spawnOfficer(m.vars.TW.X + dx, m.vars.TW.Z + dz, 0, null, { gang: true, hostile: true, model: 'swat', weapon: k === 2 ? 'rifle' : 'smg', group: `f${k}`, fixedY: top, anchor: true }); m.track(o); } m.vars[`f${k}N`] = pts.length; };
        return [
          act((g, m) => { g.player.giveWeapon('rifle', 200); g.player.weapon = 'rifle'; spawnFloor(g, m, 1, [[2.5, 2.5], [-2.5, 2]]); spawnFloor(g, m, 2, [[2.5, -2.5], [-2.5, 2.5]]); }),
          say([['THE COMMISSIONER (loudspeaker)', 'Come up, thief. Every floor of this tower is the law. And the law is ME.']]),
          climb({ x: -97, z: 47.6, to: (m) => [-97, 49.5, m.vars.levels[0]], time: 2.2, text: 'Climb to floor 1 of the clock tower (tap CLIMB at the ladder)' }),
          act((g, m) => { m.vars.lv = 1; }),
          killGroup('f1', 'Clear floor 1 of the task force'),
          climb({ x: -94.5, z: 55.2, to: (m) => [-95, 53, m.vars.levels[1]], time: 2.2, text: 'Climb the ladder to floor 2 (north-east corner)' }),
          act((g, m) => { m.vars.lv = 2; }),
          killGroup('f2', 'Clear floor 2 of the task force'),
          climb({ x: -99.5, z: 48.8, to: (m) => [-99, 50.5, m.vars.levels[2]], time: 2.2, text: 'Climb the last ladder to the bell floor (south-west corner)' }),
          act((g, m) => {
            m.vars.lv = 3;
            const b = g.spawnOfficer(-95, 54, PI, null, { gang: true, hostile: true, boss: true, name: 'THE COMMISSIONER', model: 'police', weapon: 'rifle', health: 1300, damage: 1.2, fixedY: m.vars.levels[2], anchor: true });
            m.track(b); m.vars.boss = b; g.audio.thunder(0.6);
          }),
          say([['THE COMMISSIONER', 'You are just a thief, Vikram. I AM the law in Navapur.'], ['VIKRAM', 'Then the law is about to change.']]),
          bossFight('boss', 'Take down THE COMMISSIONER - every hit rings the bell'),
          act((g, m) => { m.vars.bellT = 1.4; try { g.audio.play('bell', { vol: 1 }); } catch (e) { /* no sound */ } g.slowmo(2, 0.25); g.hud.showBig('KING OF NAVAPUR', '#ffc531', 4); g.rewards.event('KING OF NAVAPUR', 5000, 400); }),
          say([['MEERA (radio)', 'Commissioner, you are under arrest. Vikram... thank you. Now disappear before I change my mind.'], ['VIKRAM', 'Free? Ha. I hear Sagarpet has a lot of gold...']], true),
        ];
      },
    },
  };
}

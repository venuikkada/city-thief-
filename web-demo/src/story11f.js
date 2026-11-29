// v11.0 CHAPTER 7: FESTIVAL CITY (boss Rana returns) - missions 57-66.
//  57 Diwali Dhamaka    - defuse 4 bombs among the cracker stalls; the wrong wire sets off a stall
//  58 Patang Baazi      - fly a kite from the rooftop and cut the strings of Rana's spy-camera kites
//  59 Garba Night (kept)
//  60 Gully Cricket     - 6 shots on the beat, the last one smashes the showcase window - grab the trophy
//  61 Bappa Morya (kept)
//  62 Giant Wheel       - ride the turning mela wheel, climb to the key at the very top, leap into the hay
//  63 Rath Yatra Escape - pull the chariot rope with the devotees to blend in while the police search
//  64 Shaadi Crasher (kept)
//  65 Sky Lantern Signal - climb 5 rooftops and release a lantern on each before the countdown ends
//  66 Fireworks Barge   - boss fight on a barge while rockets explode all around
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf } from './util.js';
import { part, mergeParts, BOX, vertexColorMaterial, vertexColorGlow } from './mesh.js';
import { addMesh, anim, slab, ladder, rooftops } from './props11.js';
import { putOn, climb, holdButton, choose3, near } from './kit11.js';

const PI = Math.PI;
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12);
const LOSE = 'Lose the police: stay out of sight for 10 seconds';
const COLORS = [0xe8467c, 0xffc531, 0x2f9e44, 0x1f6fb2, 0xff8c1a, 0x8e44ad, 0xd9302f];

// ---------- chapter props ----------
function crackerStall(seed) {
  const parts = [part(BOX, 0x8a5a2b, 0, 0.45, 0, 2.0, 0.9, 1.1), part(BOX, COLORS[seed % COLORS.length], 0, 2.3, 0, 2.4, 0.08, 1.5),
    part(BOX, 0x5a3a20, -1.05, 1.15, -0.6, 0.06, 2.3, 0.06), part(BOX, 0x5a3a20, 1.05, 1.15, -0.6, 0.06, 2.3, 0.06)];
  for (let i = 0; i < 8; i++) parts.push(part(BOX, COLORS[(seed + i) % COLORS.length], -0.75 + (i % 4) * 0.5, 1.0 + Math.floor(i / 4) * 0.25, -0.1 + (i % 2) * 0.3, 0.32, 0.22, 0.22));
  for (let i = 0; i < 4; i++) parts.push(part(CYL, 0xd9302f, -0.6 + i * 0.4, 1.45, 0.3, 0.05, 0.5, 0.05));   // rockets
  return mergeParts(parts);
}
function bombBox() {
  return mergeParts([part(BOX, 0x2b2f36, 0, 0.18, 0, 0.6, 0.36, 0.4), part(BOX, 0xd9302f, -0.12, 0.38, 0, 0.04, 0.04, 0.42), part(BOX, 0x1f6fb2, 0, 0.38, 0, 0.04, 0.04, 0.42),
    part(BOX, 0x2f9e44, 0.12, 0.38, 0, 0.04, 0.04, 0.42), part(BOX, 0xff3b30, 0.2, 0.37, 0.12, 0.12, 0.05, 0.1)]);
}
function kiteGeo(color, dark) {
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([0, 0.9, 0, -0.7, 0, 0, 0, -0.9, 0, 0.7, 0, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const tail = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: dark ? 0x111111 : 0xffffff })); tail.scale.set(0.05, 0.9, 0.02); tail.position.y = -1.3;
  mesh.add(tail);
  return mesh;
}
function line(g, m, color) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color })); l.frustumCulled = false; g.scene.add(l); m.track(l);
  l.setEnds = (a, b) => { const p = geo.attributes.position.array; p[0] = a.x; p[1] = a.y; p[2] = a.z; p[3] = b.x; p[4] = b.y; p[5] = b.z; geo.attributes.position.needsUpdate = true; };
  return l;
}
// Mission 65: [roof point x, z, ladder foot x, z, ladder yaw, name]
const R5 = [[17.1, 90, 17.1, 83.0, 0, 'the North Bazaar tailor'], [92.2, 59, 83.0, 59, PI / 2, 'the east road godown'], [37.5, -91, 37.5, -83.0, PI, 'the downtown sweet shop'],
  [-17.1, -166, -8.0, -166, -PI / 2, 'the south road lodge'], [-112.5, 90, -112.5, 83.0, 0, 'the west road school']];
function lanternMesh() {
  return new THREE.Mesh(mergeParts([part(BOX, 0xff9a2e, 0, 0.35, 0, 0.5, 0.7, 0.5), part(BOX, 0xffd27a, 0, 0.02, 0, 0.3, 0.06, 0.3)]), vertexColorGlow);
}
function rathGeo() {
  const parts = [part(BOX, 0x6b4520, 0, 1.6, 0, 5, 1.0, 7), part(BOX, 0xd9302f, 0, 2.6, 0, 4.4, 1.0, 6.2), part(BOX, 0xffc531, 0, 3.4, 0, 3.6, 0.6, 5.2),
    part(BOX, 0xd9302f, 0, 4.4, 0, 3.0, 1.4, 4.4), part(BOX, 0xffc531, 0, 5.5, 0, 2.2, 0.8, 3.2), part(BOX, 0x2f9e44, 0, 6.5, 0, 1.4, 1.2, 2.0),
    part(BOX, 0xffc531, 0, 7.6, 0, 0.6, 1.0, 0.6), part(BOX, 0xd9302f, 0, 8.6, 0.3, 0.05, 1.0, 0.7)];
  for (const z of [-2.5, 0, 2.5]) for (const x of [-2.7, 2.7]) parts.push(part(CYL, 0x3d2a17, x, 1.1, z, 1.1, 0.3, 1.1, 0, 0, PI / 2));
  return mergeParts(parts);
}

export function chapter7(H) {
  const { act, say, waitFor, goTo, getIn, killGroup, hold, bossFight, loseCops, parkedCar, missionCar, gang } = H;

  return {
    // =========================================================== 57
    57: {
      title: 'Diwali Dhamaka', atmo: 'night', target: 480,
      brief: 'Diwali night in the East Bazaar - and Rana hid four bombs among the cracker stalls. Find each one, open it and cut the right wire using Rana\'s riddle. The wrong wire sets off the stall next to it!',
      next: 'Rana\'s spy cameras hide among the kites.',
      build: (g, m) => {
        m.vars.bombs = [[100, -108, 1.8], [124, -104, -1.8], [110, -124, 1.8], [122, -122, 1.8]].map(([x, z, off], i) => {
          const gy = g.world.groundAt(x, z), sx = x + off, sz = z + 0.6;
          addMesh(g, m, bombBox(), x, gy, z, i);
          const stall = addMesh(g, m, crackerStall(i), sx, gy, sz, PI);
          return { x, z, gy, sx, sz, stall, done: false };
        });
        for (const [x, z, s] of [[106, -112, 4], [116, -110, 5], [104, -118, 6], [118, -116, 2]]) addMesh(g, m, crackerStall(s), x, g.world.groundAt(x, z), z, s);
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Happy Diwali, beta! But Rana hid bombs in the cracker stalls of the East Bazaar.', 'He left riddles on them. Read carefully - the wrong wire and the whole stall goes up!'], 'Only good fireworks tonight.'],
        site: 'the cracker stalls in the East Bazaar', siteXZ: [112.5, -101], heat: 0, stash: ['chai'], loot: 'the bomb parts',
        end: ['RAJU', 'm_kurta', 'Happy Diwali, Navapur! But Rana\'s spy cameras are hiding among the kites now...'],
      },
      steps: () => {
        const RIDDLES = [
          ['RANA\'S RIDDLE: "Cut the colour of the sky at noon."', 1],
          ['RANA\'S RIDDLE: "Cut the colour of fresh mint chutney."', 2],
          ['RANA\'S RIDDLE: "Cut the colour of kumkum on a bride\'s forehead."', 0],
          ['RANA\'S RIDDLE: "Cut the colour of a parrot\'s wing."', 2],
        ];
        const steps = [act((g, m) => { m.timer(200); m.vars.wrong = 0; g.hud.showBig('4 BOMBS · 200 SECONDS', '#ff4438', 1.6); })];
        [0, 1, 2, 3].forEach((i) => {
          steps.push({
            label: `Find bomb ${i + 1} of 4 among the cracker stalls (red pin) and open its box`, how: 'plant',
            start: (g, m) => { m.vars.openT = 0; m.objective(`Find bomb ${i + 1} of 4 among the cracker stalls (red pin) and open its box`); },
            update: (g, m, dt) => {
              const b = m.vars.bombs[i], P = g.player;
              g.pins = m.vars.bombs.filter((q) => !q.done).map((q) => ({ x: q.x, z: q.z, color: '#ff5a4d' }));
              m.marker(b.x, b.z, 1.6);
              if (!P.inCar && dist(P.x, P.z, b.x, b.z) < 1.8) { m.vars.openT += dt; g.hud.setProgress(`OPENING THE BOMB BOX ${Math.ceil(Math.max(0, 1.5 - m.vars.openT))}s`, m.vars.openT / 1.5, '#ffc531'); }
              else { m.vars.openT = 0; g.hud.hideProgress(); }
              return m.vars.openT >= 1.5;
            },
            end: (g, m) => { g.hud.hideProgress(); m.marker(null); },
          });
          steps.push(choose3({ q: RIDDLES[i][0], options: ['1  RED wire', '2  BLUE wire', '3  GREEN wire'], right: RIDDLES[i][1], text: `Cut the right wire on bomb ${i + 1}`,
            onPick: (g, m, k, ok) => {
              const b = m.vars.bombs[i]; b.done = true;
              if (ok) { g.hud.showBig(`BOMB ${i + 1} DEFUSED`, '#4dff66', 1.2); g.audio.chime(0.8); g.rewards.event('DEFUSED', 300, 15); return; }
              m.vars.wrong++;
              // WRONG WIRE: the bomb only sputters - but the cracker stall next to it goes up!
              b.stall.visible = false;
              const sx = b.sx, sz = b.sz;
              g.fx.explosion(sx, b.gy + 1, sz, 0.8); g.audio.explosion(0.8); g.camera3p.shake(0.8);
              for (let k2 = 0; k2 < 14; k2++) g.fx.impact({ x: sx, y: b.gy + 1.2, z: sz }, { x: (Math.random() - 0.5) * 2, y: 2 + Math.random() * 2, z: (Math.random() - 0.5) * 2 }, true);
              const P = g.player; if (dist(P.x, P.z, sx, sz) < 4) P.takeDamage(15, sx, sz);
              g.hud.showBig('WRONG WIRE! THE STALL WENT UP', '#ff8c1a', 1.6); m.timeLeft = Math.max(5, (m.timeLeft || 0) - 15);
            } }));
        });
        steps.push(act((g, m) => {
          m.timeLeft = null; g.pins = []; g.slowmo(1.2, 0.3); g.hud.showBig('HAPPY DIWALI, NAVAPUR!', '#ffc531', 2.5);
          let n = 0; anim(m, (dt, gg) => { m.vars.fwT = (m.vars.fwT ?? 0) - dt; if (n < 14 && m.vars.fwT <= 0) { m.vars.fwT = 0.35; n++; gg.fx.explosion(112 + (Math.random() - 0.5) * 40, 22 + Math.random() * 12, -112 + (Math.random() - 0.5) * 40, 0.7); gg.audio.thunder(0.25); } });
        }));
        steps.push(say([['RAVI (phone)', 'Rana is back, bhai. And this time he wants the whole city to watch.']]));
        return steps;
      },
      clean: (g, m) => (m.vars.wrong || 0) === 0,
    },

    // =========================================================== 58
    58: {
      title: 'Patang Baazi', atmo: 'day', target: 540,
      brief: 'Makar Sankranti: the sky is full of kites - and five of them are Rana\'s spy cameras. Climb onto the bazaar rooftop, fly your own kite (it goes where you look) and cut their strings. PECH! Kai po che!',
      next: 'Garba night: Rana\'s money man will be dancing.',
      build: (g, m) => {
        m.vars.roof = rooftops(g, m, [[37.5, 134]])[0];
        ladder(g, m, 37.5, 125.9, 0, 10.8);
        const top = m.vars.roof ? m.vars.roof.top : 10.8;
        m.vars.spies = [[18, 152, 30], [57, 153, 27], [37.5, 166, 35], [12, 124, 31], [64, 122, 33]].map(([x, z, y], i) => {
          const k = kiteGeo(0x222222, true); k.position.set(x, y, z); k.scale.setScalar(1.3); g.scene.add(k); m.track(k);
          const cam = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0xff2222, toneMapped: false })); cam.scale.set(0.3, 0.2, 0.25); cam.position.set(0, 0, 0.12); k.add(cam);
          const s = line(g, m, 0x333333);
          return { x, z, y, k, cam, s, anchor: { x: x + (i % 2 ? 18 : -18), y: 11, z: z + 12 }, cut: false, fall: 0, ph: i * 1.7 };
        });
        for (let i = 0; i < 10; i++) { const k = kiteGeo(COLORS[i % COLORS.length]); k.position.set(37.5 + (Math.random() - 0.5) * 140, 25 + Math.random() * 20, 134 + (Math.random() - 0.5) * 140); g.scene.add(k); m.track(k); }
        void top;
      },
      A: {
        meet: ['yard', 'KITE BOY', 'm_tee', ['Bhaiya, Rana\'s spy cameras are hiding among the kites!', 'Fly my kite from the bazaar rooftop. Your manja is glass-coated - one touch and PECH!'], 'Kai po che!'],
        site: 'the North Bazaar rooftops', siteXZ: [37.5, 124], heat: 0, stash: ['hideout'], loot: 'a spy camera',
        end: ['SALIM', 'm_jacket', 'Rana is blind now! Garba night: his money man will be dancing.'],
      },
      steps: () => [
        climb({ x: 37.5, z: 125.6, to: (m) => [37.5, 129, (m.vars.roof ? m.vars.roof.top : 10.8)], text: 'Climb the ladder onto the bazaar rooftop (tap CLIMB at the ladder)' }),
        act((g, m) => {
          const P = g.player;
          m.vars.kite = kiteGeo(0xff8c1a); m.vars.kite.position.set(P.x, P.y + 10, P.z + 10); g.scene.add(m.vars.kite); m.track(m.vars.kite);
          m.vars.string = line(g, m, 0xffffff);
          g.hud.toast('Your kite flies where you LOOK. Bring it close to a black spy kite and hold PECH!');
        }),
        {
          label: 'Fly your kite where you look and cut the 5 spy-camera kites (get close, hold PECH)', how: 'kite',
          start: (g, m) => { m.vars.cutN = 0; m.vars.pechT = 0; g.setSpecial({ label: 'PECH!', icon: '&#10024;' }); m.objective('Fly your kite where you look and cut the 5 spy-camera kites (get close, hold PECH)'); },
          update: (g, m, dt) => {
            const P = g.player, cam = g.camera, dir = new THREE.Vector3(), kite = m.vars.kite;
            cam.getWorldDirection(dir);
            const roofY = m.vars.roof ? m.vars.roof.top : 10.8;
            const tx = cam.position.x + dir.x * 32, tz = cam.position.z + dir.z * 32;
            const ty = Math.max(roofY + 7, Math.min(roofY + 30, cam.position.y + dir.y * 32 + 8));
            kite.position.x += (tx - kite.position.x) * Math.min(1, dt * 2.2);
            kite.position.y += (ty - kite.position.y) * Math.min(1, dt * 2.2);
            kite.position.z += (tz - kite.position.z) * Math.min(1, dt * 2.2);
            kite.rotation.y = Math.atan2(kite.position.x - P.x, kite.position.z - P.z); kite.rotation.z = Math.sin(g.time * 3) * 0.25;
            m.vars.string.setEnds({ x: P.x, y: P.y + 1.4, z: P.z }, kite.position);
            let close = null;
            for (const s of m.vars.spies) {
              if (s.cut) {
                if (s.fall < 6) { s.fall += dt; s.k.position.y -= dt * 4; s.k.position.x += dt * 3; s.k.rotation.z += dt * 5; if (s.fall >= 6) s.k.visible = false; }
                continue;
              }
              s.k.position.set(s.x + Math.sin(g.time * 0.7 + s.ph) * 1.5, s.y + Math.sin(g.time * 1.1 + s.ph) * 0.8, s.z);
              s.k.rotation.y = g.time * 0.3 + s.ph; s.cam.visible = Math.sin(g.time * 6 + s.ph) > 0;
              s.s.setEnds(s.anchor, s.k.position);
              if (s.k.position.distanceTo(kite.position) < 4) close = s;
            }
            const held = g.special && g.special.held;
            document.getElementById('btn-special').classList.toggle('pulse', !!close && !held);
            if (close && held) m.vars.pechT += dt; else m.vars.pechT = Math.max(0, m.vars.pechT - dt);
            if (close && m.vars.pechT >= 0.7) {
              close.cut = true; close.s.visible = false; m.vars.cutN++; m.vars.pechT = 0;
              g.hud.showBig('PECH! KAI PO CHE!', '#ffc531', 1.2); g.audio.chime(0.7); g.rewards.event('KITE CUT', 300, 15);
            }
            if (P.y < (m.vars.roof ? m.vars.roof.top : 10.8) - 2 && !m.vars.fellOff) { m.vars.fellOff = true; putOn(g, 37.5, 132, (m.vars.roof ? m.vars.roof.top : 10.8) + 0.1); g.hud.toast('Careful! Back on the roof'); }
            if (P.y > 2) m.vars.fellOff = false;
            g.hud.setProgress(close ? 'HOLD PECH - cut the string!' : `SPY KITES CUT: ${m.vars.cutN} / 5 - look at a black kite`, m.vars.cutN / 5, close ? '#ff5a4d' : '#ffc531');
            g.pins = m.vars.spies.filter((s) => !s.cut).map((s) => ({ x: s.x, z: s.z, color: '#ff5a4d' }));
            return m.vars.cutN >= 5;
          },
          end: (g, m) => { g.setSpecial(null); g.hud.hideProgress(); g.pins = []; if (m.vars.kite) m.vars.kite.visible = false; if (m.vars.string) m.vars.string.visible = false; },
        },
        say([['KITE BOY', 'Kai po cheeee! Bhaiya, you are the king of the sky!']]),
        waitFor('Climb down from the rooftop (jump down to the bazaar street)', (g) => g.player.y < 1.5),
      ],
    },

    // =========================================================== 59 (kept)
    59: { keepCore: true, title: 'Garba Night', target: 540,
      A: { meet: ['bazaarN', 'MEENA', 'f_purple', ['Rana\'s money man loves garba. He dances in the middle of the circle.', 'Dance on the beat so nobody looks twice - then lift his wallet while everyone spins.'], 'Let\'s dance.'],
        site: 'the garba circle', siteXZ: [37.5, 104], heat: 1, stash: ['garage'], loot: 'the money man\'s wallet',
        end: ['RAVI', 'ravi', 'His phone has Rana\'s festival plan. A gully cricket final... with a golden trophy.'] } },

    // =========================================================== 60
    60: {
      title: 'Gully Cricket', atmo: 'day', target: 480,
      brief: 'The gully cricket final in Coconut Park. Rana\'s golden trophy sits in a glass showcase across the road. Bat on the beat - and make the 6th shot a sixer straight through the showcase window. Then grab the trophy and run.',
      next: 'Ganpati visarjan: protect the idol.',
      build: (g, m) => {
        const gy = g.world.groundAt(182, 82);
        addMesh(g, m, mergeParts([part(BOX, 0x5a3a20, 0, 2.5, 0, 2.8, 2.2, 0.85), part(BOX, 0x3d2a17, 0, 1.5, -0.1, 2.6, 0.12, 0.7), part(CYL, 0xffc531, 0, 1.85, -0.1, 0.18, 0.5, 0.18),
          part(BOX, 0xffc531, 0, 2.2, -0.1, 0.5, 0.15, 0.3), part(BOX, 0x5a3a20, 0, 1.62, -0.1, 0.4, 0.1, 0.4)]), 182, gy, 83.1);
        m.vars.trophyMesh = addMesh(g, m, mergeParts([part(CYL, 0xffd84d, 0, 0, 0, 0.16, 0.45, 0.16), part(BOX, 0xffd84d, 0, 0.32, 0, 0.42, 0.12, 0.26)]), 182, gy + 1.82, 82.95);
        const glass = new THREE.Mesh(BOX, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }));
        glass.scale.set(2.5, 1.9, 0.06); glass.position.set(182, gy + 2.5, 82.65); g.scene.add(glass); m.track(glass); m.vars.glass = glass;
        addMesh(g, m, mergeParts([part(BOX, 0xd8c8a0, 0, 0.02, 0, 2.6, 0.03, 20), part(BOX, 0xeeeeee, 0, 0.45, -9, 0.3, 0.9, 0.06), part(BOX, 0xeeeeee, 0, 0.45, 9, 0.3, 0.9, 0.06)]), 182, g.world.groundAt(182, 66), 66);   // pitch + stumps (west of the park ramp)
        [[172, 50], [176, 68], [194, 48], [196, 70], [168, 60], [190, 74], [178, 44], [200, 58]].forEach(([x, z], i) => { const p = K.person(g, m, x, z, yawOf(182 - x, 62 - z), null, { gesture: i % 2 ? 'cheer' : 'wait' }); p.calm = true; });
      },
      A: {
        meet: ['parkE', 'CAPTAIN', 'm_tee', ['Our team needs one batsman for the final, bhaiya!', 'And see that glass showcase across the road? Rana\'s golden trophy. Hit it a sixer!'], 'Sixer pakka.'],
        site: 'the cricket pitch in Coconut Park', siteXZ: [182, 52], heat: 1, stash: ['chai'], loot: 'the golden trophy',
        end: ['RAJU', 'm_kurta', 'A trophy and a sixer! Ganpati visarjan tomorrow - Rana will attack the idol truck.'],
      },
      steps: () => [
        goTo(182, 57, 1.6, 'Walk to the batting crease on the pitch (yellow marker)', { foot: true }),
        K.beat(6, 'Bat on the beat: hit 6 good shots', { button: 'BAT', label: 'CRICKET! Tap BAT when the ball reaches the line', bpm: 80 }),
        {
          label: 'SIXER!', how: 'beat',
          start: (g, m) => {
            const gy = g.world.groundAt(182, 57);
            m.vars.ball = addMesh(g, m, mergeParts([part(new THREE.SphereGeometry(1, 8, 6), 0xc0392b, 0, 0, 0, 0.09, 0.09, 0.09)]), 182, gy + 1.2, 57.5);
            m.vars.bt = 0; g.slowmo(1.4, 0.3); g.hud.showBig('SIXER!', '#ffc531', 1.4); g.audio.thump(0.5, 300, 0.05);
          },
          update: (g, m, dt) => {
            m.vars.bt += dt; const k = Math.min(1, m.vars.bt / 1.0), gy = g.world.groundAt(182, 57);
            m.vars.ball.position.set(182, gy + 1.2 + (2.5 - 1.2) * k + Math.sin(k * PI) * 9, 57.5 + (82.6 - 57.5) * k);
            if (k >= 1) {
              m.vars.glass.visible = false; m.vars.ball.visible = false;
              for (let i = 0; i < 10; i++) g.fx.impact({ x: 182 + (Math.random() - 0.5) * 2.2, y: gy + 1.8 + Math.random() * 1.6, z: 82.6 }, { x: (Math.random() - 0.5), y: 0.6, z: -1.5 }, true);
              g.audio.crash(0.6); g.camera3p.shake(0.4); g.hud.showBig('CRASH! THROUGH THE SHOWCASE!', '#ff8c1a', 1.6); g.rewards.event('MAN OF THE MATCH', 600, 40);
              return true;
            }
            return false;
          },
        },
        holdButton({ at: [182, 81.6], r: 1.8, sec: 1.5, button: 'GRAB', icon: '&#127942;', doing: 'GRABBING THE TROPHY', text: 'Run across the road and grab the trophy from the broken showcase (hold GRAB)', how: 'collect' }),
        act((g, m) => { m.vars.trophyMesh.visible = false; g.hud.showBig('GOLDEN TROPHY!', '#ffc531', 1.4); g.say([['SHOPKEEPER', 'Arre! My window! THIEF! POLICE!']]); }),
      ],
    },

    // =========================================================== 61 (kept)
    61: { keepCore: true, title: 'Bappa Morya', target: 600,
      A: { meet: ['chai', 'RAJU', 'm_kurta', ['Rana\'s men will attack the visarjan procession.', 'Walk with the idol truck all the way to the sea. Ravi will fight with you.'], 'Ganpati Bappa Morya!'],
        site: 'the procession start', siteXZ: [6.5, 80], heat: 2, stash: ['promenade'], loot: 'nothing',
        end: ['RAVI', 'ravi', 'Bappa reached the sea! Now the mela - Rana\'s key is on top of the giant wheel.'] } },

    // =========================================================== 62
    62: {
      title: 'Giant Wheel', atmo: 'day', target: 540,
      unbuild: (g) => { g.player.plat = null; },
      brief: 'Rana hid his locker key at the very top of the mela\'s giant wheel. Step into a gondola as it turns, ride it up, CLIMB onto the top of the wheel, grab the key - then leap into the hay pile far below.',
      next: 'Rath Yatra day - and every policeman in Navapur is looking for you.',
      build: (g, m) => {
        const HX = -37.5, HZ = 206, HY = 13, R = 11, N = 8, gy = g.world.groundAt(HX, HZ);
        const W = { HX, HZ, HY: gy + HY, R, N, w: (2 * PI) / 48 };
        // A-frame legs + axle (static)
        addMesh(g, m, mergeParts([part(BOX, 0xd9302f, -4, HY / 2, 2, 0.5, HY + 1, 0.5, 0, 0, -0.3), part(BOX, 0xd9302f, 4, HY / 2, 2, 0.5, HY + 1, 0.5, 0, 0, 0.3),
          part(BOX, 0xd9302f, -4, HY / 2, -2, 0.5, HY + 1, 0.5, 0, 0, -0.3), part(BOX, 0xd9302f, 4, HY / 2, -2, 0.5, HY + 1, 0.5, 0, 0, 0.3),
          part(CYL, 0x888888, 0, HY, 0, 0.5, 4.6, 0.5, PI / 2, 0, 0), part(BOX, 0xffc531, 0, 0.1, 0, 10, 0.2, 5)]), HX, gy, HZ);
        // the turning rim + spokes
        const wheel = new THREE.Group(); wheel.position.set(HX, gy + HY, HZ);
        const rimParts = [];
        for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; rimParts.push(part(BOX, i % 2 ? 0xffc531 : 0xe8467c, Math.cos(a) * R, Math.sin(a) * R, 0, 0.3, 2.95, 0.3, 0, 0, a)); }
        for (let i = 0; i < N; i++) { const a = (i / N) * PI * 2; rimParts.push(part(BOX, 0xdddddd, Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0, R, 0.15, 0.15, 0, 0, a)); }
        wheel.add(new THREE.Mesh(mergeParts(rimParts), vertexColorMaterial)); g.scene.add(wheel); m.track(wheel);
        W.wheel = wheel;
        // gondolas: level platforms hanging under the rim, carrying whoever stands in them
        const GONDOLA = mergeParts([part(BOX, 0x1f6fb2, 0, -0.05, 0, 2.0, 0.1, 1.6), part(BOX, 0x1f6fb2, -0.95, 0.4, 0, 0.08, 0.8, 1.6), part(BOX, 0x1f6fb2, 0.95, 0.4, 0, 0.08, 0.8, 1.6),
          part(BOX, 0xffc531, 0, 1.9, 0, 2.1, 0.12, 1.7), part(BOX, 0x888888, 0, 1.4, 0, 0.08, 1.0, 0.08)]);
        W.gond = [];
        for (let i = 0; i < N; i++) {
          const mesh = new THREE.Mesh(GONDOLA, vertexColorMaterial); g.scene.add(mesh); m.track(mesh);
          const k = i;
          const p = g.platforms.add({ x: HX, z: HZ, w: 2.0, d: 1.6, top: 1, thick: 0.3, solid: false, tag: 'gond', mesh,
            move: (t) => { const a = -PI / 2 + k * (2 * PI) / N + t * W.w; return { x: HX + Math.cos(a) * R, z: HZ, top: W.HY + Math.sin(a) * R - 1.2 }; } });
          p.k = k; W.gond.push(p);
        }
        anim(m, (dt, gg) => { W.wheel.rotation.z = gg.platforms.t * W.w; });
        slab(g, m, HX, HZ - 1.6, 2.2, 1.4, gy + 0.4, 0x8a7a66, 0.4);                                     // loading deck
        W.perch = slab(g, m, HX, HZ, 1.4, 1.4, W.HY + R + 0.25, 0xffc531, 0.25, { solid: false }).p;        // the very top
        W.key = addMesh(g, m, mergeParts([part(BOX, 0xffd84d, 0, 0, 0, 0.12, 0.4, 0.04), part(CYL, 0xffd84d, 0, 0.25, 0, 0.12, 0.04, 0.12, PI / 2, 0, 0)]), HX, W.HY + R + 1.4, HZ);
        addMesh(g, m, mergeParts([part(BOX, 0xe0c060, 0, 0.7, 0, 6, 1.4, 5), part(BOX, 0xd4b050, 0, 1.6, 0, 4.5, 0.6, 3.6)]), HX, gy, HZ - 7);   // the hay pile
        m.vars.W = W;
      },
      A: {
        meet: ['mela', 'SUNNY', 'm_red', ['Rana\'s cousin runs the giant wheel. The locker key hangs at the very top.', 'Ride it up, climb onto the top - and the hay pile is your way down. Trust me!'], 'Up we go.'],
        site: 'the giant wheel at the mela', siteXZ: [-37.5, 200], heat: 2, stash: ['garage'], loot: 'Rana\'s locker key',
        end: ['RAVI', 'ravi', 'The key opens Rana\'s locker... Rath Yatra day is next, and the police are everywhere.'],
      },
      steps: () => [
        waitFor('Step onto the loading deck and into a gondola as it comes down', (g, m) => { const P = g.player; m.marker(m.vars.W.HX, m.vars.W.HZ - 1.6, 1.4); return P.plat && P.plat.tag === 'gond'; }),
        {
          label: 'Ride to the top - tap CLIMB when your gondola is near the top of the wheel', how: 'climb',
          start: (g, m) => {
            m.vars.ready = false;
            g.setSpecial({ label: 'CLIMB', icon: '&#129692;', onPress: (gg) => { if (m.vars.ready) { const W = m.vars.W; putOn(gg, W.HX, W.HZ, W.perch.top + 0.05); m.vars.onTop = true; gg.slowmo(0.6, 0.4); } } });
            m.objective('Ride to the top - tap CLIMB when your gondola is near the top of the wheel');
          },
          update: (g, m) => {
            const P = g.player, W = m.vars.W;
            if (m.vars.onTop) return true;
            const onG = P.plat && P.plat.tag === 'gond';
            m.vars.ready = onG && P.y > W.HY + W.R - 3.2;
            document.getElementById('btn-special').classList.toggle('pulse', m.vars.ready);
            if (!onG && P.y < 1.6) m.objective('Get back into a gondola from the loading deck');
            else m.objective(m.vars.ready ? 'NOW! Tap CLIMB to climb onto the top of the wheel' : 'Ride to the top - tap CLIMB when your gondola is near the top of the wheel');
            g.hud.setProgress(onG ? `HEIGHT ${Math.max(0, Math.round(P.y))} m` : 'Step into a gondola', onG ? Math.min(1, P.y / (W.HY + W.R)) : 0, m.vars.ready ? '#7dff8a' : '#ffc531');
            return false;
          },
          end: (g) => { g.setSpecial(null); g.hud.hideProgress(); },
        },
        waitFor('Grab Rana\'s key at the very top of the wheel (walk into it)', (g, m) => {
          const P = g.player, W = m.vars.W;
          if (P.y < W.perch.top - 1.5) { putOn(g, W.HX, W.HZ, W.perch.top + 0.05); g.hud.toast('Hold on! Back on top'); }
          if (dist(P.x, P.z, W.HX, W.HZ) < 1.2) { W.key.visible = false; g.hud.showBig('GOT RANA\'S KEY!', '#ffc531', 1.4); g.audio.chime(1); return true; }
          return false;
        }),
        act((g, m) => { gang(g, m, [[-48, 196], [-27, 196], [-37.5, 190]], { group: 'gw' }); g.say([['RANA\'S MAN', 'He has the key! Shoot him down!']]); }),
        waitFor('Rana\'s men! LEAP off the wheel into the hay pile below', (g, m) => {
          const P = g.player;
          if (!m.vars.leaping && P.y < m.vars.W.perch.top - 1) { m.vars.leaping = true; g.slowmo(1.2, 0.35); g.hud.showBig('LEAP OF FAITH!', '#ffc531', 1.4); }
          if (m.vars.leaping && P.y < 2.2 && P.grounded) { g.audio.bodyfall(1); g.hud.popup('SOFT LANDING IN THE HAY', 'combo'); return true; }
          return false;
        }),
      ],
    },

    // =========================================================== 63
    63: {
      title: 'Rath Yatra Escape', atmo: 'day', target: 540,
      unbuild: (g, m) => { g.disguise = null; for (const c of g.cars) if (c.rathHold) { c.rathHold = false; c.hold = false; } },
      brief: 'Rana\'s police are searching every street for you - but the Rath Yatra is passing. Join the devotees pulling the giant chariot: stand in the gap on the rope and hold PULL. While you pull, you are just another devotee. Let go near a policeman and he will see you.',
      next: 'A rich wedding at the beach hotel... and a jewellery locker.',
      build: (g, m) => {
        const R = { x: -75, z: 150, yaw: PI, v: 1.3, end: 42 };
        R.mesh = addMesh(g, m, rathGeo(), R.x, g.world.groundAt(R.x, R.z), R.z, R.yaw);
        R.ropes = [-1.4, 1.4].map(() => addMesh(g, m, mergeParts([part(BOX, 0xc9a13b, 0, 0, 0.5, 0.07, 0.07, 1)]), R.x, 0.9, R.z));
        R.people = [];
        for (const side of [-1.4, 1.4]) for (let i = 0; i < 6; i++) {
          if (side < 0 && i === 3) continue;   // the gap on the left rope is for Vikram
          const p = K.person(g, m, R.x + side, R.z - 6 - i * 1.6, PI, null, { gesture: null }); p.calm = true; p.walkSpeed = 1.9; R.people.push({ p, side, i });
        }
        m.vars.R = R;
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Rana told every policeman your face. They are on every corner today.', 'But today is the Rath Yatra! Pull the chariot rope with the devotees - nobody looks at a devotee.'], 'Jai Jagannath!'],
        site: 'the Rath Yatra on the west road', siteXZ: [-80, 128], heat: 0, stash: ['hideout'], loot: 'nothing',
        end: ['SALIM', 'm_jacket', 'You walked right past Rana\'s police! Now - a rich wedding at the beach hotel.'],
      },
      steps: () => [
        act((g, m) => {
          K.guards(g, m, [[-84, 75, PI / 2], [-66, 75, -PI / 2], [-81.5, 110, PI, [[-81.5, 110], [-81.5, 60]]], [-68.5, 60, 0, [[-68.5, 60], [-68.5, 120]]]], 'devotee', { group: 'rp', model: 'police', weapon: 'pistol' });
          m.vars.rathGo = true;
        }),
        say([['RAJU (phone)', 'There - a gap on the left rope! Stand in it and hold PULL. Keep pulling past the police!']]),
        {
          label: 'Stand in the gap on the chariot rope and hold PULL until the Rath reaches the temple', how: 'pull',
          start: (g, m) => { g.setSpecial({ label: 'PULL', icon: '&#129506;' }); m.objective('Stand in the gap on the chariot rope and hold PULL until the Rath reaches the temple'); m.vars.pulled = 0; },
          update: (g, m, dt) => {
            const R = m.vars.R, P = g.player;
            const slot = { x: R.x - 1.4, z: R.z - 6 - 3 * 1.6 };
            const inSlot = !P.inCar && dist(P.x, P.z, slot.x, slot.z) < 1.6, held = g.special && g.special.held;
            const pulling = inSlot && held;
            g.disguise = pulling ? { kind: 'devotee' } : null;
            // the procession moves faster when Vikram pulls (a little)
            R.z -= R.v * (pulling ? 1.15 : 0.85) * dt;
            if (pulling) m.vars.pulled += dt;
            R.mesh.position.z = R.z;
            for (const [k, side] of [[0, -1.4], [1, 1.4]]) { const r = R.ropes[k]; r.position.set(R.x + side, g.world.groundAt(R.x, R.z) + 0.9, R.z - 3.5); r.rotation.y = PI; r.scale.set(1, 1, 12); }
            for (const q of R.people) q.p.walkTo = { x: R.x + q.side, z: R.z - 6 - q.i * 1.6 };
            // traffic waits for the procession
            for (const c of g.cars) { if (c.isPolice || c.missionCar || c.playerControlled) continue; const near2 = Math.abs(c.x - R.x) < 9 && Math.abs(c.z - (R.z - 8)) < 30; if (near2 && !c.rathHold) { c.rathHold = true; c.hold = true; } else if (!near2 && c.rathHold) { c.rathHold = false; c.hold = false; } }
            m.marker(slot.x, slot.z, 1.2, true);
            document.getElementById('btn-special').classList.toggle('pulse', inSlot && !held);
            g.hud.setProgress(pulling ? 'PULLING THE RATH - you are just a devotee' : inSlot ? 'HOLD PULL to blend in!' : 'GET IN THE GAP ON THE ROPE!', (R.z - 150) / (R.end - 150), pulling ? '#7dff8a' : '#ff5a4d');
            return R.z <= R.end;
          },
          end: (g, m) => { g.setSpecial(null); g.hud.hideProgress(); g.disguise = null; m.marker(null); for (const c of g.cars) if (c.rathHold) { c.rathHold = false; c.hold = false; } },
        },
        act((g) => g.hud.showBig('JAI JAGANNATH!', '#ffc531', 1.8)),
        loseCops(),
      ],
      onAlert: (g, m) => { if (!m.vars.seen) { m.vars.seen = true; g.dispatch.setStars(2, undefined, undefined, true); g.hud.showBig('SPOTTED!', '#ff4438', 1.4); } },
      clean: (g, m) => !m.vars.seen,
    },

    // =========================================================== 64 (kept)
    64: { keepCore: true, title: 'Shaadi Crasher', target: 600,
      A: { meet: ['hideout', 'SALIM', 'm_jacket', ['Rana\'s brother-in-law is getting married at the beach hotel.', 'Dress as a waiter, find out who has the locker key, lift it - and the jewellery is ours.'], 'Starters, sir?'],
        site: 'the beach hotel wedding', siteXZ: [-37.5, -176], heat: 2, stash: ['garage'], loot: 'the jewellery',
        end: ['RAVI', 'ravi', 'Rana\'s family gold! And a letter: the fireworks show is a trap. We must send the signal.'] } },

    // =========================================================== 65
    65: {
      title: 'Sky Lantern Signal', atmo: 'night', target: 480,
      brief: 'Rana\'s fireworks show is a trap for the whole beach. The signal for your friends to clear the crowd: sky lanterns on 5 rooftops across the city. Climb each roof and release a lantern before the countdown ends.',
      next: 'The fireworks show. Rana\'s last stand.',
      build: (g, m) => {
        const roofs = rooftops(g, m, R5.map((r) => [r[0], r[1]]));
        m.vars.tops = R5.map((r, i) => (roofs[i] ? roofs[i].top : 10.8));
        R5.forEach((r) => ladder(g, m, r[2], r[3], r[4], 10.8));
        m.vars.lanterns = [];
        anim(m, (dt, gg) => { for (const L of m.vars.lanterns) { L.mesh.position.y += dt * L.v; L.mesh.position.x += Math.sin(gg.time * 0.5 + L.ph) * dt * 0.6; if (L.mesh.position.y > 140) L.mesh.visible = false; } });
      },
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Rana\'s fireworks show is a trap for the whole beach!', 'Five sky lanterns on five rooftops - when our friends see them, they clear the families away.'], 'Let there be light.'],
        noSite: true, siteXZ: [17.1, 83], heat: 1, stash: ['promenade'], loot: 'nothing',
        end: ['SUNNY', 'm_red', 'The beach is empty - the families are safe. Now Rana\'s last stand on his fireworks barge.'],
      },
      steps: () => {
        const release = (g, m, x, y, z, v = 2.2) => { const mesh = lanternMesh(); mesh.position.set(x, y, z); g.scene.add(mesh); m.track(mesh); m.vars.lanterns.push({ mesh, v, ph: Math.random() * 6 }); };
        const steps = [act((g, m) => { m.timer(300); g.hud.showBig('5 ROOFTOPS · 5 MINUTES', '#ffc531', 1.6); g.hud.toast('Take any car - the rooftops are all over the city'); })];
        [0, 1, 2, 3, 4].forEach((i) => {
          const r = R5[i];
          steps.push(climb({ x: r[2], z: r[3], text: `Rooftop ${i + 1} of 5: climb the ladder at ${r[5]} (tap CLIMB)`, to: (m) => [r[0], r[1], m.vars.tops[i]] }));
          steps.push(holdButton({ at: [r[0], r[1]], r: 3.5, sec: 2, button: 'RELEASE', icon: '&#127982;', doing: 'LIGHTING THE LANTERN', text: `Hold RELEASE to send up lantern ${i + 1}`, how: 'holdbtn' }));
          steps.push(act((g, m) => { release(g, m, r[0], m.vars.tops[i] + 1.5, r[1], 2.4); g.hud.showBig(`LANTERN ${i + 1} / 5`, '#ffb347', 1.2); g.audio.chime(0.6); }));
        });
        steps.push(act((g, m) => {
          m.timeLeft = null; g.slowmo(1.2, 0.3); g.hud.showBig('THE SKY IS FULL OF LIGHT', '#ffc531', 2.4); g.rewards.event('SIGNAL SENT', 1200, 60);
          for (let k = 0; k < 40; k++) release(g, m, (Math.random() - 0.5) * 380, 4 + Math.random() * 30, (Math.random() - 0.5) * 380, 1.2 + Math.random() * 1.6);
        }));
        steps.push(say([['RAVI (phone)', 'Everyone saw it! The families are leaving the beach. Now go get Rana.']]));
        return steps;
      },
    },

    // =========================================================== 66
    66: {
      title: 'Fireworks Barge', atmo: 'night', target: 600, chapterEnd: 7,
      brief: 'Rana\'s last stand: his fireworks barge off the docks. Walk up the gangway, fight his men on the deck while rockets explode all around you - watch for the red rings - then finish Inspector Rana.',
      next: 'The biggest job of your life: Navapur Central Bank.',
      build: (g, m) => {
        const top = 1.2, X = 162, Z = -250;
        addMesh(g, m, mergeParts([part(BOX, 0x2b2f36, 0, -1.0, 0, 26, 2.0, 8), part(BOX, 0x4a4d52, 0, 0.02, 0, 25.6, 0.06, 7.6), part(BOX, 0xd9302f, 0, -0.25, 0, 26.1, 0.25, 8.1),
          ...[-10, -6, -2, 2, 6, 10].map((x) => part(BOX, 0x6b4520, x, 0.6, -3.2, 2.4, 1.2, 1.0)),
          ...[-11, -8, -5, -2, 1, 4, 7, 10].map((x) => part(CYL, 0x8a8d92, x, 0.9, 3.4, 0.18, 1.6, 0.18))]), X, top, Z);
        g.platforms.add({ x: X, z: Z, w: 25.6, d: 7.6, top, thick: 2, solid: false, tag: 'barge' });
        const gy = g.world.groundAt(151, -241.5);
        for (let i = 0; i < 5; i++) slab(g, m, 151, -240.2 - i * 1.3, 2.2, 1.3, gy + (top - gy) * (i + 1) / 5, 0x8a7a66, (top - gy) * (i + 1) / 5 + 0.3);
        m.vars.B = { X, Z, top, ring: addMesh(g, m, mergeParts([part(CYL, 0xff3b30, 0, 0.04, 0, 2.6, 0.04, 2.6)]), X, top, Z), burst: null };
        m.vars.B.ring.visible = false;
      },
      watch: (g, m, dt) => {
        const B = m.vars.B; if (!B || !m.inJob) return;
        const P = g.player;
        // sky rockets all the time
        m.vars.rkT = (m.vars.rkT ?? 1) - dt;
        if (m.vars.rkT <= 0) { m.vars.rkT = 0.8 + Math.random() * 0.8; const x = B.X + (Math.random() - 0.5) * 30; g.fx.explosion(x, 16 + Math.random() * 14, B.Z - 6 + (Math.random() - 0.5) * 20, 0.6); g.audio.thunder(0.2); }
        // a rocket aimed at the deck: red ring first, then the blast
        const onDeck = P.plat && P.plat.tag === 'barge';
        if (onDeck) {
          if (!B.burst) { m.vars.dbT = (m.vars.dbT ?? 3) - dt; if (m.vars.dbT <= 0) { m.vars.dbT = 2.6 + Math.random() * 1.5; B.burst = { x: P.x, z: P.z, t: 1.2 }; B.ring.position.set(P.x, B.top + 0.02, P.z); B.ring.visible = true; g.audio.warnBeep(1, 0.5); } }
        }
        if (B.burst) {
          B.burst.t -= dt;
          if (B.burst.t <= 0) {
            g.fx.explosion(B.burst.x, B.top + 0.6, B.burst.z, 0.55); g.audio.explosion(0.6); g.camera3p.shake(0.5);
            if (dist(P.x, P.z, B.burst.x, B.burst.z) < 2.6 && P.y > B.top - 0.5) P.takeDamage(18, B.burst.x, B.burst.z);
            B.burst = null; B.ring.visible = false;
          }
        }
        // fell into the sea? Swim back up the ladder onto the barge
        if (!P.inCar && P.y < 0.4 && Math.abs(P.x - B.X) < 16 && P.z < -245 && P.z > -256) { putOn(g, B.X - 9, B.Z, B.top + 0.1); g.hud.toast('Splash! You climbed back onto the barge'); }
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Rana is on his fireworks barge off the docks. It is his last stand.', 'Rockets go off everywhere on that deck. When you see a red ring under your feet - MOVE.'], 'Last show, Rana.'],
        site: 'the docks by the fireworks barge', siteXZ: [150, -233.5], heat: 3, stash: ['garage'], loot: 'Rana\'s badge',
        end: ['RAVI', 'ravi', 'Rana is gone for good. Now the biggest job of our lives: Navapur Central Bank.'],
      },
      steps: () => {
        const top = 1.2;
        return [
          goTo(151, -243, 2.5, 'Walk down the sea wall steps and up the gangway onto the barge', { foot: true }),
          act((g, m) => {
            g.player.giveWeapon('rifle', 150); g.player.weapon = 'rifle';
            for (const [x, z] of [[156, -251], [160, -248], [166, -252], [170, -248.5], [173, -251.5]]) {
              const o = g.spawnOfficer(x, z, yawOf(151 - x, -243 - z), null, { gang: true, hostile: true, model: 'm_jacket', weapon: 'smg', group: 'bg', fixedY: top, anchor: true });
              m.track(o);
            }
            m.vars.bgN = 5;
          }),
          killGroup('bg', 'Take down Rana\'s men on the barge - move off the red rings'),
          act((g, m) => {
            const b = g.spawnOfficer(169, -250, -PI / 2, null, { gang: true, hostile: true, boss: true, name: 'INSPECTOR RANA', model: 'police', weapon: 'rifle', health: 950, damage: 1.15, fixedY: top, anchor: true });
            m.track(b); m.vars.boss = b;
          }),
          say([['RANA', 'Vikram! Every festival needs fireworks. Tonight, you are the last one!']]),
          bossFight('boss', 'Take down INSPECTOR RANA on the fireworks barge'),
          act((g) => { g.slowmo(1.6, 0.25); g.hud.showBig('RANA IS FINISHED. FOR REAL.', '#ffc531', 3); g.rewards.event('RANA DEFEATED', 3000, 200); }),
        ];
      },
    },
  };
}

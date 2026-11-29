// v11.0 CHAPTER 5: UNDERCOVER (boss Neta Bhanwar Lal) - missions 37-46.
//  37 10-Minute Delivery - delivery run against the clock, plant a tracker at Neta's gate
//  38 Traffic Duty       - in police uniform, direct a junction for 60 s without chaos
//  39 Film Set Heist     - Neta's film-set bank is his real vault: rob it between takes
//  40 Gym Phone Tap      - clone the phone while doing push-ups on the beat
//  41 Hospital Witness   - push the accountant's wheelchair past the shooters
//  42 Election Rally (kept) - chant on the beat, hide the recorder under the stage
//  43 Neta's Driver      - drive Neta and answer his questions (3 choices each)
//  44 Metro Laptop Chase - chase the assistant through metro gates before the doors close
//  45 Party Office       - quiet (move while the cash machine runs) or loud
//  46 Neta's Helicopter  - climb the water tank, shoot the tail rotor before take-off
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, pick } from './util.js';
import { part, mergeParts, BOX, vertexColorMaterial } from './mesh.js';
import { addMesh, anim, slab, ladder, waterTank } from './props11.js';
import { putOn, climb, holdButton, choose3, timed, near } from './kit11.js';
import { heliModel, HELI_ROTOR, HELI_TAIL, HELI_DARK } from './police.js';

const PI = Math.PI;
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
// Mission 38: give the junction back to the traffic lights.
function releaseTraffic(m) {
  for (const c of m.vars.held || []) c.hold = false;
  for (const c of m.vars.duty || []) { c.onDuty = false; c.obeySignals = true; }
  m.vars.held = new Set(); m.vars.duty = new Set();
}

export function chapter5(H) {
  const { place, act, say, waitFor, goTo, getIn, killGroup, collect, destroy, hold, bossFight, cutscene, loseCops,
    parkedCar, missionCar, gang, allyFight, spawnRavi, AmbientPerson, CharacterRig, Rhythm, GARAGE } = H;

  return {
    // =========================================================== 37
    37: {
      title: '10-Minute Delivery', atmo: 'day', target: 540,
      brief: 'Neta orders everything by app. Wear a delivery uniform, grab his parcel at the dark store and deliver it to his godown gate inside the "10-minute" promise - and plant a tracker on the gate while the guard checks it.',
      next: 'You need a police uniform...',
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Neta orders his snacks by app. Ten-minute delivery, every evening.', 'You are the delivery boy today. And under the gate you stick this tracker.'], 'Order for Neta ji!'],
        site: 'the QuickBasket dark store', siteXZ: [-154, -100], heat: 1, stash: ['garage'], loot: 'the tracker receiver',
        end: ['RAVI', 'ravi', 'The tracker works! Now you need a police uniform to walk into the station.'],
      },
      steps: () => [
        K.disguise('m_delivery', 'delivery', 'DELIVERY BOY'),
        act((g, m) => { parkedCar(g, m, 'auto', 0x2f9e44, -152.25, -93, 0, 'bike'); m.vars.guard = K.person(g, m, -10.5, 25, PI / 2, 'm_office', { gesture: 'wait' }); m.vars.guard.calm = true; }),
        getIn('bike', 'Get on the green delivery auto next to the dark store (walk up, tap ENTER)'),
        hold(-154, -100, 6, 4, 'Stop the auto at the dark store door and pick up Neta\'s parcel', { car: true, label: 'PACKING THE ORDER' }),
        act((g, m) => { m.timer(60); g.hud.showBig('10-MINUTE DELIVERY! 60 SECONDS', '#2ecc71', 1.8); g.say([['RAVI (phone)', 'Neta\'s godown gate - the lane off the chai street. Go go go!']]); }),
        goTo(-6.5, 25, 6, 'Rush the parcel to Neta\'s godown gate before the timer ends', { car: true, carText: 'Get back on the delivery auto (walk up, tap ENTER)' }),
        act((g, m) => { m.timeLeft = null; g.hud.showBig('ON TIME!', '#4dff66', 1.4); g.rewards.event('ON TIME', 600, 30); }),
        hold(-9, 25, 2.2, 4, 'Get off and hand the parcel to the guard - stick the tracker under the gate', { label: 'PLANTING THE TRACKER' }),
        act((g) => { g.hud.popup('TRACKER PLANTED', 'bonus'); g.say([['GUARD', 'Late again! ...No? On time? Okay, okay. Go.']]); }),
        goTo(-6.5, 60, 4, 'Walk away calmly up the street (yellow marker)', { foot: true }),
        K.undisguise(),
      ],
    },

    // =========================================================== 38
    38: {
      title: 'Traffic Duty', atmo: 'day', target: 600,
      brief: 'In a borrowed police uniform, stand in the middle of the busiest junction and direct traffic for 60 seconds - tap SWITCH to let one road go - without a pile-up. Then walk into the police yard and take Neta\'s file.',
      next: 'Neta meets someone on a film set...',
      A: {
        meet: ['chai', 'RAJU', 'm_kurta', ['Police uniforms dry on the lines behind the police station.', 'Wear one, do traffic duty for a minute - then nobody stops a constable walking into the yard.'], 'Constable Vikram, reporting.'],
        prep: [{ t: 'steps', steps: () => [collect('uniform', [[-120, 120]], 'Grab a police uniform from the drying lines behind the police station', { type: 'intel', car: false })] }],
        site: 'the downtown junction', siteXZ: [6, -80], heat: 0, stash: ['hideout'], loot: 'Neta\'s file',
        end: ['SALIM', 'm_jacket', 'Neta\'s own file! It says he is shooting a film... on a set with a "fake" bank.'],
      },
      steps: () => {
        const C = { x: 0, z: -75 };
        return [
          K.disguise('police', 'police', 'CONSTABLE'),
          goTo(C.x + 1, C.z + 1, 2.5, 'Walk to the middle of the crossroads (yellow marker)', { foot: true }),
          {
            label: 'Direct the traffic for 60 seconds: tap SWITCH to let the waiting road go', how: 'traffic',
            start: (g, m) => {
              m.vars.axis = 'x'; m.vars.t = 0; m.vars.pat = 100; m.vars.near = 0; m.vars.held = new Set();
              g.setSpecial({ label: 'SWITCH', icon: '&#128678;', onPress: (gg) => { m.vars.axis = m.vars.axis === 'x' ? 'z' : 'x'; gg.hud.popup(m.vars.axis === 'x' ? 'EAST-WEST GO' : 'NORTH-SOUTH GO', 'bonus'); gg.audio.click?.(); m.vars.switchT = 2; } });
              m.objective('Direct the traffic for 60 seconds: tap SWITCH to let the waiting road go');
            },
            update: (g, m, dt) => {
              const P = g.player;
              if (dist(P.x, P.z, C.x, C.z) > 9) { m.objective('Back to the middle of the junction!'); m.marker(C.x, C.z, 2.5); m.vars.pat -= dt * 6; }
              else { m.marker(null); m.objective('Direct the traffic for 60 seconds: tap SWITCH to let the waiting road go'); }
              m.vars.t += dt; m.vars.switchT = (m.vars.switchT || 0) - dt;
              let waiting = 0;
              for (const c of g.cars) {
                if (c.playerControlled || c.inactive || c.parked || c.isPolice || c.missionCar || c.wrecked) continue;
                const dx = c.x - C.x, dz = c.z - C.z, d = Math.hypot(dx, dz);
                if (d > 32) { if (m.vars.held.has(c)) { c.hold = false; m.vars.held.delete(c); } if (c.onDuty) { c.onDuty = false; c.obeySignals = true; } continue; }
                if (!c.onDuty) { c.onDuty = true; c.obeySignals = false; m.vars.duty = m.vars.duty || new Set(); m.vars.duty.add(c); }   // Vikram is the signal now
                const alongX = Math.abs(Math.sin(c.yaw)) > Math.abs(Math.cos(c.yaw)), coming = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) < 0;
                const axis = alongX ? 'x' : 'z';
                if (d < 5 && c.speed > 2 && axis !== m.vars.axis && m.vars.switchT > 0 && !c.nearCounted) { c.nearCounted = true; m.vars.near++; g.hud.popup('NEAR CRASH! Switch when the box is empty', 'bad'); g.audio.horn(0.8); m.vars.pat -= 12; }
                if (axis !== m.vars.axis && coming && d < 16 && d > 7) { c.hold = true; m.vars.held.add(c); waiting++; }
                else if (m.vars.held.has(c)) { c.hold = false; m.vars.held.delete(c); }
              }
              if (waiting >= 3) { m.vars.pat -= dt * (waiting - 2) * 4; if (Math.random() < dt * 2) g.audio.horn(0.4); }
              else m.vars.pat = Math.min(100, m.vars.pat + dt * 3);
              if (m.vars.pat <= 0) { m.fail('Traffic chaos! The real police saw through your uniform'); return false; }
              g.hud.setProgress(`TRAFFIC DUTY ${Math.ceil(Math.max(0, 60 - m.vars.t))}s · ${waiting} waiting · patience ${Math.round(m.vars.pat)}%`, Math.min(1, m.vars.t / 60), m.vars.pat > 40 ? '#7dff8a' : '#ff5a4d');
              return m.vars.t >= 60;
            },
            end: (g, m) => { g.setSpecial(null); g.hud.hideProgress(); releaseTraffic(m); },
          },
          act((g) => { g.hud.showBig('JUNCTION CLEAR!', '#4dff66', 1.6); g.rewards.event('TRAFFIC KING', 600, 30); }),
          goTo(-112.5, 108, 3, 'Walk into the police yard and take Neta\'s file (yellow marker)', { foot: true }),
          act((g) => { g.hud.popup('NETA\'S FILE', 'bonus'); }),
          K.undisguise(),
        ];
      },
      clean: (g, m) => (m.vars.near || 0) === 0,
      unbuild: (g, m) => releaseTraffic(m),   // failed mid-duty: no car stays frozen at the junction
    },

    // =========================================================== 39
    39: {
      title: 'Film Set Heist', atmo: 'day', target: 660,
      brief: 'Neta is shooting a film in Coconut Park - and the "fake" bank on his set is his REAL vault. When the director shouts ACTION everyone watches; on CUT they relax. Rob the vault between the takes.',
      next: 'Who is Neta\'s secret assistant?',
      build: (g, m) => {
        const gy = g.world.groundAt(187.5, 56);
        // the "fake" bank front faces the camera (south): sign, pillars and the vault door on the -z side
        addMesh(g, m, mergeParts([part(BOX, 0xe8e2d0, 0, 3, 0, 14, 6, 0.6), part(BOX, 0x2e6fb0, 0, 6.4, -0.4, 10, 1.1, 0.2), part(BOX, 0x5a3a20, 0, 1.4, -0.35, 2.4, 2.8, 0.15),
          part(BOX, 0xc9a13b, 0, 1.5, -0.45, 0.4, 0.4, 0.05), ...[-5, -3, 3, 5].map((x) => part(BOX, 0xd8d2c4, x, 2.6, -0.5, 0.7, 5.2, 0.7))]), 187.5, gy, 56);
        const props = [];
        for (const [x, z] of [[180, 40], [195, 40]]) props.push(part(BOX, 0x1d1e22, x - 187.5, 1.6, z - 45, 0.6, 0.45, 0.9), part(BOX, 0x333333, x - 187.5, 0.75, z - 45, 0.08, 1.5, 0.08));
        for (const [x, z] of [[176, 46], [199, 46]]) props.push(part(BOX, 0x333333, x - 187.5, 1.6, z - 45, 0.08, 3.2, 0.08), part(BOX, 0xfff2cc, x - 187.5, 3.2, z - 45, 0.9, 0.6, 0.3));
        addMesh(g, m, mergeParts(props), 187.5, gy, 45);
      },
      A: {
        meet: ['promenade', 'SUNNY', 'm_red', ['Neta is shooting a film in Coconut Park. A bank robbery scene - ha!', 'The bank on the set is not fake, bhai. It is his real vault. Work only when the director shouts CUT.'], 'Lights, camera, chori.'],
        site: 'Neta\'s film set in Coconut Park', siteXZ: [187.5, 22], heat: 1, stash: ['garage'], loot: 'the vault cash',
        end: ['RAVI', 'ravi', 'Robbed on his own film set! Now - who is Neta\'s secret assistant?'],
      },
      steps: () => [
        act((g, m) => {
          m.vars.dir = K.person(g, m, 187.5, 34, 0, 'm_sweater', { gesture: 'talk' }); m.vars.dir.calm = true;
          for (const [x, z] of [[181, 38], [194, 38], [176, 44], [199, 44], [187.5, 40]]) { const p = K.person(g, m, x, z, 0, null, { gesture: 'wait' }); p.calm = true; }
          K.guards(g, m, [[181, 52, 0, [[181, 52], [181, 46]]], [194, 52, PI, [[194, 52], [194, 46]]]], null, { group: 'set' });
          m.vars.phase = 'cut'; m.vars.pt = 6; m.vars.loot = 0; m.vars.spotted = false;
        }),
        say([['SUNNY (phone)', 'Listen for the director. ACTION = freeze and look busy. CUT = go for the vault!']]),
        {
          label: 'Rob the vault door on the set - work only while the director shouts CUT (3 parts)', how: 'filmset',
          start: (g, m) => m.objective('Rob the vault door on the set - work only while the director shouts CUT (3 parts)'),
          update: (g, m, dt) => {
            const P = g.player, V = { x: 187.5, z: 54.4 };
            m.vars.pt -= dt;
            if (m.vars.pt <= 0) {
              m.vars.phase = m.vars.phase === 'cut' ? 'action' : 'cut'; m.vars.pt = m.vars.phase === 'action' ? 9 : 7;
              const action = m.vars.phase === 'action';
              g.hud.showBig(action ? 'LIGHTS, CAMERA... ACTION!' : 'CUT! CUT!', action ? '#ff4438' : '#4dff66', 1.3);
              if (m.vars.dir.rig) m.vars.dir.rig.setGesture(action ? 'look' : 'talk');
            }
            const at = dist(P.x, P.z, V.x, V.z) < 2;
            m.marker(V.x, V.z, 1.6);
            if (m.vars.phase === 'action' && dist(P.x, P.z, V.x, V.z) < 7 && !m.vars.spotted) {
              m.vars.spotted = true; g.hud.showBig('SPOTTED ON CAMERA!', '#ff4438', 1.6);
              for (const o of g.officers) if (o.group === 'set' && o.alert) o.alert();
              g.dispatch.setStars(2, undefined, undefined, true);
            }
            if (at && m.vars.phase === 'cut') {
              m.vars.loot += dt;
              if (Math.floor(m.vars.loot / 2.5) > Math.floor((m.vars.loot - dt) / 2.5)) g.hud.popup(`PART ${Math.floor(m.vars.loot / 2.5)} / 3`, 'combo');
            }
            g.hud.setProgress(m.vars.phase === 'action' ? `ACTION! Stay away from the vault (${Math.ceil(m.vars.pt)}s)` : at ? 'ROBBING THE VAULT...' : `CUT! Go to the vault (${Math.ceil(m.vars.pt)}s)`, Math.min(1, m.vars.loot / 7.5), m.vars.phase === 'action' ? '#ff5a4d' : '#7dff8a');
            return m.vars.loot >= 7.5;
          },
          end: (g) => g.hud.hideProgress(),
        },
        act((g) => { g.hud.showBig('IT\'S A WRAP!', '#ffc531', 1.6); g.rewards.event('FILM SET HEIST', 1200, 50); }),
        goTo(187.5, 18, 4, 'Walk off the set with the cash (south side)', { foot: true }),
      ],
      clean: (g, m) => !m.vars.spotted,
    },

    // =========================================================== 40
    40: {
      title: 'Gym Phone Tap', atmo: 'day', target: 540,
      brief: 'Neta\'s assistant works out at the open-air gym in Lotus Park and leaves his phone on the bench. Do push-ups on the beat right next to it while your cloner copies the phone - miss the beat and the trainer gets suspicious.',
      next: 'The accountant wants to testify... if he lives.',
      build: (g, m) => {
        const gy = g.world.groundAt(-128, 18), parts = [];
        for (const [x, z] of [[-128, 18], [-124, 22], [-132, 22]]) parts.push(part(BOX, 0x1d1e22, x + 128, 0.4, z - 18, 0.5, 0.12, 1.6), part(BOX, 0x5a5d62, x + 128, 0.2, z - 18, 0.1, 0.4, 0.1));
        parts.push(part(BOX, 0x8a8d92, -6, 1.2, 4, 0.1, 2.4, 0.1), part(BOX, 0x8a8d92, -4, 1.2, 4, 0.1, 2.4, 0.1), part(BOX, 0x8a8d92, -5, 2.4, 4, 2.1, 0.1, 0.1));
        parts.push(part(BOX, 0x1d2b3a, 0, 0.5, 0.3, 0.1, 0.02, 0.18));   // the phone on the bench
        addMesh(g, m, mergeParts(parts), -128, gy, 18);
      },
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Neta\'s assistant trains at the open-air gym in Lotus Park every morning.', 'He leaves his phone on the bench. Do push-ups next to it - the cloner needs a minute.'], 'Copy, paste, gone.'],
        site: 'the open-air gym in Lotus Park', siteXZ: [-128, 8], heat: 0, stash: ['hideout'], loot: 'the phone copy',
        end: ['SALIM', 'm_jacket', 'The phone copy says it all. And the accountant wants to testify... if he lives.'],
      },
      steps: () => [
        act((g, m) => { const a = K.person(g, m, -124, 22, PI, 'm_office', { gesture: 'wait' }); a.calm = true; const t = K.person(g, m, -133, 14, 0, 'm_worker', { gesture: 'look' }); t.calm = true; m.vars.trainer = t; }),
        {
          label: 'Do push-ups on the beat next to the phone (tap PUSH-UP on the beat, 12 good ones)', how: 'beat',
          start: (g, m) => {
            g.rhythm = new Rhythm(g, 92);
            document.querySelector('#btn-dance span').textContent = 'PUSH-UP';
            document.querySelector('#rhythm .label').textContent = 'Next to the phone: tap PUSH-UP when a note hits the line';
            m.vars.good = 0; m.vars.miss = 0; m.vars.sus = 0;
            g.rhythm.onJudge = (ok) => {
              const P = g.player, near2 = dist(P.x, P.z, -128, 18) < 2.6;
              if (!near2) return;
              if (ok) { m.vars.good++; m.vars.sus = Math.max(0, m.vars.sus - 1); } else { m.vars.miss++; m.vars.sus++; if (m.vars.sus >= 3) { m.vars.sus = 0; m.vars.suspect = true; g.say([['TRAINER', 'Arre, what kind of push-up is that? Who are you?']]); } }
            };
            g.music.quiet = true;
            m.objective('Do push-ups on the beat next to the phone (tap PUSH-UP on the beat, 12 good ones)');
          },
          update: (g, m, dt) => {
            const P = g.player, near2 = dist(P.x, P.z, -128, 18) < 2.6;
            g.rhythm.update(dt, false);
            m.marker(-128, 18, 1.6);
            m.objective(near2 ? `Push-ups on the beat - cloning the phone: ${m.vars.good} / 12` : 'Go next to the phone on the bench first');
            return m.vars.good >= 12;
          },
          end: (g) => { if (g.rhythm) { g.rhythm.stop(); g.rhythm = null; } document.querySelector('#btn-dance span').textContent = 'DANCE'; document.querySelector('#rhythm .label').textContent = 'BLEND IN: tap DANCE when a note hits the line'; g.music.quiet = false; },
        },
        act((g) => { g.hud.showBig('PHONE CLONED!', '#4dff66', 1.6); g.rewards.event('PHONE COPY', 600, 30); }),
        goTo(-110, 6, 3, 'Walk out of the gym calmly (yellow marker)', { foot: true }),
      ],
      clean: (g, m) => !m.vars.suspect,
    },

    // =========================================================== 41
    41: {
      title: 'Hospital Witness', atmo: 'day', target: 600,
      brief: 'Neta\'s accountant will testify - but he is in a wheelchair at City Hospital and Neta\'s shooters are waiting. Push his wheelchair to the ambulance and keep him alive.',
      next: 'Neta holds an election rally tomorrow.',
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['The accountant Desai will testify against Neta. He is at City Hospital, in a wheelchair.', 'Push him to the ambulance at the end of the street. Neta\'s shooters will try.'], 'He will reach the court.'],
        site: 'City Hospital', siteXZ: [112.5, 10], heat: 2, stash: ['garage'], loot: 'the court papers',
        end: ['RAVI', 'ravi', 'Desai testified! Neta holds an election rally tomorrow.'],
      },
      steps: () => {
        const S = { x: 108, z: 6 }, DEST = { x: 147, z: 6 }, LEN = DEST.x - S.x;
        return [
          act((g, m) => {
            g.player.giveWeapon('smg', 150); g.player.weapon = 'smg';
            const w = K.person(g, m, S.x, S.z, PI / 2, 'm_office', { gesture: 'sit' });
            w.calm = true; w.walkTo = null; w.vipHP = 100; m.vars.desai = w;
            m.vars.chair = addMesh(g, m, mergeParts([part(BOX, 0x333333, 0, 0.5, 0, 0.6, 0.06, 0.6), part(BOX, 0x333333, 0, 0.85, -0.28, 0.6, 0.6, 0.05),
              part(CYL, 0x1d1e22, -0.33, 0.33, 0, 0.33, 0.05, 0.33, 0, 0, PI / 2), part(CYL, 0x1d1e22, 0.33, 0.33, 0, 0.33, 0.05, 0.33, 0, 0, PI / 2)]), S.x, g.world.groundAt(S.x, S.z), S.z);
            parkedCar(g, m, 'ambulance', 0xffffff, 151, 2.25, PI / 2, 'amb');
            m.vars.wave = 0;
          }),
          say([['SALIM (phone)', 'Stand right behind the wheelchair and walk - you push it. The ambulance waits at the end of the street.']]),
          {
            label: 'Push Desai\'s wheelchair to the ambulance at the end of the street - shoot the shooters', how: 'escort',
            start: (g, m) => { m.objective('Push Desai\'s wheelchair to the ambulance at the end of the street - shoot the shooters'); m.music = 2; },
            update: (g, m, dt) => {
              const P = g.player, w = m.vars.desai, ch = m.vars.chair;
              if (w.dead || w.vipHP <= 0) { if (!w.dead) { w.dead = true; w.rig.die(1, 0); } m.fail('Desai was shot'); return false; }
              const d = dist(P.x, P.z, w.x, w.z), pushing = d < 2.4 && !P.inCar;
              if (pushing) {
                const sp = Math.min(2.6, Math.hypot(P.vx || 0, P.vz || 0));
                w.x = Math.min(DEST.x, w.x + sp * dt); w.z += (DEST.z - w.z) * Math.min(1, dt * 2);
              }
              w.walkTo = null; w.yaw = PI / 2;
              ch.position.set(w.x, g.world.groundAt(w.x, w.z), w.z); ch.rotation.y = w.yaw;
              // Shooters who can see him hurt him (like the escort missions) - kill them fast.
              let hurt = 0;
              for (const e of g.officers) if (!e.dead && (e.gang || e.forceHostile) && dist(e.x, e.z, w.x, w.z) < 24 && !g.world.segmentBlocked(e.x, e.z, w.x, w.z)) hurt++;
              w.vipHP -= hurt * dt * 1.6;
              g.hud.setBoss('DESAI', Math.max(0, w.vipHP) / 100);
              m.marker(DEST.x, DEST.z, 3);
              const prog = (w.x - S.x) / LEN;
              if (prog > 0.15 && m.vars.wave === 0) { m.vars.wave = 1; gang(g, m, [[126, -7], [134, -7], [144, 14]], { group: 'sh1' }); g.hud.showBig('SHOOTERS!', '#ff4438', 1.3); }
              if (prog > 0.6 && m.vars.wave === 1) { m.vars.wave = 2; gang(g, m, [[150, 16], [157, -6.5], [140, -7]], { group: 'sh2', weapon: 'smg' }); g.hud.showBig('MORE SHOOTERS!', '#ff4438', 1.3); }
              g.hud.setProgress(pushing ? 'PUSHING DESAI - keep walking' : 'Stand behind the wheelchair to push it', Math.max(0, prog), pushing ? '#7dff8a' : '#ffc531');
              return w.x >= DEST.x - 0.5;
            },
            end: (g, m) => { g.hud.hideProgress(); g.hud.setBoss(null); m.music = 1; },
          },
          act((g, m) => { m.vars.desai.mesh.visible = false; m.vars.chair.visible = false; g.hud.showBig('DESAI IS SAFE', '#4dff66', 1.6); g.rewards.event('WITNESS SAFE', 1000, 40); }),
          say([['DESAI', 'Thank you, beta. Tomorrow the court hears everything.']]),
        ];
      },
    },

    // =========================================================== 42 (kept)
    42: { keepCore: true, title: 'Election Rally', target: 600,
      A: { meet: ['chai', 'RAJU', 'm_kurta', ['Neta\'s rally is today at Lotus Park.', 'Chant on the beat like a real supporter, get to the stage and hide this recorder under it.'], 'Neta ji zindabad... not.'],
        site: 'the rally in Lotus Park', siteXZ: [-112, 26], heat: 1, stash: ['garage'], loot: 'the recorder',
        end: ['RAVI', 'ravi', 'The recorder caught everything. Neta\'s driver is next.'] } },

    // =========================================================== 43
    43: {
      title: 'Neta\'s Driver', atmo: 'day', target: 600,
      brief: 'Take down Neta\'s driver quietly, wear his suit and drive Neta himself. He asks questions on the way - pick the right answer (3 choices each) or he will know you are a fake.',
      next: 'The assistant ran off with the laptop!',
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['Neta\'s driver smokes behind the car park every Tuesday. Ten minutes.', 'Be his driver today. And Neta talks a lot - answer like a real driver: Neta ji is always right.'], 'Yes sir, Neta ji.'],
        site: 'the car park behind the downtown towers', siteXZ: [81, -20], heat: 1, stash: ['hideout'], loot: 'Neta\'s documents',
        end: ['SALIM', 'm_jacket', 'You drove Neta HIMSELF into Ravi\'s garage? Ha! But his assistant ran away with the laptop!'],
      },
      steps: () => {
        const Q = [
          ['NETA: "Driver, which is my lucky number?"', ['1  Seven, sir', '2  Thirteen, sir', '3  I don\'t know, sir'], 0, 'Seven! Every poster has seven lotuses, everybody knows.'],
          ['NETA: "Where do I eat lunch every Friday?"', ['1  At home, sir', '2  At the Gymkhana club, sir', '3  At a dhaba, sir'], 1, 'The club, of course. Fridays are for the club.'],
          ['NETA: "Who will win the election?"', ['1  The other party, sir', '2  Nobody knows, sir', '3  You, Neta ji! Always you!'], 2, 'Ha ha! Correct answer. You will go far.'],
        ];
        return [
          act((g, m) => {
            m.vars.drv = g.spawnOfficer(81.5, -40, PI, null, { gang: true, model: 'm_office', weapon: 'pistol', patrol: [[81.5, -40], [81.5, -48]], group: 'drv' });
            m.track(m.vars.drv); m.vars.drvN = 1;
            parkedCar(g, m, 'suv', 0x0d0d0f, 81.4, -58, 0, 'neta');
            m.vars.wrong = 0;
          }),
          killGroup('drv', 'Take down Neta\'s driver: sneak up behind him and tap TAKEDOWN (or knock him out)'),
          K.disguise('m_office', 'office', 'DRIVER'),
          getIn('neta', 'Get in Neta\'s black SUV (walk up, tap ENTER)'),
          say([['NETA', 'Party office, driver. And no music. Tell me, are you new?'], ['VIKRAM', 'Ji, Neta ji. Relief driver.']]),
          ...Q.map(([q, opts, right, reply], i) => choose3({ q, options: opts, right, text: `Answer Neta\'s question ${i + 1} / 3`,
            onPick: (g, m, k, ok) => { if (ok) { g.say([['NETA', reply]]); g.hud.popup('RIGHT ANSWER', 'bonus'); } else { m.vars.wrong++; g.say([['NETA', m.vars.wrong >= 2 ? 'You are NOT my driver! Guards!' : 'Hmm. Strange answer for my driver...']]); g.hud.popup('WRONG ANSWER', 'bad'); if (m.vars.wrong >= 2) g.dispatch.setStars(2, undefined, undefined, true); } } })),
          K.deliver('neta', GARAGE.x, GARAGE.z, 6, 'Drive Neta\'s car into Ravi\'s garage instead of the party office', { minHealth: 50 }),
          K.undisguise(),
          say([['RAVI', 'Neta himself, in my garage... full of documents. Bhai, you are a genius.']]),
        ];
      },
      clean: (g, m) => (m.vars.wrong || 0) === 0,
    },

    // =========================================================== 44
    44: {
      title: 'Metro Laptop Chase', atmo: 'day', target: 540,
      brief: 'Neta\'s assistant runs with the laptop through the new metro stations. Chase him on foot - each station\'s doors close a few seconds after he runs through, so stay close.',
      next: 'Quiet or loud? The party office.',
      // Three metro entrances on the footpath (z -9.5 .. -4.4). Each is a short glass corridor: the doors at
      // its end shut 3.5 s after the runner goes through and stay shut for 4 s - stay close or lose time.
      build: (g, m) => {
        const Z = -6.95, D = 5.1;
        m.vars.gates = [52, 92, 128].map((x) => {
          const gy = g.world.groundAt(x, Z);
          addMesh(g, m, mergeParts([part(BOX, 0x2e6fb0, 0, 3.0, 0, 0.6, 0.5, D + 0.4), part(BOX, 0x8a8d92, 0, 1.4, -D / 2, 0.5, 2.8, 0.25), part(BOX, 0x8a8d92, 0, 1.4, D / 2, 0.5, 2.8, 0.25),
            part(BOX, 0xffffff, -0.32, 3.0, 0, 0.02, 0.3, 2.4), part(BOX, 0xd62828, -0.33, 3.0, 0, 0.02, 0.18, 0.5)]), x, gy, Z);
          slab(g, m, x - 6, -4.3, 12, 0.25, gy + 2.2, 0xa8d8ef, 2.2);                     // glass wall on the road side
          const door = slab(g, m, x, Z, 0.3, D, gy + 2.6, 0xbfe6ff, 2.6, { tag: 'door' });
          door.mesh.visible = false; door.p.top = gy - 5;                                 // open at first
          return { x, door, gy, shut: false, t: 0, passed: false };
        });
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['The assistant\'s laptop is full of Neta\'s secrets. He takes the new metro every day.', 'He knows the stations. The doors close behind him - stay close!'], 'Run, chase, grab.'],
        site: 'the metro entrance downtown', siteXZ: [30, -10], heat: 2, stash: ['garage'], loot: 'the laptop',
        end: ['RAVI', 'ravi', 'Laptop safe! Quiet or loud - the party office is next.'],
      },
      steps: () => [
        act((g, m) => {
          m.vars.runner = K.person(g, m, 38, -6.5, PI / 2, 'm_office');
          anim(m, (dt, gg) => {
            const r = m.vars.runner, P = gg.player;
            for (const G of m.vars.gates) {
              if (G.passed === 'done') continue;
              if (r && !G.passed && r.x > G.x + 1) { G.passed = true; G.t = 3.5; }
              if (G.passed && !G.shut) {
                G.t -= dt;
                // Vikram already through (or right in the doorway)? The doors wait for him.
                if (G.t <= 0 && P.x > G.x - 0.6) { G.passed = 'done'; continue; }
                if (G.t <= 0) { G.shut = true; G.t = 4; G.door.mesh.visible = true; G.door.p.top = G.gy + 2.6; gg.hud.showBig('DOORS SHUT! 4 s', '#ff4438', 1.2); gg.audio.click?.(); }
              } else if (G.shut) { G.t -= dt; if (G.t <= 0) { G.shut = false; G.door.mesh.visible = false; G.door.p.top = G.gy - 5; G.passed = 'done'; } }
            }
          });
        }),
        say([['ASSISTANT', 'You will never catch me in MY metro!']]),
        K.footChase('runner', [[52, -6.5], [70, -6.5], [92, -6.5], [110, -6.5], [128, -6.5], [146, -6.5], [146, 6.5], [120, 6.5]], 'Chase the assistant through the 3 metro gates - stay close or the doors shut on you', { speed: 4.7, lose: 70, lost: 'He got away on the metro' }),
        act((g, m) => { const r = m.vars.runner; m.vars.laptop = m.track(g.pickups.spawn('intel', r.x + 1.2, r.z, { auto: true, car: false })); }),
        waitFor('Grab the laptop he dropped', (g, m) => { const l = m.vars.laptop; m.marker(l.x, l.z, 1.4, true); return l.taken; }),
      ],
    },

    // =========================================================== 45
    45: {
      title: 'Party Office', atmo: 'night', target: 660,
      brief: 'The master plates for Neta\'s fake notes are in his party office. Go QUIET as a cleaner - move only while the noisy cash-counting machine runs - or go LOUD with guns. Your choice changes the mission.',
      next: 'Neta is running - to his helicopter.',
      A: {
        meet: ['garage', 'RAVI', 'ravi', ['The master plates are in Neta\'s party office. Cleaners go in at eleven.', 'Inside, a cash machine counts all night - brrrrr. While it runs, nobody hears your steps.'], 'Quiet... or loud.'],
        site: 'Neta\'s party office', siteXZ: [-6.5, 25], heat: 2, stash: ['hideout'], loot: 'the master plates',
        end: ['SALIM', 'm_jacket', 'The plates are ours. Neta is running - his helicopter is waiting in Coconut Park!'],
      },
      steps: () => [
        K.choose('How do you get the master plates?', 'QUIET: go in as a cleaner', 'LOUD: fight your way in',
          () => [
            act((g, m) => { m.vars.route = 'quiet'; }),
            K.disguise('m_worker', 'cleaner', 'CLEANER'),
            act((g, m) => {
              K.guards(g, m, [[-38, 34, 0], [-28, 30, PI], [-36, 36.5, PI / 2, [[-36, 36.5], [-46, 36.5]]]], 'cleaner', { group: 'po', model: 'm_office' });
              m.vars.cm = { on: true, t: 4 }; m.vars.noise = 0;
              anim(m, (dt, gg) => {
                const C = m.vars.cm; if (!C || m.vars.plates) return;
                C.t -= dt; if (C.t <= 0) { C.on = !C.on; C.t = C.on ? 4 : 2.6; gg.hud.popup(C.on ? 'BRRRRR - MOVE!' : 'MACHINE STOPPED - FREEZE!', C.on ? 'bonus' : 'bad'); }
                const P = gg.player, moving = Math.hypot(P.vx || 0, P.vz || 0) > 0.9;
                const guardNear = gg.officers.some((o) => o.group === 'po' && !o.dead && dist(o.x, o.z, P.x, P.z) < 16);
                if (!C.on && moving && guardNear) { m.vars.noise += dt; if (m.vars.noise > 0.7 && !m.vars.heard) { m.vars.heard = true; gg.hud.showBig('THEY HEARD YOU!', '#ff4438', 1.4); for (const o of gg.officers) if (o.group === 'po' && o.alert) o.alert(); } }
                gg.hud.setRace(C.on ? 'CASH MACHINE: BRRRRR' : 'CASH MACHINE: SILENT', C.on ? 'Move now!' : 'Freeze!');
              });
            }),
            hold(-33, 32, 2.2, 5, 'Sneak to the office and take the plates (move only while the cash machine runs)', { label: 'TAKING THE PLATES' }),
            act((g, m) => { m.vars.plates = true; g.hud.setRace(null); }),
            goTo(-6.5, 25, 3, 'Walk out quietly through the east side gap'),
            K.undisguise(),
          ],
          () => [
            act((g, m) => { m.vars.route = 'loud'; gang(g, m, [[-38, 34], [-28, 30], [-36, 36.5], [-26, 38], [-40, 26], [-46, 36.5]], { group: 'pl', weapon: 'smg' }); }),
            killGroup('pl', 'Fight through Neta\'s party office'),
            hold(-33, 32, 2.2, 3, 'Take the master plates from the office', { label: 'TAKING THE PLATES' }),
            act((g) => g.dispatch.setStars(3)),
          ]),
        say([['RAVI (phone)', 'The plates! Without these, Neta is just a man with a loud voice.']]),
      ],
      clean: (g, m) => !m.vars.heard,
    },

    // =========================================================== 46
    46: {
      title: 'Neta\'s Helicopter', atmo: 'day', target: 660, chapterEnd: 5,
      brief: 'Neta runs for his helicopter in Coconut Park. Climb the water tank next to the helipad and shoot the tail rotor before it takes off - then catch Neta on foot.',
      next: 'Neta is in jail. Collector Kapoor wants the best car thief in Navapur... CHAPTER 6',
      build: (g, m) => {
        const gy = g.world.groundAt(195, 40);
        addMesh(g, m, mergeParts([part(new THREE.CylinderGeometry(7, 7, 0.08, 24), 0x2b2f36, 0, 0.04, 0, 1, 1, 1), part(BOX, 0xffffff, 0, 0.09, 0, 1, 0.02, 6), part(BOX, 0xffffff, -2, 0.09, 0, 0.8, 0.02, 0.8), part(BOX, 0xffffff, 2, 0.09, 0, 0.8, 0.02, 0.8)]), 195, gy, 40);
        const G = new THREE.Group();
        const body = new THREE.Mesh(heliModel(), vertexColorMaterial); G.add(body);
        const rotor = new THREE.Group(); rotor.position.y = 2.95; rotor.add(new THREE.Mesh(HELI_ROTOR, HELI_DARK)); const r2 = new THREE.Mesh(HELI_ROTOR, HELI_DARK); r2.rotation.y = PI / 2; rotor.add(r2); G.add(rotor);
        const tail = new THREE.Mesh(HELI_TAIL, HELI_DARK); tail.position.set(0.2, 2.6, -5.9); G.add(tail);
        G.position.set(195, gy, 40); G.rotation.y = PI / 2; g.scene.add(G); m.track(G);
        m.vars.heli = { G, rotor, tail, spin: 2, lift: 0 };
        // the water tank on stilts, with a ladder
        const tx = 180, tz = 30, th = 7;
        addMesh(g, m, mergeParts([...[[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]].map(([dx, dz]) => part(BOX, 0x6b6e73, dx, th / 2, dz, 0.25, th, 0.25))]), tx, gy, tz);
        slab(g, m, tx, tz, 3.6, 3.6, gy + th, 0x5a5d62, 0.3, { solid: false });
        waterTank(g, m, tx + 0.9, tz + 0.9, gy + th);
        ladder(g, m, tx - 2.1, tz, PI / 2, th);
        m.vars.tank = { x: tx, z: tz, y: gy + th };
        // the tail rotor is a target
        const T = { x: 195 - 5.9, y: gy + 2.6, z: 40, radius: 0.9, dead: false, hp: 110, takeDamage(n) {
          if (T.dead) return;
          if (g.player.y < m.vars.tank.y - 1) { if (!m.vars.angleSaid) { m.vars.angleSaid = true; g.hud.toast('No clear shot from down here - climb the water tank!'); } return; }
          T.hp -= n; g.hud.popup(`TAIL ROTOR ${Math.max(0, Math.round(T.hp))}`, 'bonus');
          if (T.hp <= 0) { T.dead = true; K.removeHittable(g, T); g.fx.explosion(T.x, T.y, T.z, 0.6); g.audio.explosion(0.7); m.vars.heli.tail.visible = false; m.vars.rotorDown = true; }
        } };
        K.addHittable(g, T); m.vars.tailT = T;
        anim(m, (dt) => { const h = m.vars.heli; h.rotor.rotation.y += dt * h.spin; h.tail.rotation.x += dt * h.spin * 2; });
      },
      A: {
        meet: ['hideout', 'SALIM', 'm_jacket', ['Neta is running to his helicopter in Coconut Park. It takes off in a minute!', 'Shoot the tail rotor and it cannot fly. The water tank next to the pad gives you a clear shot.'], 'No escape, Neta ji.'],
        site: 'the helipad in Coconut Park', siteXZ: [170, 22], heat: 3, stash: ['garage'], loot: 'Neta\'s briefcase',
        end: ['RAVI', 'ravi', 'Neta is in jail. And Collector Kapoor wants the best car thief in Navapur...'],
      },
      steps: () => [
        act((g, m) => {
          g.player.giveWeapon('rifle', 120); g.player.weapon = 'rifle';
          gang(g, m, [[190, 30], [200, 30], [205, 45]], { group: 'pad', weapon: 'smg' });
          m.vars.toff = 75;
          anim(m, (dt, gg) => {
            if (m.vars.rotorDown || m.vars.flown) return;
            m.vars.toff -= dt; const h = m.vars.heli; h.spin = 2 + (75 - m.vars.toff) * 0.35;
            if (m.vars.toff <= 0) { m.vars.flown = true; h.G.position.y += 5; m.fail('Neta flew away! Shoot the tail rotor faster'); }
          });
        }),
        say([['NETA', 'Start the engine! Get me out of this city!']]),
        climb({ x: 177.9, z: 30, to: (m) => [179.2, 29.4, m.vars.tank.y], text: 'Climb the water tank next to the helipad (tap CLIMB at the ladder)' }),
        {
          label: 'Shoot the helicopter\'s tail rotor from the water tank before it takes off', how: 'snipe',
          start: (g, m) => m.objective('Shoot the helicopter\'s tail rotor from the water tank before it takes off'),
          update: (g, m) => { g.hud.setProgress(`TAKE-OFF IN ${Math.ceil(Math.max(0, m.vars.toff))}s`, Math.max(0, m.vars.toff / 75), m.vars.toff > 20 ? '#ffc531' : '#ff5a4d'); return !!m.vars.rotorDown; },
          end: (g) => g.hud.hideProgress(),
        },
        act((g, m) => { g.slowmo(1.2, 0.3); g.hud.showBig('ROTOR DOWN!', '#ffc531', 1.6); m.vars.heli.spin = 0.8; m.vars.neta = K.person(g, m, 197, 43, 0, 'm_office'); }),
        say([['NETA', 'No no no! Run!']]),
        act((g, m) => { const P = g.player; if (P.y > 2) putOn(g, 176, 30, g.world.groundAt(176, 30) + 0.05); }),
        K.footChase('neta', [[205, 52], [210, 66], [195, 68], [175, 60], [165, 45], [168, 25]], 'Neta is running! Catch him on foot', { speed: 4.3, lose: 80, lost: 'Neta got away' }),
        act((g) => { g.slowmo(1.4, 0.25); g.hud.showBig('NETA IS FINISHED', '#ffc531', 2.5); g.rewards.event('NETA CAUGHT', 2500, 160); }),
      ],
    },
  };
}

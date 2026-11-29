// v11 MISSION KIT - new kinds of steps for the WOW moments, built on the systems the game already has.
// Every step: { label (the STEPS list), how (help key), start(g, m), update(g, m, dt) -> true = done, end(g, m) }.
// Rule: a step can never get stuck - fall off a roof and you are put back on the last one, miss a jump and the
// next chance comes, a wrong guess costs time but the mission goes on.
import * as THREE from 'three';
import * as K from './mkit.js';
import { dist, yawOf, pick } from './util.js';
import { anim, addMesh, tiffinGeo } from './props11.js';
import { AmbientPerson } from './ambient.js';
import { CharacterRig, CROWD_MEN, CROWD_WOMEN } from './characters.js';

const PI = Math.PI;
const near = (g, x, z, r) => { const T = g.dispatch.target; return dist(T.x, T.z, x, z) < r; };
const subsDone = (g) => g.hud.subT <= 0 && !g.hud.subQueue.length;

// Put Vikram on a spot up high (a roof, a deck, a train) - no fall from the sky.
export function putOn(g, x, z, y, yaw) {
  const P = g.player;
  if (P.inCar) g.driving.exit(true);
  g.placePlayer(x, z, yaw ?? P.yaw);
  P.y = y; P.vy = 0; P.grounded = true;
}

// ---------- PARKOUR: run and jump across platforms to a goal up high ----------
// o: { text, label?, goal: {x, z, r, y}, cps: [[x, z, y], ...] (respawn points), fallY, how?, onFall? }
// Fall below fallY and you are back on the last checkpoint you reached (a little health lost).
export function parkour(o) {
  let cp = 0, fallT = 0;
  return {
    label: o.label || o.text, how: o.how || 'parkour',
    start: (g, m) => { cp = 0; fallT = 0; m.objective(o.text); m.marker(o.goal.x, o.goal.z, o.goal.r, false, o.goal.y); },
    update: (g, m, dt) => {
      const P = g.player;
      // highest checkpoint reached (standing on it)
      const standing = P.grounded && P.plat;   // a checkpoint counts only when he stands on that roof
      o.cps.forEach(([x, z, y], i) => { if (i > cp && standing && dist(P.x, P.z, x, z) < 7 && Math.abs(P.y - y) < 0.8) cp = i; });
      if (P.y < o.fallY && !P.inCar) {
        fallT += dt;
        if (fallT > 0.5) {
          fallT = 0;
          const [x, z, y] = o.cps[cp];
          putOn(g, x, z, y + 0.1);
          P.health = Math.max(15, P.health - 8);
          g.hud.toast(o.fallText || 'You fell! Back on the last roof - try the jump again (sprint + JUMP)');
          g.camera3p.snapBehind();
          if (o.onFall) o.onFall(g, m);
        }
        return false;
      }
      fallT = 0;
      m.marker(o.goal.x, o.goal.z, o.goal.r, false, o.goal.y);
      return dist(P.x, P.z, o.goal.x, o.goal.z) < o.goal.r && P.y > o.goal.y - 0.6 && P.grounded && !P.inCar;
    },
    end: (g, m) => m.marker(null),
  };
}

// ---------- CLIMB: walk to a ladder, tap CLIMB - up you go (roof, water tank, crane, tower) ----------
// o: { x, z (ladder foot), to: [x, z, y], text, label?, button? }
export function climb(o) {
  let t = -1, from = null;
  return {
    label: o.label || o.text, how: 'climb',
    start: (g, m) => {
      t = -1;
      m.objective(o.text); m.marker(o.x, o.z, 1.6);
      g.setSpecial({ label: o.button || 'CLIMB', icon: '&#129692;', onPress: (gg) => { if (t < 0 && !gg.player.inCar && dist(gg.player.x, gg.player.z, o.x, o.z) < 2.4) { t = 0; from = { x: gg.player.x, z: gg.player.z, y: gg.player.y }; } } });
    },
    update: (g, m, dt) => {
      const P = g.player, close = !P.inCar && dist(P.x, P.z, o.x, o.z) < 2.4;
      if (t < 0) {
        document.getElementById('btn-special').classList.toggle('pulse', close);
        m.objective(close ? `Tap ${o.button || 'CLIMB'} to climb up` : o.text);
        return false;
      }
      t += dt;
      const k = Math.min(1, t / (o.time || 1.6)), [tx, tz, ty] = typeof o.to === 'function' ? o.to(m) : o.to;
      P.x = from.x + (tx - from.x) * Math.max(0, k * 1.4 - 0.4); P.z = from.z + (tz - from.z) * Math.max(0, k * 1.4 - 0.4);
      P.y = from.y + (ty - from.y) * Math.min(1, k * 1.15); P.vy = 0; P.vx = P.vz = 0; P.speed = 0;
      if (k >= 1) { putOn(g, tx, tz, ty + 0.05); return true; }
      return false;
    },
    end: (g, m) => { g.setSpecial(null); m.marker(null); },
  };
}

// ---------- A target car that drives a fixed route (through the market...) ----------
// Mission car in "tail" mode (no signals) that gets the next route point each time it arrives.
export function routeCar(g, m, car, route, o = {}) {
  let i = 0;
  const next = () => { const [x, z] = route[i % route.length]; car.dest = { x, z }; car.arrived = false; car.hold = false; car.routeTo(car.destNode()); };
  car.obeySignals = false; car.cruise = o.speed || 14; car.accel = o.accel || 5;
  next();
  anim(m, () => {
    if (car.wrecked || car.exploded || car.playerControlled || car.routeStop) return;
    if (car.arrived || dist(car.x, car.z, car.dest.x, car.dest.z) < 9) { i++; if (i >= route.length && !o.loop) { i = route.length - 1; } next(); }
  });
  return car;
}

// ---------- FIND SOMEONE IN A CROWD before the time runs out ----------
// o: { crowd: [[x, z, yaw, gesture, rig, y?]...], target: index, clue, text, sec, wrongCost, onFound(g, m, p) }
// Walk up to a person (1.6 m): the right one reacts, the wrong one costs a few seconds.
export function crowdFind(o) {
  let t = 0, found = false, checked = new Set();
  return {
    label: o.text, how: 'crowd',
    start: (g, m) => {
      t = o.sec; found = false; checked = new Set();
      m.vars.crowdTarget = o.target;   // (test hint: which one is right - nothing on screen uses it)
      m.vars.crowd = o.crowd.map(([x, z, yaw, gesture, rig, y], i) => {
        const p = new AmbientPerson(g, x, z, yaw, { rig: new CharacterRig(rig || pick(i % 2 ? CROWD_WOMEN : CROWD_MEN), { castShadow: false }), gesture: gesture || 'sit' });
        p.calm = true; p.noInteract = true; p.walkTo = null; p.invincible = true;
        if (y != null) { p.fixedY = y; p.groundY = y; }
        g.ambient.push(p); m.track(p);
        return p;
      });
      m.objective(`${o.text} · clue: ${o.clue}`);
      g.hud.toast(`CLUE: ${o.clue}`);
    },
    update: (g, m, dt) => {
      if (found) return true;
      const P = g.player;
      t -= dt;
      g.hud.setProgress(`FIND HIM · ${Math.ceil(t)}s · clue: ${o.clue}`, Math.max(0, t / o.sec), t < 10 ? '#ff5a4d' : '#ffc531');
      if (t <= 0) { m.fail(o.failText || 'Time is up - he slipped away'); return false; }
      m.vars.crowd.forEach((p, i) => {
        if (checked.has(i) || P.inCar || dist(P.x, P.z, p.x, p.z) > 1.7) return;
        checked.add(i);
        if (i === o.target) {
          found = true; g.hud.hideProgress();
          if (p.rig) p.rig.setGesture('look');
          g.slowmo(0.7, 0.4); g.hud.showBig(o.foundBig || 'FOUND HIM!', '#ffc531', 1.6);
          if (o.onFound) o.onFound(g, m, p);
        } else {
          t -= o.wrongCost ?? 5;
          g.hud.popup(pick(['NOT HIM', 'WRONG MAN', 'NAHI, YEH NAHI']), 'bad');
          if (p.rig) p.rig.setGesture('talk');
          p.faceTarget = P;
        }
      });
      m.marker(null);
      return false;
    },
    end: (g) => g.hud.hideProgress(),
  };
}

// ---------- PICK THE RIGHT ONE among identical things (tiffins, wires, clues) ----------
// o: { at: [x, z], n, right, text, clue, sec, hold, onRight, onWrong }  - the right one has a small red mark.
export function pickRight(o) {
  let t = 0, cur = -1, hold = 0, done = false, wrong = 0;
  return {
    label: o.text, how: 'pickright',
    start: (g, m) => {
      t = o.sec; cur = -1; hold = 0; done = false; wrong = 0;
      const [cx, cz] = o.at, gy = g.world.groundAt(cx, cz);
      // a long rack with the boxes in two rows
      addMesh(g, m, new THREE.BoxGeometry(o.n * 0.32 + 0.6, 0.9, 1.4).translate(0, 0.45, 0), cx, gy, cz, 0, new THREE.MeshStandardMaterial({ color: 0x6b4520, roughness: 0.9 }));
      m.vars.itemRight = o.right;      // (test hint)
      m.vars.items = Array.from({ length: o.n }, (_, i) => {
        const x = cx - (o.n * 0.32) / 2 + 0.3 + (i % Math.ceil(o.n / 2)) * 0.64, z = cz + (i < o.n / 2 ? -0.35 : 0.35);
        addMesh(g, m, tiffinGeo(i === o.right), x, gy + 0.9, z, Math.random() * 6);
        return { x, z, i, gone: false };
      });
      m.objective(`${o.text} · clue: ${o.clue}`); m.marker(cx, cz, 2);
      g.hud.toast(`CLUE: ${o.clue}`);
    },
    update: (g, m, dt) => {
      if (done) return true;
      const P = g.player;
      t -= dt;
      if (t <= 0) { m.fail(o.failText || 'Too slow - the dabbawala came back'); return false; }
      let best = -1, bd = 0.7;
      for (const it of m.vars.items) { if (it.gone) continue; const d = dist(P.x, P.z, it.x, it.z); if (d < bd) { bd = d; best = it.i; } }
      if (best !== cur) { cur = best; hold = 0; }
      if (cur >= 0 && !P.inCar) {
        hold += dt;
        g.hud.setProgress(`CHECKING THIS ONE... (stay close) · ${Math.ceil(t)}s`, hold / (o.hold || 1.2), '#ffc531');
        if (hold >= (o.hold || 1.2)) {
          const it = m.vars.items[cur]; it.gone = true; hold = 0;
          if (cur === o.right) { done = true; g.hud.hideProgress(); g.hud.showBig(o.rightBig || 'THE RIGHT ONE!', '#4dff66', 1.4); if (o.onRight) o.onRight(g, m); }
          else { wrong++; t -= o.wrongCost ?? 8; g.hud.popup('WRONG ONE! (-8 s)', 'bad'); if (o.onWrong) o.onWrong(g, m, wrong); }
          cur = -1;
        }
      } else g.hud.setProgress(`${o.short || 'Find the marked one'} · ${Math.ceil(t)}s`, Math.max(0, t / o.sec), t < 12 ? '#ff5a4d' : '#7dff8a');
      return false;
    },
    end: (g, m) => { g.hud.hideProgress(); m.marker(null); },
  };
}

// ---------- HOLD THE MISSION BUTTON in a zone (spray water, pull the rope, defuse...) ----------
// o: { at: () => [x, z] | [x, z], r, sec, button, icon, text, doing, car? (from a car), onTick }
export function holdButton(o) {
  let t = 0;
  const where = (m) => (typeof o.at === 'function' ? o.at(m) : o.at);
  return {
    label: o.label || o.text, how: o.how || 'holdbtn',
    start: (g, m) => { t = 0; m.objective(o.text); const [x, z] = where(m); m.marker(x, z, o.r); g.setSpecial({ label: o.button, icon: o.icon }); },
    update: (g, m, dt) => {
      const P = g.player, [x, z] = where(m), inZone = near(g, x, z, o.r) && (o.car ? P.inCar : !P.inCar);
      m.marker(x, z, o.r);
      const held = g.special && g.special.held;
      document.getElementById('btn-special').classList.toggle('pulse', inZone && !held);
      if (inZone && held) { t += dt; if (o.onTick) o.onTick(g, m, dt, t); }
      if (inZone || t > 0) g.hud.setProgress(inZone ? (held ? `${o.doing || 'WORKING'}... ${Math.ceil(o.sec - t)}s` : `HOLD ${o.button}`) : 'Get back in the circle!', t / o.sec, inZone ? '#ffc531' : '#ff5a4d');
      else g.hud.hideProgress();
      return t >= o.sec;
    },
    end: (g, m) => { g.hud.hideProgress(); m.marker(null); g.setSpecial(null); },
  };
}

// ---------- Choose 1 of 3 (a clue, a wire, an answer) ----------
// o: { q, options: [a, b, c], right (0-2 or null), text, onPick(g, m, k, ok) }
export function choose3(o) {
  let picked = -1;
  const $ = (id) => document.getElementById(id);
  return {
    label: o.text || 'Choose', how: 'choose',
    start: (g, m) => {
      picked = -1;
      g.controls.releaseAll(); document.exitPointerLock?.();
      $('choice-q').textContent = o.q;
      ['choice-a', 'choice-b', 'choice-c'].forEach((id, i) => { const b = $(id); if (!b) return; b.textContent = o.options[i] || ''; b.classList.toggle('hidden', !o.options[i]); b.onclick = () => { if (g.choiceHook) g.choiceHook(i); }; });
      $('choice').classList.remove('hidden');
      g.choiceHook = (k) => { picked = typeof k === 'number' ? k : k === 'a' ? 0 : k === 'b' ? 1 : 2; };
      m.objective(o.text || o.q);
    },
    update: (g, m) => {
      if (picked < 0) return false;
      const ok = o.right == null || picked === o.right;
      if (o.onPick) o.onPick(g, m, picked, ok);
      return true;
    },
    end: (g) => { $('choice').classList.add('hidden'); const c = $('choice-c'); if (c) c.classList.add('hidden'); g.choiceHook = null; },
  };
}

// ---------- RIDE: jump on a moving vehicle when you are right next to it (bus, truck, train) ----------
// o: { target: (m) => {x, z, y (roof), yaw, speed}, text, button, reach, onBoard }
export function boardMoving(o) {
  let done = false;
  return {
    label: o.text, how: 'board',
    start: (g, m) => {
      done = false; m.objective(o.text);
      g.setSpecial({ label: o.button || 'JUMP ON', icon: '&#11014;', onPress: (gg) => {
        const t = o.target(m, gg), P = gg.player, T = gg.dispatch.target;
        if (!t || dist(T.x, T.z, t.x, t.z) > (o.reach || 5)) { gg.hud.popup('GET CLOSER!', 'bad'); return; }
        if (o.matchSpeed && P.inCar && Math.abs(gg.driving.speed - (t.speed || 0)) > o.matchSpeed) { gg.hud.popup('MATCH ITS SPEED!', 'bad'); return; }
        done = true; putOn(gg, t.x, t.z, t.y + 0.1, t.yaw);
        gg.slowmo(0.8, 0.35); gg.hud.showBig(o.big || 'JUMPED ON!', '#ffc531', 1.4);
        if (o.onBoard) o.onBoard(gg, m);
      } });
    },
    update: (g, m) => {
      if (done) return true;
      const t = o.target(m, g);
      if (t) { m.marker(t.x, t.z, 3, true); const T = g.dispatch.target, close = dist(T.x, T.z, t.x, t.z) < (o.reach || 5); document.getElementById('btn-special').classList.toggle('pulse', close); m.objective(close ? `Tap ${o.button || 'JUMP ON'} now!` : o.text); }
      return false;
    },
    end: (g, m) => { g.setSpecial(null); m.marker(null); },
  };
}

// ---------- Survive / do something for a while (with an optional per-frame rule) ----------
export function timed(o) {
  let t = 0;
  return {
    label: o.label || o.text, how: o.how || 'hold',
    start: (g, m) => { t = 0; m.objective(o.text); if (o.start) o.start(g, m); },
    update: (g, m, dt) => {
      t += dt;
      if (o.tick && o.tick(g, m, dt, t) === false) return false;
      g.hud.setProgress(`${o.bar || 'HOLD ON'} ${Math.ceil(Math.max(0, o.sec - t))}s`, Math.min(1, t / o.sec), o.color || '#ffc531');
      return t >= o.sec;
    },
    end: (g, m) => { g.hud.hideProgress(); if (o.end) o.end(g, m); },
  };
}

// ---------- A route of checkpoints (footpath, mall, beach...): pass each yellow ring in order ----------
// o: { cps: [[x, z, r?, label?], ...], text, car? (must be in a vehicle), carText?, onReach(g, m, i) }
// The task text stays the same (the voice says it once); the bar shows which checkpoint is next.
export function checkpoints(o) {
  let i = 0;
  return {
    label: o.text, how: o.how || (o.car ? 'gocar' : 'go'),
    start: (g, m) => { i = 0; m.objective(o.text); const [x, z, r] = o.cps[0]; m.marker(x, z, r || 8, true); },
    update: (g, m) => {
      const P = g.player;
      if (o.car && !P.inCar) { m.objective(o.carText || 'Get back in a car (walk up to any car, tap ENTER)'); g.hud.hideProgress(); return false; }
      m.objective(o.text);
      const [x, z, r = 8, label] = o.cps[i];
      m.marker(x, z, r, true);
      g.hud.setProgress(`CHECKPOINT ${i + 1} / ${o.cps.length}${label ? ' · ' + label : ''}`, i / o.cps.length, '#ffc531');
      if (near(g, x, z, r)) {
        if (o.onReach) { try { o.onReach(g, m, i); } catch (e) { /* a checkpoint effect can never block the route */ } }
        g.music.checkpoint(); i++;
        if (i >= o.cps.length) return true;
      }
      return false;
    },
    end: (g, m) => { m.marker(null); g.hud.hideProgress(); },
  };
}

export { near, subsDone };

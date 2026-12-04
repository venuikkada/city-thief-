// Realistic people: Microsoft Rocketbox avatars (MIT licence) with their own
// motion-captured animations (walk, run, sprint, crouch, talk, phone, chai, dance, cheer, sit...).
// The arms are posed in code when holding a gun so it points where you aim.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { clamp, angleDiff } from './util.js';

const A = { models: {}, clips: { m: {}, f: {} } };

// Crowd people (id -> female?). Loaded in the background after the game starts.
export const CROWD_MEN = ['m_kurta', 'm_jacket', 'm_delivery', 'm_denim', 'm_red', 'm_tee', 'm_sweater', 'm_hoodie', 'm_office', 'm_worker'];
export const CROWD_WOMEN = ['f_salwar', 'f_purple', 'f_green', 'f_grey', 'f_sporty', 'f_pink', 'f_coat'];
const FIRST_CROWD = ['m_kurta', 'f_salwar', 'm_jacket', 'f_purple', 'm_delivery', 'f_green'];
const CORE = ['vikram', 'ravi', 'police', 'swat'];

// Phone-friendly limits: hide people beyond this distance; only close people cast shadows.
export const LOD = { cull: 95, shadow: 30, life: 22 };   // life: v13 head turns / flinches only this close
export function setCharacterQuality(q) {
  LOD.cull = { low: 50, medium: 70, high: 110 }[q] || 95;
  LOD.shadow = { low: 0, medium: 22, high: 35 }[q] ?? 30;
  LOD.life = { low: 13, medium: 18, high: 26 }[q] || 22;
}

let loader = null;
function getLoader(manager) {
  if (!loader) { loader = new GLTFLoader(manager); loader.setMeshoptDecoder(MeshoptDecoder); }
  return loader;
}

function prepareModel(gltf) {
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.material && o.material.alphaTest > 0) o.material.alphaToCoverage = false;
  });
  return gltf.scene;
}

async function loadModel(id) {
  const g = await getLoader().loadAsync(`assets/people/${id}.glb`);
  A.models[id] = prepareModel(g);
}

// The merged animation files renamed some bones (e.g. "Bip01_L_Calf_3"): undo that.
function fixClipNames(gltf) {
  const out = {};
  for (const a of gltf.animations) {
    for (const t of a.tracks) t.name = t.name.replace(/^(.+?)_\d+(\.(quaternion|position))$/, '$1$2');
    a.speedMps = inPlace(a);
    out[a.name] = a;
  }
  return out;
}

// The walk / run clips move the hips forward by themselves (root motion: 1.2 m a step cycle when walking,
// 3.5 m when sprinting). The game already moves people, so the body slid ahead and snapped back every
// cycle: it looked like running on the spot, in double time. Keep the clips in place (the up-down bob
// stays) and remember how fast each clip walks, so the legs move exactly as fast as the person does.
function inPlace(clip) {
  const t = clip.tracks.find((k) => k.name === 'Bip01.position');
  if (!t) return 0;
  const v = t.values, ts = t.times, n = ts.length, span = ts[n - 1] - ts[0];
  if (n < 2 || span <= 0) return 0;
  const dx = v[(n - 1) * 3] - v[0], dz = v[(n - 1) * 3 + 2] - v[2], drift = Math.hypot(dx, dz);
  if (drift < 0.1) return 0;
  for (let i = 0; i < n; i++) { const f = (ts[i] - ts[0]) / span; v[i * 3] -= dx * f; v[i * 3 + 2] -= dz * f; }
  return drift / span;
}

export async function loadCharacters(manager) {
  const L = getLoader(manager);
  const [am, af] = await Promise.all([L.loadAsync('assets/people/anim_m.glb'), L.loadAsync('assets/people/anim_f.glb')]);
  A.clips.m = fixClipNames(am);
  A.clips.f = fixClipNames(af);
  await Promise.all([...CORE, ...FIRST_CROWD].map(loadModel));
}

// Rest of the crowd, after the game has started (keeps the first load short).
export async function loadMoreCrowd() {
  for (const id of [...CROWD_MEN, ...CROWD_WOMEN]) {
    if (A.models[id]) continue;
    try { await loadModel(id); } catch (e) { /* skip one that fails */ }
  }
}

export function loadedCrowd(female) {
  return (female ? CROWD_WOMEN : CROWD_MEN).filter((id) => A.models[id]);
}

// Which clip plays for each action, per body type.
const CLIP_NAMES = {
  m: { idle: 'idle', walk: 'walk', run: 'run', sprint: 'run_fast', crouch: 'crouch_idle', talk: 'gestic_talk', listen: 'gestic_listen',
    phone: 'cell_phone_talk', dance: 'dancing_cool', cheer: 'cheer', drink: 'drink_idle', sit: 'sit_chair_idle', look: 'idle_look_around', wait: 'idle_waiting' },
  f: { idle: 'idle', walk: 'walk', run: 'run', sprint: 'run_fast', crouch: 'crouch_idle', talk: 'gestic_talk', listen: 'gestic_talk',
    phone: 'cell_phone_textmessage', dance: 'dancing_cool', cheer: 'cheer', drink: 'drink_idle', sit: 'sit_chair_idle', look: 'idle', wait: 'idle' },
};
const GESTURES = ['talk', 'listen', 'phone', 'dance', 'cheer', 'drink', 'sit', 'look', 'wait'];

// Natural speeds (m/s) of the walk / run / sprint clips, to match the step rate.
const GAIT = { walk: 1.35, run: 3.9, sprint: 6.2 };

const BONES = {
  RightArm: 'Bip01_R_UpperArm', RightForeArm: 'Bip01_R_Forearm', RightHand: 'Bip01_R_Hand',
  LeftArm: 'Bip01_L_UpperArm', LeftForeArm: 'Bip01_L_Forearm', LeftHand: 'Bip01_L_Hand',
  Head: 'Bip01_Head', Neck: 'Bip01_Neck', Spine: 'Bip01_Spine', Spine1: 'Bip01_Spine1', Spine2: 'Bip01_Spine2', Pelvis: 'Bip01_Pelvis',
  LeftUpLeg: 'Bip01_L_Thigh', LeftLeg: 'Bip01_L_Calf', RightUpLeg: 'Bip01_R_Thigh', RightLeg: 'Bip01_R_Calf',
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _q3 = new THREE.Quaternion(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const yawOf = (q) => { _v.set(0, 0, 1).applyQuaternion(q); return Math.atan2(_v.x, _v.z); };
const UP = new THREE.Vector3(0, 1, 0);

// v13: where Vikram's head is (main.js sets it every frame): people close by turn their heads to look at him.
export const LOOK = { x: 0, y: 0, z: 0, on: false };
// v13.1 neck limits (Vikram and every person): the head turns at most 60 deg left/right and about 30 deg up/down from the
// chest, eases with a top speed (no snapping), and comes back to straight when the target goes behind the shoulder
// (people standing about turn their whole body slowly instead - ambient.js). A last check measures where the face really
// points (animation + look + aim twist together) and pulls it back inside 60 deg, so no neck ever twists like an owl.
export const NECK = { yaw: 1.047, pitch: 0.4, behind: 1.75, speed: 3.2 };
const HEAD_FWD = new Map();   // model id -> which way the head bone faces (from the model's T-pose)

// v13: outfit colours. Every crowd body comes in 4 looks - as made + 3 recoloured outfits - so the 17 bodies
// give 68 different people. Only the clothes change: skin (warm, medium-saturated colours) is left alone.
// [hue shift, saturation x, brightness x, hue for grey / white clothes, saturation added to grey clothes]
const TINTS = [null, [0.33, 1.0, 0.95, 0.6, 0.3], [0.58, 0.9, 1.08, 0.3, 0.22], [0.14, 1.15, 0.8, 0.0, 0.0]];
export const LOOKS = 4;
const tinted = new Map();
const TINT_GLSL = `
vec3 rgb2hsv13(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x); }
vec3 hsv2rgb13(vec3 c) { vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0); vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y); }`;
function tintedMaterial(base, k) {
  const key = base.uuid + k;
  if (tinted.has(key)) return tinted.get(key);
  const m = base.clone(), T = TINTS[k];
  const u = { a: { value: new THREE.Vector3(T[0], T[1], T[2]) }, b: { value: new THREE.Vector2(T[3], T[4]) } };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTintA = u.a; sh.uniforms.uTintB = u.b;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTintA; uniform vec2 uTintB;' + TINT_GLSL)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 srgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2)); vec3 h = rgb2hsv13(srgb);
        float warm = 1.0 - smoothstep(0.1, 0.14, h.x) + smoothstep(0.93, 0.97, h.x);
        float skin = clamp(warm, 0.0, 1.0) * smoothstep(0.14, 0.24, h.y) * (1.0 - smoothstep(0.62, 0.75, h.y)) * smoothstep(0.14, 0.3, h.z);
        float grey = 1.0 - smoothstep(0.08, 0.22, h.y);
        vec3 t = vec3(mix(fract(h.x + uTintA.x), uTintB.x, grey), mix(clamp(h.y * uTintA.y, 0.0, 1.0), uTintB.y * smoothstep(0.1, 0.4, h.z), grey), clamp(h.z * uTintA.z, 0.0, 1.0));
        diffuseColor.rgb = mix(pow(hsv2rgb13(t), vec3(2.2)), diffuseColor.rgb, skin); }`);
  };
  m.customProgramCacheKey = () => 'tint13';
  tinted.set(key, m);
  return m;
}

export class CharacterRig {
  // id: 'vikram' | 'ravi' | 'police' | 'swat' | one of the crowd ids
  constructor(id, opts = {}) {
    if (!A.models[id]) id = A.models.m_kurta ? 'm_kurta' : Object.keys(A.models)[0];
    this.id = id;
    this.sex = id.startsWith('f_') ? 'f' : 'm';
    this.root = new THREE.Group();
    this.model = SkeletonUtils.clone(A.models[id]);
    this.root.add(this.model);
    this.meshes = [];
    this.castsShadow = !!opts.castShadow; this.shadowOn = !this.castsShadow;
    this.model.traverse((o) => { if (o.isMesh) { this.meshes.push(o); o.castShadow = this.castsShadow; } });
    this.look = opts.look || 0;   // v13: outfit colour (0 = as made)
    if (this.look) for (const m of this.meshes) if (m.material && /_body$/.test(m.material.name || '')) m.material = tintedMaterial(m.material, this.look);
    this.shadowOn = this.castsShadow;

    this.bones = {};
    for (const [key, name] of Object.entries(BONES)) {
      const b = this.model.getObjectByName(name);
      if (b) this.bones[key] = b;
    }

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    const clips = A.clips[this.sex], names = CLIP_NAMES[this.sex];
    for (const [key, clipName] of Object.entries(names)) {
      const clip = clips[clipName];
      if (!clip) continue;
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(key === 'idle' ? 1 : 0);
      a.time = Math.random() * clip.duration;   // crowds do not move in step
      this.actions[key] = a;
    }
    // Some names share one clip (women: look / wait = idle, listen = talk): weights are added up per clip,
    // otherwise one name would switch off the other and leave a stiff T-pose.
    // Natural speed of this body's walk / run / sprint clips (m/s), so the feet do not slide.
    const sp = (k) => (clips[names[k]] && clips[names[k]].speedMps) || GAIT[k];
    this.gait = { walk: sp('walk'), run: sp('run'), sprint: sp('sprint') };
    this.uniq = [...new Set(Object.values(this.actions))];
    this.uniq.forEach((act, i) => { act.wi = i; });
    this.wts = new Float32Array(this.uniq.length);
    this.pending = 0;
    this.gesture = null; this.gestureW = 0;
    this.aimW = 0; this.aimDir = new THREE.Vector3(0, 0, 1);
    this.dead = false; this.fall = 0;
    this.crouchW = 0; this.lean = 0; this.twist = 0;
    this.t = Math.random() * 10;
    this.reverse = false;
    // v13: head turns (looks at Vikram, glances about), flinch when hit, falling body.
    this.lookYaw = 0; this.lookPitch = 0; this.glanceT = Math.random() * 4; this.glance = 0; this.flinchT = 0; this.mixed = false;
    this.fallAng = 0; this.fallV = 0; this.settled = false; this.frozen = false; this.kickW = 0;
  }

  // Blend idle / walk / run / sprint from the real speed (m/s). crouch 0..1.
  // Each gait plays alone (speeded up or slowed down to match the feet to the ground);
  // two gaits only mix in a short window while changing speed, so legs never look "double".
  setMotion(speed, crouch = 0) {
    if (this.dead) return;
    const a = this.actions;
    const s = Math.abs(speed);
    const k1 = clamp((s - 0.1) / 0.5, 0, 1), k2 = clamp((s - 2.2) / 0.6, 0, 1), k3 = clamp((s - 5.3) / 0.6, 0, 1);
    const idle = 1 - k1, walk = k1 * (1 - k2), run = k1 * k2 * (1 - k3), sprint = k1 * k2 * k3;
    const ges = this.gesture && a[this.gesture] ? this.gestureW * idle : 0;
    const crouchIdle = a.crouch ? crouch * idle : 0;
    const k = (1 - ges) * (1 - crouchIdle);
    const dir = this.reverse ? -1 : 1;
    const W = this.wts;
    W.fill(0);
    if (a.idle) W[a.idle.wi] += idle * k;
    if (a.walk) { W[a.walk.wi] += walk * k; a.walk.timeScale = dir * clamp(s / this.gait.walk, 0.5, 1.8); }
    if (a.run) { W[a.run.wi] += run * k; a.run.timeScale = dir * clamp(s / this.gait.run, 0.7, 1.6); }
    if (a.sprint) { W[a.sprint.wi] += sprint * k; a.sprint.timeScale = clamp(s / this.gait.sprint, 0.85, 1.3); }
    if (a.crouch) W[a.crouch.wi] += crouchIdle;
    if (this.gesture && a[this.gesture]) W[a[this.gesture].wi] += ges * (1 - crouchIdle);
    for (let i = 0; i < this.uniq.length; i++) this.uniq[i].setEffectiveWeight(W[i]);
    this.crouchW = crouch;
    this.moveCrouch = crouch * (1 - idle);   // bend the legs in code only while moving crouched
  }

  // Free this body's bone data on the graphics card (the body shape and clothes are shared and stay).
  // Call it when the person is gone for good; if the body is shown again, three.js simply rebuilds it.
  dispose() {
    for (const m of this.meshes) if (m.isSkinnedMesh && m.skeleton) m.skeleton.dispose();
  }

  setGesture(name, weight = 1) {
    if (name && !this.actions[name]) name = name === 'agree' || name === 'headShake' ? 'listen' : 'talk';
    this.gesture = name;
    this.gestureW = name ? weight : 0;
  }

  setAim(weight, dir) {
    this.aimW = weight;
    if (dir) this.aimDir.copy(dir).normalize();
  }

  die(pushX = 0, pushZ = 1) {
    if (this.dead) return;
    this.dead = true;
    for (const a of Object.values(this.actions)) a.setEffectiveWeight(0);
    if (this.actions.idle) this.actions.idle.setEffectiveWeight(1);
    this.fallDir = Math.atan2(pushX, pushZ) - this.root.rotation.y;
    this.fallAng = 0; this.fallV = 1.3 + Math.random() * 0.9; this.settled = false; this.frozen = false; this.restT = 0; this.flinchT = 0;
  }

  // v13: a hit makes the body flinch away from the shot for a moment (spine, chest and head).
  hit(fromX, fromZ, amount = 10) {
    if (this.dead) return;
    const dx = this.root.position.x - fromX, dz = this.root.position.z - fromZ, dl = Math.hypot(dx, dz) || 1;
    this.flinchX = dx / dl; this.flinchZ = dz / dl; this.flinchT = 0.42; this.flinchK = clamp(amount / 30, 0.45, 1.1);
  }

  update(dt, distanceToCamera = 0) {
    const far = distanceToCamera > LOD.cull;
    this.root.visible = !far;
    if (far) return;
    const shadow = this.castsShadow && distanceToCamera < LOD.shadow;
    if (shadow !== this.shadowOn) { this.shadowOn = shadow; for (const m of this.meshes) m.castShadow = shadow; }

    this.pending += dt;
    const every = distanceToCamera > 60 ? 0.1 : distanceToCamera > 30 ? 0.045 : 0;
    this.mixed = false;
    if (!this.frozen && this.pending >= every) {   // (a body lying still keeps its last pose)
      this.mixer.update(this.pending);
      this.pending = 0;
      this.mixed = true;
    }
    this.t += dt;

    if (this.dead) { this.fallStep(dt); return; }
    this.model.position.y = -this.moveCrouch * 0.32;
    // No new pose from the clips this frame (far away): keep the last one - turning the bones again would add up.
    if (!this.mixed) return;
    if (this.moveCrouch > 0.01 || Math.abs(this.twist) > 0.01 || Math.abs(this.lean) > 0.01) this.poseExtras();
    if (this.aimW > 0.01) this.poseArms();
    if (this.kickW > 0.01) this.poseKick(this.kickW);
    if (distanceToCamera < LOD.life) this.poseLife(dt);
  }

  // v13 falling body (instead of tipping over like a plank): it falls faster and faster, hits the ground,
  // bounces a little and lies still; arms fly out, knees bend, the head drops, it slides a bit with the hit.
  fallStep(dt) {
    const lim = Math.PI / 2 * 0.97;
    if (!this.settled) {
      let w = this.fallV, a = this.fallAng;
      w += Math.sin(Math.max(0.08, a)) * 10 * dt;
      a += w * dt;
      if (a >= lim) { a = lim; if (w > 1.6) w = -w * 0.25; else { w = 0; this.settled = true; } }
      if (a < 0.05) { a = 0.05; w = Math.abs(w) * 0.3 + 0.5; }
      this.fallAng = a; this.fallV = w;
    } else if (!this.frozen) { this.restT = (this.restT || 0) + dt; if (this.restT > 0.5) this.frozen = true; }
    const e = this.fallAng / lim, fd = this.fallDir || 0;
    this.fall = e;
    this.model.quaternion.setFromAxisAngle(_v.set(Math.cos(fd), 0, -Math.sin(fd)), this.fallAng);
    this.model.position.set(Math.sin(fd) * e * 0.35, e * 0.15, Math.cos(fd) * e * 0.35);
    if (this.mixed) this.poseLimp(e);
  }
  poseLimp(e) {
    const b = this.bones;
    this.root.updateMatrixWorld(true);
    this.model.getWorldQuaternion(_q3);
    const fwd = _v3.set(0, 0, 1).applyQuaternion(_q3), left = _v4.set(1, 0, 0).applyQuaternion(_q3);
    if (b.LeftArm) rotateWorld(b.LeftArm, fwd, 0.95 * e);
    if (b.RightArm) rotateWorld(b.RightArm, fwd, -0.95 * e);
    if (b.LeftLeg) rotateWorld(b.LeftLeg, left, 0.5 * e);
    if (b.RightLeg) rotateWorld(b.RightLeg, left, 0.35 * e);
    if (b.Head) rotateWorld(b.Head, left, 0.45 * e);
  }

  // v13 front kick (w 0..1): the right leg swings up and forward, the body leans back to balance.
  poseKick(w) {
    const b = this.bones;
    if (!b.RightUpLeg) return;
    this.root.updateMatrixWorld(true);
    const y = this.root.rotation.y, left = _v4.set(Math.cos(y), 0, -Math.sin(y));
    if (b.Spine) rotateWorld(b.Spine, left, -0.3 * w);
    rotateWorld(b.RightUpLeg, left, -1.25 * w);
    if (b.RightLeg) rotateWorld(b.RightLeg, left, 0.15 * w);
    if (b.LeftLeg) rotateWorld(b.LeftLeg, left, 0.25 * w);
  }

  // v13 "alive" layer on top of the clips: the head turns to look at Vikram when he is close (and glances
  // about now and then when he is not), and a hit bends the body away from the shot.
  poseLife(dt) {
    const b = this.bones;
    if (!b.Head || !b.Neck) return;
    let want = null, wantPitch = 0, seen = false;
    this.root.getWorldPosition(_v3);
    const rootYaw = this.root.parent && this.root.parent.isScene ? this.root.rotation.y : yawOf(this.root.getWorldQuaternion(_q3));
    // v13.1: where the chest and the head point right now (from the animation) - the neck turns from the chest.
    const ax = this.headAxes();
    let chestYaw = rootYaw + (this.twist || 0), clipYaw = 0;
    if (ax) { chestYaw = boneYaw(b.Neck.parent, ax.chest, chestYaw); clipYaw = angleDiff(chestYaw, boneYaw(b.Head, ax.head, chestYaw)); }
    this.lookBehind = false;
    if (LOOK.on) {
      const dx = LOOK.x - _v3.x, dz = LOOK.z - _v3.z, d = Math.hypot(dx, dz);
      if (d > 0.6 && d < 7.5) {
        const rel = angleDiff(chestYaw, Math.atan2(dx, dz));
        if (Math.abs(rel) < NECK.behind + (this.lookSeen ? 0.2 : 0)) {
          seen = true; want = clamp(rel, -NECK.yaw, NECK.yaw);
          wantPitch = clamp(Math.atan2(LOOK.y - (_v3.y + 1.6), d), -NECK.pitch, NECK.pitch);
        } else this.lookBehind = d < 4.5;   // behind me: the head goes back to straight (and idle people turn round slowly)
      }
    }
    this.lookSeen = seen;
    if (!seen) {
      this.glanceT -= dt;
      if (this.glanceT <= 0) { this.glanceT = 2.5 + Math.random() * 5; this.glance = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 1.5; }
      if (this.glance && this.aimW < 0.01 && this.gesture !== 'look' && this.gesture !== 'dance') want = this.glance;
    }
    // Ease towards the target (with a top speed: no snapping). Weight 0 = leave the animation's own head alone.
    const k = Math.min(1, dt * 4), top = NECK.speed * Math.max(dt, 1 / 120);
    const tgt = want === null ? clamp(clipYaw, -NECK.yaw, NECK.yaw) : want;
    this.lookYaw = clamp(this.lookYaw + clamp((tgt - this.lookYaw) * k, -top, top), -NECK.yaw, NECK.yaw);
    this.lookPitch = clamp(this.lookPitch + clamp((wantPitch - this.lookPitch) * k, -top, top), -NECK.pitch, NECK.pitch);
    this.lookW = clamp((this.lookW || 0) + (want === null ? -1 : 1) * dt * 2.5, 0, 1);
    const turn = ax ? (this.lookYaw - clipYaw) * this.lookW : this.lookYaw;
    const flinch = this.flinchT > 0;
    if (Math.abs(turn) >= 0.01 || Math.abs(this.lookPitch) >= 0.015 || flinch) {
      this.root.updateMatrixWorld(true);
      const left = _v4.set(Math.cos(chestYaw), 0, -Math.sin(chestYaw));
      if (Math.abs(turn) >= 0.01) { rotateWorld(b.Neck, UP, turn * 0.35); rotateWorld(b.Head, UP, turn * 0.65); }
      if (Math.abs(this.lookPitch) >= 0.015) rotateWorld(b.Head, left, -this.lookPitch);
      if (flinch) {
        this.flinchT -= dt;
        const s = Math.sin(Math.PI * (1 - Math.max(0, this.flinchT) / 0.42)) * 0.34 * this.flinchK;
        const axis = _v4.set(this.flinchZ, 0, -this.flinchX);
        if (b.Spine) rotateWorld(b.Spine, axis, s * 0.45);
        if (b.Spine2) rotateWorld(b.Spine2, axis, s * 0.35);
        rotateWorld(b.Head, axis, s * 0.3);
      }
    }
    if (ax) this.neckGuard(ax, chestYaw);
  }

  // v13.1: which way the head and chest bones face, from the model's bind pose (T-pose: head straight) - once per model.
  headAxes() {
    let v = HEAD_FWD.get(this.id);
    if (v !== undefined) return v;
    v = null;
    try {
      const sm = this.meshes.find((m) => m.isSkinnedMesh);
      const axis = (bone) => {
        const i = sm.skeleton.bones.indexOf(bone);
        if (i < 0) return null;
        const q = new THREE.Quaternion();
        sm.skeleton.boneInverses[i].clone().invert().decompose(_v, q, _v4);
        this.root.updateMatrixWorld(true);
        const qm = this.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(sm.parent.getWorldQuaternion(_q));
        return new THREE.Vector3(0, 0, 1).applyQuaternion(qm.invert()).applyQuaternion(q.invert()).normalize();
      };
      const head = sm && axis(this.bones.Head), chest = sm && this.bones.Neck.parent && axis(this.bones.Neck.parent);
      if (head && chest) v = { head, chest };
    } catch (e) { v = null; }
    HEAD_FWD.set(this.id, v);
    return v;
  }

  // v13.1 last check: where does the face really point (animation + look + flinch together)? Keep it within 60 deg of the chest.
  neckGuard(ax, chestYaw) {
    chestYaw = boneYaw(this.bones.Neck.parent, ax.chest, chestYaw);
    const yaw = angleDiff(chestYaw, boneYaw(this.bones.Head, ax.head, chestYaw)), lim = NECK.yaw + 0.02;
    if (Math.abs(yaw) > lim) { rotateWorld(this.bones.Head, UP, clamp(yaw, -lim, lim) - yaw); this.neckFix = (this.neckFix || 0) + 1; }
    this.neckYaw = clamp(yaw, -lim, lim);   // (tests read these)
    this.neckRaw = yaw;
  }

  // Crouched walking (bent knees, leaning forward) and upper-body twist (aiming while strafing).
  poseExtras() {
    const b = this.bones;
    this.root.updateMatrixWorld(true);
    const left = _v.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q)).clone();
    const c = this.moveCrouch;
    if (c > 0.01) {
      for (const side of ['Left', 'Right']) {
        if (b[side + 'UpLeg']) rotateWorld(b[side + 'UpLeg'], left, -0.95 * c);
        if (b[side + 'Leg']) rotateWorld(b[side + 'Leg'], left, 1.45 * c);
      }
      if (b.Spine) rotateWorld(b.Spine, left, 0.35 * c);
    }
    if (Math.abs(this.twist) > 0.01 && b.Spine1) {
      rotateWorld(b.Spine1, UP, this.twist * 0.55);
      if (b.Spine2) rotateWorld(b.Spine2, UP, this.twist * 0.45);
    }
    if (Math.abs(this.lean) > 0.01 && b.Spine) rotateWorld(b.Spine, left, this.lean);
  }

  // Aim "IK": point the upper arm + forearm along the aim; left hand supports the gun.
  poseArms() {
    const b = this.bones, w = this.aimW, dir = this.aimDir;
    if (!b.RightArm || !b.RightForeArm || !b.RightHand) return;
    this.root.updateMatrixWorld(true);
    // Shoulder slightly towards the centre so the gun lines up with the eyes.
    pointBone(b.RightArm, b.RightForeArm, dir, w);
    pointBone(b.RightForeArm, b.RightHand, dir, w);
    if (b.LeftArm && b.LeftForeArm && b.LeftHand) {
      b.RightHand.getWorldPosition(_v2);
      _v2.addScaledVector(dir, 0.14);
      _v2.y -= 0.03;
      b.LeftArm.getWorldPosition(_v);
      pointBone(b.LeftArm, b.LeftForeArm, _v.subVectors(_v2, _v).normalize(), w * 0.92);
      b.LeftForeArm.getWorldPosition(_v);
      pointBone(b.LeftForeArm, b.LeftHand, _v.subVectors(_v2, _v).normalize(), w * 0.92);
    }
  }

  handPose(outPos, outDir) {
    const b = this.bones;
    if (!b.RightHand || !b.RightForeArm) { this.root.getWorldPosition(outPos).y += 1.3; outDir.set(0, 0, 1); return; }
    b.RightHand.getWorldPosition(outPos);
    b.RightForeArm.getWorldPosition(_v);
    outDir.subVectors(outPos, _v).normalize();
    // Grip sits a little past the wrist.
    outPos.addScaledVector(outDir, 0.07);
  }
}

// Rotate a bone around an axis given in world space.
// v13.1: the left/right direction a bone faces in the world (axis = its forward in bone space); fallback when it points straight up/down.
function boneYaw(bone, axis, fallback) {
  const f = _v2.copy(axis).applyQuaternion(bone.getWorldQuaternion(_q));
  return Math.abs(f.y) > 0.92 ? fallback : Math.atan2(f.x, f.z);
}

function rotateWorld(bone, axis, angle) {
  bone.getWorldQuaternion(_q);
  _q2.setFromAxisAngle(axis, angle).multiply(_q);
  bone.parent.getWorldQuaternion(_q).invert();
  bone.quaternion.copy(_q.multiply(_q2));
  bone.updateMatrixWorld(true);
}

// Turn "bone" so the direction from it to "child" points along "dir" (world), weight w.
const _axis = new THREE.Vector3();
function pointBone(bone, child, dir, w) {
  bone.getWorldQuaternion(_q);
  _axis.copy(child.position).normalize().applyQuaternion(_q);     // current bone direction (world)
  _q2.setFromUnitVectors(_axis, dir).multiply(_q);
  _q.slerp(_q2, w);
  bone.parent.getWorldQuaternion(_q2).invert();
  bone.quaternion.copy(_q2.multiply(_q));
  bone.updateMatrixWorld(true);
}

// A random city person.
export function randomPersonRig(castShadow) {
  const female = Math.random() < 0.42;
  let pool = loadedCrowd(female);
  if (!pool.length) pool = loadedCrowd(!female);
  const id = pool[Math.floor(Math.random() * pool.length)];
  return new CharacterRig(id, { castShadow, look: Math.floor(Math.random() * LOOKS) });   // v13: 17 bodies x 4 outfit colours
}

// Strafing while aiming: the legs follow the walking direction (up to 70 degrees off the aim),
// walking backwards plays the walk in reverse. Returns the yaw the legs should face.
// After turning the body, call rig.twist = angleDiff(bodyYaw, aimYaw) so the chest faces the aim.
const MAX_OFF = 70 * Math.PI / 180;
export function strafeYaw(rig, aimYaw, vx, vz) {
  if (Math.hypot(vx, vz) < 0.3) { rig.reverse = false; return aimYaw; }
  const moveYaw = Math.atan2(vx, vz);
  let rel = angleDiff(aimYaw, moveYaw);
  rig.reverse = Math.abs(rel) > 1.95;   // more than about 110 degrees: walking backwards
  if (rig.reverse) rel = angleDiff(aimYaw, moveYaw + Math.PI);
  return aimYaw + clamp(rel, -MAX_OFF, MAX_OFF);
}
export function twistTo(rig, bodyYaw, aimYaw) { rig.twist = clamp(angleDiff(bodyYaw, aimYaw), -1.4, 1.4); }

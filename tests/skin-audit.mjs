// @ts-check
/**
 * Continuous Hide Audit (`tests/skin-audit.mjs`).
 * The joint audits read pivots, so they pass even when the skinned hide tears. This one poses every titan and measures the
 * deformed skin itself: sound geometry, planted soles, no torn or exploded triangles, limbs that stay inside their hide, and a
 * worker bake identical to the synchronous one. The companions get the same treatment: one closed hide each, limbs bound to their
 * own joints, and nothing torn from tell to knock-out.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { applyTortoiseLimbRetraction } from '../src/titans/tortoise-actuation.js';
import { bakeSkin } from '../src/titans/skin-bake.js';
import { flushSkins, queueSkin, settleSkins } from '../src/titans/skin-queue.js';
import { MINION_MODEL_SCALE, MINION_SPECS, MinionFighter, buildMinionRigForTitan } from '../src/combat/minions.js';

/** @type {Array<[any, () => any]>} */
const ROSTER = [
  [TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig],
  [TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig],
  [TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig],
  [TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig],
];

/** Unique undirected edges, plus how many triangles use each. @param {THREE.BufferGeometry} geo */
function edgesOf(geo) {
  const p = geo.attributes.position.array;
  const ix = /** @type {THREE.BufferAttribute} */ (geo.index).array;
  /** @type {Map<string, number>} */
  const ids = new Map();
  const weld = new Uint32Array(p.length / 3);
  for (let i = 0; i < weld.length; i++) {
    const key = `${p[i * 3]},${p[i * 3 + 1]},${p[i * 3 + 2]}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = i));
    weld[i] = id;
  }
  /** @type {Map<number, number>} */
  const uses = new Map();
  for (let i = 0; i < ix.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const a = weld[ix[i + e]];
      const b = weld[ix[i + ((e + 1) % 3)]];
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return uses;
}

/** Deformed vertex positions in root space. @param {THREE.SkinnedMesh} skin @param {THREE.Object3D} root */
function deform(skin, root) {
  root.updateMatrixWorld(true);
  skin.skeleton.update();
  const toRoot = root.matrixWorld.clone().invert();
  const pos = skin.geometry.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld).applyMatrix4(toRoot).toArray(out, i * 3);
  }
  return out;
}

const v = new THREE.Vector3();
let poseCount = 0;

for (const [spec, build] of ROSTER) {
  const rig = build();
  const J = rig.joints;
  const skin = /** @type {THREE.SkinnedMesh} */ (rig.skin);
  const geo = skin.geometry;
  assert.ok(skin.isSkinnedMesh && skin.visible, `${spec.id}: hide is welded and visible`);

  // 1. Sound geometry
  for (const name of Object.keys(geo.attributes)) {
    assert.ok(geo.attributes[name].array.every(Number.isFinite), `${spec.id}: ${name} is finite`);
  }
  const { skinIndex, skinWeight } = geo.attributes;
  const nBones = skin.skeleton.bones.length;
  for (let i = 0; i < skinWeight.count; i++) {
    const sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
    assert.ok(Math.abs(sum - 1) < 1e-3, `${spec.id}: vertex ${i} weights sum to ${sum}`);
    assert.ok(Math.max(skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)) < nBones);
  }
  const uses = edgesOf(geo);
  let open = 0;
  for (const n of uses.values()) if (n % 2) open++;
  assert.equal(open, 0, `${spec.id}: hide is watertight`);

  // 2. A palette key that does not exist paints pure black
  rig.root.traverse((/** @type {any} */ o) => {
    const c = o.isMesh && o.geometry.attributes.color;
    if (!c) return;
    for (let i = 0; i < c.count; i++) assert.ok(c.getX(i) + c.getY(i) + c.getZ(i) > 0, `${spec.id}: unpainted vertex on ${o.name || o.parent?.name}`);
  });

  // 3. Soles ride the foot alone (heel on the ankle, front on that ankle's toes), so planted feet cannot smear
  const pos = geo.attributes.position;
  let floor = 1e9;
  for (let i = 0; i < pos.count; i++) floor = Math.min(floor, pos.getY(i));
  const boneOf = (/** @type {any} */ o) => skin.skeleton.bones.indexOf(o);
  const feet = [[boneOf(J.ankleL), boneOf(J.toeL)], [boneOf(J.ankleR), boneOf(J.toeR)]];
  for (const foot of feet) assert.ok(foot.every((b) => b >= 0), `${spec.id}: hide is missing a foot joint`);
  let toeVerts = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > floor + 0.35) continue;
    const foot = feet[pos.getX(i) > 0 ? 0 : 1];
    const on = [0, 0];
    for (let k = 0; k < 4; k++) {
      const part = foot.indexOf(skinIndex.getComponent(i, k));
      if (part >= 0) on[part] += skinWeight.getComponent(i, k);
    }
    assert.ok(on[0] + on[1] > 0.98, `${spec.id}: sole vertex ${i} is ${((on[0] + on[1]) * 100).toFixed(0)}% its own foot`);
    if (pos.getZ(i) < J.ankleL.position.z - 0.2) assert.ok(on[0] > 0.98, `${spec.id}: heel vertex ${i} is ${(on[0] * 100).toFixed(0)}% ankle`);
    if (on[1] > 0.9) toeVerts++;
  }
  assert.ok(toeVerts > 20, `${spec.id}: only ${toeVerts} sole vertices follow the toes`);

  // 4. Deformation across the combat envelope
  const f = new TitanFighter(0, spec, rig);
  const step = (/** @type {number} */ n) => {
    for (let i = 0; i < n; i++) updateTitanAnimation(f, 1 / 60, null);
  };
  const move = (/** @type {string} */ id, /** @type {string} */ phase, /** @type {number} */ t) => {
    /** @type {any} */ (f).startMove(id);
    /** @type {any} */ (f).phase = phase;
    f.phaseTime = f.phaseDur * t;
  };
  /** @type {Record<string, () => void>} */
  const poses = {
    idle: () => step(20),
    stride: () => {
      f.vz = f.spec.chargeSpeed * 0.55;
      step(40);
    },
    brace: () => {
      f.updateBraceInput(true, true, 1);
      step(20);
    },
    heavy_windup: () => {
      move('heavy', 'commit', 0.8);
      step(12);
    },
    heavy_active: () => {
      move('heavy', 'active', 0.5);
      step(8);
    },
    breath: () => {
      f.boil = 100;
      move('breath', 'active', 0.5);
      step(12);
    },
    toppled: () => {
      f.triggerTopple(4);
      step(45);
    },
  };
  const bind = pos.array;
  const edges = [...uses.keys()].map((k) => [Math.floor(k / 65536), k % 65536]);
  let worst = 0;
  for (const name of Object.keys(poses)) {
    f.resetAt(0, 0, 0);
    poses[name]();
    const d = deform(skin, rig.root);
    poseCount++;
    let torn = 0;
    for (const [a, b] of edges) {
      const l0 = Math.hypot(bind[a * 3] - bind[b * 3], bind[a * 3 + 1] - bind[b * 3 + 1], bind[a * 3 + 2] - bind[b * 3 + 2]);
      const l = Math.hypot(d[a * 3] - d[b * 3], d[a * 3 + 1] - d[b * 3 + 1], d[a * 3 + 2] - d[b * 3 + 2]);
      if (l > l0 * 3 + 0.15) torn++;
      worst = Math.max(worst, l);
    }
    assert.ok(torn / edges.length < 0.002, `${spec.id}/${name}: ${torn} of ${edges.length} hide edges overstretched`);
    assert.ok(worst < 1.6, `${spec.id}/${name}: a hide edge spans ${worst.toFixed(2)} units`);
    // 5. Every limb pivot stays wrapped: some hide within one limb radius of it
    const toRoot = rig.root.matrixWorld.clone().invert();
    for (const key of ['hipL', 'kneeL', 'ankleL', 'armL', 'forearmL', 'handL', 'hipR', 'kneeR', 'ankleR', 'armR', 'forearmR', 'handR', 'neck1', 'tail1']) {
      v.setFromMatrixPosition(J[key].matrixWorld).applyMatrix4(toRoot);
      let near = 1e9;
      for (let i = 0; i < d.length; i += 3) near = Math.min(near, Math.hypot(d[i] - v.x, d[i + 1] - v.y, d[i + 2] - v.z));
      assert.ok(near < 2.4, `${spec.id}/${name}: ${key} is ${near.toFixed(2)} from the hide`);
    }
  }

  // 6. Banquet Shell's tuck pulls the whole hide in behind the shell
  if (spec.id === 'sandwich_tortoise') {
    const reach = (/** @type {Float32Array} */ d) => d.reduce((m, y, i) => (i % 3 === 1 ? Math.min(m, y) : m), 1e9);
    f.resetAt(0, 0, 0);
    step(2);
    const standing = reach(deform(skin, rig.root));
    applyTortoiseLimbRetraction(J, 1);
    const tucked = reach(deform(skin, rig.root));
    assert.ok(tucked > standing + 4, `tuck lifts the hide clear of the ground (${standing.toFixed(1)} -> ${tucked.toFixed(1)})`);
  }
  console.log(`[OK] ${spec.id}: ${pos.count} vertices, ${nBones} bones, longest posed edge ${worst.toFixed(2)}`);
}

// 7. Companions
for (const [spec] of ROSTER) {
  const id = spec.id;
  const rig = /** @type {any} */ (buildMinionRigForTitan(id));
  const J = rig.joints;
  const skin = /** @type {THREE.SkinnedMesh} */ (rig.skin);
  const geo = skin.geometry;
  let meshes = 0;
  rig.root.traverse((/** @type {any} */ o) => (meshes += o.isMesh ? 1 : 0));
  assert.ok(meshes <= 2, `${rig.kind}: ${meshes} meshes; everything but the contact shadow belongs in the hide`);
  for (const name of Object.keys(geo.attributes)) assert.ok(geo.attributes[name].array.every(Number.isFinite), `${rig.kind}: ${name} is finite`);
  const { position: pos, color, skinIndex, skinWeight } = geo.attributes;
  const bones = skin.skeleton.bones;
  for (let i = 0; i < pos.count; i++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) {
      sum += skinWeight.getComponent(i, k);
      assert.ok(skinIndex.getComponent(i, k) < bones.length, `${rig.kind}: vertex ${i} names a bone that is not there`);
    }
    assert.ok(Math.abs(sum - 1) < 1e-3, `${rig.kind}: vertex ${i} weights sum to ${sum}`);
    assert.ok(color.getX(i) + color.getY(i) + color.getZ(i) > 0, `${rig.kind}: vertex ${i} is unpainted`);
  }

  // The hide is the largest connected piece; claws, scutes and shell are pieces of their own
  const uses = edgesOf(geo);
  const lead = Int32Array.from({ length: pos.count }, (_, i) => i);
  const find = (/** @type {number} */ i) => {
    while (lead[i] !== i) i = lead[i] = lead[lead[i]];
    return i;
  };
  for (const k of uses.keys()) lead[find(Math.floor(k / 65536))] = find(k % 65536);
  /** @type {Map<number, number>} */
  const size = new Map();
  for (const k of uses.keys()) size.set(find(k % 65536), (size.get(find(k % 65536)) ?? 0) + 1);
  const hide = [...size].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const edges = [...uses].map(([k, n]) => [Math.floor(k / 65536), k % 65536, n]);
  assert.ok(edges.every(([a, , n]) => find(a) !== hide || n % 2 === 0), `${rig.kind}: hide is watertight`);

  // That one piece runs through the trunk, the head and to the end of every limb, each part moved mostly by its own joint
  const legs = Object.keys(J).filter((k) => k.startsWith('leg'));
  /** @type {Array<[string, any]>} */
  const parts = [['body', J.body], ['head', J.head], ...legs.flatMap((k) => /** @type {Array<[string, any]>} */ ([[k, J[k]], [`${k} shin`, J[k].userData.shin], [`${k} foot`, J[k].userData.foot]]))];
  for (const k of ['armL', 'armR']) if (J[k]) parts.push([k, J[k]]);
  const owned = new Array(bones.length).fill(0);
  for (const i of new Set(edges.flatMap(([a, b]) => (find(a) === hide ? [a, b] : [])))) {
    for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > 0.6) owned[skinIndex.getComponent(i, k)]++;
  }
  for (const [name, joint] of parts) {
    const n = owned[bones.indexOf(joint)] ?? 0;
    // A mantis foot is a bare point
    assert.ok(n > (rig.kind === 'strider_mantis' && name.endsWith('foot') ? 5 : 25), `${rig.kind}: ${name} moves only ${n} vertices of the continuous hide`);
  }

  // Past the shoulder an arm goes wholly with its joint, so the hide reaches the hand in every pose
  for (const key of ['armL', 'armR'].filter((k) => J[k])) {
    const bone = bones.indexOf(J[key]);
    const on = (/** @type {number} */ i) => [0, 1, 2, 3].reduce((w, k) => w + (skinIndex.getComponent(i, k) === bone ? skinWeight.getComponent(i, k) : 0), 0);
    const shoulder = new THREE.Vector3().setFromMatrixPosition(skin.skeleton.boneInverses[bone].clone().invert());
    const inHide = new Set(edges.flatMap(([a, b]) => (find(a) === hide ? [a, b] : [])));
    const hand = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (find(i) === hide || on(i) < 0.99) continue;
      hand.add(v.fromBufferAttribute(pos, i));
      n++;
    }
    const axis = hand.multiplyScalar(1 / n).sub(shoulder);
    const len = axis.length();
    axis.normalize();
    let checked = 0;
    for (const i of inHide) {
      v.fromBufferAttribute(pos, i).sub(shoulder);
      const along = v.dot(axis);
      if (along < Math.max(2, len * 0.55) || along > len + 0.5 || v.addScaledVector(axis, -along).length() > 0.7) continue;
      checked++;
      assert.ok(on(i) > 0.9, `${rig.kind}: hide near the end of ${key} follows it only ${(on(i) * 100).toFixed(0)}%`);
    }
    assert.ok(checked > 10, `${rig.kind}: no hide found near the end of ${key} (${checked})`);
  }

  const m = /** @type {any} */ (new MinionFighter(0, MINION_SPECS[id], rig));
  Object.assign(m, { hp: 1e5, _maxHp: 1e5, x: 0, z: 0, yaw: 0, vx: 0, vz: 0 });
  const bind = pos.array;
  let worst = 0;
  for (const [phase, dur, speed] of /** @type {Array<[string, number, number]>} */ ([['idle', 0.6, 0], ['idle', 1, m.spec.walkSpeed], ['tell', 0.42, 0], ['active', 0.3, 0], ['recovery', 0.45, 0], ['idle', 0.4, 0], ['flinch', 0.26, 0], ['idle', 0.4, 0], ['ko', 1.2, 0]])) {
    if (phase === 'flinch') m.receiveHit({ damage: 120, knockX: 16, knockZ: -16 });
    m.phase = phase;
    m.phaseDur = phase === 'idle' ? 0 : dur;
    const ticks = Math.round(dur * 60);
    for (let i = 0; i < ticks; i++) {
      m.phaseTime = i / 60;
      m.updateAnimation(1 / 60, speed);
      if (i % 6 !== 3) continue;
      const d = deform(skin, rig.root);
      poseCount++;
      let torn = 0;
      for (const [a, b] of edges) {
        const l0 = Math.hypot(bind[a * 3] - bind[b * 3], bind[a * 3 + 1] - bind[b * 3 + 1], bind[a * 3 + 2] - bind[b * 3 + 2]);
        const l = Math.hypot(d[a * 3] - d[b * 3], d[a * 3 + 1] - d[b * 3 + 1], d[a * 3 + 2] - d[b * 3 + 2]);
        if (l > l0 * 3 + 0.1) torn++;
        worst = Math.max(worst, l - l0);
      }
      assert.ok(torn / edges.length < 0.002, `${rig.kind}/${phase}: ${torn} of ${edges.length} hide edges overstretched`);
    }
  }
  assert.ok(worst < 0.9, `${rig.kind}: a hide edge stretches by ${worst.toFixed(2)} units`);
  console.log(`[OK] ${rig.kind}: ${pos.count} vertices, ${bones.length} bones, ${size.size} pieces, longest stretch ${worst.toFixed(2)} (scale ${MINION_MODEL_SCALE.toFixed(2)})`);
}

// 8. Worker path: a cloned job bakes to the same arrays, and a failed or overtaken worker falls back to this thread
/** @type {any} */
let job = null;
const g = /** @type {any} */ (globalThis);
const realWorker = g.Worker;
g.Worker = class {
  /** @param {any} data */
  postMessage(data) {
    job = structuredClone(data);
    if (this.mode === 'ok') setTimeout(() => this.onmessage?.({ data: structuredClone(bakeSkin(job)) }), 0);
    else if (this.mode === 'fail') setTimeout(() => this.onerror?.({}), 0);
  }
  mode = g.__mode;
  /** @type {any} */ onmessage = null;
  /** @type {any} */ onerror = null;
  terminate() {}
};
g.__mode = 'ok';
const viaWorker = buildMelonMintMantisRig();
assert.equal(viaWorker.skin.visible, false, 'hide waits for its worker');
await settleSkins();
assert.equal(viaWorker.skin.visible, true, 'hide shows once baked');
for (const mode of ['fail', 'never']) {
  g.__mode = mode;
  /** @type {any} */
  let out = null;
  queueSkin(job, (a) => (out = a));
  if (mode === 'never') flushSkins();
  await settleSkins();
  assert.deepEqual(out.position, viaWorker.skin.geometry.attributes.position.array, `${mode}: fallback bake matches the worker`);
}
g.Worker = realWorker;
const sync = buildMelonMintMantisRig().skin.geometry;
for (const name of Object.keys(sync.attributes)) {
  assert.deepEqual(viaWorker.skin.geometry.attributes[name].array, sync.attributes[name].array, `worker ${name} matches the sync bake`);
}
console.log(`[OK] hide audit: ${ROSTER.length} titans and their companions in ${poseCount} poses, worker and fallback bakes identical`);

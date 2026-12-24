// @ts-check
/**
 * Continuous Hide Audit (`tests/skin-audit.mjs`).
 * The joint audits read pivots, so they pass even when the skinned hide tears. This one poses every titan and measures the
 * deformed skin itself: sound geometry, planted soles, no torn or exploded triangles, limbs that stay inside their hide, and a
 * worker bake identical to the synchronous one.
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

// 7. Worker path: a cloned job bakes to the same arrays, and a failed or overtaken worker falls back to this thread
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
console.log(`[OK] hide audit: ${ROSTER.length} titans x ${poseCount / ROSTER.length} poses, worker and fallback bakes identical`);

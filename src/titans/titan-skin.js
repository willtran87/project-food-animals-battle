// @ts-check
/**
 * Continuous Skinned Hide Binder (`src/titans/titan-skin.js`).
 * Replaces a rig's rigid hull segments with one `SkinnedMesh` bound to the SAME joints the pose code already drives:
 *  - `HalfJoint` helpers sit in every hip / knee / shoulder / elbow and take half the bend, so folds keep their volume.
 *  - `BulgeBone` helpers swell biceps and calves from the actual joint angle.
 *  - Helpers recompute themselves inside `updateMatrix`, so no animation file has to know they exist.
 *  - Waist weights live on `pelvisHull` / `lowerSpineHull`, which Banquet Shell's shell tuck moves and shrinks.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth } from '../core/util.js';
import { addBendBone } from '../gfx/bend-bone.js';
import { makeSkinPart } from '../gfx/skin-field.js';
import { setHullCapture } from '../gfx/sculpt.js';
import { queueSkin } from './skin-queue.js';

/** @type {Array<['position' | 'normal' | 'color' | 'aFx' | 'skinIndex' | 'skinWeight', number]>} */
const SKIN_ATTRIBUTES = [['position', 3], ['normal', 3], ['color', 3], ['aFx', 4], ['skinIndex', 4], ['skinWeight', 4]];

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();

/** Angle (rad) between two unit quaternions. @param {THREE.Quaternion} a @param {THREE.Quaternion} b */
function bendAngle(a, b) {
  return 2 * Math.acos(clamp(Math.abs(a.dot(b)), 0, 1));
}

/** Follows half of `driver`'s rotation and half of its glide away from rest, fattening slightly as the joint folds. */
export class HalfJoint extends THREE.Bone {
  /** @param {THREE.Object3D} driver @param {number} keep volume kept at a right-angle bend */
  constructor(driver, keep) {
    super();
    this.driver = driver;
    this.keep = keep;
    this.rest = driver.quaternion.clone();
    this.home = driver.position.clone();
    /** Share of the driver's glide taken: 1 stays on the pivot */
    this.glide = 1;
  }

  updateMatrix() {
    const d = this.driver;
    this.position.lerpVectors(this.home, d.position, this.glide);
    this.quaternion.slerpQuaternions(this.rest, d.quaternion, 0.5);
    const f = 1 + this.keep * (1 - Math.cos(bendAngle(d.quaternion, this.rest)));
    this.scale.set(Math.sqrt(Math.abs(d.scale.x)) * f, Math.sqrt(Math.abs(d.scale.y)) * f, Math.sqrt(Math.abs(d.scale.z)) * f);
    super.updateMatrix();
  }
}

/** Muscle belly fixed in a limb segment that swells as the next joint (`driver`) bends. */
export class BulgeBone extends THREE.Bone {
  /** @param {THREE.Object3D} driver @param {[number, number, number]} at @param {number} amt */
  constructor(driver, at, amt) {
    super();
    this.driver = driver;
    this.amt = amt;
    this.rest = driver.quaternion.clone();
    this.position.set(at[0], at[1], at[2]);
  }

  updateMatrix() {
    const s = 1 + this.amt * smooth(bendAngle(this.driver.quaternion, this.rest) / 1.7);
    this.scale.set(s, 1, s);
    super.updateMatrix();
  }
}

/**
 * @typedef {{
 *   name: string, joints: string[], width: number[], offset?: number[], half?: number[],
 *   axis?: [number, number, number], bias?: number
 * }} SkinChain `width` / `offset` / `half` describe the pivots `joints[1..]`; `half` is the volume kept (0 = no helper)
 *
 * @typedef {{
 *   x: number, y: number, z: number, nx: number, ny: number, nz: number,
 *   r: number, g: number, b: number, ao: number, chain: string, turn: number, along: number
 * }} SkinPoint
 *
 * @typedef {{
 *   id: string, voxel: number, blend: number, digitBlend?: number,
 *   bind: Record<string, [number, number, number]>,
 *   chains: SkinChain[],
 *   bulges?: Array<{ joint: string, driver: string, at: [number, number, number], r: number, amt: number }>,
 *   relief?: (p: SkinPoint) => number,
 *   paint?: (p: SkinPoint) => void,
 *   ao?: number, aoTint?: [number, number, number],
 *   toes?: number
 * }} SkinSpec `toes` (titans) is how far ahead of the ankle the ball of the foot sits
 */

/** Start recording hull lofts; `weldTitanSkin` ends the recording. */
export function beginTitanSkin() {
  setHullCapture(true);
}

/**
 * Give `pelvis` / `lowerSpine` a leading identity bone that carries the waist hide and its scutes.
 * @param {THREE.Object3D} joint @param {THREE.Object3D | undefined} hullGroup
 */
function addHullProxy(joint, hullGroup) {
  const bone = new THREE.Bone();
  joint.add(bone);
  joint.children.unshift(/** @type {THREE.Object3D} */ (joint.children.pop()));
  if (hullGroup) bone.add(hullGroup);
  return bone;
}

/** Every recorded hull loft mesh under `root`. @param {THREE.Object3D} root */
function hullsOf(root) {
  /** @type {THREE.Mesh[]} */
  const out = [];
  root.traverse((o) => {
    if (o.userData.hullGrids) out.push(/** @type {THREE.Mesh} */ (o));
  });
  return out;
}

/**
 * Fuse every recorded hull loft of a titan into one skinned hide.
 * @template {{ root: THREE.Object3D, mat: THREE.Material, joints: any }} R
 * @param {R} rig
 * @param {SkinSpec} spec
 * @returns {R & { skin: THREE.SkinnedMesh }}
 */
export function weldTitanSkin(rig, spec) {
  const { root, joints: J } = rig;
  const hulls = hullsOf(root);
  const groupOn = (/** @type {THREE.Object3D} */ joint) => hulls.find((m) => m.parent?.parent === joint)?.parent ?? undefined;

  /** @type {Map<THREE.Object3D, number>} */
  const chainOf = new Map();
  spec.chains.forEach((ch, ci) => {
    for (const key of ch.name === 'trunk' ? ['pelvis', 'lowerSpine', 'torso'] : ch.joints.slice(1)) {
      if (J[key]) chainOf.set(J[key], ci);
    }
  });
  J.pelvisHull = addHullProxy(J.pelvis, groupOn(J.pelvis));
  J.lowerSpineHull = addHullProxy(J.lowerSpine, groupOn(J.lowerSpine));
  chainOf.set(J.pelvisHull, /** @type {number} */ (chainOf.get(J.pelvis)));
  chainOf.set(J.lowerSpineHull, /** @type {number} */ (chainOf.get(J.lowerSpine)));

  // Claws stay in the ankle's own mesh and bend with the hide around the same joint
  const reach = spec.toes ?? NaN;
  for (const s of ['L', 'R']) {
    const at = /** @type {[number, number, number]} */ ([0, 0.3 - /** @type {any} */ (rig).ikSpec.footH, reach]);
    J[`toe${s}`] = addBendBone(J[`ankle${s}`], at, (_x, _y, z) => smooth((z - reach + 0.4) / 0.8), `toe${s}`);
  }

  const skin = weldHide(root, rig.mat, spec, J, chainOf, new THREE.Sphere(new THREE.Vector3(0, 9, 0), 40));
  J.pelvisHull.userData.solid = skin;
  J.lowerSpineHull.userData.solid = skin;
  return Object.assign(rig, { skin });
}

/**
 * The shared weld: one `SkinnedMesh` from every recorded loft, bound to the joints `spec.chains` names.
 * @param {THREE.Object3D} root
 * @param {THREE.Material} mat
 * @param {SkinSpec} spec
 * @param {Record<string, any>} J joints by the names `spec` uses
 * @param {Map<THREE.Object3D, number>} chainOf which chain the lofts under each joint belong to
 * @param {THREE.Sphere} sphere cull bounds that hold in every pose
 * @param {(boneIdx: (o: THREE.Object3D) => number) => import('./skin-bake.js').SkinArrays} [trims] called in the bind pose:
 *   rigid parts to carry in the same mesh
 */
export function weldHide(root, mat, spec, J, chainOf, sphere, trims) {
  setHullCapture(false);
  const hullMeshes = hullsOf(root);

  // Helpers capture the rest rotation, so they are made before the bind pose spreads the limbs
  /** @type {THREE.Object3D[]} */
  const bones = [];
  const boneIdx = (/** @type {THREE.Object3D} */ o) => {
    let i = bones.indexOf(o);
    if (i < 0) i = bones.push(o) - 1;
    return i;
  };
  const chains = spec.chains.map((ch) => ({
    ch,
    joints: ch.joints.map((k) => J[k]),
    bone: ch.joints.map((k) => boneIdx(J[k])),
    half: ch.joints.map((k, i) => {
      const keep = i > 0 ? (ch.half?.[i - 1] ?? 0) : 0;
      if (!keep) return -1;
      const h = new HalfJoint(J[k], keep);
      // Shoulders slide over the ribs; splitting the slide keeps the armpit from stretching
      if (k === 'armL' || k === 'armR') h.glide = 0.5;
      J[k].parent.add(h);
      return boneIdx(h);
    }),
  }));
  const bulges = (spec.bulges || []).map((bg) => {
    const bone = new BulgeBone(J[bg.driver], bg.at, bg.amt);
    J[bg.joint].add(bone);
    return { bg, idx: boneIdx(bone), seg: boneIdx(J[bg.joint]), bone };
  });

  // Bind pose at identity root: arms & legs spread so limbs never fuse with the flank
  const saved = { p: root.position.clone(), q: root.quaternion.clone(), s: root.scale.clone() };
  root.position.set(0, 0, 0);
  root.quaternion.identity();
  root.scale.set(1, 1, 1);
  const rest = Object.keys(spec.bind).map((k) => ({ o: J[k], q: J[k].quaternion.clone() }));
  for (const k of Object.keys(spec.bind)) {
    const e = spec.bind[k];
    J[k].quaternion.multiply(_q.setFromEuler(new THREE.Euler(e[0], e[1], e[2])));
  }
  root.updateMatrixWorld(true);

  /** @type {string[]} */
  const groupKeys = [];
  /** @type {import('../gfx/skin-field.js').SkinPart[]} */
  const parts = [];
  for (const mesh of hullMeshes) {
    const holder = /** @type {THREE.Object3D} */ (mesh.parent);
    const joint = /** @type {THREE.Object3D} */ (holder.parent);
    const ci = chainOf.get(joint);
    if (ci === undefined) {
      // Not a skinned region (skull etc.): fold back into the rigid mesh next to it
      const solid = holder.userData.solid;
      if (solid) {
        const geo = mergeGeometries([solid.geometry, mesh.geometry], false);
        solid.geometry.dispose();
        solid.geometry = geo;
        holder.remove(mesh);
        mesh.geometry.dispose();
      }
      delete mesh.userData.hullGrids;
      continue;
    }
    for (const g of mesh.userData.hullGrids) {
      let gi = -1;
      if (g.group) {
        const key = `${g.group}:${joint.id}`;
        gi = groupKeys.indexOf(key);
        if (gi < 0) gi = groupKeys.push(key) - 1;
      }
      parts.push(makeSkinPart(g, mesh.matrixWorld, ci, gi, spec.chains[ci].bias ?? 0));
    }
    holder.remove(mesh);
    mesh.geometry.dispose();
    holder.userData.hull = undefined;
  }

  // Pivot frames per chain in bind space
  const hideBones = bones.length;
  const extra = trims?.(boneIdx);
  /** @type {import('./skin-bake.js').SkinJob} */
  const job = {
    id: spec.id,
    parts,
    groups: groupKeys.length,
    nBones: hideBones,
    chains: chains.map(({ ch, joints, bone, half }) => {
      const p = joints.map((o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
      // Toes run forward off the end of the leg, so they do not tilt the ankle's blend
      const end = ch.joints[p.length - 1].startsWith('toe') ? p.length - 1 : p.length;
      const frames = p.map((at, i) => {
        const dir = new THREE.Vector3();
        if (ch.axis) dir.set(...ch.axis);
        else if (i >= end) dir.set(0, 0, 1);
        else if (i + 1 < end) dir.subVectors(p[i + 1], at);
        else if (i > 0) dir.subVectors(at, p[i - 1]);
        else dir.set(0, 1, 0);
        if (i > 1 && i + 1 < end && !ch.axis) dir.normalize().add(_v.subVectors(at, p[i - 1]).normalize());
        return { p: at.toArray(), d: dir.normalize().toArray() };
      });
      return { name: ch.name, bone, half, width: ch.width, offset: ch.offset, frames };
    }),
    bulges: bulges.map((b) => ({
      at: new THREE.Vector3().setFromMatrixPosition(b.bone.matrixWorld).toArray(),
      r: b.bg.r,
      idx: b.idx,
      seg: b.seg,
    })),
  };

  const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), mat);
  skin.name = 'hide';
  skin.castShadow = true;
  skin.receiveShadow = false;
  root.add(skin);
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(/** @type {any} */ (bones)), new THREE.Matrix4());
  // Throws and inversions carry limbs far from the bind pose: cull against a generous fixed sphere
  skin.boundingSphere = sphere;

  for (const r of rest) r.o.quaternion.copy(r.q);
  root.position.copy(saved.p);
  root.quaternion.copy(saved.q);
  root.scale.copy(saved.s);
  root.updateMatrixWorld(true);

  // The hide stays hidden until its arrays land (at once in Node, from a worker during boot in the browser)
  skin.visible = false;
  queueSkin(job, (hide) => {
    const a = extra ? joinArrays(hide, extra) : hide;
    const geo = skin.geometry;
    for (const [name, size] of SKIN_ATTRIBUTES) geo.setAttribute(name, new THREE.BufferAttribute(a[name], size));
    geo.setIndex(new THREE.BufferAttribute(a.index, 1));
    skin.visible = true;
  });
  return skin;
}

/** Two sets of GPU arrays as one mesh. @param {import('./skin-bake.js').SkinArrays} a @param {import('./skin-bake.js').SkinArrays} b */
function joinArrays(a, b) {
  const n = a.position.length / 3;
  const total = n + b.position.length / 3;
  /** @type {any} */
  const out = {};
  for (const [name, size] of SKIN_ATTRIBUTES) {
    out[name] = name === 'skinIndex' ? new Uint8Array(total * size) : new Float32Array(total * size);
    out[name].set(a[name]);
    out[name].set(b[name], n * size);
  }
  out.index = new (total > 65535 ? Uint32Array : Uint16Array)(a.index.length + b.index.length);
  out.index.set(a.index);
  for (let i = 0; i < b.index.length; i++) out.index[a.index.length + i] = b.index[i] + n;
  return /** @type {import('./skin-bake.js').SkinArrays} */ (out);
}

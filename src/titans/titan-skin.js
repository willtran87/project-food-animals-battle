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
 *   toes: number
 * }} SkinSpec `toes` is how far ahead of the ankle the ball of the foot sits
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

/**
 * Fuse every recorded hull loft of `rig` into one skinned hide.
 * @template {{ root: THREE.Object3D, mat: THREE.Material, joints: any }} R
 * @param {R} rig
 * @param {SkinSpec} spec
 * @returns {R & { skin: THREE.SkinnedMesh }}
 */
export function weldTitanSkin(rig, spec) {
  setHullCapture(false);
  const { root, joints: J } = rig;
  /** @type {THREE.Mesh[]} */
  const hullMeshes = [];
  root.traverse((o) => {
    if (o.userData.hullGrids) hullMeshes.push(/** @type {THREE.Mesh} */ (o));
  });
  const groupOn = (/** @type {THREE.Object3D} */ joint) =>
    hullMeshes.find((m) => m.parent?.parent === joint)?.parent ?? undefined;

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
  for (const s of ['L', 'R']) {
    const at = /** @type {[number, number, number]} */ ([0, 0.3 - /** @type {any} */ (rig).ikSpec.footH, spec.toes]);
    J[`toe${s}`] = addBendBone(J[`ankle${s}`], at, (_x, _y, z) => smooth((z - spec.toes + 0.4) / 0.8), `toe${s}`);
  }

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
  /** @type {import('./skin-bake.js').SkinJob} */
  const job = {
    id: spec.id,
    parts,
    groups: groupKeys.length,
    nBones: bones.length,
    chains: chains.map(({ ch, joints, bone, half }) => {
      const p = joints.map((o) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
      // Toes run forward off the end of the leg, so they do not tilt the ankle's blend
      const end = ch.joints[p.length - 1].startsWith('toe') ? p.length - 1 : p.length;
      const frames = p.map((at, i) => {
        const dir = new THREE.Vector3();
        if (ch.axis) dir.set(...ch.axis);
        else if (i >= end) dir.set(0, 0, 1);
        else if (i + 1 < end) dir.subVectors(p[i + 1], at);
        else dir.subVectors(at, p[i - 1]);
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

  const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), rig.mat);
  skin.name = 'hide';
  skin.castShadow = true;
  skin.receiveShadow = false;
  root.add(skin);
  skin.updateMatrixWorld(true);
  skin.bind(new THREE.Skeleton(/** @type {any} */ (bones)), new THREE.Matrix4());
  // Throws and inversions carry limbs far from the bind pose: cull against a generous fixed sphere
  skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), 40);
  J.pelvisHull.userData.solid = skin;
  J.lowerSpineHull.userData.solid = skin;

  for (const r of rest) r.o.quaternion.copy(r.q);
  root.position.copy(saved.p);
  root.quaternion.copy(saved.q);
  root.scale.copy(saved.s);
  root.updateMatrixWorld(true);

  // The hide stays hidden until its arrays land (at once in Node, from a worker during boot in the browser)
  skin.visible = false;
  queueSkin(job, (a) => {
    const geo = skin.geometry;
    for (const [name, size] of SKIN_ATTRIBUTES) geo.setAttribute(name, new THREE.BufferAttribute(a[name], size));
    geo.setIndex(new THREE.BufferAttribute(a.index, 1));
    skin.visible = true;
  });
  return Object.assign(rig, { skin });
}

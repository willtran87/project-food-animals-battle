// @ts-check
/**
 * Companion Hide Binder (`src/titans/companion-skin.js`). Each lesser form is ONE skinned mesh: trunk, neck, limbs, feet and tail
 * fuse into a continuous hide (`weldHide`), and every rigid part (claws, scutes, shell, face, organs) rides in the same mesh on
 * the joint it was sculpted under.
 */
import * as THREE from 'three';
import { lerpHex, pushLoftedOrganism, setHullCapture } from '../gfx/sculpt.js';
import { COMPANION_SPECS } from './companion-specs.js';
import { weldHide } from './titan-skin.js';

/** Start recording hull lofts; `weldCompanionSkin` ends the recording. */
export function beginCompanionSkin() {
  setHullCapture(true);
}

/**
 * Soft paw with a flat sole, sculpted as hide so it flows out of the shin.
 * @param {import('../gfx/build.js').Builder} b
 * @param {{ x: number, y: number, z: number, w: number, h: number, len: number, hex: number, soleHex: number, tile: number, matClass: number }} o
 *   `y` is the middle of the pad, `h` its half height, `len` half its length
 */
export function pushPaw(b, o) {
  pushLoftedOrganism(
    b,
    10,
    16,
    (u, _ang, ca, sa) => {
      const t = u * 2 - 1;
      const round = Math.sqrt(Math.max(0.0004, 1 - t * t));
      // Broad across the toes, narrower at the heel, higher over the instep than at the tips
      const w = o.w * round ** 0.7 * (0.9 + 0.14 * t);
      const up = o.h * round * (1.5 - 0.35 * t);
      return {
        x: o.x + ca * w,
        y: o.y + (sa > 0 ? sa * up : Math.max(-1, sa * 1.35) * o.h * round ** 0.5),
        z: o.z + t * o.len,
        color: sa < -0.4 ? o.soleHex : lerpHex(o.hex, o.soleHex, Math.max(0, 0.25 - sa) * 0.4),
      };
    },
    { tile: o.tile, matClass: o.matClass, hull: true }
  );
}

/** Centre of the lowest slice of everything sculpted under `shin`, in shin space. @param {THREE.Object3D} shin @param {number} swell how far the welded hide stands proud of the sculpt */
function soleOf(shin, swell) {
  const c = new THREE.Vector3();
  let low = Infinity;
  let n = 0;
  for (const pass of [0, 1]) {
    shin.traverse((o) => {
      const pos = /** @type {THREE.Mesh} */ (o).geometry?.attributes?.position;
      if (!pos) return;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (pass === 0) low = Math.min(low, y);
        else if (y < low + 0.3) {
          c.x += pos.getX(i);
          c.z += pos.getZ(i);
          n++;
        }
      }
    });
  }
  return c.multiplyScalar(1 / Math.max(1, n)).setY(low - swell);
}

/**
 * @template {{ kind: string, root: THREE.Object3D, material: THREE.Material, joints: any }} R
 * @param {R} rig
 * @returns {R & { skin: THREE.SkinnedMesh }}
 */
export function weldCompanionSkin(rig) {
  const { root, joints } = rig;
  const spec = COMPANION_SPECS[rig.kind];
  /** @type {Record<string, any>} */
  const J = { ...joints };
  for (const key of Object.keys(joints)) {
    const { shin, foot } = joints[key].userData;
    if (!shin) continue;
    J[key.replace('leg', 'shin')] = shin;
    J[key.replace('leg', 'foot')] = foot;
    foot.userData.sole = soleOf(shin, spec.voxel * 0.5);
  }
  /** @type {Map<THREE.Object3D, number>} */
  const chainOf = new Map();
  spec.chains.forEach((ch, ci) => {
    for (const key of ch.joints.length > 1 ? ch.joints.slice(1) : ch.joints) chainOf.set(J[key], ci);
  });
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 15);
  const skin = weldHide(root, rig.material, spec, J, chainOf, sphere, (boneIdx) => gatherRigid(root, rig.material, boneIdx));
  return Object.assign(rig, { skin });
}

/**
 * Pull every rigid mesh of `mat` out of the scene graph as one block bound to the joints it hung from.
 * @param {THREE.Object3D} root @param {THREE.Material} mat @param {(o: THREE.Object3D) => number} boneIdx
 * @returns {import('./skin-bake.js').SkinArrays}
 */
function gatherRigid(root, mat, boneIdx) {
  /** @type {THREE.Mesh[]} */
  const found = [];
  root.traverse((o) => {
    const mesh = /** @type {THREE.Mesh} */ (o);
    if (mesh.isMesh && mesh.material === mat && !mesh.userData.hullGrids) found.push(mesh);
  });
  let verts = 0;
  let tris = 0;
  for (const m of found) {
    verts += m.geometry.attributes.position.count;
    tris += /** @type {THREE.BufferAttribute} */ (m.geometry.index).count;
  }
  const out = {
    position: new Float32Array(verts * 3),
    normal: new Float32Array(verts * 3),
    color: new Float32Array(verts * 3),
    aFx: new Float32Array(verts * 4),
    skinIndex: new Uint8Array(verts * 4),
    skinWeight: new Float32Array(verts * 4),
    index: new Uint32Array(tris),
  };
  let v = 0;
  let t = 0;
  for (const mesh of found) {
    const holder = /** @type {THREE.Object3D} */ (mesh.parent);
    const joint = /** @type {THREE.Object3D} */ (holder.parent);
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const foot = joint.children.find((c) => c.userData.share);
    const base = boneIdx(joint);
    const tip = foot ? boneIdx(foot) : 0;
    for (let i = 0; i < pos.count; i++) {
      const w = foot ? foot.userData.share(pos.getX(i), pos.getY(i), pos.getZ(i)) : 0;
      out.skinIndex[(v + i) * 4] = base;
      out.skinIndex[(v + i) * 4 + 1] = tip;
      out.skinWeight[(v + i) * 4] = 1 - w;
      out.skinWeight[(v + i) * 4 + 1] = w;
    }
    geo.applyMatrix4(mesh.matrixWorld);
    out.position.set(pos.array, v * 3);
    out.normal.set(geo.attributes.normal.array, v * 3);
    out.color.set(geo.attributes.color.array, v * 3);
    out.aFx.set(geo.attributes.aFx.array, v * 4);
    const index = /** @type {THREE.BufferAttribute} */ (geo.index).array;
    for (let i = 0; i < index.length; i++) out.index[t + i] = index[i] + v;
    v += pos.count;
    t += index.length;
    holder.remove(mesh);
    delete holder.userData.solid;
    geo.dispose();
  }
  return out;
}

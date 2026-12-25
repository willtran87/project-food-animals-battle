// @ts-check
/**
 * One extra joint inside a rigid sculpted part (`src/gfx/bend-bone.js`). The part becomes a two-bone skinned mesh, so toes and
 * ankles can bend without another draw call.
 */
import * as THREE from 'three';
import { smooth } from '../core/util.js';

/**
 * @param {THREE.Object3D} host group whose `Builder.build` child holds the sculpt
 * @param {[number, number, number]} at the new joint, in host space
 * @param {(x: number, y: number, z: number) => number} share how far (0..1) a vertex follows the new joint
 * @param {string} name
 * @returns {THREE.Bone} child of `host`, at rest with no rotation
 */
export function addBendBone(host, at, share, name) {
  if (!at.every(Number.isFinite)) throw new Error(`${name}: joint position is not a number (${at})`);
  const bend = new THREE.Bone();
  bend.name = name;
  bend.position.set(at[0], at[1], at[2]);
  const holder = host.children.find((c) => c.userData.solid);
  if (holder) {
    const mesh = /** @type {THREE.Mesh} */ (holder.userData.solid);
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const index = new Uint8Array(pos.count * 4);
    const weight = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const w = Math.min(1, Math.max(0, share(pos.getX(i), pos.getY(i), pos.getZ(i))));
      index[i * 4 + 1] = 1;
      weight[i * 4] = 1 - w;
      weight[i * 4 + 1] = w;
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    const skin = new THREE.SkinnedMesh(geo, mesh.material);
    skin.name = name;
    skin.castShadow = mesh.castShadow;
    skin.receiveShadow = mesh.receiveShadow;
    const base = new THREE.Bone();
    holder.add(base);
    host.add(bend);
    holder.remove(mesh);
    holder.add(skin);
    holder.userData.solid = skin;
    host.updateWorldMatrix(true, true);
    skin.bind(new THREE.Skeleton([base, bend]), skin.matrixWorld);
    geo.computeBoundingSphere();
    skin.boundingSphere = /** @type {THREE.Sphere} */ (geo.boundingSphere).clone();
    skin.boundingSphere.radius *= 1.5;
  } else host.add(bend);
  return bend;
}

/**
 * Ankle for a leg whose foot was sculpted onto the shin. Everything below the joint follows it, over a blend `2 * soft` tall;
 * `weldCompanionSkin` reads that `share`.
 * @param {THREE.Object3D} leg @param {THREE.Object3D} shin @param {[number, number, number]} at @param {number} [soft]
 */
export function addAnkle(leg, shin, at, soft = 0.24) {
  const foot = new THREE.Bone();
  foot.name = 'foot';
  foot.position.set(at[0], at[1], at[2]);
  foot.userData.share = (/** @type {number} */ _x, /** @type {number} */ y) => smooth((at[1] + soft - y) / (2 * soft));
  shin.add(foot);
  leg.userData.foot = foot;
}

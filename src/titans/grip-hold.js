// @ts-check
/**
 * Where two titans are actually joined during a throw (`src/titans/grip-hold.js`).
 *
 * Choreography that carries a rival solves the rival's path from these numbers, so the hands stay on the body
 * whatever the two builds are. Everything is read from the live skeletons, in each titan's own facing.
 */
import * as THREE from 'three';
import { TITAN_SCALE as S } from './defeat.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _mid = new THREE.Vector3();

/** Midpoint of two joints or anchors, in world space. @param {THREE.Object3D} a @param {THREE.Object3D} b */
function midpoint(a, b) {
  a.getWorldPosition(_a);
  b.getWorldPosition(_b);
  return _mid.addVectors(_a, _b).multiplyScalar(0.5);
}

/** Distance of `_mid` ahead of a titan's root, along its own facing. @param {any} f */
function ahead(f) {
  const root = f.rig.root;
  return (_mid.x - root.position.x) * Math.sin(root.rotation.y) + (_mid.z - root.position.z) * Math.cos(root.rotation.y);
}

/** Sideways offset of `_mid` from a titan's root, along its own right. @param {any} f */
function beside(f) {
  const root = f.rig.root;
  return (_mid.x - root.position.x) * Math.cos(root.rotation.y) - (_mid.z - root.position.z) * Math.sin(root.rotation.y);
}

/**
 * The two ends of a face-to-face hold: the carrier's shoulders, and the gripped point on the rival (ribs, or the
 * collar when `high`). `F` runs from carrier to rival, `Y` is up and `S` is the carrier's side axis, each measured
 * from that titan's own root.
 * @param {any} atk @param {any} vic @param {boolean} [high]
 */
export function readHold(atk, vic, high = false) {
  const J = atk.rig.joints;
  const A = vic.rig.anchors;
  midpoint(J.armL, J.armR);
  const shoulderF = ahead(atk);
  const shoulderY = _mid.y - atk.rig.root.position.y;
  midpoint(high ? A.collarL || A.shoulderL : A.ribL, high ? A.collarR || A.shoulderR : A.ribR);
  return {
    shoulderF,
    shoulderY,
    gripF: -ahead(vic),
    gripS: -beside(vic),
    gripY: _mid.y - vic.rig.root.position.y,
    reach: (J.forearmL.position.length() + J.handL.position.length()) * S,
  };
}

/**
 * Extra press for hands on the Mantis, whose slim body sits well inside the shared rib and collar handles.
 * @param {any} vic @param {boolean} [high]
 */
export function slimInset(vic, high = false) {
  return vic.spec.id === 'melon_mint_mantis' ? (high ? 1.2 : 1.7) : 0;
}

/** How far a rival's lowest head hangs below its gripped ribs: the drop left before a skull meets the street. @param {any} vic */
export function headDrop(vic) {
  const A = vic.rig.anchors;
  midpoint(A.ribL, A.ribR);
  const ribY = _mid.y;
  let low = Infinity;
  for (const o of [vic.rig.joints.head, A.chin, A.jawTip, A.jawTipL, A.jawTipR]) {
    if (o) low = Math.min(low, o.getWorldPosition(_a).y);
  }
  return ribY - low;
}

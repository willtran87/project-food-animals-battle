// @ts-check
/**
 * Exact World-Space Analytical Quaternion 2-Bone Arm IK + Surface-Normal Palm/Claw Wrap,
 * Ballistic Lift-and-Slam Re-Grip Choreography & Target-Aimed Melee Contact (`src/titans/arm-ik.js`).
 *  - Aligns `hand.quaternion` in WORLD SPACE to the rival's 3D outward surface normal (`local -Z` palm
 *    pressed flush onto hide/brioche, `local -Y` fingers wrapping tangentially around collar/carapace/ribs!).
 *  - Alternating ballistic Lift-and-Slam re-grips: hands clamp tight onto moving 3D anchors, then release,
 *    arc `1.85u` off the surface, and SLAM onto a fresh collar/rib/back-rim/jaw hold!
 *  - Guides close-range strikes & sticky contact plows directly onto the defender's 3D surface anchors.
 */
import * as THREE from 'three';
import { updateJoints } from '../core/joint-update.js';
import { clamp, smooth } from '../core/util.js';
import { TITAN_SCALE } from './defeat.js';

const _invClav = new THREE.Matrix4();
const _targetLocal = new THREE.Vector3();
const _poleLocal = new THREE.Vector3();
const _tHat = new THREE.Vector3();
const _polePerp = new THREE.Vector3();
const _elbowPos = new THREE.Vector3();
const _u0Hat = new THREE.Vector3();
const _f0Hat = new THREE.Vector3();
const _eHat = new THREE.Vector3();
const _foreWorldDir = new THREE.Vector3();
const _foreShoulderDir = new THREE.Vector3();
const _restBendAxis = new THREE.Vector3();
const _desBendAxis = new THREE.Vector3();
const _curBendAxis = new THREE.Vector3();
const _defaultBend = new THREE.Vector3();

const _qBase = new THREE.Quaternion();
const _qAlign = new THREE.Quaternion();
const _qTwist = new THREE.Quaternion();
const _qShoulder = new THREE.Quaternion();
const _qShoulderInv = new THREE.Quaternion();
const _qForeBase = new THREE.Quaternion();
const _qFore = new THREE.Quaternion();
const _qForeWorld = new THREE.Quaternion();
const _qHandBase = new THREE.Quaternion();
const _qHandWorld = new THREE.Quaternion();
const _qHandLocal = new THREE.Quaternion();
const _mHand = new THREE.Matrix4();

const _wTarget = new THREE.Vector3();
const _wPole = new THREE.Vector3();
const _wNorm = new THREE.Vector3();
const _corePos = new THREE.Vector3();
const _ptA = new THREE.Vector3();
const _ptB = new THREE.Vector3();
const _hx = new THREE.Vector3();
const _hy = new THREE.Vector3();
const _hz = new THREE.Vector3();
const _foreArr = new THREE.Vector3();
const _wrapTan = new THREE.Vector3();

/**
 * Solve exact 2-bone quaternion IK for `shoulder -> forearm -> hand` inside `clavicle` space,
 * plus optional world-space surface-normal palm alignment so hands wrap flush onto 3D anatomy!
 * @param {{
 *   clavicle: THREE.Object3D,
 *   shoulder: THREE.Object3D,
 *   forearm: THREE.Object3D,
 *   hand: THREE.Object3D,
 *   claw?: THREE.Object3D | null,
 *   targetWorld: THREE.Vector3,
 *   poleWorld: THREE.Vector3,
 *   surfaceNormal?: THREE.Vector3 | null,
 *   side: 1 | -1,
 *   weight?: number,
 *   wrapClaw?: number,
 *   clawAmt?: number
 * }} opts
 */
export function solveTwoBoneArmIK(opts) {
  const { clavicle, shoulder, forearm, hand, claw, targetWorld, poleWorld, surfaceNormal, side } = opts;
  const weight = clamp(opts.weight ?? 1.0, 0, 1);
  if (weight <= 0.001) return;

  _qBase.copy(shoulder.quaternion);
  _qForeBase.copy(forearm.quaternion);
  _qHandBase.copy(hand.quaternion);

  clavicle.updateWorldMatrix(true, false);
  _invClav.copy(clavicle.matrixWorld).invert();

  _targetLocal.copy(targetWorld).applyMatrix4(_invClav).sub(shoulder.position);
  _poleLocal.copy(poleWorld).applyMatrix4(_invClav).sub(shoulder.position);

  const L1 = forearm.position.length();
  const L2 = hand.position.length();
  if (L1 < 0.01 || L2 < 0.01) return;

  const rawDist = _targetLocal.length();
  if (rawDist < 0.05) return;

  const minReach = Math.abs(L1 - L2) + 0.16;
  const maxReach = (L1 + L2) * 0.992;
  const d = clamp(rawDist, minReach, maxReach);

  _tHat.copy(_targetLocal).divideScalar(rawDist);

  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));

  const poleDot = _poleLocal.dot(_tHat);
  _polePerp.copy(_poleLocal).addScaledVector(_tHat, -poleDot);
  if (_polePerp.lengthSq() < 1e-5) {
    _polePerp.set(side, 0.25, -0.5);
    _polePerp.addScaledVector(_tHat, -_polePerp.dot(_tHat));
  }
  _polePerp.normalize();

  _elbowPos.copy(_tHat).multiplyScalar(a).addScaledVector(_polePerp, h);

  _u0Hat.copy(forearm.position).divideScalar(L1);
  _f0Hat.copy(hand.position).divideScalar(L2);
  _eHat.copy(_elbowPos).divideScalar(L1);

  _qAlign.setFromUnitVectors(_u0Hat, _eHat);

  _foreWorldDir.copy(_tHat).multiplyScalar(d).sub(_elbowPos).divideScalar(L2);
  _restBendAxis.crossVectors(_u0Hat, _f0Hat);
  if (_restBendAxis.lengthSq() < 1e-4) {
    _defaultBend.set(side, 0, 0);
    _restBendAxis.copy(_defaultBend);
  }
  _restBendAxis.normalize();

  _desBendAxis.crossVectors(_eHat, _foreWorldDir);
  if (_desBendAxis.lengthSq() > 1e-4) {
    _desBendAxis.normalize();
    _curBendAxis.copy(_restBendAxis).applyQuaternion(_qAlign);
    _curBendAxis.addScaledVector(_eHat, -_curBendAxis.dot(_eHat));
    _desBendAxis.addScaledVector(_eHat, -_desBendAxis.dot(_eHat));
    if (_curBendAxis.lengthSq() > 1e-5 && _desBendAxis.lengthSq() > 1e-5) {
      _curBendAxis.normalize();
      _desBendAxis.normalize();
      _qTwist.setFromUnitVectors(_curBendAxis, _desBendAxis);
      _qShoulder.multiplyQuaternions(_qTwist, _qAlign);
    } else {
      _qShoulder.copy(_qAlign);
    }
  } else {
    _qShoulder.copy(_qAlign);
  }

  _qShoulderInv.copy(_qShoulder).invert();
  _foreShoulderDir.copy(_foreWorldDir).applyQuaternion(_qShoulderInv).normalize();
  _qFore.setFromUnitVectors(_f0Hat, _foreShoulderDir);

  if (weight >= 0.999) {
    shoulder.quaternion.copy(_qShoulder);
    forearm.quaternion.copy(_qFore);
  } else {
    shoulder.quaternion.copy(_qBase).slerp(_qShoulder, weight);
    forearm.quaternion.copy(_qForeBase).slerp(_qFore, weight);
  }

  // World-Space Surface-Normal Palm & Claw Contour Alignment:
  // In both Titan hand rigs, `local -Z` is the inner gripping palm, `local +Z` is the outer back-of-hand,
  // and `local -Y` is the finger/talon extension axis!
  const wrap = clamp(opts.wrapClaw ?? 0, 0, 1);
  if (wrap > 0.01 && surfaceNormal && surfaceNormal.lengthSq() > 1e-4) {
    forearm.updateWorldMatrix(true, false);
    forearm.getWorldQuaternion(_qForeWorld);

    // `hz` (+Z back of hand) points outward along the rival's 3D surface normal so inner palm (-Z) presses flush!
    _hz.copy(surfaceNormal).normalize();

    // Forearm world arrival vector + inward tangential wrap around rival's contour
    _foreArr.set(0, -1, 0.18).applyQuaternion(_qForeWorld).normalize();
    _wrapTan.set(-side * _hz.z, 0.16, side * _hz.x);
    _foreArr.multiplyScalar(0.62).addScaledVector(_wrapTan, 0.58);
    // `fingerDir` = projection onto tangent plane; `hy` (+Y) = `-fingerDir`
    _foreArr.addScaledVector(_hz, -_foreArr.dot(_hz));
    if (_foreArr.lengthSq() < 1e-5) {
      _foreArr.set(0, 1, 0).addScaledVector(_hz, -_hz.y);
    }
    _foreArr.normalize();
    _hy.copy(_foreArr).negate();
    _hx.crossVectors(_hy, _hz).normalize();
    _hy.crossVectors(_hz, _hx).normalize();

    _mHand.makeBasis(_hx, _hy, _hz);
    _qHandWorld.setFromRotationMatrix(_mHand);
    _qHandLocal.copy(_qForeWorld).invert().multiply(_qHandWorld);
    hand.quaternion.copy(_qHandBase).slerp(_qHandLocal, wrap * weight);
  } else if (wrap > 0.01) {
    hand.rotation.x += (-0.38 - hand.rotation.x) * wrap;
    hand.rotation.y += (side * 0.42 - hand.rotation.y) * wrap;
  }

  if (claw && typeof opts.clawAmt === 'number') {
    claw.rotation.x += (opts.clawAmt - claw.rotation.x) * clamp(wrap > 0 ? wrap : weight, 0, 1);
  } else if (claw && wrap > 0.01) {
    claw.rotation.x += (1.08 - claw.rotation.x) * wrap;
  }

  // Record solved S³ quaternions (without Euler ±π gimbal decomposition!) for smooth S³ release slerp!
  for (const node of [shoulder, forearm, hand]) {
    if (!node.userData.postIkQ) node.userData.postIkQ = new THREE.Quaternion();
    node.userData.postIkQ.copy(node.quaternion);
    node.userData.ikBlend = 1.0;
    node.userData.ikSolved = true;
  }
}

/**
 * Sample a 3D anchor position + true outward surface normal relative to rival `torsoCore`!
 * @param {any} pAnchors
 * @param {THREE.Object3D} anchorObj
 * @param {THREE.Vector3} outPos
 * @param {THREE.Vector3} outNorm
 * @param {number} [palmOffset=0.18]
 * @param {number} [under=0] 0 = palms press from the side, 1 = palms follow the true surface and can carry from below
 */
function sampleSurfaceTarget(pAnchors, anchorObj, outPos, outNorm, palmOffset = 0.18, under = 0) {
  anchorObj.getWorldPosition(outPos);
  if (pAnchors.torsoCore) {
    pAnchors.torsoCore.getWorldPosition(_corePos);
  } else {
    pAnchors.chest.getWorldPosition(_corePos);
    _corePos.z -= 2.5;
  }
  outNorm.subVectors(outPos, _corePos);
  outNorm.y *= 0.45 + 0.55 * under; // Keep palm normal predominantly horizontal around cylindrical torso/shoulders
  if (outNorm.lengthSq() < 1e-4) outNorm.set(0, 0, 1);
  else outNorm.normalize();
  outPos.addScaledVector(outNorm, palmOffset);
}

/**
 * Carry `_wTarget` from the ribs over the front of the belly and back out to the ribs as a held rival turns
 * upside down, so neither hand crosses the other or passes through the body.
 * @param {any} pAnchors @param {number} roll 0..1 @param {1 | -1} side
 * @param {number} rightX @param {number} rightZ carrier's lateral axis
 */
function walkGripAcrossBelly(pAnchors, roll, side, rightX, rightZ) {
  const w = smooth(1 - Math.abs(roll * 2 - 1));
  pAnchors.ribL.getWorldPosition(_ptA);
  pAnchors.ribR.getWorldPosition(_ptB);
  const half = _ptA.distanceTo(_ptB) * 0.5;
  _ptA.add(_ptB).multiplyScalar(0.5);
  pAnchors.chest.getWorldPosition(_ptB);
  // Belly depth toward the carrier, whose facing is (-rightZ, rightX)
  const depth = (_ptB.x - _ptA.x) * rightZ - (_ptB.z - _ptA.z) * rightX;
  _ptA.x += rightZ * depth + rightX * side * half * 0.6;
  _ptA.z += -rightX * depth + rightZ * side * half * 0.6;
  _wTarget.lerp(_ptA, w);
  _hx.set(rightZ, 0, -rightX);
  _wNorm.lerp(_hx, w).normalize();
}

/**
 * Compute Pose-to-Pose Single-Hand Re-Grip (`Hold -> Wide Wind-Up -> Ballistic Snap -> Impact Hold`)!
 * Unlike continuous sine flailing, hands stay 100% ROCK-SOLID (`0.000u` slip) for 68% of the cycle,
 * then ONE hand pulls wide in open silhouette (`2.5u` arc) and snaps onto a fresh outer-surface handle!
 * @param {any} pAnchors
 * @param {THREE.Object3D[]} cycle
 * @param {number} clock
 * @param {number} allowLift 0..1
 * @param {number} liftAmp
 * @param {THREE.Vector3} outPos
 * @param {THREE.Vector3} outNorm
 * @returns {{ clawCurl: number, slamPulse: number, lifting: number }}
 */
function evalBallisticRegrip(pAnchors, cycle, clock, allowLift, liftAmp, outPos, outNorm) {
  const beat = Math.floor(clock);
  const frac = clock - beat;
  const a0 = cycle[((beat % cycle.length) + cycle.length) % cycle.length];
  const a1 = cycle[(((beat + 1) % cycle.length) + cycle.length) % cycle.length];

  // True outer-surface seat (`+0.06u`): fingers & talons sit cleanly ON TOP of fur/brioche with crisp 1px pixel ink!
  const holdEnd = 0.68;
  if (frac <= holdEnd || allowLift <= 0.01) {
    sampleSurfaceTarget(pAnchors, a0, outPos, outNorm, 0.06);
    const settle = frac < 0.14 ? 1 - frac / 0.14 : 0;
    return { clawCurl: 1.14, slamPulse: settle * allowLift, lifting: 0 };
  }

  const u = (frac - holdEnd) / (1 - holdEnd); // 0..1 pose-to-pose wind-up -> snap
  // Deliberate Wind-Up Pause (0..0.55) followed by Fast Whip-Snap (0.55..1.0)!
  const s = u < 0.55 ? (u / 0.55) * 0.28 : 0.28 + Math.pow((u - 0.55) / 0.45, 0.55) * 0.72;
  sampleSurfaceTarget(pAnchors, a0, _ptA, _hx, 0.06);
  sampleSurfaceTarget(pAnchors, a1, _ptB, outNorm, 0.06);
  outNorm.lerpVectors(_hx, outNorm, s).normalize();

  const windUpEnvelope = u < 0.58 ? Math.sin((u / 0.58) * Math.PI * 0.5) : Math.cos(((u - 0.58) / 0.42) * Math.PI * 0.5);
  const arc = windUpEnvelope * liftAmp * allowLift;
  outPos.lerpVectors(_ptA, _ptB, s).addScaledVector(outNorm, arc);
  outPos.y += arc * 0.42;

  // Flare claws wide open during wind-up cock, clamp tight on arrival!
  const clawCurl = u < 0.65 ? 1.1 - windUpEnvelope * 1.15 : 0.1 + ((u - 0.65) / 0.35) * 1.05;
  const slamPulse = u > 0.86 ? ((u - 0.86) / 0.14) * allowLift : 0;
  return { clawCurl, slamPulse, lifting: windUpEnvelope * allowLift };
}

/**
 * Apply Surface-Normal Palm-Wrapped Grapple IK, Ballistic Re-Grips & Target-Aimed Melee Contact!
 * @param {any} fighter
 */
export function applyCoupledArmIK(fighter) {
  const J = fighter.rig?.joints;
  if (!J) return;
  for (const node of [J.armL, J.forearmL, J.handL, J.armR, J.forearmR, J.handR]) {
    if (node) node.userData.ikSolved = false;
  }
  _solveCoupledArmIK(fighter);
  for (const node of [J.armL, J.forearmL, J.handL, J.armR, J.forearmR, J.handR]) {
    if (!node || node.userData.ikSolved || !node.userData.ikBlend || node.userData.ikBlend <= 0.002) continue;
    // Smooth S³ quaternion release slerp from `postIkQ` into procedural Euler `.quaternion` — zero gimbal pops!
    _qAlign.copy(node.quaternion);
    node.quaternion.copy(node.userData.postIkQ).slerp(_qAlign, 0.22);
    node.userData.postIkQ.copy(node.quaternion);
    node.userData.ikBlend *= 0.82;
  }
}

/** Share of the full arm length a claw strike may use: the elbow keeps a slight bend even at contact. */
const STRIKE_REACH = 0.965;

/**
 * Free claw strikes. `strikeL` / `strikeR` move each hand on its own line, from folded beside the ribs (0) round in
 * an arc and onto the rival's chest (1). Everything is measured from the live shoulder, so the fold stays a fold
 * however the chest leans or turns. `strikePartner` is the blend weight.
 * @param {any} J @param {any} pAnchors @param {any} cp cinePose @param {number} sinY @param {number} cosY
 */
function solveClawStrikes(J, pAnchors, cp, sinY, cosY) {
  const S = TITAN_SCALE;
  const weight = clamp(cp.strikePartner, 0, 1);
  for (const side of /** @type {const} */ ([1, -1])) {
    const k = side === 1 ? 'L' : 'R';
    const t = clamp((side === 1 ? cp.strikeL : cp.strikeR) || 0, 0, 1);
    const land = clamp((t - 0.55) / 0.45, 0, 1);
    const outX = cosY * side;
    const outZ = -sinY * side;
    J[`arm${k}`].getWorldPosition(_ptB);

    sampleSurfaceTarget(pAnchors, side === 1 ? pAnchors.shoulderR : pAnchors.shoulderL, _ptA, _wNorm, 0.1);
    sampleSurfaceTarget(pAnchors, pAnchors.chest, _wTarget, _wNorm, 0.1);
    _ptA.lerp(_wTarget, 0.7).sub(_ptB);
    const reach = (J[`forearm${k}`].position.length() + J[`hand${k}`].position.length()) * S * STRIKE_REACH;
    if (_ptA.length() > reach) _ptA.setLength(reach);

    const swipe = Math.sin(t * Math.PI);
    const out = (0.55 + 1.5 * swipe) * S;
    const ahead = 0.5 * S;
    _wTarget.set(outX * out + sinY * ahead, (-2.3 + 0.7 * swipe) * S, outZ * out + cosY * ahead);
    _wTarget.multiplyScalar(1 - t).addScaledVector(_ptA, t);
    _wTarget.x += outX * swipe * 0.9 * S;
    _wTarget.z += outZ * swipe * 0.9 * S;
    _wTarget.add(_ptB);

    // Elbow tucks behind the ribs while folded and swings out to the side as the claw comes round
    const flare = (4 + 5 * t) * S;
    const back = (7 - 5 * t) * S;
    _wPole.set(_ptB.x + outX * flare - sinY * back, _ptB.y - 2.6 * S, _ptB.z + outZ * flare - cosY * back);
    solveTwoBoneArmIK({
      clavicle: J[`clavicle${k}`],
      shoulder: J[`arm${k}`],
      forearm: J[`forearm${k}`],
      hand: J[`hand${k}`],
      claw: J[`claw${k}`],
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side,
      weight,
      wrapClaw: weight * 0.9 * land,
      clawAmt: 0.25 + 0.85 * land,
    });
  }
}

/** @param {any} fighter */
function _solveCoupledArmIK(fighter) {
  const rig = fighter.rig;
  const partner = fighter.clinchPartner || fighter._contactTarget || null;
  if (!rig?.joints || !partner?.rig?.anchors) return;

  const J = rig.joints;
  const pAnchors = partner.rig.anchors;
  if (!J.clavicleL || !J.clavicleR || !J.armL || !J.armR || !J.forearmL || !J.forearmR || !J.handL || !J.handR) {
    return;
  }

  updateJoints(rig.root);
  updateJoints(partner.rig.root);

  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const rightX = cosY;
  const rightZ = -sinY;
  const t = fighter.animTime || 0;

  /**
   * @param {1 | -1} side
   * @param {number} poleUp
   * @param {number} [flare=10.5]
   */
  const setPole = (side, poleUp = 11.5, flare = 10.5) => {
    const S = TITAN_SCALE;
    _wPole.set(
      fighter.x + rightX * (side * flare * S) - sinY * (1.4 * S),
      (fighter.y || 0) + poleUp * S,
      fighter.z + rightZ * (side * flare * S) - cosY * (1.4 * S)
    );
  };

  // 1. CLINCH & GRAPPLE MODES: Over-Under Surface-Normal Embrace + Ballistic Lift-and-Slam Re-Grips!
  if (fighter.phase === 'clinch' || fighter.phase === 'grapple') {
    const mode = fighter.clinchPose?.mode || 'wrestle';
    const p = fighter.clinchPose?.p || 0;
    const clinchAge = fighter.clinchPose?.t ?? 1.0;

    if (mode === 'wrestle') {
      // Phase 0 (`age < 0.38s`): Iconic Kaiju Hand-Lock Test-of-Strength (high collar/shoulder clash hold)!
      // Phase 1 (`age >= 0.38s`): Alternating Pose-to-Pose Single-Hand Re-Grips (`0.95 Hz` deliberate cadence — never chaotic!)
      const allowLift = clamp((clinchAge - 0.42) / 0.2, 0, 1);
      const dom = fighter.clinchPose?.dominance || 0;

      const cycleL = [
        pAnchors.collarR || pAnchors.shoulderR,
        pAnchors.shoulderR,
        pAnchors.backRimR || pAnchors.ribR,
        pAnchors.chin,
      ];
      const cycleR = [
        pAnchors.shoulderL,
        pAnchors.ribL,
        pAnchors.collarL || pAnchors.shoulderL,
        pAnchors.backRimL || pAnchors.ribL,
      ];

      // Stagger clocks by 0.5 across L/R and 0.25 across fighters so ONLY ONE of the 4 hands ever moves at a time!
      const clockL = clinchAge * 0.96 + fighter.slot * 0.25;
      const gL = evalBallisticRegrip(pAnchors, cycleL, clockL, allowLift, 2.45 * TITAN_SCALE, _wTarget, _wNorm);
      setPole(1, 12.2 + gL.lifting * 3.2 + Math.max(0, dom) * 1.2, 10.6 + gL.lifting * 2.6);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: 1.0,
        wrapClaw: 0.98,
        clawAmt: gL.clawCurl,
      });

      const clockR = clinchAge * 0.96 + 0.5 + fighter.slot * 0.25;
      const gR = evalBallisticRegrip(pAnchors, cycleR, clockR, allowLift, 2.45 * TITAN_SCALE, _wTarget, _wNorm);
      setPole(-1, 10.2 + gR.lifting * 3.2, 10.4 + gR.lifting * 2.6);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: 1.0,
        wrapClaw: 0.96,
        clawAmt: gR.clawCurl,
      });

      // Expose re-grip slam pulse (`0..1`) & world hand position so `grapple.js` can emit real 3D grip-slam sparks/audio!
      const maxSlam = Math.max(gL.slamPulse, gR.slamPulse);
      fighter._regripSlamPulse = maxSlam;
      fighter._regripSide = gL.slamPulse >= gR.slamPulse ? 'L' : 'R';
      return;
    }

    if (mode === 'pummel_atk' || mode === 'maul_atk') {
      // Pose-to-Pose Dirty-Boxing Pummel: Left hand pins outer collar while Right hand cocks 5.8u wide in open silhouette (`p < 0.38`) and WHIPS into chin/sternum!
      sampleSurfaceTarget(pAnchors, pAnchors.collarR || pAnchors.shoulderR, _wTarget, _wNorm, 0.06);
      setPole(1, 13.8, 11.4);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: 1.0,
        wrapClaw: 0.98,
        clawAmt: 1.15,
      });

      const hitAnchor = mode === 'pummel_atk' ? pAnchors.chin : Math.sin(p * Math.PI * 4) > 0 ? pAnchors.chin : pAnchors.chest;
      sampleSurfaceTarget(pAnchors, hitAnchor, _ptA, _wNorm, 0.06);
      _ptB.set(
        fighter.x - rightX * (6.2 * TITAN_SCALE) - sinY * (2.4 * TITAN_SCALE),
        (fighter.y || 0) + 12.6 * TITAN_SCALE,
        fighter.z - rightZ * (6.2 * TITAN_SCALE) - cosY * (2.4 * TITAN_SCALE)
      );
      let slamT = 0;
      if (mode === 'pummel_atk') {
        slamT = p < 0.36 ? 0.0 : p < 0.56 ? Math.pow((p - 0.36) / 0.2, 0.55) : p < 0.8 ? 1.0 : 1 - (p - 0.8) / 0.2;
      } else {
        slamT = clamp(0.45 + Math.sin(p * Math.PI * 4) * 0.72, 0, 1);
      }
      _wTarget.lerpVectors(_ptB, _ptA, slamT);
      setPole(-1, 11.2 + slamT * 3.0, 11.8);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: 0.98,
        wrapClaw: 0.9,
        clawAmt: 1.12,
      });
      return;
    }

    if (mode === 'pummel_vic' || mode === 'maul_vic' || (mode === 'breath_vic' && p < 0.24)) {
      const vicWeight = mode === 'breath_vic' ? 0.92 * (1 - clamp((p - 0.08) / 0.16, 0, 1)) : 0.92;
      const vicAnchorL = mode === 'breath_vic' ? pAnchors.ribR || pAnchors.shoulderR : pAnchors.shoulderR;
      const vicAnchorR = mode === 'breath_vic' ? pAnchors.ribL || pAnchors.shoulderL : pAnchors.shoulderL;
      const vicFlare = mode === 'breath_vic' ? 13.6 : 10.6;
      sampleSurfaceTarget(pAnchors, vicAnchorL, _wTarget, _wNorm, 0.08);
      setPole(1, 11.6, vicFlare);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: vicWeight,
        wrapClaw: vicWeight,
      });

      sampleSurfaceTarget(pAnchors, vicAnchorR, _wTarget, _wNorm, 0.08);
      setPole(-1, 11.6, vicFlare);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: vicWeight,
        wrapClaw: vicWeight * 0.92,
      });
      return;
    }

    if ((mode === 'throw_atk' || mode === 'slam_atk' || mode === 'breath_atk') && p < (mode === 'breath_atk' ? 0.82 : 0.78)) {
      const relEnd = mode === 'breath_atk' ? 0.82 : 0.78;
      const relStart = relEnd - 0.12;
      const relFade = p > relStart ? 1 - (p - relStart) / 0.12 : 1.0;
      // On centrifugal throws & grapple mouth-beams, lock hands onto Victim's collar/shoulders (`collarR/L`); on bulldozer slams, grip ribs!
      const anchorL = mode === 'slam_atk' ? pAnchors.ribR : pAnchors.collarR || pAnchors.shoulderR;
      const anchorR = mode === 'slam_atk' ? pAnchors.ribL : pAnchors.collarL || pAnchors.shoulderL;
      sampleSurfaceTarget(pAnchors, anchorL, _wTarget, _wNorm, 0.06);
      setPole(1, 13.4, 11.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: relFade,
        wrapClaw: relFade,
        clawAmt: 1.15,
      });

      sampleSurfaceTarget(pAnchors, anchorR, _wTarget, _wNorm, 0.06);
      setPole(-1, 13.0, 11.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: relFade,
        wrapClaw: relFade,
        clawAmt: 1.15,
      });
      return;
    }

    if (mode === 'shove_atk' && p < 0.68) {
      const w = p < 0.42 ? 1.0 : 1 - (p - 0.42) / 0.26;
      sampleSurfaceTarget(pAnchors, pAnchors.shoulderR, _wTarget, _wNorm, 0.18);
      setPole(1, 11.4, 10.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: w,
        wrapClaw: w * 0.9,
        clawAmt: -0.45,
      });

      sampleSurfaceTarget(pAnchors, pAnchors.shoulderL, _wTarget, _wNorm, 0.18);
      setPole(-1, 11.4, 10.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: w,
        wrapClaw: w * 0.9,
        clawAmt: -0.45,
      });
      return;
    }
  }

  if (fighter.cinePose?.strikePartner) {
    solveClawStrikes(J, pAnchors, fighter.cinePose, sinY, cosY);
    return;
  }

  // 2. POWER MOVE GRAPPLE & MAULING PUNCH CONTACT
  if (fighter.cinePose?.punchPartner && pAnchors) {
    const pw = clamp(fighter.cinePose.punchPartner, 0, 1);
    const swing = fighter.cinePose.punchSwing || 0;
    // Alternating left/right 3D surface-aimed mauling blows directly onto victim's chin & chest!
    const both = Boolean(fighter.cinePose.punchBoth);
    const lThrust = both ? 1 : clamp(0.5 + swing * 0.65, 0, 1);
    const rThrust = both ? 1 : clamp(0.5 - swing * 0.65, 0, 1);

    sampleSurfaceTarget(pAnchors, pAnchors.shoulderR, _ptA, _wNorm, 0.1);
    sampleSurfaceTarget(pAnchors, pAnchors.chin, _wTarget, _hx, 0.1);
    _ptA.lerp(_wTarget, clamp(0.5 + swing * 0.5, 0, 1));
    _ptB.set(fighter.x + rightX * (4.8 * TITAN_SCALE) - sinY * (1.6 * TITAN_SCALE), (fighter.y || 0) + 12.2 * TITAN_SCALE, fighter.z + rightZ * (4.8 * TITAN_SCALE) - cosY * (1.6 * TITAN_SCALE));
    _wTarget.lerpVectors(_ptB, _ptA, lThrust);
    setPole(1, 12.6, 10.8);
    solveTwoBoneArmIK({
      clavicle: J.clavicleL,
      shoulder: J.armL,
      forearm: J.forearmL,
      hand: J.handL,
      claw: J.clawL,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: 1,
      weight: pw,
      wrapClaw: pw * 0.9,
      clawAmt: 1.12,
    });

    sampleSurfaceTarget(pAnchors, pAnchors.shoulderL, _ptA, _wNorm, 0.1);
    sampleSurfaceTarget(pAnchors, pAnchors.chest, _wTarget, _hx, 0.1);
    _ptA.lerp(_wTarget, clamp(0.5 - swing * 0.5, 0, 1));
    _ptB.set(fighter.x - rightX * (4.8 * TITAN_SCALE) - sinY * (1.6 * TITAN_SCALE), (fighter.y || 0) + 12.2 * TITAN_SCALE, fighter.z - rightZ * (4.8 * TITAN_SCALE) - cosY * (1.6 * TITAN_SCALE));
    _wTarget.lerpVectors(_ptB, _ptA, rThrust);
    setPole(-1, 12.6, 10.8);
    solveTwoBoneArmIK({
      clavicle: J.clavicleR,
      shoulder: J.armR,
      forearm: J.forearmR,
      hand: J.handR,
      claw: J.clawR,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: -1,
      weight: pw,
      wrapClaw: pw * 0.9,
      clawAmt: 1.12,
    });
    return;
  }

  if (fighter.cinePose?.gripPartner && pAnchors) {
    const gWeight = clamp(fighter.cinePose.gripPartner, 0, 1);
    const highGrip = fighter.cinePose.gripHigh;
    const rearGrip = fighter.cinePose.gripRear;
    const under = fighter.cinePose.gripUnder || 0;
    const clawAmt = fighter.cinePose.gripClaw;
    const seat = 0.06 - (fighter.cinePose.gripInset || 0);
    // Rival cartwheeling in the grip (0 upright .. 1 upside down): past halfway its ribs have traded sides
    const roll = clamp(fighter.cinePose.gripRoll || 0, 0, 1);
    const flipped = roll > 0.5;
    const anchorL = rearGrip
      ? pAnchors.backRimL || pAnchors.ribL
      : highGrip
        ? pAnchors.collarR || pAnchors.shoulderR
        : flipped
          ? pAnchors.ribL
          : pAnchors.ribR;
    const anchorR = rearGrip
      ? pAnchors.backRimR || pAnchors.ribR
      : highGrip
        ? pAnchors.collarL || pAnchors.shoulderL
        : flipped
          ? pAnchors.ribR
          : pAnchors.ribL;
    sampleSurfaceTarget(pAnchors, anchorL, _wTarget, _wNorm, seat, under);
    if (roll > 0) walkGripAcrossBelly(pAnchors, roll, 1, rightX, rightZ);
    setPole(1, 12.6, 10.8);
    solveTwoBoneArmIK({
      clavicle: J.clavicleL,
      shoulder: J.armL,
      forearm: J.forearmL,
      hand: J.handL,
      claw: J.clawL,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: 1,
      weight: gWeight,
      wrapClaw: gWeight * 0.95,
      clawAmt,
    });
    sampleSurfaceTarget(pAnchors, anchorR, _wTarget, _wNorm, seat, under);
    if (roll > 0) walkGripAcrossBelly(pAnchors, roll, -1, rightX, rightZ);
    setPole(-1, 12.6, 10.8);
    solveTwoBoneArmIK({
      clavicle: J.clavicleR,
      shoulder: J.armR,
      forearm: J.forearmR,
      hand: J.handR,
      claw: J.clawR,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: -1,
      weight: gWeight,
      wrapClaw: gWeight * 0.95,
      clawAmt,
    });
    return;
  }

  // 3. PRE-CONTACT GRAPPLE REACH + CONTINUOUS TARGET-AIMED MELEE STRIKES + STICKY CONTACT WELD!
  const mv = fighter.currentMove;
  const rDist = Math.hypot((partner.x || 0) - fighter.x, (partner.z || 0) - fighter.z);

  // Live Pre-Contact Reaching Arm IK during `[F]` (`clinch_attempt`) so both arms visibly reach out & catch the rival's collar!
  if (mv && mv.kind === 'clinch_attempt' && (fighter.phase === 'commit' || fighter.phase === 'active') && rDist <= 14.5 * TITAN_SCALE) {
    const reachW = clamp((14.5 * TITAN_SCALE - rDist) / (5.5 * TITAN_SCALE), 0.25, 0.96) * (fighter.phase === 'commit' ? clamp(fighter.phaseTime / Math.max(0.05, fighter.phaseDur), 0.35, 1) : 1);
    sampleSurfaceTarget(pAnchors, pAnchors.collarR || pAnchors.shoulderR, _wTarget, _wNorm, 0.2);
    setPole(1, 12.2, 10.4);
    solveTwoBoneArmIK({
      clavicle: J.clavicleL,
      shoulder: J.armL,
      forearm: J.forearmL,
      hand: J.handL,
      claw: J.clawL,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: 1,
      weight: reachW,
      wrapClaw: reachW * 0.85,
      clawAmt: rDist < 9.5 * TITAN_SCALE ? 1.05 : -0.35,
    });
    sampleSurfaceTarget(pAnchors, pAnchors.collarL || pAnchors.shoulderL, _wTarget, _wNorm, 0.2);
    setPole(-1, 12.2, 10.4);
    solveTwoBoneArmIK({
      clavicle: J.clavicleR,
      shoulder: J.armR,
      forearm: J.forearmR,
      hand: J.handR,
      claw: J.clawR,
      targetWorld: _wTarget,
      poleWorld: _wPole,
      surfaceNormal: _wNorm,
      side: -1,
      weight: reachW,
      wrapClaw: reachW * 0.85,
      clawAmt: rDist < 9.5 * TITAN_SCALE ? 1.05 : -0.35,
    });
    return;
  }

  let liveStrikeW = 0;
  /** @type {'L' | 'R' | 'BOTH'} */
  let handMode = fighter._strikePinHand || 'R';
  const aProg = mv && fighter.phaseDur > 0.01 ? fighter.phaseTime / fighter.phaseDur : 0;
  const isLauncher = mv?.id === 'launcher';

  if ((fighter.contactWeldTimer || 0) > 0) {
    // Keep striking limb BURIED flush against defender's 3D chest/shoulders throughout the multi-frame Contact Plow!
    liveStrikeW = 0.98;
  } else if ((fighter._strikePinTimer || 0) > 0) {
    liveStrikeW = clamp((fighter._strikePinTimer || 0) / 0.12, 0, 0.98);
  } else if (
    mv &&
    fighter.phase === 'active' &&
    mv.kind !== 'breath' &&
    !mv.leapHeight &&
    mv.id !== 'wakeup_roar' &&
    !((fighter.spec.id === 'sandwich_tortoise' || fighter.spec.id === 'boba_basilisk') && mv.id === 'heavy') &&
    rDist <= 12.8 * TITAN_SCALE
  ) {
    if (aProg >= 0.14 && aProg <= 0.88) {
      liveStrikeW = Math.sin(((aProg - 0.14) / 0.74) * Math.PI) * (isLauncher ? 0.86 : 0.92);
      handMode =
        mv.id === 'light_2'
          ? 'L'
          : mv.id === 'combo_finisher' ||
              mv.id === 'riposte' ||
              mv.id === 'charge_smash' ||
              ((fighter.spec.id === 'yogurt_yeti' || fighter.spec.id === 'melon_mint_mantis') && mv.kind === 'heavy') ||
              (isLauncher && fighter.spec.id === 'melon_mint_mantis')
            ? 'BOTH'
            : 'R';
    }
  }

  if (liveStrikeW > 0.02) {
    // Adapt target elevation to toppled rivals (strike downward!) or rising `launcher` uppercuts (scoop upward!)
    const elevBias =
      (partner.phase === 'toppled' ? -2.4 * TITAN_SCALE : 0) +
      (isLauncher ? (clamp((aProg - 0.14) / 0.65, 0, 1) * 4.2 - 1.6) * TITAN_SCALE : 0);

    if (handMode === 'L' || handMode === 'BOTH') {
      const anchL = isLauncher ? pAnchors.collarR || pAnchors.chest : handMode === 'BOTH' ? pAnchors.shoulderR : pAnchors.chest;
      sampleSurfaceTarget(pAnchors, anchL, _wTarget, _wNorm, 0.05);
      _wTarget.y = Math.max(2.2, _wTarget.y + elevBias);
      setPole(1, isLauncher ? 9.4 : 12.2, 10.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleL,
        shoulder: J.armL,
        forearm: J.forearmL,
        hand: J.handL,
        claw: J.clawL,
        targetWorld: _wTarget,
        poleWorld: _wNorm.lengthSq() > 0 ? _wPole : _wPole,
        surfaceNormal: _wNorm,
        side: 1,
        weight: liveStrikeW,
        wrapClaw: liveStrikeW * 0.85,
        clawAmt: 1.08,
      });
    }
    if (handMode === 'R' || handMode === 'BOTH') {
      const anchR = isLauncher ? pAnchors.collarL || pAnchors.chest : handMode === 'BOTH' ? pAnchors.shoulderL : pAnchors.chest;
      sampleSurfaceTarget(pAnchors, anchR, _wTarget, _wNorm, 0.05);
      _wTarget.y = Math.max(2.2, _wTarget.y + elevBias);
      setPole(-1, isLauncher ? 9.4 : 12.2, 10.2);
      solveTwoBoneArmIK({
        clavicle: J.clavicleR,
        shoulder: J.armR,
        forearm: J.forearmR,
        hand: J.handR,
        claw: J.clawR,
        targetWorld: _wTarget,
        poleWorld: _wPole,
        surfaceNormal: _wNorm,
        side: -1,
        weight: liveStrikeW,
        wrapClaw: liveStrikeW * 0.85,
        clawAmt: 1.08,
      });
    }
  }
}

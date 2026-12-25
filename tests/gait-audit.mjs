// @ts-check
/**
 * Automated Zero-Foot-Slide IK Gait, Pivot-Step & Secondary Spring Audit (`tests/gait-audit.mjs`).
 * Verifies:
 *  1. Planted feet exhibit ZERO world-space drift (`0.000` slip) while `stepping === false`.
 *  2. Stationary 180° turning physically lifts and re-plants alternating feet.
 *  3. Solved 3D world-space `ankle` soles touch `y ≈ 0` during stance and lift cleanly during swing.
 *  4. 2nd-order secondary spring organs & additive hit-flinch actuate responsively without NaN/runaway.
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

const _ankleWorld = new THREE.Vector3();
const _cornerW = new THREE.Vector3();
const _shinUp = new THREE.Vector3();
const _footFwd = new THREE.Vector3();
const _qTmp = new THREE.Quaternion();

/**
 * Measure 3D world-space 4-corner foot sole/talon floor clearance, planted sole tilt, and shin-to-instep fold!
 * @param {THREE.Object3D} knee
 * @param {THREE.Object3D} ankle
 * @param {number} footH
 * @param {THREE.Object3D} toe carries the front corners of the sole
 */
function measureFoot3DIntegrity(knee, ankle, footH, toe) {
  const soleY = -footH + 0.04;
  const corners = [
    [1.35, soleY, 3.02],
    [-1.35, soleY, 3.02],
    [1.05, soleY, -1.42],
    [-1.05, soleY, -1.42],
  ];
  let minY = Infinity;
  let soleMin = Infinity;
  let soleMax = -Infinity;
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    // Tilt is judged on the foot itself; ground clipping on where the toes really are
    _cornerW.set(c[0], c[1], c[2]).applyMatrix4(ankle.matrixWorld);
    if (_cornerW.y < soleMin) soleMin = _cornerW.y;
    if (_cornerW.y > soleMax) soleMax = _cornerW.y;
    if (c[2] > 0) _cornerW.set(c[0], c[1], c[2]).sub(toe.position).applyMatrix4(toe.matrixWorld);
    if (_cornerW.y < minY) minY = _cornerW.y;
  }
  knee.getWorldQuaternion(_qTmp);
  _shinUp.set(0, 1, 0).applyQuaternion(_qTmp);
  ankle.getWorldQuaternion(_qTmp);
  _footFwd.set(0, 0, 1).applyQuaternion(_qTmp);
  const shinFoldDot = _shinUp.dot(_footFwd);
  return { minY, tiltSpan: soleMax - soleMin, shinFoldDot };
}

/** @param {TitanFighter} fighter */
function auditGaitAndSprings(fighter) {
  fighter.resetAt(0, 0, 0);
  updateTitanAnimation(fighter, 1 / 60, null);

  let footstepsFired = 0;
  let maxPlantedSlip = 0;
  let maxSwingLiftY = 0;
  let maxStanceSoleErr = 0;
  let minFootCornerY = Infinity;
  let maxPlantedSoleTilt = 0;
  let maxShinFoldDot = -1;

  /** @type {Array<{x:number, z:number} | null>} */
  const plantedLock = [null, null];

  // Phase A: 150 frames of forward walking across downtown asphalt
  for (let i = 0; i < 150; i++) {
    fighter.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
    updateTitanAnimation(fighter, 1 / 60, () => {
      footstepsFired++;
    });
    fighter.rig.root.updateMatrixWorld(true);

    const gait = fighter._gait;
    const ik = fighter.rig.ikSpec;
    const knees = [fighter.rig.joints.kneeL, fighter.rig.joints.kneeR];
    const ankles = [fighter.rig.joints.ankleL, fighter.rig.joints.ankleR];
    const toes = [fighter.rig.joints.toeL, fighter.rig.joints.toeR];

    for (let fIdx = 0; fIdx < 2; fIdx++) {
      const f = gait.feet[fIdx];
      ankles[fIdx].getWorldPosition(_ankleWorld);
      const soleWorldY = _ankleWorld.y - ik.footH * (fighter.rig.root.scale.y || 1);
      const foot3D = measureFoot3DIntegrity(knees[fIdx], ankles[fIdx], ik.footH, toes[fIdx]);
      if (foot3D.minY < minFootCornerY) minFootCornerY = foot3D.minY;
      if (foot3D.shinFoldDot > maxShinFoldDot) maxShinFoldDot = foot3D.shinFoldDot;

      if (!f.stepping) {
        const lock = plantedLock[fIdx];
        if (!lock) {
          plantedLock[fIdx] = { x: f.wx, z: f.wz };
        } else {
          const slip = Math.hypot(f.wx - lock.x, f.wz - lock.z);
          if (slip > maxPlantedSlip) maxPlantedSlip = slip;
        }
        if (Math.abs(soleWorldY) > maxStanceSoleErr) {
          maxStanceSoleErr = Math.abs(soleWorldY);
        }
        if (foot3D.tiltSpan > maxPlantedSoleTilt) {
          maxPlantedSoleTilt = foot3D.tiltSpan;
        }
      } else {
        plantedLock[fIdx] = null;
        if (f.wy > maxSwingLiftY) maxSwingLiftY = f.wy;
      }
    }
  }

  assert.equal(maxPlantedSlip, 0, `[${fighter.spec.name}] Planted foot slipped ${maxPlantedSlip} units!`);
  assert.ok(footstepsFired >= 3, `[${fighter.spec.name}] Expected >= 3 footsteps during walk, got ${footstepsFired}`);
  assert.ok(maxSwingLiftY > 1.1, `[${fighter.spec.name}] Stepping foot did not lift cleanly (${maxSwingLiftY})`);
  assert.ok(maxStanceSoleErr < 0.45, `[${fighter.spec.name}] IK ankle sole drifted off street (${maxStanceSoleErr.toFixed(3)})`);
  assert.ok(
    maxPlantedSoleTilt < 0.02,
    `[${fighter.spec.name}] Planted foot tilted/bent diagonally (${maxPlantedSoleTilt.toFixed(4)}u corner span)!`
  );
  assert.ok(
    minFootCornerY >= -0.09,
    `[${fighter.spec.name}] Foot toes/heel clipped underground during walk (minY=${minFootCornerY.toFixed(3)}u)!`
  );
  const maxAllowedShinDot = fighter.spec.id === 'sandwich_tortoise' ? 0.74 : 0.93;
  assert.ok(
    maxShinFoldDot < maxAllowedShinDot,
    `[${fighter.spec.name}] Shin hyper-folded into dorsal foot instep (dot=${maxShinFoldDot.toFixed(3)})!`
  );

  // Phase B: Stationary 180° pivot turn in place -> must trigger physical pivot steps WITH zero excessive sideways tilt!
  let pivotSteps = 0;
  let maxPivotRoll = 0;
  let maxPivotSoleErr = 0;
  const J = fighter.rig.joints;
  const ik = fighter.rig.ikSpec;
  const ankles = [J.ankleL, J.ankleR];
  for (let i = 0; i < 130; i++) {
    fighter.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    updateTitanAnimation(fighter, 1 / 60, () => {
      pivotSteps++;
    });
    fighter.rig.root.updateMatrixWorld(true);
    const totalRoll = Math.abs(J.pelvis.rotation.z + (J.lowerSpine?.rotation.z || 0) + J.torso.rotation.z);
    if (totalRoll > maxPivotRoll) maxPivotRoll = totalRoll;
    for (let fIdx = 0; fIdx < 2; fIdx++) {
      const f = fighter._gait.feet[fIdx];
      if (!f.stepping) {
        ankles[fIdx].getWorldPosition(_ankleWorld);
        const soleErr = Math.abs(_ankleWorld.y - ik.footH * (fighter.rig.root.scale.y || 1));
        if (soleErr > maxPivotSoleErr) maxPivotSoleErr = soleErr;
      }
    }
  }
  assert.ok(pivotSteps >= 2, `[${fighter.spec.name}] Stationary 180° turn must re-plant feet (got ${pivotSteps} steps)`);
  assert.ok(maxPivotRoll <= 0.12, `[${fighter.spec.name}] Stationary turn tilted torso excessively (${maxPivotRoll.toFixed(3)} rad)`);
  assert.ok(maxPivotSoleErr < 0.38, `[${fighter.spec.name}] Planted ankle sole lifted off ground during pivot (${maxPivotSoleErr.toFixed(3)})`);

  // Phase B2: High-speed running 90° & 180° turns -> upright Godzilla stays level (`<= 0.14 rad` / 8° roll) & no 1-frame yaw snap!
  let maxSprintTurnRoll = 0;
  for (let i = 0; i < 90; i++) {
    const dirAngle = (i / 90) * Math.PI * 1.5;
    fighter.update({ dt: 1 / 60, wishX: Math.sin(dirAngle), wishZ: Math.cos(dirAngle), targetYaw: dirAngle, charge: true });
    updateTitanAnimation(fighter, 1 / 60, null);
    const totalRoll = Math.abs(J.pelvis.rotation.z + (J.lowerSpine?.rotation.z || 0) + J.torso.rotation.z);
    if (totalRoll > maxSprintTurnRoll) maxSprintTurnRoll = totalRoll;
  }
  assert.ok(maxSprintTurnRoll <= 0.14, `[${fighter.spec.name}] High-speed sprint turn tilted model excessively (${maxSprintTurnRoll.toFixed(3)} rad)`);

  const preAttackYaw = fighter.yaw;
  fighter.startMove('light', preAttackYaw + Math.PI);
  const snapStep = Math.abs(Math.atan2(Math.sin(fighter.yaw - preAttackYaw), Math.cos(fighter.yaw - preAttackYaw)));
  assert.ok(snapStep <= 0.55, `[${fighter.spec.name}] startMove snapped yaw too abruptly in 1 frame (${snapStep.toFixed(2)} rad)`);
  fighter.phase = 'idle';
  fighter.currentMove = null;

  // Phase C: Inject directional hit-flinch & verify 2nd-order secondary springs move and stay finite
  fighter.receiveHit({
    damage: 90,
    armorDamage: 40,
    balanceDamage: 20,
    knockX: 8,
    knockZ: -4,
    attackerX: fighter.x - 10,
    attackerZ: fighter.z + 5,
    clockTime: 5.0,
  });
  let maxSpringDeflection = 0;
  for (let i = 0; i < 30; i++) {
    fighter.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    updateTitanAnimation(fighter, 1 / 60, null);
    for (const sp of fighter.rig.springs) {
      const def = Math.hypot(sp.node.rotation.x - sp.restX, sp.node.rotation.z - sp.restZ);
      assert.ok(Number.isFinite(def), `[${fighter.spec.name}] Non-finite secondary spring rotation`);
      if (def > maxSpringDeflection) maxSpringDeflection = def;
    }
  }
  assert.ok(maxSpringDeflection > 0.02, `[${fighter.spec.name}] Secondary culinary/fur springs failed to actuate`);
}

auditGaitAndSprings(new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig()));
auditGaitAndSprings(new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig()));
auditGaitAndSprings(new TitanFighter(2, TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig()));
auditGaitAndSprings(new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig()));

console.log('Gait & organic actuation audit passed: 0.000 planted-foot slip, active pivot steps, and live 2nd-order springs across all 4 Titans.');

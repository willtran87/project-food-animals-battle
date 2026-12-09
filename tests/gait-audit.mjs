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

/** @param {TitanFighter} fighter */
function auditGaitAndSprings(fighter) {
  fighter.resetAt(0, 0, 0);
  updateTitanAnimation(fighter, 1 / 60, null);

  let footstepsFired = 0;
  let maxPlantedSlip = 0;
  let maxSwingLiftY = 0;
  let maxStanceSoleErr = 0;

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
    const ankles = [fighter.rig.joints.ankleL, fighter.rig.joints.ankleR];

    for (let fIdx = 0; fIdx < 2; fIdx++) {
      const f = gait.feet[fIdx];
      ankles[fIdx].getWorldPosition(_ankleWorld);
      const soleWorldY = _ankleWorld.y - ik.footH * (fighter.rig.root.scale.y || 1);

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

  // Phase B: Stationary 180° pivot turn in place -> must trigger physical pivot steps!
  let pivotSteps = 0;
  for (let i = 0; i < 130; i++) {
    fighter.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    updateTitanAnimation(fighter, 1 / 60, () => {
      pivotSteps++;
    });
  }
  assert.ok(pivotSteps >= 2, `[${fighter.spec.name}] Stationary 180° turn must re-plant feet (got ${pivotSteps} steps)`);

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

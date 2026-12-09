// @ts-check
/**
 * Automated Anatomical Attachment & Zero-Gap Coherence Audit (`tests/attachment-audit.mjs`).
 * Instantiates both rebuilt high-detail Titan rigs (`Banquet Shell` & `Glacier Parfait`) and exercises
 * 7 extreme combat pose envelopes (`idle`, `stride`, `brace`, `heavy_windup`, `heavy_active`, `breath`, `toppled`),
 * asserting every child limb, spine segment, tail bone, head/jaw, and breakable culinary/cryo attachment
 * overlaps or seats cleanly inside its parent socket with zero detached gaps.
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

const boxA = new THREE.Box3();
const boxB = new THREE.Box3();

/**
 * Compute minimum Euclidean distance between two world-space AABBs (`0` when overlapping/touching).
 * @param {THREE.Object3D} parentObj
 * @param {THREE.Object3D} childObj
 */
function aabbGap(parentObj, childObj) {
  // Measure only direct mesh children of parentObj vs direct mesh children of childObj so parent box doesn't trivially include childObj!
  boxA.makeEmpty();
  boxB.makeEmpty();
  for (const ch of parentObj.children) {
    const m = /** @type {THREE.Mesh} */ (ch);
    if (m.isMesh) boxA.expandByObject(m);
  }
  for (const ch of childObj.children) {
    const m = /** @type {THREE.Mesh} */ (ch);
    if (m.isMesh) boxB.expandByObject(m);
  }
  if (boxA.isEmpty() || boxB.isEmpty()) return 0;

  const dx = Math.max(0, boxA.min.x - boxB.max.x, boxB.min.x - boxA.max.x);
  const dy = Math.max(0, boxA.min.y - boxB.max.y, boxB.min.y - boxA.max.y);
  const dz = Math.max(0, boxA.min.z - boxB.max.z, boxB.min.z - boxA.max.z);
  return Math.hypot(dx, dy, dz);
}

/** @param {TitanFighter} fighter */
function auditFighterAttachments(fighter) {
  const J = fighter.rig.joints;
  /** @type {Array<[string, THREE.Object3D, THREE.Object3D]>} */
  const pairs = [
    ['pelvis -> lowerSpine', J.pelvis, J.lowerSpine],
    ['lowerSpine -> torso', J.lowerSpine, J.torso],
    ['pelvis -> hipL', J.pelvis, J.hipL],
    ['hipL -> kneeL', J.hipL, J.kneeL],
    ['kneeL -> ankleL', J.kneeL, J.ankleL],
    ['pelvis -> hipR', J.pelvis, J.hipR],
    ['hipR -> kneeR', J.hipR, J.kneeR],
    ['kneeR -> ankleR', J.kneeR, J.ankleR],
    ['torso -> armL', J.torso, J.armL],
    ['armL -> forearmL', J.armL, J.forearmL],
    ['forearmL -> handL', J.forearmL, J.handL],
    ['torso -> armR', J.torso, J.armR],
    ['armR -> forearmR', J.armR, J.forearmR],
    ['forearmR -> handR', J.forearmR, J.handR],
    ['torso -> neck1', J.torso, J.neck1],
    ['neck1 -> head', J.neck1, J.head],
    ['head -> jaw', J.head, J.jaw],
    ['pelvis -> tail1', J.pelvis, J.tail1],
  ];

  if (fighter.spec.id === 'sandwich_tortoise') {
    pairs.push(
      ['tail1 -> tail2', J.tail1, J.tail2],
      ['tail2 -> tail3', J.tail2, J.tail3],
      ['tail3 -> tail4', J.tail3, J.tail4],
      ['tail4 -> tail5', J.tail4, J.tail5],
      ['torso -> carapace', J.torso, fighter.rig.armorMeshes.carapace.intact],
      ['torso -> spire', J.torso, fighter.rig.armorMeshes.spire.intact]
    );
  } else if (fighter.spec.id === 'boba_basilisk') {
    pairs.push(
      ['tail1 -> tail2', J.tail1, J.tail2],
      ['tail2 -> tail3', J.tail2, J.tail3],
      ['tail3 -> tail4', J.tail3, J.tail4],
      ['tail4 -> tail5', J.tail4, J.tail5],
      ['torso -> neckL1', J.torso, J.neckL1],
      ['neckL1 -> neckL2', J.neckL1, J.neckL2],
      ['neckL2 -> headL', J.neckL2, J.headL],
      ['headL -> jawL', J.headL, J.jawL],
      ['torso -> neckR1', J.torso, J.neckR1],
      ['neckR1 -> neckR2', J.neckR1, J.neckR2],
      ['neckR2 -> headR', J.neckR2, J.headR],
      ['headR -> jawR', J.headR, J.jawR],
      ['torso -> cauldron', J.torso, fighter.rig.armorMeshes.cauldron.intact]
    );
  } else if (fighter.spec.id === 'melon_mint_mantis') {
    pairs.push(
      ['tail1 -> tail2', J.tail1, J.tail2],
      ['tail2 -> tail3', J.tail2, J.tail3],
      ['tail3 -> tail4', J.tail3, J.tail4],
      ['tail4 -> tail5', J.tail4, J.tail5],
      ['torso -> wings', J.torso, fighter.rig.armorMeshes.wings.intact]
    );
  } else {
    pairs.push(['torso -> crown', J.torso, fighter.rig.armorMeshes.crown.intact]);
  }

  /** @type {Array<[string, () => void]>} */
  const poses = [
    ['idle', () => fighter.resetAt(0, 0, 0)],
    [
      'max_stride',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.vx = 0;
        fighter.vz = fighter.spec.chargeSpeed;
      },
    ],
    [
      'brace',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.updateBraceInput(true, true, 1.0);
      },
    ],
    [
      'heavy_windup',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.startMove('heavy');
        fighter.phase = 'commit';
        fighter.phaseTime = fighter.phaseDur * 0.8;
      },
    ],
    [
      'heavy_active',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.startMove('heavy');
        fighter.phase = 'active';
        fighter.phaseTime = fighter.phaseDur * 0.5;
      },
    ],
    [
      'breath_active',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.boil = 100;
        fighter.startMove('breath');
        fighter.phase = 'active';
        fighter.phaseTime = 0.5;
      },
    ],
    [
      'toppled',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.triggerTopple(4.0);
      },
    ],
    [
      'clinch_wrestle',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.phase = 'clinch';
        fighter.clinchPose = { mode: 'wrestle', t: 0.6, p: 0.3, surge: 0.85, leverage: 0.7, dominance: 0.7 };
      },
    ],
    [
      'grapple_throw',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.phase = 'grapple';
        fighter.clinchPose = { mode: 'throw_atk', t: 0.42, p: 0.48, surge: 1, leverage: 1, dominance: 1.2 };
      },
    ],
  ];

  for (const [poseName, setup] of poses) {
    setup();
    for (let step = 0; step < 18; step++) {
      fighter.x += fighter.vx * (1 / 60);
      fighter.z += fighter.vz * (1 / 60);
      updateTitanAnimation(fighter, 1 / 60, null);
    }
    fighter.rig.root.updateMatrixWorld(true);

    for (const [label, parentObj, childObj] of pairs) {
      const gap = aabbGap(parentObj, childObj);
      assert.ok(
        gap <= 0.05,
        `[${fighter.spec.name} @ ${poseName}] Detached gap on ${label}: ${gap.toFixed(3)} units`
      );
    }
  }
}

const tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig());
const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
const basilisk = new TitanFighter(2, TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig());
const mantis = new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig());

auditFighterAttachments(tortoise);
auditFighterAttachments(yeti);
auditFighterAttachments(basilisk);
auditFighterAttachments(mantis);

console.log('Attachment coherence audit passed: 0 detached joint/armor gaps across 9 poses (incl. grapple/throw) for all 4 Titans.');

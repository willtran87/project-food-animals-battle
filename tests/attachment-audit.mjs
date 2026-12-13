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
import { buildMinionRigForTitan } from '../src/combat/minions.js';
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
    [
      'apex_starter_active',
      () => {
        fighter.resetAt(0, 0, 0);
        fighter.boil = 100;
        fighter.startMove('apex_starter');
        fighter.phase = 'active';
        fighter.phaseTime = fighter.phaseDur * 0.5;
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
    // Verify parent upper-arm bones stay strictly shear-free `(1, 1, 1)` outside shell retraction!
    const shellTucked = fighter.spec.id === 'sandwich_tortoise' && J.neck1.scale.y < 0.94;
    if (!shellTucked) {
      assert.ok(
        Math.abs(J.armL.scale.x - J.armL.scale.y) < 1e-4 && Math.abs(J.armR.scale.x - J.armR.scale.y) < 1e-4,
        `[${fighter.spec.name} @ ${poseName}] Non-uniform parent arm scale caused child shear`
      );
    }
  }
}

const tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig());
const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
const basilisk = new TitanFighter(2, TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig());
const mantis = new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig());

/**
 * Verify zero inside-out (negative signed volume) meshes across a built character rig hierarchy.
 * Because character toon materials use `THREE.FrontSide`, any inverted mesh renders hollow and inside-out!
 * @param {string} label
 * @param {THREE.Object3D} root
 */
function assertOutwardMeshWinding(label, root) {
  let checked = 0;
  root.traverse((obj) => {
    const m = /** @type {THREE.Mesh} */ (obj);
    if (!m.isMesh || !m.geometry) return;
    const mat = /** @type {THREE.Material | undefined} */ (Array.isArray(m.material) ? m.material[0] : m.material);
    if (mat && /** @type {any} */ (mat).side === THREE.DoubleSide) return;
    const pos = m.geometry.attributes?.position;
    if (!pos || pos.count < 12) return;
    // Skip flat ground contact shadow discs (`CircleGeometry` has ~0 volume)
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    if (!bb || (bb.max.x - bb.min.x) * (bb.max.y - bb.min.y) * (bb.max.z - bb.min.z) < 1e-3) return;

    const idx = m.geometry.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    let vol6 = 0;
    for (let t = 0; t < triCount; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3;
      const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      const ax = pos.getX(i0);
      const ay = pos.getY(i0);
      const az = pos.getZ(i0);
      const bx = pos.getX(i1);
      const by = pos.getY(i1);
      const bz = pos.getZ(i1);
      const cx = pos.getX(i2);
      const cy = pos.getY(i2);
      const cz = pos.getZ(i2);
      vol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    checked++;
    assert.ok(
      vol6 > 0,
      `[${label}] Inside-out inverted mesh detected (signed vol6=${vol6.toFixed(3)}, tris=${triCount})!`
    );
  });
  assert.ok(checked > 0, `[${label}] No solid meshes inspected for winding!`);
}

auditFighterAttachments(tortoise);
auditFighterAttachments(yeti);
auditFighterAttachments(basilisk);
auditFighterAttachments(mantis);
assertOutwardMeshWinding('Banquet Shell', tortoise.rig.root);
assertOutwardMeshWinding('Glacier Parfait', yeti.rig.root);
assertOutwardMeshWinding('Taro Hydra', basilisk.rig.root);
assertOutwardMeshWinding('Melon-Grove Reaper', mantis.rig.root);

// Verify 2-jointed Minion limb & head attachment coherence + outward winding across all 4 species!
for (const id of /** @type {const} */ (['sandwich_tortoise', 'yogurt_yeti', 'boba_basilisk', 'melon_mint_mantis'])) {
  const mRig = buildMinionRigForTitan(id);
  mRig.root.updateMatrixWorld(true);
  assertOutwardMeshWinding(`Minion ${id}`, mRig.root);
  const MJ = /** @type {any} */ (mRig.joints);
  assert.ok(aabbGap(MJ.body, MJ.head) <= 0.05, `[Minion ${id}] Detached body -> head`);
  const legKeys = MJ.legFL ? ['legFL', 'legFR', 'legBL', 'legBR'] : ['legL', 'legR'];
  for (const k of legKeys) {
    const leg = MJ[k];
    assert.ok(aabbGap(MJ.body, leg) <= 0.05, `[Minion ${id}] Detached body -> ${k}`);
    assert.ok(leg?.userData?.shin, `[Minion ${id}] Missing 2nd-segment knee/shin joint on ${k}`);
    assert.ok(aabbGap(leg, leg.userData.shin) <= 0.05, `[Minion ${id}] Detached ${k} -> shin`);
  }
}

console.log('Attachment & outward-winding coherence audit passed: 0 detached gaps & 0 inverted meshes across all 4 Titans & 4 Minions.');

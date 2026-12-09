// @ts-check
/**
 * 3D Clinch Surface-Touch, Upright Head/Hydra Clearance & Zero-Clip Power Move Audit
 * for Boba Basilisk ("Taro Hydra") & Melon Mint Mantis ("Melon-Grove Reaper") (`tests/roster-contact-audit.mjs`).
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { IsometricKaijuCamera } from '../src/game/camera.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { TITAN_SCALE } from '../src/titans/defeat.js';
import { enforce3DPairClearance, sample3DBodySpheres } from '../src/titans/volumes.js';

const _pt = new THREE.Vector3();
const mockPixel = /** @type {any} */ ({
  W: 1280,
  H: 720,
  camDist: 195,
  viewHeight: 46,
  camera: new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 500),
  triggerFlash: () => {},
  triggerShockwave: () => {},
});

/**
 * @param {KB.TitanSpec} spec
 * @param {() => any} buildRig
 * @param {readonly string[]} headKeys
 */
function auditTitanClinchAndPowerMoves(spec, buildRig, headKeys) {
  const actor = new TitanFighter(0, spec, buildRig());
  const tortoise = new TitanFighter(1, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig());
  actor.resetAt(0, 6.2 * TITAN_SCALE, Math.PI);
  tortoise.resetAt(0, -6.2 * TITAN_SCALE, 0);
  const resolver = new CombatResolver({});
  resolver.grapple.startClinch(actor, tortoise);

  for (let i = 0; i < 24; i++) {
    const hs = resolver.update(actor, tortoise, 1 / 60);
    if (!hs) {
      actor.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    }
    updateTitanAnimation(actor, 1 / 60, null, hs);
    updateTitanAnimation(tortoise, 1 / 60, null, hs);
    enforce3DPairClearance(actor, tortoise);
  }

  actor.rig.root.updateMatrixWorld(true);
  tortoise.rig.root.updateMatrixWorld(true);
  const boxActorTorso = new THREE.Box3().setFromObject(actor.rig.joints.torso);
  const boxTortTorso = new THREE.Box3().setFromObject(tortoise.rig.joints.torso);

  actor.rig.joints.handL.getWorldPosition(_pt);
  assert.ok(boxTortTorso.distanceToPoint(_pt) <= 0.78, `[${spec.name}] handL failed to touch Tortoise torso`);
  actor.rig.joints.handR.getWorldPosition(_pt);
  assert.ok(boxTortTorso.distanceToPoint(_pt) <= 0.78, `[${spec.name}] handR failed to touch Tortoise torso`);
  tortoise.rig.joints.handL.getWorldPosition(_pt);
  assert.ok(boxActorTorso.distanceToPoint(_pt) <= 0.78, `Tortoise handL failed to touch [${spec.name}] torso`);
  tortoise.rig.joints.handR.getWorldPosition(_pt);
  assert.ok(boxActorTorso.distanceToPoint(_pt) <= 0.78, `Tortoise handR failed to touch [${spec.name}] torso`);

  for (const hKey of headKeys) {
    actor.rig.joints[hKey].getWorldPosition(_pt);
    assert.ok(_pt.y >= 11.2, `[${spec.name}] ${hKey} Y=${_pt.y.toFixed(2)}`);
  }

  for (const pmKey of /** @type {const} */ (['execution', 'apex'])) {
    const atk = new TitanFighter(0, spec, buildRig());
    const vic = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
    atk.resetAt(0, 6.2 * TITAN_SCALE, Math.PI);
    vic.resetAt(0, -6.2 * TITAN_SCALE, 0);
    const cam = new IsometricKaijuCamera(mockPixel);
    cam.snapTo(atk, vic);
    const pm = new PowerMoveDirector({ camera: cam, pixel: mockPixel });
    updateTitanAnimation(atk, 1 / 60, null, false);
    updateTitanAnimation(vic, 1 / 60, null, false);
    assert.equal(pm.start(atk, vic, pmKey, null), true);
    for (let i = 0; i < 400 && pm.active; i++) {
      pm.update(1 / 60);
      updateTitanAnimation(atk, 1 / 60, null, false);
      updateTitanAnimation(vic, 1 / 60, null, false);
      enforce3DPairClearance(atk, vic);
      const spA = sample3DBodySpheres(atk);
      const spV = sample3DBodySpheres(vic);
      for (const s of [...spA, ...spV]) {
        assert.ok(s.y - s.r * 0.94 >= -0.14, `[${spec.name} ${pmKey} frame ${i}] Sphere '${s.tag}' clipped underground!`);
      }
      for (const sa of spA) {
        if (sa.isArm) continue;
        for (const sv of spV) {
          if (sv.isArm) continue;
          const d3 = Math.hypot(sv.x - sa.x, sv.y - sa.y, sv.z - sa.z);
          assert.ok(d3 >= sa.r + sv.r - 0.16, `[${spec.name} ${pmKey} frame ${i}] 12-sphere clip (${sa.tag} <-> ${sv.tag})!`);
        }
      }
    }
    assert.equal(pm.active, false);
  }
}

auditTitanClinchAndPowerMoves(TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig, ['head', 'headL', 'headR']);
auditTitanClinchAndPowerMoves(TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig, ['head']);

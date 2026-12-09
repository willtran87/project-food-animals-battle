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
import { FxManager } from '../src/gfx/fx.js';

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

// TARO HYDRA TRIPLE-BEAM AUDIT: Free-Aim [E] Breath, Beam Clash, Clinch [E] Mouth-Blast & `triple_straw_siphon` Power Move!
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const hydra = new TitanFighter(0, TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig());
  const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
  scene.add(hydra.rig.root, yeti.rig.root);

  const _dir = new THREE.Vector3();
  const _samplePt = new THREE.Vector3();
  const _muzPos = new THREE.Vector3();
  const getBeamEntry = (/** @type {0 | 1 | 2} */ sub) => (sub === 0 ? fx.beams[0] : fx.sideBeams[0][sub - 1]);
  const sampleBeamTip = (/** @type {ReturnType<typeof getBeamEntry>} */ b) => {
    b.group.updateMatrixWorld(true);
    _dir.set(0, 0, 1).transformDirection(b.group.matrixWorld);
    return b.group.position.clone().addScaledVector(_dir, b.outer.scale.z + 0.28);
  };
  const assertAllThreeHydraBeamsFlush = (/** @type {string} */ label) => {
    const anchors = [hydra.rig.muzzleAnchor, hydra.rig.muzzleAnchorL, hydra.rig.muzzleAnchorR];
    const spheres = sample3DBodySpheres(yeti);
    for (const sub of /** @type {const} */ ([0, 1, 2])) {
      const b = getBeamEntry(sub);
      assert.equal(b.group.visible, true, `[${label}] Hydra beam #${sub} must be visible!`);
      anchors[sub].getWorldPosition(_muzPos);
      assert.ok(b.group.position.distanceTo(_muzPos) < 0.005, `[${label}] Hydra beam #${sub} must lock to 3D mouth anchor #${sub}`);
      const tip = sampleBeamTip(b);
      let minGap = Infinity;
      for (let u = 0; u <= 20; u++) {
        _samplePt.lerpVectors(b.group.position, tip, u / 20);
        for (const s of spheres) {
          const d = Math.hypot(_samplePt.x - s.x, _samplePt.y - s.y, _samplePt.z - s.z) - s.r;
          assert.ok(d >= -0.05, `[${label} beam #${sub}] pierced inside '${s.tag}' (d=${d.toFixed(2)}u)!`);
          if (u === 20 && d < minGap) minGap = d;
        }
      }
      assert.ok(minGap <= 0.55, `[${label} beam #${sub}] tip must touch rival 3D surface flush (gap=${minGap.toFixed(2)}u)`);
    }
  };

  // 1. Free-Aim [E] Breath fires 3 distinct surface-colliding beams from all 3 open Hydra mouths
  const resolver = new CombatResolver({ fx });
  hydra.resetAt(0, 19, Math.PI);
  yeti.resetAt(0, 0, 0);
  hydra.boil = 100;
  assert.equal(hydra.startMove('breath', Math.PI), true);
  for (let i = 0; i < 140 && hydra.phase !== 'active'; i++) {
    resolver.update(hydra, yeti, 1 / 60);
    hydra.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    updateTitanAnimation(hydra, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
  }
  for (let i = 0; i < 6; i++) {
    resolver.update(hydra, yeti, 1 / 60);
    hydra.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    updateTitanAnimation(hydra, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    enforce3DPairClearance(hydra, yeti);
    resolver.syncPostAnimBeams([hydra, yeti]);
  }
  assert.ok(hydra.rig.joints.jaw.rotation.x > 0.85 && hydra.rig.joints.jawL.rotation.x > 0.85 && hydra.rig.joints.jawR.rotation.x > 0.85);
  assertAllThreeHydraBeamsFlush('Hydra Live [E] Triple Breath');

  // 2. 2-Way Beam Clash converges all 3 Hydra beams into the central Clash Sphere
  resolver.reset();
  hydra.resetAt(0, 18, Math.PI);
  yeti.resetAt(0, -18, 0);
  hydra.boil = 100;
  yeti.boil = 100;
  assert.equal(hydra.startMove('breath', Math.PI), true);
  assert.equal(yeti.startMove('breath', 0), true);
  for (let i = 0; i < 160 && !resolver.beamClashActive; i++) {
    resolver.update(hydra, yeti, 1 / 60);
    hydra.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    updateTitanAnimation(hydra, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    resolver.syncPostAnimBeams([hydra, yeti]);
  }
  assert.equal(resolver.beamClashActive, true, 'Hydra vs Yeti beam clash must activate');
  for (const sub of /** @type {const} */ ([0, 1, 2])) {
    const b = getBeamEntry(sub);
    assert.equal(b.group.visible, true, `[Hydra Clash] beam #${sub} must be visible`);
    assert.ok(sampleBeamTip(b).distanceTo(fx.clashSphere.position) < 0.05, `[Hydra Clash] beam #${sub} must converge on clashSphere`);
  }

  // 3. Clinch Grapple [E] (`breath`) fires 3 point-blank beams from all 3 open Hydra jaws
  resolver.reset();
  fx.setBeam(0, false);
  assert.equal(fx.beams[0].group.visible || fx.sideBeams[0][0].group.visible || fx.sideBeams[0][1].group.visible, false);
  hydra.resetAt(0, 5.15 * TITAN_SCALE, Math.PI);
  yeti.resetAt(0, -5.15 * TITAN_SCALE, 0);
  resolver.grapple.startClinch(hydra, yeti);
  assert.equal(resolver.resolveClinchAction(hydra, 'breath'), true);
  for (let i = 0; i < 28; i++) {
    resolver.update(hydra, yeti, 1 / 60);
    updateTitanAnimation(hydra, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    enforce3DPairClearance(hydra, yeti);
    resolver.syncPostAnimBeams([hydra, yeti]);
  }
  assert.ok(hydra.rig.joints.jawL.rotation.x > 0.85 && hydra.rig.joints.jawR.rotation.x > 0.85, 'Lateral Hydra jaws must roar open in Clinch breath');
  assertAllThreeHydraBeamsFlush('Hydra Clinch Triple Siphon');

  // 4. `triple_straw_siphon` Execution Power Move fires 3 targeted mouth-beams onto rival 3D surface
  fx.setBeam(0, false);
  hydra.resetAt(0, 11.6 * TITAN_SCALE, Math.PI);
  yeti.resetAt(0, 0, 0);
  const pm = new PowerMoveDirector({ fx, pixel: mockPixel });
  updateTitanAnimation(hydra, 1 / 60, null, false);
  updateTitanAnimation(yeti, 1 / 60, null, false);
  assert.equal(pm.start(hydra, yeti, 'execution', null), true);
  for (let i = 0; i < 96; i++) {
    pm.update(1 / 60);
    updateTitanAnimation(hydra, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    enforce3DPairClearance(hydra, yeti);
    pm.syncBeams([hydra, yeti]);
  }
  assertAllThreeHydraBeamsFlush('Hydra triple_straw_siphon Power Move');
  pm.reset();
  scene.remove(hydra.rig.root, yeti.rig.root);
}

// @ts-check
/**
 * Automated 3D Mesh-Touch, Arm-IK Grip, Beam Surface-Collision & Zero-Teleport Cutscene Audit (`tests/contact-audit.mjs`).
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { IsometricKaijuCamera } from '../src/game/camera.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { TITAN_SCALE } from '../src/titans/defeat.js';
import { enforce3DPairClearance, sample3DBodySpheres } from '../src/titans/volumes.js';
import { CityArena } from '../src/world/city.js';
import { FxManager } from '../src/gfx/fx.js';

const _ptA = new THREE.Vector3();
const _ptB = new THREE.Vector3();
const _box = new THREE.Box3();

function make3DPair() {
  const tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig());
  const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
  return { tortoise, yeti };
}

// 1. CLINCH 4-HAND 3D SURFACE TOUCH, UPRIGHT HEADS, FLUSH CHEST CRUSH & ZERO-INPUT ANTI-STILLNESS
{
  const { tortoise, yeti } = make3DPair();
  tortoise.resetAt(0, 6.2 * TITAN_SCALE, Math.PI);
  yeti.resetAt(0, -6.2 * TITAN_SCALE, 0);
  const resolver = new CombatResolver({});

  resolver.grapple.startClinch(tortoise, yeti);

  let stepsFired = 0;
  let totalPath = 0;
  let totalSpin = 0;
  let prevMidX = (tortoise.x + yeti.x) * 0.5;
  let prevMidZ = (tortoise.z + yeti.z) * 0.5;
  let prevYaw = tortoise.yaw;

  // Step 22 frames to settle out of lock-up hitstop into active clinch wrestling
  for (let i = 0; i < 22; i++) {
    const hs = resolver.update(tortoise, yeti, 1 / 60);
    if (!hs) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    }
    updateTitanAnimation(tortoise, 1 / 60, () => stepsFired++, hs);
    updateTitanAnimation(yeti, 1 / 60, () => stepsFired++, hs);
  }

  tortoise.rig.root.updateMatrixWorld(true);
  yeti.rig.root.updateMatrixWorld(true);

  // A. Check all 4 hands against opponent's 3D torso mesh bounding box!
  const boxTortTorso = new THREE.Box3().setFromObject(tortoise.rig.joints.torso);
  const boxYetiTorso = new THREE.Box3().setFromObject(yeti.rig.joints.torso);

  tortoise.rig.joints.handL.getWorldPosition(_ptA);
  const gapTortL = boxYetiTorso.distanceToPoint(_ptA);
  tortoise.rig.joints.handR.getWorldPosition(_ptA);
  const gapTortR = boxYetiTorso.distanceToPoint(_ptA);

  yeti.rig.joints.handL.getWorldPosition(_ptA);
  const gapYetiL = boxTortTorso.distanceToPoint(_ptA);
  yeti.rig.joints.handR.getWorldPosition(_ptA);
  const gapYetiR = boxTortTorso.distanceToPoint(_ptA);

  assert.ok(gapTortL <= 0.78, `Tortoise handL gap=${gapTortL.toFixed(3)}u`);
  assert.ok(gapTortR <= 0.78, `Tortoise handR gap=${gapTortR.toFixed(3)}u`);
  assert.ok(gapYetiL <= 0.78, `Yeti handL gap=${gapYetiL.toFixed(3)}u`);
  assert.ok(gapYetiR <= 0.78, `Yeti handR gap=${gapYetiR.toFixed(3)}u`);

  tortoise.rig.joints.head.getWorldPosition(_ptA);
  yeti.rig.joints.head.getWorldPosition(_ptB);
  assert.ok(_ptA.y >= 11.2, `Tortoise head Y=${_ptA.y.toFixed(2)}`);
  assert.ok(_ptB.y >= 11.2, `Yeti head Y=${_ptB.y.toFixed(2)}`);
  const axisSin = Math.sin(tortoise.yaw);
  const axisCos = Math.cos(tortoise.yaw);
  const latHeadOffset = Math.abs((_ptB.x - _ptA.x) * axisCos - (_ptB.z - _ptA.z) * axisSin);
  assert.ok(latHeadOffset >= 0.45, `latHeadOffset=${latHeadOffset.toFixed(2)}u`);

  tortoise.rig.anchors.chest.getWorldPosition(_ptA);
  yeti.rig.anchors.chest.getWorldPosition(_ptB);
  const axialChestGap = Math.abs((_ptB.x - _ptA.x) * axisSin + (_ptB.z - _ptA.z) * axisCos);
  assert.ok(axialChestGap >= 1.8 * TITAN_SCALE && axialChestGap <= 4.7 * TITAN_SCALE, `axialChestGap=${axialChestGap.toFixed(2)}u`);

  // C. Anti-Stillness & Active Grip-Fighting Audit: run 84 more frames (1.4s) with ZERO WASD input!
  prevMidX = (tortoise.x + yeti.x) * 0.5;
  prevMidZ = (tortoise.z + yeti.z) * 0.5;
  prevYaw = tortoise.yaw;
  let handGripTravel = 0;
  let maxHoistY = 0;
  let maxRegripPulse = 0;
  const prevHandLocal = new THREE.Vector3();
  const curHandLocal = new THREE.Vector3();
  const palmDir = new THREE.Vector3();
  const toCore = new THREE.Vector3();
  const handQuat = new THREE.Quaternion();

  // Verify surface-normal palm orientation: hand local `-Z` (inner palm) points INWARD toward rival's torso core!
  tortoise.rig.joints.handL.getWorldPosition(_ptA);
  tortoise.rig.joints.handL.getWorldQuaternion(handQuat);
  palmDir.set(0, 0, -1).applyQuaternion(handQuat);
  yeti.rig.anchors.torsoCore.getWorldPosition(_ptB);
  toCore.subVectors(_ptB, _ptA).normalize();
  assert.ok(palmDir.dot(toCore) > 0.35, `Grappling inner palm (-Z) must press inward toward rival torso core (dot=${palmDir.dot(toCore).toFixed(2)})`);

  tortoise.rig.joints.handL.getWorldPosition(prevHandLocal);
  yeti.rig.joints.torso.worldToLocal(prevHandLocal);

  for (let i = 0; i < 84; i++) {
    const hs = resolver.update(tortoise, yeti, 1 / 60);
    if (!hs) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    }
    updateTitanAnimation(tortoise, 1 / 60, () => stepsFired++, hs);
    updateTitanAnimation(yeti, 1 / 60, () => stepsFired++, hs);

    tortoise.rig.root.updateMatrixWorld(true);
    yeti.rig.root.updateMatrixWorld(true);
    tortoise.rig.joints.handL.getWorldPosition(curHandLocal);
    yeti.rig.joints.torso.worldToLocal(curHandLocal);
    handGripTravel += curHandLocal.distanceTo(prevHandLocal);
    prevHandLocal.copy(curHandLocal);
    if (yeti.y > maxHoistY) maxHoistY = yeti.y;
    if (tortoise.y > maxHoistY) maxHoistY = tortoise.y;
    maxRegripPulse = Math.max(maxRegripPulse, tortoise._regripSlamPulse || 0, yeti._regripSlamPulse || 0);

    const mx = (tortoise.x + yeti.x) * 0.5;
    const mz = (tortoise.z + yeti.z) * 0.5;
    totalPath += Math.hypot(mx - prevMidX, mz - prevMidZ);
    let dy = tortoise.yaw - prevYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    totalSpin += Math.abs(dy);
    prevMidX = mx;
    prevMidZ = mz;
    prevYaw = tortoise.yaw;
  }

  assert.ok(totalPath > 6.5, `totalPath=${totalPath.toFixed(2)}u`);
  assert.ok(totalSpin > 0.75, `totalSpin=${totalSpin.toFixed(2)} rad`);
  assert.ok(stepsFired >= 4, `stepsFired=${stepsFired}`);
  assert.ok(handGripTravel > 4.5, `handGripTravel=${handGripTravel.toFixed(2)}u`);
  assert.ok(maxRegripPulse > 0.7, `maxRegripPulse=${maxRegripPulse.toFixed(2)}`);
  assert.ok(maxHoistY > 0.8, `maxHoistY=${maxHoistY.toFixed(2)}u`);

  // C2. Interactive `[Space]` Directional Clinch Surge-Drive (`surgeClinch`)
  const surgeZ0 = (tortoise.z + yeti.z) * 0.5;
  assert.equal(resolver.surgeClinch(tortoise, 0, -1), true, '[Space] Clinch Surge-Drive must trigger');
  for (let i = 0; i < 18; i++) resolver.update(tortoise, yeti, 1 / 60);
  const surgeDist = Math.hypot((tortoise.z + yeti.z) * 0.5 - surgeZ0, (tortoise.x + yeti.x) * 0.5 - prevMidX);
  assert.ok(surgeDist > 3.5, `Clinch Surge-Drive must blast the locked pair across the street (moved ${surgeDist.toFixed(2)}u)`);

  // C3. Interactive `[Shift]` Clinch Counter-Reversal (`braceClinch` timed during rival pummel!)
  assert.equal(resolver.pummelClinch(yeti), true, 'Rival pummel inside clinch must start');
  const levBeforeRev = resolver.clinchLeverage;
  assert.equal(resolver.braceClinch(tortoise), true, '[Shift] Clinch Counter-Reversal must parry rival pummel');
  assert.equal(resolver.clinchActive, true, 'Counter-Reversal must keep clinch locked while flipping positions');
  assert.ok(resolver.clinchLeverage > levBeforeRev + 0.45, 'Counter-Reversal must steal massive leverage');
  assert.ok(Math.abs(resolver.grapple.angVel) > 5.0, 'Counter-Reversal must whip-spin the locked pair 180°');
  for (let i = 0; i < 18; i++) resolver.update(tortoise, yeti, 1 / 60);

  // D. Interactive In-Clinch Dirty-Boxing Pummels (`pummelClinch` x3 -> Maul Finisher!)
  const hpBeforePummel = yeti.hp;
  const levBeforePummel = resolver.clinchLeverage;
  assert.equal(resolver.pummelClinch(tortoise), true, '1st LMB pummel should fire inside clinch');
  assert.equal(resolver.clinchActive, true, '1st pummel must keep clinch locked');
  assert.ok(yeti.hp < hpBeforePummel, '1st pummel must deal dirty-boxing damage');
  assert.ok(resolver.clinchLeverage > levBeforePummel, '1st pummel must boost grapple leverage');

  // Step past 0.36s pose-to-pose pummel window
  for (let i = 0; i < 24; i++) resolver.update(tortoise, yeti, 1 / 60);
  assert.equal(resolver.pummelClinch(tortoise), true, '2nd LMB pummel should fire inside clinch');
  assert.equal(resolver.clinchActive, true, '2nd pummel must keep clinch locked');

  for (let i = 0; i < 24; i++) resolver.update(tortoise, yeti, 1 / 60);
  assert.equal(resolver.pummelClinch(tortoise), true, '3rd LMB pummel must detonate Savage Maul Finisher');
  assert.equal(resolver.grappleFinisherActive, true, '3rd pummel must transition into committed Maul finisher');
}

// 2. MELEE HITSTOP FRAME 3D FIST/CLAW-ON-BODY TOUCH AUDIT (Fixes the old 10.37u air-hit gap!)
{
  for (const [moveId, atkIsYeti] of /** @type {Array<[string, boolean]>} */ ([
    ['light', true],
    ['combo_finisher', false],
  ])) {
    const { tortoise, yeti } = make3DPair();
    tortoise.resetAt(0, 8.6 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, -8.6 * TITAN_SCALE, 0);
    const resolver = new CombatResolver({});
    const attacker = atkIsYeti ? yeti : tortoise;
    const defender = atkIsYeti ? tortoise : yeti;
    const atkYaw = atkIsYeti ? 0 : Math.PI;

    assert.equal(attacker.startMove(moveId, atkYaw), true);
    let hitObserved = false;
    let prevAtkX = attacker.x;
    let prevAtkZ = attacker.z;
    let maxFrameStep = 0;

    for (let i = 0; i < 150; i++) {
      const hs = resolver.update(tortoise, yeti, 1 / 60);
      if (!hs) {
        tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
        yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
      }
      const stepDist = Math.hypot(attacker.x - prevAtkX, attacker.z - prevAtkZ);
      if (stepDist > maxFrameStep) maxFrameStep = stepDist;
      prevAtkX = attacker.x;
      prevAtkZ = attacker.z;
      updateTitanAnimation(tortoise, 1 / 60, null, hs);
      updateTitanAnimation(yeti, 1 / 60, null, hs);

      if (hs) {
        hitObserved = true;
        assert.ok(maxFrameStep < 1.35 * TITAN_SCALE, `[${attacker.spec.name} ${moveId}] Strike snapped ${maxFrameStep.toFixed(2)}u in 1 frame on hit-confirm!`);
        assert.ok(attacker.contactWeldTimer > 0, `[${attacker.spec.name} ${moveId}] Strike must engage sticky multi-frame contact plow`);
        attacker.rig.root.updateMatrixWorld(true);
        defender.rig.root.updateMatrixWorld(true);
        _box.setFromObject(defender.rig.joints.torso);
        attacker.rig.joints.handR.getWorldPosition(_ptA);
        const gapR = _box.distanceToPoint(_ptA);
        assert.ok(
          gapR <= 0.85,
          `[${attacker.spec.name} ${moveId}] 3D striking hand must touch defender torso on hitstop frame (gap=${gapR.toFixed(3)}u)`
        );
        break;
      }
    }
    assert.equal(hitObserved, true, `[${attacker.spec.name} ${moveId}] Melee strike must close 17.2u approach smoothly into true 3D touch`);
  }

  // 3. REAL-TIME `[F]` BULLDOZER TAKEDOWN CRUSH (`slam`) FINISHER AUDIT
  {
    const { tortoise, yeti } = make3DPair();
    tortoise.resetAt(0, 5.1 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, -5.1 * TITAN_SCALE, 0);
    const resolver = new CombatResolver({});
    resolver.grapple.startClinch(tortoise, yeti);
    const hp0 = yeti.hp;
    assert.equal(resolver.resolveClinchAction(tortoise, 'slam'), true);
    for (let i = 0; i < 95 && resolver.grappleFinisherActive; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
    }
    assert.equal(resolver.grappleFinisherActive, false, 'Bulldozer Takedown Crush must complete cleanly');
    assert.ok(yeti.hp < hp0 - 90, 'Bulldozer Takedown Crush must deal heavy slam damage');
    assert.equal(yeti.y, 0, 'Victim must land back at y = 0 after Bulldozer Takedown');
  }
}

// 4. ZERO-TELEPORT GRAPPLE <-> CUTSCENE <-> GAMEPLAY CONTINUITY & 180°-RULE CAMERA AUDIT
{
  const mockPixel = /** @type {any} */ ({
    W: 1280,
    H: 720,
    camDist: 195,
    viewHeight: 46,
    camera: new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 500),
    triggerFlash: () => {},
    triggerShockwave: () => {},
  });

  const cases = /** @type {Array<{label: string, key: 'execution'|'apex'|'landmark', atkYeti: boolean, ax:number, az:number, ayaw:number, vx:number, vz:number, vyaw:number, landmark: any}>} */ ([
    { label: 'Tortoise Landmark Hurl from Grapple', key: 'landmark', atkYeti: false, ax: 0, az: 5.5, ayaw: Math.PI, vx: 0, vz: -5.5, vyaw: 0, landmark: { x: 14 * TITAN_SCALE, z: -8 * TITAN_SCALE, w: 10, d: 10, h: 28, tier: 3, hp: 200, maxHp: 200, collapsed: false } },
    { label: 'Tortoise Execution (15.5u gap)', key: 'execution', atkYeti: false, ax: 0, az: 9.5, ayaw: Math.PI, vx: 1.5, vz: -6.0, vyaw: 1.2, landmark: null },
    { label: 'Yeti Skyscraper Suplex (14.5u gap)', key: 'execution', atkYeti: true, ax: -2, az: -8.5, ayaw: 0.2, vx: 0, vz: 6.0, vyaw: -2.5, landmark: null },
    { label: 'Tortoise Banquet Crater Press', key: 'apex', atkYeti: false, ax: 0, az: 5.55, ayaw: Math.PI, vx: 0, vz: -5.55, vyaw: 0, landmark: null },
    { label: 'Yeti Glacier Avalanche Beatdown', key: 'apex', atkYeti: true, ax: 0, az: -5.55, ayaw: 0, vx: 0, vz: 5.55, vyaw: Math.PI, landmark: null },
  ]);

  for (const c of cases) {
    const { tortoise, yeti } = make3DPair();
    const atk = c.atkYeti ? yeti : tortoise;
    const vic = c.atkYeti ? tortoise : yeti;
    atk.resetAt(c.ax * TITAN_SCALE, c.az * TITAN_SCALE, c.ayaw);
    vic.resetAt(c.vx * TITAN_SCALE, c.vz * TITAN_SCALE, c.vyaw);

    const cam = new IsometricKaijuCamera(mockPixel);
    cam.snapTo(atk, vic);
    const pm = new PowerMoveDirector({ camera: cam, pixel: mockPixel });

    let prevAx = atk.x, prevAy = atk.y || 0, prevAz = atk.z;
    let prevVx = vic.x, prevVy = vic.y || 0, prevVz = vic.z;
    let prevCamYaw = cam.yaw;
    let maxAtkJump = 0;
    let maxVicJump = 0;
    let maxCamFlip = 0;
    let maxHandPop = 0;
    const prevHandW = new THREE.Vector3();
    const curHandW = new THREE.Vector3();
    updateTitanAnimation(atk, 1 / 60, null, false);
    updateTitanAnimation(vic, 1 / 60, null, false);
    atk.rig.root.updateMatrixWorld(true);
    atk.rig.joints.handL.getWorldPosition(prevHandW);

    assert.equal(pm.start(atk, vic, c.key, c.landmark), true);
    // Frame-0 start() itself must cause 0.000u position jump!
    assert.equal(Math.hypot(atk.x - prevAx, (atk.y || 0) - prevAy, atk.z - prevAz), 0, `[${c.label}] start() must not teleport attacker`);
    assert.equal(Math.hypot(vic.x - prevVx, (vic.y || 0) - prevVy, vic.z - prevVz), 0, `[${c.label}] start() must not teleport victim`);

    for (let i = 0; i < 400 && pm.active; i++) {
      pm.update(1 / 60);
      updateTitanAnimation(atk, 1 / 60, null, false);
      updateTitanAnimation(vic, 1 / 60, null, false);
      enforce3DPairClearance(atk, vic);
      cam.update(atk, vic, true, 0, 1 / 60);
      atk.rig.root.updateMatrixWorld(true);
      atk.rig.joints.handL.getWorldPosition(curHandW);

      // Frame-by-frame 12-Sphere 1.00x Zero-Slack Ground-Floor & Inter-Titan Hull Anti-Clipping Verification!
      const spA = sample3DBodySpheres(atk);
      const spV = sample3DBodySpheres(vic);
      for (const s of [...spA, ...spV]) {
        assert.ok(s.y - s.r * 0.94 >= -0.14, `[${c.label} frame ${i}] Sphere '${s.tag}' clipped underground (y=${s.y.toFixed(2)}, r=${s.r.toFixed(2)})!`);
      }
      for (const sa of spA) {
        if (sa.isArm) continue;
        for (const sv of spV) {
          if (sv.isArm) continue;
          const d3 = Math.hypot(sv.x - sa.x, sv.y - sa.y, sv.z - sa.z);
          const minR = sa.r + sv.r;
          assert.ok(d3 >= minR - 0.16, `[${c.label} frame ${i}] 12-Sphere 1.00x mesh clip (${sa.tag} <-> ${sv.tag}: dist=${d3.toFixed(2)}u < ${minR.toFixed(2)}u)!`);
        }
      }

      const dA = Math.hypot(atk.x - prevAx, (atk.y || 0) - prevAy, atk.z - prevAz);
      const dV = Math.hypot(vic.x - prevVx, (vic.y || 0) - prevVy, vic.z - prevVz);
      const dHand = curHandW.distanceTo(prevHandW);
      let dCam = cam.yaw - prevCamYaw;
      while (dCam > Math.PI) dCam -= Math.PI * 2;
      while (dCam < -Math.PI) dCam += Math.PI * 2;
      if (dA > maxAtkJump) maxAtkJump = dA;
      if (dV > maxVicJump) maxVicJump = dV;
      if (dHand > maxHandPop) maxHandPop = dHand;
      if (Math.abs(dCam) > maxCamFlip) maxCamFlip = Math.abs(dCam);

      prevAx = atk.x; prevAy = atk.y || 0; prevAz = atk.z;
      prevVx = vic.x; prevVy = vic.y || 0; prevVz = vic.z;
      prevHandW.copy(curHandW);
      prevCamYaw = cam.yaw;
    }

    // Step 1 post-cutscene live gameplay animation frame to verify zero Quaternion-to-Euler arm pop on _finish()!
    updateTitanAnimation(atk, 1 / 60, null, false);
    atk.rig.root.updateMatrixWorld(true);
    atk.rig.joints.handL.getWorldPosition(curHandW);
    maxHandPop = Math.max(maxHandPop, curHandW.distanceTo(prevHandW));

    assert.equal(pm.active, false);
    assert.ok(maxAtkJump < 1.85 * TITAN_SCALE, `[${c.label}] maxAtkJump=${maxAtkJump.toFixed(2)}u`);
    assert.ok(maxVicJump < 1.95 * TITAN_SCALE, `[${c.label}] maxVicJump=${maxVicJump.toFixed(2)}u`);
    assert.ok(maxCamFlip < 0.08, `[${c.label}] maxCamFlip=${maxCamFlip.toFixed(3)} rad`);
    assert.ok(maxHandPop < 4.2 * TITAN_SCALE, `[${c.label}] maxHandPop=${maxHandPop.toFixed(2)}u`);
  }

  // 5. LIVE CITY BUILDING DEMOLITION & GRAPPLE -> LANDMARK SKELETAL CROUCH INHERITANCE (0.000u Post-Cutscene Building Pop!)
  {
    const mockFx = /** @type {any} */ ({
      burst: () => {},
      ring: () => {},
      dustPlume: () => {},
      clashHalo: () => {},
      spawnScar: () => {},
      setBeam: () => {},
      setClashSphere: () => {},
      setTelegraph: () => {},
    });
    const city = new CityArena(new THREE.Scene(), mockFx);
    const tier3 = city.buildings.find((b) => !b.destroyed && b.tier === 3) || city.buildings[0];
    const { tortoise, yeti } = make3DPair();
    // Stage clinch on the street 12.5u outside the intact Tier-3 skyscraper facade (within 14.5u throw range, outside clinch wall-crush!)
    const standOff = tier3.w * 0.5 + 8.8 * TITAN_SCALE;
    tortoise.resetAt(tier3.x - standOff - 10.2 * TITAN_SCALE, tier3.z, Math.PI * 0.5);
    yeti.resetAt(tier3.x - standOff, tier3.z, -Math.PI * 0.5);

    const cam = new IsometricKaijuCamera(mockPixel);
    cam.snapTo(tortoise, yeti);
    const pm = new PowerMoveDirector({ camera: cam, city, fx: mockFx, pixel: mockPixel });
    const resolver = new CombatResolver({
      camera: cam,
      city,
      fx: mockFx,
      pixel: mockPixel,
      onPowerMoveTrigger: (atk, vic, key, bld) => pm.start(atk, vic, key, bld),
    });

    resolver.grapple.startClinch(tortoise, yeti);
    for (let i = 0; i < 6; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
    }
    const prePelvisY = tortoise.rig.joints.pelvis.position.y;

    // Trigger Building Hurl directly from live clinch (`[RMB]` near intact building)!
    assert.equal(resolver.resolveClinchAction(tortoise, 'throw'), true);
    assert.equal(pm.active, true, 'Throw near intact Tier-3 skyscraper must seamlessly enter landmark Power Move');

    pm.update(1 / 60);
    updateTitanAnimation(tortoise, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    const frame1PelvisDelta = Math.abs(tortoise.rig.joints.pelvis.position.y - prePelvisY);
    assert.ok(frame1PelvisDelta < 0.16, `Grapple -> Cutscene transition must inherit live sumo crouch (pelvis delta=${frame1PelvisDelta.toFixed(3)}u)`);

    for (let i = 0; i < 400 && pm.active; i++) {
      pm.update(1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      cam.update(tortoise, yeti, true, 0, 1 / 60);
    }
    assert.equal(pm.active, false);

    // Record exact coordinates at cutscene _finish(), then run Frame 1 of live gameplay CombatResolver (`city.resolveBody`)!
    const endTx = tortoise.x, endTz = tortoise.z;
    const endYx = yeti.x, endYz = yeti.z;
    resolver.update(tortoise, yeti, 1 / 60);
    const popTort = Math.hypot(tortoise.x - endTx, tortoise.z - endTz);
    const popYeti = Math.hypot(yeti.x - endYx, yeti.z - endYz);
    assert.ok(popTort < 0.05, `Attacker popped ${popTort.toFixed(3)}u sideways out of building on Frame 1 after cutscene!`);
    assert.ok(popYeti < 0.05, `Victim popped ${popYeti.toFixed(3)}u sideways out of building on Frame 1 after cutscene!`);
  }

  // 6. STEPPING WHOLE-BODY TORTOISE TAIL SWEEP (NO HIP CROSSING!) & CENTRIFUGAL THROW 12-SPHERE ZERO-CLIP AUDIT
  {
    const { tortoise, yeti } = make3DPair();
    tortoise.resetAt(0, 5.6 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, -5.6 * TITAN_SCALE, 0);
    const tailResolver = new CombatResolver({});

    // A. Tortoise `heavy` Club-Tail Demolition Whip steps the whole root (`this.yaw`), arrests on hull hit, and NEVER crosses hind femurs (`|pelvis.rotation.y| <= 0.43`)!
    assert.equal(tortoise.startMove('heavy', Math.PI), true);
    let maxRootTurn = 0;
    let maxPelvisTwist = 0;
    let maxInternalTwist = 0;
    for (let i = 0; i < 165; i++) {
      const hs = tailResolver.update(tortoise, yeti, 1 / 60);
      if (!hs) {
        tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
        yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
      }
      updateTitanAnimation(tortoise, 1 / 60, null, hs);
      updateTitanAnimation(yeti, 1 / 60, null, hs);
      let dYaw = tortoise.yaw - Math.PI;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      maxRootTurn = Math.max(maxRootTurn, Math.abs(dYaw));
      const J = tortoise.rig.joints;
      maxPelvisTwist = Math.max(maxPelvisTwist, Math.abs(J.pelvis.rotation.y));
      maxInternalTwist = Math.max(maxInternalTwist, Math.abs((J.lowerSpine?.rotation.y || 0) + J.torso.rotation.y));
    }
    assert.equal(tortoise.moveHitConfirmed || yeti.hp < yeti.spec.maxHp, true);
    assert.ok(maxRootTurn > 0.55, `maxRootTurn=${maxRootTurn.toFixed(2)}`);
    assert.ok(maxPelvisTwist <= 0.43, `maxPelvisTwist=${maxPelvisTwist.toFixed(2)}`);
    assert.ok(maxInternalTwist <= 0.38, `maxInternalTwist=${maxInternalTwist.toFixed(2)}`);

    tortoise.resetAt(0, 5.15 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, -5.15 * TITAN_SCALE, 0);
    const resolver = new CombatResolver({});
    resolver.grapple.startClinch(tortoise, yeti);
    assert.equal(resolver.resolveClinchAction(tortoise, 'throw'), true);
    for (let i = 0; i < 100 && resolver.grappleFinisherActive; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      enforce3DPairClearance(tortoise, yeti);
      const spA = sample3DBodySpheres(tortoise);
      const spV = sample3DBodySpheres(yeti);
      for (const sa of spA) {
        if (sa.isArm) continue;
        for (const sv of spV) {
          if (sv.isArm) continue;
          const d3 = Math.hypot(sv.x - sa.x, sv.y - sa.y, sv.z - sa.z);
          assert.ok(d3 >= sa.r + sv.r - 0.16, `[Throw ${i}] ${sa.tag}<->${sv.tag} ${d3.toFixed(2)}u`);
        }
      }
    }
  }
}

// 7. 3D ENERGY BEAM MODEL COLLISION (ZERO PASS-THROUGH) & TORTOISE GRAPPLE MOUTH-ORIGIN
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const _dir = new THREE.Vector3();
  const sampleBeamEnd = (/** @type {number} */ slot) => {
    const b = fx.beams[slot];
    b.group.updateMatrixWorld(true);
    _dir.set(0, 0, 1).transformDirection(b.group.matrixWorld);
    return b.group.position.clone().addScaledVector(_dir, b.outer.scale.z + 0.28);
  };
  const assertFlushSurfaceHit = (/** @type {number} */ slot, /** @type {any} */ target, /** @type {string} */ label) => {
    const start = fx.beams[slot].group.position;
    const tip = sampleBeamEnd(slot);
    const spheres = sample3DBodySpheres(target);
    let minSurfaceGap = Infinity;
    for (let u = 0; u <= 20; u++) {
      _ptB.lerpVectors(start, tip, u / 20);
      for (const s of spheres) {
        const d = Math.hypot(_ptB.x - s.x, _ptB.y - s.y, _ptB.z - s.z) - s.r;
        assert.ok(d >= -0.05, `[${label}] Beam pierced inside '${s.tag}' 3D sphere (d=${d.toFixed(2)}u)!`);
        if (u === 20 && d < minSurfaceGap) minSurfaceGap = d;
      }
    }
    assert.ok(minSurfaceGap <= 0.5, `[${label}] Beam tip must touch outer 3D surface flush (gap=${minSurfaceGap.toFixed(2)}u)`);
    return tip;
  };

  // 7A. Live [E] Breath Beam stops flush on Yeti's front 3D model surface AND on Tortoise's rear 3-decker sandwich carapace!
  {
    const { tortoise, yeti } = make3DPair();
    scene.add(tortoise.rig.root, yeti.rig.root);
    const resolver = new CombatResolver({ fx });
    tortoise.resetAt(0, 16, Math.PI);
    yeti.resetAt(0, 0, 0);
    tortoise.boil = 100;
    assert.equal(tortoise.startMove('breath', Math.PI), true);
    for (let i = 0; i < 155 && tortoise.phase !== 'active'; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
    }
    for (let i = 0; i < 6; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      enforce3DPairClearance(tortoise, yeti);
      resolver.syncPostAnimBeams([tortoise, yeti]);
    }
    assert.equal(fx.beams[0].group.visible, true, 'Tortoise breath beam must be visible during active phase');
    tortoise.rig.muzzleAnchor.getWorldPosition(_ptA);
    assert.ok(fx.beams[0].group.position.distanceTo(_ptA) < 0.005, 'Breath beam must originate at exact 3D muzzleAnchor');
    const tipFront = assertFlushSurfaceHit(0, yeti, 'Live Breath Front');
    assert.ok(tipFront.z >= yeti.z + 2.8, `tipZ=${tipFront.z.toFixed(2)}`);

    // Rear carapace test: Yeti at Z=+22 fires -Z at Tortoise's rear 3-decker sandwich shell!
    resolver.reset();
    tortoise.resetAt(0, 0, Math.PI);
    yeti.resetAt(0, 22, Math.PI);
    yeti.boil = 100;
    assert.equal(yeti.startMove('breath', Math.PI), true);
    for (let i = 0; i < 155; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      enforce3DPairClearance(tortoise, yeti);
      resolver.syncPostAnimBeams([tortoise, yeti]);
      if (yeti.phase === 'active' && fx.beams[1].group.visible) break;
    }
    const tipShell = assertFlushSurfaceHit(1, tortoise, 'Live Breath Rear Shell');
    assert.ok(tipShell.z >= tortoise.z + 6.2, `tipZ=${tipShell.z.toFixed(2)}`);
    scene.remove(tortoise.rig.root, yeti.rig.root);
  }

  // 7B. Tortoise Grappling Mouth-Beams (`broiler_jaw_pry` & Clinch `[E]` `'breath'`) originate inside open jaws & stop flush on rival 3D surface!
  {
    const { tortoise, yeti } = make3DPair();
    scene.add(tortoise.rig.root, yeti.rig.root);
    tortoise.resetAt(0, 11.2 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, 0, 0);
    const pm = new PowerMoveDirector({ fx });
    updateTitanAnimation(tortoise, 1 / 60, null, false);
    updateTitanAnimation(yeti, 1 / 60, null, false);
    assert.equal(pm.start(tortoise, yeti, 'execution', null), true);
    for (let i = 0; i < 96; i++) {
      pm.update(1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      enforce3DPairClearance(tortoise, yeti);
      pm.syncBeams([tortoise, yeti]);
    }
    assert.equal(fx.beams[0].group.visible, true, 'broiler_jaw_pry mouth beam must be visible during pour');
    tortoise.rig.muzzleAnchor.getWorldPosition(_ptA);
    assert.ok(fx.beams[0].group.position.distanceTo(_ptA) < 0.005, 'broiler_jaw_pry beam must emerge directly from Tortoise 3D open mouth');
    assert.ok(tortoise.rig.joints.jaw.rotation.x > 0.9, 'Tortoise lower jaw must be wide open while pouring grapple beam');
    const tipPry = assertFlushSurfaceHit(0, yeti, 'Broiler Jaw-Pry');
    assert.ok(tipPry.z > yeti.z + 1.8, `tipZ=${tipPry.z.toFixed(2)}, yetiZ=${yeti.z.toFixed(2)}`);
    pm.reset();

    // Live Clinch Grapple + [E] (`breath`) Mouth-Beam Finisher
    const resolver = new CombatResolver({ fx });
    tortoise.resetAt(0, 5.15 * TITAN_SCALE, Math.PI);
    yeti.resetAt(0, -5.15 * TITAN_SCALE, 0);
    resolver.grapple.startClinch(tortoise, yeti);
    assert.equal(resolver.resolveClinchAction(tortoise, 'breath'), true);
    for (let i = 0; i < 28; i++) {
      resolver.update(tortoise, yeti, 1 / 60);
      updateTitanAnimation(tortoise, 1 / 60, null, false);
      updateTitanAnimation(yeti, 1 / 60, null, false);
      enforce3DPairClearance(tortoise, yeti);
      resolver.syncPostAnimBeams([tortoise, yeti]);
    }
    assert.equal(fx.beams[0].group.visible, true, 'Clinch [E] mouth-beam must be visible while grappling');
    tortoise.rig.muzzleAnchor.getWorldPosition(_ptA);
    assert.ok(fx.beams[0].group.position.distanceTo(_ptA) < 0.005, 'Clinch [E] beam must emerge directly from Tortoise 3D open mouth');
    assert.ok(tortoise.rig.joints.jaw.rotation.x > 0.9, 'Tortoise jaw must be wide open during Clinch mouth-beam');
    const tipClinch = assertFlushSurfaceHit(0, yeti, 'Clinch Mouth-Beam');
    const chestSph = sample3DBodySpheres(yeti)[3];
    const frontDot = (tipClinch.x - chestSph.x) * (_ptA.x - chestSph.x) + (tipClinch.z - chestSph.z) * (_ptA.z - chestSph.z);
    assert.ok(frontDot > 4.0, 'Clinch mouth-beam must terminate on the attacker-facing front surface of rival 3D chest');
    scene.remove(tortoise.rig.root, yeti.rig.root);
  }
}

await import('./roster-contact-audit.mjs');
console.log('3D Contact, Arm-IK, Beam Surface-Collision & Zero-Teleport Cutscene Continuity audit passed across all 4 Titans!');

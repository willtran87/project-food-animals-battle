// @ts-check
/**
 * How the titans and their companions carry themselves (`tests/carriage-audit.mjs`):
 *  1. walking: the head swings and bobs little more than the hips under it, and the chest turns against them without wringing;
 *  2. stopping: the trunk keeps going, rocks back a little, and comes upright, with no single-frame lurch;
 *  3. turning on the spot: head, then chest, then hips;
 *  4. resting: the weight moves from leg to leg while planted feet stay put;
 *  5. push-off: the heel peels while the ball of the foot is down, and toes never pass through the street;
 *  6. companions: planted feet lie flat and do not slide or sink, knees work, and no limb jumps between phases;
 *  7. companions struck from any side, standing or running: they rock away from the blow and recover, feet stay on the street, and
 *     nothing snaps.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TitanFighter } from '../src/combat/fighter.js';
import { MINION_MODEL_SCALE, MINION_SPECS, MinionFighter, buildMinionRigForTitan } from '../src/combat/minions.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { updateMinionFullAnimation } from '../src/titans/minion-anim.js';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';

const DT = 1 / 60;
const DEG = 180 / Math.PI;
const v = new THREE.Vector3();
const q = new THREE.Quaternion();
const e = new THREE.Euler(0, 0, 0, 'YXZ');
/** @param {number[]} a */
const span = (a) => Math.max(...a) - Math.min(...a);
/** @param {THREE.Object3D} o */
const heading = (o) => e.setFromQuaternion(o.getWorldQuaternion(q)).y * DEG;
/** @param {THREE.Object3D} o */
const height = (o) => v.setFromMatrixPosition(o.matrixWorld).y;

const TITANS = /** @type {const} */ ([
  ['sandwich_tortoise', buildSandwichTortoiseRig],
  ['yogurt_yeti', buildYogurtYetiRig],
  ['boba_basilisk', buildBobaBasiliskRig],
  ['melon_mint_mantis', buildMelonMintMantisRig],
]);

for (const [id, build] of TITANS) {
  const f = new TitanFighter(0, TITAN_SPECS[id], build());
  const J = /** @type {any} */ (f.rig.joints);
  const tick = (/** @type {number} */ walk, yaw = 0) => {
    f.update({ dt: DT, wishX: 0, wishZ: walk, targetYaw: yaw, charge: false });
    updateTitanAnimation(f, DT, null);
    f.rig.root.updateMatrixWorld(true);
  };
  const trunk = () => (J.pelvis.rotation.x + J.lowerSpine.rotation.x + J.torso.rotation.x) * DEG;

  f.resetAt(0, 0, 0);
  for (let i = 0; i < 180; i++) tick(1);
  /** @type {Record<string, number[]>} */
  const w = { hipY: [], headY: [], hipYaw: [], chestYaw: [], headYaw: [] };
  let heelUp = 0;
  let toeLow = Infinity;
  let toeSnap = 0;
  let toeWas = J.toeL.rotation.x;
  for (let i = 0; i < 240; i++) {
    tick(1);
    w.hipY.push(height(J.pelvis));
    w.headY.push(height(J.head));
    w.hipYaw.push(heading(J.pelvis));
    w.chestYaw.push(heading(J.torso));
    w.headYaw.push(heading(J.head));
    const heel = J.ankleL.localToWorld(v.set(0, -f.rig.ikSpec.footH, -1.42)).y;
    const ball = J.toeL.localToWorld(v.set(0, -0.3, 0)).y;
    if (ball < 0.3) heelUp = Math.max(heelUp, heel - ball);
    toeLow = Math.min(toeLow, ball, J.toeL.localToWorld(v.set(0, -0.3, 2)).y);
    toeSnap = Math.max(toeSnap, Math.abs(J.toeL.rotation.x - toeWas) * DEG);
    toeWas = J.toeL.rotation.x;
  }
  const bob = span(w.headY) / span(w.hipY);
  assert.ok(bob < 1.4, `${id}: head bobs ${bob.toFixed(2)}x as much as the hips in a walk`);
  assert.ok(span(w.headYaw) < 15, `${id}: head swings ${span(w.headYaw).toFixed(1)} deg in a straight walk`);
  assert.ok(span(w.chestYaw) < 46, `${id}: chest wrings ${span(w.chestYaw).toFixed(1)} deg per stride`);
  assert.ok(span(w.chestYaw) > 8, `${id}: chest no longer answers the stride`);

  assert.ok(heelUp > 1, `${id}: heel rises only ${heelUp.toFixed(2)} while the toes are down`);
  assert.ok(toeLow > -0.16, `${id}: toes sink ${toeLow.toFixed(2)} into the street`);
  assert.ok(toeSnap < 28, `${id}: toes snap ${toeSnap.toFixed(0)} deg in one frame`);

  const before = trunk();
  const lean = [before];
  for (let i = 0; i < 90; i++) {
    tick(0);
    lean.push(trunk());
  }
  const lurch = Math.max(...lean.slice(1).map((x, i) => Math.abs(x - lean[i])));
  assert.ok(lurch < 6.5, `${id}: trunk lurches ${lurch.toFixed(1)} deg in one frame of a stop`);
  assert.ok(lean[5] > before * 0.4, `${id}: trunk does not carry on past the stop (${before.toFixed(0)} -> ${lean[5].toFixed(0)} deg)`);
  assert.ok(Math.min(...lean) < lean[90] - 3, `${id}: trunk does not rock back before settling`);

  f.resetAt(0, 0, 0);
  for (let i = 0; i < 60; i++) tick(0);
  /** @type {Record<string, number>} */
  const at = {};
  for (let i = 0; i < 60; i++) {
    tick(0, 1.6);
    for (const [k, o] of Object.entries({ head: J.head, chest: J.torso, hips: J.pelvis })) if (!(k in at) && heading(o) > 45) at[k] = i;
  }
  assert.ok(at.head <= at.chest && at.chest <= at.hips, `${id}: turn order is not head, chest, hips (${JSON.stringify(at)})`);

  f.resetAt(0, 0, 0);
  for (let i = 0; i < 60; i++) tick(0);
  const side = [];
  const feet = f._gait.feet.map((/** @type {any} */ p) => [p.wx, p.wz]);
  for (let i = 0; i < 900; i++) {
    tick(0);
    side.push(J.pelvis.position.x);
  }
  assert.ok(span(side) > 0.8, `${id}: weight never shifts at rest (${span(side).toFixed(2)})`);
  f._gait.feet.forEach((/** @type {any} */ p, /** @type {number} */ i) => assert.ok(Math.hypot(p.wx - feet[i][0], p.wz - feet[i][1]) < 1e-6, `${id}: a planted foot moved while resting`));
}

for (const [id] of TITANS) {
  const rig = /** @type {any} */ (buildMinionRigForTitan(id));
  const spec = MINION_SPECS[id];
  const J = rig.joints;
  const m = /** @type {any} */ ({ rig, spec, index: 0, idleClock: 0, gaitPhase: 0, phase: 'idle', phaseTime: 0, phaseDur: 0, hp: spec.maxHp, flankSign: 1, x: 0, y: 0, z: 0, yaw: 0, flashTimer: 0, _herdShieldTimer: 0, owner: null });
  const step = (/** @type {number} */ speed) => {
    m.z += speed * DT;
    updateMinionFullAnimation(m, DT, speed, MINION_MODEL_SCALE);
    rig.root.updateMatrixWorld(true);
  };
  const legs = Object.keys(J).filter((k) => k.startsWith('leg'));
  const soles = legs.map((k) => solePoint(rig, J[k].userData.foot));
  for (const share of [0.45, 1]) {
    const speed = spec.walkSpeed * share;
    for (let i = 0; i < 90; i++) step(speed);
    /** @type {any[]} */
    const last = [];
    let slid = 0;
    let down = 0;
    let low = Infinity;
    let level = 0;
    const knee = [];
    for (let i = 0; i < 180; i++) {
      step(speed);
      legs.forEach((k, n) => {
        const p = J[k].userData.foot.localToWorld(soles[n].clone());
        low = Math.min(low, p.y);
        if (last[n] && p.y < 0.2 && last[n].y < 0.2) {
          slid += Math.abs(p.z - last[n].z);
          down++;
          J[k].userData.foot.getWorldQuaternion(q);
          if (v.set(0, 0, 1).applyQuaternion(q).y > -0.2 && v.y < 0.2) level++;
        }
        last[n] = p;
      });
      knee.push(J[legs[0]].userData.shin.rotation.x * DEG);
    }
    const slip = slid / Math.max(1, down) / (speed * DT);
    assert.ok(down > 120, `${spec.name}: feet hardly touch the ground`);
    assert.ok(level / down > 0.6, `${spec.name}: planted feet lie flat only ${((level / down) * 100).toFixed(0)}% of the time`);
    assert.ok(slip < 0.15, `${spec.name}: planted feet slide at ${(slip * 100).toFixed(0)}% of its speed`);
    assert.ok(low > -0.25, `${spec.name}: feet sink ${low.toFixed(2)} into the street`);
    assert.ok(span(knee) > 25, `${spec.name}: knees stay stiff (${span(knee).toFixed(0)} deg)`);
  }
  const tail0 = J.tail?.rotation.x ?? 0;
  for (let i = 0; i < 600; i++) step(spec.walkSpeed);
  assert.ok(Math.abs((J.tail?.rotation.x ?? 0) - tail0) < 0.2, `${spec.name}: tail drifts away while running`);

  const limbs = [...legs, 'armL', 'armR'].filter((k) => J[k]);
  for (let i = 0; i < 60; i++) step(0);
  let jump = 0;
  let sunk = Infinity;
  let where = '';
  let prev = limbs.map((k) => [J[k].rotation.x, J[k].rotation.y, J[k].rotation.z]);
  for (const [phase, dur] of /** @type {[string, number][]} */ ([['tell', 0.42], ['active', 0.3], ['recovery', 0.45], ['idle', 0.4]])) {
    m.phase = phase;
    m.phaseDur = phase === 'idle' ? 0 : dur;
    for (let t = 0; t < dur; t += DT) {
      m.phaseTime = t;
      step(0);
      legs.forEach((k, n) => (sunk = Math.min(sunk, J[k].userData.foot.localToWorld(soles[n].clone()).y)));
      const now = limbs.map((k) => [J[k].rotation.x, J[k].rotation.y, J[k].rotation.z]);
      now.forEach((r, i) =>
        r.forEach((x, c) => {
          const d = Math.abs(x - prev[i][c]) * DEG;
          if (d > jump) [jump, where] = [d, `${limbs[i]} in ${phase}`];
        })
      );
      prev = now;
    }
  }
  assert.ok(jump < 55, `${spec.name}: ${where} jumps ${jump.toFixed(0)} deg in one frame`);
  assert.ok(sunk > -0.6, `${spec.name}: a foot goes ${sunk.toFixed(2)} through the street in a strike`);

  const watched = [J.body, J.head, ...limbs.map((k) => J[k]), ...legs.map((k) => J[k].userData.shin)];
  for (const share of [0, 0.7]) {
    for (const from of [0, 0.25, 0.5, 0.75]) {
      const f = /** @type {any} */ (new MinionFighter(0, spec, rig));
      const speed = spec.walkSpeed * share;
      Object.assign(f, { hp: 1e5, _maxHp: 1e5, yaw: 0, x: 0, z: 0, vx: 0, vz: speed, phase: 'idle' });
      const tickHit = () => {
        f.vx *= 0.9;
        f.vz = f.vz * 0.9 + speed * 0.1;
        f.phaseTime += DT;
        if (f.phase === 'flinch' && f.phaseTime >= f.phaseDur) f.phase = 'idle';
        f.updateAnimation(DT, Math.hypot(f.vx, f.vz));
        rig.root.updateMatrixWorld(true);
      };
      for (let i = 0; i < 90; i++) tickHit();
      const kx = Math.sin(from * Math.PI * 2);
      const kz = Math.cos(from * Math.PI * 2);
      const tilt = () => v.set(0, 1, 0).applyQuaternion(J.body.getWorldQuaternion(q)).x * kx + v.z * kz;
      const upright = tilt();
      f.receiveHit({ damage: 90, knockX: kx * 20, knockZ: kz * 20 });
      assert.equal(f.phase, 'flinch', `${spec.name}: a hit no longer staggers`);
      const label = `${spec.name}, struck toward ${from * 360} deg${share ? ' at a run' : ''}`;
      let was = watched.map((o) => o.quaternion.clone());
      let away = 0;
      for (let i = 0; i < 60; i++) {
        tickHit();
        watched.forEach((o, n) => {
          const turn = o.quaternion.angleTo(was[n]) * DEG;
          assert.ok(turn < 32, `${label}: ${o.name || `joint ${n}`} snaps ${turn.toFixed(0)} deg in frame ${i}`);
        });
        was = watched.map((o) => o.quaternion.clone());
        if (i < 10) away = Math.max(away, Math.asin(tilt() - upright) * DEG);
        const heights = legs.map((k, n) => J[k].userData.foot.localToWorld(soles[n].clone()).y);
        assert.ok(Math.min(...heights) > -0.25, `${label}: a foot sinks ${Math.min(...heights).toFixed(2)}`);
        // The near side is unweighted for a moment; the legs it is thrown onto stay down
        assert.ok(share || i > 15 || (Math.min(...heights) < 0.35 && Math.max(...heights) < 1.3), `${label}: feet leave the street (${heights.map((y) => y.toFixed(2))})`);
      }
      assert.ok(away > 7, `${label}: leans only ${away.toFixed(1)} deg away from the blow`);
      assert.ok(share || Math.abs(tilt() - upright) < 0.05, `${label}: has not recovered after a second`);
    }
  }
}

/** Centre of the lowest slice of the hide that a foot carries, in that foot's own space. @param {any} rig @param {THREE.Object3D} foot */
function solePoint(rig, foot) {
  const { skeleton, geometry } = rig.skin;
  const bone = skeleton.bones.indexOf(foot);
  assert.ok(bone >= 0, `${rig.kind}: hide is not bound to a foot`);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  /** @type {THREE.Vector3[]} */
  const pts = [];
  for (let i = 0; i < position.count; i++) {
    for (let k = 0; k < 4; k++) {
      if (skinIndex.getComponent(i, k) === bone && skinWeight.getComponent(i, k) > 0.95) pts.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(skeleton.boneInverses[bone]));
    }
  }
  assert.ok(pts.length > 20, `${rig.kind}: only ${pts.length} hide vertices belong to a foot`);
  const low = pts.reduce((y, p) => Math.min(y, p.y), Infinity);
  const near = pts.filter((p) => p.y < low + 0.3);
  return near.reduce((sum, p) => sum.add(p), new THREE.Vector3()).multiplyScalar(1 / near.length).setY(low);
}

console.log('Carriage audit passed: steady heads, weighted stops, chest-led turns, resting weight shifts, heel-to-toe steps, planted companion feet and companions that rock with a blow.');

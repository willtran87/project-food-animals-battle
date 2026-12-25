// @ts-check
/**
 * Arm actuation audit: motion must travel down the arm (shoulder, elbow, wrist, fingers), every joint must take part, nothing
 * may pop between walking, attacking and resting, and the hand must keep the same jointed fingers the grips curl.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';

const DT = 1 / 60;
const DEG = 180 / Math.PI;
/** @type {Array<[keyof typeof TITAN_SPECS, () => any]>} */
const TITANS = [
  ['sandwich_tortoise', buildSandwichTortoiseRig],
  ['yogurt_yeti', buildYogurtYetiRig],
  ['boba_basilisk', buildBobaBasiliskRig],
  ['melon_mint_mantis', buildMelonMintMantisRig],
];

/** Sine part of `y` at `w` rad/s: [amplitude, phase]. @param {number[]} y @param {number} w */
function wave(y, w) {
  const mean = y.reduce((a, b) => a + b, 0) / y.length;
  let c = 0;
  let s = 0;
  y.forEach((v, i) => {
    c += (v - mean) * Math.cos(w * i * DT);
    s += (v - mean) * Math.sin(w * i * DT);
  });
  return [(2 * Math.hypot(c, s)) / y.length, Math.atan2(s, c)];
}

for (const [id, build] of TITANS) {
  const f = new TitanFighter(0, TITAN_SPECS[id], build());
  const J = f.rig.joints;
  const drive = (/** @type {boolean} */ walk) => {
    f.update({ dt: DT, wishX: 0, wishZ: walk ? 1 : 0, targetYaw: 0, charge: false });
    updateTitanAnimation(f, DT, null);
  };

  for (const k of ['L', 'R']) {
    const claw = J[`claw${k}`];
    assert.ok(claw.userData.fingers?.length >= 3, `[${id}] hand ${k} has no jointed fingers`);
    for (const { knuckle, tip } of claw.userData.fingers) assert.ok(knuckle.isBone && tip.parent === knuckle, `[${id}] finger chain broken`);
    let skins = 0;
    claw.traverse((/** @type {any} */ o) => {
      if (!o.isSkinnedMesh) return;
      skins++;
      const w = o.geometry.attributes.skinWeight;
      for (let i = 0; i < w.count; i++) assert.ok(Math.abs(w.getX(i) + w.getY(i) - 1) < 1e-4, `[${id}] finger weights do not sum to 1`);
    });
    assert.equal(skins, 1, `[${id}] fingers of one hand must share one mesh`);
  }

  // A steady walk
  f.resetAt(0, 0, 0);
  /** @type {Record<string, number[]>} */
  const log = { shoulder: [], elbow: [], wrist: [], twist: [], finger: [], slide: [] };
  const rest = J.armL.position.clone();
  for (let i = 0; i < 540; i++) {
    drive(true);
    if (i < 120) continue;
    log.shoulder.push(J.armL.rotation.x);
    log.elbow.push(J.forearmL.rotation.x);
    log.wrist.push(J.handL.rotation.x);
    log.twist.push(J.forearmL.rotation.y + J.handL.rotation.y);
    log.finger.push(J.clawL.userData.fingers[1].tip.rotation.x);
    log.slide.push(J.armL.position.distanceTo(rest));
  }
  let w = 0;
  for (let hz = 0.6; hz < 3; hz += 0.02) if (!w || wave(log.shoulder, hz * 2 * Math.PI)[0] > wave(log.shoulder, w)[0]) w = hz * 2 * Math.PI;
  const at = (/** @type {string} */ k) => {
    const [amp, phase] = wave(log[k], w);
    const turn = 2 * Math.PI;
    return { amp: amp * DEG, late: ((((phase - wave(log.shoulder, w)[1]) % turn) + turn) % turn) / w };
  };
  const [elbow, wrist, twist, finger] = ['elbow', 'wrist', 'twist', 'finger'].map(at);
  assert.ok(at('shoulder').amp > 10 && elbow.amp > 12 && wrist.amp > 10, `[${id}] arm swing too small: ${JSON.stringify({ elbow, wrist })}`);
  assert.ok(twist.amp > 5 && finger.amp > 4, `[${id}] forearm twist ${twist.amp.toFixed(1)}deg, fingers ${finger.amp.toFixed(1)}deg`);
  assert.ok(Math.max(...log.slide) > 0.12, `[${id}] shoulder never slides on the ribs`);
  assert.ok(elbow.late > 0.05 && wrist.late > elbow.late + 0.05, `[${id}] arm arrives all at once: elbow ${elbow.late.toFixed(3)}s, wrist ${wrist.late.toFixed(3)}s`);

  // Walk, strike, recover, rest: no joint may snap, wind-ups must keep coiling and blows must follow through
  f.resetAt(0, 0, 0);
  const q = new THREE.Quaternion();
  const prev = new Map();
  let worst = 0;
  /** @type {number[]} */
  const coil = [];
  let settling = 0;
  let elbowWas = 0;
  const parts = ['armL', 'armR', 'forearmL', 'forearmR', 'handL', 'handR'].map((k) => J[k]);
  for (let i = 0; i < 620; i++) {
    if (i === 180 || i === 330) {
      f.boil = 100;
      f.stamina = 100;
      assert.ok(f.startMove(i === 180 ? 'light' : 'heavy', 0), `[${id}] attack did not start`);
    }
    drive(i < 180);
    const swinging = f.phase === 'active' || f.phase === 'commit' || f.phase === 'tell';
    for (const p of parts) {
      const last = prev.get(p) ?? p.quaternion.clone();
      const step = 2 * Math.acos(Math.min(1, Math.abs(q.copy(p.quaternion).dot(last))));
      if (!swinging && i > 20) worst = Math.max(worst, step);
      prev.set(p, last.copy(p.quaternion));
    }
    const elbowNow = J.forearmR.rotation.x * DEG;
    if (i < 330 && f.phase === 'commit') coil.push(elbowNow);
    if (i < 330 && f.phase === 'recovery' && Math.abs(elbowNow - elbowWas) > 0.3) settling++;
    elbowWas = elbowNow;
  }
  assert.ok(worst < 0.3, `[${id}] arm joint snapped ${(worst * DEG).toFixed(1)}deg in one frame outside a strike`);
  assert.ok(Math.max(...coil) - Math.min(...coil) > 3, `[${id}] striking elbow frozen before the blow`);
  assert.ok(settling >= 10, `[${id}] striking elbow stops dead after ${settling} frames of recovery`);
  console.log(
    `[OK] ${id}: elbow ±${elbow.amp.toFixed(0)}deg +${(elbow.late * 1000).toFixed(0)}ms, wrist ±${wrist.amp.toFixed(0)}deg +${(wrist.late * 1000).toFixed(0)}ms, ` +
      `twist ±${twist.amp.toFixed(0)}deg, fingers ±${finger.amp.toFixed(0)}deg, settles ${settling} frames, largest step ${(worst * DEG).toFixed(1)}deg`
  );
}
console.log('[OK] arm actuation audit: 4 titans');

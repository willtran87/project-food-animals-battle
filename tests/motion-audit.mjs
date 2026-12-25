// @ts-check
/**
 * Motion quality audit (`tests/motion-audit.mjs`):
 *  1. All 16 Power Moves: no single-frame teleport for either Titan, tempo-warped clock never skips the climax,
 *     impact hold is real, the scene ends, and damage lands exactly once.
 *  2. Slams and throws arrive at speed (an eased-out landing reads as weightless).
 *  3. Every numbered hit beat fires once, in order.
 *  4. Free travel uses long strides at a titan-scale cadence, with left and right evenly spaced.
 *  5. The Hydra's finisher is fought with the arms too: each claw folds back, then lands with its own head.
 */
import assert from 'node:assert/strict';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { TITAN_SCALE as S } from '../src/titans/defeat.js';
import { enforce3DPairClearance, sample3DBodySpheres } from '../src/titans/volumes.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { CLIMAX_P, flurry, hangSlam, powerMoveTempo, strikeTrack } from '../src/combat/powermove-timing.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';

const DT = 1 / 60;
/** @type {Record<string, () => any>} */
const RIGS = {
  sandwich_tortoise: buildSandwichTortoiseRig,
  yogurt_yeti: buildYogurtYetiRig,
  boba_basilisk: buildBobaBasiliskRig,
  melon_mint_mantis: buildMelonMintMantisRig,
};

// Tempo curves keep each scene at its authored length before impact holds are added
for (const id of ['default', 'skyscraper_suplex', 'banquet_crater_press', 'twin_scythe_skyscraper_bisection']) {
  let time = 0;
  for (let i = 0; i < 4000; i++) time += 1 / 4000 / powerMoveTempo(id, (i + 0.5) / 4000);
  assert.ok(Math.abs(time - 1) < 0.01, `[${id}] tempo curve changes scene length (${time.toFixed(3)}x)`);
}
assert.ok(hangSlam(1) - hangSlam(0.98) > 0.03, 'hangSlam must arrive at speed');
for (let i = 1; i <= 600; i++) {
  const step = Math.abs(flurry(i / 600, 3).swing - flurry((i - 1) / 600, 3).swing);
  assert.ok(step < 0.08, `flurry swing jumped ${step.toFixed(3)} at ${i}`);
  const track = Math.abs(strikeTrack(i / 600, 3, 1) - strikeTrack((i - 1) / 600, 3, 1));
  assert.ok(track < 0.06, `strikeTrack jumped ${track.toFixed(3)} at ${i}`);
}

/** Least speed (units / frame) the moving body must carry into contact. @type {Record<string, number>} */
const IMPACT_SPEED = { skyscraper_suplex: 1.8, mint_wing_izuna_piledriver: 1.3, triple_straw_siphon: 0.8, landmark: 0.8 };

for (const id of Object.keys(RIGS)) {
  for (const key of ['execution', 'apex', 'landmark', 'beam_win']) {
    const spec = TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (id)];
    const vicId = id === 'yogurt_yeti' ? 'sandwich_tortoise' : 'yogurt_yeti';
    const atk = new TitanFighter(0, spec, RIGS[id]());
    const vic = new TitanFighter(1, TITAN_SPECS[vicId], RIGS[vicId]());
    const gap = key === 'beam_win' ? 14 : 6.2;
    atk.resetAt(0, gap * S, Math.PI);
    vic.resetAt(0, -gap * S, 0);
    updateTitanAnimation(atk, DT, null);
    updateTitanAnimation(vic, DT, null);
    const hp0 = vic.hp;
    const pm = new PowerMoveDirector({});
    const landmark = key === 'landmark' ? /** @type {any} */ ({ x: 26 * S, z: 4, w: 10, d: 10, h: 40, kind: 'concrete' }) : null;
    assert.equal(pm.start(atk, vic, /** @type {any} */ (key), landmark), true);
    const pmSpec = spec.powerMoves[key];
    const label = `${id} ${pmSpec.id}`;

    /** @type {number[]} */
    const speed = [];
    let climaxFrame = -1;
    let heldFrames = 0;
    let lastBeat = -1;
    let frames = 0;
    for (; frames < 400 && pm.active; frames++) {
      const a0 = [atk.x, atk.y || 0, atk.z];
      const v0 = [vic.x, vic.y || 0, vic.z];
      pm.update(DT);
      assert.ok(pm._beatBlowIdx >= lastBeat || !pm.active, `[${label}] hit beats ran out of order`);
      lastBeat = pm._beatBlowIdx;
      if (climaxFrame < 0 && pm.climaxApplied) {
        climaxFrame = frames;
        assert.ok(Math.abs(pm.clock / pmSpec.duration - CLIMAX_P) < 1e-6, `[${label}] climax pose was skipped`);
      } else if (climaxFrame >= 0 && pm._hold > 0 && frames < climaxFrame + 14) heldFrames++;
      updateTitanAnimation(atk, DT, null);
      updateTitanAnimation(vic, DT, null);
      enforce3DPairClearance(atk, vic);
      const dA = Math.hypot(atk.x - a0[0], (atk.y || 0) - a0[1], atk.z - a0[2]);
      const dV = Math.hypot(vic.x - v0[0], (vic.y || 0) - v0[1], vic.z - v0[2]);
      assert.ok(dA < 1.85 * S, `[${label}] attacker jumped ${dA.toFixed(2)}u at frame ${frames}`);
      assert.ok(dV < 1.95 * S, `[${label}] victim jumped ${dV.toFixed(2)}u at frame ${frames}`);
      speed.push(dV);
    }
    assert.equal(pm.active, false, `[${label}] never finished`);
    assert.ok(heldFrames >= 4, `[${label}] impact hold lasted only ${heldFrames} frames`);
    assert.equal(vic.hp, hp0 - pmSpec.damage, `[${label}] damage must land exactly once`);
    const need = IMPACT_SPEED[pmSpec.id] ?? IMPACT_SPEED[key];
    if (need) {
      const into = speed.slice(climaxFrame - 5, climaxFrame).reduce((a, b) => a + b, 0) / 5;
      assert.ok(into >= need, `[${label}] victim reached impact at ${into.toFixed(2)}u/frame, needs ${need}`);
    }
  }

  // Cadence and rhythm across a steady walk
  const f = new TitanFighter(0, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (id)], RIGS[id]());
  f.resetAt(0, 0, 0);
  /** @type {number[]} */
  const steps = [];
  for (let i = 0; i < 360; i++) {
    f.update({ dt: DT, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
    updateTitanAnimation(f, DT, () => {
      if (i >= 120) steps.push(i);
    });
  }
  const cadence = steps.length / 4;
  assert.ok(cadence >= 1.6 && cadence <= 4.2, `[${id}] walks at ${cadence.toFixed(1)} steps/s`);
  const gaps = steps.slice(1).map((v, i) => v - steps[i]);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 4, `[${id}] walks with a limp (step gaps ${gaps.join(',')})`);
}

/**
 * Moves that carry a rival: both hands stay on the body from the lift until the throw, whoever is being thrown, and
 * the collision solver never has to shove the pair apart. `bend` is the least middle elbow angle for arms that hold a
 * rival close rather than at full stretch.
 * @type {Array<{ atk: string, key: 'execution' | 'landmark', from: number, to: number, high: boolean, lift: number, bend?: number }>}
 */
const CARRIES = [
  { atk: 'yogurt_yeti', key: 'execution', from: 0.27, to: 0.55, high: false, lift: 34 },
  { atk: 'melon_mint_mantis', key: 'execution', from: 0.25, to: 0.63, high: false, lift: 40 },
  { atk: 'boba_basilisk', key: 'execution', from: 0.17, to: 0.63, high: false, lift: 27, bend: 50 },
  { atk: 'sandwich_tortoise', key: 'execution', from: 0.2, to: 0.54, high: true, lift: 0, bend: 50 },
  ...Object.keys(RIGS).map((atk) => ({ atk, key: /** @type {const} */ ('landmark'), from: 0.2, to: 0.5, high: true, lift: 26, bend: 38 })),
];
for (const c of CARRIES) {
  for (const vicId of Object.keys(RIGS)) {
    if (vicId === c.atk) continue;
    const atk = new TitanFighter(0, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (c.atk)], RIGS[c.atk]());
    const vic = new TitanFighter(1, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (vicId)], RIGS[vicId]());
    atk.resetAt(0, 6.2 * S, Math.PI);
    vic.resetAt(0, -6.2 * S, 0);
    updateTitanAnimation(atk, DT, null);
    updateTitanAnimation(vic, DT, null);
    const pm = new PowerMoveDirector({});
    // Straight behind the rival, off to one side, and behind the thrower; some of them right on top of the pair
    const spotIdx = Object.keys(RIGS).indexOf(vicId);
    const aim = Math.PI + [0, 0.8, -1.6, 3][spotIdx];
    const off = [15, 26, 12, 20][spotIdx] * S;
    const landmark = c.key === 'landmark' ? /** @type {any} */ ({ x: off * Math.sin(aim), z: 6.2 * S + off * Math.cos(aim), w: 10, d: 10, h: 40, kind: 'concrete' }) : null;
    assert.equal(pm.start(atk, vic, c.key, landmark), true);
    let turned = 0;
    let facing = Math.PI;
    let flex = 0;
    const tag = `[${pm.spec?.id} on ${vicId}]`;
    const J = atk.rig.joints;
    const A = vic.rig.anchors;
    const sides = c.high ? [A.collarL || A.shoulderL, A.collarR || A.shoulderR] : [A.ribL, A.ribR];
    const hand = J.handL.position.clone();
    const spot = hand.clone();
    const last = { L: hand.clone(), R: hand.clone() };
    /** @type {{ L: number[], R: number[] }} */
    const bends = { L: [], R: [] };
    let topY = 0;
    for (let i = 0; i < 400 && pm.active; i++) {
      pm.update(DT);
      if (!pm.spec) break;
      updateTitanAnimation(atk, DT, null);
      updateTitanAnimation(vic, DT, null);
      const shove = enforce3DPairClearance(atk, vic);
      atk.rig.root.updateMatrixWorld(true);
      vic.rig.root.updateMatrixWorld(true);
      const p = pm.clock / pm.spec.duration;
      const at = `at p=${p.toFixed(2)}`;
      if (p < c.to) {
        const now = Math.atan2(vic.x - atk.x, vic.z - atk.z);
        turned += Math.atan2(Math.sin(now - facing), Math.cos(now - facing));
        facing = now;
      }
      if (p > c.from) assert.ok(shove < 2.5, `${tag} bodies overlap by ${shove.toFixed(2)}u ${at}`);
      for (const k of /** @type {const} */ (['L', 'R'])) {
        J[`hand${k}`].getWorldPosition(hand);
        const near = sides.map((side) => side.getWorldPosition(spot.clone()));
        let gap = Math.min(...near.map((at0) => hand.distanceTo(at0)));
        // While a rival is turned over in the grip the hands walk across its belly, between the two ribs
        if (Math.abs(vic.rig.joints.pelvis.rotation.z) > 0.3) {
          spot.addVectors(near[0], near[1]).multiplyScalar(0.5);
          gap = Math.min(gap, hand.distanceTo(spot) - near[0].distanceTo(near[1]) * 0.5);
        }
        if (p > c.from && p < c.to) assert.ok(gap < 2.4, `${tag} hand${k} is ${gap.toFixed(2)}u off the body ${at}`);
        const step = hand.distanceTo(last[k]);
        if (i > 0) assert.ok(step < 4.2 * S, `${tag} hand${k} jumped ${step.toFixed(2)}u ${at}`);
        last[k].copy(hand);
        if (p < c.to) topY = Math.max(topY, near[0].y);
        if (c.bend && p > c.from && (p < c.to || p > 0.7)) {
          const elbow = J[`forearm${k}`].getWorldPosition(near[0]);
          const upper = J[`arm${k}`].getWorldPosition(near[1]).sub(elbow).negate();
          const bend = upper.angleTo(hand.clone().sub(elbow)) * (180 / Math.PI);
          if (p < c.to) bends[k].push(bend);
          else flex = Math.max(flex, bend);
        }
      }
    }
    for (const k of /** @type {const} */ (['L', 'R'])) {
      if (!c.bend) break;
      const sorted = bends[k].sort((a, b) => a - b);
      const middle = sorted[sorted.length >> 1];
      assert.ok(middle > c.bend, `${tag} arm${k} holds the rival almost straight (elbow ${middle.toFixed(0)} degrees)`);
      assert.ok(sorted[sorted.length - 1] - sorted[0] > (landmark ? 22 : 40), `${tag} arm${k} never works while it holds the rival`);
    }
    if (landmark) {
      assert.ok(Math.abs(turned) > 1.7, `${tag} spun only ${(Math.abs(turned) * (180 / Math.PI)).toFixed(0)} degrees before the throw`);
      assert.ok(flex > 60, `${tag} arms stay stiff after the throw (elbow ${flex.toFixed(0)} degrees)`);
    }
    assert.ok(topY > c.lift, `${tag} rival was only lifted ${topY.toFixed(1)}u`);
  }
}

// Free blows. The Hydra's finisher: left claw, right claw, both, then both again on the smash. The Tortoise's Jaw-Pry: a
// two-handed shove behind the headbutt. Every blow starts from a folded elbow and ends on the rival, whoever that is.
for (const [atkId, key, vicId] of Object.keys(RIGS).flatMap((id) => [['boba_basilisk', 'apex', id], ['sandwich_tortoise', 'execution', id]])) {
  const atk = new TitanFighter(0, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (atkId)], RIGS[atkId]());
  const vic = new TitanFighter(1, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (vicId)], RIGS[vicId]());
  atk.resetAt(0, 6.2 * S, Math.PI);
  vic.resetAt(0, -6.2 * S, 0);
  updateTitanAnimation(atk, DT, null);
  updateTitanAnimation(vic, DT, null);
  const pm = new PowerMoveDirector({});
  assert.equal(pm.start(atk, vic, /** @type {any} */ (key), null), true);
  const J = atk.rig.joints;
  const shoulder = J.handL.position.clone();
  const elbow = shoulder.clone();
  const hand = shoulder.clone();
  const last = { L: shoulder.clone(), R: shoulder.clone() };
  /** Deepest fold of each elbow since that claw last landed, in degrees */
  const fold = { L: 0, R: 0 };
  const smash = { due: () => pm.climaxApplied, claws: /** @type {Array<'L' | 'R'>} */ (['L', 'R']), off: 3.7 };
  /** @type {Array<{ due: () => boolean, claws: Array<'L' | 'R'>, off: number }>} */
  const blows = key === 'execution' ? [smash] : [
    { due: () => pm._beatBlowIdx >= 1, claws: ['L'], off: 2.7 },
    { due: () => pm._beatBlowIdx >= 2, claws: ['R'], off: 2.7 },
    { due: () => pm._beatBlowIdx >= 3, claws: ['L', 'R'], off: 2.7 },
    smash,
  ];
  let landed = 0;
  for (let i = 0; i < 400 && pm.active; i++) {
    pm.update(DT);
    if (!pm.spec) break;
    updateTitanAnimation(atk, DT, null);
    updateTitanAnimation(vic, DT, null);
    enforce3DPairClearance(atk, vic);
    atk.rig.root.updateMatrixWorld(true);
    vic.rig.root.updateMatrixWorld(true);
    const blow = blows[landed]?.due() ? blows[landed++] : null;
    for (const k of /** @type {const} */ (['L', 'R'])) {
      J[`arm${k}`].getWorldPosition(shoulder);
      J[`forearm${k}`].getWorldPosition(elbow);
      J[`hand${k}`].getWorldPosition(hand);
      const bend = elbow.clone().sub(shoulder).angleTo(hand.clone().sub(elbow)) * (180 / Math.PI);
      const tag = `[${atkId} ${key} on ${vicId}] claw ${k}`;
      if (blow?.claws.includes(k)) {
        const off = Math.min(...sample3DBodySpheres(vic).slice(0, 10).map((s) => Math.hypot(s.x - hand.x, s.y - hand.y, s.z - hand.z) - s.r));
        assert.ok(fold[k] > 100, `${tag} struck blow ${landed} from an elbow bent only ${fold[k].toFixed(0)} degrees`);
        assert.ok(bend < 60, `${tag} was still bent ${bend.toFixed(0)} degrees when blow ${landed} landed`);
        assert.ok(off < blow.off, `${tag} was ${off.toFixed(2)}u short on blow ${landed}`);
        fold[k] = 0;
      }
      fold[k] = Math.max(fold[k], bend);
      const local = J.torso.worldToLocal(hand);
      if (i > 0) assert.ok(local.distanceTo(last[k]) < 2.2, `${tag} jumped ${local.distanceTo(last[k]).toFixed(2)}u at frame ${i}`);
      last[k].copy(local);
    }
  }
  assert.equal(landed, blows.length, `[${atkId} ${key} on ${vicId}] only ${landed} blows landed`);
}

// Beam overpower: the winner rears back on folded elbows and drives forward three times, then poses; the rival's shield is torn open.
for (const atkId of Object.keys(RIGS)) {
  const vicId = atkId === 'yogurt_yeti' ? 'sandwich_tortoise' : 'yogurt_yeti';
  const atk = new TitanFighter(0, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (atkId)], RIGS[atkId]());
  const vic = new TitanFighter(1, TITAN_SPECS[/** @type {keyof typeof TITAN_SPECS} */ (vicId)], RIGS[vicId]());
  atk.resetAt(0, 14 * S, Math.PI);
  vic.resetAt(0, -14 * S, 0);
  updateTitanAnimation(atk, DT, null);
  updateTitanAnimation(vic, DT, null);
  const pm = new PowerMoveDirector({});
  assert.equal(pm.start(atk, vic, 'beam_win', null), true);
  const tag = `[${pm.spec?.id}]`;
  const a = atk.rig.joints.handL.position.clone();
  const b = a.clone();
  const c = a.clone();
  /** @param {any} f @param {'L' | 'R'} k */
  const elbow = (f, k) => {
    const J = f.rig.joints;
    J[`arm${k}`].getWorldPosition(a);
    J[`forearm${k}`].getWorldPosition(b);
    J[`hand${k}`].getWorldPosition(c);
    return b.clone().sub(a).angleTo(c.sub(b)) * (180 / Math.PI);
  };
  let heaves = 0;
  let loaded = false;
  let rock = 0;
  let shield = 0;
  let opened = 180;
  for (let i = 0; i < 400 && pm.active; i++) {
    pm.update(DT);
    if (!pm.spec) break;
    updateTitanAnimation(atk, DT, null);
    updateTitanAnimation(vic, DT, null);
    atk.rig.root.updateMatrixWorld(true);
    vic.rig.root.updateMatrixWorld(true);
    const p = pm.clock / pm.spec.duration;
    const bend = [elbow(atk, 'L'), elbow(atk, 'R')];
    const lean = atk.rig.joints.torso.rotation.x;
    if (p < CLIMAX_P) {
      if (Math.min(...bend) > 85) {
        loaded = true;
        rock = lean;
      } else if (loaded && Math.min(...bend) < 62 && lean > rock + 0.15) {
        loaded = false;
        heaves++;
      }
      if (p > 0.1 && p < 0.2) shield = Math.max(shield, Math.min(elbow(vic, 'L'), elbow(vic, 'R')));
    } else opened = Math.min(opened, Math.max(elbow(vic, 'L'), elbow(vic, 'R')));
  }
  assert.equal(heaves, 3, `${tag} drove only ${heaves} heaves with its arms and chest`);
  assert.ok(shield > 60, `${tag} rival never raised a shield (elbow ${shield.toFixed(0)} degrees)`);
  assert.ok(opened < 40, `${tag} rival's arms were not blown open (elbow ${opened.toFixed(0)} degrees)`);
}

console.log('Motion audit passed: 16 Power Moves free of teleports, impacts held and landing at speed; long even strides on all 4 Titans.');

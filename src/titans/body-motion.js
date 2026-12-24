// @ts-check
/**
 * Whole-body carriage (`src/titans/body-motion.js`) for neutral stance, walk and sprint. Runs on the blended pose targets, so
 * species silhouettes stay as authored; this only settles how the trunk carries them:
 *  - the head holds its gaze while hips and chest work underneath it;
 *  - the chest leads the hips into a turn and swings less than a full half-turn per stride;
 *  - the back straightens as a footfall drops the hips, and the trunk carries on past a stop before rocking upright;
 *  - at rest the weight settles on one leg, holds, then rolls over to the other.
 */
import { clamp, damp, smooth } from '../core/util.js';

/**
 * `twist` share of the stride's chest swing removed, `gaze` how firmly the head is held, `hips` share of the hip swing removed (a one-piece shell has
 * little of it to give), `rest` size of the idle weight shift,
 * `lead` how far the chest gets ahead of the hips in a turn.
 * @type {Record<string, { twist: number, hips: number, gaze: number, rest: number, lead: number }>}
 */
const CARRIAGE = {
  sandwich_tortoise: { twist: 0.8, hips: 0.4, gaze: 0.82, rest: 0.9, lead: 1 },
  yogurt_yeti: { twist: 0.85, hips: 0, gaze: 0.8, rest: 1.15, lead: 1 },
  boba_basilisk: { twist: 0.85, hips: 0, gaze: 0.78, rest: 0.85, lead: 1 },
  melon_mint_mantis: { twist: 0.35, hips: 0, gaze: 0.9, rest: 0.7, lead: 2.2 },
};

/** Joints below the neck ease toward their targets, so the head is told where the chest will be this much later (s). */
const NECK_LEAD = 0.045;

/** @param {any} act @param {number} slot */
function bodyState(act, slot) {
  if (!act.body) act.body = { life: 0, yaw: 0, pitch: 0, roll: 0, pan: [0, 0, 0], vel: [0, 0, 0], side: slot % 2 ? -1 : 1, hold: 1.6 + slot * 0.7, beat: slot, weight: 0, sway: 0, brake: 0, trunk: 0, trunkV: 0 };
  return act.body;
}

/**
 * @param {any} fighter @param {any} J @param {any} P pose targets, already blended @param {any} act
 * @param {{ dt: number, speed: number, strideChest: number, turnLead: number, squash: number, prowlTorso: number, idleFactor: number, held: boolean, tuck: number }} c
 */
export function carryBody(fighter, J, P, act, c) {
  const style = CARRIAGE[fighter.spec.id] ?? CARRIAGE.sandwich_tortoise;
  const b = bodyState(act, fighter.slot || 0);
  const { dt } = c;
  const neutral = fighter.isAlive && fighter.phase === 'idle' && !c.held && !fighter.victoryActive && (fighter.hitFoldTimer || 0) <= 0;
  b.life = damp(b.life, neutral ? 1 - clamp(c.tuck * 4, 0, 1) : 0, neutral ? 5 : 20, dt);
  const live = b.life;

  // Chest: less swing per stride, and a lead into turns that the hips then follow
  P.spineYaw += live * (c.strideChest * 0.44 * style.twist + c.turnLead * 0.35 * style.lead);
  P.torsoYaw += live * (c.strideChest * 0.58 * style.twist + c.turnLead * 0.75 * style.lead - c.prowlTorso * 0.09 * c.idleFactor);
  P.pelvisYaw -= live * (c.turnLead * 0.3 * style.lead + c.strideChest * 0.4 * style.hips);

  // Spine as a shock absorber: the base pose folds forward on impact, which throws the head down further than the hips
  P.spinePitch += live * c.squash * 0.24;
  P.torsoPitch += live * c.squash * 0.26;
  P.neck1Pitch -= live * c.squash * 0.3;
  carryThroughStop(fighter, P, b, live, dt);

  // Rest: settle on one leg, hold, roll over to the other. Never on a fixed clock.
  const still = live * (1 - smooth((c.speed - 0.4) / 2.6));
  b.hold -= dt * (still > 0.5 ? 1 : 0);
  if (b.hold <= 0) {
    b.beat += 1;
    b.side = -b.side;
    b.hold = 2.8 + ((b.beat * 0.618034) % 1) * 3.4;
  }
  b.weight = damp(b.weight, b.side * still, 2.6, dt);
  const w = b.weight * style.rest;
  P.pelvisX += w * 0.62;
  P.pelvisY += live * (1 - still) * 0.07 - Math.abs(w) * 0.05;
  P.pelvisRoll += w * 0.05;
  P.pelvisYaw += w * 0.05;
  P.spineRoll -= w * 0.03;
  P.torsoRoll = (P.torsoRoll || 0) - w * 0.045;
  P.torsoYaw -= w * 0.06;

  // Shoulders stay nearer the line of travel than the hips do
  b.sway = damp(b.sway, J.pelvis.position.x, 0.7, dt);
  P.torsoRoll += live * (1 - still) * 0.045 * clamp(J.pelvis.position.x - b.sway, -2, 2);

  steadyHead(J, P, b, live, style.gaze, c);
}

/**
 * A braking skid asks for its full backward lean on the first frame. Let the trunk's own weight decide how fast it gets there.
 * @param {any} fighter @param {any} P @param {any} b @param {number} live @param {number} dt
 */
function carryThroughStop(fighter, P, b, live, dt) {
  const want = P.pelvisPitch + P.spinePitch + P.torsoPitch;
  const braking = (fighter.brakeSkidTimer || 0) > 0 || (fighter._gait?.accelFwd || 0) < -14;
  b.brake = braking && live > 0.5 ? 1 : Math.max(0, b.brake - dt / 0.7);
  if (b.brake <= 0 || live < 0.02) {
    b.trunk = want;
    b.trunkV = 0;
    return;
  }
  const w = 10.5;
  b.trunkV += (w * w * (want - b.trunk) - 2 * 0.58 * w * b.trunkV) * dt;
  b.trunk += b.trunkV * dt;
  const carry = clamp(b.trunk - want, -0.6, 0.6) * live * smooth(b.brake * 1.6);
  P.pelvisPitch += carry * 0.2;
  P.spinePitch += carry * 0.4;
  P.torsoPitch += carry * 0.4;
}

/**
 * Take the trunk's own rocking out of the head. Only movement around the slow average is removed, so leans, hunches and glances
 * written by the pose files survive.
 * @param {any} J @param {any} P @param {any} b @param {number} live @param {number} gaze @param {{ dt: number, strideChest: number }} c
 */
function steadyHead(J, P, b, live, gaze, c) {
  const spine = J.lowerSpine?.rotation;
  const now = [
    J.pelvis.rotation.y + (spine?.y || 0) + J.torso.rotation.y,
    J.pelvis.rotation.x + (spine?.x || 0) + J.torso.rotation.x,
    J.pelvis.rotation.z + (spine?.z || 0) + J.torso.rotation.z,
  ];
  if (live < 0.02) {
    b.pan = now;
    b.vel = [0, 0, 0];
    return;
  }
  const rock = now.map((v, i) => {
    b.vel[i] = damp(b.vel[i], clamp((v - (b.last?.[i] ?? v)) / c.dt, -4, 4), 26, c.dt);
    b.pan[i] = damp(b.pan[i], v, 0.55, c.dt);
    return clamp(v + b.vel[i] * NECK_LEAD - b.pan[i], -0.6, 0.6);
  });
  b.last = now;
  // The base pose already gives the neck a share of the stride back; replace it rather than add to it
  const yaw = -live * (rock[0] * gaze + c.strideChest * 0.58);
  P.neck1Yaw += yaw * 0.42;
  P.neck2Yaw += yaw * 0.33;
  P.headYaw += yaw * 0.25;
  const pitch = -live * rock[1] * gaze * 0.55;
  P.neck1Pitch += pitch * 0.5;
  P.headPitch += pitch * 0.5;
  P.headRoll = (P.headRoll || 0) - live * rock[2] * gaze * 0.8;
}

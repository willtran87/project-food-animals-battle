// @ts-check
/**
 * Species-Specific Kaiju Locomotion Silhouettes, Acceleration/Strafe Inertia,
 * Wound/Overboil Tells, Predatory Micro-Idles, and C1 Pose-Transition Blending
 * (`src/titans/locomotion-poses.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';

const BLEND_KEYS = /** @type {const} */ ([
  'pelvisX',
  'pelvisY',
  'pelvisZ',
  'pelvisPitch',
  'pelvisYaw',
  'pelvisRoll',
  'spinePitch',
  'spineYaw',
  'spineRoll',
  'torsoPitch',
  'torsoYaw',
  'torsoRoll',
  'neck1Pitch',
  'neck1Yaw',
  'neck2Pitch',
  'neck2Yaw',
  'headPitch',
  'headYaw',
  'headRoll',
  'browPitch',
  'jawOpen',
  'clavLYaw',
  'clavRYaw',
  'armLPitch',
  'armRPitch',
  'armLRoll',
  'armRRoll',
  'foreLPitch',
  'foreRPitch',
  'handLPitch',
  'handRPitch',
  'clawLCurl',
  'clawRCurl',
]);

/**
 * Layer acceleration/strafe inertia, wound/Overboil tells, species-distinct locomotion silhouettes,
 * and periodic predatory micro-idles onto base pose `P`.
 *
 * @param {any} fighter
 * @param {any} gait
 * @param {{
 *   speed: number,
 *   sprintBlend: number,
 *   momentum: number,
 *   boilRatio: number,
 *   woundRatio: number,
 *   idleFactor: number,
 *   prowl: number,
 *   strideDiffZ: number
 * }} ctx
 * @param {any} P
 */
export function applySpeciesLocomotionAndIdles(fighter, gait, ctx, P) {
  const id = fighter.spec.id;
  const isTortoise = id === 'sandwich_tortoise';
  const isYeti = id === 'yogurt_yeti';
  const isBasilisk = id === 'boba_basilisk';
  const isMantis = id === 'melon_mint_mantis';
  const t = fighter.animTime || 0;
  const { speed, sprintBlend, momentum, boilRatio, woundRatio, idleFactor, prowl, strideDiffZ } = ctx;

  // 1. Acceleration / Braking / Strafe Inertia & Mid-Stance Vault Arc
  if (gait) {
    const accPitch = clamp((gait.accelFwd || 0) * 0.0038, -0.22, 0.24);
    const latRoll = clamp(-(gait.accelLat || 0) * 0.0032 - (gait.strafeVel || 0) * 0.011, -0.24, 0.24);
    const strafeTwist = clamp((gait.strafeVel || 0) * 0.018, -0.28, 0.28);
    P.pelvisY += gait.stanceArcY || 0;
    P.spinePitch += accPitch * 0.55;
    P.torsoPitch += accPitch * 0.85;
    P.pelvisRoll += latRoll * 0.45;
    P.spineRoll += latRoll * 0.65;
    P.pelvisYaw += strafeTwist * 0.65;
    P.torsoYaw -= strafeTwist * 0.45;
  }

  // 2. State-Reactive Wound (<34% HP) & Overboil (>=92% Boil) Tells
  if (woundRatio > 0.66) {
    const wSev = clamp((woundRatio - 0.66) / 0.34, 0, 1);
    const pant = Math.sin(t * 6.4 + fighter.slot);
    P.pelvisY -= 0.38 * wSev;
    P.spinePitch += 0.1 * wSev;
    P.torsoPitch += (0.12 + pant * 0.045) * wSev;
    P.torsoRoll = (P.torsoRoll || 0) + (fighter.slot % 2 === 0 ? 0.11 : -0.11) * wSev;
    P.jawOpen += (0.14 + Math.max(0, pant) * 0.12) * wSev;
  }
  if (boilRatio > 0.9) {
    const bSev = clamp((boilRatio - 0.9) / 0.1, 0, 1);
    const simmer = Math.sin(t * 34) * 0.025 * bSev;
    P.torsoPitch += 0.08 * bSev + simmer;
    P.browPitch += 0.18 * bSev;
  }

  // 3. Periodic Non-Repeating Predatory Micro-Idles (when calm in neutral stance)
  const microCycle = (t * 0.22 + fighter.slot * 0.37) % 1.0;
  const microEnv =
    fighter.phase === 'idle' && speed < 1.4 && microCycle > 0.72
      ? Math.sin(((microCycle - 0.72) / 0.28) * Math.PI) * idleFactor
      : 0;
  fighter._chestDrumEnv = isYeti ? microEnv : 0;

  // 4. Distinct Species Posture, Arm Carriage, Tail/Abdomen & Sprint Gallop
  if (isYeti) {
    // Silverback Gorilla Prowl: forward simian lean, shoulder-roll swagger, wide bowed elbows, powerful ice-gauntlet carriage!
    P.pelvisY -= 0.14;
    P.spinePitch += 0.08;
    P.torsoPitch += 0.11;
    P.torsoRoll = (P.torsoRoll || 0) + Math.sin(t * 2.1 + fighter.slot) * 0.045 * idleFactor;
    P.armLPitch = clamp(strideDiffZ * (1.45 + momentum * 0.45), -0.48, 0.32) - 0.64 + prowl * 0.12 * idleFactor;
    P.armRPitch = clamp(-strideDiffZ * (1.45 + momentum * 0.45), -0.48, 0.32) - 0.64 - prowl * 0.12 * idleFactor;
    P.armLRoll = 0.44;
    P.armRRoll = -0.44;
    P.foreLPitch = -0.84;
    P.foreRPitch = -0.84;
    P.clawLCurl = 0.72;
    P.clawRCurl = 0.72;

    if (microEnv > 0.01) {
      // Silverback chest-drum intimidation & territorial snarl head-cock!
      const drum = Math.sin(t * 16.5) * microEnv;
      P.headRoll = (P.headRoll || 0) + 0.19 * microEnv;
      P.torsoPitch -= 0.15 * microEnv;
      P.armLPitch = lerp(P.armLPitch, -1.12 + drum * 0.34, microEnv * 0.82);
      P.armRPitch = lerp(P.armRPitch, -1.12 - drum * 0.34, microEnv * 0.82);
      P.armLRoll = lerp(P.armLRoll, 0.16, microEnv * 0.7);
      P.armRRoll = lerp(P.armRRoll, -0.16, microEnv * 0.7);
      P.foreLPitch = lerp(P.foreLPitch, -1.28, microEnv * 0.75);
      P.foreRPitch = lerp(P.foreRPitch, -1.28, microEnv * 0.75);
      P.jawOpen += 0.32 * microEnv;
    }

    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      // Bounding Gorilla Knuckle-Gallop: deep asymmetric ape arm-reach & shoulder surge with bowed elbows clear of street!
      const gp = gait ? gait.gallopPhase : t * 11;
      const bound = Math.sin(gp);
      const leadArm = Math.sin(gp - 0.45);
      P.pelvisY += bound * (0.38 + momentum * 0.18) * sprintBlend - 0.24 * sprintBlend;
      P.spinePitch += (0.12 - bound * 0.1) * sprintBlend;
      P.torsoPitch += (0.16 - bound * 0.12) * sprintBlend;
      P.wantSquashY = 1 + bound * 0.065 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.96 + leadArm * 0.52, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.96 + Math.sin(gp - 0.05) * 0.52, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.54, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.54, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.04 - Math.max(0, -leadArm) * 0.28, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.04 - Math.max(0, -Math.sin(gp - 0.05)) * 0.28, sprintBlend);
      P.clawLCurl = lerp(P.clawLCurl, 1.02, sprintBlend);
      P.clawRCurl = lerp(P.clawRCurl, 1.02, sprintBlend);
    }
  } else if (isMantis) {
    // Praying Mantis Duelist: cryptic "leaf-in-the-wind" lateral sway + gyro-stabilized head + high folded raptorial scythes!
    const leafSway = Math.sin(t * 1.85 + fighter.slot * 1.3) * 0.062 * idleFactor;
    const staccatoCock = fighter.phase === 'idle' && speed < 1.8 ? Math.round(Math.sin(t * 1.35 + fighter.slot) * 1.28) * 0.11 * idleFactor : 0;
    P.pelvisRoll += leafSway * 0.78;
    P.torsoRoll = (P.torsoRoll || 0) + leafSway * 1.22;
    P.neck1Yaw = (P.neck1Yaw || 0) - leafSway * 0.42;
    P.headRoll = (P.headRoll || 0) - leafSway * 1.14 + staccatoCock;
    const scytheTriangulate = Math.sin(t * 2.9 + fighter.slot) * 0.07 * idleFactor;
    P.clavLYaw = -0.18;
    P.clavRYaw = 0.18;
    P.armLPitch = -0.94 + scytheTriangulate - strideDiffZ * 0.42;
    P.armRPitch = -0.94 - scytheTriangulate + strideDiffZ * 0.42;
    P.armLRoll = 0.16;
    P.armRRoll = -0.16;
    P.foreLPitch = -1.34 - Math.abs(scytheTriangulate) * 0.35;
    P.foreRPitch = -1.34 - Math.abs(scytheTriangulate) * 0.35;
    P.handLPitch = 0.42;
    P.handRPitch = 0.42;
    P.clawLCurl = 0.86;
    P.clawRCurl = 0.86;

    // Upward-arched insectoid honeydew abdomen (`tail1..tail5` counter-balances vertically instead of wagging horizontally!)
    const gasterBob = Math.sin(t * (3.1 + speed * 0.18)) * (0.04 + sprintBlend * 0.06);
    for (let i = 0; i < 5; i++) {
      P.tailPitches[i] = (0.28 - i * 0.045) + gasterBob * (1 + i * 0.15) + sprintBlend * 0.06;
      P.tailYaws[i] *= 0.22;
    }

    if (microEnv > 0.01) {
      // Authentic Single-Arm Raptorial Scythe-Grooming: left scythe draws across chattering mandibles while right scythe holds lethal guard!
      const groomStroke = Math.sin(t * 14.5) * microEnv;
      P.headRoll = (P.headRoll || 0) + 0.34 * microEnv;
      P.headPitch = (P.headPitch || 0) + 0.18 * microEnv;
      P.headYaw += 0.22 * microEnv;
      P.jawOpen += 0.26 * microEnv;
      P.clavLYaw = lerp(P.clavLYaw, -0.44, microEnv);
      P.armLPitch = lerp(P.armLPitch, -1.46 + groomStroke * 0.2, microEnv);
      P.armLRoll = lerp(P.armLRoll, -0.38, microEnv);
      P.foreLPitch = lerp(P.foreLPitch, -1.52 + groomStroke * 0.16, microEnv);
    }

    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      // Predatory Wing-Skimming Flutter-Stride: body leans low and sleek while scythes stay cocked to strike!
      const gp = gait ? gait.gallopPhase : t * 12;
      const glide = Math.sin(gp);
      P.pelvisY += glide * (0.48 + momentum * 0.24) * sprintBlend;
      P.spinePitch += 0.16 * sprintBlend;
      P.torsoPitch += 0.22 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -1.12 + glide * 0.22, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -1.12 - glide * 0.22, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.42, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.42, sprintBlend);
    }
  } else if (isBasilisk) {
    // Three-Headed Hydra Theropod: upright cauldron torso, tucked dragon foreclaws, sweeping serpentine pearl-tail!
    P.pelvisPitch += 0.05;
    P.armLPitch = strideDiffZ * 1.35 - 0.62 + prowl * 0.1 * idleFactor;
    P.armRPitch = -strideDiffZ * 1.35 - 0.62 - prowl * 0.1 * idleFactor;
    P.armLRoll = 0.26;
    P.armRRoll = -0.26;
    P.foreLPitch = -0.86;
    P.foreRPitch = -0.86;
    P.clawLCurl = 0.58;
    P.clawRCurl = 0.58;

    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] *= 1.32;
    }

    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      const gp = gait ? gait.gallopPhase : t * 10.5;
      const surge = Math.sin(gp);
      P.pelvisY += surge * (0.52 + momentum * 0.25) * sprintBlend;
      P.torsoPitch += 0.14 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.78 + surge * 0.35, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.78 - surge * 0.35, sprintBlend);
    }
  } else if (isTortoise) {
    // Armored Alligator-Snapper Juggernaut: low grounded shell prowl + heavy lateral hydraulic waddle!
    P.pelvisY -= 0.06 * idleFactor;
    P.pelvisRoll += gait ? -gait.hipSwayX * 0.09 : 0;
    if (microEnv > 0.01) {
      // Territorial grumpy shell-shudder steam vent & snapping beak warning!
      const shudder = Math.sin(t * 28) * 0.03 * microEnv;
      P.torsoRoll = (P.torsoRoll || 0) + shudder;
      P.neck1Pitch -= 0.18 * microEnv;
      P.headYaw += Math.sin(t * 4.5) * 0.22 * microEnv;
      P.jawOpen += 0.34 * microEnv;
    }
    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      const gp = gait ? gait.gallopPhase : t * 11;
      const piston = Math.sin(gp * 1.15);
      P.pelvisY += piston * 0.28 * sprintBlend - 0.22 * sprintBlend;
      P.spineYaw += piston * 0.14 * sprintBlend;
      P.torsoYaw += piston * 0.22 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, 0.55 - piston * 0.28, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, 0.55 + piston * 0.28, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.58, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.58, sprintBlend);
      P.clawLCurl = lerp(P.clawLCurl, 0.62, sprintBlend);
      P.clawRCurl = lerp(P.clawRCurl, 0.62, sprintBlend);
    }
  }
}

/**
 * Smooth C1-continuous cross-fade buffer (`~95ms`) whenever `phase` or `currentMove` changes
 * so combo chains, feint dash-cancels, and parry ripostes never snap limbs on frame 0.
 *
 * @param {any} act
 * @param {any} fighter
 * @param {any} P
 * @param {number} dt
 */
export function blendPoseTransition(act, fighter, P, dt) {
  const stateKey = `${fighter.phase}:${fighter.currentMove?.id || ''}`;
  if (act._blendStateKey !== undefined && act._blendStateKey !== stateKey && act._lastEvalPose) {
    act._fromPose = { ...act._lastEvalPose };
    act._blendTimer = 0.095;
  }
  act._blendStateKey = stateKey;

  if ((act._blendTimer || 0) > 0 && act._fromPose) {
    act._blendTimer = Math.max(0, act._blendTimer - dt);
    const alpha = smoother(1 - act._blendTimer / 0.095);
    const from = act._fromPose;
    for (let i = 0; i < BLEND_KEYS.length; i++) {
      const k = BLEND_KEYS[i];
      if (typeof from[k] === 'number' && typeof P[k] === 'number') {
        P[k] = lerp(from[k], P[k], alpha);
      }
    }
  }

  if (!act._lastEvalPose) act._lastEvalPose = {};
  for (let i = 0; i < BLEND_KEYS.length; i++) {
    const k = BLEND_KEYS[i];
    act._lastEvalPose[k] = P[k] || 0;
  }
}

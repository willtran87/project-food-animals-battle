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
  'armLYaw',
  'armRYaw',
  'armLRoll',
  'armRRoll',
  'foreLPitch',
  'foreRPitch',
  'foreLRoll',
  'foreRRoll',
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

  // 1. Acceleration / Braking / Strafe Inertia & Mid-Stance Vault Arc (grounded Godzilla stability, zero motorcycle bank!)
  if (gait) {
    const accPitch = clamp((gait.accelFwd || 0) * 0.0034, -0.18, 0.2);
    const latRoll = clamp(-(gait.accelLat || 0) * 0.0005 - (gait.strafeVel || 0) * 0.0025, -0.045, 0.045);
    const strafeTwist = clamp((gait.strafeVel || 0) * 0.016, -0.24, 0.24);
    const comShiftZ = clamp((gait.accelFwd || 0) * 0.0055, -0.24, 0.26);
    P.pelvisY += (gait.stanceArcY || 0) + (gait.vaultY || 0) - Math.abs(comShiftZ) * 0.35;
    P.pelvisZ += comShiftZ;
    P.spinePitch += accPitch * 0.24;
    P.torsoPitch += accPitch * 0.22;
    P.headPitch = (P.headPitch || 0) - accPitch * 0.18;
    P.pelvisRoll += latRoll * 0.35;
    P.spineRoll += latRoll * 0.45;
    P.pelvisYaw += strafeTwist * 0.65;
    P.torsoYaw -= strafeTwist * 0.45;
    // Weight rolls onto the planted leg and the shoulders answer; fades out toward a sprint
    const roll = (gait.contrapposto || 0) * (isTortoise ? 0.062 : isYeti ? 0.05 : isBasilisk ? 0.036 : 0.022) * (1 - sprintBlend) * clamp(speed / 9, 0, 1);
    P.pelvisRoll += roll;
    P.torsoRoll = (P.torsoRoll || 0) - roll * 1.7;
    P.headRoll = (P.headRoll || 0) + roll * 0.7;
    // Multi-ton braking deceleration settle: counterbalance lean, brief balance arm-flare & tail lift on sudden stops!
    const brake = fighter.phase === 'idle' ? clamp((-(gait.accelFwd || 0) - 6.0) / 28.0, 0, 1) : 0;
    if (brake > 0.02) {
      P.pelvisY -= 0.24 * brake;
      P.spinePitch -= 0.05 * brake;
      P.torsoPitch -= 0.08 * brake;
      P.headPitch = (P.headPitch || 0) + 0.07 * brake;
      P.armLRoll += 0.14 * brake;
      P.armRRoll -= 0.14 * brake;
      for (let i = 0; i < 5; i++) P.tailPitches[i] += (0.045 + i * 0.01) * brake;
    }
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
    // Silverback Ape / Glacier Yeti Swagger: asymmetric southpaw brawler hunch with heavy swinging cryo-gauntlets!
    const guardW = idleFactor * (fighter.phase === 'idle' ? 1 : 0);
    const walkW = smoother(clamp((speed - 0.7) / 6.8, 0, 1)) * (1 - sprintBlend);
    P.pelvisY -= 0.06;
    P.spinePitch += 0.048 + 0.028 * walkW;
    P.torsoPitch += 0.024 + 0.022 * walkW;
    P.torsoYaw += 0.085 * guardW - strideDiffZ * 0.24 * walkW;
    P.headYaw -= 0.065 * guardW - strideDiffZ * 0.16 * walkW;
    P.headPitch -= 0.045 + 0.04 * walkW;
    P.clavLYaw += strideDiffZ * 0.28 * walkW;
    P.clavRYaw += strideDiffZ * 0.28 * walkW;
    P.torsoRoll = (P.torsoRoll || 0) + (Math.sin(t * 1.85 + fighter.slot) * 0.044 + Math.sin(t * 2.99 + 1.4) * 0.016) * idleFactor + strideDiffZ * 0.14;
    P.armLPitch = clamp(strideDiffZ * (1.35 + momentum * 0.4), -0.5, 0.32) - 0.38 + 0.06 * guardW + prowl * 0.12 * idleFactor;
    P.armRPitch = clamp(-strideDiffZ * (1.35 + momentum * 0.4), -0.5, 0.32) - 0.28 - 0.1 * guardW - prowl * 0.12 * idleFactor;
    P.armLYaw = -0.18 * guardW;
    P.armRYaw = 0.18 * guardW;
    P.armLRoll = 0.36 + 0.04 * guardW;
    P.armRRoll = -0.34 + 0.04 * guardW;
    P.foreLPitch = -0.8 + 0.06 * guardW;
    P.foreRPitch = -0.9 - 0.08 * guardW;
    P.foreLRoll = -0.26 * guardW;
    P.foreRRoll = 0.26 * guardW;
    P.clawLCurl = 0.78;
    P.clawRCurl = 0.84;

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
      // Stride-Locked Silverback Cryo-Charge: dynamic forward-leaning predator gallop locked 1:1 with live IK footsteps!
      const sDrive = clamp(strideDiffZ * 1.48, -0.62, 0.62);
      const stepVault = (gait?.stanceArcY || 0) * 1.75;
      P.pelvisY += (stepVault - 0.52) * sprintBlend;
      P.pelvisPitch += 0.08 * sprintBlend;
      P.spinePitch += 0.16 * sprintBlend;
      P.torsoPitch += 0.21 * sprintBlend;
      P.neck1Pitch -= 0.14 * sprintBlend;
      P.headPitch -= 0.28 * sprintBlend;
      P.torsoYaw += -sDrive * 0.34 * sprintBlend;
      P.wantSquashY = 1 + (stepVault * 0.28 - 0.04) * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.58 + sDrive * 1.08, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.58 - sDrive * 1.08, sprintBlend);
      P.armLYaw = lerp(P.armLYaw || 0, -0.24 + Math.max(0, -sDrive) * 0.26, sprintBlend);
      P.armRYaw = lerp(P.armRYaw || 0, 0.24 - Math.max(0, sDrive) * 0.26, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.46, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.46, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.28 - Math.max(0, -sDrive) * 0.28, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.28 - Math.max(0, sDrive) * 0.28, sprintBlend);
      P.foreLRoll = lerp(P.foreLRoll || 0, -0.44, sprintBlend);
      P.foreRRoll = lerp(P.foreRRoll || 0, 0.44, sprintBlend);
      P.clawLCurl = lerp(P.clawLCurl, 0.98, sprintBlend);
      P.clawRCurl = lerp(P.clawRCurl, 0.98, sprintBlend);
    }
  } else if (isMantis) {
    // Praying Mantis Duelist: non-repeating "leaf-in-the-wind" sway + gyro-locked head + asymmetric en-garde scythes!
    const guardW = idleFactor * (fighter.phase === 'idle' ? 1 : 0);
    const leafSway = (Math.sin(t * 1.85 + fighter.slot * 1.3) * 0.032 + Math.sin(t * 3.01 + 0.7) * 0.014) * idleFactor;
    const staccatoCock = fighter.phase === 'idle' && speed < 1.8 ? Math.round(Math.sin(t * 1.35 + fighter.slot) * 1.28) * 0.09 * idleFactor : 0;
    P.pelvisRoll += leafSway * 0.65;
    P.torsoRoll = (P.torsoRoll || 0) + leafSway * 0.85;
    P.torsoYaw -= 0.09 * guardW;
    P.neck1Yaw = (P.neck1Yaw || 0) - leafSway * 0.42 + 0.05 * guardW;
    // Gyroscopically stabilized triangular praying-mantis head stays laser-level on prey while prothorax sways & stalks!
    const walkStalk = smoother(clamp((speed - 0.8) / 7.5, 0, 1)) * (1 - sprintBlend);
    P.headRoll = (P.headRoll || 0) - leafSway * 1.48 + staccatoCock;
    P.headYaw += 0.04 * guardW + strideDiffZ * 0.22 * walkStalk;
    P.headPitch = (P.headPitch || 0) - (P.spinePitch + P.torsoPitch) * 0.55 - (gait?.stanceArcY || 0) * 0.24 * walkStalk;
    const scytheTriangulate = Math.sin(t * 2.65 + fighter.slot) * 0.065 * idleFactor;
    P.clavLYaw = -0.36;
    P.clavRYaw = 0.34;
    // Asymmetric en-garde raptorial posture: lead left scythe poised higher & probing, rear right scythe tucked tighter for counter!
    P.armLPitch = -1.04 - 0.14 * guardW + scytheTriangulate - strideDiffZ * 0.36;
    P.armRPitch = -1.02 + 0.12 * guardW - scytheTriangulate + strideDiffZ * 0.36;
    P.armLRoll = 0.46;
    P.armRRoll = -0.4;
    P.foreLPitch = -1.32 + 0.1 * guardW - Math.abs(scytheTriangulate) * 0.3;
    P.foreRPitch = -1.44 - 0.1 * guardW - Math.abs(scytheTriangulate) * 0.3;
    P.handLPitch = 0.36;
    P.handRPitch = 0.36;
    P.clawLCurl = 0.82;
    P.clawRCurl = 0.82;

    // Upswept counter-balancing honeydew-melon gaster arch (driven cleanly via `P` with zero post-spring tug-of-war!)
    const gasterArch = [0.16, 0.1, 0.04, -0.01, -0.05];
    const gasterBob = Math.sin(t * (2.6 + speed * 0.15)) * (0.032 + sprintBlend * 0.045);
    for (let i = 0; i < 5; i++) {
      P.tailPitches[i] = gasterArch[i] + gasterBob * (1 + i * 0.14);
      P.tailYaws[i] *= 0.58;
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
      // Stride-Locked Predatory Wing-Skimming Blitz: sleek forward hunting lunge with gyro-level head & swept raptorial scythes!
      const sDrive = clamp(strideDiffZ * 0.85, -0.35, 0.35);
      const stepVault = (gait?.stanceArcY || 0) * 1.6;
      P.pelvisY += (stepVault - 0.56) * sprintBlend;
      P.pelvisPitch += 0.08 * sprintBlend;
      P.spinePitch += 0.12 * sprintBlend;
      P.torsoPitch += 0.16 * sprintBlend;
      P.neck1Pitch -= 0.18 * sprintBlend;
      P.neck2Pitch = (P.neck2Pitch || 0) - 0.18 * sprintBlend;
      P.headPitch -= 0.36 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.84 + sDrive * 0.48, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.92 - sDrive * 0.48, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.56, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.56, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.52, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.56, sprintBlend);
      for (let i = 0; i < 5; i++) P.tailPitches[i] = lerp(P.tailPitches[i], 0.24 - i * 0.04, sprintBlend);
    }
  } else if (isBasilisk) {
    // Upright Three-Headed Taro Hydra: regal S-curved center neck, open framing arms, and upswept S-tail curl!
    const guardW = idleFactor * (fighter.phase === 'idle' ? 1 : 0);
    P.pelvisY -= 0.42 * guardW;
    P.pelvisPitch += 0.02;
    P.spinePitch += 0.04 * guardW;
    P.torsoPitch += 0.05 * guardW;
    P.torsoYaw += 0.065 * guardW;
    P.neck1Pitch -= 0.2 * guardW;
    P.neck2Pitch += 0.26 * guardW;
    const slither = smoother(clamp((speed - 1.5) / 9, 0, 1));
    P.spineYaw -= strideDiffZ * 0.22 * slither;
    P.neck1Yaw += strideDiffZ * 0.4 * slither;
    P.neck2Yaw -= strideDiffZ * 0.24 * slither;
    for (let i = 0; i < 5; i++) P.tailYaws[i] += strideDiffZ * (0.3 - i * 0.16) * slither;
    P.headYaw -= 0.05 * guardW;
    P.jawOpen = Math.max(P.jawOpen, 0.54 * guardW);
    // Compact predatory bent dragon arms framing the chest (no wide T-pose jazz hands!)
    P.armLPitch = strideDiffZ * 1.25 - 0.42 - 0.08 * guardW + prowl * 0.1 * idleFactor;
    P.armRPitch = -strideDiffZ * 1.25 - 0.34 + 0.08 * guardW - prowl * 0.1 * idleFactor;
    P.armLYaw = -0.18 * guardW;
    P.armRYaw = 0.18 * guardW;
    P.armLRoll = 0.26;
    P.armRRoll = -0.26;
    P.foreLPitch = -0.96;
    P.foreRPitch = -0.88;
    P.foreLRoll = 0.18 * guardW;
    P.foreRRoll = -0.18 * guardW;
    P.handLPitch = -0.14;
    P.handRPitch = -0.14;
    P.clawLCurl = 0.56;
    P.clawRCurl = 0.58;

    const tailS = [-0.08, -0.04, 0.06, 0.16, 0.24];
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] *= 1.36;
      P.tailPitches[i] += tailS[i] * guardW;
    }

    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      // Stride-Locked Dragon Charge: horizontal predatory hunting lean + rigid streaming counterbalance tail + pumping claws!
      const sDrive = clamp(strideDiffZ * 1.38, -0.54, 0.54);
      const stepVault = (gait?.stanceArcY || 0) * 1.7;
      P.pelvisY += (stepVault - 0.48) * sprintBlend;
      P.pelvisPitch += 0.07 * sprintBlend;
      P.spinePitch += 0.15 * sprintBlend;
      P.torsoPitch += 0.19 * sprintBlend;
      P.neck1Pitch -= 0.18 * sprintBlend;
      P.headPitch -= 0.2 * sprintBlend;
      P.torsoYaw += -sDrive * 0.32 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.32 + sDrive * 0.92, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.32 - sDrive * 0.92, sprintBlend);
      P.armLYaw = lerp(P.armLYaw || 0, -0.26, sprintBlend);
      P.armRYaw = lerp(P.armRYaw || 0, 0.26, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.48, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.48, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.32, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.32, sprintBlend);
      P.foreLRoll = lerp(P.foreLRoll || 0, -0.44, sprintBlend);
      P.foreRRoll = lerp(P.foreRRoll || 0, 0.44, sprintBlend);
      P.clawLCurl = lerp(P.clawLCurl, 0.88, sprintBlend);
      P.clawRCurl = lerp(P.clawRCurl, 0.88, sprintBlend);
      for (let i = 0; i < 5; i++) P.tailPitches[i] = lerp(P.tailPitches[i], -0.04 + i * 0.015, sprintBlend);
    }
  } else if (isTortoise) {
    // Upright Godzilla/Gamera Juggernaut: asymmetric guardian brawler stance + authoritative Kaiju counter-swing!
    const walkBlend = smoother(clamp((speed - 0.6) / 6.2, 0, 1));
    const guardW = idleFactor * (fighter.phase === 'idle' ? 1 : 0);
    const sway = gait ? gait.hipSwayX : 0;
    const stepArc = gait ? gait.stanceArcY || 0 : 0;
    P.pelvisY += 0.14 * walkBlend + stepArc * 0.45;
    P.pelvisRoll += -sway * 0.035;
    P.torsoRoll = (P.torsoRoll || 0) + sway * 0.045;
    P.torsoYaw += 0.075 * guardW;
    P.headYaw -= 0.06 * guardW;
    P.headPitch -= 0.04 * walkBlend;
    P.clavLYaw += strideDiffZ * 0.24 * walkBlend;
    P.clavRYaw += strideDiffZ * 0.24 * walkBlend;
    // Natural heavy Godzilla/Gamera guardian brawler arm carriage with relaxed inward forearms & curled claws!
    P.armLPitch = strideDiffZ * 1.38 - 0.32 - 0.1 * guardW + prowl * 0.1 * idleFactor;
    P.armRPitch = -strideDiffZ * 1.38 - 0.24 + 0.1 * guardW - prowl * 0.1 * idleFactor;
    P.armLYaw = -0.22 * guardW;
    P.armRYaw = 0.22 * guardW;
    P.armLRoll = lerp(0.32, 0.44, walkBlend);
    P.armRRoll = lerp(-0.28, -0.44, walkBlend);
    P.foreLPitch = -0.94;
    P.foreRPitch = -1.04 - 0.06 * guardW;
    P.foreLRoll = -0.28 * guardW;
    P.foreRRoll = 0.28 * guardW;
    P.handLPitch = -0.14;
    P.handRPitch = -0.14;
    P.clawLCurl = 0.64;
    P.clawRCurl = 0.68;
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] += -sway * (0.14 + i * 0.04) * walkBlend;
    }

    if (microEnv > 0.01) {
      // Territorial grumpy shell-shudder steam vent & snapping beak warning!
      const shudder = Math.sin(t * 28) * 0.03 * microEnv;
      P.torsoRoll = (P.torsoRoll || 0) + shudder;
      P.neck1Pitch -= 0.18 * microEnv;
      P.headYaw += Math.sin(t * 4.5) * 0.22 * microEnv;
      P.jawOpen += 0.34 * microEnv;
    }
    if (sprintBlend > 0.05 && (fighter.phase === 'idle' || fighter.phase === 'brace')) {
      // Stride-Locked Juggernaut Stampede: lowered bull-rush lean with pumping elbows & fierce leveled snapping-beak stare!
      const sDrive = clamp(strideDiffZ * 1.44, -0.56, 0.56);
      const stepVault = (gait?.stanceArcY || 0) * 1.25;
      P.pelvisY += (stepVault + 0.04) * sprintBlend;
      P.pelvisPitch += 0.02 * sprintBlend;
      P.spinePitch += 0.14 * sprintBlend;
      P.torsoPitch += 0.17 * sprintBlend;
      P.neck1Pitch -= 0.14 * sprintBlend;
      P.headPitch -= 0.2 * sprintBlend;
      P.spineYaw += -sDrive * 0.24 * sprintBlend;
      P.torsoYaw += -sDrive * 0.34 * sprintBlend;
      P.armLPitch = lerp(P.armLPitch, -0.42 + sDrive * 1.02, sprintBlend);
      P.armRPitch = lerp(P.armRPitch, -0.42 - sDrive * 1.02, sprintBlend);
      P.armLYaw = lerp(P.armLYaw || 0, -0.24, sprintBlend);
      P.armRYaw = lerp(P.armRYaw || 0, 0.24, sprintBlend);
      P.armLRoll = lerp(P.armLRoll, 0.48, sprintBlend);
      P.armRRoll = lerp(P.armRRoll, -0.48, sprintBlend);
      P.foreLPitch = lerp(P.foreLPitch, -1.24 - Math.max(0, -sDrive) * 0.26, sprintBlend);
      P.foreRPitch = lerp(P.foreRPitch, -1.24 - Math.max(0, sDrive) * 0.26, sprintBlend);
      P.foreLRoll = lerp(P.foreLRoll || 0, -0.44, sprintBlend);
      P.foreRRoll = lerp(P.foreRRoll || 0, 0.44, sprintBlend);
      P.clawLCurl = lerp(P.clawLCurl, 0.9, sprintBlend);
      P.clawRCurl = lerp(P.clawRCurl, 0.9, sprintBlend);
    }
  }
}

/**
 * Phase-aware C1-continuous cross-fade buffer (`~68ms`) across neutral/cancel transitions.
 * Deliberately BYPASSES cross-fade smoothing on `commit -> active` / `tell -> active` strike releases
 * and sudden impact recoils (`hitFoldTimer` / `recoilTimer`) so attack releases and hit reactions
 * register on Frame 1 with razor-sharp fighting-game snap!
 *
 * @param {any} act
 * @param {any} fighter
 * @param {any} P
 * @param {number} dt
 */
export function blendPoseTransition(act, fighter, P, dt) {
  const curPhase = fighter.phase;
  const moveId = fighter.currentMove?.id || '';
  const stateKey = `${curPhase}:${moveId}`;
  const prevPhase = act._blendPrevPhase;

  if (act._blendStateKey !== undefined && act._blendStateKey !== stateKey && act._lastEvalPose) {
    const isBallisticRelease =
      curPhase === 'active' && (prevPhase === 'commit' || prevPhase === 'tell');
    const isSuddenImpact =
      (fighter.hitFoldTimer || 0) > 0.16 ||
      (fighter.recoilTimer || 0) > 0.45 ||
      (fighter.wallSplatTimer || 0) > 0.35 ||
      curPhase === 'toppled';

    if (isBallisticRelease || isSuddenImpact) {
      act._blendTimer = 0;
      act._fromPose = null;
    } else {
      const dur = curPhase === 'tell' ? 0.055 : 0.068;
      act._fromPose = { ...act._lastEvalPose };
      act._blendDur = dur;
      act._blendTimer = dur;
    }
  }
  act._blendStateKey = stateKey;
  act._blendPrevPhase = curPhase;

  if ((act._blendTimer || 0) > 0 && act._fromPose) {
    const dur = Math.max(0.02, act._blendDur || 0.068);
    act._blendTimer = Math.max(0, act._blendTimer - dt);
    const alpha = smoother(1 - act._blendTimer / dur);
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

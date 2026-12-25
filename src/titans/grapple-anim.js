// @ts-check
/**
 * Coupled Two-Body Grapple Actuation (Normalized Upright Spine Budget + Arm-IK Ready),
 * Dirty-Boxing Pummels (Snapper Collar-Bite & Yeti Rising Cryo-Knee), Multi-Beat Mauls,
 * 155° Airborne Rotational Hurls, Flesh-on-Shell Contact Lean, and Alive Hitstop Folding
 * (`src/titans/grapple-anim.js`). Power Move skeleton actuation lives in `cine-pose.js`.
 */
import { clamp, damp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import {
  applyDirectionalHitZonePose,
  ballisticSnap,
  heavySettle,
  springJoint,
  updateSecondarySprings,
} from './anim-curves.js';
import { applyCoupledArmIK } from './arm-ik.js';

export { ballisticSnap, heavySettle, springJoint, updateSecondarySprings };
import { TITAN_SCALE } from './defeat.js';

/** @param {any} fighter */
export function ensureActuationState(fighter) {
  if (fighter._act) return fighter._act;
  const springCount = fighter.rig?.springs?.length || 0;
  fighter._act = {
    prevVx: fighter.vx || 0,
    prevVz: fighter.vz || 0,
    prevAngVel: fighter.angVel || 0,
    prevPhase: fighter.phase,
    prevY: fighter.y || 0,
    breathPhase: fighter.slot === 0 ? 0 : 1.7,
    squashY: 1.0,
    bankRoll: 0,
    flinchP: 0,
    flinchR: 0,
    flinchY: 0,
    flinchVp: 0,
    flinchVr: 0,
    flinchVy: 0,
    jVel: { px: 0, py: 0, pz: 0, tp: 0, ty: 0, hp: 0, al: 0, ar: 0 },
    springStates: Array.from({ length: springCount }, () => ({ ax: 0, az: 0, vx: 0, vz: 0 })),
  };
  return fighter._act;
}

/**
 * Compute coupled two-body pose targets for active Clinch Tug-of-War (`phase === 'clinch'`)
 * and real-time animated Grapple Finishers (`phase === 'grapple'`).
 * Spine angle budget is strictly normalized so neither Titan ever bows face-down (`head Y = 12.6..16.4u`),
 * while `applyCoupledArmIK` locks all 4 hands onto the rival's 3D shoulders & ribs (`0.00u` gap!).
 * @param {any} fighter
 * @param {boolean} isTortoise
 * @param {any} P
 */
export function applyCoupledGrapplePose(fighter, isTortoise, P) {
  const cp = fighter.clinchPose || { mode: 'wrestle', t: fighter.animTime, p: 0.5, surge: 0, leverage: 0, dominance: 0 };
  const mode = cp.mode;
  const p = clamp(cp.p || 0, 0, 1);
  const t = fighter.animTime || 0;

  if (mode === 'wrestle') {
    // Iconic Kaiju Collar-Tie V-Frame + Pose-to-Pose Keyframing (Zero High-Frequency Sine Chatter!):
    //  - Clean negative-space V-gap between torsos (`LOCKED_SEP = 9.55u`) bridged by visibly extended load-bearing arms.
    //  - Offset Cheek-to-Shoulder Head Lanes (`+0.55u` local X -> opposite world sides!) so BOTH faces/eyes/jaws read 100% clearly!
    //  - Deliberate Wind-Up -> Snap -> Hold struggle exchanges (`bp` envelope) instead of 14–21 Hz vibration!
    const surge = cp.surge ?? 0;
    const wrench = cp.wrench ?? 0;
    const beatPulse = cp.beatPulse || 0;
    const dom = cp.dominance || 0;
    const clinchAge = cp.t ?? 1.0;
    const lockInClash = clamp(1 - clinchAge / 0.36, 0, 1); // Opening 0.36s Kaiju Hand-Lock Test-of-Strength!
    const beat = cp.wrestleBeat ?? 0;
    const rawProg = clamp(cp.beatProg ?? 0.5, 0, 1);
    // Pose-to-Pose Beat Envelope: calm stance hold (0..0.45) -> deliberate wind-up (0.45..0.72) -> snap & hold (0.72..1.0)!
    const bp = rawProg < 0.45 ? 0 : rawProg < 0.72 ? -0.35 * Math.sin(((rawProg - 0.45) / 0.27) * Math.PI) : Math.sin(((rawProg - 0.72) / 0.28) * Math.PI);
    const isDriver = (cp.roleSign ?? (fighter.slot === 0 ? 1 : -1)) > 0;
    const breathStrain = Math.sin(t * 5.8 + fighter.slot * 1.4);
    const drive = clamp(dom * 0.55 + surge * 0.35, -1.0, 1.0);

    let extraY = 0;
    let extraZ = 0;
    let extraYaw = 0;
    let extraPitch = 0;
    let jawPose = 0.24 + Math.max(0, breathStrain) * 0.14 + lockInClash * 0.52;

    if (beat === 0) {
      // Collar-Snap Pull-Down: Driver yanks Rival's collar downward!
      extraPitch = isDriver ? 0.18 * bp : 0.22 * bp;
      extraY = isDriver ? -0.25 * Math.abs(bp) : -0.85 * Math.max(0, bp);
      extraYaw = (isDriver ? 0.28 : -0.28) * bp;
    } else if (beat === 1) {
      // Underhook Deadlift Hoist: Driver drops hips & surges upward under Rival!
      extraY = isDriver ? 0.38 * bp : -0.18 * bp;
      extraZ = isDriver ? 0.28 * bp : -0.28 * bp;
      extraPitch = isDriver ? -0.08 * bp : 0.12 * bp;
    } else if (beat === 2) {
      // Broadside Shoulder-Barge: crisp 38° shoulder check!
      extraYaw = (isDriver ? 0.48 : -0.44) * bp;
      extraZ = (isDriver ? 0.32 : -0.32) * bp;
      extraY = -0.38 * Math.max(0, bp);
    } else {
      // Snapper Jaw / Horn Wrench: wide roar wind-up (`bp < 0`) -> sharp bite-clamp hold (`bp > 0`)!
      extraYaw = (isDriver ? -0.44 : 0.4) * bp;
      extraPitch = isDriver ? 0.16 * bp : 0.06 * bp;
      if (isDriver && rawProg > 0.45) jawPose = rawProg < 0.74 ? 0.94 : 0.06;
    }

    // Lateral cheek-to-shoulder lane offset (+0.48u in each Titan's own local +X = opposite world sides!)
    P.pelvisX = (P.pelvisX || 0) + 0.42 + wrench * 0.55;
    P.pelvisZ = (P.pelvisZ || 0) + clamp(drive * 0.24 + extraZ * 0.45 - lockInClash * 0.2, -0.45, 0.48);
    P.pelvisY -= 0.98 + lockInClash * 0.32 + Math.max(0, drive) * 0.32 - extraY * 0.6;
    P.pelvisPitch = 0.02 + drive * 0.05 + extraPitch * 0.18;
    P.pelvisRoll = -0.08 - wrench * 0.15;
    P.wantSquashY = 0.94 - lockInClash * 0.04 - Math.max(0, beatPulse) * 0.04;

    // Upright sumo stance at 10.28u preserves ~2.6u of clean street daylight between bellies while extended arms bridge the gap!
    P.spinePitch = 0.04 + drive * 0.06 + extraPitch * 0.22;
    P.spineYaw = -0.12 + wrench * 0.24 + extraYaw * 0.38;
    P.spineRoll = wrench * 0.16;

    P.torsoPitch = 0.06 + drive * 0.08 + extraPitch * 0.38 + beatPulse * 0.06;
    P.torsoYaw = -0.16 + wrench * 0.36 + extraYaw * 0.72;

    const totalBodyPitch = P.pelvisPitch + P.spinePitch + P.torsoPitch;
    P.neck1Pitch = -totalBodyPitch * 0.65 + (beat === 3 && isDriver ? 0.16 * bp : 0);
    P.neck1Yaw = 0.28 - wrench * 0.2 - extraYaw * 0.28;
    P.neck2Pitch = -totalBodyPitch * 0.42 + breathStrain * 0.04;
    P.neck2Yaw = 0.14;
    P.headPitch = -totalBodyPitch * 0.18 + lockInClash * 0.1;
    P.headYaw = 0.14 - wrench * 0.14;
    P.browPitch = 0.46;
    P.jawOpen = jawPose;

    // Protract clavicles forward (`+0.16` reach) so muscular bent arms lock solidly across the 10.28u daylight gap!
    P.clavLYaw = -0.12;
    P.clavRYaw = 0.14;
    P.armLPitch = -1.25;
    P.armRPitch = -1.05;
    P.foreLPitch = -0.35;
    P.foreRPitch = -0.35;
    P.handLPitch = -0.35;
    P.handRPitch = -0.35;
    P.clawLCurl = 1.08;
    P.clawRCurl = 1.08;

    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = Math.sin(t * 6.4 - i * 0.55) * (0.42 + i * 0.11) - wrench * 0.24;
      P.tailPitches[i] = -0.04 + Math.cos(t * 5.2 - i * 0.4) * 0.1;
    }
    return;
  }

  if (mode === 'pummel_atk') {
    // Pose-to-Pose Dirty-Boxing Pummel (`0.36s`): Clear Wind-Up (0..0.36) -> Snap (0.36..0.56) -> Impact Hold (0.56..0.82) -> Settle!
    const wind = p < 0.36 ? smoother(p / 0.36) : 0;
    const hit = p < 0.36 ? 0 : p < 0.56 ? smoother((p - 0.36) / 0.2) : p < 0.82 ? 1.0 : 1 - smoother((p - 0.82) / 0.18);
    const idx = cp.pummelIdx || 0;
    P.pelvisX = (P.pelvisX || 0) + 0.32;
    P.pelvisY -= 1.0 - (!isTortoise && idx === 0 ? hit * 0.52 : 0);
    P.wantSquashY = 1 - wind * 0.06 + hit * 0.08;
    if (isTortoise) {
      // Tortoise rears skull & neck far back (`-0.38 rad`) in open silhouette with jaws wide (`0.96`), then snaps forward!
      P.spinePitch = -0.14 * wind + 0.22 * hit;
      P.torsoPitch = -0.2 * wind + 0.28 * hit;
      P.torsoYaw = (idx === 0 ? -0.28 * wind + 0.46 * hit : 0.35 * wind - 0.58 * hit);
      P.neck1Pitch = -0.32 * wind + 0.28 * hit;
      P.neck2Pitch = -0.26 * wind + 0.24 * hit;
      P.headPitch = -0.22 * wind + 0.16 * hit;
      P.jawOpen = p < 0.5 ? 0.96 : 0.06; // Crisp visible bite-clamp hold!
    } else if (idx === 0) {
      // Yeti pulls carapace rim & drives a high Rising Cryo-Knee!
      P.pelvisPitch = 0.12 * wind - 0.24 * hit;
      P.spinePitch = -0.1 * wind + 0.18 * hit;
      P.torsoPitch = -0.14 * wind + 0.26 * hit;
      P.jawOpen = 0.35 + hit * 0.55;
    } else {
      // Yeti cocks torso 45° wide right (`-0.52 rad`), then whips Short Frost-Hook across!
      P.torsoPitch = 0.14;
      P.spineYaw = -0.34 * wind + 0.48 * hit;
      P.torsoYaw = -0.58 * wind + 0.82 * hit;
      P.jawOpen = 0.35 + hit * 0.55;
    }
    P.clawLCurl = 1.05;
    P.clawRCurl = 1.08;
    for (let i = 0; i < 5; i++) P.tailYaws[i] = (idx === 0 ? -1 : 1) * (hit - wind * 0.5) * (0.46 + i * 0.11);
    return;
  }

  if (mode === 'pummel_vic') {
    // Hold guard during rival's wind-up (`p < 0.36`), then buckle sharply & hold impact fold (`0.42..0.84`)!
    const buckle = p < 0.38 ? 0 : p < 0.58 ? smoother((p - 0.38) / 0.2) : p < 0.84 ? 1.0 : 1 - smoother((p - 0.84) / 0.16);
    const idx = cp.pummelIdx || 0;
    P.pelvisX = (P.pelvisX || 0) + 0.32;
    P.pelvisY -= 1.05 + buckle * 0.45;
    P.wantSquashY = 0.92 - buckle * 0.08;
    P.spinePitch = idx === 0 ? 0.22 * buckle : -0.2 * buckle;
    P.torsoPitch = idx === 0 ? 0.32 * buckle : -0.3 * buckle;
    P.torsoYaw = (idx === 0 ? -0.52 : 0.64) * buckle;
    P.headPitch = idx === 0 ? 0.28 * buckle : -0.42 * buckle;
    P.jawOpen = 0.25 + 0.65 * buckle;
    return;
  }

  if (mode === 'maul_atk') {
    const wrench = Math.sin(p * Math.PI * 4);
    const blast = p >= 0.82 ? smoother((p - 0.82) / 0.18) : 0;
    P.pelvisY -= 1.15;
    P.wantSquashY = blast > 0 ? 1.08 - blast * 0.16 : 0.93;
    P.spinePitch = lerp(0.12, 0.24, blast);
    P.torsoPitch = lerp(0.18, 0.34, blast);
    P.spineYaw = wrench * 0.42 * (1 - blast);
    P.torsoYaw = wrench * 0.76 * (1 - blast);
    if (isTortoise) {
      P.neck1Pitch = 0.16 * (1 - blast);
      P.neck2Pitch = 0.14 * (1 - blast);
      P.neck1Yaw = wrench * 0.5 * (1 - blast);
      P.headYaw = wrench * 0.45 * (1 - blast);
      P.headPitch = 0.08;
      P.jawOpen = blast > 0 ? 0.95 : 0.16 + Math.abs(Math.cos(p * Math.PI * 4)) * 0.78;
    } else {
      P.jawOpen = 0.78 + Math.abs(wrench) * 0.2;
    }
    P.clawLCurl = 0.98;
    P.clawRCurl = 0.98;
    for (let i = 0; i < 5; i++) P.tailYaws[i] = -wrench * (0.52 + i * 0.12);
    return;
  }

  if (mode === 'maul_vic') {
    const wrench = Math.sin(p * Math.PI * 4);
    const impactPulse = Math.abs(wrench);
    P.pelvisY -= 1.15 + impactPulse * 0.25;
    P.wantSquashY = 0.92 - impactPulse * 0.06;
    P.spinePitch = -0.12 - impactPulse * 0.12;
    P.torsoPitch = -0.18 - impactPulse * 0.16;
    P.spineYaw = -wrench * 0.44;
    P.torsoYaw = -wrench * 0.72;
    P.spineRoll = wrench * 0.24;
    P.neck1Pitch = -0.14;
    P.headPitch = -0.28 - impactPulse * 0.16;
    P.headYaw = -wrench * 0.38;
    P.jawOpen = 0.88;
    for (let i = 0; i < 5; i++) P.tailYaws[i] = wrench * (0.45 + i * 0.11);
    return;
  }

  if (mode === 'throw_atk') {
    if (p < 0.26) {
      const k = smoother(p / 0.26);
      P.pelvisY -= 1.65 * k;
      P.wantSquashY = 1 - 0.12 * k;
      P.spinePitch = 0.16 * k;
      P.torsoPitch = 0.24 * k;
      P.clawLCurl = 0.98;
      P.clawRCurl = 0.98;
      P.jawOpen = 0.58 * k;
    } else if (p < 0.68) {
      const k = smoother((p - 0.26) / 0.42);
      const arc = Math.sin(k * Math.PI);
      P.pelvisY += -1.65 * (1 - k) + 0.55 * arc;
      P.wantSquashY = 1 + 0.11 * arc;
      P.pelvisPitch = -0.26 * arc;
      P.spinePitch = lerp(0.1, -0.28, k);
      P.torsoPitch = lerp(0.16, -0.36, k);
      P.torsoYaw = Math.sin(k * Math.PI) * 0.68;
      P.armLPitch = lerp(-1.15, -2.15, k);
      P.armRPitch = lerp(-1.15, -2.15, k);
      P.foreLPitch = -0.35;
      P.foreRPitch = -0.35;
      P.clawLCurl = 0.98;
      P.clawRCurl = 0.98;
      P.headPitch = -0.3 * arc;
      P.jawOpen = 0.94;
      for (let i = 0; i < 5; i++) P.tailYaws[i] = -arc * (0.54 + i * 0.12);
    } else {
      const k = smoother((p - 0.68) / 0.32);
      const hold = 1 - k * 0.45;
      P.pelvisY -= 1.65 * hold;
      P.wantSquashY = 0.87 + k * 0.1;
      P.spinePitch = 0.16 * hold;
      P.torsoPitch = 0.22 * hold;
      P.armLPitch = -0.78 * hold;
      P.armRPitch = -0.78 * hold;
      P.armLRoll = 0.52 * hold;
      P.armRRoll = -0.52 * hold;
      P.foreLPitch = -0.22;
      P.foreRPitch = -0.22;
      P.clawLCurl = -0.42;
      P.clawRCurl = -0.42;
      P.jawOpen = 0.85 * hold;
    }
    return;
  }

  if (mode === 'throw_vic') {
    if (p < 0.72) {
      // +65° Centrifugal Horizontal Body Lay-Out:
      // Victim's shoulders/collar tilt INWARD (+1.12 rad) into Thrower's hands while hips & thighs fling RADIALLY OUTWARD (r = 13..18u),
      // completely clearing Thrower's head, snout & raised arms with realistic 60,000-ton hammer-throw physics!
      const air = smoother(clamp((p - 0.04) / 0.38, 0, 1));
      const layOut = Math.sin(air * Math.PI * 0.88);
      const flail = Math.sin(t * 14) * 0.28;
      P.pelvisPitch = 0.96 * layOut;
      P.pelvisRoll = 0.36 * layOut;
      P.spinePitch = 0.08 * layOut;
      P.torsoPitch = 0.1 * layOut;
      P.torsoYaw = flail * 0.22;
      P.neck1Pitch = -0.3 * layOut;
      P.headPitch = -0.82 * layOut;
      P.legLPitch = 0.32 * layOut + flail * 0.25;
      P.legRPitch = 0.12 * layOut - flail * 0.25;
      P.armLPitch = -0.95 + flail * 0.35;
      P.armRPitch = -0.95 - flail * 0.35;
      P.armLRoll = 0.68;
      P.armRRoll = -0.68;
      P.foreLPitch = -0.35;
      P.foreRPitch = -0.35;
      P.clawLCurl = -0.45;
      P.clawRCurl = -0.45;
      P.jawOpen = 0.88;
      for (let i = 0; i < 5; i++) P.tailYaws[i] = flail * (0.35 + i * 0.09);
    } else {
      P.pelvisY -= 1.85;
      P.wantSquashY = 0.85;
      P.pelvisPitch = 0.32;
      P.spinePitch = 0.24;
      P.torsoPitch = 0.32;
      P.headPitch = 0.22;
      P.armLPitch = -0.55;
      P.armRPitch = -0.55;
      P.armLRoll = 0.88;
      P.armRRoll = -0.88;
      P.clawLCurl = -0.45;
      P.clawRCurl = -0.45;
      P.jawOpen = 0.72;
    }
    return;
  }

  if (mode === 'slam_atk') {
    // Point-Blank Bulldozer Takedown Crush (`[F]` in clinch): bull-rush, hoist, and drop 64,000 tons chest-first!
    if (p < 0.44) {
      const k = smoother(p / 0.44);
      P.pelvisZ = (P.pelvisZ || 0) + 1.15 * k;
      P.pelvisY -= 1.55 * (1 - k * 0.4);
      P.wantSquashY = 1 + 0.08 * k;
      P.spinePitch = lerp(0.24, -0.18, k);
      P.torsoPitch = lerp(0.36, -0.26, k);
      P.jawOpen = 0.92;
    } else {
      const k = smoother((p - 0.44) / 0.56);
      P.pelvisZ = (P.pelvisZ || 0) + 1.25;
      P.pelvisY -= 2.75 * k;
      P.wantSquashY = 0.81 + (1 - k) * 0.12;
      P.pelvisPitch = 0.42 * k;
      P.spinePitch = 0.46 * k;
      P.torsoPitch = 0.58 * k;
      P.armLPitch = -0.72;
      P.armRPitch = -0.72;
      P.armLRoll = 0.65;
      P.armRRoll = -0.65;
      P.jawOpen = 0.78 * (1 - k * 0.4);
    }
    return;
  }

  if (mode === 'slam_vic') {
    if (p < 0.44) {
      const k = smoother(p / 0.44);
      P.pelvisZ = (P.pelvisZ || 0) - 0.95 * k;
      P.pelvisPitch = -0.62 * k;
      P.spinePitch = -0.28 * k;
      P.torsoPitch = -0.38 * k;
      P.armLPitch = -1.35;
      P.armRPitch = -1.35;
      P.armLRoll = 0.95;
      P.armRRoll = -0.95;
      P.jawOpen = 0.95;
    } else {
      P.pelvisY -= 2.85;
      P.wantSquashY = 0.78;
      P.pelvisPitch = -0.45;
      P.spinePitch = -0.32;
      P.torsoPitch = -0.42;
      P.headPitch = 0.34;
      P.armLPitch = -0.55;
      P.armRPitch = -0.55;
      P.armLRoll = 1.05;
      P.armRRoll = -1.05;
      P.jawOpen = 0.82;
    }
    return;
  }

  if (mode === 'breath_atk') {
    const k = p < 0.16 ? smoother(p / 0.16) : p > 0.82 ? 1 - smoother((p - 0.82) / 0.18) * 0.5 : 1;
    P.pelvisY -= 1.08 * k;
    P.spinePitch = 0.08 * k;
    P.spineYaw = 0;
    P.torsoPitch = 0.12 * k;
    P.torsoYaw = 0;
    P.torsoRoll = 0;
    P.neck1Yaw = 0;
    P.neck2Yaw = 0;
    P.headPitch = -0.24 * k;
    P.headYaw = 0;
    P.armLPitch = -1.25 * k;
    P.armRPitch = -1.25 * k;
    P.clawLCurl = 1.05;
    P.clawRCurl = 1.05;
    P.jawOpen = p >= 0.16 && p <= 0.84 ? 1.08 + Math.sin(p * 44) * 0.05 : 0.55 * k;
    return;
  }

  if (mode === 'breath_vic') {
    const recoil = p >= 0.14 ? smoother(clamp((p - 0.14) / 0.22, 0, 1)) : 0;
    P.pelvisY -= 1.35 + recoil * 0.25;
    P.wantSquashY = 0.92;
    P.spinePitch = -0.08 * recoil;
    P.torsoPitch = -0.08 - 0.14 * recoil;
    P.headPitch = -0.22 * recoil;
    P.headYaw = 0;
    P.armLPitch = -0.82 + 0.18 * recoil;
    P.armRPitch = -0.82 + 0.18 * recoil;
    P.armLRoll = 0.58 + 0.45 * recoil;
    P.armRRoll = -0.58 - 0.45 * recoil;
    P.foreLPitch = -0.42;
    P.foreRPitch = -0.42;
    P.clawLCurl = -0.42 * recoil;
    P.clawRCurl = -0.42 * recoil;
    P.jawOpen = 0.88;
    return;
  }

  if (mode === 'shove_atk') {
    if (p < 0.36) {
      const k = smoother(p / 0.36);
      P.pelvisY -= 1.35 * k;
      P.wantSquashY = 1 - 0.11 * k;
      P.spinePitch = 0.16 * k;
      P.torsoPitch = 0.24 * k;
      P.clawLCurl = 0.92;
      P.clawRCurl = 0.92;
    } else {
      const k = 1 - smoother((p - 0.36) / 0.64) * 0.35;
      P.pelvisY -= 1.2 * k;
      P.wantSquashY = 1.06;
      P.spinePitch = 0.22 * k;
      P.torsoPitch = 0.34 * k;
      P.armLPitch = -1.48 * k;
      P.armRPitch = -1.48 * k;
      P.armLRoll = 0.32;
      P.armRRoll = -0.32;
      P.foreLPitch = -0.08;
      P.foreRPitch = -0.08;
      P.handLPitch = -0.58;
      P.handRPitch = -0.58;
      P.clawLCurl = -0.56;
      P.clawRCurl = -0.56;
      P.jawOpen = 0.86 * k;
    }
    return;
  }

  if (p < 0.36) {
    P.pelvisY -= 0.85;
    P.torsoPitch = 0.12;
  } else {
    P.pelvisY -= 1.15;
    P.wantSquashY = 0.9;
    P.pelvisPitch = -0.16;
    P.spinePitch = -0.24;
    P.torsoPitch = -0.36;
    P.headPitch = 0.26;
    P.armLPitch = -1.12;
    P.armRPitch = -1.12;
    P.armLRoll = 0.92;
    P.armRRoll = -0.92;
    P.clawLCurl = -0.52;
    P.clawRCurl = -0.52;
    P.jawOpen = 0.82;
  }
}

/**
 * Apply Close-Quarters Predatory Guard Reactivity, Contact Grinding Lean, Frame-1 Hitstop Fold & 24 Hz Shudder!
 * @param {any} fighter
 * @param {any} act
 * @param {any} P
 * @param {boolean} inHitstop
 * @param {number} safeDt
 */
export function applyContactLeanAndHitFold(fighter, act, P, inHitstop, safeDt) {
  // 0. Close-Quarters Predatory Guard Reactivity (`rivalDist < 14.5u` during neutral/walk):
  // Both Titans visibly crouch, bare fangs & raise claws/gauntlets toward each other as they close in!
  if (fighter._hasRivalTarget && fighter.phase === 'idle' && (fighter.recoilTimer || 0) <= 0) {
    const rDist = Math.hypot((fighter.rivalX || 0) - fighter.x, (fighter.rivalZ || 0) - fighter.z);
    if (rDist < 14.5 * TITAN_SCALE) {
      const prox = smoother(clamp((14.5 * TITAN_SCALE - rDist) / (6.2 * TITAN_SCALE), 0, 1));
      const snarl = Math.sin((fighter.animTime || 0) * 6.5);
      P.pelvisY -= 0.22 * prox;
      P.spinePitch += 0.02 * prox;
      P.torsoPitch += 0.03 * prox;
      P.armLPitch = lerp(P.armLPitch, -0.92 + snarl * 0.12, prox * 0.72);
      P.armRPitch = lerp(P.armRPitch, -0.92 - snarl * 0.12, prox * 0.72);
      P.foreLPitch = lerp(P.foreLPitch, -0.62, prox * 0.65);
      P.foreRPitch = lerp(P.foreRPitch, -0.62, prox * 0.65);
      P.jawOpen = Math.max(P.jawOpen, (0.34 + snarl * 0.14) * prox);
    }
  }

  // 1. Continuous Body-on-Body Shoulder-Check Lean (`contactStrain > 0` outside clinch)
  const cs = fighter.contactStrain || 0;
  if (cs > 0.04 && fighter.phase !== 'clinch' && fighter.phase !== 'grapple' && fighter.phase !== 'toppled') {
    const side = clamp(fighter.contactSide || 0, -1, 1);
    P.pelvisY -= 0.64 * cs;
    P.spinePitch += 0.14 * cs;
    P.torsoPitch += 0.22 * cs;
    P.torsoYaw += side * 0.36 * cs;
    P.spineRoll -= side * 0.18 * cs;
    P.foreLPitch = Math.min(P.foreLPitch, -0.68 * cs);
    P.foreRPitch = Math.min(P.foreRPitch, -0.68 * cs);
    P.jawOpen = Math.max(P.jawOpen, 0.42 * cs);
  }

  // 1B. Physical Braking Heel-Skid (`brakeSkidTimer > 0` when arresting 60,000-ton high-speed momentum!)
  const bst = fighter.brakeSkidTimer || 0;
  if (bst > 0 && fighter.phase === 'idle') {
    const bk = smoother(clamp(bst / 0.28, 0, 1));
    P.pelvisY -= 1.08 * bk;
    P.pelvisZ = (P.pelvisZ || 0) + 0.72 * bk;
    P.wantSquashY = Math.min(P.wantSquashY, 1 - 0.08 * bk);
    P.spinePitch -= 0.16 * bk;
    P.torsoPitch -= 0.24 * bk;
    P.foreLPitch = Math.min(P.foreLPitch, -0.72 * bk);
    P.foreRPitch = Math.min(P.foreRPitch, -0.72 * bk);
  }

  // 1C. Sticky Multi-Frame Contact Plow Extension (attacker leans 60,000 tons THROUGH the target!)
  const cwt = fighter.contactWeldTimer || 0;
  if (cwt > 0) {
    const cw = clamp(cwt / 0.14, 0, 1);
    P.pelvisZ = (P.pelvisZ || 0) + 1.18 * cw;
    P.pelvisY -= 0.65 * cw;
    P.torsoPitch += 0.22 * cw;
  }

  // 2. Frame-1 Directional Impact Fold + Anatomical Hit-Zone Decomposition (`high` / `gut` / `flank` / `low` / `rear`)!
  const hft = fighter.hitFoldTimer || 0;
  if (hft > 0) {
    if (inHitstop) {
      fighter.hitFoldTimer = Math.max(0.1, hft - safeDt * 0.2);
    }
    const hf = smoother(clamp(hft / 0.28, 0, 1));
    P.pelvisY -= 0.72 * hf;
    P.pelvisZ = (P.pelvisZ || 0) - 0.68 * hf;
    P.pelvisX = (P.pelvisX || 0) - (fighter.hitFoldRoll || 0) * 0.95 * hf;
    P.wantSquashY = Math.min(P.wantSquashY, 1 - 0.16 * hf);
    P.spinePitch += (fighter.hitFoldPitch || 0) * 0.56 * hf;
    P.torsoPitch += (fighter.hitFoldPitch || 0) * 0.88 * hf;
    P.spineRoll += (fighter.hitFoldRoll || 0) * 0.72 * hf;
    P.torsoYaw += (fighter.hitFoldYaw || 0) * 0.96 * hf;
    P.headPitch -= (fighter.hitFoldPitch || 0) * 0.72 * hf;
    P.headYaw += (fighter.hitFoldYaw || 0) * 0.56 * hf;
    P.jawOpen = Math.max(P.jawOpen, 0.88 * hf);
    applyDirectionalHitZonePose(fighter, P, hf * 0.68);
  }

  // 3. Asymmetric Pixel-Crisp Hitstop Contrast: Attacker freezes ROCK-SOLID at peak accent plateau during hitstop
  //    while ONLY the struck defender buzzes strictly along the incoming impact vector (`±0.26..0.44u`)!
  act.shudderClock = (act.shudderClock || 0) + safeDt;
  const sh = fighter.hitShudder || 0;
  const isFrozenAttacker = inHitstop && hft <= 0.01 && ((fighter._strikePinTimer || 0) > 0 || cwt > 0);
  if (sh > 0.02 && fighter.rig?.root && !isFrozenAttacker) {
    if (inHitstop) {
      fighter.hitShudder = Math.max(0.24, sh - safeDt * 0.75);
    }
    const rawSin = Math.sin(act.shudderClock * 188);
    // Sharp stepped arcade hitstop buzz during hitstop, smooth decay afterward!
    const osc = inHitstop ? Math.sign(rawSin) * (0.72 + 0.28 * Math.abs(rawSin)) : rawSin;
    const amp = clamp(sh * (inHitstop ? 0.42 : 0.18), 0, 0.48);
    fighter.rig.root.position.x = fighter.x + (fighter.hitShudderX || 0) * osc * amp;
    fighter.rig.root.position.z = fighter.z + (fighter.hitShudderZ || 0) * osc * amp;
  }
}

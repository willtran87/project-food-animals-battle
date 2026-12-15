// @ts-check
/**
 * Studio-Crisp Keyframe Timing Curves, Proximal-to-Distal Kinematic Whip Chain,
 * 24–30 Hz Pixel-Art Pose Cadence ("Stepped on 2s"), Phase-Aware Joint Stiffness,
 * 2–3 Frame Directional 3D Limb Smears, and Hit-Zone Reaction Decomposition (`src/titans/anim-curves.js`).
 */
import { clamp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';

/**
 * Quantize continuous time or normalized progress to a crisp pixel-art frame rate (`24 Hz` = animation on 2.5s,
 * `30 Hz` = animation on 2s) so 1px pixel-art outlines in `pixel.js` lock cleanly without 60 Hz sub-texel crawl.
 *
 * @param {number} val
 * @param {number} steps
 */
export function stepQuantize(val, steps) {
  if (steps <= 1) return val;
  return Math.round(val * steps) / steps;
}

/**
 * Compute pixel-art stepped `animTime` and `pNorm` for pose evaluation.
 * Keeps `active` release frames, `clinch`/`grapple` coupled IK, and high-speed sprint strides smooth at 60 Hz,
 * while stepping `idle` stances, `tell` coils, `recovery` settles, and `victory` loops on crisp 24–30 Hz holds.
 *
 * @param {any} fighter
 * @param {number} rawPNorm
 * @param {number} speed
 * @returns {{ evalPNorm: number, evalTime: number, isSteppedPhase: boolean }}
 */
export function getPixelSteppedPoseTiming(fighter, rawPNorm, speed) {
  const phase = fighter.phase;
  const rawTime = fighter.animTime || 0;
  if (
    phase === 'clinch' ||
    phase === 'grapple' ||
    phase === 'power_attacker' ||
    phase === 'power_victim' ||
    fighter.cinePose
  ) {
    return { evalPNorm: rawPNorm, evalTime: rawTime, isSteppedPhase: false };
  }

  // `active` strike snap uses 60 Hz across the 2-frame release (0..0.24), then locks crisp 30 Hz accent holds!
  if (phase === 'active') {
    if (rawPNorm < 0.24) {
      return { evalPNorm: rawPNorm, evalTime: rawTime, isSteppedPhase: false };
    }
    const dur = Math.max(0.08, fighter.phaseDur || 0.22);
    const steps = Math.max(4, Math.round(dur * 30));
    return {
      evalPNorm: stepQuantize(rawPNorm, steps),
      evalTime: Math.floor(rawTime * 30) / 30,
      isSteppedPhase: true,
    };
  }

  // `tell` & `recovery`: crisp 24 Hz ("on 2s/2.5s") hand-keyed sprite-fighter cadence
  if (phase === 'tell' || phase === 'recovery') {
    const dur = Math.max(0.1, fighter.phaseDur || 0.35);
    const fps = phase === 'tell' ? 24 : 26;
    const steps = Math.max(4, Math.round(dur * fps));
    return {
      evalPNorm: stepQuantize(rawPNorm, steps),
      evalTime: Math.floor(rawTime * fps) / fps,
      isSteppedPhase: true,
    };
  }

  // `commit`: taut anticipation hold at 30 Hz
  if (phase === 'commit') {
    const dur = Math.max(0.06, fighter.phaseDur || 0.16);
    const steps = Math.max(3, Math.round(dur * 30));
    return {
      evalPNorm: stepQuantize(rawPNorm, steps),
      evalTime: Math.floor(rawTime * 30) / 30,
      isSteppedPhase: true,
    };
  }

  // Neutral `idle` / `brace`: blend smoothly from 24 Hz stepped idle holds into 60 Hz continuous locomotion
  // across `speed = 0.5..3.3` while keeping `isSteppedPhase: false` so 2nd-order mass-spring inertia stays live at rest!
  if ((phase === 'idle' || phase === 'brace') && speed < 3.3) {
    const blend60 = smoother(clamp((speed - 0.5) / 2.8, 0, 1));
    const stepped24 = Math.floor(rawTime * 24) / 24;
    return {
      evalPNorm: rawPNorm,
      evalTime: lerp(stepped24, rawTime, blend60),
      isSteppedPhase: false,
    };
  }

  return { evalPNorm: rawPNorm, evalTime: rawTime, isSteppedPhase: false };
}

/**
 * Anticipation Coil-Hold Curve (`0 -> 1.0 -> frozen taut plateau`):
 * Drives proximal-to-distal wind-up (`lag`), reaching 100% coil at `holdStart` (default `0.76`)
 * and holding a rock-steady anticipation silhouette across `[holdStart..1.0]` before release!
 *
 * @param {number} windT
 * @param {number} [lag=0]
 * @param {number} [holdStart=0.76]
 */
export function coilHold(windT, lag = 0, holdStart = 0.76) {
  const span = Math.max(0.12, holdStart - lag);
  const u = clamp((windT - lag) / span, 0, 1);
  // Crisp ease-out into a firm frozen anticipation hold
  return 1 - Math.pow(1 - smoother(u), 1.45);
}

/**
 * 4-Stage Fighting-Game Ballistic Strike Curve (`Release -> Impact Accent Plateau -> Micro-Settle`):
 *  1. Proximal-to-distal delay `lag` (`hips 0.00 -> spine 0.05 -> torso 0.10 -> shoulder 0.15 -> forearm/claw 0.21`)
 *  2. Violent 2-frame ballistic snap from `0 -> 1.0` across `snapSpan` (`~0.19` of `active`)
 *  3. Flat Impact Accent Plateau at `1.0` (+ subtle `0.035` impact bite) across `[lag + snapSpan .. plateauEnd]`
 *     so the peak strike silhouette stamps cleanly onto the screen for 3–5 frames!
 *  4. Slight weighted follow-through settle (`1.0 -> 0.94`) at the tail end of `active` into `recovery`.
 *
 * @param {number} pNorm
 * @param {number} [lag=0]
 * @param {number} [plateauEnd=0.68]
 */
export function crispStrike(pNorm, lag = 0, plateauEnd = 0.68) {
  const t = clamp(pNorm, 0, 1);
  if (t <= lag) return 0;
  const snapSpan = 0.19;
  const snapEnd = Math.min(0.88, lag + snapSpan);
  if (t < snapEnd) {
    const u = (t - lag) / Math.max(0.04, snapEnd - lag);
    // Cubic-quartic ballistic snap: crosses 85% of distance in the first half!
    return 1 - Math.pow(1 - u, 3.8);
  }
  const holdEnd = Math.max(snapEnd + 0.14, plateauEnd);
  if (t <= holdEnd) {
    const h = (t - snapEnd) / Math.max(0.05, holdEnd - snapEnd);
    return 1.0 + Math.sin(h * Math.PI) * 0.038;
  }
  const tail = (t - holdEnd) / Math.max(0.05, 1 - holdEnd);
  return lerp(1.0, 0.95, smoother(tail));
}

/**
 * Compute phase-aware body & limb tracking stiffness so `active` strikes snap onto authored keyframes
 * in 1–2 frames (`kLimb = 68`, zero mush!) while `recovery` and `idle` retain heavy 100,000-ton spring follow-through.
 *
 * @param {any} fighter
 * @param {boolean} inHitstop
 * @returns {{ kBody: number, kLimb: number, useDirectSnap: boolean }}
 */
export function getPhaseJointStiffness(fighter, inHitstop) {
  if (inHitstop) {
    return { kBody: 54, kLimb: 66, useDirectSnap: true };
  }
  const phase = fighter.phase;
  if (phase === 'active') {
    return { kBody: 52, kLimb: 68, useDirectSnap: true };
  }
  if (phase === 'commit') {
    return { kBody: 36, kLimb: 48, useDirectSnap: true };
  }
  if ((fighter.hitFoldTimer || 0) > 0.08 || (fighter.recoilTimer || 0) > 0.15) {
    return { kBody: 46, kLimb: 56, useDirectSnap: true };
  }
  if (phase === 'tell') {
    return { kBody: 28, kLimb: 36, useDirectSnap: false };
  }
  return { kBody: 22, kLimb: 27, useDirectSnap: false };
}

/**
 * Apply 2–3 frame volume-preserving directional 3D Smear Stretch on high-velocity striking limbs
 * during peak angular acceleration (`phase === 'active'`, `pNorm in [0.03, 0.31]`, outside hitstop).
 * Always resets all smeared joints cleanly back to `(1, 1, 1)` outside the smear window.
 *
 * @param {any} fighter
 * @param {any} J
 * @param {number} pNorm
 * @param {boolean} inHitstop
 */
export function applyDirectionalLimbSmears(fighter, J, pNorm, inHitstop) {
  if (!J) return;
  const mv = fighter.currentMove;
  const isTortoiseSaucer = fighter.spec?.id === 'sandwich_tortoise' && mv?.kind === 'apex_starter';

  // Reset baseline scales first so no joint ever gets stuck stretched
  if (J.forearmL) J.forearmL.scale.set(1, 1, 1);
  if (J.forearmR) J.forearmR.scale.set(1, 1, 1);
  if (J.handL) J.handL.scale.set(1, 1, 1);
  if (J.handR) J.handR.scale.set(1, 1, 1);
  if (J.tail3) J.tail3.scale.set(1, 1, 1);
  if (J.tail4) J.tail4.scale.set(1, 1, 1);
  if (J.tail5) J.tail5.scale.set(1, 1, 1);

  if (
    !fighter.isAlive ||
    inHitstop ||
    isTortoiseSaucer ||
    fighter.phase !== 'active' ||
    !mv ||
    mv.kind === 'breath' ||
    mv.kind === 'clinch_attempt' ||
    pNorm < 0.03 ||
    pNorm > 0.31
  ) {
    return;
  }

  // Crisp 2–3 frame bell peaking at pNorm = 0.14 (peak angular velocity before impact plateau!)
  const bell = Math.sin(((pNorm - 0.03) / 0.28) * Math.PI);
  if (bell <= 0.02) return;

  const id = fighter.spec?.id;
  const isTailWhip = mv.kind === 'heavy' && (id === 'sandwich_tortoise' || id === 'boba_basilisk');
  if (isTailWhip) {
    // Stretch distal tail segments & ankylosaur/boba tail club along swing arc (`+Z/-Z` length & `+X` lateral smear)
    const lenS = 1 + 0.26 * bell;
    const latS = 1 + 0.18 * bell;
    const vertS = 1 / Math.sqrt(lenS * latS);
    if (J.tail3) J.tail3.scale.set(latS, vertS, lenS * 0.96);
    if (J.tail4) J.tail4.scale.set(latS * 1.04, vertS, lenS);
    if (J.tail5) J.tail5.scale.set(latS * 1.08, vertS, lenS * 1.05);
    return;
  }

  const stretch = 1 + (mv.kind === 'heavy' || mv.id === 'combo_finisher' || mv.id === 'launcher' ? 0.28 : 0.22) * bell;
  const ortho = 1 / Math.sqrt(stretch);
  const useLeft =
    mv.id === 'light_2' ||
    mv.id === 'combo_finisher' ||
    mv.id === 'riposte' ||
    mv.id === 'dash_attack' ||
    mv.kind === 'heavy' ||
    mv.kind === 'charge_heavy' ||
    mv.kind === 'apex_starter';
  const useRight =
    mv.id !== 'light_2' ||
    mv.id === 'combo_finisher' ||
    mv.id === 'riposte' ||
    mv.kind === 'heavy' ||
    mv.kind === 'charge_heavy' ||
    mv.kind === 'apex_starter';

  if (useLeft && J.forearmL) {
    J.forearmL.scale.set(ortho, stretch, ortho);
    if (J.handL) J.handL.scale.set(ortho * 1.04, stretch * 1.04, ortho * 1.04);
  }
  if (useRight && J.forearmR) {
    J.forearmR.scale.set(ortho, stretch, ortho);
    if (J.handR) J.handR.scale.set(ortho * 1.04, stretch * 1.04, ortho * 1.04);
  }
}

/**
 * Apply anatomically distinct Directional Hit-Zone Reactions (`high`, `gut`, `flank`, `low`, `rear`)
 * onto pose `P` during `hitFoldTimer > 0` or `recoilTimer > 0` so blows read with unmistakable body language.
 *
 * @param {any} fighter
 * @param {any} P
 * @param {number} weight
 */
export function applyDirectionalHitZonePose(fighter, P, weight) {
  if (weight <= 0.01) return;
  const zone = fighter._lastHitZone || 'gut';
  const side = fighter._lastHitSide || (fighter.slot % 2 === 0 ? -1 : 1);

  if (zone === 'high') {
    // Jaw / Skull Hook: Crisp chin-whip & lateral shoulder roll while keeping feet planted (zero Matrix limbo!)
    P.pelvisY -= 0.42 * weight;
    P.spinePitch -= 0.12 * weight;
    P.torsoPitch -= 0.18 * weight;
    P.torsoYaw += side * 0.44 * weight;
    P.neck1Pitch -= 0.16 * weight;
    P.headPitch -= 0.26 * weight;
    P.headYaw += side * 0.54 * weight;
    P.headRoll += side * 0.22 * weight;
    P.armLPitch = lerp(P.armLPitch, -0.82, weight * 0.65);
    P.armRPitch = lerp(P.armRPitch, -0.72, weight * 0.65);
    P.armLRoll = lerp(P.armLRoll, 0.68, weight * 0.65);
    P.armRRoll = lerp(P.armRRoll, -0.68, weight * 0.65);
    P.jawOpen = Math.max(P.jawOpen, 0.92 * weight);
  } else if (zone === 'low') {
    // Low Tail-Sweep / Leg-Chop: Sudden hip drop & asymmetric knee/pelvis buckle while upper torso pitches forward!
    P.pelvisY -= 1.48 * weight;
    P.pelvisX = (P.pelvisX || 0) + side * 0.85 * weight;
    P.pelvisRoll += side * 0.34 * weight;
    P.spinePitch += 0.28 * weight;
    P.torsoPitch += 0.36 * weight;
    P.torsoRoll -= side * 0.24 * weight;
    P.headPitch -= 0.22 * weight;
    P.armLPitch = lerp(P.armLPitch, -0.72, weight * 0.65);
    P.armRPitch = lerp(P.armRPitch, -0.72, weight * 0.65);
    P.jawOpen = Math.max(P.jawOpen, 0.76 * weight);
  } else if (zone === 'flank') {
    // Broadside Rib / Flank Smash: Sharp lateral C-bend of spine & ribs away from impact + protective inner elbow tuck!
    P.pelvisY -= 0.82 * weight;
    P.pelvisX = (P.pelvisX || 0) + side * 1.15 * weight;
    P.spineRoll += side * 0.36 * weight;
    P.torsoRoll += side * 0.42 * weight;
    P.torsoYaw += side * 0.64 * weight;
    P.headYaw += side * 0.48 * weight;
    P.headRoll += side * 0.26 * weight;
    if (side > 0) {
      P.armRPitch = lerp(P.armRPitch, -0.55, weight * 0.8);
      P.armRRoll = lerp(P.armRRoll, -0.18, weight * 0.8);
      P.armLPitch = lerp(P.armLPitch, -1.35, weight * 0.75);
    } else {
      P.armLPitch = lerp(P.armLPitch, -0.55, weight * 0.8);
      P.armLRoll = lerp(P.armLRoll, 0.18, weight * 0.8);
      P.armRPitch = lerp(P.armRPitch, -1.35, weight * 0.75);
    }
    P.jawOpen = Math.max(P.jawOpen, 0.88 * weight);
  } else if (zone === 'rear') {
    // Dorsal / Back Ambush: Spine arches sharply forward while head whips back over shoulder in shock!
    P.pelvisY -= 0.92 * weight;
    P.pelvisZ = (P.pelvisZ || 0) + 0.85 * weight;
    P.spinePitch += 0.34 * weight;
    P.torsoPitch += 0.46 * weight;
    P.headPitch -= 0.44 * weight;
    P.headYaw += side * 0.42 * weight;
    P.armLPitch = lerp(P.armLPitch, -0.45, weight * 0.7);
    P.armRPitch = lerp(P.armRPitch, -0.45, weight * 0.7);
    P.jawOpen = Math.max(P.jawOpen, 0.92 * weight);
  } else {
    // Gut / Solar-Plexus Crunch ('gut'): Pelvis knocks backward while chest & shoulders fold FORWARD over the caved abdomen!
    P.pelvisY -= 1.12 * weight;
    P.pelvisZ = (P.pelvisZ || 0) - 0.96 * weight;
    P.pelvisPitch -= 0.22 * weight;
    P.wantSquashY = Math.min(P.wantSquashY, 1 - 0.16 * weight);
    P.spinePitch += 0.34 * weight;
    P.torsoPitch += 0.52 * weight;
    P.neck1Pitch -= 0.18 * weight;
    P.headPitch -= 0.24 * weight;
    P.clavLYaw = (P.clavLYaw || 0) - 0.32 * weight;
    P.clavRYaw = (P.clavRYaw || 0) + 0.32 * weight;
    P.armLPitch = lerp(P.armLPitch, -0.88, weight * 0.7);
    P.armRPitch = lerp(P.armRPitch, -0.88, weight * 0.7);
    P.foreLPitch = lerp(P.foreLPitch, -1.05, weight * 0.7);
    P.foreRPitch = lerp(P.foreRPitch, -1.05, weight * 0.7);
    P.jawOpen = Math.max(P.jawOpen, 0.92 * weight);
  }
}

/**
 * @param {Record<string, number>} vMap @param {string} key @param {number} cur @param {number} target
 * @param {number} omega @param {number} zeta @param {number} dt
 */
export function springJoint(vMap, key, cur, target, omega, zeta, dt) {
  let v = vMap[key] || 0;
  const force = omega * omega * (target - cur) - 2 * zeta * omega * v;
  v += force * dt;
  vMap[key] = clamp(v, -26, 26);
  return cur + vMap[key] * dt;
}

/** @param {number} t */
export function ballisticSnap(t) {
  const x = clamp(t, 0, 1);
  if (x < 0.08) return x * x * 3.5;
  const u = (x - 0.08) / 0.92;
  return 0.0224 + 0.9776 * (1 - Math.pow(1 - u, 3.6));
}

/** @param {number} pNorm @param {number} [hold=0.38] */
export function heavySettle(pNorm, hold = 0.38) {
  if (pNorm <= hold) return 1.0;
  return 1 - smoother((pNorm - hold) / Math.max(0.05, 1 - hold));
}

/**
 * Drive secondary culinary & dorsal anatomy springs from BOTH root linear acceleration AND
 * upper-body rotational whip acceleration + vertical pelvis jerk!
 *
 * @param {any} fighter
 * @param {any} act
 * @param {number} dt
 */
export function updateSecondarySprings(fighter, act, dt) {
  const ud = fighter.rig?.mat?.userData;
  if (ud?.hitFlash) {
    const hft = fighter.hitFlashTimer || 0;
    const pft = fighter.parryFlashTimer || 0;
    const freezePop = (fighter.hitstopTimer || 0) > 0.015 && (hft > 0 || (fighter.hitFoldTimer || 0) > 0);
    if (freezePop) {
      ud.hitFlashColor?.value?.setHex(0xffffff);
      ud.hitFlash.value = 1.0;
    } else if (pft > 0) {
      ud.hitFlashColor?.value?.setHex(0x78f4ff);
      ud.hitFlash.value = clamp(pft / 0.22, 0.20, 0.62);
    } else if ((fighter._collarShockT || 0) > 0) {
      ud.hitFlashColor?.value?.setHex(0x64f4ff);
      const pulse = Math.pow(Math.abs(Math.sin(fighter._collarShockT * 26)), 2.2);
      ud.hitFlash.value = 0.14 + 0.42 * pulse;
    } else if (hft > 0) {
      const isCrit = fighter.lastHitPopup?.outcome === 'soft_spot' || fighter.lastHitPopup?.outcome === 'whiff_punish';
      ud.hitFlashColor?.value?.setHex(isCrit ? 0xffe066 : 0xfff4c8);
      ud.hitFlash.value = clamp(hft / 0.11, 0, 1);
    } else {
      ud.hitFlash.value = 0;
    }
  }
  const springs = fighter.rig?.springs;
  if (!springs || !springs.length) return;

  const totVx = (fighter.vx || 0) + (fighter.knockVx || 0);
  const totVz = (fighter.vz || 0) + (fighter.knockVz || 0);
  const dvx = (totVx - act.prevVx) / dt;
  const dvz = (totVz - act.prevVz) / dt;
  const dAng = clamp(((fighter.angVel || 0) - act.prevAngVel) / dt, -22, 22);
  act.prevVx = totVx;
  act.prevVz = totVz;
  act.prevAngVel = fighter.angVel || 0;

  const sinY = Math.sin(fighter.yaw);
  const cosY = Math.cos(fighter.yaw);
  const fwdAcc = clamp(dvx * sinY + dvz * cosY, -140, 140);
  const latAcc = clamp(dvx * cosY - dvz * sinY, -110, 110);

  const tpVel = act.torsoPitchVel || 0;
  const tyVel = act.torsoYawVel || 0;
  const pyVel = act.pelvisYVel || 0;
  const torsoPitchAcc = clamp((tpVel - (act.prevTorsoPitchVel || 0)) / dt, -95, 95);
  const torsoYawAcc = clamp((tyVel - (act.prevTorsoYawVel || 0)) / dt, -95, 95);
  const pelvisVertAcc = clamp((pyVel - (act.prevPelvisYVel || 0)) / dt, -110, 110);
  act.prevTorsoPitchVel = tpVel;
  act.prevTorsoYawVel = tyVel;
  act.prevPelvisYVel = pyVel;

  for (let i = 0; i < springs.length; i++) {
    const sp = springs[i];
    const st = act.springStates[i];
    const rotDriveX = -(torsoPitchAcc * 0.78 + pelvisVertAcc * 0.45) * (sp.angGain || 0.45);
    const rotDriveZ = -torsoYawAcc * 0.84 * (sp.angGain || 0.45);
    const forceX =
      -sp.stiffness * st.ax - sp.damping * st.vx - fwdAcc * sp.linGain * 1.25 + rotDriveX + act.flinchVp * 11.8;
    const forceZ =
      -sp.stiffness * st.az - sp.damping * st.vz + latAcc * sp.linGain * 0.72 - dAng * sp.angGain * 0.62 + rotDriveZ + act.flinchVr * 11.8;

    st.vx += forceX * dt;
    st.vz += forceZ * dt;
    st.ax = clamp(st.ax + st.vx * dt, -0.68, 0.68);
    st.az = clamp(st.az + st.vz * dt, -0.68, 0.68);

    sp.node.rotation.x = sp.restX + st.ax;
    sp.node.rotation.z = sp.restZ + st.az;
  }
}

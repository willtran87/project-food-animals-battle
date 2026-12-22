// @ts-check
/**
 * Real-Time Muscle-Flex Deformation, Crisp Combat Facial Micro-Acting & Visceral Biological Organ Actuation
 * (`src/titans/organ-anim.js`).
 */
import { angleDiff, clamp, damp } from '../core/util.js';
export { updateMinionFullAnimation, updateMinionOrgansAndMuscles } from './minion-anim.js';

/**
 * Realistic double-peak cardiac *lub-dub* pulse (`0..1`) over normalized beat cycle `phase` (radians).
 * @param {number} phaseRad
 */
function lubDubWave(phaseRad) {
  const cyc = ((phaseRad / (Math.PI * 2)) % 1 + 1) % 1;
  const lub = Math.exp(-Math.pow((cyc - 0.14) / 0.055, 2));
  const dub = 0.72 * Math.exp(-Math.pow((cyc - 0.3) / 0.065, 2));
  return clamp(lub + dub, 0, 1.15);
}

/**
 * Update GPU muscle-flex, visceral organ pulse, peristaltic swallow waves, radial limb bulge,
 * crisp combat facial expressions (predator squint, startled eye-pop, strike snap), and species organs.
 *
 * @param {any} fighter
 * @param {number} dt
 * @param {boolean} [inHitstop=false]
 */
export function updateTitanOrgansAndMuscles(fighter, dt, inHitstop = false) {
  const rig = fighter.rig;
  if (!rig) return;
  const J = rig.joints;
  const O = rig.organs;
  const ud = rig.mat?.userData;

  if (!fighter._organState) {
    fighter._organState = {
      heartPhase: (fighter.slot || 0) * 1.7,
      respPhase: (fighter.slot || 0) * 2.3,
      muscleFlex: 0.24,
      peristalsisPos: ((fighter.slot || 0) * 0.37) % 1.0,
      peristalsisAmp: 0.42,
      swirlYaw: 0,
      tongueClock: 0,
      prevVx: fighter.vx || 0,
      prevVz: fighter.vz || 0,
      sloshX: 0,
      sloshZ: 0,
    };
  }
  const st = fighter._organState;

  const isAliveFree = Boolean(fighter._campaignLiberateKo || fighter._campaignSurviveKo);
  if (!fighter.isAlive) {
    if (ud?.muscleFlex) ud.muscleFlex.value = damp(ud.muscleFlex.value, 0, 6, dt);
    if (ud?.organPulse) ud.organPulse.value.set(isAliveFree ? 0.18 : 0, st.respPhase);
    if (ud?.peristalsis) ud.peristalsis.value.set(0, -1);
    if (J.brow && !fighter.cinePose) J.brow.rotation.x = damp(J.brow.rotation.x, isAliveFree ? 0.08 : 0.34, 14, dt);
    const closeEye = (/** @type {any} */ eL, /** @type {any} */ eR) => {
      if (!eL || !eR) return;
      eL.rotation.y = damp(eL.rotation.y, eL.userData.restYaw ?? 0.25, 12, dt);
      eR.rotation.y = damp(eR.rotation.y, eR.userData.restYaw ?? -0.25, 12, dt);
      eL.rotation.x = damp(eL.rotation.x, isAliveFree ? 0.04 : 0.14, 12, dt);
      eR.rotation.x = damp(eR.rotation.x, isAliveFree ? 0.04 : 0.14, 12, dt);
      const sx = isAliveFree ? 1.0 : 1.08;
      const sy = isAliveFree ? 0.88 : 0.12;
      eL.scale.set(damp(eL.scale.x, sx, 12, dt), damp(eL.scale.y, sy, 16, dt), damp(eL.scale.z, 1.0, 12, dt));
      eR.scale.set(damp(eR.scale.x, sx, 12, dt), damp(eR.scale.y, sy, 16, dt), damp(eR.scale.z, 1.0, 12, dt));
    };
    closeEye(O.eyeL, O.eyeR);
    if (O.extraEyes) {
      for (let i = 0; i < O.extraEyes.length; i++) closeEye(O.extraEyes[i][0], O.extraEyes[i][1]);
    }
    return;
  }

  const boil = clamp((fighter.boil || 0) / 100, 0, 1);
  const stamMax = fighter.spec?.maxStamina || 100;
  const fatigue = clamp(1 - (fighter.stamina ?? stamMax) / stamMax, 0, 1);
  const speed = Math.hypot(fighter.vx || 0, fighter.vz || 0);
  const sprint = clamp((speed - 10) / 8, 0, 1);
  const phase = fighter.phase;
  const mv = fighter.currentMove;

  const isEffort =
    phase === 'tell' ||
    phase === 'commit' ||
    phase === 'active' ||
    phase === 'clinch' ||
    phase === 'grapple' ||
    phase === 'power_attacker';
  const isOralDischarge =
    mv?.kind === 'breath' ||
    mv?.id === 'boba_mortar' ||
    mv?.id === 'mint_slash_wave' ||
    (phase === 'clinch' && fighter.grappleRole === 'attacker' && fighter.clinchAction === 'breath') ||
    phase === 'heave';

  if (!inHitstop) {
    const bpm = 56 + boil * 46 + fatigue * 24 + (isEffort ? 22 : 0) + sprint * 16;
    st.heartPhase += dt * (bpm / 60) * Math.PI * 2;
    st.respPhase += dt * (1.85 + boil * 1.55 + fatigue * 1.1 + sprint * 0.9) * Math.PI * 2;
    st.tongueClock += dt;
  }

  // 1. REAL-TIME MUSCLE FLEXION, STOMP SHOCKWAVE SWELL & SMEAR/RETRACTION-SAFE LIMB BULGE
  if (!inHitstop && (fighter._stompPulse || 0) > 0) {
    fighter._stompPulse = Math.max(0, fighter._stompPulse - dt * 2.85);
  }
  const stompPulse = fighter._stompPulse || 0;
  const elbowFlexL = clamp((Math.abs(J.forearmL?.rotation.x || 0) - 0.25) / 1.15, 0, 1);
  const elbowFlexR = clamp((Math.abs(J.forearmR?.rotation.x || 0) - 0.25) / 1.15, 0, 1);
  const kneeFlex = clamp(
    (Math.abs(J.kneeL?.rotation.x || 0) + Math.abs(J.kneeR?.rotation.x || 0)) * 0.38,
    0,
    1
  );
  const combatTension =
    phase === 'commit' || phase === 'active' || phase === 'power_attacker'
      ? 0.98
      : phase === 'clinch' || phase === 'grapple'
        ? 0.88
        : phase === 'tell' || phase === 'brace'
          ? 0.72
          : sprint * 0.45;
  const wantFlex = clamp(
    0.22 + Math.max(elbowFlexL, elbowFlexR) * 0.42 + kneeFlex * 0.26 + stompPulse * 0.48 + combatTension * 0.72 + boil * 0.24,
    0,
    1.45
  );
  st.muscleFlex = damp(st.muscleFlex, wantFlex, 18, dt);
  if (ud?.muscleFlex) ud.muscleFlex.value = st.muscleFlex;

  // Keep parent arm bones strictly shear-free `(1, 1, 1)` outside intentional 2-frame strike smears;
  // real-time muscle pump is driven cleanly via GPU vertex-normal channel `ud.muscleFlex` (`aFx.w = 1.0 + w`)!
  const isShellTucked = fighter.spec?.id === 'sandwich_tortoise' && (J.neck1?.scale?.y ?? 1) < 0.94;
  if (!isShellTucked && J.armL && J.armR) {
    J.armL.scale.set(1, 1, 1);
    J.armR.scale.set(1, 1, 1);
  }

  const respWave = Math.sin(st.respPhase);
  const inGrappleOrCine = Boolean(fighter.cinePose) || phase === 'clinch' || phase === 'grapple';
  if (J.lowerSpine && !isShellTucked) {
    if (inGrappleOrCine) {
      J.lowerSpine.scale.set(1, 1, 1);
    } else {
      const bellyS = 1 - respWave * (0.018 + boil * 0.014 + fatigue * 0.018);
      J.lowerSpine.scale.set(bellyS, 1, bellyS);
    }
  }

  // 2. CONTINUOUS VISCERAL ORGAN PULSE & PERISTALSIS WAVE
  const organAmp = clamp(0.38 + boil * 0.48 + fatigue * 0.2 + (isOralDischarge ? 0.38 : 0), 0.22, 1.35);
  if (ud?.organPulse) {
    ud.organPulse.value.set(organAmp, st.respPhase);
  }
  if (!inHitstop) {
    const periRate = isOralDischarge ? 2.05 : 0.78 + boil * 0.48 + (isEffort ? 0.28 : 0);
    st.peristalsisPos = (Math.max(0, st.peristalsisPos) + dt * periRate) % 1.0;
  }
  const wantPeriAmp = isOralDischarge ? 1.18 : 0.42 + boil * 0.28 + (isEffort ? 0.16 : 0);
  st.peristalsisAmp = damp(st.peristalsisAmp, wantPeriAmp, 14, dt);
  if (ud?.peristalsis) {
    ud.peristalsis.value.set(st.peristalsisAmp, Math.max(0, st.peristalsisPos));
  }

  // 3. CRISP COMBAT FACIAL EXPRESSION SNAPS (Predator Squint / Shock Eye-Pop / Impact Wince / Brow Furrow)
  const isStruckShock =
    (fighter.hitFoldTimer || 0) > 0.14 ||
    (fighter.recoilTimer || 0) > 0.25 ||
    phase === 'power_victim';
  const isPainWince = !isStruckShock && ((fighter.hitFoldTimer || 0) > 0.01 || phase === 'toppled');
  const isPredatorFocus = phase === 'tell' || phase === 'commit' || phase === 'power_attacker';

  if (J.brow && !fighter.cinePose) {
    const exprBrow = isStruckShock
      ? -0.28
      : isPainWince
        ? 0.24
        : isPredatorFocus
          ? 0.48
          : phase === 'active'
            ? 0.42
            : J.brow.rotation.x;
    J.brow.rotation.x = damp(J.brow.rotation.x, exprBrow, 38, dt);
  }

  if (!O) return;

  let lookYaw = 0;
  let lookPitch = 0;
  let bodyRelYaw = 0;
  let hasTarget = false;
  if (typeof fighter.rivalX === 'number' && typeof fighter.rivalZ === 'number') {
    const dx = fighter.rivalX - fighter.x;
    const dz = fighter.rivalZ - fighter.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.5) {
      hasTarget = true;
      const worldBearing = Math.atan2(dx, dz);
      bodyRelYaw = angleDiff(fighter.yaw || 0, worldBearing);
      const headChainYaw =
        (J.torso?.rotation.y || 0) +
        (J.neck1?.rotation.y || 0) +
        (J.neck2?.rotation.y || 0) +
        (J.head?.rotation.y || 0);
      lookYaw = clamp(bodyRelYaw - headChainYaw, -0.28, 0.28);
      const dy = (fighter.rivalY || 0) - (fighter.y || 0);
      lookPitch = clamp(-Math.atan2(dy, dist) * 0.6, -0.18, 0.18);
    }
  }

  // Predatory Gaze Micro-Saccades when inspecting a rival in calm stance
  const saccade =
    phase === 'idle' && speed < 3.5
      ? Math.round(Math.sin(st.tongueClock * 1.7 + (fighter.slot || 0) * 2.3) * 0.85) * 0.042
      : 0;

  if (O.eyeL && O.eyeR) {
    // Wide startled eye-pop on initial impact shock (`1.26x`), tight wince (`0.48x`) on follow-through, fierce focus (`0.84x`) on windup!
    const baseEyeY = isStruckShock
      ? 1.26
      : isPainWince
        ? 0.48
        : isPredatorFocus
          ? 0.84
          : 1.0 + boil * 0.08;
    const eyeScaleXZ = isStruckShock ? 1.12 : 1.0;
    const kEye = isStruckShock || isPredatorFocus ? 44 : 26;
    /**
     * Deterministic non-periodic blink envelope (`~0.12s` crisp close/open every `~3.9s`),
     * staggered independently per Hydra head (`headIdx = 0, 1, 2`)!
     * @param {number} headIdx
     */
    const evalBlink = (headIdx) => {
      if (isStruckShock || isPredatorFocus || phase === 'active') return 0;
      const cyc = ((st.tongueClock * 0.26 + (fighter.slot || 0) * 0.37 + headIdx * 0.31) % 1 + 1) % 1;
      return cyc > 0.962 ? Math.sin(((cyc - 0.962) / 0.038) * Math.PI) : 0;
    };
    const applyEyePair = (/** @type {any} */ eL, /** @type {any} */ eR, /** @type {number} */ headIdx) => {
      if (!eL || !eR) return;
      const blinkAmt = headIdx === 0 && O.eyelidL && O.eyelidR ? 0 : evalBlink(headIdx);
      const targetY = Math.max(0.14, baseEyeY * (1 - blinkAmt * 0.88));
      const rL = eL.userData.restYaw ?? 0.25;
      const rR = eR.userData.restYaw ?? -0.25;
      const headChainYaw =
        headIdx === 1
          ? (J.torso?.rotation.y || 0) + (J.neckL1?.rotation.y || 0) + (J.neckL2?.rotation.y || 0) + (J.headL?.rotation.y || 0)
          : headIdx === 2
            ? (J.torso?.rotation.y || 0) + (J.neckR1?.rotation.y || 0) + (J.neckR2?.rotation.y || 0) + (J.headR?.rotation.y || 0)
            : (J.torso?.rotation.y || 0) + (J.neck1?.rotation.y || 0) + (J.neck2?.rotation.y || 0) + (J.head?.rotation.y || 0);
      const headLookYaw = hasTarget ? clamp(bodyRelYaw - headChainYaw, -0.28, 0.28) : 0;
      const effYaw = headLookYaw + saccade * (headIdx === 1 ? -0.8 : 1);
      eL.rotation.y = damp(eL.rotation.y, rL + effYaw, 24, dt);
      eR.rotation.y = damp(eR.rotation.y, rR + effYaw, 24, dt);
      eL.rotation.x = damp(eL.rotation.x, lookPitch + saccade * 0.35, 24, dt);
      eR.rotation.x = damp(eR.rotation.x, lookPitch + saccade * 0.35, 24, dt);
      const kBlink = blinkAmt > 0.05 ? 56 : kEye;
      eL.scale.set(
        damp(eL.scale.x, eyeScaleXZ, kEye, dt),
        damp(eL.scale.y, targetY, kBlink, dt),
        damp(eL.scale.z, eyeScaleXZ, kEye, dt)
      );
      eR.scale.set(
        damp(eR.scale.x, eyeScaleXZ, kEye, dt),
        damp(eR.scale.y, targetY, kBlink, dt),
        damp(eR.scale.z, eyeScaleXZ, kEye, dt)
      );
    };
    applyEyePair(O.eyeL, O.eyeR, 0);
    if (O.extraEyes) {
      for (let hIdx = 0; hIdx < O.extraEyes.length; hIdx++) {
        const pair = O.extraEyes[hIdx];
        applyEyePair(pair[0], pair[1], hIdx + 1);
      }
    }
  }

  const beat = lubDubWave(st.heartPhase);
  const resp = Math.sin(st.respPhase);
  const jawOpen = Math.max(0, J.jaw?.rotation.x || 0);

  // 4. SPECIES-SPECIFIC ARTICULATED VISCERAL ORGANS
  // A) BANQUET SHELL (Tortoise)
  if (O.throatSac) {
    const sacInflate =
      isOralDischarge || phase === 'active'
        ? 1.34 + Math.sin(st.respPhase * 2.4) * 0.1
        : 1.0 + Math.max(0, resp) * (0.16 + boil * 0.15) + beat * 0.06;
    const curS = damp(O.throatSac.scale.x, sacInflate, phase === 'active' ? 28 : 12, dt);
    O.throatSac.scale.set(curS, 0.94 + (curS - 1) * 0.62, curS * 1.08);
  }
  if (O.gillL && O.gillR) {
    const gillFlare =
      isOralDischarge || phase === 'active'
        ? 0.56 + Math.sin(st.respPhase * 3.0) * 0.1
        : 0.1 + Math.max(0, resp) * (0.18 + boil * 0.22) + stompPulse * 0.14;
    O.gillL.rotation.y = damp(O.gillL.rotation.y, gillFlare, 20, dt);
    O.gillR.rotation.y = damp(O.gillR.rotation.y, -gillFlare, 20, dt);
  }
  if (O.tongue) {
    const tLift = jawOpen > 0.22 ? -0.18 - Math.sin(st.tongueClock * 16) * 0.08 : 0;
    O.tongue.rotation.x = damp(O.tongue.rotation.x, tLift, 20, dt);
  }
  if (O.wormLure) {
    const wriggle = jawOpen > 0.16 ? 1.0 : 0.15;
    O.wormLure.rotation.x = Math.sin(st.tongueClock * 19.5) * 0.42 * wriggle;
    O.wormLure.rotation.y = Math.cos(st.tongueClock * 14.2) * 0.48 * wriggle;
  }
  if (O.flankValveL && O.flankValveR) {
    const valveOpen =
      isOralDischarge || phase === 'active'
        ? 0.6 + Math.sin(st.respPhase * 3.4) * 0.12
        : 0.12 + Math.max(0, -resp) * (0.24 + boil * 0.28) + (phase === 'brace' ? 0.22 : 0);
    O.flankValveL.rotation.y = damp(O.flankValveL.rotation.y, valveOpen, 18, dt);
    O.flankValveR.rotation.y = damp(O.flankValveR.rotation.y, -valveOpen, 18, dt);
  }
  if (O.eyelidL && O.eyelidR) {
    // Crisp 2-frame reptilian blink + predator focus squint + wide startled eye-pop (`-0.18`) on shock!
    const blinkCycle = (st.tongueClock * 0.24 + (fighter.slot || 0) * 0.41) % 1.0;
    const blink = blinkCycle > 0.95 ? 1.0 : 0;
    const suspWave = phase === 'idle' && speed < 2.0 ? Math.max(0, Math.sin(st.tongueClock * 0.85 + 1.1) - 0.35) * 0.42 : 0;
    const baseClose = isStruckShock
      ? -0.18
      : isPainWince
        ? 0.62
        : isPredatorFocus
          ? 0.38
          : blink * 0.76 + (phase === 'brace' ? 0.42 : 0) - boil * 0.12;
    const kLid = isStruckShock || blink > 0 ? 48 : 28;
    O.eyelidL.rotation.x = damp(O.eyelidL.rotation.x, clamp(baseClose + suspWave, -0.18, 0.8), kLid, dt);
    O.eyelidR.rotation.x = damp(O.eyelidR.rotation.x, clamp(baseClose + suspWave * 0.18, -0.18, 0.8), kLid, dt);
  }

  // B) GLACIER PARFAIT (Yeti)
  const drumBoost = fighter._chestDrumEnv || 0;
  if (O.heartOrgan) {
    const hScale = 1.0 + beat * (0.26 + boil * 0.18 + drumBoost * 0.14);
    O.heartOrgan.scale.set(hScale, hScale * 1.06, hScale * 1.12);
  }
  if (O.lungL && O.lungR) {
    const inhale = 1.0 + resp * (0.1 + boil * 0.05 + fatigue * 0.05);
    O.lungL.scale.set(inhale, 0.98 + (inhale - 1) * 0.72, inhale * 1.02);
    O.lungR.scale.set(inhale, 0.98 + (inhale - 1) * 0.72, inhale * 1.02);
  }
  if (O.nostrilL && O.nostrilR) {
    const flare =
      1.0 + Math.max(0, resp) * (0.26 + sprint * 0.22 + boil * 0.24) + stompPulse * 0.16 + (isEffort || drumBoost > 0.1 ? 0.32 : 0);
    O.nostrilL.scale.set(flare * 1.1, flare, flare);
    O.nostrilR.scale.set(flare * 1.1, flare, flare);
  }
  if (O.parfaitSwirl) {
    if (!inHitstop) {
      st.swirlYaw = (st.swirlYaw + dt * (0.55 + boil * 1.55 + drumBoost * 2.8)) % (Math.PI * 2);
    }
    O.parfaitSwirl.rotation.y = st.swirlYaw;
    const heave = 1.0 + resp * (0.06 + boil * 0.06) + drumBoost * 0.08;
    O.parfaitSwirl.scale.set(1 + resp * 0.035, heave, 1 + resp * 0.035);
  }
  if (O.upperLip) {
    const snarl = clamp(
      jawOpen * 0.55 + (isPredatorFocus || phase === 'active' ? 0.32 : isEffort ? 0.22 : 0) + boil * 0.14,
      0,
      0.52
    );
    const kLip = phase === 'active' || isPredatorFocus ? 36 : 18;
    const lipRestY = O.upperLip.userData.restY ?? 0.92;
    O.upperLip.position.y = damp(O.upperLip.position.y, lipRestY + snarl * 0.22, kLip, dt);
    O.upperLip.rotation.x = damp(O.upperLip.rotation.x, -snarl * 0.48, kLip, dt);
  }

  // C) TARO HYDRA (Basilisk)
  if (O.hoodsL && O.hoodsR) {
    const hoodFlare =
      isOralDischarge || isPredatorFocus || phase === 'active'
        ? 0.62 + Math.sin(st.respPhase * 2.5) * 0.08
        : isStruckShock
          ? 0.68
          : 0.08 + Math.max(0, resp) * (0.14 + boil * 0.22) + (isEffort ? 0.22 : 0);
    const kHood = phase === 'active' || isStruckShock ? 34 : 16;
    for (let i = 0; i < O.hoodsL.length; i++) {
      O.hoodsL[i].rotation.y = damp(O.hoodsL[i].rotation.y, hoodFlare, kHood, dt);
      O.hoodsR[i].rotation.y = damp(O.hoodsR[i].rotation.y, -hoodFlare, kHood, dt);
    }
  }
  if (O.tongues) {
    const jaws = [J.jaw, J.jawL, J.jawR];
    for (let i = 0; i < O.tongues.length; i++) {
      const tg = O.tongues[i];
      const jOpen = Math.max(0, jaws[i]?.rotation.x || 0);
      const scentTaste = Math.sin(st.tongueClock * 2.7 + i * 2.15) > 0.76;
      const flick = jOpen > 0.16 || scentTaste ? 0.96 + 0.46 * Math.sin(st.tongueClock * 26 + i * 2.1) : 0.46;
      tg.scale.z = damp(tg.scale.z, flick, 28, dt);
      tg.rotation.x = jOpen > 0.16 || scentTaste ? Math.sin(st.tongueClock * 34 + i * 1.7) * 0.18 : 0;
    }
  }
  if (O.cauldronFoam) {
    const safeInv = 1 / Math.max(0.004, dt);
    const dvx = ((fighter.vx || 0) - (st.prevVx ?? 0)) * safeInv;
    const dvz = ((fighter.vz || 0) - (st.prevVz ?? 0)) * safeInv;
    st.prevVx = fighter.vx || 0;
    st.prevVz = fighter.vz || 0;
    const sinY = Math.sin(fighter.yaw || 0);
    const cosY = Math.cos(fighter.yaw || 0);
    const fwdA = clamp((dvx * sinY + dvz * cosY) * 0.0042, -0.26, 0.26);
    const latA = clamp((dvx * cosY - dvz * sinY) * 0.0042, -0.26, 0.26);
    st.sloshX = damp(st.sloshX || 0, -fwdA, 9, dt);
    st.sloshZ = damp(st.sloshZ || 0, latA, 9, dt);
    if (!inHitstop) st.swirlYaw = (st.swirlYaw + dt * (0.68 + boil * 1.75)) % (Math.PI * 2);
    O.cauldronFoam.rotation.set(st.sloshX, st.swirlYaw, st.sloshZ);
    const simmer = 1.0 + Math.sin(st.respPhase * 1.8) * (0.065 + boil * 0.075);
    O.cauldronFoam.scale.set(1 + resp * 0.03, simmer, 1 + resp * 0.03);
  }
  if (O.cauldronPearls) {
    const pearlRestY = O.cauldronPearls.userData.restY ?? 2.65;
    O.cauldronPearls.rotation.y = -st.swirlYaw * 1.35;
    O.cauldronPearls.position.y = pearlRestY + Math.sin(st.respPhase * 1.65) * (0.14 + boil * 0.1);
    O.cauldronPearls.rotation.x = Math.sin(st.tongueClock * 3.4) * (0.09 + boil * 0.08);
    O.cauldronPearls.rotation.z = Math.cos(st.tongueClock * 2.9) * (0.09 + boil * 0.08);
    O.cauldronPearls.scale.setScalar(1.0 + beat * (0.08 + boil * 0.08));
  }
  if (O.strawOrgan) {
    const recoil = isOralDischarge ? -0.36 + Math.sin(st.tongueClock * 22) * 0.16 : resp * 0.05;
    const swell = isOralDischarge ? 1.14 + Math.sin(st.tongueClock * 22) * 0.07 : 1.0;
    const strawRestY = O.strawOrgan.userData.restY ?? 5.05;
    O.strawOrgan.position.y = damp(O.strawOrgan.position.y, strawRestY + recoil, 22, dt);
    O.strawOrgan.scale.set(swell, 1, swell);
  }
  if (O.venomSacs) {
    for (let i = 0; i < O.venomSacs.length; i++) {
      const sac = O.venomSacs[i];
      if (!sac) continue;
      const wave = Math.sin(st.respPhase * (isOralDischarge ? 2.6 : 1.15) - i * 1.45);
      const sacScale = isOralDischarge
        ? 1.28 + wave * 0.22
        : 1.0 + Math.max(0, wave) * (0.16 + boil * 0.18) + beat * 0.05;
      sac.scale.set(sacScale, 0.94 + (sacScale - 1) * 0.72, sacScale * 1.05);
    }
  }

  // D) MELON-GROVE REAPER (Mantis)
  if (O.mandibleL && O.mandibleR) {
    const chatter =
      phase === 'active'
        ? 0.44
        : isPredatorFocus || isOralDischarge
          ? 0.3 + Math.sin(st.tongueClock * 30) * 0.22
          : isStruckShock
            ? 0.52
            : 0.06 + Math.sin(st.tongueClock * 5.5) * 0.05 + jawOpen * 0.35;
    const kMand = phase === 'active' || isStruckShock ? 38 : 22;
    O.mandibleL.rotation.y = damp(O.mandibleL.rotation.y, -chatter, kMand, dt);
    O.mandibleR.rotation.y = damp(O.mandibleR.rotation.y, chatter, kMand, dt);
  }
  if (O.palpL && O.palpR) {
    const drumL = Math.sin(st.tongueClock * 23.0) * (isEffort ? 0.32 : 0.16);
    const drumR = Math.cos(st.tongueClock * 24.5) * (isEffort ? 0.32 : 0.16);
    O.palpL.rotation.x = 0.18 + drumL;
    O.palpR.rotation.x = 0.18 - drumR;
    O.palpL.rotation.y = -0.1 + drumR * 0.5;
    O.palpR.rotation.y = 0.1 - drumL * 0.5;
  }
  if (O.antennaL && O.antennaR) {
    const pinBack = sprint > 0.25 || phase === 'commit' || phase === 'active' ? -0.52 : isStruckShock ? -0.62 : 0.12;
    const probeL = Math.sin(st.tongueClock * 7.8) * 0.14 + lookPitch * 0.65;
    const probeR = Math.cos(st.tongueClock * 8.4) * 0.14 + lookPitch * 0.65;
    O.antennaL.rotation.x = damp(O.antennaL.rotation.x, pinBack + probeL, 20, dt);
    O.antennaR.rotation.x = damp(O.antennaR.rotation.x, pinBack + probeR, 20, dt);
    O.antennaL.rotation.y = damp(O.antennaL.rotation.y, lookYaw * 0.75 + Math.cos(st.tongueClock * 5.3) * 0.1, 20, dt);
    O.antennaR.rotation.y = damp(O.antennaR.rotation.y, lookYaw * 0.75 - Math.sin(st.tongueClock * 5.7) * 0.1, 20, dt);
  }
  if (O.pseudopupilL && O.pseudopupilR) {
    const restX = O.pseudopupilL.userData.restX ?? 2.02;
    const restY = O.pseudopupilL.userData.restY ?? 1.32;
    const restZ = O.pseudopupilL.userData.restZ ?? 1.28;
    const shiftZ = clamp(lookYaw * 0.34, -0.14, 0.14);
    const shiftY = clamp(-lookPitch * 0.44, -0.14, 0.14);
    const curveBack = Math.abs(shiftZ) * 0.12 + Math.abs(shiftY) * 0.08;
    O.pseudopupilL.position.set(restX - curveBack, restY + shiftY, restZ + shiftZ);
    O.pseudopupilR.position.set(-restX + curveBack, restY + shiftY, restZ - shiftZ);
  }
  if (O.hindwingL && O.hindwingR) {
    const aeroDrive = clamp(speed / 14, 0, 1);
    const buzzActive = isEffort || sprint > 0.2 || (fighter.y || 0) > 0.25;
    const buzz = buzzActive
      ? Math.sin(st.tongueClock * 240) * 0.24
      : Math.sin(st.tongueClock * 85) * 0.09 * aeroDrive + resp * 0.03;
    const flare = buzzActive ? 0.28 : 0.04 + aeroDrive * 0.14;
    O.hindwingL.rotation.z = -flare + buzz;
    O.hindwingR.rotation.z = flare - buzz;
  }
  if (O.gasterSegs && !fighter.cinePose) {
    for (let i = 0; i < O.gasterSegs.length; i++) {
      const seg = O.gasterSegs[i];
      if (!seg) continue;
      const wave = Math.sin(st.respPhase - i * 0.55);
      const prevOff = seg.userData._gOff || 0;
      const newOff = wave * (0.048 + boil * 0.032 + fatigue * 0.022);
      seg.rotation.x += newOff - prevOff;
      seg.userData._gOff = newOff;
    }
  }
  if (O.seedOvules) {
    const ovScale = 1.0 + beat * (0.14 + boil * 0.1) + Math.sin(st.tongueClock * 22) * 0.035;
    O.seedOvules.scale.set(ovScale, ovScale * 1.05, ovScale);
    O.seedOvules.rotation.x = Math.sin(st.respPhase * 2.0) * 0.08;
    O.seedOvules.rotation.z = Math.cos(st.tongueClock * 16.5) * (0.05 + boil * 0.06);
  }
}

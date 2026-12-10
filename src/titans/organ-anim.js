// @ts-check
/**
 * Real-Time Muscle-Flex Deformation & Visceral Biological Organ Actuation (`src/titans/organ-anim.js`).
 *  - Zero extra draw calls on GPU vertex/fragment channels (`uMuscleFlex`, `uOrganPulse`, `uPeristalsis`).
 *  - Drives target-tracking eyes, cardiac *lub-dub* frost-heart beats, inflating gular boiler throat sacs,
 *    flaring gill-spiracles & cobra hoods, flickering forked tongues, silverback snarl lips, churning
 *    parfait/boba-foam organs, recoiling artillery straws, counter-scissoring mantis mandibles, buzzing
 *    inner hindwings, and rhythmic insectoid abdominal gaster respiration across Titans & Minions.
 */
import { angleDiff, clamp, damp, lerp } from '../core/util.js';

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
 * rival-tracking eyes, and species-specific articulated biological organs for an Apex Titan.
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
    };
  }
  const st = fighter._organState;

  if (!fighter.isAlive) {
    if (ud?.muscleFlex) ud.muscleFlex.value = damp(ud.muscleFlex.value, 0, 6, dt);
    if (ud?.organPulse) ud.organPulse.value.set(0, st.respPhase);
    if (ud?.peristalsis) ud.peristalsis.value.set(0, -1);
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
    // Heart rate: 56 BPM calm -> up to 148 BPM under Overboil, grapple strain & fatigue!
    const bpm = 56 + boil * 46 + fatigue * 24 + (isEffort ? 22 : 0) + sprint * 16;
    st.heartPhase += dt * (bpm / 60) * Math.PI * 2;
    st.respPhase += dt * (1.85 + boil * 1.55 + fatigue * 1.1 + sprint * 0.9) * Math.PI * 2;
    st.tongueClock += dt;
  }

  // 1. REAL-TIME MUSCLE FLEXION & RADIAL BICEP/FOREARM SWELL
  const elbowFlexL = clamp((Math.abs(J.forearmL?.rotation.x || 0) - 0.25) / 1.15, 0, 1);
  const elbowFlexR = clamp((Math.abs(J.forearmR?.rotation.x || 0) - 0.25) / 1.15, 0, 1);
  const kneeFlex = clamp(
    (Math.abs(J.kneeL?.rotation.x || 0) + Math.abs(J.kneeR?.rotation.x || 0)) * 0.38,
    0,
    1
  );
  const combatTension =
    phase === 'commit' || phase === 'active' || phase === 'power_attacker'
      ? 0.92
      : phase === 'clinch' || phase === 'grapple'
        ? 0.85
        : phase === 'tell' || phase === 'brace'
          ? 0.65
          : sprint * 0.45;
  const wantFlex = clamp(
    0.16 + Math.max(elbowFlexL, elbowFlexR) * 0.42 + kneeFlex * 0.24 + combatTension * 0.68 + boil * 0.22,
    0,
    1.35
  );
  st.muscleFlex = damp(st.muscleFlex, wantFlex, 14, dt);

  if (ud?.muscleFlex) ud.muscleFlex.value = st.muscleFlex;

  // Perpendicular bicep/forearm flex bulge & live ribcage/belly respiratory heave (`scale.y = 1.0` preserves exact IK bone lengths!)
  if (J.armL && J.armR && J.forearmL && J.forearmR) {
    const swellL = 1 + (elbowFlexL * 0.095 + combatTension * 0.045);
    const swellR = 1 + (elbowFlexR * 0.095 + combatTension * 0.045);
    J.armL.scale.set(swellL, 1, swellL);
    J.armR.scale.set(swellR, 1, swellR);
    J.forearmL.scale.set(swellL, 1, swellL);
    J.forearmR.scale.set(swellR, 1, swellR);
  }
  const respWave = Math.sin(st.respPhase);
  const inGrappleOrCine = Boolean(fighter.cinePose) || phase === 'clinch' || phase === 'grapple';
  if (J.lowerSpine) {
    if (inGrappleOrCine) {
      J.lowerSpine.scale.set(1, 1, 1);
    } else {
      const bellyS = 1 - respWave * (0.018 + boil * 0.014 + fatigue * 0.018);
      J.lowerSpine.scale.set(bellyS, 1, bellyS);
    }
  }

  // 2. CONTINUOUS VISCERAL ORGAN PULSE & ALWAYS-ON CIRCULATORY/DIGESTIVE PERISTALSIS WAVE
  const organAmp = clamp(0.38 + boil * 0.48 + fatigue * 0.2 + (isOralDischarge ? 0.38 : 0), 0.22, 1.35);
  if (ud?.organPulse) {
    ud.organPulse.value.set(organAmp, st.respPhase);
  }

  if (!inHitstop) {
    const periRate = isOralDischarge ? 2.05 : 0.78 + boil * 0.48 + (isEffort ? 0.28 : 0);
    st.peristalsisPos = (Math.max(0, st.peristalsisPos) + dt * periRate) % 1.0;
  }
  const wantPeriAmp = isOralDischarge ? 1.18 : 0.42 + boil * 0.28 + (isEffort ? 0.16 : 0);
  st.peristalsisAmp = damp(st.peristalsisAmp, wantPeriAmp, 12, dt);
  if (ud?.peristalsis) {
    ud.peristalsis.value.set(st.peristalsisAmp, Math.max(0, st.peristalsisPos));
  }

  if (!O) return;

  // 3. TARGET-TRACKING BIOLOGICAL EYES + HIT-FLINCH SQUINT
  let lookYaw = 0;
  let lookPitch = 0;
  if (typeof fighter.rivalX === 'number' && typeof fighter.rivalZ === 'number') {
    const dx = fighter.rivalX - fighter.x;
    const dz = fighter.rivalZ - fighter.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.5) {
      const worldBearing = Math.atan2(dx, dz);
      const bodyRelYaw = angleDiff(fighter.yaw || 0, worldBearing);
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
  if (O.eyeL && O.eyeR) {
    const squint = (fighter.hitFoldTimer || 0) > 0.02 ? 0.52 : 1.0 + boil * 0.08;
    const applyEyePair = (/** @type {any} */ eL, /** @type {any} */ eR) => {
      if (!eL || !eR) return;
      const rL = eL.userData.restYaw ?? 0.25;
      const rR = eR.userData.restYaw ?? -0.25;
      eL.rotation.y = damp(eL.rotation.y, rL + lookYaw, 18, dt);
      eR.rotation.y = damp(eR.rotation.y, rR + lookYaw, 18, dt);
      eL.rotation.x = damp(eL.rotation.x, lookPitch, 18, dt);
      eR.rotation.x = damp(eR.rotation.x, lookPitch, 18, dt);
      eL.scale.y = damp(eL.scale.y, squint, 22, dt);
      eR.scale.y = damp(eR.scale.y, squint, 22, dt);
    };
    applyEyePair(O.eyeL, O.eyeR);
    if (O.extraEyes) {
      for (const pair of O.extraEyes) applyEyePair(pair[0], pair[1]);
    }
  }

  const beat = lubDubWave(st.heartPhase);
  const resp = Math.sin(st.respPhase);
  const jawOpen = Math.max(0, J.jaw?.rotation.x || 0);

  // 4. SPECIES-SPECIFIC ARTICULATED VISCERAL ORGANS
  // A) BANQUET SHELL (Tortoise): Inflating Gular Boiler Throat Sac + Flaring Gill-Spiracles + Snapper Tongue
  if (O.throatSac) {
    const sacInflate =
      isOralDischarge
        ? 1.54 + Math.sin(st.respPhase * 2.4) * 0.14
        : 1.0 + Math.max(0, resp) * (0.24 + boil * 0.2) + beat * 0.08;
    const curS = damp(O.throatSac.scale.x, sacInflate, 12, dt);
    O.throatSac.scale.set(curS, 0.94 + (curS - 1) * 0.62, curS * 1.08);
  }
  if (O.gillL && O.gillR) {
    const gillFlare =
      isOralDischarge
        ? 0.52 + Math.sin(st.respPhase * 3.0) * 0.1
        : 0.1 + Math.max(0, resp) * (0.18 + boil * 0.22);
    O.gillL.rotation.y = damp(O.gillL.rotation.y, gillFlare, 14, dt);
    O.gillR.rotation.y = damp(O.gillR.rotation.y, -gillFlare, 14, dt);
  }
  if (O.tongue) {
    const tLift = jawOpen > 0.22 ? -0.18 - Math.sin(st.tongueClock * 16) * 0.08 : 0;
    O.tongue.rotation.x = damp(O.tongue.rotation.x, tLift, 18, dt);
  }
  if (O.wormLure) {
    // Alligator-snapper vermiform worm-lure wriggling seductively whenever jaws gape open!
    const wriggle = jawOpen > 0.16 ? 1.0 : 0.15;
    O.wormLure.rotation.x = Math.sin(st.tongueClock * 19.5) * 0.42 * wriggle;
    O.wormLure.rotation.y = Math.cos(st.tongueClock * 14.2) * 0.48 * wriggle;
  }
  if (O.flankValveL && O.flankValveR) {
    // Lateral shell-bridge boiler bellows valves venting out-of-phase with chest inhalation!
    const valveOpen =
      isOralDischarge
        ? 0.58 + Math.sin(st.respPhase * 3.4) * 0.12
        : 0.12 + Math.max(0, -resp) * (0.24 + boil * 0.28) + (phase === 'brace' ? 0.22 : 0);
    O.flankValveL.rotation.y = damp(O.flankValveL.rotation.y, valveOpen, 14, dt);
    O.flankValveR.rotation.y = damp(O.flankValveR.rotation.y, -valveOpen, 14, dt);
  }
  if (O.eyelidL && O.eyelidR) {
    // Periodic heavy reptilian blink + suspicious asymmetric snapping-turtle squint + brace hood squint
    const blinkCycle = (st.tongueClock * 0.24 + (fighter.slot || 0) * 0.41) % 1.0;
    const blink = blinkCycle > 0.94 ? Math.sin(((blinkCycle - 0.94) / 0.06) * Math.PI) : 0;
    const suspWave = phase === 'idle' && speed < 2.0 ? Math.max(0, Math.sin(st.tongueClock * 0.85 + 1.1) - 0.35) * 0.42 : 0;
    const baseClose =
      blink * 0.72 + (phase === 'brace' ? 0.42 : 0) + ((fighter.hitFoldTimer || 0) > 0.02 ? 0.55 : 0) - boil * 0.12;
    O.eyelidL.rotation.x = damp(O.eyelidL.rotation.x, clamp(baseClose + suspWave, -0.12, 0.78), 24, dt);
    O.eyelidR.rotation.x = damp(O.eyelidR.rotation.x, clamp(baseClose + suspWave * 0.18, -0.12, 0.78), 24, dt);
  }

  // B) GLACIER PARFAIT (Yeti): Recessed Sternum Cardiac *Lub-Dub* Frost-Heart + Dual Cryo-Lungs + Chest-Drum Swirl
  const drumBoost = fighter._chestDrumEnv || 0;
  if (O.heartOrgan) {
    const hScale = 1.0 + beat * (0.26 + boil * 0.18 + drumBoost * 0.14);
    O.heartOrgan.scale.set(hScale, hScale * 1.06, hScale * 1.12);
  }
  if (O.lungL && O.lungR) {
    const inhale = 1.0 + resp * (0.2 + boil * 0.12 + fatigue * 0.12);
    O.lungL.scale.set(inhale, 0.96 + (inhale - 1) * 0.82, inhale * 1.08);
    O.lungR.scale.set(inhale, 0.96 + (inhale - 1) * 0.82, inhale * 1.08);
  }
  if (O.nostrilL && O.nostrilR) {
    const flare =
      1.0 + Math.max(0, resp) * (0.26 + sprint * 0.22 + boil * 0.24) + (isEffort || drumBoost > 0.1 ? 0.26 : 0);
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
    const snarl = clamp(jawOpen * 0.55 + (isEffort ? 0.22 : 0) + boil * 0.14, 0, 0.45);
    O.upperLip.position.y = damp(O.upperLip.position.y, 0.26 + snarl * 0.34, 18, dt);
    O.upperLip.rotation.x = damp(O.upperLip.rotation.x, -snarl * 0.52, 18, dt);
  }

  // C) TARO HYDRA (Basilisk): Flaring 3-Head Cobra Gill-Hoods + Flickering Forked Tongues + Bubbling Cauldron & Straw
  if (O.hoodsL && O.hoodsR) {
    const hoodFlare =
      isOralDischarge || phase === 'tell' || phase === 'commit'
        ? 0.54 + Math.sin(st.respPhase * 2.5) * 0.08
        : 0.08 + Math.max(0, resp) * (0.14 + boil * 0.22) + (isEffort ? 0.22 : 0);
    for (let i = 0; i < O.hoodsL.length; i++) {
      O.hoodsL[i].rotation.y = damp(O.hoodsL[i].rotation.y, hoodFlare, 15, dt);
      O.hoodsR[i].rotation.y = damp(O.hoodsR[i].rotation.y, -hoodFlare, 15, dt);
    }
  }
  if (O.tongues) {
    const jaws = [J.jaw, J.jawL, J.jawR];
    for (let i = 0; i < O.tongues.length; i++) {
      const tg = O.tongues[i];
      const jOpen = Math.max(0, jaws[i]?.rotation.x || 0);
      const scentTaste = Math.sin(st.tongueClock * 2.7 + i * 2.15) > 0.76;
      const flick =
        jOpen > 0.16 || scentTaste
          ? 0.92 + 0.44 * Math.sin(st.tongueClock * 26 + i * 2.1)
          : 0.46;
      tg.scale.z = damp(tg.scale.z, flick, 24, dt);
      tg.rotation.x = jOpen > 0.16 || scentTaste ? Math.sin(st.tongueClock * 34 + i * 1.7) * 0.18 : 0;
    }
  }
  if (O.cauldronFoam) {
    if (!inHitstop) st.swirlYaw = (st.swirlYaw + dt * (0.68 + boil * 1.75)) % (Math.PI * 2);
    O.cauldronFoam.rotation.y = st.swirlYaw;
    const simmer = 1.0 + Math.sin(st.respPhase * 1.8) * (0.065 + boil * 0.075);
    O.cauldronFoam.scale.set(1 + resp * 0.03, simmer, 1 + resp * 0.03);
  }
  if (O.cauldronPearls) {
    // Internal suspended tapioca-pearl embryos sloshing & counter-circulating inside the dorsal bio-calyx!
    O.cauldronPearls.rotation.y = -st.swirlYaw * 1.35;
    O.cauldronPearls.position.y = 2.95 + Math.sin(st.respPhase * 1.65) * (0.18 + boil * 0.12);
    O.cauldronPearls.rotation.x = Math.sin(st.tongueClock * 3.4) * (0.09 + boil * 0.08);
    O.cauldronPearls.rotation.z = Math.cos(st.tongueClock * 2.9) * (0.09 + boil * 0.08);
    const pSwell = 1.0 + beat * (0.08 + boil * 0.08);
    O.cauldronPearls.scale.setScalar(pSwell);
  }
  if (O.strawOrgan) {
    const recoil = isOralDischarge ? -0.38 + Math.sin(st.tongueClock * 22) * 0.18 : resp * 0.06;
    const swell = isOralDischarge ? 1.14 + Math.sin(st.tongueClock * 22) * 0.08 : 1.0;
    O.strawOrgan.position.y = damp(O.strawOrgan.position.y, 6.45 + recoil, 18, dt);
    O.strawOrgan.scale.set(swell, 1, swell);
  }
  if (O.venomSacs) {
    // 3 sub-jaw tapioca/venom sacs pulsing in staggered peristaltic rhythm across all 3 Hydra heads!
    for (let i = 0; i < O.venomSacs.length; i++) {
      const sac = O.venomSacs[i];
      if (!sac) continue;
      const wave = Math.sin(st.respPhase * (isOralDischarge ? 2.6 : 1.15) - i * 1.45);
      const sacScale =
        isOralDischarge
          ? 1.28 + wave * 0.22
          : 1.0 + Math.max(0, wave) * (0.16 + boil * 0.18) + beat * 0.05;
      sac.scale.set(sacScale, 0.94 + (sacScale - 1) * 0.72, sacScale * 1.05);
    }
  }

  // D) MELON-GROVE REAPER (Mantis): 4-Part Mouthparts (Mandibles + Palps) + Probing Antennae + Tracking Pseudopupils
  if (O.mandibleL && O.mandibleR) {
    const chatter =
      isEffort || isOralDischarge
        ? 0.28 + Math.sin(st.tongueClock * 28) * 0.22
        : 0.06 + Math.sin(st.tongueClock * 5.5) * 0.05 + jawOpen * 0.35;
    O.mandibleL.rotation.y = damp(O.mandibleL.rotation.y, -chatter, 22, dt);
    O.mandibleR.rotation.y = damp(O.mandibleR.rotation.y, chatter, 22, dt);
  }
  if (O.palpL && O.palpR) {
    // Rapid insectoid sensory maxillary palp drumming out-of-phase with outer mandibles!
    const drumL = Math.sin(st.tongueClock * 23.0) * (isEffort ? 0.32 : 0.16);
    const drumR = Math.cos(st.tongueClock * 24.5) * (isEffort ? 0.32 : 0.16);
    O.palpL.rotation.x = 0.18 + drumL;
    O.palpR.rotation.x = 0.18 - drumR;
    O.palpL.rotation.y = -0.1 + drumR * 0.5;
    O.palpR.rotation.y = 0.1 - drumL * 0.5;
  }
  if (O.antennaL && O.antennaR) {
    // Active rival-probing antennae when stalking; pinned sleekly backward during sprints & strikes!
    const pinBack = sprint > 0.25 || phase === 'commit' || phase === 'active' ? -0.46 : 0.12;
    const probeL = Math.sin(st.tongueClock * 7.8) * 0.14 + lookPitch * 0.65;
    const probeR = Math.cos(st.tongueClock * 8.4) * 0.14 + lookPitch * 0.65;
    O.antennaL.rotation.x = damp(O.antennaL.rotation.x, pinBack + probeL, 16, dt);
    O.antennaR.rotation.x = damp(O.antennaR.rotation.x, pinBack + probeR, 16, dt);
    O.antennaL.rotation.y = damp(O.antennaL.rotation.y, lookYaw * 0.75 + Math.cos(st.tongueClock * 5.3) * 0.1, 16, dt);
    O.antennaR.rotation.y = damp(O.antennaR.rotation.y, lookYaw * 0.75 - Math.sin(st.tongueClock * 5.7) * 0.1, 16, dt);
  }
  if (O.pseudopupilL && O.pseudopupilR) {
    // Authentic praying-mantis optical pseudopupil glide across the compound eye surface!
    const restX = O.pseudopupilL.userData.restX || 1.7;
    const restY = O.pseudopupilL.userData.restY || 1.18;
    const restZ = O.pseudopupilL.userData.restZ || 0.92;
    const shiftZ = clamp(lookYaw * 0.55, -0.16, 0.16);
    const shiftY = clamp(-lookPitch * 0.65, -0.14, 0.14);
    O.pseudopupilL.position.set(restX, restY + shiftY, restZ + shiftZ);
    O.pseudopupilR.position.set(-restX, restY + shiftY, restZ - shiftZ);
  }
  if (O.hindwingL && O.hindwingR) {
    const buzzActive = isEffort || sprint > 0.2 || (fighter.y || 0) > 0.25;
    const buzz = buzzActive ? Math.sin(st.tongueClock * 240) * 0.24 : resp * 0.03;
    const flare = buzzActive ? 0.28 : 0.04;
    O.hindwingL.rotation.z = -flare + buzz;
    O.hindwingR.rotation.z = flare - buzz;
  }
  if (O.gasterSegs && !fighter.cinePose) {
    for (let i = 0; i < O.gasterSegs.length; i++) {
      const seg = O.gasterSegs[i];
      if (!seg) continue;
      const wave = Math.sin(st.respPhase - i * 0.55);
      seg.rotation.x += wave * (0.025 + boil * 0.02 + fatigue * 0.015);
    }
  }
  if (O.seedOvules) {
    // Translucent golden honeydew seed-ovules quivering & pulsing inside the open abdominal gaster cleft!
    const ovScale = 1.0 + beat * (0.14 + boil * 0.1) + Math.sin(st.tongueClock * 22) * 0.035;
    O.seedOvules.scale.set(ovScale, ovScale * 1.05, ovScale);
    O.seedOvules.rotation.x = Math.sin(st.respPhase * 2.0) * 0.08;
    O.seedOvules.rotation.z = Math.cos(st.tongueClock * 16.5) * (0.05 + boil * 0.06);
  }
}

/**
 * Update GPU muscle-flex, visceral organ pulse, peristalsis, and sub-organ pivots for a Companion Minion.
 *
 * @param {any} minion
 * @param {number} dt
 */
export function updateMinionOrgansAndMuscles(minion, dt) {
  const rig = minion.rig;
  if (!rig) return;
  const ud = rig.material?.userData;
  const O = rig.organs;
  const phase = minion.phase;
  const active = phase === 'tell' || phase === 'active';
  const clk = minion.idleClock || 0;

  if (ud) {
    const wantFlex = phase === 'ko' ? 0 : active ? 1.05 : 0.34;
    if (ud.muscleFlex) ud.muscleFlex.value = damp(ud.muscleFlex.value, wantFlex, 12, dt);
    if (ud.organPulse) {
      ud.organPulse.value.set(phase === 'ko' ? 0 : active ? 1.05 : 0.48, clk * 5.4);
    }
    if (ud.peristalsis) {
      ud.peristalsis.value.set(phase === 'ko' ? 0 : active ? 0.96 : 0.38, (clk * (active ? 2.1 : 0.85)) % 1.0);
    }
  }

  if (!O || phase === 'ko') return;
  const mBeat = lubDubWave(clk * (active ? 9.5 : 6.4));
  const mResp = Math.sin(clk * 4.6);

  if (O.butterOrgan) {
    // Butterback simmering dorsal butter-medallion bob, tilt & bubble swell!
    O.butterOrgan.position.y = 4.92 + Math.sin(clk * 5.6) * (active ? 0.18 : 0.1);
    O.butterOrgan.rotation.x = Math.sin(clk * 3.8) * 0.07;
    O.butterOrgan.rotation.z = Math.cos(clk * 4.3) * 0.07;
    const bS = 1.0 + Math.max(0, mResp) * 0.08 + (active ? 0.1 : 0);
    O.butterOrgan.scale.set(bS, 0.96 + (bS - 1) * 1.15, bS);
  }
  if (O.throatSac) {
    const tS = active ? 1.38 + Math.sin(clk * 18) * 0.12 : 1.0 + Math.max(0, mResp) * 0.24 + mBeat * 0.06;
    O.throatSac.scale.set(tS, 0.94 + (tS - 1) * 0.6, tS * 1.08);
  }
  if (O.heartOrgan) {
    const hS = 1.0 + mBeat * (active ? 0.32 : 0.22);
    O.heartOrgan.scale.set(hS, hS * 1.06, hS * 1.1);
  }
  if (O.earSpoonL && O.earSpoonR) {
    // Parfait Yeti cub tasting-spoon ears: perk up eagerly on tell, pin back on pounce/flinch, twitch asymmetrically at idle!
    const twitchL = Math.max(0, Math.sin(clk * 2.9 + 0.4) - 0.86) * 1.6;
    const twitchR = Math.max(0, Math.sin(clk * 3.3 + 2.1) - 0.88) * 1.6;
    const perkZ = phase === 'tell' ? 0.26 : phase === 'active' || phase === 'flinch' ? -0.22 : Math.sin(clk * 2.2) * 0.06;
    const pinY = phase === 'active' || phase === 'flinch' ? -0.34 : phase === 'tell' ? 0.14 : 0;
    O.earSpoonL.rotation.z = damp(O.earSpoonL.rotation.z, perkZ + twitchL * 0.22, 18, dt);
    O.earSpoonR.rotation.z = damp(O.earSpoonR.rotation.z, -perkZ - twitchR * 0.22, 18, dt);
    O.earSpoonL.rotation.y = damp(O.earSpoonL.rotation.y, pinY, 18, dt);
    O.earSpoonR.rotation.y = damp(O.earSpoonR.rotation.y, -pinY, 18, dt);
  }
  if (O.hoodL && O.hoodR) {
    // Tapioca Basilisk cheek gill-frills flaring wide on threat coils & pounces!
    const flare = active ? 0.52 + Math.sin(clk * 16) * 0.08 : 0.1 + Math.max(0, mResp) * 0.16;
    O.hoodL.rotation.y = damp(O.hoodL.rotation.y, flare, 16, dt);
    O.hoodR.rotation.y = damp(O.hoodR.rotation.y, -flare, 16, dt);
  }
  if (O.tongue) {
    const taste = Math.sin(clk * 2.4) > 0.84;
    O.tongue.scale.z = active || taste ? 0.98 + Math.sin(clk * 26) * 0.36 : 0.48;
  }
  if (O.mandibleL && O.mandibleR) {
    const clack = active ? 0.26 + Math.sin(minion.idleClock * 28) * 0.18 : 0.06 + Math.sin(minion.idleClock * 5.5) * 0.05;
    O.mandibleL.rotation.y = -clack;
    O.mandibleR.rotation.y = clack;
  }
  if (O.antennaL && O.antennaR) {
    const pin = active ? -0.38 : 0.12;
    O.antennaL.rotation.x = pin + Math.sin(minion.idleClock * 9.2) * 0.18;
    O.antennaR.rotation.x = pin + Math.cos(minion.idleClock * 9.8) * 0.18;
    O.antennaL.rotation.y = Math.cos(minion.idleClock * 6.4) * 0.14;
    O.antennaR.rotation.y = -Math.sin(minion.idleClock * 6.9) * 0.14;
  }
}

/**
 * Full-body expressive companion minion animation: turn banking, deeper species anticipation coils,
 * arcing airborne pounces + landing squash, raptorial mantis poise, and directional hit flinches.
 *
 * @param {any} m
 * @param {number} dt
 * @param {number} moveSpeed
 * @param {number} modelScale
 */
export function updateMinionFullAnimation(m, dt, moveSpeed, modelScale) {
  m.idleClock += dt;
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const speedNorm = clamp(moveSpeed / Math.max(1, m.spec.walkSpeed), 0, 1.45);
  if (speedNorm > 0.04 && m.phase === 'idle') {
    m.gaitPhase += safeDt * (6.2 + speedNorm * 5.1);
  }

  const yawDelta = angleDiff(m._prevAnimYaw ?? m.yaw, m.yaw);
  m._prevAnimYaw = m.yaw;
  const angVel = yawDelta / safeDt;
  m._bankRoll = damp(m._bankRoll || 0, clamp(-angVel * (0.06 + speedNorm * 0.05), -0.34, 0.34), 12, safeDt);

  const rig = m.rig;
  const J = rig.joints;
  const body = J.body;
  const head = J.head;
  const jaw = J.jaw;

  const ud = rig.material?.userData;
  if (ud) {
    const wantBoil = m.phase === 'tell' || m.phase === 'active' ? 0.92 : 0.22 + speedNorm * 0.18;
    ud.boil.value = damp(ud.boil.value, wantBoil, 10, safeDt);
    ud.wound.value = clamp(1 - m.hp / m.spec.maxHp, 0, 1) * 0.72 + (m.flashTimer > 0 ? 0.36 : 0);
  }

  const p = m.phaseDur > 0 ? clamp(m.phaseTime / m.phaseDur, 0, 1) : 0;
  let bodyBobY = Math.sin(m.idleClock * 3.3) * 0.09;
  let pitchX = 0;
  let yawY = 0;
  let rollZ = m._bankRoll || 0;
  let jawOpen = 0.06 + Math.sin(m.idleClock * 2.9) * 0.045;
  let leapY = 0;
  let squashY = 1.0;

  if (m.phase === 'idle') {
    const bound = Math.sin(m.gaitPhase);
    bodyBobY += Math.abs(bound) * 0.3 * speedNorm;
    rollZ += bound * 0.085 * speedNorm;
    pitchX = 0.08 * speedNorm - Math.abs(bound) * 0.04 * speedNorm;
    squashY = 1 + bound * 0.04 * speedNorm;
    // Distinct juvenile species personality quirks when stalking or prowling!
    if (rig.kind === 'strider_mantis') {
      // Cryptic praying-mantis nymph "leaf-in-the-breeze" lateral sway!
      rollZ += Math.sin(m.idleClock * 2.35) * 0.09 * (1 - speedNorm * 0.45);
    } else if (rig.kind === 'brawler_yeti') {
      // Eager yeti cub proud chest-puff & excited bounce!
      bodyBobY += Math.abs(Math.sin(m.idleClock * 4.4)) * 0.08;
      pitchX -= 0.05 * Math.sin(m.idleClock * 2.2);
    } else if (rig.kind === 'quad_tortoise') {
      // Heavy low-slung grumpy snapper waddle
      rollZ += Math.sin(m.gaitPhase) * 0.065 * speedNorm;
      pitchX += 0.04;
    }
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'tell') {
    // Deep coiled pounce anticipation + trembling muscle tension
    const ease = Math.sin(p * Math.PI * 0.5);
    const tremor = Math.sin(m.idleClock * 42) * 0.025 * p;
    pitchX = -0.34 * ease + tremor;
    bodyBobY = -0.36 * ease;
    squashY = 1 - 0.12 * ease;
    jawOpen = 0.54 * ease;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'active') {
    // Explosive arcing pounce across all 4 companion archetypes!
    const arc = Math.sin(p * Math.PI);
    const isAgile = rig.kind === 'strider_mantis' || rig.kind === 'brawler_yeti';
    leapY = arc * (isAgile ? 1.85 : 0.78);
    pitchX = lerp(-0.24, 0.42, clamp(p * 1.4, 0, 1));
    squashY = p < 0.5 ? 1.12 : 1 - 0.1 * ((p - 0.5) * 2);
    jawOpen = p < 0.45 ? 0.72 : 0.14;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'recovery') {
    const settle = 1 - p;
    pitchX = 0.22 * settle;
    bodyBobY = -0.18 * Math.sin(clamp(p * 2.2, 0, 1) * Math.PI) * settle;
    squashY = 1 - 0.07 * settle;
    jawOpen = 0.16 * settle;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'flinch') {
    const recoil = 1 - p;
    pitchX = -0.38 * recoil;
    yawY = m.flankSign * 0.34 * recoil;
    rollZ = m.flankSign * 0.26 * Math.sin(p * Math.PI * 2.5);
    bodyBobY = -0.22 * recoil;
    jawOpen = 0.52 * recoil;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'ko') {
    const fall = clamp(p * 1.45, 0, 1);
    rollZ = fall * 1.42 * m.flankSign;
    pitchX = 0.18 * fall;
    bodyBobY = -fall * 1.48;
    jawOpen = 0.36;
    if (p > 0.72) {
      const shrink = clamp(1 - (p - 0.72) / 0.28, 0.01, 1);
      rig.root.scale.setScalar(modelScale * shrink);
    }
  } else {
    rig.root.scale.setScalar(modelScale);
  }

  m.y = leapY;
  rig.root.position.set(m.x, m.y, m.z);
  rig.root.rotation.set(0, m.yaw, 0);

  body.position.y = rig.baseBodyY + bodyBobY;
  body.rotation.set(pitchX, yawY, rollZ);
  const invSq = 1 / Math.sqrt(Math.max(0.78, squashY));
  body.scale.set(invSq, squashY, invSq);

  // Species-specific juvenile head carriage & curiosity quirks
  let headRollExtra = 0;
  let headYawExtra = 0;
  if (rig.kind === 'strider_mantis' && m.phase === 'idle') {
    // Staccato praying-mantis nymph curiosity head-cock!
    headRollExtra = Math.round(Math.sin(m.idleClock * 1.45) * 1.35) * 0.16;
  } else if (rig.kind === 'quad_drake' && m.phase === 'idle') {
    // Darting single-headed monitor-lizard scan + occasional tasting jaw snap
    headYawExtra = Math.sin(m.idleClock * 3.8) * 0.12;
    headRollExtra = Math.cos(m.idleClock * 2.9) * 0.11;
    if (Math.sin(m.idleClock * 2.4) > 0.92) jawOpen = Math.max(jawOpen, 0.34);
  }
  head.rotation.set(
    -pitchX * 0.52 + Math.sin(m.idleClock * 2.5) * 0.06,
    clamp(angVel * 0.12, -0.28, 0.28) + Math.sin(m.idleClock * 1.8) * 0.09 + headYawExtra - yawY * 0.5,
    (m._bankRoll || 0) * 0.35 + headRollExtra
  );
  jaw.rotation.x = jawOpen;

  const swing = Math.sin(m.gaitPhase) * 0.58 * speedNorm;
  if (rig.kind === 'quad_tortoise' || rig.kind === 'quad_drake') {
    const lungeKick = m.phase === 'active' ? -0.58 : m.phase === 'tell' ? 0.42 : 0;
    J.legFL.rotation.x = swing + lungeKick;
    J.legBR.rotation.x = swing - lungeKick * 0.75;
    J.legFR.rotation.x = -swing + lungeKick;
    J.legBL.rotation.x = -swing - lungeKick * 0.75;
    if (J.tail) {
      J.tail.rotation.y = Math.sin(m.idleClock * 4.6 + m.gaitPhase * 0.55) * (0.32 + speedNorm * 0.14) - clamp(angVel * 0.16, -0.45, 0.45);
    }
  } else if (rig.kind === 'brawler_yeti') {
    if (m.phase === 'tell') {
      const lift = Math.sin(p * Math.PI * 0.5);
      J.armL.rotation.set(-1.62 * lift, 0, 0.34 * lift);
      J.armR.rotation.set(-1.62 * lift, 0, -0.34 * lift);
    } else if (m.phase === 'active') {
      const slam = -1.55 + clamp(p * 1.35, 0, 1) * 2.15;
      J.armL.rotation.set(slam, 0, -0.16);
      J.armR.rotation.set(slam, 0, 0.16);
    } else if (m.phase === 'flinch') {
      J.armL.rotation.set(-0.75, 0, 0.55);
      J.armR.rotation.set(-0.75, 0, -0.55);
    } else {
      // Simian knuckle-prowl swing
      J.armL.rotation.set(-0.28 + swing * 0.95, 0, 0.24);
      J.armR.rotation.set(-0.28 - swing * 0.95, 0, -0.24);
    }
    J.legL.rotation.x = -swing * 0.82 - (leapY > 0.1 ? 0.38 : 0);
    J.legR.rotation.x = swing * 0.82 - (leapY > 0.1 ? 0.38 : 0);
  } else if (rig.kind === 'strider_mantis') {
    J.legFL.rotation.x = swing * 0.82;
    J.legBR.rotation.x = swing * 0.82;
    J.legFR.rotation.x = -swing * 0.82;
    J.legBL.rotation.x = -swing * 0.82;
    if (J.tail) {
      J.tail.rotation.x = 0.24 + Math.sin(m.idleClock * 3.6) * 0.06;
    }
    if (m.phase === 'tell') {
      const cock = Math.sin(p * Math.PI * 0.5);
      J.armL.rotation.set(-1.28 * cock - 0.35, 0.44 * cock, 0.52 * cock);
      J.armR.rotation.set(-1.28 * cock - 0.35, -0.44 * cock, -0.52 * cock);
    } else if (m.phase === 'active') {
      const slash = -1.2 + clamp(p * 1.35, 0, 1) * 2.1;
      J.armL.rotation.set(slash, -0.56 * p, -0.36);
      J.armR.rotation.set(slash, 0.56 * p, 0.36);
    } else {
      // Predatory folded praying-mantis scythe poise (zero jogging arm-swing!)
      const sway = Math.sin(m.idleClock * 3.2) * 0.08;
      J.armL.rotation.set(-0.62 + sway, -0.14, 0.18);
      J.armR.rotation.set(-0.62 - sway, 0.14, -0.18);
    }
  }

  if (rig.shadowMesh) {
    rig.shadowMesh.position.y = Math.max(0.04, 0.05 - m.y);
    const sScale = clamp(1 - m.y * 0.14, 0.48, 1);
    rig.shadowMesh.scale.set(sScale, 1, sScale);
  }
  updateMinionOrgansAndMuscles(m, safeDt);
}

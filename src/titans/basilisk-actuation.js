// @ts-check
/**
 * Bespoke Three-Headed Hydra Actuation & Zero-Teleport Power Move Choreography for Boba Basilisk (`src/titans/basilisk-actuation.js`).
 *  - Drives independent serpentine S-waves, rival gaze tracking, staggered Left/Right/Tri-Head bite combos,
 *    Pearl-Tail sweeps, Clinch outer-cobra flanking strikes, and Triple-Beam convergence across `neckL1/2->headL->jawL`
 *    and `neckR1/2->headR->jawR`.
 *  - Implements C0/C1-continuous 180°-rule Power Move choreography (`triple_straw_siphon` & `taro_tempest_bombardment`).
 */
import * as THREE from 'three';
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { TITAN_SCALE, applyHydraDefeatHeads } from './defeat.js';
import { getBasiliskVictoryHeads } from './victory.js';

const _beamA = new THREE.Vector3();
const _beamB = new THREE.Vector3();

/** @param {number} a @param {number} b @param {number} t */
function lerpAngle(a, b, t) {
  return wrapAngle(a + angleDiff(a, b) * clamp(t, 0, 1));
}

/**
 * Update Boba Basilisk's Left & Right serpentine Hydra necks, dragon skulls, brows, jaws & pearl-tail whip!
 * @param {any} fighter
 * @param {number} dt
 * @param {boolean} [inHitstop=false]
 */
export function updateBasiliskHydraHeads(fighter, dt, inHitstop = false) {
  const J = fighter?.rig?.joints;
  if (!J?.neckL1 || !J?.neckR1 || fighter?.spec?.id !== 'boba_basilisk') return;
  if (!fighter.isAlive && !fighter.cinePose) {
    applyHydraDefeatHeads(fighter, J, dt);
    return;
  }

  if (fighter.cinePose && !inHitstop) {
    fighter.animTime = (fighter.animTime || 0) + dt;
  }
  const t = fighter.animTime || 0;
  const speed = Math.hypot(fighter.vx || 0, fighter.vz || 0);
  const sprint = smoother(clamp((speed - 17.5) / 7.5, 0, 1));
  const pNorm = fighter.phaseDur > 0.001 ? clamp(fighter.phaseTime / fighter.phaseDur, 0, 1) : 0;
  const mv = fighter.currentMove;
  const k = inHitstop ? 38 : 22;

  let gazeYaw = 0;
  let gazePitch = 0;
  if (typeof fighter.rivalX === 'number' && typeof fighter.rivalZ === 'number') {
    const rdx = fighter.rivalX - fighter.x;
    const rdz = fighter.rivalZ - fighter.z;
    const rDist = Math.hypot(rdx, rdz);
    if (rDist > 1) {
      gazeYaw = clamp(angleDiff(fighter.yaw, Math.atan2(rdx, rdz)), -0.62, 0.62);
      gazePitch = clamp((13.5 - (fighter.rivalY ?? 13.5)) / Math.max(10, rDist), -0.32, 0.32);
    }
  }

  // Distinct 3-Brain Hydra Personalities with Non-Repeating Figure-8 Serpentine Weaving + Sibling Squabbles!
  //  - Left Head ("Rabid Viper"): lower eager figure-8 darts, aggressive mini-snaps, and irritable nips toward Right Head!
  //  - Right Head ("Cunning Stalker"): taller poised figure-8 scanning, inquisitive head-roll tilts (±0.22 rad), and coy dodges!
  //  - Center Head ("Regal Sovereign"): composed alpha carriage handled on `J.neck1..head`.
  const wL = Math.sin(t * 3.45 + 0.9) * 0.72 + Math.sin(t * 2.13 + 0.2) * 0.28;
  const fig8L = Math.cos(t * 1.72 + 0.9);
  const snapPulseL = Math.max(0, Math.sin(t * 2.35 + 1.4) - 0.84) * 3.6;
  const wR = Math.sin(t * 2.05 + 2.7) * 0.74 + Math.sin(t * 3.31 + 1.1) * 0.26;
  const fig8R = Math.cos(t * 1.18 + 2.1);
  const curiousGlanceR = Math.max(0, Math.sin(t * 1.35 + 0.4) - 0.82) * 1.8;
  const squabbleCycle = (t * 0.19 + (fighter.slot || 0) * 0.43) % 1.0;
  const squabble =
    fighter.phase === 'idle' && !fighter.cinePose && speed < 1.5 && squabbleCycle > 0.78
      ? Math.sin(((squabbleCycle - 0.78) / 0.22) * Math.PI)
      : 0;

  const gait = fighter._gait;
  const strideWeave =
    gait?.feet && speed > 0.8
      ? clamp(
          ((gait.feet[0].wz - gait.feet[1].wz) * Math.cos(fighter.yaw) +
            (gait.feet[0].wx - gait.feet[1].wx) * Math.sin(fighter.yaw)) *
            0.042,
          -0.18,
          0.18
        )
      : 0;

  let nL1P = 0.26 - sprint * 0.18 + wL * 0.08 + squabble * 0.08 + strideWeave * 0.45;
  let nL1Y = 0.86 + sprint * 0.12 + gazeYaw * 0.34 + fig8L * 0.11 - squabble * 0.24 + strideWeave * 0.85;
  let nL2P = -0.18 + gazePitch * 0.4 - sprint * 0.08 - wL * 0.065;
  let nL2Y = -0.22 + gazeYaw * 0.36 - fig8L * 0.08 - squabble * 0.18 - strideWeave * 0.52;
  let hLP = -0.05 + gazePitch * 0.45 + Math.cos(t * 4.1 + 0.7) * 0.06 - snapPulseL * 0.12;
  let hLY = -0.36 + gazeYaw * 0.24 + Math.sin(t * 4.8) * 0.055 - squabble * 0.34;
  let hLR = -0.08 + fig8L * 0.09 + squabble * 0.18 + strideWeave * 0.36;
  let jawL = 0.38 + Math.max(0, wL) * 0.18 + snapPulseL * 0.52 + squabble * 0.56 + sprint * 0.24;
  let browL = 0.24 + snapPulseL * 0.25 + squabble * 0.24 + sprint * 0.22;

  let nR1P = 0.18 - sprint * 0.18 + wR * 0.065 - squabble * 0.1 - strideWeave * 0.45;
  let nR1Y = -0.86 - sprint * 0.12 + gazeYaw * 0.34 + fig8R * 0.12 + curiousGlanceR * 0.14 - squabble * 0.18 + strideWeave * 0.85;
  let nR2P = -0.14 + gazePitch * 0.4 - sprint * 0.1 - wR * 0.05;
  let nR2Y = 0.22 + gazeYaw * 0.38 - fig8R * 0.09 + curiousGlanceR * 0.18 - strideWeave * 0.52;
  let hRP = -0.04 + gazePitch * 0.45 + Math.cos(t * 2.35 + 2.2) * 0.055;
  let hRY = 0.36 + gazeYaw * 0.22 + curiousGlanceR * 0.24 - squabble * 0.22;
  let hRR = Math.sin(t * 1.95 + 1.1) * 0.22 * (1 - sprint * 0.6) + squabble * 0.28 + strideWeave * 0.36;
  let jawR = 0.32 + Math.max(0, wR) * 0.14 + squabble * 0.28 + sprint * 0.24;
  let browR = 0.06 + squabble * 0.16 + sprint * 0.22;

  if (fighter.cinePose) {
    const isVic = fighter.phase === 'power_victim';
    const thr = isVic ? Math.sin(t * 20) * 0.26 : Math.sin(t * 9) * 0.12;
    const cp = fighter.cinePose;
    const flare = cp.hydraFlare ?? (isVic ? 0.52 : 0.44);
    const lunge = cp.hydraLunge ?? 0;
    nL1Y = flare - lunge * 0.22 + thr;
    nR1Y = -flare + lunge * 0.22 - thr;
    nL1P = (cp.headPitch || 0) * 0.45 + lunge * 0.38;
    nR1P = (cp.headPitch || 0) * 0.45 + lunge * 0.38;
    nL2P = lunge * 0.28;
    nR2P = lunge * 0.28;
    hLP = (cp.headPitch || 0) * 0.55;
    hRP = (cp.headPitch || 0) * 0.55;
    jawL = cp.jawOpen ?? (isVic ? 0.72 : 0.48);
    jawR = cp.jawOpen ?? (isVic ? 0.72 : 0.48);
    browL = isVic ? -0.18 : 0.38;
    browR = isVic ? -0.18 : 0.38;
  } else if (fighter.phase === 'toppled') {
    const downShake = Math.sin(t * 7.2);
    nL1P = 0.42 + downShake * 0.08;
    nR1P = 0.38 - downShake * 0.08;
    nL1Y = 0.56;
    nR1Y = -0.56;
    hLP = 0.24 + Math.sin(t * 5.1) * 0.12;
    hRP = 0.22 + Math.cos(t * 5.4) * 0.12;
    jawL = 0.58;
    jawR = 0.52;
  } else if ((fighter.recoilTimer || 0) > 0) {
    const rc = smoother(clamp((fighter.recoilTimer || 0) / 0.65, 0, 1));
    const relSigned = fighter.lastHitPopup?.relSigned ?? 0.5;
    const sideDir = Math.abs(relSigned) > 0.12 ? -Math.sign(relSigned) : -1;
    nL1P = -0.32 * rc;
    nR1P = -0.32 * rc;
    nL1Y = 0.46 + sideDir * 0.34 * rc;
    nR1Y = -0.46 + sideDir * 0.34 * rc;
    jawL = 0.82 * rc;
    jawR = 0.82 * rc;
  } else if (fighter.phase === 'brace') {
    // Protective 3-head Hydra Phalanx: outer necks tuck defensively with fangs bared
    nL1Y = 0.24;
    nR1Y = -0.24;
    nL1P = 0.22;
    nR1P = 0.22;
    hLP = -0.14;
    hRP = -0.14;
    jawL = 0.46;
    jawR = 0.46;
    browL = 0.36;
    browR = 0.36;
  } else if (fighter.phase === 'clinch' || fighter.phase === 'grapple') {
    // Flare outer heads wide outside the Collar-Tie V-Frame so spheres 6 & 9 never clip rival chest/head!
    const mode = fighter.clinchPose?.mode || 'wrestle';
    const cp = clamp(fighter.clinchPose?.p || 0, 0, 1);
    nL1Y = 0.52;
    nR1Y = -0.52;
    nL1P = -0.08;
    nR1P = -0.08;
    hLY = -0.28;
    hRY = 0.28;
    browL = 0.44;
    browR = 0.44;
    jawL = 0.38;
    jawR = 0.38;

    if (mode === 'pummel_atk') {
      const idx = fighter.clinchPose?.pummelIdx || 0;
      const snap = cp < 0.36 ? -smoother(cp / 0.36) * 0.35 : cp < 0.8 ? smoother((cp - 0.36) / 0.22) : 1 - (cp - 0.8) / 0.2;
      if (idx === 0) {
        nL1P = 0.36 * snap;
        nL2P = 0.28 * snap;
        nL1Y = 0.52 - 0.24 * Math.max(0, snap);
        jawL = cp < 0.48 ? 0.96 : 0.08;
      } else {
        nR1P = 0.36 * snap;
        nR2P = 0.28 * snap;
        nR1Y = -0.52 + 0.24 * Math.max(0, snap);
        jawR = cp < 0.48 ? 0.96 : 0.08;
      }
    } else if (mode === 'maul_atk') {
      const alt = Math.sin(cp * Math.PI * 4);
      nL1P = Math.max(-0.2, alt * 0.38);
      nR1P = Math.max(-0.2, -alt * 0.38);
      jawL = alt > 0 ? 0.12 : 0.92;
      jawR = alt < 0 ? 0.12 : 0.92;
    } else if (mode === 'breath_atk') {
      // All 3 Hydra heads lock onto the grappled rival and roar wide open for the Triple Siphon Blast!
      const vib = Math.sin(t * 36) * 0.05;
      nL1Y = 0.22;
      nR1Y = -0.22;
      nL1P = 0.16;
      nR1P = 0.16;
      nL2P = 0.12;
      nR2P = 0.12;
      hLP = -0.18;
      hRP = -0.18;
      hLY = -0.34;
      hRY = 0.34;
      jawL = 0.98 + vib;
      jawR = 0.98 - vib;
    }
  } else if (mv && (fighter.phase === 'tell' || fighter.phase === 'commit' || fighter.phase === 'active' || fighter.phase === 'recovery')) {
    const isWind = fighter.phase === 'tell' || fighter.phase === 'commit';
    const w = isWind ? smoother(fighter.phase === 'tell' ? pNorm * 0.88 : 0.88 + pNorm * 0.12) : 1;
    browL = 0.38;
    browR = 0.38;

    if (mv.id === 'light') {
      // Left Head coils high & snaps forward!
      if (isWind) {
        nL1P = -0.38 * w;
        nL2P = -0.28 * w;
        nL1Y = 0.46 * w;
        jawL = 0.92 * w;
      } else if (fighter.phase === 'active') {
        nL1P = 0.46;
        nL2P = 0.34;
        nL1Y = 0.14;
        jawL = pNorm < 0.35 ? 0.94 : 0.08;
      }
    } else if (mv.id === 'light_2') {
      // Right Head coils wide & whip-snaps across!
      if (isWind) {
        nR1P = -0.38 * w;
        nR2P = -0.28 * w;
        nR1Y = -0.48 * w;
        jawR = 0.92 * w;
      } else if (fighter.phase === 'active') {
        nR1P = 0.46;
        nR2P = 0.34;
        nR1Y = -0.14;
        jawR = pNorm < 0.35 ? 0.94 : 0.08;
      }
    } else if (mv.kind === 'breath') {
      // Triple Taro Gravity Torrent: majestic poised King-Ghidorah S-coil breath charge -> triple beam convergence!
      if (isWind) {
        nL1P = -0.2 * w;
        nR1P = -0.2 * w;
        nL2P = 0.14 * w;
        nR2P = 0.14 * w;
        nL1Y = 0.62 * w;
        nR1Y = -0.62 * w;
        hLY = -0.22 * w;
        hRY = 0.22 * w;
        hLP = -0.12 * w;
        hRP = -0.12 * w;
        jawL = 0.68 * w;
        jawR = 0.68 * w;
      } else if (fighter.phase === 'active') {
        nL1P = 0.24;
        nR1P = 0.24;
        nL2P = 0.16;
        nR2P = 0.16;
        nL1Y = 0.06;
        nR1Y = -0.06;
        hLP = -0.24;
        hRP = -0.24;
        const vib = Math.sin(t * 36) * 0.06;
        jawL = 0.96 + vib;
        jawR = 0.96 - vib;
      }
    } else if (mv.id === 'launcher') {
      // Rising Triple-Fang Uppercut Scoop: all 3 heads stay forward-poised low (ZERO upside-down floor faceplant!), then whip skyward!
      if (isWind) {
        nL1P = 0.08 * w;
        nR1P = 0.06 * w;
        nL2P = -0.06 * w;
        nR2P = -0.06 * w;
        nL1Y = 0.54;
        nR1Y = -0.54;
        hLP = -0.18 * w;
        hRP = -0.18 * w;
        jawL = 0.72 * w;
        jawR = 0.72 * w;
      } else if (fighter.phase === 'active') {
        nL1P = -0.22;
        nR1P = -0.2;
        nL2P = -0.12;
        nR2P = -0.12;
        nL1Y = 0.52;
        nR1Y = -0.52;
        hLP = -0.14;
        hRP = -0.14;
        jawL = 0.98;
        jawR = 0.98;
      }
    } else if (mv.id === 'backstep' || mv.id === 'wakeup_roar') {
      const flare = fighter.phase === 'active' ? 0.72 : 0.42;
      nL1Y = flare;
      nR1Y = -flare * 0.9;
      nL1P = fighter.phase === 'active' ? -0.46 : 0.22 * w;
      nR1P = fighter.phase === 'active' ? -0.34 : 0.18 * w;
      jawL = fighter.phase === 'active' ? 1.12 : 0.34 * w;
      jawR = fighter.phase === 'active' ? 1.08 : 0.34 * w;
    } else if (
      mv.kind === 'apex_starter' ||
      mv.kind === 'charge_heavy' ||
      mv.id === 'charge_smash' ||
      mv.id === 'combo_finisher' ||
      mv.id === 'dash_attack' ||
      mv.id === 'riposte'
    ) {
      // Majestic King-Ghidorah 3-Head Fan Coil: wide staggered height & yaw separation (ZERO stacked pancake heads!) -> Viper Snap!
      if (isWind) {
        nL1P = 0.06 * w;
        nR1P = -0.36 * w;
        nL2P = -0.06 * w;
        nR2P = 0.24 * w;
        nL1Y = 0.82 * w;
        nR1Y = -0.82 * w;
        hLP = -0.08 * w;
        hRP = 0.06 * w;
        hLY = -0.34 * w;
        hRY = 0.34 * w;
        hLR = -0.14 * w;
        hRR = 0.16 * w;
        jawL = 1.0 * w;
        jawR = 0.98 * w;
        browL = 0.48;
        browR = 0.48;
      } else if (fighter.phase === 'active') {
        const isAir = (fighter.y || 0) > 0.75;
        const isApex = mv.kind === 'apex_starter';
        nL1P = isApex ? 0.12 : isAir ? 0.14 : 0.26;
        nR1P = isApex ? -0.18 : isAir ? 0.12 : 0.22;
        nL2P = isAir ? -0.08 : 0.06;
        nR2P = isAir ? -0.08 : 0.06;
        nL1Y = isApex ? 0.72 : isAir ? 0.44 : 0.34;
        nR1Y = isApex ? -0.72 : isAir ? -0.44 : -0.34;
        hLP = -0.18;
        hRP = -0.16;
        hLY = isApex ? -0.28 : -0.16;
        hRY = isApex ? 0.28 : 0.16;
        // Staggered 3-head fang snap (`L -> Center -> R`) or roaring King-Ghidorah Apex fan!
        jawL = isApex ? 1.04 : pNorm < 0.3 ? 1.12 : 0.08;
        jawR = isApex ? 1.02 : pNorm < 0.38 ? 1.12 : 0.08;
      }
    } else if (mv.id === 'heavy') {
      // Pearl-Tail Sweep & Pressurized Boba Mortar Volley!
      const tailJoints = [J.tail1, J.tail2, J.tail3, J.tail4, J.tail5];
      const sweep = isWind ? 0.58 * w : fighter.phase === 'active' ? lerp(0.58, -0.82, smoother(pNorm)) : -0.52 * (1 - pNorm);
      for (let i = 0; i < 5; i++) {
        const tj = tailJoints[i];
        if (tj) tj.rotation.y = damp(tj.rotation.y, sweep * (1 + i * 0.14), 22, dt);
      }
      nL1P = isWind ? -0.26 * w : 0.28;
      nR1P = isWind ? -0.26 * w : 0.28;
      jawL = fighter.phase === 'active' ? 0.92 : 0.45 * w;
      jawR = fighter.phase === 'active' ? 0.92 : 0.45 * w;
    } else {
      // Tri-head unison slam / gore (`combo_finisher`, `charge_smash`, `charge_heavy`, `riposte`)
      const pitch = isWind ? -0.36 * w : fighter.phase === 'active' ? 0.42 : 0.18 * (1 - pNorm);
      nL1P = pitch;
      nR1P = pitch;
      nL2P = pitch * 0.65;
      nR2P = pitch * 0.65;
      jawL = fighter.phase === 'active' ? 0.94 : 0.65 * w;
      jawR = fighter.phase === 'active' ? 0.94 : 0.65 * w;
    }
  }

  if (fighter.cinePose || fighter.phase !== 'idle') {
    hLR = 0;
    hRR = 0;
  } else if (fighter.victoryActive) {
    const vh = getBasiliskVictoryHeads(fighter, speed);
    if (vh) {
      nL1P = lerp(nL1P, vh.nL1P, vh.w);
      nL1Y = lerp(nL1Y, vh.nL1Y, vh.w);
      nL2P = lerp(nL2P, vh.nL2P, vh.w);
      nL2Y = lerp(nL2Y, vh.nL2Y, vh.w);
      hLP = lerp(hLP, vh.hLP, vh.w);
      hLY = lerp(hLY, vh.hLY, vh.w);
      hLR = lerp(hLR, vh.hLR, vh.w);
      jawL = lerp(jawL, vh.jawL, vh.w);
      browL = lerp(browL, vh.browL, vh.w);
      nR1P = lerp(nR1P, vh.nR1P, vh.w);
      nR1Y = lerp(nR1Y, vh.nR1Y, vh.w);
      nR2P = lerp(nR2P, vh.nR2P, vh.w);
      nR2Y = lerp(nR2Y, vh.nR2Y, vh.w);
      hRP = lerp(hRP, vh.hRP, vh.w);
      hRY = lerp(hRY, vh.hRY, vh.w);
      hRR = lerp(hRR, vh.hRR, vh.w);
      jawR = lerp(jawR, vh.jawR, vh.w);
      browR = lerp(browR, vh.browR, vh.w);
    }
  }

  // Radial Ghidorah Y-Fork Splay Roll (`neck1` arcs outward, `neck2` counter-curves upright; converges inward on point-blank clinch breath!)
  const inClinchBreath = (fighter.phase === 'clinch' || fighter.phase === 'grapple') && fighter.clinchPose?.mode === 'breath_atk';
  const turnSlither = clamp(-(fighter.angVel || 0) * 0.048, -0.18, 0.18);
  const inBreathActive = mv?.kind === 'breath' && fighter.phase === 'active';
  const splayL = inClinchBreath ? 0.06 : inBreathActive ? 0.12 : clamp(0.48 + Math.max(0, nL1Y) * 0.18, 0.22, 0.62);
  const splayR = inClinchBreath ? 0.06 : inBreathActive ? 0.12 : clamp(0.48 + Math.max(0, -nR1Y) * 0.18, 0.22, 0.62);

  J.neckL1.rotation.x = damp(J.neckL1.rotation.x, nL1P, k, dt);
  J.neckL1.rotation.y = damp(J.neckL1.rotation.y, nL1Y + turnSlither * 0.65, k, dt);
  J.neckL1.rotation.z = damp(J.neckL1.rotation.z, -splayL + turnSlither * 0.4, k, dt);
  J.neckL2.rotation.x = damp(J.neckL2.rotation.x, nL2P, k, dt);
  J.neckL2.rotation.y = damp(J.neckL2.rotation.y, nL2Y + turnSlither * 0.9, k, dt);
  J.neckL2.rotation.z = damp(J.neckL2.rotation.z, splayL * 0.58 - turnSlither * 0.3, k, dt);
  J.headL.rotation.x = damp(J.headL.rotation.x, hLP, k, dt);
  J.headL.rotation.y = damp(J.headL.rotation.y, hLY, k, dt);
  J.headL.rotation.z = damp(J.headL.rotation.z, hLR, k, dt);
  if (J.browL) J.browL.rotation.x = damp(J.browL.rotation.x, browL, k, dt);
  J.jawL.rotation.x = damp(J.jawL.rotation.x, jawL, 26, dt);

  J.neckR1.rotation.x = damp(J.neckR1.rotation.x, nR1P, k, dt);
  J.neckR1.rotation.y = damp(J.neckR1.rotation.y, nR1Y + turnSlither * 0.65, k, dt);
  J.neckR1.rotation.z = damp(J.neckR1.rotation.z, splayR + turnSlither * 0.4, k, dt);
  J.neckR2.rotation.x = damp(J.neckR2.rotation.x, nR2P, k, dt);
  J.neckR2.rotation.y = damp(J.neckR2.rotation.y, nR2Y + turnSlither * 0.9, k, dt);
  J.neckR2.rotation.z = damp(J.neckR2.rotation.z, -splayR * 0.58 - turnSlither * 0.3, k, dt);
  J.headR.rotation.x = damp(J.headR.rotation.x, hRP, k, dt);
  J.headR.rotation.y = damp(J.headR.rotation.y, hRY, k, dt);
  J.headR.rotation.z = damp(J.headR.rotation.z, hRR, k, dt);
  if (J.browR) J.browR.rotation.x = damp(J.browR.rotation.x, browR, k, dt);
  J.jawR.rotation.x = damp(J.jawR.rotation.x, jawR, 26, dt);
}

/**
 * C0/C1-Continuous Zero-Teleport Power Move Choreography for Boba Basilisk (`triple_straw_siphon` & `taro_tempest_bombardment`).
 * @param {any} dir PowerMoveDirector
 * @param {KB.PowerMoveSpec} pm
 * @param {any} atk
 * @param {any} vic
 * @param {number} p
 * @param {number} sinY @param {number} cosY
 * @returns {boolean}
 */
export function choreographBasiliskPowerMove(dir, pm, atk, vic, p, sinY, cosY) {
  const slot = atk.slot;

  if (pm.id === 'triple_straw_siphon') {
    const closeK = smooth(clamp(p / 0.22, 0, 1));
    const coilOsc = Math.sin(p * 26) * closeK;
    const blastK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;

    const lockAtkX = dir.vic0.x - sinY * (11.6 * TITAN_SCALE);
    const lockAtkZ = dir.vic0.z - cosY * (11.6 * TITAN_SCALE);
    atk.x = lerp(dir.atk0.x, lockAtkX, closeK);
    atk.z = lerp(dir.atk0.z, lockAtkZ, closeK);
    atk.y = lerp(dir.atk0.y, 0, closeK);
    atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, closeK);

    vic.x = dir.vic0.x + sinY * (5.0 * blastK);
    vic.z = dir.vic0.z + cosY * (5.0 * blastK);
    vic.y = lerp(dir.vic0.y, 0, closeK);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), closeK);

    const pouring = p >= 0.3 && p <= 0.86;
    const gripW = closeK * (1 - blastK);
    atk.cinePose = {
      pelvisY: -1.05 * closeK + coilOsc * 0.1,
      torsoPitch: pouring ? 0.14 : 0.08 + p * 0.08,
      torsoYaw: coilOsc * 0.09,
      headPitch: pouring ? -0.2 : -0.18,
      headYaw: 0,
      jawOpen: pouring ? 1.04 : 0.45 + closeK * 0.25,
      hydraFlare: pouring ? 0.28 : 0.5,
      hydraLunge: pouring ? 0.32 : 0,
      gripPartner: gripW,
      gripHigh: true,
      clawCurl: 1.08,
    };
    vic.cinePose = {
      pelvisY: -1.88,
      torsoPitch: -0.28 - Math.abs(coilOsc) * 0.1 - blastK * 0.16,
      headPitch: -0.44,
      headYaw: 0,
      jawOpen: 0.94,
      gripPartner: gripW * 0.85,
      gripHigh: true,
    };

    if (pouring) dir.setCutsceneBeam(slot, 0xb668ff, 0xfff0d6, true, 1);
    else dir.clearCutsceneBeam(slot);
    return true;
  }

  if (pm.id === 'taro_tempest_bombardment') {
    const closeK = smooth(clamp(p / 0.22, 0, 1));
    const flurryU = clamp((p - 0.22) / 0.42, 0, 1);
    const blastK = p > 0.64 ? smooth((p - 0.64) / 0.36) : 0;

    const baseAtkX = dir.vic0.x - sinY * (11.2 * TITAN_SCALE);
    const baseAtkZ = dir.vic0.z - cosY * (11.2 * TITAN_SCALE);
    const driveDist = flurryU * 4.0;

    atk.x = lerp(dir.atk0.x, baseAtkX, closeK) + sinY * driveDist;
    atk.z = lerp(dir.atk0.z, baseAtkZ, closeK) + cosY * driveDist;
    atk.y = lerp(dir.atk0.y, 0, closeK);
    atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, closeK);

    vic.x = dir.vic0.x + sinY * (driveDist + blastK * 6.6);
    vic.z = dir.vic0.z + cosY * (driveDist + blastK * 6.6);
    vic.y = lerp(dir.vic0.y, 0, closeK);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), closeK);

    if (p < 0.22) {
      atk.cinePose = {
        pelvisY: -0.95 * closeK,
        torsoPitch: -0.24 * closeK,
        headPitch: -0.32 * closeK,
        jawOpen: 0.92 * closeK,
        hydraFlare: 0.56,
        armLPitch: lerp(-0.35, -1.45, closeK),
        armRPitch: lerp(-0.35, -1.45, closeK),
      };
      vic.cinePose = { pelvisY: -1.65, torsoPitch: -0.18 * closeK, headPitch: -0.22 * closeK };
    } else if (p < 0.64) {
      const swing = Math.sin(flurryU * Math.PI * 4);
      const blowIdx = Math.floor(flurryU * 4);
      if (blowIdx !== dir._beatBlowIdx) {
        dir._beatBlowIdx = blowIdx;
        dir.fx?.burst(lerp(atk.x, vic.x, 0.56), 11.4, lerp(atk.z, vic.z, 0.56), {
          count: 14,
          colors: [0xc982ff, 0xffe4bd, 0x260a22],
          speed: 21,
          size: 0.8,
          life: 0.44,
          dirX: sinY,
          dirZ: cosY,
        });
        dir.camera?.addShake(0.95);
        dir.audio?.playImpact(0.92, 'hit');
      }
      const punchEnv = smooth(clamp(flurryU / 0.15, 0, 1)) * (1 - smooth(clamp((flurryU - 0.86) / 0.14, 0, 1)));
      atk.cinePose = {
        pelvisY: -1.32,
        torsoPitch: 0.18,
        torsoYaw: swing * 0.78,
        headPitch: -0.12,
        jawOpen: 0.92,
        hydraFlare: 0.46,
        hydraLunge: Math.abs(swing) * 0.55,
        punchPartner: punchEnv,
        punchSwing: swing,
      };
      vic.cinePose = {
        pelvisY: -1.75 - Math.abs(swing) * 0.2,
        torsoPitch: -0.22 - Math.abs(swing) * 0.16,
        torsoYaw: -swing * 0.48,
        torsoRoll: swing * 0.22,
        headPitch: -0.35,
        jawOpen: 0.88,
      };
    } else {
      const roarK = smooth(clamp((p - 0.64) / 0.16, 0, 1));
      const settleOut = 1 - smooth(clamp((p - 0.84) / 0.16, 0, 1));
      const roarArm = lerp(-0.42, lerp(-0.95, -1.75, roarK), settleOut);
      atk.cinePose = {
        pelvisY: lerp(-1.32, -0.75, roarK),
        torsoPitch: lerp(0.24, 0.14, 1 - settleOut),
        headPitch: -0.18,
        headYaw: 0,
        armLPitch: roarArm,
        armRPitch: roarArm,
        hydraFlare: 0.26,
        hydraLunge: 0.38 * settleOut,
        jawOpen: 0.32 + 0.74 * settleOut,
      };
      vic.cinePose = { pelvisY: -2.05, pelvisPitch: -0.36, torsoPitch: -0.32 };
      if (p < 0.88) dir.setCutsceneBeam(slot, 0xb668ff, 0xfff0d6, false, 1);
      else dir.clearCutsceneBeam(slot);
    }
    return true;
  }

  return false;
}

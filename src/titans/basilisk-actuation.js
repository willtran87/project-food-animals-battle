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
import { readHold, slimInset } from './grip-hold.js';
import { getBasiliskVictoryHeads } from './victory.js';
import { CLIMAX_P, flurry, groundBounce, launchOut, strikeTrack } from '../combat/powermove-timing.js';

/** Where a claw rests between blows, on the 0 (folded) .. 1 (contact) line of `strikeL` / `strikeR`. */
const CLAW_GUARD = 0.24;
/** Root to root distance at which the Hydra's hands reach a standing rival's ribs. */
const SIPHON_REACH = 8.85 * TITAN_SCALE;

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

  let nL1P = 0.24 - sprint * 0.18 + wL * 0.08 + squabble * 0.08 + strideWeave * 0.45;
  let nL1Y = 0.92 + sprint * 0.12 + gazeYaw * 0.34 + fig8L * 0.11 - squabble * 0.24 + strideWeave * 0.85;
  let nL2P = -0.18 + gazePitch * 0.4 - sprint * 0.08 - wL * 0.065;
  let nL2Y = -0.22 + gazeYaw * 0.36 - fig8L * 0.08 - squabble * 0.18 - strideWeave * 0.52;
  let hLP = -0.05 + gazePitch * 0.45 + Math.cos(t * 4.1 + 0.7) * 0.06 - snapPulseL * 0.12;
  let hLY = -0.36 + gazeYaw * 0.24 + Math.sin(t * 4.8) * 0.055 - squabble * 0.34;
  let hLR = -0.08 + fig8L * 0.09 + squabble * 0.18 + strideWeave * 0.36;
  let jawL = 0.56 + Math.max(0, wL) * 0.16 + snapPulseL * 0.48 + squabble * 0.44 + sprint * 0.2;
  let browL = 0.24 + snapPulseL * 0.25 + squabble * 0.24 + sprint * 0.22;

  let nR1P = 0.16 - sprint * 0.18 + wR * 0.065 - squabble * 0.1 - strideWeave * 0.45;
  let nR1Y = -0.92 - sprint * 0.12 + gazeYaw * 0.34 + fig8R * 0.12 + curiousGlanceR * 0.14 - squabble * 0.18 + strideWeave * 0.85;
  let nR2P = -0.14 + gazePitch * 0.4 - sprint * 0.1 - wR * 0.05;
  let nR2Y = 0.22 + gazeYaw * 0.38 - fig8R * 0.09 + curiousGlanceR * 0.18 - strideWeave * 0.52;
  let hRP = -0.04 + gazePitch * 0.45 + Math.cos(t * 2.35 + 2.2) * 0.055;
  let hRY = 0.36 + gazeYaw * 0.22 + curiousGlanceR * 0.24 - squabble * 0.22;
  let hRR = Math.sin(t * 1.95 + 1.1) * 0.22 * (1 - sprint * 0.6) + squabble * 0.28 + strideWeave * 0.36;
  let jawR = 0.52 + Math.max(0, wR) * 0.14 + squabble * 0.28 + sprint * 0.2;
  let browR = 0.06 + squabble * 0.16 + sprint * 0.22;

  if (fighter.cinePose) {
    const isVic = fighter.phase === 'power_victim';
    const cp = fighter.cinePose;
    const thr = isVic ? Math.sin(t * 20) * 0.26 * (cp.struggle ?? 1) : Math.sin(t * 9) * 0.12;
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
    if (cp.hydraL !== undefined) {
      // Per-head strikes: rear back with the jaw gaping (negative), then dart in and snap shut (positive)
      const l = clamp(cp.hydraL, -1, 1.1);
      const r = clamp(cp.hydraR, -1, 1.1);
      nL1P += l * 0.46;
      nR1P += r * 0.46;
      nL2P += l * (l < 0 ? -0.3 : 0.36);
      nR2P += r * (r < 0 ? -0.3 : 0.36);
      nL1Y = lerp(nL1Y, 0.1, Math.max(0, l) * 0.8);
      nR1Y = lerp(nR1Y, -0.1, Math.max(0, r) * 0.8);
      hLP -= Math.max(0, l) * 0.42;
      hRP -= Math.max(0, r) * 0.42;
      jawL = l > 0.8 ? 0.08 : l < -0.1 || l > 0.05 ? 1.12 : jawL;
      jawR = r > 0.8 ? 0.08 : r < -0.1 || r > 0.05 ? 1.12 : jawR;
    }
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
        nL1Y = 0.04;
        nR1Y = -0.04;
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
  const splayL = inClinchBreath ? 0.06 : inBreathActive ? 0.06 : clamp(0.52 + Math.max(0, nL1Y) * 0.2, 0.24, 0.66);
  const splayR = inClinchBreath ? 0.06 : inBreathActive ? 0.06 : clamp(0.52 + Math.max(0, -nR1Y) * 0.2, 0.24, 0.66);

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
    // Seize the ribs, haul the rival in and off the street on bent arms, drain them mid-air through all three straws,
    // press them up, then drive them down and shove them away
    const closeK = smooth(clamp(p / 0.16, 0, 1));
    const seize = smooth(clamp((p - 0.07) / 0.09, 0, 1));
    const hoist = smooth(clamp((p - 0.17) / 0.14, 0, 1));
    const coil = smooth(clamp((p - 0.535) / 0.055, 0, 1));
    const slam = Math.pow(clamp((p - 0.595) / (CLIMAX_P - 0.595), 0, 1), 1.6);
    const post = clamp((p - CLIMAX_P) / 0.2, 0, 1);
    const slide = launchOut(post, 2.2);
    const triumph = smooth(clamp((p - 0.76) / 0.1, 0, 1)) * (1 - smooth(clamp((p - 0.93) / 0.07, 0, 1)));
    const pouring = p >= 0.29 && p <= 0.56;
    const drain = clamp((p - 0.29) / 0.27, 0, 1);
    const gulp = pouring ? Math.sin(p * 96) : 0;
    // Slow pull of the arms with each long swallow
    const haul = Math.sin(drain * Math.PI * 4) * (1 - coil);

    const lockX = dir.vic0.x - sinY * SIPHON_REACH;
    const lockZ = dir.vic0.z - cosY * SIPHON_REACH;
    atk.x = lerp(dir.atk0.x, lockX, closeK);
    atk.z = lerp(dir.atk0.z, lockZ, closeK);
    atk.y = lerp(dir.atk0.y, 0, closeK);
    atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, closeK);

    const inset = slimInset(vic);
    // The arms carry the rival: how far the elbows fold sets how near it hangs, whatever the two builds are
    if (post < 1e-4 || !dir._siphon) {
      const h = readHold(atk, vic);
      const rise = lerp(1.7 + 0.7 * haul, 4.1, coil);
      const y = Math.max(0, h.shoulderY + rise - h.gripY) * hoist * (1 - slam);
      const span = h.reach * lerp(lerp(lerp(0.94, 0.82 - 0.06 * haul, hoist), 0.98, coil), 0.78, slam);
      const up = clamp(y + h.gripY - h.shoulderY, -span * 0.9, span * 0.9);
      // Never nearer than the two chests allow; a slim rival can hang closer
      const room = lerp(lerp(9.6, 9, coil) - inset * 0.65, 11.8, slam);
      dir._siphon = { ahead: Math.max(room, h.shoulderF + Math.sqrt(span * span - up * up) - h.gripF - inset), y };
    }
    const drawn = smooth(clamp((p - 0.15) / 0.08, 0, 1));
    const ahead = lerp(SIPHON_REACH, dir._siphon.ahead, drawn) + 8.4 * slide;
    vic.x = lockX + sinY * ahead;
    vic.z = lockZ + cosY * ahead;
    vic.y = lerp(dir.vic0.y, 0, closeK) + dir._siphon.y + 2.6 * groundBounce(post);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), closeK);
    if (post >= 0.62) dir.landBeat(10, { ground: true, power: 0.75 });

    // Hands stay on through the slam and push off as the rival leaves
    const gripW = seize * (1 - smooth(clamp((p - 0.652) / 0.03, 0, 1)));
    atk.cinePose = {
      pelvisY: lerp(-1.5 * closeK, -0.55, hoist) - 0.5 * (1 - coil) * hoist - 1.1 * slam * (1 - triumph) + gulp * 0.06,
      pelvisZ: 0.5 * slam * (1 - slide),
      torsoPitch: lerp(0.2, -0.04, hoist) - 0.22 * coil + 0.62 * slam * (1 - smooth(post)) - 0.3 * triumph,
      torsoYaw: 0.14 * Math.sin(drain * Math.PI * 3) * (1 - coil),
      headPitch: pouring ? -0.2 : -0.18 - 0.14 * coil - 0.16 * triumph,
      headYaw: 0,
      jawOpen: pouring ? 1.04 : slam > 0 ? lerp(0.3, 1.1, triumph) : 0.45 + closeK * 0.25,
      hydraFlare: pouring ? 0.28 : lerp(0.5, 0.78, Math.max(coil * (1 - slam), triumph)),
      hydraLunge: pouring ? -0.12 + gulp * 0.05 : -0.5 * coil * (1 - slam) + 0.5 * slam * (1 - slide) - 0.45 * triumph,
      gripPartner: gripW,
      gripInset: inset,
      gripUnder: hoist * (1 - slam),
      clawCurl: 1.08,
      // Reaches in with folded arms, drops them bent after the shove, then flexes both in triumph
      armLPitch: lerp(-0.75, -1.45, triumph),
      armRPitch: lerp(-0.6, -1.6, triumph),
      armLRoll: lerp(0.45, 0.85, triumph),
      armRRoll: lerp(-0.45, -0.85, triumph),
      foreLPitch: lerp(-1.25, -1.15, triumph),
      foreRPitch: lerp(-1.1, -1.35, triumph),
    };
    // The rival claws at the Hydra's shoulders, loses its hold as it is drained and hangs with its arms trailing,
    // clear of the Hydra's. The slam throws them out sideways.
    const slack = smooth(clamp((p - 0.2) / 0.12, 0, 1));
    const flung = (coil * 0.35 + slam) * (1 - 0.45 * smooth(post));
    vic.cinePose = {
      pelvisY: lerp(-1.6 * closeK, -0.5, hoist) - 1.4 * slam,
      pelvisPitch: 0.1 * hoist * (1 - slam) - 0.22 * slide,
      torsoPitch: -0.26 - 0.18 * drain * (1 - slam),
      headPitch: -0.4 - 0.12 * drain + 0.4 * slide,
      headYaw: 0,
      jawOpen: 0.94,
      legLPitch: -0.3 - 0.35 * (1 - drain),
      legRPitch: -0.3 - 0.35 * (1 - drain),
      gripPartner: seize * 0.85 * (1 - slack),
      gripHigh: true,
      struggle: post > 0 ? 0.15 : lerp(1, 0.25, drain),
      armLPitch: lerp(-0.95, 0.42, slack) - 0.6 * smooth(post),
      armRPitch: lerp(-0.95, 0.56, slack) - 0.6 * smooth(post),
      armLRoll: lerp(0.58, 0.36, slack) + 0.95 * flung,
      armRRoll: lerp(-0.58, -0.44, slack) - 0.85 * flung,
      foreLPitch: lerp(-0.35, -0.12, slack),
      foreRPitch: lerp(-0.35, -0.2, slack),
    };

    if (pouring) dir.setCutsceneBeam(slot, 0xb668ff, 0xfff0d6, true, 1);
    else dir.clearCutsceneBeam(slot);
    return true;
  }

  if (pm.id === 'taro_tempest_bombardment') {
    // Left head, right head, crowned centre head, then all three strike as one before the tri-beam
    const STEP = 1.4;
    const closeK = smooth(clamp(p / 0.2, 0, 1));
    const u = (p - 0.22) / 0.28;
    const started = u > 0;
    const heads = [strikeTrack(u, 3, 0), strikeTrack(u, 3, 1), strikeTrack(u, 3, 2)];
    const f = flurry(u, 3);
    const coil = smooth(clamp((p - 0.5) / 0.075, 0, 1));
    const smash = Math.pow(clamp((p - 0.585) / (CLIMAX_P - 0.585), 0, 1), 1.6);
    const post = clamp((p - CLIMAX_P) / 0.2, 0, 1);
    const recover = smooth(clamp((p - 0.648) / 0.05, 0, 1));
    const roar = smooth(clamp((p - 0.88) / 0.07, 0, 1));

    const vicDrive = started ? STEP * (f.landed > f.idx ? f.idx + launchOut((f.local - 0.68) / 0.32) : f.landed) : 0;
    // A longer stride into the third blow, since both claws land square with no turned shoulder to add reach. The coil
    // rocks back out of it.
    const crowd = 1.1 * smooth(clamp((u * 3 - 2) / 0.6, 0, 1)) * (1 - coil);
    const atkDrive = started ? STEP * lerp(Math.max(0, f.idx - 1), f.idx, smooth(clamp(f.local / 0.5, 0, 1))) + STEP * coil + crowd : 0;
    const baseX = dir.vic0.x - sinY * (12.6 * TITAN_SCALE);
    const baseZ = dir.vic0.z - cosY * (12.6 * TITAN_SCALE);
    atk.x = lerp(dir.atk0.x, baseX, closeK) + sinY * atkDrive;
    atk.z = lerp(dir.atk0.z, baseZ, closeK) + cosY * atkDrive;
    atk.y = lerp(dir.atk0.y, 0, closeK);
    atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, closeK);

    vic.x = dir.vic0.x + sinY * (vicDrive + 9.4 * launchOut(post, 2.6));
    vic.z = dir.vic0.z + cosY * (vicDrive + 9.4 * launchOut(post, 2.6));
    vic.y = lerp(dir.vic0.y, 0, closeK) + 2.4 * groundBounce(post);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), closeK);

    if (f.landed > 0 && started) dir.landBeat(f.landed, { side: [1, -1, 0][f.landed - 1], power: 0.75 + 0.2 * f.landed });
    if (post >= 0.62) dir.landBeat(10, { ground: true, power: 0.9 });

    // The body follows whichever head is striking
    const bite = Math.max(0, ...heads);
    const wind = Math.max(0, -Math.min(...heads) / 0.16);
    const tri = -coil * (1 - smash) + smash * (1 - recover);
    const hurt = f.landed / 3;
    // Left claw, right claw, then both: each folds back beside the chest, swipes in with its own head, and returns
    // to a bent guard. Both load up for the coil and drive in together on the smash.
    const claw = (/** @type {number} */ own) => {
      const blow = own + heads[2];
      const free = CLAW_GUARD + (blow < 0 ? CLAW_GUARD * 6 : 1 - CLAW_GUARD) * blow;
      return lerp(free * (1 - coil), 1, smash);
    };
    const claws = smooth(clamp((p - 0.12) / 0.08, 0, 1)) * (1 - recover);
    atk.cinePose = {
      pelvisY: -0.95 * closeK - 0.35 * bite + 0.55 * coil * (1 - smash) - 1.0 * smash * (1 - recover),
      pelvisZ: 0.45 * bite + 0.2 * Math.max(0, tri),
      torsoPitch: started ? 0.06 + 0.2 * bite - 0.12 * wind + (tri < 0 ? 0.42 : 0.16) * tri - 0.34 * roar : -0.24 * closeK,
      torsoYaw: 0.34 * (heads[1] - heads[0]),
      headPitch: started ? -0.12 - 0.14 * roar : -0.32 * closeK,
      headYaw: 0,
      neckLunge: heads[2] * (heads[2] < 0 ? 3 : 1) + (tri < 0 ? 1.1 : 0.7) * tri,
      hydraL: heads[0] * (heads[0] < 0 ? 4 : 1) + 1.1 * tri,
      hydraR: heads[1] * (heads[1] < 0 ? 4 : 1) + 1.1 * tri,
      hydraFlare: lerp(0.56, 0.3, recover) + 0.42 * roar,
      hydraLunge: 0.34 * recover * (1 - roar) - 0.4 * roar,
      jawOpen: started ? lerp(0.62, 1.06, Math.max(coil * (1 - smash), recover)) : 0.92 * closeK,
      strikePartner: claws,
      strikeL: claw(heads[0]),
      strikeR: claw(heads[1]),
      // Runs in with folded arms, braces them against the kick of the tri-beam, then throws them open in the roar
      armLPitch: lerp(lerp(-0.35, -0.9, closeK), -0.55, recover) - 0.75 * roar,
      armRPitch: lerp(lerp(-0.35, -0.9, closeK), -0.7, recover) - 0.6 * roar,
      armLRoll: lerp(0.42, 0.6, recover) + 0.2 * roar,
      armRRoll: lerp(-0.42, -0.6, recover) - 0.2 * roar,
      foreLPitch: lerp(lerp(-0.6, -1.6, closeK), -1.35, recover) + 0.45 * roar,
      foreRPitch: lerp(lerp(-0.6, -1.6, closeK), -1.2, recover) + 0.3 * roar,
    };
    vic.cinePose =
      p < CLIMAX_P
        ? {
            pelvisY: -1.2 * closeK - 0.6 * hurt,
            torsoPitch: -0.16 * closeK - 0.12 * hurt,
            headPitch: -0.22 * closeK - 0.12 * hurt - 0.1 * coil,
            jawOpen: 0.6 + 0.3 * hurt,
            struggle: lerp(0.8, 0.3, hurt),
          }
        : { pelvisY: -2.05, pelvisPitch: -0.36 * launchOut(post), torsoPitch: -0.32, headPitch: 0.08 };
    if (p >= 0.7 && p < 0.88) dir.setCutsceneBeam(slot, 0xb668ff, 0xfff0d6, false, 1);
    else dir.clearCutsceneBeam(slot);
    return true;
  }

  return false;
}

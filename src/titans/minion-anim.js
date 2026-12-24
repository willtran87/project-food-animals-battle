// @ts-check
/**
 * Studio-Crisp Juvenile Companion Minion Actuation, 24–30 Hz Stepped Pixel-Art Cadence,
 * 3-Stage Anticipation-Hold -> Ballistic Launch -> Landing Squash Pounce Envelopes,
 * Ground-Clamped Foot Cycles, Tumbled KO Bounce Physics, and `[T]` Herd Shield / Pack Sync-Pounce Choreography
 * (`src/titans/minion-anim.js`).
 */
import { angleDiff, clamp, damp, lerp } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { coilHold, crispStrike, stepQuantize } from './anim-curves.js';
import { feelHit } from './minion-hit.js';
import { driveMinionLimbs } from './minion-motion.js';
import { computeMinionVictoryPose } from './victory.js';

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
  const active = phase === 'tell' || phase === 'active' || (minion._herdShieldTimer || 0) > 0;
  const clk = minion.idleClock || 0;

  if (ud) {
    const wantFlex = phase === 'ko' ? 0 : active ? 1.12 : 0.34;
    if (ud.muscleFlex) ud.muscleFlex.value = damp(ud.muscleFlex.value, wantFlex, 16, dt);
    if (ud.organPulse) {
      ud.organPulse.value.set(phase === 'ko' ? 0 : active ? 1.08 : 0.48, clk * 5.4);
    }
    if (ud.peristalsis) {
      ud.peristalsis.value.set(phase === 'ko' ? 0 : active ? 0.98 : 0.38, (clk * (active ? 2.1 : 0.85)) % 1.0);
    }
  }

  if (!O || phase === 'ko') return;
  const mBeat = lubDubWave(clk * (active ? 9.5 : 6.4));
  const mResp = Math.sin(clk * 4.6);

  if (O.butterOrgan) {
    O.butterOrgan.position.y = 4.92 + Math.sin(clk * 5.6) * (active ? 0.18 : 0.1);
    O.butterOrgan.rotation.x = Math.sin(clk * 3.8) * 0.07;
    O.butterOrgan.rotation.z = Math.cos(clk * 4.3) * 0.07;
    const bS = 1.0 + Math.max(0, mResp) * 0.08 + (active ? 0.12 : 0);
    O.butterOrgan.scale.set(bS, 0.96 + (bS - 1) * 1.15, bS);
  }
  if (O.throatSac) {
    const tS = active ? 1.42 + Math.sin(clk * 18) * 0.12 : 1.0 + Math.max(0, mResp) * 0.24 + mBeat * 0.06;
    O.throatSac.scale.set(tS, 0.94 + (tS - 1) * 0.6, tS * 1.08);
  }
  if (O.heartOrgan) {
    const hS = 1.0 + mBeat * (active ? 0.34 : 0.22);
    O.heartOrgan.scale.set(hS, hS * 1.06, hS * 1.1);
  }
  if (O.earSpoonL && O.earSpoonR) {
    const twitchL = Math.max(0, Math.sin(clk * 2.9 + 0.4) - 0.86) * 1.6;
    const twitchR = Math.max(0, Math.sin(clk * 3.3 + 2.1) - 0.88) * 1.6;
    const perkZ = phase === 'tell' ? 0.34 : phase === 'active' || phase === 'flinch' ? -0.28 : Math.sin(clk * 2.2) * 0.06;
    const pinY = phase === 'active' || phase === 'flinch' ? -0.38 : phase === 'tell' ? 0.18 : 0;
    O.earSpoonL.rotation.z = damp(O.earSpoonL.rotation.z, perkZ + twitchL * 0.22, 24, dt);
    O.earSpoonR.rotation.z = damp(O.earSpoonR.rotation.z, -perkZ - twitchR * 0.22, 24, dt);
    O.earSpoonL.rotation.y = damp(O.earSpoonL.rotation.y, pinY, 24, dt);
    O.earSpoonR.rotation.y = damp(O.earSpoonR.rotation.y, -pinY, 24, dt);
  }
  if (O.hoodL && O.hoodR) {
    const flare = active ? 0.58 + Math.sin(clk * 16) * 0.08 : 0.1 + Math.max(0, mResp) * 0.16;
    O.hoodL.rotation.y = damp(O.hoodL.rotation.y, flare, 22, dt);
    O.hoodR.rotation.y = damp(O.hoodR.rotation.y, -flare, 22, dt);
  }
  if (O.tongue) {
    const taste = Math.sin(clk * 2.4) > 0.84;
    O.tongue.scale.z = active || taste ? 1.02 + Math.sin(clk * 26) * 0.36 : 0.48;
  }
  if (O.mandibleL && O.mandibleR) {
    const clack = active ? 0.3 + Math.sin(clk * 28) * 0.2 : 0.06 + Math.sin(clk * 5.5) * 0.05;
    O.mandibleL.rotation.y = -clack;
    O.mandibleR.rotation.y = clack;
  }
  if (O.antennaL && O.antennaR) {
    const pin = active ? -0.44 : 0.12;
    O.antennaL.rotation.x = pin + Math.sin(clk * 9.2) * 0.18;
    O.antennaR.rotation.x = pin + Math.cos(clk * 9.8) * 0.18;
    O.antennaL.rotation.y = Math.cos(clk * 6.4) * 0.14;
    O.antennaR.rotation.y = -Math.sin(clk * 6.9) * 0.14;
  }
}

/**
 * Ground-clamped asymmetric stride wave: lifted swing half-cycle snaps forward crisply while
 * planted stance half-cycle pushes straight back without dipping underground like a floating pendulum.
 * @param {number} phase
 */
function plantedFootCycle(phase) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  // High knee/paw drive during forward swing (`c > 0`), firm grounded push-off during stance
  return c > 0 ? s * 1.12 : s * 0.72;
}

/**
 * Full-body studio-crisp companion minion animation (`Butterback`, `Parfait Cub`, `Tapioca Drake`, `Mint Sprout`).
 *
 * @param {any} m
 * @param {number} dt
 * @param {number} moveSpeed
 * @param {number} modelScale
 */
export function updateMinionFullAnimation(m, dt, moveSpeed, modelScale) {
  m.idleClock += dt;
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  if (m.phase !== 'active') {
    m._syncPounceActive = false;
  }

  const speedNorm = clamp(moveSpeed / Math.max(1, m.spec.walkSpeed), 0, 1.45);

  const yawDelta = angleDiff(m._prevAnimYaw ?? m.yaw, m.yaw);
  m._prevAnimYaw = m.yaw;
  const angVel = clamp(yawDelta / safeDt, -7.5, 7.5);
  const moveBank = clamp((speedNorm - 0.25) / 0.9, 0, 1);
  m._bankRoll = damp(m._bankRoll || 0, clamp(-angVel * 0.02 * moveBank, -0.065, 0.065), 14, safeDt);

  const rig = m.rig;
  const J = rig.joints;
  const body = J.body;
  const head = J.head;
  const jaw = J.jaw;

  const ud = rig.material?.userData;
  const herdShieldActive = (m._herdShieldTimer || 0) > 0;
  const inHerdShield = herdShieldActive && m.phase === 'idle';
  if (ud) {
    const isKo = m.phase === 'ko';
    const isTell = m.phase === 'tell';
    const wantBoil = isKo ? 0 : isTell || m.phase === 'active' || herdShieldActive ? 0.78 : 0.08 + speedNorm * 0.12;
    ud.boil.value = damp(ud.boil.value, wantBoil, 14, safeDt);
    const mMax = /** @type {any} */ (m)._maxHp || m.spec.maxHp;
    ud.wound.value = clamp(1 - m.hp / mMax, 0, 1) * 0.72;
    const hitFlash = !isKo && (m.flashTimer || 0) > 0;
    if (ud.hitFlash) {
      ud.hitFlashColor?.value?.setHex(0xfff4c2);
      ud.hitFlash.value = hitFlash ? clamp(m.flashTimer / 0.12, 0.3, 1.0) : 0;
    }
    if (ud.rim) {
      ud.rim.value = isKo ? 0 : hitFlash ? 0.78 : herdShieldActive ? 0.72 : isTell ? 0.64 : 0.38;
      if (ud.rimColor) {
        if (hitFlash) ud.rimColor.value.setHex(0xfff4c2);
        else if (herdShieldActive) ud.rimColor.value.setHex(0xffe066);
        else if (isTell) ud.rimColor.value.setHex(0xffcb52);
        else ud.rimColor.value.setRGB(1.0, 0.94, 0.84);
      }
    }
  }

  const rawP = m.phaseDur > 0 ? clamp(m.phaseTime / m.phaseDur, 0, 1) : 0;
  // 24–30 Hz pixel-art stepped pose sampling matching the Titans!
  const p =
    m.phase === 'active' && rawP < 0.22
      ? rawP
      : m.phase === 'tell' || m.phase === 'recovery'
        ? stepQuantize(rawP, Math.max(4, Math.round((m.phaseDur || 0.3) * 24)))
        : stepQuantize(rawP, 8);
  const qClock = speedNorm < 0.2 && m.phase === 'idle' ? Math.floor(m.idleClock * 24) / 24 : m.idleClock;

  // Non-periodic harmonic companion idle breathing so minions feel genuinely alive at rest!
  const breathH = Math.sin(qClock * 3.1) * 0.72 + Math.sin(qClock * 5.02 + 1.3) * 0.28;
  let bodyBobY = breathH * 0.095;
  let pitchX = 0;
  let yawY = 0;
  let rollZ = m._bankRoll || 0;
  let jawOpen = 0.06 + Math.max(0, breathH) * 0.065;
  let leapY = 0;
  let squashY = 1.0;
  const hit = feelHit(m, safeDt);

  if (m.phase === 'idle') {
    if (m.owner?.isAlive && m.owner.victoryActive && speedNorm < 0.35) {
      const vp = computeMinionVictoryPose(m, m.owner.victoryTime || 0);
      leapY = vp.leapY;
      pitchX = vp.pitchX;
      yawY = vp.yawY;
      rollZ += vp.rollZ;
      jawOpen = vp.jawOpen;
      squashY = vp.squashY;
    } else if (inHerdShield) {
      // Campaign `[T]` Herd Shield Defensive Phalanx Bunker Pose!
      const shW = smoother(clamp((m._herdShieldTimer || 0) / 0.35, 0, 1));
      bodyBobY = -0.34 * shW;
      squashY = 1 - 0.13 * shW;
      pitchX = 0.22 * shW;
      yawY = (m.flankSign || 1) * 0.24 * shW;
      jawOpen = 0.48 * shW;
    } else {
      const bound = Math.sin(m.gaitPhase);
      // Sharp footfall impact dip at each stride contact (`|bound| -> 0`) + buoyant apex!
      bodyBobY += Math.max(0, Math.abs(bound) - 0.15) * 0.34 * speedNorm - 0.05 * speedNorm;
      rollZ += bound * 0.052 * speedNorm;
      pitchX = 0.09 * speedNorm - Math.abs(bound) * 0.02 * speedNorm;
      squashY = 1 + (Math.abs(bound) - 0.5) * 0.04 * speedNorm;
      if (rig.kind === 'strider_mantis') {
        rollZ += Math.sin(qClock * 2.35) * 0.055 * (1 - speedNorm * 0.45);
      } else if (rig.kind === 'brawler_yeti') {
        bodyBobY += Math.abs(Math.sin(qClock * 4.4)) * 0.08;
        pitchX -= 0.05 * Math.sin(qClock * 2.2);
      } else if (rig.kind === 'quad_tortoise') {
        rollZ += Math.sin(m.gaitPhase) * 0.04 * speedNorm;
        pitchX += 0.04;
      }
      m._stride = { bob: bodyBobY, pitch: pitchX, roll: rollZ, squash: squashY };
    }
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'tell') {
    // 3-Stage Coiled Anticipation Hold: coil to 100% by `p = 0.72` and freeze in taut tremor before pouncing!
    const coil = coilHold(p, 0.0, 0.72);
    const tremor = p > 0.65 ? Math.sin(m.idleClock * 48) * 0.032 : 0;
    pitchX = -0.38 * coil + tremor;
    yawY = -(m.flankSign || 1) * 0.24 * coil;
    bodyBobY = -0.44 * coil;
    squashY = 1 - 0.15 * coil;
    jawOpen = 0.64 * coil;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'active') {
    // Explosive Ballistic Pounce + Flat Accent Strike Plateau (`[T]` Pack Sync-Pounce vaults +48% higher!)
    const isSync = Boolean(m._syncPounceActive);
    const snap = crispStrike(p, 0.0, 0.66);
    const arc = Math.sin(clamp(rawP, 0, 1) * Math.PI);
    const isAgile = rig.kind === 'strider_mantis' || rig.kind === 'brawler_yeti';
    leapY = arc * (isAgile ? 1.95 : 0.88) * (isSync ? 1.48 : 1.0);
    pitchX = lerp(-0.34, 0.48, snap);
    yawY = lerp(-(m.flankSign || 1) * 0.24, (m.flankSign || 1) * 0.28, snap);
    if (isSync && rig.kind === 'quad_tortoise') {
      // Mini Gamera Butterback spinning shell-ram roll accent!
      rollZ += Math.sin(rawP * Math.PI) * 0.36 * (m.flankSign || 1);
    }
    squashY = rawP < 0.38 ? 1.15 : rawP > 0.82 ? 0.88 : 1.02;
    jawOpen = rawP < 0.42 ? 0.86 : 0.08;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'recovery') {
    // Crisp 2-frame landing compression -> heavy settle
    const landDip = p < 0.28 ? Math.sin((p / 0.28) * Math.PI) : 0;
    const settle = 1 - smoother(p);
    pitchX = 0.26 * settle;
    yawY = (m.flankSign || 1) * 0.16 * settle;
    bodyBobY = -0.26 * landDip - 0.1 * settle;
    squashY = 1 - 0.12 * landDip - 0.05 * settle;
    jawOpen = 0.18 * settle;
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'flinch') {
    // `feelHit` moves the body; the pose only winces
    const wince = smoother(clamp(rawP / 0.24, 0, 1)) * (1 - smoother(clamp((rawP - 0.24) / 0.76, 0, 1)));
    // The stride stops where it was and picks up from there, so being struck mid-run does not drop the body
    const held = m._stride ?? { bob: bodyBobY, pitch: 0, roll: rollZ, squash: 1 };
    bodyBobY = held.bob;
    pitchX = held.pitch;
    rollZ = held.roll;
    squashY = held.squash - 0.08 * wince;
    jawOpen = Math.max(jawOpen, 0.62 * wince);
    rig.root.scale.setScalar(modelScale);
  } else if (m.phase === 'ko') {
    // Physical KO Tumble -> 1 Asphalt Bounce -> Exhausted Side-Collapse (no awkward early shrinking!)
    const fall = clamp(rawP / 0.42, 0, 1);
    const bounce =
      rawP >= 0.42 && rawP < 0.68
        ? Math.sin(((rawP - 0.42) / 0.26) * Math.PI) * 0.62
        : 0;
    leapY = rawP < 0.42 ? Math.sin(fall * Math.PI) * 1.15 : bounce;
    // Topples the way it was hit; a blow from dead ahead or behind falls to its own flank
    const over = Math.abs(hit.side) > 0.35 ? -Math.sign(hit.side) : m.flankSign;
    rollZ = smoother(clamp(rawP / 0.52, 0, 1)) * 1.48 * over;
    pitchX = (hit.front < -0.35 ? -0.22 : 0.22) * smoother(fall);
    bodyBobY = -smoother(clamp(rawP / 0.52, 0, 1)) * 1.42;
    squashY = Math.abs(rawP - 0.42) < 0.06 ? 0.84 : 1.0;
    jawOpen = 0.42;
    // Stay full-scale tumbled on the street until the final 10% (`rawP > 0.90`) burrow/fade-out!
    if (rawP > 0.9) {
      const burrow = clamp(1 - (rawP - 0.9) / 0.1, 0.01, 1);
      bodyBobY -= (1 - burrow) * 1.8;
      rig.root.scale.setScalar(modelScale * lerp(0.55, 1.0, burrow));
    } else {
      rig.root.scale.setScalar(modelScale);
    }
  } else {
    rig.root.scale.setScalar(modelScale);
  }

  m.y = leapY + (/** @type {any} */ (m)._leapArcY || 0);
  rig.root.position.set(m.x, m.y, m.z);
  rig.root.rotation.set(0, m.yaw, 0);

  pitchX += hit.pitch;
  yawY += hit.yaw;
  rollZ += hit.roll;
  body.position.y = rig.baseBodyY + bodyBobY + hit.sink;
  body.position.z = hit.z;
  body.rotation.set(pitchX, yawY, rollZ);
  const invSq = 1 / Math.sqrt(Math.max(0.76, squashY));
  body.scale.set(invSq, squashY, invSq);

  let headRollExtra = 0;
  let headYawExtra = 0;
  if (rig.kind === 'strider_mantis' && m.phase === 'idle') {
    headRollExtra = Math.round(Math.sin(qClock * 1.45) * 1.35) * 0.16;
  } else if (rig.kind === 'quad_drake' && m.phase === 'idle') {
    headYawExtra = Math.sin(qClock * 3.8) * 0.12;
    headRollExtra = Math.cos(qClock * 2.9) * 0.11;
    if (Math.sin(qClock * 2.4) > 0.92) jawOpen = Math.max(jawOpen, 0.36);
  }
  // Live rival/target gaze tracking + secondary head follow-through so juvenile minions feel observant and alive!
  let gazeYaw = 0;
  const gx = typeof m.target?.x === 'number' ? m.target.x : m.owner?.rivalX;
  const gz = typeof m.target?.z === 'number' ? m.target.z : m.owner?.rivalZ;
  if (typeof gx === 'number' && typeof gz === 'number') {
    const dxg = gx - m.x;
    const dzg = gz - m.z;
    if (dxg * dxg + dzg * dzg > 2.0) {
      gazeYaw = clamp(angleDiff(m.yaw, Math.atan2(dxg, dzg)), -0.42, 0.42);
    }
  }
  m._headPitchLag = damp(m._headPitchLag || 0, -pitchX * 0.58, 12, safeDt);
  m._headYawLag = damp(m._headYawLag || 0, clamp(angVel * 0.14, -0.32, 0.32) - yawY * 0.5 + gazeYaw * 0.65, 14, safeDt);
  head.rotation.set(
    m._headPitchLag + Math.sin(qClock * 2.5) * 0.06,
    m._headYawLag + Math.sin(qClock * 1.8) * 0.09 + headYawExtra,
    (m._bankRoll || 0) * 0.35 + headRollExtra
  );
  jaw.rotation.x = jawOpen;

  m._strideEnv = damp(m._strideEnv ?? speedNorm, speedNorm, 12, safeDt);
  const strideEnv = m._strideEnv;
  const swingA = plantedFootCycle(m.gaitPhase) * 0.54 * strideEnv;
  const swingB = plantedFootCycle(m.gaitPhase + Math.PI) * 0.54 * strideEnv;
  // Asymmetric swing-lift vs stance-push knee/ankle flexion wave across 2-jointed minion legs!
  const kneeA = (Math.max(0, Math.cos(m.gaitPhase)) * 0.52 + Math.max(0, Math.sin(m.gaitPhase)) * 0.14) * strideEnv;
  const kneeB = (Math.max(0, Math.cos(m.gaitPhase + Math.PI)) * 0.52 + Math.max(0, Math.sin(m.gaitPhase + Math.PI)) * 0.14) * strideEnv;
  /** @param {any} leg @param {number} bend */
  const setShin = (leg, bend) => {
    if (leg?.userData?.shin) leg.userData.shin.rotation.x = bend;
  };

  if (rig.kind === 'quad_tortoise' || rig.kind === 'quad_drake') {
    const tuckShield = inHerdShield && rig.kind === 'quad_tortoise' ? -0.45 : 0;
    const lungeF = m.phase === 'active' ? -0.68 : m.phase === 'tell' ? 0.48 : tuckShield;
    const lungeB = m.phase === 'active' ? 0.56 : m.phase === 'tell' ? -0.38 : tuckShield;
    const coilKnee = m.phase === 'tell' ? 0.42 : m.phase === 'active' ? 0.22 : inHerdShield ? 0.55 : 0;
    J.legFL.rotation.x = swingA + lungeF;
    J.legBR.rotation.x = swingA + lungeB;
    J.legFR.rotation.x = swingB + lungeF * 0.82;
    J.legBL.rotation.x = swingB + lungeB * 0.82;
    setShin(J.legFL, kneeA + coilKnee);
    setShin(J.legBR, kneeA + coilKnee);
    setShin(J.legFR, kneeB + coilKnee);
    setShin(J.legBL, kneeB + coilKnee);
    if (J.tail) {
      const tailSnap = m.phase === 'active' ? 0.48 * (m.flankSign || 1) : 0;
      J.tail.rotation.y =
        Math.sin(qClock * 4.6 + m.gaitPhase * 0.55) * (0.32 + speedNorm * 0.14) -
        clamp(angVel * 0.16, -0.45, 0.45) +
        tailSnap;
    }
  } else if (rig.kind === 'brawler_yeti') {
    if (m.phase === 'tell') {
      const c = coilHold(p, 0.0, 0.72);
      // Asymmetric juvenile Kong hammer coil (right arm higher than left!)
      J.armR.rotation.set(-1.92 * c, -0.18 * c, -0.42 * c);
      J.armL.rotation.set(-1.38 * c, 0.18 * c, 0.34 * c);
    } else if (m.phase === 'active') {
      const sR = crispStrike(p, 0.0, 0.66);
      const sL = crispStrike(p, 0.08, 0.66);
      J.armR.rotation.set(lerp(-1.92, 0.68, sR), 0.14, 0.22);
      J.armL.rotation.set(lerp(-1.38, 0.44, sL), -0.14, -0.18);
    } else if (inHerdShield) {
      J.armL.rotation.set(-1.18, -0.38, -0.48);
      J.armR.rotation.set(-1.18, 0.38, 0.48);
    } else if (m.phase === 'flinch') {
      J.armL.rotation.set(-0.88, 0, 0.64);
      J.armR.rotation.set(-0.62, 0, -0.48);
    } else {
      const idleBreathArm = breathH * 0.09 * (1 - speedNorm * 0.6);
      J.armL.rotation.set(-0.34 + swingA * 0.92 + idleBreathArm, -0.12, 0.28 + idleBreathArm * 0.4);
      J.armR.rotation.set(-0.24 + swingB * 0.92 - idleBreathArm, 0.12, -0.26 - idleBreathArm * 0.4);
    }
    J.legL.rotation.x = swingB * 0.82 - (leapY > 0.1 ? 0.46 : 0);
    J.legR.rotation.x = swingA * 0.82 - (leapY > 0.1 ? 0.28 : 0);
    setShin(J.legL, kneeB + (leapY > 0.1 ? 0.54 : m.phase === 'tell' ? 0.38 : 0));
    setShin(J.legR, kneeA + (leapY > 0.1 ? 0.38 : m.phase === 'tell' ? 0.38 : 0));
  } else if (rig.kind === 'strider_mantis') {
    J.legFL.rotation.x = swingA * 0.82;
    J.legBR.rotation.x = swingA * 0.82;
    J.legFR.rotation.x = swingB * 0.82;
    J.legBL.rotation.x = swingB * 0.82;
    const striderKnee = m.phase === 'tell' ? 0.32 : 0;
    setShin(J.legFL, kneeA * 0.85 + striderKnee);
    setShin(J.legBR, kneeA * 0.85 + striderKnee);
    setShin(J.legFR, kneeB * 0.85 + striderKnee);
    setShin(J.legBL, kneeB * 0.85 + striderKnee);
    if (J.tail) {
      J.tail.rotation.x = 0.26 + Math.sin(qClock * 3.6) * 0.06 + (m.phase === 'active' ? 0.18 : 0);
    }
    if (m.phase === 'tell') {
      const c = coilHold(p, 0.0, 0.72);
      // Asymmetric X-scissor ambush coil!
      J.armR.rotation.set(-1.62 * c - 0.35, -0.52 * c, -0.62 * c);
      J.armL.rotation.set(-1.12 * c - 0.35, 0.42 * c, 0.48 * c);
    } else if (m.phase === 'active') {
      const sR = crispStrike(p, 0.0, 0.66);
      const sL = crispStrike(p, 0.08, 0.66);
      J.armR.rotation.set(lerp(-1.95, 0.92, sR), lerp(-0.52, 0.64, sR), 0.42);
      J.armL.rotation.set(lerp(-1.45, 0.68, sL), lerp(0.42, -0.58, sL), -0.36);
    } else if (inHerdShield) {
      // Crossed X-Scythe Guard Wall!
      J.armL.rotation.set(-1.34, -0.48, -0.62);
      J.armR.rotation.set(-1.34, 0.48, 0.62);
    } else {
      const sway = Math.sin(qClock * 3.2) * 0.08;
      J.armL.rotation.set(-0.62 + sway, -0.14, 0.18);
      J.armR.rotation.set(-0.62 - sway, 0.14, -0.18);
    }
  }

  driveMinionLimbs(m, safeDt, moveSpeed, modelScale, speedNorm, rig.baseBodyY);

  if (rig.shadowMesh) {
    rig.shadowMesh.position.y = 0.05 - m.y;
    const sScale = clamp(1 - m.y * 0.14, 0.45, 1);
    const baseRx = rig.shadowMesh.userData.baseRx || 1;
    const baseRz = rig.shadowMesh.userData.baseRz || 1;
    rig.shadowMesh.scale.set(sScale * baseRx, 1, sScale * baseRz);
  }
  updateMinionOrgansAndMuscles(m, safeDt);
}

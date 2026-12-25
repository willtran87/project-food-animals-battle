// @ts-check
/**
 * Banquet Shell (`sandwich_tortoise`) Signature Gamera Shell-Jet Actuation & Overboil Apex Choreography (`src/titans/tortoise-actuation.js`).
 *
 * Key Anatomical Coordinate Transform (Three.js right-handed `+X right, +Y up, +Z forward`):
 *  - Standing upright (`pelvis.rotation.x = 0`), Banquet Shell carries its 3-decker toasted-brioche sandwich on `local -Z`
 *    and its plastron belly on `local +Z`.
 *  - Pitching `pelvis.rotation.x -> +1.34 rad` (`+77°` forward horizontal lay-out) rotates the 3-decker sandwich dome &
 *    olive-toothpick mast STRAIGHT UP (`world +Y`) and the flat plastron STRAIGHT DOWN (`world -Y`)!
 *  - Spinning `rig.root.rotation.y` / `atk.yaw` around `world +Y` then spins the flat horizontal sandwich carapace around
 *    its vertical olive-skewer spindle like a true Gamera flying-saucer buzzsaw while 4 radial molten-butter rocket plumes
 *    blast horizontally out of the spinning shell ports!
 */
import { angleDiff, clamp, damp, lerp, smooth, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { TITAN_SCALE } from './defeat.js';
import { readHold, slimInset } from './grip-hold.js';
import { snapGaitFeet } from './ik.js';
import { CLIMAX_P, groundBounce, launchOut } from '../combat/powermove-timing.js';

/** @param {number} a @param {number} b @param {number} t */
function lerpAngle(a, b, t) {
  return wrapAngle(a + angleDiff(a, b) * clamp(t, 0, 1));
}

/**
 * Compute `[0..1]` horizontal saucer-tuck weight & `[0..6π]` continuous shell-saucer spin offset during live `[R]` `apex_starter`.
 * @param {any} fighter
 * @returns {{ tuck: number, spinOffset: number }}
 */
export function getTortoiseShellJetState(fighter) {
  if (!fighter || fighter.spec?.id !== 'sandwich_tortoise') {
    return { tuck: 0, spinOffset: 0 };
  }
  const kind = fighter.currentMove?.kind;
  const pNorm = fighter.phaseDur > 0.001 ? clamp(fighter.phaseTime / fighter.phaseDur, 0, 1) : 0;

  // Charged [RMB] `Vaulting Banquet Meteor Slam`: full-scale athletic launch crouch on the ground (`tuck = 0`),
  // snapping cleanly into a spinning cannonball shell-tuck ONLY once vaulted airborne (`y > 0.75`) -> explosive pop-out!
  if (kind === 'charge_heavy') {
    if (fighter.phase === 'tell' || fighter.phase === 'commit') return { tuck: 0, spinOffset: 0 };
    if (fighter.phase === 'active') {
      if ((fighter.y || 0) > 0.75) {
        const airTuck = smoother(clamp(((fighter.y || 0) - 0.75) / 2.2, 0, 1));
        return { tuck: airTuck * 0.94, spinOffset: pNorm * (Math.PI * 3.0) };
      }
      const popOut = 1 - smoother(clamp(pNorm / 0.24, 0, 1));
      return { tuck: popOut * 0.36, spinOffset: 0 };
    }
    return { tuck: 0, spinOffset: 0 };
  }

  if (kind !== 'apex_starter') {
    return { tuck: 0, spinOffset: 0 };
  }
  if (fighter.phase === 'tell') {
    return { tuck: smoother(pNorm) * 0.65, spinOffset: 0 };
  }
  if (fighter.phase === 'commit') {
    const s = smoother(pNorm);
    return {
      tuck: lerp(0.65, 1.0, s),
      spinOffset: s * s * (Math.PI * 2.0),
    };
  }
  if (fighter.phase === 'active') {
    return {
      tuck: 1.0,
      spinOffset: Math.PI * 2.0 + pNorm * (Math.PI * 4.0),
    };
  }
  if (fighter.phase === 'recovery') {
    const unfold = 1 - smoother(clamp(pNorm / 0.5, 0, 1));
    return {
      tuck: unfold,
      spinOffset: 0,
    };
  }
  return { tuck: 0, spinOffset: 0 };
}

/**
 * Apply horizontal flying-saucer pitch (`pelvisPitch -> +1.32 rad` so the 3-decker sandwich faces `+Y` skyward!)
 * and tucked head/arms/tail for Banquet Shell's live `[R]` `apex_starter` ("Overboil Shell-Jet Rush").
 * @param {any} fighter
 * @param {number} pNorm
 * @param {any} P
 */
export function applyTortoiseShellJetPose(fighter, pNorm, P) {
  const phase = fighter.phase;
  if (phase === 'tell') {
    // Act A (`tell`): Deep crouch + pitch forward toward horizontal shell-disc while retracting head & arms under the toast rim!
    const w = smoother(pNorm);
    const sputter = Math.sin((fighter.animTime || 0) * 38) * 0.035 * w;
    P.pelvisY -= 1.55 * w;
    P.pelvisZ -= 0.35 * w;
    P.wantSquashY = 1 - 0.12 * w;
    P.pelvisPitch = 0.78 * w;
    P.spinePitch = 0.06 * w;
    P.torsoPitch = 0.08 * w + sputter;
    P.neck1Pitch = -0.46 * w;
    P.neck2Pitch = 0.34 * w;
    P.headPitch = 0.3 * w;
    P.jawOpen = lerp(0.55, 0.06, w);
    P.clavLYaw = -0.42 * w;
    P.clavRYaw = 0.42 * w;
    P.armLPitch = -0.58 * w;
    P.armRPitch = -0.58 * w;
    P.armLRoll = -0.72 * w;
    P.armRRoll = 0.72 * w;
    P.foreLPitch = -1.28 * w;
    P.foreRPitch = -1.28 * w;
    P.handLPitch = -0.32 * w;
    P.handRPitch = -0.32 * w;
    P.clawLCurl = 1.05;
    P.clawRCurl = 1.05;
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = 0;
      P.tailPitches[i] = -0.18 * w;
    }
    return;
  }

  if (phase === 'commit' || phase === 'active') {
    // Act B & C: Full Horizontal Gamera Sandwich-Saucer Buzzsaw (`pelvisPitch = +1.32 rad` => 3-decker sandwich faces skyward!)
    const k = phase === 'commit' ? smoother(pNorm) : 1.0;
    P.pelvisY -= lerp(1.35, 0.45, k);
    P.pelvisZ = 0;
    P.wantSquashY = 0.9;
    P.pelvisPitch = lerp(0.78, 1.32, k);
    P.spinePitch = 0.04;
    P.torsoPitch = 0.06;
    P.pelvisYaw = 0;
    P.spineYaw = 0;
    P.torsoYaw = 0;
    P.neck1Pitch = -0.52;
    P.neck2Pitch = 0.38;
    P.headPitch = 0.34;
    P.headYaw = 0;
    P.jawOpen = 0.05;
    P.clavLYaw = -0.45;
    P.clavRYaw = 0.45;
    P.armLPitch = -0.52;
    P.armRPitch = -0.52;
    P.armLRoll = -0.76;
    P.armRRoll = 0.76;
    P.foreLPitch = -1.32;
    P.foreRPitch = -1.32;
    P.handLPitch = -0.35;
    P.handRPitch = -0.35;
    P.clawLCurl = 1.1;
    P.clawRCurl = 1.1;
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = 0;
      P.tailPitches[i] = -0.22;
    }
    return;
  }

  // Act D (`recovery` on whiff): Pitch back upright from horizontal saucer (`1.32 -> 0`) as limbs pop out & stomp!
  const pop = smoother(clamp(pNorm / 0.48, 0, 1));
  const settle = 1 - smoother(clamp((pNorm - 0.35) / 0.65, 0, 1));
  P.pelvisY -= 1.25 * settle;
  P.wantSquashY = lerp(0.9, 1.0, pop);
  P.pelvisPitch = lerp(1.22, 0.06, pop) * settle;
  P.spinePitch = 0.16 * settle;
  P.torsoPitch = 0.22 * settle;
  P.neck1Pitch = lerp(-0.48, 0.12, pop) * settle;
  P.neck2Pitch = lerp(0.34, 0.06, pop) * settle;
  P.headPitch = lerp(0.3, -0.14, pop) * settle;
  P.armLPitch = lerp(-0.52, -0.62, pop);
  P.armRPitch = lerp(-0.52, -0.62, pop);
  P.armLRoll = lerp(-0.76, 0.46, pop);
  P.armRRoll = lerp(0.76, -0.46, pop);
  P.foreLPitch = lerp(-1.32, -0.58, pop);
  P.foreRPitch = lerp(-1.32, -0.58, pop);
  P.jawOpen = 0.68 * pop * settle + 0.18;
}

/**
 * Retract Banquet Shell's head/neck, arms, hind legs, and tail cleanly INSIDE its 3-decker brioche carapace sockets
 * (`tuck = 0 -> 1`) so it transforms into a pure, unmistakable Gamera Sandwich Flying-Saucer with zero limbs sticking out,
 * and pops them back out (`1 -> 1.06 overshoot -> 1.0`) when landing!
 * Always called every frame for `isTortoise` in `updateTitanAnimation` so limbs always reset to `1.0` when `tuck === 0`.
 * @param {any} J
 * @param {number} tuck
 */
/**
 * Cache a joint's initial rest `.position` once so directional socket retraction can translate limbs
 * deep inside the 3-decker toasted-brioche carapace and restore exact `0.000u` rest coordinates when `tuck === 0`.
 * @param {any} node
 */
function ensureRestPos(node) {
  if (!node) return null;
  if (!node.userData._restPos) {
    node.userData._restPos = { x: node.position.x, y: node.position.y, z: node.position.z };
  }
  return node.userData._restPos;
}

/**
 * Translate & retract Banquet Shell's head/neck, arms, hind legs, tail, and protruding lower pelvis waist mesh
 * cleanly INSIDE its 3-decker brioche carapace sockets (`tuck = 0 -> 1`) so it transforms into a pure,
 * unmistakable Gamera Sandwich Flying-Saucer with zero limbs or waist barrel sticking out, and pops them
 * back out (`1 -> 1.07 overshoot -> 1.0`) when landing!
 *
 * @param {any} J
 * @param {number} tuck
 */
export function applyTortoiseLimbRetraction(J, tuck) {
  if (!J) return;
  const w = clamp(tuck, 0, 1);
  const sw = smoother(w);
  // Crisp Kaiju pop-out elasticity (`1.07x` peak around `w ~ 0.18`) when limbs burst back out of the shell ports!
  const popOvershoot = w > 0.01 && w < 0.36 ? Math.sin((w / 0.36) * Math.PI) * 0.07 : 0;
  const sLimb = w <= 0.001 ? 1.0 : lerp(1.0 + popOvershoot, 0.14, sw);
  const sTail = w <= 0.001 ? 1.0 : lerp(1.0 + popOvershoot, 0.12, sw);
  const sNeck = w <= 0.001 ? 1.0 : lerp(1.0 + popOvershoot, 0.16, sw);

  // 1. Directional Socket Translation: pull limb roots directly into the carapace port openings (`z -> -1.45`)!
  const rNeck = ensureRestPos(J.neck1);
  if (J.neck1 && rNeck) {
    J.neck1.position.set(rNeck.x, lerp(rNeck.y, rNeck.y - 1.55, sw), lerp(rNeck.z, rNeck.z - 1.85, sw));
    J.neck1.scale.setScalar(sNeck);
  }
  const rClavL = ensureRestPos(J.clavicleL);
  if (J.clavicleL && rClavL) {
    J.clavicleL.position.set(lerp(rClavL.x, rClavL.x * 0.42, sw), lerp(rClavL.y, 3.85, sw), lerp(rClavL.z, -1.25, sw));
  }
  const rClavR = ensureRestPos(J.clavicleR);
  if (J.clavicleR && rClavR) {
    J.clavicleR.position.set(lerp(rClavR.x, rClavR.x * 0.42, sw), lerp(rClavR.y, 3.85, sw), lerp(rClavR.z, -1.25, sw));
  }
  if (J.armL) J.armL.scale.setScalar(sLimb);
  if (J.armR) J.armR.scale.setScalar(sLimb);

  const rHipL = ensureRestPos(J.hipL);
  if (J.hipL && rHipL) {
    // In `J.pelvis` local space, the 3-decker sandwich carapace interior sits at `(0, 6.8, -2.8)`!
    J.hipL.position.set(lerp(rHipL.x, 0.85, sw), lerp(rHipL.y, 6.4, sw), lerp(rHipL.z, -2.6, sw));
    J.hipL.scale.setScalar(sLimb);
  }
  const rHipR = ensureRestPos(J.hipR);
  if (J.hipR && rHipR) {
    J.hipR.position.set(lerp(rHipR.x, -0.85, sw), lerp(rHipR.y, 6.4, sw), lerp(rHipR.z, -2.6, sw));
    J.hipR.scale.setScalar(sLimb);
  }
  const rTail = ensureRestPos(J.tail1);
  if (J.tail1 && rTail) {
    J.tail1.position.set(rTail.x, lerp(rTail.y, 6.2, sw), lerp(rTail.z, -2.7, sw));
    J.tail1.scale.setScalar(sTail);
  }

  // 2. Tuck the green `pelvis` & `lowerSpine` waist hull groups (`buildChar` returns a Group with `userData.solid`)
  //    deep inside the toasted-brioche carapace center (`pelvis`-local `(0, 6.8, -2.8)` / `lowerSpine`-local `(0, 5.4, -2.7)`),
  //    scaling ONLY the hull child so parent transforms on `torso`/`carapace` stay 100% full scale!
  const pelvisMesh = J.pelvis?.children?.find((/** @type {any} */ c) => c.isMesh || c.userData?.solid);
  if (pelvisMesh) {
    const rp = ensureRestPos(pelvisMesh);
    if (w <= 0.001 && rp) {
      pelvisMesh.position.set(rp.x, rp.y, rp.z);
      pelvisMesh.scale.set(1, 1, 1);
    } else if (rp) {
      pelvisMesh.position.set(rp.x, lerp(rp.y, 6.8, sw), lerp(rp.z, -2.8, sw));
      const pScale = lerp(1.0, 0.14, sw);
      pelvisMesh.scale.set(pScale, pScale, pScale);
    }
  }
  const spineMesh = J.lowerSpine?.children?.find((/** @type {any} */ c) => c.isMesh || c.userData?.solid);
  if (spineMesh) {
    const rs = ensureRestPos(spineMesh);
    if (w <= 0.001 && rs) {
      spineMesh.position.set(rs.x, rs.y, rs.z);
      spineMesh.scale.set(1, 1, 1);
    } else if (rs) {
      spineMesh.position.set(rs.x, lerp(rs.y, 5.4, sw), lerp(rs.z, -2.7, sw));
      const spScale = lerp(1.0, 0.16, sw);
      spineMesh.scale.set(spScale, spScale, spScale);
    }
  }
}

/**
 * Tuck Banquet Shell's hind legs smoothly against the underside of the horizontal carapace with gentle,
 * pinch-free joint angles (`hip = -0.64 rad, knee = +1.28 rad` — zero hip vertex fan-stretching!).
 * @param {any} fighter
 * @param {any} J
 * @param {number} tuck
 * @param {number} dt
 */
export function applyTortoiseHindLegShellTuck(fighter, J, tuck, dt) {
  if (tuck <= 0.01 || !J?.hipL || !J?.hipR) return;
  const k = 22;
  const w = clamp(tuck, 0, 1);
  J.hipL.rotation.x = damp(J.hipL.rotation.x, lerp(J.hipL.rotation.x, -0.64, w), k, dt);
  J.hipR.rotation.x = damp(J.hipR.rotation.x, lerp(J.hipR.rotation.x, -0.64, w), k, dt);
  J.hipL.rotation.z = damp(J.hipL.rotation.z, lerp(J.hipL.rotation.z, 0.18, w), k, dt);
  J.hipR.rotation.z = damp(J.hipR.rotation.z, lerp(J.hipR.rotation.z, -0.18, w), k, dt);
  J.hipL.rotation.y = damp(J.hipL.rotation.y, 0, k, dt);
  J.hipR.rotation.y = damp(J.hipR.rotation.y, 0, k, dt);
  J.kneeL.rotation.x = damp(J.kneeL.rotation.x, lerp(J.kneeL.rotation.x, 1.28, w), k, dt);
  J.kneeR.rotation.x = damp(J.kneeR.rotation.x, lerp(J.kneeR.rotation.x, 1.28, w), k, dt);
  if (J.ankleL) {
    J.ankleL.rotation.x = damp(J.ankleL.rotation.x, lerp(J.ankleL.rotation.x, -0.42, w), k, dt);
    J.ankleL.rotation.z = damp(J.ankleL.rotation.z, 0, k, dt);
  }
  if (J.ankleR) {
    J.ankleR.rotation.x = damp(J.ankleR.rotation.x, lerp(J.ankleR.rotation.x, -0.42, w), k, dt);
    J.ankleR.rotation.z = damp(J.ankleR.rotation.z, 0, k, dt);
  }

  const rig = fighter.rig;
  const rigScale = rig?.root?.scale?.y || 1;
  const yOff = (-(fighter.y || 0) + 0.06) / rigScale;
  if (rig?.footShadowL) {
    rig.footShadowL.position.set(1.1, yOff, 0);
    rig.footShadowL.material.opacity = 0.24 * (1 - w * 0.45);
  }
  if (rig?.footShadowR) {
    rig.footShadowR.position.set(-1.1, yOff, 0);
    rig.footShadowR.material.opacity = 0.24 * (1 - w * 0.45);
  }
  if (w < 0.25 && (fighter.y || 0) < 0.15) {
    snapGaitFeet(fighter);
  }
}

/**
 * Emit 4 rotating horizontal Molten-Butter Rocket Jet Plumes + 360° Golden Circular-Saw Ribbons
 * around the flat horizontal spinning sandwich rim!
 * @param {any} fx
 * @param {any} fighter
 * @param {number} spinYaw
 * @param {number} dt
 * @param {boolean} [intense=false]
 */
export function emitTortoiseShellJetPlumes(fx, fighter, spinYaw, dt, intense = false) {
  if (!fx) return;
  fighter._shellJetFxAcc = (fighter._shellJetFxAcc || 0) + dt;
  const interval = intense ? 0.032 : 0.04;
  if (fighter._shellJetFxAcc < interval) return;
  fighter._shellJetFxAcc = 0;

  // 4 shell limb-openings around the flat horizontal sandwich rim blast bright white-gold/orange rocket flame cones!
  const portR = 4.5 * TITAN_SCALE;
  const jetY = (fighter.y || 0) + 6.4 * TITAN_SCALE;
  for (let q = 0; q < 4; q++) {
    const portAng = spinYaw + Math.PI * 0.25 + q * Math.PI * 0.5;
    const dx = Math.sin(portAng);
    const dz = Math.cos(portAng);
    const exhaustAng = portAng - 0.65;
    fx.burst?.(fighter.x + dx * portR, jetY, fighter.z + dz * portR, {
      count: intense ? 5 : 4,
      colors: [0xffffe8, 0xffcf38, 0xff5a10],
      speed: intense ? 29 : 23,
      size: intense ? 1.18 : 0.98,
      life: 0.34,
      dirX: Math.sin(exhaustAng),
      dirZ: Math.cos(exhaustAng),
    });
  }

  fighter._shellSawStep = ((fighter._shellSawStep || 0) + 1) % 2;
  if (fighter._shellSawStep === 0) {
    fx.slashArc?.(fighter.x, jetY + 0.3, fighter.z, spinYaw, 12.2 * TITAN_SCALE, 0xffe875, false);
    if ((fighter.y || 0) < 6.0) {
      fx.ring?.(fighter.x, fighter.z, 2.4, 12.4, 0xffae28, 0.3);
    }
  }
}

/**
 * Step live `[R]` `apex_starter` shell-jet FX during gameplay.
 * @param {any} resolver
 * @param {any} fighter
 * @param {number} dt
 */
export function stepLiveTortoiseShellJetFx(resolver, fighter, dt) {
  if (!fighter?.isAlive || fighter.spec?.id !== 'sandwich_tortoise' || fighter.currentMove?.kind !== 'apex_starter') {
    return;
  }
  const fx = resolver?.fx;
  if (!fx) return;
  if (fighter.phase === 'tell') {
    fighter._shellJetFxAcc = (fighter._shellJetFxAcc || 0) + dt;
    if (fighter._shellJetFxAcc >= 0.11) {
      fighter._shellJetFxAcc = 0;
      fx.ring?.(fighter.x, fighter.z, 1.6, 10.2, 0xffc438, 0.32);
      fx.burst?.(fighter.x, 5.2 * TITAN_SCALE, fighter.z, {
        count: 5,
        colors: [0xfff6c4, 0xffb828, 0xff6e18],
        speed: 15,
        size: 0.65,
        life: 0.28,
      });
    }
    return;
  }
  if (fighter.phase === 'commit' || fighter.phase === 'active') {
    const { spinOffset } = getTortoiseShellJetState(fighter);
    emitTortoiseShellJetPlumes(fx, fighter, wrapAngle(fighter.yaw + spinOffset), dt, fighter.phase === 'active');
  }
}

/**
 * 3-Act Overboil Apex Power Move Choreography for Banquet Shell (`pm.id === 'banquet_crater_press'`):
 *  - Act I (`0.00..0.22`): Pitch forward into Horizontal Sandwich Flying-Saucer (`pelvisPitch -> +1.34 rad`),
 *    ignite all 4 molten-butter shell-jets, and launch skyward!
 *  - Act II (`0.22..0.64`): Spin flat in mid-air (`4` full `360°` revolutions, olive toothpick pointing straight up,
 *    well inside the camera frame at `y ~ 16.5 * S`), then slam plastron-down onto the pancaked rival!
 *  - Act III (`0.64..1.00`): Rebound back off the cratered rival, pitch upright as head/arms/legs pop out of the shell,
 *    stomp the asphalt, and unleash a volcanic victory roar!
 *
 * @param {import('../combat/powermoves.js').PowerMoveDirector} dir
 * @param {KB.PowerMoveSpec} pm
 * @param {any} atk
 * @param {any} vic
 * @param {number} p
 * @param {number} sinY
 * @param {number} cosY
 * @returns {boolean}
 */
export function choreographTortoisePowerMove(dir, pm, atk, vic, p, sinY, cosY) {
  if (pm.id === 'broiler_jaw_pry') {
    broilerJawPry(dir, atk, vic, p, sinY, cosY);
    return true;
  }
  if (pm.id !== 'banquet_crater_press') return false;

  const S = TITAN_SCALE;
  const skidK = smooth(clamp(p / 0.22, 0, 1));

  const impX = dir.vic0.x + sinY * (2.6 * S);
  const impZ = dir.vic0.z + cosY * (2.6 * S);
  const launchX = dir.atk0.x - sinY * (3.8 * S);
  const launchZ = dir.atk0.z - cosY * (3.8 * S);
  const shellHitX = impX - sinY * (12.7 * S);
  const shellHitZ = impZ - cosY * (12.7 * S);
  const impactHoverY = 12.1 * S;
  const blown = clamp((p - CLIMAX_P) / 0.2, 0, 1);

  vic.x = lerp(dir.vic0.x, impX, skidK) + sinY * (6.4 * launchOut(blown));
  vic.z = lerp(dir.vic0.z, impZ, skidK) + cosY * (6.4 * launchOut(blown));
  vic.y = lerp(dir.vic0.y, 0, skidK) + groundBounce(blown) * 1.9;
  vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), skidK);

  if (p < 0.22) {
    // Act I: Fold into Flat Horizontal Sandwich Saucer (`pelvisPitch -> +1.34 rad`) & Rocket Skyward!
    const u = p / 0.22;
    const k = smooth(u);
    const spinUp = u * u * u * Math.PI * 2.0;
    atk.x = lerp(dir.atk0.x, launchX, k);
    atk.z = lerp(dir.atk0.z, launchZ, k);
    atk.y = lerp(dir.atk0.y, 10.2 * S, k);
    atk.yaw = lerpAngle(dir.atk0.yaw, wrapAngle(dir.stageYaw + dir.hemiSign * spinUp), smooth(clamp(u / 0.35, 0, 1)));

    if (p >= 0.08 && dir._beatBlowIdx !== 1) {
      dir._beatBlowIdx = 1;
      dir.fx?.ring?.(atk.x, atk.z, 2.2, 16.5, 0xffc838, 0.46);
      dir.fx?.dustPlume?.(atk.x, atk.z, 10, 11.5);
      dir.fx?.burst?.(lerp(atk.x, vic.x, 0.5), 9.5 * S, lerp(atk.z, vic.z, 0.5), {
        count: 16,
        colors: [0xfff6b8, 0xffbe28, 0xff5e14],
        speed: 22,
        size: 0.88,
        life: 0.4,
        dirX: sinY,
        dirZ: cosY,
      });
      dir.camera?.addShake(0.9);
      dir.audio?.playImpact?.(0.9, 'hit');
    }

    emitTortoiseShellJetPlumes(dir.fx, atk, atk.yaw, 1 / 60, true);

    atk.cinePose = {
      pelvisY: -0.65 * k,
      squashY: 1 - 0.1 * k,
      pelvisPitch: 1.34 * k,
      torsoPitch: 0.06 * k,
      headPitch: 0.3 * k,
      jawOpen: 0.06,
      shellTuck: smooth(clamp(u / 0.55, 0, 1)),
      overboilGlow: true,
    };
    vic.cinePose = {
      pelvisY: -1.55 * k,
      torsoPitch: -0.2 * k,
      headPitch: -0.34 * k,
      jawOpen: 0.76 * k,
    };
    return true;
  }

  if (p < 0.64) {
    // Act II: Flat Horizontal Gamera UFO Spin (`pelvisPitch = 1.34 rad`, kept well inside camera frame!) -> Plastron Meteor Press!
    const airP = (p - 0.22) / 0.42;
    // Climb, hang over the rival with the shell still spinning, then drop the whole weight on them
    const DIVE = 0.86;
    const climb = smooth(clamp(airP / 0.6, 0, 1));
    const dive = Math.pow(clamp((airP - DIVE) / (1 - DIVE), 0, 1), 1.5);
    const arch = climb * (1 - dive);
    const crushBrace = smooth(clamp((airP - 0.74) / 0.26, 0, 1));

    const along = 0.8 * smooth(clamp(airP / 0.8, 0, 1)) + 0.2 * dive;
    atk.x = lerp(launchX, shellHitX, along);
    atk.z = lerp(launchZ, shellHitZ, along);
    atk.y = lerp(10.2 * S, impactHoverY, dive) + arch * (10.4 * S) + Math.sin(airP * 26) * 0.4 * climb * (1 - climb * dive);

    // 4 full horizontal 360° saucer revolutions (`2π -> 10π`), locking onto `stageYaw` on impact!
    const spinProg = smooth(clamp(airP / 0.94, 0, 1));
    const spinAngle = wrapAngle(dir.stageYaw + dir.hemiSign * (Math.PI * 2.0 + spinProg * Math.PI * 8.0));
    atk.yaw = spinAngle;

    if (airP >= 0.6 && dir._beatBlowIdx !== 2) {
      dir._beatBlowIdx = 2;
      dir.fx?.ring?.(atk.x, atk.z, 2.4, 18.5, 0xffd648, 0.48);
      dir.fx?.slashArc?.(atk.x, atk.y + 7.2 * S, atk.z, spinAngle, 15.8 * S, 0xfff2a6, false);
      dir.fx?.slashArc?.(atk.x, atk.y + 6.4 * S, atk.z, wrapAngle(spinAngle + Math.PI), 15.8 * S, 0xff9820, true);
      dir.camera?.addShake(0.95);
      dir.audio?.playRoar?.('sandwich_tortoise', 0.95);
    }

    emitTortoiseShellJetPlumes(dir.fx, atk, spinAngle, 1 / 60, true);

    // Slight saucer wobble (`0.12 * sin`) while flat horizontal (`1.34 rad` -> `1.18 rad` into belly-press slam!)
    atk.cinePose = {
      pelvisY: -0.55,
      squashY: 0.9,
      pelvisPitch: lerp(1.34, 1.18, crushBrace),
      pelvisRoll: dir.hemiSign * 0.14 * arch,
      torsoPitch: 0.06,
      headPitch: 0.32,
      jawOpen: 0.05,
      shellTuck: 1.0,
      overboilGlow: true,
    };
    vic.cinePose = {
      pelvisY: lerp(-1.55, -1.8, crushBrace),
      squashY: lerp(0.96, 0.88, crushBrace),
      pelvisPitch: lerp(-0.14 * arch, 0.16, crushBrace),
      torsoPitch: lerp(-0.22 * arch, 0.36, crushBrace),
      headPitch: lerp(-0.46, 0.26, crushBrace),
      armLPitch: lerp(-0.95, -0.55, crushBrace),
      armRPitch: lerp(-0.95, -0.55, crushBrace),
      armLRoll: lerp(0.45, 0.85, crushBrace),
      armRRoll: lerp(-0.45, -0.85, crushBrace),
      jawOpen: 0.86,
    };
    return true;
  }

  // Act III (`0.64..1.00`): Rebound Vault Off Pancaked Rival -> Pitch Upright as Limbs & Head Pop Out -> Roar!
  const reb = (p - 0.64) / 0.36;
  const sReb = smooth(reb);
  const popOut = smooth(clamp((reb - 0.18) / 0.46, 0, 1));
  const shellTuck = 1 - popOut;
  // The rival folds to the ground under the shell, which rides them down before it springs off
  const crush = launchOut(clamp(reb / 0.13, 0, 1));
  const ride = crush * (1 - smooth(clamp((reb - 0.16) / 0.26, 0, 1)));

  atk.x = lerp(shellHitX, impX - sinY * (14.8 * S), sReb);
  atk.z = lerp(shellHitZ, impZ - cosY * (14.8 * S), sReb);
  atk.y = (1 - sReb) * impactHoverY + Math.sin(reb * Math.PI) * (3.2 * S) - ride * (3.4 * S);
  atk.yaw = dir.stageYaw;

  if (reb >= 0.36) dir.landBeat(10, { ground: true, power: 0.7 });
  if (reb >= 0.8) dir.landBeat(11, { ground: true, power: 0.55, x: atk.x, z: atk.z });

  const roarArch = popOut * (1 - smooth(clamp((reb - 0.82) / 0.18, 0, 1)) * 0.45);
  atk.cinePose = {
    pelvisY: lerp(-0.55, -0.85, popOut),
    squashY: lerp(0.9, 1.04, popOut),
    pelvisPitch: lerp(1.18, -0.08 * roarArch, popOut),
    torsoPitch: lerp(0.06, -0.18 * roarArch, popOut),
    headPitch: lerp(0.32, -0.28 * roarArch, popOut),
    armLPitch: lerp(-0.52, -1.32, popOut),
    armRPitch: lerp(-0.52, -1.32, popOut),
    armLRoll: lerp(-0.76, 0.68, popOut),
    armRRoll: lerp(0.76, -0.68, popOut),
    foreLPitch: lerp(-1.32, -0.45, popOut),
    foreRPitch: lerp(-1.32, -0.45, popOut),
    clawCurl: lerp(1.1, -0.45, popOut),
    jawOpen: lerp(0.06, 1.04, popOut),
    shellTuck,
    overboilGlow: true,
  };
  vic.cinePose = {
    pelvisY: lerp(-1.8, -4.4, crush),
    squashY: lerp(0.88, 0.8, crush) + 0.08 * smooth(clamp((reb - 0.2) / 0.3, 0, 1)),
    pelvisPitch: lerp(0.16, 0.3, crush),
    torsoPitch: lerp(0.36, 0.62, crush),
    headPitch: lerp(0.26, 0.5, crush),
    armLPitch: lerp(-0.55, -0.2, crush),
    armRPitch: lerp(-0.55, -0.1, crush),
    armLRoll: lerp(0.85, 1.15, crush),
    armRRoll: lerp(-0.85, -1.05, crush),
    jawOpen: lerp(0.86, 0.5, sReb),
  };
  return true;
}

/** Jaw-Pry distances between the two roots: arms out to the collar, room for the pour, and headbutt contact. */
const PRY_REACH = 8.9 * TITAN_SCALE;
const PRY_ROOM = 12.5;
const PRY_RAM = 15.4;

/**
 * Clamp on, pour the broiler down their throat while they buckle, rear back, then beak-ram them off their feet.
 * @param {any} dir @param {any} atk @param {any} vic @param {number} p @param {number} sinY @param {number} cosY
 */
function broilerJawPry(dir, atk, vic, p, sinY, cosY) {
  const S = TITAN_SCALE;
  const closeK = smooth(clamp(p / 0.18, 0, 1));
  const seize = smooth(clamp(p / 0.17, 0, 1));
  const pryK = smooth(clamp((p - 0.17) / 0.11, 0, 1));
  const pouring = p >= 0.29 && p <= 0.56;
  const sag = smooth(clamp((p - 0.29) / 0.27, 0, 1));
  const coil = smooth(clamp((p - 0.54) / 0.055, 0, 1));
  const ram = Math.pow(clamp((p - 0.598) / (CLIMAX_P - 0.598), 0, 1), 1.5);
  const post = clamp((p - CLIMAX_P) / 0.2, 0, 1);
  const recover = smooth(clamp((p - 0.7) / 0.1, 0, 1));
  const roar = recover * (1 - smooth(clamp((p - 0.93) / 0.07, 0, 1)));
  const heave = closeK * (1 - coil) * Math.sin(p * 74);
  // Two long pulls of the arms while the cheddar pours
  const haul = Math.sin(sag * Math.PI * 4) * (1 - coil);

  const back = 2.4 * coil * (1 - ram);
  const lockX = dir.vic0.x - sinY * PRY_REACH;
  const lockZ = dir.vic0.z - cosY * PRY_REACH;
  atk.x = lerp(dir.atk0.x, lockX, closeK) - sinY * back;
  atk.z = lerp(dir.atk0.z, lockZ, closeK) - cosY * back;
  atk.y = lerp(dir.atk0.y, 0, closeK);
  atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, closeK);

  const inset = slimInset(vic, true);
  // The arms hold the rival: how far the elbows fold sets how near it is dragged, whatever the two builds are
  if (!atk.rig || !vic.rig) {
    dir._pry = PRY_REACH;
  } else if (coil < 1e-4 || !dir._pry) {
    const h = readHold(atk, vic, true);
    const span = h.reach * lerp(0.95, 0.8 - 0.07 * haul, pryK);
    const up = clamp(h.gripY - h.shoulderY, -span * 0.9, span * 0.9);
    dir._pry = Math.max(PRY_ROOM, h.shoulderF + Math.sqrt(span * span - up * up) - h.gripF - inset);
  }
  const drawn = smooth(clamp((p - 0.14) / 0.08, 0, 1));
  // Let go, the rival reels back into the path of the headbutt
  const ahead = lerp(lerp(PRY_REACH, dir._pry, drawn), PRY_RAM, coil) + 9.2 * launchOut(post, 2.2);
  vic.x = lockX + sinY * ahead;
  vic.z = lockZ + cosY * ahead;
  vic.y = lerp(dir.vic0.y, 0, closeK) + groundBounce(post) * 3.6;
  vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), closeK);
  if (post >= 0.62) dir.landBeat(10, { ground: true, power: 0.85 });

  // Hands: collar grip, then both fists cocked at the ribs, then a two-handed shove behind the headbutt
  const grip = seize * (1 - smooth(clamp((p - 0.54) / 0.022, 0, 1)));
  const fists = smooth(clamp((p - 0.562) / 0.026, 0, 1)) * (1 - smooth(clamp((p - 0.672) / 0.04, 0, 1)));
  atk.cinePose = {
    pelvisY: lerp(-1.4 * closeK, -0.4, pryK) - 0.9 * coil - 0.35 * ram * (1 - recover) + heave * 0.08,
    pelvisZ: -0.4 * coil * (1 - ram) + 0.55 * ram * (1 - recover),
    torsoPitch: (pouring ? 0.14 : 0.1) - 0.36 * coil + 0.78 * ram * (1 - recover) + 0.1 * recover - 0.12 * roar,
    torsoYaw: heave * 0.09,
    headPitch: (pouring ? -0.22 : -0.16) - 0.2 * coil * (1 - ram) + 0.3 * ram * (1 - recover) - 0.12 * roar,
    headYaw: 0,
    jawOpen: pouring ? 1.08 : coil > 0 ? lerp(0.18, 1.06, roar) : 0.4 + 0.4 * pryK,
    gripPartner: grip,
    gripHigh: true,
    gripInset: inset,
    strikePartner: fists,
    strikeL: ram,
    strikeR: ram,
    clawCurl: 1.08,
    // Reaches in with folded arms, draws them back bent, then flexes both in the roar
    armLPitch: lerp(lerp(-0.85, -0.35, coil), -1.2, roar),
    armRPitch: lerp(lerp(-0.7, -0.35, coil), -1.35, roar),
    armLRoll: lerp(lerp(0.4, 0.5, coil), 0.8, roar),
    armRRoll: lerp(lerp(-0.4, -0.5, coil), -0.8, roar),
    foreLPitch: lerp(-1.3, -1.2, roar),
    foreRPitch: lerp(-1.2, -1.4, roar),
  };
  // The rival shoves at the Tortoise's chest, loses its strength in the pour and hangs with its arms trailing, clear of
  // the Tortoise's. The shove throws them out sideways.
  const slack = smooth(clamp((p - 0.24) / 0.14, 0, 1));
  const flung = ram * (1 - 0.45 * smooth(post));
  vic.cinePose = {
    // Forced down under the Tortoise's open jaws
    pelvisY: -1.5 * closeK - 1.1 * pryK - 0.3 * sag + 0.9 * smooth(post),
    pelvisPitch: -0.3 * launchOut(post),
    // Hauled up by the collar, so the chest stays close while the head falls back; let go, it sways away
    torsoPitch: lerp(-0.2 * closeK, -0.02 + 0.05 * haul, pryK * (1 - coil)) - 0.2 * coil + heave * 0.05,
    headPitch: -0.56 * pryK - 0.12 * sag + 0.58 * smooth(post),
    headYaw: 0,
    jawOpen: 0.4 + 0.56 * pryK,
    gripPartner: seize * 0.85 * (1 - slack),
    gripHigh: true,
    struggle: post > 0 ? lerp(0.4, 0.1, post) : lerp(1, 0.45, sag),
    armLPitch: lerp(-0.95, 0.38 + 0.1 * heave, slack) - 0.6 * smooth(post),
    armRPitch: lerp(-0.95, 0.5 - 0.1 * heave, slack) - 0.6 * smooth(post),
    armLRoll: lerp(0.55, 0.42, slack) + 0.9 * flung,
    armRRoll: lerp(-0.55, -0.5, slack) - 0.8 * flung,
    foreLPitch: lerp(-0.4, -0.25, slack),
    foreRPitch: lerp(-0.4, -0.35, slack),
  };

  if (pouring) dir.setCutsceneBeam(atk.slot, 0xffbe2a, 0xfff8cf, true, 1);
  else dir.clearCutsceneBeam(atk.slot);
}

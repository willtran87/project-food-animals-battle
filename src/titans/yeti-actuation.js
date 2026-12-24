// @ts-check
/**
 * Glacier Parfait (`yogurt_yeti`) Power Move choreography (`src/titans/yeti-actuation.js`):
 *  - `skyscraper_suplex`: heave, weightless bridge, full-speed drop, bounce.
 *  - `glacier_avalanche_beatdown`: chest-drum, pounce, three hooks, two-fist overhead hammer, cryo blast.
 */
import { clamp, lerp, smooth, wrapAngle } from '../core/util.js';
import { CLIMAX_P, flurry, groundBounce, hangSlam, launchOut } from '../combat/powermove-timing.js';
import { lerpAngle } from '../combat/powermove-shared.js';
import { TITAN_SCALE as S } from './defeat.js';

const ICE = [0x7ef4ff, 0xffffff, 0xe6456a];

/**
 * @param {any} dir PowerMoveDirector
 * @param {KB.PowerMoveSpec} pm
 * @param {any} atk @param {any} vic
 * @param {number} p @param {number} sinY @param {number} cosY
 * @returns {boolean}
 */
export function choreographYetiPowerMove(dir, pm, atk, vic, p, sinY, cosY) {
  if (pm.id === 'skyscraper_suplex') {
    suplex(dir, atk, vic, p, sinY, cosY);
    return true;
  }
  if (pm.id === 'glacier_avalanche_beatdown') {
    avalanche(dir, atk, vic, p, sinY, cosY);
    return true;
  }
  return false;
}

/** @param {any} dir @param {any} atk @param {any} vic @param {number} p @param {number} sinY @param {number} cosY */
function suplex(dir, atk, vic, p, sinY, cosY) {
  const lockX = dir.vic0.x - sinY * (11.1 * S);
  const lockZ = dir.vic0.z - cosY * (11.1 * S);

  if (p < 0.26) {
    const k = smooth(p / 0.26);
    const kTurn = smooth(clamp(p / 0.14, 0, 1));
    const kClose = smooth(clamp((p - 0.06) / 0.2, 0, 1));
    // Sinks under the rival's weight just before the heave
    const load = Math.sin(clamp((p - 0.15) / 0.11, 0, 1) * Math.PI * 0.5);
    atk.x = lerp(dir.atk0.x, lockX, kClose);
    atk.z = lerp(dir.atk0.z, lockZ, kClose);
    atk.y = lerp(dir.atk0.y, 0, k);
    atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, k);

    vic.x = dir.vic0.x;
    vic.z = dir.vic0.z;
    vic.y = lerp(dir.vic0.y, 4.2, kClose);
    vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), kTurn);

    atk.cinePose = {
      pelvisY: -1.35 * k - 0.5 * load,
      squashY: 1 - 0.12 * load,
      torsoPitch: 0.16 * kClose + 0.1 * load,
      headPitch: -0.18 * kClose,
      gripPartner: kClose,
      gripHigh: false,
      clawCurl: 1.12,
      jawOpen: 0.3 + 0.3 * load,
    };
    vic.cinePose = {
      pelvisY: -0.4 * (1 - k),
      torsoPitch: 0.12,
      armLPitch: 0.45 * k,
      armRPitch: 0.45 * k,
      legLPitch: -0.95 * k,
      legRPitch: -0.95 * k,
      jawOpen: 0.72,
    };
    return;
  }

  if (p < CLIMAX_P) {
    const arc = hangSlam((p - 0.26) / (CLIMAX_P - 0.26), 0.62, 0.52, 1.55);
    const ang = arc * Math.PI;
    const horiz = Math.cos(ang) * lerp(11.1 * S, 17.6 * S, arc);
    atk.x = lockX;
    atk.z = lockZ;
    atk.y = 0;
    atk.yaw = dir.stageYaw;

    vic.x = lockX + sinY * horiz;
    vic.z = lockZ + cosY * horiz;
    vic.y = (1 - arc) * 4.2 + Math.pow(Math.max(0, Math.sin(ang)), lerp(0.72, 1, arc)) * (23.4 * S) + arc * 2.4;
    vic.yaw = wrapAngle(dir.stageYaw + Math.PI);

    const bridge = Math.sin(arc * Math.PI * 0.86);
    const drop = smooth(clamp((arc - 0.52) / 0.48, 0, 1));
    atk.cinePose = {
      pelvisY: -1.25 - bridge * 0.35 - drop * 0.1,
      squashY: 1.08 - 0.04 * drop,
      pelvisPitch: lerp(-0.48 * bridge, -0.52, drop),
      torsoPitch: lerp(-0.56 * bridge, -0.62, drop),
      headPitch: 0.28 * bridge,
      armLPitch: -2.42 * arc,
      armRPitch: -2.42 * arc,
      foreLPitch: -0.55,
      foreRPitch: -0.55,
      gripPartner: 1 - smooth(clamp((arc - 0.42) / 0.2, 0, 1)),
      gripHigh: false,
      jawOpen: 0.92,
    };
    // Forward somersault: plastron faces the Yeti below, back faces the sky, limbs tucked
    vic.cinePose = {
      pelvisY: -1.1 * arc,
      pelvisPitch: 1.92 * arc,
      torsoPitch: 0.24 * Math.sin(ang),
      armLPitch: 0.58,
      armRPitch: 0.58,
      legLPitch: -1.25,
      legRPitch: -1.25,
      jawOpen: 0.86,
    };
    return;
  }

  const q = (p - CLIMAX_P) / (1 - CLIMAX_P);
  const bounce = groundBounce(q / 0.5);
  // Holds the bridge through the bounce, then kips up and turns to face the wreck
  const rise = smooth(clamp((q - 0.26) / 0.62, 0, 1));
  const rollUp = smooth(clamp((q - 0.42) / 0.58, 0, 1));
  atk.x = lockX;
  atk.z = lockZ;
  atk.y = 0;
  atk.yaw = wrapAngle(dir.stageYaw + dir.hemiSign * Math.PI * rise);

  const slide = 17.6 * S + 3.4 * launchOut(q / 0.5);
  vic.x = lockX - sinY * slide;
  vic.z = lockZ - cosY * slide;
  vic.y = 2.4 * (1 - smooth(clamp(q / 0.3, 0, 1))) + 3.0 * bounce;
  vic.yaw = wrapAngle(dir.stageYaw + Math.PI + dir.hemiSign * Math.PI * rollUp);
  if (q >= 0.31) dir.landBeat(10, { ground: true, power: 0.8, colors: ICE });

  const roar = rise * (1 - smooth(clamp((q - 0.88) / 0.12, 0, 1)));
  atk.cinePose = {
    pelvisY: lerp(-1.35, -0.65, rise),
    squashY: lerp(1.04, 1, rise),
    pelvisPitch: lerp(-0.52, 0, rise),
    torsoPitch: lerp(-0.62, 0.1 - 0.24 * roar, rise),
    headPitch: -0.24 * roar,
    armLPitch: lerp(-2.42, -0.72, rise),
    armRPitch: lerp(-2.42, -0.72, rise),
    armLRoll: lerp(0.25, 0.62, roar),
    armRRoll: lerp(-0.25, -0.62, roar),
    foreLPitch: -0.55,
    foreRPitch: -0.55,
    jawOpen: lerp(0.9, 0.42 + 0.6 * roar, rise),
  };
  vic.cinePose = {
    pelvisY: lerp(-1.1, -1.8, rollUp),
    squashY: 0.88 + 0.08 * bounce,
    pelvisPitch: lerp(1.92, 0.26, rollUp),
    torsoPitch: 0.24,
  };
}

/** @param {any} dir @param {any} atk @param {any} vic @param {number} p @param {number} sinY @param {number} cosY */
function avalanche(dir, atk, vic, p, sinY, cosY) {
  const STEP = 1.5;
  const pounce = clamp((p - 0.11) / 0.11, 0, 1);
  const closeK = smooth(pounce);
  const baseX = dir.vic0.x - sinY * (10.9 * S);
  const baseZ = dir.vic0.z - cosY * (10.9 * S);
  const f = flurry((p - 0.22) / 0.28, 3);
  const started = p >= 0.22;

  // Rival is knocked back a stride per hook; the Yeti steps into the gap before the next one
  const shoved = started ? (f.landed > 0 ? f.landed - 1 + launchOut((f.local - 0.68) / 0.32) : 0) : 0;
  const vicDrive = STEP * (f.landed > f.idx ? shoved : f.landed);
  const atkDrive = started ? STEP * lerp(Math.max(0, f.idx - 1), f.idx, smooth(clamp(f.local / 0.5, 0, 1))) : 0;
  const finishStep = smooth(clamp((p - 0.5) / 0.08, 0, 1)) * STEP;

  const blown = clamp((p - CLIMAX_P) / 0.2, 0, 1);
  const slide = launchOut(blown, 2.2) * 8.4;

  atk.x = lerp(dir.atk0.x, baseX, closeK) + sinY * (atkDrive + finishStep);
  atk.z = lerp(dir.atk0.z, baseZ, closeK) + cosY * (atkDrive + finishStep);
  atk.y = lerp(dir.atk0.y, 0, clamp(p / 0.1, 0, 1)) + Math.sin(pounce * Math.PI) * 3.6;
  atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, smooth(clamp(p / 0.12, 0, 1)));

  vic.x = dir.vic0.x + sinY * (vicDrive + slide);
  vic.z = dir.vic0.z + cosY * (vicDrive + slide);
  vic.y = lerp(dir.vic0.y, 0, smooth(clamp(p / 0.22, 0, 1))) + groundBounce(blown) * 2.6;
  vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), smooth(clamp(p / 0.22, 0, 1)));

  if (!started) {
    const drumW = smooth(clamp(p / 0.04, 0, 1)) * (1 - pounce);
    const drum = Math.sin(p * 118) * drumW;
    if (pounce >= 1 || p > 0.215) dir.landBeat(0, { ground: true, power: 0.55, x: atk.x, z: atk.z, colors: ICE });
    atk.cinePose = {
      pelvisY: -0.4 - 1.2 * Math.sin(clamp((p - 0.07) / 0.05, 0, 1) * Math.PI) - 0.6 * closeK,
      torsoPitch: lerp(-0.28 * drumW, 0.2, closeK),
      torsoRoll: drum * 0.07,
      headPitch: -0.34 * drumW - 0.1,
      jawOpen: 0.3 + 0.75 * drumW,
      armLPitch: lerp(-1.2 + drum * 0.4, -1.7, closeK),
      armRPitch: lerp(-1.2 - drum * 0.4, -1.7, closeK),
      armLRoll: lerp(-0.35, 0.5, closeK),
      armRRoll: lerp(0.35, -0.5, closeK),
      foreLPitch: -1.15,
      foreRPitch: -1.15,
    };
    vic.cinePose = { pelvisY: -1.35 * closeK, torsoPitch: -0.16 * closeK, headPitch: -0.2 * closeK };
    return;
  }

  if (p < CLIMAX_P) {
    if (f.landed > 0) dir.landBeat(f.landed, { side: f.landed % 2 ? 1 : -1, power: 0.8 + 0.18 * f.landed, colors: ICE });
    const hu = clamp((p - 0.5) / (CLIMAX_P - 0.5), 0, 1);
    const raise = smooth(clamp(hu / 0.58, 0, 1));
    const smash = Math.pow(clamp((hu - 0.66) / 0.34, 0, 1), 1.6);
    const hook = smooth(clamp((p - 0.22) / 0.03, 0, 1)) * (1 - smooth(clamp((p - 0.485) / 0.035, 0, 1)));
    const hurt = f.landed / 3;
    atk.cinePose = {
      pelvisY: lerp(-1.35, -0.35, raise) - 1.35 * smash,
      pelvisYaw: f.hipSwing * 0.3 * hook,
      pelvisZ: 0.5 * smash,
      squashY: 1 + 0.07 * raise - 0.15 * smash,
      torsoPitch: lerp(0.18, -0.34, raise) + 0.82 * smash,
      torsoYaw: f.chestSwing * 0.86 * hook,
      headPitch: lerp(-0.14, -0.32, raise) + 0.2 * smash,
      jawOpen: lerp(0.62, 1.08, raise),
      armLPitch: lerp(-0.9, -2.75, raise) + 1.5 * smash,
      armRPitch: lerp(-0.9, -2.75, raise) + 1.5 * smash,
      armLRoll: lerp(0.3, -0.18, raise),
      armRRoll: lerp(-0.3, 0.18, raise),
      foreLPitch: lerp(-0.9, -0.62, raise),
      foreRPitch: lerp(-0.9, -0.62, raise),
      punchPartner: smash > 0 ? smash : hook,
      punchSwing: smash > 0 ? 0 : f.swing,
      punchBoth: smash > 0,
    };
    vic.cinePose = {
      pelvisY: -1.35 - 0.45 * hurt,
      torsoPitch: -0.14 - 0.12 * hurt + 0.2 * raise,
      torsoYaw: -f.chestSwing * 0.26 * hook,
      headPitch: -0.3 + 0.4 * raise,
      jawOpen: 0.6 + 0.3 * hurt,
      struggle: lerp(0.8, 0.3, hurt),
    };
    return;
  }

  const blastK = smooth(clamp((p - 0.69) / 0.05, 0, 1)) * (1 - smooth(clamp((p - 0.86) / 0.05, 0, 1)));
  const recover = smooth(clamp((p - 0.66) / 0.08, 0, 1));
  const roar = smooth(clamp((p - 0.88) / 0.07, 0, 1));
  if (blown >= 0.62) dir.landBeat(10, { ground: true, power: 0.9, colors: ICE });
  atk.cinePose = {
    pelvisY: lerp(-1.7, -0.95, recover) + 0.35 * roar,
    pelvisZ: 0.5 * (1 - recover),
    squashY: lerp(0.9, 1, recover),
    torsoPitch: lerp(0.48, 0.2, recover) - 0.34 * roar,
    headPitch: lerp(-0.12, -0.2, recover) - 0.12 * roar,
    headYaw: 0,
    armLPitch: lerp(-1.25, -0.6, recover) - 0.95 * roar,
    armRPitch: lerp(-1.25, -0.6, recover) - 0.95 * roar,
    armLRoll: lerp(-0.18, 0.55, recover),
    armRRoll: lerp(0.18, -0.55, recover),
    jawOpen: lerp(0.5, 1.04, Math.max(blastK, roar)),
  };
  vic.cinePose = {
    pelvisY: -2.05,
    squashY: 0.86 + 0.1 * launchOut(blown),
    pelvisPitch: -0.36 * launchOut(blown),
    torsoPitch: -0.32,
    headPitch: 0.1,
  };
  if (p >= 0.69 && p < 0.88) dir.setCutsceneBeam(atk.slot, 0x68eeff, 0xffffff, false, 1);
  else dir.clearCutsceneBeam(atk.slot);
}

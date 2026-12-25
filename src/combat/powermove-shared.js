// @ts-check
/**
 * Power Moves every Titan shares: the landmark hammer-throw and the beam-clash overpower
 * (`src/combat/powermove-shared.js`). Species finishers live in `src/titans/*-actuation.js`.
 */
import { angleDiff, clamp, lerp, smooth, wrapAngle } from '../core/util.js';
import { TITAN_SCALE as S } from '../titans/defeat.js';
import { readHold, slimInset } from '../titans/grip-hold.js';
import { CLIMAX_P, groundBounce, launchOut } from './powermove-timing.js';

/** @param {number} a @param {number} b @param {number} t */
export function lerpAngle(a, b, t) {
  return wrapAngle(a + angleDiff(a, b) * clamp(t, 0, 1));
}

/** Beam outer / core colours by species. @type {Record<string, [number, number]>} */
const BEAM = {
  sandwich_tortoise: [0xffbe2a, 0xfff8cf],
  boba_basilisk: [0xb668ff, 0xfff0d6],
  melon_mint_mantis: [0x4ee878, 0xf2ffb8],
  yogurt_yeti: [0x68eeff, 0xffffff],
};

/** Release point of the hammer throw on the choreography clock. */
const RELEASE_P = 0.55;
/** How high the spin carries the rival's feet. */
const LIFT_Y = 7.4;
/** How much of the arms' reach the hold uses: hauled in to the chest, then paid out by the spin. */
const HAUL_REACH = 0.78;
const SWING_REACH = 0.91;
/** Least the pair spins before the release. */
const MIN_TURN = Math.PI * 0.68;
/** Distance from the middle of the spin to the building that leaves room for a flight and a landing. */
const FLIGHT_LANE = 27;
/** Nearest the two roots come while the rival is hauled in. */
const HAUL_ROOM = 13;

/**
 * One arm's pose: shoulder pitch, shoulder roll away from the body, forearm pitch.
 * @typedef {[number, number, number]} ArmPose
 */
/** Hammer-throw follow-through: hands open at release, one arm sweeps across the chest while the other trails, fists clench as the wall breaks. @type {Record<'release' | 'across' | 'trail' | 'clench', ArmPose>} */
const THROW_ARMS = {
  release: [-1.45, 0.2, -0.25],
  across: [-1.1, -0.2, -1.15],
  trail: [-0.3, 0.95, -0.55],
  clench: [-0.5, 0.6, -1.85],
};
/** How each species stands over a beaten rival: leading arm, then the other. @type {Record<string, [ArmPose, ArmPose]>} */
const VICTORY_ARMS = {
  sandwich_tortoise: [[-1.35, 0.8, -1.4], [-1.2, 0.8, -1.2]],
  yogurt_yeti: [[-2.25, 0.6, -1.15], [-2.05, 0.65, -1.35]],
  boba_basilisk: [[-1.6, 0.85, -1.35], [-1.45, 0.85, -1.15]],
  melon_mint_mantis: [[-1.25, 0.55, -1.75], [-0.95, 0.75, -1.35]],
};
/** Beam overpower, winner: elbows drawn back to load a heave, driven out low beside the beam, and thrown wide as it breaks through. @type {Record<string, ArmPose>} */
const HEAVE_DRIVE = {
  sandwich_tortoise: [-0.8, 0.5, -0.45],
  yogurt_yeti: [-0.95, 0.7, -0.4],
  boba_basilisk: [-0.55, 1.05, -0.7],
  melon_mint_mantis: [-0.7, 0.85, -0.6],
};
/** @type {ArmPose} */
const HEAVE_LOAD = [0.4, 0.4, -1.9];
/** @type {ArmPose} */
const HEAVE_BURST = [-0.35, 1.2, -0.85];
/** How hard each arm drives in each of the three heaves: left leads, right leads, then both. @type {Array<[number, number]>} */
const HEAVE_LEAD = [[1, 0.35], [0.35, 1], [1, 1]];
/** Beam overpower, rival: forearms up as a shield, torn aside, flung out by the blast, limp. @type {Record<'guard' | 'torn' | 'flung' | 'limp', ArmPose>} */
const SHIELD_ARMS = {
  guard: [-1.35, -0.2, -1.5],
  torn: [-0.35, 1.05, -0.7],
  flung: [-1.2, 0.95, -0.3],
  limp: [0.45, 0.85, -0.35],
};

/** @param {ArmPose} a @param {ArmPose} b @param {number} t @returns {ArmPose} */
function mixArm(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * @param {any} dir PowerMoveDirector
 * @param {KB.PowerMoveSpec} pm
 * @param {any} atk @param {any} vic
 * @param {number} p @param {number} sinY @param {number} cosY
 * @returns {boolean}
 */
export function choreographSharedPowerMove(dir, pm, atk, vic, p, sinY, cosY) {
  if (pm.trigger === 'landmark') {
    hammerThrow(dir, atk, vic, p, sinY, cosY);
    return true;
  }
  if (pm.trigger === 'beam_win') {
    beamOverpower(dir, atk, vic, p, sinY, cosY);
    return true;
  }
  return false;
}

/**
 * Hauls the rival in against the turn, pays it out on lengthening arms as the spin builds, and lets go at top
 * speed so the rival leaves the hands already flying and hits the building at the climax.
 * @param {any} dir @param {any} atk @param {any} vic @param {number} p @param {number} sinY @param {number} cosY
 */
function hammerThrow(dir, atk, vic, p, sinY, cosY) {
  let comX = lerp(dir.atk0.x, dir.vic0.x, 0.22);
  let comZ = lerp(dir.atk0.z, dir.vic0.z, 0.22);
  const rAtk0 = dir.entrySep * 0.22;
  const rVic0 = dir.entrySep * 0.78;
  const rAtkEnd = 2.45 * S;

  const bldX = dir.landmark ? dir.landmark.x : comX + sinY * (18 * S);
  const bldZ = dir.landmark ? dir.landmark.z : comZ + cosY * (18 * S);
  // Too near the building to throw at it: the spin backs away until there is room for a flight
  const room = Math.max(0, FLIGHT_LANE - (bldX - comX) * sinY - (bldZ - comZ) * cosY) * smooth(clamp(p / RELEASE_P, 0, 1));
  comX -= sinY * room;
  comZ -= cosY * room;
  // Where the hands let go: arm's length, which differs with both builds
  const rel = dir._release || { r: 12.9 * S, y: LIFT_Y };
  const relX = comX + sinY * rel.r;
  const relZ = comZ + cosY * rel.r;
  const impX = lerp(relX, bldX, 0.76);
  const impZ = lerp(relZ, bldZ, 0.76);

  let totalTurn = angleDiff(dir.pairYaw, dir.stageYaw);
  // A building behind the rival still gets a real spin: the long way round, up to one full turn
  if (Math.abs(totalTurn) < MIN_TURN) totalTurn -= (Math.sign(totalTurn) || -dir.hemiSign) * Math.PI * 2;
  const turnDir = Math.sign(totalTurn);

  if (p < RELEASE_P) {
    const u = p / RELEASE_P;
    // Small counter-rotation first, then a building spin that is fastest at the moment of release
    const coil = Math.sin(clamp(u / 0.38, 0, 1) * Math.PI) * 0.16;
    const spin = Math.pow(u, 1.75);
    const reach = smooth(clamp(u * 1.15, 0, 1));
    const curYaw = wrapAngle(dir.pairYaw + totalTurn * spin - turnDir * coil);
    const cSin = Math.sin(curYaw);
    const cCos = Math.cos(curYaw);
    const curRAtk = lerp(rAtk0, rAtkEnd, reach);
    // The elbows set how near the rival is: folded for the haul, let out by the spin, folded once more to load the throw
    const h = readHold(atk, vic, true);
    const haul = smooth(clamp((u - 0.14) / 0.24, 0, 1));
    const pay = smooth(clamp((u - 0.42) / 0.36, 0, 1));
    const load = Math.sin(clamp((u - 0.7) / 0.3, 0, 1) * Math.PI);
    const inset = slimInset(vic, true);
    const lift = lerp(dir.vic0.y, LIFT_Y, smooth(clamp((u - 0.22) / 0.78, 0, 1)));
    const span = h.reach * (lerp(lerp(0.95, HAUL_REACH, haul), SWING_REACH, pay) - 0.12 * load);
    const rise = clamp(lift + h.gripY - h.shoulderY, -span * 0.8, span * 0.8);
    const armsLength = Math.max(HAUL_ROOM - inset, h.shoulderF + Math.sqrt(span * span - rise * rise) - h.gripF - inset) - curRAtk;
    const curRVic = lerp(rVic0, armsLength, smooth(clamp(u / 0.34, 0, 1)));

    atk.x = comX - cSin * curRAtk;
    atk.z = comZ - cCos * curRAtk;
    atk.y = lerp(dir.atk0.y, 0, clamp(p * 4, 0, 1));
    atk.angVel = turnDir * lerp(1.2, 5.2, spin);
    atk.yaw = lerpAngle(dir.atk0.yaw, curYaw, clamp(p * 8, 0, 1));

    vic.x = comX + cSin * curRVic;
    vic.z = comZ + cCos * curRVic;
    // Centrifugal lift: the feet leave the street as the spin picks up
    vic.y = lift;
    dir._release = { r: curRVic, y: lift };
    vic.yaw = wrapAngle(curYaw + Math.PI);

    const grabIn = smooth(clamp((p - 0.02) / 0.11, 0, 1));
    const letGo = 1 - smooth(clamp((p - (RELEASE_P - 0.045)) / 0.045, 0, 1));
    atk.cinePose = {
      pelvisY: -1.7 * grabIn + 0.55 * spin,
      pelvisPitch: -0.24 * spin,
      pelvisRoll: -turnDir * 0.1 * spin,
      // Leans back against the weight and looks into the turn, so the two heads pass each other
      torsoPitch: lerp(lerp(0.16 * grabIn, -0.24, haul), -0.4, spin),
      // The chest leads the turn with one shoulder, then the other, so the arms trade the pull
      torsoYaw: turnDir * (0.13 * Math.sin((u - 0.3) * 9.5) * letGo - 0.3 * coil),
      headPitch: lerp(-0.14 * haul, -0.26, spin),
      headYaw: turnDir * 0.42 * haul,
      // Never quite zero: arms reaching for a hold must not shove the rival away first
      gripPartner: Math.max(0.002, grabIn * letGo),
      gripHigh: true,
      gripInset: inset,
      jawOpen: lerp(0.4, 1.0, spin),
      // Reaches in with folded arms
      armLPitch: -0.85,
      armRPitch: -0.75,
      armLRoll: 0.4,
      armRRoll: -0.4,
      foreLPitch: -1.2,
      foreRPitch: -1.1,
    };
    // Grabs back at first, then the spin drags its arms out behind it
    const slack = smooth(clamp((u - 0.24) / 0.24, 0, 1));
    vic.cinePose = {
      pelvisPitch: 0.74 * smooth(u),
      pelvisRoll: turnDir * 0.26 * spin,
      torsoPitch: 0.08 * spin,
      headPitch: -0.92 * Math.max(spin, 0.6 * haul),
      headYaw: turnDir * 0.36 * haul,
      legLPitch: -0.75 * spin,
      legRPitch: -0.55 * spin,
      jawOpen: 0.88,
      armLPitch: lerp(-0.95, 0.45, slack),
      armRPitch: lerp(-0.95, 0.6, slack),
      armLRoll: lerp(0.58, 0.75, slack),
      armRRoll: lerp(-0.58, -0.65, slack),
      foreLPitch: lerp(-0.35, -0.2, slack),
      foreRPitch: lerp(-0.35, -0.3, slack),
    };
    return;
  }

  // Flight carries the release speed; the climax is the wall
  const fly = clamp((p - RELEASE_P) / (CLIMAX_P - RELEASE_P), 0, 1);
  const fall = clamp((p - CLIMAX_P) / 0.2, 0, 1);
  const follow = launchOut((p - RELEASE_P) / 0.14, 2.4);
  const clench = smooth(clamp((p - 0.625) / 0.045, 0, 1));
  const settle = smooth(clamp((p - 0.74) / 0.14, 0, 1));
  atk.x = comX - sinY * rAtkEnd + sinY * 2.2 * follow;
  atk.z = comZ - cosY * rAtkEnd + cosY * 2.2 * follow;
  atk.y = 0;
  atk.angVel = 0;
  // The turn carries past the target before the feet check it
  const over = turnDir * 0.34 * follow * (1 - settle);
  atk.yaw = wrapAngle(dir.stageYaw + over);

  const drive = Math.pow(fly, 1.12);
  vic.x = lerp(relX, impX, drive);
  vic.z = lerp(relZ, impZ, drive);
  // Slams in high on the facade, hangs in the hole, then drops with the rubble
  vic.y = fall <= 0 ? lerp(rel.y, LIFT_Y, fly) + Math.sin(fly * Math.PI * 0.75) * 3.4 : lerp(9.8, 0, Math.pow(smooth(clamp((fall - 0.12) / 0.5, 0, 1)), 1.5)) + groundBounce((fall - 0.62) / 0.38) * 1.5;
  vic.yaw = wrapAngle(dir.stageYaw + Math.PI + drive * 0.42 * dir.hemiSign);
  if (fall >= 0.62) dir.landBeat(10, { ground: true, power: 0.9, side: dir.hemiSign });

  const [acrossEnd, trailEnd] = VICTORY_ARMS[atk.spec.id] || VICTORY_ARMS.yogurt_yeti;
  /** @param {ArmPose} swing @param {ArmPose} end */
  const armAt = (swing, end) => mixArm(mixArm(mixArm(THROW_ARMS.release, swing, follow), THROW_ARMS.clench, clench), end, settle);
  const across = armAt(THROW_ARMS.across, acrossEnd);
  const trail = armAt(THROW_ARMS.trail, trailEnd);
  const [armL, armR] = turnDir > 0 ? [trail, across] : [across, trail];
  const slam = smooth(clamp((p - CLIMAX_P) / 0.03, 0, 1));
  const limp = smooth(clamp((fall - 0.1) / 0.45, 0, 1));
  atk.cinePose = {
    // Open hands brush the rival as it leaves: a trace of grip keeps the outstretched arms from shoving it
    gripPartner: fly < 0.45 ? 0.002 : 0,
    pelvisY: lerp(-1.15, lerp(-1.75, -0.7, settle), follow),
    pelvisPitch: lerp(-0.24, 0, follow),
    torsoPitch: lerp(-0.4, lerp(0.5, -0.12, settle), follow),
    torsoYaw: turnDir * 0.3 * follow * (1 - clench),
    headPitch: lerp(-0.26, -0.2, follow),
    armLPitch: armL[0],
    armRPitch: armR[0],
    armLRoll: armL[1],
    armRRoll: -armR[1],
    foreLPitch: armL[2],
    foreRPitch: armR[2],
    clawCurl: lerp(-0.45, 1.05, clench),
    jawOpen: lerp(0.76, 1.04, settle),
  };
  vic.cinePose = {
    pelvisY: -1.85 * smooth(fall),
    // Hits the wall back first, then slumps
    pelvisPitch: lerp(lerp(0.74, 0.36, smooth(fly)), -0.16, slam),
    torsoPitch: lerp(lerp(0.08, -0.14, slam), 0.26, limp),
    headPitch: lerp(-0.92, 0.1, smooth(clamp(fly * 0.6 + fall, 0, 1))),
    legLPitch: -0.7,
    legRPitch: -0.45,
    // The arms stream behind the flight, are thrown wide by the wall, then hang
    armLPitch: lerp(lerp(lerp(0.45, -0.7, smooth(fly)), -0.2, slam), -0.35, limp),
    armRPitch: lerp(lerp(lerp(0.6, -0.5, smooth(fly)), -0.45, slam), -0.2, limp),
    armLRoll: lerp(lerp(0.8, 1.25, slam), 0.55, limp),
    armRRoll: -lerp(lerp(0.7, 1.15, slam), 0.65, limp),
    foreLPitch: lerp(lerp(-0.25, -0.9, slam), -0.45, limp),
    foreRPitch: lerp(lerp(-0.25, -0.7, slam), -0.6, limp),
  };
}

/**
 * The winner walks the beam forward in three heaves, rearing back with folded elbows and then driving into each one.
 * The rival holds its forearms up as a shield and loses ground, one arm and then the other, until the last surge
 * breaks the stance and throws it flat.
 * @param {any} dir @param {any} atk @param {any} vic @param {number} p @param {number} sinY @param {number} cosY
 */
function beamOverpower(dir, atk, vic, p, sinY, cosY) {
  const turn = clamp(p * 4, 0, 1);
  const heaveU = clamp(p / CLIMAX_P, 0, 1) * 3;
  const heaveIdx = Math.min(2, Math.floor(heaveU));
  const beat = heaveU - heaveIdx;
  const push = launchOut((beat - 0.25) / 0.75, 2.2);
  const ground = (heaveIdx + push) / 3;
  // Draws back over the first quarter of each heave, then snaps into the drive
  const draw = smooth(clamp(beat / 0.25, 0, 1));
  const snap = smooth(clamp((beat - 0.25) / 0.2, 0, 1));
  const kept = heaveIdx > 0 ? 1 - draw : 0;
  const drive = Math.max(kept, snap);

  const blown = clamp((p - CLIMAX_P) / 0.18, 0, 1);
  const slide = launchOut(blown, 2);
  const burst = smooth(clamp((p - 0.625) / 0.04, 0, 1));
  const after = smooth(clamp((p - 0.78) / 0.12, 0, 1));

  atk.x = dir.atk0.x + sinY * 4.4 * ground;
  atk.z = dir.atk0.z + cosY * 4.4 * ground;
  atk.y = lerp(dir.atk0.y, 0, turn);
  atk.yaw = lerpAngle(dir.atk0.yaw, dir.stageYaw, turn);

  vic.x = dir.vic0.x + sinY * (6 * ground + 10.5 * slide);
  vic.z = dir.vic0.z + cosY * (6 * ground + 10.5 * slide);
  vic.y = lerp(dir.vic0.y, 0, turn) + Math.sin(blown * Math.PI) * 4.6;
  vic.yaw = lerpAngle(dir.vic0.yaw, wrapAngle(dir.stageYaw + Math.PI), turn);

  const [outer, core] = BEAM[atk.spec.id] || BEAM.yogurt_yeti;
  if (p < 0.8) dir.setCutsceneBeam(atk.slot, outer, core, false, p < CLIMAX_P ? lerp(0.5, 1, ground) : 1);
  else dir.clearCutsceneBeam(atk.slot);
  if (blown >= 1) dir.landBeat(10, { ground: true, power: 1 });

  const out = HEAVE_DRIVE[atk.spec.id] || HEAVE_DRIVE.yogurt_yeti;
  const victory = VICTORY_ARMS[atk.spec.id] || VICTORY_ARMS.yogurt_yeti;
  /** @param {0 | 1} side */
  const heaveArm = (side) => {
    const w = Math.max(kept * (HEAVE_LEAD[heaveIdx - 1]?.[side] ?? 0), snap * HEAVE_LEAD[heaveIdx][side]);
    return mixArm(mixArm(mixArm(HEAVE_LOAD, out, w), HEAVE_BURST, burst), victory[side], after);
  };
  const armL = heaveArm(0);
  const armR = heaveArm(1);
  // The leading shoulder goes in first
  const lead = [-1, 1, 0][heaveIdx] * snap + ([-1, 1][heaveIdx - 1] ?? 0) * kept;
  atk.cinePose = {
    pelvisY: lerp(lerp(-0.75, -1.65, drive), -0.6, after),
    pelvisZ: lerp(-0.5, 0.8, drive) * (1 - after),
    torsoPitch: lerp(lerp(-0.2, 0.34, drive), -0.16, after),
    torsoYaw: 0.18 * lead * (1 - burst),
    // The jaws stay on the target while the chest rocks
    headPitch: lerp(lerp(0.02, -0.36, drive), -0.24, after),
    headYaw: 0,
    armLPitch: armL[0],
    armRPitch: armR[0],
    armLRoll: armL[1],
    armRRoll: -armR[1],
    foreLPitch: armL[2],
    foreRPitch: armR[2],
    clawCurl: lerp(lerp(1.1, 0.1, drive), 1, after),
    jawOpen: 1.04,
    // The Hydra's necks draw back and thrust with the heave
    hydraFlare: lerp(0.28, 0.75, after),
    hydraLunge: lerp(lerp(-0.3, 0.3, drive), -0.4, after),
  };

  // The shield holds the first heave, loses the left arm to the second and the right to the third
  const settle = smooth(clamp((p - 0.76) / 0.14, 0, 1));
  /** @param {number} held heaves this arm withstands */
  const shieldArm = (held) => {
    const torn = smooth(clamp(ground * 3 - held, 0, 1)) * 0.85;
    return mixArm(mixArm(mixArm(SHIELD_ARMS.guard, SHIELD_ARMS.torn, torn), SHIELD_ARMS.flung, smooth(clamp(blown * 3, 0, 1))), SHIELD_ARMS.limp, settle);
  };
  const vicL = shieldArm(1);
  const vicR = shieldArm(2);
  // Each drive rocks it back before it digs in again
  const jolt = snap * (1 - push);
  vic.cinePose = {
    pelvisY: blown > 0 ? lerp(-1.5, -2.0, blown) : -0.9 - 0.7 * ground - 0.5 * jolt,
    pelvisPitch: -0.36 * slide,
    torsoPitch: blown > 0 ? lerp(-0.1, -0.42, slide) : lerp(0.36, -0.06, ground) - 0.4 * jolt,
    torsoYaw: blown > 0 ? 0 : 0.2 * lead * ground,
    headPitch: lerp(0.12, -0.4, Math.max(ground * 0.6, slide)) - 0.3 * jolt * (1 - slide),
    armLPitch: vicL[0],
    armRPitch: vicR[0],
    armLRoll: vicL[1],
    armRRoll: -vicR[1],
    foreLPitch: vicL[2],
    foreRPitch: vicR[2],
    jawOpen: 0.84,
    struggle: blown > 0 ? 0.25 : 0.25 + 0.4 * ground,
  };
}

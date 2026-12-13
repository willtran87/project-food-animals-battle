// @ts-check
/**
 * Species-Signature Kaiju Victory Choreography, Culinary Triumph VFX & Companion Celebrations (`src/titans/victory.js`).
 *  - Banquet Shell (`sandwich_tortoise`): Thunderous Hind-Leg Broiler Stomp -> Towering Plastron Sky-Roar & Molten Butter Geyser!
 *  - Glacier Parfait (`yogurt_yeti`):     4-Beat Silverback Cryo-Chest-Drum -> Overhead Double-Fist Kong Blizzard Howl!
 *  - Taro Hydra (`boba_basilisk`):        Serpentine Neck Spiral -> 3-Head King-Ghidorah Crown Convergence & Taro-Pearl Fountain!
 *  - Melon-Grove Reaper (`melon_mint_mantis`): Twin Scythe X-Salute Slash Flourish -> Full Iridescent Mint-Elytra Wing Display & Martial Kata!
 *  - Companion Minions:                   Sidekick flank rally + joyful celebratory hops, spins, and synchronized mini-salutes!
 */
import { angleDiff, clamp, lerp, smooth, wrapAngle } from '../core/util.js';
import { smoother } from '../gfx/sculpt.js';
import { TITAN_SCALE } from './defeat.js';

/** @type {Record<string, { ring: number, sparks: number[] }>} */
const VICTORY_PALETTES = {
  sandwich_tortoise: {
    ring: 0xffc94a,
    sparks: [0xffe27a, 0xff9428, 0x74cc48, 0xfff4c8],
  },
  yogurt_yeti: {
    ring: 0x7ef6ff,
    sparks: [0xffffff, 0x8ef8ff, 0xf24e78, 0xb388ff],
  },
  boba_basilisk: {
    ring: 0xc982ff,
    sparks: [0xe6b8ff, 0xa64dff, 0xffe4bd, 0x3b1548],
  },
  melon_mint_mantis: {
    ring: 0x7eff98,
    sparks: [0x88ffa4, 0xecff88, 0xffffff, 0xffa46e],
  },
};

/**
 * Check whether `fighter` should currently blend into its celebratory victory choreography.
 * Blends out smoothly if the victorious player walks around (`speed > 1.8`) or swings an attack during arena inspection!
 * @param {any} fighter
 * @param {number} [speed=0]
 * @returns {number} Blend weight in `[0, 1]`
 */
export function getVictoryPoseBlend(fighter, speed = 0) {
  if (!fighter?.isAlive || !fighter.victoryActive) return 0;
  if (fighter.phase !== 'idle' || fighter.cinePose) return 0;
  const entry = smoother(clamp((fighter.victoryTime || 0) / 0.24, 0, 1));
  const moveFade = 1 - smoother(clamp((speed - 1.2) / 3.2, 0, 1));
  return entry * moveFade;
}

/**
 * Apply full-skeleton species-bespoke Kaiju Victory Animation onto pose `P`.
 * @param {any} fighter
 * @param {number} speed
 * @param {any} P
 */
export function applyVictoryPose(fighter, speed, P) {
  const w = getVictoryPoseBlend(fighter, speed);
  if (w <= 0.001) return;

  const id = fighter.spec.id;
  const vt = fighter.victoryTime || 0;
  const gait = fighter._gait;

  if (id === 'sandwich_tortoise') {
    // === BANQUET SHELL: Act I (0..0.92s) Earth-Shaking Broiler Stomp -> Act II (0.92..2.55s) Towering Alpha Sky-Roar -> Regal Loop ===
    let py = 0;
    let spPitch = -0.05;
    let trPitch = -0.08;
    let trYaw = 0;
    let n1P = -0.18;
    let n2P = -0.16;
    let hP = -0.22;
    let hY = 0;
    let jaw = 0.28;
    let armLP = -0.62;
    let armRP = -0.62;
    let armLR = 0.56;
    let armRR = -0.56;
    let foreLP = -0.76;
    let foreRP = -0.76;
    let claw = 0.45;
    let sqY = 1.0;

    if (vt < 0.92) {
      // Beat 1: High right-hind Godzilla knee raise (0..0.56s) -> thunderous street slam (0.56..0.92s)!
      const raise = vt < 0.56 ? Math.sin((vt / 0.56) * Math.PI * 0.5) : Math.max(0, 1 - Math.pow((vt - 0.56) / 0.14, 2.2));
      const slam = vt >= 0.56 ? Math.sin(clamp((vt - 0.56) / 0.36, 0, 1) * Math.PI) : 0;
      py = raise * 0.42 - slam * 0.95;
      sqY = 1 + raise * 0.04 - slam * 0.11;
      spPitch = -0.1 * raise + 0.16 * slam;
      trPitch = -0.14 * raise + 0.22 * slam;
      trYaw = -0.18 * raise + 0.08 * slam;
      armLP = -0.95 * raise - 0.35 * slam;
      armRP = -1.15 * raise - 0.35 * slam;
      armLR = 0.68;
      armRR = -0.74;
      hP = -0.12 * raise + 0.18 * slam;
      jaw = 0.25 + 0.45 * slam;
      if (gait?.feet?.[1] && !gait.feet[1].stepping) {
        gait.feet[1].wy = raise * 3.4 * TITAN_SCALE;
        gait.feet[1].anklePitch = raise * 0.24;
      }
    } else if (vt < 2.55) {
      // Beat 2: Colossal Upright Broiler Chest-Flare & Vertical Snapping-Beak Sky-Roar!
      if (gait?.feet?.[1] && !gait.feet[1].stepping) {
        gait.feet[1].wy = 0;
        gait.feet[1].anklePitch = 0;
      }
      const u = (vt - 0.92) / 1.63;
      const arch = smoother(clamp(u / 0.26, 0, 1)) * (1 - smoother(clamp((u - 0.78) / 0.22, 0, 1)) * 0.38);
      const vib = Math.sin(vt * 30) * 0.035 * arch;
      py = 0.55 * arch;
      sqY = 1 + 0.075 * arch;
      spPitch = -0.15 * arch;
      trPitch = -0.22 * arch + vib * 0.4;
      n1P = -0.34 * arch;
      n2P = -0.28 * arch;
      hP = -0.44 * arch + vib;
      hY = Math.sin(u * Math.PI * 2) * 0.16 * arch;
      jaw = 0.24 + 0.84 * arch + vib;
      // Flare muscular foreclaws wide & forward so glowing 3-decker cheddar chest & sky-roar dominate the silhouette!
      armLP = lerp(-0.55, -0.36, arch);
      armRP = lerp(-0.55, -0.36, arch);
      armLR = lerp(0.45, 0.86, arch);
      armRR = lerp(-0.45, -0.86, arch);
      foreLP = lerp(-0.76, -0.68, arch);
      foreRP = lerp(-0.76, -0.68, arch);
      claw = lerp(0.35, -0.38, arch);
    } else {
      // Beat 3: Proud Juggernaut Sovereign Loop — rhythmic deep broiler heave & commanding survey across the arena!
      const lt = vt - 2.55;
      const breath = Math.sin(lt * 2.6);
      const scan = Math.sin(lt * 1.35);
      py = 0.22 + breath * 0.22;
      sqY = 1 + breath * 0.035;
      spPitch = -0.07 - breath * 0.04;
      trPitch = -0.11 - breath * 0.06;
      trYaw = scan * 0.16;
      n1P = -0.18 - breath * 0.06;
      n2P = -0.12;
      hP = -0.18 - Math.max(0, breath) * 0.12;
      hY = scan * 0.32;
      jaw = 0.24 + Math.max(0, breath) * 0.34;
      armLP = -0.54 - breath * 0.14;
      armRP = -0.54 - breath * 0.14;
      armLR = 0.68 + Math.max(0, breath) * 0.14;
      armRR = -0.68 - Math.max(0, breath) * 0.14;
      foreLP = -0.82;
      foreRP = -0.82;
      claw = 0.42;
    }

    P.pelvisY = lerp(P.pelvisY, (fighter.rig?.ikSpec?.hipY ?? 8.25) + py, w);
    P.wantSquashY = lerp(P.wantSquashY, sqY, w);
    P.spinePitch = lerp(P.spinePitch, spPitch, w);
    P.torsoPitch = lerp(P.torsoPitch, trPitch, w);
    P.torsoYaw = lerp(P.torsoYaw, trYaw, w);
    P.neck1Pitch = lerp(P.neck1Pitch, n1P, w);
    P.neck2Pitch = lerp(P.neck2Pitch, n2P, w);
    P.headPitch = lerp(P.headPitch, hP, w);
    P.headYaw = lerp(P.headYaw, hY, w);
    P.jawOpen = lerp(P.jawOpen, jaw, w);
    P.armLPitch = lerp(P.armLPitch, armLP, w);
    P.armRPitch = lerp(P.armRPitch, armRP, w);
    P.armLRoll = lerp(P.armLRoll, armLR, w);
    P.armRRoll = lerp(P.armRRoll, armRR, w);
    P.foreLPitch = lerp(P.foreLPitch, foreLP, w);
    P.foreRPitch = lerp(P.foreRPitch, foreRP, w);
    P.clawLCurl = lerp(P.clawLCurl, claw, w);
    P.clawRCurl = lerp(P.clawRCurl, claw, w);
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = lerp(P.tailYaws[i], Math.sin(vt * 4.2 - i * 0.55) * (0.28 + i * 0.08), w);
    }
  } else if (id === 'yogurt_yeti') {
    // === GLACIER PARFAIT: Act I (0..1.36s) 4-Beat Silverback Cryo-Chest-Drum -> Act II (1.36..2.65s) Double-Fist Overhead Kong Howl -> Alpha Loop ===
    let py = 0.15;
    let spPitch = -0.08;
    let trPitch = -0.12;
    let trYaw = 0;
    let trRoll = 0;
    let hP = -0.22;
    let hY = 0;
    let jaw = 0.35;
    let armLP = -1.15;
    let armRP = -1.15;
    let armLR = 0.45;
    let armRR = -0.45;
    let foreLP = -1.18;
    let foreRP = -1.18;
    let claw = 1.05;
    let sqY = 1.02;

    if (vt < 1.36) {
      // 4 thunderous alternating silverback chest-beats (`~2.95 Hz` = 4 beats across 1.36s)!
      fighter._chestDrumEnv = w;
      const drumAngle = (vt / 1.36) * Math.PI * 4;
      const alt = Math.sin(drumAngle);
      const thump = Math.abs(Math.cos(drumAngle));
      py = 0.32 + thump * 0.18;
      sqY = 1.04 - thump * 0.03;
      spPitch = -0.11;
      trPitch = -0.18 + thump * 0.06;
      trYaw = alt * 0.22;
      trRoll = alt * 0.06;
      hP = -0.28;
      hY = -alt * 0.14;
      jaw = 0.58 + thump * 0.26;
      // Alternating arm swings wide out then slams inward onto pectoral muscles!
      const lIn = Math.max(0, alt);
      const rIn = Math.max(0, -alt);
      armLP = -1.18 - (1 - lIn) * 0.32;
      armRP = -1.18 - (1 - rIn) * 0.32;
      armLR = lerp(0.76, -0.26, lIn);
      armRR = lerp(-0.76, 0.26, rIn);
      foreLP = lerp(-0.92, -1.48, lIn);
      foreRP = lerp(-0.92, -1.48, rIn);
    } else if (vt < 2.65) {
      // Explosive Double-Fist Overhead Kong Triumph Raise & Blizzard Sky-Howl!
      fighter._chestDrumEnv = 0;
      const u = (vt - 1.36) / 1.29;
      const raise = smoother(clamp(u / 0.25, 0, 1)) * (1 - smoother(clamp((u - 0.8) / 0.2, 0, 1)) * 0.32);
      const pump = Math.sin(u * Math.PI * 3) * 0.14 * raise;
      py = 0.56 * raise;
      sqY = 1 + 0.08 * raise;
      spPitch = -0.12 * raise;
      trPitch = -0.18 * raise;
      hP = -0.34 * raise;
      jaw = 0.3 + 0.82 * raise;
      armLP = -1.78 * raise + pump;
      armRP = -1.78 * raise - pump;
      armLR = lerp(0.52, 0.94, raise);
      armRR = lerp(-0.52, -0.94, raise);
      foreLP = lerp(-1.05, -0.44, raise);
      foreRP = lerp(-1.05, -0.44, raise);
    } else {
      // Alpha Champion Loop: periodic single-fist sky-pump & proud barrel-chest swagger!
      const lt = vt - 2.65;
      const pump = Math.max(0, Math.sin(lt * 3.1));
      const sway = Math.sin(lt * 1.55);
      fighter._chestDrumEnv = 0;
      py = 0.24 + pump * 0.26;
      spPitch = -0.08;
      trPitch = -0.14 - pump * 0.06;
      trYaw = sway * 0.2;
      hP = -0.2 - pump * 0.16;
      hY = sway * 0.24;
      jaw = 0.26 + pump * 0.48;
      armLP = -0.82 - sway * 0.15;
      armRP = lerp(-1.25, -2.32, pump);
      armLR = 0.54;
      armRR = -0.44;
      foreLP = -1.02;
      foreRP = lerp(-1.12, -0.46, pump);
    }

    P.pelvisY = lerp(P.pelvisY, (fighter.rig?.ikSpec?.hipY ?? 8.65) + py, w);
    P.wantSquashY = lerp(P.wantSquashY, sqY, w);
    P.spinePitch = lerp(P.spinePitch, spPitch, w);
    P.torsoPitch = lerp(P.torsoPitch, trPitch, w);
    P.torsoYaw = lerp(P.torsoYaw, trYaw, w);
    P.torsoRoll = lerp(P.torsoRoll || 0, trRoll, w);
    P.neck1Pitch = lerp(P.neck1Pitch, hP * 0.45, w);
    P.headPitch = lerp(P.headPitch, hP, w);
    P.headYaw = lerp(P.headYaw, hY, w);
    P.browPitch = lerp(P.browPitch, 0.32, w);
    P.jawOpen = lerp(P.jawOpen, jaw, w);
    P.armLPitch = lerp(P.armLPitch, armLP, w);
    P.armRPitch = lerp(P.armRPitch, armRP, w);
    P.armLRoll = lerp(P.armLRoll, armLR, w);
    P.armRRoll = lerp(P.armRRoll, armRR, w);
    P.foreLPitch = lerp(P.foreLPitch, foreLP, w);
    P.foreRPitch = lerp(P.foreRPitch, foreRP, w);
    P.clawLCurl = lerp(P.clawLCurl, claw, w);
    P.clawRCurl = lerp(P.clawRCurl, claw, w);
  } else if (id === 'boba_basilisk') {
    // === TARO HYDRA: Act I (0..1.22s) Serpentine Coil & Pearl-Tail Sweep -> Act II (1.22..2.65s) Tri-Crown Ghidorah Sky-Roar -> Sovereign Loop ===
    let py = 0.18;
    let spPitch = -0.06;
    let trPitch = -0.1;
    let trYaw = 0;
    let n1P = -0.18;
    let n1Y = 0;
    let n2P = -0.16;
    let hP = -0.22;
    let jaw = 0.32;
    let armLP = -0.78;
    let armRP = -0.78;
    let armLR = 0.44;
    let armRR = -0.44;
    let foreLP = -0.86;
    let foreRP = -0.86;
    let claw = 0.55;
    let tailAmp = 0.42;

    if (vt < 1.22) {
      // Beat 1: Deep coiling serpentine gather while outer necks weave around Center Sovereign head!
      const u = vt / 1.22;
      const coil = Math.sin(u * Math.PI);
      py = -0.45 * coil + 0.25 * u;
      spPitch = 0.1 * coil - 0.08 * u;
      trPitch = 0.14 * coil - 0.12 * u;
      trYaw = Math.sin(u * Math.PI * 2) * 0.24;
      n1P = 0.12 * coil - 0.24 * u;
      n1Y = Math.sin(u * Math.PI * 2) * 0.22;
      hP = 0.1 * coil - 0.26 * u;
      jaw = 0.22 + 0.35 * u;
      armLP = -1.12 * coil - 0.45;
      armRP = -1.12 * coil - 0.45;
      armLR = 0.28 + 0.25 * coil;
      armRR = -0.28 - 0.25 * coil;
      tailAmp = 0.54;
    } else if (vt < 2.65) {
      // Beat 2: Majestic 3-Head King-Ghidorah Skyward Crown Fan & Brawler Claws Outstretched!
      const u = (vt - 1.22) / 1.43;
      const crown = smoother(clamp(u / 0.24, 0, 1)) * (1 - smoother(clamp((u - 0.8) / 0.2, 0, 1)) * 0.3);
      const vib = Math.sin(vt * 32) * 0.035 * crown;
      py = 0.64 * crown;
      spPitch = -0.15 * crown;
      trPitch = -0.22 * crown;
      n1P = -0.34 * crown;
      n2P = -0.26 * crown;
      hP = -0.38 * crown + vib;
      jaw = 0.26 + 0.82 * crown + vib;
      armLP = lerp(-0.68, 0.22, crown);
      armRP = lerp(-0.68, 0.22, crown);
      armLR = lerp(0.35, 1.02, crown);
      armRR = lerp(-0.35, -1.02, crown);
      foreLP = lerp(-0.88, -0.38, crown);
      foreRP = lerp(-0.88, -0.38, crown);
      claw = lerp(0.55, -0.42, crown);
      tailAmp = 0.48;
    } else {
      // Beat 3: Regal 3-Head Hydra Sovereign Sway
      const lt = vt - 2.65;
      const wave = Math.sin(lt * 2.2);
      py = 0.26 + Math.abs(wave) * 0.18;
      spPitch = -0.08;
      trPitch = -0.12 - Math.abs(wave) * 0.05;
      trYaw = wave * 0.16;
      n1P = -0.22;
      n1Y = wave * 0.22;
      n2P = -0.14;
      hP = -0.2 - Math.max(0, wave) * 0.12;
      jaw = 0.28 + Math.max(0, wave) * 0.36;
      armLP = -0.72 + wave * 0.14;
      armRP = -0.72 - wave * 0.14;
      armLR = 0.62;
      armRR = -0.62;
      tailAmp = 0.38;
    }

    P.pelvisY = lerp(P.pelvisY, (fighter.rig?.ikSpec?.hipY ?? 8.95) + py, w);
    P.spinePitch = lerp(P.spinePitch, spPitch, w);
    P.torsoPitch = lerp(P.torsoPitch, trPitch, w);
    P.torsoYaw = lerp(P.torsoYaw, trYaw, w);
    P.neck1Pitch = lerp(P.neck1Pitch, n1P, w);
    P.neck1Yaw = lerp(P.neck1Yaw, n1Y, w);
    P.neck2Pitch = lerp(P.neck2Pitch, n2P, w);
    P.headPitch = lerp(P.headPitch, hP, w);
    P.jawOpen = lerp(P.jawOpen, jaw, w);
    P.armLPitch = lerp(P.armLPitch, armLP, w);
    P.armRPitch = lerp(P.armRPitch, armRP, w);
    P.armLRoll = lerp(P.armLRoll, armLR, w);
    P.armRRoll = lerp(P.armRRoll, armRR, w);
    P.foreLPitch = lerp(P.foreLPitch, foreLP, w);
    P.foreRPitch = lerp(P.foreRPitch, foreRP, w);
    P.clawLCurl = lerp(P.clawLCurl, claw, w);
    P.clawRCurl = lerp(P.clawRCurl, claw, w);
    for (let i = 0; i < 5; i++) {
      P.tailYaws[i] = lerp(P.tailYaws[i], Math.sin(vt * 4.6 - i * 0.62) * (tailAmp + i * 0.09), w);
    }
  } else if (id === 'melon_mint_mantis') {
    // === MELON-GROVE REAPER: Act I (0..1.16s) Twin Scythe X-Flourish -> Act II (1.16..2.45s) Full Elytra Wing-Fan & Apex Shriek -> Martial Kata Loop ===
    let py = 0.16;
    let spPitch = -0.04;
    let trPitch = -0.08;
    let trYaw = 0;
    let hP = -0.14;
    let hY = 0;
    let hR = 0;
    let jaw = 0.22;
    let clavLY = -0.18;
    let clavRY = 0.18;
    let armLP = -1.1;
    let armRP = -1.1;
    let armLR = 0.22;
    let armRR = -0.22;
    let foreLP = -1.32;
    let foreRP = -1.32;
    let claw = 0.88;

    if (vt < 1.16) {
      // Beat 1: Crisp Martial Twin-Scythe Slash Flourish (Left diagonal sweep -> Right diagonal sweep -> X-Cross Salute!)
      if (vt < 0.56) {
        const s1 = Math.sin((vt / 0.56) * Math.PI);
        trYaw = 0.34 * s1;
        armLP = lerp(-1.15, -1.85, s1);
        armLR = lerp(0.25, 0.92, s1);
        foreLP = lerp(-1.32, -0.42, s1);
        armRP = -1.05;
        foreRP = -1.42;
      } else {
        const u2 = (vt - 0.56) / 0.6;
        const cross = smoother(clamp(u2 / 0.55, 0, 1));
        trYaw = -0.28 * Math.sin(u2 * Math.PI);
        py = -0.24 * cross;
        clavLY = lerp(-0.18, -0.52, cross);
        clavRY = lerp(0.18, 0.52, cross);
        armLP = lerp(-1.2, -1.64, cross);
        armRP = lerp(-1.2, -1.64, cross);
        armLR = lerp(0.45, -0.78, cross);
        armRR = lerp(-0.45, 0.78, cross);
        foreLP = -1.18;
        foreRP = -1.18;
        hR = 0.22 * cross;
      }
    } else if (vt < 2.45) {
      // Beat 2: Snap Scythes High & Wide + Full Mint-Leaf Dorsal Elytra Wing Display & Skyward Predator Shriek!
      const u = (vt - 1.16) / 1.29;
      const fan = smoother(clamp(u / 0.22, 0, 1)) * (1 - smoother(clamp((u - 0.78) / 0.22, 0, 1)) * 0.35);
      py = 0.62 * fan;
      spPitch = -0.14 * fan;
      trPitch = -0.22 * fan;
      hP = -0.42 * fan;
      jaw = 0.18 + 0.78 * fan;
      clavLY = lerp(-0.52, 0.24, fan);
      clavRY = lerp(0.52, -0.24, fan);
      armLP = lerp(-1.58, -1.96, fan);
      armRP = lerp(-1.58, -1.96, fan);
      armLR = lerp(-0.65, 0.98, fan);
      armRR = lerp(0.65, -0.98, fan);
      foreLP = lerp(-1.18, -0.68, fan);
      foreRP = lerp(-1.18, -0.68, fan);
      claw = lerp(0.88, 0.34, fan);
    } else {
      // Beat 3: Poised Martial-Artist Mantis Kata — respectful duelist bow -> poised folded scythe guard & cryptic head tilt!
      const lt = vt - 2.45;
      const bowEnv = lt < 1.1 ? Math.sin((lt / 1.1) * Math.PI) : 0;
      const kata = Math.sin(lt * 2.1);
      py = 0.12 - bowEnv * 0.35;
      spPitch = 0.16 * bowEnv - 0.04;
      trPitch = 0.24 * bowEnv - 0.06;
      trYaw = kata * 0.14 * (1 - bowEnv);
      hP = 0.28 * bowEnv - 0.1;
      hY = kata * 0.22 * (1 - bowEnv);
      hR = Math.round(Math.sin(lt * 1.4) * 1.25) * 0.16 * (1 - bowEnv);
      jaw = 0.18 + Math.max(0, kata) * 0.16;
      clavLY = lerp(-0.22, -0.48, bowEnv);
      clavRY = lerp(0.22, 0.48, bowEnv);
      armLP = lerp(-1.14 + kata * 0.12, -1.48, bowEnv);
      armRP = lerp(-1.14 - kata * 0.12, -1.48, bowEnv);
      armLR = lerp(0.24, -0.64, bowEnv);
      armRR = lerp(-0.24, 0.64, bowEnv);
      foreLP = -1.36;
      foreRP = -1.36;
    }

    P.pelvisY = lerp(P.pelvisY, (fighter.rig?.ikSpec?.hipY ?? 9.05) + py, w);
    P.spinePitch = lerp(P.spinePitch, spPitch, w);
    P.torsoPitch = lerp(P.torsoPitch, trPitch, w);
    P.torsoYaw = lerp(P.torsoYaw, trYaw, w);
    P.neck1Pitch = lerp(P.neck1Pitch, hP * 0.45, w);
    P.headPitch = lerp(P.headPitch, hP, w);
    P.headYaw = lerp(P.headYaw, hY, w);
    P.headRoll = lerp(P.headRoll || 0, hR, w);
    P.jawOpen = lerp(P.jawOpen, jaw, w);
    P.clavLYaw = lerp(P.clavLYaw, clavLY, w);
    P.clavRYaw = lerp(P.clavRYaw, clavRY, w);
    P.armLPitch = lerp(P.armLPitch, armLP, w);
    P.armRPitch = lerp(P.armRPitch, armRP, w);
    P.armLRoll = lerp(P.armLRoll, armLR, w);
    P.armRRoll = lerp(P.armRRoll, armRR, w);
    P.foreLPitch = lerp(P.foreLPitch, foreLP, w);
    P.foreRPitch = lerp(P.foreRPitch, foreRP, w);
    P.clawLCurl = lerp(P.clawLCurl, claw, w);
    P.clawRCurl = lerp(P.clawRCurl, claw, w);
  }
}

/**
 * Compute Left & Right Hydra Head victory angles for Taro Hydra (`boba_basilisk`).
 * @param {any} fighter
 * @param {number} speed
 * @returns {{ w: number, nL1P: number, nL1Y: number, nL2P: number, nL2Y: number, hLP: number, hLY: number, hLR: number, jawL: number, browL: number, nR1P: number, nR1Y: number, nR2P: number, nR2Y: number, hRP: number, hRY: number, hRR: number, jawR: number, browR: number } | null}
 */
export function getBasiliskVictoryHeads(fighter, speed) {
  const w = getVictoryPoseBlend(fighter, speed);
  if (w <= 0.001) return null;
  const vt = fighter.victoryTime || 0;

  if (vt < 1.22) {
    // Beat 1: Left & Right serpentine dragon heads weave inward & cross playfully over the Center head!
    const u = vt / 1.22;
    const weave = Math.sin(u * Math.PI * 2);
    return {
      w,
      nL1P: 0.14 - u * 0.24,
      nL1Y: 0.36 - weave * 0.34,
      nL2P: 0.08 - u * 0.18,
      nL2Y: 0.1 - weave * 0.24,
      hLP: -0.14 * u,
      hLY: -0.16,
      hLR: weave * 0.22,
      jawL: 0.32 + u * 0.28,
      browL: 0.34,
      nR1P: 0.14 - u * 0.24,
      nR1Y: -0.36 - weave * 0.34,
      nR2P: 0.08 - u * 0.18,
      nR2Y: -0.1 - weave * 0.24,
      hRP: -0.14 * u,
      hRY: 0.16,
      hRR: weave * 0.22,
      jawR: 0.32 + u * 0.28,
      browR: 0.34,
    };
  }
  if (vt < 2.65) {
    // Beat 2: Wide 3-Point King-Ghidorah Crown Flare & Simultaneous Triple Sky-Roar!
    const u = (vt - 1.22) / 1.43;
    const crown = smoother(clamp(u / 0.24, 0, 1)) * (1 - smoother(clamp((u - 0.8) / 0.2, 0, 1)) * 0.3);
    const vib = Math.sin(vt * 34) * 0.04 * crown;
    return {
      w,
      nL1P: -0.32 * crown,
      nL1Y: 0.68 * crown + 0.25 * (1 - crown),
      nL2P: -0.24 * crown,
      nL2Y: 0.24 * crown,
      hLP: -0.36 * crown + vib,
      hLY: -0.12,
      hLR: -0.18 * crown,
      jawL: 0.28 + 0.78 * crown + vib,
      browL: 0.44,
      nR1P: -0.32 * crown,
      nR1Y: -0.68 * crown - 0.25 * (1 - crown),
      nR2P: -0.24 * crown,
      nR2Y: -0.24 * crown,
      hRP: -0.36 * crown - vib,
      hRY: 0.12,
      hRR: 0.18 * crown,
      jawR: 0.28 + 0.78 * crown - vib,
      browR: 0.44,
    };
  }
  // Beat 3: Synchronized 3-Head Regal Sway & Joyful Sibling Nods!
  const lt = vt - 2.65;
  const wave = Math.sin(lt * 2.2);
  const nod = Math.sin(lt * 4.4);
  return {
    w,
    nL1P: -0.18 + nod * 0.08,
    nL1Y: 0.56 + wave * 0.14,
    nL2P: -0.12,
    nL2Y: 0.16 + wave * 0.1,
    hLP: -0.16 + nod * 0.1,
    hLY: -0.14,
    hLR: -0.12 + wave * 0.14,
    jawL: 0.3 + Math.max(0, nod) * 0.34,
    browL: 0.3,
    nR1P: -0.18 - nod * 0.08,
    nR1Y: -0.56 + wave * 0.14,
    nR2P: -0.12,
    nR2Y: -0.16 + wave * 0.1,
    hRP: -0.16 - nod * 0.1,
    hRY: 0.14,
    hRR: 0.12 + wave * 0.14,
    jawR: 0.3 + Math.max(0, -nod) * 0.34,
    browR: 0.3,
  };
}

/**
 * Compute Mint-Leaf Dorsal Elytra Wing Display override during Melon-Grove Reaper's victory animation.
 * @param {any} fighter
 * @param {number} speed
 * @returns {{ w: number, flare: number, liftPitch: number, buzz: number } | null}
 */
export function getMantisVictoryWings(fighter, speed) {
  const w = getVictoryPoseBlend(fighter, speed);
  if (w <= 0.001) return null;
  const vt = fighter.victoryTime || 0;
  if (vt < 1.16) {
    const pulse = Math.sin((vt / 1.16) * Math.PI);
    return { w, flare: 0.38 + pulse * 0.28, liftPitch: 0.24 + pulse * 0.18, buzz: Math.sin(vt * 28) * 0.16 };
  }
  if (vt < 2.45) {
    const u = (vt - 1.16) / 1.29;
    const fan = smoother(clamp(u / 0.22, 0, 1)) * (1 - smoother(clamp((u - 0.8) / 0.2, 0, 1)) * 0.32);
    return { w, flare: 0.32 + fan * 0.78, liftPitch: 0.2 + fan * 0.48, buzz: Math.sin(vt * 46) * 0.34 * fan };
  }
  const lt = vt - 2.45;
  const shimmer = 0.5 + 0.5 * Math.sin(lt * 2.4);
  return { w, flare: 0.34 + shimmer * 0.28, liftPitch: 0.22 + shimmer * 0.16, buzz: Math.sin(lt * 18) * 0.12 };
}

/**
 * Step timed Victory VFX, seismic stomp rings, culinary fountains, hero facing, and triumph roars!
 * @param {any} fighter
 * @param {any} game
 * @param {number} dt
 */
export function stepFighterVictoryChoreography(fighter, game, dt) {
  if (!fighter?.isAlive || !fighter.victoryActive) return;
  const prevT = fighter.victoryTime || 0;
  fighter.victoryTime = prevT + dt;
  const vt = fighter.victoryTime;

  // Smoothly turn toward a flattering front-3/4 isometric camera hero angle during the opening 1.2s!
  const speed = Math.hypot(fighter.vx || 0, fighter.vz || 0);
  if (vt < 1.25 && speed < 1.4 && fighter.phase === 'idle' && typeof fighter._victoryHeroYaw === 'number') {
    const diff = angleDiff(fighter.yaw, fighter._victoryHeroYaw);
    const step = clamp(diff * 6.5, -3.6, 3.6) * dt;
    fighter.yaw = Math.abs(step) >= Math.abs(diff) ? fighter._victoryHeroYaw : wrapAngle(fighter.yaw + step);
  }

  // Keep core boil & sandwich broiler deck-seams glowing triumphantly!
  fighter.boil = Math.max(fighter.boil || 0, 100);

  const pal = VICTORY_PALETTES[fighter.spec.id] || VICTORY_PALETTES.sandwich_tortoise;
  const S = TITAN_SCALE;
  const fx = game?.fx;
  const audio = game?.audio;
  const cam = game?.soulsCam;
  const crossed = (/** @type {number} */ mark) => prevT < mark && vt >= mark;

  if (fighter.spec.id === 'sandwich_tortoise') {
    if (crossed(0.56)) {
      const rx = fighter.x + Math.cos(fighter.yaw) * (2.2 * S);
      const rz = fighter.z - Math.sin(fighter.yaw) * (2.2 * S);
      fx?.ring?.(rx, rz, 2.2, 19.5, pal.ring, 0.52);
      fx?.dustPlume?.(rx, rz, 10, 11.5);
      fx?.spawnScar?.(rx, rz, fighter.yaw, 4.2, 'crater');
      cam?.addShake?.(0.95);
      cam?.addKick?.(0, 0, -0.65, 1.8);
      audio?.playFootstep?.(1.65);
    }
    if (crossed(1.12)) {
      audio?.playRoar?.('sandwich_tortoise', 1.12);
      fx?.ring?.(fighter.x, fighter.z, 2.4, 24.0, pal.ring, 0.58);
      fx?.burst?.(fighter.x, 15.5 * S, fighter.z, {
        count: 28,
        colors: pal.sparks,
        speed: 24,
        size: 0.85,
        life: 0.95,
        upBias: 1.15,
      });
    }
  } else if (fighter.spec.id === 'yogurt_yeti') {
    for (const beatT of [0.3, 0.62, 0.94, 1.22]) {
      if (crossed(beatT)) {
        const cx = fighter.x + Math.sin(fighter.yaw) * (2.4 * S);
        const cz = fighter.z + Math.cos(fighter.yaw) * (2.4 * S);
        fx?.burst?.(cx, 12.6 * S, cz, {
          count: 10,
          colors: pal.sparks,
          speed: 16,
          size: 0.62,
          life: 0.55,
          upBias: 0.5,
        });
        cam?.addShake?.(0.38);
        audio?.playImpact?.(0.68, 'hit');
      }
    }
    if (crossed(1.48)) {
      audio?.playRoar?.('yogurt_yeti', 1.15);
      fx?.ring?.(fighter.x, fighter.z, 2.5, 25.0, pal.ring, 0.6);
      fx?.burst?.(fighter.x, 17.0 * S, fighter.z, {
        count: 30,
        colors: pal.sparks,
        speed: 25,
        size: 0.9,
        life: 1.0,
        upBias: 1.2,
      });
    }
  } else if (fighter.spec.id === 'boba_basilisk') {
    if (crossed(0.48)) {
      fx?.ring?.(fighter.x, fighter.z, 1.8, 16.5, pal.ring, 0.45);
    }
    if (crossed(1.32)) {
      audio?.playRoar?.('boba_basilisk', 1.15);
      fx?.ring?.(fighter.x, fighter.z, 2.6, 25.5, pal.ring, 0.62);
      for (const lat of [-3.2, 0, 3.2]) {
        const hx = fighter.x + Math.cos(fighter.yaw) * lat * S;
        const hz = fighter.z - Math.sin(fighter.yaw) * lat * S;
        fx?.burst?.(hx, 16.5 * S, hz, {
          count: 14,
          colors: pal.sparks,
          speed: 22,
          size: 0.82,
          life: 0.95,
          upBias: 1.25,
        });
      }
      cam?.addShake?.(0.75);
    }
  } else if (fighter.spec.id === 'melon_mint_mantis') {
    if (crossed(0.32)) {
      fx?.slashArc?.(fighter.x, 11.5 * S, fighter.z, fighter.yaw + 0.35, 13.5, 0x88ffa4, false);
      audio?.playImpact?.(0.62, 'hit');
    }
    if (crossed(0.76)) {
      fx?.slashArc?.(fighter.x, 11.8 * S, fighter.z, fighter.yaw - 0.35, 13.5, 0xecff88, true);
      audio?.playImpact?.(0.66, 'hit');
    }
    if (crossed(1.26)) {
      audio?.playRoar?.('melon_mint_mantis', 1.08);
      fx?.ring?.(fighter.x, fighter.z, 2.2, 23.5, pal.ring, 0.56);
      fx?.burst?.(fighter.x, 14.5 * S, fighter.z, {
        count: 26,
        colors: pal.sparks,
        speed: 22,
        size: 0.76,
        life: 0.92,
        upBias: 1.05,
      });
    }
  }

  // Periodic subtle celebratory culinary embers during the ongoing Champion Loop (`vt > 2.6s`)
  if (vt > 2.6 && Math.floor(vt * 1.4) > Math.floor(prevT * 1.4) && speed < 2.0) {
    fx?.burst?.(fighter.x, 13.5 * S, fighter.z, {
      count: 6,
      colors: pal.sparks,
      speed: 11,
      size: 0.52,
      life: 0.65,
      upBias: 1.15,
    });
  }
}

/**
 * Apply joyful celebratory victory hops, spins & mini-salutes to a victorious Titan's Companion Minion!
 * @param {any} m
 * @param {number} vt
 * @returns {{ leapY: number, pitchX: number, yawY: number, rollZ: number, jawOpen: number, squashY: number }}
 */
export function computeMinionVictoryPose(m, vt) {
  const kind = m.rig?.kind || '';
  const hopCycle = (vt * 2.35 + (m.index || 0) * 0.3) % 1.0;
  const air = hopCycle < 0.58 ? Math.sin((hopCycle / 0.58) * Math.PI) : 0;
  const landSquash = hopCycle >= 0.58 && hopCycle < 0.78 ? Math.sin(((hopCycle - 0.58) / 0.2) * Math.PI) : 0;

  let leapY = air * (kind === 'quad_tortoise' ? 1.15 : 2.05);
  let pitchX = -0.22 * air + 0.14 * landSquash;
  let yawY = 0;
  let rollZ = Math.sin(vt * 4.7) * 0.08;
  let jawOpen = 0.25 + air * 0.52;
  let squashY = 1 + air * 0.1 - landSquash * 0.12;

  if (kind === 'brawler_yeti') {
    // Excited Parfait Yeti cub does a celebratory 360° mid-air joy-spin every second hop!
    const spinHop = Math.floor(vt * 2.35) % 2 === 1 && hopCycle < 0.58;
    if (spinHop) yawY = smooth(hopCycle / 0.58) * Math.PI * 2;
  } else if (kind === 'quad_drake' || kind === 'serpent_basilisk') {
    // Tapioca Basilisk hatchling rears tall & weaves a happy figure-eight cobra dance!
    leapY = air * 1.35;
    yawY = Math.sin(vt * 5.4) * 0.38;
    pitchX = -0.28 - air * 0.18;
  } else if (kind === 'strider_mantis') {
    // Mint-Sprout Mantis nymph performs crisp synchronized mini-bows & fluttering hops!
    pitchX = air > 0.05 ? -0.26 * air : 0.22 * Math.sin(vt * 3.8);
  }

  return { leapY, pitchX, yawY, rollZ, jawOpen, squashY };
}

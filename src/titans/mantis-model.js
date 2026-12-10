// @ts-check
/** Isometric-Optimized 100% Organic & Culinary 3D Rig for Titan 04: Melon Mint Mantis ("Melon-Grove Reaper"). */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import {
  evalTorsoMuscles,
  pushAnatomicalFoot,
  pushCurvedHorn,
  pushOrganicScute,
} from '../gfx/anatomy.js';
import {
  buildArticulatedClawHand,
  buildMantisScytheMeshes,
  pushBotanicalLeaf,
} from '../gfx/anatomy-parts.js';
import { pushInsectExoskeletonLimb, pushVascularVein } from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp, lerp } from '../core/util.js';

const PAL = {
  rindDeep: 0x1e5c2e,
  rindMid: 0x368c42,
  rindNet: 0x6ab54a,
  limeBright: 0x7ee058,
  limeLight: 0xb6f274,
  melonFlesh: 0xe6f898,
  melonCore: 0xf7ffd0,
  mintDeep: 0x157347,
  mintMid: 0x26b368,
  mintBright: 0x56eb8e,
  mintDew: 0xa4ffdf,
  seedGold: 0xf2b632,
  seedCream: 0xfff3ba,
  eyeJade: 0x34f5b2,
  eyeDeep: 0x0d3b2e,
  claw: 0xf4ffd4,
  boilCore: 0x8cff9e,
  acidSap: 0x52ff7e,
};

import { TITAN_SCALE } from './defeat.js';

export function buildMelonMintMantisRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x58ff8a, charFlag: 0.66 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();
  root.scale.setScalar(TITAN_SCALE);

  const footShadowL = createFootShadowMesh();
  const footShadowR = createFootShadowMesh();
  root.add(footShadowL, footShadowR);

  /** @type {Array<{node:THREE.Object3D, restX:number, restY:number, restZ:number, stiffness:number, damping:number, linGain:number, angGain:number}>} */
  const springs = [];
  /** @param {THREE.Object3D} node @param {number} stiffness @param {number} damping @param {number} linGain @param {number} angGain */
  const regSpring = (node, stiffness, damping, linGain, angGain) => {
    springs.push({
      node,
      restX: node.rotation.x,
      restY: node.rotation.y,
      restZ: node.rotation.z,
      stiffness,
      damping,
      linGain,
      angGain,
    });
  };

  /** @param {Builder} b @param {Parameters<typeof pushBotanicalLeaf>[2]} o */
  const addMintLeaf = (b, o) => pushBotanicalLeaf(b, PAL, o);

  /**
   * Sculpt a glossy 3D golden Honeydew Seed droplet.
   * @param {Builder} b @param {number} x @param {number} y @param {number} z @param {number} r @param {number} [ry=0]
   */
  const addMelonSeed = (b, x, y, z, r, ry = 0) => {
    b.cone('seedGold', r * 0.78, r * 2.1, 6, x, y, z, Math.PI * 0.5, ry, 0);
    b.ball('seedCream', r * 0.56, 0, x, y + r * 0.08, z - r * 0.22, 0.8, 0.55, 1.2);
  };

  // 1. LOFTED HONEYDEW-CHITIN METATHORAX PELVIS (Tall, ultra-wide insectoid strider stance!)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 7.42, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      13,
      20,
      (u, ang, ca, sa) => {
        const y = -1.42 + u * 3.02;
        const swell = Math.sin(u * Math.PI);
        const plate = 0.09 * Math.cos(ang * 6) * swell;
        const rx = 2.74 + swell * 0.38 + plate;
        const rz = 2.32 + swell * 0.36 + plate;
        const isBelly = sa > 0.42;
        const col = isBelly
          ? lerpHex(PAL.limeLight, PAL.melonFlesh, clamp(sa, 0, 1))
          : lerpHex(PAL.rindDeep, PAL.limeBright, clamp(u * 0.65 + 0.22, 0, 1));
        return { x: ca * rx, y, z: sa * rz, color: col };
      },
      { tile: 15, matClass: 4 }
    );
    b.sym((s) => {
      addMintLeaf(b, { x: s * 2.48, y: 0.65, z: -0.65, len: 2.1, wid: 0.95, rx: -0.65, ry: s * 0.55, rz: -s * 0.72 });
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. LONG WIDE-STANCED CARINATED MANTIS STRIDER HIND LEGS (`L1 = 3.86`, `L2 = 3.52`, `footH = 0.88`)
  const L1 = 3.86;
  const L2 = 3.52;
  const footH = 0.88;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.42, -0.34, 0.06);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.24, ry: 1.2, rz: 1.24, topHex: PAL.limeBright, botHex: PAL.rindDeep, kind: 'hip', tile: 15, matClass: 4 });
      // Carinated, hexagonal-plated Praying-Mantis Exoskeleton Strider Femur (distinct from mammalian muscle thighs!)
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.1, 0],
          [side * 0.24, -L1 * 0.48, 0.14],
          [side * 0.06, -L1 - 0.12, 0.05],
        ],
        r0: 1.18,
        r1: 0.96,
        side,
        sx: 0.76,
        sy: 1.22,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.limeBright,
        membraneHex: PAL.melonCore,
        spineTipHex: PAL.claw,
        spines: 3,
      });
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.06, ry: 1.02, rz: 1.1, topHex: PAL.limeLight, botHex: PAL.rindMid, kind: 'knee', tile: 15, matClass: 4 });
      // Slender, razor-keeled Insectoid Tibia with dual tibial spurs!
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.05, 0],
          [0, -L2 * 0.52, -0.05],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 0.98,
        r1: 0.88,
        side,
        sx: 0.72,
        sy: 1.18,
        rindDeepHex: PAL.rindMid,
        rindBrightHex: PAL.limeLight,
        membraneHex: PAL.melonCore,
        spineTipHex: PAL.claw,
        spines: 2,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.16, -0.48, 0.78],
          [side * 0.18, -0.16, 1.28],
          [side * 0.2, 0.22, 1.68],
        ],
        r0: 0.3,
        baseHex: PAL.limeBright,
        tipHex: PAL.melonCore,
      });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.32, ry: 0.82, rz: 1.36, topHex: PAL.limeBright, botHex: PAL.rindDeep, ruffAmp: 0.05, tile: 2, matClass: 1 });
      pushAnatomicalFoot(b, {
        footH,
        width: 2.7,
        length: 3.38,
        toes: 3,
        skinTopHex: PAL.rindMid,
        skinPadHex: PAL.limeLight,
        clawBaseHex: PAL.limeBright,
        clawTipHex: PAL.claw,
      });
      ankle.add(buildChar(b, false));
    }
    return { hip, knee, ankle };
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // 3. 5-LINK SLICED HONEYDEW-MELON WEDGE ABDOMEN ("MELON-GROVE GASTER", `tail1..tail5`)
  /** @type {THREE.Group[]} */
  const tails = [];
  const tailLens = [2.15, 2.1, 1.95, 1.75, 1.65];
  const tailWidths = [2.25, 2.68, 2.48, 1.92, 1.24];
  const tailHeights = [1.82, 2.18, 2.04, 1.62, 1.04];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, 0.05, -2.05);
      seg.rotation.x = 0.14;
      pelvis.add(seg);
    } else {
      seg.position.set(0, 0.12, -tailLens[i - 1]);
      seg.rotation.x = i === 1 ? 0.06 : -0.05;
      tails[i - 1].add(seg);
    }
    const len = tailLens[i];
    const w0 = tailWidths[i];
    const w1 = tailWidths[Math.min(4, i + 1)] * (i === 4 ? 0.42 : 0.98);
    const h0 = tailHeights[i];
    const h1 = tailHeights[Math.min(4, i + 1)] * (i === 4 ? 0.42 : 0.98);

    const b = new Builder(PAL);
    addJointBulb(b, { rx: w0 * 0.88, ry: h0 * 0.84, rz: 1.35, topHex: PAL.melonFlesh, botHex: PAL.rindMid, ruffAmp: 0.04, tile: 15, matClass: 4 });

    // Boat-wedged sliced honeydew melon gaster segment: netted green rind below, juicy honeydew flesh cross-section above!
    pushLoftedOrganism(
      b,
      10,
      18,
      (u, _ang, ca, sa) => {
        const z = 0.12 - u * (len + 0.22);
        const rx = lerp(w0, w1, u);
        const ry = lerp(h0, h1, u);
        // Flatten upper flesh table slightly like a freshly carved melon wedge!
        const yFlat = sa > 0.25 ? lerp(sa, 0.58, 0.42) * ry : sa * ry;
        let col = PAL.rindMid;
        let flex = 0;
        if (sa > 0.34) {
          const coreMix = clamp(1 - Math.abs(ca) * 1.15, 0, 1);
          col = lerpHex(PAL.melonFlesh, PAL.melonCore, coreMix);
          flex = 2.42 + coreMix * 0.44;
        } else if (sa > 0.08) {
          col = PAL.limeBright;
          flex = 2.25;
        } else {
          col = lerpHex(PAL.rindDeep, PAL.rindNet, clamp((sa + 1) * 0.55, 0, 1));
        }
        return { x: ca * rx, y: yFlat, z, color: col, flex };
      },
      { tile: 15, matClass: 4 }
    );

    // Pulsating Dorsal Honeydew-Nectar Heart Vessel (`dorsalHeartTube`) + Glossy 3D Golden Seeds!
    if (i <= 3) {
      pushVascularVein(b, {
        pts: [
          [0, h0 * 0.58, -0.12],
          [0, lerp(h0, h1, 0.5) * 0.6, -len * 0.52],
          [0, h1 * 0.56, -len - 0.05],
        ],
        r0: 0.24 - i * 0.025,
        r1: 0.21 - i * 0.025,
        baseHex: PAL.mintBright,
        pulseHex: PAL.acidSap,
        glow: 1.25,
      });
    }
    if (i >= 1 && i <= 3) {
      b.sym((s) => {
        addMelonSeed(b, s * w0 * 0.34, h0 * 0.62, -len * 0.34, 0.24, s * 0.45);
        addMelonSeed(b, s * w0 * 0.42, h0 * 0.6, -len * 0.72, 0.22, s * 0.55);
      });
    }
    addMintLeaf(b, {
      x: 0,
      y: h0 * 0.58,
      z: -len * 0.45,
      len: 2.35 - i * 0.22,
      wid: 1.05 - i * 0.08,
      rx: -1.12,
      dew: i === 1,
    });
    if (i === 4) {
      // Razor Mint-Leaf Stinger Tail Fan
      b.sym((s) => {
        addMintLeaf(b, { x: s * 0.55, y: 0.35, z: -len - 0.1, len: 2.25, wid: 0.88, rx: -1.32, ry: -s * 0.36 });
      });
    }
    seg.add(buildChar(b, i < 2));
    tails.push(seg);
  }

  // Articulated Quivering Golden Honeydew Seed-Ovule Cluster (`seedOvules`) inside the open nectar gaster cleft!
  const seedOvules = new THREE.Group();
  seedOvules.position.set(0, 1.38, -1.05);
  {
    const ob = new Builder(PAL);
    ob.flex(2.88);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      const side = sIdx % 2 === 0 ? 1 : -1;
      const row = Math.floor(sIdx / 2);
      addMelonSeed(ob, side * (0.42 + row * 0.14), 0.12 - row * 0.04, -row * 0.48, 0.28, side * 0.48);
    }
    ob.flex(0);
    seedOvules.add(buildChar(ob, false));
    tails[1].add(seedOvules);
  }

  // 4. CONSTRICTED INSECTOID WASP-WAIST PETIOLE (`lowerSpine`) & DIAMOND-PRONOTUM PRAYING-MANTIS PROTHORAX (`torso`)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.18, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      12,
      20,
      (u, ang, ca, sa) => {
        const y = -0.55 + u * 2.52;
        // Authentic constricted insect wasp-waist petiole!
        const waistPinch = Math.sin(u * Math.PI) * 0.85;
        const segRib = 0.08 * Math.sin(u * Math.PI * 7) + 0.05 * Math.cos(ang * 6);
        const isMembrane = Math.abs(Math.sin(u * Math.PI * 7)) < 0.2;
        const isBelly = sa > 0.38;
        return {
          x: ca * (2.52 - waistPinch + u * 0.24 + segRib),
          y,
          z: sa * (2.12 - waistPinch * 0.65 + u * 0.2 + segRib),
          color: isMembrane ? PAL.melonCore : isBelly ? PAL.melonFlesh : lerpHex(PAL.rindMid, PAL.limeBright, clamp(u * 0.72 + 0.2, 0, 1)),
          flex: isMembrane ? 2.75 : 1.3,
        };
      },
      { tile: 15, matClass: 4 }
    );
    lowerSpine.add(buildChar(b, false));
  }

  /** @type {THREE.Object3D[]} */
  const deckGlows = [];

  const torso = new THREE.Group();
  torso.position.set(0, 1.58, 0);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      26,
      30,
      (u, ang, ca, sa) => {
        const y = -0.48 + u * 7.12;
        // Slender praying-mantis prothorax stalk flaring sharply into a diamond emerald-rind pronotum shield at u ≈ 0.72!
        const stalkNarrow = 2.28 + u * 0.38;
        const diamondPronotum = Math.exp(-Math.pow((u - 0.72) / 0.19, 2)) * 2.08;
        const lateralCarina = Math.pow(Math.abs(ca), 2.2) * 0.34 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI);
        const keel = sa > 0.32 ? Math.pow(sa - 0.32, 1.25) * 0.88 * Math.sin(clamp(u, 0.06, 0.95) * Math.PI) : 0;
        const sternite = sa > 0.36 ? 0.14 * Math.sin(u * Math.PI * 9) : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 0.92, abAmp: 0.88, serratusAmp: 1.32, latAmp: 1.05 });

        const rx = stalkNarrow + diamondPronotum + lateralCarina + mus.dr * 0.52;
        const rz = 2.18 + diamondPronotum * 0.42 + keel + sternite + mus.dr * 0.58;
        let color = lerpHex(PAL.rindDeep, PAL.limeBright, clamp(u * 0.58 + (sa < 0 ? 0.18 : 0.28), 0, 1));
        let flex = mus.flex;
        if (Math.abs(ca) > 0.88) {
          // Sharp emerald-mint lateral pronotum shield margin!
          color = PAL.mintBright;
        } else if (sa > 0.38) {
          const pleuronMembrane = Math.abs(Math.sin(u * Math.PI * 9)) < 0.17;
          color = pleuronMembrane
            ? PAL.melonCore
            : lerpHex(PAL.limeLight, PAL.melonCore, clamp((sa - 0.38) * 1.65 - mus.groove * 0.8, 0, 1));
          if (pleuronMembrane) flex = 2.74;
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.rindDeep, clamp(mus.groove * 1.8, 0, 0.72));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.46, color, flex };
      },
      { tile: 15, matClass: 4 }
    );

    // Chitinous Netted-Honeydew Prothorax Sternite Crest & Jade Pectoral Core (NO jewelry torus collar ring!)
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.48,
        y: 5.28,
        z: 2.82,
        w: 1.65,
        h: 0.88,
        d: 0.82,
        ry: -s * 0.38,
        rz: -s * 0.26,
        keel: 0.38,
        baseHex: PAL.rindDeep,
        ridgeHex: PAL.limeBright,
      });
    });
    b.ball('rindDeep', 0.86, 1, 0, 4.78, 3.45);
    b.gball('eyeJade', 1.65, 0.64, 1, 0, 4.78, 3.68, 0.92, 1.18, 0.72);
    torso.add(buildChar(b, true));

    // Spring-Mounted Layered Mint-Leaf Shoulder Epaulettes (canon Tier-4 shoulder foliage!)
    for (const side of /** @type {const} */ ([1, -1])) {
      const ep = new THREE.Group();
      ep.position.set(side * 3.85, 5.55, 0.85);
      const eb = new Builder(PAL);
      addMintLeaf(eb, { x: 0, y: 0.1, z: 0.15, len: 3.35, wid: 1.48, rx: 0.35, ry: side * 0.38, rz: -side * 1.18, dew: true });
      addMintLeaf(eb, { x: -side * 0.25, y: 0.35, z: -0.55, len: 2.85, wid: 1.28, rx: -0.38, ry: side * 0.52, rz: -side * 0.92 });
      ep.add(buildChar(eb, false));
      torso.add(ep);
      regSpring(ep, 74, 6.4, 0.04, 0.34);
    }

    // 3 Sequential Citrus-Mint Overboil Core Seams (`deckGlows`)
    for (let i = 0; i < 3; i++) {
      const gb = new Builder(PAL);
      gb.gball('boilCore', 1.88, 0.72, 1, 0, 2.15 + i * 1.68, 3.22 + i * 0.14, 1.75, 0.4, 0.44);
      const gm = buildChar(gb, false);
      gm.visible = false;
      torso.add(gm);
      deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
    }
  }

  // 5. BREAKABLE ZONE 2 (`wings`): ISOMETRIC-HERO MINT-LEAF DORSAL ELYTRA WINGS (`wingL` & `wingR` flutter pivots)
  const wingsPivot = new THREE.Group();
  wingsPivot.position.set(0, 4.45, -1.95);
  torso.add(wingsPivot);

  const wingsIntact = new THREE.Group();
  const wingL = new THREE.Group();
  const wingR = new THREE.Group();
  const hindwingL = new THREE.Group();
  const hindwingR = new THREE.Group();
  {
    // Direct mesh dorsal mint-calyx saddle overlapping `torso` (`0.000u` attachment gap!)
    const sb = new Builder(PAL);
    addJointBulb(sb, { x: 0, y: 0.15, z: 0.45, rx: 2.35, ry: 1.45, rz: 1.85, topHex: PAL.mintBright, botHex: PAL.rindDeep, ruffAmp: 0.07, tile: 5, matClass: 5 });
    addMintLeaf(sb, { x: 0, y: 0.65, z: -0.25, len: 4.2, wid: 1.65, rx: -0.88, dew: true });
    wingsIntact.add(buildChar(sb, true));

    wingL.position.set(1.45, 0.45, -0.15);
    wingR.position.set(-1.45, 0.45, -0.15);
    wingsIntact.add(wingL, wingR);

    for (const [side, wGrp, hGrp] of /** @type {const} */ ([
      [1, wingL, hindwingL],
      [-1, wingR, hindwingR],
    ])) {
      const wb = new Builder(PAL);
      addMintLeaf(wb, {
        x: 0,
        y: 0,
        z: 0,
        len: 7.45,
        wid: 2.45,
        thick: 0.3,
        serrate: 0.16,
        rx: -0.96,
        ry: side * 0.34,
        rz: -side * 0.42,
        dew: true,
      });
      wGrp.add(buildChar(wb, true));

      // Separate High-Frequency Buzzing Translucent Dew-Jade Inner Hindwing Organ!
      hGrp.position.set(side * 0.45, -0.45, -0.35);
      const hb = new Builder(PAL);
      addMintLeaf(hb, {
        x: 0,
        y: 0,
        z: 0,
        len: 5.85,
        wid: 1.85,
        thick: 0.16,
        serrate: 0.1,
        rx: -1.16,
        ry: side * 0.52,
        rz: -side * 0.68,
        flutter: 0.55,
      });
      hGrp.add(buildChar(hb, false));
      wGrp.add(hGrp);
    }
  }
  wingsPivot.add(wingsIntact);

  const wingsDamaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    db.sym((s) =>
      pushVascularVein(db, {
        pts: [[s * 1.65, 1.35, -1.45], [s * 2.18, 0.15, -2.65], [s * 2.52, -1.05, -3.65]],
        r0: 0.22,
        r1: 0.12,
        baseHex: PAL.mintBright,
        pulseHex: PAL.acidSap,
        glow: 1.85,
      })
    );
    wingsDamaged.add(buildChar(db, false));
  }
  wingsDamaged.visible = false;
  wingsPivot.add(wingsDamaged);

  const wingsBroken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    addJointBulb(bb, { x: 0, y: 0.15, z: 0.45, rx: 2.25, ry: 1.32, rz: 1.75, topHex: PAL.mintMid, botHex: PAL.rindDeep, tile: 5, matClass: 5 });
    bb.sym((s) => {
      pushCurvedHorn(bb, {
        pts: [[s * 1.25, 0.45, -0.35], [s * 1.75, 0.25, -1.15], [s * 2.15, -0.05, -1.95]],
        r0: 0.56,
        r1: 0.12,
        baseHex: PAL.mintDeep,
        tipHex: PAL.limeBright,
      });
      bb.gball('acidSap', 1.6, 0.44, 1, s * 1.85, 0.1, -1.65);
    });
    wingsBroken.add(buildChar(bb, false));
  }
  wingsBroken.visible = false;
  wingsPivot.add(wingsBroken);

  // 6. AUTHENTIC CARINATED CHITIN RAPTORIAL FORELEGS (Coxa + Spiny Raptorial Femur + Jackknife Honeydew Scythe — ZERO mammalian shoulder balls!)
  const shoulderSocketL = measureSurfaceSocket(torso, [0, 5.1, 0.65], [1, 0.08, 0.1], 0.72, 0.95);
  /** @type {THREE.Group[]} */
  const scytheIntactList = [];
  /** @type {THREE.Group[]} */
  const scytheDamagedList = [];
  /** @type {THREE.Group[]} */
  const scytheBrokenList = [];

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(3.52, Math.abs(shoulderSocketL[0])), 5.18, 0.88);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.12, ry: 1.08, rz: 1.12, topHex: PAL.limeBright, botHex: PAL.rindDeep, kind: 'shoulder', tile: 15, matClass: 4 });
      // Elongated Hexagonal Chitin Mantis Raptorial Coxa!
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.08, 0],
          [side * 0.36, -1.86, 0.18],
          [side * 0.44, -3.74, 0.24],
        ],
        r0: 1.14,
        r1: 0.98,
        side,
        sx: 0.72,
        sy: 1.28,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.limeBright,
        membraneHex: PAL.melonCore,
        spineTipHex: PAL.claw,
        spines: 3,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.92, -1.42, -0.1],
          [side * 1.38, -1.68, -0.32],
          [side * 1.74, -2.02, -0.58],
        ],
        r0: 0.32,
        baseHex: PAL.mintMid,
        tipHex: PAL.mintBright,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.44, -3.72, 0.24);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.02, ry: 0.98, rz: 1.06, topHex: PAL.limeLight, botHex: PAL.rindDeep, kind: 'elbow', tile: 15, matClass: 4 });
      // Flattened Blade-Keeled Mantis Raptorial Femur with femoral brush & catch-spines!
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.05, 0],
          [side * 0.08, -1.75, 0.28],
          [0, -3.48, 0.46],
        ],
        r0: 1.16,
        r1: 1.02,
        side,
        sx: 0.68,
        sy: 1.32,
        rindDeepHex: PAL.rindMid,
        rindBrightHex: PAL.limeLight,
        membraneHex: PAL.melonCore,
        spineTipHex: PAL.claw,
        spines: 4,
      });
      forearm.add(buildChar(b, false));

      const { scIn, scDm, scBr } = buildMantisScytheMeshes(forearm, buildChar, PAL, side);
      scytheIntactList.push(scIn);
      scytheDamagedList.push(scDm);
      scytheBrokenList.push(scBr);
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.45, 0.46],
      palmRx: 1.38,
      palmRy: 1.06,
      palmRz: 1.4,
      topHex: PAL.limeBright,
      botHex: PAL.rindDeep,
      thumbBaseHex: PAL.mintMid,
      fingerBaseHex: PAL.limeBright,
      clawTipHex: PAL.claw,
      fingers: 3,
      fingerSpread: 0.78,
      clawLen: 1.82,
      clawZ: -0.02,
      bankPos: [0, -0.28, 0.5],
    });
    forearm.add(hand);

    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // 7. MANTIS PROTHORAX NECK, TRIANGULAR COMPOUND-EYE SKULL, PINCER MANDIBLES, ANTENNAE & 5-LEAF MINT CROWN
  const neck1 = new THREE.Group();
  neck1.position.set(0, 6.32, 1.24);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.56, ry: 1.36, rz: 1.56, topHex: PAL.limeBright, botHex: PAL.melonFlesh, ruffAmp: 0.06 });
    pushSweptTube(
      b,
      [
        [0, -0.1, 0],
        [0, 0.95, 0.18],
        [0, 1.92, 0.36],
      ],
      (u) => 1.42 - u * 0.18,
      {
        tubularSegs: 9,
        radialSegs: 13,
        ribFreq: 4,
        ribAmp: 0.05,
        color: (_u, sa) => (sa > 0.35 ? PAL.melonFlesh : PAL.limeBright),
        tile: 2,
        matClass: 1,
        flex: (u) => 3.08 + u * 0.4,
      }
    );
    neck1.add(buildChar(b, true));
  }

  const neck2 = new THREE.Group();
  neck2.position.set(0, 1.78, 0.34);
  neck1.add(neck2);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.32, ry: 1.18, rz: 1.32, topHex: PAL.limeLight, botHex: PAL.melonFlesh, ruffAmp: 0.05 });
    pushSweptTube(
      b,
      [
        [0, -0.08, 0],
        [0, 0.62, 0.16],
        [0, 1.28, 0.32],
      ],
      (u) => 1.24 - u * 0.12,
      {
        tubularSegs: 7,
        radialSegs: 12,
        color: (_u, sa) => (sa > 0.35 ? PAL.melonCore : PAL.limeLight),
        tile: 2,
        matClass: 1,
        flex: (u) => 3.5 + u * 0.38,
      }
    );
    neck2.add(buildChar(b, false));
  }

  const head = new THREE.Group();
  head.position.set(0, 1.18, 0.3);
  neck2.add(head);

  const brow = new THREE.Group();
  brow.position.set(0, 1.42, 1.48);
  head.add(brow);
  const pseudopupilL = new THREE.Group();
  const pseudopupilR = new THREE.Group();
  const antennaL = new THREE.Group();
  const antennaR = new THREE.Group();
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.38, ry: 1.22, rz: 1.38, topHex: PAL.limeLight, botHex: PAL.rindMid, ruffAmp: 0.05 });

    // Iconic Heart-Triangular Praying-Mantis Cranium (wide cheek temples tapering to sharp mandible vertex!)
    pushLoftedOrganism(
      b,
      14,
      18,
      (u, _ang, ca, sa) => {
        const y = -0.35 + u * 2.65;
        const triWidth = 0.58 + Math.pow(clamp(u, 0, 1), 0.58) * 1.48 * Math.sin(clamp(u * 0.88 + 0.1, 0, 1) * Math.PI);
        const rx = 1.62 * triWidth;
        const rz = (1.18 + Math.sin(u * Math.PI) * 0.72) * (sa > 0 ? 1.18 : 0.82);
        const faceHighlight = sa > 0.35 ? clamp((sa - 0.35) * 1.4, 0, 1) : 0;
        return {
          x: ca * rx,
          y,
          z: 0.78 + sa * rz + (1 - u) * 0.55,
          color: lerpHex(PAL.limeBright, PAL.melonCore, faceHighlight * 0.82 + u * 0.16),
        };
      },
      { tile: 2, matClass: 1 }
    );

    // Enormous Bulging Glossy Emerald-Jade Compound Mantis Eyes + 3 Ocelli Gems!
    b.ball('eyeJade', 0.2, 0, 0, 1.62, 1.96);
    b.sym((s) => {
      b.ball('eyeJade', 0.18, 0, s * 0.34, 1.78, 1.88);
      b.ball('rindDeep', 1.14, 1, s * 1.88, 1.28, 1.15, 0.84, 1.18, 0.98);
      b.gball('eyeJade', 1.18, 1.04, 2, s * 2.02, 1.32, 1.26, 0.82, 1.16, 0.96);
      b.ball('mintDew', 0.28, 0, s * 2.46, 1.72, 1.58);
      pushCurvedHorn(b, {
        pts: [
          [s * 0.78, 0.06, 1.98],
          [s * 0.84, -0.25, 2.06],
          [s * 0.66, -0.58, 2.02],
        ],
        r0: 0.24,
        baseHex: PAL.mintMid,
        tipHex: PAL.claw,
      });
    });
    head.add(buildChar(b, true));

    // Articulated Rival-Tracking Optical Pseudopupils (`pseudopupilL` / `pseudopupilR`)!
    for (const [s, pNode] of /** @type {const} */ ([[1, pseudopupilL], [-1, pseudopupilR]])) {
      pNode.position.set(s * 2.02, 1.3, 1.26);
      const pb = new Builder(PAL);
      pb.ball('eyeDeep', 0.44, 1, s * 0.54, -0.04, 0.38, 0.52, 1.15, 0.72);
      pNode.add(buildChar(pb, false));
      head.add(pNode);
    }

    // Sculpted Chitinous Scowl Brow Scutes
    const bb = new Builder(PAL);
    bb.sym((s) =>
      pushOrganicScute(bb, {
        x: s * 1.15,
        y: 0.12,
        z: 0.05,
        w: 1.16,
        h: 0.34,
        d: 0.98,
        rx: 0.12,
        rz: -s * 0.28,
        baseHex: PAL.rindDeep,
        ridgeHex: PAL.limeBright,
      })
    );
    brow.add(buildChar(bb, false));

    // Twin Actively Probing Curved Lime-Green Mantis Antennae (`antennaL`, `antennaR`)!
    for (const [side, ant] of /** @type {const} */ ([[1, antennaL], [-1, antennaR]])) {
      ant.position.set(side * 0.55, 1.86, 1.48);
      const ab = new Builder(PAL);
      pushSweptTube(
        ab,
        [
          [0, 0, 0],
          [side * 1.15, 1.45, 0.55],
          [side * 2.65, 2.55, 0.25],
          [side * 4.15, 2.95, -0.55],
        ],
        (u) => (1 - u * 0.78) * 0.24,
        {
          tubularSegs: 11,
          radialSegs: 6,
          color: (u) => lerpHex(PAL.limeBright, PAL.melonCore, u * 0.85),
          tile: 3,
          matClass: 1,
        }
      );
      ant.add(buildChar(ab, false));
      head.add(ant);
    }

    // Iconic 5-Leaf Serrated Mint-Grove Crown (canon sprite headdress, spring-mounted!)
    const crownPivot = new THREE.Group();
    crownPivot.position.set(0, 2.08, 0.62);
    const cb = new Builder(PAL);
    addMintLeaf(cb, { x: 0, y: 0, z: 0.18, len: 3.85, wid: 1.45, rx: -0.18, dew: true });
    cb.sym((s) => {
      addMintLeaf(cb, { x: s * 0.42, y: -0.05, z: -0.1, len: 3.45, wid: 1.32, rx: -0.32, ry: s * 0.24, rz: -s * 0.44, dew: s > 0 });
      addMintLeaf(cb, { x: s * 0.82, y: -0.22, z: -0.32, len: 2.75, wid: 1.12, rx: -0.48, ry: s * 0.42, rz: -s * 0.84 });
    });
    crownPivot.add(buildChar(cb, true));
    head.add(crownPivot);
    regSpring(crownPivot, 72, 6.2, 0.035, 0.36);
  }

  // 4-Part Articulated Insect Mouthparts: Outer Scissor Mandibles (`mandibleL/R`) + Inner Sensory Maxillary Palps (`palpL/R`)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.05, 0.95);
  head.add(jaw);
  const mandibleL = new THREE.Group();
  const mandibleR = new THREE.Group();
  const palpL = new THREE.Group();
  const palpR = new THREE.Group();
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.05, ry: 0.66, rz: 0.98, topHex: PAL.limeBright, botHex: PAL.melonFlesh, ruffAmp: 0.04 });
    pushSweptTube(
      b,
      [
        [0, -0.18, 0.05],
        [0, -0.32, 0.92],
        [0, -0.12, 1.72],
      ],
      (u) => 0.98 - u * 0.48,
      {
        tubularSegs: 8,
        radialSegs: 10,
        sx: 1.12,
        sy: 0.62,
        color: PAL.limeLight,
        tile: 2,
        matClass: 1,
      }
    );
    b.gball('boilCore', 2.0, 0.68, 1, 0, 0.16, 0.78, 1.0, 0.6, 1.05);
    jaw.add(buildChar(b, false));

    for (const [s, mNode, pNode] of /** @type {const} */ ([
      [1, mandibleL, palpL],
      [-1, mandibleR, palpR],
    ])) {
      mNode.position.set(s * 0.78, 0.08, 0.52);
      const mb = new Builder(PAL);
      pushCurvedHorn(mb, {
        pts: [
          [0, 0, 0],
          [s * 0.24, -0.02, 0.82],
          [-s * 0.46, 0.06, 1.48],
        ],
        r0: 0.34,
        r1: 0.06,
        baseHex: PAL.mintMid,
        tipHex: PAL.claw,
        keel: 0.32,
      });
      mNode.add(buildChar(mb, false));
      jaw.add(mNode);

      pNode.position.set(s * 0.44, -0.08, 0.72);
      const pb = new Builder(PAL);
      pushCurvedHorn(pb, {
        pts: [
          [0, 0, 0],
          [s * 0.24, -0.38, 0.62],
          [s * 0.1, -0.82, 0.98],
        ],
        r0: 0.15,
        r1: 0.04,
        baseHex: PAL.limeBright,
        tipHex: PAL.melonCore,
      });
      pNode.add(buildChar(pb, false));
      jaw.add(pNode);
    }
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, -0.12, 2.25);
  head.add(muzzleAnchor);

  /** @param {THREE.Group[]} arr @param {boolean} def */
  const makeGroupProxy = (arr, def) => ({
    set visible(v) {
      for (const m of arr) m.visible = v;
    },
    get visible() {
      return arr[0]?.visible ?? def;
    },
  });

  /** @param {THREE.Object3D} parent @param {number} x @param {number} y @param {number} z */
  const mkAnchor = (parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };

  const anchors = {
    torsoCore: mkAnchor(torso, 0, 3.35, 0.08),
    chest: mkAnchor(torso, 0, 3.35, 3.36),
    collarL: mkAnchor(torso, 2.92, 5.82, 2.38),
    collarR: mkAnchor(torso, -2.92, 5.82, 2.38),
    shoulderL: mkAnchor(torso, 3.76, 5.15, 2.28),
    shoulderR: mkAnchor(torso, -3.76, 5.15, 2.28),
    ribL: mkAnchor(torso, 3.58, 2.55, 2.38),
    ribR: mkAnchor(torso, -3.58, 2.55, 2.38),
    backRimL: mkAnchor(torso, 4.18, 3.6, 0.22),
    backRimR: mkAnchor(torso, -4.18, 3.6, 0.22),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(head, 0, 0.35, 2.42),
    clawTipL: mkAnchor(armL.hand, 0, -1.65, 1.35),
    clawTipR: mkAnchor(armR.hand, 0, -1.65, 1.35),
    jawTip: mkAnchor(head, 0, 0.22, 2.55),
    tailTip: mkAnchor(tails[4], 0, 0.2, -1.95),
  };

  return {
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 7.42,
      hipOffsetL: [2.42, -0.34, 0.06],
      hipOffsetR: [-2.42, -0.34, 0.06],
      homeL: [3.42, 0, 0.32],
      homeR: [-3.42, 0, 0.32],
      L1,
      L2,
      footH,
      strideLen: 7.1,
      stepHeight: 2.65,
      swayAmp: 0.56,
    },
    joints: {
      pelvis,
      lowerSpine,
      torso,
      hipL: legL.hip,
      kneeL: legL.knee,
      ankleL: legL.ankle,
      hipR: legR.hip,
      kneeR: legR.knee,
      ankleR: legR.ankle,
      legL: legL.hip,
      legR: legR.hip,
      tail1: tails[0],
      tail2: tails[1],
      tail3: tails[2],
      tail4: tails[3],
      tail5: tails[4],
      clavicleL: armL.clavicle,
      armL: armL.shoulder,
      forearmL: armL.forearm,
      handL: armL.hand,
      clawL: armL.clawBank,
      clavicleR: armR.clavicle,
      armR: armR.shoulder,
      forearmR: armR.forearm,
      handR: armR.hand,
      clawR: armR.clawBank,
      neck1,
      neck2,
      neck: neck2,
      head,
      brow,
      jaw,
      wingsPivot,
      wingL,
      wingR,
    },
    organs: {
      mandibleL,
      mandibleR,
      palpL,
      palpR,
      antennaL,
      antennaR,
      pseudopupilL,
      pseudopupilR,
      hindwingL,
      hindwingR,
      gasterSegs: tails,
      seedOvules,
    },
    muzzleAnchor,
    deckGlows,
    armorMeshes: {
      scythes: {
        intact: makeGroupProxy(scytheIntactList, true),
        damaged: makeGroupProxy(scytheDamagedList, false),
        broken: makeGroupProxy(scytheBrokenList, false),
      },
      wings: { intact: wingsIntact, damaged: wingsDamaged, broken: wingsBroken },
    },
  };
}

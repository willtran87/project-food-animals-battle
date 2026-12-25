// @ts-check
/** Upright Godzilla-Muscled 100% Organic & Culinary 3D Rig for Titan 04: Melon Mint Mantis ("Melon-Grove Reaper"). */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import {
  pushAnatomicalFoot,
  pushCurvedHorn,
  pushOrganicScute,
} from '../gfx/anatomy.js';
import { pushGodzillaDorsalSpines } from '../gfx/godzilla-detail.js';
import { pushMantisProthoraxPlates, pushTailJointHood } from '../gfx/species-anatomy.js';
import { pushMantisFaceAndScytheDetail } from '../gfx/titan-detail.js';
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
import { beginTitanSkin, weldTitanSkin } from './titan-skin.js';
import { MANTIS_SKIN } from './skin-specs.js';

export function buildMelonMintMantisRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x58ff8a, charFlag: 0.66 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();
  root.scale.setScalar(TITAN_SCALE);
  beginTitanSkin();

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

  // 1. WHIP-LEAN HONEYDEW-CHITIN METATHORAX PELVIS
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.88, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      13,
      20,
      (u, ang, ca, sa) => {
        const y = -1.45 + u * 3.25;
        const swell = Math.sin(u * Math.PI);
        const plate = 0.07 * Math.cos(ang * 6) * swell;
        const rx = 1.98 + swell * 0.28 + plate;
        const rz = 1.82 + swell * 0.26 + plate;
        const centralBelly = Math.max(0, 1 - Math.abs(ca) * 1.5) * clamp((sa - 0.44) / 0.45, 0, 1);
        const rindCol = lerpHex(PAL.rindDeep, PAL.rindMid, clamp(u * 0.7 + 0.2, 0, 1));
        const col = lerpHex(rindCol, PAL.limeBright, centralBelly * 0.7);
        return { x: ca * rx, y, z: sa * rz, color: col };
      },
      { tile: 15, matClass: 4, hull: true }
    );
    b.sym((s) => {
      addMintLeaf(b, { x: s * 1.92, y: 0.68, z: -0.55, len: 2.05, wid: 0.86, rx: -0.65, ry: s * 0.55, rz: -s * 0.72 });
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. ULTRA-TALL, WHIP-LEAN CARINATED MANTIS STRIDER HIND LEGS (`L1 = 4.84`, `L2 = 4.52`, `footH = 0.88`)
  const L1 = 4.84;
  const L2 = 4.52;
  const footH = 0.88;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 1.96, -0.34, 0.06);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.28, ry: 1.22, rz: 1.4, topHex: PAL.rindMid, botHex: PAL.rindDeep, kind: 'hip', tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.14, 0],
          [side * 0.28, -L1 * 0.48, -0.14],
          [side * 0.05, -L1 - 0.12, 0.05],
        ],
        r0: 1.28,
        r1: 1.0,
        side,
        sx: 0.66,
        sy: 1.24,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.rindMid,
        membraneHex: PAL.limeBright,
        spineTipHex: PAL.claw,
        spines: 4,
      });
      pushMantisProthoraxPlates(b, PAL, 'hip', side);
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.05, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 0.96, ry: 0.92, rz: 1.04, topHex: PAL.rindMid, botHex: PAL.rindDeep, kind: 'knee', tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.06, 0],
          [0, -L2 * 0.52, -0.05],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 1.02,
        r1: 0.8,
        side,
        sx: 0.62,
        sy: 1.32,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.rindMid,
        membraneHex: PAL.limeBright,
        spineTipHex: PAL.claw,
        spines: 4,
      });
      addMintLeaf(b, { x: side * 0.42, y: -0.65, z: -0.18, len: 2.35, wid: 0.78, rx: -2.72, ry: side * 0.55, rz: -side * 0.35 });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.12, -0.44, 0.58],
          [side * 0.14, -0.14, 1.04],
          [side * 0.16, 0.18, 1.4],
        ],
        r0: 0.24,
        baseHex: PAL.rindMid,
        tipHex: PAL.limeBright,
      });
      pushMantisProthoraxPlates(b, PAL, 'shin', side);
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.04, ry: 0.74, rz: 1.08, topHex: PAL.limeBright, botHex: PAL.rindDeep, ruffAmp: 0.05, kind: 'ankle', tile: 2, matClass: 1 });
      pushAnatomicalFoot(b, {
        footH,
        width: 2.64,
        length: 3.4,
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

  // 3. SLEEK TAPERED 5-LINK HONEYDEW-MELON WEDGE ABDOMEN (`tail1..tail5`)
  /** @type {THREE.Group[]} */
  const tails = [];
  const tailLens = [2.25, 2.2, 2.05, 1.85, 1.75];
  const tailWidths = [1.98, 2.26, 2.06, 1.58, 1.06];
  const tailHeights = [1.6, 1.86, 1.72, 1.36, 0.9];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, 0.05, -1.65);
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
    addJointBulb(b, { rx: w0 * 0.88, ry: h0 * 0.84, rz: 1.35, topHex: PAL.melonFlesh, botHex: PAL.rindMid, ruffAmp: 0.04, tile: 15, matClass: 4, hull: true });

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
          col = u > 0.84 ? PAL.rindDeep : PAL.limeBright;
          flex = 2.25;
        } else {
          col = u > 0.84 ? PAL.rindDeep : lerpHex(PAL.rindDeep, PAL.rindNet, clamp((sa + 1) * 0.55, 0, 1));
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
    pushGodzillaDorsalSpines(b, {
      count: 1,
      y0: h0 * 0.62,
      y1: h0 * 0.62,
      z0: -len * 0.5,
      z1: -len * 0.5,
      len: h0 * 0.86,
      r0: h0 * 0.28,
      baseHex: PAL.mintDeep,
      tipHex: PAL.mintBright,
      glow: 0.85,
      paravertebralOffset: i < 3 ? w0 * 0.52 : 0,
    });
    if (i < 4) {
      pushTailJointHood(b, { z: -len * 0.9, r: w1 * 0.76, baseHex: PAL.rindMid, ridgeHex: PAL.limeBright, tile: 15, matClass: 4 });
    } else {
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

  // 4. SEAMLESS TANGENTIAL INSECTOID HOURGLASS WAIST (`lowerSpine` flared cleanly into pelvis & torso — ZERO recessed waist crease!)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.38, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      16,
      22,
      (u, ang, ca, sa) => {
        const y = -0.92 + u * 3.44;
        const hourglass = Math.sin(u * Math.PI);
        const segRib = 0.04 * Math.cos(ang * 6) * hourglass;
        // Flare bottom cleanly into pelvis (`1.96 x 1.78`) and top into torso (`1.68 x 1.64`) with a sleek hourglass curve!
        const rx = lerp(1.96, 1.68, u) - hourglass * 0.24 + segRib;
        const rz = lerp(1.78, 1.64, u) - hourglass * 0.2 + segRib;
        let color = lerpHex(PAL.rindDeep, PAL.rindMid, clamp(0.24 + u * 0.32 + (sa > 0.3 ? 0.16 : 0.05), 0, 1));
        if (Math.abs(ca) > 0.9) color = PAL.mintDeep;
        else if (sa > 0.62 && Math.abs(ca) < 0.18) color = PAL.rindMid;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color,
          flex: 1.3,
        };
      },
      { tile: 15, matClass: 4, hull: true }
    );
    pushMantisProthoraxPlates(b, PAL, 'waist');
    lowerSpine.add(buildChar(b, false));
  }

  /** @type {THREE.Object3D[]} */
  const deckGlows = [];

  const torso = new THREE.Group();
  torso.position.set(0, 1.96, 0);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      26,
      30,
      (u, ang, ca, sa) => {
        const y = -0.84 + u * 8.44;
        // Slender carinated Praying-Mantis Prothorax Stalk tapering gracefully into upper emerald pronotum (zero flat dinner-plate collar!)
        const stalkNarrow = 1.52 + u * 0.24;
        const diamondPronotum = Math.exp(-Math.pow((u - 0.7) / 0.24, 2)) * 1.08;
        const lateralCarina = Math.pow(Math.abs(ca), 2.0) * 0.34 * Math.sin(clamp(u, 0.05, 0.95) * Math.PI);
        const keel = sa > 0.32 ? Math.pow(sa - 0.32, 1.25) * 0.56 * Math.sin(clamp(u, 0.06, 0.95) * Math.PI) : 0;
        const sternite = sa > 0.36 ? 0.03 * Math.sin(u * Math.PI * 6) : 0;
        const net = Math.abs(Math.sin(u * 26 + ang * 4)) < 0.15;

        const rx = stalkNarrow + diamondPronotum + lateralCarina;
        const rz = 1.54 + diamondPronotum * 0.34 + keel + sternite;
        // Deep botanical emerald rind on thorax so bright honeydew-jade raptorial scythes POP with high contrast!
        let color = net
          ? PAL.rindMid
          : lerpHex(PAL.rindDeep, PAL.rindMid, clamp(u * 0.48 + (sa < 0 ? 0.2 : 0.14), 0, 1));
        if (Math.abs(ca) > 0.92 && u < 0.82) {
          color = PAL.mintMid;
        } else if (sa > 0.68 && Math.abs(ca) < 0.2 && u < 0.84) {
          color = PAL.rindNet;
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.42, color, flex: 1.32 };
      },
      { tile: 15, matClass: 4, hull: true }
    );

    // Overlapping Carinated Insectoid Prothorax Sternite Shields & Serrated Pronotum Lateral Flanges!
    pushMantisProthoraxPlates(b, PAL);

    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.22,
        y: 5.95,
        z: 2.28,
        w: 1.38,
        h: 0.84,
        d: 0.72,
        ry: -s * 0.38,
        rz: -s * 0.26,
        keel: 0.38,
        baseHex: PAL.rindDeep,
        ridgeHex: PAL.limeBright,
      });
    });
    // Subtle recessed Honeydew-Jade Thorax Nectar Gem framed cleanly inside dark-emerald sternite collar (zero cyan Iron-Man LED!)
    pushOrganicScute(b, {
      x: 0,
      y: 5.45,
      z: 2.66,
      w: 1.56,
      h: 1.72,
      d: 0.44,
      keel: 0.24,
      baseHex: PAL.rindDeep,
      ridgeHex: PAL.mintDeep,
      rimHex: PAL.mintBright,
      tile: 15,
      matClass: 4,
    });
    b.gball('mintBright', 1.04, 0.34, 1, 0, 5.45, 2.94, 0.72, 1.24, 0.42);
    torso.add(buildChar(b, true));

    for (const side of /** @type {const} */ ([1, -1])) {
      const ep = new THREE.Group();
      ep.position.set(side * 3.12, 6.25, 0.72);
      const eb = new Builder(PAL);
      addMintLeaf(eb, { x: 0, y: 0.1, z: 0.15, len: 3.15, wid: 1.35, rx: 0.35, ry: side * 0.38, rz: -side * 1.18, dew: true });
      addMintLeaf(eb, { x: -side * 0.22, y: 0.35, z: -0.5, len: 2.65, wid: 1.18, rx: -0.38, ry: side * 0.52, rz: -side * 0.92 });
      ep.add(buildChar(eb, false));
      torso.add(ep);
      regSpring(ep, 74, 6.4, 0.04, 0.34);
    }

    for (let i = 0; i < 3; i++) {
      const gb = new Builder(PAL);
      gb.gball('mintBright', 1.15, 0.36, 1, 0, 2.35 + i * 1.85, 2.55 + i * 0.12, 1.18, 0.22, 0.28);
      const gm = buildChar(gb, false);
      gm.visible = false;
      torso.add(gm);
      deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
    }
  }

  // 5. BREAKABLE ZONE 2 (`wings`): MINT-LEAF DORSAL ELYTRA WINGS
  const wingsPivot = new THREE.Group();
  wingsPivot.position.set(0, 5.05, -1.52);
  torso.add(wingsPivot);

  const wingsIntact = new THREE.Group();
  const wingL = new THREE.Group();
  const wingR = new THREE.Group();
  const hindwingL = new THREE.Group();
  const hindwingR = new THREE.Group();
  {
    // Direct mesh dorsal mint-calyx saddle overlapping `torso` (`0.000u` attachment gap!)
    const sb = new Builder(PAL);
    addJointBulb(sb, { x: 0, y: 0.25, z: 0.52, rx: 2.25, ry: 1.38, rz: 1.78, topHex: PAL.mintBright, botHex: PAL.rindDeep, ruffAmp: 0.07, tile: 5, matClass: 4 });
    addMintLeaf(sb, { x: 0, y: 0.65, z: -0.15, len: 5.4, wid: 2.15, rx: -2.38, dew: true });
    wingsIntact.add(buildChar(sb, true));

    wingL.position.set(1.38, 0.62, -0.12);
    wingR.position.set(-1.38, 0.62, -0.12);
    wingsIntact.add(wingL, wingR);

    for (const [side, wGrp, hGrp] of /** @type {const} */ ([
      [1, wingL, hindwingL],
      [-1, wingR, hindwingR],
    ])) {
      const wb = new Builder(PAL);
      // Draped downward/backward (`rx = -2.42`) so broad veined Mint-Leaf Elytra faces the camera like real folded mantis wings!
      addMintLeaf(wb, {
        x: 0,
        y: 0,
        z: 0,
        len: 8.85,
        wid: 3.15,
        thick: 0.28,
        serrate: 0.16,
        rx: -2.42,
        ry: side * 0.22,
        rz: -side * 0.28,
        dew: true,
      });
      wGrp.add(buildChar(wb, true));

      // Separate High-Frequency Buzzing Translucent Dew-Jade Inner Hindwing Organ!
      hGrp.position.set(side * 0.42, -0.25, -0.28);
      const hb = new Builder(PAL);
      addMintLeaf(hb, {
        x: 0,
        y: 0,
        z: 0,
        len: 7.25,
        wid: 2.35,
        thick: 0.16,
        serrate: 0.1,
        rx: -2.28,
        ry: side * 0.36,
        rz: -side * 0.46,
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
    addJointBulb(bb, { x: 0, y: 0.15, z: 0.45, rx: 2.25, ry: 1.32, rz: 1.75, topHex: PAL.mintMid, botHex: PAL.rindDeep, tile: 5, matClass: 4 });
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

  // 6. LONG, WHIP-LEAN CARINATED CHITIN RAPTORIAL FORELEGS
  const shoulderSocketL = measureSurfaceSocket(torso, [0, 5.95, 0.55], [1, 0.08, 0.1], 0.72, 0.85);
  /** @type {THREE.Group[]} */
  const scytheIntactList = [];
  /** @type {THREE.Group[]} */
  const scytheDamagedList = [];
  /** @type {THREE.Group[]} */
  const scytheBrokenList = [];

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(2.82, Math.abs(shoulderSocketL[0])), 6.02, 0.78);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.14, ry: 1.14, rz: 1.14, topHex: PAL.limeBright, botHex: PAL.rindDeep, kind: 'shoulder', tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.08, 0],
          [side * 0.36, -2.16, 0.18],
          [side * 0.42, -4.32, 0.24],
        ],
        r0: 1.16,
        r1: 0.94,
        side,
        sx: 0.82,
        sy: 1.32,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.rindMid,
        membraneHex: PAL.limeBright,
        spineTipHex: PAL.claw,
        spines: 4,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.78, -1.55, -0.1],
          [side * 1.18, -1.85, -0.32],
          [side * 1.52, -2.22, -0.58],
        ],
        r0: 0.28,
        baseHex: PAL.mintMid,
        tipHex: PAL.mintBright,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.4, -4.28, 0.24);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.04, ry: 1.04, rz: 1.08, topHex: PAL.limeLight, botHex: PAL.rindDeep, kind: 'elbow', tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0.05, 0],
          [side * 0.08, -2.02, 0.28],
          [0, -4.02, 0.46],
        ],
        r0: 1.14,
        r1: 0.92,
        side,
        sx: 0.78,
        sy: 1.35,
        rindDeepHex: PAL.rindDeep,
        rindBrightHex: PAL.rindMid,
        membraneHex: PAL.limeLight,
        spineTipHex: PAL.claw,
        spines: 5,
      });
      forearm.add(buildChar(b, false));

      const { scIn, scDm, scBr } = buildMantisScytheMeshes(forearm, buildChar, PAL, side);
      scytheIntactList.push(scIn);
      scytheDamagedList.push(scDm);
      scytheBrokenList.push(scBr);
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.96, 0.46],
      palmRx: 1.16,
      palmRy: 0.92,
      palmRz: 1.2,
      topHex: PAL.limeBright,
      botHex: PAL.rindDeep,
      thumbBaseHex: PAL.mintMid,
      fingerBaseHex: PAL.limeBright,
      clawTipHex: PAL.claw,
      fingers: 3,
      fingerSpread: 0.78,
      clawLen: 1.92,
      clawZ: -0.02,
      bankPos: [0, -0.28, 0.5],
    });
    forearm.add(hand);

    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // 7. MANTIS PROTHORAX NECK, TRIANGULAR COMPOUND-EYE SKULL, PINCER MANDIBLES & 5-LEAF MINT CROWN
  const neck1 = new THREE.Group();
  neck1.position.set(0, 7.18, 1.08);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.32, ry: 1.22, rz: 1.32, topHex: PAL.rindMid, botHex: PAL.rindDeep, ruffAmp: 0.05, kind: 'neck', tile: 15, matClass: 4, hull: true });
    pushSweptTube(
      b,
      [
        [0, -0.1, 0],
        [0, 0.95, 0.18],
        [0, 1.92, 0.36],
      ],
      (u) => 1.24 - u * 0.16,
      {
        tubularSegs: 9,
        radialSegs: 13,
        ribFreq: 4,
        ribAmp: 0.05,
        color: (_u, sa) => lerpHex(PAL.rindDeep, PAL.rindMid, clamp(-sa * 0.44 + 0.46, 0, 1)),
        tile: 15,
        matClass: 4,
        flex: (u) => 3.08 + u * 0.4, hull: true,
      }
    );
    pushMantisProthoraxPlates(b, PAL, 'neck');
    neck1.add(buildChar(b, true));
  }

  const neck2 = new THREE.Group();
  neck2.position.set(0, 1.78, 0.34);
  neck1.add(neck2);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.28, ry: 1.14, rz: 1.28, topHex: PAL.rindMid, botHex: PAL.rindDeep, ruffAmp: 0.05, tile: 15, matClass: 4, hull: true });
    pushSweptTube(
      b,
      [
        [0, -0.08, 0],
        [0, 0.62, 0.16],
        [0, 1.28, 0.32],
      ],
      (u) => 1.06 - u * 0.12,
      {
        tubularSegs: 7,
        radialSegs: 12,
        color: (_u, sa) => lerpHex(PAL.rindDeep, PAL.rindMid, clamp(-sa * 0.42 + 0.44, 0, 1)),
        tile: 15,
        matClass: 4,
        flex: (u) => 3.5 + u * 0.38, hull: true,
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
    addJointBulb(b, { rx: 1.38, ry: 1.22, rz: 1.38, topHex: PAL.rindMid, botHex: PAL.rindDeep, ruffAmp: 0.05, tile: 15, matClass: 4 });

    // Iconic Sharp Inverted-Triangle Praying-Mantis Cranium (sleek angled cheek carinae tapering to razor mandible chin!)
    pushLoftedOrganism(
      b,
      14,
      18,
      (u, _ang, ca, sa) => {
        const y = -0.32 + u * 2.62;
        const triWidth = 0.38 + Math.pow(clamp(u, 0, 1), 0.78) * 1.62 * Math.sin(clamp(u * 0.88 + 0.1, 0, 1) * Math.PI);
        const rx = 1.58 * triWidth;
        const rz = (1.06 + Math.sin(u * Math.PI) * 0.64) * (sa > 0 ? 1.14 : 0.8);
        const faceHighlight = sa > 0.35 ? clamp((sa - 0.35) * 1.4, 0, 1) : 0;
        return {
          x: ca * rx,
          y,
          z: 0.72 + sa * rz + (1 - u) * 0.44,
          color: lerpHex(PAL.rindDeep, PAL.rindMid, faceHighlight * 0.65 + u * 0.25),
        };
      },
      { tile: 15, matClass: 4 }
    );

    // Sculpted Jewel-Faceted Emerald-Jade Compound Mantis Eyes (`matClass: 8`, `tile: 16` ommatidia — crisp optical depth!)
    b.sym((s) => {
      b.ball('rindDeep', 0.92, 1, s * 1.64, 1.28, 1.02, 0.72, 0.94, 0.8);
      pushLoftedOrganism(
        b,
        12,
        18,
        (u, _ang, ca, sa) => {
          const dome = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
          const lx = s * 2.02 + ca * 0.96 * dome;
          const ly = 1.32 + (u - 0.5) * 2.44;
          const lz = 1.28 + sa * 1.06 * dome;
          const depthMix = clamp(sa * 0.45 + ca * s * 0.28 + u * 0.24 + 0.22, 0, 1);
          const col = lerpHex(PAL.eyeDeep, depthMix > 0.58 ? PAL.eyeJade : PAL.mintMid, clamp(depthMix, 0, 1));
          return { x: lx, y: ly, z: lz, color: col };
        },
        { tile: 16, matClass: 8 }
      );
      pushCurvedHorn(b, {
        pts: [
          [s * 0.74, 0.06, 1.92],
          [s * 0.8, -0.25, 2.0],
          [s * 0.62, -0.58, 1.96],
        ],
        r0: 0.24,
        baseHex: PAL.rindDeep,
        tipHex: PAL.claw,
      });
    });
    pushMantisFaceAndScytheDetail(b, PAL, 'head');
    head.add(buildChar(b, true));

    // Articulated Rival-Tracking Optical Pseudopupils (`pseudopupilL` / `pseudopupilR` — seated proudly on front-outer cornea!)
    for (const [s, pNode] of /** @type {const} */ ([[1, pseudopupilL], [-1, pseudopupilR]])) {
      pNode.position.set(s * 2.02, 1.32, 1.28);
      pNode.userData = { restX: 2.02, restY: 1.32, restZ: 1.28 };
      const pb = new Builder(PAL);
      pb.ball('eyeDeep', 0.27, 1, s * 0.34, -0.02, 0.88, 0.82, 1.12, 0.34);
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
    b.gball('boilCore', 1.15, 0.38, 1, 0, 0.06, 0.3, 0.84, 0.46, 0.66);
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
        baseHex: PAL.rindDeep,
        tipHex: PAL.claw,
        keel: 0.34,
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
    torsoCore: mkAnchor(torso, 0, 3.9, 0.08),
    chest: mkAnchor(torso, 0, 3.85, 2.58),
    collarL: mkAnchor(torso, 2.25, 6.62, 1.95),
    collarR: mkAnchor(torso, -2.25, 6.62, 1.95),
    shoulderL: mkAnchor(torso, 2.88, 5.95, 1.85),
    shoulderR: mkAnchor(torso, -2.88, 5.95, 1.85),
    ribL: mkAnchor(torso, 2.55, 2.95, 1.95),
    ribR: mkAnchor(torso, -2.55, 2.95, 1.95),
    backRimL: mkAnchor(torso, 3.05, 4.05, 0.18),
    backRimR: mkAnchor(torso, -3.05, 4.05, 0.18),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(head, 0, 0.35, 2.42),
    clawTipL: mkAnchor(armL.hand, 0, -1.65, 1.35),
    clawTipR: mkAnchor(armR.hand, 0, -1.65, 1.35),
    scytheTipL: mkAnchor(armL.forearm, 0.2, -7.75, 0.65),
    scytheTipR: mkAnchor(armR.forearm, -0.2, -7.75, 0.65),
    jawTip: mkAnchor(head, 0, 0.22, 2.55),
    tailTip: mkAnchor(tails[4], 0, 0.2, -1.95),
  };

  return weldTitanSkin({
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 8.88,
      hipOffsetL: [1.96, -0.34, 0.06],
      hipOffsetR: [-1.96, -0.34, 0.06],
      homeL: [2.96, 0, 0.32],
      homeR: [-2.96, 0, 0.32],
      L1,
      L2,
      footH,
      strideLen: 7.25,
      stepHeight: 1.76,
      swayAmp: 0.58,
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
  }, MANTIS_SKIN);
}

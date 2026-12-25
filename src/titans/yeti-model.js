// @ts-check
/** Upright Godzilla-Muscled 100% Organic & Culinary 3D Rig for Titan 02: Yogurt Yeti ("Glacier Parfait"). */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import {
  buildTrackingEyes,
  evalTorsoMuscles,
  pushAnatomicalFoot,
  pushCurvedHorn,
  pushHexCrystal,
  pushJawMasseter,
  pushMuscularLimb,
} from '../gfx/anatomy.js';
import { pushGodzillaNeckMusculature } from '../gfx/godzilla-detail.js';
import { pushYetiSilverbackFurAndChest } from '../gfx/species-anatomy.js';
import { pushYetiFaceFurAndBerryDetail, pushYetiLimbFurTufts } from '../gfx/titan-detail.js';
import { buildArticulatedClawHand } from '../gfx/anatomy-parts.js';
import { buildYetiParfaitCrownMeshes, pushGlandBlister, pushVascularVein } from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp } from '../core/util.js';

const PAL = {
  furBright: 0xdbe4f0,
  furCream: 0xc8d6e8,
  furShadow: 0x94b0d4,
  furDeep: 0x6886ae,
  skinBlue: 0x355175,
  ice: 0x42c2f8,
  iceDark: 0x2282b8,
  iceCore: 0xa4f4ff,
  compote: 0xd92850,
  berry: 0x3544b8,
  berryDark: 0x1e2878,
  strawberry: 0xe63646,
  strawHeart: 0xffc8d0,
  leaf: 0x4eb044,
  wafer: 0xca8a48,
  choc: 0x68381a,
  goldTrim: 0xdfa634,
  eye: 0x6af4ff,
  pupil: 0x0c1422,
};

import { TITAN_SCALE } from './defeat.js';
import { beginTitanSkin, weldTitanSkin } from './titan-skin.js';
import { YETI_SKIN } from './skin-specs.js';

export function buildYogurtYetiRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x52e4ff, charFlag: 0.18 });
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

  // 1. TALL ATHLETIC SILVERBACK PELVIS & SHAGGY GLACIER-FUR HAUNCH LOCKS
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.32, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.48 + u * 3.35;
        const swell = Math.sin(u * Math.PI);
        const tuft = 0.13 * Math.cos(ang * 8) * swell;
        const rx = 2.58 + swell * 0.44 + tuft;
        const rz = 2.24 + swell * 0.38 + tuft;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PAL.furDeep, PAL.furCream, clamp(u * 0.7 + sa * 0.25 + 0.2, 0, 1)),
        };
      },
      { tile: 10, matClass: 6, hull: true }
    );
    pushYetiSilverbackFurAndChest(b, PAL, 'pelvis');
    pelvis.add(buildChar(b, true));
  }

  // 2. TALL, SINEWY SILVERBACK YETI HIND LEGS (`L1 = 4.48`, `L2 = 4.20`, `footH = 0.9`)
  const L1 = 4.48;
  const L2 = 4.2;
  const footH = 0.9;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.18, -0.35, 0.05);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.74, ry: 1.6, rz: 1.76, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'hip', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.12, 0],
          [side * 0.2, -L1 * 0.5, 0.16],
          [side * 0.06, -L1 - 0.14, 0.05],
        ],
        r0: 1.92,
        r1: 1.58,
        muscleAmp: 0.52,
        sulcusColor: lerpHex(PAL.furShadow, PAL.furDeep, 0.45),
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furCream, clamp(sa * 0.36 + 0.56 - u * 0.18, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushYetiSilverbackFurAndChest(b, PAL, 'thigh', side, L1);
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.56, ry: 1.42, rz: 1.58, topHex: PAL.furCream, botHex: PAL.furShadow, ruffAmp: 0.08, kind: 'knee', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.06, 0],
          [0, -L2 * 0.5, -0.06],
          [0, -L2 - 0.12, 0.08],
        ],
        r0: 1.62,
        r1: 1.38,
        muscleAmp: 0.46,
        sulcusColor: lerpHex(PAL.furShadow, PAL.furDeep, 0.45),
        color: (u, sa) => lerpHex(PAL.furCream, PAL.furShadow, clamp(u * 0.72 - sa * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushYetiLimbFurTufts(b, PAL, side, L2, 1.55);
      pushHexCrystal(b, { x: side * 0.24, y: -1.15, z: 1.48, r: 0.48, len: 1.95, rx: 0.32, baseHex: PAL.iceDark, tipHex: PAL.ice });
      pushHexCrystal(b, { x: -side * 0.26, y: -2.25, z: 1.42, r: 0.4, len: 1.48, rx: 0.24, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.35 });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.42, ry: 0.92, rz: 1.44, topHex: PAL.furShadow, botHex: PAL.skinBlue, ruffAmp: 0.06, kind: 'ankle', tile: 10, matClass: 6 });
      pushAnatomicalFoot(b, {
        footH,
        width: 3.16,
        length: 3.78,
        toes: 4,
        skinTopHex: PAL.furShadow,
        skinPadHex: PAL.skinBlue,
        clawBaseHex: PAL.ice,
        clawTipHex: PAL.iceCore,
        tile: 10,
        matClass: 6,
        clawTile: 14,
        clawClass: 8,
      });
      ankle.add(buildChar(b, false));
    }

    return { hip, knee, ankle };
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // TAILLESS SILVERBACK APE / YETI HINDQUARTERS RUFF (flush broad silverback haunch dome — zero bunny pom-pom!)
  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.05, -1.52);
  pelvis.add(tail1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.98, ry: 1.28, rz: 0.92, topHex: PAL.furCream, botHex: PAL.furShadow, ruffAmp: 0.06, tile: 10, matClass: 6 });
    tail1.add(buildChar(b, false));
  }
  const tail2 = new THREE.Group();
  const tail3 = new THREE.Group();
  const tail4 = new THREE.Group();
  const tail5 = new THREE.Group();
  tail1.add(tail2);
  tail2.add(tail3);
  tail3.add(tail4);
  tail4.add(tail5);

  // 3. SEAMLESS TANGENTIAL SILVERBACK WAIST (`lowerSpine` blends flush between pelvis & torso — ZERO recessed waist gap!)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.36, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      16,
      22,
      (u, ang, ca, sa) => {
        const y = -0.98 + u * 3.62;
        const barrel = Math.sin(u * Math.PI);
        const tuft = 0.1 * Math.cos(ang * 8) * barrel;
        const rx = 2.64 + u * 0.26 - barrel * 0.08 + tuft;
        const rz = 2.28 + u * 0.22 - barrel * 0.06 + tuft;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PAL.furShadow, PAL.furCream, clamp(u * 0.65 + 0.28, 0, 1)),
        };
      },
      { tile: 10, matClass: 6, hull: true }
    );
    lowerSpine.add(buildChar(b, false));
  }

  const torso = new THREE.Group();
  torso.position.set(0, 1.9, 0.1);
  const heartOrgan = new THREE.Group();
  const lungL = new THREE.Group();
  const lungR = new THREE.Group();
  const parfaitSwirl = new THREE.Group();
  const upperLip = new THREE.Group();
  const nostrilL = new THREE.Group();
  const nostrilR = new THREE.Group();
  const tongue = new THREE.Group();

  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      26,
      32,
      (u, ang, ca, sa) => {
        const y = -0.74 + u * 8.28;
        const latFlare = Math.pow(Math.sin(clamp(u * 0.94, 0.05, 0.95) * Math.PI), 0.9);
        const silverbackHunch = sa < 0 ? Math.pow(-sa, 1.35) * 1.28 * latFlare : 0;
        const nuchalMountain = u > 0.62 && sa < 0.08 ? Math.pow((u - 0.62) / 0.38, 1.15) * 1.24 * (1 - Math.abs(ca) * 0.45) : 0;
        const furLock = (sa < 0.35 ? 0.14 : 0.04) * Math.cos(ang * 10 + u * 6) * latFlare;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 0.55, abAmp: 0.18, serratusAmp: 0.24, latAmp: 0.85 });
        const heartCavity = sa > 0.58 && u > 0.48 && u < 0.74 ? Math.exp(-ca * ca * 11) * Math.sin(((u - 0.48) / 0.26) * Math.PI) * 0.48 : 0;

        const rx = 2.78 + latFlare * 1.68 + furLock + mus.dr * 0.42;
        const rz = 2.42 + latFlare * 0.74 + silverbackHunch + nuchalMountain + furLock + mus.dr * 0.46 - heartCavity;
        let color = lerpHex(PAL.furShadow, PAL.furBright, clamp(u * 0.55 + (sa < 0 ? 0.38 : 0.22), 0, 1));
        const chestOv = Math.pow((u - 0.62) / 0.21, 2) + Math.pow(ca / (0.64 + (u - 0.44) * 0.38), 2);
        if (heartCavity > 0.18) {
          color = lerpHex(PAL.skinBlue, PAL.iceDark, 0.55);
        } else if (sa > 0.46 && chestOv < 1.15) {
          // Organic V-curved Silverback pectoral hide with feathered frost-fur rim (no rectangular TV-screen box!)
          const feather = clamp((1.15 - chestOv) * 2.1, 0, 1) * clamp((sa - 0.46) * 2.6, 0, 1);
          color = lerpHex(color, PAL.skinBlue, feather * 0.86);
        } else if (u > 0.72 && sa < -0.25) {
          color = lerpHex(color, PAL.furBright, clamp((u - 0.72) * 1.4, 0, 0.42));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.46, color, flex: mus.flex * 0.65 };
      },
      { tile: 10, matClass: 6, hull: true }
    );

    // Authentic Smooth Silverback Gorilla Pectoral Shield + Shaggy Snow-Mane & Waist-Bridging Fur Fringe!
    pushYetiSilverbackFurAndChest(b, PAL, 'torso');
    pushYetiFaceFurAndBerryDetail(b, PAL, 'chest');

    b.sym((s) => {
      pushHexCrystal(b, { x: s * 3.68, y: 7.35, z: -0.65, r: 0.78, len: 3.15, rx: -0.28, rz: -s * 0.42, baseHex: PAL.compote, tipHex: PAL.ice });
      pushHexCrystal(b, { x: s * 2.75, y: 7.85, z: -1.62, r: 0.64, len: 2.55, rx: -0.38, rz: -s * 0.26, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 0.85 });
    });
    // Sculpted Silverback Dorsal Frost-Mane & Cryo-Spine Ridge seated cleanly proud down the hunched back!
    for (let k = 0; k < 4; k++) {
      const sy = 1.2 + k * 1.44;
      const sz = -3.32 - Math.sin((k / 3) * Math.PI) * 0.62;
      pushHexCrystal(b, {
        x: 0,
        y: sy,
        z: sz,
        r: 0.52 + (k === 2 ? 0.14 : 0),
        len: 1.88 + (k === 2 ? 0.52 : k * 0.14),
        rx: -1.16,
        baseHex: k % 2 === 0 ? PAL.furShadow : PAL.iceDark,
        tipHex: k >= 2 ? PAL.iceCore : PAL.ice,
        glow: k >= 2 ? 0.65 : 0.3,
      });
    }

    torso.add(buildChar(b, true));

    for (const [s, lNode] of /** @type {const} */ ([[1, lungL], [-1, lungR]])) {
      lNode.position.set(s * 0.92, 4.35, 1.92);
      const lb = new Builder(PAL);
      lb.flex(2.14).ball('ice', 0.52, 2, 0, 0, 0, 0.76, 1.24, 0.42).flex(0);
      lNode.add(buildChar(lb, false));
      torso.add(lNode);
    }

    heartOrgan.position.set(0, 4.35, 3.04);
    const hb = new Builder(PAL);
    // Sculpted 3D Ruby Strawberry Chest Heart (lit Tile 11 achene berry glaze + green calyx crown + golden seeds — zero seed bloat!)
    pushLoftedOrganism(
      hb,
      10,
      14,
      (u, _ang, ca, sa) => {
        // Tapered strawberry silhouette: broad shoulder lobes at u = 0.72 tapering to pointed berry apex at u = 0.05
        const berryProfile = Math.sin(Math.pow(clamp(u, 0.03, 0.97), 0.68) * Math.PI);
        const cleft = u > 0.55 ? 0.14 * Math.exp(-ca * ca * 10) * (u - 0.55) : 0;
        const rx = 1.12 * berryProfile;
        const rz = 0.74 * berryProfile;
        return {
          x: ca * rx,
          y: -1.08 + u * 2.12 - cleft * 0.6,
          z: sa * rz,
          color: lerpHex(PAL.compote, PAL.strawberry, clamp(u * 0.65 + Math.max(0, sa) * 0.35, 0, 1)),
          flex: 0,
        };
      },
      { tile: 11, matClass: 7 }
    );
    // Keep seeds, catchlight & calyx leaves strictly flex = 0 so GPU organPulse never inflates 0.085u seeds into golf balls!
    hb.flex(0);
    hb.gball(0xffffff, 1.18, 0.13, 0, -0.34, 0.36, 0.64, 0.75, 1.2, 0.55);
    // Surface-mounted golden strawberry seed achenes + 5-leaf emerald calyx crown!
    for (const [sx, sy, sz] of [
      [-0.4, 0.44, 0.62],
      [0.4, 0.44, 0.62],
      [0, 0.2, 0.68],
      [-0.46, -0.06, 0.58],
      [0.46, -0.06, 0.58],
      [0, -0.34, 0.56],
      [-0.26, -0.62, 0.44],
      [0.26, -0.62, 0.44],
    ]) {
      hb.ball(0xf2c85b, 0.085, 0, sx, sy, sz, 0.75, 1.28, 0.62);
    }
    hb.sym((s) => {
      pushCurvedHorn(hb, {
        pts: [[0, 0.88, 0.22], [s * 0.46, 1.12, 0.34], [s * 0.84, 0.94, 0.24]],
        r0: 0.2,
        r1: 0.04,
        baseHex: 0x267e36,
        tipHex: 0x6ae05c,
        tile: 5,
        matClass: 4,
      });
      pushCurvedHorn(hb, {
        pts: [[0, 0.86, 0.3], [s * 0.28, 1.04, 0.48], [s * 0.54, 0.8, 0.52]],
        r0: 0.16,
        r1: 0.035,
        baseHex: 0x267e36,
        tipHex: 0x6ae05c,
        tile: 5,
        matClass: 4,
      });
    });
    hb.flex(0);
    heartOrgan.add(buildChar(hb, false));
    torso.add(heartOrgan);
  }

  /** @type {THREE.Mesh[]} */
  const deckGlows = [];
  for (let i = 0; i < 3; i++) {
    const gb = new Builder(PAL);
    gb.gcone('iceCore', 1.38, 0.62, 2.25, 5, 0, 2.1 + i * 2.15, -3.28 - i * 0.14, -1.08, 0, 0);
    const gm = buildChar(gb, false);
    gm.visible = false;
    torso.add(gm);
    deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
  }

  // BREAKABLE ZONE 2: Fused Dorsal Glacier Parfait Chalice (`crown`)
  const crown = buildYetiParfaitCrownMeshes(torso, parfaitSwirl, buildChar, PAL, regSpring);

  // 4. LONG, SINEWY SILVERBACK APE ARMS & STREAMLINED HEXAGONAL GLACIER GAUNTLETS
  const shoulderAnchorL = measureSurfaceSocket(torso, [0, 5.95, 0.55], [1, 0.1, 0.1], 0.72, 0.82);
  /** @type {THREE.Group[]} */
  const gauntletMeshesIntact = [];
  /** @type {THREE.Group[]} */
  const gauntletMeshesDamaged = [];
  /** @type {THREE.Group[]} */
  const gauntletMeshesBroken = [];

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(3.18, Math.abs(shoulderAnchorL[0]) - 0.24), 6.02, 0.66);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.72, ry: 1.58, rz: 1.72, topHex: PAL.furBright, botHex: PAL.furShadow, kind: 'shoulder', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0.08, 0],
          [side * 0.42, -2.24, 0.16],
          [side * 0.5, -4.48, 0.22],
        ],
        r0: 1.82,
        r1: 1.48,
        muscleAmp: 0.52,
        sulcusColor: lerpHex(PAL.furShadow, PAL.furDeep, 0.45),
        color: (_u, sa) => lerpHex(PAL.furShadow, PAL.furCream, clamp(sa * 0.38 + 0.52, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushYetiSilverbackFurAndChest(b, PAL, 'shoulder', side, 4.48);
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.48, -4.44, 0.22);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.48, ry: 1.34, rz: 1.48, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'elbow', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.14, -2.08, 0.3],
          [0, -4.16, 0.5],
        ],
        r0: 1.58,
        r1: 1.28,
        muscleAmp: 0.46,
        sulcusColor: lerpHex(PAL.furShadow, PAL.furDeep, 0.45),
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furCream, clamp(0.65 + sa * 0.28 - u * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushYetiLimbFurTufts(b, PAL, side, 4.16, 1.48);
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank: fingerBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -4.1, 0.5],
      palmRx: 1.38,
      palmRy: 1.06,
      palmRz: 1.4,
      topHex: PAL.furShadow,
      botHex: PAL.skinBlue,
      thumbBaseHex: PAL.skinBlue,
      fingerBaseHex: PAL.skinBlue,
      clawTipHex: PAL.iceCore,
      fingers: 4,
      fingerSpread: 0.76,
      clawLen: 1.82,
      clawZ: 0.06,
      bankPos: [0, -0.32, 0.55],
    });
    forearm.add(hand);

    // BREAKABLE ZONE 1 (`gauntlets`): Streamlined Fitted Hexagonal Glacier-Quartz Vambraces
    const gIntact = new THREE.Group();
    {
      const gb = new Builder(PAL);
      pushLoftedOrganism(
        gb,
        10,
        14,
        (u, ang, ca, sa) => {
          const y = -4.22 + u * 3.15;
          const facet = 1 + 0.14 * Math.cos(ang * 6);
          const r = (1.28 + Math.sin(u * Math.PI) * 0.18 - (1 - u) * 0.14) * facet;
          return {
            x: ca * r + side * 0.1,
            y,
            z: 0.38 + sa * r * 0.96,
            color: lerpHex(PAL.iceDark, PAL.ice, clamp(u * 0.7 + sa * 0.35 + 0.25, 0, 1)),
          };
        },
        { tile: 14, matClass: 8 }
      );
      pushHexCrystal(gb, { x: side * 1.28, y: -1.55, z: 0.28, r: 0.62, len: 2.75, rx: 0.14, rz: -side * 0.34, baseHex: PAL.iceDark, tipHex: PAL.iceCore, glow: 0.44 });
      pushHexCrystal(gb, { x: side * 1.32, y: -2.65, z: -0.48, r: 0.54, len: 2.38, rx: -0.24, rz: -side * 0.38, baseHex: PAL.iceDark, tipHex: PAL.ice, glow: 0.36 });
      pushHexCrystal(gb, { x: side * 0.74, y: -2.85, z: 1.28, r: 0.5, len: 2.08, rx: 0.28, rz: -side * 0.18, baseHex: PAL.iceDark, tipHex: PAL.iceCore });
      for (let k = -1; k <= 1; k++) {
        pushHexCrystal(gb, { x: k * 0.82, y: -4.44, z: 1.24, r: 0.38, len: 1.46, rx: Math.PI * 0.72, baseHex: PAL.iceDark, tipHex: PAL.iceCore, glow: 0.42 });
      }
      gIntact.add(buildChar(gb, true));
    }
    forearm.add(gIntact);
    gauntletMeshesIntact.push(gIntact);

    const gDamaged = new THREE.Group();
    {
      const db = new Builder(PAL);
      pushVascularVein(db, {
        pts: [[-0.98, -2.35, 1.58], [0, -2.75, 1.82], [1.02, -3.15, 1.56]],
        r0: 0.2,
        r1: 0.13,
        baseHex: PAL.compote,
        pulseHex: PAL.strawberry,
        glow: 1.55,
      });
      gDamaged.add(buildChar(db, false));
    }
    gDamaged.visible = false;
    forearm.add(gDamaged);
    gauntletMeshesDamaged.push(gDamaged);

    const gBroken = new THREE.Group();
    {
      const bb = new Builder(PAL);
      pushHexCrystal(bb, { x: side * 1.08, y: -2.15, z: 0.35, r: 0.48, len: 1.28, rz: -side * 0.32, baseHex: PAL.iceDark, tipHex: PAL.ice });
      pushHexCrystal(bb, { x: -side * 0.78, y: -2.85, z: 1.05, r: 0.42, len: 1.08, rx: 0.35, baseHex: PAL.iceDark, tipHex: PAL.compote });
      bb.flex(2.75).ball('compote', 0.96, 2, 0, -2.75, 0.52, 1.15, 0.52, 1.05).flex(0);
      gBroken.add(buildChar(bb, false));
    }
    gBroken.visible = false;
    forearm.add(gBroken);
    gauntletMeshesBroken.push(gBroken);

    return { clavicle, shoulder, forearm, hand, fingerBank };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  /** @param {THREE.Group[]} arr @param {boolean} def */
  const makeGroupProxy = (arr, def) => ({
    set visible(v) {
      for (const m of arr) m.visible = v;
    },
    get visible() {
      return arr[0]?.visible ?? def;
    },
  });

  // 5. NECK, EXPRESSIVE SILVERBACK YETI SKULL, ANIMATABLE SCOWL BROW, HORNS & FROST-FANG JAW
  const neck1 = new THREE.Group();
  neck1.position.set(0, 6.75, 0.92);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 2.12, ry: 1.58, rz: 2.02, topHex: PAL.furBright, botHex: PAL.furShadow, ruffAmp: 0.1, kind: 'neck', tile: 10, matClass: 6, hull: true });
    pushGodzillaNeckMusculature(b, {
      len: 1.25,
      r: 1.92,
      muscleHex: PAL.furShadow,
      highlightHex: PAL.furBright,
      sulcusHex: PAL.furDeep,
      spineHex: PAL.iceDark,
      spineTipHex: PAL.iceCore,
      spineGlow: 0.42,
    });
    neck1.add(buildChar(b, false));
  }

  const neck2 = new THREE.Group();
  neck2.position.set(0, 0.55, 0.35);
  neck1.add(neck2);

  const head = new THREE.Group();
  head.position.set(0, 0.45, 0.35);
  neck2.add(head);
  const brow = new THREE.Group();
  brow.position.set(0, 2.35, 1.98);
  /** @type {THREE.Group} */
  let eyeL;
  /** @type {THREE.Group} */
  let eyeR;
  const eyelidL = new THREE.Group();
  const eyelidR = new THREE.Group();
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      18,
      (u, ang, ca, sa) => {
        const y = -0.2 + u * 4.25;
        const dome = Math.sin(clamp(u * 0.96, 0.04, 0.96) * Math.PI);
        const cheekRuff = u > 0.18 && u < 0.58 ? 0.62 * Math.pow(Math.abs(ca), 1.5) : 0;
        const sagittal = u > 0.62 && sa < 0.25 ? 0.48 : 0;
        const furTuft = 0.11 * Math.cos(ang * 8);
        const rx = 2.22 * dome + cheekRuff + furTuft;
        const rz = 2.04 * dome + sagittal + furTuft;
        const isFaceMask = sa > 0.42 && u > 0.24 && u < 0.68 && Math.abs(ca) < 0.72;
        return {
          x: ca * rx,
          y,
          z: 0.45 + sa * rz,
          color: isFaceMask ? PAL.skinBlue : lerpHex(PAL.furShadow, PAL.furBright, clamp(u * 0.75 + 0.2, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
    );

    // Sculpted Simian Muzzle Bridge + Flared Nostrils (replaces boxy rbox snout!)
    pushLoftedOrganism(
      b,
      8,
      12,
      (u, _ang, ca, sa) => {
        const z = 1.45 + u * 1.68;
        const env = Math.sin(clamp(u, 0.06, 0.94) * Math.PI);
        const septum = sa > 0.3 && u > 0.55 ? -0.12 * Math.exp(-ca * ca * 14) : 0;
        return {
          x: ca * (1.28 - u * 0.18) * Math.pow(env, 0.35),
          y: 1.28 + sa * 0.52 * Math.pow(env, 0.4) + septum,
          z,
          color: PAL.skinBlue,
        };
      },
      { tile: 2, matClass: 1 }
    );
    // Razor-faceted Arctic Sapphire-Ice Tiara Crest (replaces blunt glowing forehead marshmallow bulb!)
    pushHexCrystal(b, { x: 0, y: 3.78, z: 1.12, r: 0.38, len: 1.88, rx: 0.28, baseHex: PAL.iceDark, tipHex: PAL.iceCore, glow: 0.42 });
    b.sym((s) => {
      pushHexCrystal(b, { x: s * 0.48, y: 3.62, z: 0.92, r: 0.26, len: 1.24, rx: 0.18, rz: -s * 0.34, baseHex: PAL.iceDark, tipHex: PAL.ice, glow: 0.28 });
    });
    pushHexCrystal(b, { x: 0, y: 3.72, z: -0.35, r: 0.42, len: 1.52, rx: -0.35, baseHex: PAL.iceDark, tipHex: PAL.ice });

    b.sym((s) => {
      // Compact fur-rimmed silverback ear (subtle inner blue concha — zero oversized dark side-head blotch!)
      pushLoftedOrganism(
        b,
        6,
        10,
        (u, _ang, ca, sa) => {
          const env = Math.sin(clamp(u, 0.06, 0.94) * Math.PI);
          return {
            x: s * (2.22 + Math.max(0, ca * s) * 0.26 * env),
            y: 1.48 + u * 0.64,
            z: 0.42 + sa * 0.24 * env,
            color: sa > 0.55 && u > 0.28 && u < 0.72 ? PAL.skinBlue : PAL.furShadow,
          };
        },
        { tile: 10, matClass: 6 }
      );
    });
    // Bulging Silverback GorillaTemporalis & Masseter Jaw Muscles (`flex = 1.86`)
    pushJawMasseter(b, {
      x: 1.85,
      y: 1.15,
      z: 0.55,
      rx: 0.78,
      ry: 0.98,
      rz: 1.05,
      topHex: PAL.furCream,
      sulcusHex: PAL.furDeep,
      tile: 10,
      matClass: 6,
    });
    pushYetiFaceFurAndBerryDetail(b, PAL, 'head');
    head.add(buildChar(b, true));

    // Sleek Articulated Simian Nostrils (`nostrilL` / `nostrilR` — flush sculpted nares, zero oversized dark blobs!)
    for (const [s, nNode] of /** @type {const} */ ([[1, nostrilL], [-1, nostrilR]])) {
      nNode.position.set(s * 0.36, 1.32, 2.94);
      const nb = new Builder(PAL);
      nb.ball('skinBlue', 0.18, 1, s * 0.05, 0, -0.02, 0.92, 1.05, 0.76);
      nb.ball('furDeep', 0.1, 1, 0, -0.02, 0.08, 0.78, 0.92, 0.52);
      nNode.add(buildChar(nb, false));
      head.add(nNode);
    }

    // Snarling Upper-Lip & Upper Frost-Fang Organ (`upperLip` curls upward on roars/windups!)
    upperLip.position.set(0, 0.92, 2.28);
    const ulb = new Builder(PAL);
    pushSweptTube(
      ulb,
      [[-1.12, -0.05, -0.18], [0, 0.06, 0.48], [1.12, -0.05, -0.18]],
      () => 0.34,
      { tubularSegs: 10, radialSegs: 8, sx: 1.0, sy: 0.85, color: PAL.skinBlue, tile: 2, matClass: 1 }
    );
    ulb.sym((s) => {
      pushCurvedHorn(ulb, {
        pts: [[s * 0.86, -0.05, 0.16], [s * 0.92, -0.45, 0.24], [s * 0.84, -0.85, 0.18]],
        r0: 0.24,
        baseHex: PAL.ice,
        tipHex: PAL.iceCore,
        tile: 14,
        matClass: 8,
      });
    });
    upperLip.add(buildChar(ulb, false));
    head.add(upperLip);

    // Target-Tracking Glowing Cryo Eyes (`eyeL`, `eyeR`) seated cleanly proud under brow + Sculpted Eyelids!
    ({ eyeL, eyeR } = buildTrackingEyes(mat, PAL, {
      x: 1.06,
      y: 1.78,
      z: 2.54,
      r: 0.52,
      socketHex: PAL.skinBlue,
      irisKey: 'eye',
      pupilHex: PAL.pupil,
      slitPupil: false,
      yawOut: 0.2,
    }));
    head.add(eyeL, eyeR);

    for (const [s, lid] of /** @type {const} */ ([[1, eyelidL], [-1, eyelidR]])) {
      lid.position.set(s * 1.06, 2.12, 2.52);
      const lb = new Builder(PAL);
      lb.ball('skinBlue', 0.48, 1, 0, 0.08, 0.02, 1.06, 0.32, 0.82);
      lid.add(buildChar(lb, false));
      head.add(lid);
    }

    // Animatable Sculpted Scowling Silverback Brow Ridge (replaces blocky rbox brow!)
    const brb = new Builder(PAL);
    pushSweptTube(
      brb,
      [[-1.82, -0.12, -0.35], [-0.85, 0.14, 0.32], [0, 0.02, 0.42], [0.85, 0.14, 0.32], [1.82, -0.12, -0.35]],
      (u) => 0.56 - Math.abs(u - 0.5) * 0.22,
      { tubularSegs: 12, radialSegs: 8, sx: 1.05, sy: 0.82, color: PAL.furBright, tile: 10, matClass: 6 }
    );
    brow.add(buildChar(brb, false));
    head.add(brow);

    // Spring-actuated Royal Sweeping Glacial Ibex/Ram Ice-Horns mounted cleanly high on the upper snow-fur crown!
    const hornsPivot = new THREE.Group();
    hornsPivot.position.set(0, 3.06, 0.22);
    const hb = new Builder(PAL);
    hb.sym((s) => {
      hb.ball('furCream', 0.52, 1, s * 1.14, -0.06, 0.06, 1.05, 0.76, 1.05);
      pushCurvedHorn(hb, {
        pts: [
          [s * 1.16, 0, 0.08],
          [s * 2.34, 0.92, -0.32],
          [s * 2.86, 2.42, 0.24],
        ],
        r0: 0.48,
        r1: 0.1,
        baseHex: PAL.iceDark,
        tipHex: PAL.iceCore,
        keel: 0.42,
        tile: 14,
        matClass: 8,
        glow: 0.34,
      });
    });
    hornsPivot.add(buildChar(hb, false));
    head.add(hornsPivot);
    regSpring(hornsPivot, 82, 7.0, 0.03, 0.38);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, 0.55, 0.75);
  head.add(jaw);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.58, ry: 0.82, rz: 1.35, topHex: PAL.furCream, botHex: PAL.furShadow, ruffAmp: 0.05, tile: 10, matClass: 6 });
    pushSweptTube(
      b,
      [
        [0, -0.22, 0.1],
        [0, -0.44, 1.35],
        [0, -0.22, 2.35],
      ],
      (u) => 1.52 - u * 0.38,
      { tubularSegs: 10, radialSegs: 12, sx: 1.16, sy: 0.58, color: (_u, sa) => (sa > 0.2 ? PAL.skinBlue : PAL.furCream), tile: 10, matClass: 6 }
    );
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [
          [s * 1.08, -0.1, 1.98],
          [s * 1.18, 0.62, 2.32],
          [s * 1.02, 1.32, 2.22],
        ],
        r0: 0.38,
        baseHex: PAL.ice,
        tipHex: PAL.iceCore,
        tile: 14,
        matClass: 8,
      });
    });
    b.gball('iceCore', 1.12, 0.44, 1, 0, 0.08, 0.36, 0.92, 0.48, 0.72);
    jaw.add(buildChar(b, false));

    tongue.position.set(0, -0.06, 0.85);
    const tgb = new Builder(PAL);
    pushSweptTube(
      tgb,
      [[0, 0, 0], [0, 0.08, 0.78], [0, -0.04, 1.48]],
      (u) => 0.62 - u * 0.28,
      { tubularSegs: 8, radialSegs: 8, sx: 1.15, sy: 0.36, color: PAL.compote, tile: 11, matClass: 1, flex: 2.5 }
    );
    tongue.add(buildChar(tgb, false));
    jaw.add(tongue);

    // Sculpted Crystalline Stalactite & Swept Snow-Fur Chin Beard (clean sharp fangs, zero cluttered chin beads!)
    const beardPivot = new THREE.Group();
    beardPivot.position.set(0, -0.82, 1.92);
    const bb = new Builder(PAL);
    for (let i = -2; i <= 2; i++) {
      const len = 1.75 - Math.abs(i) * 0.24;
      const bx = i * 0.54;
      const bz = -Math.abs(i) * 0.14;
      pushCurvedHorn(bb, {
        pts: [
          [bx, 0.08, bz],
          [bx * 1.03, -len * 0.52, bz + 0.08],
          [bx * 0.96, -len, bz + 0.16],
        ],
        r0: 0.34,
        r1: 0.05,
        baseHex: PAL.iceDark,
        tipHex: PAL.iceCore,
        tile: 14,
        matClass: 8,
      });
    }
    beardPivot.add(buildChar(bb, false));
    jaw.add(beardPivot);
    regSpring(beardPivot, 62, 6.2, 0.04, 0.45);
  }

  const muzzleAnchor = new THREE.Object3D();
  // Seated directly inside the open mouth cavity between upper muzzle & dropped frost-beard jaw!
  muzzleAnchor.position.set(0, 0.18, 2.65);
  head.add(muzzleAnchor);

  /** @param {THREE.Object3D} parent @param {number} x @param {number} y @param {number} z */
  const mkAnchor = (parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const anchors = {
    torsoCore: mkAnchor(torso, 0, 3.95, 0.08),
    chest: mkAnchor(torso, 0, 3.92, 2.96),
    collarL: mkAnchor(torso, 2.48, 6.62, 2.15),
    collarR: mkAnchor(torso, -2.48, 6.62, 2.15),
    shoulderL: mkAnchor(torso, 3.22, 5.88, 2.02),
    shoulderR: mkAnchor(torso, -3.22, 5.88, 2.02),
    ribL: mkAnchor(torso, 2.88, 2.95, 2.12),
    ribR: mkAnchor(torso, -2.88, 2.95, 2.12),
    backRimL: mkAnchor(torso, 3.45, 4.05, 0.25),
    backRimR: mkAnchor(torso, -3.45, 4.05, 0.25),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(head, 0, 0.75, 2.82),
    clawTipL: mkAnchor(armL.hand, 0, -1.25, 0.85),
    clawTipR: mkAnchor(armR.hand, 0, -1.25, 0.85),
    jawTip: mkAnchor(head, 0, 0.85, 2.95),
    tailTip: mkAnchor(tail1, 0, -0.35, -1.25),
  };

  return weldTitanSkin({
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 8.32,
      hipOffsetL: [2.18, -0.35, 0.05],
      hipOffsetR: [-2.18, -0.35, 0.05],
      homeL: [2.58, 0, 0.28],
      homeR: [-2.58, 0, 0.28],
      L1,
      L2,
      footH,
      strideLen: 6.85,
      stepHeight: 1.62,
      swayAmp: 0.68,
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
      tail1,
      tail2,
      tail3,
      tail4,
      tail5,
      clavicleL: armL.clavicle,
      armL: armL.shoulder,
      forearmL: armL.forearm,
      handL: armL.hand,
      clawL: armL.fingerBank,
      clavicleR: armR.clavicle,
      armR: armR.shoulder,
      forearmR: armR.forearm,
      handR: armR.hand,
      clawR: armR.fingerBank,
      neck1,
      neck2,
      neck: neck2,
      head,
      brow,
      jaw,
    },
    organs: {
      heartOrgan,
      lungL,
      lungR,
      parfaitSwirl,
      upperLip,
      nostrilL,
      nostrilR,
      eyeL,
      eyeR,
      eyelidL,
      eyelidR,
      tongue,
    },
    muzzleAnchor,
    deckGlows,
    armorMeshes: {
      gauntlets: {
        intact: makeGroupProxy(gauntletMeshesIntact, true),
        damaged: makeGroupProxy(gauntletMeshesDamaged, false),
        broken: makeGroupProxy(gauntletMeshesBroken, false),
      },
      crown,
    },
  }, YETI_SKIN);
}

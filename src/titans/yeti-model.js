// @ts-check
/**
 * Isometric-Optimized High-Detail 100% Organic & Culinary 3D Rig for Titan 02: Yogurt Yeti ("Glacier Parfait").
 *  - Continuous lofted silverback pelvis, muscular waist, V-tapered gorilla barrel chest, and top-readable
 *    layered snow-mane shoulder fur tufts interlaced with glowing cryo-ice dorsal ridges.
 *  - Isometric-hero Dorsal Parfait Glacier Chalice: fluted soft-serve yogurt swirl peak with 3D glossy berry-compote
 *    drizzle ribbons, halved strawberries with pale heart slices, blueberries, mint-leaf garnish pair, and twin
 *    crossed chocolate-striped Pirouline wafer masts.
 *  - Articulated clenching gorilla fists (`clawL`/`clawR`), bevel-faceted Cryo-Crystal Knuckle Gauntlets,
 *    animatable scowling brow (`brow`), curved frost-tusks, 2-tier braided icicle beard, and 3-stage zone damage.
 */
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
import { buildArticulatedClawHand } from '../gfx/anatomy-parts.js';
import { buildYetiParfaitCrownMeshes, pushGlandBlister, pushVascularVein } from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp } from '../core/util.js';

const PAL = {
  furBright: 0xf7f9ff,
  furCream: 0xeaeff8,
  furShadow: 0xbfd4ec,
  furDeep: 0x8eaac8,
  skinBlue: 0x385478,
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

export function buildYogurtYetiRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x52e4ff, charFlag: 0.18 });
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
        const rx = 2.38 + swell * 0.38 + tuft;
        const rz = 2.04 + swell * 0.34 + tuft;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PAL.furDeep, PAL.furCream, clamp(u * 0.7 + sa * 0.25 + 0.2, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
    );
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pushCurvedHorn(b, {
        pts: [
          [sx * 2.24, 0.62, cz * 1.92],
          [sx * 2.58, -0.18, cz * 2.18],
          [sx * 2.42, -1.08, cz * 2.06],
        ],
        r0: 0.44,
        r1: 0.1,
        baseHex: PAL.furCream,
        tipHex: i % 3 === 0 ? PAL.ice : PAL.furShadow,
        tile: 10,
        matClass: 6,
      });
    }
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
      addJointBulb(b, { rx: 1.24, ry: 1.2, rz: 1.24, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'hip', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.1, 0],
          [side * 0.22, -L1 * 0.5, 0.18],
          [side * 0.06, -L1 - 0.12, 0.05],
        ],
        r0: 1.32,
        r1: 1.02,
        muscleAmp: 1.34,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furBright, clamp(sa * 0.42 + 0.6 - u * 0.18, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      for (let t = 0; t < 3; t++) {
        pushCurvedHorn(b, {
          pts: [
            [side * 1.04, -0.85 - t * 1.05, 0.05],
            [side * 1.38, -1.45 - t * 1.05, -0.12],
            [side * 1.24, -2.05 - t * 1.02, -0.25],
          ],
          r0: 0.38,
          baseHex: PAL.furBright,
          tipHex: PAL.furShadow,
          tile: 10,
          matClass: 6,
        });
      }
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.12, ry: 1.08, rz: 1.14, topHex: PAL.furCream, botHex: PAL.furShadow, ruffAmp: 0.08, kind: 'knee', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [0, -L2 * 0.5, -0.08],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 1.08,
        r1: 0.86,
        muscleAmp: 1.26,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furCream, PAL.furShadow, clamp(u * 0.72 - sa * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushHexCrystal(b, { x: side * 0.2, y: -1.15, z: 1.08, r: 0.46, len: 1.95, rx: 0.32, baseHex: PAL.iceDark, tipHex: PAL.ice });
      pushHexCrystal(b, { x: -side * 0.22, y: -2.25, z: 1.02, r: 0.38, len: 1.48, rx: 0.24, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.35 });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.16, ry: 0.82, rz: 1.18, topHex: PAL.furShadow, botHex: PAL.skinBlue, ruffAmp: 0.06, kind: 'ankle', tile: 10, matClass: 6 });
      pushAnatomicalFoot(b, {
        footH,
        width: 2.68,
        length: 3.52,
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

  const tail1 = new THREE.Group();
  tail1.position.set(0, 0.15, -2.35);
  pelvis.add(tail1);
  const tail2 = new THREE.Group();
  tail1.add(tail2);
  const tail3 = new THREE.Group();
  tail2.add(tail3);
  const tail4 = new THREE.Group();
  tail3.add(tail4);
  const tail5 = new THREE.Group();
  tail4.add(tail5);
  {
    const b = new Builder(PAL);
    b.cone('furShadow', 1.0, 1.95, 7, 0, 0.1, -0.75, -1.25, 0, 0);
    b.gcone('iceCore', 1.4, 0.58, 1.75, 5, 0, 0.38, -1.2, -1.15, 0, 0);
    tail1.add(buildChar(b, false));
  }

  // 3. LEAN CINCHED OBLIQUE WAIST & TALL V-TAPERED APEX SILVERBACK TORSO
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.36, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      12,
      20,
      (u, ang, ca, sa) => {
        const y = -0.6 + u * 2.92;
        const pinch = Math.sin(u * Math.PI) * 0.34;
        const tuft = 0.09 * Math.cos(ang * 8);
        return {
          x: ca * (2.22 - pinch + u * 0.56 + tuft),
          y,
          z: sa * (1.88 - pinch * 0.65 + u * 0.38 + tuft),
          color: lerpHex(PAL.furShadow, PAL.furCream, clamp(u * 0.75 + 0.25, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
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
        const y = -0.5 + u * 8.05;
        const latFlare = Math.pow(Math.sin(clamp(u * 0.94, 0.05, 0.95) * Math.PI), 0.9);
        const silverbackHunch = sa < 0 ? Math.pow(-sa, 1.35) * 1.28 * latFlare : 0;
        const nuchalMountain = u > 0.62 && sa < 0.08 ? Math.pow((u - 0.62) / 0.38, 1.15) * 1.24 * (1 - Math.abs(ca) * 0.45) : 0;
        const furLock = (sa < 0.35 ? 0.14 : 0.04) * Math.cos(ang * 10 + u * 6) * latFlare;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 1.55, abAmp: 1.4, serratusAmp: 1.5, latAmp: 1.68 });
        const heartCavity = sa > 0.58 && u > 0.46 && u < 0.74 ? Math.exp(-ca * ca * 11) * Math.sin(((u - 0.46) / 0.28) * Math.PI) * 0.62 : 0;

        const rx = 2.46 + latFlare * 1.66 + furLock + mus.dr * 0.74;
        const rz = 2.24 + latFlare * 0.68 + silverbackHunch + nuchalMountain + furLock + mus.dr * 0.8 - heartCavity;
        let color = lerpHex(PAL.furShadow, PAL.furBright, clamp(u * 0.55 + (sa < 0 ? 0.38 : 0.1), 0, 1));
        if (heartCavity > 0.18) {
          color = lerpHex(PAL.skinBlue, PAL.iceDark, 0.65);
        } else if (sa > 0.36 && u > 0.1 && u < 0.84 && Math.abs(ca) < 0.84) {
          color = lerpHex(PAL.skinBlue, PAL.furDeep, clamp(0.45 - mus.groove * 1.6 + Math.max(0, mus.dr) * 0.45, 0, 0.78));
        } else if (u > 0.72 && sa < -0.25) {
          color = lerpHex(color, PAL.compote, clamp((u - 0.72) * 1.65 * Math.abs(Math.sin(ang * 3)), 0, 0.55));
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.furDeep, clamp(mus.groove * 1.75, 0, 0.78));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.46, color, flex: mus.flex };
      },
      { tile: 10, matClass: 6 }
    );

    b.sym((s) => {
      for (let r = 0; r < 3; r++) {
        pushCurvedHorn(b, {
          pts: [
            [s * 1.38, 3.45 + r * 0.68, 2.78],
            [s * 0.84, 3.58 + r * 0.68, 3.08],
            [s * 0.36, 3.52 + r * 0.68, 2.98],
          ],
          r0: 0.21,
          r1: 0.11,
          baseHex: PAL.furShadow,
          tipHex: PAL.iceCore,
          tile: 14,
          matClass: 8,
        });
      }
      pushVascularVein(b, {
        pts: [
          [s * 1.55, 7.15, -1.05],
          [s * 2.45, 6.45, 1.12],
          [s * 1.38, 5.15, 2.76],
          [s * 0.42, 4.35, 2.98],
        ],
        r0: 0.25,
        r1: 0.14,
        baseHex: PAL.compote,
        pulseHex: PAL.iceCore,
        glow: 1.2,
      });
    });

    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        pushSweptTube(
          b,
          [
            [s * (1.35 + k * 0.78), 7.15 - k * 0.3, 1.85 - k * 0.75],
            [s * (1.96 + k * 0.86), 5.95 - k * 0.4, 2.28 - k * 0.92],
            [s * (1.78 + k * 0.82), 4.85 - k * 0.4, 2.02 - k * 1.02],
          ],
          (u) => (1 - u * 0.74) * 0.68,
          { tubularSegs: 8, radialSegs: 8, color: k % 2 === 0 ? PAL.furBright : PAL.furCream, tile: 10, matClass: 6 }
        );
      }
      pushHexCrystal(b, { x: s * 3.68, y: 7.35, z: -0.65, r: 0.82, len: 3.25, rx: -0.28, rz: -s * 0.42, baseHex: PAL.compote, tipHex: PAL.ice });
      pushHexCrystal(b, { x: s * 2.75, y: 7.85, z: -1.62, r: 0.68, len: 2.65, rx: -0.38, rz: -s * 0.26, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
    });

    torso.add(buildChar(b, true));

    for (const [s, lNode] of /** @type {const} */ ([[1, lungL], [-1, lungR]])) {
      lNode.position.set(s * 0.84, 4.35, 2.52);
      const lb = new Builder(PAL);
      lb.flex(2.82).ball('ice', 0.72, 2, 0, 0, 0, 0.82, 1.38, 0.54).flex(0);
      lNode.add(buildChar(lb, false));
      torso.add(lNode);
    }

    heartOrgan.position.set(0, 4.35, 2.95);
    const hb = new Builder(PAL);
    hb.flex(2.92);
    hb.ball('compote', 0.96, 2, 0, 0, 0, 0.94, 1.22, 0.72);
    hb.gball('iceCore', 2.1, 0.78, 2, -0.22, 0.16, 0.12, 0.78, 1.08, 0.62);
    hb.gball('compote', 1.75, 0.68, 2, 0.24, -0.12, 0.12, 0.76, 0.98, 0.58);
    hb.flex(0);
    heartOrgan.add(buildChar(hb, false));
    torso.add(heartOrgan);
  }

  /** @type {THREE.Mesh[]} */
  const deckGlows = [];
  for (let i = 0; i < 3; i++) {
    const gb = new Builder(PAL);
    gb.gcone('iceCore', 1.95, 0.95, 2.85, 5, 0, 2.1 + i * 2.25, -2.85 - i * 0.16, -0.95, 0, 0);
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
    clavicle.position.set(side * Math.max(3.48, Math.abs(shoulderAnchorL[0])), 6.08, 0.72);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.38, ry: 1.34, rz: 1.38, topHex: PAL.furBright, botHex: PAL.furShadow, kind: 'shoulder', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0, 0],
          [side * 0.46, -2.24, 0.16],
          [side * 0.52, -4.48, 0.22],
        ],
        r0: 1.38,
        r1: 1.1,
        muscleAmp: 1.38,
        sulcusColor: PAL.furDeep,
        color: (_u, sa) => lerpHex(PAL.furShadow, PAL.furBright, clamp(sa * 0.45 + 0.56, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushHexCrystal(b, { x: side * 1.28, y: -1.45, z: -0.18, r: 0.5, len: 1.95, rx: -0.15, rz: -side * 0.48, baseHex: PAL.iceDark, tipHex: PAL.ice });
      for (let f = 0; f < 3; f++) {
        const fa = (f - 1) * 0.85;
        pushCurvedHorn(b, {
          pts: [
            [side * (0.5 + Math.cos(fa) * 0.96), -3.35, Math.sin(fa) * 0.92],
            [side * (0.5 + Math.cos(fa) * 1.28), -3.82, Math.sin(fa) * 1.12],
            [side * (0.5 + Math.cos(fa) * 1.05), -4.22, Math.sin(fa) * 0.98],
          ],
          r0: 0.36,
          baseHex: PAL.furCream,
          tipHex: PAL.furShadow,
          tile: 10,
          matClass: 6,
        });
      }
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.52, -4.44, 0.22);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.18, ry: 1.12, rz: 1.18, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'elbow', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.14, -2.08, 0.3],
          [0, -4.16, 0.5],
        ],
        r0: 1.26,
        r1: 0.96,
        muscleAmp: 1.36,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furCream, clamp(0.65 + sa * 0.28 - u * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushVascularVein(b, {
        pts: [
          [side * 0.74, -0.35, 0.58],
          [side * 0.94, -1.85, 0.82],
          [side * 0.76, -3.25, 0.96],
        ],
        r0: 0.2,
        r1: 0.12,
        baseHex: PAL.compote,
        pulseHex: PAL.iceCore,
      });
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
      pushHexCrystal(gb, { x: side * 1.28, y: -1.55, z: 0.28, r: 0.66, len: 2.85, rx: 0.14, rz: -side * 0.34, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
      pushHexCrystal(gb, { x: side * 1.32, y: -2.65, z: -0.48, r: 0.58, len: 2.45, rx: -0.24, rz: -side * 0.38, baseHex: PAL.iceDark, tipHex: PAL.iceCore, glow: 1.35 });
      pushHexCrystal(gb, { x: side * 0.74, y: -2.85, z: 1.28, r: 0.54, len: 2.15, rx: 0.28, rz: -side * 0.18, baseHex: PAL.ice, tipHex: PAL.iceCore });
      for (let k = -1; k <= 1; k++) {
        pushHexCrystal(gb, { x: k * 0.84, y: -4.45, z: 1.28, r: 0.44, len: 1.56, rx: Math.PI * 0.72, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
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
    addJointBulb(b, { rx: 1.95, ry: 1.45, rz: 1.85, topHex: PAL.furBright, botHex: PAL.furShadow, ruffAmp: 0.1, kind: 'neck', tile: 10, matClass: 6 });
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
    pushHexCrystal(b, { x: 0, y: 3.92, z: 1.15, r: 0.62, len: 2.28, rx: 0.24, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.5 });
    pushHexCrystal(b, { x: 0, y: 3.78, z: -0.35, r: 0.48, len: 1.62, rx: -0.35, baseHex: PAL.iceDark, tipHex: PAL.ice });

    b.sym((s) => {
      b.ball(PAL.pupil, 0.21, 1, s * 0.48, 1.32, 3.06, 0.85, 1.15, 0.7);
      // Sculpted simian ear helix
      pushLoftedOrganism(
        b,
        6,
        10,
        (u, _ang, ca, sa) => {
          const env = Math.sin(clamp(u, 0.06, 0.94) * Math.PI);
          return {
            x: s * (2.28 + Math.max(0, ca * s) * 0.34 * env),
            y: 1.35 + u * 1.05,
            z: 0.45 + sa * 0.34 * env,
            color: sa > 0.2 ? PAL.skinBlue : PAL.furCream,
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
    head.add(buildChar(b, true));

    // Articulated Flaring Simian Nostrils (`nostrilL` / `nostrilR` — flare wide on deep inhalations & roars!)
    for (const [s, nNode] of /** @type {const} */ ([[1, nostrilL], [-1, nostrilR]])) {
      nNode.position.set(s * 0.52, 1.34, 2.94);
      const nb = new Builder(PAL);
      nb.ball('skinBlue', 0.34, 1, s * 0.08, 0, 0, 0.95, 1.15, 0.85);
      nb.ball('pupil', 0.19, 1, 0, -0.02, 0.14, 0.75, 1.05, 0.65);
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

    // Target-Tracking Glowing Cryo Eyes (`eyeL`, `eyeR`)!
    ({ eyeL, eyeR } = buildTrackingEyes(mat, PAL, {
      x: 1.08,
      y: 1.82,
      z: 2.32,
      r: 0.46,
      socketHex: PAL.skinBlue,
      irisKey: 'eye',
      pupilHex: PAL.pupil,
      slitPupil: false,
      yawOut: 0.16,
    }));
    head.add(eyeL, eyeR);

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

    // Spring-actuated Twin Translucent Blue Parfait-Spoon Horns!
    const hornsPivot = new THREE.Group();
    hornsPivot.position.set(0, 2.95, 0.65);
    const hb = new Builder(PAL);
    hb.sym((s) => {
      pushSweptTube(
        hb,
        [
          [s * 1.3, 0, 0],
          [s * 1.75, 1.25, 0.12],
          [s * 2.1, 2.25, 0.24],
        ],
        () => 0.25,
        { tubularSegs: 8, radialSegs: 7, color: PAL.ice, tile: 14, matClass: 8 }
      );
      hb.gball('iceCore', 1.4, 0.84, 1, s * 2.18, 2.55, 0.28, 0.88, 1.35, 0.38);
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
    b.gball('iceCore', 2.15, 0.88, 1, 0, 0.22, 1.08, 1.12, 0.64, 1.12);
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

    // 2-tier Braided Frost & Curved Stalactite Beard (no 5-sided cones!)
    const beardPivot = new THREE.Group();
    beardPivot.position.set(0, -0.85, 2.1);
    const bb = new Builder(PAL);
    for (let i = -2; i <= 2; i++) {
      const len = 1.85 - Math.abs(i) * 0.24;
      const bx = i * 0.58;
      const bz = -Math.abs(i) * 0.12;
      pushCurvedHorn(bb, {
        pts: [
          [bx, 0, bz],
          [bx * 1.04, -len * 0.52, bz + 0.12],
          [bx * 0.98, -len, bz + 0.28],
        ],
        r0: 0.4,
        r1: 0.06,
        baseHex: PAL.ice,
        tipHex: PAL.iceCore,
        tile: 14,
        matClass: 8,
      });
      bb.ball('furBright', 0.45, 0, bx, -0.1, bz, 1.0, 0.75, 0.9);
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
    tailTip: mkAnchor(tail1, 0, 0.1, -1.5),
  };

  return {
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
      strideLen: 7.25,
      stepHeight: 2.52,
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
  };
}

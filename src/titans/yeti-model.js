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

  // 1. STOCKY SILVERBACK PELVIS & SHAGGY GLACIER-FUR HAUNCH LOCKS (No costume belt torus!)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 6.75, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.42 + u * 3.05;
        const swell = Math.sin(u * Math.PI);
        const tuft = 0.16 * Math.cos(ang * 8) * swell;
        const rx = 3.22 + swell * 0.56 + tuft;
        const rz = 2.62 + swell * 0.48 + tuft;
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: lerpHex(PAL.furDeep, PAL.furCream, clamp(u * 0.7 + sa * 0.25 + 0.2, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
    );
    // Shaggy overhanging silverback haunch fur locks & frosted groin ice-spur (organic ape anatomy!)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      pushCurvedHorn(b, {
        pts: [
          [sx * 2.95, 0.65, cz * 2.45],
          [sx * 3.38, -0.15, cz * 2.78],
          [sx * 3.18, -1.05, cz * 2.62],
        ],
        r0: 0.54,
        r1: 0.12,
        baseHex: PAL.furCream,
        tipHex: i % 3 === 0 ? PAL.ice : PAL.furShadow,
        tile: 10,
        matClass: 6,
      });
    }
    pelvis.add(buildChar(b, true));
  }

  // 2. STOCKY BOWED SILVERBACK GORILLA HIND LEGS (`L1 = 3.45`, `L2 = 3.12`, `footH = 0.9`)
  const L1 = 3.64;
  const L2 = 3.36;
  const footH = 0.9;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.72, -0.35, 0.05);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.52, ry: 1.4, rz: 1.52, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'hip', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.1, 0],
          [side * 0.26, -L1 * 0.5, 0.18],
          [side * 0.08, -L1 - 0.12, 0.05],
        ],
        r0: 1.72,
        r1: 1.46,
        muscleAmp: 1.32,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furBright, clamp(sa * 0.42 + 0.6 - u * 0.18, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      // Layered 3D sculpted fur-lock clumps along outer thigh
      for (let t = 0; t < 2; t++) {
        pushCurvedHorn(b, {
          pts: [
            [side * 1.32, -0.95 - t * 1.15, 0.05],
            [side * 1.72, -1.55 - t * 1.15, -0.12],
            [side * 1.54, -2.15 - t * 1.1, -0.25],
          ],
          r0: 0.48,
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
      addJointBulb(b, { rx: 1.4, ry: 1.24, rz: 1.42, topHex: PAL.furCream, botHex: PAL.furShadow, ruffAmp: 0.09, tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [0, -L2 * 0.5, -0.08],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 1.38,
        r1: 1.46,
        muscleAmp: 1.22,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furCream, PAL.furShadow, clamp(u * 0.72 - sa * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushHexCrystal(b, { x: side * 0.24, y: -1.12, z: 1.38, r: 0.56, len: 2.05, rx: 0.32, baseHex: PAL.iceDark, tipHex: PAL.ice });
      pushHexCrystal(b, { x: -side * 0.28, y: -2.02, z: 1.32, r: 0.44, len: 1.48, rx: 0.24, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.35 });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.48, ry: 0.88, rz: 1.5, topHex: PAL.furShadow, botHex: PAL.skinBlue, ruffAmp: 0.06, tile: 10, matClass: 6 });
      pushAnatomicalFoot(b, {
        footH,
        width: 3.12,
        length: 3.7,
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

  // 3. LOWER SPINE & V-TAPERED SILVERBACK TORSO + TOP-READABLE SNOW-MANE CAPE + PARFAIT CALDERA
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.15, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      10,
      20,
      (u, ang, ca, sa) => {
        const y = -0.55 + u * 2.5;
        const tuft = 0.11 * Math.cos(ang * 8);
        return {
          x: ca * (3.08 + u * 0.76 + tuft),
          y,
          z: sa * (2.48 + u * 0.5 + tuft),
          color: lerpHex(PAL.furShadow, PAL.furCream, clamp(u * 0.75 + 0.25, 0, 1)),
        };
      },
      { tile: 10, matClass: 6 }
    );
    lowerSpine.add(buildChar(b, false));
  }

  const torso = new THREE.Group();
  torso.position.set(0, 1.5, 0.1);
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
      24,
      32,
      (u, ang, ca, sa) => {
        const y = -0.45 + u * 7.18;
        const latFlare = Math.sin(clamp(u * 0.95, 0.05, 0.95) * Math.PI);
        // Extreme V-taper Silverback Gorilla silhouette + towering nuchal/trapezius glacier mountain fusing into the dorsal chalice!
        const silverbackHunch = sa < 0 ? Math.pow(-sa, 1.35) * 1.72 * latFlare : 0;
        const nuchalMountain = u > 0.6 && sa < 0.08 ? Math.pow((u - 0.6) / 0.4, 1.15) * 1.52 * (1 - Math.abs(ca) * 0.45) : 0;
        const furLock = (sa < 0.35 ? 0.18 : 0.05) * Math.cos(ang * 10 + u * 6) * latFlare;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 1.65, abAmp: 1.35, serratusAmp: 1.42, latAmp: 1.62 });
        // Recessed Cryo-Thoracic Sternum Cavity revealing the beating 2-chamber Frost-Heart & inflating Cryo-Lungs!
        const heartCavity = sa > 0.58 && u > 0.46 && u < 0.74 ? Math.exp(-ca * ca * 11) * Math.sin(((u - 0.46) / 0.28) * Math.PI) * 0.72 : 0;

        const rx = 3.65 + latFlare * 2.02 + furLock + mus.dr * 0.85;
        const rz = 2.86 + latFlare * 0.88 + silverbackHunch + nuchalMountain + furLock + mus.dr * 0.92 - heartCavity;
        let color = lerpHex(PAL.furShadow, PAL.furBright, clamp(u * 0.55 + (sa < 0 ? 0.38 : 0.1), 0, 1));
        if (heartCavity > 0.18) {
          color = lerpHex(PAL.skinBlue, PAL.iceDark, 0.65);
        } else if (sa > 0.38 && u > 0.12 && u < 0.82 && Math.abs(ca) < 0.82) {
          color = lerpHex(PAL.skinBlue, PAL.furDeep, clamp(0.45 - mus.groove * 1.6 + Math.max(0, mus.dr) * 0.45, 0, 0.78));
        } else if (u > 0.72 && sa < -0.25) {
          // Seamless berry-swirled frozen yogurt transition into dorsal Parfait Glacier Chalice!
          color = lerpHex(color, PAL.compote, clamp((u - 0.72) * 1.65 * Math.abs(Math.sin(ang * 3)), 0, 0.55));
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.furDeep, clamp(mus.groove * 1.7, 0, 0.75));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.52, color, flex: mus.flex };
      },
      { tile: 10, matClass: 6 }
    );

    // Frosted Rib-Cage Framing Window around the Beating Cryo-Heart & Expanding Cryo-Lungs!
    b.sym((s) => {
      for (let r = 0; r < 3; r++) {
        pushCurvedHorn(b, {
          pts: [
            [s * 1.62, 3.1 + r * 0.64, 3.38],
            [s * 0.98, 3.24 + r * 0.64, 3.74],
            [s * 0.42, 3.18 + r * 0.64, 3.64],
          ],
          r0: 0.23,
          r1: 0.12,
          baseHex: PAL.furShadow,
          tipHex: PAL.iceCore,
          tile: 14,
          matClass: 8,
        });
      }
      // 3D Throbbing Berry-Compote Cryo-Veins coursing from dorsal Parfait Chalice over shoulders into chest heart!
      pushVascularVein(b, {
        pts: [
          [s * 1.85, 6.55, -1.25],
          [s * 2.95, 5.95, 1.35],
          [s * 1.65, 4.75, 3.32],
          [s * 0.48, 3.95, 3.62],
        ],
        r0: 0.28,
        r1: 0.15,
        baseHex: PAL.compote,
        pulseHex: PAL.iceCore,
        glow: 1.2,
      });
    });

    // Top-readable Whipped-Yogurt Silverback Snow-Mane & Berry-Glaze Cryo-Spines (NO random shoulder berry pimples!)
    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        pushSweptTube(
          b,
          [
            [s * (1.7 + k * 0.98), 6.5 - k * 0.28, 2.2 - k * 0.85],
            [s * (2.42 + k * 1.08), 5.38 - k * 0.38, 2.75 - k * 1.05],
            [s * (2.2 + k * 1.04), 4.35 - k * 0.38, 2.45 - k * 1.15],
          ],
          (u) => (1 - u * 0.72) * 0.78,
          { tubularSegs: 8, radialSegs: 8, color: k % 2 === 0 ? PAL.furBright : PAL.furCream, tile: 10, matClass: 6 }
        );
      }
      pushHexCrystal(b, { x: s * 4.48, y: 6.75, z: -0.75, r: 0.92, len: 3.35, rx: -0.28, rz: -s * 0.42, baseHex: PAL.compote, tipHex: PAL.ice });
      pushHexCrystal(b, { x: s * 3.32, y: 7.25, z: -1.88, r: 0.76, len: 2.75, rx: -0.38, rz: -s * 0.26, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
    });

    torso.add(buildChar(b, true));

    // Dual Expanding Frosted Cryo-Lung Lobes (`lungL`, `lungR`) seated cleanly INSIDE the recessed Cryo-Ribcage around `heartOrgan`!
    for (const [s, lNode] of /** @type {const} */ ([[1, lungL], [-1, lungR]])) {
      lNode.position.set(s * 0.98, 3.92, 3.08);
      const lb = new Builder(PAL);
      lb.flex(2.82).ball('ice', 0.78, 2, 0, 0, 0, 0.84, 1.38, 0.56).flex(0);
      lNode.add(buildChar(lb, false));
      torso.add(lNode);
    }

    heartOrgan.position.set(0, 3.92, 3.58);
    const hb = new Builder(PAL);
    hb.flex(2.92);
    hb.ball('compote', 1.06, 2, 0, 0, 0, 0.96, 1.22, 0.74);
    hb.gball('iceCore', 2.1, 0.84, 2, -0.24, 0.16, 0.12, 0.8, 1.08, 0.64);
    hb.gball('compote', 1.75, 0.74, 2, 0.26, -0.12, 0.12, 0.78, 0.98, 0.6);
    hb.flex(0);
    heartOrgan.add(buildChar(hb, false));
    torso.add(heartOrgan);
  }

  /** @type {THREE.Mesh[]} */
  const deckGlows = [];
  for (let i = 0; i < 3; i++) {
    const gb = new Builder(PAL);
    gb.gcone('iceCore', 1.95, 1.1, 3.1, 5, 0, 1.9 + i * 2.1, -3.4 - i * 0.18, -0.95, 0, 0);
    const gm = buildChar(gb, false);
    gm.visible = false;
    torso.add(gm);
    deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
  }

  // BREAKABLE ZONE 2: Fused Dorsal Glacier Parfait Chalice (`crown`)
  const crown = buildYetiParfaitCrownMeshes(torso, parfaitSwirl, buildChar, PAL, regSpring);

  // 4. LONG APE-PROPORTIONED SILVERBACK ARMS, RECESSED SHOULDER SLEEVES & ORGANIC CRYO-CRYSTAL GAUNTLETS
  const shoulderAnchorL = measureSurfaceSocket(torso, [0, 5.2, 0.6], [1, 0.1, 0.1], 0.72, 0.88);
  /** @type {THREE.Group[]} */
  const gauntletMeshesIntact = [];
  /** @type {THREE.Group[]} */
  const gauntletMeshesDamaged = [];
  /** @type {THREE.Group[]} */
  const gauntletMeshesBroken = [];

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(4.32, Math.abs(shoulderAnchorL[0])), 5.38, 0.78);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.72, ry: 1.64, rz: 1.72, topHex: PAL.furBright, botHex: PAL.furShadow, kind: 'shoulder', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0, 0],
          [side * 0.54, -1.94, 0.16],
          [side * 0.62, -3.9, 0.22],
        ],
        r0: 1.84,
        r1: 1.56,
        muscleAmp: 1.38,
        sulcusColor: PAL.furDeep,
        color: (_u, sa) => lerpHex(PAL.furShadow, PAL.furBright, clamp(sa * 0.45 + 0.56, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      pushHexCrystal(b, { x: side * 1.65, y: -1.35, z: -0.2, r: 0.58, len: 1.95, rx: -0.15, rz: -side * 0.48, baseHex: PAL.iceDark, tipHex: PAL.ice });
      // Sculpted fur ruff around elbow crease
      for (let f = 0; f < 3; f++) {
        const fa = (f - 1) * 0.85;
        pushCurvedHorn(b, {
          pts: [
            [side * (0.6 + Math.cos(fa) * 1.25), -2.95, Math.sin(fa) * 1.15],
            [side * (0.6 + Math.cos(fa) * 1.62), -3.38, Math.sin(fa) * 1.35],
            [side * (0.6 + Math.cos(fa) * 1.35), -3.75, Math.sin(fa) * 1.2],
          ],
          r0: 0.42,
          baseHex: PAL.furCream,
          tipHex: PAL.furShadow,
          tile: 10,
          matClass: 6,
        });
      }
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.62, -3.86, 0.22);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.48, ry: 1.36, rz: 1.48, topHex: PAL.furCream, botHex: PAL.furShadow, kind: 'elbow', tile: 10, matClass: 6 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.16, -1.82, 0.3],
          [0, -3.6, 0.5],
        ],
        r0: 1.66,
        r1: 1.38,
        muscleAmp: 1.36,
        sulcusColor: PAL.furDeep,
        color: (u, sa) => lerpHex(PAL.furShadow, PAL.furCream, clamp(0.65 + sa * 0.28 - u * 0.15, 0, 1)),
        tile: 10,
        matClass: 6,
      });
      // Throbbing Berry-Cryo Vein coursing down the silverback forearm into the crystal vambrace!
      pushVascularVein(b, {
        pts: [
          [side * 0.92, -0.35, 0.72],
          [side * 1.18, -1.65, 1.02],
          [side * 0.95, -2.85, 1.18],
        ],
        r0: 0.22,
        r1: 0.13,
        baseHex: PAL.compote,
        pulseHex: PAL.iceCore,
      });
      forearm.add(buildChar(b, false));
    }

    // Sculpted Silverback Palm + Articulated Clenching 4-Finger Curved Ice-Knuckle Bank!
    const { hand, clawBank: fingerBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.55, 0.5],
      palmRx: 1.6,
      palmRy: 1.18,
      palmRz: 1.6,
      topHex: PAL.furShadow,
      botHex: PAL.skinBlue,
      thumbBaseHex: PAL.skinBlue,
      fingerBaseHex: PAL.skinBlue,
      clawTipHex: PAL.iceCore,
      fingers: 4,
      fingerSpread: 0.76,
      clawLen: 1.72,
      clawZ: 0.06,
      bankPos: [0, -0.32, 0.55],
    });
    forearm.add(hand);

    // BREAKABLE ZONE 1 (`gauntlets`): Interlocking Hexagonal Glacial-Quartz Crystal Vambraces (replaces giant rbox ice cubes!)
    const gIntact = new THREE.Group();
    {
      const gb = new Builder(PAL);
      // Fitted crystal cuff & interlocking hexagonal glacier prisms wrapping the muscular forearm
      pushLoftedOrganism(
        gb,
        10,
        14,
        (u, ang, ca, sa) => {
          const y = -3.72 + u * 2.85;
          const facet = 1 + 0.14 * Math.cos(ang * 6);
          const r = (1.68 + Math.sin(u * Math.PI) * 0.22) * facet;
          return {
            x: ca * r + side * 0.12,
            y,
            z: 0.36 + sa * r * 0.96,
            color: lerpHex(PAL.iceDark, PAL.ice, clamp(u * 0.7 + sa * 0.35 + 0.25, 0, 1)),
          };
        },
        { tile: 14, matClass: 8 }
      );
      pushHexCrystal(gb, { x: side * 1.58, y: -1.35, z: 0.28, r: 0.78, len: 2.95, rx: 0.14, rz: -side * 0.34, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
      pushHexCrystal(gb, { x: side * 1.62, y: -2.35, z: -0.58, r: 0.68, len: 2.55, rx: -0.24, rz: -side * 0.38, baseHex: PAL.iceDark, tipHex: PAL.iceCore, glow: 1.35 });
      pushHexCrystal(gb, { x: side * 0.88, y: -2.45, z: 1.55, r: 0.64, len: 2.25, rx: 0.28, rz: -side * 0.18, baseHex: PAL.ice, tipHex: PAL.iceCore });
      gb.ball('strawberry', 0.64, 2, 0, -2.05, 1.98);
      gb.ball('berry', 0.6, 2, side * 1.18, -2.1, 1.78);
      for (let k = -1; k <= 1; k++) {
        pushHexCrystal(gb, { x: k * 0.98, y: -4.05, z: 1.42, r: 0.48, len: 1.62, rx: Math.PI * 0.72, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.4 });
      }
      gIntact.add(buildChar(gb, true));
    }
    forearm.add(gIntact);
    gauntletMeshesIntact.push(gIntact);

    const gDamaged = new THREE.Group();
    {
      const db = new Builder(PAL);
      pushVascularVein(db, {
        pts: [[-1.25, -2.05, 1.95], [0, -2.45, 2.22], [1.28, -2.85, 1.92]],
        r0: 0.22,
        r1: 0.14,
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
      pushHexCrystal(bb, { x: side * 1.32, y: -1.85, z: 0.35, r: 0.56, len: 1.35, rz: -side * 0.32, baseHex: PAL.iceDark, tipHex: PAL.ice });
      pushHexCrystal(bb, { x: -side * 0.95, y: -2.55, z: 1.25, r: 0.48, len: 1.15, rx: 0.35, baseHex: PAL.iceDark, tipHex: PAL.compote });
      bb.flex(2.75).ball('compote', 1.15, 2, 0, -2.4, 0.55, 1.25, 0.55, 1.15).flex(0);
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

  // 5. NECK, EXPRESSIVE SILVERBACK YETI SKULL, ANIMATABLE SCOWL BROW, SPOON-HORNS & FROST-FANG JAW
  const neck1 = new THREE.Group();
  neck1.position.set(0, 5.95, 1.05);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 2.4, ry: 1.55, rz: 2.2, topHex: PAL.furBright, botHex: PAL.furShadow, ruffAmp: 0.1, tile: 10, matClass: 6 });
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
    torsoCore: mkAnchor(torso, 0, 3.5, 0.1),
    chest: mkAnchor(torso, 0, 3.45, 3.58),
    collarL: mkAnchor(torso, 3.05, 5.95, 2.55),
    collarR: mkAnchor(torso, -3.05, 5.95, 2.55),
    shoulderL: mkAnchor(torso, 3.88, 5.25, 2.42),
    shoulderR: mkAnchor(torso, -3.88, 5.25, 2.42),
    ribL: mkAnchor(torso, 3.78, 2.55, 2.52),
    ribR: mkAnchor(torso, -3.78, 2.55, 2.52),
    backRimL: mkAnchor(torso, 4.32, 3.65, 0.35),
    backRimR: mkAnchor(torso, -4.32, 3.65, 0.35),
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
      hipY: 6.75,
      hipOffsetL: [2.72, -0.35, 0.05],
      hipOffsetR: [-2.72, -0.35, 0.05],
      homeL: [3.12, 0, 0.28],
      homeR: [-3.12, 0, 0.28],
      L1,
      L2,
      footH,
      strideLen: 6.45,
      stepHeight: 2.25,
      swayAmp: 0.74,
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

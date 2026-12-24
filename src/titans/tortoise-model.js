// @ts-check
/** Upright Godzilla-Muscled 100% Organic & Culinary 3D Rig for Titan 01: Sandwich Tortoise ("Banquet Shell"). */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import {
  buildTrackingEyes,
  evalTorsoMuscles,
  pushAnatomicalFoot,
  pushCurvedHorn,
  pushMuscularLimb,
  pushOrganicScute,
} from '../gfx/anatomy.js';
import {
  pushGodzillaDorsalSpines,
  pushGodzillaLimbMuscleOverlays,
  pushGodzillaNeckMusculature,
} from '../gfx/godzilla-detail.js';
import { pushTailJointHood, pushTortoisePlastronAndBridge, pushTortoiseRearLegScutes } from '../gfx/species-anatomy.js';
import { pushTortoiseHeadAndSandwichDetail } from '../gfx/titan-detail.js';
import { buildArticulatedClawHand, buildTortoiseBanquetShellExtras } from '../gfx/anatomy-parts.js';
import {
  pushArtisanLoafDome,
  pushDrapedMeltedCheese,
  pushOrganicButterPat,
  pushVascularVein,
} from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp } from '../core/util.js';

const PAL = {
  scaleTop: 0x4c6e2e,
  scaleMid: 0x6b9440,
  scaleLight: 0x8db858,
  belly: 0xdab978,
  bellyDeep: 0xa48248,
  claw: 0xf0e4c6,
  clawBase: 0xb2986c,
  shellRim: 0x784822,
  toast: 0xdc8e38,
  crust: 0x8e4a1c,
  crown: 0xe8a246,
  crumb: 0xf6e0ad,
  charCrumb: 0x482814,
  seed: 0xfff3d1,
  butter: 0xffe875,
  cheese: 0xffa420,
  boilSeam: 0xff8416,
  bacon: 0x9e2b22,
  baconFat: 0xebb89e,
  tomato: 0xd93426,
  tomatoGel: 0x8f1c14,
  lettuce: 0x6ec940,
  lettuceDark: 0x3f8c26,
  olive: 0x7ca62e,
  wood: 0xba8648,
  flagRed: 0xd92e28,
  tongue: 0xc95a52,
  eye: 0xffcc38,
  pupil: 0x14100e,
};

import { TITAN_SCALE } from './defeat.js';
import { beginTitanSkin, weldTitanSkin } from './titan-skin.js';
import { TORTOISE_SKIN } from './skin-specs.js';

export function buildSandwichTortoiseRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xff8c1a, charFlag: 0.5 });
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

  // 1. TALL ATHLETIC SNAPPER PELVIS & LOWER WAIST
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.48, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.55 + u * 3.55;
        const arch = Math.sin(u * Math.PI);
        const rx = 2.86 + arch * 0.48;
        const rz = 2.44 + arch * 0.4;
        const scuteBump = sa > 0.1 ? 0.08 * Math.cos(u * Math.PI * 5) * Math.cos(ang * 5) : 0;
        const centralApron = Math.max(0, 1 - Math.abs(ca) * 1.35);
        const isVentral = clamp((sa - 0.34) / 0.55, 0, 1) * centralApron;
        const baseScale = lerpHex(PAL.scaleTop, PAL.scaleMid, clamp((u + 0.2) * 0.8, 0, 1));
        return {
          x: ca * (rx + scuteBump),
          y,
          z: sa * (rz + scuteBump),
          color: lerpHex(baseScale, PAL.bellyDeep, isVentral * 0.85),
        };
      },
      { tile: 2, matClass: 1, hull: true }
    );
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 2.86,
        y: 0.36,
        z: -0.18,
        w: 1.56,
        h: 1.48,
        d: 0.96,
        ry: s * 1.48,
        rx: -0.18,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.toast,
      });
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. TALL, SINEWY COLUMNAR SNAPPER HIND LEGS (`L1 = 4.35`, `L2 = 4.05`, `footH = 0.9`)
  const L1 = 4.35;
  const L2 = 4.05;
  const footH = 0.9;

  /** @param {1 | -1} side */
  const makeHindLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.36, -0.35, 0.15);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.84, ry: 1.66, rz: 1.86, topHex: PAL.scaleMid, botHex: PAL.scaleTop, kind: 'hip' });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.14, 0],
          [side * 0.16, -L1 * 0.5, 0.12],
          [side * 0.08, -L1 - 0.16, 0.05],
        ],
        r0: 2.04,
        r1: 1.72,
        muscleAmp: 0.44,
        sx: 1.04,
        sy: 1.08,
        sulcusColor: lerpHex(PAL.scaleTop, PAL.scaleMid, 0.6),
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(sa * 0.38 + 0.52 - u * 0.16, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushOrganicScute(b, {
        x: side * 0.08,
        y: -L1 + 0.34,
        z: 1.72,
        w: 1.54,
        h: 1.26,
        d: 0.48,
        rx: -0.14,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      pushOrganicScute(b, {
        x: side * 2.12,
        y: -L1 * 0.44,
        z: 0.14,
        w: 1.24,
        h: 1.58,
        d: 0.48,
        ry: side * 1.52,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      pushTortoiseRearLegScutes(b, PAL, side, 'thigh', L1);
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.08, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.68, ry: 1.48, rz: 1.72, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.05, kind: 'knee' });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.08, 0],
          [0, -L2 * 0.5, -0.04],
          [0, -L2 - 0.14, 0.05],
        ],
        r0: 1.74,
        r1: 1.52,
        muscleAmp: 0.36,
        sx: 1.04,
        sy: 1.06,
        sulcusColor: lerpHex(PAL.scaleTop, PAL.scaleMid, 0.6),
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(0.65 - u * 0.35 + sa * 0.22, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      for (let k = 0; k < 4; k++) {
        pushOrganicScute(b, {
          x: 0,
          y: -0.56 - k * 0.72,
          z: 1.58 - k * 0.07,
          w: 1.26 - k * 0.08,
          h: 0.7 - k * 0.04,
          d: 0.4 - k * 0.03,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.crust,
        });
      }
      pushTortoiseRearLegScutes(b, PAL, side, 'calf', L2);
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.05);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.4, ry: 0.78, rz: 1.42, topHex: PAL.scaleTop, botHex: PAL.scaleTop, ruffAmp: 0.04, kind: 'ankle' });
      pushAnatomicalFoot(b, {
        footH,
        width: 3.36,
        length: 3.88,
        toes: 4,
        skinTopHex: PAL.scaleMid,
        skinPadHex: PAL.bellyDeep,
        clawBaseHex: PAL.clawBase,
        clawTipHex: PAL.claw,
        tile: 2,
        matClass: 1,
      });
      ankle.add(buildChar(b, false));
    }

    return { hip, knee, ankle };
  };
  const legL = makeHindLeg(1);
  const legR = makeHindLeg(-1);

  // 3. 5-SEGMENT CONTINUOUS S-CURVE REPTILE TAIL + 6-SPIKED BRIOCHE TAIL MACE
  const tailLengths = [2.85, 2.75, 2.55, 2.35, 2.45];
  const tailRadii = [2.06, 1.66, 1.3, 1.0, 0.72];
  /** @type {THREE.Group[]} */
  const tails = [];
  let tailParent = pelvis;

  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.22 : 0, i === 0 ? -2.02 : -tailLengths[i - 1] * 0.88);
    tailParent.add(seg);

    const len = tailLengths[i];
    const r0 = tailRadii[i];
    const r1 = tailRadii[i + 1] ?? 0.38;
    const b = new Builder(PAL);
    addJointBulb(b, { rx: r0 * 0.96, ry: r0 * 0.88, rz: r0 * 0.96, topHex: PAL.scaleTop, botHex: PAL.belly, ruffAmp: 0.04 });
    pushSweptTube(
      b,
      [
        [0, 0, 0.18],
        [0, -0.04, -len * 0.52],
        [0, 0, -len - 0.24],
      ],
      (u) => r0 + (r1 - r0) * u,
      {
        tubularSegs: 10,
        radialSegs: 12,
        sx: 1.08,
        sy: 0.92,
        bellyFlat: 0.25,
        ribFreq: 4,
        ribAmp: 0.05,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.belly, clamp((-sa - 0.1) * 0.85, 0, 1)),
        tile: 2,
        matClass: 1, hull: true,
        imbricatedEnd: i < 4,
      }
    );
    pushGodzillaDorsalSpines(b, {
      count: 1,
      y0: r0 * 0.68,
      y1: r0 * 0.68,
      z0: -len * 0.45,
      z1: -len * 0.45,
      len: r0 * 0.92,
      r0: r0 * 0.36,
      baseHex: PAL.shellRim,
      tipHex: PAL.crust,
      paravertebralOffset: i < 3 ? r0 * 0.56 : 0,
    });
    if (i < 4) {
      pushTailJointHood(b, { z: -len * 0.9, r: r1, baseHex: PAL.shellRim, ridgeHex: PAL.crust });
    }

    // Final segment: Sculpted Domed Toasted-Brioche Ankylosaur Tail Mace + Curved Keratin/Crust Spikes!
    if (i === 4) {
      pushLoftedOrganism(
        b,
        10,
        14,
        (u, ang, ca, sa) => {
          const z = -len - 2.15 + u * 2.85;
          const dome = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
          const lobe = 1 + 0.12 * Math.cos(ang * 4);
          return {
            x: ca * 1.52 * dome * lobe,
            y: 0.12 + sa * 0.96 * dome,
            z,
            color: sa > 0.35 ? PAL.toast : PAL.crust,
          };
        },
        { tile: 3, matClass: 3 }
      );
      pushOrganicButterPat(b, {
        x: 0,
        y: 0.98,
        z: -len - 0.72,
        r: 0.74,
        thick: 0.42,
        butterHex: PAL.cheese,
        richHex: PAL.toast,
      });
      b.sym((s) => {
        pushCurvedHorn(b, {
          pts: [[s * 1.1, 0.12, -len - 0.32], [s * 1.85, 0.18, -len - 0.38], [s * 2.48, 0.08, -len - 0.52]],
          r0: 0.52,
          baseHex: PAL.crust,
          tipHex: PAL.claw,
        });
        pushCurvedHorn(b, {
          pts: [[s * 1.15, 0.12, -len - 1.15], [s * 1.95, 0.18, -len - 1.25], [s * 2.62, 0.08, -len - 1.42]],
          r0: 0.56,
          baseHex: PAL.crust,
          tipHex: PAL.claw,
        });
        pushCurvedHorn(b, {
          pts: [[s * 0.55, 0.16, -len - 1.65], [s * 0.78, 0.22, -len - 2.35], [s * 0.86, 0.12, -len - 2.95]],
          r0: 0.42,
          baseHex: PAL.clawBase,
          tipHex: PAL.claw,
        });
      });
    }

    seg.add(buildChar(b, i === 0));
    tails.push(seg);
    tailParent = seg;
  }

  // 4. SEAMLESS TANGENT-BLENDED SNAPPER WAIST (`lowerSpine` matches pelvis & torso contours with zero recessed seam!)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.38, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -0.95 + u * 3.5;
        const barrel = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const pinch = Math.sin(u * Math.PI) * 0.14;
        const ridge = 0.05 * Math.cos(ang * 6) * barrel;
        const rx = 2.66 - pinch * 0.42 + u * 0.48 + ridge;
        const rz = 2.28 - pinch * 0.32 + u * 0.3 + ridge;
        const ventral = clamp((sa - 0.15) / 0.7, 0, 1);
        return { x: ca * rx, y, z: sa * rz, color: lerpHex(PAL.scaleTop, PAL.belly, ventral) };
      },
      { tile: 2, matClass: 1, hull: true }
    );
    pushTortoisePlastronAndBridge(b, PAL, 'waist');
    lowerSpine.add(buildChar(b, false));
  }

  const flankValveL = new THREE.Group();
  const flankValveR = new THREE.Group();

  const torso = new THREE.Group();
  torso.position.set(0, 1.88, 0.12);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      26,
      32,
      (u, ang, ca, sa) => {
        const y = -0.72 + u * 7.8;
        const arch = Math.sin(clamp(u, 0.05, 0.95) * Math.PI);
        // Smooth chelonian shell-cavity trunk (zero human 8-pack abs — framed by front Plastron & wraparound Shell Bridge!)
        const bridgeFlare = sa < 0.18 ? Math.pow(clamp((0.18 - sa) / 1.18, 0, 1), 1.3) * 1.24 * arch : 0;
        const nuchalHood = u > 0.74 && sa < 0.1 ? Math.pow((u - 0.74) / 0.26, 1.2) * 1.05 * (1 - Math.abs(ca) * 0.4) : 0;
        const scuteScallop = sa < -0.1 ? 0.18 * Math.cos(ang * 8) * arch : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 0.24, abAmp: 0.12, serratusAmp: 0.18, latAmp: 0.48 });

        const rx = 3.1 + arch * 0.88 + bridgeFlare + scuteScallop + mus.dr * 0.36;
        const rz = 2.48 + arch * 0.54 + mus.dr * 0.38;
        let color = lerpHex(PAL.scaleTop, PAL.scaleMid, arch);
        if (sa > 0.3) {
          color = lerpHex(PAL.bellyDeep, PAL.belly, clamp((sa - 0.3) * 1.4, 0, 1));
        } else if (sa < -0.15) {
          color = lerpHex(PAL.scaleTop, PAL.shellRim, clamp((-sa - 0.15) / 0.65, 0, 1));
        }
        return {
          x: ca * rx,
          y,
          z: sa * rz + (sa < 0 ? -bridgeFlare * 0.48 + nuchalHood : 0.26 * arch),
          color,
          flex: mus.flex * 0.5,
        };
      },
      { tile: 2, matClass: 1, hull: true }
    );

    // Authentic Segmented Chelonian Plastron Breastplate + Wraparound Marginal Brioche-Crust Shell Bridges!
    pushTortoisePlastronAndBridge(b, PAL);

    // Overarching Nuchal Brioche-Scute Carapace Hood framing the snapping-turtle neck from above!
    for (let h = -1; h <= 1; h++) {
      pushOrganicScute(b, {
        x: h * 1.48,
        y: 7.28 - Math.abs(h) * 0.24,
        z: -0.48 - Math.abs(h) * 0.22,
        w: 1.92,
        h: 1.46,
        d: 1.65,
        rx: 0.42,
        ry: h * 0.35,
        keel: 0.44,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
    }

    // Double-curved, keeled marginal tortoise-shell scutes framing the broad shield carapace perimeter
    b.sym((s) => {
      for (let k = 0; k < 5; k++) {
        const ky = 0.55 + k * 1.52;
        pushOrganicScute(b, {
          x: s * 3.85,
          y: ky,
          z: -1.48 - k * 0.12,
          w: 1.56,
          h: 1.52,
          d: 1.42,
          rx: -0.14,
          ry: s * 0.68,
          rz: -s * 0.18,
          keel: 0.42,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.crust,
        });
      }
    });

    // DECK 1: Broad Full-Back Inner Artisan Brioche Shell Tier (`w = 8.15, h = 9.65`)
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.58,
      z: -2.18,
      w: 8.15,
      h: 9.65,
      d: 1.24,
      rx: Math.PI - 0.14,
      dome: 0.48,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
    });

    b.sym((s) => {
      for (let strip = 0; strip < 2; strip++) {
        const yOff = 2.05 + strip * 2.75;
        pushSweptTube(
          b,
          [
            [s * 2.25, yOff - 0.15, -2.25],
            [s * 3.35, yOff + 0.18, -1.85],
            [s * 3.18, yOff + 0.25, -0.68],
          ],
          () => 0.4,
          {
            tubularSegs: 9,
            radialSegs: 7,
            sx: 1.42,
            sy: 0.34,
            color: (u, sa) => (Math.sin(u * 14 + sa * 3) > 0.24 ? PAL.baconFat : PAL.bacon),
            tile: 13,
            matClass: 2,
            flex: 1.42,
          }
        );
      }
      pushDrapedMeltedCheese(b, {
        x: s * 2.92,
        y: 6.65,
        z: -3.38,
        w: 2.15,
        h: 2.45,
        d: 0.68,
        rx: -0.22,
        ry: s * 0.28,
        rz: s * 0.36,
        drapeDrop: 0.95,
        cheeseHex: PAL.cheese,
        hotHex: PAL.boilSeam,
      });
      pushDrapedMeltedCheese(b, {
        x: s * 2.92,
        y: 1.25,
        z: -3.18,
        w: 2.05,
        h: 2.35,
        d: 0.65,
        rx: -0.1,
        ry: s * 0.28,
        rz: -s * 0.34,
        drapeDrop: 1.05,
        cheeseHex: PAL.cheese,
        hotHex: PAL.boilSeam,
      });
    });

    pushDrapedMeltedCheese(b, {
      x: 0,
      y: 3.82,
      z: -3.28,
      w: 6.55,
      h: 7.85,
      d: 0.52,
      rx: -0.14,
      drapeDrop: 0.62,
      cheeseHex: PAL.cheese,
      hotHex: PAL.boilSeam,
      flex: 2.16,
    });

    // DECK 2: Broad Vaulted Middle Brioche Shield + Heirloom Tomato Medallions + Molten Seam 2
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.74,
      z: -3.82,
      w: 7.88,
      h: 9.35,
      d: 1.18,
      rx: Math.PI - 0.14,
      dome: 0.52,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
    });
    b.sym((s) => {
      for (const ty of [1.85, 5.45]) {
        b.cyl('tomato', 1.82, 1.82, 0.72, 14, s * 2.25, ty, -4.55 - (ty - 1.85) * 0.11, Math.PI / 2 - 0.14, 0, 0);
        b.cyl('tomatoGel', 1.32, 1.32, 0.76, 12, s * 2.25, ty, -4.56 - (ty - 1.85) * 0.11, Math.PI / 2 - 0.14, 0, 0);
      }
      b.cyl('tomato', 1.65, 1.65, 0.68, 14, s * 1.45, 7.25, -4.68, Math.PI / 2 - 0.14, 0, 0);
    });
    pushDrapedMeltedCheese(b, {
      x: 0,
      y: 3.85,
      z: -4.82,
      w: 7.45,
      h: 8.85,
      d: 0.52,
      rx: -0.14,
      drapeDrop: 0.68,
      cheeseHex: PAL.cheese,
      hotHex: PAL.boilSeam,
      flex: 2.18,
    });

    torso.add(buildChar(b, true));

    // Articulated Lateral Bellows Boiler Valves (`flankValveL` / `flankValveR`)
    for (const [s, vNode] of /** @type {const} */ ([[1, flankValveL], [-1, flankValveR]])) {
      vNode.position.set(s * 3.35, 3.25, -0.36);
      const vb = new Builder(PAL);
      pushOrganicScute(vb, {
        x: s * 0.2,
        y: 0,
        z: 0,
        w: 0.56,
        h: 2.35,
        d: 1.05,
        ry: s * 1.32,
        keel: 0.36,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      vb.flex(2.88).ball('boilSeam', 0.52, 1, 0, 0, 0.12, 0.52, 1.85, 0.82).flex(0);
      vNode.add(buildChar(vb, false));
      torso.add(vNode);
    }
  }

  const { deckGlows, carapace, spire } = buildTortoiseBanquetShellExtras(torso, buildChar, PAL, regSpring);

  // 5. STURDY SMOOTH CHELONIAN SNAPPER FORELIMBS (harmonized with thick tortoise legs + deeply seated shoulder sockets!)
  const shoulderAnchorL = measureSurfaceSocket(torso, [0, 5.15, 0.58], [1, 0.08, 0.22], 0.72, 0.92);

  /** @param {1 | -1} side */
  const makeForelimb = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(2.42, Math.abs(shoulderAnchorL[0]) - 0.2), 5.16, 0.72);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.56, ry: 1.44, rz: 1.56, topHex: PAL.shellRim, botHex: PAL.scaleMid, kind: 'shoulder' });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0.08, 0],
          [side * 0.36, -1.88, 0.18],
          [side * 0.48, -3.76, 0.26],
        ],
        r0: 1.66,
        r1: 1.38,
        muscleAmp: 0.48,
        sulcusColor: lerpHex(PAL.scaleTop, PAL.scaleMid, 0.58),
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(sa * 0.4 + 0.52, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushOrganicScute(b, {
        x: side * 1.42,
        y: -0.95,
        z: 0.14,
        w: 1.38,
        h: 1.78,
        d: 0.68,
        ry: side * 1.42,
        rz: -side * 0.22,
        keel: 0.34,
        baseHex: PAL.crust,
        ridgeHex: PAL.toast,
      });
      pushOrganicScute(b, {
        x: side * 1.36,
        y: -2.42,
        z: 0.18,
        w: 1.14,
        h: 1.36,
        d: 0.56,
        ry: side * 1.42,
        rz: -side * 0.16,
        keel: 0.32,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      pushTortoiseRearLegScutes(b, PAL, side, 'arm', 3.76);
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.46, -3.68, 0.26);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.38, ry: 1.24, rz: 1.38, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.05, kind: 'elbow' });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.08, -1.72, 0.34],
          [0, -3.36, 0.64],
        ],
        r0: 1.42,
        r1: 1.16,
        muscleAmp: 0.42,
        sulcusColor: lerpHex(PAL.scaleTop, PAL.scaleMid, 0.58),
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(0.58 + sa * 0.3 - u * 0.18, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushGodzillaLimbMuscleOverlays(b, {
        kind: 'forearm',
        side,
        len: 3.36,
        r: 1.36,
        muscleHex: PAL.scaleMid,
        highlightHex: PAL.scaleLight,
        scuteHex: PAL.shellRim,
      });
      for (let k = 0; k < 4; k++) {
        pushOrganicScute(b, {
          x: side * 1.08,
          y: -0.62 - k * 0.74,
          z: 0.26 + k * 0.14,
          w: 1.18 - k * 0.06,
          h: 0.84,
          d: 0.44,
          ry: side * 1.28,
          keel: 0.3,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.toast,
        });
      }
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.3, 0.64],
      palmRx: 1.24,
      palmRy: 0.94,
      palmRz: 1.26,
      topHex: PAL.scaleTop,
      botHex: PAL.belly,
      thumbBaseHex: PAL.clawBase,
      fingerBaseHex: PAL.clawBase,
      clawTipHex: PAL.claw,
      fingers: 3,
      fingerSpread: 0.66,
      clawLen: 1.92,
      clawZ: 1.08,
      bankPos: [0, -0.2, 0.35],
    });
    forearm.add(hand);

    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeForelimb(1);
  const armR = makeForelimb(-1);

  // 6. LONGER S-CURVED PERISTALTIC OSTEODERM NECK, BOILER GILLS, GULAR SAC & SNAPPER SKULL
  const gillL = new THREE.Group();
  const gillR = new THREE.Group();
  const throatSac = new THREE.Group();
  const tongue = new THREE.Group();

  const neck1 = new THREE.Group();
  neck1.position.set(0, 6.55, 0.96);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.94, ry: 1.52, rz: 1.88, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.05, kind: 'neck' });
    pushSweptTube(
      b,
      [
        [0, -0.1, 0],
        [0, 1.26, 0.24],
        [0, 2.42, 0.44],
      ],
      (u) => 1.82 - u * 0.22,
      {
        tubularSegs: 12,
        radialSegs: 16,
        ribFreq: 7,
        ribAmp: 0.065,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.belly, clamp((-sa - 0.36) * 1.45, 0, 1)),
        tile: 2,
        matClass: 1, hull: true,
        flex: (u) => 3.05 + u * 0.42,
      }
    );
    pushGodzillaNeckMusculature(b, {
      len: 2.42,
      r: 1.54,
      muscleHex: PAL.scaleMid,
      highlightHex: PAL.scaleLight,
      sulcusHex: PAL.scaleTop,
      spineHex: PAL.shellRim,
      spineTipHex: PAL.crust,
    });
    neck1.add(buildChar(b, false));

    // Articulated Flaring Boiler Gill-Spiracle Organs (`gillL` / `gillR` — tucked sleekly into lateral snapper neck!)
    for (const [s, gNode] of /** @type {const} */ ([[1, gillL], [-1, gillR]])) {
      gNode.position.set(s * 1.36, 1.18, 0.26);
      const gb = new Builder(PAL);
      pushOrganicScute(gb, {
        x: s * 0.14,
        y: 0,
        z: -0.08,
        w: 0.44,
        h: 1.16,
        d: 0.72,
        ry: s * 1.25,
        baseHex: PAL.scaleTop,
        ridgeHex: PAL.scaleMid,
      });
      gb.gball('boilSeam', 1.15, 0.24, 1, s * 0.06, 0, 0.1, 0.56, 1.12, 0.72);
      gNode.add(buildChar(gb, false));
      neck1.add(gNode);
    }
  }

  const neck2 = new THREE.Group();
  neck2.position.set(0, 2.18, 0.42);
  neck1.add(neck2);
  {
    const b = new Builder(PAL);
    pushSweptTube(
      b,
      [
        [0, -0.15, -0.05],
        [0, 0.86, 0.22],
        [0, 1.66, 0.44],
      ],
      (u) => 1.6 - u * 0.16,
      {
        tubularSegs: 10,
        radialSegs: 16,
        ribFreq: 5,
        ribAmp: 0.07,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.belly, clamp((-sa - 0.36) * 1.45, 0, 1)),
        tile: 2,
        matClass: 1, hull: true,
        flex: (u) => 3.48 + u * 0.42,
      }
    );
    pushCurvedHorn(b, {
      pts: [[0, 0.55, -0.95], [0, 0.88, -1.45], [0, 1.22, -1.78]],
      r0: 0.38,
      baseHex: PAL.shellRim,
      tipHex: PAL.crust,
    });
    neck2.add(buildChar(b, false));

    // Sleek Ribbed Snapping-Turtle Gular Throat-Fold (`throatSac` — seamlessly tapered chin pleat, zero hanging green balloon!)
    throatSac.position.set(0, 0.46, 0.92);
    const tb = new Builder(PAL);
    pushLoftedOrganism(
      tb,
      10,
      14,
      (u, _ang, ca, sa) => {
        const dome = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const rib = 1 + 0.07 * Math.cos(ca * Math.PI * 5);
        const skinMix = clamp(Math.abs(ca) * 1.15 + Math.max(0, -sa), 0, 1);
        const throatCol = sa > 0.05 ? lerpHex(PAL.bellyDeep, PAL.belly, clamp(sa * 1.1, 0, 1)) : PAL.scaleTop;
        return {
          x: ca * 0.92 * dome * rib,
          y: -0.56 + u * 1.08,
          z: sa * 0.56 * dome * (sa > 0 ? 1.12 : 0.55),
          color: lerpHex(throatCol, PAL.scaleTop, skinMix * 0.58),
          flex: 2.86,
        };
      },
      { tile: 2, matClass: 1 }
    );
    tb.gball('boilSeam', 0.92, 0.26, 1, 0, -0.04, 0.08, 0.88, 0.66, 0.68);
    throatSac.add(buildChar(tb, false));
    neck2.add(throatSac);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.28, 0.38);
  neck2.add(head);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      18,
      (u, _ang, ca, sa) => {
        const z = -1.25 + u * 4.8;
        // Wedge-plated Alligator-Snapper cranium: broad angular temporal shield tapering into hooked beak (no bulbous rear cheek balls!)
        const wedge = u < 0.38 ? Math.sin((u / 0.38) * Math.PI * 0.5) * 1.08 : 1.08 - (u - 0.38) * 0.86;
        const browFlare = u > 0.3 && u < 0.72 && sa > 0.22 ? 0.38 : 0;
        const rx = 2.28 * Math.max(0.22, wedge) + browFlare;
        const ry = 1.56 * Math.sin(clamp(u * 1.04, 0.06, 0.98) * Math.PI) * (u > 0.6 ? 0.84 : 1);
        return {
          x: ca * rx,
          y: 0.95 + sa * ry,
          z,
          color: sa > 0.32 ? PAL.scaleTop : lerpHex(PAL.scaleMid, PAL.scaleLight, clamp(0.5 - sa * 0.5, 0, 1)),
        };
      },
      { tile: 2, matClass: 1 }
    );

    // Curved alligator-snapper cranial shield scute & nasal horn (replaces boxy rbox!)
    pushOrganicScute(b, {
      x: 0,
      y: 2.32,
      z: 0.65,
      w: 2.35,
      h: 2.4,
      d: 0.68,
      rx: -Math.PI * 0.46,
      keel: 0.32,
      baseHex: PAL.shellRim,
      ridgeHex: PAL.crust,
    });
    pushCurvedHorn(b, {
      pts: [[0, 1.45, 2.72], [0, 1.92, 3.05], [0, 2.28, 3.12]],
      r0: 0.36,
      baseHex: PAL.crust,
      tipHex: PAL.claw,
    });

    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.64, 1.9, 2.08], [s * 1.66, 2.06, 1.18], [s * 2.28, 2.44, -0.56]],
        r0: 0.48,
        r1: 0.15,
        baseHex: PAL.shellRim,
        tipHex: PAL.crust,
      });
      // Sculpted armored tortoise nostril ridge & recessed dark nares (no floating black dots!)
      b.ball('scaleTop', 0.24, 1, s * 0.44, 1.22, 3.24, 1.15, 0.92, 1.1);
      b.ball(PAL.pupil, 0.12, 1, s * 0.44, 1.2, 3.38, 0.85, 1.05, 0.65);
    });

    pushSweptTube(
      b,
      [
        [0, 0.88, 2.4],
        [0, 0.58, 3.48],
        [0, -0.42, 3.88],
      ],
      (u) => (1 - u * 0.78) * 1.12,
      { tubularSegs: 9, radialSegs: 10, sx: 1.18, sy: 0.86, color: PAL.clawBase, tile: 3, matClass: 1 }
    );
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.92, 0.32, 2.65], [s * 0.94, -0.05, 2.7], [s * 0.9, -0.42, 2.62]],
        r0: 0.25,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
      pushCurvedHorn(b, {
        pts: [[s * 1.1, 0.36, 1.9], [s * 1.12, 0.02, 1.95], [s * 1.08, -0.32, 1.88]],
        r0: 0.23,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
    });

    // Angular Alligator-Snapper Temporal Armor Plates (replaces bulbous rear cheek spheres!)
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.92,
        y: 1.02,
        z: 0.05,
        w: 0.72,
        h: 1.38,
        d: 1.86,
        ry: s * 1.32,
        rz: -s * 0.24,
        keel: 0.36,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
    });
    pushTortoiseHeadAndSandwichDetail(b, PAL, 'head');
    head.add(buildChar(b, true));
  }
  const { eyeL, eyeR } = buildTrackingEyes(mat, PAL, {
    x: 1.64,
    y: 1.48,
    z: 2.02,
    r: 0.6,
    socketHex: PAL.scaleTop,
    irisKey: 'eye',
    pupilHex: PAL.pupil,
    slitPupil: true,
    yawOut: 0.24,
  });
  head.add(eyeL, eyeR);

  // Heavy Armored Reptilian Eyelids (`eyelidL` / `eyelidR` — blink & narrow into an armored glare!)
  const eyelidL = new THREE.Group();
  const eyelidR = new THREE.Group();
  for (const [s, lid] of /** @type {const} */ ([[1, eyelidL], [-1, eyelidR]])) {
    lid.position.set(s * 1.66, 1.68, 2.02);
    const lb = new Builder(PAL);
    lb.ball('scaleTop', 0.64, 1, 0, 0.08, 0, 0.96, 0.52, 0.98);
    lid.add(buildChar(lb, false));
    head.add(lid);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, 0.15, 0.55);
  head.add(jaw);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 1.48, ry: 0.78, rz: 1.25, topHex: PAL.scaleMid, botHex: PAL.belly, ruffAmp: 0.03 });
    pushSweptTube(
      b,
      [
        [0, -0.25, 0.1],
        [0, -0.4, 1.6],
        [0, -0.1, 2.85],
        [0, 0.42, 3.12],
      ],
      (u) => 1.4 - u * 0.76,
      {
        tubularSegs: 10,
        radialSegs: 10,
        sx: 1.18,
        sy: 0.66,
        color: (_u, sa) => (sa < 0 ? PAL.belly : PAL.scaleTop),
        tile: 2,
        matClass: 1,
      }
    );
    b.sym((s) => {
      pushCurvedHorn(b, {
        pts: [[s * 0.8, -0.04, 2.22], [s * 0.82, 0.28, 2.26], [s * 0.78, 0.56, 2.2]],
        r0: 0.23,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
    });
    b.gball('butter', 0.88, 0.28, 1, 0, -0.02, 0.22, 0.85, 0.42, 0.62);
    pushTortoiseHeadAndSandwichDetail(b, PAL, 'jaw');
    jaw.add(buildChar(b, false));

    // Articulated Fleshy Snapper Tongue + Alligator-Snapper Vermiform Worm-Lure Organ (`wormLure`)!
    tongue.position.set(0, -0.04, 0.85);
    const tgb = new Builder(PAL);
    pushSweptTube(
      tgb,
      [[0, 0, 0], [0, 0.08, 0.92], [0, -0.04, 1.78]],
      (u) => 0.68 - u * 0.34,
      { tubularSegs: 8, radialSegs: 8, sx: 1.15, sy: 0.38, color: PAL.tongue, tile: 16, matClass: 1, flex: 2.55 }
    );
    tongue.add(buildChar(tgb, false));
    jaw.add(tongue);
  }
  const wormLure = new THREE.Group();
  wormLure.position.set(0, 0.12, 1.18);
  {
    const wb = new Builder(PAL);
    pushSweptTube(
      wb,
      [[0, 0, 0], [0.08, 0.28, 0.32], [-0.06, 0.48, 0.62], [0.05, 0.38, 0.92]],
      (u) => 0.17 - u * 0.09,
      { tubularSegs: 9, radialSegs: 6, color: (u) => lerpHex(PAL.tongue, PAL.butter, u * 0.85), tile: 16, matClass: 2, flex: 2.9 }
    );
    wormLure.add(buildChar(wb, false));
    tongue.add(wormLure);
  }

  const muzzleAnchor = new THREE.Object3D();
  // Seated directly inside the open oral cavity below the hooked upper beak & above the dropped lower jaw!
  muzzleAnchor.position.set(0, -0.46, 2.72);
  head.add(muzzleAnchor);

  /** @param {THREE.Object3D} parent @param {number} x @param {number} y @param {number} z */
  const mkAnchor = (parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const anchors = {
    torsoCore: mkAnchor(torso, 0, 3.8, -0.45),
    chest: mkAnchor(torso, 0, 3.6, 2.78),
    collarL: mkAnchor(torso, 2.35, 6.45, 2.05),
    collarR: mkAnchor(torso, -2.35, 6.45, 2.05),
    shoulderL: mkAnchor(torso, 3.05, 5.65, 1.96),
    shoulderR: mkAnchor(torso, -3.05, 5.65, 1.96),
    ribL: mkAnchor(torso, 2.95, 2.85, 2.08),
    ribR: mkAnchor(torso, -2.95, 2.85, 2.08),
    backRimL: mkAnchor(torso, 3.48, 4.05, -0.15),
    backRimR: mkAnchor(torso, -3.48, 4.05, -0.15),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(head, 0, 0.35, 2.95),
    clawTipL: mkAnchor(armL.hand, 0, -1.15, 0.95),
    clawTipR: mkAnchor(armR.hand, 0, -1.15, 0.95),
    jawTip: mkAnchor(head, 0, 0.15, 3.35),
    tailTip: mkAnchor(tails[4], 0, 0.15, -3.05),
  };

  return weldTitanSkin({
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 8.48,
      hipOffsetL: [2.36, -0.35, 0.15],
      hipOffsetR: [-2.36, -0.35, 0.15],
      homeL: [2.88, 0, 0.28],
      homeR: [-2.88, 0, 0.28],
      L1,
      L2,
      footH,
      strideLen: 5.85,
      stepHeight: 1.42,
      swayAmp: 0.62,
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
      jaw,
    },
    organs: {
      throatSac,
      gillL,
      gillR,
      flankValveL,
      flankValveR,
      eyelidL,
      eyelidR,
      eyeL,
      eyeR,
      tongue,
      wormLure,
    },
    muzzleAnchor,
    deckGlows,
    armorMeshes: {
      carapace,
      spire,
    },
  }, TORTOISE_SKIN);
}

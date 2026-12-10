// @ts-check
/**
 * Isometric-Optimized High-Detail 100% Organic & Culinary 3D Rig for Titan 01: Sandwich Tortoise ("Banquet Shell").
 *  - Continuous lofted reptile pelvis, waist, ribbed plastron chest, and arched lateral tortoise carapace bridge.
 *  - Isometric-hero 3-Decker Club Sandwich: baker-scored golden sesame brioche crown with radial melting butter rivulets,
 *    draped blistered molten-cheddar corner sheets, curled smoky bacon rashers, 4-quadrant romaine ruffles,
 *    heirloom tomato medallions, and carved-pimento cocktail olive mast with twin-tailed banquet pennant.
 *  - Snapper-kaiju cranial horn bosses, nasal ridge spike, neck osteoderms, glowing boiler throat vents,
 *    articulated raking claw banks (`clawL`/`clawR`), 6-spiked brioche tail mace, and 3-stage progressive zone damage.
 */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import {
  buildTrackingEyes,
  evalTorsoMuscles,
  pushAnatomicalFoot,
  pushCurvedHorn,
  pushJawMasseter,
  pushMuscularLimb,
  pushOrganicScute,
} from '../gfx/anatomy.js';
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

export function buildSandwichTortoiseRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xff8c1a, charFlag: 0.5 });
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

  // 1. WIDE LOW-SLUNG TORTOISE PELVIS & LOWER WAIST
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 6.62, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.52 + u * 3.25;
        const arch = Math.sin(u * Math.PI);
        const rx = 3.58 + arch * 0.62;
        const rz = 2.95 + arch * 0.48;
        const scuteBump = sa > 0.1 ? 0.14 * Math.cos(u * Math.PI * 6) * Math.cos(ang * 5) : 0;
        const isVentral = clamp((sa - 0.18) / 0.65, 0, 1);
        const baseScale = lerpHex(PAL.scaleTop, PAL.scaleMid, clamp((u + 0.2) * 0.8, 0, 1));
        return {
          x: ca * (rx + scuteBump),
          y,
          z: sa * (rz + scuteBump),
          color: lerpHex(baseScale, PAL.belly, isVentral),
        };
      },
      { tile: 2, matClass: 1 }
    );
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 3.75,
        y: 0.32,
        z: -0.22,
        w: 1.92,
        h: 1.38,
        d: 1.12,
        ry: s * 1.48,
        rx: -0.18,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.toast,
      });
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. BOWED ELEPHANTINE TORTOISE HIND LEGS (`L1 = 3.42`, `L2 = 3.12`, `footH = 0.9`)
  const L1 = 3.56;
  const L2 = 3.28;
  const footH = 0.9;

  /** @param {1 | -1} side */
  const makeHindLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.92, -0.35, 0.15);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.52, ry: 1.38, rz: 1.52, topHex: PAL.scaleMid, botHex: PAL.scaleTop, kind: 'hip' });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.12, 0],
          [side * 0.28, -L1 * 0.5, 0.22],
          [side * 0.12, -L1 - 0.14, 0.05],
        ],
        r0: 1.72,
        r1: 1.46,
        muscleAmp: 1.24,
        sx: 1.02,
        sy: 1.12,
        sulcusColor: PAL.scaleTop,
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleLight, clamp(sa * 0.5 + 0.52 - u * 0.18, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushOrganicScute(b, {
        x: side * 0.08,
        y: -L1 + 0.28,
        z: 1.32,
        w: 1.72,
        h: 1.38,
        d: 0.96,
        rx: -0.15,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      pushOrganicScute(b, {
        x: side * 1.52,
        y: -L1 * 0.46,
        z: 0.12,
        w: 1.45,
        h: 1.68,
        d: 0.82,
        ry: side * 1.52,
        baseHex: PAL.crust,
        ridgeHex: PAL.toast,
      });
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.08, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.36, ry: 1.22, rz: 1.38, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.06 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.06, 0],
          [0, -L2 * 0.5, -0.1],
          [0, -L2 - 0.1, 0.05],
        ],
        r0: 1.34,
        r1: 1.46,
        muscleAmp: 1.12,
        sulcusColor: PAL.scaleTop,
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(0.65 - u * 0.4 + sa * 0.25, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      for (let k = 0; k < 3; k++) {
        pushOrganicScute(b, {
          x: 0,
          y: -0.78 - k * 0.82,
          z: 1.28,
          w: 1.28 - k * 0.06,
          h: 0.72,
          d: 0.62,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.crust,
        });
      }
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.05);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.48, ry: 0.88, rz: 1.48, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.05 });
      pushAnatomicalFoot(b, {
        footH,
        width: 3.25,
        length: 3.75,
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
  const tailLengths = [2.7, 2.6, 2.4, 2.2, 2.35];
  const tailRadii = [1.88, 1.48, 1.16, 0.88, 0.62];
  /** @type {THREE.Group[]} */
  const tails = [];
  let tailParent = pelvis;

  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.25 : 0, i === 0 ? -2.35 : -tailLengths[i - 1] * 0.88);
    tailParent.add(seg);

    const len = tailLengths[i];
    const r0 = tailRadii[i];
    const r1 = tailRadii[i + 1] ?? 0.38;
    const b = new Builder(PAL);
    addJointBulb(b, { rx: r0 * 0.96, ry: r0 * 0.88, rz: r0 * 0.96, topHex: PAL.scaleTop, botHex: PAL.belly, ruffAmp: 0.04 });
    pushSweptTube(
      b,
      [
        [0, 0, 0.15],
        [0, -0.04, -len * 0.5],
        [0, 0, -len],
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
        matClass: 1,
      }
    );
    b.cone('crust', r0 * 0.36, r0 * 0.85, 6, 0, r0 * 0.96, -len * 0.48, -0.28, 0, 0);
    if (i < 3) {
      b.sym((s) => {
        b.cone('shellRim', r0 * 0.24, r0 * 0.62, 5, s * r0 * 0.95, 0.12, -len * 0.5, 0, 0, -s * 1.15);
      });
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
        { tile: 3, matClass: 5 }
      );
      pushOrganicButterPat(b, {
        x: 0,
        y: 0.98,
        z: -len - 0.72,
        r: 0.74,
        thick: 0.42,
        butterHex: PAL.butter,
        richHex: PAL.cheese,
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

  // 4. LOWER SPINE & UPPER TORSO + BIOLOGICAL CARAPACE BRIDGE + 3-DECKER SANDWICH
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.25, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      10,
      18,
      (u, _ang, ca, sa) => {
        const y = -0.6 + u * 2.6;
        const rx = 3.25 + u * 0.48;
        const rz = 2.68 + u * 0.35;
        const ventral = clamp((sa - 0.15) / 0.7, 0, 1);
        return { x: ca * rx, y, z: sa * rz, color: lerpHex(PAL.scaleTop, PAL.belly, ventral) };
      },
      { tile: 2, matClass: 1 }
    );
    lowerSpine.add(buildChar(b, false));
  }

  const flankValveL = new THREE.Group();
  const flankValveR = new THREE.Group();

  const torso = new THREE.Group();
  torso.position.set(0, 1.52, 0.14);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      24,
      32,
      (u, ang, ca, sa) => {
        const y = -0.5 + u * 6.72;
        const arch = Math.sin(clamp(u, 0.05, 0.95) * Math.PI);
        // Wide, vaulted Alligator-Snapper carapace bridge overarching the flanks & forward nuchal hood!
        const bridgeFlare = sa < 0.2 ? Math.pow(clamp((0.2 - sa) / 1.2, 0, 1), 1.25) * 1.82 * arch : 0;
        const nuchalHood = u > 0.74 && sa < 0.1 ? Math.pow((u - 0.74) / 0.26, 1.2) * 1.15 * (1 - Math.abs(ca) * 0.4) : 0;
        const scuteScallop = sa < -0.1 ? 0.24 * Math.cos(ang * 8) * arch : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 1.25, abAmp: 1.3, serratusAmp: 1.4, latAmp: 1.05 });

        const rx = 3.88 + arch * 1.02 + bridgeFlare + scuteScallop + mus.dr * 0.72;
        const rz = 2.94 + arch * 0.64 + mus.dr * 0.78;
        let color = lerpHex(PAL.scaleTop, PAL.scaleMid, arch);
        if (sa > 0.28) {
          const seam = Math.abs(Math.sin(u * Math.PI * 4)) < 0.11 || Math.abs(ca) < 0.045;
          color = seam ? PAL.bellyDeep : lerpHex(PAL.belly, PAL.bellyDeep, mus.groove * 1.4);
        } else if (sa < -0.15) {
          color = lerpHex(PAL.scaleTop, PAL.shellRim, clamp((-sa - 0.15) / 0.65, 0, 1));
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.scaleTop, clamp(mus.groove * 1.8, 0, 0.75));
        }
        return {
          x: ca * rx,
          y,
          z: sa * rz + (sa < 0 ? -bridgeFlare * 0.52 + nuchalHood : 0.42 * arch),
          color,
          flex: mus.flex,
        };
      },
      { tile: 2, matClass: 1 }
    );

    // Overarching Nuchal Brioche-Scute Carapace Hood framing the snapping-turtle neck from above!
    for (let h = -1; h <= 1; h++) {
      pushOrganicScute(b, {
        x: h * 1.75,
        y: 6.48 - Math.abs(h) * 0.24,
        z: -0.55 - Math.abs(h) * 0.25,
        w: 2.15,
        h: 1.45,
        d: 1.85,
        rx: 0.42,
        ry: h * 0.35,
        keel: 0.42,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
    }

    // Double-curved, keeled marginal tortoise-shell scutes framing the vaulted carapace perimeter
    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        const ky = 0.8 + k * 1.55;
        pushOrganicScute(b, {
          x: s * 4.72,
          y: ky,
          z: -1.75 - k * 0.16,
          w: 1.82,
          h: 1.56,
          d: 1.62,
          rx: -0.14,
          ry: s * 0.68,
          rz: -s * 0.18,
          keel: 0.4,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.crust,
        });
      }
      // Throbbing molten-butter boiler arteries coursing from the shell bridge across the plastron into the throat!
      pushVascularVein(b, {
        pts: [
          [s * 4.15, 2.4, -1.65],
          [s * 3.55, 3.85, 1.35],
          [s * 1.95, 5.45, 2.35],
        ],
        r0: 0.26,
        r1: 0.14,
        baseHex: PAL.shellRim,
        pulseHex: PAL.butter,
        glow: 1.15,
      });
    });

    // DECK 1: Vaulted Inner Artisan Brioche Shell Tier + Smoked-Bacon Latissimus Straps + Draped Molten Cheddar Curtains (ZERO `rbox`!)
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.28,
      z: -2.45,
      w: 8.85,
      h: 7.82,
      d: 1.28,
      rx: Math.PI - 0.14,
      dome: 0.45,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
    });

    b.sym((s) => {
      // Flush seared-bacon latissimus muscle bands anchoring the brioche carapace naturally into the flank bridge (no outer duct-tape straps!)
      for (let strip = 0; strip < 2; strip++) {
        const yOff = 1.85 + strip * 2.45;
        pushSweptTube(
          b,
          [
            [s * 2.85, yOff - 0.15, -2.55],
            [s * 4.35, yOff + 0.18, -2.15],
            [s * 4.18, yOff + 0.25, -0.85],
          ],
          () => 0.46,
          {
            tubularSegs: 9,
            radialSegs: 7,
            sx: 1.45,
            sy: 0.34,
            color: (u, sa) => (Math.sin(u * 14 + sa * 3) > 0.24 ? PAL.baconFat : PAL.bacon),
            tile: 13,
            matClass: 2,
            flex: 1.42,
          }
        );
      }
      // Gravity-draped molten cheddar curtains wrapping organically over the shell bridge corners!
      pushDrapedMeltedCheese(b, {
        x: s * 3.72,
        y: 6.15,
        z: -3.78,
        w: 2.65,
        h: 2.45,
        d: 0.76,
        rx: -0.22,
        ry: s * 0.28,
        rz: s * 0.36,
        drapeDrop: 0.95,
        cheeseHex: PAL.cheese,
        hotHex: PAL.boilSeam,
      });
      pushDrapedMeltedCheese(b, {
        x: s * 3.72,
        y: 1.15,
        z: -3.58,
        w: 2.55,
        h: 2.35,
        d: 0.72,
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
      y: 3.35,
      z: -3.62,
      w: 8.35,
      h: 7.25,
      d: 0.58,
      rx: -0.14,
      drapeDrop: 0.65,
      cheeseHex: PAL.cheese,
      hotHex: PAL.boilSeam,
      flex: 2.68,
    });

    // DECK 2: Vaulted Middle Club Brioche Dome + Juicy Heirloom Tomato Medallions + Draped Molten Seam 2
    pushArtisanLoafDome(b, {
      x: 0,
      y: 3.45,
      z: -4.18,
      w: 8.65,
      h: 7.55,
      d: 1.18,
      rx: Math.PI - 0.14,
      dome: 0.52,
      crustHex: PAL.crust,
      toastHex: PAL.toast,
      crumbHex: PAL.crumb,
    });
    b.sym((s) => {
      for (const ty of [1.85, 4.95]) {
        b.cyl('tomato', 2.08, 2.08, 0.76, 14, s * 2.55, ty, -4.95 - (ty - 1.85) * 0.12, Math.PI / 2 - 0.14, 0, 0);
        b.cyl('tomatoGel', 1.52, 1.52, 0.8, 12, s * 2.55, ty, -4.96 - (ty - 1.85) * 0.12, Math.PI / 2 - 0.14, 0, 0);
      }
      b.cyl('tomato', 1.85, 1.85, 0.72, 14, s * 1.65, 6.55, -5.08, Math.PI / 2 - 0.14, 0, 0);
    });
    pushDrapedMeltedCheese(b, {
      x: 0,
      y: 3.55,
      z: -5.22,
      w: 8.18,
      h: 7.05,
      d: 0.58,
      rx: -0.14,
      drapeDrop: 0.72,
      cheeseHex: PAL.cheese,
      hotHex: PAL.boilSeam,
      flex: 2.72,
    });

    torso.add(buildChar(b, true));

    // Articulated Lateral Bellows Boiler Valves (`flankValveL` / `flankValveR` — hissing respiratory shell-bridge vents!)
    for (const [s, vNode] of /** @type {const} */ ([[1, flankValveL], [-1, flankValveR]])) {
      vNode.position.set(s * 4.32, 2.85, -0.42);
      const vb = new Builder(PAL);
      pushOrganicScute(vb, {
        x: s * 0.22,
        y: 0,
        z: 0,
        w: 0.62,
        h: 2.25,
        d: 1.15,
        ry: s * 1.32,
        keel: 0.36,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      vb.flex(2.88).ball('boilSeam', 0.58, 1, 0, 0, 0.12, 0.55, 1.75, 0.85).flex(0);
      vNode.add(buildChar(vb, false));
      torso.add(vNode);
    }
  }

  const { deckGlows, carapace, spire } = buildTortoiseBanquetShellExtras(torso, buildChar, PAL, regSpring);

  // 5. DEEPLY SOCKETED BOWED CRUSHER FORELIMBS (Zero protruding shoulder balls!)
  const shoulderAnchorL = measureSurfaceSocket(torso, [0, 4.35, 0.65], [1, 0.08, 0.22], 0.72, 0.78);

  /** @param {1 | -1} side */
  const makeForelimb = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(3.38, Math.abs(shoulderAnchorL[0])), 4.45, 1.02);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.42, ry: 1.35, rz: 1.42, topHex: PAL.shellRim, botHex: PAL.scaleMid, kind: 'shoulder' });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0, 0],
          [side * 0.52, -1.62, 0.2],
          [side * 0.64, -3.18, 0.28],
        ],
        r0: 1.54,
        r1: 1.32,
        muscleAmp: 1.3,
        sulcusColor: PAL.scaleTop,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.scaleLight, clamp(sa * 0.5 + 0.52, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      // Overlapping double-curved keratin digging osteoderms (replaces blocky rbox shoulder cubes!)
      pushOrganicScute(b, {
        x: side * 1.24,
        y: -0.86,
        z: 0.14,
        w: 1.85,
        h: 2.05,
        d: 1.25,
        ry: side * 1.42,
        rz: -side * 0.24,
        keel: 0.36,
        baseHex: PAL.crust,
        ridgeHex: PAL.toast,
      });
      pushOrganicScute(b, {
        x: side * 1.38,
        y: -2.02,
        z: 0.18,
        w: 1.48,
        h: 1.38,
        d: 1.05,
        ry: side * 1.42,
        rz: -side * 0.18,
        keel: 0.34,
        baseHex: PAL.shellRim,
        ridgeHex: PAL.crust,
      });
      // Warm molten-butter vascular suture coursing down the brioche-plated foreleg!
      pushVascularVein(b, {
        pts: [
          [side * 1.05, -0.45, 0.45],
          [side * 1.12, -1.65, 0.52],
          [side * 0.85, -2.75, 0.48],
        ],
        r0: 0.19,
        r1: 0.11,
        baseHex: PAL.toast,
        pulseHex: PAL.butter,
        glow: 0.85,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.58, -3.1, 0.25);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.24, ry: 1.16, rz: 1.24, topHex: PAL.scaleMid, botHex: PAL.scaleTop, ruffAmp: 0.06 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.1, -1.45, 0.35],
          [0, -2.85, 0.65],
        ],
        r0: 1.24,
        r1: 1.06,
        muscleAmp: 1.2,
        sulcusColor: PAL.scaleTop,
        color: (u, sa) => lerpHex(PAL.scaleTop, PAL.scaleMid, clamp(0.55 + sa * 0.35 - u * 0.2, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      for (let k = 0; k < 3; k++) {
        pushOrganicScute(b, {
          x: side * 0.92,
          y: -0.75 - k * 0.72,
          z: 0.32 + k * 0.12,
          w: 1.08,
          h: 0.76,
          d: 0.72,
          ry: side * 1.35,
          baseHex: PAL.shellRim,
          ridgeHex: PAL.crust,
        });
      }
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -2.8, 0.65],
      palmRx: 1.16,
      palmRy: 0.9,
      palmRz: 1.18,
      topHex: PAL.scaleTop,
      botHex: PAL.belly,
      thumbBaseHex: PAL.clawBase,
      fingerBaseHex: PAL.clawBase,
      clawTipHex: PAL.claw,
      fingers: 3,
      fingerSpread: 0.66,
      clawLen: 1.78,
      clawZ: 1.08,
      bankPos: [0, -0.2, 0.35],
    });
    forearm.add(hand);

    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeForelimb(1);
  const armR = makeForelimb(-1);

  // 6. 2-SEGMENT PERISTALTIC OSTEODERM NECK, FLARING BOILER GILL-SPIRACLES, GULAR THROAT SAC & SNAPPER SKULL
  const gillL = new THREE.Group();
  const gillR = new THREE.Group();
  const throatSac = new THREE.Group();
  const tongue = new THREE.Group();

  const neck1 = new THREE.Group();
  neck1.position.set(0, 5.75, 1.15);
  torso.add(neck1);
  {
    const b = new Builder(PAL);
    addJointBulb(b, { rx: 2.15, ry: 1.55, rz: 2.05, topHex: PAL.scaleTop, botHex: PAL.belly, ruffAmp: 0.07 });
    pushSweptTube(
      b,
      [
        [0, -0.1, 0],
        [0, 1.05, 0.38],
        [0, 2.05, 0.72],
      ],
      (u) => 2.08 - u * 0.26,
      {
        tubularSegs: 12,
        radialSegs: 16,
        ribFreq: 6,
        ribAmp: 0.075,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.belly, clamp((sa - 0.15) * 0.9, 0, 1)),
        tile: 2,
        matClass: 1,
        flex: (u) => 3.05 + u * 0.42,
      }
    );
    pushCurvedHorn(b, {
      pts: [[0, 0.75, -1.25], [0, 1.15, -1.85], [0, 1.55, -2.25]],
      r0: 0.44,
      baseHex: PAL.shellRim,
      tipHex: PAL.crust,
    });
    neck1.add(buildChar(b, false));

    // Articulated Flaring Boiler Gill-Spiracle Organs (`gillL` / `gillR`)!
    for (const [s, gNode] of /** @type {const} */ ([[1, gillL], [-1, gillR]])) {
      gNode.position.set(s * 1.72, 1.05, 0.42);
      const gb = new Builder(PAL);
      pushOrganicScute(gb, {
        x: s * 0.22,
        y: 0,
        z: -0.12,
        w: 0.55,
        h: 1.35,
        d: 0.95,
        ry: s * 1.25,
        baseHex: PAL.scaleMid,
        ridgeHex: PAL.shellRim,
      });
      gb.gball('boilSeam', 1.85, 0.34, 1, s * 0.08, 0, 0.12, 0.65, 1.35, 0.85);
      gNode.add(buildChar(gb, false));
      neck1.add(gNode);
    }
  }

  const neck2 = new THREE.Group();
  neck2.position.set(0, 1.85, 0.65);
  neck1.add(neck2);
  {
    const b = new Builder(PAL);
    pushSweptTube(
      b,
      [
        [0, -0.15, -0.05],
        [0, 0.75, 0.35],
        [0, 1.45, 0.68],
      ],
      (u) => 1.82 - u * 0.16,
      {
        tubularSegs: 10,
        radialSegs: 16,
        ribFreq: 5,
        ribAmp: 0.07,
        color: (_u, sa) => lerpHex(PAL.scaleTop, PAL.belly, clamp((sa - 0.15) * 0.9, 0, 1)),
        tile: 2,
        matClass: 1,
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

    // Inflating Molten-Butter Gular Throat-Pouch Organ (`throatSac`)!
    throatSac.position.set(0, 0.52, 1.22);
    const tb = new Builder(PAL);
    pushLoftedOrganism(
      tb,
      10,
      14,
      (u, _ang, ca, sa) => {
        const dome = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const rib = 1 + 0.08 * Math.cos(ca * Math.PI * 5);
        return {
          x: ca * 1.28 * dome * rib,
          y: -0.78 + u * 1.45,
          z: sa * 0.98 * dome * (sa > 0 ? 1.25 : 0.65),
          color: sa > 0.15 ? lerpHex(PAL.belly, PAL.butter, 0.48) : PAL.bellyDeep,
          flex: 2.88,
        };
      },
      { tile: 6, matClass: 2 }
    );
    tb.gball('boilSeam', 1.55, 0.68, 1, 0, -0.05, 0.25, 1.1, 0.85, 0.95);
    throatSac.add(buildChar(tb, false));
    neck2.add(throatSac);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.25, 0.58);
  neck2.add(head);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      18,
      (u, _ang, ca, sa) => {
        const z = -1.15 + u * 4.7;
        const prof = Math.sin(clamp(u * 1.08, 0.04, 0.98) * Math.PI);
        const snoutTaper = u > 0.55 ? 1 - (u - 0.55) * 0.68 : 1;
        const browFlare = u > 0.32 && u < 0.74 && sa > 0.22 ? 0.44 : 0;
        const rx = 2.18 * prof * snoutTaper + browFlare;
        const ry = 1.58 * prof * (u > 0.6 ? 0.84 : 1);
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
        pts: [[s * 0.72, 2.1, 2.3], [s * 1.85, 2.26, 1.35], [s * 2.52, 2.68, -0.62]],
        r0: 0.5,
        r1: 0.16,
        baseHex: PAL.shellRim,
        tipHex: PAL.crust,
      });
      b.ball(PAL.pupil, 0.16, 1, s * 0.44, 1.2, 3.35);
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

    // Bulging Alligator-Snapper Jaw Masseter Jowls (`flex = 1.86` swells on bite/roar!)
    pushJawMasseter(b, {
      x: 1.78,
      y: 0.72,
      z: 0.22,
      rx: 0.72,
      ry: 0.85,
      rz: 0.96,
      topHex: PAL.scaleMid,
      sulcusHex: PAL.scaleTop,
    });
    head.add(buildChar(b, true));
  }
  const { eyeL, eyeR } = buildTrackingEyes(mat, PAL, {
    x: 1.66,
    y: 1.4,
    z: 1.64,
    r: 0.48,
    socketHex: PAL.scaleTop,
    irisKey: 'eye',
    pupilHex: PAL.pupil,
    slitPupil: true,
    yawOut: 0.52,
  });
  head.add(eyeL, eyeR);

  // Heavy Armored Reptilian Eyelids (`eyelidL` / `eyelidR` — blink & narrow into an armored glare!)
  const eyelidL = new THREE.Group();
  const eyelidR = new THREE.Group();
  for (const [s, lid] of /** @type {const} */ ([[1, eyelidL], [-1, eyelidR]])) {
    lid.position.set(s * 1.68, 1.56, 1.64);
    const lb = new Builder(PAL);
    lb.ball('scaleTop', 0.54, 1, 0, 0.08, 0, 0.96, 0.52, 0.98);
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
    b.gball('butter', 2.15, 0.88, 1, 0, 0.22, 0.88, 1.08, 0.66, 1.12);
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
    torsoCore: mkAnchor(torso, 0, 3.3, -0.6),
    chest: mkAnchor(torso, 0, 3.1, 3.38),
    collarL: mkAnchor(torso, 2.85, 5.85, 2.45),
    collarR: mkAnchor(torso, -2.85, 5.85, 2.45),
    shoulderL: mkAnchor(torso, 3.68, 5.05, 2.32),
    shoulderR: mkAnchor(torso, -3.68, 5.05, 2.32),
    ribL: mkAnchor(torso, 3.75, 2.55, 2.48),
    ribR: mkAnchor(torso, -3.75, 2.55, 2.48),
    backRimL: mkAnchor(torso, 4.35, 3.65, -0.15),
    backRimR: mkAnchor(torso, -4.35, 3.65, -0.15),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(head, 0, 0.35, 2.95),
    clawTipL: mkAnchor(armL.hand, 0, -1.15, 0.95),
    clawTipR: mkAnchor(armR.hand, 0, -1.15, 0.95),
    jawTip: mkAnchor(head, 0, 0.15, 3.35),
    tailTip: mkAnchor(tails[4], 0, 0.15, -3.05),
  };

  return {
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 6.62,
      hipOffsetL: [2.92, -0.35, 0.15],
      hipOffsetR: [-2.92, -0.35, 0.15],
      homeL: [3.32, 0, 0.35],
      homeR: [-3.32, 0, 0.35],
      L1,
      L2,
      footH,
      strideLen: 5.9,
      stepHeight: 2.05,
      swayAmp: 0.72,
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
  };
}

// @ts-check
/** Titan 03: Boba Basilisk ("Taro Hydra") 3D Rig — Matched to Title-Screen Artwork. */
import * as THREE from 'three';
import { Builder, createToonMaterial } from '../gfx/build.js';
import { buildTrackingEyes, evalTorsoMuscles, pushAnatomicalFoot, pushCurvedHorn, pushMuscularLimb, pushOrganicScute } from '../gfx/anatomy.js';
import { pushGodzillaDorsalSpines, pushGodzillaLimbMuscleOverlays } from '../gfx/godzilla-detail.js';
import { pushBasiliskGastrostegeAndYCollar, pushTailJointHood } from '../gfx/species-anatomy.js';
import { buildArticulatedClawHand, buildForkedTongue } from '../gfx/anatomy-parts.js';
import { buildBasiliskBobaCupMeshes } from '../gfx/basilisk-cup.js';
import {
  buildBasiliskPearlCollar,
  pushDragonWebbedFin,
  pushGlossyBobaPearl,
  pushHydraHeadDetails,
  pushHydraNeckCrest,
  pushSweptHydraHorns,
} from '../gfx/basilisk-parts.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp, lerp } from '../core/util.js';
import { TITAN_SCALE } from './defeat.js';
import { beginTitanSkin, weldTitanSkin } from './titan-skin.js';
import { BASILISK_SKIN } from './skin-specs.js';

const PAL = {
  taroDeep: 0x421d70,
  taroMid: 0x7b45ba,
  taroBright: 0xa86de0,
  taroLight: 0xd09aff,
  cream: 0xf2dec0,
  creamShade: 0xc2a17b,
  foam: 0xfffdf9,
  cupTea: 0xc696f7,
  cupTeaDeep: 0x9a64de,
  cupRim: 0xe6f8ff,
  iceCube: 0xdcf6ff,
  boba: 0x0c0416,
  bobaCore: 0x0c0416,
  bobaRuby: 0x3b1038,
  bobaGlint: 0xf7e6ff,
  straw: 0xa85ee4,
  strawDark: 0x62269e,
  strawBore: 0x200836,
  goldBright: 0xf8cf58,
  goldFin: 0xe6ac38,
  goldDark: 0x995e1a,
  claw: 0xfbf4e4,
  clawBase: 0xc8ae8c,
  boilCore: 0xe49cff,
  syrup: 0x56214c,
  eye: 0xffae1f,
  pupil: 0x17091c,
  tongue: 0xe63f8c,
  mouth: 0x8a1c63,
};

export function buildBobaBasiliskRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xc864ff, charFlag: 0.34 });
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
    springs.push({ node, restX: node.rotation.x, restY: node.rotation.y, restZ: node.rotation.z, stiffness, damping, linGain, angGain });
  };

  // 1. ATHLETIC DIGITIGRADE WYRM PELVIS
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 8.76, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.52 + u * 3.38;
        const swell = Math.sin(u * Math.PI);
        const ridge = 0.06 * Math.cos(ang * 6) * swell;
        const rx = 2.34 + swell * 0.38 + ridge;
        const rz = 2.08 + swell * 0.38 + ridge;
        const centralStrip = Math.max(0, 1 - Math.abs(ca) * 1.32);
        const bellyT = clamp((sa - 0.36) / 0.44, 0, 1) * centralStrip;
        const hideCol = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(u * 0.65 + 0.25 - sa * 0.14, 0, 1));
        return { x: ca * rx, y, z: sa * rz, color: lerpHex(hideCol, PAL.creamShade, bellyT * 0.94) };
      },
      { tile: 2, matClass: 1, hull: true }
    );
    b.sym((s) => {
      pushGlossyBobaPearl(b, s * 2.06, 0.35, -0.45, 0.34);
      pushGlossyBobaPearl(b, s * 1.72, -0.25, -1.28, 0.3);
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. TALL, LITHE RAPTOR-WYRM HIND LEGS (`L1 = 4.74`, `L2 = 4.42`, `footH = 0.92`)
  const L1 = 4.74;
  const L2 = 4.42;
  const footH = 0.92;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 1.98, -0.35, 0.06);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.62, ry: 1.52, rz: 1.64, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'hip', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.12, 0],
          [side * 0.18, -L1 * 0.48, 0.18],
          [side * 0.06, -L1 - 0.14, 0.05],
        ],
        r0: 1.78,
        r1: 1.44,
        muscleAmp: 0.44,
        sulcusColor: lerpHex(PAL.taroMid, PAL.taroDeep, 0.55),
        color: (u, sa, ca) => {
          const base = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.62 - u * 0.24 + sa * 0.14, 0, 1));
          const innerMedial = clamp((-ca * side - 0.42) * 1.4, 0, 0.56);
          return lerpHex(base, PAL.creamShade, innerMedial);
        },
        tile: 2,
        matClass: 1,
      });
      pushGlossyBobaPearl(b, side * 1.74, -1.24, 0.34, 0.4);
      pushGlossyBobaPearl(b, side * 1.66, -1.94, -0.14, 0.34);
      pushGlossyBobaPearl(b, side * 1.54, -2.56, 0.24, 0.28);
      pushGlossyBobaPearl(b, side * 1.52, -1.68, -0.58, 0.26);
      pushGlossyBobaPearl(b, side * 1.4, -2.92, -0.22, 0.22);
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.32, ry: 1.2, rz: 1.34, topHex: PAL.taroBright, botHex: PAL.taroMid, ruffAmp: 0.05, kind: 'knee', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.06, 0],
          [0, -L2 * 0.52, -0.04],
          [0, -L2 - 0.12, 0.08],
        ],
        r0: 1.46,
        r1: 1.22,
        muscleAmp: 0.4,
        sulcusColor: lerpHex(PAL.taroMid, PAL.taroDeep, 0.55),
        color: (u) => lerpHex(PAL.taroMid, PAL.taroDeep, u * 0.72),
        tile: 2,
        matClass: 1,
      });
      pushOrganicScute(b, { x: 0, y: -0.45, z: 1.38, w: 1.04, h: 1.32, d: 0.34, rx: -0.14, keel: 0.28, baseHex: PAL.taroDeep, ridgeHex: PAL.taroLight });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.14, -1.42, -1.1],
          [side * 0.2, -1.92, -1.6],
          [side * 0.24, -2.48, -1.88],
        ],
        r0: 0.3,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.28, ry: 0.86, rz: 1.3, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.05, kind: 'ankle', tile: 2, matClass: 1 });
      pushAnatomicalFoot(b, {
        footH,
        width: 3.12,
        length: 3.74,
        toes: 4,
        skinTopHex: PAL.taroMid,
        skinPadHex: PAL.creamShade,
        clawBaseHex: PAL.clawBase,
        clawTipHex: PAL.claw,
      });
      ankle.add(buildChar(b, false));
    }
    return { hip, knee, ankle };
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // 3. SLEEK 5-LINK S-CURVED DRAGON TAIL WITH GOLDEN WEBBED FIN-FAN TIP (`tail1..tail5`)
  /** @type {THREE.Group[]} */
  const tails = [];
  const tailLens = [2.45, 2.35, 2.2, 2.05, 2.15];
  const tailRads = [1.86, 1.52, 1.22, 0.94, 0.64];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, -0.1, -2.05);
      pelvis.add(seg);
    } else {
      seg.position.set(0, 0.04, -tailLens[i - 1]);
      tails[i - 1].add(seg);
    }
    const len = tailLens[i];
    const r0 = tailRads[i];
    const r1 = tailRads[Math.min(4, i + 1)] * (i === 4 ? 0.56 : 0.96);
    const b = new Builder(PAL);
    addJointBulb(b, { rx: r0 * 0.96, ry: r0 * 0.88, rz: r0 * 0.96, topHex: PAL.taroMid, botHex: PAL.creamShade, ruffAmp: 0.05 });
    pushSweptTube(
      b,
      [
        [0, 0, 0.16],
        [0, 0.06, -len * 0.52],
        [0, 0.14, -len - 0.34],
      ],
      (u) => lerp(r0, r1, u),
      {
        tubularSegs: 10,
        radialSegs: 12,
        color: (_u, sa) => (sa < -0.26 ? PAL.cream : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(sa * 0.45 + 0.55, 0, 1))),
        tile: 2,
        matClass: 1, hull: true,
        imbricatedEnd: i < 4,
      }
    );
    pushGodzillaDorsalSpines(b, {
      count: 2,
      y0: r0 * 0.72,
      y1: r1 * 0.72,
      z0: -len * 0.25,
      z1: -len * 0.78,
      len: r0 * 1.15,
      r0: r0 * 0.34,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldBright,
    });
    if (i < 4) {
      if (i < 2) {
        b.sym((s) => pushGlossyBobaPearl(b, s * r0 * 0.82, 0.08, -len * 0.5, 0.32 - i * 0.04));
      }
      pushTailJointHood(b, { z: -len * 0.88, r: r1, baseHex: PAL.taroDeep, ridgeHex: PAL.goldFin });
    } else {
      // Wide Jagged Golden Dragon Tail Fin-Fan sweeping boldly up and back (`layer-hydra.png`)
      pushDragonWebbedFin(b, PAL, {
        r0: 0.22,
        r1: 0.04,
        thickness: 0.075,
        rays: [
          [[0, 0.34, -len * 0.4], [0, 1.65, -len - 0.55], [0, 2.75, -len - 1.55]],
          [[0, 0.24, -len * 0.62], [0.24, 0.96, -len - 1.25], [0.46, 1.55, -len - 2.48]],
          [[0, 0.14, -len * 0.84], [0, 0.22, -len - 1.35], [0, 0.24, -len - 2.65]],
          [[0, 0.02, -len * 0.72], [-0.24, -0.54, -len - 1.12], [-0.42, -0.96, -len - 2.15]],
        ],
      });
    }
    seg.add(buildChar(b, i < 2));
    tails.push(seg);
  }

  // 4. ATHLETIC WYRM WAIST & TORSO WITH CONTINUOUS CREAM VENTRAL PLATES + CEREMONIAL PEARL COLLAR
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.38, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      16,
      24,
      (u, ang, ca, sa) => {
        const y = -1.04 + u * 3.74;
        const barrel = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const swell = Math.sin(u * Math.PI) * 0.18;
        const dorsalBridge = sa < -0.1 ? Math.pow(-sa, 1.35) * 0.3 * u : 0;
        const ridge = 0.045 * Math.cos(ang * 8) * barrel;
        const bellyT = clamp((sa - 0.34) / 0.42, 0, 1) * Math.max(0, 1 - Math.abs(ca) * 1.15);
        const hideCol = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.42 + u * 0.14 + (sa < 0 ? 0.18 : 0.06), 0, 1));
        return {
          x: ca * (2.24 + swell * 0.28 + u * 0.28 + ridge),
          y,
          z: sa * (2.06 + swell * 0.22 + u * 0.26 + dorsalBridge + ridge),
          color: lerpHex(hideCol, PAL.cream, bellyT),
          flex: bellyT > 0.28 ? 2.15 : 1.3,
        };
      },
      { tile: 2, matClass: 1, hull: true }
    );
    pushBasiliskGastrostegeAndYCollar(b, PAL, 'waist');
    lowerSpine.add(buildChar(b, false));
  }

  /** @type {THREE.Object3D[]} */
  const deckGlows = [];
  const torso = new THREE.Group();
  torso.position.set(0, 1.9, 0);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      26,
      32,
      (u, ang, ca, sa) => {
        const y = -0.96 + u * 8.4;
        const flare = Math.pow(Math.sin(clamp(u * 0.92 + 0.04, 0.04, 0.96) * Math.PI), 0.85);
        const dorsalSaddle = sa < 0 ? Math.pow(-sa, 1.4) * 0.82 * flare : 0;
        const bellyRib = sa > 0.36 ? 0.13 * Math.sin(u * Math.PI * 12) : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 0.28, abAmp: 0.14, serratusAmp: 0.18, latAmp: 0.5 });
        const rx = 2.6 + flare * 1.06 + mus.dr * 0.32;
        const rz = 2.28 + flare * 0.56 + dorsalSaddle + bellyRib + mus.dr * 0.34;
        let color = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.42 + u * 0.48 + (sa < 0 ? 0.18 : 0.08), 0, 1));
        if (u < 0.76 && sa > 0.34 && Math.abs(ca) < 0.84) {
          const gastroSeam = Math.abs(Math.sin(u * Math.PI * 11)) < 0.12;
          color = gastroSeam ? PAL.creamShade : lerpHex(PAL.creamShade, PAL.cream, clamp((sa - 0.34) * 1.65, 0, 1));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.34, color, flex: mus.flex * 0.48 };
      },
      { tile: 2, matClass: 1, hull: true }
    );
    pushBasiliskGastrostegeAndYCollar(b, PAL);

    // Sawtooth golden-caramel dorsal crest plates along the lower back into tail
    for (let k = 0; k < 4; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: 0.12 + k * 1.08,
        z: -2.84 - Math.sin((k / 3) * Math.PI) * 0.38,
        w: 1.04 - k * 0.06,
        h: 1.18,
        d: 1.08,
        rx: Math.PI + 0.14,
        keel: 0.56,
        baseHex: PAL.goldDark,
        ridgeHex: PAL.goldBright,
        rimHex: PAL.taroDeep,
        tile: 2,
      });
    }
    torso.add(buildChar(b, true));

    for (let i = 0; i < 3; i++) {
      const gb = new Builder(PAL);
      gb.gball('boilCore', 1.14, 0.24, 1, 0, 2.25 + i * 1.55, 2.66 + i * 0.06, 1.08, 0.2, 0.24);
      const gm = buildChar(gb, false);
      gm.visible = false;
      torso.add(gm);
      deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
    }
  }

  // BREAKABLE ZONE 2 (`pearls`): Gold-Bezeled Boba Pearl Collar Necklace & Flush Shoulder Pearl Clusters
  const pearlCollar = buildBasiliskPearlCollar(torso, buildChar, PAL);

  // 5. BREAKABLE ZONE 1 (`cauldron`): TILTED BOBA TEA CUP + SNOW-WHITE FOAM + STRIPED STRAW
  const cauldronPivot = new THREE.Group();
  cauldronPivot.position.set(0, 2.25, -1.42);
  cauldronPivot.rotation.x = -0.58;
  cauldronPivot.scale.set(1.3, 1.36, 1.3);
  torso.add(cauldronPivot);
  const { cauldron, cauldronFoam, strawOrgan, cauldronPearls } = buildBasiliskBobaCupMeshes(cauldronPivot, buildChar, PAL, mat.userData);

  // 6. LEANER, AGILE DRACONIC FORELIMBS (clean silhouette leaving cream chest plates visible!)
  const shoulderSocketL = measureSurfaceSocket(torso, [0, 5.65, 0.45], [1, 0.08, 0.1], 0.65, 0.88);

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(2.42, Math.abs(shoulderSocketL[0]) - 0.22), 5.64, 0.66);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.12, ry: 1.06, rz: 1.12, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'shoulder', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0.08, 0],
          [side * 0.24, -1.68, 0.14],
          [side * 0.28, -3.38, 0.22],
        ],
        r0: 1.14,
        r1: 0.92,
        muscleAmp: 0.3,
        sulcusColor: lerpHex(PAL.taroMid, PAL.taroDeep, 0.55),
        color: (u, sa) => lerpHex(PAL.taroDeep, lerpHex(PAL.taroBright, PAL.taroMid, u * 0.72), clamp(sa * 0.38 + 0.56, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushGlossyBobaPearl(b, side * 1.16, 0.08, 0.16, 0.42);
      pushGlossyBobaPearl(b, side * 1.24, -0.56, -0.18, 0.34);
      pushGlossyBobaPearl(b, side * 1.18, -1.12, 0.32, 0.28);
      pushGlossyBobaPearl(b, side * 1.14, -0.44, -0.62, 0.24);
      pushGlossyBobaPearl(b, side * 1.08, -1.48, -0.18, 0.2);
      pushCurvedHorn(b, {
        pts: [
          [side * 0.86, -1.32, -0.14],
          [side * 1.18, -1.64, -0.44],
          [side * 1.44, -1.98, -0.78],
        ],
        r0: 0.24,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.28, -3.32, 0.22);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 0.98, ry: 0.92, rz: 0.98, topHex: PAL.taroMid, botHex: PAL.taroDeep, kind: 'elbow', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.06, -1.58, 0.26],
          [0, -3.18, 0.44],
        ],
        r0: 0.98,
        r1: 0.78,
        muscleAmp: 0.28,
        sulcusColor: lerpHex(PAL.taroMid, PAL.taroDeep, 0.55),
        color: (u, sa) => lerpHex(PAL.taroDeep, lerpHex(PAL.taroBright, PAL.taroMid, 0.5 + u * 0.48), clamp(0.58 + sa * 0.3 - u * 0.16, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushGlossyBobaPearl(b, side * 0.96, -1.26, 0.24, 0.26);
      pushGlossyBobaPearl(b, side * 0.92, -1.84, 0.14, 0.22);
      pushGlossyBobaPearl(b, side * 0.84, -2.36, 0.28, 0.18);
      // Dual pale sharp elbow spurs matching title-screen illustration
      pushCurvedHorn(b, {
        pts: [
          [side * 0.48, -0.36, -0.48],
          [side * 0.86, -0.42, -0.96],
          [side * 1.18, -0.48, -1.42],
        ],
        r0: 0.24,
        r1: 0.03,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.46, -0.82, -0.44],
          [side * 0.74, -1.08, -0.88],
          [side * 0.94, -1.36, -1.26],
        ],
        r0: 0.2,
        r1: 0.03,
        baseHex: PAL.clawBase,
        tipHex: PAL.claw,
      });
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.12, 0.44],
      palmRx: 0.92,
      palmRy: 0.74,
      palmRz: 0.96,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      thumbBaseHex: PAL.taroDeep,
      fingerBaseHex: PAL.taroMid,
      clawTipHex: PAL.claw,
      fingers: 4,
      fingerSpread: 0.72,
      clawLen: 1.62,
      clawZ: 0.08,
      bankPos: [0, -0.26, 0.46],
    });
    forearm.add(hand);
    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // 7. THREE SLENDER, SEPARATED S-CURVED HYDRA NECKS & FIERCE DRAGON HEADS
  /** @type {THREE.Group[]} */
  const hoodLList = [];
  /** @type {THREE.Group[]} */
  const hoodRList = [];
  /** @type {THREE.Group[]} */
  const tongueList = [];
  /** @type {THREE.Group[]} */
  const venomSacList = [];

  /**
   * Build one slender 2-segment S-curved dragon neck, deeply-scalloped ear-fins, Z-kinked purple horns & fierce skull.
   * @param {number} ox @param {number} oy @param {number} oz
   * @param {number} baseYaw @param {number} basePitch @param {number} scale
   * @param {boolean} isCenter @param {0 | 1 | -1} sideSign
   */
  const makeHydraHeadChain = (ox, oy, oz, baseYaw, basePitch, scale, isCenter, sideSign) => {
    const n1Len = (isCenter ? 3.95 : 3.15) * scale;
    const n2Len = (isCenter ? 3.35 : 2.75) * scale;
    const x1End = (isCenter ? 0 : sideSign * 0.72) * scale;
    const z1End = (isCenter ? -0.96 : -0.34) * scale;
    const x2End = (isCenter ? 0 : sideSign * 0.42) * scale;
    const z2End = (isCenter ? 1.44 : 1.08) * scale;
    const n1R0 = (isCenter ? 0.94 : 0.88) * scale;
    const n1R1 = (isCenter ? 0.76 : 0.72) * scale;
    const n2R1 = (isCenter ? 0.62 : 0.58) * scale;

    const n1 = new THREE.Group();
    n1.position.set(ox, oy, oz);
    n1.rotation.set(basePitch, baseYaw, 0);
    torso.add(n1);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: n1R0 * 1.04, ry: n1R0 * 0.96, rz: n1R0 * 1.04, topHex: PAL.taroBright, botHex: PAL.taroMid, kind: 'neck' });
      pushSweptTube(
        b,
        [
          [0, -0.18, 0],
          [x1End * 0.48, n1Len * 0.48, (isCenter ? -0.54 : -0.22) * scale],
          [x1End, n1Len + 0.36, z1End],
        ],
        (u) => lerp(n1R0, n1R1, u),
        {
          tubularSegs: 16,
          radialSegs: 18,
          ribFreq: 12,
          ribAmp: 0.048,
          imbricatedEnd: true,
          color: (u, sa) => {
            if (-sa > 0.2) return Math.abs(Math.sin(u * Math.PI * 11)) < 0.14 ? PAL.creamShade : PAL.cream;
            return lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.55 + sa * 0.32, 0, 1));
          },
          tile: 2,
          matClass: 1, hull: true,
          upHint: [0, 0, -1],
          flex: (u) => 3.05 + u * 0.42,
        }
      );
      pushHydraNeckCrest(b, PAL, n1Len, n1R0, n1R1, scale, z1End, x1End);
      n1.add(buildChar(b, isCenter));
    }

    const n2 = new THREE.Group();
    n2.position.set(x1End, n1Len, z1End);
    n1.add(n2);
    {
      const b = new Builder(PAL);
      // Seamless deep overlap from y = -0.30 (`n1` imbricated end tucks cleanly inside) — ZERO pinched polar sphere!
      pushSweptTube(
        b,
        [
          [0, -0.3, 0],
          [x2End * 0.5, n2Len * 0.5, z2End * 0.48],
          [x2End, n2Len + 0.18, z2End],
        ],
        (u) => lerp(n1R1, n2R1, u),
        {
          tubularSegs: 14,
          radialSegs: 18,
          ribFreq: 11,
          ribAmp: 0.048,
          imbricatedEnd: true,
          color: (u, sa) => {
            if (-sa > 0.2) return Math.abs(Math.sin(u * Math.PI * 10)) < 0.14 ? PAL.creamShade : PAL.cream;
            return lerpHex(PAL.taroMid, PAL.taroLight, clamp(0.52 + sa * 0.28, 0, 1));
          },
          tile: 2,
          matClass: 1, hull: true,
          upHint: [0, 0, -1],
          flex: (u) => 3.48 + u * 0.42,
        }
      );
      pushHydraNeckCrest(b, PAL, n2Len, n1R1, n2R1, scale, z2End, x2End);
      n2.add(buildChar(b, false));
    }

    const hd = new THREE.Group();
    hd.position.set(x2End, n2Len, z2End);
    n2.add(hd);
    const brw = new THREE.Group();
    brw.position.set(0, 1.38 * scale, 1.15 * scale);
    hd.add(brw);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.16 * scale, ry: 1.08 * scale, rz: 1.14 * scale, topHex: PAL.taroBright, botHex: PAL.taroMid, ruffAmp: 0.04 });
      // Fierce short chiseled angular dragon skull (`z = -0.78..+2.72 * scale`)
      pushLoftedOrganism(
        b,
        14,
        18,
        (u, _ang, ca, sa) => {
          const z = -0.78 * scale + u * 3.5 * scale;
          const cheekFlare = u > 0.16 && u < 0.44 ? 1.24 : 1.0;
          const taper = (u < 0.3 ? Math.sin((u / 0.3) * Math.PI * 0.5) * 1.1 : 1.1 - (u - 0.3) * 0.96) * cheekFlare;
          const rx = 1.18 * scale * Math.max(0.28, taper);
          const snoutUp = u > 0.78 ? (u - 0.78) * 0.85 * scale : 0;
          const stepDown = u > 0.42 ? (u - 0.42) * 0.24 * scale : 0;
          const ry = (1.12 - u * 0.42) * scale * (sa < 0 ? 0.5 : sa > 0.45 ? 0.86 : 1.0);
          return {
            x: ca * rx,
            y: (0.78 - stepDown) * scale + snoutUp + sa * ry,
            z,
            color: lerpHex(PAL.taroDeep, PAL.taroLight, clamp(sa * 0.45 + 0.54, 0, 1)),
          };
        },
        { tile: 2, matClass: 1 }
      );
      pushHydraHeadDetails(b, PAL, scale);
      hd.add(buildChar(b, isCenter));

      // Sweeping Crescent Scalloped Golden Wing-Ear Fins (`hoodL` / `hoodR`) rising gracefully behind each head
      for (const s of /** @type {const} */ ([1, -1])) {
        const hood = new THREE.Group();
        hood.position.set(s * 1.04 * scale, 0.82 * scale, -0.05 * scale);
        const hb = new Builder(PAL);
        pushDragonWebbedFin(hb, PAL, {
          r0: 0.16 * scale,
          r1: 0.03 * scale,
          thickness: 0.05 * scale,
          rays: [
            [[s * 0.04 * scale, 0.4 * scale, -0.04 * scale], [s * 0.64 * scale, 1.32 * scale, -1.24 * scale], [s * 1.18 * scale, 2.35 * scale, -2.42 * scale]],
            [[s * 0.08 * scale, 0.04 * scale, -0.12 * scale], [s * 0.72 * scale, 0.88 * scale, -1.32 * scale], [s * 1.26 * scale, 1.88 * scale, -2.48 * scale]],
            [[s * 0.06 * scale, -0.24 * scale, -0.16 * scale], [s * 0.58 * scale, 0.42 * scale, -1.16 * scale], [s * 1.02 * scale, 1.32 * scale, -2.06 * scale]],
          ],
        });
        hood.add(buildChar(hb, false));
        hd.add(hood);
        if (s > 0) hoodLList.push(hood);
        else hoodRList.push(hood);
      }

      const bb = new Builder(PAL);
      bb.sym((s) =>
        pushOrganicScute(bb, {
          x: s * 0.84 * scale,
          y: -0.02 * scale,
          z: 0.04 * scale,
          w: 0.96 * scale,
          h: 0.32 * scale,
          d: 1.02 * scale,
          rx: 0.2,
          rz: -s * 0.42,
          keel: 0.42,
          baseHex: PAL.taroDeep,
          ridgeHex: PAL.taroBright,
        })
      );
      brw.add(buildChar(bb, false));

      // ONLY the 2 sharp angular Z-kinked lavender horns mounted cleanly in `strawPivot`
      const strawPivot = new THREE.Group();
      const sb = new Builder(PAL);
      pushSweptHydraHorns(sb, PAL, scale);
      strawPivot.add(buildChar(sb, false));
      hd.add(strawPivot);
      regSpring(strawPivot, 78, 6.8, 0.03, 0.36);
    }

    // Blazing large fiery golden-orange slit eyes cleanly visible under the raised angry brow!
    const eyes = buildTrackingEyes(mat, PAL, {
      x: 0.96 * scale,
      y: 1.02 * scale,
      z: 0.98 * scale,
      r: 0.36 * scale,
      socketHex: PAL.taroDeep,
      irisKey: 'eye',
      pupilHex: PAL.pupil,
      slitPupil: true,
      yawOut: 0.36,
    });
    hd.add(eyes.eyeL, eyes.eyeR);

    const jw = new THREE.Group();
    jw.position.set(0, 0.24 * scale, 0.44 * scale);
    hd.add(jw);
    const venomSac = new THREE.Group();
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 0.98 * scale, ry: 0.56 * scale, rz: 0.94 * scale, topHex: PAL.taroMid, botHex: PAL.cream, ruffAmp: 0.04 });
      pushSweptTube(
        b,
        [
          [0, -0.22 * scale, 0.06 * scale],
          [0, -0.34 * scale, 1.24 * scale],
          [0, 0.08 * scale, 2.38 * scale],
        ],
        (u) => (1.06 - u * 0.5) * scale,
        {
          tubularSegs: 9,
          radialSegs: 10,
          sx: 1.04,
          sy: 0.56,
          color: (_u, sa) => (sa < 0 ? PAL.cream : PAL.mouth),
          tile: 2,
          matClass: 1,
        }
      );
      b.sym((s) => {
        for (let f = 0; f < 4; f++) {
          const fz = (2.14 - f * 0.42) * scale;
          const fx = (0.44 + f * 0.1) * scale;
          const fLen = (f === 0 ? 0.52 : 0.36) * scale;
          pushCurvedHorn(b, {
            pts: [[s * fx, 0.02 * scale, fz], [s * fx, 0.02 * scale + fLen * 0.55, fz + 0.04 * scale], [s * (fx * 0.95), 0.02 * scale + fLen, fz]],
            r0: (f === 0 ? 0.16 : 0.12) * scale,
            r1: 0.02 * scale,
            baseHex: PAL.clawBase,
            tipHex: PAL.claw,
          });
        }
      });
      jw.add(buildChar(b, false));

      venomSac.position.set(0, -0.32 * scale, 0.72 * scale);
      const vb = new Builder(PAL);
      vb.flex(2.55);
      vb.ball('creamShade', 0.38 * scale, 1, 0, 0, 0, 1.0, 0.48, 1.28);
      vb.ball('cream', 0.3 * scale, 1, 0, -0.06 * scale, 0.1 * scale, 0.88, 0.42, 1.12);
      vb.flex(0);
      venomSac.add(buildChar(vb, false));
      jw.add(venomSac);
      venomSacList.push(venomSac);

      const tongue = buildForkedTongue(buildChar, PAL, scale * 0.92, PAL.tongue);
      jw.add(tongue);
      tongueList.push(tongue);
    }

    const muz = new THREE.Object3D();
    muz.position.set(0, -0.14 * scale, 2.18 * scale);
    hd.add(muz);
    return { n1, n2, hd, brw, jw, muz, eyeL: eyes.eyeL, eyeR: eyes.eyeR };
  };

  const centerHead = makeHydraHeadChain(0, 6.45, 0.92, 0, -0.1, 1.0, true, 0);
  const leftHead = makeHydraHeadChain(2.18, 6.02, 0.78, 0.72, 0.16, 0.86, false, 1);
  const rightHead = makeHydraHeadChain(-2.18, 6.02, 0.78, -0.72, 0.16, 0.86, false, -1);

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
    torsoCore: mkAnchor(torso, 0, 3.85, 0.05),
    chest: mkAnchor(torso, 0, 3.8, 2.68),
    collarL: mkAnchor(torso, 2.18, 6.22, 1.98),
    collarR: mkAnchor(torso, -2.18, 6.22, 1.98),
    shoulderL: mkAnchor(torso, 2.75, 5.75, 1.82),
    shoulderR: mkAnchor(torso, -2.75, 5.75, 1.82),
    ribL: mkAnchor(torso, 2.68, 2.95, 1.92),
    ribR: mkAnchor(torso, -2.68, 2.95, 1.92),
    backRimL: mkAnchor(torso, 3.12, 4.05, 0.18),
    backRimR: mkAnchor(torso, -3.12, 4.05, 0.18),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.22),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.22),
    chin: mkAnchor(centerHead.hd, 0, 0.45, 2.15),
    clawTipL: mkAnchor(armL.hand, 0, -1.08, 0.78),
    clawTipR: mkAnchor(armR.hand, 0, -1.08, 0.78),
    jawTip: mkAnchor(centerHead.hd, 0, 0.35, 2.32),
    jawTipL: mkAnchor(leftHead.hd, 0, 0.3, 2.04),
    jawTipR: mkAnchor(rightHead.hd, 0, 0.3, 2.04),
    tailTip: mkAnchor(tails[4], 0, 0.18, -2.5),
  };

  return weldTitanSkin({
    root,
    mat,
    footShadowL,
    footShadowR,
    springs,
    anchors,
    ikSpec: {
      hipY: 8.76,
      hipOffsetL: [1.98, -0.35, 0.06],
      hipOffsetR: [-1.98, -0.35, 0.06],
      homeL: [2.78, 0, 0.34],
      homeR: [-2.78, 0, 0.34],
      L1,
      L2,
      footH,
      strideLen: 7.05,
      stepHeight: 1.68,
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
      neck1: centerHead.n1,
      neck2: centerHead.n2,
      neck: centerHead.n2,
      head: centerHead.hd,
      brow: centerHead.brw,
      jaw: centerHead.jw,
      neckL1: leftHead.n1,
      neckL2: leftHead.n2,
      headL: leftHead.hd,
      browL: leftHead.brw,
      jawL: leftHead.jw,
      neckR1: rightHead.n1,
      neckR2: rightHead.n2,
      headR: rightHead.hd,
      browR: rightHead.brw,
      jawR: rightHead.jw,
      cauldronPivot,
    },
    organs: {
      eyeL: centerHead.eyeL,
      eyeR: centerHead.eyeR,
      extraEyes: [
        [leftHead.eyeL, leftHead.eyeR],
        [rightHead.eyeL, rightHead.eyeR],
      ],
      hoodsL: hoodLList,
      hoodsR: hoodRList,
      tongues: tongueList,
      venomSacs: venomSacList,
      cauldronFoam,
      strawOrgan,
      cauldronPearls,
    },
    muzzleAnchor: centerHead.muz,
    muzzleAnchorL: leftHead.muz,
    muzzleAnchorR: rightHead.muz,
    deckGlows,
    armorMeshes: {
      cauldron,
      pearls: {
        intact: makeGroupProxy([pearlCollar.intact], true),
        damaged: makeGroupProxy([pearlCollar.damaged], false),
        broken: makeGroupProxy([pearlCollar.broken], false),
      },
    },
  }, BASILISK_SKIN);
}

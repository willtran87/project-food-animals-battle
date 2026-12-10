// @ts-check
/** Isometric-Optimized 100% Organic & Culinary 3D Rig for Titan 03: Boba Basilisk ("Taro Hydra"). */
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
import {
  buildArticulatedClawHand,
  buildBasiliskCauldronMeshes,
  buildForkedTongue,
  pushBobaPearl,
  pushStrawHorn,
} from '../gfx/anatomy-parts.js';
import { pushGlandBlister, pushVascularVein } from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb, createFootShadowMesh, measureSurfaceSocket } from './sockets.js';
import { clamp, lerp } from '../core/util.js';

const PAL = {
  taroDeep: 0x4d2182,
  taroMid: 0x7e42c9,
  taroBright: 0xae6ef5,
  taroLight: 0xd39eff,
  cream: 0xf5d9ba,
  creamShade: 0xc99f78,
  foam: 0xfff3de,
  cupTea: 0x9b5de0,
  cupRim: 0xe6c3ff,
  boba: 0x1e081a,
  bobaRuby: 0x6b1b47,
  bobaGlint: 0xf7d6ff,
  straw: 0xc46eff,
  strawDark: 0x6c28a8,
  strawBore: 0x210833,
  goldFin: 0xd98e3e,
  goldDark: 0x8f521c,
  claw: 0xf7eed8,
  clawBase: 0xb89e7d,
  boilCore: 0xe99eff,
  syrup: 0x5c2048,
  eye: 0xffc83d,
  pupil: 0x17091c,
  tongue: 0xd94e7a,
};

import { TITAN_SCALE } from './defeat.js';

export function buildBobaBasiliskRig() {
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xc864ff, charFlag: 0.34 });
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

  const addBobaPearl = pushBobaPearl;
  const addStrawHorn = pushStrawHorn;

  // 1. TALL LITHE DIGITIGRADE WYRM PELVIS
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
        const ridge = 0.08 * Math.cos(ang * 6) * swell;
        const rx = 2.22 + swell * 0.34 + ridge;
        const rz = 1.98 + swell * 0.36 + ridge;
        const isBelly = sa > 0.42;
        const hideCol = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(u * 0.65 + 0.25 - sa * 0.15, 0, 1));
        return {
          x: ca * rx,
          y,
          z: sa * rz,
          color: isBelly ? lerpHex(PAL.creamShade, PAL.cream, clamp(sa, 0, 1)) : hideCol,
        };
      },
      { tile: 2, matClass: 1 }
    );
    b.sym((s) => {
      pushGlandBlister(b, { x: s * 2.18, y: 0.35, z: -0.45, nx: s, ny: 0.2, nz: -0.2, r: 0.44, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      pushGlandBlister(b, { x: s * 1.82, y: -0.25, z: -1.35, nx: s * 0.8, ny: 0.1, nz: -0.5, r: 0.38, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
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
      addJointBulb(b, { rx: 1.16, ry: 1.14, rz: 1.16, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'hip', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.1, 0],
          [side * 0.16, -L1 * 0.48, 0.22],
          [side * 0.06, -L1 - 0.12, 0.05],
        ],
        r0: 1.22,
        r1: 0.96,
        muscleAmp: 1.28,
        sulcusColor: PAL.taroDeep,
        color: (u, sa) => (sa > 0.5 ? PAL.creamShade : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.65 - u * 0.25, 0, 1))),
        tile: 2,
        matClass: 1,
      });
      pushGlandBlister(b, { x: side * 1.08, y: -1.65, z: 0.22, nx: side, ny: 0.1, nz: 0.2, r: 0.38, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.06, ry: 1.02, rz: 1.08, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.07, kind: 'knee', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [0, -L2 * 0.52, -0.04],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 1.02,
        r1: 0.84,
        muscleAmp: 1.22,
        sulcusColor: PAL.taroDeep,
        color: (u) => lerpHex(PAL.taroMid, PAL.taroDeep, u * 0.75),
        tile: 2,
        matClass: 1,
      });
      addBobaPearl(b, 0, -0.95, 0.98, 0.4);
      pushCurvedHorn(b, {
        pts: [
          [side * 0.16, -1.45, -0.82],
          [side * 0.22, -1.95, -1.38],
          [side * 0.26, -2.55, -1.72],
        ],
        r0: 0.34,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      knee.add(buildChar(b, false));
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -L2, 0.08);
    knee.add(ankle);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.14, ry: 0.8, rz: 1.16, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.05, kind: 'ankle', tile: 2, matClass: 1 });
      pushAnatomicalFoot(b, {
        footH,
        width: 2.55,
        length: 3.38,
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

  // 3. 5-LINK PEARL-STUDDED DRAGON TAIL WITH GOLDEN FIN-FAN TIP (`tail1..tail5`)
  /** @type {THREE.Group[]} */
  const tails = [];
  const tailLens = [2.05, 1.95, 1.85, 1.75, 1.85];
  const tailRads = [1.85, 1.52, 1.22, 0.96, 0.74];
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, -0.1, -2.15);
      pelvis.add(seg);
    } else {
      seg.position.set(0, 0.04, -tailLens[i - 1]);
      tails[i - 1].add(seg);
    }
    const len = tailLens[i];
    const r0 = tailRads[i];
    const r1 = tailRads[Math.min(4, i + 1)] * (i === 4 ? 0.58 : 0.96);
    const b = new Builder(PAL);
    addJointBulb(b, { rx: r0 * 0.96, ry: r0 * 0.88, rz: r0 * 0.96, topHex: PAL.taroMid, botHex: PAL.creamShade, ruffAmp: 0.05 });
    pushSweptTube(
      b,
      [
        [0, 0, 0.1],
        [0, 0.04, -len * 0.52],
        [0, 0.1, -len - 0.12],
      ],
      (u) => lerp(r0, r1, u),
      {
        tubularSegs: 10,
        radialSegs: 12,
        color: (_u, sa) => (sa < -0.35 ? PAL.cream : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(sa * 0.5 + 0.55, 0, 1))),
        tile: 2,
        matClass: 1,
      }
    );
    pushCurvedHorn(b, {
      pts: [
        [0, r0 * 0.72, -len * 0.35],
        [0, r0 * 1.18, -len * 0.58],
        [0, r0 * 1.52 - i * 0.06, -len * 0.88],
      ],
      r0: 0.28,
      baseHex: PAL.goldDark,
      tipHex: PAL.goldFin,
    });
    if (i < 4) {
      b.sym((s) => addBobaPearl(b, s * r0 * 0.86, 0.08, -len * 0.5, 0.36 - i * 0.04));
    } else {
      // Flared Golden Dragon Tail Fin-Fan & Giant Boba Pearl Mace Tip!
      addBobaPearl(b, 0, 0.18, -len - 0.35, 0.82);
      b.sym((s) => {
        pushCurvedHorn(b, {
          pts: [
            [s * 0.32, 0.25, -len - 0.15],
            [s * 0.88, 0.52, -len - 0.78],
            [s * 1.38, 0.78, -len - 1.48],
          ],
          r0: 0.34,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
        pushCurvedHorn(b, {
          pts: [
            [s * 0.45, 0.12, -len + 0.05],
            [s * 1.12, 0.22, -len - 0.42],
            [s * 1.65, 0.32, -len - 0.98],
          ],
          r0: 0.28,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
      });
    }
    seg.add(buildChar(b, i < 2));
    tails.push(seg);
  }

  // 4. DEEP HOURGLASS WYRM WAIST (`lowerSpine`) & LITHE KEELED DRACONIC TORSO (ZERO POT-BELLY!)
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.38, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      12,
      22,
      (u, ang, ca, sa) => {
        const y = -0.6 + u * 2.9;
        const pinch = Math.sin(u * Math.PI) * 0.42;
        const ridge = 0.07 * Math.cos(ang * 8);
        const isBelly = sa > 0.42;
        return {
          x: ca * (2.06 - pinch + u * 0.42 + ridge),
          y,
          z: sa * (1.78 - pinch * 0.65 + u * 0.3 + ridge),
          color: isBelly ? PAL.cream : lerpHex(PAL.taroDeep, PAL.taroMid, clamp(u * 0.7 + 0.25, 0, 1)),
          flex: isBelly ? 2.4 : 1.35,
        };
      },
      { tile: 2, matClass: 1 }
    );
    lowerSpine.add(buildChar(b, false));
  }

  /** @type {THREE.Object3D[]} */
  const deckGlows = [];
  /** @type {THREE.Group[]} */
  const pearlIntactList = [];
  /** @type {THREE.Group[]} */
  const pearlDamagedList = [];
  /** @type {THREE.Group[]} */
  const pearlBrokenList = [];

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
        const y = -0.52 + u * 7.95;
        const flare = Math.pow(Math.sin(clamp(u * 0.94, 0.05, 0.96) * Math.PI), 0.9);
        const waistTaper = (1 - u) * 0.42;
        const dorsalSaddle = sa < 0 ? Math.pow(-sa, 1.4) * 0.92 * flare : 0;
        const bellyRib = sa > 0.42 ? 0.14 * Math.sin(u * Math.PI * 13) : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 1.28, abAmp: 1.15, serratusAmp: 1.42, latAmp: 1.45 });
        const rx = 2.38 - waistTaper + flare * 1.12 + mus.dr * 0.58;
        const rz = 2.04 - waistTaper * 0.45 + flare * 0.56 + dorsalSaddle + bellyRib + mus.dr * 0.64;
        let color = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(u * 0.55 + (sa < 0 ? 0.28 : 0.12), 0, 1));
        if (sa > 0.4) {
          const gastroSeam = Math.abs(Math.sin(u * Math.PI * 13)) < 0.14;
          color = gastroSeam ? PAL.creamShade : lerpHex(PAL.creamShade, PAL.cream, clamp((sa - 0.4) * 1.6 - mus.groove * 0.8, 0, 1));
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.taroDeep, clamp(mus.groove * 1.8, 0, 0.75));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.38, color, flex: mus.flex };
      },
      { tile: 2, matClass: 1 }
    );

    pushVascularVein(b, {
      pts: [
        [0, 4.05, -1.88],
        [0, 5.85, -1.05],
        [0, 6.95, 0.85],
      ],
      r0: 0.38,
      r1: 0.24,
      baseHex: PAL.cupTea,
      pulseHex: PAL.boilCore,
      glow: 1.35,
    });
    b.sym((s) => {
      pushVascularVein(b, {
        pts: [
          [s * 0.92, 3.85, -1.78],
          [s * 1.95, 5.25, -0.82],
          [s * 2.18, 6.32, 0.78],
        ],
        r0: 0.3,
        r1: 0.18,
        baseHex: PAL.cupTea,
        pulseHex: PAL.boilCore,
        glow: 1.3,
      });
    });

    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.24,
        y: 5.75,
        z: 2.52,
        w: 1.42,
        h: 0.88,
        d: 0.76,
        ry: -s * 0.42,
        rz: -s * 0.22,
        keel: 0.38,
        baseHex: PAL.taroDeep,
        ridgeHex: PAL.goldFin,
      });
    });
    pushGlandBlister(b, {
      x: 0,
      y: 5.35,
      z: 2.88,
      nx: 0,
      ny: 0.1,
      nz: 1,
      r: 0.58,
      rimHex: PAL.goldFin,
      sacHex: PAL.bobaRuby,
      coreHex: PAL.boba,
    });

    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        const sx = s * (1.92 + k * 0.22);
        const sy = 2.05 + k * 1.32;
        const sz = -1.92 - k * 0.14;
        pushCurvedHorn(b, {
          pts: [
            [sx, sy, sz],
            [sx + s * 0.34, sy + 0.62, sz - 0.38],
            [sx + s * 0.62, sy + 1.24, sz - 0.82],
          ],
          r0: 0.32,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
      }
    });
    torso.add(buildChar(b, true));

    for (let i = 0; i < 3; i++) {
      const gb = new Builder(PAL);
      gb.gball('boilCore', 1.75, 0.62, 1, 0, 2.4 + i * 1.82, 2.75 + i * 0.1, 1.55, 0.38, 0.42);
      const gm = buildChar(gb, false);
      gm.visible = false;
      torso.add(gm);
      deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
    }

    // BREAKABLE ZONE 2 (`pearls`): Sleek Embedded Dermal Tapioca Venom-Gland Osteoderms & Siphon Horns
    const pIn = new THREE.Group();
    {
      const pb = new Builder(PAL);
      pb.sym((s) => {
        pushGlandBlister(pb, { x: s * 3.12, y: 6.05, z: 1.15, nx: s * 0.85, ny: 0.2, nz: 0.45, r: 0.56, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        pushGlandBlister(pb, { x: s * 3.28, y: 4.95, z: 0.35, nx: s * 0.95, ny: 0.1, nz: 0.2, r: 0.52, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        pushGlandBlister(pb, { x: s * 2.95, y: 3.85, z: 1.32, nx: s * 0.8, ny: 0.1, nz: 0.5, r: 0.46, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        addStrawHorn(pb, s * 2.88, 6.95, -0.35, 0.38, 1.85, -0.28, -s * 0.46);
      });
      pIn.add(buildChar(pb, true));
    }
    torso.add(pIn);
    pearlIntactList.push(pIn);

    const pDm = new THREE.Group();
    {
      const db = new Builder(PAL);
      db.sym((s) => db.gball('boilCore', 1.45, 0.54, 1, s * 3.15, 5.6, 0.95, 0.95, 0.55, 0.95));
      pDm.add(buildChar(db, false));
    }
    pDm.visible = false;
    torso.add(pDm);
    pearlDamagedList.push(pDm);

    const pBr = new THREE.Group();
    {
      const bb = new Builder(PAL);
      bb.sym((s) => {
        bb.torus('syrup', 0.52, 0.16, s * 3.08, 5.95, 1.1, 0, s * 1.1, 0, 10);
        bb.cyl('strawDark', 0.36, 0.38, 0.68, 8, s * 2.82, 6.6, -0.28, -0.28, 0, -s * 0.46);
      });
      pBr.add(buildChar(bb, false));
    }
    pBr.visible = false;
    torso.add(pBr);
    pearlBrokenList.push(pBr);
  }

  // 5. BREAKABLE ZONE 1 (`cauldron`): SLEEK VOLCANIC TARO-ROOT DORSAL CALDERA
  const cauldronPivot = new THREE.Group();
  cauldronPivot.position.set(0, 3.45, -2.02);
  cauldronPivot.rotation.x = -0.34;
  torso.add(cauldronPivot);
  cauldronPivot.scale.set(0.84, 0.96, 0.86);

  const { cauldron, cauldronFoam, strawOrgan, cauldronPearls } = buildBasiliskCauldronMeshes(cauldronPivot, buildChar, PAL);

  // 6. LONGER, SINEWY RAPTORIAL DRAGON FORELIMBS
  const shoulderSocketL = measureSurfaceSocket(torso, [0, 5.75, 0.52], [1, 0.08, 0.1], 0.72, 0.92);

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(2.85, Math.abs(shoulderSocketL[0])), 5.82, 0.76);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.04, ry: 1.02, rz: 1.04, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'shoulder', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0, 0],
          [side * 0.32, -2.06, 0.16],
          [side * 0.38, -4.12, 0.24],
        ],
        r0: 1.06,
        r1: 0.86,
        muscleAmp: 1.28,
        sulcusColor: PAL.taroDeep,
        color: (_u, sa) => lerpHex(PAL.taroDeep, PAL.taroBright, clamp(sa * 0.42 + 0.55, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.84, -1.55, -0.12],
          [side * 1.28, -1.88, -0.45],
          [side * 1.62, -2.25, -0.85],
        ],
        r0: 0.32,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.38, -4.08, 0.24);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 0.94, ry: 0.92, rz: 0.94, topHex: PAL.taroMid, botHex: PAL.taroDeep, kind: 'elbow', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.08, -1.94, 0.28],
          [0, -3.88, 0.48],
        ],
        r0: 0.96,
        r1: 0.76,
        muscleAmp: 1.28,
        sulcusColor: PAL.taroDeep,
        color: (u, sa) => lerpHex(PAL.taroDeep, PAL.taroMid, clamp(0.62 + sa * 0.3 - u * 0.18, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushGlandBlister(b, { x: side * 0.84, y: -1.65, z: 0.3, nx: side, ny: 0.1, nz: 0.3, r: 0.34, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.56, -0.92, -0.52],
          [side * 0.88, -1.22, -0.98],
          [side * 1.08, -1.58, -1.42],
        ],
        r0: 0.28,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.82, 0.48],
      palmRx: 1.14,
      palmRy: 0.92,
      palmRz: 1.18,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      thumbBaseHex: PAL.taroDeep,
      fingerBaseHex: PAL.taroMid,
      clawTipHex: PAL.claw,
      fingers: 4,
      fingerSpread: 0.72,
      clawLen: 1.86,
      clawZ: 0.08,
      bankPos: [0, -0.3, 0.52],
    });
    forearm.add(hand);
    return { clavicle, shoulder, forearm, hand, clawBank };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  // 7. THREE INDEPENDENT ARTICULATED SERPENTINE HYDRA NECKS, BOBA-STRAW SKULLS & SNAPPING JAWS
  /** @type {THREE.Group[]} */
  const hoodLList = [];
  /** @type {THREE.Group[]} */
  const hoodRList = [];
  /** @type {THREE.Group[]} */
  const tongueList = [];
  /** @type {THREE.Group[]} */
  const venomSacList = [];

  /**
   * Build one complete 2-segment peristaltic dragon neck + flaring gill-hood + horned Boba-Straw skull + forked-tongue jaw!
   * @param {number} ox @param {number} oy @param {number} oz
   * @param {number} baseYaw @param {number} basePitch @param {number} scale
   * @param {boolean} isCenter
   */
  const makeHydraHeadChain = (ox, oy, oz, baseYaw, basePitch, scale, isCenter) => {
    const n1Len = 2.92 * scale;
    const n2Len = 2.62 * scale;

    const n1 = new THREE.Group();
    n1.position.set(ox, oy, oz);
    n1.rotation.set(basePitch, baseYaw, 0);
    torso.add(n1);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.26 * scale, ry: 1.18 * scale, rz: 1.26 * scale, topHex: PAL.taroBright, botHex: PAL.creamShade, kind: 'neck' });
      pushSweptTube(
        b,
        [
          [0, -0.1, 0],
          [0, n1Len * 0.52, 0.24 * scale],
          [0, n1Len + 0.16, 0.48 * scale],
        ],
        (u) => (1.28 - u * 0.18) * scale,
        {
          tubularSegs: 13,
          radialSegs: 16,
          ribFreq: 7,
          ribAmp: 0.055,
          color: (_u, sa) => (sa > 0.36 ? PAL.cream : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.55 - sa * 0.35, 0, 1))),
          tile: 2,
          matClass: 1,
          flex: (u) => 3.05 + u * 0.42,
        }
      );
      b.sym((s) => addBobaPearl(b, s * 1.04 * scale, n1Len * 0.48, -0.12 * scale, 0.32 * scale));
      pushCurvedHorn(b, {
        pts: [
          [0, n1Len * 0.4, -0.88 * scale],
          [0, n1Len * 0.65, -1.35 * scale],
          [0, n1Len * 0.92, -1.72 * scale],
        ],
        r0: 0.24 * scale,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      n1.add(buildChar(b, isCenter));
    }

    const n2 = new THREE.Group();
    n2.position.set(0, n1Len, 0.46 * scale);
    n1.add(n2);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.16 * scale, ry: 1.1 * scale, rz: 1.16 * scale, topHex: PAL.taroBright, botHex: PAL.cream, ruffAmp: 0.06, kind: 'neck' });
      pushSweptTube(
        b,
        [
          [0, -0.08, 0],
          [0, n2Len * 0.54, 0.28 * scale],
          [0, n2Len + 0.14, 0.52 * scale],
        ],
        (u) => (1.12 - u * 0.15) * scale,
        {
          tubularSegs: 12,
          radialSegs: 16,
          ribFreq: 5,
          ribAmp: 0.055,
          color: (_u, sa) => (sa > 0.36 ? PAL.cream : lerpHex(PAL.taroMid, PAL.taroLight, clamp(0.5 - sa * 0.3, 0, 1))),
          tile: 2,
          matClass: 1,
          flex: (u) => 3.48 + u * 0.42,
        }
      );
      pushCurvedHorn(b, {
        pts: [
          [0, n2Len * 0.38, -0.92 * scale],
          [0, n2Len * 0.64, -1.35 * scale],
          [0, n2Len * 0.9, -1.68 * scale],
        ],
        r0: 0.24 * scale,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      n2.add(buildChar(b, false));
    }

    const hd = new THREE.Group();
    hd.position.set(0, n2Len, 0.46 * scale);
    n2.add(hd);
    const brw = new THREE.Group();
    brw.position.set(0, 1.25 * scale, 1.55 * scale);
    hd.add(brw);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.48 * scale, ry: 1.28 * scale, rz: 1.48 * scale, topHex: PAL.taroBright, botHex: PAL.taroMid, ruffAmp: 0.05 });
      pushLoftedOrganism(
        b,
        14,
        18,
        (u, _ang, ca, sa) => {
          const z = -0.85 * scale + u * 4.15 * scale;
          const taper = u < 0.45 ? 1 + u * 0.22 : 1.1 - (u - 0.45) * 0.88;
          const rx = 1.62 * scale * taper;
          const ry = (1.28 - u * 0.42) * scale * (sa < 0 ? 0.65 : 1.05);
          return {
            x: ca * rx,
            y: (0.72 - u * 0.16) * scale + sa * ry,
            z,
            color: lerpHex(PAL.taroDeep, PAL.taroLight, clamp(sa * 0.45 + 0.55, 0, 1)),
          };
        },
        { tile: 2, matClass: 1 }
      );

      b.sym((s) => {
        addBobaPearl(b, s * 0.58 * scale, 1.62 * scale, 0.85 * scale, 0.28 * scale);
        b.ball('pupil', 0.11 * scale, 0, s * 0.38 * scale, 0.72 * scale, 3.08 * scale);
        // Twin swept golden dragon horns
        pushCurvedHorn(b, {
          pts: [
            [s * 1.05 * scale, 1.22 * scale, 0.15 * scale],
            [s * 1.62 * scale, 1.75 * scale, -0.85 * scale],
            [s * 2.12 * scale, 2.34 * scale, -1.92 * scale],
          ],
          r0: 0.36 * scale,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
        // Curved hollow-ground upper dragon fangs (no 5-sided cones!)
        pushCurvedHorn(b, {
          pts: [
            [s * 0.78 * scale, 0.32 * scale, 2.38 * scale],
            [s * 0.8 * scale, -0.02 * scale, 2.42 * scale],
            [s * 0.76 * scale, -0.36 * scale, 2.35 * scale],
          ],
          r0: 0.22 * scale,
          baseHex: PAL.clawBase,
          tipHex: PAL.claw,
        });
        pushCurvedHorn(b, {
          pts: [
            [s * 0.94 * scale, 0.36 * scale, 1.65 * scale],
            [s * 0.96 * scale, 0.05 * scale, 1.68 * scale],
            [s * 0.92 * scale, -0.24 * scale, 1.62 * scale],
          ],
          r0: 0.18 * scale,
          baseHex: PAL.clawBase,
          tipHex: PAL.claw,
        });
      });
      pushJawMasseter(b, {
        x: 1.38 * scale,
        y: 0.65 * scale,
        z: 0.25 * scale,
        rx: 0.56 * scale,
        ry: 0.68 * scale,
        rz: 0.78 * scale,
        topHex: PAL.taroBright,
        sulcusHex: PAL.taroDeep,
      });
      hd.add(buildChar(b, isCenter));

      // Articulated Flaring Cobra/Basilisk Gill-Hood Frills (`hoodL` / `hoodR`)!
      for (const s of /** @type {const} */ ([1, -1])) {
        const hood = new THREE.Group();
        hood.position.set(s * 1.32 * scale, 0.62 * scale, -0.15 * scale);
        const hb = new Builder(PAL);
        pushOrganicScute(hb, {
          x: s * 0.52 * scale,
          y: 0.05 * scale,
          z: -0.52 * scale,
          w: 1.25 * scale,
          h: 1.55 * scale,
          d: 0.45 * scale,
          ry: s * 0.85,
          rz: -s * 0.28,
          keel: 0.42,
          baseHex: PAL.taroMid,
          ridgeHex: PAL.goldFin,
        });
        pushCurvedHorn(hb, {
          pts: [
            [s * 0.25 * scale, 0.15 * scale, -0.25 * scale],
            [s * 0.88 * scale, 0.28 * scale, -0.82 * scale],
            [s * 1.48 * scale, 0.42 * scale, -1.45 * scale],
          ],
          r0: 0.26 * scale,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
        hood.add(buildChar(hb, false));
        hd.add(hood);
        if (s > 0) hoodLList.push(hood);
        else hoodRList.push(hood);
      }

      // Sculpted Dragon Supraorbital Brow Scutes (replaces boxy rbox brow cubes!)
      const bb = new Builder(PAL);
      bb.sym((s) =>
        pushOrganicScute(bb, {
          x: s * 0.86 * scale,
          y: 0.04 * scale,
          z: 0,
          w: 1.02 * scale,
          h: 0.36 * scale,
          d: 1.08 * scale,
          rx: 0.12,
          rz: -s * 0.22,
          baseHex: PAL.taroDeep,
          ridgeHex: PAL.taroBright,
        })
      );
      brw.add(buildChar(bb, false));

      // Signature Cranial Boba-Straw Horn (spring-mounted!)
      const strawPivot = new THREE.Group();
      strawPivot.position.set(0, 1.55 * scale, 0.42 * scale);
      const sb = new Builder(PAL);
      addStrawHorn(sb, 0, 0.92 * scale, -0.15 * scale, 0.42 * scale, 2.15 * scale, -0.22, 0);
      if (isCenter) {
        sb.sym((s) => addStrawHorn(sb, s * 0.68 * scale, 0.72 * scale, -0.45 * scale, 0.28 * scale, 1.55 * scale, -0.38, -s * 0.28));
      }
      strawPivot.add(buildChar(sb, false));
      hd.add(strawPivot);
      regSpring(strawPivot, 78, 6.8, 0.03, 0.36);
    }

    /** @type {{ eyeL: THREE.Group | null, eyeR: THREE.Group | null }} */
    let eyes = { eyeL: null, eyeR: null };
    if (isCenter) {
      const builtEyes = buildTrackingEyes(mat, PAL, {
        x: 1.24 * scale,
        y: 0.96 * scale,
        z: 1.42 * scale,
        r: 0.42 * scale,
        socketHex: PAL.taroDeep,
        irisKey: 'eye',
        pupilHex: PAL.pupil,
        slitPupil: true,
        yawOut: 0.48,
      });
      hd.add(builtEyes.eyeL, builtEyes.eyeR);
      eyes = builtEyes;
    } else {
      // Merge lateral Hydra head eyes onto `hd` (zero extra draw-call overhead while keeping glowing amber dragon irises!)
      const eb = new Builder(PAL);
      eb.sym((s) => {
        eb.gball('eye', 1.95, 0.44 * scale, 1, s * 1.24 * scale, 0.96 * scale, 1.42 * scale, 0.76, 0.86, 1.08);
        eb.ball('pupil', 0.17 * scale, 0, s * 1.5 * scale, 0.96 * scale, 1.54 * scale, 0.34, 1.28, 0.52);
      });
      hd.add(buildChar(eb, false));
    }

    const jw = new THREE.Group();
    jw.position.set(0, 0.2 * scale, 0.55 * scale);
    hd.add(jw);
    const venomSac = new THREE.Group();
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.22 * scale, ry: 0.68 * scale, rz: 1.12 * scale, topHex: PAL.taroMid, botHex: PAL.cream, ruffAmp: 0.04 });
      pushSweptTube(
        b,
        [
          [0, -0.22 * scale, 0.1 * scale],
          [0, -0.34 * scale, 1.48 * scale],
          [0, -0.06 * scale, 2.68 * scale],
        ],
        (u) => (1.28 - u * 0.64) * scale,
        {
          tubularSegs: 9,
          radialSegs: 10,
          sx: 1.12,
          sy: 0.62,
          color: (_u, sa) => (sa < 0 ? PAL.cream : PAL.taroMid),
          tile: 2,
          matClass: 1,
        }
      );
      b.sym((s) =>
        pushCurvedHorn(b, {
          pts: [
            [s * 0.68 * scale, -0.04 * scale, 2.1 * scale],
            [s * 0.7 * scale, 0.22 * scale, 2.14 * scale],
            [s * 0.66 * scale, 0.44 * scale, 2.08 * scale],
          ],
          r0: 0.19 * scale,
          baseHex: PAL.clawBase,
          tipHex: PAL.claw,
        })
      );
      b.gball('boilCore', 2.0, 0.74 * scale, 1, 0, 0.18 * scale, 0.85 * scale, 1.05, 0.62, 1.1);
      jw.add(buildChar(b, false));

      // Pulsating Sub-Mandibular Taro-Ruby Venom / Boba Throat Pouch (`venomSac`)!
      venomSac.position.set(0, -0.44 * scale, 0.92 * scale);
      const vb = new Builder(PAL);
      vb.flex(2.88);
      vb.ball('bobaRuby', 0.62 * scale, 1, 0, 0, 0, 1.08, 0.78, 1.32);
      vb.ball('taroLight', 0.44 * scale, 1, 0, -0.1 * scale, 0.14 * scale, 0.95, 0.65, 1.15);
      vb.flex(0);
      venomSac.add(buildChar(vb, false));
      jw.add(venomSac);
      venomSacList.push(venomSac);

      const tongue = buildForkedTongue(buildChar, PAL, scale, PAL.tongue);
      jw.add(tongue);
      tongueList.push(tongue);
    }

    const muz = new THREE.Object3D();
    muz.position.set(0, -0.18 * scale, 2.55 * scale);
    hd.add(muz);
    return { n1, n2, hd, brw, jw, muz, eyeL: eyes.eyeL, eyeR: eyes.eyeR };
  };

  const centerHead = makeHydraHeadChain(0, 7.05, 1.05, 0, 0.02, 1.0, true);
  const leftHead = makeHydraHeadChain(2.18, 6.38, 0.88, 0.44, 0.1, 0.88, false);
  const rightHead = makeHydraHeadChain(-2.18, 6.38, 0.88, -0.44, 0.1, 0.88, false);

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
    chest: mkAnchor(torso, 0, 3.8, 2.76),
    collarL: mkAnchor(torso, 2.28, 6.55, 2.02),
    collarR: mkAnchor(torso, -2.28, 6.55, 2.02),
    shoulderL: mkAnchor(torso, 2.95, 5.85, 1.92),
    shoulderR: mkAnchor(torso, -2.95, 5.85, 1.92),
    ribL: mkAnchor(torso, 2.82, 2.95, 2.02),
    ribR: mkAnchor(torso, -2.82, 2.95, 2.02),
    backRimL: mkAnchor(torso, 3.28, 4.05, 0.18),
    backRimR: mkAnchor(torso, -3.28, 4.05, 0.18),
    wristL: mkAnchor(armL.hand, 0, 0.15, 0.25),
    wristR: mkAnchor(armR.hand, 0, 0.15, 0.25),
    chin: mkAnchor(centerHead.hd, 0, 0.45, 2.75),
    clawTipL: mkAnchor(armL.hand, 0, -1.2, 0.88),
    clawTipR: mkAnchor(armR.hand, 0, -1.2, 0.88),
    jawTip: mkAnchor(centerHead.hd, 0, 0.35, 3.05),
    jawTipL: mkAnchor(leftHead.hd, 0, 0.3, 2.7),
    jawTipR: mkAnchor(rightHead.hd, 0, 0.3, 2.7),
    tailTip: mkAnchor(tails[4], 0, 0.15, -2.4),
  };

  return {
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
      homeL: [2.52, 0, 0.34],
      homeR: [-2.52, 0, 0.34],
      L1,
      L2,
      footH,
      strideLen: 7.55,
      stepHeight: 2.72,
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
        intact: makeGroupProxy(pearlIntactList, true),
        damaged: makeGroupProxy(pearlDamagedList, false),
        broken: makeGroupProxy(pearlBrokenList, false),
      },
    },
  };
}

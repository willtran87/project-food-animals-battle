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

  // 1. TALL DIGITIGRADE WYRM PELVIS & EMBEDDED TAPIOCA GLAND BLISTERS
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 7.58, 0);
  root.add(pelvis);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      14,
      20,
      (u, ang, ca, sa) => {
        const y = -1.48 + u * 3.12;
        const swell = Math.sin(u * Math.PI);
        const ridge = 0.1 * Math.cos(ang * 6) * swell;
        const rx = 2.96 + swell * 0.44 + ridge;
        const rz = 2.56 + swell * 0.46 + ridge;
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
      pushGlandBlister(b, { x: s * 2.86, y: 0.35, z: -0.55, nx: s, ny: 0.2, nz: -0.2, r: 0.56, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      pushGlandBlister(b, { x: s * 2.38, y: -0.25, z: -1.62, nx: s * 0.8, ny: 0.1, nz: -0.5, r: 0.48, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
    });
    pelvis.add(buildChar(b, true));
  }

  // 2. TALL DIGITIGRADE WYRM HIND LEGS (`L1 = 3.88`, `L2 = 3.56`, `footH = 0.92`)
  const L1 = 3.88;
  const L2 = 3.56;
  const footH = 0.92;

  /** @param {1 | -1} side */
  const makeLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 2.46, -0.35, 0.06);
    pelvis.add(hip);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.44, ry: 1.34, rz: 1.44, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'hip', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'thigh',
        side,
        pts: [
          [0, 0.1, 0],
          [side * 0.18, -L1 * 0.48, 0.22],
          [side * 0.08, -L1 - 0.12, 0.05],
        ],
        r0: 1.56,
        r1: 1.32,
        muscleAmp: 1.24,
        sulcusColor: PAL.taroDeep,
        color: (u, sa) => (sa > 0.5 ? PAL.creamShade : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.65 - u * 0.25, 0, 1))),
        tile: 2,
        matClass: 1,
      });
      pushGlandBlister(b, { x: side * 1.42, y: -1.45, z: 0.25, nx: side, ny: 0.1, nz: 0.2, r: 0.48, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      hip.add(buildChar(b, false));
    }

    const knee = new THREE.Group();
    knee.position.set(side * 0.06, -L1, 0.05);
    hip.add(knee);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.36, ry: 1.22, rz: 1.38, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.07, tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [0, -L2 * 0.52, -0.04],
          [0, -L2 - 0.1, 0.08],
        ],
        r0: 1.34,
        r1: 1.42,
        muscleAmp: 1.16,
        sulcusColor: PAL.taroDeep,
        color: (u) => lerpHex(PAL.taroMid, PAL.taroDeep, u * 0.75),
        tile: 2,
        matClass: 1,
      });
      addBobaPearl(b, 0, -0.85, 1.32, 0.52);
      pushCurvedHorn(b, {
        pts: [
          [side * 0.18, -1.25, -1.05],
          [side * 0.24, -1.68, -1.68],
          [side * 0.28, -2.18, -2.05],
        ],
        r0: 0.4,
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
      addJointBulb(b, { rx: 1.46, ry: 0.86, rz: 1.48, topHex: PAL.taroMid, botHex: PAL.taroDeep, ruffAmp: 0.05, tile: 2, matClass: 1 });
      pushAnatomicalFoot(b, {
        footH,
        width: 2.98,
        length: 3.58,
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

  // 4. TAPERED HOURGLASS WYRM WAIST (`lowerSpine`) & V-FLARED DRACONIC TORSO + 3 BIO-CALYX SIPHON DUCTS
  const lowerSpine = new THREE.Group();
  lowerSpine.position.set(0, 1.15, 0);
  pelvis.add(lowerSpine);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      12,
      22,
      (u, ang, ca, sa) => {
        const y = -0.55 + u * 2.52;
        // Sinuous hourglass wyrm waist constriction before flaring into draconic ribcage
        const pinch = Math.sin(u * Math.PI) * 0.36;
        const ridge = 0.08 * Math.cos(ang * 8);
        const isBelly = sa > 0.42;
        return {
          x: ca * (2.82 - pinch + u * 0.58 + ridge),
          y,
          z: sa * (2.32 - pinch * 0.7 + u * 0.42 + ridge),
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
  torso.position.set(0, 1.55, 0);
  lowerSpine.add(torso);
  {
    const b = new Builder(PAL);
    pushLoftedOrganism(
      b,
      24,
      32,
      (u, ang, ca, sa) => {
        const y = -0.48 + u * 7.05;
        const flare = Math.pow(Math.sin(clamp(u * 0.94, 0.05, 0.96) * Math.PI), 0.85);
        const waistTaper = (1 - u) * 0.48;
        const dorsalSaddle = sa < 0 ? Math.pow(-sa, 1.4) * 1.24 * flare : 0;
        const bellyRib = sa > 0.42 ? 0.16 * Math.sin(u * Math.PI * 11) : 0;
        const mus = evalTorsoMuscles(u, ang, ca, sa, { pecAmp: 1.15, abAmp: 0.95, serratusAmp: 1.28, latAmp: 1.35 });
        const rx = 3.28 - waistTaper + flare * 1.58 + mus.dr * 0.66;
        const rz = 2.62 - waistTaper * 0.5 + flare * 0.78 + dorsalSaddle + bellyRib + mus.dr * 0.72;
        let color = lerpHex(PAL.taroDeep, PAL.taroBright, clamp(u * 0.55 + (sa < 0 ? 0.28 : 0.12), 0, 1));
        if (sa > 0.4) {
          const gastroSeam = Math.abs(Math.sin(u * Math.PI * 11)) < 0.14;
          color = gastroSeam ? PAL.creamShade : lerpHex(PAL.creamShade, PAL.cream, clamp((sa - 0.4) * 1.6 - mus.groove * 0.8, 0, 1));
        } else if (mus.groove > 0.03) {
          color = lerpHex(color, PAL.taroDeep, clamp(mus.groove * 1.75, 0, 0.7));
        }
        return { x: ca * rx, y, z: sa * rz + u * 0.42, color, flex: mus.flex };
      },
      { tile: 2, matClass: 1 }
    );

    // THREE PULSATING TARO-SYRUP VASCULAR SIPHON DUCTS routing directly from Dorsal Bio-Calyx into all 3 Hydra Throats!
    pushVascularVein(b, {
      pts: [
        [0, 3.65, -2.35],
        [0, 5.25, -1.35],
        [0, 6.28, 0.95],
      ],
      r0: 0.44,
      r1: 0.28,
      baseHex: PAL.cupTea,
      pulseHex: PAL.boilCore,
      glow: 1.35,
    });
    b.sym((s) => {
      pushVascularVein(b, {
        pts: [
          [s * 1.15, 3.45, -2.25],
          [s * 2.45, 4.75, -1.05],
          [s * 2.72, 5.65, 0.85],
        ],
        r0: 0.36,
        r1: 0.22,
        baseHex: PAL.cupTea,
        pulseHex: PAL.boilCore,
        glow: 1.3,
      });
    });

    // Organic Caramel-Cartilage Pectoral Sternum Crest & Flush Obsidian Boba-Pearl Organ (NO metallic torus necklace!)
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.55,
        y: 5.15,
        z: 3.12,
        w: 1.75,
        h: 0.92,
        d: 0.88,
        ry: -s * 0.42,
        rz: -s * 0.22,
        keel: 0.36,
        baseHex: PAL.taroDeep,
        ridgeHex: PAL.goldFin,
      });
    });
    pushGlandBlister(b, {
      x: 0,
      y: 4.78,
      z: 3.62,
      nx: 0,
      ny: 0.1,
      nz: 1,
      r: 0.72,
      rimHex: PAL.goldFin,
      sacHex: PAL.bobaRuby,
      coreHex: PAL.boba,
    });

    // Curved golden lateral dorsal fin-spines flanking the bio-calyx saddle
    b.sym((s) => {
      for (let k = 0; k < 3; k++) {
        const sx = s * (2.55 + k * 0.35);
        const sy = 2.1 + k * 1.45;
        const sz = -2.42 - k * 0.2;
        pushCurvedHorn(b, {
          pts: [
            [sx, sy, sz],
            [sx + s * 0.38, sy + 0.65, sz - 0.42],
            [sx + s * 0.68, sy + 1.28, sz - 0.88],
          ],
          r0: 0.36,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
      }
    });
    torso.add(buildChar(b, true));

    for (let i = 0; i < 3; i++) {
      const gb = new Builder(PAL);
      gb.gball('boilCore', 1.85, 0.72, 1, 0, 2.2 + i * 1.65, 3.35 + i * 0.12, 1.85, 0.42, 0.45);
      const gm = buildChar(gb, false);
      gm.visible = false;
      torso.add(gm);
      deckGlows.push(/** @type {THREE.Mesh} */ (gm.userData.glow));
    }

    // BREAKABLE ZONE 2 (`pearls`): Embedded Dermal Tapioca Venom-Gland Blisters & Siphon Horns!
    const pIn = new THREE.Group();
    {
      const pb = new Builder(PAL);
      pb.sym((s) => {
        pushGlandBlister(pb, { x: s * 4.08, y: 5.45, z: 1.45, nx: s * 0.85, ny: 0.2, nz: 0.45, r: 0.74, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        pushGlandBlister(pb, { x: s * 4.38, y: 4.45, z: 0.45, nx: s * 0.95, ny: 0.1, nz: 0.2, r: 0.68, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        pushGlandBlister(pb, { x: s * 3.88, y: 3.45, z: 1.65, nx: s * 0.8, ny: 0.1, nz: 0.5, r: 0.58, rimHex: PAL.taroMid, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
        addStrawHorn(pb, s * 3.75, 6.35, -0.45, 0.44, 1.85, -0.28, -s * 0.46);
      });
      pIn.add(buildChar(pb, true));
    }
    torso.add(pIn);
    pearlIntactList.push(pIn);

    const pDm = new THREE.Group();
    {
      const db = new Builder(PAL);
      db.sym((s) => db.gball('boilCore', 1.55, 0.62, 1, s * 4.15, 5.1, 1.1, 1.1, 0.6, 1.1));
      pDm.add(buildChar(db, false));
    }
    pDm.visible = false;
    torso.add(pDm);
    pearlDamagedList.push(pDm);

    const pBr = new THREE.Group();
    {
      const bb = new Builder(PAL);
      bb.sym((s) => {
        bb.torus('syrup', 0.62, 0.18, s * 4.05, 5.35, 1.35, 0, s * 1.1, 0, 10);
        bb.cyl('strawDark', 0.42, 0.44, 0.72, 8, s * 3.65, 6.0, -0.35, -0.28, 0, -s * 0.46);
      });
      pBr.add(buildChar(bb, false));
    }
    pBr.visible = false;
    torso.add(pBr);
    pearlBrokenList.push(pBr);
  }

  // 5. BREAKABLE ZONE 1 (`cauldron`): ISOMETRIC-HERO DORSAL BOBA TEA CAULDRON & GIANT DRINKING STRAW SPIRE
  const cauldronPivot = new THREE.Group();
  cauldronPivot.position.set(0, 3.05, -2.55);
  cauldronPivot.rotation.x = -0.36;
  torso.add(cauldronPivot);

  const { cauldron, cauldronFoam, strawOrgan, cauldronPearls } = buildBasiliskCauldronMeshes(cauldronPivot, buildChar, PAL);

  // 6. COMPACT RAPTORIAL DRAGON FORELIMBS (Tucked tightly to keeled dragon ribcage — ZERO protruding shoulder balls!)
  const shoulderSocketL = measureSurfaceSocket(torso, [0, 5.05, 0.6], [1, 0.08, 0.1], 0.72, 1.05);

  /** @param {1 | -1} side */
  const makeArm = (side) => {
    const clavicle = new THREE.Group();
    clavicle.position.set(side * Math.max(3.62, Math.abs(shoulderSocketL[0])), 5.08, 0.86);
    torso.add(clavicle);

    const shoulder = new THREE.Group();
    clavicle.add(shoulder);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.24, ry: 1.18, rz: 1.24, topHex: PAL.taroBright, botHex: PAL.taroDeep, kind: 'shoulder', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'upperArm',
        side,
        pts: [
          [0, 0, 0],
          [side * 0.36, -1.78, 0.16],
          [side * 0.42, -3.55, 0.24],
        ],
        r0: 1.36,
        r1: 1.16,
        muscleAmp: 1.22,
        sulcusColor: PAL.taroDeep,
        color: (_u, sa) => lerpHex(PAL.taroDeep, PAL.taroBright, clamp(sa * 0.42 + 0.55, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushCurvedHorn(b, {
        pts: [
          [side * 1.05, -1.35, -0.12],
          [side * 1.52, -1.65, -0.45],
          [side * 1.92, -1.98, -0.85],
        ],
        r0: 0.36,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      shoulder.add(buildChar(b, false));
    }

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.42, -3.52, 0.24);
    shoulder.add(forearm);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.14, ry: 1.06, rz: 1.14, topHex: PAL.taroMid, botHex: PAL.taroDeep, kind: 'elbow', tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: 'forearm',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.08, -1.68, 0.28],
          [0, -3.35, 0.48],
        ],
        r0: 1.2,
        r1: 1.02,
        muscleAmp: 1.24,
        sulcusColor: PAL.taroDeep,
        color: (u, sa) => lerpHex(PAL.taroDeep, PAL.taroMid, clamp(0.62 + sa * 0.3 - u * 0.18, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      pushGlandBlister(b, { x: side * 1.06, y: -1.45, z: 0.34, nx: side, ny: 0.1, nz: 0.3, r: 0.42, rimHex: PAL.taroDeep, sacHex: PAL.bobaRuby, coreHex: PAL.boba });
      pushCurvedHorn(b, {
        pts: [
          [side * 0.68, -0.82, -0.58],
          [side * 1.02, -1.08, -1.08],
          [side * 1.24, -1.42, -1.52],
        ],
        r0: 0.32,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      forearm.add(buildChar(b, false));
    }

    const { hand, clawBank } = buildArticulatedClawHand(buildChar, PAL, {
      side,
      pos: [0, -3.3, 0.48],
      palmRx: 1.32,
      palmRy: 1.02,
      palmRz: 1.34,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      thumbBaseHex: PAL.taroDeep,
      fingerBaseHex: PAL.taroMid,
      clawTipHex: PAL.claw,
      fingers: 4,
      fingerSpread: 0.72,
      clawLen: 1.76,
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
    const n1Len = 2.42 * scale;
    const n2Len = 2.18 * scale;

    const n1 = new THREE.Group();
    n1.position.set(ox, oy, oz);
    n1.rotation.set(basePitch, baseYaw, 0);
    torso.add(n1);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.54 * scale, ry: 1.36 * scale, rz: 1.54 * scale, topHex: PAL.taroBright, botHex: PAL.creamShade, kind: 'neck' });
      pushSweptTube(
        b,
        [
          [0, -0.1, 0],
          [0, n1Len * 0.52, 0.22 * scale],
          [0, n1Len + 0.16, 0.44 * scale],
        ],
        (u) => (1.58 - u * 0.22) * scale,
        {
          tubularSegs: 13,
          radialSegs: 16,
          ribFreq: 6,
          ribAmp: 0.055,
          color: (_u, sa) => (sa > 0.36 ? PAL.cream : lerpHex(PAL.taroDeep, PAL.taroBright, clamp(0.55 - sa * 0.35, 0, 1))),
          tile: 2,
          matClass: 1,
          flex: (u) => 3.05 + u * 0.42,
        }
      );
      b.sym((s) => addBobaPearl(b, s * 1.28 * scale, n1Len * 0.48, -0.15 * scale, 0.38 * scale));
      pushCurvedHorn(b, {
        pts: [
          [0, n1Len * 0.4, -1.05 * scale],
          [0, n1Len * 0.65, -1.55 * scale],
          [0, n1Len * 0.92, -1.92 * scale],
        ],
        r0: 0.26 * scale,
        baseHex: PAL.goldDark,
        tipHex: PAL.goldFin,
      });
      n1.add(buildChar(b, isCenter));
    }

    const n2 = new THREE.Group();
    n2.position.set(0, n1Len, 0.42 * scale);
    n1.add(n2);
    {
      const b = new Builder(PAL);
      addJointBulb(b, { rx: 1.42 * scale, ry: 1.26 * scale, rz: 1.42 * scale, topHex: PAL.taroBright, botHex: PAL.cream, ruffAmp: 0.06 });
      pushSweptTube(
        b,
        [
          [0, -0.08, 0],
          [0, n2Len * 0.54, 0.26 * scale],
          [0, n2Len + 0.14, 0.48 * scale],
        ],
        (u) => (1.36 - u * 0.18) * scale,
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

  const centerHead = makeHydraHeadChain(0, 6.28, 1.28, 0, 0.02, 1.0, true);
  const leftHead = makeHydraHeadChain(2.72, 5.68, 1.05, 0.44, 0.1, 0.88, false);
  const rightHead = makeHydraHeadChain(-2.72, 5.68, 1.05, -0.44, 0.1, 0.88, false);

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
    torsoCore: mkAnchor(torso, 0, 3.35, 0.05),
    chest: mkAnchor(torso, 0, 3.3, 3.48),
    collarL: mkAnchor(torso, 2.95, 5.85, 2.48),
    collarR: mkAnchor(torso, -2.95, 5.85, 2.48),
    shoulderL: mkAnchor(torso, 3.82, 5.15, 2.36),
    shoulderR: mkAnchor(torso, -3.82, 5.15, 2.36),
    ribL: mkAnchor(torso, 3.74, 2.55, 2.48),
    ribR: mkAnchor(torso, -3.74, 2.55, 2.48),
    backRimL: mkAnchor(torso, 4.28, 3.6, 0.2),
    backRimR: mkAnchor(torso, -4.28, 3.6, 0.2),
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
      hipY: 7.58,
      hipOffsetL: [2.46, -0.35, 0.06],
      hipOffsetR: [-2.46, -0.35, 0.06],
      homeL: [3.08, 0, 0.34],
      homeR: [-3.08, 0, 0.34],
      L1,
      L2,
      footH,
      strideLen: 6.7,
      stepHeight: 2.55,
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

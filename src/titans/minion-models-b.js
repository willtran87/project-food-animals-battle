// @ts-check
/**
 * Half-Size (`~0.5x`) Lesser Pre-Evolution 3D Organic Minion Models — Part B (`src/titans/minion-models-b.js`).
 *
 * 3. `buildTapiocaBasiliskMinionRig()` — Lesser form of `boba_basilisk` (*Taro Hydra* ~98m -> *Tapioca Basilisk* ~48m):
 *    - SINGLE-HEADED quadrupedal taro-purple drake/lizard (only ONE head instead of 3 hydra heads! No golden royal pearl collar).
 *    - Ribbed milk-tea cream belly, glossy dark tapioca-pearl bumps along shoulders/flanks/hips/curled tail, ONE central
 *      beveled purple boba-straw horn on its forehead + pale cheek spikes + small amber dorsal fin, and a simple clear
 *      Boba-Cup saddle on its back (wooden/tan rim collar, purple taro milk tea with settled boba pearls, flat cream top,
 *      single straight purple drinking straw — no overflowing cheese-foam dome).
 *
 * 4. `buildSproutMantisMinionRig()` — Lesser form of `melon_mint_mantis` (*Melon-Grove Reaper* ~95m -> *Mint-Sprout Mantis* ~47m):
 *    - Half-size 4-legged walking mantis nymph with NO dorsal mint-leaf wings/elytra and only 2 simple sprouting mint leaves
 *      on its head (instead of the 5-leaf Reaper crown) + a single small mint leaf on each shoulder.
 *    - Whole UNCUT rounded netted Honeydew-Melon Rind abdomen (green netted rind with a pale-lime crescent rind seam — no
 *      sliced open golden seed hollow or dorsal leaf plumes) and shorter, simpler serrated lime-melon raptorial foreblades.
 */
import * as THREE from 'three';
import { addAnkle } from '../gfx/bend-bone.js';
import { Builder, createToonMaterial } from '../gfx/build.js';
import { pushCurvedHorn, pushMuscularLimb, pushOrganicScute } from '../gfx/anatomy.js';
import { pushGodzillaDorsalSpines } from '../gfx/godzilla-detail.js';
import { buildForkedTongue, pushBobaPearl, pushBotanicalLeaf, pushStrawHorn } from '../gfx/anatomy-parts.js';
import { pushGlandBlister, pushInsectExoskeletonLimb, pushVascularVein } from '../gfx/culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { addJointBulb } from './sockets.js';
import { beginCompanionSkin, pushPaw, weldCompanionSkin } from './companion-skin.js';
import { createMinionShadowMesh } from './minion-models-a.js';
import { clamp, lerp } from '../core/util.js';

const TAPIOCA_DRAKE_PAL = {
  taroDeep: 0x52238a,
  taroMid: 0x8447d1,
  taroBright: 0xb476f8,
  taroLight: 0xd8a8ff,
  cream: 0xf6dcbe,
  creamShade: 0xcba17a,
  tanRim: 0xc79258,
  cupGlass: 0xebd6ff,
  cupTea: 0x9f62e3,
  boba: 0x1d0719,
  bobaRuby: 0x6e1d4a,
  straw: 0xc672ff,
  strawBore: 0x240938,
  goldFin: 0xd98e3e,
  claw: 0xf8efd9,
  eye: 0xffca3e,
  pupil: 0x17091c,
  tongue: 0xdc507c,
};

/**
 * Build the half-size (`~10.8u` / `~48m`) **single-headed** quadrupedal **Tapioca Basilisk** lesser-form rig.
 */
export function buildTapiocaBasiliskMinionRig() {
  beginCompanionSkin();
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0xca68ff, charFlag: 0.36 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.3, 4.1);
  root.add(shadowMesh);

  /**
   * Embedded dermal tapioca venom-gland blister cradled in a raised taro-scale socket collar!
   * @param {Builder} b @param {number} x @param {number} y @param {number} z @param {number} r
   * @param {number} [nx=0] @param {number} [ny=1] @param {number} [nz=0]
   */
  const addPearl = (b, x, y, z, r, nx = 0, ny = 1, nz = 0) => {
    pushGlandBlister(b, {
      x,
      y,
      z,
      nx,
      ny,
      nz,
      r,
      rimHex: TAPIOCA_DRAKE_PAL.taroDeep,
      sacHex: TAPIOCA_DRAKE_PAL.bobaRuby,
      coreHex: TAPIOCA_DRAKE_PAL.boba,
    });
  };

  // 1. TALL-STRIDING LITHE TARO-PURPLE DRAKE BODY + VOLCANIC DORSAL CARAPACE
  const body = new THREE.Group();
  body.position.set(0, 3.82, 0);
  root.add(body);
  {
    const b = new Builder(TAPIOCA_DRAKE_PAL);

    pushLoftedOrganism(
      b,
      15,
      22,
      (u, ang, ca, sa) => {
        const z = -2.85 + u * 5.75;
        const swell = Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.85) * Math.PI);
        const waistPinch = Math.sin(clamp(u * 1.6, 0, 1) * Math.PI) * 0.18 * (1 - u);
        const flank = 0.12 * Math.cos(ang * 4) * swell;
        const rib = sa < -0.18 ? 0.1 * Math.cos(u * Math.PI * 12) : 0;
        const rx = 1.82 * (0.54 + 0.56 * swell) - waistPinch * 0.8 + flank;
        const ry = 1.36 * (0.54 + 0.56 * swell) + rib;
        const y = sa * ry;
        const isBelly = sa < -0.22;
        const col = isBelly
          ? lerpHex(TAPIOCA_DRAKE_PAL.creamShade, TAPIOCA_DRAKE_PAL.cream, clamp(-sa, 0, 1))
          : lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, TAPIOCA_DRAKE_PAL.taroBright, clamp(sa * 0.55 + 0.45, 0, 1));
        return { x: ca * rx, y, z, color: col, flex: isBelly ? 2.4 : 1.4 };
      },
      { tile: 2, matClass: 1, hull: true }
    );

    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        pushOrganicScute(b, {
          x: s * (1.68 + Math.sin((k / 3) * Math.PI) * 0.24),
          y: 0.08,
          z: -1.8 + k * 1.15,
          w: 0.62,
          h: 0.58,
          d: 0.42,
          ry: s * 1.48,
          keel: 0.42,
          baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
          ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
        });
      }
      addPearl(b, s * 1.42, 0.52, 1.55, 0.28, s, 0.4, 0.2);
      addPearl(b, s * 1.52, 0.38, 0.35, 0.25, s, 0.3, 0);
      addPearl(b, s * 1.42, 0.48, -1.35, 0.26, s, 0.4, -0.2);
      addPearl(b, s * 1.18, 0.78, -2.05, 0.22, s, 0.6, -0.3);
    });

    // Sculpted Organic Miniature Taro-Boba Ceramic Caldera Pot cradled by golden-amethyst dragon-scale petals!
    const cy = 0.96;
    const cz = -0.24;
    b.torus('tanRim', 1.48, 0.24, 0, cy + 0.26, cz, Math.PI * 0.5, 0, 0, 16);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      pushOrganicScute(b, {
        x: Math.cos(a) * 1.42,
        y: cy + 0.98,
        z: cz + Math.sin(a) * 1.46,
        w: 0.78,
        h: 1.56,
        d: 0.34,
        ry: Math.atan2(Math.cos(a), Math.sin(a)),
        rx: -0.14,
        keel: 0.38,
        baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
    }
    pushLoftedOrganism(
      b,
      10,
      18,
      (u, _ang, ca, sa) => {
        const y = cy + 0.16 + u * 2.18;
        const swell = Math.sin(u * Math.PI) * 0.22;
        const r = lerp(1.38, 1.42, u) + swell;
        const col =
          u < 0.72
            ? lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, TAPIOCA_DRAKE_PAL.cupTea, clamp(u * 1.15 + 0.15, 0, 1))
            : TAPIOCA_DRAKE_PAL.creamShade;
        return { x: ca * r, y, z: cz + sa * r * 1.04, color: col, flex: u > 0.72 ? 2.25 : 1.2 };
      },
      { tile: 2, matClass: 1 }
    );
    b.torus('tanRim', 1.46, 0.18, 0, cy + 2.32, cz, Math.PI * 0.5, 0, 0, 16);
    b.ball('creamShade', 1.38, 2, 0, cy + 2.38, cz, 1.0, 0.28, 1.04);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pushBobaPearl(b, Math.cos(a) * 0.88, cy + 2.46, cz + Math.sin(a) * 0.92, 0.28);
    }
    pushBobaPearl(b, 0.14, cy + 2.66, cz + 0.22, 0.32);
    // Tastefully angled beveled purple Taro-Reed Boba Straw rising cleanly from a sculpted ceramic rim collar!
    b.torus('tanRim', 0.44, 0.11, 0, cy + 2.48, cz - 0.12, Math.PI * 0.5 - 0.26, 0, 0, 12);
    pushStrawHorn(b, 0, cy + 4.26, cz - 0.56, 0.38, 4.15, -0.26, 0);

    body.add(buildChar(b, true));
  }

  // 2. SINGLE ARTICULATED DRAKE NECK & HEAD (ONLY ONE HEAD — lesser pre-evolution before splitting into 3-headed Hydra!)
  const head = new THREE.Group();
  head.position.set(0, 0.88, 2.55);
  body.add(head);
  const hoodL = new THREE.Group();
  const hoodR = new THREE.Group();
  {
    const b = new Builder(TAPIOCA_DRAKE_PAL);
    addJointBulb(b, { rx: 1.08, ry: 1.02, rz: 1.12, topHex: TAPIOCA_DRAKE_PAL.taroMid, botHex: TAPIOCA_DRAKE_PAL.cream, tile: 2, matClass: 1 });
    // Short muscular peristaltic upward-curving drake neck + distinct angular reptile skull & tapered snout!
    pushSweptTube(
      b,
      [
        [0, -0.05, -0.15],
        [0, 0.85, 0.78],
        [0, 1.48, 1.62],
      ],
      (u) => 1.08 - u * 0.16,
      {
        tubularSegs: 9,
        radialSegs: 14,
        sx: 1.06,
        sy: 0.94,
        ribFreq: 4,
        ribAmp: 0.04,
        color: (_u, sa) =>
          sa < -0.25
            ? TAPIOCA_DRAKE_PAL.cream
            : lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, TAPIOCA_DRAKE_PAL.taroBright, clamp(sa * 0.55 + 0.45, 0, 1)),
        tile: 2,
        matClass: 1,
        flex: (u) => 3.08 + u * 0.6,
        hull: true,
      }
    );
    pushLoftedOrganism(
      b,
      11,
      16,
      (u, _ang, ca, sa) => {
        const z = 1.32 + u * 2.35;
        const wedge = u < 0.36 ? Math.sin((u / 0.36) * Math.PI * 0.5) * 1.15 : 1.15 - (u - 0.36) * 1.02;
        const rx = 1.06 * Math.max(0.24, wedge);
        const ry = (0.86 - u * 0.28) * (sa < 0 ? 0.65 : 1.05);
        return {
          x: ca * rx,
          y: 1.52 - u * 0.12 + sa * ry,
          z,
          color: sa < -0.28 ? TAPIOCA_DRAKE_PAL.cream : lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, TAPIOCA_DRAKE_PAL.taroLight, clamp(sa * 0.45 + 0.52, 0, 1)),
        };
      },
      { tile: 2, matClass: 1, hull: true }
    );

    // Single central Curved Taro-Siphon Forehead Horn + caramel-cartilage dorsal head fins + curved cheek frill spikes
    pushCurvedHorn(b, {
      pts: [[0, 1.98, 1.72], [0, 2.72, 2.05], [0, 3.42, 2.28]],
      r0: 0.34,
      r1: 0.10,
      baseHex: TAPIOCA_DRAKE_PAL.taroMid,
      tipHex: TAPIOCA_DRAKE_PAL.taroLight,
      keel: 0.32,
    });
    pushCurvedHorn(b, {
      pts: [[0, 2.15, 1.32], [0, 2.65, 1.08], [0, 3.08, 0.72]],
      r0: 0.24,
      baseHex: TAPIOCA_DRAKE_PAL.tanRim,
      tipHex: TAPIOCA_DRAKE_PAL.goldFin,
    });
    pushCurvedHorn(b, {
      pts: [[0, 1.52, 0.65], [0, 1.92, 0.42], [0, 2.24, 0.12]],
      r0: 0.18,
      baseHex: TAPIOCA_DRAKE_PAL.tanRim,
      tipHex: TAPIOCA_DRAKE_PAL.goldFin,
    });

    b.sym((s) => {
      b.ball('taroDeep', 0.36, 1, s * 0.84, 1.86, 2.22, 0.84, 0.96, 1.02);
      b.gball('eye', 1.24, 0.3, 1, s * 0.89, 1.86, 2.27, 0.82, 0.94, 1.0);
      b.ball('pupil', 0.16, 1, s * 1.08, 1.86, 2.38, 0.38, 1.16, 0.55);
      b.gball(0xffffff, 1.2, 0.08, 0, s * 1.12, 1.98, 2.46);
      pushOrganicScute(b, {
        x: s * 0.78,
        y: 2.16,
        z: 2.22,
        w: 0.62,
        h: 0.24,
        d: 0.74,
        rx: 0.14,
        rz: -s * 0.32,
        keel: 0.36,
        baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
      pushOrganicScute(b, {
        x: s * 0.68,
        y: 1.42,
        z: 2.55,
        w: 0.24,
        h: 0.28,
        d: 0.56,
        ry: s * 1.35,
        baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
      pushCurvedHorn(b, {
        pts: [[s * 0.46, 1.28, 3.05], [s * 0.48, 1.05, 3.08], [s * 0.45, 0.82, 3.02]],
        r0: 0.15,
        baseHex: TAPIOCA_DRAKE_PAL.creamShade,
        tipHex: TAPIOCA_DRAKE_PAL.claw,
      });
      // Amethyst-gold neck-collar dragon scale bridging neck <-> chest + swept Eastern-dragon whisker barbel
      pushOrganicScute(b, {
        x: s * 0.72,
        y: 0.18,
        z: 0.28,
        w: 0.92,
        h: 0.78,
        d: 0.42,
        ry: s * 0.62,
        keel: 0.36,
        baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
      pushCurvedHorn(b, {
        pts: [[s * 0.48, 1.38, 3.02], [s * 1.18, 1.24, 2.38], [s * 1.56, 1.52, 1.56]],
        r0: 0.09,
        r1: 0.025,
        baseHex: TAPIOCA_DRAKE_PAL.tanRim,
        tipHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
    });
    pushOrganicScute(b, {
      x: 0,
      y: 0.62,
      z: -0.35,
      w: 0.86,
      h: 0.74,
      d: 0.44,
      rx: 0.45,
      keel: 0.42,
      baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
      ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
    });
    pushCurvedHorn(b, {
      pts: [[0, 1.58, 3.45], [0, 1.84, 3.62], [0, 2.04, 3.55]],
      r0: 0.15,
      r1: 0.035,
      baseHex: TAPIOCA_DRAKE_PAL.tanRim,
      tipHex: TAPIOCA_DRAKE_PAL.goldFin,
    });
    head.add(buildChar(b, false));

    // Articulated Flaring Cheek Gill-Frills (`hoodL`, `hoodR` — flare wide on threat coils & pounces!)
    for (const [s, hNode] of /** @type {const} */ ([[1, hoodL], [-1, hoodR]])) {
      hNode.position.set(s * 0.85, 1.45, 1.48);
      const hb = new Builder(TAPIOCA_DRAKE_PAL);
      pushOrganicScute(hb, {
        x: s * 0.32,
        y: 0.04,
        z: -0.28,
        w: 0.72,
        h: 0.96,
        d: 0.32,
        ry: s * 0.88,
        rz: -s * 0.25,
        keel: 0.38,
        baseHex: TAPIOCA_DRAKE_PAL.taroMid,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
      });
      pushCurvedHorn(hb, {
        pts: [[0, 0.12, 0.05], [s * 0.42, 0.2, -0.18], [s * 0.78, 0.32, -0.48]],
        r0: 0.2,
        baseHex: TAPIOCA_DRAKE_PAL.creamShade,
        tipHex: TAPIOCA_DRAKE_PAL.cream,
      });
      pushCurvedHorn(hb, {
        pts: [[0, -0.18, -0.1], [s * 0.36, -0.15, -0.32], [s * 0.64, -0.08, -0.58]],
        r0: 0.16,
        baseHex: TAPIOCA_DRAKE_PAL.creamShade,
        tipHex: TAPIOCA_DRAKE_PAL.cream,
      });
      hNode.add(buildChar(hb, false));
      head.add(hNode);
    }
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, 1.05, 1.65);
  head.add(jaw);
  const tongue = buildForkedTongue(buildChar, TAPIOCA_DRAKE_PAL, 0.68, TAPIOCA_DRAKE_PAL.tongue);
  {
    const b = new Builder(TAPIOCA_DRAKE_PAL);
    pushSweptTube(
      b,
      [[0, -0.06, 0.05], [0, -0.1, 0.82], [0, 0.04, 1.54]],
      (u) => 0.62 - u * 0.28,
      { tubularSegs: 7, radialSegs: 9, sx: 1.1, sy: 0.56, color: TAPIOCA_DRAKE_PAL.cream, tile: 2, matClass: 1 }
    );
    jaw.add(buildChar(b, false));
    tongue.position.set(0, 0.05, 0.35);
    jaw.add(tongue);
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 1.38, 3.35);
  head.add(muzzleAnchor);

  // 3. FOUR 2-JOINTED RAPTOR-DRAKE LEGS (`leg -> shin` for natural knee flexion!)
  /** @param {1 | -1} side @param {boolean} isFront */
  const makeDrakeLeg = (side, isFront) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFront ? 1.48 : 1.44), -0.35, isFront ? 1.68 : -1.72);
    body.add(leg);
    {
      const b = new Builder(TAPIOCA_DRAKE_PAL);
      addJointBulb(b, { rx: 0.82, ry: 0.8, rz: 0.82, topHex: TAPIOCA_DRAKE_PAL.taroBright, botHex: TAPIOCA_DRAKE_PAL.taroDeep, tile: 2, matClass: 1 });
      pushMuscularLimb(b, {
        kind: isFront ? 'upperArm' : 'thigh',
        side,
        pts: [
          [0, 0.06, 0],
          [side * 0.26, -0.88, isFront ? 0.15 : -0.14],
          [side * 0.34, -1.72, isFront ? 0.22 : -0.04],
        ],
        r0: 0.82,
        r1: 0.66,
        muscleAmp: 0.4,
        sulcusColor: lerpHex(TAPIOCA_DRAKE_PAL.taroMid, TAPIOCA_DRAKE_PAL.taroDeep, 0.5),
        color: (u, sa) => lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, lerpHex(TAPIOCA_DRAKE_PAL.taroBright, TAPIOCA_DRAKE_PAL.taroMid, u * 0.8), clamp(0.62 + sa * 0.25, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      addPearl(b, side * 0.68, -0.88, isFront ? 0.16 : -0.1, 0.2, side, 0.15, 0);
      leg.add(buildChar(b, false));
    }

    const shin = new THREE.Group();
    shin.position.set(side * 0.34, -1.66, isFront ? 0.22 : -0.04);
    leg.add(shin);
    leg.userData.shin = shin;
    {
      const sb = new Builder(TAPIOCA_DRAKE_PAL);
      addJointBulb(sb, { rx: 0.66, ry: 0.64, rz: 0.66, topHex: TAPIOCA_DRAKE_PAL.taroMid, botHex: TAPIOCA_DRAKE_PAL.taroDeep, tile: 2, matClass: 1 });
      pushOrganicScute(sb, {
        x: 0,
        y: 0.04,
        z: 0.58,
        w: 0.58,
        h: 0.64,
        d: 0.32,
        rx: -0.16,
        keel: 0.4,
        baseHex: TAPIOCA_DRAKE_PAL.taroDeep,
        ridgeHex: TAPIOCA_DRAKE_PAL.goldFin,
        tile: 2,
      });
      pushMuscularLimb(sb, {
        kind: isFront ? 'forearm' : 'calf',
        side,
        pts: [
          [0, 0.05, 0],
          [side * 0.04, -0.76, isFront ? 0.12 : 0.05],
          [side * 0.06, -1.54, isFront ? 0.2 : 0.1],
        ],
        r0: 0.66,
        r1: 0.52,
        muscleAmp: 0.32,
        sulcusColor: lerpHex(TAPIOCA_DRAKE_PAL.taroMid, TAPIOCA_DRAKE_PAL.taroDeep, 0.5),
        color: (u, sa) => lerpHex(TAPIOCA_DRAKE_PAL.taroDeep, lerpHex(TAPIOCA_DRAKE_PAL.taroBright, TAPIOCA_DRAKE_PAL.taroMid, 0.65 + u * 0.35), clamp(0.58 + sa * 0.25 - u * 0.14, 0, 1)),
        tile: 2,
        matClass: 1,
      });
      const fz = isFront ? 0.36 : 0.24;
      pushPaw(sb, { x: side * 0.06, y: -1.5, z: fz, w: 0.65, h: 0.26, len: 0.8, hex: TAPIOCA_DRAKE_PAL.taroMid, soleHex: TAPIOCA_DRAKE_PAL.taroDeep, tile: 2, matClass: 1 });
      for (let c = -1; c <= 1; c++) {
        const cx = side * 0.06 + c * 0.34;
        const cz = (isFront ? 0.88 : 0.76) + (c === 0 ? 0.14 : 0);
        sb.ball('taroLight', 0.19, 1, cx, -1.52, cz);
        pushCurvedHorn(sb, {
          pts: [
            [cx, -1.48, cz + 0.05],
            [cx + c * 0.07, -1.62, cz + 0.4],
            [cx + c * 0.12, -1.76, cz + 0.72],
          ],
          r0: 0.19,
          r1: 0.05,
          baseHex: TAPIOCA_DRAKE_PAL.creamShade,
          tipHex: TAPIOCA_DRAKE_PAL.claw,
        });
      }
      shin.add(buildChar(sb, false));
      addAnkle(leg, shin, [side * 0.05, -1.22, isFront ? 0.16 : 0.08]);
    }
    return leg;
  };

  const legFL = makeDrakeLeg(1, true);
  const legFR = makeDrakeLeg(-1, true);
  const legBL = makeDrakeLeg(1, false);
  const legBR = makeDrakeLeg(-1, false);

  // 4. CURLED PEARL-STUDDED DRAKE TAIL
  const tail = new THREE.Group();
  tail.position.set(0, 0.05, -2.65);
  body.add(tail);
  {
    const b = new Builder(TAPIOCA_DRAKE_PAL);
    pushSweptTube(
      b,
      [
        [0, 0, 0],
        [0, -0.18, -1.65],
        [0.35, 0.38, -3.15],
        [0.65, 1.25, -3.85],
      ],
      (u) => (1 - u * 0.8) * 0.92,
      {
        tubularSegs: 12,
        radialSegs: 10,
        color: (_u, sa) => (sa < -0.25 ? TAPIOCA_DRAKE_PAL.cream : TAPIOCA_DRAKE_PAL.taroMid),
        hull: true,
        tile: 2,
        matClass: 1,
      }
    );
    addPearl(b, 0, 0.42, -1.25, 0.26);
    addPearl(b, 0.22, 0.58, -2.45, 0.22);
    pushCurvedHorn(b, {
      pts: [[0.55, 1.15, -3.72], [0.68, 1.62, -4.05], [0.78, 2.08, -4.38]],
      r0: 0.28,
      baseHex: TAPIOCA_DRAKE_PAL.tanRim,
      tipHex: TAPIOCA_DRAKE_PAL.goldFin,
    });
    pushGodzillaDorsalSpines(b, {
      count: 3,
      y0: 0.45,
      y1: 0.75,
      z0: -0.65,
      z1: -2.85,
      len: 0.78,
      r0: 0.28,
      baseHex: TAPIOCA_DRAKE_PAL.tanRim,
      tipHex: TAPIOCA_DRAKE_PAL.goldFin,
      paravertebralOffset: 0.42,
    });
    tail.add(buildChar(b, false));
  }

  return weldCompanionSkin({
    kind: /** @type {const} */ ('quad_drake'),
    root,
    material: mat,
    shadowMesh,
    muzzleAnchor,
    baseBodyY: 3.82,
    organs: { tongue, hoodL, hoodR },
    joints: {
      body,
      head,
      jaw,
      legFL,
      legFR,
      legBL,
      legBR,
      tail,
    },
  });
}

const SPROUT_MANTIS_PAL = {
  rindDeep: 0x1f6030,
  rindMid: 0x3b9447,
  rindNet: 0x78c754,
  limeBright: 0x82e35c,
  limeLight: 0xbaf47a,
  melonFlesh: 0xe9fa9e,
  mintDeep: 0x16784a,
  mintBright: 0x58ed91,
  eyeJade: 0x36f7b4,
  eyeDeep: 0x0d3d2f,
  claw: 0xf5ffd6,
  boilCore: 0x8effa0,
};

/**
 * Build the half-size (`~10.9u` / `~47m`) **wingless** 4-legged **Mint-Sprout Mantis** lesser-form rig
 * (2 sprouting head leaves + whole uncut netted honeydew-melon abdomen!).
 */
export function buildSproutMantisMinionRig() {
  beginCompanionSkin();
  const mat = createToonMaterial({ isCharacter: true, boilColor: 0x58ff8a, charFlag: 0.64 });
  /** @param {Builder} b @param {boolean} [shadow=true] */
  const buildChar = (b, shadow = true) => b.build(mat, { shadow, receiveShadow: false });
  const root = new THREE.Group();

  const shadowMesh = createMinionShadowMesh(3.3, 3.6);
  root.add(shadowMesh);

  /** @param {Builder} b @param {{ x:number, y:number, z:number, len:number, wid:number, rx?:number, ry?:number, rz?:number }} o */
  const addSproutLeaf = (b, o) => pushBotanicalLeaf(b, SPROUT_MANTIS_PAL, o);

  // 1. WHIP-LEAN THORAX & SLEEK UNCUT NETTED HONEYDEW-MELON RIND ABDOMEN (WINGLESS BACK!)
  const body = new THREE.Group();
  body.position.set(0, 4.25, 0);
  root.add(body);
  {
    const b = new Builder(SPROUT_MANTIS_PAL);

    pushLoftedOrganism(
      b,
      10,
      14,
      (u, _ang, ca, sa) => {
        const z = -0.75 + u * 2.55;
        const y = -0.35 + u * 1.15;
        const swell = Math.sin(u * Math.PI);
        const rx = 1.12 + swell * 0.34;
        const ry = 0.98 + swell * 0.28;
        const col = sa < -0.2 ? SPROUT_MANTIS_PAL.rindNet : lerpHex(SPROUT_MANTIS_PAL.rindDeep, SPROUT_MANTIS_PAL.rindMid, u);
        return { x: ca * rx, y: y + sa * ry, z, color: col };
      },
      { tile: 15, matClass: 4, hull: true }
    );

    pushSweptTube(
      b,
      [
        [0, 0.72, 1.15],
        [0, 2.65, 1.48],
        [0, 4.48, 1.72],
      ],
      (u) => 0.92 - u * 0.14 + Math.sin(u * Math.PI) * 0.16,
      {
        tubularSegs: 12,
        radialSegs: 14,
        ribFreq: 6,
        ribAmp: 0.06,
        color: (_u, sa) => (sa > 0.3 ? SPROUT_MANTIS_PAL.rindNet : SPROUT_MANTIS_PAL.rindMid),
        tile: 15,
        matClass: 4,
        flex: (u) => 3.1 + u * 0.55,
        hull: true,
      }
    );

    b.sym((s) => {
      addSproutLeaf(b, {
        x: s * 0.88,
        y: 4.15,
        z: 1.55,
        len: 1.55,
        wid: 0.58,
        rx: -0.35,
        ry: s * 0.35,
        rz: -s * 0.92,
      });
    });

    pushSweptTube(
      b,
      [
        [0, 0.04, -0.22],
        [0, 0.26, -0.78],
        [0, 0.52, -1.28],
      ],
      (u) => 0.54 - 0.06 * Math.sin(u * Math.PI),
      {
        tubularSegs: 7,
        radialSegs: 10,
        ribFreq: 3,
        ribAmp: 0.06,
        color: (_u, sa) => lerpHex(SPROUT_MANTIS_PAL.rindDeep, SPROUT_MANTIS_PAL.rindMid, clamp(sa * 0.4 + 0.5, 0, 1)),
        tile: 15,
        matClass: 4,
        flex: 2.4,
        hull: true,
      }
    );

    pushLoftedOrganism(
      b,
      15,
      20,
      (u, ang, ca, sa) => {
        const z = -0.92 - u * 4.05;
        const liftY = 0.32 + Math.sin(u * Math.PI * 0.85) * 1.15;
        const swell = Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.72) * Math.PI);
        const rx = 0.28 + 1.28 * swell;
        const ry = 0.26 + 1.18 * swell;
        const isTopPlate = sa > 0.28;
        const isCrescentSeam = sa > 0.08 && sa <= 0.28;
        const terg = sa > 0.14 ? 0.052 * Math.sin(u * Math.PI * 10) : 0;
        const isSuture = sa > 0.14 && Math.abs(Math.sin(u * Math.PI * 5)) < 0.14;
        const net = Math.abs(Math.sin(u * 22 + ang * 3)) < 0.18 || Math.abs(Math.sin(u * 18 - ang * 3)) < 0.18;
        const col = isSuture
          ? SPROUT_MANTIS_PAL.rindDeep
          : isCrescentSeam
            ? SPROUT_MANTIS_PAL.rindNet
            : isTopPlate
              ? lerpHex(SPROUT_MANTIS_PAL.rindDeep, SPROUT_MANTIS_PAL.rindMid, clamp(sa * 0.75, 0, 1))
              : net
                ? SPROUT_MANTIS_PAL.rindNet
                : lerpHex(SPROUT_MANTIS_PAL.rindDeep, SPROUT_MANTIS_PAL.rindMid, clamp(sa * 0.4 + 0.32, 0, 1));
        return { x: ca * rx, y: liftY + sa * ry + terg, z, color: col, flex: 2.15 };
      },
      { tile: 15, matClass: 4, hull: true }
    );
    pushVascularVein(b, {
      pts: [
        [0, 1.18, -1.25],
        [0, 2.38, -2.55],
        [0, 1.92, -3.95],
      ],
      r0: 0.2,
      r1: 0.1,
      baseHex: SPROUT_MANTIS_PAL.mintDeep,
      pulseHex: SPROUT_MANTIS_PAL.boilCore,
      glow: 0.95,
    });
    pushGodzillaDorsalSpines(b, {
      count: 3,
      y0: 1.35,
      y1: 1.95,
      z0: -1.65,
      z1: -3.65,
      len: 0.74,
      r0: 0.24,
      baseHex: SPROUT_MANTIS_PAL.mintDeep,
      tipHex: SPROUT_MANTIS_PAL.mintBright,
    });

    body.add(buildChar(b, true));
  }

  // 2. TRIANGULAR MANTIS NYMPH HEAD + JADE COMPOUND EYES + 2 SPROUTING MINT LEAVES
  const head = new THREE.Group();
  head.position.set(0, 4.82, 1.82);
  body.add(head);
  {
    const b = new Builder(SPROUT_MANTIS_PAL);
    // Sculpted heart-triangular mantis nymph head capsule (replaces boxy trapezoid `tbox`!)
    pushLoftedOrganism(
      b,
      11,
      16,
      (u, _ang, ca, sa) => {
        const y = -0.12 + u * 1.45;
        const triW = 0.55 + Math.pow(clamp(u, 0, 1), 0.58) * 1.38 * Math.sin(clamp(u * 0.88 + 0.1, 0, 1) * Math.PI);
        const rx = 0.98 * triW;
        const rz = (0.62 + Math.sin(u * Math.PI) * 0.36) * (sa > 0 ? 1.15 : 0.85);
        return {
          x: ca * rx,
          y,
          z: 0.28 + sa * rz,
          color: lerpHex(SPROUT_MANTIS_PAL.rindMid, SPROUT_MANTIS_PAL.limeBright, clamp(sa * 0.5 + 0.3, 0, 1)),
        };
      },
      { tile: 15, matClass: 4, hull: true }
    );
    pushOrganicScute(b, {
      x: 0,
      y: 0.58,
      z: 0.96,
      w: 0.88,
      h: 0.68,
      d: 0.28,
      rx: -0.1,
      keel: 0.34,
      baseHex: SPROUT_MANTIS_PAL.rindDeep,
      ridgeHex: SPROUT_MANTIS_PAL.limeBright,
      tile: 15,
      matClass: 4,
    });
    b.sym((s) => {
      // Sculpted crystal-faceted emerald-jade compound eyes + crisp proud dark pseudopupils + subtle jewel catchlight!
      pushLoftedOrganism(
        b,
        8,
        12,
        (u, _ang, ca, sa) => {
          const dome = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
          const mix = clamp(sa * 0.5 + ca * s * 0.32 + 0.24, 0, 1);
          return {
            x: s * 1.12 + ca * 0.52 * dome,
            y: 0.78 + (u - 0.5) * 1.44,
            z: 0.48 + sa * 0.58 * dome,
            color: lerpHex(SPROUT_MANTIS_PAL.eyeDeep, mix > 0.52 ? SPROUT_MANTIS_PAL.eyeJade : SPROUT_MANTIS_PAL.mintDeep, clamp(mix * 1.15, 0, 1)),
          };
        },
        { tile: 16, matClass: 8 }
      );
      b.ball('eyeDeep', 0.22, 1, s * 1.38, 0.78, 0.96, 0.64, 0.96, 0.48);
      b.gball(0xffffff, 1.18, 0.09, 0, s * 1.42, 1.06, 0.86);
    });
    // 3 ruby-jade median dorsal ocelli gems between the antennae!
    b.gball(0xff4d6a, 1.35, 0.1, 0, 0, 0.98, 0.94);
    b.sym((s) => b.gball(0xff4d6a, 1.35, 0.09, 0, s * 0.18, 1.12, 0.9));

    // ONLY TWO simple sprouting Mint Leaves on top of the head (reaching world `y ≈ 10.85u` — half of Reaper's ~21.8u!)
    b.sym((s) => {
      addSproutLeaf(b, {
        x: s * 0.24,
        y: 1.22,
        z: 0.22,
        len: 2.35,
        wid: 0.88,
        rx: -0.18,
        ry: s * 0.22,
        rz: -s * 0.44,
      });
    });

    head.add(buildChar(b, false));
  }

  // Articulated probing mantis nymph antennae (`antennaL`, `antennaR`, zero glow sub-mesh!)
  const antennaL = new THREE.Group();
  const antennaR = new THREE.Group();
  for (const [s, antNode] of /** @type {const} */ ([[1, antennaL], [-1, antennaR]])) {
    antNode.position.set(s * 0.36, 1.22, 0.62);
    const ab = new Builder(SPROUT_MANTIS_PAL);
    pushSweptTube(
      ab,
      [
        [0, 0, 0],
        [s * 0.48, 0.92, 0.38],
        [s * 1.08, 1.54, 0.12],
      ],
      (u) => (1 - u * 0.72) * 0.12,
      { tubularSegs: 8, radialSegs: 6, color: SPROUT_MANTIS_PAL.rindDeep, tile: 15, matClass: 7 }
    );
    antNode.add(buildChar(ab, false));
    head.add(antNode);
  }

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.08, 0.55);
  head.add(jaw);
  const mandibleL = new THREE.Group();
  const mandibleR = new THREE.Group();
  for (const [s, mNode] of /** @type {const} */ ([[1, mandibleL], [-1, mandibleR]])) {
    mNode.position.set(s * 0.38, -0.05, 0.22);
    const mb = new Builder(SPROUT_MANTIS_PAL);
    pushCurvedHorn(mb, {
      pts: [[0, 0, 0], [s * 0.12, -0.12, 0.38], [-s * 0.22, -0.18, 0.68]],
      r0: 0.2,
      r1: 0.04,
      baseHex: SPROUT_MANTIS_PAL.rindMid,
      tipHex: SPROUT_MANTIS_PAL.claw,
    });
    mNode.add(buildChar(mb, false));
    jaw.add(mNode);
  }

  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(0, 0.12, 1.15);
  head.add(muzzleAnchor);

  // 3. SERRATED LIME-MELON RAPTORIAL FOREBLADES (`armL`, `armR`)
  /** @param {1 | -1} side */
  const makeScytheArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.84, 3.98, 1.68);
    body.add(arm);
    const b = new Builder(SPROUT_MANTIS_PAL);
    addJointBulb(b, { rx: 0.44, ry: 0.44, rz: 0.44, topHex: SPROUT_MANTIS_PAL.rindMid, botHex: SPROUT_MANTIS_PAL.rindDeep, tile: 15, matClass: 4 });
    // Sleek carinated emerald chitin raptorial coxa/femur + gleaming curved pale-jade crescent mini-scythe (zero macaroni tube!)
    pushInsectExoskeletonLimb(b, {
      pts: [
        [0, 0, 0],
        [side * 0.54, -0.96, 1.05],
        [side * 0.48, -0.32, 2.28],
      ],
      r0: 0.44,
      r1: 0.34,
      side,
      sx: 0.72,
      sy: 1.08,
      rindDeepHex: SPROUT_MANTIS_PAL.rindDeep,
      rindBrightHex: SPROUT_MANTIS_PAL.rindMid,
      membraneHex: SPROUT_MANTIS_PAL.limeBright,
      spineTipHex: SPROUT_MANTIS_PAL.claw,
      spines: 2,
    });
    // Proudly curved pearlescent honeydew-jade juvenile crescent scythe sweeping forward & downward!
    pushLoftedOrganism(
      b,
      12,
      12,
      (u, _ang, ca, sa) => {
        const arc = Math.sin(u * Math.PI);
        const z = 2.26 + arc * 0.62 - u * 0.96;
        const y = -0.26 - u * 2.48;
        const env = Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.62) * Math.PI);
        const rx = 0.16 * env;
        const rz = 0.54 * env;
        const isEdge = sa > 0.25;
        const col = isEdge ? SPROUT_MANTIS_PAL.claw : lerpHex(SPROUT_MANTIS_PAL.rindMid, SPROUT_MANTIS_PAL.melonFlesh, clamp(sa + 0.62, 0, 1));
        return { x: side * 0.48 + ca * rx, y: y + sa * 0.18, z: z + sa * rz, color: col };
      },
      { tile: 5, matClass: 4 }
    );
    for (let t = 0; t < 2; t++) {
      const f = 0.34 + t * 0.28;
      const ty = -0.26 - f * 2.48;
      const tz = 2.26 + Math.sin(f * Math.PI) * 0.62 - f * 0.96;
      pushCurvedHorn(b, {
        pts: [[side * 0.48, ty, tz - 0.14], [side * 0.48, ty - 0.18, tz - 0.34], [side * 0.48, ty - 0.36, tz - 0.52]],
        r0: 0.16,
        r1: 0.05,
        baseHex: SPROUT_MANTIS_PAL.rindMid,
        tipHex: SPROUT_MANTIS_PAL.claw,
      });
    }
    arm.add(buildChar(b, false));
    return arm;
  };
  const armL = makeScytheArm(1);
  const armR = makeScytheArm(-1);

  // 4. FOUR 2-JOINTED WALKING MANTIS STRIDER LEGS (`leg -> shin` for natural knee articulation!)
  /** @param {1 | -1} side @param {boolean} isFront */
  const makeStriderLeg = (side, isFront) => {
    const leg = new THREE.Group();
    leg.position.set(side * (isFront ? 0.96 : 1.08), -0.15, isFront ? 0.85 : -0.65);
    body.add(leg);
    {
      const b = new Builder(SPROUT_MANTIS_PAL);
      addJointBulb(b, { rx: 0.46, ry: 0.46, rz: 0.46, topHex: SPROUT_MANTIS_PAL.rindMid, botHex: SPROUT_MANTIS_PAL.rindDeep, tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(b, {
        pts: [
          [0, 0, 0],
          [side * 1.48, 0.92, isFront ? 0.55 : -0.55],
          [side * 2.08, -2.05, isFront ? 0.92 : -0.92],
        ],
        r0: 0.58,
        r1: 0.42,
        side,
        sx: 0.74,
        sy: 1.34,
        rindDeepHex: SPROUT_MANTIS_PAL.rindDeep,
        rindBrightHex: SPROUT_MANTIS_PAL.rindMid,
        membraneHex: SPROUT_MANTIS_PAL.rindNet,
        spineTipHex: SPROUT_MANTIS_PAL.claw,
        spines: 3,
      });
      addSproutLeaf(b, {
        x: side * 1.48,
        y: 0.96,
        z: isFront ? 0.55 : -0.55,
        len: 1.12,
        wid: 0.44,
        rx: isFront ? -0.42 : 0.42,
        ry: side * 0.45,
        rz: -side * 0.58,
      });
      leg.add(buildChar(b, false));
    }

    const shin = new THREE.Group();
    shin.position.set(side * 2.08, -2.05, isFront ? 0.92 : -0.92);
    leg.add(shin);
    leg.userData.shin = shin;
    {
      const sb = new Builder(SPROUT_MANTIS_PAL);
      addJointBulb(sb, { rx: 0.36, ry: 0.36, rz: 0.36, topHex: SPROUT_MANTIS_PAL.rindMid, botHex: SPROUT_MANTIS_PAL.rindDeep, tile: 15, matClass: 4 });
      pushInsectExoskeletonLimb(sb, {
        pts: [
          [0, 0, 0],
          [side * 0.1, -1.0, isFront ? 0.14 : -0.06],
          [side * 0.17, -1.91, isFront ? 0.26 : -0.13],
        ],
        r0: 0.34,
        r1: 0.2,
        side,
        sx: 0.76,
        sy: 1.2,
        rindDeepHex: SPROUT_MANTIS_PAL.rindDeep,
        rindBrightHex: SPROUT_MANTIS_PAL.rindMid,
        membraneHex: SPROUT_MANTIS_PAL.rindNet,
        spines: 0,
      });
      pushCurvedHorn(sb, {
        pts: [
          [side * 0.14, -1.79, isFront ? 0.26 : -0.13],
          [side * 0.22, -1.91, isFront ? 0.5 : 0.1],
          [side * 0.3, -2.01, isFront ? 0.72 : 0.3],
        ],
        r0: 0.16,
        r1: 0.04,
        baseHex: SPROUT_MANTIS_PAL.limeBright,
        tipHex: SPROUT_MANTIS_PAL.claw,
      });
      shin.add(buildChar(sb, false));
      addAnkle(leg, shin, [side * 0.15, -1.76, isFront ? 0.24 : -0.1], 0.08);
    }
    return leg;
  };

  const legFL = makeStriderLeg(1, true);
  const legFR = makeStriderLeg(-1, true);
  const legBL = makeStriderLeg(1, false);
  const legBR = makeStriderLeg(-1, false);

  return weldCompanionSkin({
    kind: /** @type {const} */ ('strider_mantis'),
    root,
    material: mat,
    shadowMesh,
    muzzleAnchor,
    baseBodyY: 4.25,
    organs: { mandibleL, mandibleR, antennaL, antennaR },
    joints: {
      body,
      head,
      jaw,
      armL,
      armR,
      legFL,
      legFR,
      legBL,
      legBR,
    },
  });
}

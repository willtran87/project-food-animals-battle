// @ts-check
/**
 * Zero-`rbox` Organic Bio-Culinary Sculptors & Species-Distinct Anatomy (`src/gfx/culinary-sculpt.js`).
 *  - Eliminates flat rectangular sandwich bread slabs, square cheese blocks, cubic butter pats,
 *    stuck-on polka-dot pearl balls, and mammalian-style tubes on insectoid limbs.
 *  - Provides:
 *      • `pushArtisanLoafDome`: Vaulted, blistered, turtle-domed sourdough/brioche carapace tiers
 *      • `pushDrapedMeltedCheese`: Gravity-draped viscous molten-cheddar curtains with meniscus drips
 *      • `pushOrganicButterPat`: Heat-slumped scalloped butter medallions with simmering pool skirts
 *      • `pushVascularVein`: Throbbing 3D bio-culinary veins / nectar siphon ducts (`aFx.w = 2.86`)
 *      • `pushGlandBlister`: Raised dermal scale/chitin crater cradling a living translucent pearl/berry organ
 *      • `pushInsectExoskeletonLimb`: Carinated hexagonal chitin femur/tibia with glowing arthrodial membranes
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { pushCurvedHorn, pushHexCrystal } from './anatomy.js';
import { Builder } from './build.js';

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();

/**
 * Sculpt a vaulted, oval-hexagonal, blistered Artisan Brioche / Sourdough Tortoise-Carapace Tier!
 * Replaces every rectangular `b.rbox` bread/toast slab on Banquet Shell and Butterback.
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   w: number, h: number, d: number,
 *   rx?: number, ry?: number, rz?: number,
 *   dome?: number,
 *   scallopAmp?: number,
 *   splitTop?: boolean,
 *   crustHex: number,
 *   toastHex: number,
 *   crumbHex: number,
 *   crownHex?: number,
 *   flex?: number
 * }} o
 */
export function pushArtisanLoafDome(b, o) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  _q.setFromEuler(_e);
  const dome = o.dome ?? 0.65;
  const scallopAmp = o.scallopAmp ?? 0.06;
  const crownCol = o.crownHex ?? o.toastHex;

  pushLoftedOrganism(
    b,
    13,
    24,
    (u, ang, ca, sa) => {
      // u = 0 (crumb underside / plastron-facing base) -> u = 1 (vaulted golden-brown carapace apex)
      const rimProfile = Math.sin(clamp(u * 0.92 + 0.06, 0.03, 0.99) * Math.PI);
      const topTaper = u > 0.45 ? Math.cos(((u - 0.45) / 0.55) * Math.PI * 0.48) : 1.0;
      // Turtle-carapace hexagonal scute scalloping + split-top artisan bread cleft!
      const scuteScallop = 1 + scallopAmp * Math.cos(ang * 8) * rimProfile;
      const splitCleft = o.splitTop && u > 0.55 ? 0.14 * Math.exp(-ca * ca * 14) * (u - 0.55) : 0;
      const blister = 0.035 * Math.sin(ang * 11 + u * 9) * rimProfile;

      const radScale = (0.42 + 0.58 * Math.pow(rimProfile, 0.45)) * topTaper * (scuteScallop + blister);
      const lx = ca * o.w * 0.5 * radScale;
      const ly = sa * o.h * 0.5 * radScale;
      // Vault outward along local -Z (dorsal shell direction) or +Y depending on orientation: local +Z is thickness axis!
      const archVault = (1 - (ca * ca + sa * sa) * 0.45 * radScale * radScale) * o.d * dome * Math.pow(u, 0.85);
      const lz = (u - 0.35) * o.d + archVault - splitCleft * o.d;
      _v.set(lx, ly, lz).applyQuaternion(_q);

      let col = o.crustHex;
      if (u < 0.24) {
        col = o.crumbHex;
      } else if (u > 0.72) {
        // Baker-scored diagonal ear & golden Maillard glaze
        const slash = Math.abs(Math.sin((ca * 2.4 - sa * 1.8) * 3.2)) < 0.13 && Math.abs(ca) < 0.65 && Math.abs(sa) < 0.65;
        col = slash ? o.crumbHex : lerpHex(o.toastHex, crownCol, (u - 0.72) / 0.28);
      } else {
        col = lerpHex(o.crustHex, o.toastHex, (u - 0.24) / 0.48);
      }

      return {
        x: o.x + _v.x,
        y: o.y + _v.y,
        z: o.z + _v.z,
        color: col,
        flex: o.flex ?? 0,
      };
    },
    { tile: 1, matClass: 3 }
  );
}

/**
 * Sculpt a gravity-draped, viscous Molten Cheddar Curtain with soft folded corners & meniscus drips!
 * Replaces every rectangular `b.rbox('cheese')` & `b.rbox('boilSeam')` slab.
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   w: number, h: number, d: number,
 *   rx?: number, ry?: number, rz?: number,
 *   drapeDrop?: number,
 *   cheeseHex: number,
 *   hotHex: number,
 *   flex?: number
 * }} o
 */
export function pushDrapedMeltedCheese(b, o) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  _q.setFromEuler(_e);
  const drop = o.drapeDrop ?? 0.85;

  pushLoftedOrganism(
    b,
    10,
    22,
    (u, ang, ca, sa) => {
      const env = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
      const lobe = 1 + 0.18 * Math.cos(ang * 4 - 0.4) + 0.08 * Math.sin(ang * 7);
      const lx = ca * o.w * 0.5 * Math.pow(env, 0.38) * lobe;
      const cornerSag = Math.pow(Math.max(0, Math.abs(ca) * 0.7 + Math.max(0, -sa) * 0.6), 1.6) * drop;
      const ly = sa * o.h * 0.5 * Math.pow(env, 0.38) * lobe - cornerSag;
      const meniscus = Math.sin(env * Math.PI) * 0.18;
      const lz = (u - 0.5) * o.d + meniscus;
      _v.set(lx, ly, lz).applyQuaternion(_q);

      const col = lerpHex(o.hotHex, o.cheeseHex, clamp(0.25 + env * 0.75, 0, 1));
      return {
        x: o.x + _v.x,
        y: o.y + _v.y,
        z: o.z + _v.z,
        color: col,
        flex: o.flex ?? 2.74,
      };
    },
    { tile: 6, matClass: 2 }
  );
}

/**
 * Sculpt a heat-slumped, scalloped golden Butter Medallion with a simmering pooled butter skirt!
 * Replaces boxy `b.rbox('butter')` cubes.
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   r: number, thick: number,
 *   rx?: number, ry?: number, rz?: number,
 *   butterHex: number,
 *   richHex: number
 * }} o
 */
export function pushOrganicButterPat(b, o) {
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'XYZ');
  _q.setFromEuler(_e);

  pushLoftedOrganism(
    b,
    9,
    18,
    (u, ang, ca, sa) => {
      // Softly rounded cushion square (`cos(4*ang)`) slumping into a wider pooled skirt at u < 0.28!
      const softSquare = 1 + 0.11 * Math.cos(ang * 4) + 0.04 * Math.sin(ang * 9);
      const poolSkirt = u < 0.28 ? 1.24 - (u / 0.28) * 0.24 : 1.0 - Math.pow((u - 0.28) / 0.72, 1.8) * 0.68;
      const rad = o.r * softSquare * poolSkirt;
      const lx = ca * rad;
      const ly = (u - 0.15) * o.thick;
      const lz = sa * rad;
      _v.set(lx, ly, lz).applyQuaternion(_q);
      return {
        x: o.x + _v.x,
        y: o.y + _v.y,
        z: o.z + _v.z,
        color: u < 0.32 ? o.richHex : lerpHex(o.richHex, o.butterHex, (u - 0.32) / 0.68),
        flex: 2.72,
      };
    },
    { tile: 6, matClass: 2 }
  );
}

/**
 * Sculpt a throbbing 3D superficial bio-vascular vein / nectar-siphon duct (`aFx.w = 2.86`)
 * that physically fuses culinary organs (cauldron, parfait chalice, butter boiler, melon gaster) into animal musculature!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   pts: Array<[number, number, number]>,
 *   r0: number,
 *   r1?: number,
 *   baseHex: number,
 *   pulseHex: number,
 *   glow?: number
 * }} o
 */
export function pushVascularVein(b, o) {
  const rEnd = o.r1 ?? o.r0 * 0.45;
  pushSweptTube(
    b,
    o.pts,
    (u) => lerp(o.r0, rEnd, u) * (1 + 0.14 * Math.sin(u * Math.PI * 5)),
    {
      tubularSegs: 11,
      radialSegs: 8,
      color: (u, sa) => lerpHex(o.baseHex, o.pulseHex, clamp(0.4 + sa * 0.45 + (1 - u) * 0.2, 0, 1)),
      tile: 6,
      matClass: 2,
      flex: 2.86,
      glow: o.glow ?? 0,
    }
  );
}

/**
 * Sculpt a raised dermal scale/fur/chitin crater cradling an embedded, pulsing translucent bio-organ blister
 * (replaces stuck-on polka-dot boba spheres and floating berry balls!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   x: number, y: number, z: number,
 *   nx?: number, ny?: number, nz?: number,
 *   r: number,
 *   rimHex: number,
 *   sacHex: number,
 *   coreHex: number
 * }} o
 */
export function pushGlandBlister(b, o) {
  const nx = o.nx ?? 0;
  const ny = o.ny ?? 1;
  const nz = o.nz ?? 0;
  const len = Math.hypot(nx, ny, nz) || 1;
  const dx = nx / len;
  const dy = ny / len;
  const dz = nz / len;

  // Raised dermal socket collar embedded in skin/scales
  b.ball(o.rimHex, o.r * 1.24, 1, o.x - dx * o.r * 0.24, o.y - dy * o.r * 0.24, o.z - dz * o.r * 0.24);
  // Pulsating translucent outer gland membrane + glossy core (`flex = 2.8`)
  b.flex(2.8);
  b.ball(o.sacHex, o.r * 1.04, 1, o.x + dx * o.r * 0.06, o.y + dy * o.r * 0.06, o.z + dz * o.r * 0.06);
  b.ball(o.coreHex, o.r * 0.86, 1, o.x + dx * o.r * 0.16, o.y + dy * o.r * 0.16, o.z + dz * o.r * 0.16);
  b.flex(0);
}

/**
 * Sculpt an authentic carinated, hexagonal-plated Praying-Mantis Exoskeleton Femur/Tibia
 * with glowing arthrodial joint membranes and ventral catch-spines (replaces mammalian muscle tubes on Mantises!).
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   pts: Array<[number, number, number]>,
 *   r0: number,
 *   r1: number,
 *   side?: 1 | -1,
 *   sx?: number,
 *   sy?: number,
 *   rindDeepHex: number,
 *   rindBrightHex: number,
 *   membraneHex: number,
 *   spineTipHex?: number,
 *   spines?: number
 * }} o
 */
export function pushInsectExoskeletonLimb(b, o) {
  const sx = o.sx ?? 0.78;
  const sy = o.sy ?? 1.18;
  pushSweptTube(
    b,
    o.pts,
    (u) => {
      const env = 1 + 0.22 * Math.sin(Math.pow(clamp(u, 0.02, 0.98), 0.75) * Math.PI);
      const plateStep = 1 - 0.08 * Math.exp(-Math.pow((u - 0.12) / 0.05, 2)) - 0.08 * Math.exp(-Math.pow((u - 0.88) / 0.05, 2));
      return lerp(o.r0, o.r1, u) * env * plateStep;
    },
    {
      tubularSegs: 15,
      radialSegs: 8, // Sharp hexagonal/octagonal insectoid carina facets!
      sx,
      sy,
      color: (u, sa, ca) => {
        const isMembrane = u < 0.13 || u > 0.87;
        if (isMembrane) return o.membraneHex;
        const keel = Math.abs(ca) < 0.26 || Math.abs(sa) > 0.84;
        return keel ? o.rindBrightHex : lerpHex(o.rindDeepHex, o.rindBrightHex, clamp(sa * 0.45 + 0.45, 0, 1));
      },
      tile: 15,
      matClass: 4,
      flex: (u) => (u < 0.14 || u > 0.86 ? 2.74 : 1.32),
    }
  );

  const nSpines = o.spines ?? 0;
  if (nSpines > 0 && o.pts.length >= 2) {
    const p0 = o.pts[0];
    const pN = o.pts[o.pts.length - 1];
    const s = o.side ?? 1;
    for (let k = 0; k < nSpines; k++) {
      const f = 0.24 + (k / Math.max(1, nSpines - 1)) * 0.54;
      const bx = lerp(p0[0], pN[0], f) + s * o.r0 * 0.42;
      const by = lerp(p0[1], pN[1], f);
      const bz = lerp(p0[2], pN[2], f) - o.r0 * 0.55;
      pushCurvedHorn(b, {
        pts: [
          [bx, by, bz],
          [bx + s * 0.18, by - 0.24, bz - 0.42],
          [bx + s * 0.26, by - 0.52, bz - 0.78],
        ],
        r0: o.r0 * 0.22,
        r1: 0.035,
        baseHex: o.rindBrightHex,
        tipHex: o.spineTipHex ?? o.membraneHex,
      });
    }
  }
}

/**
 * Build Glacier Parfait's 3-stage Fused Dorsal Parfait Glacier Chalice (`crown`) + churning
 * Soft-Serve Parfait Vortex Organ (`parfaitSwirl`).
 *
 * @param {THREE.Group} torso
 * @param {THREE.Group} parfaitSwirl
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 * @param {(node: THREE.Object3D, stiffness: number, damping: number, linGain: number, angGain: number) => void} regSpring
 */
export function buildYetiParfaitCrownMeshes(torso, parfaitSwirl, buildChar, PAL, regSpring) {
  const crownIntact = new THREE.Group();
  crownIntact.position.set(0, 6.45, -1.55);
  {
    const b = new Builder(PAL);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pushHexCrystal(b, {
        x: Math.sin(a) * 2.88,
        y: 0.75,
        z: Math.cos(a) * 2.68,
        r: 1.02,
        len: 3.05,
        rx: Math.cos(a) * 0.28,
        rz: -Math.sin(a) * 0.28,
        baseHex: i % 2 === 0 ? PAL.iceDark : PAL.ice,
        tipHex: PAL.iceCore,
      });
    }
    crownIntact.add(buildChar(b, true));

    const sb = new Builder(PAL);
    pushLoftedOrganism(
      sb,
      16,
      24,
      (u, ang, ca, sa) => {
        const y = 0.4 + u * 3.85;
        const rBase = (1 - Math.pow(u, 1.32)) * 3.15;
        const flute = 1 + 0.16 * Math.sin(ang * 6 + u * 10);
        return {
          x: ca * rBase * flute,
          y,
          z: sa * rBase * flute,
          color: lerpHex(PAL.compote, PAL.furBright, clamp(u * 0.85 + 0.2, 0, 1)),
          flex: 2.35 + u * 0.45,
        };
      },
      { tile: 10, matClass: 6 }
    );

    for (let d = 0; d < 3; d++) {
      const a0 = (d * Math.PI * 2) / 3 + 0.35;
      pushSweptTube(
        sb,
        [
          [Math.cos(a0) * 0.75, 3.65, Math.sin(a0) * 0.75],
          [Math.cos(a0 + 0.55) * 1.95, 2.35, Math.sin(a0 + 0.55) * 1.95],
          [Math.cos(a0 + 1.05) * 2.85, 0.95, Math.sin(a0 + 1.05) * 2.85],
        ],
        (u) => 0.34 - u * 0.08,
        { tubularSegs: 10, radialSegs: 7, sx: 1.35, sy: 0.55, color: PAL.compote, tile: 11, matClass: 2, flex: 2.55 }
      );
    }

    sb.ball('berry', 0.96, 2, -1.25, 2.95, 0.92);
    sb.ball('berry', 0.92, 2, 1.15, 2.85, 0.98);
    sb.ball('berry', 0.88, 2, -0.15, 2.75, -1.55);
    sb.cone('strawberry', 1.22, 2.35, 10, -0.45, 3.95, -0.25, -0.14, 0, 0.18);
    sb.ball('strawHeart', 0.78, 1, -0.35, 3.75, 0.42, 0.95, 1.15, 0.28);
    sb.ball('leaf', 0.95, 1, -1.45, 3.35, -0.55, 1.55, 0.28, 0.85, 0.2, 0.4, -0.3);
    sb.ball('leaf', 0.88, 1, -0.85, 3.45, -1.25, 0.85, 0.28, 1.5, -0.25, -0.3, 0.2);
    pushHexCrystal(sb, { x: 1.45, y: 3.75, z: -0.5, r: 0.95, len: 3.55, rx: -0.18, rz: -0.3, baseHex: PAL.ice, tipHex: PAL.iceCore, glow: 1.55 });

    pushSweptTube(
      sb,
      [
        [0.95, 2.15, 0.15],
        [1.82, 4.0, 0.0],
        [2.65, 5.85, -0.15],
      ],
      () => 0.52,
      {
        tubularSegs: 14,
        radialSegs: 10,
        color: (u, sa, ca) => (Math.sin(u * 22 + Math.atan2(sa, ca) * 2) > 0.35 ? PAL.choc : PAL.wafer),
        tile: 15,
        matClass: 5,
      }
    );
    pushSweptTube(
      sb,
      [
        [-0.75, 2.1, -0.45],
        [-1.45, 3.65, -0.85],
        [-2.1, 5.1, -1.2],
      ],
      () => 0.44,
      {
        tubularSegs: 12,
        radialSegs: 9,
        color: (u, sa, ca) => (Math.sin(u * 20 + Math.atan2(sa, ca) * 2) > 0.35 ? PAL.choc : PAL.wafer),
        tile: 15,
        matClass: 5,
      }
    );
    parfaitSwirl.add(buildChar(sb, true));
    crownIntact.add(parfaitSwirl);
  }
  torso.add(crownIntact);
  regSpring(crownIntact, 76, 8.0, 0.025, 0.28);

  const crownDamaged = new THREE.Group();
  crownDamaged.position.set(0, 6.45, -1.55);
  {
    const b = new Builder(PAL);
    b.gbox('compote', 1.4, 3.8, 0.42, 0.48, 0, 2.4, 1.45, 0, 0, 0.35);
    pushHexCrystal(b, { x: -1.9, y: 1.8, z: 1.2, r: 0.62, len: 2.1, rx: 0.4, rz: 0.5, baseHex: PAL.iceDark, tipHex: PAL.ice });
    crownDamaged.add(buildChar(b, false));
  }
  crownDamaged.visible = false;
  torso.add(crownDamaged);

  const crownBroken = new THREE.Group();
  crownBroken.position.set(0, 6.45, -1.55);
  {
    const b = new Builder(PAL);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pushHexCrystal(b, { x: Math.sin(a) * 2.55, y: 0.4, z: Math.cos(a) * 2.35, r: 0.85, len: 1.45, baseHex: PAL.iceDark, tipHex: PAL.ice });
    }
    b.ball('compote', 1.65, 1, 0, 0.72, 0, 1.1, 0.45, 0.98);
    crownBroken.add(buildChar(b, false));
  }
  crownBroken.visible = false;
  torso.add(crownBroken);

  return { intact: crownIntact, damaged: crownDamaged, broken: crownBroken };
}

// @ts-check
/**
 * High-Craft Facial Expressiveness, Layered Dermal/Fur Micro-Sculpting & Artisan Culinary Details
 * (`src/gfx/titan-detail.js`).
 *
 * Keeps per-Titan model modules lean (`< 34 KB`) while elevating close-up facial readability,
 * catchlight glints, mouthpart anatomy, and mouth-watering culinary craftsmanship across all 4 Titans & Minions.
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { Builder } from './build.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { pushCurvedHorn, pushOrganicScute } from './anatomy.js';

/**
 * Sculpt a wavy, crispy-edged Seared Smoky Bacon Ribbon (`Tile 13`) with mahogany-meat & ivory-fat marbling!
 * @param {import('./build.js').Builder} b
 * @param {Array<[number, number, number]>} pts
 * @param {number} width
 * @param {number} meatHex
 * @param {number} fatHex
 */
export function pushBaconRibbon(b, pts, width, meatHex, fatHex) {
  pushSweptTube(
    b,
    pts,
    (u) => width * (0.92 + 0.16 * Math.sin(u * Math.PI * 5)),
    {
      tubularSegs: 14,
      radialSegs: 8,
      sx: 1.55,
      sy: 0.24,
      ribFreq: 7,
      ribAmp: 0.12,
      color: (u, sa, ca) => {
        const stripe = Math.sin(ca * 5.2 + Math.sin(u * 10) * 0.7);
        return stripe > 0.22 ? fatHex : lerpHex(meatHex, fatHex, clamp(0.18 + Math.max(0, sa) * 0.22, 0, 1));
      },
      tile: 13,
      matClass: 2,
      flex: 0.22,
    }
  );
}

/**
 * 01 · BANQUET SHELL (`sandwich_tortoise`) Facial & Artisan Sandwich Craftsmanship:
 *  - `'head'`: Serrated alligator-snapper keratin tomium beak cusps, supraorbital horned brow scutes, dappled cranial plates.
 *  - `'jaw'`: Hooked lower snapper beak spike + interlocking lower tomium serrations.
 *  - `'sandwich'`: Crispy wavy seared bacon ribbons, sliced heirloom tomato wheels with seed-gel locules, and a pimento-stuffed green olive!
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'head' | 'jaw' | 'sandwich' | 'spireOlive'} part
 */
export function pushTortoiseHeadAndSandwichDetail(b, pal, part) {
  const baconMeat = 0x7c2618;
  const baconFat = 0xf4d5a6;
  const oliveGreen = 0x6e8c28;
  const tomatoGel = 0xff5e3a;

  if (part === 'head') {
    // Dappled polygonal cranial tortoise scutes across the upper snout & forehead
    for (let i = 0; i < 3; i++) {
      pushOrganicScute(b, {
        x: 0,
        y: 2.08 - i * 0.24,
        z: 1.45 + i * 0.62,
        w: 1.45 - i * 0.26,
        h: 0.75,
        d: 0.42,
        rx: -Math.PI * 0.42,
        keel: 0.26,
        baseHex: pal.scaleTop,
        ridgeHex: pal.crust,
        rimHex: pal.shellRim,
        tile: 3,
      });
    }
    b.sym((s) => {
      // Fierce supraorbital brow armor ridge framing the forward-angled amber reptile eyes
      pushOrganicScute(b, {
        x: s * 1.48,
        y: 1.88,
        z: 1.68,
        w: 0.62,
        h: 0.44,
        d: 1.25,
        ry: s * 0.45,
        rz: -s * 0.34,
        keel: 0.38,
        baseHex: pal.shellRim,
        ridgeHex: pal.toast,
        tile: 3,
      });
      // Interlocking serrated Alligator-Snapper keratin tomium beak cusps along upper jaw margin
      for (let t = 0; t < 3; t++) {
        const tz = 1.65 + t * 0.56;
        const tx = s * (1.16 - t * 0.16);
        pushCurvedHorn(b, {
          pts: [
            [tx, 0.44, tz],
            [tx * 0.98, 0.08, tz + 0.06],
            [tx * 0.94, -0.26, tz + 0.02],
          ],
          r0: 0.22 - t * 0.02,
          r1: 0.04,
          baseHex: pal.clawBase,
          tipHex: pal.claw,
          keel: 0.32,
        });
      }
    });
  } else if (part === 'jaw') {
    // Hooked lower alligator-snapper keratin beak tip + lateral tomium serrations
    pushCurvedHorn(b, {
      pts: [
        [0, -0.18, 2.28],
        [0, 0.24, 2.66],
        [0, 0.68, 2.74],
      ],
      r0: 0.44,
      r1: 0.07,
      baseHex: pal.clawBase,
      tipHex: pal.claw,
      keel: 0.36,
    });
    b.sym((s) => {
      for (let t = 0; t < 2; t++) {
        const tz = 1.25 + t * 0.58;
        pushCurvedHorn(b, {
          pts: [
            [s * (0.86 - t * 0.12), -0.04, tz],
            [s * (0.88 - t * 0.12), 0.28, tz + 0.05],
            [s * (0.84 - t * 0.12), 0.54, tz + 0.04],
          ],
          r0: 0.19,
          r1: 0.04,
          baseHex: pal.clawBase,
          tipHex: pal.claw,
        });
      }
    });
  } else if (part === 'sandwich') {
    // Wavy Crispy Seared Smoky Bacon Ribbons & Heirloom Tomato Wheels peeking around shoulders & flanks!
    b.sym((s) => {
      pushBaconRibbon(
        b,
        [
          [s * 2.45, 6.45, -3.55],
          [s * 3.65, 5.55, -3.85],
          [s * 4.35, 4.35, -3.72],
        ],
        0.54,
        baconMeat,
        baconFat
      );
      pushBaconRibbon(
        b,
        [
          [s * 3.85, 3.15, -3.65],
          [s * 4.28, 1.95, -3.75],
          [s * 3.52, 0.85, -3.48],
        ],
        0.5,
        baconMeat,
        baconFat
      );
      // Sliced Heirloom Tomato Wheel peeking above the upper shoulder lettuce & cheddar!
      b.cyl('tomato', 1.35, 1.35, 0.42, 14, s * 2.55, 6.28, -3.95, Math.PI * 0.46, 0, -s * 0.38);
      b.ball(tomatoGel, 0.42, 1, s * 2.75, 6.45, -3.88, 1.1, 0.85, 0.45);
      b.ball('seed', 0.13, 0, s * 2.86, 6.52, -3.84);
      // Crispy crinkle-cut emerald pickle chips peeking out along mid-flanks
      for (const py of [4.55, 1.85]) {
        b.cyl(0x4b8f29, 0.92, 0.92, 0.28, 12, s * 3.72, py, -4.08, Math.PI * 0.48, 0, -s * 0.44);
        b.cyl(0x9be066, 0.62, 0.62, 0.3, 10, s * 3.72, py, -4.08, Math.PI * 0.48, 0, -s * 0.44);
      }
      // Glossy golden honey-mustard glaze ribbon along lower-mid sandwich deck margin
      pushSweptTube(
        b,
        [
          [s * 2.95, 3.65, -4.16],
          [s * 3.85, 2.55, -4.22],
          [s * 3.32, 1.45, -4.02],
        ],
        (u) => 0.24 + Math.sin(u * Math.PI * 4) * 0.06,
        { tubularSegs: 9, radialSegs: 7, color: 0xf4b828, tile: 6, matClass: 2, flex: 0.22 }
      );
    });
  } else if (part === 'spireOlive') {
    // Glossy Pimento-Stuffed Green Cocktail Olive skewered on Banquet Shell's dorsal mast!
    b.ball(oliveGreen, 1.05, 2, 0, 9.55, -4.92, 0.92, 1.24, 0.92, -0.32, 0, 0);
    b.ball('tomato', 0.44, 1, 0, 10.35, -5.28, 0.88, 0.65, 0.88, -0.32, 0, 0);
  }
}

/**
 * 02 · GLACIER PARFAIT (`yogurt_yeti`) Facial Sculpting, Layered Snow-Fur Tufts & Frosted Berry Detail:
 *  - `'head'`: Pronounced silverback nasal bridge, cheekbone & brow ridges (lifts recessed blue face!), frosty cheek sideburns.
 *  - `'chest'`: Golden strawberry seed achenes + whipped-yogurt & granola-crunch frost rim around the chest heart!
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'head' | 'chest'} part
 */
export function pushYetiFaceFurAndBerryDetail(b, pal, part) {
  const skinHighlight = lerpHex(pal.skinBlue, pal.iceCore, 0.34);
  const granolaGold = 0xd49448;

  if (part === 'head') {
    // Pronounced Silverback Nasal Crest & Cheekbone Ridges (catches directional light inside the recessed muzzle!)
    pushSweptTube(
      b,
      [
        [0, 2.02, 2.38],
        [0, 1.66, 2.78],
        [0, 1.38, 3.12],
      ],
      (u) => 0.34 + u * 0.14,
      { tubularSegs: 7, radialSegs: 8, sx: 1.15, sy: 0.82, color: skinHighlight, tile: 2, matClass: 1 }
    );
    b.sym((s) => {
      // Sculpted silverback infraorbital cheekbone fold
      pushSweptTube(
        b,
        [
          [s * 0.58, 1.48, 2.78],
          [s * 1.18, 1.36, 2.46],
          [s * 1.62, 1.42, 1.92],
        ],
        () => 0.24,
        { tubularSegs: 7, radialSegs: 7, color: skinHighlight, tile: 2, matClass: 1 }
      );
      // Lush downward-curved snow-fur silverback sideburns framing the blue gorilla jawline (zero stiff horizontal spikes!)
      for (let k = 0; k < 3; k++) {
        pushCurvedHorn(b, {
          pts: [
            [s * (1.88 - k * 0.08), 1.88 - k * 0.42, 1.32 - k * 0.1],
            [s * (2.28 - k * 0.06), 1.44 - k * 0.44, 0.88 - k * 0.14],
            [s * (2.16 - k * 0.1), 0.84 - k * 0.44, 0.46 - k * 0.16],
          ],
          r0: 0.38 - k * 0.03,
          r1: 0.08,
          baseHex: pal.furBright,
          tipHex: pal.furCream,
          tile: 10,
          matClass: 6,
        });
      }
    });
  } else if (part === 'chest') {
    // Whipped-Yogurt & Crunchy-Granola Frost Collar framed wide around the chest crater (cleanly behind proud ruby heart!)
    b.flex(0);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const rx = Math.cos(a) * 1.46;
      const ry = 4.35 + Math.sin(a) * 1.48;
      const rz = 2.78 + Math.cos(a) * 0.06;
      if (i % 2 === 0) {
        b.ball('furBright', 0.28, 1, rx, ry, rz, 1.08, 0.96, 0.54);
      } else {
        b.ball(granolaGold, 0.22, 1, rx, ry, rz, 1.08, 0.96, 0.54);
      }
    }
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.48,
        y: 5.56,
        z: 2.74,
        w: 1.24,
        h: 0.96,
        d: 0.42,
        rx: -0.26,
        ry: s * 0.24,
        rz: -s * 0.42,
        keel: 0.36,
        baseHex: pal.iceDark,
        ridgeHex: pal.iceCore,
        rimHex: pal.furBright,
        tile: 14,
        matClass: 8,
      });
    });
    for (let k = -2; k <= 2; k++) {
      pushCurvedHorn(b, {
        pts: [[k * 0.56, 3.05, 3.16 - Math.abs(k) * 0.08], [k * 0.6, 2.58, 3.12 - Math.abs(k) * 0.08], [k * 0.54, 2.15, 3.04 - Math.abs(k) * 0.08]],
        r0: 0.34,
        r1: 0.07,
        baseHex: pal.furBright,
        tipHex: pal.furShadow,
        tile: 10,
        matClass: 6,
      });
    }
  }
}

/**
 * Add layered directional Silverback Snow-Fur Guard Tufts along Yeti forearms & calves!
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {1 | -1} side
 * @param {number} len
 * @param {number} r
 */
export function pushYetiLimbFurTufts(b, pal, side, len, r) {
  for (let k = 0; k < 3; k++) {
    const fy = -len * (0.22 + k * 0.24);
    pushCurvedHorn(b, {
      pts: [
        [side * r * 0.78, fy, -r * 0.25],
        [side * r * 1.14, fy - 0.52, -r * 0.55],
        [side * r * 1.02, fy - 1.08, -r * 0.78],
      ],
      r0: r * 0.28,
      r1: 0.08,
      baseHex: pal.furBright,
      tipHex: pal.furShadow,
      tile: 10,
      matClass: 6,
    });
  }
}

/**
 * 04 · MELON-GROVE REAPER (`melon_mint_mantis`) High-Contrast Chitin Facial Plates & Sliced-Honeydew Scythes:
 *  - `'head'`: Dark-emerald carinated Frons & triangular Clypeus facial shield (eliminating pale-yellow face washout!),
 *              3 ruby-rimmed glowing ocelli jewels, and dual white compound-eye specular catchlights!
 *  - `'scythe'`: Raised corky cream-netted dark-emerald outer rind spine (`Tile 15`) + alternating long/short ivory catch-spines!
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'head' | 'scythe'} part
 * @param {1 | -1} [side=1]
 */
export function pushMantisFaceAndScytheDetail(b, pal, part, side = 1) {
  const ocelliRuby = 0xff4d6a;

  if (part === 'head') {
    // Sculpted Dark-Emerald Chitin Frons & Triangular Clypeus Shield (crisp figure-ground contrast on the mantis face!)
    pushOrganicScute(b, {
      x: 0,
      y: 1.24,
      z: 1.88,
      w: 1.56,
      h: 1.18,
      d: 0.46,
      rx: -0.14,
      keel: 0.36,
      baseHex: pal.rindDeep,
      ridgeHex: pal.rindMid,
      rimHex: pal.mintBright,
      tile: 15,
      matClass: 4,
    });
    // Lower triangular Labrum plate above scissor mandibles
    pushOrganicScute(b, {
      x: 0,
      y: 0.36,
      z: 1.96,
      w: 1.08,
      h: 0.82,
      d: 0.42,
      rx: 0.16,
      keel: 0.34,
      baseHex: pal.rindDeep,
      ridgeHex: pal.limeBright,
      tile: 15,
      matClass: 4,
    });
    // Authentic 3-Ocelli Triangle (ruby-rimmed glowing nectar jewels between the antennae!)
    b.ball('rindDeep', 0.25, 0, 0, 1.52, 2.08);
    b.gball(ocelliRuby, 1.45, 0.17, 0, 0, 1.52, 2.14);
    b.sym((s) => {
      b.ball('rindDeep', 0.22, 0, s * 0.38, 1.76, 1.98);
      b.gball(ocelliRuby, 1.45, 0.15, 0, s * 0.38, 1.76, 2.04);
      // Crisp dual white pixel-art jewel catchlight glints seated high on upper-outer cornea (never obscuring the dark pseudopupil!)
      b.gball(0xffffff, 1.18, 0.15, 0, s * 2.52, 1.88, 1.94, 0.78, 1.14, 0.54);
      b.gball(0xffffff, 1.12, 0.09, 0, s * 2.28, 1.62, 2.18);
    });
  } else if (part === 'scythe') {
    // Corky Cream-Netted Dark-Emerald Outer Melon Rind Ridge (`Tile 15`) framing the translucent honeydew-jade blade!
    pushLoftedOrganism(
      b,
      11,
      10,
      (u, _ang, ca, sa) => {
        const y = -0.15 - u * 4.45;
        const env = Math.sin(clamp(u, 0.03, 0.97) * Math.PI);
        const lx = side * 0.08 + ca * 0.44 * Math.pow(env, 0.45);
        const lz = -0.45 - Math.sin(u * Math.PI) * 0.28 + sa * 0.36 * env;
        const isNet = Math.abs(Math.sin(u * 26)) < 0.22 || Math.abs(Math.cos(ca * 8)) < 0.2;
        return {
          x: lx,
          y,
          z: lz,
          color: isNet ? lerpHex(pal.rindMid, pal.melonCore, 0.52) : pal.rindDeep,
        };
      },
      { tile: 15, matClass: 4 }
    );
    // Alternating Long & Short Ivory-Tipped Raptorial Tibial Catch-Spines along the inner honeydew cutting bevel!
    for (let k = 0; k < 6; k++) {
      const u = 0.16 + (k / 5) * 0.68;
      const isLong = k % 2 === 0;
      const spLen = isLong ? 0.92 : 0.56;
      const sy = -0.25 - u * 4.2;
      const sz = 0.85 + Math.sin(u * Math.PI) * 0.55;
      pushCurvedHorn(b, {
        pts: [
          [side * 0.08, sy, sz],
          [side * (0.04 - 0.08), sy - 0.18, sz + spLen * 0.55],
          [side * -0.06, sy - 0.36, sz + spLen],
        ],
        r0: isLong ? 0.17 : 0.12,
        r1: 0.03,
        baseHex: pal.mintMid,
        tipHex: pal.claw,
      });
    }
    // 4 luminous golden honeydew-seed rib inlays proud along the sunlit scythe blade bevel (explicit flex(0)!)
    b.flex(0);
    for (let k = 0; k < 4; k++) {
      b.ball(pal.seedGold, 0.17, 0, side * 0.16, -0.95 - k * 0.72, 0.44, 0.68, 1.32, 0.72);
    }
  }
}

const COLLAR_PAL = {
  iron: 0x262b36,
  clasp: 0x384152,
  copper: 0xc8743c,
  cyan: 0x52ecff,
  crimson: 0xff4230,
  amber: 0xffa82c,
  emerald: 0x5effd8,
  gold: 0xffe266,
};

/**
 * Lazily construct & animate diegetic 3D Campaign Neural Restraint Collars / Pain-Muzzles / Ark Crown-Collars
 * on each Titan rig using `rig.mat` (`0` new shaders = `lateCompiles === 0`, `+0` Skirmish draw calls!).
 * @param {any} fighter
 * @param {number} dt
 */
export function syncTitanRestraintVisual(fighter, dt) {
  const rig = fighter?.rig;
  if (!rig?.joints || !rig.mat) return;
  const mode = fighter._restraintMode || null;
  if (!mode && !rig._restraintGroups) return;

  if (mode && !rig._restraintGroups) {
    const J = rig.joints;
    const id = fighter.spec?.id;
    /** @type {THREE.Group[]} */
    const groups = [];
    const buildGrp = (/** @type {Builder} */ b) => {
      b.inlineGlow = true;
      const g = b.build(rig.mat, { shadow: false, receiveShadow: false });
      g.userData.isRestraint = true;
      return g;
    };

    if (id === 'sandwich_tortoise' && J.neck1) {
      const b = new Builder(COLLAR_PAL);
      b.torus('iron', 1.98, 0.34, 0, 0, 0, Math.PI * 0.5, 0, 0, 16);
      b.flex(6.0);
      b.gtorus('cyan', 2.05, 2.04, 0.13, 0, 0.24, 0, Math.PI * 0.5, 0, 0, 16);
      b.gtorus('cyan', 2.05, 2.04, 0.13, 0, -0.24, 0, Math.PI * 0.5, 0, 0, 16);
      b.flex(0);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        b.box('clasp', 0.55, 0.72, 0.55, Math.cos(a) * 2.04, 0, Math.sin(a) * 2.04, 0, -a, 0);
        b.cone('copper', 0.14, 0.62, 6, Math.cos(a) * 2.38, 0, Math.sin(a) * 2.38, 0, -a, -Math.PI * 0.5);
      }
      for (const sx of [-0.65, 0.65]) {
        b.cyl('iron', 0.11, 0.14, 1.35, 6, sx, 0.78, -1.98, -0.28, 0, 0);
        b.cyl('copper', 0.15, 0.16, 0.34, 6, sx, 0.36, -1.86, -0.28, 0, 0);
        b.flex(5.0);
        b.gball('crimson', 2.15, 0.24, 0, sx, 1.42, -2.18);
        b.flex(0);
      }
      const g = buildGrp(b);
      g.position.set(0, 1.52, 0.28);
      g.rotation.x = 0.18;
      J.neck1.add(g);
      groups.push(g);
    } else if (id === 'yogurt_yeti' && J.head) {
      const b = new Builder(COLLAR_PAL);
      b.torus('iron', 2.38, 0.34, 0, 0.15, 0.35, Math.PI * 0.5, 0, 0, 16);
      b.flex(6.0);
      b.gtorus('crimson', 2.1, 2.42, 0.14, 0, 0.22, 0.35, Math.PI * 0.5, 0, 0, 16);
      b.flex(0);
      for (const sx of [-1.48, 1.48]) {
        b.box('clasp', 0.32, 0.42, 2.15, sx, 1.15, 2.15, 0.12, sx > 0 ? -0.22 : 0.22, 0);
        b.cone('copper', 0.16, 0.72, 6, sx * 1.42, 1.32, 1.15, 0, 0, sx > 0 ? -0.75 : 0.75);
        b.flex(6.0);
        b.gball('cyan', 2.0, 0.28, 0, sx * 1.62, 1.35, 0.85);
        b.flex(0);
      }
      b.box('iron', 2.65, 0.68, 0.46, 0, 1.38, 3.22);
      b.flex(5.0);
      b.gbox('crimson', 2.15, 2.15, 0.26, 0.28, 0, 1.38, 3.42);
      b.flex(0);
      const g = buildGrp(b);
      J.head.add(g);
      groups.push(g);
    } else if (id === 'melon_mint_mantis' && J.neck1) {
      const b = new Builder(COLLAR_PAL);
      b.torus('iron', 1.66, 0.28, 0, 0, 0, Math.PI * 0.5, 0, 0, 14);
      b.flex(6.0);
      b.gtorus('crimson', 2.1, 1.72, 0.12, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 14);
      b.gtorus('amber', 2.0, 1.72, 0.11, 0, -0.18, 0, Math.PI * 0.5, 0, 0, 14);
      b.flex(0);
      for (const sx of [-1.62, 1.62]) {
        b.box('clasp', 0.26, 1.55, 0.34, sx, 0.95, 0.55, 0.32, 0, sx > 0 ? -0.25 : 0.25);
        b.cyl('copper', 0.12, 0.14, 0.52, 6, sx * 1.12, 1.25, 0.65, 0.32, 0, sx > 0 ? -0.25 : 0.25);
        b.flex(5.0);
        b.gball('crimson', 2.15, 0.24, 0, sx * 0.92, 1.68, 0.82);
        b.flex(0);
      }
      const g = buildGrp(b);
      g.position.set(0, 1.15, 0.22);
      J.neck1.add(g);
      groups.push(g);
    } else if (id === 'boba_basilisk') {
      const necks = [
        { j: J.neck2, s: 0.98 },
        { j: J.neckL2, s: 0.86 },
        { j: J.neckR2, s: 0.86 },
      ];
      for (const nk of necks) {
        if (!nk.j) continue;
        const b = new Builder(COLLAR_PAL);
        const s = nk.s;
        b.torus('iron', 1.46 * s, 0.26 * s, 0, 0, 0, Math.PI * 0.5, 0, 0, 12);
        b.flex(6.0);
        b.gtorus('emerald', 2.2, 1.52 * s, 0.13 * s, 0, 0.18 * s, 0, Math.PI * 0.5, 0, 0, 12);
        b.gtorus('cyan', 2.1, 1.52 * s, 0.11 * s, 0, -0.18 * s, 0, Math.PI * 0.5, 0, 0, 12);
        b.flex(0);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          b.cone('copper', 0.14 * s, 0.52 * s, 6, Math.cos(a) * 1.72 * s, 0.18 * s, Math.sin(a) * 1.72 * s, 0, -a, -Math.PI * 0.4);
          b.flex(5.0);
          b.gball('gold', 2.0, 0.22 * s, 0, Math.cos(a) * 1.58 * s, 0, Math.sin(a) * 1.58 * s);
          b.flex(0);
        }
        const g = buildGrp(b);
        g.position.set(0, 1.45 * s, 0.32 * s);
        nk.j.add(g);
        groups.push(g);
      }
    }
    rig._restraintGroups = groups;
  }

  const groups = rig._restraintGroups || [];
  if ((fighter._collarShockT || 0) > 0) fighter._collarShockT = Math.max(0, fighter._collarShockT - dt);
  const pulseOn = Boolean(fighter._collarShockT > 0 || fighter._collarOverload);
  const nowMs = performance.now();
  const sPulse = pulseOn ? 1.0 + Math.sin(nowMs * 0.042) * 0.09 : 1.0;
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    g.visible = Boolean(mode);
    if (g.visible) {
      g.scale.setScalar(sPulse);
      g.rotation.z = pulseOn ? Math.sin(nowMs * 0.11 + i * 2.1) * 0.068 : 0;
    }
  }
}

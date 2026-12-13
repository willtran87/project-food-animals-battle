// @ts-check
/**
 * Species-Distinct Bio-Culinary Trunk, Shell-Bridge, Silverback Fur-Kilt, Hydra Y-Collar,
 * Insectoid Prothorax/Blade-Femur & Overlapping Tail-Hood Sculptors (`src/gfx/species-anatomy.js`).
 *
 * Replaces generic copy-pasted human-bodybuilder 8-pack overlays with authentic species silhouettes
 * and biological joint-covering collars that eliminate rigid "action-figure waist/groin" seams.
 */
import { clamp, lerp } from '../core/util.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { pushCurvedHorn, pushHexCrystal, pushOrganicScute } from './anatomy.js';

/**
 * 01 · BANQUET SHELL (`sandwich_tortoise`):
 * Sculpts a 6-pair segmented Toasted-Keratin Tortoise Plastron Breastplate across the front chest/belly
 * PLUS Left/Right Wraparound Marginal Brioche-Crust Shell Bridges connecting the front plastron around
 * the flanks into the dorsal 3-decker sandwich carapace (framing armored axillary/inguinal limb openings!).
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'torso' | 'waist'} [part='torso']
 */
export function pushTortoisePlastronAndBridge(b, pal, part = 'torso') {
  const plastronHi = lerpHex(pal.belly, 0xf2e2ba, 0.38);
  if (part === 'waist') {
    b.sym((s) => {
      for (let k = 0; k < 2; k++) {
        pushOrganicScute(b, {
          x: s * ((2.24 + k * 0.24) * 0.44),
          y: 0.42 + k * 1.14,
          z: 2.38 + k * 0.14,
          w: 2.24 + k * 0.24,
          h: 1.24,
          d: 0.36,
          rx: 0.14,
          ry: s * 0.14,
          keel: 0.08,
          baseHex: pal.belly,
          ridgeHex: plastronHi,
          rimHex: pal.bellyDeep,
          tile: 3,
          matClass: 5,
        });
      }
      pushOrganicScute(b, {
        x: s * 2.58,
        y: 0.78,
        z: -0.22,
        w: 1.52,
        h: 1.68,
        d: 0.52,
        ry: s * 1.48,
        keel: 0.34,
        baseHex: pal.shellRim,
        ridgeHex: pal.crust,
        rimHex: pal.bellyDeep,
        tile: 3,
        matClass: 3,
      });
    });
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: 0.45 + k * 1.15,
        z: -2.42 - k * 0.12,
        w: 0.96,
        h: 1.08,
        d: 0.62,
        rx: Math.PI + 0.18,
        keel: 0.52,
        baseHex: pal.taroDeep,
        ridgeHex: pal.goldFin,
        rimHex: pal.goldDark,
        tile: 2,
      });
    }
    return;
  }
  // 1. Broad, cleanly interlocking 6-tier Chelonian Plastron Breastplate (Gular, Humeral, Pectoral, Abdominal, Femoral scutes)
  // Smooth warm bone-toast armor plates with subtle beveled sutures (zero stacked oval "peanut/coffee-bean" pills!)
  const tiers = [
    { y: 6.14, w: 2.18, h: 1.32, z: 2.68, rx: -0.22 },
    { y: 4.92, w: 2.86, h: 1.44, z: 3.04, rx: -0.07 },
    { y: 3.60, w: 3.06, h: 1.48, z: 3.16, rx: 0.02 },
    { y: 2.28, w: 2.86, h: 1.44, z: 3.06, rx: 0.09 },
    { y: 0.98, w: 2.48, h: 1.40, z: 2.80, rx: 0.18 },
    { y: -0.16, w: 1.94, h: 1.20, z: 2.42, rx: 0.28 },
  ];
  b.sym((s) => {
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      pushOrganicScute(b, {
        x: s * (t.w * 0.44),
        y: t.y,
        z: t.z,
        w: t.w,
        h: t.h,
        d: 0.34,
        rx: t.rx,
        ry: s * 0.14,
        keel: 0.06,
        baseHex: pal.belly,
        ridgeHex: plastronHi,
        rimHex: pal.bellyDeep,
        tile: 3,
        matClass: 5,
      });
    }

    // 2. Wraparound Marginal Brioche-Crust Shell Bridge tucked cleanly flush into flanks (ZERO dangling side flaps during shell-spin!)
    pushLoftedOrganism(
      b,
      11,
      14,
      (u, _ang, ca, sa) => {
        const z = lerp(2.52, -3.05, u);
        const archX = s * (lerp(2.58, 3.68, Math.sin(u * Math.PI * 0.72 + 0.24)) + ca * 0.32);
        const yCenter = lerp(2.62, 3.42, u);
        const halfH = lerp(1.36, 1.88, u);
        const scallop = 1 + 0.055 * Math.cos(u * Math.PI * 5);
        const y = yCenter + sa * halfH * scallop;
        const col =
          ca * s > 0.08
            ? lerpHex(pal.crust, pal.toast, clamp(u * 0.7 + 0.2, 0, 1))
            : lerpHex(pal.bellyDeep, pal.shellRim, clamp(u * 0.8, 0, 1));
        return { x: archX, y, z, color: col, flex: 0 };
      },
      { tile: 3, matClass: 3 }
    );

    // Nuchal / Shoulder Carapace Collar Arch hooding over the upper clavicle socket (closes front armpit gap!)
    pushOrganicScute(b, {
      x: s * 2.35,
      y: 6.18,
      z: -0.55,
      w: 2.05,
      h: 1.65,
      d: 2.35,
      rx: 0.35,
      ry: s * 0.52,
      rz: -s * 0.32,
      keel: 0.28,
      baseHex: pal.crust,
      ridgeHex: pal.toast,
      rimHex: pal.shellRim,
      tile: 3,
    });
  });
}

/**
 * 02 · GLACIER PARFAIT (`yogurt_yeti`):
 * Sculpts a smooth, broad, leathery Silverback Gorilla pectoral hide + shaggy frost-fur shoulder cape & waist skirt
 * (hiding the horizontal action-figure waist ring and eliminating stacked blue 8-pack bricks!).
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'torso' | 'pelvis' | 'thigh' | 'shoulder'} part
 * @param {1 | -1} [side=1]
 * @param {number} [len=4.4]
 */
export function pushYetiSilverbackFurAndChest(b, pal, part, side = 1, len = 4.4) {
  if (part === 'thigh') {
    for (let k = 0; k < 4; k++) {
      const fy = -0.55 - k * (len * 0.22);
      const angZ = -0.35 + k * 0.22;
      pushSweptTube(
        b,
        [
          [side * 1.48, fy, 0.24 - k * 0.16],
          [side * 1.92, fy - 0.56, -0.18 - k * 0.18],
          [side * 1.62, fy - 1.18, -0.58 - k * 0.16],
        ],
        (u) => (1 - u * 0.72) * 0.54,
        {
          tubularSegs: 7,
          radialSegs: 7,
          sx: 1.15,
          sy: 0.8 + Math.abs(angZ) * 0.1,
          color: k % 2 === 0 ? pal.furBright : pal.furCream,
          tile: 10,
          matClass: 6,
        }
      );
    }
    pushHexCrystal(b, {
      x: side * 0.14,
      y: -len + 0.48,
      z: 1.54,
      r: 0.44,
      len: 1.48,
      rx: 0.42,
      baseHex: pal.iceDark,
      tipHex: pal.ice,
    });
    pushHexCrystal(b, {
      x: -side * 0.34,
      y: -len + 0.36,
      z: 1.42,
      r: 0.32,
      len: 1.12,
      rx: 0.34,
      baseHex: pal.ice,
      tipHex: pal.iceCore,
    });
    return;
  }
  if (part === 'shoulder') {
    const shards = [
      { x: side * 1.62, y: -0.65, z: -0.05, r: 0.48, l: 1.72, rx: -0.18, rz: -side * 0.62, b: pal.iceDark, t: pal.ice },
      { x: side * 1.72, y: -1.25, z: 0.24, r: 0.42, l: 1.45, rx: 0.08, rz: -side * 0.52, b: pal.ice, t: pal.iceCore },
      { x: side * 1.52, y: -1.85, z: -0.18, r: 0.38, l: 1.28, rx: -0.22, rz: -side * 0.44, b: pal.iceDark, t: pal.ice },
    ];
    for (const sh of shards) {
      pushHexCrystal(b, { x: sh.x, y: sh.y, z: sh.z, r: sh.r, len: sh.l, rx: sh.rx, rz: sh.rz, baseHex: sh.b, tipHex: sh.t });
    }
    for (let k = 0; k < 4; k++) {
      const fy = -0.45 - k * (len * 0.2);
      pushSweptTube(
        b,
        [
          [side * 1.38, fy, -0.08],
          [side * 1.88, fy - 0.54, -0.34],
          [side * 1.56, fy - 1.12, -0.62],
        ],
        (u) => (1 - u * 0.72) * 0.56,
        { tubularSegs: 7, radialSegs: 7, color: k % 2 === 0 ? pal.furBright : pal.furCream, tile: 10, matClass: 6 }
      );
    }
    for (let f = 0; f < 3; f++) {
      const fa = (f - 1) * 0.85;
      pushCurvedHorn(b, {
        pts: [
          [side * (0.5 + Math.cos(fa) * 1.24), -3.35, Math.sin(fa) * 1.15],
          [side * (0.5 + Math.cos(fa) * 1.58), -3.82, Math.sin(fa) * 1.32],
          [side * (0.5 + Math.cos(fa) * 1.35), -4.22, Math.sin(fa) * 1.18],
        ],
        r0: 0.42,
        baseHex: pal.furCream,
        tipHex: pal.furShadow,
        tile: 10,
        matClass: 6,
      });
    }
    return;
  }
  if (part === 'torso') {
    // Smooth, organic tapered frost-blue Silverback Gorilla Pectoral Shield framed by overlapping shoulder mane!
    b.sym((s) => {
      pushLoftedOrganism(
        b,
        10,
        14,
        (u, _ang, ca, sa) => {
          const env = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
          const vTaper = 0.72 + 0.34 * u;
          const x = s * (1.16 * vTaper + ca * 1.1 * Math.pow(env, 0.62) * vTaper);
          const y = 4.48 + (u - 0.5) * 2.1 + s * ca * 0.16;
          const z = 2.34 + sa * 0.42 * env;
          const col = lerpHex(
            pal.furDeep,
            pal.skinBlue,
            clamp(0.38 + Math.max(0, sa) * 0.52, 0, 1)
          );
          return { x, y, z, color: col, flex: 1.45 };
        },
        { tile: 2, matClass: 1 }
      );

      // Shaggy Silverback Shoulder & Trapezius Snow-Mane Locks draping smoothly over the clavicles & lower neck
      for (let k = 0; k < 5; k++) {
        const ang = -0.48 + (k / 4) * 2.15;
        const rx = Math.cos(ang);
        const rz = Math.sin(ang);
        pushSweptTube(
          b,
          [
            [s * (1.35 + rx * 1.48), 7.28 - (k === 0 ? 0.15 : 0), rz * 1.62 + 0.05],
            [s * (2.06 + rx * 1.62), 5.82, rz * 1.88 - 0.18],
            [s * (1.92 + rx * 1.44), 4.38, rz * 1.68 - 0.26],
          ],
          (u) => (1 - u * 0.74) * 0.78,
          {
            tubularSegs: 8,
            radialSegs: 8,
            color: k % 2 === 0 ? pal.furBright : pal.furCream,
            tile: 10,
            matClass: 6,
          }
        );
      }
      // Glacier-sapphire scapular crystal ridges & crunchy granola clusters along upper back blade
      pushHexCrystal(b, { x: s * 2.15, y: 5.55, z: -2.25, r: 0.44, len: 1.75, rx: -0.62, rz: -s * 0.42, baseHex: pal.iceDark, tipHex: pal.ice });
      b.flex(0);
      for (let g = 0; g < 3; g++) {
        b.ball(0xd49448, 0.28, 1, s * (1.45 + g * 0.55), 6.2 - g * 0.28, -2.08 - g * 0.12);
      }
    });

    // Multi-tiered cascading Silverback snow-fur back-mane covering the broad lower/mid back
    for (let row = 0; row < 2; row++) {
      const yTop = row === 0 ? 5.45 : 3.25;
      const yBot = row === 0 ? 2.75 : -0.82;
      const zBias = row === 0 ? 0 : -0.22;
      for (let k = 0; k < 5; k++) {
        const bx = -2.2 + k * 1.1;
        const zOff = -2.42 + zBias - Math.cos(((k - 2) / 2) * 1.1) * 0.34;
        pushSweptTube(
          b,
          [
            [bx, yTop, zOff + 0.18],
            [bx * 1.06, lerp(yTop, yBot, 0.5), zOff - 0.26],
            [bx * 0.94, yBot, zOff + 0.04],
          ],
          (u) => lerp(0.78, 0.18, u),
          {
            tubularSegs: 7,
            radialSegs: 7,
            color: (k + row) % 2 === 0 ? pal.furBright : pal.furCream,
            tile: 10,
            matClass: 6,
          }
        );
      }
    }

    // Continuous Scalloped Lower-Torso Snow-Fur Mantle draping smoothly over `lowerSpine` (replaces spiky waist cones!)
    pushLoftedOrganism(
      b,
      10,
      28,
      (u, ang, ca, sa) => {
        const lobe = 0.5 + 0.5 * Math.cos(ang * 10);
        const y = 1.48 - u * (2.28 + lobe * 0.42);
        const belly = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const tuck = u > 0.78 ? 1 - ((u - 0.78) / 0.22) * 0.12 : 1;
        const flare = (1 + belly * 0.09 + lobe * 0.055 * u) * tuck;
        const rx = (2.82 - u * 0.06) * flare;
        const rz = (2.46 - u * 0.06) * flare;
        const col = lerpHex(pal.furBright, pal.furShadow, clamp(u * 0.72 + (1 - lobe) * 0.18, 0, 1));
        return { x: ca * rx, y, z: sa * rz + 0.06 * (1 - u), color: col };
      },
      { tile: 10, matClass: 6 }
    );
  } else {
    // Continuous Scalloped Silverback Haunch Fur Skirt draping smoothly over pelvis <-> thigh sockets (zero floating teeth!)
    pushLoftedOrganism(
      b,
      10,
      28,
      (u, ang, ca, sa) => {
        const lobe = 0.5 + 0.5 * Math.cos(ang * 8 + 0.4);
        const y = 1.44 - u * (2.34 + lobe * 0.36);
        const belly = Math.sin(clamp(u, 0.04, 0.96) * Math.PI);
        const tuck = u > 0.8 ? 1 - ((u - 0.8) / 0.2) * 0.1 : 1;
        const flare = (1 + belly * 0.085 + lobe * 0.05 * u) * tuck;
        const rx = (2.72 + u * 0.14) * flare;
        const rz = (2.36 + u * 0.12) * flare;
        const col = lerpHex(pal.furCream, pal.furShadow, clamp(u * 0.78 + (1 - lobe) * 0.16, 0, 1));
        return { x: ca * rx, y, z: sa * rz, color: col };
      },
      { tile: 10, matClass: 6 }
    );
  }
}

/**
 * 03 · TARO HYDRA (`boba_basilisk`):
 * Sculpts continuous V-chevron Serpent Gastrostege Ventral Plates + a Muscular 3-Way Cervical Y-Fork Manifold
 * (and `'waist'` bridge plates + dorsal spines for `lowerSpine` so zero cylindrical waist drum ever shows!).
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'torso' | 'waist'} [part='torso']
 */
export function pushBasiliskGastrostegeAndYCollar(b, pal, part = 'torso') {
  if (part === 'waist') {
    for (let k = 0; k < 4; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: -0.82 + k * 0.9,
        z: 2.02 + k * 0.1,
        w: 2.08 + k * 0.11,
        h: 1.02,
        d: 0.48,
        rx: -0.04,
        keel: 0.16,
        baseHex: pal.creamShade,
        ridgeHex: pal.cream,
        rimHex: pal.taroMid,
        tile: 2,
      });
    }
    for (let k = 0; k < 3; k++) {
      const py = -0.55 + k * 1.1;
      const pz = -1.94 - k * 0.08;
      pushCurvedHorn(b, {
        pts: [[0, py, pz], [0, py + 0.34, pz - 0.74], [0, py + 0.72, pz - 1.24]],
        r0: 0.38,
        r1: 0.06,
        sx: 0.52,
        sy: 1.3,
        keel: 0.44,
        baseHex: pal.goldDark,
        tipHex: pal.goldFin,
      });
    }
    return;
  }
  // 1. Broad Athletic Tapering Cream Abdominal Plates & Split Pectoral Chest Plates (stopping at royal pearl collar!)
  for (let i = 0; i < 6; i++) {
    const f = i / 5;
    const py = -0.15 + f * 3.68;
    const pw = 1.98 + f * 0.72;
    pushOrganicScute(b, {
      x: 0,
      y: py,
      z: 2.24 + Math.sin(f * Math.PI * 0.7) * 0.52,
      w: pw,
      h: 0.88,
      d: 0.32,
      rx: -0.08,
      keel: 0.1,
      baseHex: pal.creamShade,
      ridgeHex: pal.cream,
      rimHex: pal.taroMid,
      tile: 2,
    });
  }
  // Broad sculpted cream pectoral chest plates meeting cleanly below the centerpiece boba medallion!
  b.sym((s) => {
    pushOrganicScute(b, {
      x: s * 1.04,
      y: 4.22,
      z: 2.48,
      w: 1.88,
      h: 1.48,
      d: 0.34,
      rx: -0.14,
      ry: s * 0.22,
      keel: 0.14,
      baseHex: pal.creamShade,
      ridgeHex: pal.cream,
      rimHex: pal.taroMid,
      tile: 2,
    });
  });

  // 2. Royal-Purple 3-Way Cervical Y-Manifold Yoke (`y = 5.45..7.45`, eliminating pale beige egg-chest above pearl collar!)
  pushLoftedOrganism(
    b,
    10,
    18,
    (u, _ang, ca, sa) => {
      const y = 5.45 + u * 2.02;
      const fan = 1 + u * 0.44;
      const saddle = 1 - 0.16 * Math.cos(ca * Math.PI * 2) * u;
      const rx = 2.58 * fan * Math.sin(clamp(u * 0.85 + 0.12, 0.05, 0.98) * Math.PI);
      const rz = 1.98 * saddle * Math.sin(clamp(u * 0.85 + 0.12, 0.05, 0.98) * Math.PI);
      const col = lerpHex(pal.taroDeep, pal.taroBright, clamp(u * 0.55 + 0.25 + sa * 0.15, 0, 1));
      return { x: ca * rx, y, z: 0.36 + sa * rz, color: col, flex: 1.3 };
    },
    { tile: 2, matClass: 1 }
  );
  // Subtle dorsal amethyst neck-socket collar ruffs blending the 3 Hydra necks into the Y-manifold
  for (const [nx, ny, nz, ry] of [
    [0, 7.12, 0.72, 0],
    [2.16, 6.62, 0.58, 0.46],
    [-2.16, 6.62, 0.58, -0.46],
  ]) {
    pushOrganicScute(b, {
      x: nx,
      y: ny,
      z: nz - 0.88,
      w: 1.38,
      h: 0.98,
      d: 0.48,
      rx: 0.32,
      ry,
      keel: 0.34,
      baseHex: pal.taroDeep,
      ridgeHex: pal.taroBright,
      rimHex: pal.taroMid,
      tile: 2,
    });
  }
}

/**
 * 04 · MELON-GROVE REAPER (`melon_mint_mantis`):
 * Sculpts V-Chevron Samurai Thoracic Shields, Proud Hourglass Petiole Waist Shields,
 * Arthropod Trochanter Hip-Guards & Serrated Tibial Ankle Spurs.
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {'torso' | 'waist' | 'hip' | 'shin' | 'neck'} [part='torso']
 * @param {1 | -1} [side=1]
 */
export function pushMantisProthoraxPlates(b, pal, part = 'torso', side = 1) {
  if (part === 'neck') {
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: 0.55 + k * 0.83,
        z: -1.04 + k * 0.18,
        w: 0.88,
        h: 0.92,
        d: 0.48,
        rx: Math.PI + 0.18,
        keel: 0.48,
        baseHex: pal.rindDeep,
        ridgeHex: pal.mintBright,
        rimHex: pal.rindMid,
        tile: 15,
        matClass: 4,
      });
    }
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.02,
        y: 0.88,
        z: 0.12,
        w: 0.58,
        h: 1.24,
        d: 0.36,
        ry: s * 1.48,
        keel: 0.4,
        baseHex: pal.rindDeep,
        ridgeHex: pal.rindMid,
        tile: 15,
        matClass: 4,
      });
    });
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: 0.45 + k * 1.15,
        z: -2.42 - k * 0.12,
        w: 0.96,
        h: 1.08,
        d: 0.62,
        rx: Math.PI + 0.18,
        keel: 0.52,
        baseHex: pal.taroDeep,
        ridgeHex: pal.goldFin,
        rimHex: pal.goldDark,
        tile: 2,
      });
    }
    return;
  }
  if (part === 'waist') {
    pushOrganicScute(b, {
      x: 0,
      y: 0.72,
      z: 1.78,
      w: 1.76,
      h: 2.24,
      d: 0.44,
      keel: 0.44,
      baseHex: pal.rindDeep,
      ridgeHex: pal.rindMid,
      rimHex: pal.mintDeep,
      tile: 15,
      matClass: 4,
    });
    pushOrganicScute(b, {
      x: 0,
      y: 0.76,
      z: -1.72,
      w: 1.76,
      h: 2.24,
      d: 0.44,
      rx: Math.PI,
      keel: 0.4,
      baseHex: pal.rindDeep,
      ridgeHex: pal.rindMid,
      rimHex: pal.mintDeep,
      tile: 15,
      matClass: 4,
    });
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * 1.62,
        y: 0.68,
        z: 0.05,
        w: 1.08,
        h: 2.15,
        d: 0.36,
        ry: s * 1.52,
        rz: -s * 0.14,
        keel: 0.42,
        baseHex: pal.rindDeep,
        ridgeHex: pal.rindMid,
        rimHex: pal.mintDeep,
        tile: 15,
        matClass: 4,
      });
    });
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: 0,
        y: 0.45 + k * 1.15,
        z: -2.42 - k * 0.12,
        w: 0.96,
        h: 1.08,
        d: 0.62,
        rx: Math.PI + 0.18,
        keel: 0.52,
        baseHex: pal.taroDeep,
        ridgeHex: pal.goldFin,
        rimHex: pal.goldDark,
        tile: 2,
      });
    }
    return;
  }
  if (part === 'hip') {
    pushOrganicScute(b, {
      x: side * 1.06,
      y: -0.35,
      z: 0.25,
      w: 1.38,
      h: 1.56,
      d: 0.54,
      ry: side * 1.24,
      rz: -side * 0.22,
      keel: 0.46,
      baseHex: pal.rindDeep,
      ridgeHex: pal.limeBright,
      rimHex: pal.mintDeep,
      tile: 15,
      matClass: 4,
    });
    pushCurvedHorn(b, {
      pts: [[side * 0.78, -2.25, -0.08], [side * 1.18, -2.55, -0.42], [side * 1.38, -2.85, -0.78]],
      r0: 0.26,
      r1: 0.05,
      baseHex: pal.rindDeep,
      tipHex: pal.claw,
    });
    return;
  }
  if (part === 'shin') {
    pushOrganicScute(b, {
      x: side * 0.12,
      y: -2.15,
      z: 0.92,
      w: 0.68,
      h: 1.65,
      d: 0.36,
      keel: 0.44,
      baseHex: pal.rindDeep,
      ridgeHex: pal.limeBright,
      tile: 15,
      matClass: 4,
    });
    for (let k = 0; k < 2; k++) {
      const sy = -3.45 - k * 0.46;
      pushCurvedHorn(b, {
        pts: [[side * 0.24, sy, -0.48], [side * 0.52, sy - 0.12, -0.96], [side * 0.72, sy - 0.18, -1.36]],
        r0: 0.2 - k * 0.03,
        r1: 0.04,
        baseHex: pal.mintMid,
        tipHex: pal.claw,
      });
    }
    return;
  }
  // 3 Overlapping Tiers of Crisp V-Chevron Mantid Samurai Thoracic Sternite Collars (wide sharp V-belts, zero 6-pack buttons!)
  const shields = [
    { y: 0.78, z: 2.02, w: 1.62, h: 0.62 },
    { y: 2.38, z: 2.30, w: 1.82, h: 0.66 },
    { y: 3.96, z: 2.34, w: 1.76, h: 0.64 },
  ];
  for (const sh of shields) {
    b.sym((s) => {
      pushOrganicScute(b, {
        x: s * (sh.w * 0.44),
        y: sh.y,
        z: sh.z,
        w: sh.w,
        h: sh.h,
        d: 0.36,
        rx: -0.08,
        ry: s * 0.36,
        rz: s * 0.24,
        keel: 0.52,
        baseHex: pal.rindDeep,
        ridgeHex: pal.mintMid,
        rimHex: pal.rindDeep,
        tile: 15,
        matClass: 4,
      });
    });
  }

  // Serrated Diamond Pronotum Lateral Wing-Shield Flanges & Lower-Thorax Carina Hip-Flange Ribs
  b.sym((s) => {
    pushOrganicScute(b, {
      x: s * 2.28,
      y: 5.78,
      z: 0.35,
      w: 0.56,
      h: 2.85,
      d: 1.85,
      ry: s * 1.38,
      rz: -s * 0.28,
      keel: 0.48,
      baseHex: pal.rindDeep,
      ridgeHex: pal.mintBright,
      rimHex: pal.rindMid,
      tile: 15,
      matClass: 4,
    });
    pushOrganicScute(b, {
      x: s * 1.98,
      y: 0.45,
      z: 0.4,
      w: 1.15,
      h: 1.28,
      d: 0.48,
      ry: s * 1.32,
      rz: -s * 0.18,
      keel: 0.42,
      baseHex: pal.rindDeep,
      ridgeHex: pal.limeBright,
      rimHex: pal.mintDeep,
      tile: 15,
      matClass: 4,
    });
  });
}

/**
 * Sculpt a Backward-Flared Overlapping Dorsal Tail Hood at the distal end (`z = -len`) of a tail segment
 * so lateral tail bends never expose spherical joint-bulb rings or open gaps between segments!
 *
 * @param {import('./build.js').Builder} b
 * @param {{
 *   z: number,
 *   r: number,
 *   baseHex: number,
 *   ridgeHex: number,
 *   tile?: number,
 *   matClass?: number
 * }} o
 */
export function pushTailJointHood(b, o) {
  pushOrganicScute(b, {
    x: 0,
    y: o.r * 0.52,
    z: o.z,
    w: o.r * 1.72,
    h: o.r * 1.35,
    d: o.r * 0.82,
    rx: 1.18,
    keel: 0.34,
    baseHex: o.baseHex,
    ridgeHex: o.ridgeHex,
    tile: o.tile ?? 2,
    matClass: o.matClass ?? 1,
  });
}

/**
 * Sculpt armored rear-outer osteoderm scales on Sandwich Tortoise's hind thighs and calves
 * so the 360° back-angle silhouette matches its front shin plates.
 *
 * @param {import('./build.js').Builder} b
 * @param {Record<string, number>} pal
 * @param {1 | -1} side
 * @param {'thigh' | 'calf' | 'arm'} seg
 * @param {number} len
 */
export function pushTortoiseRearLegScutes(b, pal, side, seg, len) {
  if (seg === 'arm') {
    pushOrganicScute(b, {
      x: side * 1.44,
      y: -0.34,
      z: -0.18,
      w: 1.62,
      h: 1.42,
      d: 0.72,
      ry: side * 1.56,
      rz: -side * 0.32,
      keel: 0.42,
      baseHex: pal.crust,
      ridgeHex: pal.toast,
      rimHex: pal.shellRim,
      tile: 3,
      matClass: 3,
    });
    pushCurvedHorn(b, {
      pts: [[side * 0.92, -3.22, -0.78], [side * 1.18, -3.38, -1.16], [side * 1.38, -3.52, -1.48]],
      r0: 0.36,
      r1: 0.08,
      baseHex: pal.clawBase,
      tipHex: pal.claw,
      keel: 0.34,
    });
    return;
  }
  if (seg === 'thigh') {
    pushOrganicScute(b, {
      x: side * 1.18,
      y: -len * 0.48,
      z: -1.32,
      w: 1.32,
      h: 1.62,
      d: 0.44,
      ry: side * 2.42,
      keel: 0.32,
      baseHex: pal.shellRim,
      ridgeHex: pal.crust,
      tile: 2,
    });
    for (let k = 0; k < 2; k++) {
      pushOrganicScute(b, {
        x: side * 1.88,
        y: -len * (0.24 + k * 0.38),
        z: 0.72 - k * 0.14,
        w: 1.38,
        h: 1.24,
        d: 0.44,
        ry: side * 1.12,
        rz: -side * 0.16,
        keel: 0.34,
        baseHex: pal.shellRim,
        ridgeHex: pal.crust,
        tile: 3,
        matClass: 3,
      });
    }
    return;
  }
  for (let k = 0; k < 2; k++) {
    pushOrganicScute(b, {
      x: side * (0.94 - k * 0.14),
      y: -0.92 - k * 1.24,
      z: -1.36 + k * 0.08,
      w: 1.12 - k * 0.14,
      h: 0.96 - k * 0.08,
      d: 0.38,
      ry: side * 2.52,
      keel: 0.3,
      baseHex: pal.shellRim,
      ridgeHex: pal.crust,
      tile: 2,
    });
    pushOrganicScute(b, {
      x: side * 1.46,
      y: -0.88 - k * 1.3,
      z: 0.12,
      w: 1.08,
      h: 1.06,
      d: 0.42,
      ry: side * 1.52,
      keel: 0.34,
      baseHex: pal.shellRim,
      ridgeHex: pal.crust,
      tile: 2,
    });
  }
}

// @ts-check
/**
 * Multi-Part 3D Pixel-Art Architectural Weapon Geometries (`src/combat/arena-weapon-geo.js`).
 * Extracted from `arena-weapons.js` so all 7 biome-authentic interactive vehicles, pods, vats & debris chunks
 * bake cleanly into single `WORLD_TOON` draw calls within the 34 KB hygiene ceiling.
 */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from '../world/arena-arch.js';

/** @typedef {'monorail_car' | 'concrete_slab' | 'street_bus' | 'shipping_container' | 'bio_pod' | 'boba_vat' | 'military_truck'} PropWeaponKind */

/**
 * Bake a biome-authentic interactive architectural weapon into a single vertex-colored `WORLD_TOON` BufferGeometry.
 * @param {PropWeaponKind} kind
 * @returns {THREE.BufferGeometry}
 */
export function buildPropWeaponGeo(kind) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (kind === 'monorail_car') {
    b.rbox('whiteSteel', 2.28, 1.66, 7.2, 0, 0.04, 0, 0.26);
    b.box('hullDark', 1.88, 0.42, 6.9, 0, -0.82, 0);
    b.box('ironBlack', 2.34, 0.56, 5.8, 0, 0.24, 0);
    for (let k = -2; k <= 2; k++) b.gbox('glassLit', 1.18, 2.37, 0.42, 0.88, 0, 0.24, k * 1.16);
    b.gbox('cryoCyan', 1.45, 2.34, 0.16, 6.85, 0, -0.22, 0);
    for (const sz of [-1, 1]) {
      b.box('ironBlack', 1.86, 0.62, 0.16, 0, 0.28, sz * 3.62);
      b.gbox('glassLit', 1.12, 1.68, 0.44, 0.08, 0, 0.28, sz * 3.66);
      b.box('steel', 0.68, 0.28, 0.42, 0, -0.66, sz * 3.74);
    }
    for (const rz of [-1.85, 0, 1.85]) b.rbox('dockConcrete', 1.38, 0.28, 1.15, 0, 0.98, rz, 0.08);
    for (const sx of [-0.68, 0.68]) {
      b.gbox('neonAmber', 1.95, 0.34, 0.2, 0.14, sx, -0.26, 3.66);
      b.gbox('carRed', 1.85, 0.34, 0.18, 0.14, sx, -0.26, -3.66);
    }
  } else if (kind === 'street_bus') {
    b.rbox('craneYellow', 2.02, 1.54, 5.28, 0, 0.08, 0, 0.2);
    b.rbox('cryoWhite', 1.88, 0.22, 4.95, 0, 0.88, -0.04, 0.09);
    b.rbox('dockEdge', 1.18, 0.24, 1.45, 0, 1.06, -0.55, 0.07);
    b.box('hullDark', 1.92, 0.34, 5.36, 0, -0.68, 0);
    b.box('contAmber', 2.06, 0.16, 5.18, 0, -0.14, 0);
    b.box('ironBlack', 2.06, 0.56, 4.28, 0, 0.32, -0.14);
    for (let k = -1.5; k <= 1.5; k += 1) b.gbox('glassLit', 1.12, 2.09, 0.42, 0.82, 0, 0.32, k * 1.04 - 0.14);
    b.box('ironBlack', 1.84, 0.64, 0.14, 0, 0.32, 2.66);
    b.gbox('glassLit', 1.1, 1.66, 0.48, 0.08, 0, 0.32, 2.7);
    b.gbox('neonAmber', 1.7, 1.05, 0.18, 0.1, 0, 0.74, 2.66);
    for (const sz of [-2.72, 2.72]) b.box('steel', 2.08, 0.2, 0.22, 0, -0.62, sz);
    for (const wz of [-1.58, 1.58]) {
      for (const sx of [-0.94, 0.94]) {
        b.cyl('ironBlack', 0.42, 0.42, 0.32, 10, sx, -0.68, wz, 0, 0, Math.PI * 0.5);
        b.cyl('steel', 0.2, 0.2, 0.35, 8, sx, -0.68, wz, 0, 0, Math.PI * 0.5);
      }
    }
    for (const sx of [-0.66, 0.66]) {
      b.gbox('neonAmber', 1.95, 0.3, 0.18, 0.12, sx, -0.34, 2.68);
      b.gbox('carRed', 1.85, 0.28, 0.18, 0.12, sx, -0.34, -2.68);
    }
  } else if (kind === 'shipping_container') {
    b.box('contRed', 2.18, 1.98, 5.8, 0, 0, 0);
    for (let k = -3; k <= 3; k++) b.box('rustRed', 2.28, 1.72, 0.28, 0, 0, k * 0.74);
    for (const sz of [-1, 1]) {
      b.box('hullDark', 2.34, 2.12, 0.24, 0, 0, sz * 2.9);
      for (const sx of [-1.06, 1.06]) {
        for (const sy of [-0.96, 0.96]) b.box('steel', 0.28, 0.28, 0.34, sx, sy, sz * 2.94);
      }
    }
    b.box('craneYellow', 2.3, 0.14, 5.5, 0, -0.82, 0);
    b.box('craneYellow', 2.3, 0.12, 5.5, 0, 0.84, 0);
    for (const sx of [-0.62, -0.22, 0.22, 0.62]) b.cyl('steel', 0.055, 0.055, 1.78, 6, sx, 0, -3.02);
    b.rbox('cryoWhite', 1.78, 1.56, 0.36, 0, 0.04, 2.96, 0.08);
    b.box('ironBlack', 1.38, 0.56, 0.12, 0, 0.36, 3.12);
    b.gbox('cryoCyan', 1.85, 0.64, 0.24, 0.1, 0, -0.36, 3.14);
  } else if (kind === 'bio_pod') {
    b.cyl('hullDark', 1.38, 1.52, 0.58, 8, 0, -1.55, 0);
    b.cyl('whiteSteel', 1.46, 1.46, 0.24, 8, 0, -1.16, 0);
    b.cyl('whiteSteel', 1.38, 1.46, 0.28, 8, 0, 1.32, 0);
    b.cyl('dockConcrete', 0.88, 1.28, 0.42, 8, 0, 1.62, 0);
    b.gball('cryoCyan', 1.9, 0.34, 1, 0, 1.94, 0);
    b.gcyl('domeGlow', 1.35, 1.06, 1.06, 2.24, 10, 0, 0.08, 0);
    b.ball('turfBright', 0.78, 1, 0, 0.12, 0, 1.0, 1.22, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.box('whiteSteel', 0.2, 2.48, 0.22, Math.cos(a) * 1.28, 0.08, Math.sin(a) * 1.28, 0, -a, 0);
    }
    b.gbox('sapGreen', 1.8, 0.62, 0.18, 0.16, 0, -1.48, 1.44);
    b.gbox('sapGreen', 1.8, 0.62, 0.18, 0.16, 0, -1.48, -1.44);
  } else if (kind === 'boba_vat') {
    b.cyl('ironBlack', 1.34, 1.48, 0.64, 10, 0, -1.24, 0);
    b.gcyl('lanternGold', 1.95, 1.38, 1.38, 0.22, 10, 0, -1.26, 0);
    b.cyl('copperVat', 1.48, 1.28, 1.05, 12, 0, -0.44, 0);
    b.cyl('copperVat', 1.36, 1.48, 1.08, 12, 0, 0.6, 0);
    b.cyl('timberDark', 1.54, 1.54, 0.16, 12, 0, -0.25, 0);
    b.cyl('timberDark', 1.54, 1.54, 0.16, 12, 0, 0.55, 0);
    b.cyl('pagodaGold', 1.52, 1.44, 0.22, 12, 0, 1.18, 0);
    for (const sx of [-1.58, 1.58]) {
      b.box('pagodaRed', 0.26, 0.68, 0.34, sx, 0.26, 0);
      b.box('pagodaGold', 0.18, 0.22, 0.44, sx * 0.96, 0.26, 0);
    }
    b.ball('marbleWarm', 1.26, 1, 0, 1.28, 0, 1.0, 0.36, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.ball('ironBlack', 0.24, 1, Math.cos(a) * 0.78, 1.46, Math.sin(a) * 0.78);
    }
    b.cyl('copperVat', 0.22, 0.28, 0.72, 8, 0.55, 1.68, -0.35, 0.18, 0, -0.22);
  } else if (kind === 'military_truck') {
    b.box('hullDark', 1.94, 0.38, 5.25, 0, -0.58, 0);
    b.rbox('dockConcrete', 1.92, 1.08, 1.65, 0, 0.14, 1.68, 0.14);
    b.box('ironBlack', 1.72, 0.44, 0.14, 0, 0.32, 2.5);
    b.gbox('glassLit', 1.12, 1.52, 0.3, 0.08, 0, 0.32, 2.54);
    b.gbox('neonAmber', 1.95, 0.68, 0.2, 0.26, 0, 0.78, 1.65);
    b.rbox('roofJade', 2.08, 1.38, 3.28, 0, 0.32, -0.84, 0.18);
    for (let k = -1; k <= 1; k++) b.box('hullDark', 2.14, 1.22, 0.18, 0, 0.32, -0.84 + k * 0.96);
    b.box('craneYellow', 2.14, 0.18, 3.24, 0, -0.14, -0.84);
    b.box('steel', 2.16, 0.28, 0.28, 0, -0.52, 2.66);
    b.box('steel', 2.12, 0.22, 0.22, 0, -0.54, -2.62);
    for (const sx of [-0.68, 0.68]) {
      b.gbox('neonAmber', 1.95, 0.28, 0.18, 0.12, sx, -0.2, 2.58);
      b.gbox('carRed', 1.85, 0.28, 0.18, 0.12, sx, -0.26, -2.56);
    }
    for (const wz of [-1.72, -0.35, 1.64]) {
      for (const sx of [-0.96, 0.96]) {
        b.cyl('ironBlack', 0.44, 0.44, 0.34, 10, sx, -0.62, wz, 0, 0, Math.PI * 0.5);
        b.cyl('steel', 0.2, 0.2, 0.37, 8, sx, -0.62, wz, 0, 0, Math.PI * 0.5);
      }
    }
  } else {
    b.rbox('dockConcrete', 2.85, 1.08, 3.25, 0, 0, 0, 0.18);
    b.rbox('concreteDark', 2.15, 0.78, 2.45, -0.42, 0.42, -0.28, 0.14, 0.08, 0.26, -0.1);
    b.rbox('dockEdge', 1.78, 0.72, 1.85, 0.62, -0.34, 0.58, 0.12, -0.06, -0.32, 0.08);
    b.box('hullDark', 2.45, 0.24, 2.85, 0, -0.52, 0, 0.04, 0.12, 0);
    b.box('rustRed', 0.42, 0.48, 4.45, 0.38, 0.12, 0.24, 0.1, 0.22, 0.18);
    b.box('steel', 0.62, 0.1, 4.42, 0.38, 0.34, 0.24, 0.1, 0.22, 0.18);
    b.box('steel', 0.62, 0.1, 4.42, 0.38, -0.1, 0.24, 0.1, 0.22, 0.18);
    for (const [rx, ry, rz, ax, ay, len] of [
      [-1.35, 0.22, 1.45, 1.32, 0.25, 1.65],
      [-1.12, -0.12, 1.65, 1.48, -0.18, 1.45],
      [1.25, 0.34, -1.35, 1.24, -0.32, 1.7],
      [0.95, -0.22, -1.55, 1.52, 0.22, 1.35],
      [-0.65, 0.68, -1.25, 1.18, 0.45, 1.25],
      [1.42, 0.18, 0.85, 1.38, -0.55, 1.3],
    ]) {
      b.cyl('steel', 0.065, 0.065, len, 6, rx, ry, rz, ax, ay, 0);
    }
    b.gbox('glassLit', 1.3, 0.76, 0.08, 0.92, -0.78, 0.66, 0.54, 0.24, 0.42, -0.18);
    b.gbox('glassLit', 1.25, 0.56, 0.08, 0.68, 0.82, 0.52, -0.44, -0.22, -0.36, 0.26);
  }
  return /** @type {THREE.Mesh} */ (b.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry;
}

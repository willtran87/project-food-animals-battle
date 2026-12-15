// @ts-check
/**
 * Distinct Non-Grid Biome Topologies, Landmarks & Bespoke Props (`src/world/arena-arch.js`).
 * Breaks completely away from Downtown's 6x6 Manhattan block grid so every level has its own silhouette:
 *  - `harbor_pier`: Asymmetric Sunset Peninsula Pier jutting into open ocean water on the East & North,
 *    with TWO colossal 86m moored Container Ships right beside the playable quay, rail spurs & forklifts!
 *  - `eden_domes`: Radial Circular Botanical Sanctuary — concentric white-stone rings, glowing turquoise
 *    circular moat-river spanned by 4 arched conservatory bridges, giant glass bio-domes & 6-wheel lab rovers!
 *  - `lantern_market`: Sunken Octagonal Jade Lagoon — raised octagonal stone cauldron island at `(0,0)`
 *    linked by 4 arched vermilion Torii bridges, overhead glowing sky-lantern cables, moored wooden sampan
 *    boats floating in the lagoon, stepped crimson pagodas & festival rickshaw stalls!
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { pushSweptTube } from '../gfx/sculpt.js';
import { mulberry32 } from '../core/util.js';
import { CITY_PAL } from './city-arch.js';
import {
  buildProvingGroundTerrainAndSkyline,
  isProvingGroundStructure,
  stampProvingGroundStructure,
} from './proving-ground.js';
import { buildCampaignTerrainA, isCampaignStructureA, stampCampaignStructureA } from './campaign-arenas-a.js';
import { buildCampaignTerrainB, isCampaignStructureB, stampCampaignStructureB } from './campaign-arenas-b.js';

export const ARENA_PAL = {
  ...CITY_PAL,
  dockConcrete: 0x676d78,
  dockDeck: 0x4f5562,
  dockEdge: 0x8b929e,
  rustRed: 0xb83c2e,
  hullDark: 0x263240,
  craneRed: 0xd93d2e,
  craneYellow: 0xf2b632,
  contBlue: 0x2b68b0,
  contTeal: 0x288c90,
  contAmber: 0xe08e26,
  contRed: 0xc43c34,
  cryoWhite: 0xe2edf6,
  snowSlate: 0x9cbcd4,
  cryoCyan: 0x52dcff,
  oceanSunset: 0x1e6288,
  oceanDeep: 0x113b59,
  oceanFoam: 0x9ee8f5,
  ironBlack: 0x22252e,
  turfLush: 0x357a44,
  turfBright: 0x5ec462,
  turfDark: 0x224d2c,
  whiteSteel: 0xf0f5fb,
  marbleWarm: 0xe6e1d3,
  domeGlass: 0x62c4ba,
  domeGlow: 0x82ffc4,
  sapGreen: 0x3ce882,
  riverAqua: 0x1ea8b8,
  jadeWater: 0x155e63,
  pagodaRed: 0xc42b2b,
  pagodaGold: 0xf5bc3c,
  roofJade: 0x285e58,
  timberDark: 0x4c3020,
  copperVat: 0xc96e38,
  lanternGold: 0xffbe3b,
  lanternRed: 0xff4a3a,
};

const CUSTOM_KINDS = new Set([
  'power_substation',
  'skyrail_span',
  'neon_diner',
  'container_stack',
  'gantry_crane',
  'cryo_warehouse',
  'harbor_lighthouse',
  'transit_shed',
  'geodesic_dome',
  'nutrient_silo',
  'agri_lab',
  'conservatory_rib',
  'seed_greenhouse',
  'pagoda_tower',
  'market_hall',
  'tea_vat_pavilion',
  'torii_gate',
  'floating_teahouse',
]);

/** @param {string} kind */
export function isCustomArenaStructure(kind) {
  return (
    CUSTOM_KINDS.has(kind) ||
    isProvingGroundStructure(kind) ||
    isCampaignStructureA(kind) ||
    isCampaignStructureB(kind)
  );
}

/**
 * Stamp bespoke 3D destructible structures (`ox, oz` local origin).
 * @param {Builder} b
 * @param {{ w:number, d:number, h:number, kind:string }} spec
 * @param {number} ox
 * @param {number} oz
 */
export function stampCustomArenaStructure(b, spec, ox = 0, oz = 0) {
  if (isProvingGroundStructure(spec.kind)) {
    stampProvingGroundStructure(b, spec, ox, oz);
    return;
  }
  if (isCampaignStructureA(spec.kind)) {
    stampCampaignStructureA(b, spec, ox, oz);
    return;
  }
  if (isCampaignStructureB(spec.kind)) {
    stampCampaignStructureB(b, spec, ox, oz);
    return;
  }
  const { w, d, h, kind } = spec;
  b.at(ox, 0, oz, 0);

  if (kind === 'power_substation') {
    b.box('concreteDark', w, 1.3, d, 0, 0.65, 0);
    for (const sx of [-1, 1]) {
      b.rbox('steel', w * 0.36, h * 0.62, d * 0.56, sx * w * 0.24, 1.3 + h * 0.31, 0, 0.22);
      for (let k = -1; k <= 1; k++) {
        b.cyl('cryoWhite', 0.3, 0.38, h * 0.36, 8, sx * w * 0.24, 1.3 + h * 0.76, k * d * 0.18);
        b.gball('neonCyan', 1.85, 0.36, 0, sx * w * 0.24, 1.3 + h * 0.96, k * d * 0.18);
      }
    }
    b.box('steel', w * 0.9, 0.38, 0.38, 0, h + 0.35, 0);
    b.gbox('neonCyan', 1.5, w * 0.76, 0.24, 0.26, 0, h + 0.35, 0);
  } else if (kind === 'container_stack') {
    const cols = ['contRed', 'contBlue', 'contAmber', 'contTeal'];
    const ch = Math.max(2.2, (h - 0.4) / 3);
    const yaw = (((ox * 7 + oz * 3) | 0) % 3 - 1) * 0.16;
    b.at(ox, 0, oz, yaw);
    const splitX = w >= d;
    for (let lv = 0; lv < 3; lv++) {
      for (const s of [-1, 1]) {
        if (lv === 2 && s === 1) continue; // Stepped asymmetric harbor container silhouette!
        const cw = splitX ? w * 0.46 : w * 0.94;
        const cd = splitX ? d * 0.94 : d * 0.46;
        const cx = (splitX ? s * w * 0.25 : 0) + (lv === 2 ? 0.4 : 0);
        const cz = splitX ? 0 : s * d * 0.25;
        const cy = lv * ch + ch * 0.5;
        const cKey = cols[Math.abs(((ox * 3 + oz * 5 + lv * 7 + s * 2) | 0)) % cols.length];
        b.rbox(cKey, cw, ch * 0.93, cd, cx, cy, cz, 0.12);
        for (let r = -2; r <= 2; r++) {
          b.box('steel', 0.16, ch * 0.88, cd * 0.98, cx + r * (cw * 0.19), cy, cz);
        }
      }
    }
  } else if (kind === 'gantry_crane') {
    const legX = w * 0.4;
    const legZ = d * 0.38;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('craneYellow', 1.25, 2.4, 1.45, sx * legX, 1.2, sz * legZ);
        b.box('craneRed', 1.0, h * 0.84, 1.0, sx * legX * 0.86, 2.4 + h * 0.42, sz * legZ * 0.86, sz * 0.06, 0, -sx * 0.06);
      }
      b.box('craneYellow', 0.75, 0.8, d * 0.86, sx * legX * 0.84, h * 0.5, 0);
      b.box('craneRed', 0.88, 1.05, d * 0.94, sx * legX * 0.78, h * 0.84, 0);
    }
    // Long cantilevered ship-to-shore boom reaching dramatically out over the cargo lane!
    b.box('craneRed', w * 1.65, 1.25, d * 0.58, w * 0.24, h * 0.89, 0);
    b.box('craneYellow', 0.45, h * 0.28, 0.45, 0, h * 1.02, 0);
    b.box('steel', w * 0.85, 0.22, 0.22, w * 0.42, h * 1.02, 0, 0, 0, -0.28);
    b.box('craneYellow', w * 0.44, 2.2, d * 0.48, -w * 0.2, h * 0.96, 0);
    b.box('glassLit', 2.4, 1.5, 2.1, w * 0.25, h * 0.78, 0);
    b.gball('neonAmber', 1.9, 0.48, 0, w * 0.98, h * 0.92, 0);
  } else if (kind === 'cryo_warehouse') {
    b.box('dockConcrete', w * 1.04, 1.6, d * 1.04, 0, 0.8, 0);
    b.rbox('cryoWhite', w, h - 1.8, d, 0, 1.6 + (h - 1.8) * 0.5, 0, 0.34);
    // Arched vaulted cold-storage roof + giant glowing blue cryo-tanks strapped to side
    b.cyl('contBlue', d * 0.48, d * 0.48, w * 0.98, 12, 0, h - 0.3, 0, 0, 0, Math.PI * 0.5);
    b.gbox('cryoCyan', 1.55, w * 0.96, 0.42, d * 1.03, 0, h * 0.66, 0);
    for (const s of [-1, 1]) {
      b.cyl('cryoWhite', 1.35, 1.35, h * 0.72, 10, s * w * 0.28, 1.6 + h * 0.36, d * 0.46);
      b.gball('cryoCyan', 1.75, 0.52, 1, s * w * 0.28, 1.8 + h * 0.74, d * 0.46);
    }
  } else if (kind === 'geodesic_dome') {
    const r = Math.min(w, d) * 0.52;
    b.cyl('marbleWarm', r * 1.06, r * 1.12, 1.8, 16, 0, 0.9, 0);
    b.cyl('turfBright', r * 0.94, r * 0.94, 0.5, 14, 0, 1.95, 0);
    // Giant indoor exotic melon/palm canopy + glowing bio-core inside dome
    b.ball('turfBright', r * 0.5, 1, -r * 0.16, 3.8, r * 0.1, 1.15, 1.45, 1.15);
    b.gball('domeGlow', 1.5, r * 0.26, 1, r * 0.14, 3.1, -r * 0.12);
    b.ball('domeGlass', r * 0.98, 2, 0, 1.8, 0, 1.0, Math.max(0.82, (h - 1.5) / r), 1.0);
    for (let i = 0; i < 4; i++) {
      b.torus('whiteSteel', r * 0.99, 0.22, 0, 1.9, 0, 0, (i * Math.PI) / 4, 0, 16);
    }
    b.torus('whiteSteel', r * 0.84, 0.2, 0, 1.9 + (h - 2.0) * 0.46, 0, Math.PI * 0.5, 0, 0, 16);
    b.gball('domeGlow', 1.6, r * 0.26, 1, 0, h + 0.85, 0, 1.3, 0.55, 1.3);
  } else if (kind === 'nutrient_silo') {
    b.cyl('marbleWarm', w * 0.52, w * 0.56, 1.3, 14, 0, 0.65, 0);
    const sr = Math.min(w, d) * 0.22;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tx = sx * w * 0.24;
        const tz = sz * d * 0.24;
        b.cyl('whiteSteel', sr, sr, h - 1.3, 10, tx, 1.3 + (h - 1.3) * 0.5, tz);
        b.gcyl('sapGreen', 1.65, sr * 1.04, sr * 1.04, (h - 1.8) * 0.56, 10, tx, 1.5 + (h - 1.8) * 0.36, tz);
        b.ball('whiteSteel', sr * 1.02, 1, tx, h, tz, 1, 0.7, 1);
      }
    }
    b.torus('whiteSteel', w * 0.36, 0.22, 0, h * 0.75, 0, Math.PI * 0.5, 0, 0, 14);
    b.gball('domeGlow', 1.8, 0.62, 1, 0, h + 0.95, 0);
  } else if (kind === 'agri_lab') {
    // Organic cylindrical/stepped white bio-arcology spire with cantilevered hanging garden rings!
    const r = Math.min(w, d) * 0.48;
    b.cyl('whiteSteel', r * 0.96, r * 1.04, h * 0.52, 14, 0, h * 0.26, 0);
    b.cyl('domeGlass', r * 0.99, r * 0.99, h * 0.28, 14, 0, h * 0.28, 0);
    b.cyl('whiteSteel', r * 1.14, r * 1.08, 0.9, 14, 0, h * 0.53, 0);
    b.cyl('turfBright', r * 1.1, r * 1.1, 0.65, 14, 0, h * 0.57, 0);
    b.cyl('whiteSteel', r * 0.74, r * 0.82, h * 0.44, 14, 0, h * 0.78, 0);
    b.gcyl('domeGlow', 1.45, r * 0.77, r * 0.77, 0.42, 14, 0, h * 0.92, 0);
    b.ball('domeGlass', r * 0.68, 1, 0, h * 0.98, 0, 1, 0.65, 1);
  } else if (kind === 'pagoda_tower') {
    b.box('sandstone', w * 1.06, 2.4, d * 1.06, 0, 1.2, 0);
    const tiers = 4;
    const th = (h - 2.4) / tiers;
    for (let t = 0; t < tiers; t++) {
      const k = 1 - t * 0.16;
      const y0 = 2.4 + t * th;
      b.box('pagodaRed', w * 0.78 * k, th * 0.68, d * 0.78 * k, 0, y0 + th * 0.34, 0);
      b.gbox('lanternGold', 1.55, w * 0.54 * k, th * 0.34, d * 0.82 * k, 0, y0 + th * 0.36, 0);
      b.gbox('lanternGold', 1.55, w * 0.82 * k, th * 0.34, d * 0.54 * k, 0, y0 + th * 0.36, 0);
      b.tbox('roofJade', w * 1.16 * k, th * 0.38, d * 1.16 * k, 0.56, 0.56, 0, y0 + th * 0.84, 0);
      b.box('pagodaGold', w * 1.18 * k, 0.2, d * 1.18 * k, 0, y0 + th * 0.66, 0);
    }
    b.cyl('pagodaGold', 0.14, 0.48, 3.8, 8, 0, h + 1.8, 0);
    b.gball('lanternGold', 1.9, 0.5, 1, 0, h + 3.7, 0);
  } else if (kind === 'market_hall') {
    b.box('timberDark', w, h * 0.7, d, 0, h * 0.35, 0);
    b.box('pagodaRed', w * 0.98, 0.48, d * 1.12, 0, 2.4, 0);
    b.gbox('lanternGold', 1.55, w * 0.84, 1.05, d * 1.04, 0, 1.35, 0);
    b.tbox('roofJade', w * 1.14, h * 0.38, d * 1.14, 0.52, 0.84, 0, h * 0.84, 0);
    b.box('pagodaGold', w * 0.72, 0.34, 0.42, 0, h + 0.2, 0);
    for (const s of [-1, 0, 1]) {
      b.gball('lanternRed', 1.85, 0.48, 1, s * w * 0.34, 2.05, d * 0.58, 0.88, 1.3, 0.88);
      b.gball('lanternRed', 1.85, 0.48, 1, s * w * 0.34, 2.05, -d * 0.58, 0.88, 1.3, 0.88);
    }
  } else if (kind === 'tea_vat_pavilion') {
    b.cyl('sandstone', w * 0.54, w * 0.58, 1.3, 12, 0, 0.65, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.cyl('pagodaRed', 0.38, 0.44, h * 0.72, 6, sx * w * 0.38, 1.3 + h * 0.36, sz * d * 0.38);
      }
    }
    const vr = Math.min(w, d) * 0.38;
    b.gcyl('lanternRed', 1.7, vr * 0.94, vr * 1.0, 1.0, 12, 0, 1.75, 0);
    b.cyl('copperVat', vr * 1.14, vr * 0.9, h * 0.45, 14, 0, 2.2 + h * 0.22, 0);
    b.gcyl('lanternGold', 1.6, vr * 1.02, vr * 1.02, 0.34, 12, 0, 2.2 + h * 0.45, 0);
    b.tbox('roofJade', w * 1.14, h * 0.32, d * 1.14, 0.48, 0.48, 0, 1.3 + h * 0.84, 0);
  } else if (kind === 'torii_gate') {
    const alongX = w >= d;
    const span = Math.max(w, d) * 0.42;
    for (const s of [-1, 1]) {
      const px = alongX ? s * span : 0;
      const pz = alongX ? 0 : s * span;
      b.cyl('ironBlack', 0.96, 1.1, 1.8, 8, px, 0.9, pz);
      b.cyl('pagodaRed', 0.78, 0.92, h * 0.88, 8, px, h * 0.44, pz);
      b.gball('lanternRed', 1.9, 0.55, 1, px * 0.72, h * 0.66, pz * 0.72, 0.88, 1.3, 0.88);
    }
    b.box('pagodaRed', alongX ? w * 1.04 : 1.3, 1.2, alongX ? 1.3 : d * 1.04, 0, h * 0.78, 0);
    b.tbox('roofJade', alongX ? w * 1.16 : 2.3, 1.35, alongX ? 2.3 : d * 1.16, 0.88, 0.76, 0, h * 0.92, 0);
    b.box('pagodaGold', alongX ? 2.8 : 0.75, 1.9, alongX ? 0.75 : 2.8, 0, h * 0.85, 0);
    b.gball('lanternGold', 1.95, 0.72, 1, 0, h * 0.7, 0);
  } else if (kind === 'floating_teahouse') {
    b.rbox('timberDark', w * 1.06, 1.5, d * 1.08, 0, 0.55, 0, 0.45);
    b.box('pagodaRed', w * 0.88, h * 0.54, d * 0.84, 0, 1.3 + h * 0.27, 0);
    b.gbox('lanternGold', 1.65, w * 0.72, h * 0.28, d * 0.9, 0, 1.5 + h * 0.26, 0);
    b.tbox('roofJade', w * 1.15, h * 0.34, d * 1.15, 0.52, 0.78, 0, 1.3 + h * 0.72, 0);
    for (const sx of [-1, 1]) {
      b.gball('lanternRed', 1.9, 0.52, 1, sx * w * 0.48, 2.4, d * 0.48, 0.85, 1.3, 0.85);
    }
  } else if (kind === 'harbor_lighthouse') {
    b.cyl('dockConcrete', w * 0.52, w * 0.58, 2.2, 12, 0, 1.1, 0);
    for (let t = 0; t < 4; t++) {
      const y0 = 2.2 + t * ((h - 4.2) / 4);
      const segH = (h - 4.2) / 4;
      const rB = w * (0.36 - t * 0.045);
      const rT = w * (0.315 - t * 0.045);
      b.cyl(t % 2 === 0 ? 'cryoWhite' : 'craneRed', rT, rB, segH, 10, 0, y0 + segH * 0.5, 0);
    }
    b.cyl('hullDark', w * 0.24, w * 0.24, 0.6, 10, 0, h - 2.0, 0);
    b.flex(5.0);
    b.gcyl('neonAmber', 2.0, w * 0.18, w * 0.18, 1.8, 10, 0, h - 0.9, 0);
    b.flex(0);
    b.cone('craneRed', w * 0.26, 1.8, 10, 0, h + 0.8, 0);
  } else if (kind === 'transit_shed') {
    b.box('dockConcrete', w * 1.04, 1.1, d * 1.04, 0, 0.55, 0);
    b.box('contTeal', w * 0.96, h - 2.0, d * 0.96, 0, 1.1 + (h - 2.0) * 0.5, 0);
    b.tbox('steel', w * 1.04, 1.2, d * 1.04, 0.96, 0.62, 0, h - 0.4, 0);
    for (const s of [-1, 1]) {
      b.box('craneYellow', w * 0.3, h * 0.48, d * 1.0, s * w * 0.26, 1.1 + h * 0.24, 0);
      b.gbox('glassLit', 1.5, w * 0.26, 0.9, d * 1.02, s * w * 0.26, h * 0.72, 0);
    }
  } else if (kind === 'conservatory_rib') {
    b.box('marbleWarm', w * 0.92, 1.8, d * 0.92, 0, 0.9, 0);
    b.box('whiteSteel', w * 0.55, h * 0.94, d * 0.58, 0, h * 0.48, 0, -0.22, 0, 0);
    b.gbox('domeGlow', 1.65, w * 0.18, h * 0.84, d * 0.64, 0, h * 0.48, 0, -0.22, 0, 0);
    b.gball('domeGlow', 1.85, 1.15, 1, 0, h + 0.4, -1.8);
  } else if (kind === 'seed_greenhouse') {
    b.box('whiteSteel', w * 1.02, 1.3, d * 1.02, 0, 0.65, 0);
    b.box('turfBright', w * 0.84, 0.9, d * 0.84, 0, 1.65, 0);
    b.gball('domeGlow', 1.6, Math.min(w, d) * 0.24, 1, 0, 2.6, 0, 1.4, 0.8, 1.4);
    b.tbox('domeGlass', w * 0.96, h - 1.4, d * 0.96, 0.58, 0.92, 0, 1.3 + (h - 1.4) * 0.5, 0);
    for (const s of [-1, 0, 1]) {
      b.box('whiteSteel', 0.24, h - 1.3, d * 0.98, s * w * 0.34, 1.3 + (h - 1.3) * 0.5, 0);
    }
  } else if (kind === 'skyrail_span') {
    for (const pk of [-0.38, 0.38]) {
      b.box('concreteDark', 2.0, h - 1.4, 2.2, w * pk, (h - 1.4) * 0.5, 0);
    }
    b.box('steel', w, 1.2, d, 0, h - 0.6, 0);
    b.gbox('neonCyan', 1.65, w * 0.98, 0.24, d * 1.06, 0, h - 0.12, 0);
  } else if (kind === 'neon_diner') {
    b.box('brick', w, h * 0.74, d, 0, h * 0.37, 0);
    b.gbox('glassLit', 1.5, w * 0.86, h * 0.38, d * 1.03, 0, h * 0.32, 0);
    b.box('awningRed', w * 0.94, 0.55, d * 1.14, 0, h * 0.56, 0);
    b.box('hullDark', w * 0.65, h * 0.28, 0.55, 0, h * 0.92, 0);
    b.gbox('neonAmber', 1.85, w * 0.58, h * 0.2, 0.65, 0, h * 0.92, 0);
    b.gbox('neonCyan', 1.75, w * 0.96, 0.24, d * 1.02, 0, h * 0.74, 0);
  }

  const openFrame =
    kind === 'gantry_crane' ||
    kind === 'torii_gate' ||
    kind === 'monorail_span' ||
    kind === 'monorail_long' ||
    kind === 'skyrail_span' ||
    kind === 'power_substation' ||
    kind === 'radar_mast' ||
    kind === 'harbor_lighthouse' ||
    kind === 'suspension_pylon' ||
    kind === 'ark_umbilical_pylon' ||
    kind === 'cloning_vat' ||
    kind === 'nursery_pen' ||
    kind === 'broiler_gantry';
  if (b.subdiv && !openFrame) {
    const stepY = h > 15 ? 4.2 : 3.2;
    for (let fy = stepY; fy < h - 1.2; fy += stepY) {
      b.box('concreteDark', w * 0.84, 0.24, d * 0.84, 0, fy, 0);
    }
    b.box('steel', w * 0.2, h * 0.84, d * 0.2, 0, h * 0.42, 0);
  }
  b.at(0, 0, 0, 0);
}

/**
 * Build completely distinct non-grid biome ground, water basins, moored ships, radial rivers & sky arches!
 * @param {KB.ArenaId} arenaId
 * @param {import('three').Group} root
 * @param {Array<{x:number, z:number, hw:number, hd:number}>} staticColliders
 */
export function buildBiomeGroundAndSkyline(arenaId, root, staticColliders) {
  if (arenaId === 'atoll_proving_ground') {
    buildProvingGroundTerrainAndSkyline(root, staticColliders);
    return;
  }
  if (arenaId === 'coastal_agro_port' || arenaId === 'subterranean_hatchery' || arenaId === 'dmz_strait_bridge') {
    buildCampaignTerrainA(arenaId, root, staticColliders);
    return;
  }
  if (
    arenaId === 'capital_processing_citadel' ||
    arenaId === 'wasteland_ark_railyard' ||
    arenaId === 'green_ark_blastgates'
  ) {
    buildCampaignTerrainB(arenaId, root, staticColliders);
    return;
  }
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (arenaId === 'harbor_pier') {
    // === CROSS-QUAY DEEP-WATER CARGO PENINSULA: CHURNING OCEAN SLIPS CUT RIGHT TO `X = +22.5` & `Z = -25.5`! ===
    b.box('oceanDeep', 580, 1.0, 580, 0, -1.75, 0);
    b.box('oceanSunset', 220, 0.45, 220, 26, -1.28, -14);
    // Main Western & Southern Industrial Concrete Pier (`X in [-92..+22.5], Z in [-25.5..+94]`)
    b.box('dockDeck', 114.5, 2.3, 119.5, -34.75, -1.15, 34.25);
    // North Quay Finger (`X in [-19..+19], Z in [-66..-25.5]`) & East Ship-Berth Finger (`X in [+22.5..+64], Z in [-14.5..+14.5]`)
    b.box('dockDeck', 38.0, 2.3, 40.5, 0, -1.15, -45.75);
    b.box('dockDeck', 41.5, 2.3, 29.0, 43.25, -1.15, 0);

    // High-contrast concrete seawall coping, yellow/black hazard stripes, rubber ship fenders & mooring bollards!
    b.box('dockEdge', 1.5, 0.62, 119.5, 22.1, 0.25, 34.25);
    b.box('craneYellow', 0.85, 0.14, 118.0, 20.9, 0.07, 34.25);
    b.box('dockEdge', 114.5, 0.62, 1.5, -34.75, 0.25, -25.1);
    b.box('craneYellow', 112.0, 0.14, 0.85, -34.75, 0.07, -23.9);
    b.box('dockEdge', 41.5, 0.62, 1.3, 43.25, 0.25, -14.2);
    b.box('dockEdge', 41.5, 0.62, 1.3, 43.25, 0.25, 14.2);
    b.box('craneYellow', 40.0, 0.14, 0.75, 43.25, 0.07, -13.1);
    b.box('craneYellow', 40.0, 0.14, 0.75, 43.25, 0.07, 13.1);
    b.box('dockEdge', 1.3, 0.62, 40.5, 18.6, 0.25, -45.75);
    b.box('dockEdge', 1.3, 0.62, 40.5, -18.6, 0.25, -45.75);

    for (let z = -22; z <= 68; z += 11) {
      if (Math.abs(z) < 15) continue;
      b.cyl('craneYellow', 0.48, 0.58, 1.3, 8, 22.0, 0.65, z);
      b.box('hullDark', 0.75, 1.4, 2.4, 22.9, -0.35, z);
      b.box('oceanFoam', 1.8, 0.1, 7.8, 24.4, -1.0, z);
      if (z % 22 === 0) {
        b.cyl('steel', 0.16, 0.22, 7.5, 6, 20.6, 3.8, z);
        b.gball('neonAmber', 1.9, 0.58, 0, 20.6, 7.8, z);
      }
    }

    // Painted Cargo Staging Bays, Twin Gantry Steel Rail Tracks & Glowing Sub-Deck Cryo Conduits (rich tactical pier floor!)
    for (const rx of [-24, -20.5, 15.2, 18.4]) {
      b.box('steel', 0.42, 0.12, 108, rx, 0.06, 20);
    }
    for (const rz of [-10.5, 10.5]) {
      b.box('steel', 82, 0.12, 0.42, -12, 0.06, rz);
      b.gbox('cryoCyan', 1.4, 34, 0.08, 0.36, 36, 0.05, rz * 0.75);
    }
    for (const [bx, bz] of [[-21, -16], [-21, 18], [-36, -6], [-36, 22], [11, 28], [-10, 34]]) {
      b.box('dockConcrete', 11.5, 0.08, 9.5, bx, 0.04, bz);
      b.box('craneYellow', 11.9, 0.06, 0.45, bx, 0.05, bz - 4.6);
      b.box('craneYellow', 11.9, 0.06, 0.45, bx, 0.05, bz + 4.6);
    }

    // Raised Octagonal Crane Turntable Plinth + Painted 14.8u Wrecking-Pendulum Danger Track Ring right around `(0, 0)`!
    b.cyl('dockConcrete', 9.2, 10.2, 0.68, 12, 0, 0.34, 0);
    b.cyl('hullDark', 7.4, 7.4, 0.74, 12, 0, 0.37, 0);
    b.torus('craneYellow', 9.0, 0.34, 0, 0.68, 0, Math.PI * 0.5, 0, 0, 16);
    b.torus('craneYellow', 14.8, 0.38, 0, 0.08, 0, Math.PI * 0.5, 0, 0, 28);
    b.gtorus('cryoCyan', 1.55, 14.8, 0.16, 0, 0.14, 0, Math.PI * 0.5, 0, 0, 28);

    // Static ship collider footprints for NE Freighter `(31.5, -27.5)` & SE Cryo-Tanker `(30.5, 26.5)` + NW Breakwater Plinth (Lighthouse is now destructible!)
    staticColliders.push({ x: 32.0, z: -36.0, hw: 8.8, hd: 17.0 });
    staticColliders.push({ x: 31.0, z: 35.5, hw: 8.4, hd: 16.5 });
    b.cyl('dockConcrete', 5.2, 6.2, 1.5, 12, -28.5, -0.55, -34.5);
    b.torus('oceanFoam', 5.8, 0.16, -28.5, -0.95, -34.5, Math.PI * 0.5, 0, 0, 16);
    // Stone/Timber Breakwater Causeway linking North Quay to NW Lighthouse
    b.box('dockConcrete', 11.5, 1.4, 6.4, -23.2, -0.55, -34.5);
    b.box('dockEdge', 11.2, 0.45, 0.7, -23.2, 0.35, -31.5);
    b.box('dockEdge', 11.2, 0.45, 0.7, -23.2, 0.35, -37.5);

    // Distant Golden-Gate Style Harbor Suspension Bridge with Catenary Cables, Aviation Strobes & Channel Buoys!
    b.box('craneRed', 4.8, 66, 4.8, 132, 31, -78);
    b.box('craneRed', 4.8, 66, 4.8, 132, 31, 14);
    b.box('steel', 2.8, 2.0, 158, 132, 23, -32);
    pushSweptTube(
      b,
      [[132, 62, -78], [132, 34, -32], [132, 62, 14]],
      () => 0.72,
      { tubularSegs: 12, radialSegs: 5, color: ARENA_PAL.craneRed }
    );
    b.flex(5.0);
    b.gball('neonAmber', 2.15, 1.35, 0, 132, 65, -78);
    b.gball('neonAmber', 2.15, 1.35, 0, 132, 65, 14);
    for (const [bx, bz, col] of [[68, -42, 'lanternRed'], [72, 38, 'sapGreen'], [46, -56, 'neonAmber']]) {
      b.cyl('hullDark', 1.1, 1.4, 2.2, 8, /** @type {number} */ (bx), -0.4, /** @type {number} */ (bz));
      b.gball(/** @type {string} */ (col), 2.0, 0.68, 0, /** @type {number} */ (bx), 1.4, /** @type {number} */ (bz));
    }
    b.flex(0);
  } else if (arenaId === 'eden_domes') {
    // === SOLARPUNK HYDROPONIC MARBLE & GLASS PALACE + WIDE BIOLUMINESCENT AQUA LAGOON MOAT! ===
    b.box('turfLush', 240, 2.0, 240, 0, -1.0, 0);
    b.box('riverAqua', 560, 0.5, 560, 0, -2.1, 0);

    // Wide Luminous Aqua Moat Canal (`r = 13.4..24.6u`) + Concentric White-Marble & Gold Botanical Terraces!
    b.cyl('marbleWarm', 44.0, 44.5, 0.16, 40, 0, 0.02, 0);
    b.cyl('turfBright', 41.2, 41.2, 0.18, 40, 0, 0.03, 0);
    b.cyl('riverAqua', 24.8, 24.8, 0.28, 40, 0, 0.06, 0);
    b.gtorus('domeGlow', 1.65, 24.5, 0.3, 0, 0.2, 0, Math.PI * 0.5, 0, 0, 40);
    b.gtorus('domeGlow', 1.65, 13.6, 0.3, 0, 0.34, 0, Math.PI * 0.5, 0, 0, 32);

    // Raised Central Prime-Harvest Sanctuary Island (`r = 13.5u`) inlaid with Glowing Hydroponic Hex-Cells!
    b.cyl('whiteSteel', 13.6, 14.4, 0.54, 32, 0, 0.27, 0);
    b.cyl('turfDark', 12.0, 12.0, 0.58, 24, 0, 0.3, 0);
    for (let i = 0; i < 6; i++) {
      const ha = (i / 6) * Math.PI * 2;
      b.cyl('domeGlass', 2.6, 2.6, 0.64, 6, Math.cos(ha) * 7.8, 0.33, Math.sin(ha) * 7.8);
      b.gtorus('domeGlow', 1.6, 2.55, 0.14, Math.cos(ha) * 7.8, 0.66, Math.sin(ha) * 7.8, Math.PI * 0.5, 0, 0, 6);
      b.gbox('sapGreen', 1.45, 0.42, 0.1, 16.0, Math.cos(ha) * 32.5, 0.12, Math.sin(ha) * 32.5, 0, -ha + Math.PI * 0.5, 0);
    }

    // Outer Concentric White-Marble & Gold Ring Promenades (`r = 35u` and `r = 56u`) + Sunlit Pollen Pedestals & Outer Hedges!
    b.torus('whiteSteel', 35.0, 3.8, 0, -0.28, 0, Math.PI * 0.5, 0, 0, 44);
    b.gtorus('domeGlow', 1.45, 35.0, 0.22, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 44);
    b.torus('marbleWarm', 56.0, 2.8, 0, -0.2, 0, Math.PI * 0.5, 0, 0, 44);
    for (let h = 0; h < 8; h++) {
      const ha = (h / 8) * Math.PI * 2 + Math.PI * 0.125;
      const hx = Math.cos(ha) * 61.5;
      const hz = Math.sin(ha) * 61.5;
      b.rbox('turfDark', 8.4, 1.35, 2.6, hx, 0.68, hz, 0.2, 0, -ha + Math.PI * 0.5, 0);
      b.rbox('turfBright', 7.4, 0.45, 2.0, hx, 1.48, hz, 0.2, 0, -ha + Math.PI * 0.5, 0);
    }
    for (let i = 0; i < 8; i++) {
      const pa = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
      const px = Math.cos(pa) * 35.0;
      const pz = Math.sin(pa) * 35.0;
      b.cyl('marbleWarm', 0.85, 1.05, 1.8, 8, px, 0.9, pz);
      b.flex(6.0);
      b.gball('lanternGold', 1.95, 0.68, 0, px, 2.2, pz);
      b.flex(0);
      if (i % 2 === 0) {
        // Cascading Class-10 Turquoise Terrace Waterfalls feeding the circular Aqua Moat!
        b.box('riverAqua', 4.2, 0.16, 10.5, Math.cos(pa) * 29.5, 0.11, Math.sin(pa) * 29.5, 0, -pa + Math.PI * 0.5, 0);
      }
    }
    // Sweeping Solarpunk Outer Conservatory Arch Ribs framing the sanctuary horizon (`r = 84u`)!
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const ca = Math.cos(a), sa = Math.sin(a);
      pushSweptTube(
        b,
        [[ca * 88, 0, sa * 88], [ca * 74, 34, sa * 74], [ca * 58, 52, sa * 58]],
        (u) => 1.6 - u * 0.4,
        { tubularSegs: 8, radialSegs: 6, color: ARENA_PAL.whiteSteel }
      );
    }

    // 4 Sculpted White-and-Gold Arched Conservatory Bridges spanning the Aqua Moat at N / S / E / W!
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      b.at(Math.sin(ang) * 19.0, 0, Math.cos(ang) * 19.0, ang);
      b.rbox('whiteSteel', 10.2, 0.72, 12.2, 0, 0.42, 0, 0.2);
      b.box('pagodaGold', 8.4, 0.12, 11.8, 0, 0.8, 0);
      for (const s of [-1, 1]) {
        b.rbox('whiteSteel', 0.75, 1.55, 11.6, s * 4.7, 1.15, 0, 0.18);
        b.gball('domeGlow', 1.8, 0.52, 1, s * 4.7, 2.15, -4.8);
        b.gball('domeGlow', 1.8, 0.52, 1, s * 4.7, 2.15, 4.8);
      }
    }
    b.at(0, 0, 0, 0);
  } else if (arenaId === 'lantern_market') {
    // === SUNKEN REFLECTIVE JADE LAGOON, CRIMSON-GOLD DRAGON ALTAR, MOON-BRIDGES & TORII GATES! ===
    b.box('jadeWater', 560, 1.2, 560, 0, -0.72, 0);
    for (const [wx, wz] of [[16, -16], [-16, -16], [16, 16], [-16, 16]]) {
      b.gtorus('lanternGold', 1.35, 4.8, 0.12, wx * 0.82, -0.1, wz * 0.82, Math.PI * 0.5, 0, 0, 16);
      // Floating Glowing Festival Lotus Lanterns flickering gently on the Jade Lagoon!
      for (const [ox, oz] of [[-4.2, -2.5], [3.8, -3.4], [-2.4, 4.1], [4.5, 2.8]]) {
        b.cyl('sapGreen', 0.95, 0.95, 0.12, 8, wx + ox, -0.08, wz + oz);
        b.flex(6.0);
        b.gball(ox > 0 ? 'lanternGold' : 'lanternRed', 2.0, 0.45, 0, wx + ox, 0.25, wz + oz);
        b.flex(0);
      }
    }
    b.box('sandstone', 196, 2.0, 56, 0, -0.9, -69);
    b.box('sandstone', 196, 2.0, 56, 0, -0.9, 69);
    b.box('sandstone', 56, 2.0, 82, -69, -0.9, 0);
    b.box('sandstone', 56, 2.0, 82, 69, -0.9, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('timberDark', 22.5, 1.4, 22.5, sx * 27.5, -0.52, sz * 27.5);
        b.box('sandstone', 21.0, 0.38, 21.0, sx * 27.5, 0.2, sz * 27.5);
        b.box('pagodaRed', 21.6, 0.22, 0.65, sx * 27.5, 0.42, sz * 16.8);
      }
    }

    // Ornate Crimson-and-Gold Octagonal Emperor's Wok Courtyard Island at `(0, 0)` (`r = 13.6u`)!
    b.cyl('pagodaRed', 13.8, 14.5, 0.78, 8, 0, 0.25, 0);
    b.cyl('sandstone', 12.6, 12.6, 0.86, 8, 0, 0.31, 0);
    b.cyl('pagodaRed', 9.4, 9.4, 0.92, 8, 0, 0.35, 0);
    b.torus('pagodaGold', 13.1, 0.34, 0, 0.74, 0, Math.PI * 0.5, 0, 0, 8);
    b.gtorus('lanternGold', 1.6, 9.5, 0.2, 0, 0.82, 0, Math.PI * 0.5, 0, 0, 8);

    // 4 Red-Lacquer Moon-Bridges spanning the Jade Lagoon (`N / S / E / W` — the 25u Vermilion Torii Gates are now destructible buildings!)
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      b.at(Math.sin(ang) * 27.0, 0, Math.cos(ang) * 27.0, ang);
      b.box('sandstone', 11.4, 0.95, 29.0, 0, -0.06, 0);
      b.box('pagodaRed', 9.2, 0.12, 28.2, 0, 0.44, 0);
      for (const s of [-1, 1]) {
        b.box('pagodaRed', 0.65, 1.25, 28.0, s * 5.3, 0.88, 0);
        b.box('pagodaGold', 0.78, 0.22, 28.2, s * 5.3, 1.55, 0);
      }
      pushSweptTube(
        b,
        [
          [-18, 23.5, -8.5],
          [0, 20.8, -8.5],
          [18, 23.5, -8.5],
        ],
        () => 0.12,
        { tubularSegs: 10, radialSegs: 5, color: ARENA_PAL.timberDark }
      );
      b.flex(6.0);
      for (let lx = -14; lx <= 14; lx += 4.6) {
        b.gball(Math.abs(lx) > 7 ? 'lanternRed' : 'lanternGold', 2.05, 0.72, 1, lx, 20.7 + (lx * lx) / 145, -8.5, 0.88, 1.35, 0.88);
      }
      b.flex(0);
    }
    // Solid Stone & Timber Piers supporting all 6 Lagoon Firework Carts (`+0` DC!)
    b.at(0, 0, 0, 0);
    for (const [rx, rz] of [[9.2, 15.2], [-9.2, -15.2], [15.2, -9.2], [-15.2, 9.2], [9.2, 34.5], [-9.2, -34.5]]) {
      b.cyl('sandstone', 3.0, 3.5, 1.25, 8, rx, -0.62, rz);
      b.box('timberDark', 4.5, 0.22, 3.6, rx, -0.02, rz);
    }
  }

  const groundGroup = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  groundGroup.updateMatrixWorld(true);
  groundGroup.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(groundGroup);

  // Distinct Outer Horizon Silhouettes (`r = 84..155u`)
  const sb = new Builder(ARENA_PAL);
  sb.inlineGlow = true;
  const rnd = mulberry32(arenaId === 'harbor_pier' ? 4411 : arenaId === 'eden_domes' ? 7723 : 8839);

  if (arenaId === 'harbor_pier') {
    // Distant mainland port cranes & grain silos far across the western shipping channel (`X = -126`, outside playable pier!)
    for (let z = -84; z <= 84; z += 34) {
      stampCustomArenaStructure(sb, { w: 18, d: 18, h: 14 + rnd() * 6, kind: z % 2 === 0 ? 'cryo_warehouse' : 'gantry_crane' }, -126, z);
    }
  } else if (arenaId === 'eden_domes') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const d = 112 + (i % 2) * 18;
      const r = 13 + (i % 3) * 4;
      sb.ball('domeGlass', r, 1, Math.cos(a) * d, 1.0, Math.sin(a) * d, 1, 0.85, 1);
      sb.gbox('domeGlow', 1.35, r * 1.2, 0.4, r * 1.2, Math.cos(a) * d, r * 0.7, Math.sin(a) * d);
    }
  } else if (arenaId === 'lantern_market') {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const d = 110 + (i % 2) * 16;
      const h = 15 + (i % 4) * 5;
      stampCustomArenaStructure(sb, { w: 13, d: 13, h, kind: i % 3 === 0 ? 'pagoda_tower' : 'market_hall' }, Math.cos(a) * d, Math.sin(a) * d);
    }
  }

  const skyGroup = sb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  skyGroup.updateMatrixWorld(true);
  skyGroup.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(skyGroup);
}

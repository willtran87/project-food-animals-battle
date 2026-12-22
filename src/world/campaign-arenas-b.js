// @ts-check
/**
 * Campaign Settings Part B — Courses 5, 6 & 7 (`src/world/campaign-arenas-b.js`):
 *  - `capital_processing_citadel` (Course 5: Atlantic Industrial Biomass Slaughterhouse & Nursery Pens)
 *  - `wasteland_ark_railyard`     (Course 6: Scorched Ash-Wasteland Subterranean Ark Rail Terminus)
 *  - `green_ark_blastgates`       (Course 7: Exterior 180m Mountain Blast-Gates of Project Green Ark)
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from './arena-arch.js';

const KINDS_B = new Set([
  'broiler_gantry',
  'nursery_pen',
  'ark_train_loader',
  'proto_warframe_turret',
  'ark_umbilical_pylon',
]);

/** @param {string} kind */
export function isCampaignStructureB(kind) {
  return KINDS_B.has(kind);
}

/**
 * @param {Builder} b
 * @param {{ w:number, d:number, h:number, kind:string }} spec
 * @param {number} [ox=0]
 * @param {number} [oz=0]
 */
export function stampCampaignStructureB(b, spec, ox = 0, oz = 0) {
  const { w, d, h, kind } = spec;
  b.at(ox, 0, oz, 0);

  if (kind === 'broiler_gantry') {
    b.box('ironBlack', w, 1.6, d, 0, 0.8, 0);
    b.rbox('rustRed', w * 0.88, h * 0.62, d * 0.82, 0, 1.6 + h * 0.31, 0, 0.2);
    b.flex(6.0);
    b.gbox('lanternGold', 1.85, w * 0.72, h * 0.18, d * 0.88, 0, h * 0.42, 0);
    b.flex(0);
    b.cyl('copperVat', w * 0.18, w * 0.22, h * 0.35, 8, -w * 0.22, 1.6 + h * 0.76, 0);
    b.cyl('copperVat', w * 0.18, w * 0.22, h * 0.35, 8, w * 0.22, 1.6 + h * 0.76, 0);
  } else if (kind === 'nursery_pen') {
    b.box('dockConcrete', w, 1.1, d, 0, 0.55, 0);
    b.box('craneYellow', w * 1.02, 0.22, d * 1.02, 0, 1.15, 0);
    for (let k = -2; k <= 2; k++) {
      b.box('steel', 0.45, h * 0.78, 0.45, k * w * 0.19, 1.1 + h * 0.39, d * 0.44);
      b.box('steel', 0.45, h * 0.78, 0.45, k * w * 0.19, 1.1 + h * 0.39, -d * 0.44);
    }
    b.box('ironBlack', w * 0.96, 0.7, d * 0.96, 0, 1.1 + h * 0.8, 0);
    b.gball('lanternRed', 1.8, 0.42, 0, 0, 1.5 + h * 0.86, 0);
    // Captive glowing juvenile silhouettes inside holding pen bars (+0 DC)
    for (const cx of [-w * 0.18, w * 0.18]) {
      b.gball('neonAmber', 1.45, 0.55, 0, cx, 2.4, 0);
    }
  } else if (kind === 'ark_train_loader') {
    b.box('concreteDark', w, 1.4, d, 0, 0.7, 0);
    b.rbox('hullDark', w * 0.92, h * 0.68, d * 0.78, 0, 1.4 + h * 0.34, 0, 0.18);
    b.gbox('domeGlow', 1.65, w * 0.78, 0.45, d * 0.84, 0, h * 0.56, 0);
    b.box('craneYellow', w * 0.94, 0.3, d * 0.82, 0, 1.4 + h * 0.7, 0);
    b.box('steel', 0.65, h * 0.24, 0.65, -w * 0.36, 1.4 + h * 0.82, -d * 0.25);
    b.box('steel', 0.65, h * 0.24, 0.65, w * 0.36, 1.4 + h * 0.82, -d * 0.25);
    b.box('craneYellow', w * 1.12, 0.78, 1.2, 0, 1.4 + h * 0.92, -d * 0.32);
    b.flex(6.0);
    b.gball('neonAmber', 1.95, 0.52, 0, 0, 1.4 + h * 0.86, -d * 0.48);
    b.flex(0);
  } else if (kind === 'proto_warframe_turret') {
    // Early Automated Project Green Ark Sentry Chassis on Armored Plinth (foreshadowing Harvest Protocol!)
    b.cyl('dockConcrete', w * 0.46, w * 0.52, 2.4, 8, 0, 1.2, 0);
    for (const sx of [-1, 1]) {
      b.box('hullDark', w * 0.42, h * 0.36, d * 0.42, sx * w * 0.18, 2.4 + h * 0.18, 0);
      b.box('steel', 0.45, 2.6, 0.65, sx * w * 0.42, 1.4, -d * 0.26, -0.32, 0, sx * 0.24);
      b.box('steel', w * 0.18, 0.85, d * 0.72, sx * w * 0.38, 2.4 + h * 0.54, d * 0.25);
      b.cyl('ironBlack', 0.25, 0.31, d * 0.82, 8, sx * w * 0.38, 2.4 + h * 0.54, d * 0.66, Math.PI * 0.5, 0, 0);
      b.flex(6.0);
      b.gball('cryoCyan', 1.9, 0.24, 0, sx * w * 0.38, 2.4 + h * 0.54, d * 1.06);
      b.flex(0);
    }
    b.rbox('whiteSteel', w * 0.68, h * 0.38, d * 0.62, 0, 2.4 + h * 0.52, 0, 0.22);
    b.cyl('steel', 0.14, 0.22, 1.15, 6, 0, 2.4 + h * 0.77, -d * 0.12);
    b.cyl('whiteSteel', 0.88, 0.25, 0.36, 10, 0, 2.4 + h * 0.85, -d * 0.04, 0.55, 0, 0);
    b.gbox('domeGlow', 1.9, w * 0.42, 0.55, d * 0.66, 0, 2.4 + h * 0.56, 0);
  } else if (kind === 'ark_umbilical_pylon') {
    // Towering Geothermal Ark Trunk Conduit + Cooling Fins feeding Taro Hydra
    b.cyl('concreteDark', w * 0.48, w * 0.54, 2.6, 10, 0, 1.3, 0);
    b.cyl('steel', w * 0.3, w * 0.36, h * 0.82, 10, 0, 2.6 + h * 0.41, 0);
    b.box('hullDark', 0.45, h * 0.74, w * 0.78, 0, 2.6 + h * 0.39, 0);
    b.box('hullDark', w * 0.78, h * 0.74, 0.45, 0, 2.6 + h * 0.39, 0);
    b.torus('steel', w * 0.37, 0.26, 0, 3.0, 0, Math.PI * 0.5, 0, 0, 12);
    b.torus('steel', w * 0.33, 0.22, 0, 2.6 + h * 0.78, 0, Math.PI * 0.5, 0, 0, 12);
    b.flex(6.0);
    for (let r = 0; r < 3; r++) {
      const ry = 4.2 + r * (h * 0.26);
      b.gtorus('cryoCyan', 1.85, w * 0.38, 0.24, 0, ry, 0, Math.PI * 0.5, 0, 0, 12);
    }
    b.gball('lanternGold', 2.0, w * 0.24, 0, 0, 2.6 + h * 0.88, 0);
    b.flex(0);
  }
}

/** @type {import('./arenas.js').ArenaSpec} */
export const SLAUGHTERHOUSE_SPEC = {
  id: 'capital_processing_citadel',
  name: 'Capital Biomass Processing Citadel',
  shortName: 'Processing Pit',
  timeLabel: 'Directive 99 Emergency Lockdown',
  hookLabel: '4 Collar Restraint Pylons + Broiler Gantries + Juvenile Holding Pens',
  accentHex: 0xff5e3a,
  lighting: {
    sunColor: 0xff9e68,
    sunIntensity: 2.28,
    sunPos: [58, 124, 62],
    hemiSky: 0x7c5460,
    hemiGround: 0x261515,
    hemiIntensity: 1.06,
    fogRgb: [0.19, 0.1, 0.11],
    skyTopRgb: [0.1, 0.05, 0.06],
    coolRgb: [0.8, 0.72, 0.92],
    warmRgb: [1.22, 0.92, 0.74],
    stickerRgb: [1.0, 0.86, 0.74],
  },
  propCarHexes: [0xc43c34, 0xf2b632, 0x4f5562, 0xe08e26],
  propTreeHex: 0xb83c2e,
  heliBodyKey: 'rustRed',
  buildings: [
    // 4 High-Voltage Slaughterhouse Restraint Towers around the central pit (`(±22, ±20)`)
    { x: -22.0, z: 20.0, w: 9.0, d: 9.0, h: 9.5, tier: 1, kind: 'power_substation', shadow: true, volatileKind: 'shock' },
    { x: 22.0, z: 20.0, w: 9.0, d: 9.0, h: 9.5, tier: 1, kind: 'power_substation', shadow: true, volatileKind: 'shock' },
    { x: -22.0, z: -20.0, w: 9.0, d: 9.0, h: 9.5, tier: 1, kind: 'power_substation', shadow: true, volatileKind: 'shock' },
    { x: 22.0, z: -20.0, w: 9.0, d: 9.0, h: 9.5, tier: 1, kind: 'power_substation', shadow: true, volatileKind: 'shock' },
    // Juvenile Nursery Holding Pens (`Z = +34` & `X = ±36`)
    { x: -12.5, z: 34.0, w: 10.2, d: 8.6, h: 8.5, tier: 1, kind: 'nursery_pen', shadow: true },
    { x: 12.5, z: 34.0, w: 10.2, d: 8.6, h: 8.5, tier: 1, kind: 'nursery_pen', shadow: true },
    { x: -37.5, z: 0.0, w: 9.6, d: 11.2, h: 8.8, tier: 1, kind: 'nursery_pen' },
    { x: 37.5, z: 0.0, w: 9.6, d: 11.2, h: 8.8, tier: 1, kind: 'nursery_pen' },
    // Industrial Rotary Broiler Gantries & Ministry Bunkers
    { x: -34.0, z: -26.0, w: 13.0, d: 11.0, h: 16.5, tier: 2, kind: 'broiler_gantry', shadow: true, volatileKind: 'butter' },
    { x: 34.0, z: -26.0, w: 13.0, d: 11.0, h: 16.5, tier: 2, kind: 'broiler_gantry', shadow: true, volatileKind: 'butter' },
    { x: -34.0, z: 26.0, w: 12.4, d: 10.6, h: 15.5, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
    { x: 34.0, z: 26.0, w: 12.4, d: 10.6, h: 15.5, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
    { x: 0.0, z: -42.0, w: 14.5, d: 10.8, h: 24.5, tier: 3, kind: 'test_bunker', shadow: true },
    { x: -18.0, z: -42.0, w: 10.5, d: 9.5, h: 11.5, tier: 2, kind: 'container_stack' },
    { x: 18.0, z: -42.0, w: 10.5, d: 9.5, h: 11.5, tier: 2, kind: 'container_stack' },
    // 6 Perimeter Chutes & Broilers filling outer Citadel ring
    { x: -48.0, z: -14.0, w: 11.8, d: 10.2, h: 14.5, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
    { x: 48.0, z: -14.0, w: 11.8, d: 10.2, h: 14.5, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
    { x: -48.0, z: 18.0, w: 11.4, d: 10.2, h: 12.2, tier: 2, kind: 'container_stack' },
    { x: 48.0, z: 18.0, w: 11.4, d: 10.2, h: 12.2, tier: 2, kind: 'container_stack' },
    { x: -32.0, z: 46.0, w: 12.0, d: 10.0, h: 15.0, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
    { x: 32.0, z: 46.0, w: 12.0, d: 10.0, h: 15.0, tier: 2, kind: 'broiler_gantry', volatileKind: 'butter' },
  ],
};

/** @type {import('./arenas.js').ArenaSpec} */
export const ASH_RAILYARD_SPEC = {
  id: 'wasteland_ark_railyard',
  name: 'Ash-Wasteland Ark Rail Terminus',
  shortName: 'Ark Railyard',
  timeLabel: 'Scorched Evacuation Dusk',
  hookLabel: 'Subterranean Ark Shuttle Loaders + Railgun Bunkers + Staggered 1v2 Gauntlet',
  accentHex: 0x72f5c0,
  lighting: {
    sunColor: 0xffb07a,
    sunIntensity: 2.18,
    sunPos: [84, 88, 70],
    hemiSky: 0x6e6878,
    hemiGround: 0x262220,
    hemiIntensity: 1.04,
    fogRgb: [0.22, 0.16, 0.14],
    skyTopRgb: [0.08, 0.08, 0.1],
    coolRgb: [0.76, 0.82, 0.9],
    warmRgb: [1.14, 0.96, 0.8],
    stickerRgb: [0.94, 0.92, 0.86],
  },
  propCarHexes: [0x4f5562, 0x52dcff, 0xf2b632, 0xe2edf6],
  propTreeHex: 0x676d78,
  heliBodyKey: 'hullDark',
  buildings: [
    // Subterranean Seed-Stock Cryo-Train Loaders flanking the central twin rail spurs
    { x: -21.5, z: -18.0, w: 12.2, d: 10.6, h: 13.5, tier: 2, kind: 'ark_train_loader', shadow: true, volatileKind: 'frost' },
    { x: 21.5, z: -18.0, w: 12.2, d: 10.6, h: 13.5, tier: 2, kind: 'ark_train_loader', shadow: true, volatileKind: 'frost' },
    { x: -21.5, z: 16.0, w: 12.2, d: 10.6, h: 13.5, tier: 2, kind: 'ark_train_loader', shadow: true, volatileKind: 'frost' },
    { x: 21.5, z: 16.0, w: 12.2, d: 10.6, h: 13.5, tier: 2, kind: 'ark_train_loader', shadow: true, volatileKind: 'frost' },
    // Perimeter Ark Authority Railgun Bunkers & Power Substations
    { x: -40.0, z: -32.0, w: 12.6, d: 10.4, h: 12.2, tier: 2, kind: 'test_bunker', shadow: true },
    { x: 40.0, z: -32.0, w: 12.6, d: 10.4, h: 12.2, tier: 2, kind: 'test_bunker', shadow: true },
    { x: -40.0, z: 28.0, w: 12.6, d: 10.4, h: 12.2, tier: 2, kind: 'test_bunker' },
    { x: 40.0, z: 28.0, w: 12.6, d: 10.4, h: 12.2, tier: 2, kind: 'test_bunker' },
    { x: -24.5, z: -2.5, w: 8.6, d: 8.6, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 24.5, z: -2.5, w: 8.6, d: 8.6, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -16.0, z: -42.0, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast' },
    { x: 16.0, z: -42.0, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast' },
    { x: -24.0, z: 40.0, w: 10.4, d: 9.2, h: 9.5, tier: 1, kind: 'container_stack' },
    { x: 24.0, z: 40.0, w: 10.4, d: 9.2, h: 9.5, tier: 1, kind: 'container_stack' },
    // Towering 26u Rail-Signal Gantry Cranes & Outer Railyard Cryo Silos
    { x: -45.0, z: -16.0, w: 9.8, d: 9.8, h: 26.0, tier: 3, kind: 'gantry_crane', shadow: true },
    { x: 45.0, z: -16.0, w: 9.8, d: 9.8, h: 26.0, tier: 3, kind: 'gantry_crane', shadow: true },
    { x: -54.0, z: 14.0, w: 11.2, d: 10.2, h: 12.4, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: 54.0, z: 14.0, w: 11.2, d: 10.2, h: 12.4, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    // 6 Destructible Outer Railyard Bunkers & Wrecked Freight Loaders
    { x: -56.0, z: -42.0, w: 11.6, d: 10.2, h: 12.6, tier: 2, kind: 'ark_train_loader', volatileKind: 'frost' },
    { x: 56.0, z: -42.0, w: 11.6, d: 10.2, h: 12.6, tier: 2, kind: 'ark_train_loader', volatileKind: 'frost' },
    { x: -56.0, z: 38.0, w: 11.8, d: 10.2, h: 11.4, tier: 2, kind: 'container_stack' },
    { x: 56.0, z: 38.0, w: 11.8, d: 10.2, h: 11.4, tier: 2, kind: 'container_stack' },
    { x: -34.0, z: -50.0, w: 12.0, d: 10.0, h: 13.0, tier: 2, kind: 'test_bunker' },
    { x: 34.0, z: -50.0, w: 12.0, d: 10.0, h: 13.0, tier: 2, kind: 'test_bunker' },
  ],
};

/** @type {import('./arenas.js').ArenaSpec} */
export const GREEN_ARK_GATES_SPEC = {
  id: 'green_ark_blastgates',
  name: 'Project Green Ark Blast-Gates',
  shortName: 'Green Ark Gates',
  timeLabel: 'Hour Zero Mountain Lockdown',
  hookLabel: '180m Mountain Vault Doors + Proto-Frame Batteries + Geothermal Umbilicals',
  accentHex: 0x66ffb2,
  lighting: {
    sunColor: 0xe6f4ff,
    sunIntensity: 2.44,
    sunPos: [72, 134, 84],
    hemiSky: 0x9ec8e8,
    hemiGround: 0x2e3c48,
    hemiIntensity: 1.18,
    fogRgb: [0.18, 0.24, 0.3],
    skyTopRgb: [0.08, 0.13, 0.2],
    coolRgb: [0.76, 0.9, 1.06],
    warmRgb: [1.06, 1.04, 0.96],
    stickerRgb: [0.94, 1.0, 0.96],
  },
  propCarHexes: [0xf0f5fb, 0x52dcff, 0x4f5562, 0x3ce882],
  propTreeHex: 0x3ce882,
  heliBodyKey: 'whiteSteel',
  buildings: [
    // 4 Automated Prototype War-Frame Turret Emplacements guarding the snowy mountain causeway!
    { x: -18.5, z: 16.0, w: 9.4, d: 9.4, h: 12.2, tier: 2, kind: 'proto_warframe_turret', shadow: true, volatileKind: 'shock' },
    { x: 18.5, z: 16.0, w: 9.4, d: 9.4, h: 12.2, tier: 2, kind: 'proto_warframe_turret', shadow: true, volatileKind: 'shock' },
    { x: -28.5, z: -6.0, w: 9.4, d: 9.4, h: 12.2, tier: 2, kind: 'proto_warframe_turret', shadow: true, volatileKind: 'shock' },
    { x: 28.5, z: -6.0, w: 9.4, d: 9.4, h: 12.2, tier: 2, kind: 'proto_warframe_turret', shadow: true, volatileKind: 'shock' },
    // 2 Towering Geothermal Ark Power Umbilicals feeding Tethered Taro Hydra (`(±21.5, -24.0)`)
    { x: -21.5, z: -24.0, w: 11.2, d: 11.2, h: 21.5, tier: 3, kind: 'ark_umbilical_pylon', shadow: true, volatileKind: 'shock' },
    { x: 21.5, z: -24.0, w: 11.2, d: 11.2, h: 21.5, tier: 3, kind: 'ark_umbilical_pylon', shadow: true, volatileKind: 'shock' },
    // Flanking Ark Cryo-Staging Vaults & Nursery Transfer Holding Bays
    { x: -38.0, z: -28.0, w: 12.4, d: 10.6, h: 12.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: 38.0, z: -28.0, w: 12.4, d: 10.6, h: 12.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: -34.0, z: 30.0, w: 11.0, d: 9.6, h: 9.8, tier: 1, kind: 'nursery_pen' },
    { x: 34.0, z: 30.0, w: 11.0, d: 9.6, h: 9.8, tier: 1, kind: 'nursery_pen' },
    { x: -16.5, z: -42.0, w: 11.5, d: 9.5, h: 11.5, tier: 2, kind: 'test_bunker', shadow: true },
    { x: 16.5, z: -42.0, w: 11.5, d: 9.5, h: 11.5, tier: 2, kind: 'test_bunker', shadow: true },
    { x: -26.0, z: 44.0, w: 10.8, d: 9.2, h: 10.8, tier: 2, kind: 'test_bunker' },
    { x: 26.0, z: 44.0, w: 10.8, d: 9.2, h: 10.8, tier: 2, kind: 'test_bunker' },
    // 6 Destructible Outer Ridge Outposts & Staging Bunkers
    { x: -46.0, z: 12.0, w: 11.6, d: 10.2, h: 11.8, tier: 2, kind: 'container_stack' },
    { x: 48.0, z: 10.0, w: 11.6, d: 10.2, h: 11.8, tier: 2, kind: 'container_stack' },
    { x: -50.0, z: -16.0, w: 12.0, d: 10.4, h: 13.2, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: 52.0, z: -14.0, w: 12.0, d: 10.4, h: 13.2, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: -46.0, z: 42.0, w: 11.2, d: 9.6, h: 11.4, tier: 2, kind: 'test_bunker' },
    { x: 46.0, z: 42.0, w: 11.2, d: 9.6, h: 11.4, tier: 2, kind: 'test_bunker' },
  ],
};

/**
 * Build custom 3D ground & monumental horizon architecture for Courses 5, 6 & 7.
 * @param {KB.ArenaId} arenaId
 * @param {import('three').Group} root
 * @param {Array<{x:number, z:number, hw:number, hd:number}>} [staticColliders]
 */
export function buildCampaignTerrainB(arenaId, root, staticColliders) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (arenaId === 'capital_processing_citadel') {
    b.box('ironBlack', 540, 2.0, 540, 0, -1.0, 0);
    b.box('concreteDark', 132, 0.2, 132, 0, 0.04, 0);
    b.torus('craneRed', 28.0, 0.38, 0, 0.12, 0, Math.PI * 0.5, 0, 0, 32);
    // Central Recessed Class-10 Boiling Molten-Ember Flensing Pit Grate + Chute Rails from Nursery Pens!
    b.cyl('ironBlack', 16.5, 16.8, 0.14, 24, 0, 0.06, 0);
    b.flex(7.0);
    b.cyl('oceanDeep', 15.8, 15.8, 0.1, 24, 0, 0.13, 0);
    b.flex(0);
    b.gtorus('lanternRed', 1.75, 16.6, 0.28, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 24);
    for (let g = -12; g <= 12; g += 4) {
      b.box('steel', 26.0, 0.12, 0.55, 0, 0.22, g);
      b.box('steel', 0.55, 0.12, 26.0, g, 0.22, 0);
    }
    for (const [px, pz] of [[-12.5, 34], [12.5, 34], [-37.5, 0], [37.5, 0]]) {
      const len = Math.hypot(px, pz) - 14.0;
      const yaw = Math.atan2(px, pz);
      b.box('rustRed', 2.4, 0.12, len, px * 0.55, 0.11, pz * 0.55, 0, yaw, 0);
      b.box('craneYellow', 0.35, 0.15, len, px * 0.55, 0.12, pz * 0.55, 0, yaw, 0);
    }
    // Overhead Biomass Conveyor Gantries spanning Nursery Pens -> Processing Pit (+0 DC)
    for (const cx of [-22, 22]) {
      b.box('steel', 2.0, 0.7, 38.0, cx, 13.8, 0);
      b.box('rustRed', 1.4, 0.4, 38.0, cx, 14.3, 0);
    }
    b.gbox('lanternGold', 1.6, 86.0, 0.1, 1.2, 0, 0.08, 0);
    b.gbox('lanternGold', 1.6, 1.2, 0.1, 86.0, 0, 0.08, 0);
    // Monumental Circular Slaughterhouse Pit Ramparts, Overhead Catwalks, Roaring Foundry Chimneys & Lockdown Strobes!
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rx = Math.cos(a) * 92;
      const rz = Math.sin(a) * 92;
      b.box('hullDark', 28, 30, 10, rx, 15, rz, 0, -a + Math.PI * 0.5, 0);
      if (i % 2 === 0) {
        b.cyl('rustRed', 2.8, 4.0, 48, 8, Math.cos(a) * 102, 24, Math.sin(a) * 102);
        b.flex(6.0);
        b.gbox('lanternRed', 1.95, 14, 2.2, 1.2, Math.cos(a) * 86, 18, Math.sin(a) * 86, 0, -a + Math.PI * 0.5, 0);
        b.gball('neonAmber', 2.15, 2.6, 0, Math.cos(a) * 102, 48.8, Math.sin(a) * 102);
        b.flex(0);
      } else {
        b.flex(5.0);
        b.gball('lanternRed', 2.1, 1.05, 0, Math.cos(a) * 87, 30.8, Math.sin(a) * 87);
        b.flex(0);
      }
      if (i % 4 === 1) {
        b.box('steel', 34.0, 1.2, 3.6, Math.cos(a) * 76, 26.0, Math.sin(a) * 76, 0, -a + Math.PI * 0.5, 0);
      }
    }
  } else if (arenaId === 'wasteland_ark_railyard') {
    b.box('concreteDark', 560, 2.0, 560, 0, -1.0, 0);
    b.box('dockDeck', 28.0, 0.18, 175.0, 0, 0.05, 0);
    for (const rx of [-7.5, -4.5, 4.5, 7.5]) {
      b.box('steel', 0.48, 0.14, 175.0, rx, 0.16, 0);
    }
    // Repeating Railroad Crossties along the Central Ark Kill-Track + Twin Overhead Rail-Crossing Signal Gantries!
    for (let tz = -56; tz <= 68; tz += 3.5) {
      b.box('ironBlack', 17.5, 0.09, 0.9, 0, 0.12, tz);
    }
    for (const sz of [-26, 26]) {
      b.box('steel', 1.4, 18.5, 1.4, -12.5, 9.25, sz);
      b.box('steel', 1.4, 18.5, 1.4, 12.5, 9.25, sz);
      staticColliders?.push({ x: -12.5, z: sz, hw: 1.1, hd: 1.1 }, { x: 12.5, z: sz, hw: 1.1, hd: 1.1 });
      b.box('hullDark', 26.8, 1.4, 1.8, 0, 18.2, sz);
      b.box('craneYellow', 26.4, 0.35, 1.9, 0, 17.4, sz);
      b.flex(5.0);
      b.gball('lanternRed', 2.05, 0.78, 0, -4.5, 18.2, sz + 1.0);
      b.gball('neonAmber', 2.05, 0.78, 0, 4.5, 18.2, sz + 1.0);
      b.flex(0);
    }
    // Flickering Crimson/Amber Rail Warning Flares lining the Central Kill-Track (`X = +-10.8`)
    for (const fz of [-42, -14, 14, 42]) {
      for (const fx of [-10.8, 10.8]) {
        b.cyl('ironBlack', 0.32, 0.42, 0.85, 6, fx, 0.44, fz);
        b.flex(6.0);
        b.gball(fz % 28 === 0 ? 'neonAmber' : 'lanternRed', 2.05, 0.62, 0, fx, 1.18, fz);
        b.flex(0);
      }
    }
    // Ash-Drift Mounds, Wrecked Freight Cars with Flickering Fireboxes & Collapsed Tilted Highway Overpass Stubs
    for (const [ax, az, rot] of [[-62, -6, 0.35], [62, -6, -0.35], [-42, 56, 0.22], [42, 56, -0.22]]) {
      b.tbox('concreteDark', 16, 3.2, 12, 0.4, 0.5, ax, 1.4, az);
      b.rbox('rustRed', 5.4, 3.6, 11.2, ax, 2.2, az, 0.2, 0, rot, 0.18);
      staticColliders?.push({ x: ax, z: az, hw: 6.2, hd: 5.6 });
      if (Math.abs(az) < 20) {
        b.flex(6.0);
        b.gbox('lanternRed', 1.95, 2.2, 1.4, 3.4, ax, 3.6, az, 0, rot, 0);
        b.gball('neonAmber', 2.1, 1.15, 0, ax, 4.5, az);
        b.flex(0);
      }
    }
    for (const [ox, oz, tilt] of [[-64, -28, -0.22], [64, 26, 0.22]]) {
      b.box('concreteDark', 3.4, 15.0, 3.8, ox + Math.sign(ox) * 9, 7.5, oz);
      staticColliders?.push({ x: ox + Math.sign(ox) * 9, z: oz, hw: 2.0, hd: 2.2 });
      b.box('dockDeck', 26.0, 2.2, 11.0, ox, 12.2, oz, 0, 0, tilt);
      b.box('dockEdge', 26.0, 1.1, 1.0, ox, 13.4, oz - 5.0, 0, 0, tilt);
      b.box('dockEdge', 26.0, 1.1, 1.0, ox, 13.4, oz + 5.0, 0, 0, tilt);
      for (let rb = -3; rb <= 3; rb += 2) {
        b.box('rustRed', 4.8, 0.24, 0.24, ox - Math.sign(ox) * 13.2, 9.4, oz + rb, 0, 0, tilt * 1.4);
      }
    }
    // Subterranean Ark Mountain Tunnel Portal at `Z = -68` + Warning Strobe Towers & Blasted Ridge Skyline!
    b.box('hullDark', 44.0, 26.0, 14.0, 0, 13.0, -68.0);
    b.box('ironBlack', 24.0, 17.0, 15.0, 0, 8.5, -67.5);
    b.gbox('domeGlow', 1.7, 26.0, 0.8, 1.2, 0, 18.0, -60.5);
    for (const tx of [-20, 20]) {
      b.cyl('steel', 0.45, 0.65, 5.2, 6, tx, 24.8, -64.0);
      b.flex(5.0);
      b.gball('lanternRed', 2.2, 1.15, 0, tx, 27.6, -64.0);
      b.flex(0);
    }
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const mx = i * 38;
      const mh = 34 + (Math.abs(i * 17) % 3) * 14;
      b.tbox('concreteDark', 48, mh, 34, 0.42, 0.45, mx, mh * 0.5 - 1, -92 - (Math.abs(i) % 2) * 14);
    }
    for (const gx of [-68, 68]) {
      b.box('steel', 3.2, 32, 3.2, gx, 16, -24);
      b.box('steel', 3.2, 32, 3.2, gx, 16, 24);
      staticColliders?.push({ x: gx, z: -24, hw: 2.0, hd: 2.0 }, { x: gx, z: 24, hw: 2.0, hd: 2.0 });
      b.box('hullDark', 4.4, 2.8, 54, gx, 31, 0);
      b.gball('neonAmber', 1.8, 1.0, 0, gx, 33, -24);
    }
    staticColliders?.push({ x: 0, z: -68.0, hw: 23.0, hd: 8.5 });
  } else if (arenaId === 'green_ark_blastgates') {
    // Cool Glacial-Slate Snowfield + Crisp White Wind-Carved Snowdrifts + Monumental 180m PROJECT GREEN ARK Vault Blast-Doors!
    b.box('snowSlate', 560, 2.0, 560, 0, -1.0, 0);
    b.box('dockConcrete', 52.0, 0.24, 156.0, 0, 0.06, -4.0);
    // Illuminated Snow-Causeway Approach Chevrons, Warm Amber Floodlight Posts & Geothermal Conduit Channels!
    for (let cz = -52; cz <= 44; cz += 12) {
      b.box('craneYellow', 3.4, 0.09, 0.9, -23.5, 0.18, cz);
      b.box('craneYellow', 3.4, 0.09, 0.9, 23.5, 0.18, cz);
      b.gbox('cryoCyan', 1.4, 7.5, 0.07, 0.55, 0, 0.18, cz);
      if (cz === -40 || cz === -16 || cz === 8 || cz === 20) {
        for (const fx of [-27.5, 27.5]) {
          b.cyl('steel', 0.28, 0.42, 7.2, 6, fx, 3.6, cz);
          b.gball('neonAmber', 1.95, 0.65, 0, fx, 7.5, cz);
        }
      }
    }
    for (const ux of [-21.5, 21.5]) {
      b.box('concreteDark', 2.4, 0.16, 48.0, ux, 0.11, -44.0);
      b.gbox('cryoCyan', 1.75, 0.95, 0.18, 46.0, ux, 0.2, -44.0);
      // Class-10 Flowing Geothermal Meltwater Channels flanking the Ark Umbilical Conduits!
      b.box('riverAqua', 2.6, 0.1, 56.0, ux + Math.sign(ux) * 3.4, 0.08, -32.0);
    }
    // Flanking East/West Snow-Capped Glacial Cliff Buttresses with Recessed Ark Telemetry Slits (`X = ±96`)
    for (const sx of [-1, 1]) {
      for (const cz of [-46, -8, 32]) {
        const ch = 46 + (Math.abs(cz) % 3) * 12;
        b.tbox('dockDeck', 34, ch, 44, 0.34, 0.42, sx * 96, ch * 0.5 - 1, cz);
        b.tbox('cryoWhite', 16, ch * 0.34, 24, 0.24, 0.32, sx * 96, ch * 0.86, cz);
        if (cz === -8) {
          b.gbox('cryoCyan', 1.8, 1.2, 2.4, 16.0, sx * 80, 14.0, cz);
        }
      }
    }
    // Crisp White Snowdrifts & Outer Basalt Outcrops (+0 DC)
    for (const [bx, bz, bw] of [[-68, 12, 13], [68, 10, 14], [-68, -16, 15], [68, -14, 13], [-64, 42, 12], [64, 42, 12]]) {
      b.tbox('cryoWhite', bw * 1.6, 0.9, bw * 1.2, 0.5, 0.5, bx + 4, 0.35, bz + 3);
      b.tbox('dockDeck', bw, 4.4, bw * 0.8, 0.35, 0.45, bx, 1.9, bz);
      b.tbox('cryoWhite', bw * 0.72, 1.5, bw * 0.56, 0.3, 0.4, bx, 4.2, bz);
      staticColliders?.push({ x: bx, z: bz, hw: bw * 0.45, hd: bw * 0.38 });
    }
    for (const [vx, vz, vyaw] of [[-12.5, 42.0, 0.35], [14.0, 48.0, -0.45], [-9.0, 56.0, 0.15]]) {
      b.at(vx, 0, vz, vyaw);
      b.rbox('hullDark', 3.4, 1.8, 7.2, 0, 0.9, 0, 0.25);
      b.box('cryoWhite', 3.0, 0.45, 6.2, 0, 1.9, 0);
      b.gball('neonAmber', 1.85, 0.35, 0, 0, 1.3, -3.5);
      staticColliders?.push({ x: vx, z: vz, hw: 2.2, hd: 3.6 });
    }
    b.at(0, 0, 0, 0);
    // Towering Granite Mountain Face & Colossal Ribbed Double Vault Blast-Doors with Hazard Chevrons!
    b.box('dockDeck', 196.0, 58.0, 24.0, 0, 28.0, -74.0);
    for (const side of [-1, 1]) {
      const dx = side * 12.0;
      b.box('hullDark', 23.2, 42.0, 6.2, dx, 21.0, -63.0);
      for (const ry of [8, 18, 28, 37]) {
        b.box('steel', 22.8, 1.6, 7.2, dx, ry, -63.0);
      }
      b.box('craneYellow', 22.4, 1.2, 7.4, dx, 3.2, -62.9);
      b.box('concreteDark', 4.6, 44.0, 8.8, side * 24.5, 22.0, -63.0);
      b.flex(5.0);
      b.gball('neonAmber', 2.15, 1.15, 0, side * 24.5, 45.0, -62.0);
      b.flex(0);
    }
    b.flex(6.0);
    b.gbox('domeGlow', 1.95, 1.6, 41.0, 7.0, 0, 21.0, -62.7);
    b.flex(0);
    // Unmistakable Framed Emerald Exterior Nursery Transfer Archway (`(38, -61)`) + Strobing Runway Guide Lights!
    b.box('whiteSteel', 20.5, 18.0, 6.0, 38.0, 9.0, -61.8);
    b.box('ironBlack', 12.0, 12.0, 6.6, 38.0, 6.0, -61.6);
    b.gbox('sapGreen', 1.95, 10.4, 10.6, 0.8, 38.0, 5.8, -58.5);
    b.gbox('domeGlow', 1.95, 16.0, 1.2, 6.8, 38.0, 15.8, -61.4);
    b.box('craneYellow', 19.6, 0.25, 10.0, 38.0, 0.14, -55.0);
    b.flex(5.0);
    for (const rz of [-52.5, -45.5, -38.5]) {
      b.gbox('sapGreen', 1.95, 12.0, 0.16, 0.85, 38.0, 0.22, rz);
    }
    b.flex(0);
    for (let i = -3; i <= 3; i++) {
      const px = i * 44;
      const ph = 64 + (Math.abs(i * 13) % 3) * 22;
      b.tbox('dockDeck', 62, ph, 42, 0.22, 0.3, px, ph * 0.5 + 8, -104 - (Math.abs(i) % 2) * 18);
      b.tbox('cryoWhite', 26, ph * 0.38, 22, 0.14, 0.22, px, ph * 0.88 + 8, -104 - (Math.abs(i) % 2) * 18);
    }
    for (const bx of [-58, -32, 32, 58]) {
      b.tbox('concreteDark', 12, 54, 18, 0.55, 0.45, bx, 27, -68);
      b.gball('cryoCyan', 1.85, 1.2, 0, bx, 55, -68);
    }
    staticColliders?.push({ x: 0, z: -68.0, hw: 98.0, hd: 8.0 });
    staticColliders?.push({ x: 38.0, z: -62.5, hw: 9.5, hd: 4.0 });
  }

  const grp = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(grp);
}

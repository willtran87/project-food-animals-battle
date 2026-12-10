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
    b.gbox('lanternGold', 1.85, w * 0.72, h * 0.18, d * 0.88, 0, h * 0.42, 0);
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
  } else if (kind === 'ark_train_loader') {
    b.box('concreteDark', w, 1.4, d, 0, 0.7, 0);
    b.rbox('hullDark', w * 0.92, h * 0.68, d * 0.78, 0, 1.4 + h * 0.34, 0, 0.18);
    b.gbox('domeGlow', 1.65, w * 0.78, 0.45, d * 0.84, 0, h * 0.56, 0);
    b.box('craneYellow', w * 0.94, 0.3, d * 0.82, 0, 1.4 + h * 0.7, 0);
  } else if (kind === 'proto_warframe_turret') {
    // Early Automated Project Green Ark Sentry Chassis on Armored Plinth (foreshadowing Harvest Protocol!)
    b.cyl('dockConcrete', w * 0.46, w * 0.52, 2.4, 8, 0, 1.2, 0);
    b.box('hullDark', w * 0.42, h * 0.36, d * 0.42, -w * 0.18, 2.4 + h * 0.18, 0);
    b.box('hullDark', w * 0.42, h * 0.36, d * 0.42, w * 0.18, 2.4 + h * 0.18, 0);
    b.rbox('whiteSteel', w * 0.68, h * 0.38, d * 0.62, 0, 2.4 + h * 0.52, 0, 0.22);
    b.box('steel', w * 0.18, 0.85, d * 0.72, -w * 0.38, 2.4 + h * 0.54, d * 0.25);
    b.box('steel', w * 0.18, 0.85, d * 0.72, w * 0.38, 2.4 + h * 0.54, d * 0.25);
    b.gbox('domeGlow', 1.9, w * 0.42, 0.55, d * 0.66, 0, 2.4 + h * 0.56, 0);
  } else if (kind === 'ark_umbilical_pylon') {
    // Towering Geothermal Ark Trunk Conduit feeding Taro Hydra
    b.cyl('concreteDark', w * 0.48, w * 0.54, 2.6, 10, 0, 1.3, 0);
    b.cyl('steel', w * 0.3, w * 0.36, h * 0.82, 10, 0, 2.6 + h * 0.41, 0);
    for (let r = 0; r < 3; r++) {
      const ry = 4.2 + r * (h * 0.26);
      b.gtorus('cryoCyan', 1.85, w * 0.38, 0.24, 0, ry, 0, Math.PI * 0.5, 0, 0, 12);
    }
    b.gball('lanternGold', 2.0, w * 0.24, 0, 0, 2.6 + h * 0.88, 0);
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
    { x: 0.0, z: -42.0, w: 14.5, d: 10.8, h: 13.0, tier: 2, kind: 'test_bunker', shadow: true },
    { x: -18.0, z: -42.0, w: 10.5, d: 9.5, h: 11.5, tier: 2, kind: 'container_stack' },
    { x: 18.0, z: -42.0, w: 10.5, d: 9.5, h: 11.5, tier: 2, kind: 'container_stack' },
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
    fogRgb: [0.18, 0.17, 0.18],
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
    { x: -36.0, z: 0.0, w: 8.6, d: 8.6, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 36.0, z: 0.0, w: 8.6, d: 8.6, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -16.0, z: -42.0, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast' },
    { x: 16.0, z: -42.0, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast' },
    { x: -24.0, z: 40.0, w: 10.4, d: 9.2, h: 9.5, tier: 1, kind: 'container_stack' },
    { x: 24.0, z: 40.0, w: 10.4, d: 9.2, h: 9.5, tier: 1, kind: 'container_stack' },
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
  ],
};

/**
 * Build custom 3D ground & monumental horizon architecture for Courses 5, 6 & 7.
 * @param {KB.ArenaId} arenaId
 * @param {import('three').Group} root
 */
export function buildCampaignTerrainB(arenaId, root) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (arenaId === 'capital_processing_citadel') {
    b.box('ironBlack', 540, 2.0, 540, 0, -1.0, 0);
    b.box('concreteDark', 132, 0.2, 132, 0, 0.04, 0);
    b.torus('craneRed', 28.0, 0.38, 0, 0.12, 0, Math.PI * 0.5, 0, 0, 32);
    b.gbox('lanternGold', 1.6, 86.0, 0.1, 1.2, 0, 0.08, 0);
    b.gbox('lanternGold', 1.6, 1.2, 0.1, 86.0, 0, 0.08, 0);
  } else if (arenaId === 'wasteland_ark_railyard') {
    b.box('concreteDark', 560, 2.0, 560, 0, -1.0, 0);
    b.box('dockDeck', 28.0, 0.18, 175.0, 0, 0.05, 0);
    for (const rx of [-7.5, -4.5, 4.5, 7.5]) {
      b.box('steel', 0.48, 0.14, 175.0, rx, 0.16, 0);
    }
    // Subterranean Ark Mountain Tunnel Portal at `Z = -68`
    b.box('hullDark', 44.0, 26.0, 14.0, 0, 13.0, -68.0);
    b.box('ironBlack', 24.0, 17.0, 15.0, 0, 8.5, -67.5);
    b.gbox('domeGlow', 1.7, 26.0, 0.8, 1.2, 0, 18.0, -60.5);
  } else if (arenaId === 'green_ark_blastgates') {
    // Snow-Dusted Granite Mountain Causeway + Monumental 180m PROJECT GREEN ARK Vault Blast-Doors (`Z = -66`)!
    b.box('cryoWhite', 560, 2.0, 560, 0, -1.0, 0);
    b.box('dockConcrete', 52.0, 0.24, 156.0, 0, 0.06, -4.0);
    for (const ux of [-21.5, 21.5]) {
      b.gbox('cryoCyan', 1.65, 0.85, 0.16, 46.0, ux, 0.14, -44.0);
    }
    // Towering Granite Mountain Face & Colossal Double Vault Blast-Doors + Exterior Nursery Transfer Hatch!
    b.box('dockDeck', 196.0, 58.0, 24.0, 0, 28.0, -74.0);
    b.box('hullDark', 46.0, 42.0, 6.0, -12.0, 21.0, -63.0);
    b.box('hullDark', 46.0, 42.0, 6.0, 12.0, 21.0, -63.0);
    b.gbox('domeGlow', 1.85, 1.4, 40.0, 6.6, 0, 21.0, -62.8);
    // Auxiliary Exterior Nursery Transfer Bay (`(38, -61)`)
    b.box('whiteSteel', 18.0, 16.0, 5.5, 38.0, 8.0, -61.5);
    b.gbox('sapGreen', 1.8, 13.0, 0.9, 6.0, 38.0, 14.5, -61.4);
  }

  const grp = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(grp);
}

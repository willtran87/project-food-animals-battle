// @ts-check
/**
 * Distinct Multi-Arena Topologies, Time-of-Day Themes & Bespoke Setpiece Orchestration (`src/world/arenas.js`).
 * Every level features its own spatial geometry, 3D hero centerpiece, bespoke props, and unique physical interactions:
 *  1. `downtown_bayfront` — Skyscraper grid + Live Moving Derailable 3-Car Monorail + Twin 16u Golden Obelisk Capacitors.
 *  2. `harbor_pier`       — Asymmetric Ocean Cargo Pier + Two 86m Docked Freighters + 28u Rotating Hammerhead Crane
 *                           with Live Swinging 40-Ton Wrecking-Container Pendulum + Quayside Ocean Splashdowns!
 *  3. `eden_domes`        — Radial Botanical Sanctuary + Circular Turquoise Moat + 27u Twisted Prime-Harvest World-Tree
 *                           dropping healing/Boil Golden Nectar Orbs + 4 Hinged Carnivorous Snap-Trap Flora Pods!
 *  4. `lantern_market`    — Sunken Jade Lagoon + Torii Bridges & Sampans + 17.5u Bubbling Emperor's Dragon-Furnace Wok
 *                           firing 4-way Dragon Flame Jets + 6 Ignitable Homing Firework Rocket Racks!
 */
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { ARENA_BUILDING_LAYOUT } from './city-arch.js';
import { ARENA_PAL } from './arena-arch.js';
import { ArenaSetpieceManager } from './arena-setpieces.js';
import { ATOLL_ARENA_SPEC } from './proving-ground.js';
import { COASTAL_PORT_SPEC, HATCHERY_SPEC, STRAIT_BRIDGE_SPEC } from './campaign-arenas-a.js';
import { ASH_RAILYARD_SPEC, GREEN_ARK_GATES_SPEC, SLAUGHTERHOUSE_SPEC } from './campaign-arenas-b.js';

/** @type {KB.ArenaId[]} */
export const ARENA_ORDER = ['downtown_bayfront', 'harbor_pier', 'eden_domes', 'lantern_market'];

/**
 * @typedef {{
 *   id: KB.ArenaId,
 *   name: string,
 *   shortName: string,
 *   timeLabel: string,
 *   hookLabel: string,
 *   accentHex: number,
 *   lighting: {
 *     sunColor: number, sunIntensity: number, sunPos: [number, number, number],
 *     hemiSky: number, hemiGround: number, hemiIntensity: number,
 *     fogRgb: [number, number, number], skyTopRgb: [number, number, number],
 *     coolRgb: [number, number, number], warmRgb: [number, number, number],
 *     stickerRgb: [number, number, number]
 *   },
 *   propCarHexes: number[],
 *   propTreeHex: number,
 *   heliBodyKey: string,
 *   buildings: Array<{x:number, z:number, w:number, d:number, h:number, tier:1|2|3, kind:string, shadow?:boolean, volatileKind?: KB.HazardKind | 'shock'}>
 * }} ArenaSpec
 */

const DOWNTOWN_BUILDINGS = [
  ...ARENA_BUILDING_LAYOUT,
  // Destructible Central Sky-Rail Span (`Z = -19.8`) + Lived-In Corner Neon Diners + Volatile Power Substations!
  { x: 0, z: -19.8, w: 34.0, d: 3.0, h: 13.0, tier: /** @type {const} */ (2), kind: 'skyrail_span' },
  { x: 38.5, z: -13.2, w: 7.4, d: 9.6, h: 7.4, tier: /** @type {const} */ (1), kind: 'neon_diner' },
  { x: -38.5, z: 13.2, w: 7.4, d: 9.6, h: 7.4, tier: /** @type {const} */ (1), kind: 'neon_diner' },
  { x: 46.5, z: -46.5, w: 8.6, d: 8.6, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: -46.5, z: -46.5, w: 8.6, d: 8.6, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: 46.5, z: 46.5, w: 8.6, d: 8.6, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: -46.5, z: 46.5, w: 8.6, d: 8.6, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
];

/**
 * ASYMMETRIC HARBOR PIER LAYOUT:
 *  - Central `r < 20u` open around the 28u Hammerhead Crane & Swinging Wrecking-Container Pendulum!
 *  - Eastern (`X > 34`) & Northern (`Z < -39`) basins left WIDE OPEN WATER showcasing the 2 docked 86m Cargo Freighters!
 *  - Quayside Gantry Cranes line `X = +26.5` overhanging the water; western cargo yards hold staggered container stacks & Cryo-Warehouses!
 * @type {ArenaSpec['buildings']}
 */
const HARBOR_BUILDINGS = [
  // Quayside Ship-to-Shore Gantry Cranes right on the deep-water berths (`X = +18.2`) overlooking the moored freighter & tanker!
  { x: 17.5, z: -19.5, w: 10.6, d: 10.8, h: 25.5, tier: 3, kind: 'gantry_crane', shadow: true },
  { x: 17.5, z: 21.0, w: 10.6, d: 10.8, h: 25.5, tier: 3, kind: 'gantry_crane', shadow: true },
  { x: 14.5, z: 54.0, w: 10.6, d: 10.8, h: 24.5, tier: 3, kind: 'gantry_crane', shadow: true },
  // Dockside Cryo-Storage Terminals (`volatileKind: 'frost'`)
  { x: -21.0, z: -18.5, w: 12.6, d: 10.8, h: 12.6, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: -21.5, z: 21.5, w: 12.8, d: 11.0, h: 12.6, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: 13.5, z: 36.5, w: 11.5, d: 10.8, h: 12.2, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: -18.5, z: 52.0, w: 14.0, d: 11.5, h: 12.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  // Asymmetric Cargo Container Yards (`X < 0`, North Quay Finger & Southern Pier)
  { x: 12.5, z: -34.5, w: 10.0, d: 9.6, h: 9.5, tier: 1, kind: 'container_stack' },
  { x: -36.5, z: -18.5, w: 11.6, d: 10.4, h: 12.8, tier: 2, kind: 'container_stack', shadow: true },
  { x: -34.0, z: -9.8, w: 10.2, d: 9.2, h: 9.2, tier: 1, kind: 'container_stack' },
  { x: -21.0, z: -8.2, w: 9.2, d: 8.8, h: 8.6, tier: 1, kind: 'container_stack' },
  { x: -37.0, z: 14.5, w: 11.4, d: 10.2, h: 13.0, tier: 2, kind: 'container_stack', shadow: true },
  { x: -35.5, z: 31.0, w: 11.8, d: 10.6, h: 11.5, tier: 2, kind: 'container_stack' },
  { x: -16.5, z: 36.5, w: 10.4, d: 9.6, h: 9.4, tier: 1, kind: 'container_stack' },
  { x: -3.5, z: 56.5, w: 12.5, d: 11.0, h: 12.4, tier: 2, kind: 'container_stack' },
  { x: -56.0, z: -16.0, w: 12.5, d: 18.0, h: 24.0, tier: 3, kind: 'gantry_crane' },
  { x: -56.0, z: 24.0, w: 14.0, d: 18.0, h: 13.0, tier: 2, kind: 'container_stack' },
  { x: -38.0, z: 54.0, w: 14.0, d: 12.0, h: 12.5, tier: 2, kind: 'container_stack' },
  { x: -11.5, z: -53.0, w: 9.6, d: 10.8, h: 10.2, tier: 1, kind: 'container_stack' },
  { x: 11.5, z: -53.0, w: 9.6, d: 10.8, h: 10.2, tier: 1, kind: 'container_stack' },
  // Destructible NW Breakwater Lighthouse + Lived-In Port Customs & Cargo Transit Sheds!
  { x: -28.5, z: -34.5, w: 8.2, d: 8.2, h: 19.5, tier: 2, kind: 'harbor_lighthouse' },
  { x: -9.5, z: 22.5, w: 9.2, d: 8.2, h: 7.8, tier: 1, kind: 'transit_shed' },
  { x: 11.2, z: 21.5, w: 9.0, d: 8.0, h: 7.8, tier: 1, kind: 'transit_shed' },
  { x: -46.5, z: 41.0, w: 11.5, d: 9.6, h: 8.6, tier: 1, kind: 'transit_shed' },
  { x: 56.5, z: 9.5, w: 9.6, d: 7.6, h: 8.0, tier: 1, kind: 'transit_shed' },
];

/**
 * RADIAL CONCENTRIC BOTANICAL RING LAYOUT (NO SQUARE GRID!):
 *  - Structures sit along circular polar rings (`r = 28.5u` and `r = 50.5u`) around the central 27u World-Tree & Moat River!
 * @type {ArenaSpec['buildings']}
 */
const EDEN_BUILDINGS = (() => {
  /** @type {ArenaSpec['buildings']} */
  const list = [];
  const innerAnglesDeg = [32, 58, 122, 148, 212, 238, 302, 328];
  for (let i = 0; i < innerAnglesDeg.length; i++) {
    const a = (innerAnglesDeg[i] * Math.PI) / 180;
    const r = i % 2 === 0 ? 28.5 : 30.5;
    const isSilo = i % 2 === 1;
    list.push({
      x: +(Math.cos(a) * r).toFixed(1),
      z: +(Math.sin(a) * r).toFixed(1),
      w: isSilo ? 9.4 : 12.2,
      d: isSilo ? 9.4 : 12.2,
      h: isSilo ? 11.4 : 16.2,
      tier: isSilo ? 1 : 2,
      kind: isSilo ? 'nutrient_silo' : 'geodesic_dome',
      shadow: true,
      volatileKind: isSilo ? 'mint_acid' : undefined,
    });
  }
  const outerAnglesDeg = [20, 45, 70, 110, 135, 160, 200, 225, 250, 290, 315, 340];
  for (let i = 0; i < outerAnglesDeg.length; i++) {
    const a = (outerAnglesDeg[i] * Math.PI) / 180;
    const r = 51.5;
    const isLab = i % 3 === 1;
    const isSilo = i % 3 === 2;
    list.push({
      x: +(Math.cos(a) * r).toFixed(1),
      z: +(Math.sin(a) * r).toFixed(1),
      w: isLab ? 12.4 : isSilo ? 9.8 : 13.6,
      d: isLab ? 12.4 : isSilo ? 9.8 : 13.6,
      h: isLab ? 22.5 : isSilo ? 11.8 : 17.4,
      tier: isLab ? 3 : isSilo ? 1 : 2,
      kind: isLab ? 'agri_lab' : isSilo ? 'nutrient_silo' : 'geodesic_dome',
      shadow: isLab,
      volatileKind: isSilo ? 'mint_acid' : undefined,
    });
  }
  // Mid-Terrace Lived-In Glass Seedling Greenhouses (`r = 40.5u`) + 8 Destructible Perimeter Conservatory Vault Ribs (`r = 68u`)!
  for (const deg of [24, 66, 114, 156, 204, 246, 294, 336]) {
    const a = (deg * Math.PI) / 180;
    list.push({
      x: +(Math.cos(a) * 40.5).toFixed(1),
      z: +(Math.sin(a) * 40.5).toFixed(1),
      w: 8.6,
      d: 8.6,
      h: 8.4,
      tier: 1,
      kind: 'seed_greenhouse',
    });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
    list.push({
      x: +(Math.cos(a) * 68.0).toFixed(1),
      z: +(Math.sin(a) * 68.0).toFixed(1),
      w: 7.8,
      d: 7.8,
      h: 26.0,
      tier: 2,
      kind: 'conservatory_rib',
    });
  }
  return list;
})();

/**
 * SUNKEN JADE LAGOON & CORNER PAVILION ISLAND LAYOUT:
 *  - Leaves open jade water channels visible across all 4 quadrants around the central 17.5u Dragon-Furnace Iron Wok!
 *  - Places 4 towering Crimson Bell Pagodas + Steaming Boiler Pavilions on the 4 wooden lagoon islands `(±23.5, ±23.5)`
 *    and outer canal embankments!
 * @type {ArenaSpec['buildings']}
 */
const LANTERN_BUILDINGS = [
  // 4 Corner Lagoon Pavilion Islands `(±28.5, ±28.5)` — pushed out slightly so wide reflective Jade Lagoon water surrounds the central Wok!
  { x: 29.5, z: -29.5, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: 21.5, z: -21.5, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
  { x: -29.5, z: -29.5, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: -21.5, z: -21.5, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  { x: 29.5, z: 29.5, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: 21.5, z: 21.5, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  { x: -29.5, z: 29.5, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: -21.5, z: 21.5, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
  // Outer Promenade Hawker Arcades framing the Jade Lagoon (`r ≈ 48..56u`)
  { x: 18.5, z: -48.5, w: 15.0, d: 10.8, h: 12.4, tier: 2, kind: 'market_hall', shadow: true },
  { x: -18.5, z: -48.5, w: 15.0, d: 10.8, h: 12.4, tier: 2, kind: 'market_hall', shadow: true },
  { x: 18.5, z: 50.5, w: 15.0, d: 10.8, h: 12.4, tier: 2, kind: 'market_hall', shadow: true },
  { x: -18.5, z: 50.5, w: 15.0, d: 10.8, h: 12.4, tier: 2, kind: 'market_hall', shadow: true },
  { x: 50.5, z: -18.5, w: 10.8, d: 15.0, h: 12.4, tier: 2, kind: 'market_hall' },
  { x: 50.5, z: 18.5, w: 10.8, d: 15.0, h: 12.4, tier: 2, kind: 'market_hall' },
  { x: -50.5, z: -18.5, w: 10.8, d: 15.0, h: 12.4, tier: 2, kind: 'market_hall' },
  { x: -50.5, z: 18.5, w: 10.8, d: 15.0, h: 12.4, tier: 2, kind: 'market_hall' },
  { x: 46.5, z: -46.5, w: 12.4, d: 12.4, h: 22.0, tier: 3, kind: 'pagoda_tower' },
  { x: -46.5, z: -46.5, w: 10.4, d: 10.4, h: 10.6, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
  { x: 46.5, z: 46.5, w: 10.4, d: 10.4, h: 10.6, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  { x: -46.5, z: 46.5, w: 12.4, d: 12.4, h: 22.0, tier: 3, kind: 'pagoda_tower' },
  // 4 Destructible 23u Vermilion Torii Bridge Gates + 4 Destructible Floating Lantern Teahouse Barges!
  { x: 0, z: -20.0, w: 15.6, d: 3.4, h: 20.5, tier: 1, kind: 'torii_gate' },
  { x: 0, z: 20.0, w: 15.6, d: 3.4, h: 20.5, tier: 1, kind: 'torii_gate' },
  { x: 20.0, z: 0, w: 3.4, d: 15.6, h: 20.5, tier: 1, kind: 'torii_gate' },
  { x: -20.0, z: 0, w: 3.4, d: 15.6, h: 20.5, tier: 1, kind: 'torii_gate' },
  { x: 36.5, z: -14.5, w: 8.8, d: 9.8, h: 9.2, tier: 1, kind: 'floating_teahouse', volatileKind: 'butter' },
  { x: -36.5, z: -14.5, w: 8.8, d: 9.8, h: 9.2, tier: 1, kind: 'floating_teahouse', volatileKind: 'tapioca' },
  { x: 36.5, z: 14.5, w: 8.8, d: 9.8, h: 9.2, tier: 1, kind: 'floating_teahouse', volatileKind: 'tapioca' },
  { x: -36.5, z: 14.5, w: 8.8, d: 9.8, h: 9.2, tier: 1, kind: 'floating_teahouse', volatileKind: 'butter' },
];

/** @type {Record<KB.ArenaId, ArenaSpec>} */
export const ARENA_SPECS = {
  downtown_bayfront: {
    id: 'downtown_bayfront',
    name: 'Downtown Bayfront',
    shortName: 'Downtown',
    timeLabel: 'Indigo Twilight',
    hookLabel: 'Fusion Reactor Core + Chain-Lightning Pylons + Bullet Monorail',
    accentHex: 0x68c4ff,
    lighting: {
      sunColor: 0xffe4be,
      sunIntensity: 2.42,
      sunPos: [78, 138, 60],
      hemiSky: 0x88ace8,
      hemiGround: 0x3e2d3f,
      hemiIntensity: 1.05,
      fogRgb: [0.18, 0.19, 0.31],
      skyTopRgb: [0.07, 0.08, 0.17],
      coolRgb: [0.73, 0.77, 1.08],
      warmRgb: [1.11, 1.02, 0.89],
      stickerRgb: [1.0, 0.94, 0.84],
    },
    propCarHexes: [ARENA_PAL.carRed, ARENA_PAL.carWhite, ARENA_PAL.carBlue, ARENA_PAL.carYellow],
    propTreeHex: ARENA_PAL.lettuce,
    heliBodyKey: 'carWhite',
    buildings: DOWNTOWN_BUILDINGS,
  },
  harbor_pier: {
    id: 'harbor_pier',
    name: 'Harbor Quarantine Pier',
    shortName: 'Harbor Pier',
    timeLabel: 'Golden-Hour Sunset',
    hookLabel: '42m Wrecking-Crane + Docked Ship Container Avalanche + Ocean Slips',
    accentHex: 0xffa83e,
    lighting: {
      sunColor: 0xffb25e,
      sunIntensity: 2.74,
      sunPos: [112, 88, 72],
      hemiSky: 0xff9868,
      hemiGround: 0x263c54,
      hemiIntensity: 1.14,
      fogRgb: [0.36, 0.21, 0.23],
      skyTopRgb: [0.13, 0.16, 0.29],
      coolRgb: [0.66, 0.78, 1.05],
      warmRgb: [1.2, 0.97, 0.76],
      stickerRgb: [1.0, 0.9, 0.72],
    },
    propCarHexes: [ARENA_PAL.craneYellow, ARENA_PAL.contAmber, ARENA_PAL.contRed, ARENA_PAL.cryoWhite],
    propTreeHex: ARENA_PAL.contTeal,
    heliBodyKey: 'craneRed',
    buildings: HARBOR_BUILDINGS,
  },
  eden_domes: {
    id: 'eden_domes',
    name: 'Eden Bio-Conservatory',
    shortName: 'Eden Domes',
    timeLabel: 'Botanical Daylight',
    hookLabel: '46m World-Tree Nectar + Giant Snap-Pods + Spore-Blossom Cannons',
    accentHex: 0x56f09a,
    lighting: {
      sunColor: 0xfff9e8,
      sunIntensity: 2.58,
      sunPos: [66, 154, 72],
      hemiSky: 0xbaf0ff,
      hemiGround: 0x3b6a44,
      hemiIntensity: 1.28,
      fogRgb: [0.23, 0.38, 0.39],
      skyTopRgb: [0.14, 0.29, 0.37],
      coolRgb: [0.76, 0.91, 1.02],
      warmRgb: [1.08, 1.06, 0.94],
      stickerRgb: [0.94, 1.0, 0.92],
    },
    propCarHexes: [ARENA_PAL.whiteSteel, ARENA_PAL.sapGreen, ARENA_PAL.cryoCyan, ARENA_PAL.marbleWarm],
    propTreeHex: ARENA_PAL.turfBright,
    heliBodyKey: 'whiteSteel',
    buildings: EDEN_BUILDINGS,
  },
  lantern_market: {
    id: 'lantern_market',
    name: 'Grand Wok Lagoon',
    shortName: 'Wok Lagoon',
    timeLabel: 'Midnight Festival',
    hookLabel: '33m Dragon-Wok & Temple Gong + Firework Batteries + Jade Lagoon',
    accentHex: 0xff7058,
    lighting: {
      sunColor: 0xffca8a,
      sunIntensity: 2.36,
      sunPos: [64, 126, 82],
      hemiSky: 0x6e82d8,
      hemiGround: 0x4e2626,
      hemiIntensity: 1.08,
      fogRgb: [0.16, 0.13, 0.25],
      skyTopRgb: [0.05, 0.06, 0.14],
      coolRgb: [0.7, 0.76, 1.1],
      warmRgb: [1.16, 0.99, 0.82],
      stickerRgb: [1.0, 0.91, 0.78],
    },
    propCarHexes: [ARENA_PAL.pagodaRed, ARENA_PAL.pagodaGold, ARENA_PAL.roofJade, ARENA_PAL.copperVat],
    propTreeHex: ARENA_PAL.lanternRed,
    heliBodyKey: 'pagodaGold',
    buildings: LANTERN_BUILDINGS,
  },
  atoll_proving_ground: ATOLL_ARENA_SPEC,
  coastal_agro_port: COASTAL_PORT_SPEC,
  subterranean_hatchery: HATCHERY_SPEC,
  dmz_strait_bridge: STRAIT_BRIDGE_SPEC,
  capital_processing_citadel: SLAUGHTERHOUSE_SPEC,
  wasteland_ark_railyard: ASH_RAILYARD_SPEC,
  green_ark_blastgates: GREEN_ARK_GATES_SPEC,
};

/**
 * Check whether `(x, z)` lies in a shallow wading water zone (Harbor ocean edge, Eden circular moat river, or Lantern sunken jade lagoon).
 * @param {KB.ArenaId} arenaId
 * @param {number} x
 * @param {number} z
 */
export function isArenaWaterZone(arenaId, x, z) {
  if (arenaId === 'harbor_pier') {
    return (x > 22.4 && Math.abs(z) > 14.5) || (z < -25.4 && Math.abs(x) > 19.0);
  }
  if (arenaId === 'eden_domes') {
    const r = Math.hypot(x, z);
    const onBridge = Math.abs(x) < 5.2 || Math.abs(z) < 5.2;
    return r > 13.6 && r < 24.6 && !onBridge;
  }
  if (arenaId === 'lantern_market') {
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (ax > 41 || az > 41) return false;
    if (Math.hypot(x, z) < 13.8) return false;
    if (ax < 5.8 || az < 5.8) return false;
    if (Math.abs(ax - 27.5) < 11.2 && Math.abs(az - 27.5) < 11.2) return false;
    return true;
  }
  if (arenaId === 'coastal_agro_port') {
    return z > 37.5;
  }
  if (arenaId === 'dmz_strait_bridge') {
    return Math.abs(x) > 24.5;
  }
  return false;
}

export class ArenaEnvironmentController {
  /**
   * @param {{
   *   city: import('./city.js').CityArena,
   *   hazards: import('./hazards.js').HazardManager,
   *   fx: import('../gfx/fx.js').FxManager,
   *   audio: import('../core/audio.js').KaijuAudio,
   *   onCallout?: (main: string, sub: string, color: string) => void
   * }} deps
   */
  constructor(deps) {
    this.city = deps.city;
    this.hazards = deps.hazards;
    this.fx = deps.fx;
    this.audio = deps.audio;
    this.onCallout = deps.onCallout;

    this.setpieces = new ArenaSetpieceManager(deps);
    /** @type {any} */ (this.city).arenaEnv = this;
    this.waterSplashAcc = 0;
    this.detonationsCount = 0;
  }

  reset() {
    this.setpieces.rebuildForArena(this.city.arenaId);
    this.setpieces.resetState();
    this.waterSplashAcc = 0;
    this.detonationsCount = 0;
  }

  /**
   * Explicit `[F]` contextual interaction when standing near a ready Arena Setpiece!
   * @param {import('../combat/fighter.js').TitanFighter} actor
   * @param {import('../combat/fighter.js').TitanFighter[]} roster
   * @param {import('../combat/minions.js').MinionFighter[]} minions
   * @param {number} clockTime
   */
  tryInteractSetpiece(actor, roster, minions, clockTime) {
    return this.setpieces.tryContextualInteract(actor, roster, minions, clockTime);
  }

  /**
   * Return up to 2 nearby ready interactive setpiece world tags for `HudWorldOverlay`.
   * @param {import('../combat/fighter.js').TitanFighter} player
   */
  getInteractivePrompts(player) {
    return this.setpieces.getPrompts(player);
  }

  /**
   * @param {number} dt
   * @param {import('../combat/fighter.js').TitanFighter[]} roster
   * @param {import('../combat/minions.js').MinionFighter[]} minions
   * @param {number} clockTime
   */
  update(dt, roster, minions, clockTime) {
    const arena = ARENA_SPECS[this.city.arenaId] || ARENA_SPECS.downtown_bayfront;

    // 1. Step 3D Hero Centerpieces & Bespoke Physical Setpieces!
    this.setpieces.update(dt, roster, minions, clockTime);

    // 2. Check Volatile Structure Ruptures (`frost`, `mint_acid`, `butter`, `tapioca`, `shock`)
    for (const bld of this.city.buildings) {
      if (!bld.volatileKind || bld.volatileTriggered) continue;
      let breachedCell = false;
      if (bld.cells) {
        for (let i = 0; i < bld.cells.length; i++) {
          if (bld.cells[i].stage >= 2) {
            breachedCell = true;
            break;
          }
        }
      }
      if (breachedCell || bld.destroyed || bld.hp <= bld.maxHp * 0.62) {
        bld.volatileTriggered = true;
        this.detonationsCount++;
        this._detonateVolatileBuilding(bld, roster, minions, clockTime);
      }
    }

    // 3. Hydrodynamic Water Wading Drag & Splash Spray (Eden Moat River, Lantern Jade Lagoon, Harbor Quay)
    this.waterSplashAcc += dt;
    const emitSplash = this.waterSplashAcc >= 0.22;
    if (emitSplash) this.waterSplashAcc = 0;

    for (const f of roster) {
      if (!f.isAlive) continue;
      if (isArenaWaterZone(arena.id, f.x, f.z)) {
        f.vx *= 1 - Math.min(0.22, 2.0 * dt);
        f.vz *= 1 - Math.min(0.22, 2.0 * dt);
        if (emitSplash && Math.hypot(f.vx, f.vz) > 1.5) {
          this.fx.ring(f.x, f.z, 1.2, 4.8, 0x6ee8ff, 0.34);
          this.fx.burst(f.x, 0.9, f.z, {
            count: 5,
            colors: [0x9ef6ff, 0xffffff, 0x38c8c0],
            speed: 10,
            size: 0.42,
            life: 0.36,
          });
        }
      }
    }
    for (const m of minions) {
      if (m.isAlive && emitSplash && isArenaWaterZone(arena.id, m.x, m.z)) {
        this.fx.ring(m.x, m.z, 0.7, 2.8, 0x6ee8ff, 0.28);
      }
    }
  }

  /**
   * @param {KB.Building} bld
   * @param {import('../combat/fighter.js').TitanFighter[]} roster
   * @param {import('../combat/minions.js').MinionFighter[]} minions
   * @param {number} clockTime
   */
  _detonateVolatileBuilding(bld, roster, minions, clockTime) {
    const kind = bld.volatileKind;
    if (!kind) return;

    if (kind === 'shock') {
      this.fx.ring(bld.x, bld.z, 1.8, 13.5, 0x56f0ff, 0.48);
      this.fx.burst(bld.x, 4.2, bld.z, { count: 20, colors: [0x68f4ff, 0xffffff, 0xffd24c], speed: 22, size: 0.68, life: 0.52 });
      this.audio.playCollapse(0.75);
      this.onCallout?.('SUBSTATION ARC BLAST!', 'High-voltage shockwave staggers nearby Kaiju', '#6ef4ff');
      for (const f of roster) {
        if (!f.isAlive || f.phase === 'power_victim') continue;
        const dx = f.x - bld.x;
        const dz = f.z - bld.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d <= 13.5 + f.spec.radius) {
          f.boil = clamp(f.boil + 14 * TUNE.boilMul, 0, 100);
          f.balance = clamp(f.balance + 24 * TUNE.staggerMul, 0, f.spec.maxBalance);
          f.receiveHit({
            damage: 36,
            armorDamage: 24,
            balanceDamage: 0,
            knockX: (dx / d) * 8.5,
            knockZ: (dz / d) * 8.5,
            attackerX: bld.x,
            attackerZ: bld.z,
            clockTime,
          });
          if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') f.triggerTopple(4.4);
        }
      }
      for (const m of minions) {
        if (m.isAlive && Math.hypot(m.x - bld.x, m.z - bld.z) <= 13.5) {
          m.receiveHit({ damage: 55, knockX: 0, knockZ: 0 });
        }
      }
      return;
    }

    this.hazards.spawn(kind, bld.x, bld.z, 8.4, 15.0, -1);
    const meta =
      kind === 'frost'
        ? { title: 'CRYO-WAREHOUSE RUPTURED!', sub: 'Sub-zero permafrost burst floods the pier', hex: 0x6af4ff, css: '#7ef4ff' }
        : kind === 'mint_acid'
          ? { title: 'NUTRIENT SILO BREACHED!', sub: 'Corrosive mint-sap acid spills across campus', hex: 0x58ff96, css: '#6effa4' }
          : kind === 'tapioca'
            ? { title: 'BOBA BOILER OVERFLOW!', sub: 'Sticky taro-tapioca syrup floods the promenade', hex: 0xc874ff, css: '#d896ff' }
            : { title: 'WOK VAT RUPTURED!', sub: 'Boiling golden oil & butter slicks the street', hex: 0xffbe3c, css: '#ffd268' };

    this.fx.ring(bld.x, bld.z, 1.6, 11.2, meta.hex, 0.46);
    this.fx.burst(bld.x, 4.5, bld.z, { count: 18, colors: [meta.hex, 0xffffff, 0xffd268], speed: 19, size: 0.68, life: 0.54 });
    this.audio.playCollapse(0.72);
    this.onCallout?.(meta.title, meta.sub, meta.css);
  }
}

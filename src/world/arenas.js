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
import { emitVolatileDetonationPayoff, getBiomeFootstepFx, getBuildingIntegrity } from './destruction-fx.js';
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
  { x: 0, z: -19.8, w: 19.6, d: 3.0, h: 13.0, tier: /** @type {const} */ (2), kind: 'skyrail_span' },
  { x: 38.5, z: -13.2, w: 7.4, d: 9.6, h: 7.4, tier: /** @type {const} */ (1), kind: 'neon_diner', volatileKind: /** @type {const} */ ('butter') },
  { x: -38.5, z: 13.2, w: 7.4, d: 9.6, h: 7.4, tier: /** @type {const} */ (1), kind: 'neon_diner', volatileKind: /** @type {const} */ ('butter') },
  { x: 38.5, z: -25.0, w: 7.4, d: 7.4, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: -38.5, z: -25.0, w: 7.4, d: 7.4, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: 38.5, z: 25.0, w: 7.4, d: 7.4, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
  { x: -38.5, z: 25.0, w: 7.4, d: 7.4, h: 7.5, tier: /** @type {const} */ (1), kind: 'power_substation', volatileKind: /** @type {const} */ ('shock') },
];

/**
 * ASYMMETRIC HARBOR PIER LAYOUT:
 *  - Central `r < 20u` open around the 28u Hammerhead Crane & Swinging Wrecking-Container Pendulum!
 *  - Eastern (`X > 34`) & Northern (`Z < -39`) basins left WIDE OPEN WATER showcasing the 2 docked 86m Cargo Freighters!
 *  - Quayside Gantry Cranes line `X = +26.5` overhanging the water; western cargo yards hold staggered container stacks & Cryo-Warehouses!
 * @type {ArenaSpec['buildings']}
 */
const HARBOR_BUILDINGS = [
  // Quayside Ship-to-Shore Gantry Cranes kept clear of East-slip Capstans `(19.5, ±17.5)`
  { x: 4.5, z: -20.0, w: 10.6, d: 10.8, h: 25.5, tier: 3, kind: 'gantry_crane', shadow: true },
  { x: -55.5, z: 8.5, w: 10.8, d: 10.6, h: 25.5, tier: 3, kind: 'gantry_crane', shadow: true },
  { x: 14.5, z: 54.0, w: 10.6, d: 10.8, h: 24.5, tier: 3, kind: 'gantry_crane', shadow: true },
  // Dockside Cryo-Storage Terminals (`volatileKind: 'frost'`) & Quay Substation (`shock`)
  { x: -21.0, z: -18.5, w: 12.6, d: 10.8, h: 12.6, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: -21.5, z: 21.5, w: 12.8, d: 11.0, h: 12.6, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: 13.5, z: 36.5, w: 11.5, d: 10.8, h: 12.2, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: -18.5, z: 49.0, w: 14.0, d: 11.5, h: 12.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  { x: 34.5, z: 0.0, w: 9.6, d: 9.2, h: 12.0, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
  { x: -21.0, z: 5.5, w: 8.2, d: 8.2, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
  // Asymmetric Cargo Container Yards (`X < 0`, North Quay Finger & Southern Pier)
  { x: 12.5, z: -34.5, w: 10.0, d: 9.6, h: 9.5, tier: 1, kind: 'container_stack' },
  { x: -36.5, z: -18.5, w: 11.6, d: 10.4, h: 12.8, tier: 2, kind: 'container_stack', shadow: true },
  { x: -34.0, z: -6.0, w: 10.2, d: 9.2, h: 9.2, tier: 1, kind: 'container_stack' },
  { x: -21.0, z: -7.0, w: 9.2, d: 8.8, h: 8.6, tier: 1, kind: 'container_stack' },
  { x: -37.0, z: 14.5, w: 11.4, d: 10.2, h: 13.0, tier: 2, kind: 'container_stack', shadow: true },
  { x: -35.5, z: 31.0, w: 11.8, d: 10.6, h: 11.5, tier: 2, kind: 'container_stack' },
  { x: -16.5, z: 36.5, w: 10.4, d: 9.6, h: 9.4, tier: 1, kind: 'container_stack' },
  { x: -25.5, z: 62.5, w: 11.0, d: 9.6, h: 12.4, tier: 2, kind: 'container_stack' },
  { x: -56.0, z: -16.0, w: 12.5, d: 18.0, h: 24.0, tier: 3, kind: 'gantry_crane' },
  { x: -56.0, z: 24.0, w: 14.0, d: 18.0, h: 13.0, tier: 2, kind: 'container_stack' },
  { x: -38.0, z: 54.0, w: 14.0, d: 12.0, h: 12.5, tier: 2, kind: 'container_stack' },
  { x: -11.5, z: -53.0, w: 9.6, d: 10.8, h: 10.2, tier: 1, kind: 'container_stack' },
  { x: 11.5, z: -53.0, w: 9.6, d: 10.8, h: 10.2, tier: 1, kind: 'container_stack' },
  // Destructible NW Breakwater Lighthouse + Lived-In Port Customs & Cargo Transit Sheds!
  { x: -28.5, z: -34.5, w: 8.2, d: 8.2, h: 19.5, tier: 2, kind: 'harbor_lighthouse' },
  { x: -9.5, z: 22.5, w: 9.2, d: 8.2, h: 7.8, tier: 1, kind: 'transit_shed' },
  { x: 7.5, z: 22.0, w: 8.4, d: 8.0, h: 7.8, tier: 1, kind: 'transit_shed' },
  { x: -54.0, z: 43.0, w: 11.5, d: 9.6, h: 8.6, tier: 1, kind: 'transit_shed' },
  { x: 56.5, z: 9.5, w: 9.6, d: 7.6, h: 8.0, tier: 1, kind: 'transit_shed' },
  { x: 56.5, z: -9.5, w: 9.2, d: 7.6, h: 9.8, tier: 1, kind: 'container_stack' },
  { x: 24.0, z: 10.0, w: 8.4, d: 7.6, h: 10.6, tier: 2, kind: 'container_stack' },
  // Western Rail-Yard & Southern Pier Rim Warehouses / Stacks (`X = -76`, `Z = 75` — 100% Destructible Map Edge!)
  { x: -76.0, z: -18.0, w: 16.5, d: 16.5, h: 13.4, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  { x: -76.0, z: 6.0, w: 16.5, d: 16.5, h: 12.6, tier: 2, kind: 'container_stack' },
  { x: -76.0, z: 32.0, w: 16.5, d: 16.5, h: 13.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  { x: -76.0, z: 58.0, w: 16.5, d: 16.5, h: 12.2, tier: 2, kind: 'container_stack' },
  { x: -76.0, z: 80.0, w: 15.5, d: 14.5, h: 11.4, tier: 2, kind: 'transit_shed' },
  { x: -52.0, z: 76.0, w: 15.0, d: 13.5, h: 12.5, tier: 2, kind: 'container_stack' },
  { x: -22.0, z: 76.0, w: 15.5, d: 13.5, h: 13.0, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  { x: 6.0, z: 76.0, w: 14.5, d: 13.0, h: 11.8, tier: 2, kind: 'container_stack' },
];

/**
 * RADIAL CONCENTRIC BOTANICAL RING LAYOUT (NO SQUARE GRID!):
 *  - Structures sit along circular polar rings (`r = 28.5u` and `r = 50.5u`) around the central 27u World-Tree & Moat River!
 * @type {ArenaSpec['buildings']}
 */
const EDEN_BUILDINGS = (() => {
  /** @type {ArenaSpec['buildings']} */
  const list = [];
  const innerAnglesDeg = [18, 72, 108, 162, 198, 252, 288, 342];
  for (let i = 0; i < innerAnglesDeg.length; i++) {
    const a = (innerAnglesDeg[i] * Math.PI) / 180;
    const r = i % 2 === 0 ? 34.5 : 38.0;
    const isSilo = i % 2 === 1;
    list.push({
      x: +(Math.cos(a) * r).toFixed(1),
      z: +(Math.sin(a) * r).toFixed(1),
      w: isSilo ? 9.4 : 11.6,
      d: isSilo ? 9.4 : 11.6,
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
    const r = 53.5;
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
  // Mid-Terrace Lived-In Glass Seedling Greenhouses (`r = 43.0u`) + 8 Destructible Perimeter Conservatory Vault Ribs (`r = 68u`)!
  const ghDegs = [30, 60, 120, 150, 210, 240, 300, 330];
  for (let i = 0; i < ghDegs.length; i++) {
    const a = (ghDegs[i] * Math.PI) / 180;
    list.push({
      x: +(Math.cos(a) * 43.0).toFixed(1),
      z: +(Math.sin(a) * 43.0).toFixed(1),
      w: 8.4,
      d: 8.4,
      h: 8.4,
      tier: 1,
      kind: 'seed_greenhouse',
      volatileKind: i % 2 === 0 ? 'frost' : undefined,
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
    const edgeA = (i / 8) * Math.PI * 2;
    list.push({
      x: +(Math.cos(edgeA) * 76.5).toFixed(1),
      z: +(Math.sin(edgeA) * 76.5).toFixed(1),
      w: i % 2 === 0 ? 13.2 : 10.2,
      d: i % 2 === 0 ? 13.2 : 10.2,
      h: i % 2 === 0 ? 15.8 : 10.6,
      tier: i % 2 === 0 ? 2 : 1,
      kind: i % 2 === 0 ? 'geodesic_dome' : 'seed_greenhouse',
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
  { x: 31.4, z: -31.4, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: 20.6, z: -20.6, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
  { x: -31.4, z: -31.4, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: -20.6, z: -20.6, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  // SE foreground island kept low (`tea_vat_pavilion`) so the 33m Dragon-Wok & floating lotus lagoon breathe cleanly on spawn!
  { x: 31.4, z: 31.4, w: 10.4, d: 10.4, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  { x: 20.6, z: 20.6, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
  { x: -31.4, z: 31.4, w: 11.6, d: 11.6, h: 25.0, tier: 3, kind: 'pagoda_tower', shadow: true },
  { x: -20.6, z: 20.6, w: 9.0, d: 9.0, h: 10.5, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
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
  // Outer Sandstone Embankment Edge Pagodas & Festival Market Halls (`±74u` — 100% Destructible Map Rim!)
  { x: -24.0, z: -74.0, w: 16.0, d: 12.0, h: 13.2, tier: 2, kind: 'market_hall' },
  { x: 24.0, z: -74.0, w: 16.0, d: 12.0, h: 13.2, tier: 2, kind: 'market_hall' },
  { x: -74.0, z: -24.0, w: 12.0, d: 16.0, h: 13.2, tier: 2, kind: 'market_hall' },
  { x: -74.0, z: 24.0, w: 12.0, d: 16.0, h: 13.2, tier: 2, kind: 'market_hall' },
  { x: 74.0, z: -24.0, w: 12.0, d: 16.0, h: 12.0, tier: 2, kind: 'market_hall' },
  { x: 74.0, z: 24.0, w: 12.0, d: 16.0, h: 12.0, tier: 2, kind: 'market_hall' },
  { x: -24.0, z: 74.0, w: 16.0, d: 12.0, h: 11.8, tier: 2, kind: 'market_hall' },
  { x: 24.0, z: 74.0, w: 16.0, d: 12.0, h: 11.8, tier: 2, kind: 'market_hall' },
  { x: -74.0, z: -74.0, w: 13.2, d: 13.2, h: 22.5, tier: 3, kind: 'pagoda_tower' },
  { x: 74.0, z: -74.0, w: 13.2, d: 13.2, h: 22.5, tier: 3, kind: 'pagoda_tower' },
  { x: -74.0, z: 74.0, w: 11.2, d: 11.2, h: 11.0, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'tapioca' },
  { x: 74.0, z: 74.0, w: 11.2, d: 11.2, h: 11.0, tier: 1, kind: 'tea_vat_pavilion', volatileKind: 'butter' },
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
    const onCauseway = x >= -33.5 && x <= -18.5 && Math.abs(z + 34.5) < 4.5;
    const onLighthouse = Math.hypot(x + 28.5, z + 34.5) < 11.2;
    return !onCauseway && !onLighthouse && ((x > 22.4 && Math.abs(z) > 14.5) || (z < -25.4 && Math.abs(x) > 19.0));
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
    for (const [px, pz] of [[9.2, 15.2], [-9.2, -15.2], [15.2, -9.2], [-15.2, 9.2], [9.2, 34.5], [-9.2, -34.5]]) {
      if (Math.hypot(x - px, z - pz) < 3.6) return false;
    }
    return true;
  }
  if (arenaId === 'coastal_agro_port') {
    return z > 37.5 && !(x > 51 && x < 77 && z < 59);
  }
  if (arenaId === 'dmz_strait_bridge') {
    return Math.abs(x) > 24.5;
  }
  if (arenaId === 'subterranean_hatchery') {
    const r = Math.hypot(x, z);
    const onCatwalk = Math.abs(x) < 4.5 || Math.abs(z) < 4.5;
    if (r > 57.2 && r < 63.8 && !onCatwalk) return true;
    return r > 27.6 && r < 33.4 && Math.abs(Math.abs(x) - Math.abs(z)) < 11.4;
  }
  if (arenaId === 'green_ark_blastgates') {
    return (Math.abs(x + 24.9) < 1.5 || Math.abs(x - 24.9) < 1.5) && z >= -60.5 && z <= -3.5;
  }
  return false;
}

/**
 * Arena-aware `[x, z, yaw]` Skirmish spawn tuples (clear of centerpieces, force-gates, and buildings across all 11 settings).
 * @param {string} arenaId
 * @param {string} battleMode
 * @returns {Array<[number, number, number]>}
 */
export function getArenaSkirmishSpawns(arenaId, battleMode) {
  const isDuel = battleMode === 'duel_1v1';
  if (arenaId === 'atoll_proving_ground') {
    return isDuel
      ? [[0, 34.0, Math.PI], [0, -34.0, 0]]
      : [[0, 36.0, Math.PI], [0, -36.0, 0], [42.0, 0, -Math.PI * 0.5], [-42.0, 0, Math.PI * 0.5]];
  }
  if (arenaId === 'coastal_agro_port') {
    return isDuel
      ? [[0, 31.0, Math.PI], [0, -26.0, 0]]
      : [[0, 31.0, Math.PI], [0, -26.0, 0], [36.0, 13.5, -Math.PI * 0.5], [-36.0, 13.5, Math.PI * 0.5]];
  }
  if (arenaId === 'subterranean_hatchery') {
    return isDuel
      ? [[0, 32.0, Math.PI], [0, -32.0, 0]]
      : [[0, 34.0, Math.PI], [0, -34.0, 0], [45.0, 0, -Math.PI * 0.5], [-45.0, 0, Math.PI * 0.5]];
  }
  if (arenaId === 'dmz_strait_bridge') {
    return isDuel
      ? [[0, 34.0, Math.PI], [0, -34.0, 0]]
      : [[0, 56.0, Math.PI], [0, -56.0, 0], [1.5, 18.0, -2.0], [-1.5, -18.0, 1.1]];
  }
  if (arenaId === 'capital_processing_citadel') {
    return isDuel
      ? [[0, 34.0, Math.PI], [0, -26.0, 0]]
      : [[0, 34.0, Math.PI], [0, -26.0, 0], [26.0, 0, -Math.PI * 0.5], [-26.0, 0, Math.PI * 0.5]];
  }
  if (arenaId === 'wasteland_ark_railyard') {
    return isDuel
      ? [[11.0, 38.0, Math.PI], [-11.0, -34.0, 0]]
      : [[11.0, 38.0, Math.PI], [-11.0, -34.0, 0], [38.0, -4.0, -Math.PI * 0.5], [-38.0, 4.0, Math.PI * 0.5]];
  }
  if (arenaId === 'green_ark_blastgates') {
    return isDuel
      ? [[0, 38.0, Math.PI], [0, -28.0, 0]]
      : [[0, 38.0, Math.PI], [0, -28.0, 0], [18.0, 4.0, -Math.PI * 0.5], [-18.0, 4.0, Math.PI * 0.5]];
  }
  const wx = arenaId === 'harbor_pier' ? -45.0 : -51.0;
  return isDuel
    ? [[0, 46.0, Math.PI], [0, -46.0, 0]]
    : [[0, 51.0, Math.PI], [0, -51.0, 0], [51.0, 0, -Math.PI * 0.5], [wx, 0, Math.PI * 0.5]];
}

export class ArenaEnvironmentController {
  /**
   * @param {{
   *   city: import('./city.js').CityArena,
   *   hazards: import('./hazards.js').HazardManager,
   *   fx: import('../gfx/fx.js').FxManager,
   *   pixel?: import('../core/pixel.js').PixelRenderer,
   *   camera?: any,
   *   audio: import('../core/audio.js').KaijuAudio,
   *   hud?: any,
   *   onCallout?: (main: string, sub: string, color: string) => void
   * }} deps
   */
  constructor(deps) {
    this.city = deps.city;
    this.hazards = deps.hazards;
    this.fx = deps.fx;
    this.pixel = deps.pixel || null;
    this.camera = deps.camera || null;
    this.audio = deps.audio;
    this.hud = deps.hud || null;
    this.onCallout = deps.onCallout;

    this.setpieces = new ArenaSetpieceManager(deps);
    /** @type {any} */ (this.city).arenaEnv = this;
    this.isWaterAt = (/** @type {number} */ x, /** @type {number} */ z) => isArenaWaterZone(this.city.arenaId, x, z);
    this.waterSplashAcc = 0;
    this.detonationsCount = 0;
  }

  reset() {
    this.fx.setArenaTheme(this.city.arenaId);
    this.pixel?.setArenaHeroLight?.(this.city.arenaId);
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
    const ca = /** @type {any} */ (this.city);
    ca._roster = roster;
    ca._minions = minions;
    this._clock = clockTime;

    // 1. Step 3D Hero Centerpieces & Bespoke Physical Setpieces!
    this.setpieces.update(dt, roster, minions, clockTime);

    // 2. Check Volatile Structure Ruptures (`frost`, `mint_acid`, `butter`, `tapioca`, `shock`)
    for (const bld of this.city.buildings) {
      if (!bld.volatileKind || bld.volatileTriggered || /** @type {any} */ (bld)._objDone) continue;
      let stage2Count = 0;
      const cells = bld.cells || [];
      for (let i = 0; i < cells.length; i++) {
        if (cells[i].stage >= 2) stage2Count++;
      }
      const breachedCell = cells.length > 0 && (cells.length <= 2 ? stage2Count >= 1 : stage2Count >= Math.ceil(cells.length * 0.55));
      if (breachedCell || bld.destroyed || getBuildingIntegrity(bld) <= 0.35) {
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
      if (!f.isAlive || (f.y || 0) >= 1.2) continue;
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
          if (f.slot === 0) this.audio.playWaterSplash?.(0.24, f.x, f.z);
        }
      }
    }
    for (const m of minions) {
      if (m.isAlive && emitSplash && isArenaWaterZone(arena.id, m.x, m.z)) {
        this.fx.ring(m.x, m.z, 0.7, 2.8, 0x6ee8ff, 0.28);
      }
    }
  }

  /** Hydrodynamic footstep dispatcher: water splashes in water zones, biome-tinted craters elsewhere.
   * @param {number} fx @param {number} fz @param {number} weight @param {any} cam
   */
  handleFootstep(fx, fz, weight, cam) {
    const isSprintStep = weight > 0.98;
    const camScale = isSprintStep ? 0.92 : 0.46;
    if (isArenaWaterZone(this.city.arenaId, fx, fz)) {
      this.fx.ring(fx, fz, 1.3, 7.6 * weight, 0x8ef4ff, 0.46);
      this.fx.ring(fx, fz, 0.6, 4.8 * weight, 0xffffff, 0.32, 0.14);
      this.fx.burst(fx, 1.4, fz, {
        count: Math.round(8 + weight * 6),
        colors: [0xaaf8ff, 0xffffff, 0x3eb8d4],
        speed: 14 * weight,
        size: 0.54,
        life: 0.48,
        upBias: 1.2,
      });
      this.audio.playWaterSplash?.(Math.min(0.85, 0.34 * weight), fx, fz);
    } else {
      const bf = getBiomeFootstepFx(this.city.arenaId);
      this.fx.ring(fx, fz, 1.2, 6.4 * weight, bf.markHex, 0.42);
      this.fx.dustPlume(fx, fz, Math.round(4 + weight * 3), 6.5 * weight);
      if (weight >= 0.72) {
        this.fx.burst(fx, 0.4, fz, { count: 4, colors: [bf.dustHex, bf.sparkHex], speed: 8 * weight, size: 0.42, life: 0.32, upBias: 0.65 });
        this.fx.spawnScar(fx, fz, 0, (isSprintStep ? 2.45 : 1.48) * weight, 'crater');
        if (isSprintStep) this.city.debris?.scatterAt?.(fx, fz, 0, 0, 8.5 * weight, 0.85);
      }
      this.audio.playFootstep((0.2 + weight * 0.9) * TUNE.strideWeight);
    }
    cam.addShake(0.22 * weight * camScale * TUNE.strideWeight);
    cam.addKick(0, 0, -0.34 * weight * camScale * TUNE.strideWeight, 0);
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
    this.camera?.addDestructionPulse?.(bld.x, bld.z, 1.05, 0.95, 1.5, 0.011);
    this.camera?.addKick?.(0, 0, -0.7, 3.0);

    // Identify the Titan who crushed this volatile structure so EVERY volatile type rewards its breaker & NEVER self-damages!
    /** @type {import('../combat/fighter.js').TitanFighter | null} */
    let breaker =
      /** @type {any} */ (bld)._lastBreakerSlot >= 0
        ? roster.find((f) => f.isAlive && f.slot === /** @type {any} */ (bld)._lastBreakerSlot) || null
        : null;
    let bestBreakerD = Infinity;
    if (!breaker) {
      for (const f of roster) {
        if (!f.isAlive) continue;
        const d = Math.hypot(f.x - bld.x, f.z - bld.z);
        const activeCrush =
          Math.hypot(f.vx, f.vz) > 1.0 || f.phase === 'active' || f.phase === 'commit' || f.phase === 'heave';
        if (activeCrush && d <= Math.max(bld.w, bld.d) * 0.5 + f.spec.radius + 4.5 && d < bestBreakerD) {
          bestBreakerD = d;
          breaker = f;
        }
      }
    }

    if (kind === 'shock') {
      this.audio.playTeslaArc(0.88, bld.x, bld.z);
      const shockTitle =
        bld.kind === 'proto_warframe_turret'
          ? 'WAR-FRAME TURRET SILENCED!'
          : bld.kind === 'ark_umbilical_pylon'
            ? 'UMBILICAL PYLON OVERLOAD!'
            : 'SUBSTATION ARC BLAST!';
      emitVolatileDetonationPayoff(this, bld, {
        title: shockTitle,
        sub: 'High-voltage shockwave energizes crusher & chains into nearby structures!',
        hex: 0x56f0ff,
        css: '#6ef4ff',
      }, kind, breaker, 13.5);
      for (const f of roster) {
        if (!f.isAlive || f.phase === 'power_victim') continue;
        const dx = f.x - bld.x;
        const dz = f.z - bld.z;
        const d = Math.hypot(dx, dz) || 1;
        if (f === breaker) {
          f.boil = clamp(f.boil + 16 * TUNE.boilMul, 0, 100);
          continue;
        }
        if (d <= 14.0 + f.spec.radius) {
          f.boil = clamp(f.boil + 10 * TUNE.boilMul, 0, 100);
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
        if (m.isAlive && m.owner !== breaker && Math.hypot(m.x - bld.x, m.z - bld.z) <= 14.0) {
          m.receiveHit({ damage: 55, knockX: 0, knockZ: 0 });
        }
      }
      return;
    }

    this.hazards.spawn(kind, bld.x, bld.z, 8.4, 15.0, breaker ? breaker.slot : -1);
    const meta =
      bld.kind === 'cloning_vat'
        ? { title: 'CLONING VAT SHATTERED!', sub: 'Pressurized bio-sap & mint acid floods the hatchery!', hex: 0x58ff96, css: '#6effa4' }
        : bld.kind === 'ark_train_loader'
          ? { title: 'ARK LOADER RUPTURED!', sub: 'Cryo-seed slurry explodes across the railyard!', hex: 0x6af4ff, css: '#7ef4ff' }
          : bld.kind === 'desalination_tower'
            ? { title: 'DESALINATION TOWER SHATTERED!', sub: 'Pressurized brine-frost wave sweeps the port!', hex: 0x6af4ff, css: '#7ef4ff' }
            : kind === 'frost'
              ? { title: 'CRYO-WAREHOUSE RUPTURED!', sub: 'Sub-zero permafrost burst chills nearby rivals!', hex: 0x6af4ff, css: '#7ef4ff' }
              : kind === 'mint_acid'
                ? { title: 'NUTRIENT SILO BREACHED!', sub: 'Corrosive mint-sap acid spills across the ground!', hex: 0x58ff96, css: '#6effa4' }
                : kind === 'tapioca'
                  ? { title: 'BOBA BOILER OVERFLOW!', sub: 'Sticky taro-tapioca syrup traps rivals nearby!', hex: 0xc874ff, css: '#d896ff' }
                  : { title: 'WOK VAT RUPTURED!', sub: 'Boiling golden oil & butter slicks the street!', hex: 0xffbe3c, css: '#ffd268' };

    for (const f of roster) {
      if (!f.isAlive || f.phase === 'power_victim') continue;
      if (f === breaker) {
        f.boil = clamp(f.boil + 12 * TUNE.boilMul, 0, 100);
        continue;
      }
      const dx = f.x - bld.x;
      const dz = f.z - bld.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d <= 12.8 + f.spec.radius) {
        if (kind === 'frost') f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 2.8);
        f.balance = clamp(f.balance + 26 * TUNE.staggerMul, 0, f.spec.maxBalance);
        f.receiveHit({
          damage: 42,
          armorDamage: 24,
          balanceDamage: 0,
          knockX: (dx / d) * 9.0,
          knockZ: (dz / d) * 9.0,
          attackerX: bld.x,
          attackerZ: bld.z,
          clockTime,
        });
        if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') f.triggerTopple(4.2);
      }
    }
    for (const m of minions) {
      if (m.isAlive && m.owner !== breaker && Math.hypot(m.x - bld.x, m.z - bld.z) <= 13.0) {
        m.receiveHit({ damage: 50, knockX: 0, knockZ: 0 });
      }
    }
    emitVolatileDetonationPayoff(this, bld, meta, kind, breaker, 13.5);
  }
}

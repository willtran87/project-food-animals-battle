// @ts-check
/**
 * Campaign Settings Part A — Courses 2, 3 & 4 (`src/world/campaign-arenas-a.js`):
 *  - `coastal_agro_port`     (Course 2: Linear Boreal Coastal Desalination & Grain-Silo Siege Corridor)
 *  - `subterranean_hatchery` (Course 3: Underground Cloning Vat & Bioluminescent Incubation Cavern)
 *  - `dmz_strait_bridge`     (Course 4: Stormy Militarized DMZ Strait Suspension Bridge)
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from './arena-arch.js';

const KINDS_A = new Set(['seawall_gate', 'desalination_tower', 'cloning_vat', 'suspension_pylon', 'hatchery_manifold']);

/** @param {string} kind */
export function isCampaignStructureA(kind) {
  return KINDS_A.has(kind);
}

/**
 * @param {Builder} b
 * @param {{ w:number, d:number, h:number, kind:string }} spec
 * @param {number} [ox=0]
 * @param {number} [oz=0]
 */
export function stampCampaignStructureA(b, spec, ox = 0, oz = 0) {
  const { w, d, h, kind } = spec;
  b.at(ox, 0, oz, 0);

  if (kind === 'seawall_gate') {
    b.box('dockConcrete', w, h * 0.68, d, 0, h * 0.34, 0);
    b.box('craneYellow', w * 1.02, 0.34, d * 1.04, 0, h * 0.66, 0);
    for (const sx of [-1, 1]) {
      b.box('concreteDark', w * 0.14, h * 0.66, d * 1.08, sx * w * 0.24, h * 0.33, 0);
      b.box('steel', 0.45, h * 0.62, 0.55, sx * w * 0.41, h * 0.34, d * 0.38, 0.28, 0, sx * 0.22);
      b.cyl('steel', 0.45, 0.55, h * 0.36, 8, sx * w * 0.32, h * 0.84, 0);
      b.flex(6.0);
      b.gball('cryoCyan', 1.85, 0.48, 0, sx * w * 0.32, h + 0.25, 0);
      b.flex(0);
    }
    b.flex(5.0);
    b.gball('neonAmber', 1.95, 0.42, 0, 0, h * 0.82, d * 0.36);
    b.flex(0);
  } else if (kind === 'desalination_tower') {
    // Towering Boreal Desalination Condenser Silo + Cryo-Distillation Fins & Intake Collars
    b.box('concreteDark', w, 1.8, d, 0, 0.9, 0);
    for (const sx of [-0.24, 0.24]) {
      b.cyl('cryoWhite', w * 0.21, w * 0.24, h * 0.82, 12, sx * w, 1.8 + h * 0.41, 0);
      b.box('steel', 0.26, h * 0.72, w * 0.52, sx * w, 1.8 + h * 0.39, 0);
      b.box('steel', w * 0.52, h * 0.72, 0.26, sx * w, 1.8 + h * 0.39, 0);
      b.torus('steel', w * 0.24, 0.26, sx * w, 2.35, 0, Math.PI * 0.5, 0, 0, 12);
      b.torus('craneYellow', w * 0.23, 0.22, sx * w, h * 0.52, 0, Math.PI * 0.5, 0, 0, 12);
      b.flex(6.0);
      b.gball('cryoCyan', 1.75, w * 0.16, 0, sx * w, 1.8 + h * 0.85, 0);
      b.flex(0);
    }
    b.box('steel', w * 0.82, 1.2, d * 0.42, 0, h * 0.68, 0);
    b.box('steel', w * 0.62, 0.35, d * 0.28, 0, h * 0.88, 0);
    b.gbox('cryoCyan', 1.55, w * 0.72, 0.34, d * 0.46, 0, h * 0.68, 0);
  } else if (kind === 'cloning_vat') {
    // Glowing 45m Emerald-and-Gold Subterranean Cloning Incubation Stanchions + Suspended Embryo Core
    b.cyl('ironBlack', w * 0.48, w * 0.52, 1.8, 12, 0, 0.9, 0);
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2 + Math.PI * 0.25;
      b.box('steel', 0.52, h * 0.74, 0.52, Math.cos(a) * w * 0.39, 1.8 + h * 0.37, Math.sin(a) * w * 0.39, 0, -a, 0);
    }
    b.cyl('domeGlass', w * 0.43, w * 0.43, 1.1, 12, 0, 2.35, 0);
    b.cyl('domeGlass', w * 0.43, w * 0.43, 1.1, 12, 0, 1.8 + h * 0.7, 0);
    b.gball('sapGreen', 1.8, w * 0.22, 1, 0, 1.8 + h * 0.38, 0, 0.85, 1.4, 0.85);
    b.rbox('domeGlow', w * 0.2, h * 0.24, d * 0.16, 0, 1.8 + h * 0.4, 0, 0.35, 0.35, 0.25, 0.2);
    b.gball('neonAmber', 1.75, w * 0.12, 0, 0, 1.8 + h * 0.52, d * 0.04);
    b.cyl('ironBlack', w * 0.46, w * 0.44, 1.5, 12, 0, 1.8 + h * 0.76, 0);
    b.gtorus('domeGlow', 1.7, w * 0.44, 0.18, 0, 1.9, 0, Math.PI * 0.5, 0, 0, 12);
    b.gtorus('neonAmber', 1.6, w * 0.44, 0.18, 0, 1.8 + h * 0.74, 0, Math.PI * 0.5, 0, 0, 12);
  } else if (kind === 'hatchery_manifold') {
    // Subterranean Dark-Iron Bio-Nutrient Manifold Pump & Glowing Sapphire Conduit Pipes
    b.box('ironBlack', w, 1.8, d, 0, 0.9, 0);
    b.rbox('hullDark', w * 0.84, h * 0.64, d * 0.82, 0, 1.8 + h * 0.32, 0, 0.18);
    for (const px of [-w * 0.28, w * 0.28]) {
      b.cyl('steel', 0.95, 1.15, h * 0.82, 8, px, 1.8 + h * 0.41, 0);
      b.gtorus('sapGreen', 1.75, 1.25, 0.2, px, 1.8 + h * 0.58, 0, Math.PI * 0.5, 0, 0, 10);
    }
    b.gbox('domeGlow', 1.65, w * 0.62, 0.5, d * 0.86, 0, h * 0.56, 0);
  } else if (kind === 'suspension_pylon') {
    // Towering Red-Steel Military Suspension Bridge Pylon Leg, X-Bracing & Aviation Strobe
    b.box('dockConcrete', w * 1.08, 2.4, d * 1.08, 0, 1.2, 0);
    b.box('craneRed', w * 0.76, h * 0.88, d * 0.76, 0, 2.4 + h * 0.44, 0);
    b.box('steel', w * 0.92, 0.9, d * 0.92, 0, h * 0.52, 0);
    b.box('steel', w * 0.92, 0.9, d * 0.92, 0, h * 0.82, 0);
    b.box('steel', w * 0.88, 0.42, 0.42, 0, h * 0.67, d * 0.38, 0, 0, 0.46);
    b.box('steel', w * 0.88, 0.42, 0.42, 0, h * 0.67, d * 0.38, 0, 0, -0.46);
    b.box('hullDark', w * 0.92, 1.1, d * 0.92, 0, 2.4 + h * 0.88, 0);
    b.flex(5.0);
    b.gball('neonAmber', 2.0, 0.68, 0, 0, 2.4 + h * 0.95, 0);
    b.flex(0);
  }
}

/** @type {import('./arenas.js').ArenaSpec} */
export const COASTAL_PORT_SPEC = {
  id: 'coastal_agro_port',
  name: 'Boreal Desalination Port',
  shortName: 'Coastal Port',
  timeLabel: 'Sub-Zero Dawn Siege',
  hookLabel: 'Beachhead Surf + Seawall Shock-Gates + Twin Desalination Reactors',
  accentHex: 0x5ce6ff,
  lighting: {
    sunColor: 0xffe5c2,
    sunIntensity: 2.52,
    sunPos: [92, 112, 86],
    hemiSky: 0x8ad8ff,
    hemiGround: 0x2c3c4e,
    hemiIntensity: 1.16,
    fogRgb: [0.22, 0.31, 0.39],
    skyTopRgb: [0.1, 0.2, 0.32],
    coolRgb: [0.72, 0.88, 1.08],
    warmRgb: [1.14, 1.0, 0.84],
    stickerRgb: [0.96, 0.96, 0.88],
  },
  propCarHexes: [0xf2b632, 0xe2edf6, 0x2b68b0, 0xc43c34],
  propTreeHex: 0x288c90,
  heliBodyKey: 'cryoWhite',
  buildings: [
    // Zone A: Seawall Shock-Gates (`Z = +20`) guarding the beachhead ramp
    { x: -24.0, z: 20.5, w: 11.0, d: 6.5, h: 10.5, tier: 1, kind: 'seawall_gate', shadow: true, volatileKind: 'shock' },
    { x: -8.5, z: 20.5, w: 10.0, d: 6.5, h: 10.5, tier: 1, kind: 'seawall_gate', shadow: true, volatileKind: 'shock' },
    { x: 8.5, z: 20.5, w: 10.0, d: 6.5, h: 10.5, tier: 1, kind: 'seawall_gate', shadow: true, volatileKind: 'shock' },
    { x: 24.0, z: 20.5, w: 11.0, d: 6.5, h: 10.5, tier: 1, kind: 'seawall_gate', shadow: true, volatileKind: 'shock' },
    // Zone B: Cold-Chain Rail & Cryo-Storage Yard (`Z in [-12..+8]`)
    { x: -26.0, z: 3.5, w: 12.2, d: 10.4, h: 12.2, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
    { x: 26.0, z: 3.5, w: 12.2, d: 10.4, h: 12.2, tier: 2, kind: 'cryo_warehouse', shadow: true, volatileKind: 'frost' },
    { x: -44.0, z: 26.0, w: 9.8, d: 8.8, h: 9.4, tier: 1, kind: 'container_stack' },
    { x: 44.0, z: 26.0, w: 9.8, d: 8.8, h: 9.4, tier: 1, kind: 'container_stack' },
    { x: -12.5, z: -5.0, w: 10.2, d: 9.2, h: 9.8, tier: 1, kind: 'container_stack' },
    { x: 12.5, z: -5.0, w: 10.2, d: 9.2, h: 9.8, tier: 1, kind: 'container_stack' },
    { x: -38.5, z: -8.5, w: 10.6, d: 10.6, h: 22.0, tier: 2, kind: 'gantry_crane', shadow: true },
    { x: 38.5, z: -8.5, w: 10.6, d: 10.6, h: 22.0, tier: 2, kind: 'gantry_crane', shadow: true },
    { x: -22.0, z: -15.5, w: 9.6, d: 8.8, h: 8.6, tier: 1, kind: 'transit_shed' },
    { x: 22.0, z: -15.5, w: 9.6, d: 8.8, h: 8.6, tier: 1, kind: 'transit_shed' },
    { x: 0.0, z: -14.0, w: 8.6, d: 8.6, h: 8.2, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    // Zone C: Twin Boreal Desalination Condenser Reactors (`Z = -34`) + Flanking Bunkers
    { x: -16.5, z: -34.0, w: 13.8, d: 12.6, h: 24.5, tier: 3, kind: 'desalination_tower', shadow: true, volatileKind: 'frost' },
    { x: 16.5, z: -34.0, w: 13.8, d: 12.6, h: 24.5, tier: 3, kind: 'desalination_tower', shadow: true, volatileKind: 'frost' },
    { x: 0.0, z: -42.0, w: 13.0, d: 10.0, h: 12.0, tier: 2, kind: 'test_bunker', shadow: true },
    { x: -36.5, z: -32.0, w: 11.5, d: 10.0, h: 11.5, tier: 2, kind: 'test_bunker' },
    { x: 36.5, z: -32.0, w: 11.5, d: 10.0, h: 11.5, tier: 2, kind: 'test_bunker' },
    // Flanking East/West rail-spur container yards & 3 outer destructible gantry cranes eliminating dead concrete flanks
    { x: -54.5, z: -10.0, w: 11.2, d: 9.8, h: 11.4, tier: 2, kind: 'container_stack' },
    { x: 54.5, z: -10.0, w: 11.2, d: 9.8, h: 11.4, tier: 2, kind: 'container_stack' },
    { x: -56.0, z: 6.5, w: 10.8, d: 9.4, h: 11.2, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: 56.0, z: 6.5, w: 10.8, d: 9.4, h: 11.2, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: -56.0, z: -30.0, w: 10.6, d: 10.6, h: 23.0, tier: 3, kind: 'gantry_crane', shadow: true },
    { x: 56.0, z: -30.0, w: 10.6, d: 10.6, h: 23.0, tier: 3, kind: 'gantry_crane', shadow: true },
    { x: 0.0, z: -54.0, w: 11.0, d: 10.6, h: 24.0, tier: 3, kind: 'gantry_crane', shadow: true },
  ],
};

/** @type {import('./arenas.js').ArenaSpec} */
export const HATCHERY_SPEC = {
  id: 'subterranean_hatchery',
  name: 'Subterranean Cloning Hatchery',
  shortName: 'Cloning Cavern',
  timeLabel: 'Bioluminescent Black-Site',
  hookLabel: '8 Pressurized Incubation Vats + Nutrient Trenches + Prototype Broods',
  accentHex: 0x56f598,
  lighting: {
    sunColor: 0xc8ffe4,
    sunIntensity: 2.15,
    sunPos: [34, 152, 28],
    hemiSky: 0x54d8a8,
    hemiGround: 0x1e1828,
    hemiIntensity: 1.12,
    fogRgb: [0.09, 0.16, 0.15],
    skyTopRgb: [0.04, 0.09, 0.1],
    coolRgb: [0.7, 0.98, 0.88],
    warmRgb: [1.05, 1.08, 0.86],
    stickerRgb: [0.88, 1.0, 0.9],
  },
  propCarHexes: [0xf0f5fb, 0x3ce882, 0xf2b632, 0x52dcff],
  propTreeHex: 0x5ec462,
  heliBodyKey: 'sapGreen',
  buildings: (() => {
    /** @type {import('./arenas.js').ArenaSpec['buildings']} */
    const list = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
      const r = i % 2 === 0 ? 23.5 : 37.5;
      list.push({
        x: +(Math.cos(a) * r).toFixed(1),
        z: +(Math.sin(a) * r).toFixed(1),
        w: 10.4,
        d: 10.4,
        h: 17.5,
        tier: 2,
        kind: 'cloning_vat',
        shadow: true,
        volatileKind: 'mint_acid',
      });
    }
    for (const [lx, lz] of [
      [-48, -24],
      [48, -24],
      [-48, 24],
      [48, 24],
      [-15, -48],
      [15, 48],
    ]) {
      list.push({ x: lx, z: lz, w: 11.6, d: 10.6, h: 14.5, tier: 2, kind: 'hatchery_manifold', shadow: true });
    }
    for (const [sx, sz] of [
      [-32.5, -7.5],
      [32.5, 7.5],
    ]) {
      list.push({ x: sx, z: sz, w: 8.4, d: 8.4, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' });
    }
    // 4 Tier-3 Cavern Bio-Reactors on `r = 65.5` diagonals
    for (const [bx, bz] of [
      [-46.3, -46.3],
      [46.3, -46.3],
      [-46.3, 46.3],
      [46.3, 46.3],
    ]) {
      list.push({ x: bx, z: bz, w: 12.8, d: 11.8, h: 24.0, tier: 3, kind: 'hatchery_manifold', shadow: true });
    }
    return list;
  })(),
};

/** @type {import('./arenas.js').ArenaSpec} */
export const STRAIT_BRIDGE_SPEC = {
  id: 'dmz_strait_bridge',
  name: 'DMZ Strait Suspension Bridge',
  shortName: 'Strait Bridge',
  timeLabel: 'Stormy Cold-War Twilight',
  hookLabel: 'Twin Suspension Towers + Flak Bastions + Deep Strait Channels',
  accentHex: 0xff7854,
  lighting: {
    sunColor: 0xffcb96,
    sunIntensity: 2.38,
    sunPos: [98, 96, 54],
    hemiSky: 0x6f8ec8,
    hemiGround: 0x222c3a,
    hemiIntensity: 1.08,
    fogRgb: [0.15, 0.2, 0.29],
    skyTopRgb: [0.07, 0.1, 0.18],
    coolRgb: [0.72, 0.8, 1.08],
    warmRgb: [1.16, 0.98, 0.82],
    stickerRgb: [0.98, 0.92, 0.84],
  },
  propCarHexes: [0xf2b632, 0x676d78, 0xc43c34, 0xe2edf6],
  propTreeHex: 0xd93d2e,
  heliBodyKey: 'craneRed',
  buildings: [
    // 4 Monumental Red-Steel Suspension Bridge Tower Legs flanking the 48u deck (`X = ±21.5, Z = ±25`)
    { x: -21.5, z: -25.0, w: 9.6, d: 9.6, h: 27.5, tier: 3, kind: 'suspension_pylon', shadow: true },
    { x: 21.5, z: -25.0, w: 9.6, d: 9.6, h: 27.5, tier: 3, kind: 'suspension_pylon', shadow: true },
    { x: -21.5, z: 25.0, w: 9.6, d: 9.6, h: 27.5, tier: 3, kind: 'suspension_pylon', shadow: true },
    { x: 21.5, z: 25.0, w: 9.6, d: 9.6, h: 27.5, tier: 3, kind: 'suspension_pylon', shadow: true },
    // Mid-Span DMZ Checkpoint Bunkers, Shock-Substations & Military Container Barricades
    { x: -15.5, z: 0.0, w: 10.0, d: 9.0, h: 10.5, tier: 2, kind: 'test_bunker', shadow: true },
    { x: 15.5, z: 0.0, w: 10.0, d: 9.0, h: 10.5, tier: 2, kind: 'test_bunker', shadow: true },
    { x: -15.0, z: -35.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -12.2, z: -20.5, w: 8.0, d: 7.6, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 12.2, z: 20.5, w: 8.0, d: 7.6, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 15.0, z: 35.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -13.5, z: 14.5, w: 8.8, d: 7.6, h: 8.2, tier: 1, kind: 'container_stack' },
    { x: 13.5, z: -14.5, w: 8.8, d: 7.6, h: 8.2, tier: 1, kind: 'container_stack' },
    { x: -18.5, z: -12.0, w: 6.2, d: 6.2, h: 15.0, tier: 1, kind: 'radar_mast' },
    { x: 18.5, z: 12.0, w: 6.2, d: 6.2, h: 15.0, tier: 1, kind: 'radar_mast' },
    // Northern & Southern Strait Approaches (`|Z|=50..66`): Fuel & Cryo Convoys + Checkpoint Bunkers
    { x: -14.0, z: 54.0, w: 8.6, d: 8.4, h: 8.2, tier: 1, kind: 'neon_diner', volatileKind: 'butter' },
    { x: 14.0, z: 54.0, w: 8.8, d: 8.4, h: 9.4, tier: 1, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: -14.0, z: -54.0, w: 8.8, d: 8.4, h: 9.4, tier: 1, kind: 'cryo_warehouse', volatileKind: 'frost' },
    { x: 14.0, z: -54.0, w: 8.6, d: 8.4, h: 8.2, tier: 1, kind: 'neon_diner', volatileKind: 'butter' },
    { x: -15.5, z: 68.0, w: 9.2, d: 8.2, h: 10.5, tier: 2, kind: 'container_stack' },
    { x: 15.5, z: -68.0, w: 9.2, d: 8.2, h: 10.5, tier: 2, kind: 'container_stack' },
  ],
};

/**
 * Build custom 3D ground & outer skyline for `coastal_agro_port`, `subterranean_hatchery`, or `dmz_strait_bridge`.
 * @param {KB.ArenaId} arenaId
 * @param {import('three').Group} root
 * @param {Array<{x:number, z:number, hw:number, hd:number}>} [staticColliders]
 */
export function buildCampaignTerrainA(arenaId, root, staticColliders) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (arenaId === 'coastal_agro_port') {
    // Southern Churning Dawn Surf (`Z > 36`) + Concrete Quay Apron + Northern Reactor Terrace!
    b.box('oceanDeep', 560, 1.0, 560, 0, -1.5, 0);
    b.box('oceanFoam', 190, 0.14, 4.2, 0, -0.82, 37.5);
    b.box('oceanFoam', 165, 0.1, 2.2, 0, -0.86, 46.0);
    b.box('dockDeck', 196, 2.2, 134, 0, -1.1, -29.0);
    b.box('dockEdge', 196, 0.7, 2.2, 0, 0.25, 36.8);
    b.box('craneYellow', 192, 0.12, 0.9, 0, 0.08, 34.8);
    // Mooring bollards & frost-rim caps along pier edge + painted quay lanes + winter snowdrifts flanking the cryo-yard
    for (let bx = -44; bx <= 44; bx += 11) {
      b.cyl('hullDark', 0.48, 0.56, 1.35, 8, bx, 0.72, 35.6);
      b.cyl('cryoWhite', 0.54, 0.54, 0.24, 8, bx, 1.42, 35.6);
      b.box('craneYellow', 1.1, 0.08, 2.4, bx, 0.09, 28.5);
    }
    for (const [sx, sz, sw] of [[-46, 14, 12], [46, 14, 12], [-44, -22, 14], [44, -22, 14]]) {
      b.tbox('cryoWhite', sw, 1.8, sw * 0.75, 0.35, 0.45, sx, 0.85, sz);
    }
    // Frosted Cryo-Pipelines running North-South from the Twin Desalination Towers
    for (const px of [-16.5, 16.5]) {
      b.box('cryoWhite', 1.4, 0.9, 54.0, px, 0.45, -6.0);
      b.gbox('cryoCyan', 1.5, 0.45, 0.2, 52.0, px, 0.96, -6.0);
    }
    // Outer Boreal Skyline: Jagged Snow-Capped Coastal Ridge, Distant Refinery Stacks & Moored Tanker Silhouettes (0 extra draw calls!)
    for (let i = -3; i <= 3; i++) {
      const mx = i * 42;
      const mh = 32 + ((Math.abs(i * 19) % 4) * 11);
      b.tbox('dockDeck', 46, mh, 34, 0.35, 0.45, mx, mh * 0.5 - 1, -112 - (Math.abs(i) % 2) * 16);
      b.tbox('cryoWhite', 20, mh * 0.34, 18, 0.25, 0.35, mx, mh * 0.85, -112 - (Math.abs(i) % 2) * 16);
    }
    for (const sx of [-98, -78, 78, 98]) {
      b.cyl('hullDark', 2.4, 3.4, 36, 8, sx, 18, -76);
      b.flex(5.0);
      b.gball('neonAmber', 1.95, 1.05, 0, sx, 37, -76);
      b.flex(0);
    }
    // East Breakwater Mole & 34u Red/White Striped Coastal Lighthouse with Strobing Beacon (0 extra draw calls!)
    b.box('dockDeck', 24, 3.0, 22, 64, -1.5, 47);
    b.box('oceanFoam', 28, 0.14, 26, 64, -0.84, 47);
    for (let lt = 0; lt < 5; lt++) {
      const rBot = 4.4 - lt * 0.38;
      const rTop = 4.02 - lt * 0.38;
      b.cyl(lt % 2 === 0 ? 'cryoWhite' : 'craneRed', rTop, rBot, 5.6, 10, 64, 4.5 + lt * 5.6, 54);
    }
    b.cyl('hullDark', 3.4, 3.1, 1.1, 10, 64, 30.2, 54);
    b.cyl('glass', 2.3, 2.3, 3.8, 10, 64, 32.6, 54);
    b.cyl('craneRed', 0.2, 3.0, 2.8, 10, 64, 35.8, 54);
    b.flex(5.0);
    b.gball('neonAmber', 2.25, 1.85, 0, 64, 32.6, 54);
    b.flex(0);
    // 3 Ship-to-Shore Red/Yellow Gantry Cranes flanking the outer docks
    for (const [gx, gz, dir] of [[-64, 16, 1], [-64, -20, 1], [64, -20, -1]]) {
      b.box('craneRed', 2.2, 26, 2.2, gx, 13, gz - 6);
      b.box('craneRed', 2.2, 26, 2.2, gx, 13, gz + 6);
      b.box('craneRed', 2.4, 2.2, 16, gx, 25, gz);
      b.box('craneYellow', 26, 1.8, 2.4, gx + dir * 6, 23.5, gz);
      b.box('steel', 0.6, 8.5, 0.6, gx + dir * 14, 18.5, gz);
      b.flex(5.0);
      b.gball('lanternRed', 2.0, 0.85, 0, gx, 27.2, gz);
      b.flex(0);
      staticColliders?.push({ x: gx, z: gz, hw: 2.0, hd: 7.2 });
    }
    staticColliders?.push({ x: 64, z: 54, hw: 4.5, hd: 4.5 });
    // Sloped-Bow Moored Icebreaker Tankers with Twin Funnels & Glowing Portholes
    /** @type {Array<[number, number, string]>} */
    const tankers = [[-96, 68, 'craneRed'], [96, 72, 'cryoWhite']];
    for (const [tx, tz, superC] of tankers) {
      b.box('hullDark', 16, 8, 42, tx, 2.5, tz);
      b.tbox('hullDark', 16, 7.5, 14, 0.32, 0.6, tx, 2.8, tz - 26);
      b.box('oceanFoam', 20, 0.14, 58, tx, -0.84, tz - 4);
      b.box(superC, 11, 6.5, 14, tx, 9.2, tz - 6);
      b.cyl('craneRed', 1.1, 1.4, 6.5, 8, tx - 2.6, 14.8, tz - 8);
      b.cyl('craneRed', 1.1, 1.4, 6.5, 8, tx + 2.6, 14.8, tz - 8);
      b.gbox('neonAmber', 1.85, 9.2, 1.4, 0.8, tx, 10.0, tz + 1.2);
      b.box('cryoWhite', 11, 3.6, 16, tx, 7.8, tz + 10);
    }
  } else if (arenaId === 'subterranean_hatchery') {
    // Dark Basalt Cavern Floor + Concentric Glowing Emerald Nutrient Channels!
    b.box('ironBlack', 520, 2.0, 520, 0, -1.0, 0);
    b.cyl('concreteDark', 66.0, 68.0, 0.24, 36, 0, 0.04, 0);
    b.gtorus('sapGreen', 1.65, 23.5, 0.34, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 36);
    b.gtorus('domeGlow', 1.55, 37.5, 0.34, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 40);
    b.gtorus('neonAmber', 1.5, 10.5, 0.26, 0, 0.2, 0, Math.PI * 0.5, 0, 0, 24);
    // 4 Animated Class-10 Bioluminescent Coolant Trenches between the Vat Rings (0 extra draw calls!)
    b.flex(8.0);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5 + Math.PI * 0.25;
      b.box('jadeWater', 16.0, 0.12, 5.2, Math.cos(a) * 30.5, 0.15, Math.sin(a) * 30.5, 0, -a + Math.PI * 0.5, 0);
    }
    b.flex(0);
    // 8 Radial Nutrient Drainage Grates linking every Cloning Vat -> Central Bio-Sump + Pulsing Egg-Pod Clusters!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
      const rLen = i % 2 === 0 ? 22.0 : 36.0;
      const mx = Math.cos(a) * (rLen * 0.5);
      const mz = Math.sin(a) * (rLen * 0.5);
      b.box('ironBlack', 1.6, 0.12, rLen, mx, 0.1, mz, 0, Math.atan2(mx, mz), 0);
      b.gbox('sapGreen', 1.6, 0.55, 0.09, rLen - 3.0, mx, 0.18, mz, 0, Math.atan2(mx, mz), 0);
      const ex = Math.cos(a + 0.22) * 16.5;
      const ez = Math.sin(a + 0.22) * 16.5;
      b.flex(6.0);
      b.gball('domeGlow', 1.75, 0.78, 0, ex, 0.72, ez);
      b.flex(0);
    }
    // Outer Class-10 Bioluminescent Coolant Moat Ring (`r = 58..63u`) spanned by 4 Grated Catwalk Bridges + Basalt Stalagmites!
    b.flex(8.0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      b.box('jadeWater', 34.0, 0.14, 6.2, Math.cos(a) * 60.5, 0.14, Math.sin(a) * 60.5, 0, -a + Math.PI * 0.5, 0);
    }
    b.flex(0);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      b.box('steel', 8.5, 0.28, 9.0, Math.cos(a) * 60.5, 0.24, Math.sin(a) * 60.5, 0, -a + Math.PI * 0.5, 0);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = Math.cos(a) * 84;
      const pz = Math.sin(a) * 84;
      b.cyl('concreteDark', 4.5, 6.8, 34.0, 7, px, 16.0, pz);
      b.cone('ironBlack', 4.8, 18.0 + (i % 3) * 7.0, 5, Math.cos(a + 0.19) * 80, 9.0, Math.sin(a + 0.19) * 80);
      if (i % 2 === 0) {
        // Sloped subterranean cavern rib buttress framing the vault perimeter + strobing quarantine beacon
        b.box('hullDark', 4.0, 4.2, 22.0, Math.cos(a) * 74, 24.0, Math.sin(a) * 74, 0.35, -a + Math.PI * 0.5, 0);
        b.gbox('sapGreen', 1.5, 1.4, 8.5, 1.4, Math.cos(a) * 79, 8.0, Math.sin(a) * 79);
        b.flex(5.0);
        b.gball('neonAmber', 2.0, 0.85, 0, Math.cos(a) * 72, 16.5, Math.sin(a) * 72);
        b.flex(0);
      }
      staticColliders?.push({ x: px, z: pz, hw: 5.5, hd: 5.5 });
    }
  } else if (arenaId === 'dmz_strait_bridge') {
    // Deep Churning Strait Water (`|X| > 24.5`) + 49u-Wide Armored Military Suspension Bridge Span (`Z in [-180..+180]`)!
    b.box('oceanDeep', 580, 1.2, 580, 0, -1.55, 0);
    b.box('dockDeck', 49.0, 2.6, 260.0, 0, -1.1, 0);
    b.box('dockEdge', 1.8, 1.15, 260.0, -23.8, 0.45, 0);
    b.box('dockEdge', 1.8, 1.15, 260.0, 23.8, 0.45, 0);
    b.box('craneYellow', 0.55, 0.08, 240.0, -0.8, 0.22, 0);
    b.box('craneYellow', 0.55, 0.08, 240.0, 0.8, 0.22, 0);
    // Asphalt lane dashes, steel expansion joints, DMZ border chevron bar, and sea-foam wakes around piers!
    for (let z = -72; z <= 72; z += 12) {
      b.box('whiteSteel', 0.34, 0.06, 5.2, -10.5, 0.22, z);
      b.box('whiteSteel', 0.34, 0.06, 5.2, 10.5, 0.22, z);
      if (z % 24 === 0) b.box('steel', 46.4, 0.08, 0.75, 0, 0.23, z);
    }
    b.box('craneRed', 45.6, 0.09, 1.4, 0, 0.24, 0);
    b.box('craneYellow', 45.6, 0.09, 0.55, 0, 0.25, -1.1);
    b.box('craneYellow', 45.6, 0.09, 0.55, 0, 0.25, 1.1);
    // Overhead Tier-1 DMZ Border Checkpoint Archway at `Z = 0` (+0 DC)
    for (const ax of [-22.4, 22.4]) b.box('steel', 1.6, 15.5, 2.2, ax, 7.75, 0);
    b.box('hullDark', 46.8, 2.2, 2.6, 0, 15.8, 0);
    b.gbox('lanternRed', 1.9, 12.0, 0.45, 2.8, 0, 15.8, 0);
    for (const [wx, wz] of [[-25, -25], [25, -25], [-25, 25], [25, 25]]) {
      b.torus('oceanFoam', 7.2, 0.75, wx, -0.88, wz, Math.PI * 0.5, 0, 0, 14);
    }
    // True Multi-Segment Catenary Main Suspension Cables + Vertical Hangers + Distant Burning Coastlines & Strait Destroyers!
    for (const sx of [-23.2, 23.2]) {
      for (let seg = -7; seg <= 6; seg++) {
        const z0 = seg * 12;
        const z1 = (seg + 1) * 12;
        const zm = (z0 + z1) * 0.5;
        const sag = (z) => {
          const dN = Math.abs(Math.abs(z) - 25.0);
          return Math.max(8.5, 29.0 - dN * 0.42 + (dN * dN) * 0.0045);
        };
        const y0 = sag(z0);
        const y1 = sag(z1);
        const ym = (y0 + y1) * 0.5;
        const pitch = Math.atan2(y1 - y0, 12.0);
        b.box('craneRed', 0.72, 0.72, 12.6, sx, ym, zm, -pitch, 0, 0);
        if (Math.abs(zm) < 76 && seg % 2 === 0) {
          b.box('steel', 0.24, ym, 0.24, sx, ym * 0.5, zm);
        }
      }
    }
    // Soaring Twin Red-Steel Suspension Tower Portal Arches (`Z = +-25`, `X = +-27.8`, `Y = -1.5..50`) + Aviation Strobes!
    for (const tz of [-25.0, 25.0]) {
      for (const tx of [-27.8, 27.8]) {
        b.box('craneRed', 3.4, 51.5, 4.2, tx, 24.25, tz);
        b.box('hullDark', 4.6, 5.0, 5.6, tx, 1.0, tz);
        b.flex(5.0);
        b.gball('lanternRed', 2.2, 1.05, 0, tx, 50.8, tz);
        b.flex(0);
      }
      b.box('craneRed', 56.0, 2.6, 3.2, 0, 34.0, tz);
      b.box('craneRed', 56.0, 3.0, 3.4, 0, 44.5, tz);
      b.box('steel', 53.0, 0.85, 1.2, 0, 39.2, tz, 0, 0, 0.19);
      b.box('steel', 53.0, 0.85, 1.2, 0, 39.2, tz, 0, 0, -0.19);
    }
    // Guardrail Sodium Streetlamps along both bridge parapets
    for (let lz = -60; lz <= 60; lz += 24) {
      for (const lx of [-23.8, 23.8]) {
        b.cyl('steel', 0.24, 0.34, 7.6, 6, lx, 4.2, lz);
        b.gball('neonAmber', 1.75, 0.52, 0, lx - Math.sign(lx) * 0.8, 8.1, lz);
      }
    }
    // Distant Smoldering Strait Fortresses & Patrol Destroyers with Deck Turrets in the Churning Water (`|X| > 64`)
    for (const [dx, dz, yaw] of [[-78, -32, 0.25], [82, 28, -0.32], [-96, 54, 0.12], [94, -56, -0.2]]) {
      b.box('hullDark', 9.5, 5.5, 36.0, dx, 1.6, dz, 0, yaw, 0);
      b.box('oceanFoam', 11.5, 0.14, 42.0, dx, -0.84, dz, 0, yaw, 0);
      b.box('steel', 6.0, 7.5, 11.0, dx, 7.5, dz, 0, yaw, 0);
      b.box('hullDark', 3.4, 2.4, 4.2, dx, 5.4, dz - 10.5, 0, yaw, 0);
      b.cyl('steel', 0.28, 0.34, 6.2, 6, dx, 6.0, dz - 14.5, Math.PI * 0.45, yaw, 0);
      b.flex(5.0);
      b.gball('neonAmber', 1.95, 1.1, 0, dx, 12.2, dz);
      b.flex(0);
    }
    for (const cz of [-148, 148]) {
      b.box('concreteDark', 240, 24, 34, 0, 11, cz);
      b.gbox('lanternRed', 1.85, 22, 3.2, 4, -56, 22, cz - Math.sign(cz) * 16);
      b.gbox('neonAmber', 1.85, 22, 3.2, 4, 56, 22, cz - Math.sign(cz) * 16);
    }
  }

  const grp = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(grp);
}

// @ts-check
/**
 * Campaign Settings Part A — Courses 2, 3 & 4 (`src/world/campaign-arenas-a.js`):
 *  - `coastal_agro_port`     (Course 2: Linear Boreal Coastal Desalination & Grain-Silo Siege Corridor)
 *  - `subterranean_hatchery` (Course 3: Underground Cloning Vat & Bioluminescent Incubation Cavern)
 *  - `dmz_strait_bridge`     (Course 4: Stormy Militarized DMZ Strait Suspension Bridge)
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from './arena-arch.js';

const KINDS_A = new Set(['seawall_gate', 'desalination_tower', 'cloning_vat', 'suspension_pylon']);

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
      b.cyl('steel', 0.45, 0.55, h * 0.36, 8, sx * w * 0.32, h * 0.84, 0);
      b.gball('cryoCyan', 1.85, 0.48, 0, sx * w * 0.32, h + 0.25, 0);
    }
  } else if (kind === 'desalination_tower') {
    // Towering Boreal Desalination Condenser Silo + Cryo-Distillation Pipes
    b.box('concreteDark', w, 1.8, d, 0, 0.9, 0);
    for (const sx of [-0.24, 0.24]) {
      b.cyl('cryoWhite', w * 0.21, w * 0.24, h * 0.82, 12, sx * w, 1.8 + h * 0.41, 0);
      b.torus('craneYellow', w * 0.23, 0.22, sx * w, h * 0.52, 0, Math.PI * 0.5, 0, 0, 12);
      b.gball('cryoCyan', 1.75, w * 0.16, 0, sx * w, 1.8 + h * 0.85, 0);
    }
    b.box('steel', w * 0.82, 1.2, d * 0.42, 0, h * 0.68, 0);
    b.gbox('cryoCyan', 1.55, w * 0.72, 0.34, d * 0.46, 0, h * 0.68, 0);
  } else if (kind === 'cloning_vat') {
    // Glowing 45m Emerald-and-Gold Subterranean Cloning Incubation Cylinder
    b.cyl('ironBlack', w * 0.48, w * 0.52, 1.8, 12, 0, 0.9, 0);
    b.cyl('domeGlass', w * 0.41, w * 0.41, h * 0.74, 12, 0, 1.8 + h * 0.37, 0);
    b.gball('sapGreen', 1.9, w * 0.25, 1, 0, 1.8 + h * 0.38, 0, 0.85, 1.45, 0.85);
    b.cyl('ironBlack', w * 0.46, w * 0.44, 1.5, 12, 0, 1.8 + h * 0.76, 0);
    b.gtorus('domeGlow', 1.7, w * 0.44, 0.18, 0, 1.9, 0, Math.PI * 0.5, 0, 0, 12);
    b.gtorus('neonAmber', 1.6, w * 0.44, 0.18, 0, 1.8 + h * 0.74, 0, Math.PI * 0.5, 0, 0, 12);
  } else if (kind === 'suspension_pylon') {
    // Towering Red-Steel Military Suspension Bridge Pylon Leg & Cross-Bracing
    b.box('dockConcrete', w * 1.08, 2.4, d * 1.08, 0, 1.2, 0);
    b.box('craneRed', w * 0.76, h * 0.88, d * 0.76, 0, 2.4 + h * 0.44, 0);
    b.box('steel', w * 0.92, 0.9, d * 0.92, 0, h * 0.52, 0);
    b.box('steel', w * 0.92, 0.9, d * 0.92, 0, h * 0.82, 0);
    b.gball('neonAmber', 2.0, 0.65, 0, 0, 2.4 + h * 0.92, 0);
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
    { x: -12.5, z: -2.0, w: 10.2, d: 9.2, h: 9.8, tier: 1, kind: 'container_stack' },
    { x: 12.5, z: -2.0, w: 10.2, d: 9.2, h: 9.8, tier: 1, kind: 'container_stack' },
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
      [-44, -22],
      [44, -22],
      [-44, 22],
      [44, 22],
      [0, -48],
      [0, 48],
    ]) {
      list.push({ x: lx, z: lz, w: 12.0, d: 11.0, h: 15.0, tier: 2, kind: 'agri_lab', shadow: true });
    }
    for (const [sx, sz] of [
      [-28, 0],
      [28, 0],
    ]) {
      list.push({ x: sx, z: sz, w: 8.4, d: 8.4, h: 8.0, tier: 1, kind: 'power_substation', volatileKind: 'shock' });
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
    { x: -16.5, z: -44.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 16.5, z: -44.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -16.5, z: 44.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: 16.5, z: 44.0, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
    { x: -13.5, z: 14.5, w: 8.8, d: 7.6, h: 8.2, tier: 1, kind: 'container_stack' },
    { x: 13.5, z: -14.5, w: 8.8, d: 7.6, h: 8.2, tier: 1, kind: 'container_stack' },
    { x: -18.5, z: -12.0, w: 6.2, d: 6.2, h: 15.0, tier: 1, kind: 'radar_mast' },
    { x: 18.5, z: 12.0, w: 6.2, d: 6.2, h: 15.0, tier: 1, kind: 'radar_mast' },
  ],
};

/**
 * Build custom 3D ground & outer skyline for `coastal_agro_port`, `subterranean_hatchery`, or `dmz_strait_bridge`.
 * @param {KB.ArenaId} arenaId
 * @param {import('three').Group} root
 */
export function buildCampaignTerrainA(arenaId, root) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (arenaId === 'coastal_agro_port') {
    // Southern Churning Dawn Surf (`Z > 36`) + Concrete Quay Apron + Northern Reactor Terrace!
    b.box('oceanDeep', 560, 1.0, 560, 0, -1.5, 0);
    b.box('oceanFoam', 190, 0.14, 4.2, 0, -0.82, 37.5);
    b.box('dockDeck', 196, 2.2, 134, 0, -1.1, -29.0);
    b.box('dockEdge', 196, 0.7, 2.2, 0, 0.25, 36.8);
    b.box('craneYellow', 192, 0.12, 0.9, 0, 0.08, 34.8);
    // Frosted Cryo-Pipelines running North-South from the Twin Desalination Towers
    for (const px of [-16.5, 16.5]) {
      b.box('cryoWhite', 1.4, 0.9, 54.0, px, 0.45, -6.0);
      b.gbox('cryoCyan', 1.5, 0.45, 0.2, 52.0, px, 0.96, -6.0);
    }
  } else if (arenaId === 'subterranean_hatchery') {
    // Dark Basalt Cavern Floor + Concentric Glowing Emerald Nutrient Channels!
    b.box('ironBlack', 520, 2.0, 520, 0, -1.0, 0);
    b.cyl('concreteDark', 66.0, 68.0, 0.24, 36, 0, 0.04, 0);
    b.gtorus('sapGreen', 1.65, 23.5, 0.34, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 36);
    b.gtorus('domeGlow', 1.55, 37.5, 0.34, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 40);
    b.gtorus('neonAmber', 1.5, 10.5, 0.26, 0, 0.2, 0, Math.PI * 0.5, 0, 0, 24);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.cyl('concreteDark', 4.5, 6.8, 34.0, 7, Math.cos(a) * 84, 16.0, Math.sin(a) * 84);
    }
  } else if (arenaId === 'dmz_strait_bridge') {
    // Deep Churning Strait Water (`|X| > 24.5`) + 49u-Wide Armored Military Suspension Bridge Span (`Z in [-180..+180]`)!
    b.box('oceanDeep', 580, 1.2, 580, 0, -1.55, 0);
    b.box('dockDeck', 49.0, 2.6, 260.0, 0, -1.1, 0);
    b.box('dockEdge', 1.8, 1.15, 260.0, -23.8, 0.45, 0);
    b.box('dockEdge', 1.8, 1.15, 260.0, 23.8, 0.45, 0);
    b.box('craneYellow', 0.55, 0.08, 240.0, -0.8, 0.22, 0);
    b.box('craneYellow', 0.55, 0.08, 240.0, 0.8, 0.22, 0);
    // Overhead Red Main Suspension Cables draping outside `X = ±23.2`
    for (const sx of [-23.2, 23.2]) {
      b.box('craneRed', 0.65, 0.65, 160.0, sx, 24.5, 0);
    }
  }

  const grp = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  grp.updateMatrixWorld(true);
  grp.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(grp);
}

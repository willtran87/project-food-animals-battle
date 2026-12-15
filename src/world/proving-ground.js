// @ts-check
/**
 * Course 1 Campaign Setting: Atoll Proving Ground (`src/world/proving-ground.js`).
 * Sun-bleached coral & concrete weapons-testing crater ringed by outer atoll reef water,
 * painted bullseye blast-yield rings, brutalist Ministry observation bunkers, stenciled
 * pre-fab civil-defense mock town blocks, blast-gauge radar masts & high-voltage collar pylons.
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { ARENA_PAL } from './arena-arch.js';

const PROVING_KINDS = new Set(['test_bunker', 'mock_block', 'radar_mast']);

/** @param {string} kind */
export function isProvingGroundStructure(kind) {
  return PROVING_KINDS.has(kind);
}

/**
 * Stamp bespoke 3D destructible military proving-ground structures (`test_bunker`, `mock_block`, `radar_mast`).
 * @param {Builder} b
 * @param {{ w:number, d:number, h:number, kind:string }} spec
 * @param {number} [ox=0]
 * @param {number} [oz=0]
 */
export function stampProvingGroundStructure(b, spec, ox = 0, oz = 0) {
  const { w, d, h, kind } = spec;
  b.at(ox, 0, oz, 0);

  if (kind === 'test_bunker') {
    // Sloped reinforced brutalist Ministry Observation Bunker with armored blast-visor & roof radar dish
    b.box('dockConcrete', w, h * 0.48, d, 0, h * 0.24, 0);
    b.rbox('concreteDark', w * 0.9, h * 0.42, d * 0.86, 0, h * 0.66, 0, 0.25);
    // Dark recessed observation blast-glass slit + glowing green telemetry screens inside
    b.box('ironBlack', w * 0.78, h * 0.16, d * 0.94, 0, h * 0.64, 0);
    b.gbox('domeGlow', 1.5, w * 0.68, h * 0.08, d * 0.96, 0, h * 0.64, 0);
    // Roof rangefinder turret & hazard stripe band (Tier-3 Control Tower adds elevated spire & array!)
    b.box('craneYellow', w * 0.96, 0.28, d * 0.92, 0, h * 0.46, 0);
    if (h >= 20) {
      b.box('concreteDark', w * 0.56, h * 0.34, d * 0.56, 0, h * 0.96, 0);
      b.gbox('cryoCyan', 1.75, w * 0.58, 0.55, d * 0.58, 0, h * 1.05, 0);
      b.cyl('steel', 0.22, 0.38, 4.6, 6, 0, h * 1.24, 0);
      b.gball('neonAmber', 2.0, 0.55, 0, 0, h * 1.38, 0);
    } else {
      b.cyl('steel', 0.9, 1.2, h * 0.18, 8, w * 0.18, h * 0.95, 0);
      b.gball('neonAmber', 1.8, 0.44, 0, -w * 0.24, h * 0.98, 0);
    }
  } else if (kind === 'mock_block') {
    // Unpainted pre-fab concrete Civil-Defense Mock Apartment Block with painted bullseye yield-target plates!
    b.box('marbleWarm', w, h, d, 0, h * 0.5, 0);
    b.box('dockConcrete', w * 1.03, 0.45, d * 1.03, 0, h + 0.2, 0);
    const floors = Math.max(2, Math.min(5, Math.round(h / 3.2)));
    for (let f = 0; f < floors; f++) {
      const fy = (f + 0.55) * (h / floors);
      b.box('ironBlack', w * 0.78, 0.72, d * 1.02, 0, fy, 0);
      b.box('ironBlack', w * 1.02, 0.72, d * 0.78, 0, fy, 0);
    }
    // High-contrast red-and-yellow blast-yield target bullseye bolted on front/back faces
    const ty = h * 0.54;
    b.box('craneRed', w * 0.42, w * 0.42, d * 1.05, 0, ty, 0);
    b.box('craneYellow', w * 0.24, w * 0.24, d * 1.06, 0, ty, 0);
    b.box('craneRed', w * 1.05, d * 0.42, d * 0.42, 0, ty, 0);
    b.box('craneYellow', w * 1.06, d * 0.24, d * 0.24, 0, ty, 0);
  } else if (kind === 'radar_mast') {
    // Steel blast-pressure telemetry & camera tower
    b.box('concreteDark', w * 0.86, 1.4, d * 0.86, 0, 0.7, 0);
    b.box('craneYellow', w * 0.9, 0.24, d * 0.9, 0, 1.45, 0);
    b.cyl('steel', 0.65, 1.35, h * 0.78, 6, 0, 1.4 + h * 0.39, 0);
    b.box('craneRed', w * 0.72, 0.42, 0.42, 0, h * 0.58, 0);
    b.box('whiteSteel', w * 0.62, h * 0.16, 0.5, 0, h * 0.88, 0);
    b.gball('neonAmber', 2.0, 0.52, 0, 0, h + 0.45, 0);
  }
}

/** @type {Array<{x:number, z:number, w:number, d:number, h:number, tier:1|2|3, kind:string, shadow?:boolean, volatileKind?: KB.HazardKind | 'shock'}>} */
export const ATOLL_BUILDINGS = [
  // Central Bullseye Mock Town Cluster ("Mock Blocks A–F" staged inside the painted yield rings!)
  { x: -13.5, z: 11.5, w: 8.8, d: 8.8, h: 10.5, tier: 1, kind: 'mock_block', shadow: true },
  { x: 13.5, z: 11.5, w: 8.8, d: 8.8, h: 11.2, tier: 1, kind: 'mock_block', shadow: true },
  { x: -16.5, z: -8.5, w: 9.6, d: 9.2, h: 13.4, tier: 2, kind: 'mock_block', shadow: true },
  { x: 16.5, z: -8.5, w: 9.6, d: 9.2, h: 13.4, tier: 2, kind: 'mock_block', shadow: true },
  { x: 0.0, z: -13.5, w: 10.6, d: 9.6, h: 15.2, tier: 2, kind: 'mock_block', shadow: true },
  { x: -29.0, z: 2.0, w: 8.6, d: 8.6, h: 10.2, tier: 1, kind: 'mock_block' },
  { x: 29.0, z: 2.0, w: 8.6, d: 8.6, h: 10.2, tier: 1, kind: 'mock_block' },

  // Blast-Gauge Radar Telemetry Masts flanking the inner bullseye
  { x: -24.5, z: 21.5, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast', shadow: true },
  { x: 24.5, z: 21.5, w: 6.4, d: 6.4, h: 16.0, tier: 1, kind: 'radar_mast', shadow: true },
  { x: -25.5, z: -23.5, w: 6.4, d: 6.4, h: 16.5, tier: 1, kind: 'radar_mast', shadow: true },
  { x: 25.5, z: -23.5, w: 6.4, d: 6.4, h: 16.5, tier: 1, kind: 'radar_mast', shadow: true },

  // 4 High-Voltage Collar Calibration Substations (`volatileKind: 'shock'`)
  { x: -35.5, z: 16.5, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
  { x: 35.5, z: 16.5, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
  { x: -35.5, z: -16.5, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },
  { x: 35.5, z: -16.5, w: 8.4, d: 8.4, h: 7.8, tier: 1, kind: 'power_substation', volatileKind: 'shock' },

  // Perimeter Reinforced Ministry Observation Bunkers & Staging Supply Stacks (`r ~ 49..56u`)
  { x: -22.0, z: 48.5, w: 13.5, d: 10.2, h: 11.8, tier: 2, kind: 'test_bunker', shadow: true },
  { x: 22.0, z: 48.5, w: 13.5, d: 10.2, h: 11.8, tier: 2, kind: 'test_bunker', shadow: true },
  { x: -49.5, z: -12.5, w: 10.4, d: 13.0, h: 12.2, tier: 2, kind: 'test_bunker', shadow: true },
  { x: 49.5, z: 12.5, w: 10.4, d: 13.0, h: 12.2, tier: 2, kind: 'test_bunker', shadow: true },
  { x: -22.5, z: -49.5, w: 12.6, d: 10.0, h: 11.5, tier: 2, kind: 'container_stack' },
  { x: 22.5, z: -49.5, w: 12.6, d: 10.0, h: 11.5, tier: 2, kind: 'container_stack' },
  { x: -42.0, z: 36.0, w: 9.8, d: 9.2, h: 9.0, tier: 1, kind: 'transit_shed' },
  { x: 42.0, z: 36.0, w: 9.8, d: 9.2, h: 9.0, tier: 1, kind: 'transit_shed' },
  { x: -35.5, z: -28.0, w: 10.8, d: 9.8, h: 11.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  { x: 35.5, z: -28.0, w: 10.8, d: 9.8, h: 11.8, tier: 2, kind: 'cryo_warehouse', volatileKind: 'frost' },
  // Outer Coral-Rim Seawall Bunkers & Radar Masts (`r = 65u` — Destructible Perimeter!)
  { x: 0.0, z: -65.0, w: 15.0, d: 9.5, h: 23.0, tier: 3, kind: 'test_bunker', shadow: true },
  { x: 0.0, z: 65.0, w: 15.0, d: 8.5, h: 9.8, tier: 2, kind: 'test_bunker' },
  { x: -65.0, z: 0.0, w: 8.5, d: 15.0, h: 9.8, tier: 2, kind: 'test_bunker' },
  { x: 65.0, z: 0.0, w: 8.5, d: 15.0, h: 9.8, tier: 2, kind: 'test_bunker' },
  { x: -46.0, z: -46.0, w: 7.0, d: 7.0, h: 17.5, tier: 1, kind: 'radar_mast' },
  { x: 46.0, z: -46.0, w: 7.0, d: 7.0, h: 17.5, tier: 1, kind: 'radar_mast' },
  { x: -46.0, z: 46.0, w: 7.0, d: 7.0, h: 17.5, tier: 1, kind: 'radar_mast' },
  { x: 46.0, z: 46.0, w: 7.0, d: 7.0, h: 17.5, tier: 1, kind: 'radar_mast' },
];

/** @type {import('./arenas.js').ArenaSpec} */
export const ATOLL_ARENA_SPEC = {
  id: /** @type {const} */ ('atoll_proving_ground'),
  name: 'Atoll Proving Ground',
  shortName: 'Atoll Crater',
  timeLabel: 'High-Noon Weapons Trial',
  hookLabel: 'Ministry Blast-Yield Rings + Mock Civil-Defense Blocks + Collar Substations',
  accentHex: 0xffc94a,
  lighting: {
    sunColor: 0xfff1cc,
    sunIntensity: 2.72,
    sunPos: [88, 148, 66],
    hemiSky: 0x9ee2ff,
    hemiGround: 0x6b563c,
    hemiIntensity: 1.22,
    fogRgb: [0.29, 0.43, 0.47],
    skyTopRgb: [0.15, 0.28, 0.42],
    coolRgb: [0.76, 0.86, 1.02],
    warmRgb: [1.15, 1.04, 0.86],
    stickerRgb: [1.0, 0.95, 0.82],
  },
  propCarHexes: [0xf2b632, 0x676d78, 0xe08e26, 0xf0f5fb],
  propTreeHex: 0xd93d2e,
  heliBodyKey: 'craneYellow',
  buildings: ATOLL_BUILDINGS,
};

/**
 * Build the sun-bleached coral/concrete Atoll Proving Ground floor, painted blast-yield rings,
 * South Release Cradle Pad, North Specimen Drop-Pad, and outer reef blast-berm seawalls.
 * @param {import('three').Group} root
 * @param {Array<{x:number, z:number, hw:number, hd:number}>} [staticColliders]
 */
export function buildProvingGroundTerrainAndSkyline(root, staticColliders) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  // Outer Turquoise Atoll Reef Lagoon, Surf Foam Ring + Raised Circular Coral-Sandstone Proving Crater (`r = 74u`)
  b.box('riverAqua', 580, 1.0, 580, 0, -1.85, 0);
  b.torus('oceanFoam', 80.5, 1.35, 0, -1.18, 0, Math.PI * 0.5, 0, 0, 44);
  b.cyl('sandstone', 78.0, 81.5, 1.8, 40, 0, -0.9, 0);
  b.cyl('marbleWarm', 64.0, 65.0, 0.14, 40, 0, 0.02, 0);
  b.cyl('dockConcrete', 52.0, 52.5, 0.16, 40, 0, 0.04, 0);

  // Power Conduits connecting all 4 Collar Calibration Substations `(±35.5, ±16.5)` -> Central Telemetry Relay `(0, 0)`!
  for (const [sx, sz] of [[-35.5, 16.5], [35.5, 16.5], [-35.5, -16.5], [35.5, -16.5]]) {
    const len = Math.hypot(sx, sz);
    const yaw = Math.atan2(sx, sz);
    b.box('concreteDark', 1.35, 0.14, len, sx * 0.5, 0.09, sz * 0.5, 0, yaw, 0);
    b.gbox('neonCyan', 1.55, 0.42, 0.08, len - 2.0, sx * 0.5, 0.17, sz * 0.5, 0, yaw, 0);
  }
  // Scorched Calibration Blast Marks with flickering ember cores across the outer testing ring
  for (const [cx, cz, r] of [[-22, 34, 4.2], [26, 32, 3.8], [-32, -26, 4.8], [30, -28, 4.4]]) {
    b.cyl('concreteDark', r, r * 1.15, 0.08, 10, cx, 0.06, cz);
    b.flex(6.0);
    b.gball('neonAmber', 1.75, r * 0.26, 0, cx, 0.12, cz, 1.2, 0.25, 1.2);
    b.flex(0);
  }

  // Concentric Painted Blast-Yield Measurement Bullseye Rings (`r = 14, 28, 42u`) + Crosshair Axes
  b.torus('craneRed', 14.0, 0.36, 0, 0.1, 0, Math.PI * 0.5, 0, 0, 32);
  b.torus('whiteSteel', 28.0, 0.34, 0, 0.1, 0, Math.PI * 0.5, 0, 0, 40);
  b.torus('craneYellow', 42.0, 0.42, 0, 0.1, 0, Math.PI * 0.5, 0, 0, 44);
  b.box('whiteSteel', 82.0, 0.05, 0.55, 0, 0.09, 0);
  b.box('whiteSteel', 0.55, 0.05, 82.0, 0, 0.09, 0);

  // South Asset Release Cradle Pad (`(0, 36.0)`) framed with angled steel blast-deflector shields & hydraulic clamp pylons
  b.cyl('concreteDark', 9.2, 9.8, 0.36, 12, 0, 0.18, 36.0);
  b.torus('craneYellow', 8.8, 0.32, 0, 0.36, 36.0, Math.PI * 0.5, 0, 0, 12);
  b.gtorus('neonCyan', 1.55, 7.2, 0.16, 0, 0.38, 36.0, Math.PI * 0.5, 0, 0, 12);
  for (const side of [-1, 1]) {
    b.box('steel', 1.6, 4.2, 5.4, side * 10.6, 2.0, 36.0, 0, 0, -side * 0.26);
    b.box('craneYellow', 1.7, 0.45, 5.5, side * 10.2, 3.8, 36.0, 0, 0, -side * 0.26);
    b.gball('neonCyan', 1.8, 0.38, 0, side * 10.0, 4.3, 36.0);
    staticColliders?.push({ x: side * 10.6, z: 36.0, hw: 1.2, hd: 2.8 });
  }

  // North Foreign Specimen Drop-Pad & Prototype Holding Apron (`(0, -36.5)`)
  b.box('concreteDark', 22.0, 0.32, 14.0, 0, 0.16, -36.5);
  b.box('craneRed', 22.4, 0.08, 0.75, 0, 0.33, -29.6);
  b.box('craneRed', 22.4, 0.08, 0.75, 0, 0.33, -43.4);
  b.gtorus('neonAmber', 1.5, 6.4, 0.16, 0, 0.35, -36.5, Math.PI * 0.5, 0, 0, 16);

  const ground = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  ground.updateMatrixWorld(true);
  ground.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(ground);

  // Distant Outer Reef Breakwater Berm & Radar Beacons (`r = 104u`, far out in the lagoon water)
  const sb = new Builder(ARENA_PAL);
  sb.inlineGlow = true;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = Math.cos(a) * 104;
    const z = Math.sin(a) * 104;
    sb.at(x, 0, z, -a + Math.PI * 0.5);
    sb.box('dockConcrete', 22.0, 6.5, 5.5, 0, 2.6, 0);
    sb.box('craneYellow', 22.2, 0.45, 5.7, 0, 5.6, 0);
    if (i % 2 === 0) {
      sb.cyl('steel', 0.8, 1.4, 22.0, 6, 0, 14.0, 0);
      sb.flex(5.0);
      sb.gball('neonAmber', 2.0, 0.9, 0, 0, 25.5, 0);
      sb.flex(0);
    }
  }
  // 4 Volcanic Coral Sea-Stack Islets with Palm Crowns + NW Ministry Telemetry Barge in the Outer Turquoise Lagoon (0 extra draw calls!)
  for (const [ix, iz, ir, ih] of [[-116, -68, 14, 16], [114, -74, 16, 20], [-118, 66, 13, 14], [116, 78, 15, 17]]) {
    sb.at(ix, 0, iz, 0);
    sb.torus('oceanFoam', ir * 1.12, 0.9, 0, -1.15, 0, Math.PI * 0.5, 0, 0, 16);
    sb.cyl('sandstone', ir * 0.82, ir, 3.4, 10, 0, -0.2, 0);
    sb.tbox('concreteDark', ir * 0.95, ih, ir * 0.85, 0.32, 0.36, 0, ih * 0.5 + 0.5, 0);
    sb.cyl('wood', 0.45, 0.65, 8.5, 6, ir * 0.35, 5.2, 0, 0, 0, -0.22);
    sb.ball('turfBright', 4.2, 1, ir * 0.42, 9.6, 0, 1.4, 0.52, 1.4);
  }
  sb.at(-96, 0, -34, 0.42);
  sb.box('hullDark', 11.0, 4.2, 28.0, 0, 1.2, 0);
  sb.box('oceanFoam', 13.5, 0.14, 32.0, 0, -1.05, 0);
  sb.box('dockConcrete', 9.4, 0.45, 24.0, 0, 3.5, 0);
  sb.cyl('whiteSteel', 3.4, 3.8, 3.2, 10, 0, 5.2, -3.5);
  sb.flex(5.0);
  sb.gball('neonCyan', 2.0, 0.85, 0, 0, 7.6, -3.5);
  sb.flex(0);
  // Moored Atlantic Agro-Defense Telemetry Cruiser floating out in the turquoise outer reef lagoon (`(94, 22)`)
  sb.at(94, 0, 22, -0.35);
  sb.tbox('hullDark', 12.0, 5.4, 38.0, 0.65, 0.88, 0, 1.6, 0);
  sb.box('dockConcrete', 9.6, 0.5, 30.0, 0, 4.4, 0);
  sb.box('whiteSteel', 6.8, 7.2, 10.5, 0, 8.0, -4.0);
  sb.cyl('steel', 0.45, 0.7, 11.0, 6, 0, 16.5, -4.0);
  sb.gbox('neonCyan', 1.9, 5.2, 1.0, 1.2, 0, 9.8, 1.4);
  sb.flex(5.0);
  sb.gball('neonAmber', 2.05, 0.65, 0, 0, 22.2, -4.0);
  sb.flex(0);
  const sky = sb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
  sky.updateMatrixWorld(true);
  sky.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(sky);
}

/**
 * Populate patrolling military range trucks, cargo trailers, blast-gauge tripods & jersey barriers.
 * @param {Array<Array<any>>} buckets
 * @param {number[]} carHexes
 */
export function populateProvingGroundProps(buckets, carHexes) {
  for (let i = 0; i < 5; i++) {
    const orbitR = 72.5;
    const a = (i / 5) * Math.PI * 2;
    buckets[0].push({
      x: Math.cos(a) * orbitR,
      z: Math.sin(a) * orbitR,
      yaw: a + 1.57,
      hex: carHexes[i % 4],
      motion: 'orbit',
      spd: -0.14,
      orbitR,
      phase: a,
    });
  }
  const laneConvoys = [
    { x: 0, z: 22.5, yaw: 1.57, hex: carHexes[0], motion: 'lineX', spd: 5.2, span: 14, phase: 0.4 },
    { x: 0, z: -26.5, yaw: 1.57, hex: carHexes[1], motion: 'lineX', spd: -5.4, span: 20, phase: 1.1 },
    { x: -23.0, z: 0, yaw: 0, hex: carHexes[2], motion: 'lineZ', spd: 5.0, span: 13, phase: 1.9 },
    { x: 23.0, z: 0, yaw: 0, hex: carHexes[3], motion: 'lineZ', spd: -4.8, span: 13, phase: 2.6 },
    { x: 0, z: 52.0, yaw: 1.57, hex: carHexes[0], motion: 'lineX', spd: 5.5, span: 13, phase: 3.3 },
  ];
  for (const cv of laneConvoys) buckets[0].push(cv);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.12;
    buckets[1].push({ x: Math.cos(a) * 45.5, z: Math.sin(a) * 45.5, yaw: -a, hex: carHexes[i % 4], scale: 0.9 });
    buckets[2].push({ x: Math.cos(a) * 32.0, z: Math.sin(a) * 32.0, yaw: a, hex: 0xffffff });
    buckets[3].push({ x: Math.cos(a) * 19.5, z: Math.sin(a) * 19.5, yaw: -a + 1.57, hex: 0xffffff });
  }
}

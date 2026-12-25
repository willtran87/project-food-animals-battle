// @ts-check
/** Side Dishes: maps for "Last of the Orchard" (`src/world/story-maps-mantis.js`). Dark, divided, and full of places to listen. */
import { block, lamps, likeArena, mesa, ridge, road, row, seeOver } from './story-terrain.js';

export const HATCHERY_NINE_MAP = likeArena('subterranean_hatchery', {
  id: 'story_hatchery_nine',
  name: 'Hatchery 09, After the Raid',
  shortName: 'Hatchery 09',
  timeLabel: 'Sixth Hour Underground',
  hookLabel: 'Four galleries, eight vats, no answer',
  bounds: [-94, 94, -94, 94],
  lighting: { sunIntensity: 1.5, hemiIntensity: 0.95 },
  water: (/** @type {number} */ x, /** @type {number} */ z) => Math.abs(Math.hypot(x, z) - 19) < 2.6 && Math.abs(x) > 5 && Math.abs(z) > 5,
  buildings: [
    // One burn line at the end of each gallery
    block('hatchery_manifold', 20, -84, 10, 9, 11, 2),
    block('hatchery_manifold', 84, 20, 9, 10, 11, 2),
    block('hatchery_manifold', -20, 84, 10, 9, 11, 2),
    block('hatchery_manifold', -84, -20, 9, 10, 11, 2),
    // Pump silos, and the stock the raid did not get to
    ...[[-24, -46], [24, 46]].map(([x, z]) => block('nutrient_silo', x, z, 8, 8, 11, 1, { volatileKind: 'mint_acid' })),
    ...[[46, -24], [-46, 24]].map(([x, z]) => block('nutrient_silo', x, z, 8, 8, 11, 1, { volatileKind: 'mint_acid' })),
    block('container_stack', 25, -64, 9, 8, 8),
    block('container_stack', -25, 64, 9, 8, 8),
    block('container_stack', 64, 25, 8, 9, 8),
    block('container_stack', -64, -26, 8, 9, 8),
  ],
  props: [
    ...row(2, [-29, -36], [-29, -86], 5),
    ...row(2, [29, 36], [29, 86], 5),
    ...row(2, [36, -29], [86, -29], 5),
    ...row(2, [-36, 29], [-86, 29], 5),
    ...row(3, [-10, -88], [8, -88], 4),
    ...row(3, [-8, 88], [10, 88], 4),
    ...row(1, [30, 8], [30, -8], 3, { hex: 0x5a6a60 }),
    ...row(1, [-30, 8], [-30, -8], 3, { hex: 0x5a6a60 }),
  ],
  terrain(b, walls) {
    b.box('ironBlack', 560, 2, 560, 0, -1, 0);
    // Steel floor plates down each gallery
    for (let i = 0; i < 8; i++) {
      for (const s of [-1, 1]) {
        const at = s * (38 + i * 8);
        b.box(i % 2 ? 'concreteDark' : 'dockDeck', 56, 0.08, 7.2, 0, 0.04, at);
        b.box(i % 2 ? 'dockDeck' : 'concreteDark', 7.2, 0.08, 56, at, 0.04, 0);
      }
    }
    b.cyl('concreteDark', 33, 34, 0.14, 32, 0, 0.06, 0);
    b.cyl('jadeWater', 21.6, 21.6, 0.1, 30, 0, 0.13, 0);
    b.cyl('concreteDark', 16.4, 16.4, 0.12, 28, 0, 0.17, 0);
    for (const yaw of [0, Math.PI / 2]) b.box('steel', 9, 0.16, 184, 0, 0.18, 0, 0, yaw, 0);
    b.gtorus('sapGreen', 1.5, 28, 0.3, 0, 0.2, 0, Math.PI / 2, 0, 0, 36);
    // Solid rock between the galleries
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesa(b, walls, sx * 64, sz * 64, 60, 60, 9, 'concreteDark', 'ironBlack');
    // Drain lines lead to every vat, so a gallery can be followed by eye
    for (const s of [-1, 1]) {
      for (const at of [-14, 14]) {
        b.gbox('sapGreen', 1.3, 0.5, 0.08, 36, at, 0.24, s * 48);
        b.gbox('sapGreen', 1.3, 36, 0.08, 0.5, s * 48, 0.24, at);
      }
    }
    // Scorched ground where the raid came through the north wall
    for (let i = 0; i < 9; i++) b.cyl('asphalt', 4 + (i % 3) * 2, 5 + (i % 3) * 2, 0.1, 9, -16 + ((i * 11) % 33), 0.26, -52 - i * 4.4);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = 114 + (i % 3) * 9;
      const h = (26 + (i % 5) * 7) * seeOver(Math.cos(a) * r, Math.sin(a) * r);
      b.cone(i % 2 ? 'concreteDark' : 'ironBlack', 9 + (i % 4) * 2, h, 6, Math.cos(a) * r, h * 0.42, Math.sin(a) * r);
      if (i % 5 === 0) b.gball('domeGlow', 1.7, 1.1, 0, Math.cos(a) * 99, 9, Math.sin(a) * 99);
    }
  },
});

export const LONG_BRIDGE_MAP = likeArena('dmz_strait_bridge', {
  id: 'story_long_bridge',
  name: 'The Long Strait Bridge',
  shortName: 'Long Bridge',
  timeLabel: 'Storm Watch',
  hookLabel: 'Three hundred metres of rain, and one voice',
  bounds: [-23, 23, -146, 146],
  water: (/** @type {number} */ x) => Math.abs(x) > 24.5,
  buildings: [
    ...[-104, -34, 36, 106].flatMap((z) => [-1, 1].map((s) => block('suspension_pylon', s * 21, z, 6, 7, 30, 3))),
    block('transit_shed', -15, 122, 10, 8, 8),
    block('transit_shed', 15, -124, 10, 8, 8),
    block('container_stack', 15, 88, 9, 8, 8),
    block('container_stack', -15, 66, 9, 8, 8),
    block('test_bunker', 15, -66, 10, 9, 9, 2),
    block('container_stack', -15, -84, 9, 8, 8),
    block('power_substation', 15, 18, 8, 8, 8, 1, { volatileKind: 'shock' }),
  ],
  props: [
    ...row(2, [-20, 138], [-20, -138], 15),
    ...row(2, [20, 138], [20, -138], 15),
    ...row(1, [-7, 130], [-7, 96], 4, { hex: 0x4c5648 }),
    ...row(1, [8, -92], [8, -132], 4, { hex: 0x4c5648 }),
    ...row(3, [-14, 108], [14, 108], 6),
    ...row(3, [-14, -108], [14, -108], 6),
  ],
  terrain(b) {
    b.box('oceanDeep', 640, 1.2, 640, 0, -9, 0);
    b.box('dockDeck', 49, 2.2, 420, 0, -1.1, 0);
    for (const s of [-1, 1]) b.box('asphalt', 13, 0.08, 420, s * 8, 0.03, 0);
    for (let z = -192; z <= 192; z += 24) b.box('steel', 46, 0.08, 0.8, 0, 0.07, z);
    for (const s of [-1, 1]) {
      b.box('dockEdge', 1.6, 1, 420, s * 24.4, 0.3, 0);
      b.box('craneRed', 1.2, 3.4, 420, s * 25.6, -2.4, 0);
      for (let z = -200; z <= 200; z += 10) b.box('steel', 0.5, 5, 0.5, s * 25.6, 1.6, z);
      // The long cables, sagging between the towers
      for (let k = -3; k <= 2; k++) {
        for (let i = 0; i < 10; i++) {
          const u = (i + 0.5) / 10;
          const y = 9 + 26 * (2 * u - 1) ** 2;
          const slope = Math.atan2(26 * 4 * (2 * u - 1), 70);
          b.box('craneRed', 0.7, 0.7, 7.6, s * 26.4, y, 36 + k * 70 + u * 70, -slope, 0, 0);
          b.box('steel', 0.16, y, 0.16, s * 26.4, y / 2, 36 + k * 70 + u * 70);
        }
      }
    }
    for (let z = -196; z <= 196; z += 14) b.box('yellowLine', 0.5, 0.06, 7, 0, 0.08, z);
    // Border line in the middle
    b.box('carRed', 46, 0.08, 1.2, 0, 0.1, 1.4);
    b.box('carBlue', 46, 0.08, 1.2, 0, 0.1, -1.4);
    for (let i = 0; i < 34; i++) b.box('oceanFoam', 12 + (i % 4) * 6, 0.1, 1.2, (i % 2 ? 1 : -1) * (40 + ((i * 29) % 130)), -8.3, -200 + i * 12);
    for (const s of [-1, 1]) {
      b.box('dockDeck', 160, 22, 60, 0, -4, s * 240);
      for (let x = -60; x <= 60; x += 24) {
        b.box('concreteDark', 13, 26 + ((x + 60) % 36), 13, x, 20, s * 244);
        b.gbox('neonAmber', 1.5, 9, 1.1, 0.4, x, 26, s * 244 - s * 6.8);
      }
    }
  },
});

/** The nine freight cars. Four have somebody inside. @type {Array<{ x: number, z: number, live: boolean }>} */
export const FREIGHT = [
  { x: -44, z: 46, live: false },
  { x: -44, z: 6, live: true },
  { x: -44, z: -52, live: false },
  { x: -15, z: -14, live: false },
  { x: -15, z: -72, live: true },
  { x: 15, z: 12, live: true },
  { x: 15, z: -50, live: false },
  { x: 44, z: -22, live: false },
  { x: 44, z: -78, live: true },
];

export const TERMINUS_MAP = likeArena('wasteland_ark_railyard', {
  id: 'story_terminus',
  name: 'Ark Freight Terminus',
  shortName: 'Freight Terminus',
  timeLabel: 'Three Weeks Left',
  hookLabel: 'Nine sealed cars, and some of them chirp',
  bounds: [-68, 68, -116, 104],
  water: () => false,
  buildings: [
    block('gantry_crane', -30, 74, 10, 10, 22, 3),
    block('gantry_crane', 30, 74, 10, 10, 22, 3),
    block('transit_shed', -58, 78, 12, 10, 9),
    block('transit_shed', 58, 78, 12, 10, 9),
    block('container_stack', -58, 26, 9, 12, 9, 2),
    block('container_stack', 30, 34, 9, 12, 9, 2),
    block('container_stack', 58, 12, 9, 12, 9, 2),
    block('container_stack', -30, -36, 9, 12, 9, 2),
    block('power_substation', 30, -4, 8, 8, 8, 1, { volatileKind: 'shock' }),
    block('container_stack', 58, -52, 9, 12, 9, 2),
    block('test_bunker', -58, -30, 11, 10, 10, 2),
    block('power_substation', -30, 20, 8, 8, 8, 1, { volatileKind: 'shock' }),
    block('container_stack', -29, -92, 10, 8, 8),
  ],
  props: [
    ...row(2, [-29, 58], [-29, -90], 9),
    ...row(2, [0, 58], [0, -80], 9),
    ...row(2, [29, 58], [29, -90], 9),
    ...row(3, [-62, 96], [62, 96], 12),
    ...row(3, [-62, -96], [-24, -96], 6),
    ...row(3, [24, -96], [62, -96], 6),
    ...row(1, [-10, 90], [10, 90], 3, { yaw: 0, hex: 0x6a4a3a }),
  ],
  terrain(b, walls) {
    b.box('concreteDark', 620, 2, 620, 0, -1, 0);
    for (const x of [-44, -15, 15, 44]) {
      b.box('asphalt', 9, 0.1, 260, x, 0.04, -20);
      for (const s of [-1.6, 1.6]) b.box('steel', 0.4, 0.3, 260, x + s, 0.2, -20);
      for (let z = -112; z <= 104; z += 5) b.box('timberDark', 6, 0.12, 1.1, x, 0.1, z);
    }
    for (const x of [-29.5, 0, 29.5]) b.box('concrete', 12, 0.12, 190, x, 0.06, -16);
    // Fence along the back, with one gap: the grass is on the other side
    ridge(b, walls, -44, -106, 54, 5, 6, 'ironBlack', 'rustRed');
    ridge(b, walls, 44, -106, 54, 5, 6, 'ironBlack', 'rustRed');
    b.box('turfBright', 300, 0.3, 130, 0, 0.02, -174);
    road(b, 'turfLush', 12, [[0, -112], [-8, -140], [6, -180]], 0.16);
    for (let i = 0; i < 90; i++) {
      const x = -100 + ((i * 47) % 200);
      const z = -118 - ((i * 31) % 90);
      b.cone(i % 3 ? 'turfLush' : 'turfBright', 0.9, 2.2 + (i % 3) * 0.6, 5, x, 1.2, z);
      if (i % 2) b.gball(i % 4 === 1 ? 'domeGlow' : 'lanternGold', 1.5, 0.42, 0, x + 1.6, 1.5, z + 1);
    }
    lamps(b, [[-13, -104], [13, -104]], 'domeGlow', 8);
    for (const s of [-1, 1]) {
      const k = seeOver(s * 92, 0);
      b.box('ironBlack', 24, 26 * k, 200, s * 92, 12 * k, -10);
      for (let z = -90; z <= 70; z += 32) {
        b.cyl('hullDark', 3, 4, 44 * k, 9, s * 96, 22 * k, z);
        b.gball('lanternRed', 1.8, 1.4, 0, s * 96, 45 * k, z);
      }
    }
  },
});

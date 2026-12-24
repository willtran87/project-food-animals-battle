// @ts-check
/** Side Dishes: maps for "The Water Keeper" (`src/world/story-maps-yeti.js`). Wide, white, and always about getting somebody across. */
import { block, floes, lamps, likeArena, mountains, pine, ridge, road, row } from './story-terrain.js';

/** The ice road from the hospital quay to the far shore. Point 4 is the halfway light. @type {Array<[number, number]>} */
export const ICE_ROAD = [[0, 92], [8, 64], [-10, 38], [-6, 10], [12, -18], [8, -46], [-11, -78], [0, -108], [0, -136]];

const onQuay = (/** @type {number} */ z) => z > 74;

export const ICE_ROAD_MAP = likeArena('coastal_agro_port', {
  id: 'story_ice_road',
  name: 'Novaya Ice Road',
  shortName: 'Ice Road',
  timeLabel: 'Night Shift',
  hookLabel: 'Eleven beds, one frozen strait',
  bounds: [-46, 46, -146, 118],
  lighting: { sunColor: 0xb8d4ff, sunIntensity: 1.9, sunPos: [70, 120, 60], hemiSky: 0x6f9ee0, hemiGround: 0x22304a, hemiIntensity: 1.25, fogRgb: [0.1, 0.16, 0.27], skyTopRgb: [0.03, 0.07, 0.16] },
  water: (/** @type {number} */ x, /** @type {number} */ z) => Math.abs(x) > 33 && !onQuay(z) && z > -124,
  buildings: [
    // The hospital quay
    block('midrise_office', -27, 101, 20, 14, 26, 3),
    block('brick_midrise', 27, 103, 16, 13, 20, 2),
    block('transit_shed', 28, 84, 10, 8, 8),
    block('gantry_crane', -34, 80, 10, 10, 24, 3),
    // Halfway light and its supply huts
    block('harbor_lighthouse', 27, -14, 8, 8, 22, 2),
    block('container_stack', 27, 2, 9, 8, 8),
    block('transit_shed', -25, -22, 9, 8, 8),
    // The two towers the road runs between
    block('harbor_lighthouse', -27, -78, 8, 8, 21, 2),
    block('harbor_lighthouse', 6, -80, 8, 8, 21, 2),
    // Ships frozen beside the road
    block('container_stack', -28, 44, 11, 18, 9, 2),
    block('container_stack', 28, 40, 11, 18, 9, 2),
    block('cryo_warehouse', 28, -52, 11, 16, 11, 2, { volatileKind: 'frost' }),
    block('container_stack', -28, -48, 11, 18, 9, 2),
    // The far shore
    block('corner_retail', -22, -134, 13, 10, 12, 2),
    block('corner_retail', 22, -134, 13, 10, 12, 2),
    block('brick_midrise', -38, -138, 11, 10, 15, 2),
    block('brick_midrise', 38, -138, 11, 10, 15, 2),
  ],
  props: [
    ...row(2, [-14, 86], [-20, -122], 14),
    ...row(2, [16, 86], [22, -122], 14),
    ...row(1, [-10, 112], [12, 112], 4, { yaw: 1.57, hex: 0xe2edf6 }),
    ...row(3, [-20, 76], [20, 76], 7),
    ...row(3, [-16, -124], [16, -124], 6),
  ],
  terrain(b) {
    b.box('oceanDeep', 640, 1, 640, 0, -1.7, 0);
    // The frozen strait: broad sheets with black water on both sides
    for (let i = 0; i < 9; i++) {
      const z = 66 - i * 24;
      b.tbox('snowSlate', 66 + (i % 3) * 5, 1.2, 25, 0.98, 0.98, (i % 2 ? 1 : -1) * 1.5, -0.62, z);
      b.box('oceanDeep', 60, 0.06, 0.5, 0, 0.02, z - 12, 0, (i % 2 ? 1 : -1) * 0.07, 0);
    }
    road(b, 'cryoWhite', 12, ICE_ROAD, 0.06, 'dockEdge');
    floes(b, -78, -40, -120, 70, 26);
    floes(b, 40, 78, -120, 70, 26);
    // Quay, with the hospital's landing cross
    b.box('dockDeck', 150, 2.4, 74, 0, -1.1, 111);
    b.box('dockEdge', 150, 0.6, 2, 0, 0.1, 74.6);
    b.cyl('cryoWhite', 9, 9, 0.12, 22, 4, 0.16, 106);
    b.box('carRed', 10, 0.1, 3, 4, 0.26, 106);
    b.box('carRed', 3, 0.1, 10, 4, 0.27, 106);
    // Far shore: snow, pines and lit windows
    b.box('cryoWhite', 260, 2.4, 100, 0, -1.1, -174);
    for (let i = 0; i < 16; i++) pine(b, -90 + i * 12, -156 - (i % 4) * 9, 1.1 + (i % 3) * 0.25);
    for (const x of [-60, -30, 30, 60]) {
      b.box('timberDark', 12, 8, 10, x, 4, -166);
      b.tbox('cryoWhite', 14, 5, 12, 0.1, 1, x, 10, -166);
      b.gbox('neonAmber', 1.9, 6, 2.4, 0.3, x, 4, -160.8);
    }
    mountains(b, -226, 230);
    lamps(b, ICE_ROAD.slice(1).flatMap(([x, z]) => [/** @type {[number, number]} */ ([x - 9, z]), /** @type {[number, number]} */ ([x + 9, z])]), 'neonAmber', 5);
    // Icebreakers stuck fast outside the road
    for (const [x, z] of [[-70, 20], [74, -40]]) {
      b.box('hullDark', 16, 9, 46, x, 2.5, z, 0, 0.2, 0.05);
      b.box('contRed', 12, 7, 14, x, 10, z + 8, 0, 0.2, 0.05);
      b.gbox('neonAmber', 1.8, 10, 1.2, 0.4, x, 11, z + 0.6, 0, 0.2, 0);
    }
  },
});

/** Three roads from the depot, one to each well. @type {Record<string, Array<[number, number]>>} */
export const WELL_ROADS = {
  west: [[-18, 48], [-34, 24], [-56, 4], [-70, -22]],
  north: [[0, 48], [6, 20], [-6, -14], [0, -58]],
  east: [[18, 48], [34, 24], [56, 4], [70, -22]],
};

export const WATERWORKS_MAP = likeArena('coastal_agro_port', {
  id: 'story_waterworks',
  name: 'Kettle Valley Waterworks',
  shortName: 'Kettle Valley',
  timeLabel: 'First Light',
  hookLabel: 'One depot, three wells, too many trucks',
  bounds: [-94, 94, -86, 92],
  lighting: { sunColor: 0xffd9b0, sunIntensity: 2.4, hemiSky: 0xa4d2f2, hemiGround: 0x42526a, hemiIntensity: 1.1, fogRgb: [0.34, 0.4, 0.5], skyTopRgb: [0.16, 0.26, 0.42] },
  water: (/** @type {number} */ x, /** @type {number} */ z) => Math.abs(z + 40 - Math.abs(x) * 0.24) < 4 && Math.abs(x) > 9 && Math.abs(x) < 60,
  buildings: [
    // The spore depot
    block('cryo_warehouse', -30, 66, 15, 12, 13, 2, { volatileKind: 'frost' }),
    block('cryo_warehouse', 0, 76, 15, 12, 13, 2, { volatileKind: 'frost' }),
    block('cryo_warehouse', 30, 66, 15, 12, 13, 2, { volatileKind: 'frost' }),
    block('test_bunker', -54, 72, 12, 10, 10, 2),
    block('test_bunker', 54, 72, 12, 10, 10, 2),
    block('radar_mast', 54, 52, 8, 8, 20, 2),
    // West, north and east villages
    ...[-1, 1].flatMap((s) => [
      block('corner_retail', s * 86, -40, 11, 10, 11),
      block('brick_midrise', s * 84, 0, 11, 11, 14, 2),
      block('corner_retail', s * 52, -44, 10, 9, 10),
      block('corner_retail', s * 20, -74, 11, 10, 11),
      block('brick_midrise', s * 38, -70, 11, 10, 15, 2),
      block('seed_greenhouse', s * 40, -10, 12, 10, 8),
      block('nutrient_silo', s * 24, 4, 8, 8, 12),
      block('transit_shed', s * 74, 34, 12, 10, 8),
    ]),
  ],
  props: [
    ...row(2, [-12, 44], [-62, -14], 8),
    ...row(2, [12, 44], [62, -14], 8),
    ...row(3, [-88, -60], [-60, -62], 6),
    ...row(3, [60, -62], [88, -60], 6),
    ...row(3, [-30, -44], [30, -44], 8),
    ...row(1, [-20, 56], [20, 56], 5, { yaw: 0, hex: 0x9cbcd4 }),
  ],
  terrain(b) {
    b.box('snowSlate', 620, 2, 620, 0, -1, 0);
    for (let i = 0; i < 12; i++) b.cyl('cryoWhite', 12 + (i % 4) * 5, 13 + (i % 4) * 5, 0.1, 14, -80 + ((i * 53) % 160), 0.03, -70 + ((i * 37) % 140));
    for (const pts of Object.values(WELL_ROADS)) road(b, 'concrete', 9, pts, 0.09, 'dockEdge');
    b.box('dockDeck', 96, 0.14, 44, 0, 0.08, 68);
    b.box('craneYellow', 94, 0.05, 0.9, 0, 0.18, 47);
    // Melt channels from the reservoir, bridged where the roads cross
    for (const s of [-1, 1]) b.box('riverAqua', 54, 0.12, 7, s * 34, 0.07, -32, 0, s * -0.24, 0);
    b.box('riverAqua', 200, 0.4, 40, 0, 0.1, -112);
    b.box('concrete', 210, 9, 5, 0, 3, -92);
    for (let x = -80; x <= 80; x += 32) b.box('cryoCyan', 6, 7, 0.6, x, 3, -89.2);
    ridge(b, [], -108, 0, 16, 190, 12);
    ridge(b, [], 108, 0, 16, 190, 12);
    ridge(b, [], 0, 108, 210, 16, 10);
    for (let i = 0; i < 26; i++) pine(b, (i % 2 ? 1 : -1) * (118 + (i % 5) * 8), -110 + i * 9, 1.2 + (i % 3) * 0.3);
    mountains(b, -170, 230);
  },
});

/** Where the ridge walls open: bottom right, middle left, top right. */
export const RIDGE_ROAD_MAP = likeArena('green_ark_blastgates', {
  id: 'story_ridge_road',
  name: 'Ark Ridge Road',
  shortName: 'Ridge Road',
  timeLabel: 'Hour Zero',
  hookLabel: 'Three terraces, eleven cubs, one hatch',
  bounds: [-64, 64, -116, 112],
  water: () => false,
  buildings: [
    // Guns that cover each opening
    block('proto_warframe_turret', 6, 84, 9, 9, 13, 2),
    block('proto_warframe_turret', 18, 30, 9, 9, 13, 2),
    block('proto_warframe_turret', -18, -20, 9, 9, 13, 2),
    block('proto_warframe_turret', 6, -74, 9, 9, 13, 2),
    // Slope camps
    block('test_bunker', -26, 76, 12, 10, 10, 2),
    block('container_stack', -50, 64, 10, 9, 8),
    block('power_substation', 52, 40, 8, 8, 8, 1, { volatileKind: 'shock' }),
    block('container_stack', -12, 16, 10, 9, 8),
    block('test_bunker', 30, -14, 12, 10, 10, 2),
    block('container_stack', 4, -12, 10, 9, 8),
    block('power_substation', -46, -66, 8, 8, 8, 1, { volatileKind: 'shock' }),
    block('radar_mast', -28, -92, 8, 8, 20, 2),
    block('radar_mast', 28, -92, 8, 8, 20, 2),
  ],
  props: [
    ...row(2, [40, 100], [44, 56], 5),
    ...row(2, [-40, 40], [-44, 8], 4),
    ...row(2, [40, -10], [44, -46], 4),
    ...row(3, [-56, 104], [10, 104], 9),
    ...row(3, [-30, 40], [10, 44], 5),
    ...row(3, [-20, -100], [20, -100], 6),
  ],
  terrain(b, walls) {
    b.box('cryoWhite', 620, 2, 620, 0, -1, 0);
    for (let i = 0; i < 14; i++) b.cyl('snowSlate', 9 + (i % 4) * 4, 10 + (i % 4) * 4, 0.1, 13, -56 + ((i * 47) % 112), 0.03, -108 + ((i * 61) % 214));
    // Terrace walls, open on alternating sides
    ridge(b, walls, -20, 52, 92, 8, 7);
    ridge(b, walls, 20, 0, 92, 8, 7);
    ridge(b, walls, -20, -52, 92, 8, 7);
    /** @type {Array<[number, number]>} */
    const climb = [[0, 100], [44, 76], [46, 34], [-44, 26], [-46, -22], [44, -28], [46, -76], [0, -106]];
    road(b, 'snowSlate', 11, climb, 0.07);
    // Sheer sides
    ridge(b, [], -78, -4, 18, 240, 16);
    ridge(b, [], 78, -4, 18, 240, 16);
    // The hatch the cubs are walking to
    b.box('hullDark', 120, 26, 14, 0, 12, -128);
    b.box('cryoWhite', 124, 3, 18, 0, 25.5, -128);
    b.box('ironBlack', 24, 14, 1, 0, 7, -120.8);
    b.gbox('neonAmber', 1.7, 19, 11, 0.6, 0, 6, -120.2);
    b.gcyl('neonAmber', 1.2, 12, 12, 0.08, 22, 0, 0.12, -104);
    for (const x of [-46, -30, 30, 46]) b.gbox('sapGreen', 1.7, 2, 8, 0.6, x, 12, -120.8);
    for (let i = 0; i < 22; i++) pine(b, (i % 2 ? 1 : -1) * (94 + (i % 4) * 9), -110 + i * 10, 1.3 + (i % 3) * 0.3);
    mountains(b, -180, 240, 'snowSlate', 'cryoWhite', 1.2);
  },
});

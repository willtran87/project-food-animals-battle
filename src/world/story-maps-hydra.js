// @ts-check
/** Side Dishes: maps for "Three Voices" (`src/world/story-maps-hydra.js`). Every map pulls three ways at once. */
import { block, lamps, likeArena, mountains, pine, ridge, road, row, seeOver } from './story-terrain.js';

export const LANTERN_NIGHT_MAP = likeArena('lantern_market', {
  id: 'story_lantern_night',
  name: 'Jade Lantern District',
  shortName: 'Lantern District',
  timeLabel: 'First Night Awake',
  hookLabel: 'Tea, fireworks, or straight home?',
  bounds: [-90, 90, -84, 90],
  water: (/** @type {number} */ x, /** @type {number} */ z) => Math.abs(z - 8) < 5.5 && ![-52, 0, 52].some((bx) => Math.abs(x - bx) < 8),
  buildings: [
    // The three relay towers that hum
    block('pagoda_tower', -34, -26, 11, 11, 24, 2),
    block('pagoda_tower', 36, -30, 11, 11, 24, 2),
    block('pagoda_tower', 4, 40, 11, 11, 24, 2),
    // Tea quarter (west)
    block('tea_vat_pavilion', -78, 34, 12, 11, 11, 2, { volatileKind: 'tapioca' }),
    block('tea_vat_pavilion', -78, -14, 12, 11, 11, 2, { volatileKind: 'tapioca' }),
    block('market_hall', -56, -44, 16, 11, 11, 2),
    block('market_hall', -34, 62, 16, 11, 11, 2),
    block('market_hall', -58, 72, 16, 11, 11, 2),
    // Fireworks quarter (east)
    block('market_hall', 60, -48, 16, 11, 11, 2),
    block('market_hall', 36, 62, 16, 11, 11, 2),
    block('market_hall', 80, -10, 11, 16, 11, 2),
    block('neon_diner', 80, 24, 9, 10, 8, 1, { volatileKind: 'butter' }),
    block('neon_diner', 62, 72, 10, 9, 8, 1, { volatileKind: 'butter' }),
    // The road back to the laboratory (south wall is the lab)
    block('torii_gate', 0, -44, 14, 4, 13),
    block('market_hall', -22, -62, 13, 10, 10, 2),
    block('market_hall', 22, -62, 13, 10, 10, 2),
    block('brick_midrise', -74, -70, 14, 12, 17, 2),
    block('brick_midrise', 74, -72, 14, 12, 17, 2),
  ],
  props: [
    ...row(2, [-80, 18], [80, 18], 13),
    ...row(2, [-80, -2], [80, -2], 13),
    ...row(3, [-12, -34], [-12, 30], 7),
    ...row(3, [12, -34], [12, 30], 7),
    ...row(1, [-70, -30], [-70, 6], 4, { hex: 0xc42b2b }),
    ...row(1, [66, -28], [66, 4], 4, { hex: 0xf5bc3c }),
    ...row(3, [-24, 80], [24, 80], 6),
  ],
  terrain(b) {
    b.box('sandstone', 600, 2, 600, 0, -1, 0);
    for (let x = -84; x <= 84; x += 28) b.box('brick', 1.2, 0.08, 176, x, 0.03, 2);
    for (let z = -70; z <= 84; z += 28) b.box('brick', 184, 0.08, 1.2, 0, 0.03, z);
    // Three streets, three moods: jade to the tea garden, red to the fireworks, white to the lab
    road(b, 'roofJade', 13, [[0, 28], [-34, 36], [-62, 44]], 0.06, 'pagodaGold');
    road(b, 'pagodaRed', 13, [[0, 28], [34, 34], [62, 46]], 0.06, 'pagodaGold');
    road(b, 'marbleWarm', 13, [[0, 86], [0, 28], [0, -24], [0, -76]], 0.07, 'pagodaGold');
    b.box('jadeWater', 184, 0.1, 11, 0, 0.1, 8);
    for (const x of [-52, 0, 52]) {
      b.box('timberDark', 16, 0.24, 13, x, 0.16, 8);
      for (const s of [-1, 1]) b.box('pagodaRed', 0.6, 1, 13, x + s * 8, 0.6, 8);
    }
    b.cyl('turfLush', 15, 15, 0.1, 24, -62, 0.1, 44);
    b.cyl('turfBright', 9, 9, 0.12, 20, -62, 0.13, 44);
    b.cyl('pagodaGold', 14, 14, 0.1, 8, 62, 0.1, 46);
    b.cyl('ironBlack', 10, 10, 0.12, 8, 62, 0.13, 46);
    // The laboratory: tall, white, and with the lid still off
    b.box('whiteSteel', 90, 24, 14, 0, 11, -98);
    b.box('hullDark', 22, 13, 1, 0, 6, -90.6);
    b.gbox('cryoCyan', 1.7, 60, 1.4, 0.6, 0, 18, -90.6);
    b.cyl('cryoWhite', 8, 8, 1.4, 20, 26, 1, -92, 1.1);
    // Lantern strings and far rooftops
    lamps(b, [-70, -46, -22, 22, 46, 70].flatMap((x) => [/** @type {[number, number]} */ ([x, 24]), /** @type {[number, number]} */ ([x, -8])]), 'lanternGold', 7);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      // A square of rooftops around the square district
      const r = (110 + (i % 3) * 12) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (z < -80 && Math.abs(x) < 60) continue;
      const h = (18 + (i % 5) * 7) * seeOver(x, z);
      b.box('brick', 17, h, 17, x, h / 2, z);
      b.tbox('roofJade', 22, 5, 22, 0.25, 0.25, x, h + 2.4, z);
      b.gbox(i % 2 ? 'lanternGold' : 'lanternRed', 1.5, 12, 1.6, 17.4, x, h * 0.6, z);
    }
  },
});

export const CALIBRATION_MAP = likeArena('atoll_proving_ground', {
  id: 'story_calibration',
  name: 'T.A.B.S. Calibration Range',
  shortName: 'Calibration Range',
  timeLabel: 'Test 13',
  hookLabel: 'Every line on the floor is an instruction',
  bounds: [-60, 60, -124, 108],
  lighting: { sunColor: 0xf4f8ff, sunIntensity: 2.3, hemiSky: 0xb8d8e8, hemiIntensity: 1.2, fogRgb: [0.36, 0.44, 0.48], skyTopRgb: [0.2, 0.32, 0.4] },
  water: () => false,
  buildings: [
    ...[[-34, 62], [34, 48], [-34, 22], [34, 4], [0, 34]].map(([x, z]) => block('mock_block', x, z, 13, 12, 13, 2)),
    block('radar_mast', -48, 84, 8, 8, 20, 2),
    block('radar_mast', 48, 84, 8, 8, 20, 2),
    block('test_bunker', -48, -40, 12, 10, 10, 2),
    block('test_bunker', 48, -40, 12, 10, 10, 2),
    block('container_stack', -48, -98, 10, 10, 9),
    block('container_stack', 48, -98, 10, 10, 9),
  ],
  props: [
    ...row(2, [-54, 100], [-54, -112], 11),
    ...row(2, [54, 100], [54, -112], 11),
    ...row(3, [-20, 92], [20, 92], 6),
    ...row(1, [-24, -14], [24, -14], 5, { yaw: 0, hex: 0xe2edf6 }),
  ],
  terrain(b) {
    b.box('sandstone', 620, 2, 620, 0, -1, 0);
    b.box('concrete', 124, 0.14, 236, 0, 0.05, -8);
    // The range is a form to fill in: lanes, boxes, arrows
    for (const x of [-52, -20, 20, 52]) b.box('whiteLine', 0.8, 0.06, 116, x, 0.14, 40);
    for (let z = -12; z <= 96; z += 18) b.box('whiteLine', 104, 0.06, 0.6, 0, 0.14, z);
    for (const [x, z] of [[-34, 62], [34, 48], [-34, 22], [34, 4], [0, 34]]) {
      b.box('contRed', 19, 0.06, 18, x, 0.15, z);
      b.box('concrete', 17, 0.06, 16, x, 0.17, z);
    }
    for (let z = 90; z > -16; z -= 20) for (const s of [-1, 1]) b.box('craneYellow', 1.4, 0.06, 9, s * 2.8, 0.16, z, 0, s * 0.6, 0);
    // Test circle for instruction two, with the wire running out to three masts
    b.cyl('ironBlack', 34, 34, 0.1, 36, 0, 0.13, -70);
    b.gtorus('lanternRed', 1.5, 33, 0.4, 0, 0.2, -70, Math.PI / 2, 0, 0, 40);
    for (const [x, z] of [[-44, -70], [44, -70], [0, -108]]) road(b, 'steel', 1.4, [[0, -70], [x, z]], 0.2);
    // Observation wall: nobody at the windows, only screens
    b.box('whiteSteel', 150, 20, 10, 0, 9, -140);
    for (let x = -60; x <= 60; x += 20) b.gbox('sapGreen', 1.5, 14, 5, 0.5, x, 12, -134.8);
    ridge(b, [], -84, -10, 30, 230, 7, 'sandstone', 'concreteWarm');
    ridge(b, [], 84, -10, 30, 230, 7, 'sandstone', 'concreteWarm');
  },
});

/** The way out of the snow and into the Ark. @type {Array<[number, number]>} */
export const GATE_ROAD = [[0, 100], [3, 64], [-3, 28], [0, -8], [0, -58]];

export const ARK_GATE_MAP = likeArena('green_ark_blastgates', {
  id: 'story_ark_gate',
  name: 'Green Ark, From the Gate',
  shortName: 'Ark Gate',
  timeLabel: 'Hour Zero',
  hookLabel: 'The door is behind you',
  bounds: [-84, 84, -54, 110],
  water: () => false,
  buildings: [
    // Your pylons stand out on the two spurs, far from the fight
    block('ark_umbilical_pylon', -66, 34, 11, 11, 22, 3),
    block('ark_umbilical_pylon', 66, 34, 11, 11, 22, 3),
    // Gate guns
    block('proto_warframe_turret', -30, -36, 9, 9, 13, 2),
    block('proto_warframe_turret', 30, -36, 9, 9, 13, 2),
    block('proto_warframe_turret', -36, 72, 9, 9, 13, 2),
    block('proto_warframe_turret', 36, 72, 9, 9, 13, 2),
    block('test_bunker', -58, -30, 13, 11, 11, 2),
    block('test_bunker', 58, -30, 13, 11, 11, 2),
    block('container_stack', -40, 6, 10, 9, 9),
    block('container_stack', 40, 6, 10, 9, 9),
    block('power_substation', -62, 84, 8, 8, 8, 1, { volatileKind: 'shock' }),
    block('power_substation', 62, 84, 8, 8, 8, 1, { volatileKind: 'shock' }),
  ],
  props: [
    ...row(2, [-13, 98], [-13, -44], 9),
    ...row(2, [13, 98], [13, -44], 9),
    ...row(3, [-76, 100], [-30, 100], 7),
    ...row(3, [30, 100], [76, 100], 7),
    ...row(1, [-24, 50], [-24, 20], 3, { hex: 0x8a96a4 }),
    ...row(1, [24, 50], [24, 20], 3, { hex: 0x8a96a4 }),
  ],
  terrain(b) {
    b.box('cryoWhite', 620, 2, 620, 0, -1, 0);
    b.box('concreteDark', 150, 0.14, 46, 0, 0.05, -38);
    road(b, 'snowSlate', 15, GATE_ROAD, 0.1, 'dockEdge');
    // Power lines from the crown room to each pylon
    for (const s of [-1, 1]) {
      road(b, 'concreteDark', 9, [[s * 10, -20], [s * 44, 24], [s * 66, 34]], 0.08);
      road(b, 'cryoCyan', 1, [[s * 10, -20], [s * 44, 24], [s * 66, 34]], 0.15);
    }
    // The gate, seen from the side that is meant to stay shut
    b.box('hullDark', 200, 30, 14, 0, 14, -68);
    b.box('cryoWhite', 204, 3, 18, 0, 29.5, -68);
    b.box('ironBlack', 40, 20, 1.4, 0, 10, -60.4);
    b.gbox('neonAmber', 1.5, 13, 9, 0.8, 0, 4.8, -59.8);
    for (const s of [-1, 1]) {
      b.box('steel', 5, 26, 5, s * 23, 13, -60);
      b.gbox('sapGreen', 1.7, 3, 10, 0.6, s * 23, 15, -57.2);
      b.gbox('lanternRed', 1.6, 22, 1.4, 0.6, s * 58, 21, -60.6);
    }
    ridge(b, [], -100, 24, 18, 180, 16);
    ridge(b, [], 100, 24, 18, 180, 16);
    for (let i = 0; i < 24; i++) pine(b, -110 + i * 9.6, 126 + (i % 4) * 9, 1.3 + (i % 3) * 0.3);
    mountains(b, -150, 250, 'snowSlate', 'cryoWhite', 1.2);
  },
});

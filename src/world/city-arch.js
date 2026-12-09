// @ts-check
/**
 * Metropolitan Block Layout & Procedural Architectural Archetypes (`src/world/city-arch.js`).
 * Defines palette, 6x6 downtown block bands, multi-parcel arena block specs, and procedural
 * building geometry stamping (glass & teal skyscrapers, setback Art-Deco towers, warm brick
 * mid-rises, crushable corner retail storefronts, and elevated monorail viaducts).
 */
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { mulberry32 } from '../core/util.js';

export const CITY_PAL = {
  asphalt: 0x252831,
  alley: 0x1c1f27,
  concrete: 0x7b808c,
  concreteDark: 0x525764,
  concreteWarm: 0x988e83,
  brick: 0x8d4c3e,
  terracotta: 0xa5634d,
  sandstone: 0xb29e84,
  glass: 0x436a8e,
  glassLit: 0x82bce0,
  glassTeal: 0x3b767e,
  steel: 0x3d4350,
  yellowLine: 0xdca832,
  whiteLine: 0xd8dce4,
  awningRed: 0xb43a35,
  awningGreen: 0x356e4d,
  carRed: 0xc83e38,
  carWhite: 0xdce2ea,
  carBlue: 0x3866a8,
  carYellow: 0xe2b232,
  lettuce: 0x4c8a48,
  wood: 0x5e4430,
  water: 0x16283c,
  neonCyan: 0x56e4ff,
  neonAmber: 0xffa43c,
};

/** Curb-to-curb block bands across the 192x192 downtown peninsula (`6 x 6 = 36` city blocks). */
export const BLOCK_BANDS = [
  [-93.6, -70.9],
  [-65.1, -42.0],
  [-34.0, -5.4],
  [5.4, 34.0],
  [42.0, 65.1],
  [70.9, 93.6],
];

/** @type {Array<{x:number, z:number, w:number, d:number, h:number, tier:1|2|3, kind:string, shadow?:boolean}>} */
export const ARENA_BUILDING_LAYOUT = [
  // === 4 INNER DOWNTOWN BLOCKS (`[±7.4 .. ±32.8]`, 4 tightly packed parcels per block = 16 buildings) ===
  // NE Inner Block (+X, -Z) — First Tier-3 tower at (13.0, -13.4) faces directly onto X=0 boulevard
  { x: 13.0, z: -13.4, w: 10.8, d: 11.4, h: 23.0, tier: 3, kind: 'glass_tower', shadow: true },
  { x: 26.7, z: -13.2, w: 12.0, d: 11.8, h: 14.2, tier: 2, kind: 'brick_midrise' },
  { x: 13.2, z: -26.7, w: 11.6, d: 12.0, h: 7.8, tier: 1, kind: 'corner_retail' },
  { x: 26.7, z: -26.7, w: 12.0, d: 12.0, h: 19.5, tier: 3, kind: 'stepped_artdeco', shadow: true },

  // NW Inner Block (-X, -Z)
  { x: -13.0, z: -13.4, w: 10.8, d: 11.4, h: 7.6, tier: 1, kind: 'corner_retail' },
  { x: -26.7, z: -13.2, w: 12.0, d: 11.8, h: 22.0, tier: 3, kind: 'teal_skyscraper', shadow: true },
  { x: -13.2, z: -26.7, w: 11.6, d: 12.0, h: 14.0, tier: 2, kind: 'midrise_office' },
  { x: -26.7, z: -26.7, w: 12.0, d: 12.0, h: 12.8, tier: 2, kind: 'brick_midrise' },

  // SW Inner Block (-X, +Z)
  { x: -13.2, z: 13.2, w: 11.4, d: 11.4, h: 11.6, tier: 2, kind: 'midrise_commercial' },
  { x: -26.7, z: 13.2, w: 12.0, d: 11.8, h: 15.2, tier: 2, kind: 'brick_midrise' },
  { x: -13.2, z: 26.7, w: 11.6, d: 12.0, h: 7.5, tier: 1, kind: 'corner_retail' },
  { x: -26.7, z: 26.7, w: 12.0, d: 12.0, h: 22.5, tier: 3, kind: 'glass_tower', shadow: true },

  // SE Inner Block (+X, +Z)
  { x: 13.2, z: 13.2, w: 11.4, d: 11.4, h: 8.0, tier: 1, kind: 'corner_retail' },
  { x: 26.7, z: 13.2, w: 12.0, d: 11.8, h: 14.6, tier: 2, kind: 'midrise_office' },
  { x: 13.2, z: 26.7, w: 11.6, d: 12.0, h: 21.5, tier: 3, kind: 'teal_skyscraper', shadow: true },
  { x: 26.7, z: 26.7, w: 12.0, d: 12.0, h: 17.0, tier: 2, kind: 'stepped_artdeco' },

  // === 8 MID-RING DOWNTOWN BLOCKS (`[±43.2 .. ±63.9] x [±7.4 .. ±32.8]`, 2 wide parcels per block = 16) ===
  { x: -53.5, z: -13.2, w: 20.2, d: 11.8, h: 25.0, tier: 3, kind: 'glass_tower' },
  { x: -53.5, z: -26.7, w: 20.2, d: 12.0, h: 14.5, tier: 2, kind: 'brick_midrise' },
  { x: -53.5, z: 13.2, w: 20.2, d: 11.8, h: 13.2, tier: 2, kind: 'midrise_office' },
  { x: -53.5, z: 26.7, w: 20.2, d: 12.0, h: 19.5, tier: 3, kind: 'stepped_artdeco' },

  { x: 53.5, z: -13.2, w: 20.2, d: 11.8, h: 14.0, tier: 2, kind: 'midrise_commercial' },
  { x: 53.5, z: -26.7, w: 20.2, d: 12.0, h: 21.5, tier: 3, kind: 'stepped_artdeco' },
  { x: 53.5, z: 13.2, w: 20.2, d: 11.8, h: 25.5, tier: 3, kind: 'glass_tower' },
  { x: 53.5, z: 26.7, w: 20.2, d: 12.0, h: 13.8, tier: 2, kind: 'brick_midrise' },

  { x: -26.7, z: -53.5, w: 12.0, d: 20.2, h: 15.5, tier: 2, kind: 'brick_midrise' },
  { x: -13.2, z: -53.5, w: 11.8, d: 20.2, h: 12.4, tier: 2, kind: 'midrise_office' },
  { x: 13.2, z: -53.5, w: 11.8, d: 20.2, h: 24.0, tier: 3, kind: 'teal_skyscraper' },
  { x: 26.7, z: -53.5, w: 12.0, d: 20.2, h: 14.2, tier: 2, kind: 'midrise_commercial' },

  { x: -26.7, z: 53.5, w: 12.0, d: 20.2, h: 23.0, tier: 3, kind: 'glass_tower' },
  { x: -13.2, z: 53.5, w: 11.8, d: 20.2, h: 13.0, tier: 2, kind: 'brick_midrise' },
  { x: 13.2, z: 53.5, w: 11.8, d: 20.2, h: 12.2, tier: 2, kind: 'midrise_commercial' },
  { x: 26.7, z: 53.5, w: 12.0, d: 20.2, h: 18.5, tier: 3, kind: 'stepped_artdeco' },

  // === 4 MID-CORNER TWIN-PARCEL HIGH-RISE BLOCKS (`[±43.2 .. ±63.9] x [±43.2 .. ±63.9]`) ===
  { x: -53.5, z: -53.5, w: 20.2, d: 20.4, h: 27.5, tier: 3, kind: 'corner_twin_teal' },
  { x: 53.5, z: -53.5, w: 20.2, d: 20.4, h: 23.0, tier: 3, kind: 'corner_twin_glass' },
  { x: -53.5, z: 53.5, w: 20.2, d: 20.4, h: 21.0, tier: 3, kind: 'corner_twin_glass' },
  { x: 53.5, z: 53.5, w: 20.2, d: 20.4, h: 26.5, tier: 3, kind: 'corner_twin_teal' },

  // === CONTINUOUS ELEVATED MONORAIL VIADUCT ALONG `Z = -38` AVENUE ===
  { x: -40.5, z: -38, w: 53.8, d: 3.1, h: 5.8, tier: 2, kind: 'monorail_long' },
  { x: 0, z: -38, w: 26.8, d: 3.1, h: 5.8, tier: 2, kind: 'monorail_span' },
  { x: 40.5, z: -38, w: 53.8, d: 3.1, h: 5.8, tier: 2, kind: 'monorail_long' },
];

/**
 * Append procedural architectural geometry for a building archetype into `b` at `(ox, oz)`.
 * @param {Builder} b
 * @param {{w:number, d:number, h:number, kind:string}} spec
 * @param {number} [ox=0]
 * @param {number} [oz=0]
 */
export function stampBuildingGeometry(b, spec, ox = 0, oz = 0) {
  const { w, d, h, kind } = spec;
  if (kind === 'corner_twin_teal' || kind === 'corner_twin_glass') {
    const towerKind = kind === 'corner_twin_teal' ? 'teal_skyscraper' : 'glass_tower';
    stampBuildingGeometry(b, { w, d: 9.4, h: 15.5, kind: 'brick_midrise' }, ox, oz - 5.5);
    stampBuildingGeometry(b, { w, d: 9.6, h, kind: towerKind }, ox, oz + 5.4);
    return;
  }
  b.at(ox, 0, oz, 0);

  if (kind === 'monorail_span' || kind === 'monorail_long') {
    const piers = kind === 'monorail_long' ? [-0.43, -0.15, 0.15, 0.43] : [-0.38, 0.38];
    for (const pk of piers) {
      b.box('concrete', 1.35, h - 1.05, 1.45, w * pk, (h - 1.05) * 0.5, 0);
    }
    b.box('concreteWarm', w, 1.05, d, 0, h - 0.52, 0);
    b.box('concreteDark', w, 0.28, d * 1.08, 0, h + 0.1, 0);
    const trainW = kind === 'monorail_long' ? 16.5 : w * 0.62;
    const trainX = kind === 'monorail_long' ? w * 0.22 : 0;
    b.rbox('carWhite', trainW, 1.25, 1.9, trainX, h + 0.72, 0, 0.24);
    b.gbox('neonCyan', 1.35, trainW * 0.9, 0.24, 1.96, trainX, h + 0.8, 0);
  } else if (kind === 'glass_tower' || kind === 'teal_skyscraper') {
    const glassKey = kind === 'teal_skyscraper' ? 'glassTeal' : 'glass';
    b.box('concreteDark', w * 1.03, 2.8, d * 1.03, 0, 1.4, 0);
    b.box('glassLit', w * 0.90, 1.65, d * 1.05, 0, 1.35, 0);
    b.box('glassLit', w * 1.05, 1.65, d * 0.90, 0, 1.35, 0);
    b.box(glassKey, w, h - 2.8, d, 0, 2.8 + (h - 2.8) * 0.5, 0);
    for (let fy = 6.4; fy < h - 2.4; fy += 4.4) {
      b.box('concreteDark', w * 1.015, 0.34, d * 1.015, 0, fy, 0);
      if (((fy * 3) | 0) % 2 === 0) {
        b.box('glassLit', w * 0.84, 0.72, d * 1.01, 0, fy + 1.35, 0);
        b.box('glassLit', w * 1.01, 0.72, d * 0.84, 0, fy + 1.35, 0);
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('concrete', 0.68, h, 0.68, sx * (w * 0.49), h * 0.5, sz * (d * 0.49));
      }
    }
    const padR = Math.min(w, d);
    b.box('concrete', w * 0.78, 1.7, d * 0.78, 0, h + 0.85, 0);
    b.cyl('concreteDark', padR * 0.29, padR * 0.29, 0.24, 14, 0, h + 1.82, 0);
    b.torus('yellowLine', padR * 0.24, 0.085, 0, h + 1.95, 0, Math.PI / 2, 0, 0, 14);
    b.box('whiteLine', 0.2, 0.08, padR * 0.22, -padR * 0.075, h + 1.96, 0);
    b.box('whiteLine', 0.2, 0.08, padR * 0.22, padR * 0.075, h + 1.96, 0);
    b.box('whiteLine', padR * 0.16, 0.08, 0.2, 0, h + 1.96, 0);
    b.gbox(kind === 'teal_skyscraper' ? 'neonCyan' : 'neonAmber', 1.45, w * 0.96, 0.32, d * 0.96, 0, h - 0.4, 0);
    b.cyl('steel', 0.11, 0.2, 3.0, 6, w * 0.28, h + 3.1, -d * 0.28);
    b.gball('carRed', 2.0, 0.32, 0, w * 0.28, h + 4.7, -d * 0.28);
  } else if (kind === 'stepped_artdeco') {
    const h1 = h * 0.46;
    const h2 = h * 0.32;
    const h3 = h - h1 - h2;
    b.box('concreteDark', w * 1.02, 2.4, d * 1.02, 0, 1.2, 0);
    b.box('sandstone', w, h1 - 2.4, d, 0, 2.4 + (h1 - 2.4) * 0.5, 0);
    b.box('glass', w * 0.86, h1 - 3.4, d * 1.01, 0, 2.6 + (h1 - 3.4) * 0.5, 0);
    b.box('glass', w * 1.01, h1 - 3.4, d * 0.86, 0, 2.6 + (h1 - 3.4) * 0.5, 0);
    b.box('concreteDark', w * 1.03, 0.45, d * 1.03, 0, h1, 0);

    b.box('sandstone', w * 0.80, h2, d * 0.80, 0, h1 + h2 * 0.5, 0);
    b.box('glass', w * 0.66, h2 - 0.8, d * 0.815, 0, h1 + h2 * 0.5, 0);
    b.box('glass', w * 0.815, h2 - 0.8, d * 0.66, 0, h1 + h2 * 0.5, 0);
    b.box('concreteDark', w * 0.83, 0.4, d * 0.83, 0, h1 + h2, 0);

    b.box('sandstone', w * 0.58, h3, d * 0.58, 0, h1 + h2 + h3 * 0.5, 0);
    b.gbox('neonAmber', 1.35, w * 0.60, 0.3, d * 0.60, 0, h - 0.3, 0);
    b.box('concreteWarm', w * 0.34, 1.4, d * 0.34, 0, h + 0.7, 0);
    b.cyl('steel', 0.09, 0.2, 2.8, 6, 0, h + 2.7, 0);
  } else if (kind === 'brick_midrise') {
    const bodyCol = ((ox + oz) | 0) % 2 === 0 ? 'brick' : 'terracotta';
    b.box('concreteDark', w * 1.02, 2.3, d * 1.02, 0, 1.15, 0);
    b.box('glassLit', w * 0.84, 1.35, d * 1.035, 0, 1.15, 0);
    b.box('awningGreen', w * 0.86, 0.32, d * 1.07, 0, 2.05, 0);
    b.box(bodyCol, w, h - 2.3, d, 0, 2.3 + (h - 2.3) * 0.5, 0);
    for (let fy = 4.3; fy < h - 1.1; fy += 2.8) {
      b.box('glass', w * 0.84, 1.05, d * 1.01, 0, fy, 0);
      b.box('glass', w * 1.01, 1.05, d * 0.84, 0, fy, 0);
      b.box('sandstone', w * 1.02, 0.22, d * 1.02, 0, fy - 0.62, 0);
    }
    b.box('sandstone', w * 1.04, 0.65, d * 1.04, 0, h + 0.32, 0);
    b.box('steel', w * 0.28, 1.1, d * 0.26, w * 0.2, h + 1.1, d * 0.16);
    b.cyl('wood', 0.72, 0.72, 1.35, 8, -w * 0.22, h + 1.55, -d * 0.22);
    b.cone('concreteDark', 0.82, 0.55, 8, -w * 0.22, h + 2.5, -d * 0.22);
  } else if (kind === 'corner_retail') {
    const upperCol = ((ox * 3 + oz) | 0) % 2 === 0 ? 'sandstone' : 'terracotta';
    const awnCol = ((ox + oz * 2) | 0) % 2 === 0 ? 'awningRed' : 'awningGreen';
    b.box('concreteDark', w * 1.02, 2.6, d * 1.02, 0, 1.3, 0);
    b.box('glassLit', w * 0.86, 1.7, d * 1.04, 0, 1.2, 0);
    b.box('glassLit', w * 1.04, 1.7, d * 0.86, 0, 1.2, 0);
    b.box(awnCol, w * 0.90, 0.38, d * 1.08, 0, 2.25, 0);
    b.box(awnCol, w * 1.08, 0.38, d * 0.90, 0, 2.25, 0);
    b.box(upperCol, w, h - 2.6, d, 0, 2.6 + (h - 2.6) * 0.5, 0);
    for (let fy = 4.4; fy < h - 0.9; fy += 2.3) {
      b.box('glass', w * 0.84, 0.95, d * 1.012, 0, fy, 0);
      b.box('glass', w * 1.012, 0.95, d * 0.84, 0, fy, 0);
    }
    b.box('concreteDark', w * 1.04, 0.55, d * 1.04, 0, h + 0.27, 0);
    b.gbox(awnCol === 'awningRed' ? 'neonAmber' : 'neonCyan', 1.35, w * 0.62, 0.42, 0.32, 0, h + 0.85, d * 0.44);
    b.box('steel', w * 0.26, 0.85, d * 0.24, -w * 0.18, h + 0.95, -d * 0.15);
    b.box('steel', w * 0.20, 0.68, d * 0.20, w * 0.2, h + 0.86, -d * 0.12);
  } else {
    const bodyKey = kind === 'midrise_commercial' ? 'concreteWarm' : 'concrete';
    b.box('concreteDark', w * 1.03, 2.5, d * 1.03, 0, 1.25, 0);
    b.box(bodyKey, w, h - 2.5, d, 0, 2.5 + (h - 2.5) * 0.5, 0);
    for (let fy = 4.5; fy < h - 1.2; fy += 2.9) {
      b.box('glass', w * 0.86, 1.15, d * 1.01, 0, fy, 0);
      b.box('glass', w * 1.01, 1.15, d * 0.86, 0, fy, 0);
    }
    b.box('concreteDark', w * 1.04, 0.64, d * 1.04, 0, h + 0.32, 0);
    b.box('steel', w * 0.32, 1.15, d * 0.28, w * 0.2, h + 1.1, -d * 0.18);
    b.box('glassLit', w * 0.28, 0.52, d * 0.28, -w * 0.2, h + 0.86, d * 0.18);
    b.gbox('neonAmber', 1.25, w * 0.86, 0.34, d * 1.025, 0, 2.35, 0);
  }

  if (b.subdiv && kind !== 'monorail_span' && kind !== 'monorail_long') {
    // Structural interior concrete floor plates, steel frame columns & elevator core revealed when outer bays shear away!
    const stepY = h > 16 ? 4.4 : 3.4;
    for (let fy = stepY; fy < h - 1.4; fy += stepY) {
      b.box('concreteDark', w * 0.94, 0.28, d * 0.94, 0, fy, 0);
    }
    b.box('concreteDark', w * 0.24, h * 0.92, d * 0.24, 0, h * 0.46, 0);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('steel', 0.36, h * 0.92, 0.36, sx * w * 0.26, h * 0.46, sz * d * 0.26);
      }
    }
  }

  b.at(0, 0, 0, 0);
}

/** @param {import('three').Group} root */
export function buildGroundAndGrid(root) {
  const b = new Builder(CITY_PAL);
  b.inlineGlow = true;

  b.box('asphalt', 192, 2.0, 192, 0, -1.0, 0);
  b.box('concrete', 196, 2.5, 4.2, 0, -0.85, -96);
  b.box('concrete', 196, 2.5, 4.2, 0, -0.85, 96);
  b.box('concrete', 4.2, 2.5, 196, -96, -0.85, 0);
  b.box('concrete', 4.2, 2.5, 196, 96, -0.85, 0);
  b.box('water', 560, 0.5, 560, 0, -2.1, 0);

  b.cyl('concreteDark', 8.6, 8.6, 0.045, 24, 0, 0.022, 0);
  b.cyl('asphalt', 7.4, 7.4, 0.052, 24, 0, 0.026, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box('yellowLine', 1.25, 0.06, 0.36, Math.cos(a) * 8.0, 0.032, Math.sin(a) * 8.0, 0, -a, 0);
  }

  const streets = [
    { c: 0, half: 5.4, lanes: true },
    { c: -38, half: 4.0, lanes: false },
    { c: 38, half: 4.0, lanes: false },
    { c: -68, half: 2.9, lanes: false },
    { c: 68, half: 2.9, lanes: false },
  ];
  const allCenters = [-68, -38, 0, 38, 68];
  const nearAnyIntersection = (/** @type {number} */ t) => {
    for (const ic of allCenters) {
      if (Math.abs(t - ic) < (ic === 0 ? 7.2 : 5.4)) return true;
    }
    return false;
  };

  for (const st of streets) {
    for (let t = -90; t <= 90; t += 6.5) {
      if (nearAnyIntersection(t)) continue;
      if (st.lanes) {
        b.box('yellowLine', 0.16, 0.055, 3.8, st.c - 0.22, 0.028, t);
        b.box('yellowLine', 0.16, 0.055, 3.8, st.c + 0.22, 0.028, t);
        b.box('yellowLine', 3.8, 0.055, 0.16, t, 0.028, st.c - 0.22);
        b.box('yellowLine', 3.8, 0.055, 0.16, t, 0.028, st.c + 0.22);
        b.box('whiteLine', 0.16, 0.052, 2.0, st.c + 2.65, 0.027, t);
        b.box('whiteLine', 0.16, 0.052, 2.0, st.c - 2.65, 0.027, t);
        b.box('whiteLine', 2.0, 0.052, 0.16, t, 0.027, st.c + 2.65);
        b.box('whiteLine', 2.0, 0.052, 0.16, t, 0.027, st.c - 2.65);
      } else {
        b.box('yellowLine', 0.22, 0.055, 2.8, st.c, 0.028, t);
        b.box('yellowLine', 2.8, 0.055, 0.22, t, 0.028, st.c);
      }
    }

    if (Math.abs(st.c) <= 38) {
      for (const inter of allCenters) {
        const off = (inter === 0 ? 5.4 : Math.abs(inter) === 38 ? 4.0 : 2.9) + 1.35;
        const span = st.half - 0.8;
        for (let k = -span; k <= span + 0.01; k += 1.35) {
          b.box('whiteLine', 0.48, 0.055, 1.9, st.c + k, 0.03, inter + off);
          b.box('whiteLine', 0.48, 0.055, 1.9, st.c + k, 0.03, inter - off);
          b.box('whiteLine', 1.9, 0.055, 0.48, inter + off, 0.03, st.c + k);
          b.box('whiteLine', 1.9, 0.055, 0.48, inter - off, 0.03, st.c + k);
        }
      }
    }
  }

  for (const [x0, x1] of BLOCK_BANDS) {
    const bw = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    for (const [z0, z1] of BLOCK_BANDS) {
      const bd = z1 - z0;
      const cz = (z0 + z1) * 0.5;
      b.box('concreteDark', bw, 0.18, bd, cx, 0.09, cz);
      b.box('concreteWarm', bw - 1.1, 0.20, bd - 1.1, cx, 0.10, cz);
      b.box('alley', 1.35, 0.208, bd - 2.2, cx, 0.104, cz);
      b.box('alley', bw - 2.2, 0.208, 1.35, cx, 0.104, cz);
    }
  }

  for (const ave of [-38, 0, 38]) {
    const curb = (ave === 0 ? 5.4 : 4.0) + 0.55;
    for (let t = -82; t <= 82; t += 18) {
      if (nearAnyIntersection(t)) continue;
      b.cyl('steel', 0.08, 0.11, 2.9, 5, ave + curb, 1.45, t);
      b.gball('neonAmber', 1.85, 0.20, 0, ave + curb, 2.95, t);
      b.cyl('steel', 0.08, 0.11, 2.9, 5, t, 1.45, ave - curb);
      b.gball('neonAmber', 1.85, 0.20, 0, t, 2.95, ave - curb);
    }
  }
  for (let p = -84; p <= 84; p += 28) {
    b.gball('neonCyan', 1.65, 0.22, 0, p, 0.85, -94.6);
    b.gball('neonCyan', 1.65, 0.22, 0, p, 0.85, 94.6);
    b.gball('neonCyan', 1.65, 0.22, 0, -94.6, 0.85, p);
    b.gball('neonCyan', 1.65, 0.22, 0, 94.6, 0.85, p);
  }

  const groundGroup = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  groundGroup.updateMatrixWorld(true);
  groundGroup.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(groundGroup);
}

/**
 * @param {import('three').Group} root
 * @param {Array<{x:number, z:number, hw:number, hd:number}>} staticColliders
 */
export function buildOuterDistrictAndSkyline(root, staticColliders) {
  const b = new Builder(CITY_PAL);
  b.inlineGlow = true;
  const rnd = mulberry32(9912);
  const kinds = ['brick_midrise', 'midrise_office', 'midrise_commercial', 'corner_retail', 'stepped_artdeco'];

  for (let bi = 0; bi < 6; bi++) {
    for (let bj = 0; bj < 6; bj++) {
      if (bi > 0 && bi < 5 && bj > 0 && bj < 5) continue;
      const [x0, x1] = BLOCK_BANDS[bi];
      const [z0, z1] = BLOCK_BANDS[bj];
      const cx = (x0 + x1) * 0.5;
      const cz = (z0 + z1) * 0.5;
      const bw = x1 - x0 - 2.4;
      const bd = z1 - z0 - 2.4;
      const isForegroundEdge = cx > 65 || cz > 65;
      const splitX = bw >= bd;
      for (const s of [-1, 1]) {
        const pw = splitX ? bw * 0.46 : bw * 0.94;
        const pd = splitX ? bd * 0.94 : bd * 0.46;
        const px = cx + (splitX ? s * (bw * 0.265) : 0);
        const pz = cz + (splitX ? 0 : s * (bd * 0.265));
        const ph = isForegroundEdge ? 6.4 + rnd() * 4.2 : 8.6 + rnd() * 9.5;
        const kind = kinds[(rnd() * kinds.length) | 0];
        stampBuildingGeometry(b, { w: pw, d: pd, h: ph, kind }, px, pz);
        staticColliders.push({ x: px, z: pz, hw: pw * 0.5, hd: pd * 0.5 });
      }
    }
  }

  const skyCols = ['concreteDark', 'glass', 'glassTeal', 'brick', 'sandstone'];
  for (let i = 0; i < 72; i++) {
    const ang = (i / 72) * Math.PI * 2 + (rnd() - 0.5) * 0.04;
    const dist = 132 + (i % 3) * 22 + rnd() * 14;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const w = 12 + rnd() * 13;
    const d = 12 + rnd() * 13;
    const h = 16 + rnd() * 38;
    const col = skyCols[i % skyCols.length];
    b.box(col, w, h, d, x, h * 0.5 - 1.6, z);
    if (h > 32) b.box(col, w * 0.68, 5.5, d * 0.68, x, h + 1.1, z);
    if (rnd() < 0.58) b.gbox(i % 3 === 0 ? 'neonCyan' : 'neonAmber', 1.35, w * 0.92, 0.42, d * 0.92, x, h - 2.2, z);
  }

  const skyGroup = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
  skyGroup.updateMatrixWorld(true);
  skyGroup.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  root.add(skyGroup);
}

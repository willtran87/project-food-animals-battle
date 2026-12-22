// @ts-check
/**
 * 16-Tile 128x128 Artisanal Pixel-Art Surface Atlas & Complete Bio-Culinary Material Registry
 * (`src/gfx/atlas-patterns.js`).
 *
 * Eliminates `Tile 7` (skyscraper concrete window) fallbacks on character meshes and provides crisp,
 * high-definition procedural surface relief for stepped pixel-art toon shading & subsurface translucency.
 */
import * as THREE from 'three';

/** @type {THREE.Texture | null} */
let PATTERNS = null;

/**
 * Generate (or return cached) 16-tile `128x128` (`2048x128`) Nearest-Filtered procedural surface atlas.
 * Neutral value is `128` (`kbPat = 1.0`); values `< 128` carve shadow relief crevices and values `> 128`
 * raise specular/toon highlight ridges.
 * @returns {THREE.Texture}
 */
export function getPatternAtlas() {
  if (PATTERNS) return PATTERNS;
  const T = 128;
  const W = T * 16;
  const data = new Uint8Array(W * T * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 128;
    data[i + 1] = 128;
    data[i + 2] = 128;
    data[i + 3] = 255;
  }

  let seed = 19;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  /** @param {number} ox @param {number} x @param {number} y @param {number} w @param {number} h @param {number} v */
  const fillBlock = (ox, x, y, w, h, v) => {
    const val = v < 0 ? 0 : v > 255 ? 255 : v | 0;
    const xEnd = x + w;
    for (let ry = y; ry < y + h; ry++) {
      // Match CanvasTexture's flipY=true V-axis directly in pixel memory (DataTexture row 0 = v=0 = bottom)
      const rowOff = ((T - 1 - ry) * W + ox) * 4;
      for (let rx = x; rx < xEnd; rx++) {
        const idx = rowOff + rx * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
      }
    }
  };

  /** @param {number} t @param {number} x @param {number} y @param {number} w @param {number} h @param {number} v */
  const px = (t, x, y, w, h, v) => {
    const sx = (((x | 0) % T) + T) % T;
    const sy = (((y | 0) % T) + T) % T;
    const rw = Math.min(w | 0, T);
    const rh = Math.min(h | 0, T);
    const w1 = Math.min(rw, T - sx);
    const w2 = rw - w1;
    const h1 = Math.min(rh, T - sy);
    const h2 = rh - h1;
    const ox = t * T;
    if (w1 > 0 && h1 > 0) fillBlock(ox, sx, sy, w1, h1, v);
    if (w2 > 0 && h1 > 0) fillBlock(ox, 0, sy, w2, h1, v);
    if (w1 > 0 && h2 > 0) fillBlock(ox, sx, 0, w1, h2, v);
    if (w2 > 0 && h2 > 0) fillBlock(ox, 0, 0, w2, h2, v);
  };

  // Tile 1 (idx 0): Artisan honeycomb brioche crumb & golden Maillard oven blisters
  for (let i = 0; i < 950; i++) {
    px(0, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 3) | 0), 1 + ((rnd() * 2) | 0), rnd() < 0.52 ? 104 : 152);
  }
  for (let i = 0; i < 150; i++) {
    const cx = (rnd() * T) | 0;
    const cy = (rnd() * T) | 0;
    const bw = 3 + ((rnd() * 4) | 0);
    px(0, cx, cy, bw, 3, 92);
    px(0, cx, cy - 1, bw, 1, 162);
    px(0, cx + 1, cy + 3, bw - 1, 1, 110);
  }

  // Tile 2 (idx 1): Painterly interlocking diamond/teardrop kaiju scales with smooth raised dorsal keels
  for (let row = 0; row < 16; row++) {
    const y = row * 8;
    const off = (row % 2) * 8;
    for (let x = off; x < T + 8; x += 16) {
      // Soft imbricated lower scale shadow rim + tapered lower-tip shadow tuck
      px(1, x + 3, y + 6, 10, 2, 104);
      px(1, x + 5, y + 7, 6, 1, 96);
      px(1, x + 1, y + 4, 2, 2, 110);
      px(1, x + 13, y + 4, 2, 2, 110);
      // Smooth beveled scale dome & crisp dorsal micro-keel catchlight
      px(1, x + 3, y + 1, 10, 2, 144);
      px(1, x + 7, y + 1, 2, 3, 156);
      px(1, x + 6, y + 2, 4, 3, 150);
      px(1, x + 4, y + 3, 8, 3, 136);
    }
  }

  // Tile 3 (idx 2): Concentric keratin osteoderm growth rings & horn/claw longitudinal ridges
  for (let y = 0; y < T; y += 6) {
    px(2, 0, y, T, 1, y % 12 === 0 ? 92 : 112);
    px(2, 0, y + 1, T, 1, 148);
  }
  for (let x = 0; x < T; x += 8) {
    px(2, x, 0, 2, T, 104);
    px(2, x + 2, 0, 2, T, 150);
  }

  // Tile 4 (idx 3): Fine fibrous wood cocktail-skewer & sinew striation grain
  for (let y = 0; y < T; y += 2) {
    let x = 0;
    while (x < T) {
      const w = 8 + ((rnd() * 20) | 0);
      px(3, x, y, w, 1, (y % 4 === 0 ? 100 : 142) + ((rnd() * 14) | 0));
      x += w + 2;
    }
  }

  // Tile 5 (idx 4): Delicate botanical mint/lettuce leaf venation & velvety chlorophyll sheen
  for (let x = 0; x < T; x += 32) {
    px(4, x, 0, 3, T, 150);
    px(4, x + 3, 0, 1, T, 110);
  }
  for (let i = -T; i < T * 2; i += 16) {
    for (let k = 0; k < T; k++) {
      px(4, i + k, k, 2, 1, 144);
      px(4, i + k + 2, k, 1, 1, 112);
      if (k % 4 === 0) px(4, i - k + T, k, 1, 1, 138);
    }
  }

  // Tile 6 (idx 5): Simmering molten cheddar & golden butter emulsion blisters
  for (let i = 0; i < 320; i++) {
    const bx = (rnd() * T) | 0;
    const by = (rnd() * T) | 0;
    const bw = 4 + ((rnd() * 6) | 0);
    px(5, bx, by, bw, 3, rnd() < 0.48 ? 110 : 156);
    px(5, bx + 1, by - 1, Math.max(2, bw - 2), 1, 168);
  }

  // Tile 7 (idx 6): Concrete mid-rise facade panels (WORLD BUILDINGS ONLY!)
  for (let y = 0; y < T; y += 32) px(6, 0, y, T, 2, 102);
  for (let x = 0; x < T; x += 32) px(6, x, 0, 2, T, 108);
  for (let y = 8; y < T; y += 32) {
    for (let x = 8; x < T; x += 32) {
      px(6, x, y, 16, 16, 92);
      px(6, x, y, 16, 4, 146);
    }
  }

  // Tile 8 (idx 7): Asphalt & stone micro-grain
  for (let i = 0; i < 1400; i++) px(7, (rnd() * T) | 0, (rnd() * T) | 0, 2, 2, rnd() < 0.5 ? 114 : 140);

  // Tile 9 (idx 8): Skyscraper glass curtain-wall grid
  for (let y = 0; y < T; y += 16) px(8, 0, y, T, 2, 90);
  for (let x = 0; x < T; x += 16) px(8, x, 0, 2, T, 94);
  for (let y = 4; y < T; y += 16) {
    for (let x = 4; x < T; x += 16) {
      const lit = rnd() < 0.34 ? 162 : 122;
      px(8, x, y, 12, 12, lit);
    }
  }

  // Tile 10 (idx 9): Plush flowing directional Silverback Yeti snow-fur locks & silky tapered guard hairs (zero pixel-sweater grid!)
  for (let i = 0; i < 420; i++) {
    const sx = (rnd() * T) | 0;
    const sy = (rnd() * T) | 0;
    const len = 12 + ((rnd() * 14) | 0);
    const drift = rnd() < 0.5 ? 1 : -1;
    const hi = 140 + ((rnd() * 12) | 0);
    const lo = 102 + ((rnd() * 10) | 0);
    for (let k = 0; k < len; k++) {
      const dx = Math.round(Math.sin((k / len) * Math.PI) * drift);
      const w = k < len * 0.65 ? 2 : 1;
      px(9, sx + dx, sy + k, w, 1, hi);
      px(9, sx + dx + w, sy + k, 1, 1, lo);
    }
  }
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    const off = (row % 2) * 8 + ((row * 3) % 5);
    for (let x = off; x < T + 12; x += 16) {
      px(9, x + 2, y + 2, 6, 8, 138);
      px(9, x + 4, y + 10, 3, 5, 148);
      px(9, x + 1, y + 12, 2, 4, 106);
      px(9, x + 8, y + 11, 2, 4, 108);
    }
  }

  // Tile 11 (idx 10): Recessed strawberry achene seed dimples & glossy berry/boba glaze
  for (let row = 0; row < 16; row++) {
    const y = row * 8 + 2;
    const off = (row % 2) * 7;
    for (let x = off; x < T; x += 14) {
      px(10, x, y, 4, 4, 88);
      px(10, x + 1, y + 1, 2, 2, 174); // golden seed achene highlight
      px(10, x, y - 1, 4, 1, 156); // upper dimple catchlight
    }
  }

  // Tile 12 (idx 11): Teardrop toasted sesame seeds & flaky sea-salt flecks on artisan brioche crown
  for (let i = 0; i < 160; i++) {
    const x = (rnd() * T) | 0;
    const y = (rnd() * T) | 0;
    px(11, x + 1, y, 2, 1, 178);
    px(11, x, y + 1, 4, 2, 172);
    px(11, x + 1, y + 3, 3, 1, 92);
  }

  // Tile 13 (idx 12): Wavy smoky seared bacon muscle-to-cream-fat marbling ribbons
  for (let x = 0; x < T; x++) {
    const wave = Math.round(Math.sin((x / T) * Math.PI * 4) * 4 + Math.sin((x / T) * Math.PI * 10) * 1.5);
    for (let y = 0; y < T; y += 16) {
      px(12, x, y + wave, 1, 5, 166); // creamy seared bacon fat band
      px(12, x, y + wave + 5, 1, 3, 88); // crispy charred Maillard edge
      px(12, x, y + wave + 8, 1, 5, 118); // smoked mahogany meat band
    }
  }

  // Tile 14 (idx 13): Conchoidal crystalline glacier-ice facets & internal frost cleavage planes
  for (let i = -T; i < T * 2; i += 18) {
    for (let k = 0; k < T; k++) {
      px(13, i + k, k, 2, 1, 170);
      px(13, i + k + 2, k, 1, 1, 96);
      if ((k & 1) === 0) px(13, i - (k >> 1) + T, k, 2, 1, 154);
    }
  }

  // Tile 15 (idx 14): Sleek organic honeydew/watermelon rind marbling & reticulated corky net veins (zero square window-screen mesh!)
  for (let x = 0; x < T; x++) {
    for (let y = 0; y < T; y++) {
      const wave = Math.sin((x / T) * Math.PI * 8 + Math.sin((y / T) * Math.PI * 4) * 1.15);
      const fine = Math.sin((y / T) * Math.PI * 10 + Math.cos((x / T) * Math.PI * 6) * 0.85);
      const net = Math.abs(Math.sin(((x + y * 0.8) / T) * Math.PI * 10) * Math.sin(((x - y * 0.9) / T) * Math.PI * 8));
      if (net > 0.78) {
        px(14, x, y, 1, 1, 146);
      } else if (wave > 0.68) {
        px(14, x, y, 1, 1, 142);
      } else if (wave < -0.72) {
        px(14, x, y, 1, 1, 102);
      } else if (fine > 0.82 && ((x + y) & 1) === 0) {
        px(14, x, y, 1, 1, 136);
      }
    }
  }

  // Tile 16 (idx 15): Crisp hexagonal insect compound-eye ommatidia & wet heirloom tomato/olive pores
  for (let row = 0; row < 20; row++) {
    const y = Math.floor(row * 6.4);
    const off = (row % 2) * 4;
    for (let x = off; x < T; x += 8) {
      px(15, x + 1, y, 5, 1, 92);
      px(15, x, y + 1, 1, 4, 94);
      px(15, x + 2, y + 1, 3, 2, 168);
      px(15, x + 2, y + 3, 3, 2, 134);
    }
  }

  const tex = new THREE.DataTexture(data, W, T, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  PATTERNS = tex;
  return tex;
}

/**
 * 1-based tile indices in `PATTERNS` across all Titan, Minion, and World palette keys.
 * @type {Record<string, number>}
 */
export const KEY_TILE = {
  // Bakery / Brioche / Wafer
  toast: 1,
  crumb: 1,
  crown: 12,
  seed: 12,
  seedCream: 12,
  crust: 3,
  charCrumb: 3,
  shellRim: 3,
  wafer: 15,
  choc: 4,
  granola: 1,

  // Reptile / Dragon / Keratin Scales & Claws
  scale: 2,
  scaleTop: 2,
  scaleMid: 2,
  scaleLight: 2,
  scaleDark: 2,
  scaleSpot: 2,
  belly: 2,
  bellyDeep: 2,
  taroDeep: 2,
  taroMid: 2,
  taroBright: 2,
  taroLight: 2,
  cream: 2,
  creamShade: 2,
  skinBlue: 2,
  claw: 3,
  clawBase: 3,
  goldFin: 3,
  goldDark: 3,
  tanRim: 3,
  wood: 4,

  // Botanical / Melon / Mint / Lettuce
  lettuce: 5,
  lettuceDark: 5,
  mintDeep: 5,
  mintMid: 5,
  mintBright: 5,
  melonFlesh: 5,
  melonCore: 5,
  rindDeep: 15,
  rindMid: 15,
  limeBright: 15,
  limeLight: 15,

  // Molten Dairy / Honey / Nectar
  butter: 6,
  butterRich: 6,
  cheese: 6,
  boilSeam: 6,
  boilCore: 6,
  acidSap: 6,
  seedGold: 6,
  foam: 6,

  // Silverback Snow Fur
  fur: 10,
  furBright: 10,
  furCream: 10,
  furShadow: 10,
  furDeep: 10,

  // Berries / Compote / Boba / Bacon / Produce
  berry: 11,
  berryDark: 11,
  strawberry: 11,
  strawHeart: 11,
  compote: 11,
  boba: 11,
  bobaRuby: 11,
  straw: 3,
  strawDark: 3,
  cupRim: 14,
  cupTea: 14,
  cupTeaDeep: 14,
  iceCube: 14,
  mouth: 16,
  bobaCore: 0,
  bacon: 13,
  baconFat: 13,
  tomato: 16,
  olive: 16,
  pimento: 16,
  tongue: 16,

  // Cryo Ice & Compound/Tracking Eyes
  ice: 14,
  iceDark: 14,
  iceCore: 14,
  spoonBlue: 14,
  spoonRim: 14,
  mintDew: 14,
  eye: 16,
  eyeJade: 16,
  eyeDeep: 16,
  pupil: 0,

  // World Architecture & 35 Arena Biome Keys (eliminates reptile-scale fallback on oceans, docks, snow & stone!)
  concrete: 7,
  concreteDark: 7,
  concreteWarm: 7,
  brick: 7,
  terracotta: 7,
  sandstone: 7,
  awningRed: 3,
  awningGreen: 3,
  asphalt: 8,
  alley: 8,
  glass: 9,
  glassLit: 9,
  glassTeal: 9,
  steel: 0,
  yellowLine: 0,
  whiteLine: 0,
  carRed: 0,
  carWhite: 0,
  carBlue: 0,
  carYellow: 0,
  water: 0,
  neonCyan: 0,
  neonAmber: 0,
  dockConcrete: 8,
  dockDeck: 8,
  dockEdge: 8,
  rustRed: 3,
  hullDark: 8,
  craneRed: 0,
  craneYellow: 0,
  contBlue: 3,
  contTeal: 3,
  contAmber: 3,
  contRed: 3,
  cryoWhite: 0,
  snowSlate: 10,
  cryoCyan: 14,
  oceanSunset: 0,
  oceanDeep: 0,
  oceanFoam: 8,
  ironBlack: 8,
  turfLush: 5,
  turfBright: 5,
  turfDark: 5,
  whiteSteel: 0,
  marbleWarm: 0,
  domeGlass: 14,
  domeGlow: 14,
  sapGreen: 5,
  riverAqua: 0,
  jadeWater: 0,
  pagodaRed: 4,
  pagodaGold: 0,
  roofJade: 3,
  timberDark: 4,
  copperVat: 0,
  lanternGold: 0,
  lanternRed: 0,
  // Hero Centerpiece Setpiece Keys (`SET_PAL` — zero reptile-scale fallback on World-Tree, Snap-Pods & Grand Wok!)
  bronze: 0,
  goldBright: 0,
  brothGlow: 6,
  emberRed: 6,
  barkIvory: 4,
  barkDeep: 4,
  barkMoss: 5,
  leafEmerald: 5,
  leafLime: 5,
  blossomPink: 5,
  sporeViolet: 11,
  nectarGold: 6,
  bobaGlint: 14,
  strawBore: 3,
  syrup: 6,
  rindNet: 5,
  tomatoGel: 11,
  flagRed: 4,
  leaf: 5,
  goldTrim: 0,
  jarGlass: 14,
  cupGlass: 14,
  eyeShine: 14,
  granolaDark: 12,
  strapRed: 4,
  strapDark: 8,
  trapMagenta: 5,
  trapTooth: 3,
  base: 8,
  core: 8,
  rebar: 8,
  dark: 8,
  iron: 8,
  clasp: 0,
  copper: 0,
  cyan: 14,
  crimson: 14,
  amber: 14,
  emerald: 14,
  gold: 0,
};

/**
 * Material specular & subsurface translucency classes:
 *  0: matte (world concrete/asphalt)
 *  1: wet_scale / keratin / chitin sheen
 *  2: molten_gloss + warm golden subsurface (butter, cheddar, bacon glaze, nectar)
 *  3: wood / striated fiber
 *  4: botanical_translucent + chlorophyll/jade subsurface (mint leaves, lettuce, honeydew flesh & rind)
 *  5: bread / toasted brioche / wafer
 *  6: fur + alpine sky-blue snow subsurface scatter
 *  7: produce_translucent + ruby/tapioca subsurface + wet catchlight (strawberry, compote, blueberry, tomato, boba)
 *  8: ice_glass + glacial cyan subsurface + high crystal specular (cryo ice, compound eyes, dew)
 * @type {Record<string, number>}
 */
export const KEY_CLASS = {
  toast: 5,
  crumb: 5,
  crown: 5,
  seed: 5,
  seedCream: 5,
  crust: 5,
  charCrumb: 5,
  wafer: 5,
  choc: 5,
  granola: 5,

  scale: 1,
  scaleTop: 1,
  scaleMid: 1,
  scaleLight: 1,
  scaleDark: 1,
  scaleSpot: 1,
  belly: 1,
  bellyDeep: 1,
  shellRim: 1,
  taroDeep: 1,
  taroMid: 1,
  taroBright: 1,
  taroLight: 1,
  cream: 1,
  creamShade: 1,
  skinBlue: 1,
  claw: 1,
  clawBase: 1,
  goldFin: 1,
  goldDark: 1,
  bobaCore: 1,
  tanRim: 1,
  straw: 1,
  strawDark: 1,
  wood: 3,

  lettuce: 4,
  lettuceDark: 4,
  mintDeep: 4,
  mintMid: 4,
  mintBright: 4,
  melonFlesh: 4,
  melonCore: 4,
  rindDeep: 4,
  rindMid: 4,
  limeBright: 4,
  limeLight: 4,

  butter: 2,
  butterRich: 2,
  cheese: 2,
  boilSeam: 2,
  boilCore: 2,
  cupTea: 6,
  cupTeaDeep: 6,
  iceCube: 8,
  mouth: 7,
  acidSap: 2,
  seedGold: 2,
  foam: 2,
  bacon: 2,
  baconFat: 2,

  fur: 6,
  furBright: 6,
  furCream: 6,
  furShadow: 6,
  furDeep: 6,

  berry: 7,
  berryDark: 7,
  strawberry: 7,
  strawHeart: 7,
  compote: 7,
  boba: 7,
  bobaRuby: 7,
  tomato: 7,
  olive: 7,
  pimento: 7,
  tongue: 7,

  ice: 8,
  iceDark: 8,
  iceCore: 8,
  spoonBlue: 8,
  spoonRim: 8,
  cupRim: 8,
  mintDew: 8,
  eye: 8,
  eyeJade: 8,
  eyeDeep: 8,
  pupil: 8,

  glass: 8,
  glassLit: 8,
  glassTeal: 8,
  domeGlass: 8,
  domeGlow: 8,
  cryoCyan: 8,

  // World Biome Surface Classes (0=matte stone/metal, 3=timber, 4=botanical turf, 6=snow, 10=animated pixel water)
  concrete: 0,
  concreteDark: 0,
  concreteWarm: 0,
  brick: 0,
  terracotta: 0,
  sandstone: 0,
  asphalt: 0,
  alley: 0,
  steel: 0,
  yellowLine: 0,
  whiteLine: 0,
  carRed: 0,
  carWhite: 0,
  carBlue: 0,
  carYellow: 0,
  awningRed: 0,
  awningGreen: 0,
  dockConcrete: 0,
  dockDeck: 0,
  dockEdge: 0,
  rustRed: 0,
  hullDark: 0,
  craneRed: 0,
  craneYellow: 0,
  contBlue: 0,
  contTeal: 0,
  contAmber: 0,
  contRed: 0,
  ironBlack: 0,
  whiteSteel: 0,
  marbleWarm: 0,
  pagodaRed: 3,
  pagodaGold: 2,
  roofJade: 0,
  timberDark: 3,
  copperVat: 2,
  lanternGold: 2,
  lanternRed: 2,
  neonCyan: 0,
  neonAmber: 0,
  cryoWhite: 6,
  snowSlate: 6,
  oceanFoam: 11,
  turfLush: 4,
  turfBright: 4,
  turfDark: 4,
  sapGreen: 4,
  bronze: 2,
  goldBright: 2,
  brothGlow: 2,
  emberRed: 2,
  barkIvory: 3,
  barkDeep: 3,
  barkMoss: 4,
  leafEmerald: 4,
  leafLime: 4,
  blossomPink: 4,
  sporeViolet: 7,
  nectarGold: 2,
  bobaGlint: 8,
  strawBore: 3,
  syrup: 7,
  rindNet: 4,
  tomatoGel: 7,
  flagRed: 3,
  leaf: 4,
  goldTrim: 2,
  jarGlass: 8,
  cupGlass: 8,
  eyeShine: 8,
  granolaDark: 5,
  strapRed: 3,
  strapDark: 0,
  trapMagenta: 4,
  trapTooth: 1,
  base: 0,
  core: 0,
  rebar: 0,
  dark: 0,
  iron: 0,
  clasp: 0,
  copper: 2,
  cyan: 8,
  crimson: 8,
  amber: 8,
  emerald: 8,
  gold: 2,
  water: 10,
  oceanSunset: 10,
  oceanDeep: 10,
  riverAqua: 10,
  jadeWater: 10,
};

// @ts-check
/**
 * 100% Organic, Culinary & Human-City Procedural Geometry Builder + Stepped Pixel-Toon Shader.
 * Adapted from Harvest Protocol's Builder architecture with zero robotic/mech plate shaders:
 *  - 16-tile 32x32 procedural surface detail atlas (bread crumb, reptile scale, char crust, wood grain,
 *    lettuce leaf, molten cheddar/butter, concrete facade, asphalt, glass windows, frost fur, berry glaze,
 *    sesame seeds, seared bacon, ice crystal facets, wafer grid, tomato pores).
 *  - Per-material highlight classes (matte, wet scale, bread, molten gloss, produce, leaf, ice crystal, glass, fur).
 *  - Dynamic `uBoil` internal core glow for dorsal food seams, `uWound` fracture darkening, and `uOcclude`
 *    unified alpha-translucency for skyscrapers crossing between the isometric camera and either Titan.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FX_TIME = { value: 0 };
export const SHADE = {
  cfg: { value: new THREE.Vector4(1, 8, 0.46, 0.52) }, // (enabled, rampSteps, ditherAmt, topRim)
  cool: { value: new THREE.Color(0.73, 0.77, 1.08) },
  warm: { value: new THREE.Color(1.11, 1.02, 0.89) },
  off: { value: new THREE.Vector2(0, 0) },
};

/** @type {THREE.Texture | null} */
let PATTERNS = null;

function makePatterns() {
  const T = 64;
  if (typeof document === 'undefined') {
    const data = new Uint8Array(T * 16 * T * 4).fill(128);
    const dt = new THREE.DataTexture(data, T * 16, T, THREE.RGBAFormat);
    dt.needsUpdate = true;
    return dt;
  }
  const cv = document.createElement('canvas');
  cv.width = T * 16;
  cv.height = T;
  const g = /** @type {CanvasRenderingContext2D} */ (cv.getContext('2d'));
  let seed = 19;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  /** @param {number} t @param {number} x @param {number} y @param {number} w @param {number} h @param {number} v */
  const px = (t, x, y, w, h, v) => {
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(t * T + (((x % T) + T) % T), (((y % T) + T) % T), w, h);
  };

  g.fillStyle = 'rgb(128,128,128)';
  g.fillRect(0, 0, T * 16, T);

  // Tile 1 (idx 0): Artisan honeycomb brioche crumb & blistered alveoli
  for (let i = 0; i < 340; i++) px(0, (rnd() * T) | 0, (rnd() * T) | 0, 1 + ((rnd() * 2) | 0), 1, rnd() < 0.55 ? 102 : 152);
  for (let i = 0; i < 65; i++) {
    const cx = (rnd() * T) | 0;
    const cy = (rnd() * T) | 0;
    px(0, cx, cy, 3, 2, 92);
    px(0, cx, cy - 1, 3, 1, 154);
  }

  // Tile 2 (idx 1): Imbricated keeled reptile scales & striated dermal muscle grain
  for (let y = 0; y < T; y += 6) {
    const off = ((y / 6) % 2) * 4;
    for (let x = off; x < T; x += 8) {
      px(1, x, y + 4, 6, 1, 90);
      px(1, x - 1, y + 2, 1, 2, 98);
      px(1, x + 6, y + 2, 1, 2, 98);
      px(1, x + 1, y, 4, 1, 156);
      px(1, x + 2, y + 1, 2, 3, 146);
    }
  }

  // Tile 3 (idx 2): Striated keratin osteoderm growth rings & wood-fired sear
  for (let y = 0; y < T; y += 4) px(2, 0, y, T, 1, y % 8 === 0 ? 96 : 114);
  for (let i = -T; i < T * 2; i += 10) {
    for (let k = 0; k < T; k++) {
      px(2, i + k, k, 2, 1, 90);
      px(2, i + k + 2, k, 1, 1, 148);
    }
  }

  // Tile 4 (idx 3): Fine fibrous wood skewer & tendon striation grain
  for (let y = 0; y < T; y += 2) {
    let x = 0;
    while (x < T) {
      const w = 5 + ((rnd() * 14) | 0);
      px(3, x, y, w, 1, (y % 4 === 0 ? 102 : 138) + ((rnd() * 14) | 0));
      x += w + 2;
    }
  }

  // Tile 5 (idx 4): Botanical leaf venation & cellular stomata mesh
  for (let x = 0; x < T; x += 16) px(4, x, 0, 2, T, 154);
  for (let i = -T; i < T * 2; i += 8) {
    for (let k = 0; k < T; k++) {
      px(4, i + k, k, 1, 1, 106);
      if (k % 4 === 0) px(4, i - k + T, k, 1, 1, 146);
    }
  }

  // Tile 6 (idx 5): Simmering molten cheddar / butter emulsion blisters
  for (let i = 0; i < 140; i++) {
    const bx = (rnd() * T) | 0;
    const by = (rnd() * T) | 0;
    px(5, bx, by, 3 + ((rnd() * 4) | 0), 2, rnd() < 0.5 ? 114 : 152);
  }

  // Tile 7 (idx 6): Concrete mid-rise facade panels
  for (let y = 0; y < T; y += 16) px(6, 0, y, T, 1, 102);
  for (let x = 0; x < T; x += 16) px(6, x, 0, 1, T, 108);
  for (let y = 4; y < T; y += 16) {
    for (let x = 4; x < T; x += 16) {
      px(6, x, y, 8, 8, 92);
      px(6, x, y, 8, 2, 146);
    }
  }

  // Tile 8 (idx 7): Asphalt street grain
  for (let i = 0; i < 420; i++) px(7, (rnd() * T) | 0, (rnd() * T) | 0, 1, 1, rnd() < 0.5 ? 114 : 140);

  // Tile 9 (idx 8): Skyscraper glass curtain-wall grid
  for (let y = 0; y < T; y += 8) px(8, 0, y, T, 1, 90);
  for (let x = 0; x < T; x += 8) px(8, x, 0, 1, T, 94);
  for (let y = 2; y < T; y += 8) {
    for (let x = 2; x < T; x += 8) {
      const lit = rnd() < 0.34 ? 162 : 122;
      px(8, x, y, 6, 6, lit);
    }
  }

  // Tile 10 (idx 9): Layered directional silverback frost-fur strand locks
  for (let y = 0; y < T; y += 5) {
    for (let x = ((y / 5) % 2) ? 3 : 0; x < T; x += 6) {
      px(9, x, y, 1, 4, 98);
      px(9, x + 1, y + 1, 2, 4, 156);
      px(9, x + 3, y, 1, 3, 110);
    }
  }

  // Tile 11 (idx 10): Strawberry achene seed dimples & berry compote marbling
  for (let y = 2; y < T; y += 7) {
    for (let x = ((y / 7) % 2) * 4; x < T; x += 8) {
      px(10, x, y, 2, 2, 94);
      px(10, x, y - 1, 2, 1, 170);
    }
  }

  // Tile 12 (idx 11): Teardrop toasted sesame seeds & herb flecks on crown bread
  for (let i = 0; i < 64; i++) {
    const x = (rnd() * T) | 0;
    const y = (rnd() * T) | 0;
    px(11, x, y, 3, 2, 172);
    px(11, x + 1, y + 2, 2, 1, 96);
  }

  // Tile 13 (idx 12): Wavy seared smoky bacon muscle-to-fat marbling bands
  for (let x = 0; x < T; x++) {
    const wave = Math.round(Math.sin((x / T) * Math.PI * 4) * 2);
    for (let y = 0; y < T; y += 9) {
      px(12, x, y + wave, 1, 3, 158);
      px(12, x, y + wave + 3, 1, 2, 92);
    }
  }

  // Tile 14 (idx 13): Conchoidal crystalline cryo-ice facets & internal frost cleavage
  for (let i = -T; i < T * 2; i += 11) {
    for (let k = 0; k < T; k++) {
      px(13, i + k, k, 1, 1, 168);
      px(13, i - k + T, k, 1, 1, 100);
    }
  }

  // Tile 15 (idx 14): Raised corky honeydew-melon rind netting & waffle cross-grid
  for (let y = 0; y < T; y += 7) px(14, 0, y, T, 2, 152);
  for (let x = 0; x < T; x += 7) px(14, x, 0, 2, T, 152);
  for (let y = 2; y < T; y += 7) for (let x = 2; x < T; x += 7) px(14, x, y, 4, 4, 102);

  // Tile 16 (idx 15): Wet heirloom tomato, pimento & fruit cellular pores
  for (let y = 2; y < T; y += 6) {
    for (let x = (y % 2) * 3 + 1; x < T; x += 7) {
      px(15, x, y, 2, 2, 98);
      px(15, x + 1, y - 1, 2, 1, 158);
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

/** 1-based tile indices in PATTERNS. */
const KEY_TILE = {
  toast: 1,
  crumb: 1,
  crown: 12,
  crust: 3,
  scale: 2,
  scaleDark: 2,
  belly: 2,
  wood: 4,
  lettuce: 5,
  butter: 6,
  cheese: 6,
  boilSeam: 6,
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
  fur: 10,
  furShadow: 10,
  berry: 11,
  compote: 11,
  bacon: 13,
  baconFat: 13,
  ice: 14,
  iceCore: 14,
  wafer: 15,
  tomato: 16,
  olive: 16,
};

/**
 * Material specular/highlight classes:
 * 0 matte, 1 wet_scale, 2 molten_gloss, 3 wood, 4 foliage, 5 bread, 6 fur, 7 produce, 8 ice_glass
 */
const KEY_CLASS = {
  toast: 5,
  crumb: 5,
  crown: 5,
  crust: 5,
  scale: 1,
  scaleDark: 1,
  belly: 1,
  wood: 3,
  wafer: 5,
  lettuce: 4,
  butter: 2,
  cheese: 2,
  boilSeam: 2,
  concrete: 0,
  concreteDark: 0,
  concreteWarm: 0,
  brick: 0,
  terracotta: 0,
  sandstone: 0,
  awningRed: 0,
  awningGreen: 0,
  asphalt: 0,
  alley: 0,
  glass: 8,
  glassLit: 8,
  glassTeal: 8,
  fur: 6,
  furShadow: 6,
  berry: 7,
  compote: 2,
  bacon: 2,
  baconFat: 2,
  ice: 8,
  iceCore: 8,
  tomato: 7,
  olive: 7,
  eye: 8,
};

const FLUTTER_KEYS = { lettuce: 0.25 };

/**
 * Create a stepped pixel-toon material with organic surface patterns, core boil luminescence,
 * wound darkening, localized hit-rim flash, and optional 4x4 Bayer occlusion dither.
 * @param {{ isCharacter?: boolean, boilColor?: number, charFlag?: number }} [opts]
 */
export function createToonMaterial(opts = {}) {
  const isChar = opts.isCharacter !== false;
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    side: isChar ? THREE.FrontSide : THREE.DoubleSide,
    shadowSide: THREE.FrontSide,
  });
  /** @type {any} */ (mat).defaultAttributeValues = { aFx: [0, 0, 0, 0] };
  if (!PATTERNS) PATTERNS = makePatterns();

  const U = (mat.userData = {
    sway: { value: new THREE.Vector3() },
    wound: { value: 0 },
    woundColor: { value: new THREE.Color(0x281510) },
    boil: { value: 0 },
    boilColor: { value: new THREE.Color(opts.boilColor ?? 0xff9420) },
    occlude: { value: 0 },
    charFlag: { value: opts.charFlag ?? (isChar ? 0.5 : 1.0) },
    rim: { value: isChar ? 0.30 : 0.0 },
    rimColor: { value: new THREE.Color(1.0, 0.94, 0.84) },
    hitFlash: { value: 0 },
    hitFlashColor: { value: new THREE.Color(0xfff4c8) },
    muscleFlex: { value: 0 },
    organPulse: { value: new THREE.Vector2(0.28, 0) },
    peristalsis: { value: new THREE.Vector2(0, 0) },
  });

  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSway = U.sway;
    sh.uniforms.uWound = U.wound;
    sh.uniforms.uWoundColor = U.woundColor;
    sh.uniforms.uBoil = U.boil;
    sh.uniforms.uBoilColor = U.boilColor;
    sh.uniforms.uOcclude = U.occlude;
    sh.uniforms.uChar = U.charFlag;
    sh.uniforms.uRim = U.rim;
    sh.uniforms.uRimColor = U.rimColor;
    sh.uniforms.uHitFlash = U.hitFlash;
    sh.uniforms.uHitFlashColor = U.hitFlashColor;
    sh.uniforms.uMuscleFlex = U.muscleFlex;
    sh.uniforms.uOrganPulse = U.organPulse;
    sh.uniforms.uPeristalsis = U.peristalsis;
    sh.uniforms.uPat = { value: PATTERNS };
    sh.uniforms.uTime = FX_TIME;
    sh.uniforms.uShade = SHADE.cfg;
    sh.uniforms.uCool = SHADE.cool;
    sh.uniforms.uWarm = SHADE.warm;
    sh.uniforms.uPixOff = SHADE.off;

    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aFx;
varying vec4 vFx;
uniform vec3 uSway;
uniform float uTime;
uniform float uMuscleFlex;
uniform vec2 uOrganPulse;
uniform vec2 uPeristalsis;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vFx = aFx;
if (aFx.w >= 1.0 && aFx.w < 2.0) {
  float mw = aFx.w - 1.0;
  float tremor = uMuscleFlex > 0.62 ? sin(uTime * 38.0 + position.y * 5.8 + position.x * 3.2) * 0.055 * (uMuscleFlex - 0.62) : 0.0;
  transformed += objectNormal * (mw * (uMuscleFlex * 0.58 + tremor));
} else if (aFx.w >= 2.0 && aFx.w < 3.0) {
  float ow = aFx.w - 2.0;
  float wave = sin(uOrganPulse.y + position.y * 1.45 + position.x * 1.1);
  float beat = pow(0.5 + 0.5 * wave, 1.45);
  transformed += objectNormal * (ow * uOrganPulse.x * beat * 0.74);
} else if (aFx.w >= 3.0 && aFx.w < 4.0) {
  float pu = aFx.w - 3.0;
  float dWave = pu - fract(uPeristalsis.y);
  if (dWave > 0.5) dWave -= 1.0;
  if (dWave < -0.5) dWave += 1.0;
  float bolus = exp(-dWave * dWave * 22.0);
  transformed += objectNormal * (bolus * uPeristalsis.x * 0.82);
}`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
if (aFx.w > 0.0 && aFx.w < 0.98) {
  float ph = uTime * 3.8 + position.x * 1.9 + position.z * 1.7;
  vec3 wv = uSway * aFx.w + vec3(sin(ph), sin(ph * 1.3) * 0.45, cos(ph * 0.85)) * (aFx.w * 0.09);
  mvPosition.xyz += (viewMatrix * vec4(wv, 0.0)).xyz;
  gl_Position = projectionMatrix * mvPosition;
}`
      );

    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vFx;
uniform sampler2D uPat;
uniform float uTime;
uniform float uWound;
uniform vec3 uWoundColor;
uniform float uBoil;
uniform vec3 uBoilColor;
uniform float uOcclude;
uniform float uChar;
uniform float uRim;
uniform vec3 uRimColor;
uniform float uHitFlash;
uniform vec3 uHitFlashColor;
uniform float uMuscleFlex;
uniform vec2 uOrganPulse;
uniform vec2 uPeristalsis;
uniform vec4 uShade;
uniform vec3 uCool;
uniform vec3 uWarm;
uniform vec2 uPixOff;
float kbBayer(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return float(m[q.x + q.y * 4]) * 0.0625;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float kbTile = mod(vFx.z + 0.5, 32.0) - 0.5;
float kbCls = floor((vFx.z + 0.5) / 32.0);
float kbPat = 1.0;
if (kbTile > 0.5) {
  vec2 pq = fract(vFx.xy);
  kbPat = texture2D(uPat, vec2((floor(kbTile + 0.5) - 1.0 + pq.x) / 16.0, pq.y)).r * 2.0;
}
if (uWound > 0.0) {
  vec2 dc = floor(vFx.xy * 5.0);
  float dh = fract(sin(dot(dc, vec2(12.9898, 78.233))) * 43758.5453);
  if (dh < uWound * 0.55) {
    diffuseColor.rgb = mix(diffuseColor.rgb, uWoundColor, 0.68);
  }
}`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 kbN = normalize(normal);
if (kbCls > 8.5) {
  outgoingLight = diffuseColor.rgb;
} else if (uShade.x > 0.5) {
  float kbL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (kbL > 0.0001) {
    vec3 kbC = outgoingLight / kbL;
    float kbS = uShade.y;
    float kbBy = kbBayer(gl_FragCoord.xy + uPixOff) - 0.47;
    float kbQ = sqrt(min(kbL, 4.0)) * kbS + kbBy * uShade.z * (uChar < 0.75 ? 0.50 : 0.30);
    float kbSpec = 0.0;
    #if NUM_DIR_LIGHTS > 0
      float kbNH = dot(kbN, normalize(directionalLights[0].direction + vec3(0.0, 0.0, 1.0)));
      if (kbCls > 0.5 && kbCls < 1.5) kbSpec = step(0.94, kbNH) * 0.9; // wet reptile scale
      else if (kbCls >= 1.5 && kbCls < 2.5) kbSpec = step(0.92, kbNH) * 1.45; // molten butter/cheese
      else if (kbCls >= 6.5 && kbCls < 7.5) kbSpec = step(0.95, kbNH) * 1.1; // tomato/berry
      else if (kbCls >= 7.5) kbSpec = step(0.90, kbNH) * 1.9; // ice crystal & skyscraper glass
    #endif
    float kbTopRim = uChar < 0.75 ? step(0.70, 1.0 - abs(kbN.z)) * step(0.1, kbN.y) * uShade.w : 0.0;
    float kbFlexRim = (vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * step(0.45, kbN.y + 0.35) * 0.55 : 0.0;
    kbQ = floor(kbQ + 0.5 + kbSpec + kbTopRim + kbFlexRim) / kbS;
    vec3 kbH = mix(uCool, vec3(1.0), smoothstep(0.28, 0.72, kbQ));
    kbH = mix(kbH, uWarm, smoothstep(0.88, 1.25, kbQ));
    outgoingLight = kbC * (kbQ * kbQ) * kbH;
  }
  // Subtle surface grain on characters (0.46) preserves clean, cohesive cel-shaded muscle & culinary volumes without pixel static!
  float patStr = uChar < 0.75 ? (0.46 + ((vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * 0.16 : 0.0)) : 0.92;
  outgoingLight *= 1.0 + (kbPat - 1.0) * patStr;
}
if (vFx.w >= 2.0 && vFx.w < 3.0) {
  float ow = vFx.w - 2.0;
  float beat = pow(0.5 + 0.5 * sin(uOrganPulse.y + vFx.y * 2.1), 1.4);
  outgoingLight += uBoilColor * ow * (0.16 + uOrganPulse.x * 0.68 * beat);
} else if (vFx.w >= 3.0 && vFx.w < 4.0 && uPeristalsis.x > 0.01) {
  float dW = (vFx.w - 3.0) - fract(uPeristalsis.y);
  if (dW > 0.5) dW -= 1.0;
  if (dW < -0.5) dW += 1.0;
  outgoingLight += uBoilColor * exp(-dW * dW * 22.0) * uPeristalsis.x * 0.92;
}
if (uBoil > 0.01 && kbCls >= 1.5 && kbCls < 2.5) {
  float pulse = 0.75 + 0.25 * sin(uTime * 7.0 + vFx.y * 4.0);
  outgoingLight += uBoilColor * uBoil * pulse * 1.35;
}
if (uRim > 0.0) {
  float rf = 1.0 - clamp(abs(kbN.z), 0.0, 1.0);
  outgoingLight += uRimColor * diffuseColor.rgb * (step(0.66, rf) * uRim);
}
if (uHitFlash > 0.01) {
  float hf = step(0.46, 1.0 - clamp(abs(kbN.z), 0.0, 1.0));
  outgoingLight = mix(outgoingLight, uHitFlashColor * 1.45, uHitFlash * (0.28 + 0.64 * hf));
}
#include <opaque_fragment>`
      )
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.a = uOcclude > 0.001 ? clamp(1.0 - uOcclude, 0.0, 1.0) : uChar;'
      );
  };

  mat.customProgramCacheKey = () => (isChar ? 'kb-toon-char-v1' : 'kb-toon-world-v1');
  return mat;
}

export const WORLD_TOON = createToonMaterial({ isCharacter: false });
export const SHARED_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

export function createOccGlowMaterial() {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const U = (mat.userData = { occlude: { value: 0 } });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOcclude = U.occlude;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uOcclude;')
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.a = clamp(1.0 - uOcclude, 0.0, 1.0);'
      );
  };
  mat.customProgramCacheKey = () => 'kb-glow-occ-v1';
  return mat;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();

export class Builder {
  /** @param {Record<string, number>} [pal] */
  constructor(pal = {}) {
    this.pal = pal;
    /** @type {THREE.BufferGeometry[]} */
    this.solid = [];
    /** @type {THREE.BufferGeometry[]} */
    this.glow = [];
    this.inlineGlow = false;
    this.subdiv = false;
    this.ao = 0.24;
    this.fk = 0;
    this.ox = 0;
    this.oy = 0;
    this.oz = 0;
    this.oyaw = 0;
    this.uvScale = 0.36;
  }

  /** @param {number} x @param {number} y @param {number} z @param {number} [yaw=0] */
  at(x = 0, y = 0, z = 0, yaw = 0) {
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.oyaw = yaw;
    return this;
  }

  /** @param {number} k */
  flex(k = 0) {
    this.fk = k;
    return this;
  }

  /** @param {string | number} c */
  _color(c) {
    const hex = typeof c === 'string' ? (this.pal[c] ?? 0xff00ff) : c;
    return _c.setHex(hex);
  }

  /** @param {string | number} c */
  _tileAndClass(c) {
    if (typeof c === 'string') {
      const tile = KEY_TILE[/** @type {keyof typeof KEY_TILE} */ (c)] ?? 1;
      const cls = KEY_CLASS[/** @type {keyof typeof KEY_CLASS} */ (c)] ?? 0;
      return tile + 32 * cls;
    }
    return 7; // default subtle surface grain
  }

  /**
   * @param {THREE.BufferGeometry} geo
   * @param {string | number} color
   * @param {number} glowMul
   * @param {number} x @param {number} y @param {number} z
   * @param {number} rx @param {number} ry @param {number} rz
   */
  _push(geo, color, glowMul, x, y, z, rx, ry, rz) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    const pos = g.attributes.position;
    const n = pos.count;

    let fk = this.fk;
    if (!fk && !glowMul && typeof color === 'string' && FLUTTER_KEYS[/** @type {keyof typeof FLUTTER_KEYS} */ (color)]) {
      fk = FLUTTER_KEYS[/** @type {keyof typeof FLUTTER_KEYS} */ (color)];
    }

    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s);
    g.applyMatrix4(_m);
    if (this.oyaw || this.ox || this.oy || this.oz) {
      _m.makeRotationY(this.oyaw).setPosition(this.ox, this.oy, this.oz);
      g.applyMatrix4(_m);
    }

    const col = new Float32Array(n * 3);
    const fx = new Float32Array(n * 4);
    const base = this._color(color);
    const nor = g.attributes.normal;
    const inlineEmissive = glowMul > 0 && this.inlineGlow;
    const tid = inlineEmissive ? 32 * 9 : glowMul ? 0 : this._tileAndClass(color);

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const yy = pos.getY(i);
      if (yy < minY) minY = yy;
      if (yy > maxY) maxY = yy;
    }
    const span = maxY - minY || 1;
    const cr = base.r;
    const cg = base.g;
    const cb = base.b;

    for (let i = 0; i < n; i++) {
      const yy = pos.getY(i);
      const k = glowMul ? glowMul : 1 - this.ao * (1 - (yy - minY) / span);
      col[i * 3] = cr * k;
      col[i * 3 + 1] = cg * k;
      col[i * 3 + 2] = cb * k;

      const ax = Math.abs(nor.getX(i));
      const ay = Math.abs(nor.getY(i));
      const az = Math.abs(nor.getZ(i));
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      let u = px;
      let v = yy;
      if (ay >= ax && ay >= az) {
        u = px;
        v = pz;
      } else if (ax >= az) {
        u = pz;
        v = yy;
      }
      fx[i * 4] = u * this.uvScale;
      fx[i * 4 + 1] = v * this.uvScale;
      fx[i * 4 + 2] = tid;
      fx[i * 4 + 3] = fk;
    }

    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFx', new THREE.BufferAttribute(fx, 4));
    (glowMul && !inlineEmissive ? this.glow : this.solid).push(g);
    return this;
  }

  /** Rounded organic box (bread slabs, muscles, snouts, limbs). */
  rbox(c, w, h, d, x = 0, y = 0, z = 0, rv = 0.16, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3);
    const dims = [w, h, d].slice().sort((a, b) => a - b);
    const R = Math.max(rv * 1.5, dims[1] * 0.28);
    const rr = [Math.min(R, w * 0.48), Math.min(R, h * 0.48), Math.min(R, d * 0.48)];
    const hf = [w / 2, h / 2, d / 2];
    const p = g.attributes.position;
    const nm = g.attributes.normal;
    const v = [0, 0, 0];
    const e = [0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      v[0] = p.getX(i);
      v[1] = p.getY(i);
      v[2] = p.getZ(i);
      let len = 0;
      for (let k = 0; k < 3; k++) {
        const lim = hf[k] - rr[k];
        const q = Math.max(-lim, Math.min(lim, v[k]));
        e[k] = (v[k] - q) / (rr[k] || 1);
        len += e[k] * e[k];
        v[k] = q;
      }
      if (len > 1e-8) {
        len = Math.sqrt(len);
        let nl = 0;
        for (let k = 0; k < 3; k++) {
          v[k] += (e[k] / len) * rr[k];
          e[k] = e[k] / len / (rr[k] || 1);
          nl += e[k] * e[k];
        }
        nl = Math.sqrt(nl) || 1;
        p.setXYZ(i, v[0], v[1], v[2]);
        nm.setXYZ(i, e[0] / nl, e[1] / nl, e[2] / nl);
      }
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  box(c, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.subdiv && (w > 3.2 || h > 3.2 || d > 3.2)) {
      const sx = w > 3.2 ? Math.min(6, Math.max(2, Math.round(w / 3.4))) : 1;
      const sy = h > 3.2 ? Math.min(8, Math.max(2, Math.round(h / 3.1))) : 1;
      const sz = d > 3.2 ? Math.min(6, Math.max(2, Math.round(d / 3.4))) : 1;
      return this._push(new THREE.BoxGeometry(w, h, d, sx, sy, sz), c, 0, x, y, z, rx, ry, rz);
    }
    return this._push(new THREE.BoxGeometry(w, h, d), c, 0, x, y, z, rx, ry, rz);
  }

  gbox(c, glowMul, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (this.subdiv && (w > 3.2 || d > 3.2)) {
      const sx = w > 3.2 ? Math.min(6, Math.max(2, Math.round(w / 3.2))) : 1;
      const sz = d > 3.2 ? Math.min(6, Math.max(2, Math.round(d / 3.2))) : 1;
      return this._push(new THREE.BoxGeometry(w, h, d, sx, 1, sz), c, glowMul, x, y, z, rx, ry, rz);
    }
    return this._push(new THREE.BoxGeometry(w, h, d), c, glowMul, x, y, z, rx, ry, rz);
  }

  tbox(c, w, h, d, tx, tz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * tx);
        p.setZ(i, p.getZ(i) * tz);
      }
    }
    g.computeVertexNormals();
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  cyl(c, rTop, rBot, h, seg = 14, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(rTop, rBot, h, Math.max(12, seg)), c, 0, x, y, z, rx, ry, rz);
  }

  gcyl(c, glowMul, rTop, rBot, h, seg = 14, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.CylinderGeometry(rTop, rBot, h, Math.max(12, seg)), c, glowMul, x, y, z, rx, ry, rz);
  }

  ball(c, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const det = Math.max(detail, r * Math.max(sx, sy, sz) > 0.32 ? 2 : 1);
    const g = new THREE.IcosahedronGeometry(r, det);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const invX2 = 1 / Math.max(1e-4, sx * sx);
    const invY2 = 1 / Math.max(1e-4, sy * sy);
    const invZ2 = 1 / Math.max(1e-4, sz * sz);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) * sx;
      const py = pos.getY(i) * sy;
      const pz = pos.getZ(i) * sz;
      pos.setXYZ(i, px, py, pz);
      const nx = px * invX2;
      const ny = py * invY2;
      const nz = pz * invZ2;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nor.setXYZ(i, nx / nl, ny / nl, nz / nl);
    }
    return this._push(g, c, 0, x, y, z, rx, ry, rz);
  }

  gball(c, glowMul, r, detail = 1, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
    const det = Math.max(detail, r * Math.max(sx, sy, sz) > 0.32 ? 2 : 1);
    const g = new THREE.IcosahedronGeometry(r, det);
    g.scale(sx, sy, sz);
    return this._push(g, c, glowMul, x, y, z, 0, 0, 0);
  }

  cone(c, r, h, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.ConeGeometry(r, h, Math.max(8, seg)), c, 0, x, y, z, rx, ry, rz);
  }

  gcone(c, glowMul, r, h, seg = 10, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    return this._push(new THREE.ConeGeometry(r, h, Math.max(8, seg)), c, glowMul, x, y, z, rx, ry, rz);
  }

  torus(c, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 16) {
    return this._push(new THREE.TorusGeometry(r, tube, 10, Math.max(14, seg)), c, 0, x, y, z, rx, ry, rz);
  }

  gtorus(c, glowMul, r, tube, x = 0, y = 0, z = 0, rx = Math.PI / 2, ry = 0, rz = 0, seg = 14) {
    return this._push(new THREE.TorusGeometry(r, tube, 6, seg), c, glowMul, x, y, z, rx, ry, rz);
  }

  /** @param {(side: 1 | -1) => void} fn */
  sym(fn) {
    fn(1);
    fn(-1);
    return this;
  }

  /**
   * Merge accumulated geometries into a single draw-call Group (+ optional emissive glow mesh).
   * @param {THREE.Material} [mat]
   * @param {{ shadow?: boolean, receiveShadow?: boolean, glowMat?: THREE.Material }} [opts]
   */
  build(mat = WORLD_TOON, opts = {}) {
    const shadow = opts.shadow !== false;
    const receive = opts.receiveShadow !== false;
    const glowMat = opts.glowMat || SHARED_GLOW;
    const group = new THREE.Group();

    if (this.solid.length) {
      const geo = mergeGeometries(this.solid, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = shadow;
      mesh.receiveShadow = receive;
      group.add(mesh);
      group.userData.solid = mesh;
    }
    if (this.glow.length) {
      const geo = mergeGeometries(this.glow, false);
      geo.deleteAttribute('normal');
      const mesh = new THREE.Mesh(geo, glowMat);
      group.add(mesh);
      group.userData.glow = mesh;
    }
    for (const g of this.solid) g.dispose();
    for (const g of this.glow) g.dispose();
    this.solid = [];
    this.glow = [];
    this.fk = 0;
    this.ox = 0;
    this.oy = 0;
    this.oz = 0;
    this.oyaw = 0;
    return group;
  }
}

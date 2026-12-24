// @ts-check
/**
 * Stepped Pixel-Toon Surface Shaders & Flutter Registry (`src/gfx/build-shaders.js`).
 * Extracted from `build.js` to keep shader compilation, uniform state, magma/broth eddies,
 * snow/leaf wetness filtering, and water sun-glitter clean and modular.
 */
import * as THREE from 'three';
import { getPatternAtlas } from './atlas-patterns.js';

export const FX_TIME = { value: 0 };
export const SHADE = {
  cfg: { value: new THREE.Vector4(1, 8, 0.46, 0.52) }, // (enabled, rampSteps, ditherAmt, topRim)
  cool: { value: new THREE.Color(0.73, 0.77, 1.08) },
  warm: { value: new THREE.Color(1.11, 1.02, 0.89) },
  off: { value: new THREE.Vector2(0, 0) },
  wet: { value: 0 },
  dark: { value: 0 },
  sunDir: { value: new THREE.Vector3(0.55, 0.78, 0.35).normalize() },
};

export const FLUTTER_KEYS = {
  lettuce: 0.25,
  leafEmerald: 0.22,
  leafLime: 0.28,
  blossomPink: 0.30,
};

/**
 * Cut the surface shader down to the half a material can reach. Windows compiles each version twice and slowly, and
 * characters (`uChar` below 0.75) and the world (1.0) never swap sides. Marked blocks stay only for their own side:
 * no hide is painted with water or magma, and nothing wounds, boils, flashes or rim-lights the world.
 * @param {string} src @param {boolean} isChar
 */
export function trimSurfaceShader(src, isChar) {
  const other = isChar ? 'world' : 'char';
  return src
    .replace(new RegExp(`//<${other}>[\\s\\S]*?//</${other}>`, 'g'), '')
    .replace(/uChar < 0\.75/g, String(isChar))
    .replace(/uChar >= 0\.75/g, String(!isChar));
}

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
  const patTex = getPatternAtlas();

  const boilCol = new THREE.Color(opts.boilColor ?? 0xff9420);
  const woundHex =
    boilCol.b > 0.65 && boilCol.r > 0.45
      ? 0x2a1238
      : boilCol.b > 0.65
        ? 0x2c142e
        : boilCol.g > 0.68 && boilCol.r < 0.55
          ? 0x163622
          : 0x2e160c;

  const U = (mat.userData = {
    sway: { value: new THREE.Vector3() },
    wound: { value: 0 },
    woundColor: { value: new THREE.Color(woundHex) },
    boil: { value: 0 },
    boilColor: { value: boilCol },
    occlude: { value: 0 },
    charFlag: { value: opts.charFlag ?? (isChar ? 0.5 : 1.0) },
    rim: { value: isChar ? 0.40 : 0.0 },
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
    sh.uniforms.uPat = { value: patTex };
    sh.uniforms.uTime = FX_TIME;
    sh.uniforms.uShade = SHADE.cfg;
    sh.uniforms.uCool = SHADE.cool;
    sh.uniforms.uWarm = SHADE.warm;
    sh.uniforms.uPixOff = SHADE.off;
    sh.uniforms.uWet = SHADE.wet;
    sh.uniforms.uDark = SHADE.dark;

    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aFx;
varying vec4 vFx;
flat varying float vFxBand;
uniform vec3 uSway;
uniform float uTime;
uniform float uMuscleFlex;
uniform vec2 uOrganPulse;
uniform vec2 uPeristalsis;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
// Swells use the bind-space normal attribute: objectNormal is already posed on skinned hides
vFx = aFx;
// Unblended channel: a hide triangle running from muscle (1.x) to gullet (3.x) must not light up as an organ (2.x)
vFxBand = floor(aFx.w);
if (aFx.w >= 1.0 && aFx.w < 2.0) {
  float mw = aFx.w - 1.0;
  float tremor = uMuscleFlex > 0.62 ? sin(uTime * 38.0 + position.y * 5.8 + position.x * 3.2) * 0.055 * (uMuscleFlex - 0.62) : 0.0;
  transformed += normal * (mw * (uMuscleFlex * 0.58 + tremor));
} else if (aFx.w >= 2.0 && aFx.w < 3.0) {
  float ow = aFx.w - 2.0;
  float wave = sin(uOrganPulse.y + position.y * 1.45 + position.x * 1.1);
  float beat = pow(0.5 + 0.5 * wave, 1.45);
  transformed += normal * (ow * uOrganPulse.x * beat * 0.74);
} else if (aFx.w >= 3.0 && aFx.w < 4.0) {
  float pu = aFx.w - 3.0;
  float dWave = pu - fract(uPeristalsis.y);
  if (dWave > 0.5) dWave -= 1.0;
  if (dWave < -0.5) dWave += 1.0;
  float bolus = exp(-dWave * dWave * 22.0);
  transformed += normal * (bolus * uPeristalsis.x * 0.82);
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

    const fragment = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vFx;
flat varying float vFxBand;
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
uniform float uWet;
uniform float uDark;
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
//<char>
if (uWound > 0.0) {
  vec2 wpW = vFx.xy * 2.85;
  float warp = sin(wpW.y * 2.1 + wpW.x * 0.9) * 0.65 + cos(wpW.x * 1.7 - wpW.y * 1.3) * 0.45;
  float slash = abs(sin((wpW.x * 1.9 + wpW.y * 2.6 + warp) * 2.4));
  float gash = smoothstep(0.06, 0.22, slash);
  float bruise = 0.5 + 0.5 * sin(wpW.x * 1.35 + warp * 1.2) * cos(wpW.y * 1.55 - warp);
  float scarMask = (1.0 - gash) * smoothstep(0.32, 0.78, bruise + uWound * 0.32);
  float scorch = smoothstep(0.62 - uWound * 0.28, 0.92, bruise) * 0.26;
  float wAmt = clamp((scarMask * 0.56 + scorch) * uWound, 0.0, 0.58);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWoundColor, wAmt);
}
//</char>`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 kbN = normalize(normal);
vec3 kbWorldUp = normalize(viewMatrix[1].xyz);
float kbWy = dot(kbN, kbWorldUp);
if (kbCls > 8.5 && kbCls < 9.5) {
  if (vFx.w >= 4.5 && vFx.w < 5.5) {
    float st = pow(0.5 + 0.5 * sin(uTime * 3.8 + vFx.x * 0.42 + vFx.y * 0.35), 4.0);
    outgoingLight = diffuseColor.rgb * (0.26 + 1.42 * st);
  } else if (vFx.w >= 5.5) {
    float fl = 0.70 + 0.30 * sin(uTime * 15.0 + vFx.x * 2.4) * cos(uTime * 11.3 - vFx.y * 1.9);
    outgoingLight = diffuseColor.rgb * fl * (1.0 + 0.28 * step(0.86, fl));
  } else {
    outgoingLight = diffuseColor.rgb;
  }
//<world>
} else if (kbCls >= 10.5) {
  float sBaseLum = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.08);
  float sLitLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
  float sShad = clamp(sLitLum / (sBaseLum * 1.48), 0.44, 1.24);
  vec3 sDyn = max(outgoingLight - diffuseColor.rgb * 1.18, vec3(0.0));
  vec2 sp = vFx.xy * 2.1;
  float lap = sin(sp.y * 2.8 - uTime * 2.7 + sin(sp.x * 2.2 + uTime * 1.3) * 0.9);
  float froth = cos(sp.x * 4.6 + uTime * 1.8 - sp.y * 1.9);
  float by = kbBayer(gl_FragCoord.xy + uPixOff) - 0.48;
  float crest = step(0.18, lap * 0.66 + froth * 0.34 + by * 0.48);
  float spray = step(0.76, lap + froth * 0.36 + by * 0.25);
  vec3 shallow = diffuseColor.rgb * mix(uCool, vec3(0.72, 0.86, 0.96), 0.52) * 0.78;
  vec3 foamCol = mix(diffuseColor.rgb * 1.12, vec3(0.96, 0.99, 1.0), 0.62);
  outgoingLight = (mix(shallow, foamCol, crest) + uWarm * spray * 0.32) * mix(0.46, 1.0, sShad) * mix(1.0, 0.72, uDark) + sDyn * 0.65;
} else if (kbCls >= 9.5) {
  if (vFx.w >= 6.5) {
    vec2 mp = vFx.xy * 1.9;
    float wWarp = sin(mp.x * 1.7 + uTime * 1.1) * cos(mp.y * 1.9 - uTime * 0.9);
    float m1 = sin((mp.x + wWarp * 0.45) * 2.8 + uTime * 2.4 + cos(mp.y * 2.3 - uTime * 1.8));
    float m2 = cos((mp.y - wWarp * 0.45) * 3.4 - uTime * 2.1 + sin(mp.x * 2.6 + uTime * 1.5));
    float mw = (m1 + m2) * 0.5;
    float by = kbBayer(gl_FragCoord.xy + uPixOff) - 0.5;
    float mb = floor((mw * 0.5 + 0.5) * 3.0 + by * 0.38) / 3.0;
    float isBio = step(diffuseColor.r * 1.15 + 0.04, diffuseColor.g) * step(7.5, vFx.w);
    float isGold = step(0.18, diffuseColor.g) * (1.0 - isBio);
    vec3 cDark = mix(mix(vec3(0.42, 0.06, 0.02), vec3(0.76, 0.34, 0.04), isGold), vec3(0.04, 0.34, 0.22), isBio);
    vec3 cHot = mix(mix(vec3(1.48, 0.56, 0.10), vec3(1.58, 1.18, 0.28), isGold), vec3(0.28, 1.48, 0.92), isBio);
    float vein = smoothstep(0.54, 0.90, abs(m1 - m2)) * (1.0 - isGold) * (1.0 - isBio);
    float eddy = step(0.74, sin(length(mp) * 4.4 - uTime * 2.6 + atan(mp.y, mp.x) * 3.0)) * max(isGold, isBio);
    float pop = step(0.88, sin(mp.x * 5.2 + uTime * 3.5) * cos(mp.y * 5.2 - uTime * 3.1));
    vec3 popTint = mix(vec3(1.65, 1.38, 0.72), vec3(0.65, 1.72, 1.28), isBio);
    vec3 eddyTint = mix(vec3(1.75, 1.38, 0.56), vec3(0.42, 1.68, 1.18), isBio);
    float mBaseLum = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.08);
    float wShad = clamp(dot(outgoingLight, vec3(0.299, 0.587, 0.114)) / (mBaseLum * 1.48), 0.52, 1.12);
    outgoingLight = mix(cDark, cHot, mb) * mix(0.68, 1.05, wShad) * (1.0 - vein * 0.48) + eddyTint * eddy * 0.42 + popTint * pop;
  } else {
    float wBaseLum = max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.08);
    float wLitLum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
    float wShad = clamp(wLitLum / (wBaseLum * 1.48), 0.42, 1.32);
    vec3 wDyn = max(outgoingLight - diffuseColor.rgb * 1.18, vec3(0.0));
    float chop = 1.0 + uWet * 0.42;
    vec2 wp = vFx.xy * 1.65 * chop;
    float w1 = sin(wp.x * 2.4 + uTime * 2.1 * chop + sin(wp.y * 1.8 - uTime * 1.3) * 0.9);
    float w2 = cos(wp.y * 3.1 - uTime * 1.7 * chop + sin(wp.x * 1.9 + uTime * 1.1) * 0.7);
    float wave = w1 * 0.56 + w2 * 0.44;
    float curl = sin((wp.x + wp.y * 0.7) * 4.4 - uTime * 2.6 + w1 * 1.4);
    float by = kbBayer(gl_FragCoord.xy + uPixOff) - 0.5;
    float band = floor((wave * 0.5 + 0.5) * 3.0 + by * 0.42) / 3.0;
    vec3 deepCol = diffuseColor.rgb * uCool * 0.62;
    vec3 midCol = diffuseColor.rgb * mix(uCool, vec3(1.08), 0.58);
    vec3 crestCol = mix(diffuseColor.rgb * 1.48, uWarm * 1.10, 0.38);
    vec3 waterCol = mix(deepCol, midCol, smoothstep(0.0, 0.55, band));
    waterCol = mix(waterCol, crestCol, step(0.76, wave + by * 0.24));
    float caust = (step(0.83, sin(wp.x * 5.1 + w2 * 1.5) * cos(wp.y * 5.1 - w1 * 1.5)) + step(0.86, cos((wp.x - wp.y) * 3.9 + uTime * 1.4)) * 0.65) * 0.14;
    waterCol += diffuseColor.rgb * caust;
    float foamCurl = step(0.84, curl * 0.62 + wave * 0.45 + by * 0.22);
    waterCol = mix(waterCol, mix(vec3(0.95, 0.98, 1.0), uWarm, 0.24), foamCurl * 0.62);
    float sunAlign = 0.5;
    #if NUM_DIR_LIGHTS > 0
      sunAlign = clamp(dot(normalize(kbN + kbWorldUp * 0.35), directionalLights[0].direction), 0.0, 1.0);
    #endif
    float sunStreak = step(0.875, sin(wp.x * 2.0 + uTime * 1.9) * cos(wp.y * 6.8 - uTime * 2.9) + wave * 0.32 + sunAlign * 0.14) * (1.0 - uDark * 0.55);
    float wFres = pow(1.0 - clamp(abs(kbN.z + wave * 0.22), 0.0, 1.0), 1.4);
    float fresShim = wFres * (0.34 + 0.18 * step(0.42, wave));
    waterCol += uWarm * sunStreak * 0.78 + uCool * diffuseColor.rgb * 0.18 + mix(uCool, uWarm, 0.48) * fresShim;
    if (uWet > 0.5) {
      vec2 rg = floor(wp * 2.2);
      vec2 rf = fract(wp * 2.2) - 0.5;
      float rh = fract(sin(dot(rg, vec2(127.1, 311.7))) * 43758.5453);
      float rt = fract(uTime * 1.35 + rh * 6.28);
      float rRing = step(abs(length(rf) - rt * 0.44), 0.055) * (1.0 - rt);
      waterCol += vec3(0.78, 0.92, 1.0) * rRing * 0.34 * uWet;
    }
    outgoingLight = waterCol * wShad + wDyn * (0.52 + 0.85 * step(0.55, wave));
  }
//</world>
} else if (uShade.x > 0.5) {
  float kbL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  float kbSunDot = 0.35;
  #if NUM_DIR_LIGHTS > 0
    kbSunDot = dot(kbN, directionalLights[0].direction);
  #endif
  float kbShadeQ = 1.0;
  if (kbL > 0.0001) {
    vec3 kbC = outgoingLight / kbL;
    float kbS = uShade.y;
    float kbBy = kbBayer(gl_FragCoord.xy + uPixOff) - 0.47;
    float kbRelief = (kbPat - 1.0) * (uChar < 0.75 ? 0.30 : 0.14);
    float kbQ = sqrt(min(kbL, 4.0)) * kbS + kbRelief * kbS * 0.24 + kbBy * uShade.z * (uChar < 0.75 ? 0.44 : 0.30);
    // Camera-locked form light: chest, arm and leg keep a lit top-left and a dark underside from every camera quadrant
    if (uChar < 0.75) {
      float kbForm = dot(kbN, vec3(-0.40, 0.79, 0.46));
      // Dark hides get more light on top; pale fur keeps its headroom and gains shade instead
      float kbPale = smoothstep(0.30, 0.72, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));
      kbQ *= mix(mix(0.80, 0.70, kbPale), mix(1.36, 1.10, kbPale), smoothstep(-0.45, 0.85, kbForm));
    }
    float kbSpec = 0.0;
    #if NUM_DIR_LIGHTS > 0
      float kbNH = dot(kbN, normalize(directionalLights[0].direction + vec3(0.0, 0.0, 1.0)));
      if (kbCls > 0.5 && kbCls < 1.5) kbSpec = step(0.968, kbNH) * 0.44;
      else if (kbCls >= 1.5 && kbCls < 2.5) kbSpec = step(0.922, kbNH) * 1.38;
      else if (kbCls >= 3.5 && kbCls < 4.5) kbSpec = step(0.955, kbNH) * 0.58;
      else if (kbCls >= 6.5 && kbCls < 7.5) kbSpec = step(0.916, kbNH) * 1.48;
      else if (kbCls >= 7.5) kbSpec = step(0.892, kbNH) * 1.85;
    #endif
    float kbTopRim = uChar < 0.75 ? step(0.70, 1.0 - abs(kbN.z)) * step(0.12, kbWy) * uShade.w : 0.0;
    float kbFlexRim = (vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * step(0.45, kbWy + 0.35) * 0.55 : 0.0;
    kbQ = floor(kbQ + 0.5 + kbSpec + kbTopRim + kbFlexRim) / kbS;
    kbShadeQ = kbQ;

    vec3 matCool = uCool;
    vec3 matWarm = uWarm;
    if (uChar < 0.75) {
      if (kbCls >= 7.5) {
        matCool = vec3(0.56, 0.84, 1.18);
        matWarm = vec3(0.95, 1.14, 1.24);
      } else if (kbCls >= 6.5) {
        matCool = vec3(0.76, 0.62, 0.98);
        matWarm = vec3(1.16, 1.04, 0.98);
      } else if (kbCls >= 5.5) {
        matCool = vec3(0.68, 0.80, 1.16);
        matWarm = vec3(1.06, 1.04, 1.01);
      } else if (kbCls >= 4.5) {
        matCool = vec3(0.80, 0.64, 0.72);
        matWarm = vec3(1.14, 1.05, 0.86);
      } else if (kbCls >= 3.5) {
        matCool = vec3(0.62, 0.86, 0.96);
        matWarm = vec3(1.12, 1.10, 0.85);
      } else if (kbCls >= 2.5) {
        matCool = vec3(0.84, 0.68, 0.76);
        matWarm = vec3(1.16, 1.04, 0.84);
      } else if (kbCls >= 1.5) {
        matCool = vec3(0.90, 0.72, 0.68);
        matWarm = vec3(1.16, 1.08, 0.84);
      } else if (kbCls > 0.5) {
        matCool = vec3(0.66, 0.74, 1.06);
        matWarm = vec3(1.10, 1.06, 0.90);
      }
    } else {
      if (kbCls >= 7.5) {
        matCool = mix(uCool, vec3(0.60, 0.82, 1.16), 0.55);
        matWarm = mix(uWarm, vec3(1.06, 1.14, 1.20), 0.48);
      } else if (kbCls >= 5.5 && kbCls < 6.5) {
        matCool = mix(uCool, vec3(0.64, 0.78, 1.16), 0.60);
      } else if (kbCls >= 3.5 && kbCls < 4.5) {
        matCool = mix(uCool, vec3(0.58, 0.84, 0.90), 0.52);
      }
    }
    vec3 kbH = mix(matCool, vec3(1.0), smoothstep(0.24, 0.72, kbQ));
    kbH = mix(kbH, matWarm, smoothstep(0.84, 1.24, kbQ));
    outgoingLight = kbC * (kbQ * kbQ) * kbH;
    if (uChar < 0.75 && kbSpec > 0.8 && ((kbCls >= 1.5 && kbCls < 2.5) || kbCls >= 6.5)) {
      vec3 specTint = kbCls >= 7.5 ? vec3(0.84, 0.98, 1.0) : kbCls >= 6.5 ? vec3(1.0, 0.94, 0.96) : vec3(1.0, 0.96, 0.84);
      outgoingLight += specTint * (kbSpec * 0.11);
    }
  }
  float patBase = uChar < 0.75 ? (0.23 + (1.0 - smoothstep(0.32, 0.92, kbShadeQ)) * 0.14 + ((vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * 0.12 : 0.0)) : 0.88;
  float patDelta = kbPat - 1.0;
  outgoingLight *= 1.0 + patDelta * (uChar < 0.75 && patDelta < 0.0 ? patBase * 1.24 : patBase);
  if (uChar >= 0.75 && kbTile > 8.5 && kbTile < 9.5 && abs(kbWy) < 0.5 && dot(diffuseColor.rgb, vec3(1.0)) > 0.25) {
    vec2 wg = floor(vFx.xy * 8.0);
    float wh = fract(sin(dot(wg, vec2(41.3, 193.7))) * 43758.5453);
    float pane = step(0.25, fract(vFx.x * 8.0)) * step(0.25, fract(vFx.y * 8.0));
    outgoingLight += mix(uWarm, vec3(0.72, 0.92, 1.0), step(0.74, wh)) * step(0.60, wh) * pane * (0.42 + uDark * 0.34);
  }
  if (uChar >= 0.75 && kbWy > 0.68) { // world-up replaces view-space kbN.y > 0.68
    float gNoise = sin(vFx.x * 0.37 + cos(vFx.y * 0.41)) * cos(vFx.y * 0.33 - sin(vFx.x * 0.29));
    outgoingLight *= 1.0 + gNoise * 0.045;
    if (uChar >= 0.75 && kbCls >= 5.5 && kbCls < 6.5) {
      float drift = sin(vFx.x * 0.24 + vFx.y * 0.14 + sin(vFx.y * 0.09) * 1.4);
      outgoingLight *= 0.96 + 0.06 * smoothstep(-0.35, 0.55, drift);
      vec2 sg = floor(vFx.xy * 2.6);
      float sh = fract(sin(dot(sg, vec2(91.7, 269.5))) * 43758.5453);
      float glint = step(0.955, sh) * step(0.35, sin(uTime * 2.6 + sh * 25.0));
      outgoingLight += mix(uWarm, vec3(0.95, 1.0, 1.05), 0.5) * glint * 0.28;
    }
  }
  if (uChar >= 0.75 && kbWy < -0.15) { // replaces if (uChar >= 0.75 && kbN.y < -0.15)
    outgoingLight += diffuseColor.rgb * mix(uCool, uWarm, 0.45) * ((-kbWy) * 0.14);
  }
  if (uChar >= 0.75 && kbCls >= 5.5 && kbCls < 6.5) {
    if (kbWy <= 0.68) {
      float frostGlint = step(0.92, sin(vFx.x * 11.4 + uTime * 2.2) * cos(vFx.y * 11.4 - uTime * 1.7) + kbWy * 0.18);
      outgoingLight += mix(vec3(0.82, 0.96, 1.0), uWarm, 0.35) * frostGlint * 0.18;
    }
  }
  if (uWet > 0.01) {
    if (uChar >= 0.75 && kbWy > 0.62 && (kbCls < 0.5 || kbCls >= 6.5)) {
      float pMask = smoothstep(0.08, 0.55, sin(vFx.x * 0.95 + sin(vFx.y * 0.75)) * cos(vFx.y * 0.85) + 0.25);
      outgoingLight *= mix(1.0, 0.86, pMask * uWet);
      outgoingLight += mix(uCool, uWarm, 0.32) * (0.18 * pMask * uWet);
      float pGlint = step(0.72, sin(vFx.x * 4.5 + uTime * 1.2) * cos(vFx.y * 4.2 - uTime * 0.9)) * pMask * uWet;
      outgoingLight += (uWarm * 0.28 + max(outgoingLight - 0.65, vec3(0.0)) * 0.55) * pGlint;
      if (uWet > 0.6) {
        vec2 wrg = floor(vFx.xy * 1.85);
        vec2 wrf = fract(vFx.xy * 1.85) - 0.5;
        float wrh = fract(sin(dot(wrg, vec2(91.7, 241.3))) * 43758.5453);
        float wrt = fract(uTime * 1.45 + wrh * 6.28);
        float wRip = step(abs(length(wrf) - wrt * 0.42), 0.05) * (1.0 - wrt) * pMask;
        outgoingLight += vec3(0.72, 0.88, 1.0) * wRip * 0.36 * uWet;
      }
    } else if (uChar < 0.75 && kbWy > 0.35) {
      float rainSheen = step(0.68, kbWy + (kbPat - 1.0) * 0.22);
      outgoingLight += mix(uCool, vec3(0.92, 0.97, 1.0), 0.55) * rainSheen * 0.13 * uWet;
    }
  }

  if (uChar < 0.75) {
    float kbFres = 1.0 - clamp(abs(kbN.z), 0.0, 1.0);
    float kbWrap = clamp(0.44 - kbSunDot * 0.64, 0.0, 1.0) * (0.36 + 0.64 * kbFres);
    float kbStepWrap = floor(kbWrap * 4.0 + 0.35) * 0.25;
    if (kbCls >= 7.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.44, 0.88, 1.16) * kbStepWrap * 0.44;
    } else if (kbCls >= 6.5 && kbCls < 7.5) {
      outgoingLight += diffuseColor.rgb * vec3(1.16, 0.48, 0.58) * kbStepWrap * 0.42;
    } else if (kbCls >= 5.5 && kbCls < 6.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.76, 0.88, 1.08) * kbStepWrap * 0.24;
    } else if (kbCls >= 3.5 && kbCls < 4.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.68, 1.12, 0.52) * kbStepWrap * 0.38;
    } else if (kbCls >= 1.5 && kbCls < 2.5) {
      outgoingLight += diffuseColor.rgb * vec3(1.14, 0.86, 0.34) * kbStepWrap * 0.34;
    }
    outgoingLight += diffuseColor.rgb * mix(uCool, uWarm, 0.52) * (max(0.0, -kbWy) * 0.14);
  }
}
if (vFx.w >= 2.0 && vFx.w < 3.0 && vFxBand > 1.5 && vFxBand < 2.5) {
  float ow = vFx.w - 2.0;
  float beat = pow(0.5 + 0.5 * sin(uOrganPulse.y + vFx.y * 2.1), 1.4);
  outgoingLight += uBoilColor * ow * (0.10 + uOrganPulse.x * 0.36 * beat);
} else if (vFx.w >= 3.0 && vFx.w < 4.0 && uPeristalsis.x > 0.01) {
  float dW = (vFx.w - 3.0) - fract(uPeristalsis.y);
  if (dW > 0.5) dW -= 1.0;
  if (dW < -0.5) dW += 1.0;
  float gulletMask = smoothstep(-0.35, 0.55, kbN.z + 0.32);
  outgoingLight += uBoilColor * exp(-dW * dW * 24.0) * uPeristalsis.x * 0.42 * gulletMask;
}
if (uChar < 0.75 && uWound > 0.45) {
  vec2 wpC = vFx.xy * 2.85;
  float wC = sin(wpC.y * 2.1 + wpC.x * 0.9) * 0.65 + cos(wpC.x * 1.7 - wpC.y * 1.3) * 0.45;
  float crack = 1.0 - smoothstep(0.02, 0.095, abs(sin((wpC.x * 1.9 + wpC.y * 2.6 + wC) * 2.4)));
  float emberPulse = 0.68 + 0.32 * sin(uTime * 8.5 + vFx.y * 3.2);
  float critAmt = clamp((uWound - 0.45) * 1.85, 0.0, 1.0);
  outgoingLight += uBoilColor * crack * critAmt * emberPulse * 0.95;
}
if (uBoil > 0.01 && uChar < 0.75) {
  float pulse = 0.75 + 0.25 * sin(uTime * 7.0 + vFx.y * 4.0);
  if (kbCls >= 1.5 && kbCls < 2.5) {
    outgoingLight += uBoilColor * uBoil * pulse * 1.15;
  } else if (kbCls >= 7.5 || (kbCls >= 3.5 && kbCls < 4.5)) {
    outgoingLight += uBoilColor * uBoil * pulse * 0.62;
  } else if (uBoil > 0.85) {
    float obRim = step(0.68, 1.0 - clamp(abs(kbN.z), 0.0, 1.0));
    outgoingLight += uBoilColor * obRim * ((uBoil - 0.85) * 3.8) * pulse;
  }
}
//<char>
if (uRim > 0.0) {
  float rf = 1.0 - clamp(abs(kbN.z), 0.0, 1.0);
  float sunAlign = 0.35;
  #if NUM_DIR_LIGHTS > 0
    sunAlign = dot(kbN, directionalLights[0].direction);
  #endif
  float statusWrap = smoothstep(0.50, 0.68, uRim);
  float keyRim = max(step(0.60, rf) * smoothstep(-0.14, 0.50, sunAlign), step(0.62, rf) * statusWrap * 0.85);
  float skyRim = step(0.68, rf) * smoothstep(0.24, -0.45, sunAlign) * 0.74;
  float furClamp = (kbCls >= 5.5 && kbCls < 6.5) ? 0.46 : 1.0;
  vec3 dualRim = (uRimColor * uWarm * keyRim + uCool * 0.96 * skyRim) * furClamp;
  vec3 rimBase = mix(diffuseColor.rgb, vec3(0.86), 0.35);
  outgoingLight += dualRim * rimBase * (uRim + uBoil * 0.20 + uDark * 0.14);
}
//</char>
if (uChar < 0.75 && uHitFlash < 0.05 && kbCls < 8.5) {
  float cKnee = mix(0.82, 0.90, clamp(uBoil, 0.0, 1.0));
  float maxC = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (maxC > cKnee) {
    float comp = cKnee + (maxC - cKnee) / (1.0 + (maxC - cKnee) * 2.6);
    outgoingLight *= comp / maxC;
  }
} else if (uChar >= 0.75 && (kbCls < 8.5 || (kbCls >= 9.5 && !(kbCls < 10.5 && vFx.w >= 6.5)))) {
  float wKnee = kbCls >= 9.5 ? 0.88 : 0.84;
  float maxW = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (maxW > wKnee) {
    float compW = wKnee + (maxW - wKnee) / (1.0 + (maxW - wKnee) * 2.4);
    outgoingLight *= compW / maxW;
  }
} else if (uChar >= 0.75 && kbCls >= 9.5 && kbCls < 10.5 && vFx.w >= 6.5) {
  float mMax = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (mMax > 1.42) {
    float mComp = 1.42 + (mMax - 1.42) / (1.0 + (mMax - 1.42) * 2.2);
    outgoingLight *= mComp / mMax;
  }
}
//<char>
if (uHitFlash > 0.01) {
  float hf = step(0.56, 1.0 - clamp(abs(kbN.z), 0.0, 1.0));
  outgoingLight = mix(outgoingLight, uHitFlashColor * 1.24, clamp(uHitFlash, 0.0, 1.0) * (0.18 + 0.56 * hf));
}
//</char>
#include <opaque_fragment>`
      )
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.a = uOcclude > 0.001 ? clamp(1.0 - uOcclude, 0.0, 1.0) : uChar;'
      );
    sh.fragmentShader = trimSurfaceShader(fragment, isChar);
  };

  mat.customProgramCacheKey = () => (isChar ? 'kb-toon-char-v3' : 'kb-toon-world-v3');
  return mat;
}

export const WORLD_TOON = createToonMaterial({ isCharacter: false });
/** Drive shared foliage & vegetation wind-sway uniform on `WORLD_TOON` (`0` extra shaders). @param {number} x @param {number} z */
export function setWindSway(x, z) {
  if (WORLD_TOON.userData?.sway?.value) WORLD_TOON.userData.sway.value.set(x, 0, z);
}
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

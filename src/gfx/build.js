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
import { getPatternAtlas, KEY_CLASS, KEY_TILE } from './atlas-patterns.js';

export const FX_TIME = { value: 0 };
export const SHADE = {
  cfg: { value: new THREE.Vector4(1, 8, 0.46, 0.52) }, // (enabled, rampSteps, ditherAmt, topRim)
  cool: { value: new THREE.Color(0.73, 0.77, 1.08) },
  warm: { value: new THREE.Color(1.11, 1.02, 0.89) },
  off: { value: new THREE.Vector2(0, 0) },
  wet: { value: 0 },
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
uniform float uWet;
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
  vec2 wpW = vFx.xy * 2.85;
  float warp = sin(wpW.y * 2.1 + wpW.x * 0.9) * 0.65 + cos(wpW.x * 1.7 - wpW.y * 1.3) * 0.45;
  float slash = abs(sin((wpW.x * 1.9 + wpW.y * 2.6 + warp) * 2.4));
  float gash = smoothstep(0.06, 0.22, slash);
  float bruise = 0.5 + 0.5 * sin(wpW.x * 1.35 + warp * 1.2) * cos(wpW.y * 1.55 - warp);
  float scarMask = (1.0 - gash) * smoothstep(0.32, 0.78, bruise + uWound * 0.32);
  float scorch = smoothstep(0.62 - uWound * 0.28, 0.92, bruise) * 0.26;
  float wAmt = clamp((scarMask * 0.56 + scorch) * uWound, 0.0, 0.58);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWoundColor, wAmt);
}`
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 kbN = normalize(normal);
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
} else if (kbCls >= 10.5) {
  // 0-Draw-Call Animated Bayer-Dithered Lapping Shoreline Surf across harbors, piers, atolls & seawalls!
  vec2 sp = vFx.xy * 2.1;
  float lap = sin(sp.y * 2.8 - uTime * 2.7 + sin(sp.x * 2.2 + uTime * 1.3) * 0.9);
  float froth = cos(sp.x * 4.6 + uTime * 1.8 - sp.y * 1.9);
  float by = kbBayer(gl_FragCoord.xy + uPixOff) - 0.48;
  float crest = step(0.18, lap * 0.66 + froth * 0.34 + by * 0.48);
  float spray = step(0.76, lap + froth * 0.36 + by * 0.25);
  vec3 shallow = diffuseColor.rgb * mix(uCool, vec3(0.72, 0.86, 0.96), 0.52) * 0.78;
  vec3 foamCol = mix(diffuseColor.rgb * 1.12, vec3(0.96, 0.99, 1.0), 0.62);
  outgoingLight = mix(shallow, foamCol, crest) + uWarm * spray * 0.32;
} else if (kbCls >= 9.5) {
  if (vFx.w >= 6.5) {
    // 0-Draw-Call Stepped Pixel-Art Boiling Molten Magma (Course 5 Flensing Pit) & Golden Dragon-Broth (Grand Wok)!
    vec2 mp = vFx.xy * 1.9;
    float m1 = sin(mp.x * 2.8 + uTime * 2.4 + cos(mp.y * 2.3 - uTime * 1.8));
    float m2 = cos(mp.y * 3.4 - uTime * 2.1 + sin(mp.x * 2.6 + uTime * 1.5));
    float mw = (m1 + m2) * 0.5;
    float by = kbBayer(gl_FragCoord.xy + uPixOff) - 0.5;
    float mb = floor((mw * 0.5 + 0.5) * 3.0 + by * 0.38) / 3.0;
    float isGold = step(0.18, diffuseColor.g);
    vec3 cDark = mix(vec3(0.42, 0.06, 0.02), vec3(0.76, 0.34, 0.04), isGold);
    vec3 cHot = mix(vec3(1.48, 0.56, 0.10), vec3(1.58, 1.18, 0.28), isGold);
    float pop = step(0.88, sin(mp.x * 5.2 + uTime * 3.5) * cos(mp.y * 5.2 - uTime * 3.1));
    outgoingLight = mix(cDark, cHot, mb) + vec3(1.65, 1.38, 0.72) * pop;
  } else {
    // 0-Draw-Call Stepped Pixel-Art Living Water (waves, caustics, foam curls + real cast shadows & dynamic beam/lantern reflections!)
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
    float caust = step(0.84, sin(wp.x * 5.1 + w2 * 1.5) * cos(wp.y * 5.1 - w1 * 1.5)) * 0.14;
    waterCol += diffuseColor.rgb * caust;
    float foamCurl = step(0.84, curl * 0.62 + wave * 0.45 + by * 0.22);
    waterCol = mix(waterCol, mix(vec3(0.95, 0.98, 1.0), uWarm, 0.24), foamCurl * 0.62);
    float sunStreak = step(0.905, sin(wp.x * 2.1 + uTime * 1.9) * cos(wp.y * 6.4 - uTime * 2.9) + wave * 0.28);
    float wFres = pow(1.0 - clamp(abs(kbN.z), 0.0, 1.0), 1.5);
    float fresShim = wFres * (0.28 + 0.14 * step(0.45, wave));
    waterCol += uWarm * sunStreak * 0.68 + uCool * diffuseColor.rgb * 0.16 + mix(uCool, uWarm, 0.42) * fresShim;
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
    // Pre-quantization pixel-art surface relief: carves crisp scale/fur/brioche/rind teeth along cel terminators!
    float kbRelief = (kbPat - 1.0) * (uChar < 0.75 ? 0.30 : 0.14);
    float kbQ = sqrt(min(kbL, 4.0)) * kbS + kbRelief * kbS * 0.24 + kbBy * uShade.z * (uChar < 0.75 ? 0.44 : 0.30);
    float kbSpec = 0.0;
    #if NUM_DIR_LIGHTS > 0
      float kbNH = dot(kbN, normalize(directionalLights[0].direction + vec3(0.0, 0.0, 1.0)));
      if (kbCls > 0.5 && kbCls < 1.5) kbSpec = step(0.968, kbNH) * 0.44; // subtle satin reptile/dragon scale sheen (zero plastic ovals!)
      else if (kbCls >= 1.5 && kbCls < 2.5) kbSpec = step(0.922, kbNH) * 1.38; // molten butter/cheddar/bacon glaze
      else if (kbCls >= 3.5 && kbCls < 4.5) kbSpec = step(0.955, kbNH) * 0.58; // waxy leaf/melon cuticle
      else if (kbCls >= 6.5 && kbCls < 7.5) kbSpec = step(0.916, kbNH) * 1.48; // glossy berry/tomato/boba catchlight
      else if (kbCls >= 7.5) kbSpec = step(0.892, kbNH) * 1.85; // glacier ice crystal & compound eye
    #endif
    float kbTopRim = uChar < 0.75 ? step(0.70, 1.0 - abs(kbN.z)) * step(0.12, kbN.y) * uShade.w : 0.0;
    float kbFlexRim = (vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * step(0.45, kbN.y + 0.35) * 0.55 : 0.0;
    kbQ = floor(kbQ + 0.5 + kbSpec + kbTopRim + kbFlexRim) / kbS;
    kbShadeQ = kbQ;

    // Per-material painterly hue-shifted shadow & highlight ramps on characters!
    vec3 matCool = uCool;
    vec3 matWarm = uWarm;
    if (uChar < 0.75) {
      if (kbCls >= 7.5) {
        matCool = vec3(0.56, 0.84, 1.18); // arctic sapphire ice shadows
        matWarm = vec3(0.95, 1.14, 1.24); // crisp cyan-white crystal flash
      } else if (kbCls >= 6.5) {
        matCool = vec3(0.76, 0.62, 0.98); // velvet wine-plum berry/boba shadows
        matWarm = vec3(1.16, 1.04, 0.98); // juicy rose-white glint
      } else if (kbCls >= 5.5) {
        matCool = vec3(0.68, 0.80, 1.16); // alpine cobalt-indigo snow-fur shadows
        matWarm = vec3(1.06, 1.04, 1.01); // clean snowy peak highlight
      } else if (kbCls >= 4.5) {
        matCool = vec3(0.80, 0.64, 0.72); // warm toasted-keratin & cinnamon-wafer shadows
        matWarm = vec3(1.14, 1.05, 0.86); // crisp bone-toast / wafer highlight
      } else if (kbCls >= 3.5) {
        matCool = vec3(0.62, 0.86, 0.96); // lush emerald-jade botanical shadows
        matWarm = vec3(1.12, 1.10, 0.85); // sunlit chartreuse-dew highlight
      } else if (kbCls >= 2.5) {
        matCool = vec3(0.84, 0.68, 0.76); // warm roasted-sienna brioche shadows
        matWarm = vec3(1.16, 1.04, 0.84); // golden Maillard crust glow
      } else if (kbCls >= 1.5) {
        matCool = vec3(0.90, 0.72, 0.68); // rich caramel-butter shadows
        matWarm = vec3(1.16, 1.08, 0.84); // sunlit molten butter sheen
      } else if (kbCls > 0.5) {
        matCool = vec3(0.66, 0.74, 1.06); // crisp cobalt-indigo reptile/dragon scale shadows
        matWarm = vec3(1.10, 1.06, 0.90); // warm sunlit satin scale crest
      }
    } else {
      // Painterly world-biome shadow ramps (alpine snow sapphire, lush botanical jade, skyscraper glass sky-glint)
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
    // Crisp pinpoint specular gleam strictly on genuinely wet/molten/crystalline materials (butter, berries, boba, eyes, ice — NEVER dry hide!)
    if (uChar < 0.75 && kbSpec > 0.8 && ((kbCls >= 1.5 && kbCls < 2.5) || kbCls >= 6.5)) {
      vec3 specTint = kbCls >= 7.5 ? vec3(0.84, 0.98, 1.0) : kbCls >= 6.5 ? vec3(1.0, 0.94, 0.96) : vec3(1.0, 0.96, 0.84);
      outgoingLight += specTint * (kbSpec * 0.11);
    }
  }
  float patBase = uChar < 0.75 ? (0.23 + (1.0 - smoothstep(0.32, 0.92, kbShadeQ)) * 0.14 + ((vFx.w >= 1.0 && vFx.w < 2.0) ? (vFx.w - 1.0) * uMuscleFlex * 0.12 : 0.0)) : 0.88;
  float patDelta = kbPat - 1.0;
  outgoingLight *= 1.0 + patDelta * (uChar < 0.75 && patDelta < 0.0 ? patBase * 1.24 : patBase);
  if (uChar >= 0.75 && kbN.y > 0.82) {
    float gNoise = sin(vFx.x * 0.37 + cos(vFx.y * 0.41)) * cos(vFx.y * 0.33 - sin(vFx.x * 0.29));
    outgoingLight *= 1.0 + gNoise * 0.045;
    if (kbCls >= 5.5 && kbCls < 6.5) {
      vec2 sg = floor(vFx.xy * 2.6);
      float sh = fract(sin(dot(sg, vec2(91.7, 269.5))) * 43758.5453);
      float glint = step(0.955, sh) * step(0.35, sin(uTime * 2.6 + sh * 25.0));
      outgoingLight += mix(uWarm, vec3(0.95, 1.0, 1.05), 0.5) * glint * 0.28;
    }
  }
  if (uWet > 0.01) {
    if (uChar >= 0.75 && kbN.y > 0.62) {
      float pMask = smoothstep(0.08, 0.55, sin(vFx.x * 0.95 + sin(vFx.y * 0.75)) * cos(vFx.y * 0.85) + 0.25);
      outgoingLight *= mix(1.0, 0.86, pMask * uWet);
      outgoingLight += mix(uCool, uWarm, 0.32) * (0.18 * pMask * uWet);
      if (uWet > 0.6) {
        vec2 wrg = floor(vFx.xy * 1.85);
        vec2 wrf = fract(vFx.xy * 1.85) - 0.5;
        float wrh = fract(sin(dot(wrg, vec2(91.7, 241.3))) * 43758.5453);
        float wrt = fract(uTime * 1.45 + wrh * 6.28);
        float wRip = step(abs(length(wrf) - wrt * 0.42), 0.05) * (1.0 - wrt) * pMask;
        outgoingLight += vec3(0.72, 0.88, 1.0) * wRip * 0.36 * uWet;
      }
    } else if (uChar < 0.75 && kbN.y > 0.35) {
      float rainSheen = step(0.68, kbN.y + (kbPat - 1.0) * 0.22);
      outgoingLight += mix(uCool, vec3(0.92, 0.97, 1.0), 0.55) * rainSheen * 0.13 * uWet;
    }
  }

  // Culinary & Cryo Subsurface Wrap Translucency + Subtle Ground-Bounce Fill on Characters
  if (uChar < 0.75) {
    float kbFres = 1.0 - clamp(abs(kbN.z), 0.0, 1.0);
    float kbWrap = clamp(0.44 - kbSunDot * 0.64, 0.0, 1.0) * (0.36 + 0.64 * kbFres);
    float kbStepWrap = floor(kbWrap * 4.0 + 0.35) * 0.25;
    if (kbCls >= 7.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.44, 0.88, 1.16) * kbStepWrap * 0.44; // glacier cryo-ice
    } else if (kbCls >= 6.5 && kbCls < 7.5) {
      outgoingLight += diffuseColor.rgb * vec3(1.16, 0.48, 0.58) * kbStepWrap * 0.42; // berry/tomato/boba ruby translucency
    } else if (kbCls >= 5.5 && kbCls < 6.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.76, 0.88, 1.08) * kbStepWrap * 0.24; // alpine snow-fur scatter
    } else if (kbCls >= 3.5 && kbCls < 4.5) {
      outgoingLight += diffuseColor.rgb * vec3(0.68, 1.12, 0.52) * kbStepWrap * 0.38; // honeydew jade & mint chlorophyll
    } else if (kbCls >= 1.5 && kbCls < 2.5) {
      outgoingLight += diffuseColor.rgb * vec3(1.14, 0.86, 0.34) * kbStepWrap * 0.34; // warm butter/cheddar glow
    }
    outgoingLight += diffuseColor.rgb * vec3(1.05, 0.95, 0.88) * (max(0.0, -kbN.y) * 0.085);
  }
}
if (vFx.w >= 2.0 && vFx.w < 3.0) {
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
if (uRim > 0.0) {
  float rf = 1.0 - clamp(abs(kbN.z), 0.0, 1.0);
  float sunAlign = 0.35;
  #if NUM_DIR_LIGHTS > 0
    sunAlign = dot(kbN, directionalLights[0].direction);
  #endif
  float keyRim = step(0.60, rf) * smoothstep(-0.14, 0.50, sunAlign);
  float skyRim = step(0.68, rf) * smoothstep(0.24, -0.45, sunAlign) * 0.74;
  float furClamp = (kbCls >= 5.5 && kbCls < 6.5) ? 0.46 : 1.0;
  vec3 dualRim = (uRimColor * uWarm * keyRim + uCool * 0.96 * skyRim) * furClamp;
  vec3 rimBase = mix(diffuseColor.rgb, vec3(0.86), 0.35);
  outgoingLight += dualRim * rimBase * (uRim + uBoil * 0.20);
}
if (uChar < 0.75 && uBoil < 0.12 && uHitFlash < 0.05) {
  // Hue-preserving highlight shoulder on non-emissive toon surfaces prevents fuzzy white bloom halos on claws, bellies, fur & tails!
  float maxC = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (maxC > 0.84) {
    float comp = 0.84 + (maxC - 0.84) / (1.0 + (maxC - 0.84) * 2.45);
    outgoingLight *= comp / maxC;
  }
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

  mat.customProgramCacheKey = () => (isChar ? 'kb-toon-char-v2' : 'kb-toon-world-v2');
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
    /** @type {Map<number, string>} */
    this._hexKey = new Map();
    for (const k of Object.keys(pal)) {
      if (!this._hexKey.has(pal[k])) this._hexKey.set(pal[k], k);
    }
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
    const key = typeof c === 'string' ? c : this._hexKey.get(c);
    if (key) {
      const tile = KEY_TILE[key] ?? 2;
      const cls = KEY_CLASS[key] ?? 1;
      return tile + 32 * cls;
    }
    // Never fall back to Tile 7 (skyscraper office windows)! Use smooth organic sheen on characters, subtle stone grain on empty-pal world builders.
    return this._hexKey.size > 0 ? 32 : 8;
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

    const tallWorldStruct = !glowMul && minY < 0.8 && maxY > 2.6 && this.ao > 0;
    for (let i = 0; i < n; i++) {
      const yy = pos.getY(i);
      const baseAo = tallWorldStruct && yy < 2.2 ? 0.88 + 0.12 * (Math.max(0, yy) / 2.2) : 1.0;
      const k = glowMul ? glowMul : (1 - this.ao * (1 - (yy - minY) / span)) * baseAo;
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

    // Auto-inline emissive glow geometry into the parent toon mesh (Class 9 HDR emissive) whenever solid geometry exists
    // and no custom glow material is requested — eliminates ~85 extra glow draw calls across articulated rigs!
    if (!opts.glowMat && this.solid.length > 0 && this.glow.length > 0) {
      for (const g of this.glow) {
        const fx = g.attributes.aFx;
        if (fx) {
          for (let i = 0; i < fx.count; i++) fx.setZ(i, 32 * 9);
        }
        this.solid.push(g);
      }
      this.glow = [];
    }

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

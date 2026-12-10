// @ts-check
/**
 * Painterly Orthographic Isometric 3D-to-Pixel-Art Renderer (`src/core/pixel.js`).
 *  - Orthographic isometric camera (`30°` elevation, `45°` diamond yaw) snapped to exact art-texel increments
 *    with fractional sub-texel remainder `frac` applied in `FINAL_FRAG`.
 *  - World-anchored 5-tap 4x4 Bayer dithered shadow edges (`shadowmap_pars_fragment`) so cast shadows dissolve
 *    into crisp 1–2px pixel-art checker stippling instead of jagged shadow-map staircases.
 *  - World-anchored diagonal twilight sun-shafts (`camOff`), Golden-Dusk / Indigo-Twilight split-tone grading,
 *    Laplacian inner part-separation creases, and subtle warm character silhouette contrast rim.
 */
import * as THREE from 'three';
import './three-patches.js';
import { FX_TIME, SHADE } from '../gfx/build.js';
import { TUNE } from './tune.js';

const N_DECL = `\nlayout(location = 1) out highp vec4 kbNormalOut;\n`;
const N_SKIP = `#ifdef OPAQUE\n kbNormalOut = vec4(0.5, 0.5, 1.0, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_LIT = `#ifdef OPAQUE\n kbNormalOut = vec4(normalize(normal) * 0.5 + 0.5, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_VARY = `#ifdef OPAQUE\n kbNormalOut = vec4(normalize(vKbN) * 0.5 + 0.5, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_VERT = `\nvKbN = normalize(normalMatrix * normal);\n`;

/** @param {string} src @param {string} code */
const endMain = (src, code) => {
  const i = src.lastIndexOf('}');
  return i < 0 ? src : src.slice(0, i) + code + '}' + src.slice(i + 1);
};
/** @param {string} src */
const isPatched = (src) => src.indexOf('kbNormalOut') >= 0;

{
  const L = THREE.ShaderLib;
  for (const k of ['lambert', 'toon', 'phong', 'standard', 'physical', 'matcap']) {
    if (L[k] && !isPatched(L[k].fragmentShader)) {
      L[k].fragmentShader = N_DECL + endMain(L[k].fragmentShader, N_LIT);
    }
  }
  for (const k of ['points', 'sprite', 'dashed', 'shadow']) {
    if (L[k] && !isPatched(L[k].fragmentShader)) {
      L[k].fragmentShader = N_DECL + endMain(L[k].fragmentShader, N_SKIP);
    }
  }
  if (L.basic && !isPatched(L.basic.fragmentShader)) {
    L.basic.vertexShader = 'varying vec3 vKbN;\n' + endMain(L.basic.vertexShader, N_VERT);
    L.basic.fragmentShader = N_DECL + 'varying vec3 vKbN;\n' + endMain(L.basic.fragmentShader, N_VARY);
  }

  // World-anchored 5-tap ordered Bayer dithered shadow fringe (adapted from Harvest Protocol)
  const C = THREE.ShaderChunk;
  const kBegin = 'lights_fragment_begin';
  const fromRad = 'directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ]';
  if (C[kBegin] && C[kBegin].indexOf(fromRad) >= 0) {
    C[kBegin] = C[kBegin].replace(
      fromRad,
      '( dot( geometryNormal, directLight.direction ) > 0.28 ? directionalLightShadow.shadowRadius : 1.0 ), vDirectionalShadowCoord[ i ]'
    );
  }
  const kShadow = 'shadowmap_pars_fragment';
  const reShadow =
    /shadow = texture2DCompare\( shadowMap, shadowCoord\.xy, shadowCoord\.z \);(\s*#endif\s*\}\s*return mix\( 1\.0, shadow, shadowIntensity \);)/;
  if (C[kShadow] && C[kShadow].indexOf('kbShBayer') < 0 && reShadow.test(C[kShadow])) {
    C[kShadow] =
      `\nfloat kbShBayer( vec2 p ) { ivec2 q = ivec2( mod( p, 4.0 ) ); const int m[16] = int[16]( 0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5 ); return ( float( m[ q.x + q.y * 4 ] ) + 0.5 ) / 16.0; }\n` +
      C[kShadow].replace(
        reShadow,
        `if ( shadowRadius >= 16.0 ) {
          float kbR = shadowRadius - 16.0;
          vec2 kbO = vec2( mod( kbR, 4.0 ), floor( kbR / 4.0 ) );
          vec2 kbT = 0.72 / shadowMapSize;
          float kbTh = kbShBayer( gl_FragCoord.xy + kbO ) * 6.0;
          float kbA = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 2.0
            + texture2DCompare( shadowMap, shadowCoord.xy + kbT * vec2( 1.0, 0.5 ), shadowCoord.z );
          if ( kbA >= kbTh ) shadow = 1.0;
          else if ( kbA + 3.0 < kbTh ) shadow = 0.0;
          else {
            kbA += texture2DCompare( shadowMap, shadowCoord.xy + kbT * vec2( -0.5, 1.0 ), shadowCoord.z )
              + texture2DCompare( shadowMap, shadowCoord.xy + kbT * vec2( -1.0, -0.5 ), shadowCoord.z );
            if ( kbA < kbTh && kbA + 1.0 >= kbTh ) kbA += texture2DCompare( shadowMap, shadowCoord.xy + kbT * vec2( 0.5, -1.0 ), shadowCoord.z );
            shadow = step( kbTh, kbA );
          }
        } else shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );$1`
      );
  }
}

const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BRIGHT_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 texel;
uniform float thresh;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tColor, vUv + texel * vec2(-0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5, -0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2(-0.5,  0.5)).rgb;
  c += texture2D(tColor, vUv + texel * vec2( 0.5,  0.5)).rgb;
  c *= 0.25;
  gl_FragColor = vec4(min(max(c - thresh, 0.0), vec3(2.8)), 1.0);
}`;

const BLUR_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 dir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 0.294;
  c += (texture2D(tColor, vUv + dir * 1.38).rgb + texture2D(tColor, vUv - dir * 1.38).rgb) * 0.353;
  gl_FragColor = vec4(c, 1.0);
}`;

const COMPOSE_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tNormal;
uniform sampler2D tOccColor;
uniform sampler2D tOccDepth;
uniform sampler2D tOccNormal;
uniform float hasOcc;
uniform vec2 texel;
uniform float depthRange;
uniform vec3 outlineColor;
uniform vec3 outlineHue;
uniform float outlineMix;
uniform float creaseAmt;
uniform float innerAmt;
uniform float stickerAmt;
uniform vec3 stickerColor;
uniform float levels;
uniform float ditherAmt;
uniform vec2 pixOff;
uniform vec2 camOff;
uniform float ppuV;
uniform float time;
uniform vec3 fogColor;
uniform vec3 skyTopColor;
varying vec2 vUv;

float readOrthoDepth(vec2 uv) {
  return texture2D(tDepth, uv).r * depthRange;
}

vec3 readNormal(vec2 uv) {
  return texture2D(tNormal, uv).rgb * 2.0 - 1.0;
}

float bayer4(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return float(m[q.x + q.y * 4]) * 0.0625 - 0.47;
}

void main() {
  float rawDepth = texture2D(tDepth, vUv).r;
  float rawOccD = hasOcc > 0.5 ? texture2D(tOccDepth, vUv).r : 1.0;
  float b = bayer4(gl_FragCoord.xy + pixOff);

  if (rawDepth >= 0.9998 && rawOccD >= 0.9998) {
    float skyT = clamp(vUv.y * 1.15, 0.0, 1.0);
    vec3 sky = mix(fogColor, skyTopColor, skyT);
    sky = floor(clamp(sky, 0.0, 1.0) * levels + 0.5 + b * ditherAmt) / levels;
    gl_FragColor = vec4(sky, 0.0);
    return;
  }

  vec2 offs[4];
  offs[0] = vec2(texel.x, 0.0);
  offs[1] = vec2(-texel.x, 0.0);
  offs[2] = vec2(0.0, texel.y);
  offs[3] = vec2(0.0, -texel.y);

  vec3 col;
  float d;
  float isChar = 0.0;

  if (rawDepth >= 0.9998) {
    float skyT = clamp(vUv.y * 1.15, 0.0, 1.0);
    vec3 sky = mix(fogColor, skyTopColor, skyT);
    col = sky * sky;
    d = depthRange;
  } else {
    vec4 c0 = texture2D(tColor, vUv);
    d = rawDepth * depthRange;
    vec3 n = readNormal(vUv);
    col = c0.rgb;
    isChar = step(c0.a, 0.75);

    float dsum = 0.0;
    float nsum = 0.0;
    float csum = 0.0;
    float isum = 0.0;
    float interEdge = 0.0;
    float contactAo = 0.0;
    float lapx = -2.0 * d;
    float lapy = -2.0 * d;
    float dnArr[4];

    float m0 = max(c0.r, max(c0.g, c0.b));
    vec3 h0 = isChar > 0.5 ? c0.rgb / max(m0, 0.02) : vec3(0.0);

    for (int i = 0; i < 4; i++) {
      float dn = readOrthoDepth(vUv + offs[i]);
      dnArr[i] = dn;
      dsum += clamp((dn - d) * 0.64, 0.0, 1.15);

      float dd = abs(dn - d);
      vec4 cn = isChar > 0.5 ? texture2D(tColor, vUv + offs[i]) : vec4(0.0, 0.0, 0.0, 1.0);
      if (isChar > 0.5 && cn.a < 0.75 && abs(c0.a - cn.a) > 0.12) {
        // Neighbor pixel belongs to the OTHER Titan! Draw a crisp 1-texel pixel-art ink line on the nearer limb + subtle 3D contact AO!
        if (d <= dn + 0.08) {
          interEdge = 1.0;
        }
        if (dd < 1.1) {
          contactAo = max(contactAo, 1.0 - dd / 1.1);
        }
      }

      if (dd <= 1.25) {
        vec3 nn = readNormal(vUv + offs[i]);
        float side = smoothstep(-0.02, 0.02, dot(n - nn, vec3(0.58, 1.0, 0.36)));
        float nd = 1.0 - dot(n, nn);
        nsum += nd * side;
        csum += nd * (1.0 - side);

        if (isChar > 0.5 && dd < 0.95) {
          float mn = max(cn.r, max(cn.g, cn.b));
          if (cn.a < 0.75 && m0 < mn) {
            isum += step(0.24, distance(h0, cn.rgb / max(mn, 0.02)));
          }
        }
      }
      if (i < 2) lapx += dn; else lapy += dn;
    }

    float dEdge = smoothstep(0.23, 0.43, dsum);
    float nEdge = smoothstep(mix(0.24, 0.38, isChar), mix(0.68, 0.86, isChar), nsum) * (1.0 - dEdge);
    float cEdge = isChar > 0.5
      ? max(smoothstep(0.14, 0.34, max(lapx, lapy)) * step(0.22, n.z), smoothstep(0.54, 0.92, csum))
      : 0.0;

    col *= 1.0 - contactAo * 0.24;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 oc = mix(col * outlineColor, outlineHue * (0.05 + lum * 0.48), 0.36);
    float outerInk = max(dEdge * outlineMix, interEdge * 0.92);
    col = mix(col, oc * (1.0 - interEdge * 0.18), outerInk);
    if (isChar > 0.5) {
      float nonOuter = 1.0 - max(dEdge, interEdge);
      // Deep anatomical sulcus cavity AO (darkens muscle clefts, rib furrows, and scale folds cleanly!)
      vec3 sulcusShade = mix(col * vec3(0.58, 0.53, 0.64), oc, 0.32);
      col = mix(col, sulcusShade, cEdge * nonOuter * 0.72);
      float partSeam = min(1.0, isum) * nonOuter * (1.0 - cEdge * 0.5);
      col = mix(col, mix(col * outlineColor, oc, 0.48) * 1.18, partSeam * innerAmt);
    }
    col += col * nEdge * creaseAmt * mix(1.0, 0.78, isChar);

    // Exterior warm sticker contrast rim around character silhouettes
    if (stickerAmt > 0.0 && isChar < 0.5) {
      float rim = 0.0;
      float dThr = d - 1.1;
      for (int i = 0; i < 4; i++) {
        if (dnArr[i] < dThr && texture2D(tColor, vUv + offs[i]).a < 0.75) {
          rim = 1.0;
          break;
        }
      }
      col = mix(col, mix(col, stickerColor, 0.58), rim * stickerAmt);
    }
  }

  float occAlpha = 0.0;
  if (rawOccD < 0.9998 && rawOccD < rawDepth - 0.0001) {
    vec4 occC = texture2D(tOccColor, vUv);
    occAlpha = clamp(occC.a, 0.0, 1.0);
    float od = rawOccD * depthRange;
    vec3 on = texture2D(tOccNormal, vUv).rgb * 2.0 - 1.0;
    float odsum = 0.0;
    float onsum = 0.0;
    for (int i = 0; i < 4; i++) {
      float odn = texture2D(tOccDepth, vUv + offs[i]).r * depthRange;
      odsum += clamp((odn - od) * 0.64, 0.0, 1.15);
      if (abs(odn - od) <= 1.25) {
        vec3 onn = texture2D(tOccNormal, vUv + offs[i]).rgb * 2.0 - 1.0;
        float oside = smoothstep(-0.02, 0.02, dot(on - onn, vec3(0.58, 1.0, 0.36)));
        onsum += (1.0 - dot(on, onn)) * oside;
      }
    }
    float odEdge = smoothstep(0.23, 0.43, odsum);
    float onEdge = smoothstep(0.24, 0.68, onsum) * (1.0 - odEdge);
    vec3 ocol = occC.rgb;
    float olum = dot(ocol, vec3(0.299, 0.587, 0.114));
    vec3 ooc = mix(ocol * outlineColor, outlineHue * (0.05 + olum * 0.48), 0.36);
    ocol = mix(ocol, ooc, odEdge * outlineMix);
    ocol += ocol * onEdge * creaseAmt;
    col = mix(col, ocol, occAlpha);
    d = mix(d, od, occAlpha);
  }

  float charMix = isChar * (1.0 - occAlpha);

  // World-anchored diagonal Golden-Dusk volumetric sun-shafts drifting gently across the downtown avenues!
  vec2 worldPlane = camOff + (vUv - 0.5) / max(texel * ppuV, vec2(0.0001));
  float shaftCoord = worldPlane.x * 0.052 - worldPlane.y * 0.036 + time * 0.11;
  float shaftBand = pow(0.5 + 0.5 * sin(shaftCoord), 4.0) * (0.55 + 0.45 * sin(shaftCoord * 2.3 - 0.8));
  float verticalFade = smoothstep(0.08, 0.88, vUv.y);
  col += vec3(1.0, 0.78, 0.48) * shaftBand * verticalFade * mix(0.085, 0.045, charMix);

  float atmoF = smoothstep(235.0, 365.0, d) * mix(0.62, 0.14, charMix);
  col = mix(col, fogColor, atmoF);

  col = sqrt(clamp(col, 0.0, 1.48));
  // Painterly Golden-Dusk / Indigo-Plum Split-Tone Color Grade
  float lumaOut = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 splitTint = mix(vec3(0.90, 0.88, 1.07), vec3(1.08, 1.02, 0.92), smoothstep(0.14, 0.82, lumaOut));
  col = mix(col, col * splitTint, mix(0.75, 0.55, charMix));
  col = clamp((col - 0.5) * 1.09 + 0.5, 0.0, 1.0);

  float bl = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(bl), col, mix(0.90, 1.0, charMix));

  col = floor(clamp(col, 0.0, 1.0) * levels + 0.5 + b * ditherAmt) / levels;
  gl_FragColor = vec4(col, charMix);
}`;

const FINAL_FRAG = /* glsl */ `
uniform sampler2D tComp;
uniform sampler2D tBloom;
uniform vec2 screenTexels;
uniform vec2 compSize;
uniform vec2 frac;
uniform float pxScale;
uniform float bloomAmt;
uniform float vignette;
uniform float flash;
uniform vec3 flashColor;
uniform vec4 shock;
uniform float aspect;
varying vec2 vUv;

void main() {
  vec2 sp = vUv;
  if (shock.w > 0.0001) {
    vec2 dv = (vUv - shock.xy) * vec2(aspect, 1.0);
    float dd = length(dv);
    float ring = 1.0 - smoothstep(0.0, 0.058, abs(dd - shock.z));
    sp += (dv / max(dd, 0.001)) * ring * shock.w * vec2(1.0 / aspect, 1.0);
  }

  vec2 uv = (sp * screenTexels + 1.0 + frac) / compSize;
  vec2 tp = uv * compSize;
  vec2 seam = floor(tp + 0.5);
  uv = (seam + clamp((tp - seam) * pxScale, -0.5, 0.5)) / compSize;

  vec4 c4 = texture2D(tComp, uv);
  vec3 col = c4.rgb;
  float isChar = c4.a;

  if (bloomAmt > 0.01) {
    vec3 bl = texture2D(tBloom, sp).rgb;
    col += min(sqrt(max(bl, vec3(0.0))) * bloomAmt * 0.78, vec3(0.68)) * (1.0 - isChar * 0.32);
  }

  vec2 v = vUv - 0.5;
  if (vignette > 0.0) {
    float vg = smoothstep(0.40, 0.98, length(v * vec2(1.0, 1.12)));
    col *= 1.0 - vg * vignette;
  }
  if (flash > 0.0) {
    col = mix(col, flashColor, flash);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const _projTmp = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();

export class PixelRenderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
    }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.BasicShadowMap;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    r.setPixelRatio(1);

    this.camDist = 195;
    this.depthRange = 390;
    this.viewHeight = 48;
    this.camera = new THREE.OrthographicCamera(-40, 40, 24, -24, 1, 1 + this.depthRange);

    this.right = new THREE.Vector3(1, 0, 0);
    this.up = new THREE.Vector3(0, 1, 0);
    this.fwd = new THREE.Vector3(0, 0, -1);
    this.frac = new THREE.Vector2();

    const mkTarget = (type, filter) => {
      const rt = new THREE.WebGLRenderTarget(4, 4, {
        type,
        minFilter: filter,
        magFilter: filter,
        depthBuffer: false,
        stencilBuffer: false,
      });
      rt.texture.generateMipmaps = false;
      return rt;
    };

    this.rtColor = new THREE.WebGLRenderTarget(4, 4, {
      count: 2,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.rtColor.textures[1].type = THREE.UnsignedByteType;
    for (const t of this.rtColor.textures) t.generateMipmaps = false;
    this.rtColor.depthTexture = new THREE.DepthTexture(4, 4);
    this.rtColor.depthTexture.type = THREE.UnsignedIntType;

    this.rtOcc = new THREE.WebGLRenderTarget(4, 4, {
      count: 2,
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.rtOcc.textures[1].type = THREE.UnsignedByteType;
    for (const t of this.rtOcc.textures) t.generateMipmaps = false;
    this.rtOcc.depthTexture = new THREE.DepthTexture(4, 4);
    this.rtOcc.depthTexture.type = THREE.UnsignedIntType;

    this.rtComp = mkTarget(THREE.UnsignedByteType, THREE.LinearFilter);
    this.rtB1 = mkTarget(THREE.HalfFloatType, THREE.LinearFilter);
    this.rtB2 = mkTarget(THREE.HalfFloatType, THREE.LinearFilter);

    /** @param {string} frag @param {Record<string, {value: any}>} uniforms */
    const mkShader = (frag, uniforms) =>
      new THREE.ShaderMaterial({
        vertexShader: QUAD_VERT,
        fragmentShader: frag,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });

    this.brightMat = mkShader(BRIGHT_FRAG, {
      tColor: { value: null },
      texel: { value: new THREE.Vector2() },
      thresh: { value: 0.90 },
    });

    this.blurMat = mkShader(BLUR_FRAG, {
      tColor: { value: null },
      dir: { value: new THREE.Vector2() },
    });

    this.composeMat = mkShader(COMPOSE_FRAG, {
      tColor: { value: this.rtColor.textures[0] },
      tDepth: { value: this.rtColor.depthTexture },
      tNormal: { value: this.rtColor.textures[1] },
      tOccColor: { value: this.rtOcc.textures[0] },
      tOccDepth: { value: this.rtOcc.depthTexture },
      tOccNormal: { value: this.rtOcc.textures[1] },
      hasOcc: { value: 0 },
      texel: { value: new THREE.Vector2() },
      depthRange: { value: this.depthRange },
      outlineColor: { value: new THREE.Color(0.10, 0.08, 0.15) },
      outlineHue: { value: new THREE.Color(0.38, 0.19, 0.30) },
      outlineMix: { value: 0.94 },
      creaseAmt: { value: 0.40 },
      innerAmt: { value: 0.64 },
      stickerAmt: { value: 0.32 },
      stickerColor: { value: new THREE.Color(1.0, 0.94, 0.84) },
      levels: { value: 42 },
      ditherAmt: { value: 0.44 },
      pixOff: { value: new THREE.Vector2() },
      camOff: { value: new THREE.Vector2() },
      ppuV: { value: 8 },
      time: { value: 0 },
      fogColor: { value: new THREE.Color(0.18, 0.19, 0.31) },
      skyTopColor: { value: new THREE.Color(0.07, 0.08, 0.17) },
    });

    this.finalMat = mkShader(FINAL_FRAG, {
      tComp: { value: this.rtComp.texture },
      tBloom: { value: this.rtB1.texture },
      screenTexels: { value: new THREE.Vector2() },
      compSize: { value: new THREE.Vector2() },
      frac: { value: this.frac },
      pxScale: { value: 1 },
      bloomAmt: { value: 0.80 },
      vignette: { value: 0.30 },
      flash: { value: 0 },
      flashColor: { value: new THREE.Color(1, 0.96, 0.86) },
      shock: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      aspect: { value: 1.78 },
    });

    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const fsGeo = new THREE.BufferGeometry();
    fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    fsGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.fsQuad = new THREE.Mesh(fsGeo, this.finalMat);
    this.fsQuad.frustumCulled = false;
    this.fsQuad.matrixAutoUpdate = false;
    this.fsScene.add(this.fsQuad);

    this.W = 0;
    this.H = 0;
    this.scale = 1;
    this.iw = 0;
    this.ih = 0;
    this._lastRows = TUNE.pixelRows;
    this._frameTick = 0;
    this.bloomTexel = new THREE.Vector2();

    this.flash = 0;
    this.flashColor = new THREE.Color(1, 0.95, 0.85);
    this.shockT = 0;
    this.shockDur = 0.44;
    this.shockOrigin = new THREE.Vector3();
    this.shockStrength = 0;

    // Warm Golden-Dusk directional sun + Indigo-Twilight sky hemisphere
    this.sun = new THREE.DirectionalLight(0xffe4be, 2.42);
    this.sun.position.set(78, 138, 60);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 310;
    const sc = 96;
    this.sun.shadow.camera.left = -sc;
    this.sun.shadow.camera.right = sc;
    this.sun.shadow.camera.top = sc;
    this.sun.shadow.camera.bottom = -sc;
    this.sun.shadow.bias = -0.0014;
    this.sun.shadow.radius = 16;
    this.sun.shadow.camera.layers.enable(1);

    this.hemi = new THREE.HemisphereLight(0x88ace8, 0x3e2d3f, 1.05);
    this.clashLight = new THREE.PointLight(0xffaa44, 0, 108, 1.35);
    this.beamLight = new THREE.PointLight(0xffaa44, 0, 96, 1.35);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  get ppu() {
    return Math.max(0.5, this.ih / Math.max(12, this.viewHeight));
  }

  /** @param {THREE.Scene} scene */
  attachLights(scene) {
    scene.add(this.sun);
    scene.add(this.sun.target);
    scene.add(this.hemi);
    scene.add(this.clashLight);
    scene.add(this.beamLight);
  }

  /**
   * Apply per-arena Time-of-Day & Atmospheric Lighting uniforms in-place (zero shader recompiles!).
   * @param {{
   *   sunColor: number, sunIntensity: number, sunPos: [number, number, number],
   *   hemiSky: number, hemiGround: number, hemiIntensity: number,
   *   fogRgb: [number, number, number], skyTopRgb: [number, number, number],
   *   coolRgb: [number, number, number], warmRgb: [number, number, number],
   *   stickerRgb: [number, number, number]
   * }} theme
   */
  applyArenaLighting(theme) {
    this.sun.color.setHex(theme.sunColor);
    this.sun.intensity = theme.sunIntensity;
    this.sun.position.set(theme.sunPos[0], theme.sunPos[1], theme.sunPos[2]);
    this.hemi.color.setHex(theme.hemiSky);
    this.hemi.groundColor.setHex(theme.hemiGround);
    this.hemi.intensity = theme.hemiIntensity;
    this.composeMat.uniforms.fogColor.value.setRGB(theme.fogRgb[0], theme.fogRgb[1], theme.fogRgb[2]);
    this.composeMat.uniforms.skyTopColor.value.setRGB(theme.skyTopRgb[0], theme.skyTopRgb[1], theme.skyTopRgb[2]);
    this.composeMat.uniforms.stickerColor.value.setRGB(theme.stickerRgb[0], theme.stickerRgb[1], theme.stickerRgb[2]);
    SHADE.cool.value.setRGB(theme.coolRgb[0], theme.coolRgb[1], theme.coolRgb[2]);
    SHADE.warm.value.setRGB(theme.warmRgb[0], theme.warmRgb[1], theme.warmRgb[2]);
  }

  syncOrthoFrustumAndSnap() {
    const cam = this.camera;
    const ppu = this.ppu;
    const hw = (this.iw + 2) / 2 / ppu;
    const hh = (this.ih + 2) / 2 / ppu;
    cam.left = -hw;
    cam.right = hw;
    cam.top = hh;
    cam.bottom = -hh;
    cam.near = 1;
    cam.far = 1 + this.depthRange;

    cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements;
    this.right.set(e[0], e[1], e[2]);
    this.up.set(e[4], e[5], e[6]);
    this.fwd.set(-e[8], -e[9], -e[10]);

    const px = cam.position.dot(this.right);
    const py = cam.position.dot(this.up);
    const sx = Math.round(px * ppu) / ppu;
    const sy = Math.round(py * ppu) / ppu;
    cam.position.addScaledVector(this.right, sx - px).addScaledVector(this.up, sy - py);
    this.frac.set((px - sx) * ppu, (py - sy) * ppu);

    const ox = Math.round(sx * ppu);
    const oy = Math.round(sy * ppu);
    const pox = ((ox % 4) + 4) % 4;
    const poy = ((oy % 4) + 4) % 4;

    this.composeMat.uniforms.pixOff.value.set(pox, poy);
    this.composeMat.uniforms.camOff.value.set(sx, sy);
    this.composeMat.uniforms.ppuV.value = ppu;
    SHADE.off.value.set(pox, poy);
    // Encode world-anchored dither offset into sun.shadow.radius for 5-tap dithered shadow fringes!
    this.sun.shadow.radius = 16 + pox + poy * 4;

    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /**
   * Project a 3D world coordinate `(wx, wy, wz)` into CSS pixel coordinates `(out.x, out.y)`.
   * @param {number} wx @param {number} wy @param {number} wz
   * @param {{ x: number, y: number }} out
   * @returns {boolean} True when within viewport bounds.
   */
  worldToScreen(wx, wy, wz, out) {
    _projTmp.set(wx, wy, wz).project(this.camera);
    out.x = (_projTmp.x * 0.5 + 0.5) * (this.W || window.innerWidth || 1280);
    out.y = (-_projTmp.y * 0.5 + 0.5) * (this.H || window.innerHeight || 720);
    return _projTmp.x >= -1.08 && _projTmp.x <= 1.08 && _projTmp.y >= -1.08 && _projTmp.y <= 1.08;
  }

  /**
   * @param {number} ndcX @param {number} ndcY @param {THREE.Vector3} out @param {number} [groundY=0]
   */
  screenToGround(ndcX, ndcY, out, groundY = 0) {
    const cam = this.camera;
    const halfW = (cam.right - cam.left) * 0.5;
    const halfH = (cam.top - cam.bottom) * 0.5;
    _rayOrigin
      .copy(cam.position)
      .addScaledVector(this.right, ndcX * halfW)
      .addScaledVector(this.up, ndcY * halfH);
    if (Math.abs(this.fwd.y) < 1e-4) return false;
    const t = (groundY - _rayOrigin.y) / this.fwd.y;
    if (t < 0) return false;
    out.copy(_rayOrigin).addScaledVector(this.fwd, t);
    return true;
  }

  /**
   * 3D Isometric Rival Silhouette Ray-Snap: resolves 30° orthographic elevation parallax (`~22u` ground offset behind
   * a 13u-tall torso!) by testing the mouse ray directly against living rivals' 3D chest/waist volumes before falling
   * back to the `Y = 0` ground plane!
   * @param {number} ndcX
   * @param {number} ndcY
   * @param {any[]} rivals
   * @param {THREE.Vector3} out
   * @returns {{ ok: boolean, hitRival: any | null }}
   */
  screenToRivalOrGround(ndcX, ndcY, rivals, out) {
    const cam = this.camera;
    const halfW = (cam.right - cam.left) * 0.5;
    const halfH = (cam.top - cam.bottom) * 0.5;
    _rayOrigin
      .copy(cam.position)
      .addScaledVector(this.right, ndcX * halfW)
      .addScaledVector(this.up, ndcY * halfH);
    const fx = this.fwd.x;
    const fy = this.fwd.y;
    const fz = this.fwd.z;
    let bestRival = null;
    let bestPerp2 = Infinity;
    if (Array.isArray(rivals)) {
      for (const rv of rivals) {
        if (!rv || !rv.isAlive) continue;
        const pickR = (rv.spec?.radius || 7.1) * 1.28;
        const r2 = pickR * pickR;
        const baseY = rv.y || 0;
        for (const cy of [baseY + 7.2, baseY + 13.8]) {
          const ox = rv.x - _rayOrigin.x;
          const oy = cy - _rayOrigin.y;
          const oz = rv.z - _rayOrigin.z;
          const proj = ox * fx + oy * fy + oz * fz;
          if (proj < 0) continue;
          const perp2 = ox * ox + oy * oy + oz * oz - proj * proj;
          if (perp2 <= r2 && perp2 < bestPerp2) {
            bestPerp2 = perp2;
            bestRival = rv;
          }
        }
      }
    }
    if (bestRival) {
      out.set(bestRival.x, 0, bestRival.z);
      return { ok: true, hitRival: bestRival };
    }
    const ok = this.screenToGround(ndcX, ndcY, out, 0);
    return { ok, hitRival: null };
  }

  /**
   * @param {THREE.Scene} scene
   * @param {() => void} showHidden
   * @param {() => void} restoreHidden
   */
  warmUp(scene, showHidden, restoreHidden) {
    /** @type {Array<[THREE.Object3D, boolean]>} */
    const savedCull = [];
    showHidden();
    scene.traverse((o) => {
      savedCull.push([o, o.frustumCulled]);
      o.frustumCulled = false;
    });
    this.clashLight.intensity = 1.0;
    this.beamLight.intensity = 1.0;
    scene.updateMatrixWorld(true);
    this.renderer.shadowMap.needsUpdate = true;
    this.camera.layers.enable(1);
    this.renderer.compile(scene, this.camera);
    this.camera.layers.set(0);
    this.render(scene, 1 / 60);

    for (let i = 0; i < savedCull.length; i++) {
      savedCull[i][0].frustumCulled = savedCull[i][1];
    }
    this.clashLight.intensity = 0;
    this.beamLight.intensity = 0;
    restoreHidden();
    scene.updateMatrixWorld(true);
    this.renderer.shadowMap.needsUpdate = true;
  }

  resetEffects() {
    this.flash = 0;
    this.shockT = 0;
    this.shockStrength = 0;
    this.clashLight.intensity = 0;
    this.beamLight.intensity = 0;
    this.finalMat.uniforms.flash.value = 0;
    this.finalMat.uniforms.shock.value.set(0.5, 0.5, 0, 0);
  }

  /**
   * Dynamically illuminate both the roaring jaws (`beamLight`) and terminal fireball (`clashLight`)!
   * @param {THREE.Vector3} muzzlePos
   * @param {THREE.Vector3} impactPos
   * @param {number} hex
   * @param {number} [power=1.0]
   */
  setBeamLights(muzzlePos, impactPos, hex, power = 1.0) {
    this.beamLight.position.copy(muzzlePos);
    this.beamLight.color.setHex(hex);
    this.beamLight.intensity = Math.max(this.beamLight.intensity, 3.6 * power);
    this.clashLight.position.copy(impactPos);
    this.clashLight.color.setHex(hex);
    this.clashLight.intensity = Math.max(this.clashLight.intensity, 4.8 * power);
  }

  /** @param {number} amt @param {number} [hex=0xfff2d6] */
  triggerFlash(amt, hex = 0xfff2d6) {
    this.flash = Math.max(this.flash, amt);
    this.flashColor.setHex(hex);
  }

  /** @param {THREE.Vector3} worldPos @param {number} [strength=0.028] */
  triggerShockwave(worldPos, strength = 0.028) {
    this.shockOrigin.copy(worldPos);
    this.shockT = 0.001;
    this.shockDur = 0.44;
    this.shockStrength = strength;
  }

  resize() {
    const W = Math.max(128, Math.floor(window.innerWidth));
    const H = Math.max(128, Math.floor(window.innerHeight));
    const rows = Math.max(200, Math.min(720, TUNE.pixelRows || 380));
    this._lastRows = rows;
    this.W = W;
    this.H = H;

    let sc = H / rows;
    const ri = Math.round(sc);
    if (ri >= 1 && Math.abs(sc - ri) < 0.15) sc = ri;
    this.scale = Math.max(1, sc);

    this.iw = Math.ceil(W / this.scale);
    this.ih = Math.ceil(H / this.scale);
    this.renderer.setSize(W, H, false);

    const w = this.iw + 2;
    const h = this.ih + 2;
    this.rtColor.setSize(w, h);
    this.rtOcc.setSize(w, h);
    this.rtComp.setSize(w, h);

    const bw = Math.max(2, w >> 1);
    const bh = Math.max(2, h >> 1);
    this.rtB1.setSize(bw, bh);
    this.rtB2.setSize(bw, bh);
    this.bloomTexel.set(1 / bw, 1 / bh);

    this.composeMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.brightMat.uniforms.texel.value.set(1 / w, 1 / h);
    this.finalMat.uniforms.compSize.value.set(w, h);
    this.finalMat.uniforms.screenTexels.value.set(W / this.scale, H / this.scale);
    this.finalMat.uniforms.aspect.value = W / H;
    this.finalMat.uniforms.pxScale.value = this.scale;
    this.syncOrthoFrustumAndSnap();
  }

  /**
   * @param {THREE.Scene} scene
   * @param {number} dt
   */
  render(scene, dt) {
    if (this._lastRows !== TUNE.pixelRows) this.resize();
    this.syncOrthoFrustumAndSnap();

    FX_TIME.value += dt;
    this._frameTick++;

    if ((this._frameTick & 1) === 0) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.flash = Math.max(0, this.flash - dt * 3.8);
    if (this.beamLight.intensity > 0) this.beamLight.intensity = Math.max(0, this.beamLight.intensity - dt * 28);
    if (this.clashLight.intensity > 0) this.clashLight.intensity = Math.max(0, this.clashLight.intensity - dt * 28);
    if (this.shockT > 0) {
      this.shockT += dt;
      if (this.shockT >= this.shockDur) {
        this.shockT = 0;
        this.finalMat.uniforms.shock.value.set(0.5, 0.5, 0, 0);
      } else {
        _projTmp.copy(this.shockOrigin).project(this.camera);
        const ux = _projTmp.x * 0.5 + 0.5;
        const uy = _projTmp.y * 0.5 + 0.5;
        const prog = this.shockT / this.shockDur;
        this.finalMat.uniforms.shock.value.set(ux, uy, prog * 0.68, this.shockStrength * (1 - prog));
      }
    } else if (this.finalMat.uniforms.shock.value.w !== 0) {
      this.finalMat.uniforms.shock.value.set(0.5, 0.5, 0, 0);
    }

    const r = this.renderer;
    const hasOcc = !!scene.userData.hasOccluding;

    r.setRenderTarget(this.rtColor);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    this.camera.layers.set(0);
    r.render(scene, this.camera);

    if (hasOcc) {
      r.setRenderTarget(this.rtOcc);
      r.setClearColor(0x000000, 0);
      r.clear(true, true, false);
      this.camera.layers.set(1);
      r.render(scene, this.camera);
      this.camera.layers.set(0);
    }

    this.composeMat.uniforms.hasOcc.value = hasOcc ? 1 : 0;
    this.composeMat.uniforms.depthRange.value = this.depthRange;
    this.composeMat.uniforms.time.value = FX_TIME.value;
    this.fsQuad.material = this.composeMat;
    r.setRenderTarget(this.rtComp);
    r.render(this.fsScene, this.fsCam);

    const bloomAmt = TUNE.bloomAmt ?? 0.80;
    if (bloomAmt > 0.01) {
      this.brightMat.uniforms.tColor.value = this.rtColor.textures[0];
      this.fsQuad.material = this.brightMat;
      r.setRenderTarget(this.rtB1);
      r.render(this.fsScene, this.fsCam);

      this.blurMat.uniforms.tColor.value = this.rtB1.texture;
      this.blurMat.uniforms.dir.value.set(this.bloomTexel.x, 0);
      this.fsQuad.material = this.blurMat;
      r.setRenderTarget(this.rtB2);
      r.render(this.fsScene, this.fsCam);

      this.blurMat.uniforms.tColor.value = this.rtB2.texture;
      this.blurMat.uniforms.dir.value.set(0, this.bloomTexel.y);
      r.setRenderTarget(this.rtB1);
      r.render(this.fsScene, this.fsCam);
    }

    this.finalMat.uniforms.bloomAmt.value = bloomAmt;
    this.finalMat.uniforms.flash.value = this.flash;
    this.finalMat.uniforms.flashColor.value.copy(this.flashColor);
    this.fsQuad.material = this.finalMat;
    r.setRenderTarget(null);
    r.render(this.fsScene, this.fsCam);
  }
}

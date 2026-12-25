// @ts-check
/**
 * GLSL Post-Processing Shaders for the 7-Pass Orthographic Pixel-Art Renderer (`src/core/pixel-shaders.js`).
 * Extracted from `pixel.js` to keep modules modular and cleanly below the 34 KB hygiene ceiling.
 * Fixes linear-vs-sRGB fog mixing, adds per-arena volumetric shafts/split-tone grading, and preserves
 * crisp nearest-texel ink outlines, inter-Titan separation, and 4x4 Bayer dithering.
 */

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export const BRIGHT_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tOccColor;
uniform sampler2D tDepth;
uniform sampler2D tOccDepth;
uniform float hasOcc;
uniform vec2 texel;
uniform float thresh;
varying vec2 vUv;
vec3 readLitColor(vec2 uv) {
  vec3 c = texture2D(tColor, uv).rgb;
  if (hasOcc > 0.5) {
    float od = texture2D(tOccDepth, uv).r;
    float sd = texture2D(tDepth, uv).r;
    if (od < 0.9998 && od < sd - 0.0001) {
      vec4 oc = texture2D(tOccColor, uv);
      c = mix(c, oc.rgb, clamp(oc.a, 0.0, 1.0));
    }
  }
  return c;
}
void main() {
  vec3 c = vec3(0.0);
  c += readLitColor(vUv + texel * vec2(-0.5, -0.5));
  c += readLitColor(vUv + texel * vec2( 0.5, -0.5));
  c += readLitColor(vUv + texel * vec2(-0.5,  0.5));
  c += readLitColor(vUv + texel * vec2( 0.5,  0.5));
  c *= 0.25;
  float luma = max(c.r, max(c.g, c.b));
  float knee = 0.13;
  float soft = clamp((luma - thresh + knee) / (2.0 * knee), 0.0, 1.0);
  float contrib = max(luma - thresh, 0.0) + soft * soft * knee;
  vec3 bloom = c * (contrib / max(luma, 0.001));
  gl_FragColor = vec4(min(bloom, vec3(2.1)), 1.0);
}`;

export const BLUR_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 dir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv).rgb * 0.227027;
  c += (texture2D(tColor, vUv + dir * 1.384615).rgb + texture2D(tColor, vUv - dir * 1.384615).rgb) * 0.316216;
  c += (texture2D(tColor, vUv + dir * 3.230769).rgb + texture2D(tColor, vUv - dir * 3.230769).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`;

export const COMPOSE_FRAG = /* glsl */ `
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
uniform vec3 shaftColor;
uniform float shaftStrength;
uniform vec2 shaftDir;
uniform float indoorFlag;
uniform vec3 splitCool;
uniform vec3 splitWarm;
uniform vec2 atmoRange;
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

vec3 sampleSky(vec2 uv, float b) {
  float skyT = smoothstep(0.48, 1.0, uv.y);
  vec3 sky = mix(fogColor, skyTopColor, skyT);
  float isInd = step(0.5, indoorFlag) * step(indoorFlag, 1.5);
  float isStorm = step(1.5, indoorFlag) * step(indoorFlag, 2.5);
  float isAsh = step(2.5, indoorFlag) * step(indoorFlag, 3.5);
  float isAurora = step(3.5, indoorFlag);
  float horizGlow = exp(-max(0.0, uv.y - 0.54) * 4.6);
  sky += shaftColor * horizGlow * (0.22 - isInd * 0.16 - (isStorm + isAurora) * 0.08 + isAsh * 0.10);
  if (isAsh > 0.5 && uv.y > 0.08) {
    // Smoldering Ash-Wasteland overcast strata + distant railyard ember underglow
    float drift = uv.x * 2.1 - uv.y * 1.1 + time * 0.042;
    float ashBand = sin(drift * 3.2 + cos(uv.y * 5.0)) * 0.55 + cos(drift * 5.8 + uv.x * 3.0) * 0.45;
    float ashMask = step(0.28, ashBand * smoothstep(0.08, 0.44, uv.y) + b * 0.3);
    sky = mix(sky, mix(fogColor * 0.72, shaftColor * 0.78, 0.36), ashMask * 0.62);
    sky += vec3(0.42, 0.15, 0.06) * exp(-uv.y * 7.5) * 0.38;
  } else if (indoorFlag < 0.5 && uv.y > 0.16) {
    // 2-Layer Parallaxed Bayer-Dithered Pixel-Art Cloud Strata
    vec2 c1 = vec2(uv.x * 3.2 + time * 0.014, uv.y * 5.4);
    float w1 = sin(c1.x * 2.1 + sin(c1.y * 1.7)) * 0.52 + cos(c1.x * 4.3 - c1.y * 1.1) * 0.48;
    float m1 = smoothstep(0.42, 0.66, uv.y) * smoothstep(0.98, 0.76, uv.y);
    float hiC = step(0.48, w1 * m1 + b * 0.28);
    vec2 c2 = vec2(uv.x * 2.2 + time * 0.026 + 1.7, uv.y * 4.2);
    float w2 = sin(c2.x * 2.4 + cos(c2.y * 2.2) * 0.8) * 0.56 + cos(c2.x * 5.1 + c2.y * 1.4) * 0.44;
    float m2 = smoothstep(0.18, 0.36, uv.y) * smoothstep(0.72, 0.48, uv.y);
    float loC = step(0.44, w2 * m2 + b * 0.30);
    vec3 hiCol = mix(sky, fogColor * 1.18 + shaftColor * 0.24, 0.46);
    vec3 loCol = mix(mix(fogColor, splitCool * 0.52, 0.32), fogColor * 1.24 + shaftColor * 0.30, smoothstep(0.24, 0.56, uv.y));
    sky = mix(sky, hiCol, hiC * 0.62);
    sky = mix(sky, loCol, loC * 0.74);
    float fogL = dot(fogColor, vec3(0.3, 0.59, 0.11));
    if (fogL < 0.24 && uv.y > 0.35 && hiC < 0.5 && loC < 0.5) {
      vec2 sg = floor(gl_FragCoord.xy * 0.5 + camOff * 0.14);
      float sh = fract(sin(dot(sg, vec2(127.1, 311.7))) * 43758.5453);
      float star = step(0.994, sh) * (0.55 + 0.45 * sin(time * 2.4 + sh * 40.0));
      sky += vec3(0.88, 0.94, 1.0) * star * 0.42;
    }
  } else if ((isStorm + isAurora) > 0.5 && uv.y > 0.10) {
    // Wind-Sheared Storm / Blizzard Mist Strata + Polar Aurora strictly on Course 7 Blastgates (indoorFlag = 4)
    float shear = uv.x * 2.6 + uv.y * 1.4 + time * 0.075;
    float band = sin(shear * 3.1 + sin(uv.y * 7.5)) * 0.55 + cos(shear * 6.2 - uv.y * 4.0) * 0.45;
    float mist = step(0.34, band * smoothstep(0.10, 0.38, uv.y) + b * 0.34);
    sky = mix(sky, mix(fogColor * 1.15, splitCool * 0.68, 0.38), mist * 0.58);
    if (isAurora > 0.5 && uv.y > 0.40) {
      float aur = sin(uv.x * 4.6 + time * 0.35 + sin(uv.y * 6.0) * 0.8) * cos(uv.x * 2.4 - time * 0.2);
      float aMask = step(0.38, aur * smoothstep(0.40, 0.78, uv.y) + b * 0.24);
      sky += mix(vec3(0.18, 0.94, 0.70), vec3(0.36, 0.82, 1.0), uv.x) * aMask * 0.26;
    }
  } else if (isInd > 0.5 && uv.y > 0.12) {
    // Vaulted indoor cavern/gantry overhead ceiling truss ribs (keeps interior horizons enclosed)
    float rib = sin(uv.x * 18.0 + camOff.x * 0.03) * 0.5 + 0.5;
    float truss = step(0.76, rib * smoothstep(0.14, 0.65, uv.y) + b * 0.18);
    sky = mix(sky * (0.94 - uv.y * 0.14), mix(fogColor * 0.72, splitCool * 0.42, 0.55), truss * 0.42);
  }
  return sky;
}

void main() {
  float rawDepth = texture2D(tDepth, vUv).r;
  float rawOccD = hasOcc > 0.5 ? texture2D(tOccDepth, vUv).r : 1.0;
  float b = bayer4(gl_FragCoord.xy + pixOff);

  if (rawDepth >= 0.9998 && rawOccD >= 0.9998) {
    vec3 sky = sampleSky(vUv, b);
    vec3 skyLin = sky * sky;
    skyLin += (shaftColor * shaftColor) * clamp(shaftStrength, 0.0, 0.35) * 0.14 * smoothstep(0.15, 0.95, vUv.y);
    skyLin = skyLin / (1.0 + skyLin * 0.16);
    sky = sqrt(clamp(skyLin, 0.0, 1.38));
    float skyLum = dot(sky, vec3(0.299, 0.587, 0.114));
    vec3 skySplit = mix(splitCool, splitWarm, smoothstep(0.14, 0.82, skyLum));
    sky = mix(sky, sky * skySplit, 0.74);
    sky = mix(vec3(dot(sky, vec3(0.299, 0.587, 0.114))), sky, 0.90);
    sky = clamp((sky - 0.5) * 1.08 + 0.5, 0.0, 1.0);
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
  vec3 n = vec3(0.0, 0.0, 1.0);

  if (rawDepth >= 0.9998) {
    vec3 sky = sampleSky(vUv, b);
    col = sky * sky;
    d = depthRange;
  } else {
    vec4 c0 = texture2D(tColor, vUv);
    d = rawDepth * depthRange;
    n = readNormal(vUv);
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
            isum += step(0.36, distance(h0, cn.rgb / max(mn, 0.02)));
          }
        }
      }
      if (i < 2) lapx += dn; else lapy += dn;
    }

    float dEdge = smoothstep(0.23, 0.43, dsum);
    float nEdge = smoothstep(mix(0.24, 0.29, isChar), mix(0.68, 0.73, isChar), nsum) * (1.0 - max(dEdge, interEdge));
    float cEdge = isChar > 0.5
      ? max(smoothstep(0.11, 0.30, max(lapx, lapy)) * step(0.18, n.z), smoothstep(0.46, 0.84, csum))
      : 0.0;
    float worldContactAo = isChar < 0.5
      ? smoothstep(0.06, 0.28, max(lapx, lapy)) * (1.0 - dEdge) * 0.20
      : 0.0;

    col *= 1.0 - contactAo * 0.24 - worldContactAo;
    if (isChar > 0.5) {
      // Overlap shade: a limb crossing its own body drops a short dark band on whatever is behind it
      float lap = 0.0;
      for (int i = 0; i < 6; i++) {
        vec2 o = i == 0 ? vec2(0.0, 2.0) : i == 1 ? vec2(2.0, 1.0) : i == 2 ? vec2(-2.0, 1.0) : i == 3 ? vec2(0.0, 4.0) : i == 4 ? vec2(1.5, -1.5) : vec2(-1.5, -1.5);
        vec2 u = vUv + o * texel;
        float gap = d - readOrthoDepth(u);
        if (gap > 0.7 && abs(texture2D(tColor, u).a - c0.a) < 0.12) lap = max(lap, smoothstep(0.7, 1.9, gap) * (i == 3 ? 0.55 : i > 3 ? 0.7 : 1.0));
      }
      col *= mix(vec3(1.0), vec3(0.40, 0.38, 0.50), lap);
    }
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    vec3 oc = mix(col * outlineColor, outlineHue * outlineHue * (0.05 + lum * 0.48), 0.36);
    float outerInk = max(dEdge * outlineMix, interEdge * 0.92);
    col = mix(col, oc * (1.0 - interEdge * 0.18), outerInk);
    if (isChar > 0.5) {
      float nonOuter = 1.0 - max(dEdge, interEdge);
      vec3 sulcusShade = mix(col * vec3(0.58, 0.54, 0.64), oc, 0.30);
      col = mix(col, sulcusShade, cEdge * nonOuter * 0.56);
      float partSeam = min(1.0, isum) * nonOuter * (1.0 - cEdge * 0.5);
      col = mix(col, mix(col * outlineColor, oc, 0.42) * 1.15, partSeam * innerAmt * 0.72);
    }
    col += col * nEdge * creaseAmt * mix(1.0, 0.78, isChar);

    if (stickerAmt > 0.0 && isChar < 0.5) {
      float rim = 0.0;
      float dThr = d - 1.1;
      for (int i = 0; i < 4; i++) {
        if (dnArr[i] < dThr && texture2D(tColor, vUv + offs[i]).a < 0.75) {
          rim = 1.0;
          break;
        }
      }
      float bgLum = dot(col, vec3(0.299, 0.587, 0.114));
      float stickK = rim * stickerAmt * mix(1.22, 0.56, smoothstep(0.20, 0.72, bgLum));
      col = mix(col, mix(col, stickerColor, 0.58), stickK);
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
    vec3 ooc = mix(ocol * outlineColor, outlineHue * outlineHue * (0.05 + olum * 0.48), 0.36);
    ocol = mix(ocol, ooc, odEdge * outlineMix);
    ocol += ocol * onEdge * creaseAmt;
    col = mix(col, ocol, occAlpha);
    d = mix(d, od, occAlpha);
  }

  float charMix = isChar * (1.0 - occAlpha);

  // Per-arena world-anchored volumetric atmosphere shafts & outdoor cloud-shadow mottling (indoor uses vertical skylight/furnace shafts!)
  float isInd = step(0.5, indoorFlag) * step(indoorFlag, 1.5);
  float isStorm = step(1.5, indoorFlag) * step(indoorFlag, 2.5);
  float isAsh = step(2.5, indoorFlag) * step(indoorFlag, 3.5);
  float isAurora = step(3.5, indoorFlag);
  vec2 worldPlane = camOff + (vUv - 0.5) / max(texel * ppuV, vec2(0.0001));
  if (shaftStrength > 0.002) {
    float shaftCoord = isInd > 0.5
      ? worldPlane.x * 0.068 + time * 0.08
      : dot(worldPlane, shaftDir) + time * 0.11;
    float shaftBand = pow(0.5 + 0.5 * sin(shaftCoord), 4.0) * (0.55 + 0.45 * sin(shaftCoord * 2.3 - 0.8));
    float verticalFade = smoothstep(0.08, 0.88, vUv.y);
    col += (shaftColor * shaftColor) * shaftBand * verticalFade * mix(shaftStrength * 1.45, shaftStrength * 0.56, charMix);
    if (charMix < 0.5 && indoorFlag < 0.5 && shaftStrength >= 0.04) {
      float cloudWave = sin(worldPlane.x * 0.024 + time * 0.14) * cos(worldPlane.y * 0.022 - time * 0.09);
      float cloudShade = smoothstep(-0.25, 0.65, cloudWave);
      col *= mix(0.91, 1.03, cloudShade);
    }
  }
  float mistH = smoothstep(0.52, 0.98, vUv.y) * smoothstep(atmoRange.x * 0.65, atmoRange.y * 0.85, d);
  float mistW = mix(0.22, 0.05, charMix) * (1.0 + (isStorm + isAsh + isAurora) * 0.35);
  col = mix(col, fogColor * fogColor, mistH * mistW);
  if (isInd > 0.5 && fogColor.r > fogColor.g * 1.15 && charMix < 0.5) {
    float wRib = sin(worldPlane.x * 0.24 + sin(worldPlane.y * 0.16 - time * 2.2) * 1.1) * cos(worldPlane.y * 0.18 - time * 2.6);
    float shim = smoothstep(0.28, 0.86, wRib);
    col += vec3(0.45, 0.16, 0.04) * shim * smoothstep(0.65, 0.10, vUv.y) * 0.13;
  } else if (isInd > 0.5 && fogColor.g > fogColor.r * 1.15 && charMix < 0.5) {
    float wRib = sin(worldPlane.x * 0.22 + cos(worldPlane.y * 0.15 - time * 1.8) * 1.1) * cos(worldPlane.y * 0.17 - time * 2.1);
    float shim = smoothstep(0.28, 0.86, wRib);
    col += vec3(0.08, 0.42, 0.26) * shim * smoothstep(0.65, 0.10, vUv.y) * 0.13;
  }

  // Dark-arena Titan silhouette rim-lift & subtle horizon catchlight so fighters read crisply underground and in storm-fog
  float fogLuma = dot(fogColor, vec3(0.299, 0.587, 0.114));
  if (charMix > 0.5 && fogLuma < 0.34) {
    float cLum = dot(col, vec3(0.299, 0.587, 0.114));
    float fresLift = pow(1.0 - clamp(abs(n.z), 0.0, 1.0), 1.85);
    float darkW = clamp((0.34 - fogLuma) / 0.18, 0.0, 1.0);
    col += (splitCool * 0.042 + shaftColor * 0.032 + col * 0.24) * (0.28 + 0.92 * fresLift) * (1.0 - smoothstep(0.02, 0.44, cLum)) * darkW;
  }

  // Linear-space atmospheric depth fog + golden-hour horizon scatter tint (matches sRGB sky seamlessly after sqrt() gamma!)
  float atmoF = smoothstep(atmoRange.x, atmoRange.y, d) * mix(0.62, 0.12, charMix);
  float scatterH = exp(-max(0.0, 1.0 - vUv.y) * 3.8) * max(0.0, 0.26 - isInd * 0.20 - (isStorm + isAurora) * 0.10 + isAsh * 0.06);
  vec3 fogLin = mix(fogColor * fogColor, shaftColor * shaftColor, scatterH);
  col = mix(col, fogLin, atmoF);

  // Hue-preserving soft highlight roll-off before gamma so sunsets, snow & plasma never clip flat white
  col = col / (1.0 + col * 0.16);
  col = sqrt(clamp(col, 0.0, 1.38));
  // Per-arena painterly split-tone grade
  float lumaOut = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 splitTint = mix(splitCool, splitWarm, smoothstep(0.14, 0.82, lumaOut));
  col = mix(col, col * splitTint, mix(0.74, 0.52, charMix));
  col = clamp((col - 0.5) * 1.08 + 0.5, 0.0, 1.0);

  float bl = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(bl), col, mix(0.90, 1.0, charMix));

  col = floor(clamp(col, 0.0, 1.0) * levels + 0.5 + b * ditherAmt) / levels;
  gl_FragColor = vec4(col, charMix);
}`;

export const FINAL_FRAG = /* glsl */ `
uniform sampler2D tComp;
uniform sampler2D tBloom;
uniform vec2 screenTexels;
uniform vec2 compSize;
uniform vec2 frac;
uniform float pxScale;
uniform float bloomAmt;
uniform float vignette;
uniform vec3 vignetteColor;
uniform float flash;
uniform vec3 flashColor;
uniform vec4 shock;
uniform float aspect;
uniform float uTime;
uniform float overboilGlow;
uniform vec3 overboilColor;
varying vec2 vUv;

void main() {
  vec2 sp = vUv;
  float shockRing = 0.0;
  vec2 shockDir = vec2(0.0);
  if (shock.w > 0.0001) {
    vec2 dv = (vUv - shock.xy) * vec2(aspect, 1.0);
    float dd = length(dv);
    shockRing = 1.0 - smoothstep(0.0, 0.032, abs(dd - shock.z));
    shockDir = (dv / max(dd, 0.001)) * vec2(1.0 / aspect, 1.0);
    sp += shockDir * shockRing * shock.w;
  }

  vec2 uv = (sp * screenTexels + 1.0 + frac) / compSize;
  vec2 tp = uv * compSize;
  vec2 seam = floor(tp + 0.5);
  uv = (seam + clamp((tp - seam) * pxScale, -0.5, 0.5)) / compSize;

  vec4 c4 = texture2D(tComp, uv);
  vec3 col = c4.rgb;
  float isChar = c4.a;
  if (shockRing * shock.w > 0.0045) {
    vec2 ca = shockDir * (0.55 / compSize) * shockRing;
    col.r = texture2D(tComp, uv + ca).r;
    col.b = texture2D(tComp, uv - ca).b;
  }

  if (bloomAmt > 0.01) {
    vec2 bloomUv = clamp((sp * screenTexels + 1.0 + frac) / compSize, vec2(0.0), vec2(1.0));
    vec3 bl = texture2D(tBloom, bloomUv).rgb;
    col += min(sqrt(max(bl, vec3(0.0))) * bloomAmt * 0.84, vec3(0.72)) * (1.0 - isChar * 0.30 + isChar * clamp(overboilGlow, 0.0, 1.0) * 0.16);
  }

  vec2 v = vUv - 0.5;
  if (vignette > 0.0) {
    float vg = smoothstep(0.40, 0.98, length(v * vec2(1.0, 1.12)));
    col = mix(col, col * vignetteColor, vg * vignette);
    if (overboilGlow > 0.01) {
      float wave = 0.78 + 0.22 * sin(vUv.x * 16.0 - uTime * 7.5 + vUv.y * 10.0);
      col += overboilColor * vg * overboilGlow * wave * 0.46;
    }
  }
  if (flash > 0.0) {
    col = mix(col, flashColor, flash);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

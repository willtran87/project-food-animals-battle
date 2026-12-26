// @ts-check
/**
 * Orthographic Isometric 3D-to-Pixel-Art Renderer (`src/core/pixel.js`).
 * Texel-snapped ortho camera, 5-tap Bayer dithered shadows, MRT normal/depth outlines & bloom.
 */
import * as THREE from 'three';
import './three-patches.js';
import { FX_TIME, SHADE } from '../gfx/build.js';
import { TUNE } from './tune.js';
import { BLUR_FRAG, BRIGHT_FRAG, COMPOSE_FRAG, FINAL_FRAG, QUAD_VERT } from './pixel-shaders.js';
import { runWarmUpAsync, runWarmUpSync } from './shader-warmup.js';

const N_DECL = `\nlayout(location = 1) out highp vec4 kbNormalOut;\n`;
const N_SKIP = `#ifdef OPAQUE\n kbNormalOut = vec4(0.5, 0.5, 1.0, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_LIT = `#ifdef OPAQUE\n kbNormalOut = vec4(normalize(normal) * 0.5 + 0.5, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_VARY = `#ifdef OPAQUE\n kbNormalOut = vec4(normalize(vKbN) * 0.5 + 0.5, 1.0);\n#else\n kbNormalOut = vec4(1.0, 1.0, 1.0, 0.0);\n#endif\n`;
const N_VERT = `\n#ifdef USE_INSTANCING\nvKbN = normalize(normalMatrix * mat3(instanceMatrix) * normal);\n#else\nvKbN = normalize(normalMatrix * normal);\n#endif\n`;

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

const _projTmp = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _sunBaseOffset = new THREE.Vector3(78, 138, 60);
/** @type {Record<string, number>} */
const ARENA_SHAFTS = {
  eden_domes: 0.105,
  harbor_pier: 0.095,
  downtown_bayfront: 0.088,
  atoll_proving_ground: 0.082,
  capital_processing_citadel: 0.075,
  subterranean_hatchery: 0.072,
  lantern_market: 0.068,
  wasteland_ark_railyard: 0.062,
  green_ark_blastgates: 0.058,
  coastal_agro_port: 0.055,
  dmz_strait_bridge: 0.052,
};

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
    r.debug.checkShaderErrors = Boolean(/** @type {any} */ (import.meta).env?.DEV);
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
      tOccColor: { value: this.rtOcc.textures[0] },
      tDepth: { value: this.rtColor.depthTexture },
      tOccDepth: { value: this.rtOcc.depthTexture },
      hasOcc: { value: 0 },
      texel: { value: new THREE.Vector2() },
      thresh: { value: 1.06 },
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
      shaftColor: { value: new THREE.Color(1.0, 0.78, 0.48) },
      shaftStrength: { value: 0.085 },
      shaftDir: { value: new THREE.Vector2(0.052, -0.036) },
      indoorFlag: { value: 0 },
      splitCool: { value: new THREE.Color(0.90, 0.88, 1.07) },
      splitWarm: { value: new THREE.Color(1.08, 1.02, 0.92) },
      atmoRange: { value: new THREE.Vector2(185, 335) },
    });

    this.finalMat = mkShader(FINAL_FRAG, {
      tComp: { value: this.rtComp.texture },
      tBloom: { value: this.rtB1.texture },
      screenTexels: { value: new THREE.Vector2() },
      compSize: { value: new THREE.Vector2() },
      frac: { value: this.frac },
      pxScale: { value: 1 },
      bloomAmt: { value: 0.72 },
      vignette: { value: 0.30 },
      vignetteColor: { value: new THREE.Color(0.05, 0.06, 0.11) },
      flash: { value: 0 },
      flashColor: { value: new THREE.Color(1, 0.96, 0.86) },
      shock: { value: new THREE.Vector4(0.5, 0.5, 0, 0) },
      aspect: { value: 1.78 },
      uTime: { value: 0 },
      overboilGlow: { value: 0 },
      overboilColor: { value: new THREE.Color(1.0, 0.72, 0.22) },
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
    this.shockDur = 0.24;
    this.shockOrigin = new THREE.Vector3();
    this.shockStrength = 0;

    // Warm Golden-Dusk directional sun + Indigo-Twilight sky hemisphere
    this.sun = new THREE.DirectionalLight(0xffe4be, 2.42);
    this.sun.position.set(78, 138, 60);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 310;
    const sc = 68;
    this.sun.shadow.camera.left = -sc;
    this.sun.shadow.camera.right = sc;
    this.sun.shadow.camera.top = sc;
    this.sun.shadow.camera.bottom = -sc;
    this.sun.shadow.bias = -0.0011;
    this.sun.shadow.radius = 16;
    this.sun.shadow.camera.layers.enable(1);
    this._sunOffset = new THREE.Vector3(78, 138, 60);
    this._shadowLookX = 0;
    this._shadowLookZ = 0;

    this.hemi = new THREE.HemisphereLight(0x88ace8, 0x3e2d3f, 1.05);
    this.clashLight = new THREE.PointLight(0xffaa44, 0, 108, 1.35);
    this.beamLight = new THREE.PointLight(0xffaa44, 0, 96, 1.35);
    this.heroLight = new THREE.PointLight(0x4cf2ff, 1.65, 132, 1.3);
    this.heroLight.position.set(0, 14, 0);
    this._heroLightBase = 1.65;
    this._heroLightFlicker = false;
    this._overboilTarget = 0;
    /** @type {(() => void) | null} */
    this._activeWarmAbort = null;
    this.lastWarmStats = null;

    this.resize();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  dispose() {
    if (typeof window !== 'undefined' && this._onResize) window.removeEventListener('resize', this._onResize);
    for (const rt of [this.rtColor, this.rtOcc, this.rtComp, this.rtB1, this.rtB2]) rt?.dispose();
    for (const m of [this.brightMat, this.blurMat, this.composeMat, this.finalMat]) m?.dispose();
    this.fsQuad?.geometry?.dispose();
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
    scene.add(this.heroLight);
  }

  /**
   * Tune the persistent 0-draw-call biome Hero Centerpiece PointLight for all 11 arenas!
   * @param {string} arenaId
   */
  setArenaHeroLight(arenaId) {
    /** @type {Record<string, [number, number, number, number, number]>} */
    const CFG = {
      downtown_bayfront: [0, 14, 0, 0x4cf2ff, 1.85],
      harbor_pier: [18, 12, 16, 0xffaa48, 1.55],
      eden_domes: [0, 15, 0, 0x5eff9e, 1.85],
      lantern_market: [0, 14, 0, 0xff9e2c, 2.15],
      atoll_proving_ground: [0, 12, 0, 0x64f0ff, 1.45],
      coastal_agro_port: [0, 10, 18, 0x64eeff, 1.65],
      subterranean_hatchery: [0, 10, 0, 0x46ff96, 2.25],
      dmz_strait_bridge: [0, 14, 0, 0xff9848, 1.75],
      capital_processing_citadel: [0, 10, 0, 0xff6e2c, 2.35],
      wasteland_ark_railyard: [0, 12, -26, 0x6cffb4, 1.95],
      green_ark_blastgates: [0, 14, -24, 0x88e6ff, 1.95],
    };
    const [x, y, z, hex, intensity] = CFG[arenaId] || CFG.downtown_bayfront;
    this.heroLight.position.set(x, y, z);
    this.heroLight.color.setHex(hex);
    this._heroLightBase = intensity;
    this.heroLight.intensity = intensity;
    this._heroLightFlicker =
      arenaId === 'lantern_market' ||
      arenaId === 'capital_processing_citadel' ||
      arenaId === 'wasteland_ark_railyard';
    this._arenaId = arenaId;
    const isIndoor = arenaId === 'subterranean_hatchery' || arenaId === 'capital_processing_citadel';
    const isAurora = arenaId === 'green_ark_blastgates';
    const isStorm = arenaId === 'coastal_agro_port' || arenaId === 'dmz_strait_bridge';
    const isAsh = arenaId === 'wasteland_ark_railyard';
    this.composeMat.uniforms.indoorFlag.value = isIndoor ? 1 : isAurora ? 4 : isStorm ? 2 : isAsh ? 3 : 0;
    if (ARENA_SHAFTS[arenaId] !== undefined) this.composeMat.uniforms.shaftStrength.value = ARENA_SHAFTS[arenaId];
    SHADE.wet.value =
      arenaId === 'coastal_agro_port' || arenaId === 'dmz_strait_bridge'
        ? 1.0
        : arenaId === 'subterranean_hatchery'
          ? 0.42
          : arenaId === 'harbor_pier' || arenaId === 'lantern_market'
            ? 0.35
            : arenaId === 'eden_domes'
              ? 0.26
              : arenaId === 'downtown_bayfront'
                ? 0.24
                : 0.0;
    /** @type {Record<string, [number, number, number]>} */
    const INKS = {
      downtown_bayfront: [0.36, 0.20, 0.34],
      harbor_pier: [0.22, 0.26, 0.40],
      eden_domes: [0.16, 0.34, 0.24],
      lantern_market: [0.36, 0.20, 0.16],
      atoll_proving_ground: [0.28, 0.26, 0.22],
      coastal_agro_port: [0.18, 0.26, 0.38],
      subterranean_hatchery: [0.14, 0.34, 0.26],
      dmz_strait_bridge: [0.22, 0.24, 0.36],
      capital_processing_citadel: [0.38, 0.18, 0.14],
      wasteland_ark_railyard: [0.28, 0.24, 0.26],
      green_ark_blastgates: [0.18, 0.28, 0.44],
    };
    const ink = INKS[arenaId] || INKS.downtown_bayfront;
    this.composeMat.uniforms.outlineHue.value.setRGB(ink[0], ink[1], ink[2]);
  }

  /** @param {number} amt @param {number} [hex=0xffb838] */
  setOverboilAura(amt, hex = 0xffb838) {
    this._overboilTarget = amt;
    this.finalMat.uniforms.overboilColor.value.setHex(hex);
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
   * @param {string} [arenaId]
   */
  applyArenaLighting(theme, arenaId = '') {
    if (arenaId) this._arenaId = arenaId;
    this.sun.color.setHex(theme.sunColor);
    this.sun.intensity = theme.sunIntensity;
    this._sunOffset.set(theme.sunPos[0], theme.sunPos[1], theme.sunPos[2]);
    this.sun.position.set(
      this._shadowLookX + theme.sunPos[0],
      theme.sunPos[1],
      this._shadowLookZ + theme.sunPos[2]
    );
    this.hemi.color.setHex(theme.hemiSky);
    this.hemi.groundColor.setHex(theme.hemiGround);
    this.hemi.intensity = theme.hemiIntensity;
    const cu = this.composeMat.uniforms;
    cu.fogColor.value.setRGB(theme.fogRgb[0], theme.fogRgb[1], theme.fogRgb[2]);
    cu.skyTopColor.value.setRGB(theme.skyTopRgb[0], theme.skyTopRgb[1], theme.skyTopRgb[2]);
    cu.stickerColor.value.setRGB(theme.stickerRgb[0], theme.stickerRgb[1], theme.stickerRgb[2]);
    SHADE.cool.value.setRGB(theme.coolRgb[0], theme.coolRgb[1], theme.coolRgb[2]);
    SHADE.warm.value.setRGB(theme.warmRgb[0], theme.warmRgb[1], theme.warmRgb[2]);

    // Auto-derive arena-specific volumetric shaft color, strength, and split-tone grade (zero late shader compiles!)
    const sunCol = this.sun.color;
    const fogLuma = theme.fogRgb[0] * 0.3 + theme.fogRgb[1] * 0.59 + theme.fogRgb[2] * 0.11;
    const darkT = Math.max(0, Math.min(1, (0.30 - fogLuma) / 0.18));
    SHADE.dark.value = darkT;
    SHADE.sunDir.value.set(theme.sunPos[0], theme.sunPos[1], theme.sunPos[2]).normalize();
    cu.shaftColor.value.setRGB(
      Math.min(1, Math.sqrt(Math.max(0, sunCol.r)) * 0.72 + theme.fogRgb[0] * 0.55),
      Math.min(1, Math.sqrt(Math.max(0, sunCol.g)) * 0.72 + theme.fogRgb[1] * 0.55),
      Math.min(1, Math.sqrt(Math.max(0, sunCol.b)) * 0.72 + theme.fogRgb[2] * 0.55)
    );
    cu.shaftStrength.value = (this._arenaId && ARENA_SHAFTS[this._arenaId]) || (darkT > 0.5 ? 0.052 : 0.082);
    cu.splitCool.value.setRGB(
      0.80 + theme.coolRgb[0] * 0.22,
      0.80 + theme.coolRgb[1] * 0.22,
      0.80 + theme.coolRgb[2] * 0.22
    );
    cu.splitWarm.value.setRGB(
      0.84 + theme.warmRgb[0] * 0.22,
      0.84 + theme.warmRgb[1] * 0.22,
      0.84 + theme.warmRgb[2] * 0.22
    );
    cu.atmoRange.value.set(192 - 14 * darkT, 348 - 28 * darkT);
    this.brightMat.uniforms.thresh.value = 1.14 - 0.18 * darkT;
    this.finalMat.uniforms.vignette.value = 0.21 + 0.15 * darkT;
    this.finalMat.uniforms.vignetteColor.value.setRGB(
      theme.skyTopRgb[0] * 0.42,
      theme.skyTopRgb[1] * 0.42,
      theme.skyTopRgb[2] * 0.42
    );
  }

  /**
   * Texel-snapped camera-tracking shadow frustum (~2x sharper cast shadows with zero shimmer).
   * @param {number} lookX @param {number} lookZ
   */
  updateShadowFocus(lookX, lookZ) {
    const texelStep = (68 * 2) / 1024;
    const ox = this._sunOffset.x;
    const oy = this._sunOffset.y;
    const oz = this._sunOffset.z;
    const hLen = Math.hypot(ox, oz) || 1;
    const fLen = Math.hypot(ox, oy, oz) || 1;
    const hx = ox / hLen;
    const hz = oz / hLen;
    const rx = hz;
    const rz = -hx;
    const sinE = Math.max(0.15, Math.abs(oy) / fLen);
    const uCoord = lookX * rx + lookZ * rz;
    const vCoord = (lookX * hx + lookZ * hz) * sinE;
    const su = Math.round(uCoord / texelStep) * texelStep;
    const sv = Math.round(vCoord / texelStep) * texelStep;
    const hCoord = sv / sinE;
    const sx = su * rx + hCoord * hx;
    const sz = su * rz + hCoord * hz;
    this._shadowLookX = sx;
    this._shadowLookZ = sz;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.target.updateMatrixWorld();
    this.sun.position.set(sx + ox, oy, sz + oz);
  }

  /**
   * Pulse one of the 2 pre-warmed dynamic world PointLights for explosions, Tesla arcs, volatile blasts, or Overboil!
   * @param {number} x @param {number} y @param {number} z @param {number} hex @param {number} [power=1.0]
   */
  pulseWorldLight(x, y, z, hex, power = 1.0) {
    const light = this.clashLight.intensity <= this.beamLight.intensity ? this.clashLight : this.beamLight;
    if (4.4 * power < light.intensity * 0.85) return;
    light.position.set(x, Math.max(3.5, y), z);
    light.color.setHex(hex);
    light.intensity = Math.max(light.intensity, 4.4 * power);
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
    const so = this._sunOffset;
    const sr = so.dot(this.right);
    const su = so.dot(this.up);
    const s2 = Math.hypot(sr, su) || 1;
    this.composeMat.uniforms.shaftDir.value.set((su / s2) * 0.068, (-sr / s2) * 0.068);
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
   * Full-height (`0..36u`) 3D Silhouette Ray-Pick across Rival Titans (6 vertical spheres) and Enemy Minions (3 spheres)
   * so hovering ANY part of an upright Kaiju's legs, chest, shoulders, head, or dorsal crown aims straight at them!
   * @param {number} ndcX
   * @param {number} ndcY
   * @param {any[]} rivals
   * @param {THREE.Vector3} out
   * @param {any[]} [minions]
   * @returns {{ ok: boolean, hitRival: any | null, hitMinion?: any | null }}
   */
  screenToRivalOrGround(ndcX, ndcY, rivals, out, minions) {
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
    /** @type {any} */
    let bestRival = null;
    let bestPerp2 = Infinity;
    if (Array.isArray(rivals)) {
      for (const rv of rivals) {
        if (!rv || !rv.isAlive) continue;
        const pickR = (rv.spec?.radius || 5.0) * 1.68;
        const r2 = pickR * pickR;
        const baseY = rv.y || 0;
        for (const cy of [baseY + 4.5, baseY + 10.0, baseY + 15.5, baseY + 21.0, baseY + 26.5, baseY + 32.5]) {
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
      return { ok: true, hitRival: bestRival, hitMinion: null };
    }
    if (Array.isArray(minions)) {
      /** @type {any} */
      let bestMinion = null;
      let bestMinPerp2 = Infinity;
      for (const m of minions) {
        if (!m || !m.isAlive) continue;
        const pickR = (m.spec?.radius || 2.5) * 1.55;
        const r2 = pickR * pickR;
        const baseY = m.y || 0;
        for (const cy of [baseY + 3.2, baseY + 8.0, baseY + 12.8]) {
          const ox = m.x - _rayOrigin.x;
          const oy = cy - _rayOrigin.y;
          const oz = m.z - _rayOrigin.z;
          const proj = ox * fx + oy * fy + oz * fz;
          if (proj < 0) continue;
          const perp2 = ox * ox + oy * oy + oz * oz - proj * proj;
          if (perp2 <= r2 && perp2 < bestMinPerp2) {
            bestMinPerp2 = perp2;
            bestMinion = m;
          }
        }
      }
      if (bestMinion) {
        out.set(bestMinion.x, 0, bestMinion.z);
        return { ok: true, hitRival: null, hitMinion: bestMinion };
      }
    }
    const ok = this.screenToGround(ndcX, ndcY, out, 0);
    return { ok, hitRival: null, hitMinion: null };
  }

  /**
   * @param {THREE.Scene} scene
   * @param {() => void} showHidden
   * @param {() => void} restoreHidden
   * @param {Array<THREE.Texture | null | undefined>} [extraTextures]
   */
  warmUp(scene, showHidden, restoreHidden, extraTextures = []) {
    runWarmUpSync(this, scene, showHidden, restoreHidden, extraTextures);
  }

  /**
   * @param {THREE.Scene} scene
   * @param {() => void} showHidden
   * @param {() => void} restoreHidden
   * @param {{ extraTextures?: Array<THREE.Texture | null | undefined>, onProgress?: (ratio: number) => void, batchBudgetMs?: number }} [opts]
   */
  warmUpAsync(scene, showHidden, restoreHidden, opts = {}) {
    return runWarmUpAsync(this, scene, showHidden, restoreHidden, opts);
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
    if (amt >= this.flash) this.flashColor.setHex(hex);
    this.flash = Math.max(this.flash, amt);
  }

  /** @param {THREE.Vector3} worldPos @param {number} [strength=0.028] */
  triggerShockwave(worldPos, strength = 0.028) {
    if (this.shockT > 0 && this.shockT < 0.06 && strength < this.shockStrength) return;
    this.shockOrigin.copy(worldPos);
    this.shockT = 0.001;
    this.shockDur = 0.24;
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

    // Every-frame shadow update eliminates 30Hz lag during rapid dashes, leaps & knockbacks
    this.renderer.shadowMap.needsUpdate = true;

    this.flash = Math.max(0, this.flash - dt * 3.8);
    if (this.heroLight) {
      const flk = this._heroLightFlicker
        ? 0.88 + 0.09 * Math.sin(FX_TIME.value * 5.7) + 0.06 * Math.sin(FX_TIME.value * 13.3)
        : 0.92 + 0.08 * Math.sin(FX_TIME.value * 3.1);
      this.heroLight.intensity = this._heroLightBase * flk;
    }
    this.finalMat.uniforms.uTime.value = FX_TIME.value;
    const curOb = this.finalMat.uniforms.overboilGlow.value;
    this.finalMat.uniforms.overboilGlow.value = curOb + (this._overboilTarget - curOb) * Math.min(1, dt * 6);
    const lightDecay = Math.exp(-dt * 7.8);
    if (this.beamLight.intensity > 0) {
      this.beamLight.intensity *= lightDecay;
      if (this.beamLight.intensity < 0.03) this.beamLight.intensity = 0;
    }
    if (this.clashLight.intensity > 0) {
      this.clashLight.intensity *= lightDecay;
      if (this.clashLight.intensity < 0.03) this.clashLight.intensity = 0;
    }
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
        const fade = 1 - prog;
        this.finalMat.uniforms.shock.value.set(ux, uy, prog * 0.30, this.shockStrength * 0.20 * fade * fade);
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
      const rw = this.rtColor.width;
      const rh = this.rtColor.height;
      if (this.rtOcc.width !== rw || this.rtOcc.height !== rh) this.rtOcc.setSize(rw, rh);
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
      this.brightMat.uniforms.hasOcc.value = hasOcc ? 1 : 0;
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

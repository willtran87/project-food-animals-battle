// @ts-check
/**
 * 1-Draw-Call Instanced 3D Biome Weather & Atmospheric Particulates (`src/gfx/weather.js`).
 * Wraps 160 lightweight quads in a camera-local torus volume (`0` extra shaders, `1` draw call, `<0.2 ms`)
 * so every skirmish & campaign battleground breathes with distinct environmental weather:
 *  - Storm rain (`dmz_strait_bridge`, `coastal_agro_port`)
 *  - Blizzard snow (`green_ark_blastgates`)
 *  - Ash & drifting furnace embers (`wasteland_ark_railyard`, `capital_processing_citadel`)
 *  - Bioluminescent spores (`subterranean_hatchery`, `eden_domes`)
 *  - Floating lantern sparks (`lantern_market`)
 *  - Golden dusk dust motes (`downtown_bayfront`, `harbor_pier`, `atoll_proving_ground`)
 */
import * as THREE from 'three';

const COUNT = 260;
const HALF_SPAN = 56;
const MAX_H = 38;

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Boot-time 32x64 2-row nearest-filtered pixel-art biome alpha mask (row 0: primary particle, row 1: ambient variant). @param {'dust'|'rain'|'snow'|'lanterns'|'spores'|'ash'} mode */
function makeBiomeAlphaTex(mode) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 32;
  cv.height = 64;
  const ctx = cv.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 32, 64);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const dx = Math.abs(x - 15.5);
        const dy = Math.abs(y - 15.5);
        let a = 0;
        if (mode === 'rain') {
          if (dx < 2.6 && dy < 14) a = dy < 11 ? 255 : 168;
        } else if (mode === 'snow') {
          const onCross = dx < 2.1 || dy < 2.1;
          const onDiag = Math.abs(dx - dy) < 1.8 && dx < 10;
          if ((onCross && Math.max(dx, dy) < 13.5) || onDiag) a = 240;
          else if (dx + dy < 6.5) a = 255;
        } else if (mode === 'lanterns') {
          if (dx < (y < 23 ? 8.2 - dy * 0.22 : 5.0) && y >= 5 && y <= 27) a = y > 22 ? 255 : 210;
        } else if (mode === 'spores') {
          const r = Math.hypot(x - 15.5, y - 15.5);
          if (r < 12.0) a = r < 5.2 ? 255 : 145;
        } else if (mode === 'ash') {
          if (dx * 1.15 + dy * 0.82 < 12.0 && ((x + y * 3) % 5 !== 0)) a = dx + dy < 6 ? 255 : 175;
        } else {
          const d = dx + dy;
          if (d < 13.5) a = d < 7.5 ? 255 : d < 10.5 ? 185 : 95;
        }
        if (a > 0) {
          ctx.fillStyle = `rgb(${a},${a},${a})`;
          ctx.fillRect(x, y, 1, 1);
        }

        // Row 1 (y + 32): secondary ambient sprite (ground ripple ring, coastal gull V-wing, petal, ash wisp)
        let a2 = 0;
        if (mode === 'rain') {
          const rd = Math.abs(Math.hypot(x - 15.5, y - 15.5) - 10.5);
          if (rd < 1.6) a2 = rd < 0.8 ? 255 : 155;
        } else if (mode === 'dust') {
          const wy = 18 - Math.sqrt(dx) * 2.9;
          if (dx >= 0.5 && dx <= 13.5 && Math.abs(y - wy) < 1.65) a2 = 255;
        } else if (mode === 'spores') {
          const px = (x - 15.5) * 0.78 - (y - 15.5) * 0.62;
          const py = (x - 15.5) * 0.62 + (y - 15.5) * 0.78;
          const pr = Math.hypot(px * 0.72, py * 1.48);
          if (pr < 9.5) a2 = pr < 6.0 ? 255 : 180;
        } else if (mode === 'ash' || mode === 'lanterns') {
          const wr = Math.hypot((x - 15.5) * 1.35 + Math.sin(y * 0.35) * 2.2, (y - 15.5) * 0.75);
          if (wr < 8.5) a2 = wr < 4.0 ? 235 : 130;
        } else {
          if (a > 0) a2 = a;
        }
        if (a2 > 0) {
          ctx.fillStyle = `rgb(${a2},${a2},${a2})`;
          ctx.fillRect(x, y + 32, 1, 1);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * @typedef {{
 *   mode: 'dust' | 'rain' | 'snow' | 'ash' | 'spores' | 'lanterns',
 *   colors: number[],
 *   vx: number, vy: number, vz: number,
 *   sx: number, sy: number, sway: number
 * }} WeatherPreset
 */

/** @type {Record<string, WeatherPreset>} */
const PRESETS = {
  downtown_bayfront: { mode: 'dust', colors: [0xffd896, 0x98c4ff, 0xffe4b8], vx: 2.2, vy: -1.1, vz: 1.4, sx: 0.28, sy: 0.28, sway: 1.4 },
  harbor_pier: { mode: 'dust', colors: [0xffcc88, 0xb8ecff, 0xffe0aa], vx: 4.5, vy: -1.6, vz: 2.0, sx: 0.32, sy: 0.28, sway: 1.8 },
  eden_domes: { mode: 'spores', colors: [0x82ffc4, 0xff96d0, 0xd8ff96, 0x5ce8b0], vx: 1.4, vy: 1.8, vz: -1.1, sx: 0.36, sy: 0.36, sway: 2.2 },
  lantern_market: { mode: 'lanterns', colors: [0xffbe3b, 0xff6b38, 0xffe896], vx: 0.9, vy: 2.4, vz: 0.8, sx: 0.36, sy: 0.44, sway: 1.9 },
  atoll_proving_ground: { mode: 'dust', colors: [0xf8e2b8, 0xffe09a, 0xd8c298], vx: 3.8, vy: -0.9, vz: 1.6, sx: 0.32, sy: 0.28, sway: 1.5 },
  coastal_agro_port: { mode: 'rain', colors: [0xa8d4f0, 0x82b8de, 0xd4efff], vx: -5.5, vy: -32.0, vz: 3.5, sx: 0.24, sy: 2.8, sway: 0.2 },
  subterranean_hatchery: { mode: 'spores', colors: [0x4cff9a, 0x9effc8, 0x38d88a], vx: 0.8, vy: 2.1, vz: -0.6, sx: 0.38, sy: 0.38, sway: 2.5 },
  dmz_strait_bridge: { mode: 'rain', colors: [0x9ec8e8, 0x7cb0d8, 0xc8e8ff], vx: -7.5, vy: -38.0, vz: 4.5, sx: 0.24, sy: 3.0, sway: 0.25 },
  capital_processing_citadel: { mode: 'ash', colors: [0xff7228, 0xffbe4a, 0x625c66], vx: 2.2, vy: 3.6, vz: -1.8, sx: 0.38, sy: 0.38, sway: 2.6 },
  wasteland_ark_railyard: { mode: 'ash', colors: [0x88848c, 0x5c5862, 0xff8232], vx: 5.2, vy: -4.2, vz: 2.4, sx: 0.38, sy: 0.34, sway: 2.4 },
  green_ark_blastgates: { mode: 'snow', colors: [0xeaf8ff, 0xb8e4ff, 0xffffff], vx: -4.4, vy: -7.2, vz: 2.8, sx: 0.38, sy: 0.38, sway: 2.8 },
};

export class BiomeWeather {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.rowAttr = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1);
    geo.setAttribute('aRow', this.rowAttr);
    /** @type {Record<'dust'|'rain'|'snow'|'lanterns'|'spores'|'ash', THREE.Texture | null>} */
    this._alphaCache = {
      dust: makeBiomeAlphaTex('dust'),
      rain: makeBiomeAlphaTex('rain'),
      snow: makeBiomeAlphaTex('snow'),
      lanterns: makeBiomeAlphaTex('lanterns'),
      spores: makeBiomeAlphaTex('spores'),
      ash: makeBiomeAlphaTex('ash'),
    };
    this.alphaTex = this._alphaCache.dust;
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      alphaMap: this.alphaTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.mat.customProgramCacheKey = () => 'kb-weather-2row-v1';
    this.mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aRow;\nvarying float vWeatherRow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeatherRow = aRow;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vWeatherRow;')
        .replace(
          '#include <alphamap_fragment>',
          `#ifdef USE_ALPHAMAP
  vec2 wAlphaUv = vec2(vAlphaMapUv.x, vAlphaMapUv.y * 0.5 + (vWeatherRow > 0.5 ? 0.0 : 0.5));
  diffuseColor.a *= texture2D(alphaMap, wAlphaUv).g;
#endif`
        );
    };
    this.inst = new THREE.InstancedMesh(geo, this.mat, COUNT);
    this.inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.inst.frustumCulled = false;
    this.inst.matrixAutoUpdate = false;

    /** @type {Array<{x:number, y:number, z:number, ph:number, spd:number, sub:number}>} */
    this.drops = [];
    for (let i = 0; i < COUNT; i++) {
      this.drops.push({
        x: (Math.random() - 0.5) * HALF_SPAN * 2,
        y: Math.random() * MAX_H,
        z: (Math.random() - 0.5) * HALF_SPAN * 2,
        ph: Math.random() * Math.PI * 2,
        spd: 0.78 + Math.random() * 0.45,
        sub: 0,
      });
      this.inst.setMatrixAt(i, _m.makeScale(0, 0, 0));
      this.inst.setColorAt(i, _c.setHex(0xffffff));
    }
    this.inst.instanceMatrix.needsUpdate = true;
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
    scene.add(this.inst);

    /** @type {WeatherPreset} */
    this.preset = PRESETS.downtown_bayfront;
    this.arenaId = 'downtown_bayfront';
    this.time = 0;
    this.lightningCd = 7.5;
    this.lightningPulse = 0;
    this.windX = 0;
    this.windZ = 0;
    this.gustVx = 0;
    this.gustVz = 0;
    this._flashVis = 0;
    this._baseOpacity = 0.54;
    this.setArena('downtown_bayfront');
  }

  /** Return all 6 cached biome weather alpha textures for boot GPU pre-upload (`initTexture`). */
  getAllAlphaTextures() {
    return Object.values(this._alphaCache).filter((t) => Boolean(t));
  }

  /** @param {string} arenaId */
  setArena(arenaId) {
    this.arenaId = arenaId;
    this.preset = PRESETS[arenaId] || PRESETS.downtown_bayfront;
    const modeTex = this._alphaCache[this.preset.mode];
    if (modeTex && this.mat.alphaMap !== modeTex) {
      this.mat.alphaMap = modeTex;
    }
    this._baseOpacity = this.preset.mode === 'rain' ? 0.58 : this.preset.mode === 'dust' ? 0.54 : 0.84;
    this.mat.opacity = this._baseOpacity;
    this.windX = 0;
    this.windZ = 0;
    this.gustVx = 0;
    this.gustVz = 0;
    this._flashVis = 0;
    this.lightningCd = 6.5 + Math.random() * 5.0;
    this.lightningPulse = 0;
    const cols = this.preset.colors;
    const m = this.preset.mode;
    const isCoastal = arenaId === 'harbor_pier' || arenaId === 'atoll_proving_ground';
    const isThermal = arenaId === 'capital_processing_citadel' || arenaId === 'wasteland_ark_railyard';
    const isDrip = arenaId === 'subterranean_hatchery';
    for (let i = 0; i < COUNT; i++) {
      const hex = cols[i % cols.length];
      _c.setHex(hex);
      // Subtypes (`sub=1`: ember, `sub=2`: petal, `sub=3`: coastal gull, `sub=4`: thermal plume, `sub=5`: ceiling drip)
      const isBrightEmber = m === 'ash' && ((hex >> 16) & 255) > 200;
      const isPetal = arenaId === 'eden_domes' && hex === 0xff96d0;
      if (i < 12 && isCoastal) {
        this.drops[i].sub = 3;
        this.drops[i].y = 22 + (i % 4) * 3.0;
        _c.setHex(0xf4f8ff);
        this.rowAttr.array[i] = 1;
      } else if (i < 12 && isThermal) {
        this.drops[i].sub = 4;
        _c.setHex(0xffe0a6).multiplyScalar(1.3);
        this.rowAttr.array[i] = 1;
      } else if (i < 12 && isDrip) {
        this.drops[i].sub = 5;
        _c.setHex(0x9effd6).multiplyScalar(1.35);
        this.rowAttr.array[i] = 0;
      } else {
        this.drops[i].sub = isBrightEmber ? 1 : isPetal ? 2 : 0;
        const isRainSplash = m === 'rain' && i >= COUNT - 28;
        this.rowAttr.array[i] = isRainSplash || isPetal || (m === 'ash' && i % 3 === 0) ? 1 : 0;
        if (m === 'lanterns') _c.multiplyScalar(2.2);
        else if (m === 'spores' && !isPetal) _c.multiplyScalar(1.65);
        else if (isBrightEmber) _c.multiplyScalar(1.85);
        else if (isRainSplash) _c.setHex(0xd4f4ff).multiplyScalar(1.25);
      }
      this.inst.setColorAt(i, _c);
    }
    this.rowAttr.needsUpdate = true;
    if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  /** Momentarily whip weather particles during explosions, breaths & collapses. @param {number} dx @param {number} dz @param {number} [strength=12] */
  pulseGust(dx, dz, strength = 12) {
    const len = Math.hypot(dx, dz) || 1;
    this.gustVx = (dx / len) * strength;
    this.gustVz = (dz / len) * strength;
  }

  /**
   * @param {number} dt
   * @param {number} camLookX
   * @param {number} camLookZ
   * @param {number} [camYaw=0.785]
   */
  update(dt, camLookX, camLookZ, camYaw = 0.785) {
    this.time += dt;
    const pr = this.preset;
    const t = this.time;
    const isRain = pr.mode === 'rain';
    const pitchX = isRain ? 0 : -0.48;
    const gustDecay = Math.exp(-dt * 2.4);
    this.gustVx *= gustDecay;
    this.gustVz *= gustDecay;

    this.lightningPulse = 0;
    if (isRain || this.arenaId === 'capital_processing_citadel') {
      this.lightningCd -= dt;
      if (this.lightningCd <= 0) {
        this.lightningCd = this.arenaId === 'capital_processing_citadel' ? 4.5 + Math.random() * 4.5 : 8.5 + Math.random() * 8.0;
        this.lightningPulse = this.arenaId === 'capital_processing_citadel' ? 0.65 : 1.0;
        this._flashVis = this.lightningPulse;
      }
    }
    this._flashVis = Math.max(0, (this._flashVis || 0) - dt * 2.8);
    this.mat.opacity = Math.min(1, (this._baseOpacity || 0.58) + this._flashVis * 0.34);

    const isAsh = pr.mode === 'ash';
    const isSnow = pr.mode === 'snow';
    const snowGust = isSnow ? 1.0 + 0.55 * Math.sin(t * 0.68) : 1.0;
    this.windX = pr.vx * snowGust + Math.sin(t * 1.4) * pr.sway + this.gustVx;
    this.windZ = pr.vz * snowGust + Math.cos(t * 1.1) * pr.sway * 0.7 + this.gustVz;
    const rightWind = this.windX * Math.cos(camYaw) - this.windZ * Math.sin(camYaw);
    const tiltZ = isRain ? Math.max(-0.42, Math.min(0.42, rightWind / Math.max(18, -pr.vy))) : 0;

    for (let i = 0; i < COUNT; i++) {
      const d = this.drops[i];
      // Dedicate last 28 quads in storm rain to expanding horizontal ground-plane splash ripples (`0` extra draw calls!)
      if (isRain && i >= COUNT - 28) {
        const cycTime = t * 2.6 + d.ph;
        const cycId = Math.floor(cycTime);
        const cyc = ((cycTime % 1.0) + 1.0) % 1.0;
        const dd = /** @type {any} */ (d);
        if (dd._cycId !== cycId) {
          dd._cycId = cycId;
          const h1 = Math.sin(cycId * 17.3 + i * 3.1);
          const h2 = Math.cos(cycId * 13.7 + i * 2.7);
          d.x = camLookX + h1 * HALF_SPAN * 0.62;
          d.z = camLookZ + h2 * HALF_SPAN * 0.62;
        }
        const sz = (0.24 + cyc * 1.18) * (1.0 - cyc * 0.62);
        const splashY =
          this.arenaId === 'dmz_strait_bridge' && Math.abs(d.x) > 22.5
            ? -1.6
            : this.arenaId === 'coastal_agro_port' && d.z > 36.0
              ? -1.05
              : 0.16;
        _p.set(d.x, splashY + 0.03, d.z);
        _e.set(-Math.PI * 0.5, d.ph, 0, 'YXZ');
        _q.setFromEuler(_e);
        _s.set(sz * 1.05, sz * 1.05, 1);
        _m.compose(_p, _q, _s);
        this.inst.setMatrixAt(i, _m);
        continue;
      }

      if (d.sub === 3) {
        const ang = t * 0.34 * d.spd + d.ph;
        const rad = 26 + (i % 5) * 4.8;
        d.x = camLookX + Math.cos(ang) * rad;
        d.z = camLookZ + Math.sin(ang) * rad;
        _p.set(d.x, d.y + Math.sin(t * 2.4 + d.ph) * 0.8, d.z);
        _e.set(-0.25, -ang, Math.sin(t * 7.5 + d.ph) * 0.28);
        _q.setFromEuler(_e);
        _s.set(1.55, 0.78 + 0.34 * Math.abs(Math.sin(t * 7.5 + d.ph)), 1);
        _m.compose(_p, _q, _s);
        this.inst.setMatrixAt(i, _m);
        continue;
      }

      const sw = pr.sway > 0 ? Math.sin(t * 1.9 + d.ph) * pr.sway : 0;
      const vyEff =
        d.sub === 4
          ? 5.8
          : d.sub === 5
            ? -18.5
            : isAsh
              ? d.sub === 1
                ? 4.4
                : -3.2
              : d.sub === 2
                ? -1.6
                : pr.vy;
      d.x += ((pr.vx * snowGust + this.gustVx) * d.spd + sw) * dt;
      d.y += vyEff * d.spd * dt;
      d.z += ((pr.vz * snowGust + this.gustVz) * d.spd + Math.cos(t * 1.6 + d.ph) * pr.sway * 0.7) * dt;

      // Wrap relative to camera focus `(camLookX, camLookZ)` so weather always fills the viewport seamlessly
      const rx = d.x - camLookX;
      if (rx > HALF_SPAN) d.x -= HALF_SPAN * 2;
      else if (rx < -HALF_SPAN) d.x += HALF_SPAN * 2;
      const rz = d.z - camLookZ;
      if (rz > HALF_SPAN) d.z -= HALF_SPAN * 2;
      else if (rz < -HALF_SPAN) d.z += HALF_SPAN * 2;

      if (d.y < 0.4) d.y += MAX_H - 0.5;
      else if (d.y > MAX_H) d.y -= MAX_H - 0.5;

      _p.set(d.x, d.y, d.z);
      const tumbleZ = d.sub === 2 ? Math.sin(t * 3.2 + d.ph) * 0.95 : tiltZ;
      _e.set(pitchX, camYaw, tumbleZ, 'YXZ');
      _q.setFromEuler(_e);
      const depthScale = 0.68 + (d.spd - 0.72) * 1.42;
      const pulse = isRain || d.sub === 5 ? 1.0 : 0.72 + 0.28 * Math.sin(t * 3.8 + d.ph);
      const sxMul = d.sub === 2 ? 1.25 : d.sub === 4 ? 1.75 : d.sub === 5 ? 0.55 : pr.mode === 'lanterns' ? 1.38 : 1.0;
      const syMul = d.sub === 2 ? 0.72 : d.sub === 4 ? 1.65 : d.sub === 5 ? 2.6 : pr.mode === 'lanterns' ? 1.38 : isRain ? 1.15 : 1.0;
      _s.set(pr.sx * pulse * depthScale * sxMul, pr.sy * pulse * depthScale * syMul, 1);
      _m.compose(_p, _q, _s);
      this.inst.setMatrixAt(i, _m);
    }
    this.inst.instanceMatrix.needsUpdate = true;
  }
}

/** Light the sky, the street and the speakers on the frame a bolt strikes. @param {any} game */
export function flashLightning(game) {
  const { fx, city, pixel, soulsCam, audio } = game;
  if (!(fx.weather?.lightningPulse > 0)) return;
  const isCit = city?.arenaId === 'capital_processing_citadel';
  const col = isCit ? 0xff6a28 : 0xc8e4ff;
  pixel.triggerFlash(isCit ? 0.09 : 0.11, col);
  pixel.pulseWorldLight(soulsCam.look.x, isCit ? 22 : 26, soulsCam.look.z, col, isCit ? 1.35 : 1.4);
  if (!isCit) audio.playThunderRoll?.();
}

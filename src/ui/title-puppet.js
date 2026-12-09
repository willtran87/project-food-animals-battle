// @ts-check
/**
 * Multi-Zone Rotational Hinge Pixel-Art Puppet & Culinary Frame-Overlay Animator (`src/ui/title-puppet.js`).
 * Animates all 4 high-resolution Food-Animal Kaiju (`Banquet Shell`, `Glacier Parfait`, `Taro Hydra`,
 * `Melon-Grove Reaper`) at 60 FPS using:
 *  1. True 2D rotational joint hinges (`cos/sin` pivots for jaws, scythe arms, hydra necks, brawler arms, tails)
 *     evaluated onto a lossless `Uint32Array` pixel lattice (zero subpixel blur, crisp 32-bit arcade pixels).
 *  2. Periodic & on-select **Signature Idle Threat Emotes** (foreclaw stomp + butter roar, chest-flex blizzard roar,
 *     synchronized 3-head boba-mortar charge + straw steam jet, twin honeydew-scythe cross-slash).
 *  3. Live crisp pixel-art overlays painted onto each creature canvas: asynchronous eyelid blinks, blazing boil-eyes,
 *     sloshing lavender taro milk tea & rising tapioca pearls inside the boba cup, dripping molten cheddar & melon
 *     nectar strands, and billowing cryo-yogurt frost breath cones.
 */

const MAX_DIM = 368;
const PAD = 28;
const CELL = 16;

/**
 * Smooth radial zone weight `0..1` centered at `(cx, cy)` with radii `(rx, ry)`.
 * @param {number} u
 * @param {number} v
 * @param {number} cx
 * @param {number} cy
 * @param {number} rx
 * @param {number} ry
 */
function zone(u, v, cx, cy, rx, ry) {
  const du = (u - cx) / rx;
  const dv = (v - cy) / ry;
  const d2 = du * du + dv * dv;
  if (d2 >= 1) return 0;
  const t = 1 - d2;
  return t * t;
}

/**
 * Rotate normalized point `(u, v)` around joint pivot `(pu, pv)` by `ang` radians, weighted by `w`,
 * accumulating texel displacement into `outPair`.
 * @param {number} u
 * @param {number} v
 * @param {number} pu
 * @param {number} pv
 * @param {number} ang
 * @param {number} w
 * @param {number} W
 * @param {number} H
 * @param {Float32Array} outPair
 */
function addHinge(u, v, pu, pv, ang, w, W, H, outPair) {
  if (w <= 0.0001 || Math.abs(ang) <= 0.0001) return;
  const x = (u - pu) * W;
  const y = (v - pv) * H;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  outPair[0] += (x * (c - 1) - y * s) * w;
  outPair[1] += (x * s + y * (c - 1)) * w;
}

/** @typedef {'tortoise' | 'yeti' | 'hydra' | 'mantis'} PuppetKind */

/** @type {Record<PuppetKind, [number, number, number, number]>} */
const PORTRAIT_CROPS = {
  tortoise: [0.22, 0.24, 0.74, 0.54],
  yeti: [0.16, 0.05, 0.62, 0.55],
  hydra: [0.40, 0.06, 0.58, 0.52],
  mantis: [0.18, 0.03, 0.54, 0.50],
};

export class PixelPuppet {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {string} srcUrl
   * @param {PuppetKind} kind
   * @param {{ onStomp?: () => void }} [hooks]
   */
  constructor(canvas, srcUrl, kind, hooks = {}) {
    this.canvas = canvas;
    this.kind = kind;
    this.hooks = hooks;
    this.ready = false;
    this.w = 1;
    this.h = 1;
    this.innerOx = 0;
    this.innerOy = 0;
    this.innerW = 1;
    this.innerH = 1;
    this.cols = 1;
    this.rows = 1;
    /** @type {CanvasRenderingContext2D | null} */
    this.ctx = null;
    /** @type {Uint32Array | null} */
    this.src32 = null;
    /** @type {ImageData | null} */
    this.dstData = null;
    /** @type {Uint32Array | null} */
    this.dst32 = null;
    /** @type {Float32Array} */
    this.gdx = new Float32Array(0);
    /** @type {Float32Array} */
    this.gdy = new Float32Array(0);

    // Stagger automatic signature threat emotes across the 4 Titans so the diorama stays alive continuously
    const stagger = kind === 'tortoise' ? 1.5 : kind === 'hydra' ? 3.2 : kind === 'mantis' ? 4.9 : 6.6;
    this.emoteTimer = 0;
    this.emoteDur = 1.45;
    this.nextAutoEmote = stagger;
    this._stompFired = false;
    this._lastDrawT = -1;
    /** @type {HTMLImageElement | null} */
    this.sourceImg = null;
    /** @type {HTMLCanvasElement | null} */
    this.portraitCanvas = null;

    const img = new Image();
    img.decoding = 'async';
    img.src = srcUrl;
    img
      .decode()
      .then(() => this._initFromImage(img))
      .catch(() => {
        img.onload = () => this._initFromImage(img);
      });
  }

  /** Trigger this Food-Animal Titan's signature 1.45s threat emote immediately (e.g. on Champion select). */
  triggerEmote() {
    this.emoteTimer = 0.001;
    this._stompFired = false;
    this.nextAutoEmote = 5.2 + Math.random() * 2.4;
  }

  /** Current normalized emote progress `0..1` (`0` when idle). */
  get emoteProgress() {
    return this.emoteTimer > 0 ? Math.min(1, this.emoteTimer / this.emoteDur) : 0;
  }

  /** Smooth bell-curve envelope `0..1` peaking mid-emote. */
  get emoteEnvelope() {
    const p = this.emoteProgress;
    return p <= 0 ? 0 : Math.sin(p * Math.PI);
  }

  /**
   * Bind a `48x48` Champion Card portrait `<canvas>` to render a crisp HD pixel-art bust crop.
   * @param {HTMLCanvasElement | null} pCanvas
   */
  bindPortrait(pCanvas) {
    this.portraitCanvas = pCanvas;
    if (this.sourceImg && pCanvas) this._drawPortrait();
  }

  _drawPortrait() {
    const pc = this.portraitCanvas;
    const img = this.sourceImg;
    if (!pc || !img) return;
    pc.width = 48;
    pc.height = 48;
    const pctx = pc.getContext('2d');
    if (!pctx) return;
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, 48, 48);
    const [cx, cy, cw, ch] = PORTRAIT_CROPS[this.kind];
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    pctx.drawImage(img, Math.round(cx * nw), Math.round(cy * nh), Math.round(cw * nw), Math.round(ch * nh), 1, 2, 46, 46);
  }

  /** @param {HTMLImageElement} img */
  _initFromImage(img) {
    this.sourceImg = img;
    if (this.portraitCanvas) this._drawPortrait();
    const nw = Math.max(16, img.naturalWidth);
    const nh = Math.max(16, img.naturalHeight);
    const scale = Math.min(1, MAX_DIM / Math.max(nw, nh));
    const innerW = Math.max(32, Math.round(nw * scale));
    const innerH = Math.max(32, Math.round(nh * scale));

    const cols = Math.ceil((innerW + PAD * 2) / CELL);
    const rows = Math.ceil((innerH + PAD * 2) / CELL);
    const W = cols * CELL;
    const H = rows * CELL;
    const ox = Math.floor((W - innerW) * 0.5);
    const oy = Math.floor((H - innerH) * 0.5);

    this.w = W;
    this.h = H;
    this.innerOx = ox;
    this.innerOy = oy;
    this.innerW = innerW;
    this.innerH = innerH;
    this.cols = cols;
    this.rows = rows;
    this.canvas.width = W;
    this.canvas.height = H;

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const octx = off.getContext('2d');
    const ctx = this.canvas.getContext('2d');
    if (!octx || !ctx) return;

    octx.imageSmoothingEnabled = false;
    octx.clearRect(0, 0, W, H);
    octx.drawImage(img, 0, 0, nw, nh, ox, oy, innerW, innerH);

    const srcImg = octx.getImageData(0, 0, W, H);
    this._applyAtmosphericLighting(srcImg.data, W, H);
    this.src32 = new Uint32Array(srcImg.data.buffer);
    this.dstData = ctx.createImageData(W, H);
    this.dst32 = new Uint32Array(this.dstData.data.buffer);
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    const gCount = (cols + 1) * (rows + 1);
    this.gdx = new Float32Array(gCount);
    this.gdy = new Float32Array(gCount);
    this.ready = true;
    this.render(0, 1 / 60, 1, false);
  }

  /**
   * Convert sprite-space `(su, sv)` in `[0..1]` to puppet canvas pixel `(x, y)`.
   * @param {number} su
   * @param {number} sv
   * @returns {[number, number]}
   */
  _toPx(su, sv) {
    return [this.innerOx + su * this.innerW, this.innerOy + sv * this.innerH];
  }

  /**
   * Evaluate articulated hinge & breathing displacement `(dx, dy)` in texels at canvas `(u, v)`.
   * @param {number} u
   * @param {number} v
   * @param {number} t
   * @param {number} amp
   * @param {Float32Array} outPair
   */
  _sampleField(u, v, t, amp, outPair) {
    outPair[0] = 0;
    outPair[1] = 0;
    const W = this.w;
    const H = this.h;
    const em = this.emoteEnvelope;
    const ep = this.emoteProgress;

    if (this.kind === 'tortoise') {
      const pin = v > 0.84 ? Math.max(0, 1 - (v - 0.84) / 0.13) : 1;
      const breathe = Math.sin(t * 1.9);

      // 1. Multi-wave wind-whipping red olive-toothpick pennant flag
      const wFlag = zone(u, v, 0.23, 0.13, 0.24, 0.16);
      if (wFlag > 0) {
        outPair[0] += Math.sin(t * 9.5 - u * 20.0 - v * 10.0) * 8.5 * wFlag;
        outPair[1] += Math.cos(t * 7.8 - u * 15.0) * 3.8 * wFlag;
      }

      // 2. Towering square 3-decker toasted club-sandwich shell breathing & emote rear-up
      const wShell = zone(u, v, 0.35, 0.45, 0.38, 0.33);
      if (wShell > 0) {
        const heave = breathe * 8.5 + em * 9.5;
        outPair[1] += -heave * wShell;
        outPair[0] += (u - 0.35) * breathe * 8.0 * wShell;
        addHinge(u, v, 0.36, 0.66, breathe * 0.035 - em * 0.055, wShell, W, H, outPair);
      }

      // 3. Articulated snapping-tortoise neck hinge + wide roaring lower-jaw hinge!
      const wNeck = zone(u, v, 0.76, 0.56, 0.27, 0.24);
      const craneAng = Math.sin(t * 1.9 - 0.6) * 0.085 - em * 0.13;
      addHinge(u, v, 0.58, 0.6, craneAng, wNeck, W, H, outPair);
      if (wNeck > 0) {
        outPair[0] += (Math.sin(t * 1.9 - 0.5) * 6.5 + em * 8.5) * wNeck;
      }

      const wJaw = zone(u, v, 0.78, 0.65, 0.16, 0.11);
      const jawRoar = Math.pow(Math.max(0, Math.sin(t * 1.35 + 0.4)), 2) * 0.14 + em * 0.22;
      addHinge(u, v, 0.69, 0.6, jawRoar, wJaw, W, H, outPair);

      // 4. Foreclaw lift & heavy ground STOMP during threat emote!
      if (ep > 0) {
        const wLeg = zone(u, v, 0.65, 0.8, 0.18, 0.18);
        if (wLeg > 0) {
          const lift = ep < 0.42 ? Math.sin((ep / 0.42) * Math.PI * 0.5) : Math.max(0, 1 - (ep - 0.42) / 0.14);
          outPair[1] += -lift * 16.0 * wLeg;
          outPair[0] += lift * 5.0 * wLeg;
          outPair[0] *= amp;
          outPair[1] *= amp;
          return;
        }
      }

      outPair[0] *= pin * amp;
      outPair[1] *= pin * amp;
    } else if (this.kind === 'yeti') {
      const pin = v > 0.85 ? Math.max(0, 1 - (v - 0.85) / 0.12) : 1;
      const breathe = Math.sin(t * 2.05 + 1.8);

      // 1. Whipped Greek-yogurt & berry-swirl barrel chest expansion
      const wChest = zone(u, v, 0.48, 0.54, 0.31, 0.27);
      if (wChest > 0) {
        outPair[1] += -(breathe * 8.2 + em * 10.0) * wChest;
        outPair[0] += (u - 0.48) * (breathe * 9.5 + em * 11.0) * wChest;
      }

      // 2. Roaring Yeti skull + hinged braided yogurt-icicle jaw/beard roar
      const wHead = zone(u, v, 0.35, 0.4, 0.2, 0.19);
      addHinge(u, v, 0.43, 0.48, Math.sin(t * 2.05 + 1.2) * 0.08 + em * 0.14, wHead, W, H, outPair);
      const wBeard = zone(u, v, 0.35, 0.55, 0.15, 0.14);
      if (wBeard > 0) {
        const roar = Math.pow(Math.max(0, Math.sin(t * 1.45 + 0.8)), 2) + em * 1.25;
        outPair[1] += roar * 6.5 * wBeard;
        outPair[0] += Math.sin(t * 4.4) * 3.8 * wBeard;
      }

      // 3. Dorsal Soft-Serve Parfait Glacier Chalice & Pirouline wafer masts heavy secondary rock
      const wParfait = zone(u, v, 0.59, 0.19, 0.29, 0.23);
      addHinge(u, v, 0.57, 0.36, Math.sin(t * 1.65 + 0.7) * 0.075 - em * 0.09, wParfait, W, H, outPair);
      if (wParfait > 0) {
        outPair[1] += -(Math.sin(t * 2.05 + 1.1) * 8.5 + em * 8.0) * wParfait;
      }

      // 4. Articulated shoulder hinges on BOTH berry- & granola-encrusted cryo-crystal arms!
      const pump = Math.sin(t * 2.6);
      const emoteSlam = ep > 0 ? (ep < 0.48 ? Math.sin((ep / 0.48) * Math.PI * 0.5) : Math.cos(((ep - 0.48) / 0.52) * Math.PI)) : 0;
      const wArmL = zone(u, v, 0.16, 0.71, 0.19, 0.24);
      addHinge(u, v, 0.26, 0.49, pump * 0.12 + emoteSlam * 0.24, wArmL, W, H, outPair);

      const wArmR = zone(u, v, 0.83, 0.66, 0.2, 0.25);
      addHinge(u, v, 0.71, 0.46, pump * 0.13 - emoteSlam * 0.26, wArmR, W, H, outPair);

      outPair[0] *= pin * amp;
      outPair[1] *= pin * amp;
    } else if (this.kind === 'hydra') {
      const pin = v > 0.85 ? Math.max(0, 1 - (v - 0.85) / 0.12) : 1;

      // 1. Whipping pearl-studded dragon fin-tail on base pivot
      const wTail = zone(u, v, 0.16, 0.67, 0.2, 0.26);
      addHinge(u, v, 0.33, 0.74, Math.sin(t * 3.1) * 0.18, wTail, W, H, outPair);

      // 2. Giant translucent Taro Boba Tea Cup, dripping cheese-foam dome & striped straw cannon
      const wCup = zone(u, v, 0.27, 0.31, 0.26, 0.32);
      addHinge(u, v, 0.37, 0.56, Math.sin(t * 1.55) * 0.065 - em * 0.08, wCup, W, H, outPair);
      if (wCup > 0) {
        outPair[1] += -(Math.sin(t * 2.0 + 0.4) * 7.2 + em * 6.5) * wCup;
      }

      // 3. THREE ARTICULATED SERPENTINE TARO DRAGON HEADS ON INDEPENDENT NECK HINGES!
      const snap = ep > 0 ? (ep < 0.38 ? -Math.sin((ep / 0.38) * Math.PI * 0.5) : Math.sin(((ep - 0.38) / 0.62) * Math.PI) * 1.35) : 0;

      const wH1 = zone(u, v, 0.53, 0.31, 0.15, 0.19);
      addHinge(u, v, 0.52, 0.48, Math.sin(t * 2.35) * 0.14 + snap * 0.18, wH1, W, H, outPair);

      const wH2 = zone(u, v, 0.7, 0.18, 0.18, 0.2);
      addHinge(u, v, 0.62, 0.44, Math.cos(t * 1.85 + 1.3) * 0.15 + snap * 0.21, wH2, W, H, outPair);

      const wH3 = zone(u, v, 0.86, 0.39, 0.17, 0.19);
      addHinge(u, v, 0.7, 0.49, Math.sin(t * 2.75 + 2.9) * 0.16 + snap * 0.22, wH3, W, H, outPair);

      // 4. Clawed forelimbs predatory flex
      const wClaws = zone(u, v, 0.78, 0.66, 0.17, 0.16);
      addHinge(u, v, 0.66, 0.62, Math.sin(t * 2.9) * 0.14 + em * 0.18, wClaws, W, H, outPair);

      outPair[0] *= pin * amp;
      outPair[1] *= pin * amp;
    } else if (this.kind === 'mantis') {
      const slashEmote = ep > 0 ? (ep < 0.35 ? -Math.sin((ep / 0.35) * Math.PI * 0.5) * 1.1 : Math.sin(((ep - 0.35) / 0.65) * Math.PI) * 1.45) : 0;

      const wScytheL = zone(u, v, 0.16, 0.51, 0.21, 0.29);
      addHinge(u, v, 0.31, 0.42, Math.sin(t * 3.1) * 0.18 - slashEmote * 0.28, wScytheL, W, H, outPair);

      const wScytheR = zone(u, v, 0.79, 0.32, 0.23, 0.28);
      addHinge(u, v, 0.6, 0.39, Math.cos(t * 3.1 + 0.9) * 0.19 + slashEmote * 0.3, wScytheR, W, H, outPair);

      const wHead = zone(u, v, 0.41, 0.19, 0.21, 0.2);
      addHinge(u, v, 0.43, 0.33, Math.sin(t * 2.25 + 1.1) * 0.12, wHead, W, H, outPair);

      const wAbd = zone(u, v, 0.73, 0.68, 0.28, 0.24);
      addHinge(u, v, 0.53, 0.55, Math.sin(t * 2.4 - 0.8) * 0.12 - em * 0.14, wAbd, W, H, outPair);

      const wLegs = zone(u, v, 0.46, 0.78, 0.19, 0.22);
      addHinge(u, v, 0.47, 0.58, Math.sin(t * 2.65 + 2.0) * 0.13, wLegs, W, H, outPair);

      outPair[0] *= amp;
      outPair[1] *= amp;
    }
  }

  /**
   * Paint live crisp nearest-neighbor pixel-art frame animations directly over the deformed puppet:
   * eyelid blinks, glowing boil-eyes, sloshing taro milk tea & rising tapioca pearls inside the boba cup,
   * stretching molten cheddar & melon-nectar drips, scythe wind-crescents, and cryo frost-breath cones.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} t
   * @param {boolean} focused
   */
  _drawOverlays(ctx, t, focused) {
    const em = this.emoteEnvelope;
    const ep = this.emoteProgress;
    const glow = focused || em > 0.05;

    if (this.kind === 'hydra') {
      const cupShiftX = Math.round(Math.sin(t * 1.55) * 3);
      const cupShiftY = Math.round(-Math.sin(t * 2.0 + 0.4) * 5 - em * 5);

      for (let i = 0; i < 9; i++) {
        const u = 0.2 + i * 0.022;
        const v = 0.31 - i * 0.006 + Math.sin(t * 5.2 + i * 0.9) * 0.008;
        const [px, py] = this._toPx(u, v);
        ctx.fillStyle = i % 2 === 0 ? '#f3dcff' : '#c98aff';
        ctx.fillRect((px + cupShiftX) | 0, (py + cupShiftY) | 0, 3, 2);
      }

      for (let b = 0; b < 6; b++) {
        const cycle = (t * (0.28 + (b % 3) * 0.09) + b * 0.19) % 1;
        const su = 0.23 + ((b * 0.031 + Math.sin(t * 2.2 + b) * 0.012) % 0.15);
        const sv = 0.56 - cycle * 0.22;
        const [bx, by] = this._toPx(su, sv);
        const ix = (bx + cupShiftX) | 0;
        const iy = (by + cupShiftY) | 0;
        ctx.fillStyle = '#240920';
        ctx.fillRect(ix, iy, 5, 5);
        ctx.fillStyle = '#6e1c4a';
        ctx.fillRect(ix + 1, iy + 1, 3, 3);
        ctx.fillStyle = '#f9dcff';
        ctx.fillRect(ix + 1, iy + 1, 1, 1);
      }

      const [stx, sty] = this._toPx(0.105, 0.035);
      const puffCount = em > 0.1 ? 7 : 3;
      for (let s = 0; s < puffCount; s++) {
        const ph = (t * 2.6 + s * 0.27) % 1;
        const sx = (stx + cupShiftX - ph * (12 + em * 18) + Math.sin(t * 7 + s) * 3) | 0;
        const sy = (sty + cupShiftY - ph * (14 + em * 20)) | 0;
        ctx.fillStyle = ph < 0.45 ? '#fff6ea' : 'rgba(224, 168, 255, 0.7)';
        const sz = ph < 0.5 ? 3 : 2;
        ctx.fillRect(sx, sy, sz, sz);
      }

      const heads = [
        { eu: 0.548, ev: 0.292, ju: 0.585, jv: 0.348, ph: 0.0 },
        { eu: 0.742, ev: 0.172, ju: 0.768, jv: 0.228, ph: 1.3 },
        { eu: 0.905, ev: 0.392, ju: 0.922, jv: 0.448, ph: 2.7 },
      ];
      for (let h = 0; h < 3; h++) {
        const hd = heads[h];
        const blink = ((t + hd.ph) % 3.8) < 0.13;
        const [ex, ey] = this._toPx(hd.eu, hd.ev);
        if (blink && em < 0.2) {
          ctx.fillStyle = '#5a2b8a';
          ctx.fillRect(ex | 0, ey | 0, 5, 3);
        } else if (glow) {
          ctx.fillStyle = '#ffe866';
          ctx.fillRect(ex | 0, ey | 0, 3, 2);
        }
        if (em > 0.15) {
          const [jx, jy] = this._toPx(hd.ju, hd.jv);
          const rSz = (3 + em * 4) | 0;
          ctx.fillStyle = '#d46bff';
          ctx.fillRect((jx - 1) | 0, (jy - 1) | 0, rSz + 2, rSz + 2);
          ctx.fillStyle = '#fff5ff';
          ctx.fillRect(jx | 0, jy | 0, rSz, rSz);
        }
      }
    } else if (this.kind === 'tortoise') {
      const drips = [
        [0.18, 0.54, 0.0],
        [0.49, 0.48, 0.45],
      ];
      const shellDy = Math.round(-(Math.sin(t * 1.9) * 5 + em * 6));
      for (let i = 0; i < drips.length; i++) {
        const [du, dv, off] = drips[i];
        const ph = (t * 0.75 + off) % 1;
        const [dx, dy] = this._toPx(du, dv);
        const ix = dx | 0;
        const iy = (dy + shellDy) | 0;
        if (ph < 0.58) {
          const len = (2 + (ph / 0.58) * 10) | 0;
          ctx.fillStyle = '#ffb422';
          ctx.fillRect(ix, iy, 2, len);
          ctx.fillStyle = '#ffe97a';
          ctx.fillRect(ix, iy + len - 2, 3, 3);
        } else {
          const fall = ((ph - 0.58) / 0.42) * 34;
          ctx.fillStyle = '#ffd84d';
          ctx.fillRect(ix, (iy + 10 + fall) | 0, 3, 3);
        }
      }

      const blink = ((t + 0.7) % 4.3) < 0.13;
      const [ex, ey] = this._toPx(0.79, 0.505);
      if (blink && em < 0.2) {
        ctx.fillStyle = '#475c2e';
        ctx.fillRect(ex | 0, ey | 0, 5, 4);
      } else if (glow) {
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(ex | 0, ey | 0, 3, 3);
      }

      if (em > 0.18 && ep > 0.35) {
        const [mx, my] = this._toPx(0.86, 0.59);
        for (let b = 0; b < 6; b++) {
          const ph = (t * 5 + b * 0.17) % 1;
          ctx.fillStyle = b % 2 === 0 ? '#ffe678' : '#ff8c24';
          ctx.fillRect((mx + ph * 26) | 0, (my - 4 + (b - 2.5) * 3 * ph) | 0, 3, 3);
        }
      }
    } else if (this.kind === 'yeti') {
      const blink = ((t + 1.9) % 4.1) < 0.13;
      const [ex1, ey1] = this._toPx(0.285, 0.372);
      const [ex2, ey2] = this._toPx(0.355, 0.372);
      if (blink && em < 0.2) {
        ctx.fillStyle = '#7b9ec2';
        ctx.fillRect(ex1 | 0, ey1 | 0, 5, 3);
        ctx.fillRect(ex2 | 0, ey2 | 0, 5, 3);
      } else if (glow) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex1 | 0, ey1 | 0, 3, 2);
        ctx.fillRect(ex2 | 0, ey2 | 0, 3, 2);
      }

      const breathWave = Math.max(0, Math.sin(t * 1.45 + 0.8)) * 0.5 + em * 1.15;
      if (breathWave > 0.12) {
        const [mx, my] = this._toPx(0.3, 0.455);
        const count = em > 0.2 ? 12 : 5;
        for (let k = 0; k < count; k++) {
          const ph = (t * 3.4 + k * 0.19) % 1;
          const bx = (mx - ph * (24 + em * 32)) | 0;
          const by = (my + ((k % 5) - 2) * ph * (5 + em * 7)) | 0;
          ctx.fillStyle = k % 4 === 0 ? '#ff6492' : ph < 0.45 ? '#f0ffff' : '#6ae8ff';
          const sz = ph > 0.5 ? 3 : 2;
          ctx.fillRect(bx, by, sz, sz);
        }
      }

      for (let g = 0; g < 4; g++) {
        if (Math.sin(t * 6.2 + g * 1.9) > 0.55) {
          const [gx, gy] = this._toPx(0.46 + g * 0.09, 0.15 + (g % 2) * 0.08);
          ctx.fillStyle = g % 2 === 0 ? '#ffffff' : '#ff94b8';
          ctx.fillRect(gx | 0, gy | 0, 2, 2);
        }
      }
    } else if (this.kind === 'mantis') {
      if (glow) {
        const [ex1, ey1] = this._toPx(0.35, 0.22);
        const [ex2, ey2] = this._toPx(0.46, 0.225);
        ctx.fillStyle = '#c8ffe4';
        ctx.fillRect(ex1 | 0, ey1 | 0, 3, 3);
        ctx.fillRect(ex2 | 0, ey2 | 0, 3, 3);
      }

      const tips = [
        [0.095, 0.7, 0.0],
        [0.905, 0.47, 0.52],
      ];
      for (let i = 0; i < tips.length; i++) {
        const [tu, tv, off] = tips[i];
        const ph = (t * 1.15 + off) % 1;
        const [tx, ty] = this._toPx(tu, tv);
        ctx.fillStyle = '#a4ff6e';
        if (ph < 0.45) {
          ctx.fillRect(tx | 0, ty | 0, 3, (2 + ph * 10) | 0);
        } else {
          const fall = ((ph - 0.45) / 0.55) * 32;
          ctx.fillRect(tx | 0, (ty + 6 + fall) | 0, 2, 3);
        }
      }

      if (em > 0.25 && ep > 0.32) {
        ctx.fillStyle = '#b8ff8a';
        for (let a = 0; a < 9; a++) {
          const ang = 0.35 + a * 0.12;
          const [sx1, sy1] = this._toPx(0.24 - Math.cos(ang) * 0.17, 0.46 + Math.sin(ang) * 0.22);
          const [sx2, sy2] = this._toPx(0.7 + Math.cos(ang) * 0.19, 0.3 + Math.sin(ang) * 0.22);
          ctx.fillRect(sx1 | 0, sy1 | 0, 3, 2);
          ctx.fillRect(sx2 | 0, sy2 | 0, 3, 2);
        }
      }
    }
  }

  /**
   * Advance emote timers, rasterize lossless hinge-deformed pixel puppet, and draw live culinary overlays.
   * @param {number} t
   * @param {number} dt
   * @param {number} [amp=1]
   * @param {boolean} [focused=false]
   */
  render(t, dt, amp = 1, focused = false) {
    if (!this.ready || !this.ctx || !this.src32 || !this.dst32 || !this.dstData) return;

    if (this.emoteTimer > 0) {
      this.emoteTimer += dt;
      if (this.kind === 'tortoise' && !this._stompFired && this.emoteProgress >= 0.44) {
        this._stompFired = true;
        this.hooks.onStomp?.();
      }
      if (this.emoteTimer >= this.emoteDur) {
        this.emoteTimer = 0;
        this._stompFired = false;
      }
    } else {
      this.nextAutoEmote -= dt;
      if (this.nextAutoEmote <= 0) {
        this.triggerEmote();
      }
    }

    // Authentic 30 FPS arcade sprite cadence cuts software canvas bandwidth in half while keeping parallax 60 FPS!
    if (this._lastDrawT >= 0 && t - this._lastDrawT < 1 / 30) return;
    this._lastDrawT = t;

    const W = this.w;
    const H = this.h;
    const cols = this.cols;
    const rows = this.rows;
    const stride = cols + 1;
    const gdx = this.gdx;
    const gdy = this.gdy;
    const pair = _pairScratch;

    for (let gy = 0; gy <= rows; gy++) {
      const v = gy / rows;
      const rowOff = gy * stride;
      for (let gx = 0; gx <= cols; gx++) {
        this._sampleField(gx / cols, v, t, amp, pair);
        gdx[rowOff + gx] = pair[0];
        gdy[rowOff + gx] = pair[1];
      }
    }

    const src32 = this.src32;
    const dst32 = this.dst32;
    const invCell = 1 / CELL;

    for (let gy = 0; gy < rows; gy++) {
      const r0 = gy * stride;
      const r1 = r0 + stride;
      const baseY = gy * CELL;

      for (let gx = 0; gx < cols; gx++) {
        const dx00 = gdx[r0 + gx];
        const dx10 = gdx[r0 + gx + 1];
        const dx01 = gdx[r1 + gx];
        const dx11 = gdx[r1 + gx + 1];

        const dy00 = gdy[r0 + gx];
        const dy10 = gdy[r0 + gx + 1];
        const dy01 = gdy[r1 + gx];
        const dy11 = gdy[r1 + gx + 1];

        const baseX = gx * CELL;

        for (let ly = 0; ly < CELL; ly++) {
          const fy = ly * invCell;
          const ldx0 = dx00 + (dx01 - dx00) * fy;
          const ldx1 = dx10 + (dx11 - dx10) * fy;
          const ldy0 = dy00 + (dy01 - dy00) * fy;
          const ldy1 = dy10 + (dy11 - dy10) * fy;

          let sxFix = ((baseX - ldx0 + 0.5) * 65536) | 0;
          let syFix = ((baseY + ly - ldy0 + 0.5) * 65536) | 0;
          const stepX = ((1 - (ldx1 - ldx0) * invCell) * 65536) | 0;
          const stepY = ((-(ldy1 - ldy0) * invCell) * 65536) | 0;

          let outIdx = (baseY + ly) * W + baseX;
          for (let lx = 0; lx < CELL; lx++) {
            const sx = sxFix >> 16;
            const sy = syFix >> 16;
            dst32[outIdx++] = sx >= 0 && sx < W && sy >= 0 && sy < H ? src32[sy * W + sx] : 0;
            sxFix += stepX;
            syFix += stepY;
          }
        }
      }
    }

    this.ctx.putImageData(this.dstData, 0, 0);
    this._drawOverlays(this.ctx, t, focused);
  }

  /**
   * Bake directional golden-hour sunset inner rim-lighting (preserving crisp 1px dark outer pixel outlines)
   * and cool twilight-indigo underside bounce shadow so all 4 Titans sit inside one unified light field.
   * @param {Uint8ClampedArray} d
   * @param {number} W
   * @param {number} H
   */
  _applyAtmosphericLighting(d, W, H) {
    // Left-stage Titans receive horizon sunlight from top-right (+X, -Y); right-stage Titans from top-left (-X, -Y)
    const sunDirX = this.kind === 'tortoise' || this.kind === 'hydra' ? 1 : -1;
    const alpha = new Uint8Array(W * H);
    for (let i = 0, p = 3; i < W * H; i++, p += 4) alpha[i] = d[p] > 24 ? 1 : 0;

    for (let y = 3; y < H - 3; y++) {
      const vNorm = (y - this.innerOy) / Math.max(1, this.innerH);
      for (let x = 3; x < W - 3; x++) {
        const idx = y * W + x;
        if (!alpha[idx]) continue;

        // Keep the outermost 1px dark outline crisp & untouched!
        if (!alpha[idx - 1] || !alpha[idx + 1] || !alpha[idx - W] || !alpha[idx + W]) continue;

        // Check if 2-3px step toward the setting sun hits open sky -> sun-facing inner rim!
        const sunCheck1 = alpha[(y - 2) * W + (x + sunDirX * 2)];
        const sunCheck2 = alpha[(y - 3) * W + (x + sunDirX * 3)];
        const topCheck = alpha[(y - 2) * W + x];
        const p = idx * 4;

        if (!sunCheck1 || !sunCheck2 || !topCheck) {
          const strength = !sunCheck1 || !topCheck ? 1.0 : 0.58;
          d[p] = Math.min(255, d[p] + Math.round(52 * strength));
          d[p + 1] = Math.min(255, d[p + 1] + Math.round(28 * strength));
          d[p + 2] = Math.min(255, d[p + 2] + Math.round(5 * strength));
        } else if (vNorm > 0.72) {
          // Subtle cool twilight-indigo ambient bounce shadow on lower grounded surfaces
          const shade = Math.min(1, (vNorm - 0.72) / 0.26);
          d[p] = Math.max(0, d[p] - Math.round(12 * shade));
          d[p + 1] = Math.max(0, d[p + 1] - Math.round(9 * shade));
          d[p + 2] = Math.min(255, d[p + 2] + Math.round(16 * shade));
        }
      }
    }
  }
}

const _pairScratch = new Float32Array(2);

// @ts-check
/**
 * Cohesive Multi-Plane 1-Point Perspective Living HD Pixel-Art Diorama (`src/ui/title-scene.js`).
 * Orchestrates the bespoke `OFF THE MENU` pixel-art emblem, high-altitude twilight cloud canopy,
 * distant harbor skyline, 145m Kaiju-scale 1-point perspective downtown boulevard, real wet-pavement
 * Titan reflections, 4-Battleground reactive moods, 4 articulated Peppermint-Leaf wings, and 4
 * rotational-hinge Food-Animal `PixelPuppet` rigs.
 */
import { PixelPuppet } from './title-puppet.js';
import { getSharedFlowMorphGL } from './title-flow-gl.js';
import { LivingEnvironmentFX } from './title-env-fx.js';
import { PixelLogoEmblem } from './title-logo.js';

export class LivingPixelSplashScene {
  /**
   * @param {{
   *   stage: HTMLElement,
   *   logoCanvas: HTMLCanvasElement,
   *   sky: HTMLElement,
   *   skyCanvas: HTMLCanvasElement,
   *   cloudsFarA: HTMLElement,
   *   cloudsFarB: HTMLElement,
   *   cityFar: HTMLElement,
   *   cityCanvas: HTMLCanvasElement,
   *   canyonMist: HTMLElement,
   *   street: HTMLElement,
   *   streetCanvas: HTMLCanvasElement,
   *   spotlight: HTMLElement,
   *   hydraCanvas: HTMLCanvasElement,
   *   wingHL: HTMLElement,
   *   wingFL: HTMLElement,
   *   wingHR: HTMLElement,
   *   wingFR: HTMLElement,
   *   mantisCanvas: HTMLCanvasElement,
   *   tortoiseCanvas: HTMLCanvasElement,
   *   yetiCanvas: HTMLCanvasElement,
   *   frontCanvas: HTMLCanvasElement,
   *   fgLeft: HTMLElement,
   *   fgRight: HTMLElement
   * }} els
   */
  constructor(els) {
    this.els = els;
    this.time = 0;
    this.farCloudScroll = 0;
    this.stompShake = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetMouseX = 0;
    this.targetMouseY = 0;
    /** @type {KB.TitanId} */
    this.focusedTitan = 'sandwich_tortoise';

    // Initialize shared optical-flow WebGL context BEFORE PNG sprite-sheet decodes start (~4 ms vs ~1.86 s contention)
    getSharedFlowMorphGL();

    this.logo = new PixelLogoEmblem(els.logoCanvas);

    this.envFx = new LivingEnvironmentFX({
      skyCanvas: els.skyCanvas,
      cityCanvas: els.cityCanvas,
      streetCanvas: els.streetCanvas,
      frontCanvas: els.frontCanvas,
      titanCanvases: {
        tortoise: els.tortoiseCanvas,
        hydra: els.hydraCanvas,
        mantis: els.mantisCanvas,
        yeti: els.yetiCanvas,
      },
    });

    const onStomp = () => {
      this.stompShake = 1.0;
      this.envFx.triggerStompShock();
    };

    this.puppets = {
      hydra: new PixelPuppet(els.hydraCanvas, './splash/sheet-hydra.png?v=flow4', 'hydra'),
      mantis: new PixelPuppet(els.mantisCanvas, './splash/sheet-mantis.png?v=flow4', 'mantis'),
      tortoise: new PixelPuppet(els.tortoiseCanvas, './splash/sheet-tortoise.png?v=flow4', 'tortoise', { onStomp }),
      yeti: new PixelPuppet(els.yetiCanvas, './splash/sheet-yeti.png?v=flow4', 'yeti', { onStomp }),
    };

    this.shadowHydra = /** @type {HTMLElement | null} */ (els.stage.querySelector('.shadow-hydra'));
    this.shadowLeft = /** @type {HTMLElement | null} */ (els.stage.querySelector('.shadow-left'));
    this.shadowRight = /** @type {HTMLElement | null} */ (els.stage.querySelector('.shadow-right'));
    this.shadowMantis = /** @type {HTMLElement | null} */ (els.stage.querySelector('.shadow-mantis'));
    this.mantisRig = /** @type {HTMLElement | null} */ (els.stage.querySelector('#mantis-rig'));

    /** Each titan's clickable shape on the stage, frontmost first. @type {Array<[KB.TitanId, HTMLElement]>} */
    this.titanEls = [
      ['yogurt_yeti', els.yetiCanvas],
      ['sandwich_tortoise', els.tortoiseCanvas],
      ['melon_mint_mantis', this.mantisRig || els.mantisCanvas],
      ['boba_basilisk', els.hydraCanvas],
    ];

    window.addEventListener('mousemove', (e) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.targetMouseX = (e.clientX / w) * 2 - 1;
      this.targetMouseY = (e.clientY / h) * 2 - 1;
    });
  }

  /** @returns {{ loaded: number, total: number, ready: boolean }} */
  getLoadProgress() {
    const imgs = [
      this.els.sky,
      this.els.cloudsFarA,
      this.els.cityFar.querySelector('img'),
      this.els.street.querySelector('img'),
      this.els.fgLeft,
      this.els.fgRight,
      this.els.wingFR,
    ];
    let loaded = this.logo.settled ? 1 : 0;
    for (const el of imgs) {
      const img = /** @type {HTMLImageElement} */ (el);
      if (img && img.complete) loaded++;
    }
    for (const p of Object.values(this.puppets)) {
      if (p.settled) loaded++;
    }
    const total = 1 + imgs.length + 4;
    return { loaded, total, ready: loaded >= total };
  }

  /** @param {KB.ArenaId} arenaId */
  setArenaTheme(arenaId) {
    this.els.stage.dataset.arenaMood = arenaId;
    this.envFx.setArenaMood(arenaId);
  }

  /** Light the titans who are in the coming fight and leave the rest in shadow. @param {KB.TitanId[]} ids */
  setCast(ids) {
    for (const [id, el] of this.titanEls) el.classList.toggle('is-offstage', !ids.includes(id));
  }

  /** @param {number} x @param {number} y @returns {KB.TitanId | null} the titan drawn at a viewport point */
  titanAt(x, y) {
    for (const [id, el] of this.titanEls) {
      const r = el.getBoundingClientRect();
      const mx = r.width * 0.12;
      const my = r.height * 0.1;
      if (x > r.left + mx && x < r.right - mx && y > r.top + my && y < r.bottom) return id;
    }
    return null;
  }

  /**
   * @param {KB.TitanId} id
   * @param {boolean} [emote=false]
   */
  setFocusedTitan(id, emote = false) {
    const changed = this.focusedTitan !== id;
    this.focusedTitan = id;
    this.envFx.setFocusedTitan(id);
    for (const [tid, el] of this.titanEls) el.classList.toggle('is-focused', tid === id);

    const [spotX, spotY] =
      id === 'sandwich_tortoise'
        ? ['14%', '58%']
        : id === 'boba_basilisk'
          ? ['34%', '46%']
          : id === 'melon_mint_mantis'
            ? ['60%', '32%']
            : ['85%', '56%'];
    this.els.spotlight.style.setProperty('--spot-x', spotX);
    this.els.spotlight.style.setProperty('--spot-y', spotY);

    if (emote && changed) {
      if (id === 'sandwich_tortoise') {
        this.puppets.tortoise.triggerEmote();
        this.envFx.triggerStompShock();
        this.stompShake = Math.max(this.stompShake || 0, 0.24);
      } else if (id === 'yogurt_yeti') {
        this.puppets.yeti.triggerEmote();
        this.envFx.triggerStompShock();
        this.stompShake = Math.max(this.stompShake || 0, 0.24);
      } else if (id === 'boba_basilisk') {
        this.puppets.hydra.triggerEmote();
        this.envFx.triggerStompShock();
        this.stompShake = Math.max(this.stompShake || 0, 0.24);
      } else if (id === 'melon_mint_mantis') this.puppets.mantis.triggerEmote();
    }
  }

  /** @param {number} dt */
  update(dt) {
    const step = Math.min(0.05, Math.max(0.001, dt));
    this.time += step;
    const t = this.time;

    if (this.stompShake > 0) {
      this.stompShake = Math.max(0, this.stompShake - step * 2.1);
    }

    const idleX = Math.sin(t * 0.36) * 0.34;
    const idleY = Math.cos(t * 0.27) * 0.22;
    const goalX = this.targetMouseX * 0.76 + idleX;
    const goalY = this.targetMouseY * 0.76 + idleY;
    const damp = 1 - Math.exp(-4.6 * step);
    this.mouseX += (goalX - this.mouseX) * damp;
    this.mouseY += (goalY - this.mouseY) * damp;

    const px = this.mouseX;
    const py = this.mouseY;
    const quakeY = Math.sin(t * 46) * this.stompShake * 7.5;

    // 1. Sunset harbor sky (`0.08x` parallax)
    const skyXf = `translate3d(${(-px * 5).toFixed(1)}px, ${(-py * 3 + quakeY * 0.18).toFixed(1)}px, 0) scale(1.05)`;
    this.els.sky.style.transform = skyXf;
    this.els.skyCanvas.style.transform = skyXf;

    // 2. High-altitude wispy twilight cloud canopy strictly in upper sky (`0.18x` parallax)
    this.farCloudScroll = (this.farCloudScroll + step * 0.85) % 100;
    const fcY = (-py * 4.5 + Math.sin(t * 0.42) * 1.6).toFixed(1);
    const fcPx = -px * 0.85;
    this.els.cloudsFarA.style.transform = `translate3d(${(this.farCloudScroll + fcPx).toFixed(2)}%, ${fcY}px, 0)`;
    this.els.cloudsFarB.style.transform = `translate3d(${(this.farCloudScroll - 100 + fcPx).toFixed(2)}%, ${fcY}px, 0)`;

    // 3. Distant atmospheric harbor metropolis skyline (`0.30x` parallax)
    const cityXf = `translate3d(${(-px * 11).toFixed(1)}px, ${(-py * 6 + quakeY * 0.32).toFixed(1)}px, 0) scale(1.05)`;
    this.els.cityFar.style.transform = cityXf;
    this.els.cityCanvas.style.transform = cityXf;

    // 4. Warm golden-violet canyon mist (`0.48x` parallax)
    this.els.canyonMist.style.transform = `translate3d(${(-px * 18 + Math.sin(t * 0.45) * 12).toFixed(1)}px, ${(-py * 8.5).toFixed(1)}px, 0)`;

    // 5. Kaiju-scale 1-point perspective downtown boulevard & plaza (`0.66x` parallax)
    const groundX = -px * 24;
    const groundY = -py * 11 + quakeY * 0.86;
    const groundXf = `translate3d(${groundX.toFixed(1)}px, ${groundY.toFixed(1)}px, 0)`;
    this.els.street.style.transform = `${groundXf} scale(1.06)`;
    this.els.spotlight.style.transform = `${groundXf} scale(1.08)`;
    this.els.streetCanvas.style.transform = `${groundXf} scale(1.06)`;
    if (this.shadowHydra) {
      this.shadowHydra.style.transform = groundXf;
      this.shadowHydra.classList.toggle('is-ready', Boolean(this.puppets.hydra.ready));
    }
    if (this.shadowLeft) {
      this.shadowLeft.style.transform = groundXf;
      this.shadowLeft.classList.toggle('is-ready', Boolean(this.puppets.tortoise.ready));
    }
    if (this.shadowRight) {
      this.shadowRight.style.transform = groundXf;
      this.shadowRight.classList.toggle('is-ready', Boolean(this.puppets.yeti.ready));
    }

    // 6. Taro Hydra (Boba Basilisk) — grounded 1:1 on the mid-left wet crosswalk + 60 FPS sole-anchored breath sync
    const hydraFocus = this.focusedTitan === 'boba_basilisk';
    const hf = hydraFocus ? 1 : 0;
    this.puppets.hydra.render(t, step, 1, hydraFocus);
    const hb = this.puppets.hydra.breathValue;
    const hBase = 1 + hf * 0.038;
    this.els.hydraCanvas.style.transform = `${groundXf} scale3d(${(hBase * (1 - hb * 0.004)).toFixed(4)}, ${(hBase * (1 + hb * 0.008)).toFixed(4)}, 1)`;

    // 7. Melon-Grove Reaper (Melon Mint Mantis) + 4 Articulated Peppermint-Leaf Wings (Airborne!)
    const mantisFocus = this.focusedTitan === 'melon_mint_mantis';
    const mf = mantisFocus ? 1 : 0;
    this.puppets.mantis.render(t, step, 1, mantisFocus);
    const wingImg = /** @type {HTMLImageElement} */ (this.els.wingFR);
    const mantisReady = Boolean(this.puppets.mantis.ready && wingImg && wingImg.complete && wingImg.naturalWidth > 0);
    const emBoost = this.puppets.mantis.emoteEnvelope;
    const mb = this.puppets.mantis.breathValue;
    const hoverX = -px * 30 + Math.cos(t * 0.55) * 6.0;
    const hoverY = -py * 14 + Math.sin(t * 0.85) * 5.5 - mb * 1.8 - mf * 5 - emBoost * 4;
    const mScale = 1 + mf * 0.045;
    const mBank = Math.sin(t * 0.55) * 0.9;
    if (mantisReady) {
      this.els.mantisCanvas.style.transform = `translate3d(${hoverX.toFixed(1)}px, ${hoverY.toFixed(1)}px, 0) rotate(${mBank.toFixed(2)}deg) scale(${mScale.toFixed(3)})`;
      if (this.shadowMantis) {
        const ms = (mScale * (1 - Math.sin(t * 0.85) * 0.045)).toFixed(3);
        this.shadowMantis.style.transform = `translate3d(${hoverX.toFixed(1)}px, ${groundY.toFixed(1)}px, 0) scale(${ms})`;
      }

      const beatA = Math.sin(t * (12 + emBoost * 4));
      const beatB = Math.cos(t * (12 + emBoost * 4));
      const glide = Math.sin(t * 0.85) * 2.5;
      this.els.wingHL.style.transform = `translate3d(${(hoverX - 6).toFixed(1)}px, ${(hoverY - 2).toFixed(1)}px, 0) scaleX(-1) rotate(${(18 + beatB * 14 + glide).toFixed(1)}deg) scale(${(0.76 * mScale).toFixed(3)})`;
      this.els.wingFL.style.transform = `translate3d(${(hoverX - 2).toFixed(1)}px, ${(hoverY - 6).toFixed(1)}px, 0) scaleX(-1) rotate(${(-6 - beatA * 16 + glide).toFixed(1)}deg) scale(${(0.86 * mScale).toFixed(3)})`;
      this.els.wingHR.style.transform = `translate3d(${(hoverX + 10).toFixed(1)}px, ${(hoverY + 4).toFixed(1)}px, 0) rotate(${(22 - beatB * 14 + glide).toFixed(1)}deg) scale(${(0.84 * mScale).toFixed(3)})`;
      this.els.wingFR.style.transform = `translate3d(${(hoverX + 6).toFixed(1)}px, ${(hoverY - 4).toFixed(1)}px, 0) rotate(${(-8 + beatA * 17 + glide).toFixed(1)}deg) scale(${(0.98 * mScale).toFixed(3)})`;
    }
    if (this.shadowMantis) this.shadowMantis.classList.toggle('is-ready', mantisReady);
    if (this.mantisRig) this.mantisRig.classList.toggle('is-ready', mantisReady);

    // 8. Banquet Shell (3-Decker Club Sandwich Tortoise) — grounded 1:1 on foreground-left molten-butter plaza
    const tortFocus = this.focusedTitan === 'sandwich_tortoise';
    const tf = tortFocus ? 1 : 0;
    this.puppets.tortoise.render(t, step, 1, tortFocus);
    const tb = this.puppets.tortoise.breathValue;
    const tBase = 1 + tf * 0.038;
    this.els.tortoiseCanvas.style.transform = `${groundXf} scale3d(${(tBase * (1 - tb * 0.004)).toFixed(4)}, ${(tBase * (1 + tb * 0.008)).toFixed(4)}, 1)`;

    // 9. Glacier Parfait (Yogurt Parfait Yeti) — grounded 1:1 on foreground-right frosted plaza
    const yetiFocus = this.focusedTitan === 'yogurt_yeti';
    const yf = yetiFocus ? 1 : 0;
    this.puppets.yeti.render(t, step, 1, yetiFocus);
    const yb = this.puppets.yeti.breathValue;
    const yBase = 1 + yf * 0.038;
    this.els.yetiCanvas.style.transform = `${groundXf} scale3d(${(yBase * (1 - yb * 0.005)).toFixed(4)}, ${(yBase * (1 + yb * 0.011)).toFixed(4)}, 1)`;

    // 10. Close Foreground Culinary Battle Debris Corners
    this.els.frontCanvas.style.transform = `translate3d(${(-px * 38).toFixed(1)}px, ${(-py * 16 + quakeY).toFixed(1)}px, 0) scale(1.08)`;
    this.els.fgLeft.style.transform = `translate3d(${(-px * 50).toFixed(1)}px, ${(-py * 21 + quakeY * 1.15).toFixed(1)}px, 0) scale(1.06)`;
    this.els.fgRight.style.transform = `translate3d(${(-px * 52).toFixed(1)}px, ${(-py * 21 + quakeY * 1.15).toFixed(1)}px, 0) scale(1.06)`;

    const relHoverX = hoverX - groundX;
    const mNorm = Math.max(-1, Math.min(1, relHoverX / 26));
    this.envFx.render(step, t, mNorm);
  }
}

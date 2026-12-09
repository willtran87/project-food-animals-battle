// @ts-check
/**
 * Cohesive Multi-Plane 1-Point Perspective Living HD Pixel-Art Diorama (`src/ui/title-scene.js`).
 * Orchestrates the bespoke `WILD HARVEST` pixel-art emblem, high-altitude twilight cloud canopy,
 * distant harbor skyline, 145m Kaiju-scale 1-point perspective downtown boulevard, real wet-pavement
 * Titan reflections, 4-Battleground reactive moods, 4 articulated Peppermint-Leaf wings, and 4
 * rotational-hinge Food-Animal `PixelPuppet` rigs.
 */
import { PixelPuppet } from './title-puppet.js';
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
   *   fgRight: HTMLElement,
   *   portraits: Record<KB.TitanId, HTMLCanvasElement | null>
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
      hydra: new PixelPuppet(els.hydraCanvas, './splash/layer-hydra.png', 'hydra'),
      mantis: new PixelPuppet(els.mantisCanvas, './splash/layer-mantis.png', 'mantis'),
      tortoise: new PixelPuppet(els.tortoiseCanvas, './splash/layer-tortoise.png', 'tortoise', { onStomp }),
      yeti: new PixelPuppet(els.yetiCanvas, './splash/layer-yeti.png', 'yeti'),
    };

    this.puppets.tortoise.bindPortrait(els.portraits.sandwich_tortoise);
    this.puppets.yeti.bindPortrait(els.portraits.yogurt_yeti);
    this.puppets.hydra.bindPortrait(els.portraits.boba_basilisk);
    this.puppets.mantis.bindPortrait(els.portraits.melon_mint_mantis);

    window.addEventListener('mousemove', (e) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.targetMouseX = (e.clientX / w) * 2 - 1;
      this.targetMouseY = (e.clientY / h) * 2 - 1;
    });
  }

  /** @param {KB.ArenaId} arenaId */
  setArenaTheme(arenaId) {
    this.els.stage.dataset.arenaMood = arenaId;
    this.envFx.setArenaMood(arenaId);
  }

  /**
   * @param {KB.TitanId} id
   * @param {boolean} [emote=false]
   */
  setFocusedTitan(id, emote = false) {
    const changed = this.focusedTitan !== id;
    this.focusedTitan = id;
    this.els.tortoiseCanvas.classList.toggle('is-focused', id === 'sandwich_tortoise');
    this.els.yetiCanvas.classList.toggle('is-focused', id === 'yogurt_yeti');
    this.els.hydraCanvas.classList.toggle('is-focused', id === 'boba_basilisk');
    this.els.mantisCanvas.classList.toggle('is-focused', id === 'melon_mint_mantis');

    const spotPos =
      id === 'sandwich_tortoise'
        ? '14% 58%'
        : id === 'boba_basilisk'
          ? '34% 46%'
          : id === 'melon_mint_mantis'
            ? '60% 32%'
            : '85% 56%';
    this.els.spotlight.style.setProperty('--spot-pos', spotPos);

    if (emote && changed) {
      if (id === 'sandwich_tortoise') this.puppets.tortoise.triggerEmote();
      else if (id === 'yogurt_yeti') {
        this.puppets.yeti.triggerEmote();
        this.stompShake = 0.65;
        this.envFx.triggerStompShock();
      } else if (id === 'boba_basilisk') this.puppets.hydra.triggerEmote();
      else if (id === 'melon_mint_mantis') this.puppets.mantis.triggerEmote();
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

    this.logo.render(t);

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
    this.els.sky.style.transform = `translate3d(${(-px * 5).toFixed(1)}px, ${(-py * 3 + quakeY * 0.18).toFixed(1)}px, 0) scale(1.05)`;

    // 2. High-altitude wispy twilight cloud canopy strictly in upper sky (`0.18x` parallax)
    this.farCloudScroll = (this.farCloudScroll + step * 0.85) % 100;
    const fcY = (-py * 4.5 + Math.sin(t * 0.42) * 1.6).toFixed(1);
    const fcPx = -px * 0.85;
    this.els.cloudsFarA.style.transform = `translate3d(${(this.farCloudScroll + fcPx).toFixed(2)}%, ${fcY}px, 0)`;
    this.els.cloudsFarB.style.transform = `translate3d(${(this.farCloudScroll - 100 + fcPx).toFixed(2)}%, ${fcY}px, 0)`;

    // 3. Distant atmospheric harbor metropolis skyline (`0.30x` parallax)
    this.els.cityFar.style.transform = `translate3d(${(-px * 11).toFixed(1)}px, ${(-py * 6 + quakeY * 0.32).toFixed(1)}px, 0) scale(1.05)`;

    // 4. Warm golden-violet canyon mist (`0.48x` parallax)
    this.els.canyonMist.style.transform = `translate3d(${(-px * 18 + Math.sin(t * 0.45) * 12).toFixed(1)}px, ${(-py * 8.5).toFixed(1)}px, 0)`;

    // 5. Kaiju-scale 1-point perspective downtown boulevard & plaza (`0.66x` parallax)
    this.els.street.style.transform = `translate3d(${(-px * 24).toFixed(1)}px, ${(-py * 11 + quakeY * 0.86).toFixed(1)}px, 0) scale(1.06)`;

    // 6. Taro Hydra (Boba Basilisk) — left-center plaza
    const hydraFocus = this.focusedTitan === 'boba_basilisk';
    const hf = hydraFocus ? 1 : 0;
    this.puppets.hydra.render(t, step, 1.0 + hf * 0.28, hydraFocus);
    const hydraX = -px * 27 + Math.sin(t * 1.15) * 3.5;
    const hydraY = -py * 12.5 - Math.sin(t * 2.0) * 3.8 - hf * 6 + quakeY * 0.75;
    this.els.hydraCanvas.style.transform = `translate3d(${hydraX.toFixed(1)}px, ${hydraY.toFixed(1)}px, 0) scale(${(1 + hf * 0.045).toFixed(3)})`;

    // 7. Melon-Grove Reaper (Melon Mint Mantis) + 4 Articulated Peppermint-Leaf Wings
    const mantisFocus = this.focusedTitan === 'melon_mint_mantis';
    const mf = mantisFocus ? 1 : 0;
    this.puppets.mantis.render(t, step, 1.0 + mf * 0.28, mantisFocus);
    const emBoost = this.puppets.mantis.emoteEnvelope;
    const hoverX = -px * 30 + Math.cos(t * 1.55) * 8.5;
    const hoverY = -py * 14 + Math.sin(t * 2.45) * 10.5 - mf * 5 - emBoost * 10;
    const mScale = 1 + mf * 0.045;
    this.els.mantisCanvas.style.transform = `translate3d(${hoverX.toFixed(1)}px, ${hoverY.toFixed(1)}px, 0) scale(${mScale.toFixed(3)})`;

    const beatA = Math.sin(t * (28 + emBoost * 16));
    const beatB = Math.cos(t * (28 + emBoost * 16));
    const glide = Math.sin(t * 2.45) * 4;
    this.els.wingHL.style.transform = `translate3d(${(hoverX - 6).toFixed(1)}px, ${(hoverY - 2).toFixed(1)}px, 0) scaleX(-1) rotate(${(18 + beatB * 14 + glide).toFixed(1)}deg) scale(${(0.76 * mScale).toFixed(3)})`;
    this.els.wingFL.style.transform = `translate3d(${(hoverX - 2).toFixed(1)}px, ${(hoverY - 6).toFixed(1)}px, 0) scaleX(-1) rotate(${(-6 - beatA * 16 + glide).toFixed(1)}deg) scale(${(0.86 * mScale).toFixed(3)})`;
    this.els.wingHR.style.transform = `translate3d(${(hoverX + 10).toFixed(1)}px, ${(hoverY + 4).toFixed(1)}px, 0) rotate(${(22 - beatB * 14 + glide).toFixed(1)}deg) scale(${(0.84 * mScale).toFixed(3)})`;
    this.els.wingFR.style.transform = `translate3d(${(hoverX + 6).toFixed(1)}px, ${(hoverY - 4).toFixed(1)}px, 0) rotate(${(-8 + beatA * 17 + glide).toFixed(1)}deg) scale(${(0.98 * mScale).toFixed(3)})`;

    // 8. Banquet Shell (3-Decker Club Sandwich Tortoise) — foreground-left plaza
    const tortFocus = this.focusedTitan === 'sandwich_tortoise';
    const tf = tortFocus ? 1 : 0;
    this.puppets.tortoise.render(t, step, 1.0 + tf * 0.25, tortFocus);
    const tortX = -px * 35 + tf * 6;
    const tortY = -py * 15 - tf * 5 + quakeY;
    this.els.tortoiseCanvas.style.transform = `translate3d(${tortX.toFixed(1)}px, ${tortY.toFixed(1)}px, 0) scale(${(1 + tf * 0.042).toFixed(3)})`;

    // 9. Glacier Parfait (Yogurt Parfait Yeti) — foreground-right plaza
    const yetiFocus = this.focusedTitan === 'yogurt_yeti';
    const yf = yetiFocus ? 1 : 0;
    this.puppets.yeti.render(t, step, 1.0 + yf * 0.25, yetiFocus);
    const yetiX = -px * 36 - yf * 6;
    const yetiY = -py * 15 - yf * 5 + quakeY;
    this.els.yetiCanvas.style.transform = `translate3d(${yetiX.toFixed(1)}px, ${yetiY.toFixed(1)}px, 0) scale(${(1 + yf * 0.042).toFixed(3)})`;

    // 10. Close Foreground Culinary Battle Debris Corners
    this.els.fgLeft.style.transform = `translate3d(${(-px * 50).toFixed(1)}px, ${(-py * 21 + quakeY * 1.15).toFixed(1)}px, 0) scale(1.06)`;
    this.els.fgRight.style.transform = `translate3d(${(-px * 52).toFixed(1)}px, ${(-py * 21 + quakeY * 1.15).toFixed(1)}px, 0) scale(1.06)`;

    this.envFx.render(step, t);
  }
}

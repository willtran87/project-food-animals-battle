// @ts-check
/**
 * What the player sees when the browser takes the graphics away (`src/ui/graphics-guard.js`).
 * It happens when a graphics driver restarts, or a laptop wakes or changes graphics cards. Three.js rebuilds everything
 * if the browser hands the graphics back, but until then the picture is blank while the fight would go on. So the fight
 * pauses, a card says what is happening, and if nothing comes back the card offers a reload.
 */
import { pauseFight } from './away-pause.js';

/** Longest wait for the browser before offering a reload. */
const GIVE_UP_MS = 7000;

/** @param {any} game */
export function guardGraphics(game) {
  /** @type {HTMLCanvasElement} */
  const canvas = game.pixel.canvas;
  /** @type {HTMLElement | null} */
  let card = null;
  let lostAt = 0;
  let watch = 0;

  const fightOnScreen = () => !game.titleMenu.isOpen && !game.coldOpen.active && !game.campaign.isModalOverlayOpen();

  /** @param {boolean} gaveUp */
  const show = (gaveUp) => {
    if (!card) {
      card = document.createElement('div');
      card.className = 'graphics-card';
      card.innerHTML = '<div class="graphics-box" role="alertdialog" aria-label="The picture dropped out"><div class="pause-title"></div><p></p></div>';
      game.hud.root.append(card);
    }
    const state = gaveUp ? 'gave-up' : 'waiting';
    if (card.dataset.state === state) return;
    card.dataset.state = state;
    const box = /** @type {HTMLElement} */ (card.firstElementChild);
    /** @type {HTMLElement} */ (box.children[0]).textContent = 'The picture dropped out';
    /** @type {HTMLElement} */ (box.children[1]).textContent = gaveUp
      ? 'Your browser has not given the graphics back. Reload the page to carry on. Your story progress is saved.'
      : 'Your graphics card stopped for a moment. The fight is paused while it comes back.';
    if (!gaveUp) return;
    const reload = document.createElement('button');
    reload.className = 'pause-link primary';
    reload.textContent = 'Reload the page';
    reload.addEventListener('click', () => location.reload());
    box.append(reload);
    reload.focus();
  };

  const hide = () => {
    card?.remove();
    card = null;
  };

  const tick = () => {
    if (!fightOnScreen()) {
      hide();
      return;
    }
    pauseFight(game);
    show(performance.now() - lostAt > GIVE_UP_MS);
  };

  canvas.addEventListener('webglcontextlost', () => {
    lostAt = performance.now();
    canvas.classList.add('picture-lost');
    clearInterval(watch);
    watch = window.setInterval(tick, 250);
    tick();
  });

  canvas.addEventListener('webglcontextrestored', () => {
    clearInterval(watch);
    // Every shader has to be built again. On the title that can happen in the background, as it did the first time
    if (game.titleMenu.isOpen) {
      canvas.classList.remove('picture-lost');
      Promise.resolve(game._warmPromise).then(() => {
        if (!game.titleMenu.isOpen) return;
        game._shadersWarmed = false;
        game.warmShadersAsync((/** @type {number} */ k) => game.titleMenu.showProgress(k));
      });
      return;
    }
    // In a fight it holds everything up for a moment, so let the card be painted first and keep it up until there is a picture
    setTimeout(() => {
      game.pixel.render(game.scene, 0);
      canvas.classList.remove('picture-lost');
      hide();
    }, 60);
  });
}

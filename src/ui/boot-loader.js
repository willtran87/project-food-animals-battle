// @ts-check
/**
 * Flash-Free Initial Boot & Title Diorama Preload Coordinator (`src/ui/boot-loader.js`).
 * Keeps `#game-canvas` and the 4-way Battle HUD strictly hidden behind `#boot-curtain` while warming
 * 3D WebGL shaders and decoding all 12 Title Diorama pixel-art plates & optical-flow Kaiju sprite sheets,
 * then smoothly dissolves directly into the fully assembled Title Screen (zero 4-way battle flash or pop-in).
 */

import { pauseWhenAway } from './away-pause.js';
import { shouldAutoPlayColdOpen } from './cold-open.js';
import { yieldFrameSafe } from '../core/shader-warmup.js';

/**
 * Parse URL query parameters for initial boot configuration.
 * @param {string} search
 * @param {Record<string, any>} titanSpecs
 * @param {Record<string, any>} arenaSpecs
 */
export function parseInitialBootParams(search, titanSpecs, arenaSpecs) {
  const params = new URLSearchParams(search);
  const qTitan = /** @type {KB.TitanId | null} */ (params.get('titan'));
  /** @type {KB.TitanId} */
  const initialTitan = qTitan && titanSpecs[qTitan] ? qTitan : 'sandwich_tortoise';
  const qArena = /** @type {KB.ArenaId | null} */ (params.get('arena'));
  /** @type {KB.ArenaId} */
  const initialArena = qArena && arenaSpecs[qArena] ? qArena : 'downtown_bayfront';
  const qMode = params.get('mode');
  /** @type {KB.BattleMode} */
  const initialMode =
    qMode === 'campaign' ? 'campaign' : qMode === '1v1' || qMode === 'duel_1v1' ? 'duel_1v1' : 'four_way_ffa';
  const qRival = /** @type {KB.TitanId | null} */ (params.get('rival'));
  const initialRival = qRival && titanSpecs[qRival] && qRival !== initialTitan ? qRival : null;
  const forceTitle = params.get('title') === '1';
  const skipTitle = !forceTitle && (params.get('autostart') === '1' || Boolean(navigator.webdriver));
  /** @type {KB.BattleMode} */
  const menuMode = qMode ? initialMode : 'campaign';
  return {
    muted: params.get('mute') === '1',
    initialTitan,
    initialArena,
    initialMode,
    initialRival,
    skipTitle,
    coldOpen: !skipTitle && shouldAutoPlayColdOpen(search),
    menuMode,
    courseNum: Number(params.get('course')) || 1,
    skipComic: params.get('skipComic') === '1',
  };
}

/**
 * Dismiss `#boot-curtain` immediately (used for WebDriver / early match launch).
 * @param {boolean} [instant=false]
 */
export function dismissBootCurtain(instant = false) {
  if (typeof document === 'undefined') return;
  document.body.classList.remove('boot-curtain-active');
  const curtain = document.getElementById('boot-curtain');
  if (!curtain) return;
  if (instant) {
    curtain.remove();
    return;
  }
  if (curtain.classList.contains('boot-curtain-out')) return;
  curtain.classList.add('boot-curtain-out');
  setTimeout(() => curtain.remove(), 390);
}

/** Screens that are not part of a fight */
const NOT_BATTLE = '#title-screen, #comic-overlay, #campaign-road-modal, #side-story-card';

/**
 * Paint the battle view once under the opaque boot curtain, with every banner, prompt and bar showing. A browser
 * prepares each kind of text, frame and glow the first time it appears, which on a first visit froze the opening
 * second of a fight.
 * @param {HTMLElement} uiRoot @param {HTMLElement | null} canvas
 */
async function paintBattleViewOnce(uiRoot, canvas) {
  const copy = /** @type {HTMLElement} */ (uiRoot.cloneNode(false));
  for (const part of uiRoot.children) if (!part.matches(NOT_BATTLE)) copy.append(part.cloneNode(true));
  for (const el of copy.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.style.display === 'none') el.style.display = '';
    if (el.style.opacity === '0') el.style.opacity = '1';
    el.classList.remove('hidden');
    if (!el.childNodes.length) el.textContent = '8';
  }
  copy.setAttribute('aria-hidden', 'true');
  uiRoot.after(copy);
  const parts = /** @type {HTMLElement[]} */ ([...copy.children]);
  for (const el of parts) if (getComputedStyle(el).display === 'none') el.style.display = 'flex';
  for (const el of canvas ? [...parts, canvas] : parts) {
    // Outranks the page rule that hides the battle behind the curtain and the title
    el.style.setProperty('opacity', '1', 'important');
    el.style.setProperty('visibility', 'visible', 'important');
  }
  try {
    for (let i = 0; i < 6; i++) await yieldFrameSafe();
  } finally {
    copy.remove();
    canvas?.style.removeProperty('opacity');
    canvas?.style.removeProperty('visibility');
  }
}

/**
 * Coordinate initial shader warm-up and Title Diorama asset readiness behind `#boot-curtain`.
 * @param {any} game
 * @param {{ skipTitle: boolean, coldOpen: boolean, initialMode: KB.BattleMode, courseNum: number, skipComic: boolean }} opts
 */
export function runInitialBootSequence(game, opts) {
  const isWebDriver = typeof navigator !== 'undefined' && Boolean(navigator.webdriver);
  pauseWhenAway(game);

  if (opts.skipTitle) {
    game.ensureShadersWarmed();
    game._syncActiveRoster();
    if (opts.initialMode === 'campaign') {
      game.campaign.startCourse(opts.courseNum, opts.skipComic);
    }
    game.pixel.render(game.scene, 1 / 60);
    if (typeof document !== 'undefined') {
      document.body.classList.remove('title-open');
    }
    dismissBootCurtain(true);
    return;
  }

  const barEl = typeof document !== 'undefined' ? document.getElementById('boot-bar-fill') : null;
  const pctEl = typeof document !== 'undefined' ? document.getElementById('boot-pct') : null;
  const statusEl = typeof document !== 'undefined' ? document.getElementById('boot-status') : null;

  /**
   * @param {number} pct
   * @param {string} label
   */
  const setProgress = (pct, label) => {
    const clamped = Math.max(12, Math.min(100, Math.round(pct)));
    if (barEl) barEl.style.width = `${clamped}%`;
    if (pctEl) pctEl.textContent = `${clamped}%`;
    if (statusEl) statusEl.textContent = label;
  };

  const MAX_WAIT_MS = isWebDriver ? 1400 : 6000;
  let dioramaWaitStart = performance.now();

  const tick = () => {
    // If user or test already launched out of Title Menu early, finish immediately
    if (!game.titleMenu?.isOpen) {
      game.ensureShadersWarmed();
      dismissBootCurtain(true);
      return;
    }

    const prog = game.titleMenu.scene.getLoadProgress();
    const dioramaRatio = prog.total > 0 ? prog.loaded / prog.total : 1;
    const pct = 18 + dioramaRatio * 82;
    setProgress(pct, prog.ready ? 'Ready' : `Staging Kaiju Diorama (${prog.loaded}/${prog.total})...`);

    const timedOut = performance.now() - dioramaWaitStart >= MAX_WAIT_MS;
    if (!prog.ready && !timedOut) {
      requestAnimationFrame(tick);
      return;
    }

    setProgress(100, 'Ready');
    game._syncActiveRoster();
    game.titleMenu.scene.update(1 / 60);
    paintBattleViewOnce(game.hud.root, document.getElementById('game-canvas')).catch(() => {}).then(openTitle);
  };

  const openTitle = () => {
    game.titleMenu.el.classList.remove('no-intro-fade');
    if (opts.coldOpen && !game.titleMenu.starting) {
      // The opening film plays between the curtain and the Title Menu; shader warm-up waits so it cannot stutter
      game.coldOpen.playIntro(() => dismissBootCurtain(isWebDriver)).then(warmShaders);
    } else {
      dismissBootCurtain(isWebDriver);
      warmShaders();
    }
  };

  const warmShaders = () => {
    // Kick off non-blocking background WebGL shader warm-up AFTER Title Diorama's WebGL context settles
    // (avoids synchronous GPU-process IPC contention during Title boot while warming battle shaders before Play)
    if (typeof game.warmShadersAsync === 'function' && !game._shadersWarmed) {
      requestAnimationFrame(() => {
        if (game.titleMenu?.isOpen && !game._shadersWarmed) {
          game.warmShadersAsync();
        }
      });
    }
  };

  requestAnimationFrame(tick);
}

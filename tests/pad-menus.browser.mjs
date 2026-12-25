// @ts-check
/** Every menu worked with only a controller in hand, and the controller's motors (`tests/pad-menus.browser.mjs`). Runs with `npm run test:controls`. */
import assert from 'node:assert/strict';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const distSrv = await startDistServer('');
const { browser } = await launchTestBrowser();
/** Standard controller buttons */
const PAD = { A: 0, B: 1, Y: 3, RT: 7, start: 9, up: 12, down: 13, left: 14, right: 15 };

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(60_000);
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const w = /** @type {any} */ (window);
    w.__buzz = [];
    w.__pad = {
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      vibrationActuator: { playEffect: (/** @type {string} */ _kind, /** @type {any} */ o) => (w.__buzz.push(o), Promise.resolve()) },
    };
    navigator.getGamepads = () => /** @type {any} */ ([w.__pad]);
  });
  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&title=1`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => /** @type {any} */ (window).__battle?.game?.titleMenu?.isOpen && !document.getElementById('boot-curtain'));

  /**
   * Press and let go, each seen by the game before going on. The page itself lets go, one frame later: from out here a
   * slow computer would hold the button long enough to repeat.
   * @param {(keyof typeof PAD)[]} names
   */
  const tap = async (...names) => {
    for (const name of names) {
      await page.evaluate(async (b) => {
        const w = /** @type {any} */ (window);
        for (const pressed of [true, false]) {
          w.__pad.buttons[b].pressed = pressed;
          while (w.__battle.game.padMenu._down.has(b) !== pressed) await new Promise(requestAnimationFrame);
        }
      }, PAD[name]);
    }
  };
  /** The highlighted button: its words, without the key it names. A menu may take a moment to fade in. */
  const on = async (wait = true) => {
    if (wait) await page.waitForFunction(() => document.querySelector('.pad-on'));
    return page.evaluate(() => {
      const el = /** @type {HTMLElement | null} */ (/** @type {any} */ (window).__battle.game.padMenu.on);
      if (!el?.classList.contains('pad-on')) return null;
      const copy = /** @type {HTMLElement} */ (el.cloneNode(true));
      copy.querySelectorAll('kbd, .ttc-epithet, strong').forEach((k) => k.remove());
      return (copy.textContent || '').trim();
    });
  };
  /** @template T @param {(g: any) => T} fn @returns {Promise<T>} */
  const ask = (fn) => page.evaluate(`(${fn})(window.__battle.game)`);

  // ---- Title: fighters, difficulty, settings and back
  await tap('right');
  assert.equal(await on(), 'Taro Hydra', 'Left and right must pick the fighter');
  assert.equal(await ask((g) => g.titleMenu.selectedId), 'boba_basilisk');
  for (let i = 0; i < 4 && !['Easy', 'Normal', 'Hard'].includes((await on()) || ''); i++) await tap('down');
  for (let i = 0; i < 3 && (await on()) !== 'Hard'; i++) await tap('right');
  await tap('A');
  assert.deepEqual([await on(), await ask(() => JSON.parse(localStorage.getItem('kaiju-food-battle-tune-iso-v13') || '{}').difficulty)], ['Hard', 2], 'Difficulty must be chosen and kept');
  await tap('up');
  assert.ok(['Story', '1v1 Duel', '4-Way Brawl', 'Practice'].includes((await on()) || ''), 'The modes are above the difficulty');
  await tap('up');
  assert.equal(await on(), 'Taro Hydra', 'Going back up must land on the chosen fighter, whichever plate is nearest');
  await tap('up');
  for (let i = 0; i < 6 && (await on()) !== 'Settings'; i++) await tap('right');
  await tap('A');
  assert.deepEqual([await ask((g) => g.tunePanel.isOpen), await on()], [true, 'Hard'], 'Settings must open on the difficulty in use');
  await tap('left', 'A');
  assert.equal(await page.getAttribute('[data-pick-level="1"]', 'aria-pressed'), 'true', 'The title must follow a difficulty chosen in Settings');
  await tap('down', 'down');
  assert.equal(await on(), 'Music');
  await tap('left', 'left');
  assert.equal(await page.inputValue('#tune-musicVol'), '0.9', 'Left and right must move a slider');
  await tap('B');
  assert.deepEqual([await ask((g) => g.tunePanel.isOpen), await on()], [false, 'Settings'], 'B must go back to the button that opened it');
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 310);
  assert.equal(await on(false), null, 'Touching the mouse must hide the highlight');

  // ---- Into a fight and out again, with no button reaching the titan
  await ask((g) => g.titleMenu.setSelectedMode('duel_1v1'));
  await tap('start');
  await waitForFn(page, () => !(/** @type {any} */ (window).__battle.game.titleMenu.isOpen));
  /** Moves waiting to happen */
  const queued = () => ask((g) => Object.keys(g.input.bufferedUntil).filter((k) => g.input.bufferedUntil[k] > g.input.time));
  await tap('start');
  assert.deepEqual([await ask((g) => g.userPaused), await on()], [true, 'Resume']);
  await tap('RT');
  await tap('down', 'down');
  assert.equal(await on(), 'Settings');
  await tap('up', 'up', 'A');
  assert.deepEqual([await ask((g) => g.userPaused), await queued()], [false, []], 'Buttons pressed in the pause menu must not act in the fight');

  // ---- A key cannot be pressed on a controller, so B has to get out of choosing one
  await tap('start');
  assert.equal(await on(), 'Resume');
  await tap('down', 'down', 'down', 'A');
  assert.equal(await on(), 'RB', 'The Controls screen must open on the controller column');
  await tap('left', 'A');
  assert.match((await page.textContent('#controls-status')) || '', /B cancels/);
  await tap('B');
  assert.deepEqual([await ask((g) => g.tunePanel.controls.waiting), await ask((g) => g.tunePanel.controls.isOpen)], [null, true]);
  await tap('B');
  assert.equal(await on(), 'Controls');
  await tap('B');
  assert.equal(await ask((g) => g.userPaused), false);

  // ---- The motors: blows and falling towers are felt, footsteps and rubble are not, and nothing buzzes for the keyboard
  /** How often the controller buzzed while the player went through this. @param {string} what on the game `g` */
  const buzz = (what) =>
    page.evaluate((code) => {
      const w = /** @type {any} */ (window);
      const g = w.__battle.game;
      g.padMenu.frame();
      w.__buzz.length = 0;
      new Function('g', code)(g);
      g.padMenu.frame();
      return w.__buzz.length;
    }, what);
  await ask((g) => (g.held = true));
  await page.waitForTimeout(400);
  assert.equal(await buzz('g.soulsCam.addShake(0.95)'), 0, 'Footsteps and rubble must not buzz');
  assert.equal(await buzz('g.player.damageTaken += 260'), 1, 'A hard blow must be felt');
  await page.waitForTimeout(400);
  assert.equal(await buzz('g.player.damageTaken += 260; g.padMenu.frame(); g.player.damageDealt += 60'), 1, 'A small blow must not cut a big one short');
  await page.waitForTimeout(400);
  assert.equal(await buzz('g.player.damageDealt += 120'), 1, 'Landing a blow must be felt');
  await page.waitForTimeout(400);
  assert.equal(await buzz('g.player.damageTaken += 5'), 0, 'A burn must not buzz');
  assert.equal(await buzz('g.soulsCam.addShake(1.9)'), 1, 'A falling tower must be felt');
  await page.waitForTimeout(400);
  await page.keyboard.press('ShiftLeft');
  assert.equal(await buzz('g.player.damageTaken += 260'), 0, 'The controller must lie still while the keyboard is in use');
  await ask((g) => (g.held = false));

  // ---- Result: hammering A as the fight ends must not start another one
  await tap('Y');
  await ask((g) => {
    g.rival.hp = 1;
    g.rival.receiveHit({ damage: 900, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: g.player.x, attackerZ: g.player.z, clockTime: 1 });
  });
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.hud.root.classList.contains('ko-concluded'));
  await tap('A');
  assert.equal(await ask((g) => g.rival.isAlive), false, 'A press from the fight must not start a rematch');
  await page.waitForFunction(() => {
    const m = /** @type {any} */ (window).__battle.game.padMenu;
    return m.on?.dataset.act === 'rematch' && performance.now() - m._since > 800;
  });
  await tap('right');
  assert.equal(await on(), 'Tortoise');
  await tap('left', 'A');
  assert.equal(await ask((g) => g.rival.isAlive), true, 'A must start the rematch');

  // ---- A lost story fight: the card can be read and left with the controller
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.campaign.startCourse(1, true);
    B.game.player.hp = 1;
    B.game.player.receiveHit({ damage: 900, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: 0, clockTime: 1 });
  });
  await page.waitForFunction(() => {
    const m = /** @type {any} */ (window).__battle.game.padMenu;
    return m.on?.id === 'camp-fail-retry' && performance.now() - m._since > 600;
  });
  for (let i = 0; i < 3 && (await on()) !== 'Title screen'; i++) await tap('down');
  await tap('A');
  assert.equal(await ask((g) => g.titleMenu.isOpen), true, 'The lost card must lead back to the title');

  // ---- The chapter list: moving through it shows each one, and a double press cannot erase the story
  await ask((g) => {
    g.titleMenu.setSelectedMode('campaign');
    /** @type {HTMLElement} */ (document.getElementById('title-btn-archive')).click();
  });
  await page.waitForFunction(() => {
    const m = /** @type {any} */ (window).__battle.game.padMenu;
    return m.on?.matches('.chap-row.is-picked') && performance.now() - m._since > 600;
  });
  const chapter = () => page.evaluate(() => [document.querySelector('.pad-on')?.className.includes('is-picked'), document.querySelector('.chap-row.is-picked')?.textContent]);
  const before = await chapter();
  await tap(before[1] === (await page.textContent('.chap-row')) ? 'down' : 'up');
  const after = await chapter();
  assert.ok(after[0] === true && after[1] !== before[1], `Moving through the list must show the next chapter: ${before} then ${after}`);
  for (let i = 0; i < 16 && (await on()) !== 'Erase progress'; i++) await tap(i < 12 ? 'down' : 'right');
  assert.equal(await on(), 'Erase progress');
  await tap('A');
  assert.equal(await on(), 'Keep it', 'The harmless answer must be the one highlighted');
  await tap('A');
  assert.equal(await on(), 'Erase progress');
  await tap('A', 'B');
  assert.deepEqual([await on(), await ask((g) => g.campaign.roadModal.classList.contains('hidden'))], ['Erase progress', false], 'B must first take the question back');
  await tap('B');
  assert.equal(await ask((g) => g.campaign.roadModal.classList.contains('hidden')), true, 'B must close the list');

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('Controller menus: title, settings, pause, controls, result, story card, chapter list and vibration all passed.');
} finally {
  await browser.close();
  distSrv.close();
}

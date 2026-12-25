// @ts-check
/** Controls screen in a real browser: changing keys and buttons, and everything on screen that names them (`tests/controls.browser.mjs`). */
import assert from 'node:assert/strict';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const distSrv = await startDistServer('');
const { browser } = await launchTestBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(60_000);
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    /** @type {any} */ (window).__pad = pad;
    navigator.getGamepads = () => /** @type {any} */ ([pad]);
  });
  const load = async () => {
    await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&title=1`, { waitUntil: 'domcontentloaded' });
    await waitForFn(page, () => /** @type {any} */ (window).__battle?.game?.titleMenu?.isOpen && !document.getElementById('boot-curtain'));
  };
  const status = () => page.textContent('#controls-status');
  const label = (/** @type {string} */ id, slot = 0) => page.textContent(`[data-bind="${id}"][data-slot="${slot}"]`);
  const pick = (/** @type {string} */ id, slot = 0) => page.click(`[data-bind="${id}"][data-slot="${slot}"]`);
  /** Is the title still there, with nothing started behind the Controls screen? */
  const undisturbed = () =>
    page.evaluate(() => {
      const g = /** @type {any} */ (window).__battle.game;
      return g.titleMenu.isOpen && !g.coldOpen.active && !g.campaign.active;
    });
  const texts = (/** @type {string} */ sel) => page.$$eval(sel, (els) => els.map((el) => el.textContent));

  // ---- Settings opens and closes by key on the title screen
  await load();
  const settingsOpen = () => page.evaluate(() => /** @type {any} */ (window).__battle.game.tunePanel.isOpen);
  await page.keyboard.press('Backquote');
  assert.equal(await settingsOpen(), true, 'The settings key must work on the title screen');
  await page.keyboard.press('Escape');
  assert.equal(await settingsOpen(), false, 'Esc must close the settings');

  // ---- Keys: these all mean something to the title screen, so none may reach it
  await page.click('#title-btn-controls');
  await page.click('#title-controls-drawer [data-open-controls]');
  await pick('breath');
  await page.keyboard.press('KeyF');
  assert.equal(await status(), '“Breath” is now F. “Grapple and throw” moved to E.');
  await pick('dash', 1);
  await page.keyboard.press('Enter');
  assert.match((await status()) || '', /^Enter is used by menus/);
  assert.equal(await label('dash', 1), 'Add');
  await pick('dash');
  await page.keyboard.press('Escape');
  assert.equal(await label('dash'), 'Space', 'Esc must cancel without a change');
  await pick('heavy', 1);
  await page.keyboard.press('Delete');
  assert.equal(await label('heavy', 1), 'Add', 'Delete must empty the second slot');
  assert.ok(await undisturbed(), 'Keys pressed here must not reach the title screen');

  // ---- Mouse: the press is the choice, not a click on whatever is under it
  await pick('light');
  const reset = await page.locator('[data-ctl="reset"]').boundingBox();
  await page.mouse.click((reset?.x || 0) + 10, (reset?.y || 0) + 10, { button: 'right' });
  assert.deepEqual([await label('light'), await label('heavy')], ['RMB', 'LMB'], 'A right click must swap the mouse buttons');
  await pick('assist', 1);
  const url = page.url();
  const cdp = await page.context().newCDPSession(page);
  const sideButton = async () => {
    for (const type of /** @type {const} */ (['mousePressed', 'mouseReleased'])) await cdp.send('Input.dispatchMouseEvent', { type, x: 800, y: 440, button: 'back', clickCount: 1 });
    await page.waitForTimeout(150);
  };
  await sideButton();
  assert.equal(await label('assist', 1), 'Mouse 4');

  // ---- Controller: A would start the game from the title
  const padButton = async (/** @type {number} */ i) => {
    await page.evaluate((n) => void (/** @type {any} */ (window).__pad.buttons[n].pressed = true), i);
    await page.waitForTimeout(200);
    await page.evaluate((n) => void (/** @type {any} */ (window).__pad.buttons[n].pressed = false), i);
    await page.waitForTimeout(200);
  };
  await pick('assist', -1);
  await padButton(0);
  assert.equal(await status(), '“Companion or herd shield” is now A. “Dash” moved to X.');
  await pick('assist', -1);
  await padButton(9);
  assert.match((await status()) || '', /^Start always pauses/);
  assert.ok(await undisturbed(), 'Controller buttons must not reach the title screen');

  // ---- The guide on the title follows at once, and the choices are still there after a reload
  await page.keyboard.press('Escape');
  assert.deepEqual((await texts('#title-controls-drawer [data-key="breath"], #title-controls-drawer [data-pad="assist"]')), ['F', 'A']);
  await load();
  assert.deepEqual((await texts('#title-controls-drawer [data-key="breath"], #title-controls-drawer [data-pad="assist"]')), ['F', 'A'], 'Changed controls must be kept');

  // ---- In a fight: the new keys act, the HUD names them, and opening the screen pauses
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.titleMenu.close();
    B.game.held = true;
    B.setMode('duel_1v1');
    B.reset();
    B.step(1 / 60, 3, true);
  });
  const heard = (/** @type {string} */ move) => page.evaluate((m) => /** @type {any} */ (window).__battle.game.input.consume(m), move);
  await page.keyboard.press('KeyF');
  assert.deepEqual([await heard('breath'), await heard('clinch')], [true, false], 'F must breathe now, not grapple');
  await sideButton();
  assert.equal(await heard('assist'), true, 'A side button must call the companion');
  assert.equal(page.url(), url, 'A side button with a job must not leave the page');
  assert.deepEqual(await texts('.ability-btn kbd'), ['Space', 'Shift', 'F', 'E', 'R', 'T']);
  const step = (/** @type {number} */ n) => page.evaluate((k) => /** @type {any} */ (window).__battle.step(1 / 60, k, true), n);
  await page.evaluate(() => void (/** @type {any} */ (window).__pad.buttons[4].pressed = true));
  await step(2);
  assert.deepEqual(await texts('.ability-btn kbd'), ['X', 'LB', 'LT', 'Y', 'B', 'A'], 'The HUD must switch to controller buttons');
  await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    w.__pad.buttons[4].pressed = false;
    w.__battle.game.held = false;
    document.querySelector('.pause-link[data-open-controls]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assert.equal(await page.evaluate(() => /** @type {any} */ (window).__battle.game.userPaused), true, 'Opening the Controls screen must pause the fight');
  await page.keyboard.press('Escape');

  // ---- Story text is written with the original keys and shown with the player's
  const first = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.held = true;
    B.game.campaign.startCourse(5, true);
    const text = document.getElementById('camp-obj-leash')?.textContent || '';
    B.step(1 / 60, 30, true);
    return text;
  });
  assert.ok(/ shields your herd$/.test(first) && !first.includes('{'), `The goal panel must name keys before the first step: ${first}`);
  const goal = () => page.evaluate(() => ['camp-obj-leash', 'comic-cutin-sub'].map((id) => document.getElementById(id)?.textContent?.match(/\S+ (?:shields|HERD)/)?.[0]));
  assert.deepEqual(await goal(), ['A shields', '[A] HERD']);
  await page.keyboard.press('KeyY');
  await step(2);
  assert.deepEqual(await goal(), ['T shields', '[T] HERD'], 'Story text must follow the device in use');

  // ---- Reset
  await page.evaluate(() => document.querySelector('.pause-link[data-open-controls]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await page.click('[data-ctl="reset"]');
  assert.deepEqual([await label('breath'), await label('light'), await label('heavy', 1), await label('assist', -1)], ['E', 'LMB', 'K', 'X']);
  assert.ok(await page.isDisabled('[data-ctl="reset"]'));

  // ---- It fits small windows without covering its own buttons
  for (const [width, height] of [[1280, 720], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    await step(2);
    const fit = await page.evaluate(() => {
      const box = /** @type {HTMLElement} */ (document.querySelector('.controls-box')).getBoundingClientRect();
      const groups = /** @type {HTMLElement} */ (document.querySelector('.controls-groups'));
      const wide = [...groups.querySelectorAll('button')].filter((b) => b.scrollWidth > b.clientWidth + 1).length;
      return { in: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight, wide, sideways: groups.scrollWidth > groups.clientWidth + 1 };
    });
    assert.deepEqual(fit, { in: true, wide: 0, sideways: false }, `The Controls screen must fit ${width}x${height}`);
  }

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('Controls screen: keys, mouse, controller, labels, saving and reset all passed.');
} finally {
  await browser.close();
  distSrv.close();
}

// The same screens and all the other menus, with only a controller
await import('./pad-menus.browser.mjs');

// Practice, by keyboard, mouse and controller
await import('./practice.browser.mjs');

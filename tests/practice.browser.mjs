// @ts-check
/** Practice from the title to the way out, by keyboard, mouse and controller (`tests/practice.browser.mjs`). Runs with `npm run test:controls`. */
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
    const w = /** @type {any} */ (window);
    w.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => /** @type {any} */ ([w.__pad]);
  });
  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&title=1`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => /** @type {any} */ (window).__battle?.game?.titleMenu?.isOpen && !document.getElementById('boot-curtain'));
  /** @template T @param {(g: any) => T} fn @returns {Promise<T>} */
  const ask = (fn) => page.evaluate(`(${fn})(window.__battle.game)`);
  /** Is it on screen? @param {string} sel */
  const seen = (sel) => page.locator(sel).isVisible();
  /** Let the game run on its own steps, whatever the speed of this computer. @param {number} n */
  const step = (n) => page.evaluate((k) => /** @type {any} */ (window).__battle.step(1 / 60, k, true), n);

  // ---- The title: every choice can be reached in every window, with a story under way or without
  for (const mode of ['campaign', 'practice']) {
    await page.click(`[data-pick-mode="${mode}"]`);
    for (const [width, height] of [[1920, 1080], [1600, 900], [1366, 768], [1280, 720], [1024, 768], [844, 390], [720, 500], [390, 844]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction((w) => innerWidth === w, width);
      const bad = await page.evaluate(async () => {
        document.querySelector('#title-btn-reset-run')?.classList.remove('nothing-saved');
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
        const all = [...document.querySelectorAll('.title-setup-bar button, .title-setup-bar .title-track')].filter((e) => e.getClientRects().length).map((e) => ({ e, r: e.getBoundingClientRect() }));
        const out = all.filter(({ r }) => r.left < 0 || r.right > innerWidth).map(({ e }) => `${e.textContent?.trim() || e.id} off the screen`);
        for (const [i, a] of all.entries()) {
          for (const b of all.slice(i + 1)) {
            if (a.e.contains(b.e)) continue;
            if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1) out.push(`${a.e.textContent?.trim()} under ${b.e.textContent?.trim()}`);
          }
        }
        return out;
      });
      assert.deepEqual(bad, [], `Title at ${width}x${height}, ${mode}`);
    }
  }
  await page.setViewportSize({ width: 1600, height: 900 });

  // ---- A mode like the others, with a rival to choose
  await page.click('[data-pick-mode="practice"]');
  assert.equal(await page.getAttribute('[data-pick-mode="practice"]', 'aria-pressed'), 'true');
  await page.click('[data-pick-rival="boba_basilisk"]');
  assert.deepEqual([await ask((g) => g.titleMenu.selectedMode), await page.textContent('#title-start-sub')], ['practice', 'vs Taro Hydra'], 'Choosing a rival must not leave practice');
  await page.click('#title-btn-start');
  await waitForFn(page, () => !(/** @type {any} */ (window).__battle.game.titleMenu.isOpen));
  await ask((g) => void (g.held = true));
  await step(2);
  assert.deepEqual(await ask((g) => [g.battleMode, g.rivals.map((/** @type {any} */ r) => r.spec.id), g.practice.drill.id]), ['practice', ['boba_basilisk'], 'still']);
  assert.ok(await seen('.practice-panel'), 'The panel must be on screen');
  assert.equal(await ask((g) => g.minions.pool.filter((/** @type {any} */ m) => m.isAlive && m.owner !== g.player).length), 0, 'The rival must come alone');

  // ---- What the rival does, by key and by mouse
  const chosen = () => page.locator('.prac-chip[aria-pressed="true"]').allTextContents();
  assert.deepEqual(await chosen(), ['Stand still']);
  await page.keyboard.press('KeyY');
  await step(2);
  assert.deepEqual(await chosen(), ['Block']);
  await page.click('[data-prac-drill="grab"]');
  await page.click('.prac-boil');
  await step(2);
  assert.deepEqual([await chosen(), await ask((g) => g.player.boil)], [['Grab', 'Keep your boil full'], 100]);
  assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest('.practice-panel'))), false, 'A clicked choice must not keep the keyboard');
  assert.ok(!(await page.textContent('.prac-tip'))?.includes('{'), 'The tip must name real keys');

  // ---- A hit shows its damage, and the bar fills again
  await page.click('[data-prac-drill="still"]');
  await ask((g) => {
    // The mouse is still over the panel, and a free aim would follow it there
    g.input.lockedOn = true;
    g.rival.x = g.player.x + Math.sin(g.player.yaw) * 15;
    g.rival.z = g.player.z + Math.cos(g.player.yaw) * 15;
    g.rival.yaw = g.player.yaw + Math.PI;
    g.player.startMove('light', g.player.yaw);
  });
  await step(90);
  const hit = await ask((g) => ({ lost: g.rival.spec.maxHp - g.rival.hp, max: g.rival.spec.maxHp, name: g.player.spec.moves.light.name, row: g.practice.streak.dmg }));
  assert.ok(hit.lost > 0 && hit.row > 0);
  const rows = await page.locator('.prac-blow:not(.taken)').allInnerTexts();
  // Wreckage flying about may add a line of its own
  const shown = rows.map((r) => Number(r.split('\n').find((w) => /^\d+$/.test(w))));
  assert.ok(rows.some((r) => r.startsWith(hit.name)), `The panel must name the attack: ${rows}`);
  assert.equal(shown.reduce((a, b) => a + b, 0), hit.lost, `The panel must show the health that was lost: ${rows}`);
  assert.match(await page.innerText('.prac-sum'), new RegExp(`In a row: 1 hit\\s+${hit.row}`), 'Wreckage must not count as a hit in a row');
  await step(420);
  assert.equal(await ask((g) => g.rival.hp), hit.max, 'Health must come back');

  // ---- Enter starts over and keeps the choices
  await page.keyboard.press('Enter');
  await step(2);
  assert.deepEqual([await page.locator('.prac-blow').count(), await chosen(), await ask((g) => g.battleMode)], [0, ['Stand still', 'Keep your boil full'], 'practice']);

  // ---- Everything fits: the panel meets no other panel, in any window
  await ask((g) => {
    for (let i = 0; i < 4; i++) g.practice.blows.push({ mine: i % 2 === 0, name: '230° Club-Tail Whip & Cheddar Mortars', note: 'Broke the armor', dmg: 1234, times: 3, at: i });
    g.practice.streak = { hits: 9, dmg: 3456, over: false };
  });
  for (const [width, height] of [[1600, 900], [1920, 1080], [1280, 720], [1024, 768], [844, 390]]) {
    await page.setViewportSize({ width, height });
    // The game hears of a new size just before it draws the next picture
    await page.waitForFunction((w) => innerWidth === w, width);
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await step(3);
    const clash = await page.evaluate(() => {
      const box = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s)).getBoundingClientRect();
      const p = box('.practice-panel');
      const out = ['.arena-bar', '.top-bar-actions .btn-group', '.hud-left-top .boss-card', '.hud-bottom-left', '.controls-card', '.manual-pill-btn'].filter((s) => {
        const r = box(s);
        return r.width > 0 && r.left < p.right - 1 && p.left < r.right - 1 && r.top < p.bottom - 1 && p.top < r.bottom - 1;
      });
      if (p.left < 0 || p.right > innerWidth || p.bottom > innerHeight) out.push('the edge of the window');
      return out;
    });
    assert.deepEqual(clash, [], `At ${width}x${height} the practice panel must not run into ${clash}`);
  }
  await page.setViewportSize({ width: 1600, height: 900 });

  // ---- With a controller: D-pad up in the fight, rows in the pause menu
  await ask((g) => void (g.held = false));
  const tap = (/** @type {number} */ b) =>
    page.evaluate(async (i) => {
      const w = /** @type {any} */ (window);
      for (const pressed of [true, false]) {
        w.__pad.buttons[i].pressed = pressed;
        while (w.__battle.game.padMenu._down.has(i) !== pressed) await new Promise(requestAnimationFrame);
        // One more, so that the fight has seen it too
        await new Promise(requestAnimationFrame);
      }
    }, b);
  await tap(12);
  assert.equal(await ask((g) => g.practice.drill.id), 'block', 'D-pad up must change what the rival does');
  await tap(9);
  const on = () => page.evaluate(() => document.querySelector('.pad-on')?.textContent || '');
  await page.waitForFunction(() => document.querySelector('.pad-on')?.textContent?.startsWith('Resume'));
  await tap(13);
  await tap(13);
  assert.equal(await on(), 'Rival: blocks');
  await tap(0);
  assert.equal(await on(), 'Rival: quick attacks');
  await tap(13);
  assert.equal(await on(), 'Boil is always full');
  await tap(0);
  assert.equal(await on(), 'Boil fills as usual');
  await tap(12);
  assert.equal(await on(), 'Rival: quick attacks', 'D-pad up must only move the highlight in a menu');
  await tap(1);
  assert.deepEqual(await ask((g) => [g.userPaused, g.practice.drill.id, g.practice.fullBoil]), [false, 'light', false]);

  // ---- Leaving: a duel has no panel, ends for good, and the title remembers where the player was
  await ask((g) => g.openTitleMenu());
  assert.equal(await ask((g) => g.titleMenu.selectedMode), 'practice');
  await ask((g) => {
    g.titleMenu.close();
    g.held = true;
    g.setBattleMode('duel_1v1');
  });
  await step(2);
  assert.equal(await seen('.practice-panel'), false);
  await page.keyboard.press('KeyY');
  await step(2);
  assert.equal(await ask((g) => g.practice.drill.id), 'light', 'The practice key must do nothing in a duel');
  await ask((g) => g.rival.receiveHit({ damage: 99999, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: 0, clockTime: 1 }));
  assert.equal(await ask((g) => g.rival.isAlive), false);

  // ---- Straight from the address bar, the first picture must not be a white flash
  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&autostart=1&mode=practice`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => /** @type {any} */ (window).__battle?.game?.practice?.on && !document.getElementById('boot-curtain'));
  assert.ok((await ask((g) => g.pixel.flash)) <= 1, 'A slow start must not leave the screen white');

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('Practice: title, choices, damage, refill, window sizes, controller and the way out all passed.');
} finally {
  await browser.close();
  distSrv.close();
}

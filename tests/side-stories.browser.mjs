// @ts-check
/** Plays every side story chapter from the opening page to the card at the end (`tests/side-stories.browser.mjs`). */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SIDE_STORY_META } from '../src/campaign/side-save.js';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const shots = process.env.KB_SHOTS || '';
if (shots && !existsSync(shots)) mkdirSync(shots, { recursive: true });
const distSrv = await startDistServer('');
const { browser } = await launchTestBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(20_000);
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&title=1`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => typeof (/** @type {any} */ (window).render_game_to_text) === 'function');
  const text = (/** @type {string} */ sel) => page.$eval(sel, (el) => (el.textContent || '').trim());
  const shot = async (/** @type {string} */ name) => {
    if (shots) await page.screenshot({ path: join(shots, `${name}.jpg`), type: 'jpeg', quality: 80 });
  };

  // ---- Title screen: Story mode follows the picked titan
  await page.click('[data-pick-mode="campaign"]');
  assert.equal(await text('#title-camp-badge'), '0/7 CLEARED');
  for (const [id, meta] of Object.entries(SIDE_STORY_META)) {
    await page.click(`[data-pick-titan="${id}"]`);
    assert.equal(await text('#title-camp-badge'), `${meta.title.toUpperCase()} 0/3`);
    assert.equal(await text('#title-btn-start .tsb-label'), 'BEGIN CHAPTER 1');
    assert.equal(await page.$eval('.title-screen', (el) => /** @type {HTMLElement} */ (el).dataset.mode), 'campaign', 'Picking a titan must stay in Story mode');
    await page.waitForTimeout(shots ? 900 : 0);
    await shot(`title-${id}`);
  }
  await page.click('#title-btn-start');
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.campaign.comic.isOpen);
  assert.equal(await page.evaluate(() => /** @type {any} */ (window).__battle.game.campaign.comic.spread.id), 'side_hydra_1_intro');

  // ---- Every chapter, from the first page to the last
  await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    const g = w.__battle.game;
    g.held = true;
    /** Step the game while keeping the player on their feet. */
    w.run = (/** @type {number} */ secs) => {
      for (let t = 0; t < secs; t += 1 / 30) {
        g.player.hp = Math.max(g.player.hp, g.player.spec.maxHp * 0.8);
        w.__battle.step(1 / 30, 1, false);
      }
    };
    w.snap = () => {
      const c = g.campaign;
      return {
        ...c.serialize(),
        goal: c.elMain.textContent,
        leash: c.elLeash.textContent,
        beacons: c.getObjectiveBeacons().map((/** @type {any} */ b) => b.label),
        rivals: g.rivals.map((/** @type {any} */ r) => r.spec.id),
        player: g.player.spec.id,
        cut: c.cutIn.ttl > 0,
      };
    };
    /** Do what the stage asks for. */
    w.finishStage = () => {
      const c = g.campaign;
      const st = c.stage;
      const from = c.stageIdx;
      const live = () => c.phase === 'combat' && c.stageIdx === from;
      if (st.type === 'smash') {
        for (const b of g.city.buildings.filter((/** @type {any} */ q) => st.kinds.includes(q.kind))) {
          if (!live()) break;
          g.city.cascadeCollapseBuilding(b, 0, 1, 0.04);
          w.run(0.5);
        }
      }
      for (let i = 0; i < 160 && live(); i++) {
        if (st.type === 'wave') for (const m of c._waveMinions) m.receiveHit({ damage: 400, knockX: 0, knockZ: 0, attackerTitan: g.player });
        if (st.type === 'duel') g.rival.receiveHit({ damage: 160, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: g.player.x, attackerZ: g.player.z, clockTime: g.resolver.clockTime });
        if (st.type === 'stand') {
          const at = c._standSpot(st);
          g.player.x = at.x;
          g.player.z = at.z;
        }
        w.run(0.5);
      }
      return !live();
    };
    w.finishPage = () => {
      g.campaign.comic.revealAllPanels();
      g.campaign.comic.advance();
    };
  });
  const snap = () => page.evaluate(() => /** @type {any} */ (window).snap());

  for (const [id, meta] of Object.entries(SIDE_STORY_META)) {
    for (let n = 1; n <= meta.chapters.length; n++) {
      const at = `${id} chapter ${n}`;
      if (n === 1) {
        await page.evaluate((t) => {
          const g = /** @type {any} */ (window).__battle.game;
          g.soulsCam.rotateQuadrant(1);
          g.campaign.startStory(t, 1);
        }, id);
      }
      const turned = await page.evaluate(() => {
        const cam = /** @type {any} */ (window).__battle.game.soulsCam;
        return cam.targetYaw - cam.baseYaw;
      });
      assert.equal(turned, 0, `${at}: must open from the default camera angle`);
      let s = await snap();
      assert.deepEqual([s.comicOpen, s.player, s.side.chapter], [true, id, n], `${at}: must open on its first page`);
      await page.evaluate(() => /** @type {any} */ (window).finishPage());
      await waitForFn(page, () => !(/** @type {any} */ (window).__battle.game.campaign.comic.isOpen));
      const stages = await page.evaluate(() => /** @type {any} */ (window).__battle.game.campaign._stageTotal());
      for (let i = 0; i < stages; i++) {
        await page.evaluate(() => /** @type {any} */ (window).run(1));
        s = await snap();
        assert.equal(s.side.stage, i, `${at}: stage order`);
        assert.ok(s.goal.length > 8 && !/[{}]|NaN|undefined/.test(s.goal), `${at} stage ${i + 1}: goal reads "${s.goal}"`);
        assert.ok(s.cut, `${at} stage ${i + 1}: must open with a line from the cast`);
        if (!['duel', 'hold'].includes(s.side.stageType)) assert.ok(s.beacons.length > 0, `${at} stage ${i + 1}: nothing marks the goal`);
        if (shots) {
          await page.evaluate(() => /** @type {any} */ (window).__battle.step(1 / 60, 1, true));
          await shot(`play-${id}-${n}-${i + 1}`);
        }
        assert.ok(await page.evaluate(() => /** @type {any} */ (window).finishStage()), `${at} stage ${i + 1}: cannot be finished, stuck at ${JSON.stringify(await snap())}`);
      }
      s = await snap();
      assert.equal(s.phase, 'outro_wait', `${at}: must be won after its last stage`);
      assert.ok(s.side.cleared.includes(n), `${at}: must be saved when won`);
      if (shots) {
        await page.evaluate(() => { const w = /** @type {any} */ (window); w.run(1.5); w.__battle.step(1 / 60, 1, true); });
        await shot(`win-${id}-${n}`);
      }
      await page.evaluate(() => /** @type {any} */ (window).run(4));
      s = await snap();
      assert.ok(s.comicOpen && /_outro$/.test(s.comicSpreadId), `${at}: must close on its last page`);
      await page.evaluate(() => /** @type {any} */ (window).finishPage());
      await waitForFn(page, () => /** @type {any} */ (window).snap().side?.cardOpen);
      if (n === 1 || n === meta.chapters.length) await shot(`card-${id}-${n}`);
      if (n < meta.chapters.length) await page.keyboard.press('Enter');
    }
  }
  assert.ok(/STORY COMPLETE/.test(await text('#side-story-card')));
  assert.equal(await page.evaluate(() => /** @type {any} */ (window).__battle.game.campaign.progress.clearedCourses.length), 0, 'Side stories must not touch Banquet’s progress');

  // ---- Losing: the checkpoint brings back the same moment; the Hydra loses if the tortoise goes down
  const retry = await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    const g = w.__battle.game;
    const c = g.campaign;
    c.startStory('melon_mint_mantis', 2, true);
    w.run(0.5);
    w.finishStage();
    g.player.hp = 0;
    g.player.phase = 'ko';
    c.update(1 / 30);
    const failed = c.phase;
    c.handleSpecialKey('Enter');
    const back = { ...w.snap(), standing: g.tortoise.isAlive && g.tortoise.rig.root.visible && g.tortoise.x < 100 };
    c.startStory('boba_basilisk', 3, true);
    w.run(0.5);
    g.tortoise.hp = 0;
    g.tortoise.phase = 'ko';
    c.update(1 / 30);
    return { failed, back, tooMuch: c.phase, stamp: c.failModal.querySelector('.cfm-stamp').textContent };
  });
  assert.equal(retry.failed, 'failed');
  assert.deepEqual([retry.back.phase, retry.back.side.stage, retry.back.rivals, retry.back.standing], ['combat', 1, [], true], 'The checkpoint must bring the tortoise back, standing and not fighting');
  assert.deepEqual([retry.tooMuch, retry.stamp], ['failed', 'TOO MUCH']);

  // ---- Leaving: the title keeps the titan, the chapter list replays, and Banquet's campaign is unchanged
  await page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    g.openTitleMenu();
    g.held = false;
  });
  assert.equal(await text('#title-camp-badge'), 'THREE VOICES 3/3 ★');
  assert.equal(await text('#title-btn-start .tsb-label'), 'REPLAY CHAPTER 1');
  await page.click('#title-btn-archive');
  assert.equal(await page.$$eval('#side-story-card [data-side-act^="play:"]', (els) => els.length), 3);
  await shot('chapter-list');
  await page.click('[data-side-act="read:2"]');
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.campaign.comic.spread?.id === 'side_hydra_2_intro');
  await page.evaluate(() => /** @type {any} */ (window).finishPage());
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.campaign.comic.spread?.id === 'side_hydra_2_outro');
  await page.evaluate(() => /** @type {any} */ (window).finishPage());
  await page.waitForSelector('#side-story-card:not(.hidden)');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#side-story-card.hidden', { state: 'attached' });

  await page.click('#title-btn-reset-run');
  assert.equal(await text('#title-btn-reset-run'), 'Erase this story?');
  await page.click('[data-pick-titan="melon_mint_mantis"]');
  assert.equal(await text('#title-btn-reset-run'), 'Reset story', 'Picking another titan must disarm the reset button');
  await page.click('[data-pick-titan="boba_basilisk"]');
  await page.click('#title-btn-reset-run');
  await page.click('#title-btn-reset-run');
  assert.equal(await text('#title-camp-badge'), 'THREE VOICES 0/3');
  await page.click('[data-pick-titan="melon_mint_mantis"]');
  assert.equal(await text('#title-camp-badge'), 'LAST OF THE ORCHARD 3/3 ★', 'Erasing one story must keep the others');

  await page.click('[data-pick-titan="sandwich_tortoise"]');
  assert.equal(await text('#title-btn-start .tsb-label'), 'BEGIN ISSUE #1');
  await page.click('#title-btn-start');
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.campaign.comic.isOpen);
  const main = await page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    return [g.campaign.serialize().side, g.campaign.courseNum, g.player.spec.id, g.campaign.uiRoot.classList.contains('mode-side-story')];
  });
  assert.deepEqual(main, [undefined, 1, 'sandwich_tortoise', false], 'Banquet’s campaign must start as before');

  assert.deepEqual(errors, [], 'No page errors');
  console.log('Side stories: all 9 chapters play from start to finish');
} finally {
  await browser.close();
  distSrv.close();
}
process.exit(0);

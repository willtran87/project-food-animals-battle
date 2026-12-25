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
    /** The next corner on the way round rocks and standing buildings, so walkers do not need to climb. */
    w.wayTo = (/** @type {number} */ x, /** @type {number} */ z) => {
      const { bounds, staticColliders, buildings } = g.city;
      const boxes = [...staticColliders, ...buildings.filter((/** @type {any} */ b) => !b.destroyed).map((/** @type {any} */ b) => ({ x: b.x, z: b.z, hw: b.w / 2, hd: b.d / 2 }))];
      const S = 4;
      const key = (/** @type {number} */ cx, /** @type {number} */ cz) => cx * 1000 + cz;
      const shut = (/** @type {number} */ cx, /** @type {number} */ cz) => {
        const [px, pz] = [cx * S, cz * S];
        return px < bounds[0] || px > bounds[1] || pz < bounds[2] || pz > bounds[3] || boxes.some((b) => Math.abs(px - b.x) < b.hw + 6 && Math.abs(pz - b.z) < b.hd + 6);
      };
      const from = [Math.round(g.player.x / S), Math.round(g.player.z / S)];
      // Searched from the far end, so the first step found is the next one to take
      const seen = new Map([[key(Math.round(x / S), Math.round(z / S)), 0]]);
      let edge = [[Math.round(x / S), Math.round(z / S)]];
      while (edge.length && !seen.has(key(from[0], from[1]))) {
        /** @type {number[][]} */
        const next = [];
        for (const [cx, cz] of edge) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const k = key(cx + dx, cz + dz);
            const here = cx + dx === from[0] && cz + dz === from[1];
            const close = Math.hypot((cx + dx) * S - x, (cz + dz) * S - z) < 14;
            if (seen.has(k) || (!here && !close && shut(cx + dx, cz + dz))) continue;
            seen.set(k, key(cx, cz));
            next.push([cx + dx, cz + dz]);
          }
        }
        edge = next;
      }
      const step = seen.get(key(from[0], from[1]));
      if (!step || Math.hypot(x - g.player.x, z - g.player.z) < 9) return { x, z };
      const cx = Math.round(step / 1000);
      return { x: cx * S, z: (step - cx * 1000) * S };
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
      const f = c.field;
      const p = g.player;
      const put = (/** @type {number} */ x, /** @type {number} */ z) => Object.assign(p, { x, z, vx: 0, vz: 0 });
      /** Walk there, leaving footprints; the cubs follow. */
      const walk = (/** @type {number} */ x, /** @type {number} */ z) => {
        for (let k = 0; k < 400 && live(); k++) {
          if (Math.hypot(x - p.x, z - p.z) < 5) return;
          const to = w.wayTo(x, z);
          const d = Math.hypot(to.x - p.x, to.z - p.z) || 1;
          put(p.x + ((to.x - p.x) / d) * 1.3, p.z + ((to.z - p.z) / d) * 1.3);
          w.run(1 / 15);
        }
      };
      if (st.type === 'gather') {
        for (const m of g.minions.pool) if (m.campaignTeam === 'enemy') m.receiveHit({ damage: 4000, knockX: 0, knockZ: 0, attackerTitan: p });
        w.run(1.5);
        for (const den of st.dens) {
          walk(den.x, den.z);
          walk(st.at[0], st.at[1]);
          for (let k = 0; k < 10 && live(); k++) w.run(0.5);
        }
      }
      for (let i = 0; i < 260 && live(); i++) {
        if (st.type === 'escort') {
          const gap = f.gapList.find((/** @type {any} */ q) => q.st === st && q.ice < 1);
          if (gap) put(gap.x, gap.z);
          else put(st.shy ? 70 : 42, f.convoy.path.at(f.convoy.lead).z);
          for (const r of g.rivals) Object.assign(r, { x: -40, z: p.z > 0 ? -120 : 80 });
        }
        if (st.type === 'intercept') {
          const k = f.trucks.find((/** @type {any} */ q) => q.state === 'go' && q.x !== undefined);
          if (k) put(k.x, k.z);
        }
        if (st.type === 'search' || st.type === 'vote') {
          const s = f._left().find((/** @type {any} */ q) => q.live !== false);
          if (s) {
            const side = s.x > 0 ? -1 : 1;
            put(s.x + side * 9, s.z);
            p.yaw = Math.atan2(-side, 0);
            if (st.cut2open && p.canAct) p.startMove('light', p.yaw);
          }
        }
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
        // The cars that chirp are only marked while they chirp, so watch for a few seconds
        const marked = ['duel', 'hold'].includes(s.side.stageType) || await page.evaluate(() => {
          const w = /** @type {any} */ (window);
          for (let t = 0; t < 20 && !w.snap().beacons.length; t++) w.run(0.25);
          return w.snap().beacons.length > 0;
        });
        assert.ok(marked, `${at} stage ${i + 1}: nothing marks the goal`);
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
  assert.ok(/Story complete/.test(await text('#side-story-card')));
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
    return { failed, back, tooMuch: c.phase, title: c.failModal.querySelector('.cfm-title').textContent };
  });
  assert.equal(retry.failed, 'failed');
  assert.deepEqual([retry.back.phase, retry.back.side.stage, retry.back.rivals, retry.back.standing], ['combat', 1, [], true], 'The checkpoint must bring the tortoise back, standing and not fighting');
  assert.deepEqual([retry.tooMuch, retry.title], ['failed', 'Too much']);

  // ---- Every checkpoint puts finished stages back the way they were left
  const back = await page.evaluate((stories) => {
    const w = /** @type {any} */ (window);
    const g = w.__battle.game;
    const c = g.campaign;
    const out = [];
    for (const [id, chapters] of stories) {
      for (let n = 1; n <= chapters; n++) {
        c._startChapter(id, n, true);
        const { stages } = c.side.chapter;
        for (let i = 1; i < stages.length; i++) {
          c._startChapter(id, n, true, i);
          w.run(0.3);
          const undone = stages.slice(0, i).flatMap((/** @type {any} */ st) => (st.type === 'search' ? st.spots.filter((/** @type {any} */ q) => q.live !== false && !c.field.spots.get(q).done) : []));
          const broken = c.field.gapList.filter((/** @type {any} */ q) => stages.indexOf(q.st) < i && q.ice < 1);
          const votes = stages.slice(0, i).reduce((/** @type {number} */ sum, /** @type {any} */ st) => sum + (st.type === 'vote' ? st.need : 0), 0);
          const walked = stages[i - 1].type !== 'escort' || c.field.convoy.lead > 60;
          const ok = c.phase === 'combat' && c.stageIdx === i && !undone.length && !broken.length && c.field.votes.size === votes && walked;
          if (!ok) out.push(`${id} ${n}.${i + 1}: ${c.phase} at ${c.stageIdx}, ${undone.length} unsearched, ${broken.length} breaks, ${c.field.votes.size}/${votes} votes`);
        }
      }
    }
    return out;
  }, Object.entries(SIDE_STORY_META).map(([id, m]) => /** @type {[string, number]} */ ([id, m.chapters.length])));
  assert.deepEqual(back, [], 'Checkpoints must restore finished stages');

  // ---- A truck that unloads and a clock that runs out both lose the chapter, and say so
  const late = await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    const g = w.__battle.game;
    const c = g.campaign;
    const out = [];
    for (const [id, n, i] of [['yogurt_yeti', 2, 1], ['melon_mint_mantis', 1, 0]]) {
      c._startChapter(id, n, true, i);
      Object.assign(g.player, { x: 88, z: 86 });
      for (let k = 0; k < 130 && c.phase === 'combat'; k++) w.run(1);
      out.push([c.phase, c.failModal.querySelector('.cfm-title').textContent]);
    }
    return out;
  });
  assert.deepEqual(late, [['failed', 'Too late'], ['failed', 'Too late']]);

  // ---- A normal fight afterwards has its own edges, view and nothing left over
  const plain = await page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    g.campaign.stopCampaign();
    g.city.setArena('downtown_bayfront');
    const left = [g.city.bounds, g.soulsCam.wide, g.campaign.field.flocks.size, g.campaign.field.walls.length];
    g.campaign.startStory('boba_basilisk', 3, true);
    return left;
  });
  assert.deepEqual(plain, [null, 1, 0, 0], 'Story maps must leave nothing behind');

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

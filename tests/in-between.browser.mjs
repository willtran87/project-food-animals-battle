// @ts-check
/**
 * The moments around a fight, in a real browser: starting one, losing the picture, winning, the story's cards and
 * Banquet's chapter screen
 * (`tests/in-between.browser.mjs`).
 */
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
  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0&title=1`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => /** @type {any} */ (window).__battle?.game?.titleMenu?.isOpen && !document.getElementById('boot-curtain'));

  // ---- Starting: while the fight loads, the choices are settled and only cancel answers
  const title = () =>
    page.evaluate(() => {
      const g = /** @type {any} */ (window).__battle.game;
      const m = g.titleMenu;
      return {
        open: m.isOpen,
        starting: m.starting,
        picked: [m.selectedId, m.selectedMode, m.selectedArenaId, m.selectedRivalId].join(),
        film: g.coldOpen.active,
        label: document.querySelector('#title-btn-start .tsb-label')?.textContent,
        key: document.querySelector('#title-btn-start kbd')?.textContent,
      };
    });
  await page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    g.titleMenu.setSelectedMode('duel_1v1', false);
    // Loading that ends when the test says so
    g._shadersWarmed = false;
    g.warmShadersAsync = () => new Promise((done) => void (/** @type {any} */ (window).__loaded = done));
  });
  const before = await title();
  await page.keyboard.press('Enter');
  const loading = await title();
  assert.deepEqual([loading.starting, loading.label, loading.key], [true, 'GETTING READY', 'Esc']);
  for (const key of ['KeyF', 'KeyD', 'KeyN', 'KeyC', 'KeyR', 'KeyH', 'Tab', 'Digit2']) await page.keyboard.press(key);
  await page.evaluate(() => document.querySelectorAll('#title-btn-film, [data-pick-mode], [data-pick-arena], [data-pick-rival]').forEach((el) => /** @type {HTMLElement} */ (el).click()));
  assert.deepEqual(await title(), loading, 'Nothing may change while the fight loads');
  await page.keyboard.press('Escape');
  assert.deepEqual(await title(), before, 'Esc must go back to choosing');
  await page.evaluate(() => /** @type {any} */ (window).__loaded(true));
  await page.waitForTimeout(100);
  assert.equal((await title()).open, true, 'A canceled fight must not start once it has loaded');
  await page.keyboard.press('Enter');
  await page.evaluate(() => /** @type {any} */ (window).__loaded(true));
  await waitForFn(page, () => !(/** @type {any} */ (window).__battle.game.titleMenu.isOpen));

  // ---- The picture drops out: the fight waits, and is still paused when the picture is back
  const picture = () =>
    page.evaluate(() => {
      const g = /** @type {any} */ (window).__battle.game;
      return [g.userPaused, Boolean(document.querySelector('.graphics-card')), document.getElementById('game-canvas')?.classList.contains('picture-lost')];
    });
  assert.deepEqual(await picture(), [false, false, false]);
  await page.evaluate(() => {
    const w = /** @type {any} */ (window);
    w.__gl = w.__battle.game.pixel.renderer.getContext().getExtension('WEBGL_lose_context');
    w.__gl.loseContext();
  });
  await waitForFn(page, () => Boolean(document.querySelector('.graphics-card')));
  assert.deepEqual(await picture(), [true, true, true]);
  await page.evaluate(() => /** @type {any} */ (window).__gl.restoreContext());
  await waitForFn(page, () => !document.querySelector('.graphics-card'));
  assert.deepEqual(await picture(), [true, false, false]);

  // ---- Winning: the whole winner fits between the result banner and the standings
  for (const id of ['boba_basilisk', 'sandwich_tortoise']) {
    const shot = await page.evaluate((titan) => {
      const B = /** @type {any} */ (window).__battle;
      const g = B.game;
      g.userPaused = false;
      g.held = true;
      B.setMode('duel_1v1');
      g.selectPlayerTitan(titan);
      B.reset();
      B.step(1 / 60, 30, true);
      for (const r of g.rivals) r.hp = 0;
      B.step(1 / 60, 420, true);
      const at = (/** @type {number} */ y) => (1 - g.player.rig.root.position.clone().setY(y).project(g.pixel.camera).y) / 2;
      const edge = (/** @type {string} */ sel) => document.querySelector(sel)?.getBoundingClientRect();
      return {
        won: g.player.isAlive && !g.rivals.some((/** @type {any} */ r) => r.isAlive),
        feet: at(0),
        chest: at(11.4),
        zoom: g.pixel.viewHeight,
        banner: (edge('.ko-top-card')?.bottom || 0) / innerHeight,
        dock: (edge('.ko-bottom-dock')?.top || 0) / innerHeight,
      };
    }, id);
    assert.ok(shot.won, `${id} must win`);
    assert.ok(shot.banner > 0 && shot.dock > shot.banner, `Both result panels must show: ${JSON.stringify(shot)}`);
    assert.ok(shot.zoom > 55, `The camera must pull back to fit ${id}: ${JSON.stringify(shot)}`);
    assert.ok(shot.chest > shot.banner + 0.3 && shot.chest < shot.dock, `The middle of ${id} must sit between the panels: ${JSON.stringify(shot)}`);
    assert.ok(shot.feet < 0.9, `${id} must stand near the standings: ${JSON.stringify(shot)}`);
  }

  // ---- A story opens on a page whose pictures are already here
  const story = await page.evaluate(async () => {
    const c = /** @type {any} */ (window).__battle.game.campaign;
    const out = [];
    for (const id of ['sandwich_tortoise', 'yogurt_yeti', 'melon_mint_mantis', 'boba_basilisk']) {
      await c.preloadStory(id);
      out.push([c.preloadStory(id), c.startStory(id), c.comic.isOpen, c.comic.el.querySelectorAll('.art-pending').length].slice(2));
      c.comic.abort();
    }
    return out;
  });
  assert.deepEqual(story, Array(4).fill([true, 0]), 'Every story must open with its first page drawn');

  // ---- The cards: plain words, the player's own keys, and no way out that is not offered
  const card = (/** @type {string} */ sel) =>
    page.evaluate((s) => {
      const el = /** @type {HTMLElement} */ (document.querySelector(`${s}:not(.hidden) .cfm-card`));
      const box = el.getBoundingClientRect();
      return {
        title: el.querySelector('.cfm-title')?.textContent,
        tip: el.querySelector('.cfm-tip')?.textContent || '',
        buttons: [...el.querySelectorAll('.cfm-actions button')].map((b) => b.firstChild?.textContent),
        fits: box.top >= 0 && box.bottom <= innerHeight && el.scrollWidth <= el.clientWidth + 1,
      };
    }, sel);
  const lose = (/** @type {number} */ course, /** @type {string | null} */ checkpoint) =>
    page.evaluate(
      ([n, cp]) => {
        const B = /** @type {any} */ (window).__battle;
        const c = B.game.campaign;
        c.startCourse(n, true);
        B.step(1 / 60, 30, true);
        c.checkpointPhase = cp;
        c._showFailModal();
      },
      /** @type {const} */ ([course, checkpoint])
    );
  for (let n = 1; n <= 7; n++) {
    await lose(n, n === 6 ? 'combat' : null);
    const c = await card('#campaign-fail-modal');
    assert.equal(c.title, 'Banquet Shell is down');
    assert.deepEqual(c.buttons, n === 6 ? ['Carry on', 'Start the course over', 'Title screen'] : ['Try again', 'Title screen']);
    assert.ok(c.fits && c.tip.length > 20 && !/[{}]|TIP|undefined/.test(c.tip), `Course ${n}: ${JSON.stringify(c)}`);
  }
  assert.equal(await page.textContent('#campaign-fail-modal kbd'), 'Enter');
  await lose(4, null);
  assert.equal(await page.textContent('#campaign-fail-modal .cfm-tip kbd'), 'F', 'Tips must name keys as key caps');

  await page.setViewportSize({ width: 1024, height: 640 });
  await lose(6, 'combat');
  assert.ok((await card('#campaign-fail-modal')).fits, 'The longest card must fit a small window');

  // ---- The chapter screen: picking only shows, one gold button, and Enter and Esc do what they say
  const chapters = (/** @type {number} */ cleared, /** @type {number} */ justWon) =>
    page.evaluate(
      ([n, won]) => {
        const nums = Array.from({ length: n }, (_, i) => i + 1);
        const save = { unlockedCourse: Math.min(7, n + 1), clearedCourses: nums, grades: Object.fromEntries(nums.map((i) => [i, 'S'])), bonuses: nums, courseStats: {} };
        localStorage.setItem('wild-harvest-campaign-v1', JSON.stringify(save));
        const c = /** @type {any} */ (window).__battle.game.campaign;
        document.querySelector('#campaign-fail-modal')?.classList.add('hidden');
        /** @type {any} */ (window).__started = [];
        c.startCourse = (/** @type {number} */ num) => /** @type {any} */ (window).__started.push(num);
        if (won) c.courseNum = won;
        if (won) c.lastGrade = { grade: 'A', hpPct: 64, timeSec: 88, destroyed: 17, parries: 3, pensFreed: 2 };
        c.openArchiveModal(won ? 'campaign' : 'title');
      },
      /** @type {const} */ ([cleared, justWon])
    );
  const screen = () =>
    page.evaluate(() => {
      const el = /** @type {HTMLElement} */ (document.querySelector('.campaign-road-card'));
      const box = el.getBoundingClientRect();
      const foot = /** @type {HTMLElement} */ (el.querySelector('.chap-foot')).getBoundingClientRect();
      return {
        open: !document.getElementById('campaign-road-modal')?.classList.contains('hidden'),
        title: el.querySelector('.chap-detail h3')?.textContent || '',
        picked: el.querySelectorAll('.is-picked').length,
        gold: [...el.querySelectorAll('.primary')].map((b) => b.firstChild?.textContent),
        started: /** @type {any} */ (window).__started,
        text: el.innerText,
        fits: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth,
        cut: [...el.querySelectorAll('button, h2, h3')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent),
        overlap: [...el.querySelectorAll('.chap-foot button')].some((b) => b.getBoundingClientRect().bottom > foot.bottom + 1),
      };
    });
  for (const [width, height] of [[1600, 900], [1024, 640], [430, 860]]) {
    await page.setViewportSize({ width, height });
    for (const [cleared, won] of [[0, 0], [4, 0], [4, 4], [7, 7], [7, 0]]) {
      await chapters(cleared, won);
      for (const row of await page.$$('#campaign-road-modal .chap-row')) {
        await row.click();
        const s = await screen();
        const where = `${width}x${height}, ${cleared} cleared, ${s.title}`;
        assert.deepEqual([s.open, s.picked, s.started, s.cut, s.overlap, s.fits], [true, 1, [], [], false, true], where);
        assert.ok(s.gold.length <= 1, `${where}: only one gold button, got ${s.gold}`);
        assert.ok(s.title && !/undefined|NaN|\/\/|CLASSIFIED|DOSSIER/.test(s.text), `${where}: ${s.text}`);
      }
    }
  }
  await page.setViewportSize({ width: 1600, height: 900 });

  await chapters(2, 2);
  assert.deepEqual((await screen()).gold, ['Next: Pruning the Batch']);
  await page.keyboard.press('Enter');
  assert.deepEqual([(await screen()).started, (await screen()).open], [[3], false], 'Enter after a win must start the next course');

  await chapters(2, 0);
  await page.keyboard.press('ArrowUp');
  assert.equal((await screen()).title, 'Course 2: Supply Chain Adjustment', 'The arrow keys must move through the list');
  await page.click('#campaign-btn-reset-progress');
  await page.keyboard.press('Enter');
  assert.ok(await page.$('#campaign-btn-reset-progress'), 'Enter must land on keeping the progress');
  await page.click('#campaign-btn-reset-progress');
  await page.keyboard.press('Escape');
  assert.deepEqual([(await screen()).open, Boolean(await page.$('#campaign-btn-confirm-clear'))], [true, false], 'Esc must only call off the erase');
  assert.ok((await page.evaluate(() => localStorage.getItem('wild-harvest-campaign-v1')))?.includes('[1,2]'), 'Nothing may be erased');
  await page.click('[data-pick="2"]');
  await page.keyboard.press('Enter');
  assert.deepEqual((await screen()).started, [2], 'Enter must play the course that is picked');
  await chapters(2, 0);
  await page.keyboard.press('Escape');
  assert.equal((await screen()).open, false, 'Esc must close the screen');

  assert.deepEqual(errors, []);
  console.log('In-between moments passed: starting, lost picture, winner in view, first story page, story cards and chapter screen.');
} finally {
  await browser.close();
  distSrv.close();
}

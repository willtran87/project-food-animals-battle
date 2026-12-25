// @ts-check
/** Comic page checks: keyboard buttons, closing, art loading and lettering (`tests/comic-pages.browser.mjs`). */
import assert from 'node:assert/strict';
import { COURSE_COMIC_BUNDLES } from '../src/campaign/comic-data-late.js';
import { HYDRA_STORY } from '../src/campaign/side-story-hydra.js';
import { MANTIS_STORY } from '../src/campaign/side-story-mantis.js';
import { YETI_STORY } from '../src/campaign/side-story-yeti.js';
import { launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const distSrv = await startDistServer('');
const { browser } = await launchTestBrowser();

/** @type {any[]} */
const spreads = [
  ...Object.values(COURSE_COMIC_BUNDLES).flatMap((b) => Object.values(b).filter((/** @type {any} */ s) => s?.panels)),
  ...[...YETI_STORY, ...MANTIS_STORY, ...HYDRA_STORY].flatMap((ch) => [ch.intro, ch.outro]),
];
const spreadById = (/** @type {string} */ id) => spreads.find((s) => s.id === id);

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(60_000);
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Hold back the first page's hero art until the test releases it
  /** @type {() => void} */
  let releaseArt = () => {};
  const artHeld = new Promise((ok) => (releaseArt = () => ok(null)));
  await page.route('**/comics/sheet-tortoise-collared.webp', async (r) => {
    await artHeld;
    await r.continue();
  });

  await page.goto(`http://127.0.0.1:${distSrv.port}/?mute=1&coldopen=0`, { waitUntil: 'domcontentloaded' });
  await waitForFn(page, () => typeof (/** @type {any} */ (window).render_game_to_text) === 'function');

  const start = (/** @type {number} */ n, skipIntro = false) =>
    page.evaluate(
      ([num, skip]) => {
        const g = /** @type {any} */ (window).__battle.game;
        g.held = true;
        g.titleMenu?.el?.classList?.add('hidden');
        g.campaign.startCourse(num, skip);
      },
      /** @type {[number, boolean]} */ ([n, skipIntro])
    );
  const state = () =>
    page.evaluate(() => {
      const c = /** @type {any} */ (window).__battle.game.campaign;
      return { open: c.comic.isOpen, idx: c.comic.revealedIdx, zoom: c.comic.focusZoom, auto: c.comic.autoRead, phase: c.phase, active: c.active };
    });
  /** Step the open page; returns the current panel's clock and whether it is waiting for art. @param {number} seconds */
  const step = (seconds) =>
    page.evaluate((s) => {
      const c = /** @type {any} */ (window).__battle.game.campaign;
      for (let t = 0; t < s; t += 1 / 30) c.update(1 / 30);
      return { clock: c.comic._panelTimers[c.comic.revealedIdx] || 0, pending: c.comic.panelEls[c.comic.revealedIdx].classList.contains('art-pending') };
    }, seconds);

  // ---- Art loading: the opening move waits for the drawing, but never forever
  await start(1);
  await page.keyboard.press('Space');
  assert.equal((await state()).idx, 1, 'Space must still turn to the next panel');
  let s = await step(0.5);
  assert.deepEqual([s.pending, s.clock], [true, 0], 'A panel must hold its opening move while its art is loading');
  s = await step(7);
  assert.ok(!s.pending && s.clock > 0, 'A panel must stop waiting for art that never arrives');
  releaseArt();
  await waitForFn(page, () => /** @type {any} */ (window).__battle.game.campaign.comic.layers.allReady());

  // ---- Keyboard: a button reached with Tab does its own job
  await start(1);
  await page.focus('#comic-btn-zoom');
  const zoomBefore = (await state()).zoom;
  await page.keyboard.press('Space');
  let st = await state();
  assert.ok(st.zoom !== zoomBefore && st.idx === 0, 'Space on a focused Focus Panel button must toggle it, not turn the panel');
  await page.focus('#comic-btn-next');
  await page.keyboard.press('Enter');
  assert.equal((await state()).idx, 1, 'Enter on a focused Next button must advance exactly one panel');
  await page.click('#comic-btn-auto');
  const autoAfterClick = (await state()).auto;
  await page.keyboard.press('Space');
  st = await state();
  assert.deepEqual([st.idx, st.auto], [2, autoAfterClick], 'After a mouse click, Space must turn the panel and leave the clicked button alone');
  await page.focus('[data-comic-act="skip"]');
  await page.keyboard.press('Enter');
  await waitForFn(page, () => !(/** @type {any} */ (window).__battle.game.campaign.comic.isOpen));

  // ---- Leaving while a page is closing must not run the old page's follow-up
  const beginClosing = () =>
    page.evaluate(() => {
      const c = /** @type {any} */ (window).__battle.game.campaign.comic;
      c.revealAllPanels();
      c.advance();
      return c._closing;
    });
  await start(1);
  assert.equal(await beginClosing(), true, 'The last panel must start closing the page');
  await page.evaluate(() => /** @type {any} */ (window).__battle.game.campaign.stopCampaign());
  await page.waitForTimeout(450);
  st = await state();
  assert.deepEqual([st.active, st.phase, st.open], [false, 'inactive', false], 'Quitting while a page closes must stay quit');
  await start(1);
  assert.equal(await beginClosing(), true);
  await start(2);
  await page.waitForTimeout(450);
  st = await state();
  assert.deepEqual([st.phase, st.open], ['intro_comic', true], 'A page opened while another closes must stay open');

  // ---- The closing page's art is fetched during the fight
  await start(1, true);
  const missing = await page.evaluate((outro) => {
    const L = /** @type {any} */ (window).__battle.game.campaign.comic.layers;
    return outro.panels.flatMap((/** @type {any} */ p) => L.shotKeys(p.shot)).filter((/** @type {string} */ k) => !L.imgs[k]);
  }, /** @type {any} */ (COURSE_COMIC_BUNDLES)[1].outro);
  assert.deepEqual(missing, [], 'The outro page must be loading before the fight ends');

  // ---- Lettering on every page: names whole, nothing over the caption, key characters visible
  /** @type {string[]} */
  const problems = [];
  for (const spread of spreads) {
    const found = await page.evaluate((sp) => {
      const g = /** @type {any} */ (window).__battle.game;
      const c = g.campaign.comic;
      c.open(sp, g, () => {}, { ctaLabel: 'Next' });
      c.revealAllPanels();
      /** @type {string[]} */
      const out = [];
      c.panelEls.forEach((/** @type {HTMLElement} */ el, /** @type {number} */ i) => {
        const cap = el.querySelector('.comic-caption')?.getBoundingClientRect();
        for (const b of el.querySelectorAll('.comic-balloon')) {
          const r = b.getBoundingClientRect();
          const tag = b.querySelector('.comic-balloon-speaker');
          if (tag && (tag.scrollWidth > tag.clientWidth + 1 || tag.getBoundingClientRect().right > r.right + 1)) out.push(`panel ${i + 1}: name cut off "${tag.textContent}"`);
          const top = (tag || b).getBoundingClientRect().top;
          if (cap && top < cap.bottom - 2 && r.left < cap.right && r.right > cap.left) out.push(`panel ${i + 1}: balloon over the caption`);
        }
      });
      return out;
    }, spread);
    problems.push(...found.map((f) => `${spread.id} ${f}`));
  }
  assert.deepEqual(problems, []);

  for (const [id, idx, who] of /** @type {Array<[string, number, string]>} */ ([['issue_1_intro', 1, 'cubLayout'], ['issue_5_outro', 0, 'heroLayout']])) {
    const covered = await page.evaluate(
      ({ sp, i, at }) => {
        const g = /** @type {any} */ (window).__battle.game;
        g.campaign.comic.open(sp, g, () => {}, { ctaLabel: 'Next' });
        g.campaign.comic.revealAllPanels();
        const el = g.campaign.comic.panelEls[i];
        const p = el.getBoundingClientRect();
        const x = p.left + p.width * at.x;
        const y = p.top + p.height * (at.bottomY - at.scaleH / 2);
        return Array.from(el.querySelectorAll('.comic-balloon'), (/** @type {Element} */ b) => b.getBoundingClientRect()).some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom);
      },
      { sp: spreadById(id), i: idx, at: spreadById(id).panels[idx].shot[who] }
    );
    assert.equal(covered, false, `${id} panel ${idx + 1}: a balloon hides the ${who} character`);
  }

  assert.deepEqual(errors, []);
  console.log(`[comic-pages] Keyboard, closing, art loading and lettering on ${spreads.length} pages passed.`);
} finally {
  await browser.close();
  distSrv.close();
}

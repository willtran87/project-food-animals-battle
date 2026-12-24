// @ts-check
/** Playwright Story Campaign & 3D Comic verification (`tests/campaign.browser.mjs`). */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { clickVisible, launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const shotDir = process.env.KB_SHOT_DIR || '';
const hasShotDir = Boolean(shotDir);
const distSrv = await startDistServer(shotDir);
const url = `http://127.0.0.1:${distSrv.port}/?mute=1&title=1`;

const { browser } = await launchTestBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const click = (/** @type {string} */ s) => clickVisible(page, s);
  const waitModal = () =>
    waitForFn(page, () => {
      const el = document.getElementById('campaign-road-modal');
      return Boolean(el && !el.classList.contains('hidden'));
    });
  const snap = async (/** @type {string} */ name) => {
    if (!shotDir) return;
    const wasHeld = await page.evaluate(() => {
      const g = /** @type {any} */ (window).__battle?.game;
      const prev = Boolean(g?.held);
      if (g) g.held = true;
      return prev;
    });
    try {
      await page.screenshot({ path: join(shotDir, name), animations: 'disabled', timeout: 60000 });
    } finally {
      await page.evaluate((prev) => {
        const g = /** @type {any} */ (window).__battle?.game;
        if (g) g.held = prev;
      }, wasHeld);
    }
  };
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  console.log('[campaign] Course 1: Title & Issue #1 Opening...');
  page.setDefaultTimeout(120_000);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(page, () => typeof /** @type {any} */ (window).render_game_to_text === 'function');
  await page.evaluate(() => {
    /** @type {any} */ (window).__battle.game.held = true;
  });

  const campSelected = await page.$eval('#title-mode-campaign', (el) => el.classList.contains('selected'));
  assert.equal(campSelected, true, 'Title Menu should pre-select Story Campaign mode');
  if (shotDir) {
    await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.titleMenu?.scene?.getLoadProgress?.().ready));
    await page.evaluate(() => /** @type {any} */ (window).__battle?.game?.titleMenu?.scene?.update?.(1 / 60));
    await snap('00-title-story-campaign.png');
  }

  await clickVisible(page, '#title-btn-start');
  await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.campaign?.comic?.layers?.allReady()));
  if (shotDir) await page.waitForTimeout(160);

  let state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.mode, 'campaign');
  assert.equal(state.arena.id, 'atoll_proving_ground');
  assert.equal(state.player.id, 'sandwich_tortoise');
  assert.equal(state.campaign?.comicOpen, true, 'Opening Issue #1 comic spread must appear on Campaign launch');
  assert.equal(state.campaign?.comicSpreadId, 'issue_1_intro');
  assert.equal(state.campaign?.comicPanelIdx, 0);

  // Verify 3D diorama pixels actually rendered onto all 4 comic panel canvases (non-blank!)
  const nonBlankPanels = await page.evaluate(() => {
    const canvases = Array.from(document.querySelectorAll('#comic-overlay .comic-panel-canvas'));
    return canvases.map((c) => {
      const cv = /** @type {HTMLCanvasElement} */ (c);
      const ctx = cv.getContext('2d');
      if (!ctx) return false;
      const data = ctx.getImageData(120, 90, 80, 60).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 16) sum += data[i] + data[i + 1] + data[i + 2];
      return sum > 1500;
    });
  });
  assert.deepEqual(nonBlankPanels, [true, true, true, true], 'All 4 opening comic panels must contain rendered 3D pixel art');

  // Reveal Panels 2, 3, and 4 sequentially & verify Tier 1 (focal 60Hz) + Tier 2 (revealed sibling ~15Hz ambient loop) animate live!
  await clickVisible(page, '#comic-btn-next');
  const livingMotionCheck = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const canvases = /** @type {HTMLCanvasElement[]} */ (Array.from(document.querySelectorAll('#comic-overlay .comic-panel-canvas')));
    const sampleHash = (/** @type {HTMLCanvasElement} */ cv) => {
      const ctx = cv.getContext('2d');
      if (!ctx) return '';
      const d = ctx.getImageData(40, 40, 220, 180).data;
      let acc = 0;
      for (let i = 0; i < d.length; i += 28) acc = (acc * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0;
      return String(acc);
    };
    const p0Before = sampleHash(canvases[0]);
    const p1Before = sampleHash(canvases[1]);
    for (let k = 0; k < 6; k++) {
      B.game.campaign.update(1 / 25);
    }
    const p0After = sampleHash(canvases[0]);
    const p1After = sampleHash(canvases[1]);
    return { siblingMoved: p0Before !== p0After, focalMoved: p1Before !== p1After };
  });
  assert.equal(livingMotionCheck.focalMoved, true, 'Active focal comic panel must actively animate 3D characters & camera');
  assert.equal(livingMotionCheck.siblingMoved, true, 'Previously revealed sibling panel must continue subtle ambient living loop');
  const replyText = await page.$eval('.comic-panel[data-panel-idx="1"] .comic-reply-balloon', (el) => el.textContent || '');
  assert.ok(replyText.includes('Handler Sato'), `Panel 2 must render Sato reply balloon, got: ${replyText}`);
  const topText = await page.$eval('.comic-panel[data-panel-idx="1"] .comic-panel-top', (el) => el.textContent || '');
  assert.ok(topText.includes('Vance') && topText.includes('Pip'), `Panel 2 must keep Vance's balloon at the top, clear of Pip, got: ${topText}`);
  await clickVisible(page, '#comic-btn-auto');
  const autoActive = await page.$eval('#comic-btn-auto', (el) => el.classList.contains('active'));
  assert.equal(autoActive, true, 'Auto-Read [A] toggle button must activate .active state');
  await clickVisible(page, '#comic-btn-auto');

  await clickVisible(page, '#comic-btn-next');
  await clickVisible(page, '#comic-btn-next');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.campaign.comic._panelTimers[3] += 0.50;
    B.game.campaign.update(1 / 30);
  });
  if (shotDir) await page.waitForTimeout(220);
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicPanelIdx, 3, 'Comic spread must advance to Panel 4 of 4');
  await snap('01-issue1-opening-comic.png');

  // Click final CTA ("RELEASE CRADLE LOCKS") -> wait for 200ms live un-crop transition -> drop into Phase 1!
  await clickVisible(page, '#comic-btn-next');
  await page.waitForTimeout(250);
  await page.evaluate((drawShot) => {
    const B = /** @type {any} */ (window).__battle;
    if (B.game.hud.helpVisible) B.game.hud.toggleHelp();
    B.step(1 / 60, 38, false);
    B.step(1 / 60, 1, drawShot);
  }, hasShotDir);

  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicOpen, false);
  assert.equal(state.campaign?.phase, 'facilities');
  assert.equal(state.campaign?.cutInActive, true, 'Handler Sato live comic cut-in must slide in at Phase 1 start');
  await snap('02-course1-atoll-proving-ground.png');

  // 2. Verify solo player combat works in Phase 1 (zero living rival Titans!) & demolish 6 target structures
  const afterFacilities = JSON.parse(
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      const g = B.game;
      g.input.inject({ action: 'light' });
      B.step(1 / 60, 4, false);
      // Demolish 6 Mock Blocks / Substations across the proving range
      for (let i = 0; i < 6; i++) {
        const bld = g.city.buildings[i];
        g.city.damageArea(bld.x, bld.z, 10.0, 3, 320);
      }
      B.step(1 / 60, 15, false);
      return /** @type {any} */ (window).render_game_to_text();
    })
  );
  assert.equal(afterFacilities.campaign?.phase, 'minions', 'Demolishing 6 facilities must advance to Phase 2 Prototype Batch Pruning');
  const enemyPrototypes = afterFacilities.minions.filter((/** @type {any} */ m) => m.id !== 'butterback' && m.hp > 0);
  assert.equal(enemyPrototypes.length, 3, 'Phase 2 must release 3 captured foreign prototype Mini-Titans');

  // 3. Cull 1 prototype -> verify Herd Empathy Hesitation anomaly comic cut-in fires!
  const afterFirstCull = JSON.parse(
    await page.evaluate((drawShot) => {
      const B = /** @type {any} */ (window).__battle;
      const wave = B.game.campaign._waveMinions;
      wave[0].receiveHit({ damage: 999, knockX: 0, knockZ: -8, attackerTitan: B.game.player });
      B.step(1 / 60, 6, false);
      B.step(1 / 60, 1, drawShot);
      return /** @type {any} */ (window).render_game_to_text();
    }, hasShotDir)
  );
  assert.equal(afterFirstCull.campaign?.phase, 'minions');
  assert.equal(afterFirstCull.campaign?.cutInActive, true, 'Culling first juvenile prototype must trigger Empathy Anomaly cut-in');
  // A long title must sit on one line, clear of the goal panel above it
  const banner = await page.evaluate(async () => {
    /** @type {any} */ (window).__battle.game.hud.showStandoffBanner('REFUSAL OF HARVEST ROUTING', 'Hold {grapple}');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const [goal, box, title] = ['campaign-obj-hud', 'standoff-banner', 'standoff-title'].map((id) => document.getElementById(id)?.getBoundingClientRect() || new DOMRect());
    return { gap: box.top - goal.bottom, titleH: title.height };
  });
  assert.ok(banner.gap >= 0 && banner.titleH < 60, `Banner must clear the goal panel: ${JSON.stringify(banner)}`);
  const leashText = await page.$eval('#camp-obj-leash', (el) => el.textContent || '');
  assert.ok(leashText.includes('98.1%'), `Expected neural leash anomaly warning, got: ${leashText}`);
  await snap('03-course1-empathy-cutin.png');

  // Cull remaining 2 prototypes -> verify Phase 3 Captive Boreal Specimen (`yogurt_yeti`) slams down for 1v1!
  const afterAllCulled = JSON.parse(
    await page.evaluate((drawShot) => {
      const B = /** @type {any} */ (window).__battle;
      for (const m of B.game.campaign._waveMinions) {
        if (m.isAlive) m.receiveHit({ damage: 999, knockX: 0, knockZ: -8, attackerTitan: B.game.player });
      }
      B.step(1 / 60, 14, false);
      B.step(1 / 60, 1, drawShot);
      return /** @type {any} */ (window).render_game_to_text();
    }, hasShotDir)
  );
  assert.equal(afterAllCulled.campaign?.phase, 'specimen_boss', 'Culling prototype brood must launch Phase 3 Captive Specimen 1v1');
  assert.equal(afterAllCulled.rival.id, 'yogurt_yeti');
  assert.ok(afterAllCulled.rival.hp > 1000 && afterAllCulled.rival.hp < afterAllCulled.rival.maxHp, 'Captive calibration specimen should spawn at 65% HP');
  await snap('04-course1-phase3-specimen-1v1.png');

  // 4. Defeat Captive Boreal Specimen -> verify Closing 3-Panel Escalation Comic Spread (`issue_1_outro`) & Strategic Dossier!
  const afterBossKo = JSON.parse(
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.rival.receiveHit({
        damage: 5000,
        armorDamage: 300,
        balanceDamage: 100,
        knockX: 0,
        knockZ: -18,
        attackerX: B.game.player.x,
        attackerZ: B.game.player.z,
        clockTime: B.game.resolver.clockTime,
      });
      B.step(1 / 60, 198, false);
      return /** @type {any} */ (window).render_game_to_text();
    })
  );
  assert.equal(afterBossKo.campaign?.comicOpen, true, 'Defeating Phase 3 specimen must open Issue #1 Closing Comic Spread');
  assert.equal(afterBossKo.campaign?.comicSpreadId, 'issue_1_outro');

  // Reveal Panel 2 (`freeze_recon` spy satellite) & step past 0.55s shutter lock, then reveal Panel 3 (`war_map` escalation)!
  await clickVisible(page, '#comic-btn-next');
  const reconFrozen = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    for (let k = 0; k < 14; k++) {
      B.game.campaign.update(0.05);
      if (B.game.campaign.comic._frozenWorldFrames[1]) break;
    }
    return Boolean(B.game.campaign.comic._frozenWorldFrames[1]);
  });
  assert.equal(reconFrozen, true, 'Orbital spy-satellite panel (freeze_recon) must snap and freeze its monochrome 3D world print at 0.55s');

  await clickVisible(page, '#comic-btn-next');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.campaign.comic._panelTimers[2] += 1.15;
    B.game.campaign.update(1 / 30);
  });
  if (shotDir) await page.waitForTimeout(220);
  await snap('05-issue1-closing-triptych.png');

  // Advance to 7-Course Ministry Strategic Escalation Dossier
  await clickVisible(page, '#comic-btn-next');
  const dossierState = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(dossierState.campaign?.dossierOpen, true, 'Closing comic CTA must open the 7-Course Strategic Escalation Dossier');
  assert.equal(dossierState.campaign?.unlockedCourse, 2, 'Clearing Course 1 must unlock Course 2');
  const certText = await page.$eval('#campaign-yield-cert', (el) => (el.textContent || '').trim());
  assert.ok(certText.includes('RAZED'), `Expected Yield Cert card to show RAZED metric chip, got: ${certText}`);
  const castBadges = await page.$$eval('#campaign-cast-strip .dcs-badge', (els) => els.length);
  const castIntel = await page.$eval('#campaign-cast-strip .dcs-intel', (el) => (el.textContent || '').trim());
  const castTextC1 = await page.$eval('#campaign-cast-strip', (el) => (el.textContent || '').trim());
  assert.equal(castBadges, 5, 'Dossier Cast Status Strip must render all 5 cast status badges');
  assert.ok(castIntel.includes('★ INTEL:'), `Expected Dossier Cast Strip to show ★ INTEL counter, got: ${castIntel}`);
  assert.ok(castTextC1.includes('BY YOUR SIDE'), `Expected Pip to show BY YOUR SIDE after Course 1, got: ${castTextC1}`);
  const lockedCard5 = await page.$eval('.campaign-issue-item[data-pick-course="5"]', (el) => el.textContent || '');
  assert.ok(!lockedCard5.includes('Refusal of Harvest Routing'), 'Locked Issue #5 must redact future spoiler title');
  assert.ok(lockedCard5.includes('CLASSIFIED DIRECTIVE'), `Locked Issue #5 must show classified placeholder, got: ${lockedCard5}`);
  const tapeBtns = await page.$$('[data-play-tape]');
  assert.ok(tapeBtns.length >= 1, 'Cleared Course 1 in Dossier must render [▶ PLAY LOG] button');
  const yccTapeBtn = await page.$('#campaign-yield-cert .ycc-log [data-play-tape="c1"]');
  assert.ok(yccTapeBtn, 'Yield Cert card .ycc-log must include [▶ PLAY LOG] tape button for Course 1');
  await clickVisible(page, '#campaign-cast-strip .dcs-badge[data-cast-key="sato"]');
  const satoC1Bio = await page.$eval('#campaign-cast-detail', (el) => el.textContent || '');
  assert.ok(!satoC1Bio.includes('snow is free') && !satoC1Bio.includes('Sealed Vault 01'), `Course 1 Sato bio must stay spoiler-free, got: ${satoC1Bio}`);
  await clickVisible(page, '#campaign-cast-strip .dcs-badge[data-cast-key="pip"]');
  const pipBio = await page.$eval('#campaign-cast-detail', (el) => el.textContent || '');
  assert.ok(pipBio.includes('BUTTERBACK-07') || pipBio.includes('Pip'), `Clicking Pip badge must open Dossier bio card, got: ${pipBio}`);
  assert.equal(await page.$$eval('#campaign-cast-strip .dcs-badge', (els) => els.length), 5, '5 cast badges must remain intact with bio open');
  await snap('06-strategic-escalation-dossier.png');

  // 5. Click "Deploy Course 2" from the Strategic Dossier & verify Course 2 linear siege (`coastal_agro_port`)
  console.log('[campaign] Courses 2..4: Port Siege, Hatchery & Bridge...');
  await clickVisible(page, '#campaign-btn-next-course');
  await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.campaign?.comic?.layers?.allReady()));
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.courseNum, 2);
  assert.equal(state.arena.id, 'coastal_agro_port');
  assert.equal(state.campaign?.comicSpreadId, 'issue_2_intro');
  await clickVisible(page, '[data-comic-act="skip"]');

  const c2Cleared = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    for (const bld of g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'seawall_gate')) {
      g.city.damageArea(bld.x, bld.z, 12.0, 3, 420);
    }
    B.step(1 / 60, 12, false);
    const enforcerDeployed = g.yeti.isAlive && g.rivals.includes(g.yeti);
    for (const bld of g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'desalination_tower')) {
      g.city.damageArea(bld.x, bld.z, 16.0, 3, 620);
    }
    if (g.yeti.isAlive) {
      g.yeti.receiveHit({
        damage: 5000,
        armorDamage: 300,
        balanceDamage: 100,
        knockX: 0,
        knockZ: -14,
        attackerX: g.player.x,
        attackerZ: g.player.z,
        clockTime: g.resolver.clockTime,
      });
    }
    for (const m of g.campaign._waveMinions) {
      if (m.isAlive) m.receiveHit({ damage: 999, knockX: 0, knockZ: -8, attackerTitan: g.player });
    }
    B.step(1 / 60, 138, false);
    return { enforcerDeployed, text: JSON.parse(/** @type {any} */ (window).render_game_to_text()) };
  });
  assert.equal(c2Cleared.enforcerDeployed, true, 'Breaching Course 2 Seawall must deploy the Boreal Port Enforcer mini-boss');
  assert.equal(
    c2Cleared.text.campaign?.comicSpreadId,
    'issue_2_outro',
    'Clearing Course 2 towers, Port Enforcer & guards must open Issue #2 Outro'
  );

  // 6. Verify Course 3 (`subterranean_hatchery` 8 Cloning Vats + Pattern Doubt cut-in) & Course 4 (`dmz_strait_bridge` 1v1 Reaper)
  const c3And4Check = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    B.startCampaign(true, 3);
    const c3Arena = g.city.arenaId;
    const vats = g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'cloning_vat');
    for (let i = 0; i < 3; i++) g.city.damageArea(vats[i].x, vats[i].z, 12.0, 3, 450);
    B.step(1 / 60, 9, false);
    const doubtShown = g.campaign._hesitationShown;

    B.startCampaign(true, 4);
    const c4Arena = g.city.arenaId;
    const c4Rivals = g.rivals.map((/** @type {any} */ r) => r.spec.id);
    return { c3Arena, vatCount: vats.length, doubtShown, c4Arena, c4Rivals };
  });
  assert.equal(c3And4Check.c3Arena, 'subterranean_hatchery');
  assert.equal(c3And4Check.vatCount, 8);
  assert.equal(c3And4Check.doubtShown, true, 'Smashing 3 cloning vats must trigger Pattern Doubt Mint-Sprouts cut-in');
  assert.equal(c3And4Check.c4Arena, 'dmz_strait_bridge');
  assert.deepEqual(c3And4Check.c4Rivals, ['melon_mint_mantis']);

  // 7. Course 5 (`capital_processing_citadel`): Interactive `[T]` Collar-Break Frame-Shatter & `[T]` Herd Shield Rally (zero devour!)
  console.log('[campaign] Courses 5..7: Collar Shatter, Railyard & Green Ark...');
  await page.evaluate(() => {
    /** @type {any} */ (window).__battle.startCampaign(false, 5);
  });
  await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.campaign?.comic?.layers?.allReady()));
  await clickVisible(page, '#comic-btn-next');
  await clickVisible(page, '#comic-btn-next');
  // Now on Panel 3 (`revealedIdx === 2`): interactive `[T] REFUSE HARVEST & SHIELD YOUNG`
  const promptText5 = await page.$eval('.comic-panel.active-panel .comic-interactive-prompt', (el) => el.textContent || '');
  assert.ok(promptText5.includes('REFUSE HARVEST'), `Expected interactive [T] mutiny prompt on Issue #5 Panel 3, got: ${promptText5}`);
  await page.keyboard.press('KeyT');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.campaign.comic._panelTimers[3] += 0.42;
    B.game.campaign.update(1 / 30);
  });
  const shattered5 = await page.$eval('.comic-panel[data-panel-idx="2"]', (el) => el.classList.contains('shattered'));
  assert.equal(shattered5, true, 'Pressing [T] on Issue #5 Panel 3 must shatter the comic panel border');
  const ledgerText5 = await page.$eval('.comic-ledger-bar', (el) => el.textContent || '');
  assert.ok(ledgerText5.includes('SEVERED (FREE)'), `Issue #5 Panel 4 reveal must flip ledger chip, got: ${ledgerText5}`);
  if (shotDir) await page.waitForTimeout(220);
  await snap('07-issue5-collar-shatter.png');
  await clickVisible(page, '#comic-btn-next');
  await page.waitForTimeout(240);

  const herdShieldCheck = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    g.player.hp = Math.round(g.player.spec.maxHp * 0.28);
    const hpBefore = g.player.hp;
    const alliesBefore = g.minions.pool.filter((/** @type {any} */ m) => m.owner === g.player && m.isAlive).length;
    g.input.inject({ action: 'assist' });
    B.step(1 / 60, 4, true);
    const alliesAfter = g.minions.pool.filter((/** @type {any} */ m) => m.owner === g.player && m.isAlive).length;
    return {
      collarSevered: g.campaign.collarSevered,
      healed: g.player.hp > hpBefore + 100,
      alliesBefore,
      alliesAfter,
    };
  });
  assert.equal(herdShieldCheck.collarSevered, true);
  assert.equal(herdShieldCheck.healed, true, '[T] Herd Shield must heal Banquet Shell');
  assert.equal(herdShieldCheck.alliesBefore, 2, 'Course 5 must spawn 2 freed multi-species Herd Juveniles allied with Banquet Shell');
  assert.equal(herdShieldCheck.alliesAfter, 2, '[T] Herd Shield must NEVER devour allied juveniles even at low HP');

  // 8. Course 6 (`wasteland_ark_railyard`): Staggered `1v2` Coalition Gauntlet (never 4-way!)
  const c6Check = await page.evaluate((drawShot) => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    B.startCampaign(true, 6);
    const initialRivals = g.rivals.length;
    g.mantis.hp = Math.round(g.mantis.spec.maxHp * 0.45);
    B.step(1 / 60, 11, false);
    B.step(1 / 60, 1, drawShot);
    const staggeredRivals = g.rivals.map((/** @type {any} */ r) => r.spec.id);
    return { arena: g.city.arenaId, initialRivals, staggeredRivals };
  }, hasShotDir);
  assert.equal(c6Check.arena, 'wasteland_ark_railyard');
  assert.equal(c6Check.initialRivals, 1);
  assert.deepEqual(c6Check.staggeredRivals, ['melon_mint_mantis', 'yogurt_yeti'], 'Course 6 must escalate to a staggered 1v2');
  await snap('08-course6-staggered-1v2.png');

  // 9. Course 7 (`green_ark_blastgates`): Geothermal Umbilicals, Taro Hydra, Interactive `[F]` Bulkhead Hold & Post-Human Dawn!
  await page.evaluate(() => {
    /** @type {any} */ (window).__battle.startCampaign(true, 7);
  });
  const c7BattleCheck = await page.evaluate((drawShot) => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    const umbs = g.city.buildings.filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon');
    for (const u of umbs) g.city.damageArea(u.x, u.z, 15.0, 3, 620);
    B.step(1 / 60, 11, false);
    B.step(1 / 60, 1, drawShot);
    const hydraToppled = g.basilisk.phase === 'toppled';
    return { arena: g.city.arenaId, umbCount: umbs.length, hydraToppled };
  }, hasShotDir);
  assert.equal(c7BattleCheck.arena, 'green_ark_blastgates');
  assert.equal(c7BattleCheck.umbCount, 2);
  assert.equal(c7BattleCheck.hydraToppled, true, 'Severing both Geothermal Ark Umbilicals must stagger and topple Taro Hydra');
  await snap('09-course7-green-ark-gates.png');

  const bulkheadEntered = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    g.basilisk.receiveHit({
      damage: 5000,
      armorDamage: 300,
      balanceDamage: 100,
      knockX: 0,
      knockZ: -18,
      attackerX: g.player.x,
      attackerZ: g.player.z,
      clockTime: g.resolver.clockTime,
    });
    B.step(1 / 60, 18, false);
    return g.campaign.phase;
  });
  assert.equal(bulkheadEntered, 'bulkhead_hold', 'Defeating Taro Hydra must trigger the live 3.5s Nursery Bulkhead Hold climax');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    const g = B.game;
    g.player.x = 38.0;
    g.player.z = -56.0;
    B.step(1 / 60, 480, false);
  });
  await waitForFn(page, () => Boolean(/** @type {any} */ (window).__battle?.game?.campaign?.comic?.layers?.allReady()));
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicSpreadId, 'issue_7_epilogue');

  // Press `[F]` on Epilogue Panel 1 (`WEDGE SHELL UNDER NURSERY BULKHEAD`) -> step through Dead Control Room, T.A.B.S. Cursor & Dawn!
  const promptText7 = await page.$eval('.comic-panel.active-panel .comic-interactive-prompt', (el) => el.textContent || '');
  assert.ok(promptText7.includes('NURSERY BULKHEAD'), `Expected interactive [F] bulkhead prompt on Issue #7 Epilogue, got: ${promptText7}`);
  await page.keyboard.press('KeyF');
  await clickVisible(page, '#comic-btn-next');
  await clickVisible(page, '#comic-btn-next');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.campaign.comic._panelTimers[3] += 2.45;
    B.game.campaign.update(1 / 30);
  });
  if (shotDir) await page.waitForTimeout(160);
  const borderlessDawn = await page.$eval('.comic-panel[data-panel-idx="3"]', (el) => el.classList.contains('borderless-dawn'));
  assert.equal(borderlessDawn, true, 'Final Post-Human Dawn panel must render with borderless-dawn full-bleed framing');
  if (shotDir) {
    await snap('10-issue7-epilogue-dawn.png');
  }

  // 7. Complete Epilogue -> Post-Human Chronicle Dossier -> Verify Partial & Full Comic Archive + Progress Reset!
  console.log('[campaign] Dossier, Comic Archive & Progress Reset...');
  await click('#comic-btn-next');
  await waitModal();
  // Courses 1, 2, and 7 were cleared (`unlockedCourse = 7` -> 7 Intros + 3 Outros = 10 unlocked spreads; Course 4 Outro still locked)
  const partialReadAllText = await page.$eval('#campaign-btn-read-all', (el) => (el.textContent || '').trim());
  assert.ok(partialReadAllText.includes('(10)'), `Expected 10 spreads unlocked after clearing [1,2,7], got: ${partialReadAllText}`);
  const c4OutroBtn = await page.$('[data-read-comic="4:outro"]');
  assert.equal(c4OutroBtn, null, 'Unbeaten Course 4 must keep its Outro Comic locked');

  // Now mark remaining Courses 3, 4, 5, 6 cleared to verify full 7/7 completion state (14/14 spreads unlocked)
  await page.evaluate(() => {
    localStorage.setItem(
      'wild-harvest-campaign-v1',
      JSON.stringify({ unlockedCourse: 7, clearedCourses: [1, 2, 3, 4, 5, 6, 7] })
    );
  });

  // Return to Title Menu and verify `7/7 CLEARED ★` + `[C] Comic Archive & Chapters`
  await click('#campaign-btn-return-title');
  if (shotDir) await page.waitForTimeout(240);
  const titleBadge7 = await page.$eval('#title-camp-badge', (el) => (el.textContent || '').trim());
  assert.ok(titleBadge7.includes('7/7'), `Expected 7/7 CLEARED badge on Title Menu, got: ${titleBadge7}`);
  if (shotDir) {
    await page.evaluate(() => /** @type {any} */ (window).__battle?.game?.titleMenu?.scene?.update?.(1 / 60));
    await snap('11-title-campaign-complete.png');
  }

  // Open Comic Archive from Title Menu and verify all 14 spreads & cleared Issue #4 Outro Reader (`Reveal All` + `Comic Archive [Esc]`)
  await click('#title-btn-archive');
  await waitModal();
  const fullReadAllText = await page.$eval('#campaign-btn-read-all', (el) => (el.textContent || '').trim());
  assert.ok(fullReadAllText.includes('(14)'), `Expected all 14 spreads unlocked after 7/7 clear, got: ${fullReadAllText}`);
  const archiveBadge7 = await page.$('.dcs-badge.is-archive');
  assert.ok(archiveBadge7, 'SATO / T.A.B.S. cast badge must use .is-archive memorial styling at 7/7 clear');
  const finaleTxt = await page.$eval('#campaign-finale-banner', (el) => el.textContent || '');
  assert.ok(finaleTxt.includes('HYDRA-00'), `7/7 Finale Banner must summarize Hydra-00 fate, got: ${finaleTxt}`);
  await snap('12-comic-archive-dossier.png');

  await click('[data-read-comic="4:outro"]');
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicOpen, true);
  assert.equal(state.campaign?.comicSpreadId, 'issue_4_outro');
  await click('#comic-btn-reveal-all');
  if (shotDir) await page.waitForTimeout(240);
  const allRevealedCount = await page.$$eval('#comic-overlay .comic-panel.revealed', (els) => els.length);
  assert.equal(allRevealedCount, 3, 'Reveal All in Archive Reader must reveal every panel on the spread');
  await snap('13-archive-reader-reveal-all.png');
  await click('#comic-btn-exit-archive');
  await waitModal();

  // Verify `Read All Unlocked Comics (14)` chains Issue #1 Intro -> Issue #1 Outro + Prev Spread navigation
  await click('#campaign-btn-read-all');
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicSpreadId, 'issue_1_intro');
  await click('#comic-btn-next');
  await click('#comic-btn-next');
  await click('#comic-btn-next');
  await click('#comic-btn-next');
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicSpreadId, 'issue_1_outro', 'Archive playlist must advance into Issue #1 Outro without starting combat');
  await click('#comic-btn-prev-spread');
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.campaign?.comicSpreadId, 'issue_1_intro', 'Prev Spread button must return to previous spread');
  await click('#comic-btn-exit-archive');
  await waitModal();

  // Verify C4 (`HELD IN PEN 04`), C5 (`UNMUZZLED`), and legacy save compatibility render Dossier cleanly
  await page.evaluate(() => {
    localStorage.setItem('wild-harvest-campaign-v1', JSON.stringify({ unlockedCourse: 5, clearedCourses: [1, 2, 3, 4] }));
  });
  await click('#campaign-btn-close-archive');
  await click('#title-btn-archive');
  await waitModal();
  const c4CastText = await page.$eval('#campaign-cast-strip', (el) => el.textContent || '');
  assert.ok(c4CastText.includes('HELD IN PEN 04'), `Expected PIP HELD IN PEN 04 at C4 clear, got: ${c4CastText}`);

  await page.evaluate(() => {
    localStorage.setItem('wild-harvest-campaign-v1', JSON.stringify({ unlockedCourse: 6, clearedCourses: [1, 2, 3, 4, 5] }));
  });
  await click('#campaign-btn-close-archive');
  await click('#title-btn-archive');
  await waitModal();
  const c5CastText = await page.$eval('#campaign-cast-strip', (el) => el.textContent || '');
  assert.ok(c5CastText.includes('UNMUZZLED'), `Expected GLACIER-04 UNMUZZLED at C5 clear, got: ${c5CastText}`);
  await click('#campaign-cast-strip .dcs-badge[data-cast-key="glacier"]');
  const c5GlacierBio = await page.$eval('#campaign-cast-detail', (el) => el.textContent || '');
  assert.equal(c5GlacierBio.includes('alongside Reaper'), false, 'C5 Glacier bio must not spoil Reaper reunion');
  await click('#campaign-cast-strip .dcs-badge[data-cast-key="pip"]');
  const c5PipBio = await page.$eval('#campaign-cast-detail', (el) => el.textContent || '');
  assert.equal(c5PipBio.includes('Green Ark spring'), false, 'C5 Pip bio must not spoil Green Ark spring');

  await page.evaluate(() => {
    localStorage.setItem('wild-harvest-campaign-v1', JSON.stringify({ unlockedCourse: 7, clearedCourses: [1, 2, 3, 4, 5, 6] }));
  });
  await click('#campaign-btn-close-archive');
  await click('#title-btn-archive');
  await waitModal();
  await click('#campaign-cast-strip .dcs-badge[data-cast-key="sato"]');
  const c6SatoBio = await page.$eval('#campaign-cast-detail', (el) => el.textContent || '');
  assert.ok(c6SatoBio.includes('Nursery Deck'), 'C6 Sato bio must describe Nursery Deck quarantine');
  assert.equal(c6SatoBio.includes('claimed Dr. Sato') || c6SatoBio.includes('0 BPM'), false, 'C6 Sato bio must not spoil Course 7 0 BPM reveal');

  await page.evaluate(() => {
    localStorage.setItem('wild-harvest-campaign-v1', JSON.stringify({ unlockedCourse: 4, clearedCourses: [1, 2, 3] }));
  });
  await click('#campaign-btn-close-archive');
  await click('#title-btn-archive');
  await waitModal();
  const legacyText = await page.$eval('#campaign-road-modal', (el) => el.textContent || '');
  assert.ok(!legacyText.includes('undefined') && !legacyText.includes('NaN'), 'Legacy save Dossier must never render undefined/NaN');
  const legacyBadges = await page.$$eval('#campaign-cast-strip .dcs-badge', (els) => els.length);
  assert.equal(legacyBadges, 5, 'Legacy save Dossier must render 5 cast badges safely');

  // Test two-step `Clear Progress / New Run` -> `Clear Save Only` & verify Title Screen resets to `0/7 CLEARED` / `BEGIN ISSUE #1`
  await click('#campaign-btn-reset-progress');
  await click('#campaign-btn-confirm-clear');
  const readAllAfterClear = await page.$eval('#campaign-btn-read-all', (el) => (el.textContent || '').trim());
  assert.ok(readAllAfterClear.includes('(1)'), `After clearing save, only Issue #1 Opening (1 spread) should remain unlocked, got: ${readAllAfterClear}`);
  await click('#campaign-btn-close-archive');
  const titleBadge0 = await page.$eval('#title-camp-badge', (el) => (el.textContent || '').trim());
  const startLabel0 = await page.$eval('#title-btn-start .tsb-label', (el) => (el.textContent || '').trim());
  assert.equal(titleBadge0, '0/7 CLEARED');
  assert.equal(startLabel0, 'BEGIN ISSUE #1');
  if (shotDir) {
    await page.evaluate(() => /** @type {any} */ (window).__battle?.game?.titleMenu?.scene?.update?.(1 / 60));
    await snap('14-title-after-reset.png');
  }

  // Test `Restart Game (Issue #1)` full restart action from Archive Dossier
  await click('#title-btn-archive');
  await click('#campaign-btn-reset-progress');
  await click('#campaign-btn-confirm-new-run');
  state = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(state.mode, 'campaign');
  assert.equal(state.campaign?.courseNum, 1);
  assert.equal(state.campaign?.unlockedCourse, 1);
  assert.deepEqual(state.campaign?.clearedCourses, []);
  assert.equal(state.campaign?.comicSpreadId, 'issue_1_intro');

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);
  console.log('PASS: Complete 7-Course Campaign, Layered HD Pixel-Art Comics, Comic Archive Reader & Full Progress Reset verified!');
} finally {
  await browser.close();
  distSrv.close();
}

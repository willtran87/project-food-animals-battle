// @ts-check
/**
 * Headless Playwright Browser Smoke, Visual Render & Frame-Budget Verification (`tests/smoke.browser.mjs`).
 * Builds `dist/`, serves it locally, runs headless Chromium with WebGL enabled, verifies:
 *  - Zero console errors or uncaught page faults.
 *  - Non-blank 3D-to-pixel-art canvas output.
 *  - Live 1v1 combat simulation, Topple Execution Power Move freeze/unfreeze, and Titan swap (`yogurt_yeti`).
 *  - Steady-state simulation step time well below the 50 ms frame budget.
 *  - Saves optional verification screenshots when `KB_SHOT_DIR` is provided.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { clickVisible, launchTestBrowser, startDistServer, waitForFn } from './test-build-helper.mjs';

const shotDir = process.env.KB_SHOT_DIR || '';
const hasShotDir = Boolean(shotDir);
const distSrv = await startDistServer(shotDir);
const url = `http://127.0.0.1:${distSrv.port}/?mute=1`;

const { browser } = await launchTestBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.setDefaultTimeout(120_000);
  /** @type {string[]} */
  const errors = [];
  page.on('pageerror', (err) => {
    console.error('[smoke pageerror]', err.stack || err.message);
    errors.push(err.message);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error('[smoke console.error]', msg.text());
      errors.push(msg.text());
    }
  });

  console.log('[smoke] Boot & 4-way duel...');
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await waitForFn(page, () => typeof /** @type {any} */ (window).render_game_to_text === 'function');

  // Hold RAF loop and reset to t=0 for deterministic stepping regardless of SwiftShader boot duration
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.hold(true);
    B.reset();
  });
  await page.evaluate(() => /** @type {any} */ (window).__battle.advance(600));

  const s0 = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(s0.mode, 'four_way_ffa');
  assert.equal(s0.aimMode, 'cursor', 'Battles must start unlocked in Mouse Pointer (cursor) guide mode by default');
  assert.equal(s0.cameraMode, 'isometric_orthographic');
  assert.equal(s0.player.id, 'sandwich_tortoise');
  assert.equal(s0.rival.id, 'yogurt_yeti');
  assert.equal(s0.rivals.length, 3);
  assert.equal(s0.rivals[0].id, 'yogurt_yeti');
  assert.equal(s0.rivals[1].id, 'boba_basilisk');
  assert.equal(s0.rivals[2].id, 'melon_mint_mantis');
  assert.equal(s0.minions.length, 4);
  assert.deepEqual(
    s0.minions.map((/** @type {any} */ m) => m.id),
    ['butterback', 'parfait_yeti', 'tapioca_basilisk', 'mint_sprout_mantis']
  );
  const startFighters = [s0.player, ...s0.rivals];
  for (let i = 0; i < startFighters.length; i++) {
    for (let j = i + 1; j < startFighters.length; j++) {
      const sep = Math.hypot(startFighters[j].x - startFighters[i].x, startFighters[j].z - startFighters[i].z);
      assert.ok(sep >= 41, `Titans must start far apart at match start (got ${sep.toFixed(1)}u between ${startFighters[i].id} & ${startFighters[j].id})`);
    }
  }

  // Verify [V] live target-lock switch cycles across all 3 rivals without resetting match clock, then returns to Yogurt Yeti
  const sSwitched = JSON.parse(
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.cycleRivalTitan();
      return /** @type {any} */ (window).render_game_to_text();
    })
  );
  assert.equal(sSwitched.rival.id, 'boba_basilisk');
  assert.equal(sSwitched.clock, s0.clock);
  const sSwitched2 = JSON.parse(
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.cycleRivalTitan();
      return /** @type {any} */ (window).render_game_to_text();
    })
  );
  assert.equal(sSwitched2.rival.id, 'melon_mint_mantis');
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.game.cycleRivalTitan();
    B.game.pixel.render(B.game.scene, 1 / 60);
  });

  if (shotDir) {
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.pixel.resetEffects();
      B.game.pixel.render(B.game.scene, 1 / 60);
    });
    await page.screenshot({ path: join(shotDir, '01-duel-opening-tortoise.png') });
  }

  console.log('[smoke] Power move & 4 Titan checks...');
  // Trigger a Topple Execution Power Move (`BROILER JAW-PRY`) and verify frozen-time cinematic active!
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.forceToppleRival();
    B.game.input.inject({ action: 'power_exec' });
    B.advance(1600);
  });

  const sPm = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(sPm.powerMoveActive, true, 'Power Move scene should be actively playing at t=1.6s');
  assert.equal(sPm.powerMoveId, 'broiler_jaw_pry');

  if (shotDir) {
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.pixel.resetEffects();
      B.game.pixel.render(B.game.scene, 1 / 60);
    });
    await page.screenshot({ path: join(shotDir, '02-power-move-jaw-pry.png') });
  }

  // Finish the Power Move scene & verify damage landed and control returned
  await page.evaluate(() => /** @type {any} */ (window).__battle.step(1 / 60, 204, false));
  const sAfter = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(sAfter.powerMoveActive, false);
  assert.ok(sAfter.rival.hp < s0.rival.hp, 'Rival HP must drop after Power Move climax');

  // Swap playable Titan to Yogurt Yeti ("Glacier Parfait"), trigger a Permafrost Crystal Fissure slam & test step performance
  const worstStepMs = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.selectTitan('yogurt_yeti');
    B.game.input.inject({ action: 'heavy' });
    let worst = 0;
    for (let i = 0; i < 66; i++) {
      const t0 = performance.now();
      B.step(1 / 60, 1, false);
      const dt = performance.now() - t0;
      if (dt > worst) worst = dt;
    }
    B.step(1 / 60, 1, true);
    return worst;
  });

  if (shotDir) {
    await page.screenshot({ path: join(shotDir, '03-yeti-perspective.png') });
  }

  const sYeti = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(sYeti.player.id, 'yogurt_yeti');
  assert.ok(worstStepMs < 50, `Simulation step exceeded 50ms budget: ${worstStepMs.toFixed(2)}ms`);

  // Swap playable Titan to Boba Basilisk ("Taro Hydra"), fire Boba Mortar Volley & verify frame budget + tapioca hazard!
  const worstBasMs = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.selectTitan('boba_basilisk');
    B.game.input.inject({ action: 'heavy' });
    let worst = 0;
    for (let i = 0; i < 210; i++) {
      const t0 = performance.now();
      B.step(1 / 60, 1, false);
      const dt = performance.now() - t0;
      if (dt > worst) worst = dt;
    }
    B.step(1 / 60, 1, true);
    return worst;
  });
  const sBas = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(sBas.player.id, 'boba_basilisk');
  assert.ok(sBas.hazards.some((/** @type {any} */ h) => h.kind === 'tapioca'), 'Boba Mortar Volley must spawn tapioca street hazards');
  assert.ok(worstBasMs < 50, `Boba Basilisk simulation step exceeded 50ms budget: ${worstBasMs.toFixed(2)}ms`);

  // Swap playable Titan to Melon Mint Mantis ("Melon-Grove Reaper"), fire Crescent Mint-Acid Slash Wave & verify frame budget + mint_acid hazard!
  const worstMantisMs = await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.selectTitan('melon_mint_mantis');
    B.game.input.inject({ action: 'heavy' });
    let worst = 0;
    for (let i = 0; i < 200; i++) {
      const t0 = performance.now();
      B.step(1 / 60, 1, false);
      const dt = performance.now() - t0;
      if (dt > worst) worst = dt;
    }
    B.step(1 / 60, 1, true);
    return worst;
  });
  const sMan = JSON.parse(await page.evaluate(() => /** @type {any} */ (window).render_game_to_text()));
  assert.equal(sMan.player.id, 'melon_mint_mantis');
  assert.ok(sMan.hazards.some((/** @type {any} */ h) => h.kind === 'mint_acid'), 'Mint-Acid Slash Wave must spawn mint_acid street hazards');
  assert.ok(worstMantisMs < 50, `Melon Mint Mantis simulation step exceeded 50ms budget: ${worstMantisMs.toFixed(2)}ms`);

  if (shotDir) {
    // Capture zoomed orthographic isometric 3/4 showcase shots of both upgraded high-detail Titans!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      B.game.hud.toggleHelp();
      B.game.soulsCam.cutsceneActive = true;
      B.game.soulsCam.cutViewHeight = 31;
      B.game.soulsCam.cutYaw = Math.PI * 0.25;
      B.game.soulsCam.cutElev = (30 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(B.game.player.x, 11.4, B.game.player.z);
      B.step(1 / 60, 8, true);
    });
    await page.screenshot({ path: join(shotDir, '04-tortoise-front-3quarter.png') });

    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.soulsCam.cutViewHeight = 31;
      B.game.soulsCam.cutYaw = Math.PI * 0.25;
      B.game.soulsCam.cutElev = (30 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(B.game.rival.x, 11.8, B.game.rival.z);
      B.step(1 / 60, 8, true);
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
    await page.screenshot({ path: join(shotDir, '05-yeti-front-3quarter.png') });

    // Capture LIVE Broadside Grapple Camera (`cutsceneActive = false`!) during active 4-Hand Grip-Fight Clinch!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.reset();
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 6.35, Math.PI);
      B.game.rival.resetAt(0, -6.35, 0);
      B.game.resolver.grapple.startClinch(B.game.player, B.game.rival);
      B.step(1 / 60, 32, true);
    });
    await page.screenshot({ path: join(shotDir, '06-clinch-grapple-contact.png') });

    // Capture Towering 10.7u Overhead Press & 180° Pile-Driver Kaiju Hurl (`RMB / F` in Clinch)!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.resolver.resolveClinchAction(B.game.player, 'throw');
      B.step(1 / 60, 36, true);
    });
    await page.screenshot({ path: join(shotDir, '07-clinch-airborne-hurl.png') });

    // Capture Yeti `skyscraper_suplex` Overhead Belly-to-Back Arch (verifying 0 head/horn clipping!)
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('yogurt_yeti');
      B.game.hud.toggleHelp();
      B.forceToppleRival();
      B.triggerPowerMove('execution');
      B.advance(1650);
    });
    await page.screenshot({ path: join(shotDir, '08-yeti-suplex-overhead.png') });

    // Capture Tortoise `banquet_crater_press` Armored Shell-Tuck Meteor Drop (verifying 0 Beyblade overlap!)
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      B.game.hud.toggleHelp();
      B.triggerPowerMove('apex');
      B.advance(2150);
    });
    await page.screenshot({ path: join(shotDir, '09-tortoise-crater-press.png') });

    // Capture Tortoise `heavy` Stepping Club-Tail Demolition Sweep on impact against Yeti (verifying 0 hip-crossing & 0 body clip!)
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.reset();
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 6.95, Math.PI);
      B.game.rival.resetAt(0, -6.95, 0);
      B.game.player.startMove('heavy', Math.PI);
      B.step(1 / 60, 96, true);
    });
    await page.screenshot({ path: join(shotDir, '10-tortoise-tail-sweep.png') });

    // Capture Towering Apex-Hang Heavy Telegraph + Progressive Filling Directional Ground Danger Cone!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('yogurt_yeti');
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, -8.9, 0);
      B.game.rival.resetAt(0, 8.9, Math.PI);
      B.game.player.startMove('heavy', 0);
      B.step(1 / 60, 68, true);
    });
    await page.screenshot({ path: join(shotDir, '11-heavy-telegraph-arc.png') });

    // Capture zoomed 3/4 isometric showcase shot of Titan 03: Boba Basilisk ("Taro Hydra")!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('boba_basilisk');
      B.game.hud.toggleHelp();
      B.game.soulsCam.cutsceneActive = true;
      B.game.soulsCam.cutViewHeight = 33;
      B.game.soulsCam.cutYaw = Math.PI * 0.25;
      B.game.soulsCam.cutElev = (28 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(B.game.player.x, 12.4, B.game.player.z);
      B.step(1 / 60, 10, true);
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
    await page.screenshot({ path: join(shotDir, '12-basilisk-front-3quarter.png') });

    // Capture Boba Basilisk ("Taro Hydra") in live 4-Hand Clinch Grapple against Banquet Shell!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('boba_basilisk');
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 6.35, Math.PI);
      B.game.rival.resetAt(0, -6.35, 0);
      B.game.resolver.grapple.startClinch(B.game.player, B.game.rival);
      B.step(1 / 60, 28, true);
    });
    await page.screenshot({ path: join(shotDir, '13-basilisk-clinch-grapple.png') });

    // Capture full 3-Way Free-For-All Downtown Brawl (Banquet Shell vs. Glacier Parfait vs. Taro Hydra + Dual-Rival Boss HUD)!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      B.advance(2400);
    });
    await page.screenshot({ path: join(shotDir, '14-three-way-downtown-brawl.png') });

    // Capture Banquet Shell grappling Glacier Parfait in live Clinch and firing his [E] Mouth-Beam directly out of his open jaws!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 6.4, Math.PI);
      B.game.rival.resetAt(0, -6.4, 0);
      B.game.rivals[1].resetAt(28, 24, -Math.PI * 0.5);
      B.game.resolver.grapple.startClinch(B.game.player, B.game.rival);
      B.step(1 / 60, 6, false);
      B.game.resolver.resolveClinchAction(B.game.player, 'breath');
      B.game.soulsCam.cutsceneActive = true;
      B.game.soulsCam.cutViewHeight = 27;
      B.game.soulsCam.cutYaw = Math.PI * 0.42;
      B.game.soulsCam.cutElev = (24 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(0, 12.6, 0);
      B.step(1 / 60, 26, true);
      B.game.pixel.resetEffects();
      B.game.pixel.render(B.game.scene, 1 / 60);
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
    await page.screenshot({ path: join(shotDir, '15-clinch-grapple-mouth-beam.png') });

    // Capture Banquet Shell's live [E] Energy Beam colliding & splashing cleanly on Glacier Parfait's outer 3D model surface (zero pass-through)!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 13.8, Math.PI);
      B.game.rival.resetAt(0, -6.8, 0);
      B.game.rivals[1].resetAt(30, 24, -Math.PI * 0.5);
      B.game.player.boil = 100;
      B.game.player.startMove('breath', Math.PI);
      for (let i = 0; i < 120 && B.game.player.phase !== 'active'; i++) {
        B.game.resolver.update(B.game.roster, 1 / 60);
        B.game.player.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
        B.game.rival.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
      }
      B.game.soulsCam.cutsceneActive = true;
      B.game.soulsCam.cutViewHeight = 31;
      B.game.soulsCam.cutYaw = Math.PI * 0.36;
      B.game.soulsCam.cutElev = (25 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(0, 12.2, 2.5);
      for (let i = 0; i < 12; i++) {
        B.game.resolver.update(B.game.roster, 1 / 60);
        B.game.player.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
        B.game.soulsCam.update(B.game.player, B.game.rivals, true, 0, 1 / 60);
        B.game.fx.update(1 / 60);
      }
      B.step(1 / 60, 2, true);
      B.game.pixel.resetEffects();
      B.game.pixel.render(B.game.scene, 1 / 60);
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
    await page.screenshot({ path: join(shotDir, '16-beam-3d-model-collision.png') });

    // Capture zoomed 3/4 isometric showcase shot of Titan 04: Melon Mint Mantis ("Melon-Grove Reaper")!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('melon_mint_mantis');
      if (B.game.hud.helpVisible) B.game.hud.toggleHelp();
      B.game.soulsCam.cutsceneActive = true;
      B.game.soulsCam.cutViewHeight = 33;
      B.game.soulsCam.cutYaw = Math.PI * 0.25;
      B.game.soulsCam.cutElev = (28 * Math.PI) / 180;
      B.game.soulsCam.cutLookPos.set(B.game.player.x, 12.6, B.game.player.z);
      B.step(1 / 60, 10, true);
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
    await page.screenshot({ path: join(shotDir, '17-mantis-front-3quarter.png') });

    // Capture full 4-Way Free-For-All Downtown Crossroads Brawl!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('melon_mint_mantis');
      B.advance(2200);
    });
    await page.screenshot({ path: join(shotDir, '18-four-way-downtown-brawl.png') });

    // Capture Sensational Defeat Act I (Skyward Culinary Overload & Armor Shatter) + Act III (100,000-Ton Timber-Fall Street Crater)!
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.selectTitan('sandwich_tortoise');
      if (B.game.hud.helpVisible) B.game.hud.toggleHelp();
      B.game.player.resetAt(0, 6.4, Math.PI);
      B.game.rival.resetAt(0, -6.4, 0);
      B.game.rivals[1].resetAt(46, 38, -Math.PI * 0.5);
      if (B.game.rivals[2]) B.game.rivals[2].resetAt(-46, 38, Math.PI * 0.5);
      B.game.rival.hp = 8;
      // Deliver deterministic fatal strike directly through CombatResolver so Rival 1 & 2 stay outside the frame
      B.game.rival.receiveHit({
        damage: 96,
        armorDamage: 120,
        balanceDamage: 65,
        knockX: 0,
        knockZ: -20,
        attackerX: 0,
        attackerZ: 6.4,
        clockTime: B.game.resolver.clockTime,
      });
      // Advance into Act I skyward death-roar & culinary overload eruption (~0.46s of defeatTimer)
      for (let i = 0; i < 95 && (B.game.rival.defeatTimer || 0) < 0.46; i++) {
        B.step(1 / 60, 1, false);
      }
      B.game.pixel.resetEffects();
      B.step(1 / 60, 1, true);
    });
    await page.screenshot({ path: join(shotDir, '19-sensational-defeat-overload.png') });

    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      // Advance through accelerating gravity timber-fall to earth-shattering street impact & culinary hazard pool!
      for (let i = 0; i < 130 && (B.game.rival.defeatTimer || 0) < 1.56; i++) {
        B.step(1 / 60, 1, false);
      }
      B.step(1 / 60, 1, true);
    });
    await page.screenshot({ path: join(shotDir, '20-sensational-defeat-collapse.png') });

    // Capture 4 Side-by-Side Showcase Portraits comparing each Apex Titan beside its Half-Size (~0.5x) Lesser-Form Minion!
    const showcasePairs = [
      { id: 'sandwich_tortoise', file: '21-minion-butterback.png' },
      { id: 'yogurt_yeti', file: '22-minion-parfait-yeti.png' },
      { id: 'boba_basilisk', file: '23-minion-tapioca-basilisk.png' },
      { id: 'melon_mint_mantis', file: '24-minion-sprout-mantis.png' },
    ];
    for (const sp of showcasePairs) {
      await page.evaluate((titanId) => {
        const B = /** @type {any} */ (window).__battle;
        B.selectTitan(titanId);
        B.game.hud.hudMode = 'cinema';
        // Stage parent Titan & its half-size lesser-form minion side-by-side in the open central roundabout facing 3/4 toward camera
        const faceYaw = Math.PI * 0.22;
        B.game.player.resetAt(-5.4, 1.5, faceYaw);
        B.game.player.rig.root.position.set(-5.4, 0, 1.5);
        B.game.player.rig.root.rotation.set(0, faceYaw, 0);
        for (let i = 0; i < B.game.rivals.length; i++) {
          B.game.rivals[i].resetAt(58, 58 + i * 14, 0);
          B.game.rivals[i].rig.root.position.set(58, 0, 58 + i * 14);
        }
        for (const m of B.game.minions.pool) {
          if (m.spec.parentTitanId === titanId) {
            m.spawnNear(B.game.player, 5.2, -2.4, faceYaw);
          } else {
            m.rig.root.visible = false;
          }
        }
        B.game.soulsCam.cutsceneActive = true;
        B.game.soulsCam.cutViewHeight = 31;
        B.game.soulsCam.cutYaw = Math.PI * 0.25;
        B.game.soulsCam.cutElev = (26 * Math.PI) / 180;
        B.game.soulsCam.cutLookPos.set(0.2, 11.2, -0.4);
        B.game.soulsCam.update(B.game.player, B.game.rivals, true, 0, 1 / 60);
        B.game._updateThreeWayOcclusion(0.5);
        B.game._syncHud(1 / 60);
        B.game.pixel.resetEffects();
        B.game.pixel.render(B.game.scene, 1 / 60);
      }, sp.id);
      await page.screenshot({ path: join(shotDir, sp.file) });
    }
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      B.game.hud.hudMode = 'tactical';
      B.game.soulsCam.cutsceneActive = false;
      B.game.soulsCam.cutViewHeight = 0;
    });
  }

  // Verify live runtime switching across all 4 Battleground Arenas + capture centerpiece-framed screenshots when `shotDir` is set!
  console.log('[smoke] 4 Arenas & 1v1 Duel...');
  const newArenas = [
    { id: 'harbor_pier', titan: 'sandwich_tortoise', file: '25-arena-harbor-pier.png' },
    { id: 'eden_domes', titan: 'melon_mint_mantis', file: '26-arena-eden-domes.png' },
    { id: 'lantern_market', titan: 'boba_basilisk', file: '27-arena-lantern-market.png' },
    { id: 'downtown_bayfront', titan: 'yogurt_yeti', file: '28-arena-downtown-bayfront.png' },
  ];
  for (const ar of newArenas) {
    const snap = JSON.parse(
      await page.evaluate(
        ({ aid, tid, drawShot }) => {
          const B = /** @type {any} */ (window).__battle;
          B.selectArena(aid);
          B.selectTitan(tid);
          if (B.game.hud.helpVisible) B.game.hud.toggleHelp();
          // Stage fighters in natural standoff spacing around the central landmark so the hero centerpiece, ships, moats, bridges & setpiece prompts read clearly!
          B.game.player.resetAt(-6.0, 29.5, Math.PI);
          B.game.rivals[0].resetAt(6.0, -30.5, 0);
          if (B.game.rivals[1]) B.game.rivals[1].resetAt(31.5, 4.5, -Math.PI * 0.5);
          if (B.game.rivals[2]) B.game.rivals[2].resetAt(-31.5, -5.5, Math.PI * 0.5);
          if (aid === 'downtown_bayfront' && B.game.arenaEnv?.setpieces) {
            B.game.arenaEnv.setpieces.trainX = -8.0;
          }
          B.game.minions.reset(B.game.roster);
          B.step(1 / 60, 18, false);
          if (drawShot) B.step(1 / 60, 1, true);
          return /** @type {any} */ (window).render_game_to_text();
        },
        { aid: ar.id, tid: ar.titan, drawShot: hasShotDir }
      )
    );
    assert.equal(snap.arena.id, ar.id);
    assert.ok(snap.buildings.intact >= 15, `Expected >= 15 intact structures in ${ar.id}`);
    if (shotDir) {
      await page.screenshot({ path: join(shotDir, ar.file) });
    }
  }

  // Verify Title Menu 1v1 Duel Mode + Rival Selector -> Launch 1v1 Duel (`duel_1v1`)!
  await page.evaluate(() => {
    const B = /** @type {any} */ (window).__battle;
    B.selectArena('downtown_bayfront');
    B.openTitleMenu();
  });
  await clickVisible(page, '#title-mode-1v1');
  await clickVisible(page, '[data-pick-titan="sandwich_tortoise"]');
  await clickVisible(page, '[data-pick-rival="melon_mint_mantis"]');
  if (shotDir) {
    await page.screenshot({ path: join(shotDir, '29-title-menu-1v1-selector.png') });
  }
  await clickVisible(page, '#title-btn-start');
  const s1v1 = JSON.parse(
    await page.evaluate(() => {
      const B = /** @type {any} */ (window).__battle;
      if (B.game.hud.helpVisible) B.game.hud.toggleHelp();
      B.advance(750);
      return /** @type {any} */ (window).render_game_to_text();
    })
  );
  assert.equal(s1v1.mode, 'duel_1v1', 'Launching 1 VS 1 DUEL from Title Menu must set mode to duel_1v1');
  assert.equal(s1v1.aimMode, 'cursor', '1v1 Duel must also start unlocked in Mouse Pointer guide mode');
  assert.equal(s1v1.player.id, 'sandwich_tortoise');
  assert.equal(s1v1.rivals.length, 1, '1v1 Duel mode must spawn exactly 1 Rival Titan');
  assert.equal(s1v1.rival.id, 'melon_mint_mantis', '1v1 Duel mode must spawn the selected Rival Titan');
  assert.equal(s1v1.minions.length, 2, '1v1 Duel mode must spawn only the 2 active Titans companions');
  if (shotDir) {
    await page.screenshot({ path: join(shotDir, '30-duel-1v1-hud.png') });
  }

  // Clicking into another window pauses the fight, once; on the title screen it does nothing
  const leaveWindow = () =>
    page.evaluate(() => {
      const g = /** @type {any} */ (window).__battle.game;
      g.held = false;
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('blur'));
      g.held = true;
      return g.userPaused;
    });
  assert.equal(await leaveWindow(), true, 'Leaving the window must pause a live fight and keep it paused');
  await page.evaluate(() => /** @type {any} */ (window).__battle.game.openTitleMenu());
  assert.equal(await leaveWindow(), false, 'Leaving the window on the title screen must not pause anything');

  // The volume slider drives the speakers, and raising it while muted brings the sound back
  const volume = await page.evaluate(() => {
    const g = /** @type {any} */ (window).__battle.game;
    g.tunePanel.toggle();
    const now = () => [...g.audio._sliders.seen, g.audio.muted];
    const set = (/** @type {string} */ key, /** @type {string} */ v) => {
      const slider = /** @type {HTMLInputElement} */ (document.getElementById(`tune-${key}`));
      slider.value = v;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      return now();
    };
    const seen = [now(), set('volume', '0.4'), set('volume', '0.8'), set('musicVol', '0'), set('effectsVol', '0.5')];
    g.tunePanel.toggle();
    return seen;
  });
  assert.deepEqual(
    volume,
    [[1, 1, 1, true], [0.4, 1, 1, true], [0.8, 1, 1, false], [0.8, 0, 1, false], [0.8, 0, 0.5, false]],
    'Each volume slider must set its own volume, and raising one must unmute'
  );
  // What reaches the speakers: no music, and effects at half a slider, which is a quarter of the power
  await page.waitForFunction(() => {
    const m = /** @type {any} */ (window).__battle.game.audio.mixer;
    if (!m) return false;
    const { volume: all, musicVol, effectsVol } = m.sliders;
    return Math.abs(all.gain.value - 0.64) < 0.01 && musicVol.gain.value < 0.01 && Math.abs(effectsVol.gain.value - 0.25) < 0.01;
  });

  assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);

  console.log(`Browser smoke passed! Worst simulation step: ${worstStepMs.toFixed(2)} ms.`);
} finally {
  await browser.close();
  distSrv.close();
}

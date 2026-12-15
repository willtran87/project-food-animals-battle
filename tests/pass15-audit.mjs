// @ts-check
/**
 * Pass 15 Comprehensive Upgrade Verification Audit (`tests/pass15-audit.mjs`).
 * Validates Pass 15 invariants across destruction/audio, level spatial integrity,
 * campaign story/dossier gating, biome shaders, snow texture, and HUD repulsion/dedupe.
 */
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { getBiomeFootstepFx, stepCenterpieceDistress } from '../src/world/destruction-fx.js';
import { resetCampaignBossTactics } from '../src/campaign/campaign-boss-tactics.js';
import { resetCampaignStoryFlags } from '../src/campaign/campaign-story-beats.js';
import { dedupeStructPopup, repelWorldLabels } from '../src/ui/hud-world-telemetry.js';
import { isArenaWaterZone } from '../src/world/arenas.js';
import { KEY_TILE } from '../src/gfx/atlas-patterns.js';

/**
 * Run Pass 15 cross-pillar regression checks.
 * @param {{ city: any, arenaEnv: any }} ctx
 */
export function runPass15Audits(ctx) {
  // 1. Destruction feel & material/biome footstep palettes
  const iceFoot = getBiomeFootstepFx('coastal_agro_port');
  const bioFoot = getBiomeFootstepFx('subterranean_hatchery');
  const slagFoot = getBiomeFootstepFx('capital_processing_citadel');
  const marketFoot = getBiomeFootstepFx('lantern_market');
  const distinctMarks = new Set([iceFoot.markHex, bioFoot.markHex, slagFoot.markHex, marketFoot.markHex]);
  assert.equal(distinctMarks.size, 4, 'Biome footsteps must use distinct tint palettes across icy/bio/molten/lantern arenas');
  assert.equal(typeof stepCenterpieceDistress, 'function');

  // 2. Level design & spatial guards (Harbor ships outward + C3 tangential water bridges dry)
  ctx.city.setArena('harbor_pier');
  /** @type {any[]} */
  const harborCols = ctx.city.staticColliders || [];
  assert.ok(harborCols.some((c) => Math.abs(c.x - 32.0) < 0.2 && Math.abs(c.z + 36.0) < 0.2), 'Harbor NE ship collider updated to (32.0, -36.0)');
  assert.ok(harborCols.some((c) => Math.abs(c.x - 31.0) < 0.2 && Math.abs(c.z - 35.5) < 0.2), 'Harbor SE tanker collider updated to (31.0, 35.5)');
  assert.equal(isArenaWaterZone('subterranean_hatchery', 0, 30), false, 'C3 North/South bridge over bio trench must remain dry');
  assert.equal(isArenaWaterZone('subterranean_hatchery', 30, 0), false, 'C3 East/West bridge over bio trench must remain dry');
  assert.equal(isArenaWaterZone('subterranean_hatchery', 22, 20), true, 'C3 diagonal ring sector must remain bio-acid trench water');

  // 3. Campaign reset hygiene & module size budget
  assert.equal(typeof resetCampaignBossTactics, 'function');
  assert.equal(typeof resetCampaignStoryFlags, 'function');
  assert.ok(statSync('src/campaign/comic-panel.js').size <= 34816, 'comic-panel.js must stay within 34 KB lint budget');

  // 4. Unified HUD label repulsion & rapid popup deduplication
  const stacked = [
    { x: 500, y: 210, minDy: 34 },
    { x: 508, y: 214, minDy: 34 },
    { x: 514, y: 218, minDy: 44 },
  ];
  repelWorldLabels(stacked, 36, 148, 106, 660);
  for (let i = 0; i < stacked.length; i++) {
    assert.ok(stacked[i].y >= 106 && stacked[i].y <= 660, 'Repelled labels must remain inside vertical safe bounds');
    for (let j = i + 1; j < stacked.length; j++) {
      const req = Math.max(36, stacked[i].minDy || 0, stacked[j].minDy || 0);
      assert.ok(Math.abs(stacked[i].y - stacked[j].y) >= req, `Stacked labels ${i}/${j} must separate by >= ${req}px`);
    }
  }
  /** @type {any[]} */
  const mockPopups = [{
    active: true,
    wx: 12,
    wy: 8,
    wz: -14,
    age: 0.12,
    dur: 1.2,
    el: { textContent: 'WALL BREACH!' },
    _baseTxt: 'WALL BREACH!',
    _dupeCnt: 1,
  }];
  assert.equal(dedupeStructPopup(/** @type {any} */ (mockPopups), 'WALL BREACH!', 18, -10), true);
  assert.equal(mockPopups[0].el.textContent, '2x WALL BREACH!');

  // 5. Shaders, snow texture grain, dossier & CSS integrity checks
  assert.equal(KEY_TILE.snowSlate, 10, 'snowSlate tile grain must be active (10)');
  const bldSrc = readFileSync('src/gfx/build-shaders.js', 'utf8');
  assert.ok(bldSrc.includes('kbWorldUp') && bldSrc.includes('kbWy') && bldSrc.includes('kbWy < -0.15'), 'World-up vector required in build-shaders');
  assert.ok(bldSrc.includes('cKnee') && bldSrc.includes('wKnee'), 'Continuous highlight knee required in build-shaders');
  assert.ok(bldSrc.includes('uniform float uDark;') && bldSrc.includes('kbN.y > 0.68') && bldSrc.includes('kbCls < 8.5'));

  const pixSrc = readFileSync('src/core/pixel-shaders.js', 'utf8');
  assert.ok(pixSrc.includes('smoothstep(0.48, 1.0, uv.y)'));
  assert.ok(pixSrc.includes('smoothstep(0.52, 0.98, vUv.y)') && pixSrc.includes('1.0 - vUv.y'));

  const panelSrc = readFileSync('src/campaign/comic-panel.js', 'utf8');
  assert.ok(panelSrc.includes('captureFrozenReconSnap'));

  const dosSrc = readFileSync('src/campaign/campaign-dossier.js', 'utf8');
  assert.ok(dosSrc.includes('c === 3') && dosSrc.includes('c === 6'));

  const comicCss = readFileSync('src/campaign/comic-panel.css', 'utf8');
  assert.ok(comicCss.includes('align-content: start') && comicCss.includes('.campaign-fail-modal.era-free'));

  const mainCss = readFileSync('src/ui/style.css', 'utf8');
  assert.ok(mainCss.includes('#ui-root.mode-campaign .demo-chain-pill') && mainCss.includes('top: 214px;'));
  assert.ok(mainCss.includes('#ui-root.mode-campaign .standoff-banner') && mainCss.includes('top: 144px;'));
}

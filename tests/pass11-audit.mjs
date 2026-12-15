// @ts-check
/**
 * Pass 11 Extended Destruction, Setpiece, Grapple, Moving-Prop & AI Audits (`tests/pass11-audit.mjs`).
 * Invoked directly by `tests/arena-audit.mjs` to keep both modules cleanly under 34 KB.
 */
import assert from 'node:assert/strict';
import { isArenaWaterZone } from '../src/world/arenas.js';
import { crushCompartmentAtY } from '../src/world/city-debris.js';
import { getBuildingIntegrity, pickBestThrowLandmark, computeThrowSpinTotal } from '../src/world/destruction-fx.js';
import { RuinFxManager } from '../src/world/ruin-fx.js';
import { applyCulinaryHazardReaction } from '../src/combat/tactics.js';

/**
 * @param {{
 *   city: import('../src/world/city.js').CityArena,
 *   arenaEnv: import('../src/world/arenas.js').ArenaEnvironmentController,
 *   hazards: import('../src/world/hazards.js').HazardManager,
 *   fx: import('../src/gfx/fx.js').FxManager,
 *   minions: import('../src/combat/minions.js').MinionManager,
 *   resCity: import('../src/combat/clash.js').CombatResolver,
 *   t0: import('../src/combat/fighter.js').TitanFighter,
 *   y0: import('../src/combat/fighter.js').TitanFighter,
 *   roster: import('../src/combat/fighter.js').TitanFighter[],
 * }} ctx
 */
export function runPass11Audits(ctx) {
  const { city, arenaEnv, hazards, fx, minions, resCity, t0, y0, roster } = ctx;

  // 1. crushCompartmentAtY upper stories retain staggered collapse delays
  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const hBld = city.buildings.find((b) => !b.destroyed && b.tier >= 2 && Boolean(b.cells && b.cells.length));
  assert.ok(hBld && hBld.cells, 'Downtown must have a Tier >= 2 building for crush stagger audit');
  const hCell = hBld.cells[0];
  crushCompartmentAtY(hBld, hCell, 2.0, 1, 0, city.debris, fx);
  assert.ok(hCell.tiers[0].p <= 0.54, `Direct lower crush must stay <= 0.54, got ${hCell.tiers[0].p}`);
  assert.ok(hCell.tiers[2].delay > 0 && hCell.tiers[3].delay > 0, 'Upper stories must retain positive staggered collapse delay');

  // 2. Continuous building integrity smoothing on partial single hits
  const intBld = city.buildings.find((b) => !b.destroyed && b !== hBld && Boolean(b.cells && b.cells.length >= 2));
  assert.ok(intBld && intBld.cells);
  const int0 = getBuildingIntegrity(intBld);
  intBld.cells[0].hp *= 0.45;
  const int1 = getBuildingIntegrity(intBld);
  assert.ok(int1 < int0 && int1 > 0, `getBuildingIntegrity must drain smoothly (${int0.toFixed(2)} -> ${int1.toFixed(2)})`);

  // 3. cryo_brine hazard reaction deals damage and applies armor-shred timer
  y0.resetAt(0, 0, 0);
  const y0BrineHp = y0.hp;
  applyCulinaryHazardReaction(resCity, { reaction: 'cryo_brine', x: 0, z: 0, radius: 7, ownerId: t0.slot }, [t0, y0]);
  assert.ok(y0.hp < y0BrineHp && (/** @type {any} */ (y0)._brineShredTimer || 0) > 0, 'cryo_brine must deal damage and set _brineShredTimer');

  // 4. pickBestThrowLandmark targets Harbor ocean slips & active hazards; computeThrowSpinTotal throws forward
  city.setArena('harbor_pier');
  arenaEnv.reset();
  const slipLm = pickBestThrowLandmark(city, 20, 20, 24, true);
  assert.ok(slipLm && isArenaWaterZone('harbor_pier', slipLm.x, slipLm.z) && Math.abs(slipLm.z) > 14.8, 'Harbor pickBestThrowLandmark must target real ocean slips (|z| > 14.8)');
  const spinForward = computeThrowSpinTotal(0, { x: 0, z: 16 }, 0, 0, 1);
  assert.ok(Math.cos(spinForward) > 0.99, `computeThrowSpinTotal must hurl forward toward (+Z) target, got cos=${Math.cos(spinForward).toFixed(2)}`);

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  hazards.reset();
  hazards.spawn('butter', 0, 14, 6.5, 10, t0.slot);
  const hazLm = pickBestThrowLandmark(city, 0, 10, 21.5, true);
  assert.ok(hazLm && (hazLm.kind === 'butter' || (hazLm.x === 0 && hazLm.z === 0)), 'Downtown throw targeting must recognize active hazards/centerpiece');

  // 5. Setpiece pedestal X/Z stability during cooldown & C4 flare clearance
  for (const [aid, px, pz] of /** @type {Array<[KB.ArenaId, number, number]>} */ ([
    ['coastal_agro_port', -16.5, 3.5],
    ['wasteland_ark_railyard', 12.5, 0],
    ['green_ark_blastgates', 0, 0],
  ])) {
    city.setArena(aid);
    arenaEnv.reset();
    if (aid === 'coastal_agro_port' && arenaEnv.setpieces.campSet) arenaEnv.setpieces.campSet.seawallOpen = true;
    t0.resetAt(px, pz, 0);
    const meshes = arenaEnv.setpieces.campSet?.valveMeshes || arenaEnv.setpieces.campSet?.switchMeshes || [];
    const beforePos = meshes.map((/** @type {any} */ m) => [m.position.x, m.position.z]);
    arenaEnv.tryInteractSetpiece(t0, roster, minions.pool, 2.0);
    arenaEnv.update(0.05, roster, minions.pool, 2.1);
    for (let mi = 0; mi < meshes.length; mi++) {
      assert.ok(
        Math.abs(meshes[mi].position.x - beforePos[mi][0]) < 0.01 && Math.abs(meshes[mi].position.z - beforePos[mi][1]) < 0.01,
        `[${aid}] Setpiece pedestal ${mi} must stay anchored in X/Z on cooldown`
      );
    }
  }
  city.setArena('dmz_strait_bridge');
  arenaEnv.reset();
  for (const fxCoord of [[-19.2, 8.5], [19.2, 8.5]]) {
    for (const b of city.buildings) {
      if (b.kind !== 'test_bunker') continue;
      const clearX = Math.abs(fxCoord[0] - b.x) - b.w * 0.5;
      const clearZ = Math.abs(fxCoord[1] - b.z) - b.d * 0.5;
      assert.ok(Math.max(clearX, clearZ) >= 1.2, `C4 flare (${fxCoord}) overlaps solid test_bunker at (${b.x}, ${b.z})`);
    }
  }

  // 6. Campaign AI boss interacting with player-bonus setpieces must NOT set player bonus flags
  /** @type {any} */ (city).campaignMode = true;
  const bossFlagCases = /** @type {Array<[KB.ArenaId, number, number, string]>} */ ([
    ['atoll_proving_ground', 0, 0, 'relayEmpUsed'],
    ['subterranean_hatchery', 0, 0, 'sumpVented'],
    ['dmz_strait_bridge', -22.5, -14, 'cableSnapped'],
    ['wasteland_ark_railyard', 12.5, 0, 'trainDerailed'],
  ]);
  for (const [aid, bx, bz, flag] of bossFlagCases) {
    city.setArena(aid);
    arenaEnv.reset();
    y0.resetAt(bx, bz, 0);
    arenaEnv.tryInteractSetpiece(y0, [t0, y0], minions.pool, 2.0);
    assert.equal(Boolean(arenaEnv.setpieces.campSet?.[flag]), false, `AI boss must not set Campaign bonus flag ${flag} on ${aid}`);
  }
  /** @type {any} */ (city).campaignMode = false;

  // 7. Moving props must stay clear of intact building footprints across C1, Harbor, Eden, Lantern, and C7
  for (const aid of /** @type {KB.ArenaId[]} */ (['atoll_proving_ground', 'harbor_pier', 'eden_domes', 'lantern_market', 'green_ark_blastgates'])) {
    city.setArena(aid);
    arenaEnv.reset();
    for (let step = 0; step < 6; step++) {
      city.update(0.85);
      for (const sp of city.streetProps) {
        if (sp.crushed || !sp.motion) continue;
        for (const b of city.buildings) {
          if (b.destroyed) continue;
          const insideX = Math.abs(sp.x - b.x) < b.w * 0.5;
          const insideZ = Math.abs(sp.z - b.z) < b.d * 0.5;
          assert.equal(insideX && insideZ, false, `[${aid}] Moving prop at (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) clipped building (${b.x}, ${b.z})`);
        }
      }
    }
  }

  // 8. RuinFxManager.register deduplication within 5.5u
  const ruinDedup = new RuinFxManager();
  ruinDedup.register(10, 10, 'mock_block', 4.0);
  ruinDedup.register(12.2, 11.8, 'mock_block', 5.2);
  const activeRuinCount = ruinDedup.slots.filter((s) => s.active).length;
  assert.equal(activeRuinCount, 1, `RuinFxManager.register must deduplicate slots within 5.5u (got ${activeRuinCount})`);
}

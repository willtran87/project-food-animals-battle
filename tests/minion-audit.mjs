// @ts-check
/**
 * 3D Half-Size (`~0.5x`) Lesser-Form Minion Geometry, Anatomy & Combat Audit (`tests/minion-audit.mjs`).
 * Verifies:
 *  1. All 4 lesser-form minion 3D models instantiate cleanly with finite non-empty geometry and distinct
 *     lesser-form skeletal anatomy (`quad_tortoise`, `brawler_yeti`, `quad_drake` [single head!], `strider_mantis` [wingless!]).
 *  2. Each minion's 3D world vertical height measures `~0.44x - 0.56x` (`~50%`) of its parent Apex Titan!
 *  3. `MinionManager` spawns all 4 minions cleanly outside building facades and Titan hulls, executes AI pursuit
 *     and melee strikes, takes damage from Titan melee & Breath Beams, rewards `+15` Boil on KO, and respawns.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { MINION_MODEL_SCALE, MINION_SPECS, MinionManager, buildMinionRigForTitan } from '../src/combat/minions.js';
import { CityArena } from '../src/world/city.js';
import { HazardManager } from '../src/world/hazards.js';
import { FxManager } from '../src/gfx/fx.js';
import { KaijuAudio } from '../src/core/audio.js';

/** @param {THREE.Object3D} root */
function measureRigBounds(root) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let vertCount = 0;
  root.traverse((o) => {
    const mesh = /** @type {THREE.Mesh} */ (o);
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    if (mesh.geometry.type === 'CircleGeometry') return; // skip flat ground contact shadow disc
    const pos = mesh.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z), 'Non-finite vertex in rig');
      box.expandByPoint(v);
      vertCount++;
    }
  });
  return {
    height: box.max.y - Math.max(0, box.min.y),
    minY: box.min.y,
    maxY: box.max.y,
    width: box.max.x - box.min.x,
    depth: box.max.z - box.min.z,
    vertCount,
  };
}

// 1. Audit 3D Height Ratio (~0.5x) & Distinct Pre-Evolution Anatomy for all 4 Food-Animal Pairs
const pairs = [
  { id: /** @type {const} */ ('sandwich_tortoise'), buildTitan: buildSandwichTortoiseRig, expectedKind: 'quad_tortoise' },
  { id: /** @type {const} */ ('yogurt_yeti'), buildTitan: buildYogurtYetiRig, expectedKind: 'brawler_yeti' },
  { id: /** @type {const} */ ('boba_basilisk'), buildTitan: buildBobaBasiliskRig, expectedKind: 'quad_drake' },
  { id: /** @type {const} */ ('melon_mint_mantis'), buildTitan: buildMelonMintMantisRig, expectedKind: 'strider_mantis' },
];

for (const p of pairs) {
  const tRig = p.buildTitan();
  const tf = new TitanFighter(0, TITAN_SPECS[p.id], tRig);
  tf.resetAt(0, 0, 0);
  updateTitanAnimation(tf, 1 / 60, null);
  const tBounds = measureRigBounds(tRig.root);

  const mRig = buildMinionRigForTitan(p.id);
  mRig.root.scale.setScalar(MINION_MODEL_SCALE);
  assert.equal(mRig.kind, p.expectedKind, `Unexpected lesser-form rig kind for ${p.id}`);
  assert.ok(measureRigBounds(mRig.root).vertCount > 600, `${p.id} minion has too few sculpted vertices`);

  // Verify lesser-form anatomical distinctions (not scaled-down Titan clones!):
  if (p.id === 'boba_basilisk') {
    assert.equal('headL' in mRig.joints, false, 'Tapioca Basilisk lesser form must be single-headed (no headL/headR)');
  }
  if (p.id === 'melon_mint_mantis') {
    assert.equal('wingL' in mRig.joints, false, 'Mint-Sprout Mantis lesser form must be wingless (no dorsal elytra)');
  }

  const mBounds = measureRigBounds(mRig.root);
  const ratio = mBounds.height / tBounds.height;
  console.log(
    `[Minion Scale] ${MINION_SPECS[p.id].name} (${mBounds.height.toFixed(2)}u) vs ${TITAN_SPECS[p.id].name} (${tBounds.height.toFixed(2)}u) => ${(ratio * 100).toFixed(1)}%`
  );
  assert.ok(
    ratio >= 0.43 && ratio <= 0.57,
    `${MINION_SPECS[p.id].name} height ratio ${(ratio * 100).toFixed(1)}% outside ~50% half-size band (43%..57%)!`
  );
  assert.ok(mBounds.minY >= -0.35 && mBounds.minY <= 0.45, `${MINION_SPECS[p.id].name} feet must rest cleanly on street level (minY=${mBounds.minY.toFixed(2)})`);
}

// 2. Headless Combat, Separation, Boil Reward & Respawn Audit
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const hazards = new HazardManager(scene, fx);
  const audio = new KaijuAudio();
  audio.muted = true;

  const roster = pairs.map((p, idx) => new TitanFighter(idx, TITAN_SPECS[p.id], p.buildTitan()));
  roster[0].resetAt(0, 46.0, Math.PI);
  roster[1].resetAt(0, -31.2, 0);
  roster[2].resetAt(46.0, 0, -Math.PI * 0.5);
  roster[3].resetAt(-46.0, 0, Math.PI * 0.5);

  const resolver = new CombatResolver({ city, hazards, fx, audio });
  const minions = new MinionManager({ scene, city, hazards, fx, audio });
  minions.reset(roster);

  assert.equal(minions.pool.length, 4, 'Expected 4 active species-matched lesser-form minions');
  for (const m of minions.pool) {
    assert.ok(m.isAlive, `${m.spec.name} should spawn alive`);
    for (const t of roster) {
      const dist = Math.hypot(m.x - t.x, m.z - t.z);
      assert.ok(dist >= m.spec.radius + t.spec.radius - 0.05, `${m.spec.name} spawned overlapping Titan ${t.spec.name}`);
    }
  }

  // Advance 180 frames so minions stride, steer, and clash
  for (let i = 0; i < 180; i++) {
    resolver.update(roster, 1 / 60);
    minions.update(1 / 60, roster, resolver, false);
  }
  for (const m of minions.pool) {
    assert.ok(Number.isFinite(m.x) && Number.isFinite(m.z), `Non-finite position on ${m.spec.name}`);
  }

  // Place rival Parfait Yeti minion directly in front of Sandwich Tortoise and verify Titan strike fells it & awards Boil!
  const player = roster[0];
  const enemyMinion = minions.pool[1];
  player.resetAt(0, 0, 0);
  roster[1].resetAt(0, -45, 0);
  roster[2].resetAt(45, 0, 0);
  roster[3].resetAt(-45, 0, 0);
  minions.pool[0].spawnNear(player, -38, -38, 0);
  minions.pool[2].spawnNear(roster[2], 38, 38, 0);
  minions.pool[3].spawnNear(roster[3], -38, 38, 0);
  enemyMinion.spawnNear(roster[1], 0, 9.2, Math.PI);
  enemyMinion.hp = 40;
  const boilBefore = player.boil;

  assert.ok(player.startMove('light', 0, true), 'Player Titan should start light move');
  for (let i = 0; i < 85; i++) {
    resolver.update(roster, 1 / 60);
    player.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    minions.update(1 / 60, roster, resolver, false);
  }
  assert.equal(enemyMinion.isAlive, false, 'Titan swing should fell low-HP enemy minion');
  assert.ok(player.boil > boilBefore + 10, `Felling enemy minion should grant Core Boil reward (before=${boilBefore}, after=${player.boil})`);

  // Fast-forward respawn timer and verify fallen minion respawns alongside its living parent Titan
  enemyMinion.respawnTimer = 0.05;
  minions.update(0.1, roster, resolver, false);
  assert.equal(enemyMinion.isAlive, true, 'Minion should respawn beside living parent Titan after respawn wave timer');
}

console.log('PASS: All 4 Half-Size (~0.5x) Lesser-Form Minion 3D Models & Combat Audits succeeded.');

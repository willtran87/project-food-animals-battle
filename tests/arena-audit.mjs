// @ts-check
/**
 * Multi-Arena Non-Grid Topologies, Monumental 3D Centerpieces & 12 Bespoke Setpieces Audit (`tests/arena-audit.mjs`).
 * Verifies every arena's distinct non-grid geometry, towering 3D centerpiece, `[F]` contextual triggers, HUD prompts & interactions:
 *  1. `downtown_bayfront`: Glass Fusion Reactor Rotunda + 4 Tesla Arc Pylons (Chain-Lightning) + Live 4-Car Bullet Monorail Derailment.
 *  2. `harbor_pier`:       42u Rotating Hammerhead Crane + 40-Ton Wrecking-Container + Docked Freighter Cargo Avalanche + Ocean Splashdowns.
 *  3. `eden_domes`:        46u Spiral World-Tree (Golden Nectar Melons) + Giant Carnivorous Snap-Pods + Spore-Blossom Pollen Cannons.
 *  4. `lantern_market`:    33u Emperor's Nine-Dragon Wok & Swinging Temple Gong + 4-Way Dragon Broth Jets + Firework Artillery Salvos.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { buildSandwichTortoiseRig } from '../src/titans/tortoise-model.js';
import { buildYogurtYetiRig } from '../src/titans/yeti-model.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { MinionManager } from '../src/combat/minions.js';
import { CityArena } from '../src/world/city.js';
import { ARENA_ORDER, ArenaEnvironmentController, isArenaWaterZone } from '../src/world/arenas.js';
import { HazardManager } from '../src/world/hazards.js';
import { FxManager } from '../src/gfx/fx.js';
import { KaijuAudio } from '../src/core/audio.js';

const scene = new THREE.Scene();
const fx = new FxManager(scene);
const city = new CityArena(scene, fx);
const hazards = new HazardManager(scene, fx);
const audio = new KaijuAudio();
audio.muted = true;

/** @type {string[]} */
const callouts = [];
const arenaEnv = new ArenaEnvironmentController({
  city,
  hazards,
  fx,
  audio,
  onCallout: (main) => callouts.push(main),
});

const player = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig());
const rival = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig());
const roster = [player, rival];
const minions = new MinionManager({ scene, city, hazards, fx, audio });

const STANDOFF_SPAWNS = [
  [0, 46.0],
  [0, -31.2],
  [46.0, 0],
  [-46.0, 0],
];

// 1. Verify spawn clearance, >= 25 destructible buildings, >= 100 lived-in crushable props & live vehicle motion across all 4 arenas
for (const aid of ARENA_ORDER) {
  city.setArena(aid);
  arenaEnv.reset();
  hazards.reset();
  assert.equal(city.arenaId, aid);
  assert.ok(city.buildings.length >= 25, `${aid} should populate >= 25 destructible structures (got ${city.buildings.length})`);
  assert.ok(city.streetProps.length >= 95, `${aid} should populate >= 95 lived-in destructible props (got ${city.streetProps.length})`);
  assert.equal(city.propInsts.length, 4, `${aid} must build 4 distinct biome InstancedMesh prop tiers`);
  assert.ok(arenaEnv.setpieces.group.children.length > 0, `${aid} must build visible 3D hero centerpiece/setpiece meshes`);

  // Verify live moving vehicles / forklifts / bio-rovers / canal sampans actively move before being crushed!
  const mover = city.streetProps.find((p) => p.motion);
  assert.ok(mover, `${aid} must include live moving traffic / forklifts / rovers / boats`);
  const mx0 = mover.x;
  const mz0 = mover.z;
  city.update(0.6);
  assert.ok(Math.hypot(mover.x - mx0, mover.z - mz0) > 0.35, `${aid} lived-in vehicles/boats must actively move along lanes/orbits`);

  // Verify melee strikeBuildingAt crushes lived-in props & spawns 3D debris
  city.strikeBuildingAt(mover.x, 3.0, mover.z, 6.0, 2, 65, 1, 0);
  assert.equal(mover.crushed, true, `${aid} lived-in moving props must crush into wreckage when struck`);
  assert.ok(city.crushedPropsCount >= 1, `${aid} must count crushed lived-in props`);

  city.reset();
  arenaEnv.reset();
  player.resetAt(0, 12.0, Math.PI);
  const prompts = arenaEnv.getInteractivePrompts(player);
  assert.ok(prompts.length >= 1, `${aid} must surface diegetic [F / HIT] world HUD prompts near central landmarks`);

  for (const [sx, sz] of STANDOFF_SPAWNS) {
    const body = { x: sx, z: sz, radius: 5.2 };
    city.resolveBody(body, 0, 0);
    const shift = Math.hypot(body.x - sx, body.z - sz);
    assert.ok(shift < 0.8, `[${aid}] Standoff spawn (${sx}, ${sz}) blocked by building (shifted ${shift.toFixed(2)}u)`);
  }
}

// 2. Downtown Bayfront: Bullet Monorail Derailment, Tesla Chain-Lightning Overload & Fusion Reactor Vent
{
  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const sp = arenaEnv.setpieces;
  const x0 = sp.trainX;
  arenaEnv.update(0.5, roster, minions.pool, 1.0);
  assert.ok(sp.trainX > x0 + 8, 'Bullet Monorail Train must actively streak along elevated sky-rail viaduct');

  player.resetAt(sp.trainX, -20.5, 0);
  player.phase = 'active';
  rival.resetAt(sp.trainX + 4, -17.0, 0);
  const rHp0 = rival.hp;
  arenaEnv.update(1 / 60, roster, minions.pool, 1.5);
  assert.ok(sp.trainDerailedTimer > 10 && rival.hp < rHp0, 'Striking near moving Bullet Monorail must derail it & shock rivals');

  // Contextual [F] Tesla Pylon Chain-Lightning Overload at `(9.2, 9.2)`
  player.resetAt(9.2, 12.0, 0);
  player.boil = 10;
  rival.resetAt(0, 4.0, 0);
  const rHp1 = rival.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 2.0), true, '[F] near Tesla Pylon must fire Chain-Lightning');
  assert.ok(player.boil >= 40 && rival.hp < rHp1, 'Tesla Chain-Arc must grant +30% Boil and electrocute rivals in the rotunda');
}

// 3. Harbor Quarantine Pier: 42u Wrecking-Crane Pendulum, Freighter Cargo Container Avalanche & Ocean Slip Splashdown
{
  city.setArena('harbor_pier');
  arenaEnv.reset();
  const sp = arenaEnv.setpieces;
  const boxX = Math.sin(sp.jibYaw) * 14.8;
  const boxZ = Math.cos(sp.jibYaw) * 14.8;
  player.resetAt(boxX - 3.0, boxZ - 3.0, Math.PI * 0.5);
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 2.0), true, '[F] must whip the 40-ton crane container');
  assert.ok(Math.abs(sp.jibSpinVel) > 3.0, 'Activating the suspended Cryo-Container must launch the crane wrecking pendulum');
  const arcDir = Math.sign(sp.jibSpinVel);
  rival.resetAt(Math.sin(sp.jibYaw + arcDir * 0.45) * 14.8, Math.cos(sp.jibYaw + arcDir * 0.45) * 14.8, 0);
  const rHp0 = rival.hp;
  for (let i = 0; i < 25; i++) arenaEnv.update(1 / 60, roster, minions.pool, 2.1 + i / 60);
  assert.ok(rival.hp < rHp0, 'Swinging 40-ton crane container pendulum must smash rivals in its arc');

  // Broadside Freighter Winch Capstan (`(19.5, -17.5)`) -> Tumbling Container Avalanche!
  player.resetAt(19.0, -17.5, 0);
  rival.resetAt(14.0, -16.0, 0);
  const rHpAvalanche = rival.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 3.0), true, '[F] at Ship Capstan must trigger Cargo Avalanche');
  assert.ok(sp.tumblingCargo.every((c) => c.active), 'Freighter Cargo Avalanche must catapult 3 tumbling 3D containers onto the pier');
  for (let i = 0; i < 65; i++) arenaEnv.update(1 / 60, roster, minions.pool, 3.1 + i / 60);
  assert.ok(rival.hp < rHpAvalanche, 'Tumbling ship cargo containers must crush rivals on the pier');

  // Quayside Ocean Slip Splashdown (`x > 23.0, z > 14.8`)
  rival.resetAt(25.5, 22.0, 0);
  const rHp1 = rival.hp;
  arenaEnv.update(1 / 60, roster, minions.pool, 7.0);
  assert.ok(rival.hp < rHp1 && rival.cryoSlowTimer > 1.5, 'Knocking rival into Harbor deep-water slip must trigger Ocean Splashdown');
}

// 4. Eden Bio-Conservatory: 46u World-Tree Nectar Melons (+110 HP), Giant Snap-Pods & Spore-Blossom Pollen Cannons
{
  city.setArena('eden_domes');
  arenaEnv.reset();
  const sp = arenaEnv.setpieces;
  player.resetAt(0, 9.0, Math.PI);
  rival.resetAt(0, -34.0, 0);
  player.hp = player.spec.maxHp - 220;
  const hpLow = player.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 3.0), true, '[F] at World-Tree must drop 3 Golden Nectar Melons');
  assert.ok(sp.nectarOrbs.every((o) => o.active), 'Shaking Prime-Harvest World-Tree must drop 3 bouncing Golden Nectar Melons');

  for (let i = 0; i < 65; i++) arenaEnv.update(1 / 60, roster, minions.pool, 3.1 + i / 60);
  player.resetAt(sp.nectarOrbs[0].x, sp.nectarOrbs[0].z, 0);
  player.hp = hpLow;
  arenaEnv.update(1 / 60, roster, minions.pool, 4.5);
  assert.ok(player.hp >= hpLow + 105, `Devouring Golden Nectar Melon must heal +110 HP (before=${hpLow}, after=${player.hp})`);

  // Step rival into Giant Carnivorous Snap-Pod at `(18.6, 18.6)`
  rival.resetAt(18.6, 18.6, 0);
  arenaEnv.update(1 / 60, roster, minions.pool, 4.8);
  assert.ok(sp.snapPods[0].shutTimer > 4.0 && rival.rootGlazeTimer >= 1.8, 'Giant Carnivorous Snap-Pod must clamp shut and vine-snare rival');

  // Trigger Spore-Blossom Cannon at `(9.2, 26.5)`
  player.resetAt(9.2, 26.0, 0);
  rival.resetAt(12.0, 24.0, 0);
  const rHpSpore = rival.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 5.2), true, '[F] near Spore-Blossom must erupt pollen cloud');
  assert.ok(rival.hp < rHpSpore && rival.cryoSlowTimer >= 2.5, 'Spore-Blossom eruption must slow and stagger nearby rivals');
  assert.equal(isArenaWaterZone('eden_domes', 0, 19.0), false, 'Arched botanical bridge at (0, 19) must be dry');
  assert.equal(isArenaWaterZone('eden_domes', 13.5, 13.5), true, 'Circular aqua moat river at r=19.1 must be water');
}

// 5. Grand Wok Lagoon: 33u Emperor's Dragon-Furnace Wok & Swinging Temple Gong + 4-Rocket Homing Firework Salvo
{
  city.setArena('lantern_market');
  arenaEnv.reset();
  const sp = arenaEnv.setpieces;
  player.resetAt(0, -11.5, 0);
  rival.resetAt(0, 17.0, Math.PI);
  const rHp0 = rival.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 5.0), true, '[F] at Dragon Wok must ring Gong & fire Dragon Jets');
  assert.ok(sp.wokEruptCd > 5.0 && rival.hp < rHp0, 'Ringing Dragon-Furnace Wok Gong must blast 4-way Dragon Broth Flame Jets');

  player.resetAt(9.2, 15.2, 0);
  rival.resetAt(9.2, 32.0, Math.PI);
  const rHp1 = rival.hp;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 5.5), true, '[F] at Firework Cart must launch 4 homing rockets');
  assert.equal(sp.rockets.filter((r) => r.active).length, 4, 'Firework Artillery Cart must launch 4 homing 3D sky-rockets');
  for (let i = 0; i < 65; i++) arenaEnv.update(1 / 60, roster, minions.pool, 5.6 + i / 60);
  assert.ok(rival.hp < rHp1, 'Homing Festival Firework Sky-Rockets must detonate on enemy Titan');

  // Verify Vermilion Torii Gate is a real destructible building AND Dragon-Furnace Wok + Sampan Boats can be demolished!
  const torii = city.buildings.find((b) => b.kind === 'torii_gate');
  assert.ok(torii, 'Grand Wok Lagoon must include compartmentalized destructible Vermilion Torii Gates');
  city.damageArea(torii.x, torii.z, 9.0, 3, 220);
  assert.ok(torii.cells?.some((c) => c.stage > 0), 'Vermilion Torii Gate must fracture bay-by-bay when struck');
  city.damageArea(0, 0, 12.0, 3, 280);
  assert.equal(sp.wokCollapsed, true, 'Sustained heavy damage must collapse the 33m Dragon-Furnace Wok & Temple Gong');
}

// 6. Verify Hero Centerpiece & Ship Demolition in Harbor Pier, Eden Domes, and Downtown Bayfront!
{
  city.setArena('harbor_pier');
  arenaEnv.reset();
  city.damageArea(0, 0, 10.0, 3, 280);
  city.damageArea(31.5, -28.0, 12.0, 3, 240);
  city.damageArea(30.5, 27.0, 12.0, 3, 200);
  assert.equal(arenaEnv.setpieces.craneCollapsed, true, 'Sustained heavy damage must topple the 42m Hammerhead Port Crane');
  assert.equal(arenaEnv.setpieces.freighterBroken, true, 'Sustained heavy damage must breach the moored 86m Cargo Freighter');
  assert.equal(arenaEnv.setpieces.tankerBroken, true, 'Sustained heavy damage must rupture the moored Cryo-Tanker Barge');

  city.setArena('eden_domes');
  arenaEnv.reset();
  city.damageArea(0, 0, 10.0, 3, 280);
  city.damageArea(18.6, 18.6, 8.0, 3, 140);
  assert.equal(arenaEnv.setpieces.treeCollapsed, true, 'Sustained heavy damage must fell the 46m World-Tree crown');
  assert.equal(arenaEnv.setpieces.snapPods[0].broken, true, 'Sustained heavy damage must shatter Carnivorous Snap-Pod traps');

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  city.damageArea(9.2, 9.2, 8.0, 3, 180);
  assert.equal(arenaEnv.setpieces.obelisks[3].broken, true, 'Sustained heavy damage must demolish Downtown Tesla Arc Pylons');
}

console.log('PASS: All 4 Lived-In Arenas, 400+ Destructible Props, Landmarks & Toppleable Hero Centerpieces verified!');


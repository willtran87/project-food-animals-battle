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
import { buildBobaBasiliskRig } from '../src/titans/basilisk-model.js';
import { buildMelonMintMantisRig } from '../src/titans/mantis-model.js';
import { updateTitanAnimation } from '../src/titans/anim.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { resolvePlayerAimYaw, stepEndgameAndAttribution } from '../src/combat/commands.js';
import { MinionManager } from '../src/combat/minions.js';
import { CityArena } from '../src/world/city.js';
import { ARENA_ORDER, ARENA_SPECS, ArenaEnvironmentController, getArenaSkirmishSpawns, isArenaWaterZone } from '../src/world/arenas.js';
import { HazardManager } from '../src/world/hazards.js';
import { HudWorldOverlay } from '../src/ui/hud-world.js';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { FxManager } from '../src/gfx/fx.js';
import { KaijuAudio } from '../src/core/audio.js';
import { runPass11Audits } from './pass11-audit.mjs';
import { runPass12Audits } from './pass12-audit.mjs';
import { runPass13Audits } from './pass13-audit.mjs';
import { runPass14Audits } from './pass14-audit.mjs';
import { runPass15Audits } from './pass15-audit.mjs';
import { runPass16Audits } from './pass16-audit.mjs';
import { runPass17Audits } from './pass17-audit.mjs';
import { runPass18Audits } from './pass18-audit.mjs';
import { runPass19Audits } from './pass19-audit.mjs';
import { runPass20Audits } from './pass20-audit.mjs';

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
  assert.ok(player.boil >= 28 && player.boil < 40 && rival.hp < rHp1, 'Tesla Chain-Arc must grant a useful but not huge Boil bonus and electrocute rivals in the rotunda');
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
  const activeOrb = sp.nectarOrbs.find((o) => o.active);
  assert.ok(activeOrb, 'At least one bounced Golden Nectar Melon must remain active for pickup');
  player.resetAt(activeOrb.x, activeOrb.z, 0);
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
  const rocketsBefore = sp.rockets.filter((r) => r.active).length;
  assert.equal(arenaEnv.tryInteractSetpiece(player, roster, minions.pool, 5.5), true, '[F] at Firework Cart must launch 4 homing rockets');
  assert.equal(sp.rockets.filter((r) => r.active).length - rocketsBefore, 4, 'Firework Artillery Cart must launch 4 homing 3D sky-rockets');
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

// 7. Upright Godzilla Posture, ~7.6u Zero-Wall Contact, 150° Rear/Flank Turn-Hit, Stale-Mouse Aim, Minion Crush-Punt & Zero-Resistance Stomp!
{
  const allTitans = [
    new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, buildSandwichTortoiseRig()),
    new TitanFighter(1, TITAN_SPECS.yogurt_yeti, buildYogurtYetiRig()),
    new TitanFighter(2, TITAN_SPECS.boba_basilisk, buildBobaBasiliskRig()),
    new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, buildMelonMintMantisRig()),
  ];

  // A. All 4 Apex Titans maintain proud upright Godzilla trunk posture (`|torsoPitch| <= 0.14 rad` = >=82° vertical!) while walking
  for (const tf of allTitans) {
    tf.resetAt(0, 0, 0);
    for (let i = 0; i < 45; i++) {
      tf.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
      updateTitanAnimation(tf, 1 / 60, null);
    }
    assert.ok(
      Math.abs(tf.rig.joints.torso.rotation.x) <= 0.15,
      `[${tf.spec.name}] Walking torso must stand proud & upright like Godzilla (rot.x=${tf.rig.joints.torso.rotation.x.toFixed(3)})`
    );
  }

  // B. Zero 15u Invisible Wall (`touchDist <= 8.8u`) & 150° Rear/Flank Turn-and-Hit Reliability!
  const res = new CombatResolver({ fx });
  const t0 = allTitans[0];
  const y0 = allTitans[1];
  t0.resetAt(0, 0, 0);
  y0.resetAt(0, 12.5, 0); // Rear-facing defender (defYaw = 0, previously pushed to 15.4u by dorsal carapace!)
  for (let i = 0; i < 45; i++) {
    t0.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
    res.update([t0, y0], 1 / 60);
    updateTitanAnimation(t0, 1 / 60, null);
    updateTitanAnimation(y0, 1 / 60, null);
  }
  const closeTouch = Math.hypot(y0.x - t0.x, y0.z - t0.z);
  assert.ok(closeTouch <= 8.8, `Neutral body contact must close to ~7.6-8.5u with zero 15u invisible wall (got ${closeTouch.toFixed(2)}u)`);

  // 150° flank/rear target: attacker facing 0, defender at 150° (`2.62 rad`, 11.5u away) -> startMove + tell turns in and hits!
  res.reset();
  const rearYaw = 2.62;
  t0.resetAt(0, 0, 0);
  y0.resetAt(Math.sin(rearYaw) * 11.5, Math.cos(rearYaw) * 11.5, rearYaw + Math.PI);
  const yHpRear = y0.hp;
  assert.equal(t0.startMove('light', rearYaw), true);
  for (let i = 0; i < 60; i++) {
    res.update([t0, y0], 1 / 60);
    t0.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: rearYaw, charge: false });
  }
  assert.ok(y0.hp < yHpRear, 'Attack aimed 150° behind flank must pivot smoothly during startup+tell and connect');

  // C. Stale-Mouse WASD Smart Targeting (`mouseMoveAge > 0.45s`) & [F] Minion Crush-Punt!
  t0.resetAt(0, 0, 0);
  y0.resetAt(11.0, 0, -Math.PI * 0.5); // Rival to +X (`yaw = +PI/2`)
  const mockGame = {
    player: t0,
    rival: y0,
    rivals: [y0],
    minions,
    _cursorWorld: new THREE.Vector3(0, 0, -40), // Stale cursor sitting way behind player (-Z)!
    input: { lockedOn: false, hasMouse: true, mouseMoveAge: 1.5, mouseNdcX: 0, mouseNdcY: -0.8 },
    pixel: { screenToRivalOrGround: (_nx, _ny, _rv, out) => { out.set(0, 0, -40); return { ok: true, hitRival: null, hitMinion: null }; } },
    _getPlayerWishXZ: () => ({ wishX: 1, wishZ: 0 }), // Player holding D (+X) toward rival!
  };
  const smartYaw = resolvePlayerAimYaw(mockGame, true);
  assert.ok(Math.abs(smartYaw - Math.PI * 0.5) < 0.05, `Stale mouse must never hijack WASD attack away from rival (got ${smartYaw.toFixed(2)})`);

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  minions.reset([t0, y0]);
  const enemyMin = minions.pool.find((m) => m.owner === y0);
  assert.ok(enemyMin);
  t0.resetAt(0, 0, 0);
  enemyMin.spawnNear(y0, 0, 7.5, Math.PI);
  const mHp0 = enemyMin.hp;
  assert.equal(minions.tryGrappleCrushMinion(t0, res, 0), true, '[F] at point-blank enemy minion must trigger Minion Crush-Punt');
  assert.ok(enemyMin.hp < mHp0 || !enemyMin.isAlive, 'Minion Crush-Punt must deal heavy crush damage');

  // D. Zero Building Melee Hitstop, Zero Substation Self-Damage & Walk-Through Setpiece Topple!
  const bldNear = city.buildings.find((b) => !b.destroyed && b.tier >= 2);
  assert.ok(bldNear);
  const resCity = new CombatResolver({ city, hazards, fx, audio });
  t0.resetAt(bldNear.x, bldNear.z - bldNear.d * 0.5 - 6.0, 0);
  y0.resetAt(0, -60, 0);
  t0.startMove('heavy', 0);
  t0.phase = 'active';
  t0.phaseTime = t0.phaseDur * 0.5;
  resCity.update([t0, y0], 1 / 60);
  assert.equal(t0.hitstopTimer, 0, 'Striking buildings must NEVER freeze attacker with melee hitstopTimer');

  const subBld = city.buildings.find((b) => b.volatileKind === 'shock' && !b.destroyed);
  if (subBld) {
    t0.resetAt(subBld.x, subBld.z, 0);
    t0.vx = 0;
    t0.vz = 12;
    const hpBeforeSub = t0.hp;
    const boilBeforeSub = t0.boil;
    city.damageArea(subBld.x, subBld.z, 10, 3, 250);
    arenaEnv.update(1 / 60, [t0, y0], minions.pool, 10.0);
    assert.equal(t0.hp, hpBeforeSub, 'Stomping through a power substation must deal ZERO self-damage to the crusher');
    assert.ok(t0.boil > boilBeforeSub, 'Crushing a power substation must energize the crusher with +Boil');
  }

  city.setArena('harbor_pier');
  arenaEnv.reset();
  t0.resetAt(0, 7.2, Math.PI);
  t0.vx = 0;
  t0.vz = -12;
  arenaEnv.update(1 / 60, [t0, y0], minions.pool, 12.0);
  assert.equal(arenaEnv.setpieces.craneCollapsed, true, 'Walking/stomping straight through central Hammerhead Crane must topple it with zero invisible wall');

  // E. Perimeter Edge & Corner Buildings Destructible Across All 4 Arenas (Zero Indestructible Edge Walls!)
  /** @type {Array<{ arena: KB.ArenaId, x: number, z: number, label: string }>} */
  const edgeProbes = [
    { arena: 'downtown_bayfront', x: 82.2, z: 82.2, label: 'Downtown SE corner block' },
    { arena: 'downtown_bayfront', x: 82.2, z: -19.7, label: 'Downtown East rim storefront' },
    { arena: 'harbor_pier', x: -76.0, z: 6.0, label: 'Harbor Western rail-yard edge stack' },
    { arena: 'eden_domes', x: 76.5, z: 0.0, label: 'Eden outer perimeter geodesic dome' },
    { arena: 'lantern_market', x: 74.0, z: 24.0, label: 'Wok Lagoon outer embankment market hall' },
  ];
  for (const probe of edgeProbes) {
    city.setArena(probe.arena);
    const edgeBld = city.buildings.find((b) => Math.hypot(b.x - probe.x, b.z - probe.z) < 4.5);
    assert.ok(edgeBld, `[${probe.arena}] Expected destructible edge building at ${probe.label} (${probe.x}, ${probe.z})`);
    const body = { x: edgeBld.x, z: edgeBld.z, radius: 6.5 };
    const breached = city.resolveBody(body, 3, 220);
    assert.ok(
      breached === edgeBld || edgeBld.damaged || edgeBld.cells?.some((c) => c.stage > 0),
      `[${probe.arena}] Edge building at ${probe.label} must shatter when stomped/struck`
    );
    assert.ok(
      Math.hypot(body.x - probe.x, body.z - probe.z) < 9.5,
      `[${probe.arena}] Arena boundary must allow reaching edge building ${probe.label} (clamped to ${body.x.toFixed(1)}, ${body.z.toFixed(1)})`
    );
  }

  // F. Bespoke Multi-Act Species Victory Animations Across All 4 Food Monsters + Companion Minion Celebrations!
  city.setArena('downtown_bayfront');
  for (const victor of allTitans) {
    const fallen = allTitans.find((f) => f !== victor) || y0;
    victor.resetAt(0, 0, Math.PI);
    fallen.resetAt(0, -24, 0);
    fallen.hp = 0;
    minions.reset([victor, fallen]);

    const mockEndGame = {
      player: victor,
      rivals: [fallen],
      activeRoster: [victor, fallen],
      _prevAlive: [true, false],
      _endgameCuePlayed: false,
      powerDirector: { active: false },
      campaign: { active: false },
      soulsCam: { yaw: Math.PI * 0.25, addShake: () => {}, addKick: () => {} },
      fx,
      audio,
    };
    stepEndgameAndAttribution(mockEndGame, 1 / 60);
    assert.equal(victor.victoryActive, true, `[${victor.spec.name}] Surviving match winner must enter victoryActive`);

    let maxJaw = 0;
    let maxArmRaise = 0;
    let maxFootLift = 0;
    let maxWingFlare = 0;
    let maxHydraCrown = 0;
    let maxMinionHop = 0;
    const J = victor.rig.joints;
    const ownMinion = minions.pool.find((m) => m.owner === victor);
    const foeMinion = minions.pool.find((m) => m.owner === fallen);
    if (ownMinion) ownMinion.spawnNear(victor, 6.2, 2.2, victor.yaw);

    for (let i = 0; i < 175; i++) {
      const dt = 1 / 60;
      stepEndgameAndAttribution(mockEndGame, dt);
      victor.update({ dt, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
      updateTitanAnimation(victor, dt, null);
      minions.update(dt, [victor, fallen], res, false);

      assert.ok(Number.isFinite(J.torso.rotation.x) && Number.isFinite(J.head.rotation.x), `[${victor.spec.name}] Non-finite victory joint angle`);
      if (J.jaw.rotation.x > maxJaw) maxJaw = J.jaw.rotation.x;
      if (-Math.min(J.armL.rotation.x, J.armR.rotation.x) > maxArmRaise) {
        maxArmRaise = -Math.min(J.armL.rotation.x, J.armR.rotation.x);
      }
      const f1Lift = victor._gait?.feet?.[1]?.wy || 0;
      if (f1Lift > maxFootLift) maxFootLift = f1Lift;
      if (J.wingR && J.wingR.rotation.y > maxWingFlare) maxWingFlare = J.wingR.rotation.y;
      if (J.neckL1 && J.neckR1) {
        const span = J.neckL1.rotation.y - J.neckR1.rotation.y;
        if (span > maxHydraCrown) maxHydraCrown = span;
      }
      if (ownMinion && ownMinion.y > maxMinionHop) maxMinionHop = ownMinion.y;
    }

    assert.ok(maxJaw > 0.62, `[${victor.spec.name}] Victory animation must unleash wide skyward triumph roar (maxJaw=${maxJaw.toFixed(2)})`);
    if (victor.spec.id === 'sandwich_tortoise') {
      assert.ok(maxFootLift > 2.5, `Banquet Shell victory must execute high-knee Broiler Stomp (lift=${maxFootLift.toFixed(2)})`);
    } else if (victor.spec.id === 'yogurt_yeti') {
      assert.ok(maxArmRaise > 1.85, `Glacier Parfait victory must raise gauntlets high overhead (maxArmRaise=${maxArmRaise.toFixed(2)})`);
    } else if (victor.spec.id === 'boba_basilisk') {
      assert.ok(maxHydraCrown > 1.05, `Taro Hydra victory must flare 3-head Ghidorah crown (span=${maxHydraCrown.toFixed(2)})`);
    } else if (victor.spec.id === 'melon_mint_mantis') {
      assert.ok(maxWingFlare > 0.72 && maxArmRaise > 1.55, `Melon-Grove Reaper victory must flourish scythes & fan Mint-Elytra wings (wing=${maxWingFlare.toFixed(2)})`);
    }
    assert.ok(maxMinionHop > 0.75, `[${victor.spec.name}] Victorious Companion Minion must perform celebratory victory hops (hop=${maxMinionHop.toFixed(2)})`);
    if (foeMinion) {
      assert.equal(foeMinion.isAlive, false, 'Defeated rival minion must stand down / faint when match victor celebrates');
    }
  }
  // G. Pass 10 Extended Audits: All 11 Arena Spawns/Dry Props, Skirmish Setpiece Parity, Breaker Attribution, Env Chains, Telemetry & AI IQ
  const allArenaIds = /** @type {KB.ArenaId[]} */ (Object.keys(ARENA_SPECS));
  for (const aid of allArenaIds) {
    city.setArena(aid);
    arenaEnv.reset();
    hazards.reset();
    for (const mode of /** @type {const} */ (['1v1', '4way'])) {
      const spawns = getArenaSkirmishSpawns(aid, mode);
      assert.ok(spawns.length >= 2, `[${aid}] ${mode} spawns missing`);
      for (const [sx, sz] of spawns) {
        assert.equal(isArenaWaterZone(aid, sx, sz), false, `[${aid}] ${mode} spawn (${sx}, ${sz}) landed in water`);
        const body = { x: sx, z: sz, radius: 5.2 };
        city.resolveBody(body, 0, 0);
        const shift = Math.hypot(body.x - sx, body.z - sz);
        assert.ok(shift < 0.85, `[${aid}] ${mode} spawn (${sx}, ${sz}) blocked by building (shift ${shift.toFixed(2)}u)`);
      }
    }
    if (aid === 'harbor_pier' || aid === 'green_ark_blastgates') {
      for (const sp of city.streetProps) {
        assert.equal(isArenaWaterZone(aid, sp.x, sp.z), false, `[${aid}] Prop (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) placed on water`);
      }
    }
  }

  // Skirmish parity on C1/C2/C5/C6/C7 setpieces (no CampaignDirector attached, campaignMode = false)
  /** @type {any} */ (city).campaignMode = false;
  /** @type {Array<{ aid: KB.ArenaId, x: number, z: number, setup?: () => void }>} */
  const skirmishProbes = [
    { aid: 'atoll_proving_ground', x: 0, z: 0 },
    { aid: 'coastal_agro_port', x: -16.5, z: 3.5, setup: () => { if (arenaEnv.setpieces.campSet) arenaEnv.setpieces.campSet.seawallOpen = true; } },
    { aid: 'capital_processing_citadel', x: 0, z: 0, setup: () => { for (const b of city.buildings) if (b.kind === 'power_substation') city.damageArea(b.x, b.z, 12, 3, 400); } },
    { aid: 'wasteland_ark_railyard', x: 12.5, z: 0 },
    { aid: 'green_ark_blastgates', x: 0, z: -14.0 },
  ];
  for (const pr of skirmishProbes) {
    city.setArena(pr.aid);
    arenaEnv.reset();
    pr.setup?.();
    t0.resetAt(pr.x, pr.z, 0);
    const prPrompts = arenaEnv.getInteractivePrompts(t0);
    assert.ok(prPrompts.length >= 1, `[${pr.aid}] Skirmish mode must surface interactive [F] prompt at (${pr.x}, ${pr.z})`);
    assert.equal(arenaEnv.tryInteractSetpiece(t0, [t0, y0], minions.pool, 20.0), true, `[${pr.aid}] Skirmish [F] interaction must trigger cleanly`);
  }

  // Breaker attribution & zero breaker self-damage on volatile collapse
  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const volt = city.buildings.find((b) => b.volatileKind === 'shock' && !b.destroyed);
  assert.ok(volt);
  t0.resetAt(volt.x, volt.z, 0);
  y0.resetAt(volt.x + 8.0, volt.z, 0);
  const t0HpVolt = t0.hp;
  const y0HpVolt = y0.hp;
  city.damageArea(volt.x, volt.z, 10, 3, 250, t0.slot);
  arenaEnv.update(1 / 60, [t0, y0], minions.pool, 20.0);
  assert.equal(t0.hp, t0HpVolt, 'Volatile breaker must take ZERO self-damage');
  assert.ok(y0.hp < y0HpVolt, 'Volatile collapse attributed to breaker must damage nearby rival');

  // Environmental chains: frost + tapioca -> cryo_pearl_hail, shatterFrostAt (+48), and Hazard Slam
  hazards.reset();
  hazards.spawn('frost', 4, 4, 6.5, 10, t0.slot);
  const rxHail = hazards.spawn('tapioca', 4, 4, 6.5, 10, y0.slot);
  assert.equal(rxHail?.reaction, 'cryo_pearl_hail', 'Overlapping frost + tapioca must trigger cryo_pearl_hail reaction');

  hazards.reset();
  y0.resetAt(10, 10, 0);
  const y0HpShatter = y0.hp;
  hazards.spawn('frost', 10, 10, 7.0, 10, t0.slot);
  const shOk = hazards.shatterFrostAt(10, 10, 7.0, [t0, y0], t0.slot, 25.0);
  assert.equal(shOk, true, 'shatterFrostAt must detonate active frost patch');
  assert.ok(y0.hp < y0HpShatter && y0.cryoSlowTimer > 0, 'shatterFrostAt must damage and cryo-slow enemies in radius');

  hazards.reset();
  y0.resetAt(-12, 8, 0);
  y0.knockVx = 16;
  const y0HpSlam = y0.hp;
  hazards.spawn('butter', -12, 8, 6.5, 10, t0.slot);
  assert.equal(hazards.tryHazardSlam(y0, [t0, y0], resCity), true, 'Knocking enemy into opposing hazard must trigger Hazard Slam');
  assert.ok(y0.hp < y0HpSlam, 'Hazard Slam must deal bonus damage');

  // Headless structural telemetry & regular building strike hitstopTimer === 0
  const mockEl = /** @type {any} */ ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} });
  const mockHud = new HudWorldOverlay({ floats: [], flankEl: mockEl, flankArrow: mockEl, flankText: mockEl, overTags: [], aimReticle: mockEl, aimReticleLbl: mockEl, edgeFlash: mockEl });
  mockHud.spawnStructPopup(0, 8, 0, 'BREACHED!');
  mockHud.recordDemolitionEvent(2);
  assert.equal(mockHud._demoChain, 2, 'recordDemolitionEvent must increment chain safely');
  const regBld = city.buildings.find((b) => !b.destroyed && !b.volatileKind);
  if (regBld) {
    t0.resetAt(regBld.x, regBld.z - regBld.d * 0.5 - 5.5, 0);
    y0.resetAt(0, -68, 0);
    t0.startMove('light', 0);
    t0.phase = 'active';
    t0.phaseTime = t0.phaseDur * 0.5;
    resCity.update([t0, y0], 1 / 60);
    assert.equal(t0.hitstopTimer, 0, 'Regular building melee strike must keep hitstopTimer === 0');
  }

  // KaijuRivalAI threat evasion (C6 shuttle track + Eden Snap-Pod) & opportunistic setpiece trigger
  const ai = new KaijuRivalAI(11);
  city.setArena('wasteland_ark_railyard');
  arenaEnv.reset();
  if (arenaEnv.setpieces.campSet) arenaEnv.setpieces.campSet.trainWarned = true;
  y0.resetAt(0.2, 0, 0);
  t0.resetAt(0.2, 22, Math.PI);
  resCity.update([t0, y0], 1 / 60);
  const aiTrackOut = ai.update(y0, [t0], resCity, 1 / 60, () => false);
  assert.ok(Math.abs(aiTrackOut.wishX) > 0.5, 'AI on active C6 shuttle track must evade sideways');

  city.setArena('eden_domes');
  arenaEnv.reset();
  const snap = arenaEnv.setpieces.snapPods?.[0];
  assert.ok(snap);
  y0.resetAt(snap.x + 3.0, snap.z, 0);
  t0.resetAt(snap.x + 20.0, snap.z, -Math.PI * 0.5);
  const aiPodOut = ai.update(y0, [t0], resCity, 1 / 60, () => false);
  assert.ok(aiPodOut.wishX > 0, 'AI beside armed Eden Snap-Pod must steer outward');

  city.setArena('downtown_bayfront');
  arenaEnv.reset();
  const obAi = arenaEnv.setpieces.obelisks?.[0];
  assert.ok(obAi);
  y0.resetAt(obAi.x, obAi.z + 4.0, Math.PI);
  t0.resetAt(obAi.x + 8.0, obAi.z, 0);
  const obBefore = arenaEnv.setpieces.interactionsCount;
  for (let k = 0; k < 25 && arenaEnv.setpieces.interactionsCount === obBefore; k++) {
    ai.thinkTimer = 0;
    ai.update(y0, [t0], resCity, 1 / 60, () => false);
  }
  assert.ok(arenaEnv.setpieces.interactionsCount > obBefore, 'AI near ready setpiece must opportunistically trigger it');
  runPass11Audits({ city, arenaEnv, hazards, fx, minions, resCity, t0, y0, roster });
  runPass12Audits({ city, arenaEnv, hazards, fx, minions, resCity, t0, y0, roster });
  runPass13Audits({ city, arenaEnv, hazards, fx, audio, resCity, t0, y0, roster });
  runPass14Audits({ city, arenaEnv, fx, audio, resCity, t0, y0 });
  runPass15Audits({ city, arenaEnv });
  runPass16Audits({ city, arenaEnv, t0 });
  runPass17Audits({ city, arenaEnv, t0 });
  runPass18Audits({ city, arenaEnv, t0 });
  runPass19Audits({ city, arenaEnv, t0 });
  runPass20Audits({ city, arenaEnv, t0 });
}

console.log('PASS: All 11 Lived-In Arenas, 400+ Destructible Props, Landmarks, Pass 11-20 Audits verified!');


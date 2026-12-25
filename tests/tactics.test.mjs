// @ts-check
/** Unit audit for advanced combat counterplay, navigation, hit envelopes, and building breach (`tests/tactics.test.mjs`). */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { TITAN_SCALE } from '../src/titans/defeat.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { MinionManager } from '../src/combat/minions.js';
import {
  getAnatomyBreakMods,
  getMoveHitEnvelope,
  resolveSmartComboYaw,
  shouldTriggerBackstepStrike,
} from '../src/combat/tactics.js';
import { CityArena } from '../src/world/city.js';
import { HazardManager } from '../src/world/hazards.js';
import { FxManager } from '../src/gfx/fx.js';
import { KaijuAudio } from '../src/core/audio.js';
import { collectFighterStatusPills } from '../src/ui/hud-widgets.js';
import { IsometricKaijuCamera } from '../src/game/camera.js';

function makeRoster() {
  const t = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise);
  const y = new TitanFighter(1, TITAN_SPECS.yogurt_yeti);
  const b = new TitanFighter(2, TITAN_SPECS.boba_basilisk);
  const m = new TitanFighter(3, TITAN_SPECS.melon_mint_mantis);
  return { t, y, b, m, all: [t, y, b, m] };
}

// 1, 2, 3 & 4: Branching Combos (`L -> H` Launcher), Back-Step Strike, Tell Feint Dash-Cancel, Smart Crowd-Pivot & Wake-Up Options
{
  const { t, y, b } = makeRoster();
  t.resetAt(0, 0, 0);
  y.resetAt(0, 15, Math.PI);
  b.resetAt(16, 0, -Math.PI * 0.5);

  // Branching `L -> H` Launcher route
  assert.equal(t.startMove('light', 0), true);
  while (t.phase !== 'active') t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  for (let i = 0; i < 16; i++) t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });

  // #3 Smart Crowd-Pivot: holding +X (`wishX = 1`) redirects mid-combo follow-up toward flanking Basilisk at (+16, 0)!
  const expectedToBas = Math.atan2(b.x - t.x, b.z - t.z);
  const pivotYaw = resolveSmartComboYaw(t, [y, b], 1, 0, 0);
  assert.ok(Math.abs(pivotYaw - expectedToBas) < 0.05, `Smart Crowd-Pivot must snap toward flanking rival (${expectedToBas}), got ${pivotYaw}`);
  assert.equal(t.tryChainCombo(pivotYaw, true), true, 'L -> H must chain into bespoke Launcher');
  assert.equal(t.currentMove?.id, 'launcher', 'L -> RMB must select launcher instead of skipping straight to finisher');

  // #1 Retreating Back-Step Strike detection
  t.resetAt(0, 0, 0);
  assert.equal(shouldTriggerBackstepStrike(t, 0, -1, 0), true, 'Holding away from aimYaw must trigger backstep strike');
  assert.equal(t.startMove('backstep', 0), true);
  assert.ok((t.currentMove?.lungeSpeed || 0) < 0, 'Backstep strike must propel monster backward while striking');

  // #2 Late-Tell Feint / Dash-Cancel
  t.resetAt(0, 0, 0);
  assert.equal(t.startMove('heavy', 0), true);
  assert.equal(t.phase, 'tell');
  assert.equal(t.tryTellDashCancel(1, 0), true, 'Must allow Dash-Cancel during tell phase');
  assert.equal(t.phase, 'heave', 'Tell Dash-Cancel must transition immediately into Surge Dash');

  // #4 Wake-Up Getup Shockwave Roar & Wakeup Armor
  t.triggerTopple(5.0);
  t.phaseTime = 1.2;
  assert.equal(t.tryWakeup('roar', 0, 0), true, 'Toppled fighter after 1.05s must be able to trigger Wakeup Roar');
  assert.equal(t.currentMove?.id, 'wakeup_roar');
  assert.ok(t.wakeupArmorTimer > 0.5 && t.currentPoise >= 240, 'Wakeup option must grant brief unstoppable wakeup armor');
}

// 5 & 6: Weaponized Architecture Grab/Hurl, Building Wall-Splats & Toppling Skyscraper Avalanches
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const hazards = new HazardManager(scene, fx);
  const resolver = new CombatResolver({ scene, city, hazards, fx });
  const { t, y } = makeRoster();

  // Position Tortoise near the Z = -38 Elevated Monorail Viaduct, outside clinch range (`> 15.2 * TITAN_SCALE = 22.5u`) from Yeti
  t.resetAt(0, -35.5, 0);
  y.resetAt(0, -8.0, Math.PI);
  assert.equal(resolver.weapons.tryGrabOrHurlProp(resolver, t, [y], 0), true, 'Pressing [F] near monorail outside clinch range must rip up weapon');
  assert.equal(resolver.weapons.hasHeldWeapon(t), true);
  assert.equal(t.heldPropKind, 'monorail_car');

  const yHpBefore = y.hp;
  assert.equal(resolver.weapons.hurlHeldProp(resolver, t, 0), true, 'Second [F]/[RMB] must hurl the held monorail train car');
  for (let i = 0; i < 60; i++) {
    resolver.update([t, y], 1 / 60);
  }
  assert.ok(y.hp < yHpBefore, `Hurled monorail car must deal heavy impact damage (before=${yHpBefore}, after=${y.hp})`);

  // #6 Wall-Splat against standing Tier-3 tower & Toppling Tower Avalanche
  const tower = city.buildings.find((bld) => bld.tier === 3 && !bld.destroyed);
  assert.ok(tower, 'Expected intact Tier-3 skyscraper');
  y.resetAt(tower.x - tower.w * 0.5 - 3.2, tower.z, 0);
  y.knockVx = 28;
  y.knockVz = 0;
  resolver.update([t, y], 1 / 60);
  assert.ok(y.wallSplatTimer > 0, 'High-speed knockback into skyscraper facade must trigger Wall-Splat state');

  // Force-collapse the tower next to Yeti -> must trigger Toppling Skyscraper Avalanche damage!
  const hpPreAvalanche = y.hp;
  y.wallSplatTimer = 0;
  tower.destroyed = true;
  for (let i = 0; i < 40; i++) resolver.update([t, y], 1 / 60);
  assert.ok(y.hp < hpPreAvalanche, 'Collapsing Tier-3 skyscraper must trigger Toppling Avalanche crush on nearby Titans');
}

// 7: Cross-Culinary Elemental Hazard Reactions
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const hazards = new HazardManager(scene, fx);
  const resolver = new CombatResolver({ hazards, fx });
  const { t, y } = makeRoster();
  t.resetAt(0, 0, 0);
  y.resetAt(2, 2, 0);

  // Butter + Frost => Thermal Flash-Shatter explosion!
  hazards.spawn('butter', 1, 1, 7.0, 10, t.slot);
  const rx1 = hazards.spawn('frost', 2, 1, 7.0, 10, t.slot);
  assert.equal(rx1?.reaction, 'thermal_shatter', 'Overlapping butter + frost must trigger thermal_shatter');
  resolver.update([t, y], 1 / 60);
  assert.ok(y.balance >= 30, 'Thermal Flash-Shatter must deal instant posture damage to rivals in blast radius');

  // Butter + Tapioca => Caramelized Brulee Glaze root + 1.4x shatter hit!
  hazards.reset();
  hazards.spawn('butter', 2, 2, 7.0, 10, t.slot);
  const rx2 = hazards.spawn('tapioca', 2.5, 2, 7.0, 10, t.slot);
  assert.equal(rx2?.reaction, 'brulee_glaze');
  resolver.update([t, y], 1 / 60);
  assert.ok(y.rootGlazeTimer > 1.5, 'Brulee Glaze must root rival in hardened caramel crust');
}

// 8, 9 & 10: Permanent Anatomy-Break Mods, Species-Signature Defenses & Double Collateral Clinch Crash
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const hazards = new HazardManager(scene, fx);
  const resolver = new CombatResolver({ hazards, fx });
  const { t, y, b, m } = makeRoster();

  // #8 Shatter Mantis scythes -> speed increases by +18%, arc tightens by 18%
  m.armorZones[0].broken = true;
  const mMods = getAnatomyBreakMods(m);
  assert.equal(mMods.speedMul, 1.18);
  assert.equal(mMods.arcMul, 0.82);

  // #9 Tortoise 360° Shell Retreat blocks attacks from directly BEHIND + reflects damage on Perfect Parry!
  t.resetAt(0, 0, 0); // facing +Z
  y.resetAt(0, -13 * TITAN_SCALE, 0); // directly BEHIND Tortoise!
  t.updateBraceInput(true, true, resolver.clockTime);
  const backParry = t.receiveHit({
    damage: 120,
    armorDamage: 80,
    balanceDamage: 35,
    knockX: 0,
    knockZ: 15,
    attackerX: y.x,
    attackerZ: y.z,
    clockTime: resolver.clockTime + 0.05,
  });
  assert.equal(backParry.outcome, 'perfect_brace', 'Banquet Shell 360° Shell Retreat must parry rear attacks');

  // #9 Mantis Flash-Step Cross-Parry slides onto attacker's flank!
  m.armorZones[0].broken = false;
  m.resetAt(0, 0, 0);
  y.resetAt(0, 10.5 * TITAN_SCALE, Math.PI);
  m.updateBraceInput(true, true, resolver.clockTime);
  y.startMove('light', Math.PI);
  y.phase = 'active';
  y.phaseTime = y.phaseDur * 0.5;
  resolver.update([m, y], 1 / 60);
  assert.ok(Math.abs(m.x) > 4.0, `Mantis Flash-Step Cross-Parry must slide laterally onto attacker flank (m.x=${m.x.toFixed(2)})`);

  // #10 Double Collateral Third-Party Clinch Crash hits BOTH grappling Titans!
  t.resetAt(0, 5.1 * TITAN_SCALE, Math.PI);
  y.resetAt(0, -5.1 * TITAN_SCALE, 0);
  b.resetAt(9.2 * TITAN_SCALE, 4.8 * TITAN_SCALE, -Math.PI * 0.5);
  resolver.grapple.startClinch(t, y);
  const tHp0 = t.hp;
  const yHp0 = y.hp;
  b.startMove('clinch_attempt', -Math.PI * 0.5);
  b.phase = 'active';
  b.phaseTime = b.phaseDur * 0.5;
  resolver.hitstopTimer = 0;
  resolver.update([t, y, b], 1 / 60);
  assert.ok(t.hp < tHp0 && y.hp < yHp0, 'Third-party crash into locked clinch must deal Double Collateral damage to BOTH grapplers');
}

// 11, 12 & 13: Companion Minion Sync-Pounce & Devour, Anti-Dogpile Archetype AI & Status Pills
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const hazards = new HazardManager(scene, fx);
  const audio = new KaijuAudio();
  const resolver = new CombatResolver({ scene, city, hazards, fx, audio });
  const minions = new MinionManager({ scene, city, hazards, fx, audio });
  const { t, y, b, m, all } = makeRoster();
  t.resetAt(0, 38, Math.PI);
  y.resetAt(0, -31, 0);
  b.resetAt(38, 0, -Math.PI * 0.5);
  m.resetAt(-38, 0, Math.PI * 0.5);
  minions.reset(all);

  // Sync-Pounce Assist at healthy HP
  assert.equal(minions.commandCompanion(t, y, resolver, false), 'assist');

  // Emergency Culinary Feast when Titan is below 42% HP!
  minions.reset(all);
  t.hp = 300;
  t.boil = 20;
  assert.equal(minions.commandCompanion(t, y, resolver, false), 'consume');
  assert.equal(t.hp, 510, 'Culinary Devour must heal +210 HP');
  assert.ok(t.boil > 50, 'Culinary Devour must grant massive Core Boil surge');

  // #12 Anti-Dogpile AI target selection: when Yeti is already attacking Tortoise at equal range, Mantis prefers unengaged Basilisk!
  const ai = new KaijuRivalAI(42);
  t.resetAt(0, 20, Math.PI);
  b.resetAt(0, -20, 0);
  y.resetAt(12, 20, -Math.PI * 0.5);
  y._preferredTarget = t;
  y.startMove('heavy', -Math.PI * 0.5);
  y.phase = 'commit';
  m.resetAt(-20, 0, Math.PI * 0.5);
  ai.update(m, [t, y, b], resolver, 1 / 60, () => false);
  assert.notEqual(m._preferredTarget, t, 'Anti-dogpile AI must avoid piling onto a defender already under active attack');

  // #13 Status Pills surface new combat states (`Holding debris`, `Broiler rage`, `Getup armor`)
  t.heldPropKind = 'monorail_car';
  t.wakeupArmorTimer = 0.6;
  t.armorZones[0].broken = true;
  const pills = collectFighterStatusPills(t, true).map((p) => p.label);
  assert.ok(pills.includes('Holding debris') && pills.includes('Getup armor') && pills.includes('Broiler rage'));
}

// 14: All 12 Movement & Locomotion Upgrades Audit (`src/combat/locomotion.js`, `volumes.js`, `camera.js`, `ik.js`)
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const resolver = new CombatResolver({ scene, city, fx });
  const { t, y } = makeRoster();
  /** @type {any} */ (t)._cityRef = city;

  // A. Auto-Cruise & Zero-Stamina Out-of-Combat Travel Sprint!
  t.resetAt(0, 45, Math.PI);
  y.resetAt(0, -45, 0);
  t.rivalX = y.x;
  t.rivalZ = y.z;
  t._hasRivalTarget = true;
  const stam0 = t.stamina;
  for (let i = 0; i < 45; i++) {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: -1, targetYaw: Math.PI, charge: true });
  }
  assert.equal(t.stamina, stam0, 'Out-of-combat travel sprinting must cost ZERO stamina');
  assert.ok(Math.hypot(t.vx, t.vz) > 22.0, `Scaled 1.48x Titan sprint speed must exceed 22 u/s, got ${Math.hypot(t.vx, t.vz).toFixed(1)}`);

  // Auto-Cruise engages automatically after ~0.42s of holding WASD even without holding Sprint!
  t.resetAt(0, 45, Math.PI);
  for (let i = 0; i < 40; i++) {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: -1, targetYaw: Math.PI, charge: false });
  }
  assert.ok(Math.hypot(t.vx, t.vz) > t.spec.walkSpeed * 1.15, 'Holding WASD steadily for >0.42s must engage Automatic Travel Cruise');

  // B. Decoupled Locomotion Facing vs. Lock-On
  t.resetAt(0, 0, Math.PI); // facing -Z toward locked rival at (0, -25)
  t.rivalX = 0;
  t.rivalZ = -25;
  t._hasRivalTarget = true;
  for (let i = 0; i < 18; i++) {
    // Player presses +Z (retreating 180° away from locked rival)
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: Math.PI, charge: false });
  }
  assert.ok(Math.abs(t.yaw) < 0.75, `Retreating away from lock-on must pivot body rapidly into travel direction (+Z / yaw~0), got ${t.yaw.toFixed(2)}`);

  // C. Neutral Back-Hop, Mid-Dash Steering & Monorail Vault
  t.resetAt(0, 5.0 * TITAN_SCALE, Math.PI);
  t.rivalX = 0;
  t.rivalZ = -5.0 * TITAN_SCALE;
  t._hasRivalTarget = true;
  assert.equal(t.startHeave(0, 0), true, 'Neutral [Space] at point-blank must trigger Combat Back-Hop');
  assert.ok(t.heaveDirZ > 0.8, 'Point-blank neutral [Space] must hop backward away from rival');

  // Monorail Surge Dash Hurdle Vault
  t.resetAt(0, -24.5, Math.PI);
  t._hasRivalTarget = false;
  assert.equal(t.startHeave(0, -1), true);
  let peakVaultY = 0;
  for (let i = 0; i < 30; i++) {
    t.update({ dt: 1 / 60, wishX: 0.35, wishZ: -0.94, targetYaw: null, charge: false });
    if (t.y > peakVaultY) peakVaultY = t.y;
  }
  assert.ok(peakVaultY > 5.0, `Surge Dash into monorail/low-block must vault cleanly airborne (peakY=${peakVaultY.toFixed(2)}u)`);
  assert.ok(Math.abs(t.heaveDirX) > 0.08, 'Mid-dash WASD input must micro-steer dash trajectory smoothly');
  assert.equal(t.phase, 'idle', 'Holding WASD at dash end must flow seamlessly into idle stride without heaveRecovering dead-stop');
  assert.ok(Math.hypot(t.vx, t.vz) > 12.0, 'Post-dash carry-over must preserve stride momentum');

  // D. Camera Movement-Basis Latching during 90° Quadrant Rotation (`getScreenBasisXZ(true)`)
  const mockPix = /** @type {any} */ ({ W: 1280, H: 720, camDist: 195, viewHeight: 46, camera: new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 500) });
  const cam = new IsometricKaijuCamera(mockPix);
  const b0 = cam.getScreenBasisXZ(true);
  cam.rotateQuadrant(1);
  cam.yaw += 0.25; // mid-interpolation
  const bMid = cam.getScreenBasisXZ(true);
  assert.ok(Math.abs(b0.upX - bMid.upX) < 1e-6 && Math.abs(b0.upZ - bMid.upZ) < 1e-6, 'Held WASD basis must stay latched during camera rotation');

  // E. Diagonal Tier-3 Walk-Through Crush & Wall-Slide
  const tier3Wall = city.buildings.find((bld) => bld.tier === 3 && !bld.destroyed);
  assert.ok(tier3Wall, 'Expected Tier-3 skyscraper');
  t.resetAt(tier3Wall.x, tier3Wall.z + tier3Wall.d * 0.5 + 3.6, Math.PI);
  t.vx = 5.5;
  t.vz = -12.0;
  resolver.update([t, y], 1 / 60);
  assert.ok(
    tier3Wall.damaged && t.vx >= 5.5 && t.vz <= -11.9,
    `Diagonal Godzilla walk must crush Tier-3 skyscraper bay with zero speed loss (damaged=${tier3Wall.damaged}, vx=${t.vx.toFixed(2)}, vz=${t.vz.toFixed(2)})`
  );

  const tier3Brush = city.buildings.find((bld) => bld.tier === 3 && !bld.destroyed && !bld.damaged);
  if (tier3Brush) {
    t.resetAt(tier3Brush.x, tier3Brush.z + tier3Brush.d * 0.5 + 3.6, Math.PI);
    t.vx = 0.45;
    t.vz = -0.85;
    resolver.update([t, y], 1 / 60);
    assert.ok(t.vx >= 0.45 && t.vz > -0.75, 'Feather-slow idle brush (<1.05 u/s) must glide tangentially along intact facade');
  }

  const tier1 = city.buildings.find((bld) => bld.tier === 1 && !bld.destroyed);
  assert.ok(tier1, 'Expected Tier-1 corner retail building');
  t.resetAt(tier1.x, tier1.z + tier1.d * 0.5 + 3.0, Math.PI);
  t.vx = 0;
  t.vz = -14.0;
  const resCrush1 = resolver.update([t, y], 1 / 60);
  assert.equal(resCrush1, false, 'Walking through Tier-1 storefront must never trigger hitstop stutter');
}

// 15: Skilled Telegraph Counterplay — Surge Dash I-Frames + Perfect Evade, Reactive Guard-Cancel Parry, Whiff Punish & 1v1 Minions
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const hazards = new HazardManager(scene, fx);
  const audio = new KaijuAudio();
  const resolver = new CombatResolver({ scene, city, hazards, fx, audio });
  const minions = new MinionManager({ scene, city, hazards, fx, audio });
  const { t, y } = makeRoster();

  // A. Surge Dash I-Frames + `PERFECT EVADE!` reward + mid-dash Counter-Riposte cancel!
  t.resetAt(0, 0, 0);
  y.resetAt(0, 10.2 * TITAN_SCALE, Math.PI);
  t.stamina = 60;
  t.boil = 10;
  assert.equal(t.startHeave(1, 0), true); // Surge Dash starts (stamina drops by heaveCost)
  const stamAfterDash = t.stamina;
  const hpBefore = t.hp;
  y.startMove('heavy', Math.PI);
  y.phase = 'active';
  y.phaseTime = y.phaseDur * 0.5;
  resolver.update([t, y], 1 / 60);
  assert.equal(t.hp, hpBefore, 'Surge Dash evade i-frames must take ZERO damage from sweeping enemy heavy');
  assert.equal(t.lastEvent, 'PERFECT EVADE', 'Evading through active melee zone must trigger PERFECT EVADE');
  assert.ok(t.stamina > stamAfterDash, 'PERFECT EVADE must refund stamina');
  assert.ok(t.boil > 25, 'PERFECT EVADE must reward Core Boil');
  assert.ok(t.riposteTimer > 1.0, 'PERFECT EVADE must open Counter-Riposte window');
  assert.equal(y.moveHitConfirmed, false, 'Evaded attacker must NOT get hit-confirm and must suffer full whiff recovery');
  assert.equal(t.tryRiposte(0), true, 'Player must be able to cancel directly out of Surge Dash into Counter-Riposte after Perfect Evade');

  // B. Reactive `[Shift]` Guard-Cancel out of Surge Dash / early `tell` / post-hit `recovery` into `perfect_brace`!
  t.resetAt(0, 0, 0);
  t.startMove('light', 0);
  assert.equal(t.phase, 'tell');
  t.updateBraceInput(true, true, resolver.clockTime);
  assert.equal(t.phase, 'brace', 'Fresh [Shift] press during early tell windup must reactively guard-cancel into brace');
  const parryRes = t.receiveHit({
    damage: 130,
    armorDamage: 90,
    balanceDamage: 40,
    knockX: 0,
    knockZ: -14,
    attackerX: 0,
    attackerZ: 14,
    clockTime: resolver.clockTime + 0.12,
  });
  assert.equal(parryRes.outcome, 'perfect_brace', 'Reactive guard-cancel within 320ms window must trigger Perfect Parry');

  // C. `WHIFF PUNISH!` 1.28x counter-damage & 1.42x posture break on missed attack recovery!
  y.resetAt(0, 10.2 * TITAN_SCALE, Math.PI);
  y.startMove('heavy', Math.PI);
  y.phase = 'recovery';
  y.phaseTime = 0.1;
  y.moveHitConfirmed = false; // whiffed!
  const punishRes = y.receiveHit({
    damage: 100,
    armorDamage: 60,
    balanceDamage: 30,
    knockX: 0,
    knockZ: 12,
    attackerX: 0,
    attackerZ: 0,
    clockTime: resolver.clockTime + 0.5,
  });
  assert.equal(punishRes.outcome, 'whiff_punish', 'Striking a rival during whiffed recovery must trigger whiff_punish');

  // D. 1v1 Duel Minion Filtering: passing a 2-Titan roster spawns ONLY those 2 companions and hides inactive ones!
  minions.reset([t, y]);
  const serialized1v1 = minions.serialize();
  assert.equal(serialized1v1.length, 2, '1v1 Duel mode must activate only the 2 dueling Titans companions');

  // E. 0% Late-Commit Tracking (`<= 0.30s` lock window): attacker rotation locks completely so pure footwork sidesteps evade!
  y.resetAt(0, 0, 0);
  y.startMove('clinch_attempt', 0);
  y.phase = 'commit';
  y.phaseTime = Math.max(0, y.phaseDur - 0.25); // inside 300ms locked window!
  const lockedYaw = y.yaw;
  for (let i = 0; i < 10; i++) {
    y.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI * 0.5, charge: false });
    if (y.phase !== 'commit') break;
  }
  assert.equal(y.yaw, lockedYaw, 'Attacker rotation must lock at 0% tracking during the final 300ms commit window');

  // F. Universal Swing Weight: even a whiffed light swing gouges street scars & sets whiffQuakeDone!
  t.resetAt(0, 0, 0);
  y.resetAt(0, 50, Math.PI);
  t.startMove('light', 0);
  t.phase = 'active';
  t.phaseTime = t.phaseDur * 0.85;
  resolver.update([t, y], 1 / 60);
  assert.equal(t.whiffQuakeDone, true, 'Every physical swing (including light strikes) must register street-impact weight on whiff');

  // G. Minor Minion Chip Suppression: minion pokes must NOT trigger blinding Titan hitFlashTimer clutter!
  t.hitFlashTimer = 0;
  t.receiveHit({
    damage: 18,
    armorDamage: 10,
    balanceDamage: 0,
    knockX: 1,
    knockZ: 0,
    attackerX: 5,
    attackerZ: 0,
    clockTime: 9.0,
    minorChip: true,
  });
  assert.equal(t.hitFlashTimer, 0, 'Minor companion minion chip must never obscure Titan telegraph/parry glints with hitFlash');
}

// 16: Deliberate Pacing, 1:1 Honest Hit-Cones, 520ms Commit Lock, In-Pocket Tactical Sidestep, Startup Counter-Hits & AI Turn-Taking
{
  const { t, y, b, m } = makeRoster();

  // A. Exact 1:1 Hit-Cone-to-Telegraph Parity (zero +0.25 rad phantom cone padding!)
  const env = getMoveHitEnvelope(t, t.spec.moves.light);
  let lastTeleR = 0;
  let lastTeleArc = 0;
  const mockFx = /** @type {any} */ ({
    setTelegraph: (_slot, active, _x, _z, _yaw, r, _kind, _prog, arc) => {
      if (active) {
        lastTeleR = r;
        lastTeleArc = arc;
      }
    },
    spawnScar: () => {},
    ring: () => {},
    dustPlume: () => {},
    slashArc: () => {},
    burst: () => {},
    clashHalo: () => {},
    setBeam: () => {},
    setClashSphere: () => {},
  });
  const resolver = new CombatResolver({ fx: mockFx });

  t.resetAt(0, 0, 0);
  y.resetAt(0, 20, Math.PI);
  t.startMove('light', 0);
  resolver.update([t, y], 1 / 60);
  assert.ok(Math.abs(lastTeleR - env.reach) < 1e-6 && Math.abs(lastTeleArc - env.effArc) < 1e-6, '3D ground telegraph must match 1:1 getMoveHitEnvelope reach & arc');

  // Standing 0.04 rad OUTSIDE `env.halfArc` at strike distance must take ZERO hits (no invisible +0.25 rad phantom hit cone!)
  const standD = env.reach * 0.92;
  const outAng = env.halfArc + 0.04;
  t.resetAt(0, 0, 0);
  y.resetAt(Math.sin(outAng) * standD, Math.cos(outAng) * standD, Math.PI);
  const yHpOut = y.hp;
  t.startMove('light', 0);
  t.phase = 'active';
  t.phaseTime = t.phaseDur * 0.5;
  resolver.update([t, y], 1 / 60);
  assert.equal(y.hp, yHpOut, 'Defender standing 0.04 rad outside telegraph cone must evade cleanly with zero phantom hitbox padding');

  // Standing 0.04 rad INSIDE `env.halfArc` at the same distance MUST connect!
  const inAng = env.halfArc - 0.04;
  t.resetAt(0, 0, 0);
  y.resetAt(Math.sin(inAng) * standD, Math.cos(inAng) * standD, Math.PI);
  t.startMove('light', 0);
  t.phase = 'active';
  t.phaseTime = t.phaseDur * 0.5;
  resolver.update([t, y], 1 / 60);
  assert.ok(y.hp < yHpOut, 'Defender standing inside telegraph cone must be struck');

  // B. 360ms Hard 0%-Tracking Commit Lock (including Grapple Pounces!) & Zero Magnetic `gapBoost` Vacuuming
  y.resetAt(0, 0, 0);
  y.startMove('clinch_attempt', 0);
  y.phase = 'commit';
  y.phaseTime = Math.max(0, y.phaseDur - 0.34); // 340ms before active (inside 360ms Commit Lock)!
  const lockedGrabYaw = y.yaw;
  for (let i = 0; i < 16; i++) {
    y.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI * 0.5, charge: false });
    if (y.phase !== 'commit') break;
  }
  assert.equal(y.yaw, lockedGrabYaw, 'Grapple pounce rotation must stay 0%-tracking locked across the full 360ms Commit Lock Window');

  // Zero magnetic gapBoost vacuuming
  t.resetAt(0, 0, 0);
  t._hasRivalTarget = false;
  t.startMove('light', 0);
  while (/** @type {string} */ (t.phase) !== 'recovery' && /** @type {string} */ (t.phase) !== 'idle') {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  }
  const emptyAirLungeZ = t.z;

  t.resetAt(0, 0, 0);
  y.resetAt(0, 29.5, Math.PI);
  t.rivalX = y.x;
  t.rivalZ = y.z;
  t._hasRivalTarget = true;
  t.startMove('light', 0);
  while (/** @type {string} */ (t.phase) !== 'recovery' && /** @type {string} */ (t.phase) !== 'idle') {
    resolver.update([t, y], 1 / 60);
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  }
  assert.ok(Math.abs(t.z - emptyAirLungeZ) < 0.05, `Target ahead must add 0.00u of magnetic gapBoost homing (${t.z.toFixed(2)} vs ${emptyAirLungeZ.toFixed(2)})`);
  assert.equal(y.hp, y.spec.maxHp, 'Out-of-range light swing must honestly whiff without vacuuming onto distant defender');

  // C. Two-Gear Engagement Stride & 14-Stamina In-Pocket Tactical Sidestep
  t.resetAt(0, 0, 0);
  t.rivalX = 0;
  t.rivalZ = 16.0;
  t._hasRivalTarget = true;
  for (let i = 0; i < 45; i++) {
    t.update({ dt: 1 / 60, wishX: 1, wishZ: 0, targetYaw: 0, charge: false });
  }
  assert.equal(/** @type {any} */ (t).autoCruiseTimer, 0, 'Close-range combat footsies must suppress involuntary Auto-Cruise');
  assert.ok(Math.hypot(t.vx, t.vz) > t.spec.walkSpeed * 0.86 && Math.hypot(t.vx, t.vz) < t.spec.walkSpeed * 0.99, 'Close-range footsies walk speed must stay responsive yet grounded (~0.94x)');

  t.resetAt(0, 0, 0);
  t.stamina = 80;
  t.rivalX = 0;
  t.rivalZ = 13.0;
  t._hasRivalTarget = true;
  assert.equal(t.startHeave(1, 0, false), true, 'In-pocket [Space] must trigger Tactical Sidestep');
  assert.equal(t.stamina, 66, 'In-pocket Tactical Sidestep must cost only 14 Stamina');
  while (t.phase === 'heave') {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  }
  assert.ok(t.x > 4.5 && t.x < 10.5, `In-pocket Tactical Sidestep must cover ~6-8u onto flank without overshooting (x=${t.x.toFixed(2)}u)`);

  // D. Universal 1.28x Startup `COUNTER-HIT!` & Asymmetric 1.42x Whiff Recovery Lag!
  y.resetAt(0, 0, 0);
  const idleHit = y.receiveHit({
    damage: 100,
    armorDamage: 30,
    balanceDamage: 30,
    knockX: 0,
    knockZ: 6,
    attackerX: 10, // flank angle (unarmored on Yeti!)
    attackerZ: 0,
    clockTime: 10.0,
  });
  y.resetAt(0, 0, 0);
  y.startMove('heavy', 0);
  assert.equal(y.phase, 'tell');
  const counterHit = y.receiveHit({
    damage: 100,
    armorDamage: 30,
    balanceDamage: 30,
    knockX: 0,
    knockZ: 6,
    attackerX: 10,
    attackerZ: 0,
    clockTime: 11.0,
  });
  assert.equal(counterHit.outcome, 'interrupted');
  assert.equal(y.lastEvent, 'COUNTER-HIT!');
  assert.equal(counterHit.finalDamage, Math.round(idleHit.finalDamage * 1.28), 'Stuffing a rival tell windup must deal 1.28x Counter-Hit damage');
  assert.ok(y.recoilTimer >= 0.5 && y.phaseDur >= 1.0, 'Counter-stuffed attacker must suffer 1.05s staggered crumple');

  // Asymmetric Whiff Recovery (1.42x)
  t.resetAt(0, 0, 0);
  t.startMove('heavy', 0);
  t.phase = 'active';
  t.moveHitConfirmed = true;
  t.phaseTime = t.phaseDur;
  t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  const hitRecovDur = t.phaseDur;

  t.resetAt(0, 0, 0);
  t.startMove('heavy', 0);
  t.phase = 'active';
  t.moveHitConfirmed = false;
  t.phaseTime = t.phaseDur;
  t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  const whiffRecovDur = t.phaseDur;
  assert.ok(Math.abs(whiffRecovDur / hitRecovDur - 1.42) < 0.02, `Whiffed recovery must be 1.42x hit-confirmed recovery (${whiffRecovDur.toFixed(2)} vs ${hitRecovDur.toFixed(2)})`);
  t.phaseTime = whiffRecovDur * 0.45;
  t.updateBraceInput(true, true, 15.0);
  assert.equal(t.phase, 'recovery', 'Whiffed attacker must not be able to guard-cancel during the first 68% of whiff recovery');

  // E. AI 320ms Human Reaction Delay & Tell-Inclusive Multi-Titan Anti-Dogpile Hold!
  const ai1 = new KaijuRivalAI(101);
  t.resetAt(0, 0, 0);
  y.resetAt(0, 14, Math.PI);
  t.startMove('heavy', 0);
  t.phaseTime = 0.08; // Only 80ms into tell (< 320ms human reaction threshold!)
  ai1.thinkTimer = 0;
  ai1.update(y, [t], resolver, 1 / 60, () => false);
  assert.notEqual(y.phase, 'brace', 'AI must not frame-1 input-read and parry an 80ms-old player windup');

  // Multi-AI Anti-Dogpile
  const ai2 = new KaijuRivalAI(202);
  t.resetAt(0, 0, 0);
  y.resetAt(0, 15, Math.PI);
  m.resetAt(15, 0, -Math.PI * 0.5);
  y._preferredTarget = t;
  y.startMove('heavy', Math.PI); // Yeti is in `tell`!
  assert.equal(y.phase, 'tell');
  m._preferredTarget = t;
  ai2.target = t;
  ai2.targetTimer = 5.0;
  ai2.thinkTimer = 0;
  ai2.update(m, [t, y], resolver, 1 / 60, () => false);
  assert.equal(m.phase, 'idle', 'Second AI must hold off attacking while another AI is already winding up (`tell`) on the same target');

  // F. Fluid Combat & Smooth Navigation Audit
  t.resetAt(0, 40, 0);
  y.resetAt(-30, -30, 0);
  b.resetAt(-30, -18, Math.PI);
  resolver.hasPlayerContext = true;
  resolver.playerSlot = t.slot;
  y.startMove('heavy', 0);
  y.phase = 'active';
  y.phaseTime = y.phaseDur * 0.5;
  const allFrozen = resolver.update([t, y, b], 1 / 60);
  assert.equal(allFrozen, false, 'AI-vs-AI collision across the arena must NOT globally freeze the simulation');
  assert.ok(y.hitstopTimer > 0 && b.hitstopTimer > 0, 'Striking AI pair must experience crisp local per-fighter hitstop');
  assert.equal(t.hitstopTimer, 0, 'Uninvolved player Titan must experience 0ms of off-screen AI hitstop');
  assert.equal(resolver.hitSlowTimer, 0, 'AI-vs-AI impacts must NOT trigger global camera slow-mo on the player');

  // Whiff recovery stamina-taxed dodge-cancel (`< 50%` locked out, `>= 50%` allowed at +4 stamina tax)
  t.resetAt(0, 0, 0);
  t.stamina = 80;
  t.startMove('heavy', 0);
  t.phase = 'recovery';
  t.moveHitConfirmed = false;
  t.phaseDur = 0.90 * 1.42;
  t.phaseTime = t.phaseDur * 0.30;
  assert.equal(t.tryHitConfirmDash(1, 0), false, 'Early whiff recovery (<50%) must stay open to punishment');
  t.phaseTime = t.phaseDur * 0.55;
  assert.equal(t.tryHitConfirmDash(1, 0), true, 'Back half of whiff recovery (>=50%) must allow stamina-taxed dodge-cancel');
  assert.equal(t.phase, 'heave');

  // Frame-1 `heaveRecovering` cancel into attack (`canAct === true` during post-dash settle!)
  t.heaveRecovering = true;
  t.phaseTime = 0.01;
  assert.equal(t.canAct, true, 'Post-dash heaveRecovering must allow frame-1 attack/guard/grapple flow');
  assert.equal(t.startMove('light', 0), true);

  // Single-cylinder smooth navigation hull
  const navScene = new THREE.Scene();
  const navCity = new CityArena(navScene, mockFx);
  const tower = navCity.buildings.find((bld) => bld.tier === 3 && !bld.destroyed);
  assert.ok(tower);
  const navClearX = tower.x - tower.w * 0.5 - t.spec.radius * 0.82;
  t.resetAt(navClearX, tower.z, 0);
  const navRes0 = new CombatResolver({ city: navCity, fx: mockFx });
  navRes0.update([t], 1 / 60);
  const settledX = t.x;
  const settledZ = t.z;
  for (let step = 1; step <= 12; step++) {
    t.yaw = (step / 12) * Math.PI * 2;
    navRes0.update([t], 1 / 60);
  }
  assert.ok(
    Math.hypot(t.x - settledX, t.z - settledZ) < 0.01,
    'Turning 360° beside a skyscraper in neutral locomotion must cause 0.00u head/shoulder snag pushout'
  );

  // G. Zero Invisible-Wall Contact & Grounded Building Breach
  for (const defYaw of [Math.PI, Math.PI * 0.5, 0]) {
    for (const moveId of ['light', 'clinch_attempt']) {
      resolver.reset();
      t.resetAt(0, 0, 0);
      y.resetAt(0, 15.5, defYaw);
      for (let k = 0; k < 40; k++) {
        t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
        resolver.update([t, y], 1 / 60);
      }
      const touchDist = Math.hypot(y.x - t.x, y.z - t.z);
      assert.ok(touchDist < 13.8, `Physical body touch must not hit an invisible 18u wall (dist=${touchDist.toFixed(2)}u, defYaw=${defYaw.toFixed(2)})`);
      const hpPre = y.hp;
      assert.equal(t.startMove(moveId, 0), true);
      let connected = false;
      for (let k = 0; k < 80; k++) {
        resolver.update([t, y], 1 / 60);
        t.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
        y.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: defYaw, charge: false });
        if (moveId === 'clinch_attempt' ? resolver.grapple.active : y.hp < hpPre) {
          connected = true;
          break;
        }
      }
      assert.equal(connected, true, `${moveId} from physical contact must reliably connect against defYaw=${defYaw.toFixed(2)}`);
    }
  }

  // Grounded building plow (`f.y === 0`) across Tier-1, Tier-2 & Tier-3
  const tier1Bld = navCity.buildings.find((bld) => bld.tier === 1 && !bld.destroyed);
  assert.ok(tier1Bld, 'Expected Tier-1 building');
  t.resetAt(tier1Bld.x, tier1Bld.z - tier1Bld.d * 0.5 - 8.5, 0);
  t._hasRivalTarget = false;
  let maxWalkY = 0;
  for (let k = 0; k < 100; k++) {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: k > 35 });
    navRes0.update([t], 1 / 60);
    if ((t.y || 0) > maxWalkY) maxWalkY = t.y || 0;
  }
  assert.equal(maxWalkY, 0, `Walking/sprinting through Tier-1 building must cause 0.00u vertical bounce (got y=${maxWalkY.toFixed(3)})`);
  assert.ok(t.z > tier1Bld.z + 1.5, 'Titan must plow straight through Tier-1 building at ground level');

  const tier2Bld = navCity.buildings.find((bld) => bld.tier === 2 && !bld.destroyed);
  assert.ok(tier2Bld, 'Expected Tier-2 building');
  t.resetAt(tier2Bld.x, tier2Bld.z - tier2Bld.d * 0.5 - 3.5, 0);
  const startZ2 = t.z;
  for (let k = 0; k < 75; k++) {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
    navRes0.update([t], 1 / 60);
    assert.equal(t.y || 0, 0, 'Walking through Tier-2 building must keep Titan grounded at y=0');
  }
  assert.ok(t.z > tier2Bld.z + 1.5 && t.z - startZ2 > 11.0, `Walking Titan must plow straight through Tier-2 building effortlessly (z=${t.z.toFixed(2)} vs bldZ=${tier2Bld.z.toFixed(2)})`);

  const tier3Breach = navCity.buildings.find((bld) => bld.tier === 3 && !bld.destroyed);
  assert.ok(tier3Breach, 'Expected Tier-3 skyscraper for sustained breach');
  t.resetAt(tier3Breach.x, tier3Breach.z - tier3Breach.d * 0.5 - 3.2, 0);
  const preWalkHp = t.hp;
  for (let k = 0; k < 95; k++) {
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
    navRes0.update([t], 1 / 60);
    assert.equal(t.y || 0, 0, 'Walking through Tier-3 skyscraper must keep Titan grounded at y=0');
    assert.equal(t.wallSplatTimer || 0, 0, 'Walking through Tier-3 skyscraper must never self-trigger wall-splat squash bounce');
  }
  assert.equal(t.hp, preWalkHp, 'Walking through a building must never self-inflict skyscraper avalanche damage/knockback');
  assert.ok(t.z > tier3Breach.z + 1.0, `Sustained forward walk (>=0.16s) must breach Tier-3 skyscraper with zero ghost-wall stalling (z=${t.z.toFixed(2)} vs bldZ=${tier3Breach.z.toFixed(2)})`);
}

console.log('All Slow, Weighty, Skill-Rewarding Combat & 1v1 Audits verified in tactics.test.mjs!');

// The levels of difficulty, measured against each other, and practice
await import('./difficulty-audit.mjs');
await import('./practice-audit.mjs');

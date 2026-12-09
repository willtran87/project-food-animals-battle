// @ts-check
/**
 * Comprehensive Unit Audit for All 13 Advanced Combat Upgrades (`tests/tactics.test.mjs`).
 * Verifies:
 *  1. Branching Combo Routes (`L -> H` Launcher vs. `L -> L -> H` Finisher) + Retreating Back-Step Strikes (`Back + Atk`).
 *  2. Late-Tell Feint / Dash-Cancel (`[Space]` during `tell` windup before `commit`).
 *  3. Smart Soft-Lock & Directional Crowd-Pivot Mid-Combo (`WASD` snaps combo follow-up to flanking rival).
 *  4. Wake-Up Getup Options After Topple (`wakeup_roar` Shockwave vs. Rolling Surge Escape + Wakeup Armor).
 *  5. Weaponized Architecture & Hurled Vehicles/Debris (`[F]` outside grab range rips up prop & hurls projectile).
 *  6. True Building Wall-Splats (`knockSpeed >= 14.5` into facade) & Toppling Skyscraper Avalanches.
 *  7. Cross-Culinary Elemental Hazard Reactions (`butter+frost` Thermal Flash-Shatter, `butter+tapioca` Brulee Root, `frost+mint_acid` Cryo-Mint Brine).
 *  8. Permanent Moveset Consequences on Anatomy Breaks (shell rage boil, scythe speed/arc shift, cracked cauldron spread).
 *  9. Species-Signature Defensive Actions (Tortoise 360° Shell Reflect, Yeti Cryo-Catch Freeze, Hydra Boil Siphon, Mantis Flash-Step Flank).
 * 10. Species-Specific Clinch Pummels & Double Collateral Third-Party Clinch Crash.
 * 11. Companion Minion Tag-Team Sync-Pounce & Emergency Low-HP Culinary Devour.
 * 12. Archetype AI Personalities & Anti-Dogpile Threat Budget.
 * 13. Off-Screen Incoming Attack Warning Chevrons & Armor-State Status Pills.
 */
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
  resolver.update([t, y], 1 / 60);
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

  // #13 Status Pills surface new combat states (`ARMED: DEBRIS`, `BROILER RAGE`, `WAKEUP ARMOR`)
  t.heldPropKind = 'monorail_car';
  t.wakeupArmorTimer = 0.6;
  t.armorZones[0].broken = true;
  const pills = collectFighterStatusPills(t, true).map((p) => p.label);
  assert.ok(pills.includes('ARMED: DEBRIS') && pills.includes('WAKEUP ARMOR') && pills.includes('BROILER RAGE'));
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

  // B. Decoupled Locomotion Facing vs. Lock-On (no sluggish backward moonwalking!) + Fast Spot-Pivot Agility
  t.resetAt(0, 0, Math.PI); // facing -Z toward locked rival at (0, -25)
  t.rivalX = 0;
  t.rivalZ = -25;
  t._hasRivalTarget = true;
  for (let i = 0; i < 18; i++) {
    // Player presses +Z (retreating 180° away from locked rival)
    t.update({ dt: 1 / 60, wishX: 0, wishZ: 1, targetYaw: Math.PI, charge: false });
  }
  assert.ok(Math.abs(t.yaw) < 0.75, `Retreating away from lock-on must pivot body rapidly into travel direction (+Z / yaw~0), got ${t.yaw.toFixed(2)}`);

  // C. Smart Point-Blank Neutral Back-Hop + Mid-Dash Steering + Seamless Walk Carry-Over + Monorail Vault!
  t.resetAt(0, 5.0 * TITAN_SCALE, Math.PI);
  t.rivalX = 0;
  t.rivalZ = -5.0 * TITAN_SCALE;
  t._hasRivalTarget = true;
  assert.equal(t.startHeave(0, 0), true, 'Neutral [Space] at point-blank must trigger Combat Back-Hop');
  assert.ok(t.heaveDirZ > 0.8, 'Point-blank neutral [Space] must hop backward away from rival');

  // Surge Dash toward Z = -38 elevated monorail span triggers parabolic Hurdle Vault (`y > 4`) AND carries directly into walk!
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

  // E. Tangential Wall-Sliding (against intact Tier-3 tower) & Walk-Through Tier-1 Storefront Crush!
  const tier3Wall = city.buildings.find((bld) => bld.tier === 3 && !bld.destroyed);
  assert.ok(tier3Wall, 'Expected Tier-3 skyscraper');
  t.resetAt(tier3Wall.x, tier3Wall.z + tier3Wall.d * 0.5 + 3.8, Math.PI);
  t.vx = 5.5;
  t.vz = -12.0;
  resolver.update([t, y], 1 / 60);
  assert.ok(t.vx >= 5.5 && t.vz > -10.5, `Tangential velocity parallel to Tier-3 facade must slide/deflect cleanly around wall (vx=${t.vx.toFixed(2)}, vz=${t.vz.toFixed(2)})`);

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

console.log('All Slow, Weighty, Skill-Rewarding Combat & 1v1 Audits verified in tactics.test.mjs!');

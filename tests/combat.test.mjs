// @ts-check
/**
 * Headless Node Unit Tests for Heavy-Commitment 1v1 Kaiju Combat Mechanics (`tests/combat.test.mjs`).
 * Verifies:
 *  1. 4-phase action commitment (`tell -> commit -> active -> recovery`) & zero twitch-cancel invariant.
 *  2. Early wind-up (`tell`) interruption vs. committed (`commit`) hyper-armor poise.
 *  3. Directional anatomical armor mitigation & Part-Break shattering (`carapace`, `gauntlets`).
 *  4. Perfect Brace just-frame deflection vs. sustained Hold-Brace damage mitigation.
 *  5. Clinch lock-up countering passive Hold-Brace + Clinch Maul/Throw resolution.
 *  6. Head-on Breath Beam Clash tug-of-war -> Beam-Win Power Move freeze & climax payload.
 */
import assert from 'node:assert/strict';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { TITAN_SCALE } from '../src/titans/defeat.js';

function makePair() {
  const tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, null);
  const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, null);
  tortoise.resetAt(0, 6, Math.PI); // facing -Z (toward Yeti)
  yeti.resetAt(0, -6, 0); // facing +Z (toward Tortoise)
  return { tortoise, yeti };
}

// Test 1: 4-phase commitment & zero twitch-canceling
{
  const { tortoise } = makePair();
  assert.equal(tortoise.startMove('heavy'), true);
  assert.equal(tortoise.phase, 'tell');
  // Cannot cancel into light or heave once committed!
  assert.equal(tortoise.startMove('light'), false);
  assert.equal(tortoise.startHeave(1, 0), false);

  const phasesSeen = new Set([tortoise.phase]);
  for (let i = 0; i < 340; i++) {
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    phasesSeen.add(tortoise.phase);
  }
  assert.deepEqual([...phasesSeen], ['tell', 'commit', 'active', 'recovery', 'idle']);
}

// Test 2: Early wind-up (`tell`) has 0 poise (interruptible), while `commit` activates poise
{
  const { tortoise, yeti } = makePair();
  tortoise.startMove('charge_heavy');
  assert.equal(tortoise.phase, 'tell');
  const resEarly = tortoise.receiveHit({
    damage: 75,
    armorDamage: 40,
    balanceDamage: 22,
    knockX: 0,
    knockZ: 4,
    attackerX: yeti.x,
    attackerZ: yeti.z,
    clockTime: 1.0,
  });
  assert.equal(resEarly.outcome, 'interrupted');
  assert.equal(tortoise.phase, 'recovery');

  // Now advance a new Charge-Heavy into `commit` (poise = 110) and confirm a 22-balance poke does NOT interrupt it
  tortoise.resetAt(0, 6, Math.PI);
  tortoise.startMove('charge_heavy');
  while (tortoise.phase === 'tell') {
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
  }
  assert.equal(tortoise.phase, 'commit');
  tortoise.receiveHit({
    damage: 75,
    armorDamage: 40,
    balanceDamage: 22,
    knockX: 0,
    knockZ: 4,
    attackerX: yeti.x,
    attackerZ: yeti.z,
    clockTime: 2.0,
  });
  assert.equal(tortoise.phase, 'commit', 'Committed heavy swing must hold poise through light poke');
}

// Test 3: Directional Anatomical Armor & Part-Break shattering
{
  const { tortoise, yeti } = makePair();
  // Yeti has front `gauntlets` armor (mitigation 0.40, maxHp 270)
  const r1 = yeti.receiveHit({
    damage: 100,
    armorDamage: 150,
    balanceDamage: 20,
    knockX: 0,
    knockZ: -5,
    attackerX: tortoise.x,
    attackerZ: tortoise.z,
    clockTime: 1.0,
  });
  assert.equal(r1.outcome, 'armored');
  assert.equal(r1.finalDamage, 60);

  // Second heavy hit shatters Yeti's Cryo-Crystal Gauntlets -> triggers PART BREAK & Topple!
  const r2 = yeti.receiveHit({
    damage: 100,
    armorDamage: 150,
    balanceDamage: 20,
    knockX: 0,
    knockZ: -5,
    attackerX: tortoise.x,
    attackerZ: tortoise.z,
    clockTime: 2.0,
  });
  assert.equal(r2.outcome, 'part_break');
  assert.equal(yeti.armorZones[0].broken, true);
  assert.equal(yeti.phase, 'toppled');
}

// Test 4: Perfect Brace vs. Hold-Brace
{
  const { tortoise, yeti } = makePair();
  tortoise.updateBraceInput(true, true, 5.0);
  assert.equal(tortoise.phase, 'brace');
  // Hit 120ms after brace press -> within 230ms Perfect Brace window!
  const perf = tortoise.receiveHit({
    damage: 160,
    armorDamage: 100,
    balanceDamage: 40,
    knockX: 0,
    knockZ: 10,
    attackerX: yeti.x,
    attackerZ: yeti.z,
    clockTime: 5.12,
  });
  assert.equal(perf.outcome, 'perfect_brace');
  assert.equal(perf.finalDamage, 0);
  assert.equal(tortoise.hp, tortoise.spec.maxHp);

  // Hit 600ms after brace press -> sustained Hold-Brace mitigation
  const held = tortoise.receiveHit({
    damage: 100,
    armorDamage: 40,
    balanceDamage: 20,
    knockX: 0,
    knockZ: 10,
    attackerX: yeti.x,
    attackerZ: yeti.z,
    clockTime: 5.65,
  });
  assert.equal(held.outcome, 'braced');
  assert.equal(held.finalDamage, 16); // 84% shell brace mitigation
}

// Test 5: Clinch counters passive Hold-Bracing + Frozen-Time Power Move Director lifecycle
{
  const { tortoise, yeti } = makePair();
  const pmDirector = new PowerMoveDirector({});
  const resolver = new CombatResolver({
    onPowerMoveTrigger: (atk, vic, key, bld) => pmDirector.start(atk, vic, key, bld || null),
  });

  yeti.updateBraceInput(true, true, 0);
  tortoise.startMove('clinch_attempt', Math.PI);
  for (let i = 0; i < 135 && !resolver.clinchActive; i++) {
    const frozen = resolver.update(tortoise, yeti, 1 / 60);
    if (!frozen) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.equal(resolver.clinchActive, true, 'Clinch should lock up a Hold-Bracing rival');
  resolver.resolveClinchAction(tortoise, 'maul');
  assert.equal(resolver.clinchActive, false);
  assert.ok(yeti.hp < yeti.spec.maxHp);

  // Topple Yeti and run full frozen-time BROILER JAW-PRY Execution Power Move!
  const hpBefore = yeti.hp;
  yeti.triggerTopple(4.0);
  assert.equal(pmDirector.start(tortoise, yeti, 'execution', null), true);
  assert.equal(pmDirector.active, true);
  for (let i = 0; i < 300 && pmDirector.active; i++) {
    pmDirector.update(1 / 60);
  }
  assert.equal(pmDirector.active, false, 'Power Move scene must complete and unfreeze cleanly');
  assert.equal(yeti.hp, hpBefore - TITAN_SPECS.sandwich_tortoise.powerMoves.execution.damage);
}

// Test 6: Head-On Breath Beam Clash -> Beam-Win Power Move trigger
{
  const { tortoise, yeti } = makePair();
  tortoise.resetAt(0, 14, Math.PI);
  yeti.resetAt(0, -14, 0);
  tortoise.boil = 100;
  yeti.boil = 100;

  let triggeredKey = '';
  const resolver = new CombatResolver({
    onPowerMoveTrigger: (_atk, _vic, key) => {
      triggeredKey = key;
    },
  });

  tortoise.startMove('breath', Math.PI);
  yeti.startMove('breath', 0);

  for (let i = 0; i < 300 && !triggeredKey; i++) {
    resolver.update(tortoise, yeti, 1 / 60);
    if (resolver.beamClashActive) {
      resolver.pushBeamClash(0, 0.12);
    } else {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.equal(triggeredKey, 'beam_win', 'Overpowering a Beam Clash must trigger the beam_win Power Move');
}

// Test 7: High-Speed 3-Hit Combo Chain, Vaulting Quake-Leap (`y > 8`), Riposte & Ranged Fissure/Mortars
{
  const { tortoise, yeti } = makePair();
  tortoise.resetAt(0, 20, Math.PI);
  yeti.resetAt(0, -4, 0);

  // A. 3-hit advancing combo chain (`light -> light_2 -> combo_finisher`) covers huge range!
  const startZ = tortoise.z;
  assert.equal(tortoise.startMove('light', Math.PI), true);
  let chained2 = false;
  let chained3 = false;
  for (let i = 0; i < 320; i++) {
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    if (!chained2 && tortoise.currentMove?.id === 'light' && tortoise.tryChainCombo(Math.PI, false)) {
      chained2 = true;
    } else if (chained2 && !chained3 && tortoise.currentMove?.id === 'light_2' && tortoise.tryChainCombo(Math.PI, false)) {
      chained3 = true;
    }
  }
  assert.equal(chained2, true, 'Light 1 should chain into Light 2 during late active / early recovery');
  assert.equal(chained3, true, 'Light 2 should chain into Combo Finisher');
  assert.ok(startZ - tortoise.z > 8.5, `3-hit combo should advance > 8.5 world units (covered ${(startZ - tortoise.z).toFixed(1)}u)`);

  // B. Airborne Vaulting Quake-Leap (`charge_heavy`) lifts Titan > 8u into the air and crosses > 12u!
  yeti.resetAt(0, -18, 0);
  assert.equal(yeti.startMove('charge_heavy', 0), true);
  let maxLeapY = 0;
  for (let i = 0; i < 360; i++) {
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    if (yeti.y > maxLeapY) maxLeapY = yeti.y;
  }
  assert.ok(maxLeapY > 10, `Vaulting Quake-Leap must launch airborne > 10u (got ${maxLeapY.toFixed(1)}u)`);
  assert.equal(yeti.y, 0, 'Titan must land cleanly back at y = 0 after leap');

  // C. Ranged Permafrost Crystal Fissure hits downrange rival (> 22u away!)
  tortoise.resetAt(0, 12, Math.PI);
  yeti.resetAt(0, -12, 0);
  const resolver = new CombatResolver({});
  const hpBeforeFissure = tortoise.hp;
  assert.equal(yeti.startMove('heavy', 0), true);
  for (let i = 0; i < 215; i++) {
    if (!resolver.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.ok(tortoise.hp < hpBeforeFissure, '28u Traveling Permafrost Fissure must strike distant rival across the street');
}

// Test 8: Run-Up Momentum Stampede (`charge_smash`), Physical Parry Rebound Recoil & Mutual Head-On Strike Clash
{
  const { tortoise, yeti } = makePair();

  // A. Run-Up Momentum builds during sprint and converts into `charge_smash`!
  tortoise.resetAt(0, 32, Math.PI);
  for (let i = 0; i < 36; i++) {
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: -1, targetYaw: Math.PI, charge: true });
  }
  assert.ok(tortoise.momentum >= 0.45, `Expected run-up momentum >= 0.45, got ${tortoise.momentum.toFixed(2)}`);
  const zBeforeSmash = tortoise.z;
  assert.equal(tortoise.tryChargeSmash(Math.PI), true);
  assert.equal(tortoise.currentMove?.id, 'charge_smash');
  for (let i = 0; i < 140; i++) {
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
  }
  assert.ok(zBeforeSmash - tortoise.z > 13.5, 'Run-Up Stampede must cover > 13.5u of heavy forward ground');

  // B. Physical Parry puts attacker into thrown-back `recoilTimer` + grants defender `riposteTimer`!
  tortoise.resetAt(0, 5.2, Math.PI);
  yeti.resetAt(0, -5.2, 0);
  const resolver = new CombatResolver({});
  yeti.startMove('light', 0);
  while (!(yeti.phase === 'active' && yeti.phaseTime >= yeti.phaseDur * 0.35)) {
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  }
  tortoise.updateBraceInput(true, true, resolver.clockTime);
  assert.ok(tortoise.parryFlashTimer > 0, 'Fresh parry tap must activate parryFlashTimer');
  resolver.update(tortoise, yeti, 1 / 60);
  assert.ok(yeti.recoilTimer > 0, 'Parried attacker must enter physical rebound recoilTimer');
  assert.ok(tortoise.riposteTimer > 0, 'Defender must gain riposte counter window');

  // C. Head-On Mutual Strike Clash rebounds BOTH 60,000-ton Titans simultaneously!
  tortoise.resetAt(0, 8, Math.PI);
  yeti.resetAt(0, -8, 0);
  const resolverClash = new CombatResolver({});
  tortoise.startMove('dash_attack', Math.PI);
  yeti.startMove('dash_attack', 0);
  let clashed = false;
  for (let i = 0; i < 135; i++) {
    if (!resolverClash.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
    if (tortoise.recoilTimer > 0 && yeti.recoilTimer > 0) {
      clashed = true;
      break;
    }
  }
  assert.equal(clashed, true, 'Mutual head-on heavy/dash collision must trigger simultaneous two-body Strike Clash recoil');
}

// Test 9: Flesh-on-Shell Clinch Lock, WASD Sumo Drive/Spin, Real-Time Airborne Rotational Hurl & Inelastic Body-Check
{
  const { tortoise, yeti } = makePair();
  const resolver = new CombatResolver({});

  // A. Clinch closes the old 14.9u air gap down to ~9.5u physical chest-to-chest contact!
  tortoise.resetAt(0, 6.8, Math.PI);
  yeti.resetAt(0, -6.8, 0);
  tortoise.startMove('clinch_attempt', Math.PI);
  for (let i = 0; i < 135 && !resolver.clinchActive; i++) {
    if (!resolver.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.equal(resolver.clinchActive, true, 'Clinch lock-up must activate');
  const lockDist = Math.hypot(yeti.x - tortoise.x, yeti.z - tortoise.z);
  assert.ok(
    lockDist <= 11.0 * TITAN_SCALE && lockDist >= 9.6 * TITAN_SCALE,
    `Clinch separation must form an open-daylight arm-frame (~${(10.22 * TITAN_SCALE).toFixed(1)}u), got ${lockDist.toFixed(2)}u`
  );

  // B. Live WASD Sumo Bull-Rush & Tangential Torque drive & spin the locked pair across the street!
  const midZ0 = (tortoise.z + yeti.z) * 0.5;
  const yaw0 = tortoise.yaw;
  const lev0 = resolver.clinchLeverage;
  for (let i = 0; i < 45; i++) {
    tortoise.clinchWishX = 0.7;
    tortoise.clinchWishZ = -1.0; // bull-rush forward (-Z) + spin torque (+X)
    yeti.clinchWishX = 0;
    yeti.clinchWishZ = 0;
    if (!resolver.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0.7, wishZ: -1.0, targetYaw: null, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    }
  }
  const midZ1 = (tortoise.z + yeti.z) * 0.5;
  assert.ok(Math.hypot(midZ1 - midZ0, (tortoise.x + yeti.x) * 0.5) > 2.5, 'Sumo clinch bull-rush must physically drive both Titans across the street');
  assert.ok(Math.abs(tortoise.yaw - yaw0) > 0.25, 'Lateral clinch torque must physically wheel/spin the locked pair');
  assert.ok(resolver.clinchLeverage > lev0, 'Dominant bull-rush drive must increase grapple leverage');

  // C. Real-Time Open-Street Rotational Airborne Hurl (`throw`) hoists 60,000-ton victim > 6u into the air and slams them!
  const hpBeforeThrow = yeti.hp;
  assert.equal(resolver.resolveClinchAction(tortoise, 'throw'), true);
  assert.equal(resolver.clinchActive, false);
  assert.equal(resolver.grappleFinisherActive, true);
  let maxThrownY = 0;
  for (let i = 0; i < 90 && resolver.grappleFinisherActive; i++) {
    resolver.update(tortoise, yeti, 1 / 60);
    if (yeti.y > maxThrownY) maxThrownY = yeti.y;
  }
  assert.ok(maxThrownY > 6.5, `Rotational Kaiju Hurl must lift victim airborne > 6.5u (peaked at ${maxThrownY.toFixed(2)}u)`);
  assert.equal(resolver.grappleFinisherActive, false, 'Animated grapple throw must finish cleanly');
  assert.equal(yeti.y, 0, 'Slammed victim must return to ground y = 0');
  assert.ok(yeti.hp < hpBeforeThrow - 90, 'Crater slam must deal heavy grapple throw damage');

  // D. High-Speed Inelastic Body-Check transfers physical knockback & contactStrain at true physical trunk touch!
  tortoise.resetAt(0, 4.4 * TITAN_SCALE, Math.PI);
  yeti.resetAt(0, -4.0 * TITAN_SCALE, 0);
  tortoise.vx = 0;
  tortoise.vz = -26;
  tortoise.momentum = 0.75;
  const resolverContact = new CombatResolver({});
  for (let i = 0; i < 12; i++) {
    tortoise.x += tortoise.vx * (1 / 60);
    tortoise.z += tortoise.vz * (1 / 60);
    resolverContact.update(tortoise, yeti, 1 / 60);
  }
  assert.ok(yeti.contactStrain >= 0.5, 'Body-on-body collision must register physical contactStrain');
  assert.ok(Math.hypot(yeti.knockVx, yeti.knockVz) > 2.0, 'High-speed 60,000-ton body-check must transfer physical knockback impulse');
}

// Test 10: Deliberate Reactable Windups, Zero Windup Forward-Creep, Progressive Ground Telegraphs, Whiff-Quakes & Grab Stuffing
{
  // A. Every move across ALL 3 Titans must meet human-reactable windup thresholds (`tell + commit`) AND preserve full Grapple + 4 Power Moves!
  for (const spec of Object.values(TITAN_SPECS)) {
    assert.ok(spec.moves.clinch_attempt, `[${spec.name}] Must retain clinch_attempt grappling`);
    assert.ok(spec.moves.apex_starter?.isPowerStarter === 'apex', `[${spec.name}] Must retain Overboil Apex starter`);
    for (const pmKey of /** @type {const} */ (['execution', 'apex', 'landmark', 'beam_win'])) {
      assert.ok(spec.powerMoves[pmKey]?.id, `[${spec.name}] Must retain '${pmKey}' Power Move`);
    }
    for (const mv of Object.values(spec.moves)) {
      const windup = mv.tell + mv.commit;
      const minReq =
        mv.id === 'heavy' || mv.kind === 'charge_heavy' || mv.kind === 'apex_starter' || mv.kind === 'breath'
          ? 0.84
          : mv.id === 'combo_finisher' || mv.id === 'charge_smash' || mv.kind === 'clinch_attempt'
            ? 0.68
            : mv.id === 'dash_attack' || mv.id === 'launcher'
              ? 0.48
              : mv.id === 'backstep'
                ? 0.38
                : mv.id === 'wakeup_roar'
                  ? 0.30
                  : mv.id === 'riposte'
                    ? 0.35
                    : 0.38;
      assert.ok(
        windup >= minReq - 1e-6,
        `[${spec.name} ${mv.id}] Windup ${windup.toFixed(2)}s is too fast (< ${minReq}s reactable threshold)!`
      );
    }
  }

  // B. Zero forward lunge creep during `tell` and first 80% of `commit`, plus progressive 0->1 directional ground telegraphs & whiff quake!
  const { tortoise, yeti } = makePair();
  tortoise.resetAt(0, 18, Math.PI); // facing -Z
  yeti.resetAt(0, -18, 0);
  /** @type {Array<{kind: string, prog: number}>} */
  const teleCalls = [];
  let craters = 0;
  const mockFx = /** @type {any} */ ({
    setTelegraph: (_slot, active, _x, _z, _yaw, _r, kind, prog) => {
      if (active) teleCalls.push({ kind, prog });
    },
    spawnScar: (_x, _z, _yaw, _r, kind) => {
      if (kind === 'crater') craters++;
    },
    ring: () => {},
    dustPlume: () => {},
    slashArc: () => {},
    burst: () => {},
    clashHalo: () => {},
    setBeam: () => {},
    setClashSphere: () => {},
  });
  const resolver = new CombatResolver({ fx: mockFx });
  const z0 = tortoise.z;
  assert.equal(tortoise.startMove('combo_finisher', Math.PI), true);
  while (tortoise.phase === 'tell' || (tortoise.phase === 'commit' && tortoise.phaseTime < tortoise.phaseDur * 0.8)) {
    resolver.update(tortoise, yeti, 1 / 60);
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
    assert.ok(tortoise.z >= z0 - 0.02, `Standing attack crept forward ${(z0 - tortoise.z).toFixed(2)}u during windup!`);
  }
  assert.ok(teleCalls.length > 20, 'Progressive ground telegraph must stay active throughout windup');
  assert.ok(teleCalls[teleCalls.length - 1].prog > teleCalls[0].prog + 0.5, 'Ground telegraph must progressively fill 0 -> 100%');

  // Step through `active` out of range (36u apart) -> must detonate Heavy Whiff Ground-Quake crater!
  while (tortoise.phase === 'commit' || tortoise.phase === 'active') {
    resolver.update(tortoise, yeti, 1 / 60);
    tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
  }
  assert.equal(tortoise.whiffQuakeDone, true, 'Whiffed heavy slam must trigger Whiff Ground-Quake');
  assert.ok(craters >= 1, 'Whiffed heavy slam must crack an asphalt crater');

  // C. Unblockable Grab (`clinch_attempt`) shows distinct `'grab'` telegraph AND gets counter-hit stuffed by timed strikes!
  teleCalls.length = 0;
  yeti.resetAt(0, -5.5, 0);
  tortoise.resetAt(0, 5.5, Math.PI);
  assert.equal(yeti.startMove('clinch_attempt', 0), true);
  for (let i = 0; i < 28; i++) {
    resolver.update(tortoise, yeti, 1 / 60);
    yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
  }
  assert.equal(teleCalls.some((c) => c.kind === 'grab'), true, 'Grapple pounce must display unblockable grab telegraph');
  assert.equal(yeti.phase, 'commit');
  const stuffRes = yeti.receiveHit({
    damage: 92,
    armorDamage: 62,
    balanceDamage: 24,
    knockX: 0,
    knockZ: -12,
    attackerX: tortoise.x,
    attackerZ: tortoise.z,
    clockTime: 3.0,
  });
  assert.equal(stuffRes.outcome, 'grab_stuffed', 'Timed melee strike must counter-stuff an incoming grapple pounce even in commit');

  // D. Mid-range `[F]` Grapple Tackle (18.5u) & `[R]` Overboil Apex Power Move (21u + 70% Boil whiff protection) must land reliably!
  tortoise.resetAt(0, 9.25, Math.PI);
  yeti.resetAt(0, -9.25, 0);
  const grabRes = new CombatResolver({});
  assert.equal(tortoise.startMove('clinch_attempt', Math.PI), true);
  for (let i = 0; i < 150 && !grabRes.clinchActive; i++) {
    if (!grabRes.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.equal(grabRes.clinchActive, true, '18.5u mid-range [F] Grapple Tackle must reliably close gap into Clinch');

  // Whiffed `[R]` Overboil Apex starter preserves 70 Boil; hit-confirmed `[R]` triggers cinematic Apex Power Move & consumes Boil!
  tortoise.resetAt(0, 30, Math.PI);
  yeti.resetAt(0, -30, 0);
  tortoise.boil = 100;
  assert.equal(tortoise.startMove('apex_starter', Math.PI), true);
  assert.equal(tortoise.boil, 70, 'Whiffed Overboil Apex starter must preserve 70% Boil so Power Moves are never wasted');

  let apexTriggered = false;
  tortoise.resetAt(0, 10.5, Math.PI);
  yeti.resetAt(0, -10.5, 0);
  tortoise.boil = 100;
  const apexRes = new CombatResolver({
    onPowerMoveTrigger: (_a, _v, key) => {
      if (key === 'apex') apexTriggered = true;
    },
  });
  assert.equal(tortoise.startMove('apex_starter', Math.PI), true);
  for (let i = 0; i < 175 && !apexTriggered; i++) {
    if (!apexRes.update(tortoise, yeti, 1 / 60)) {
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: Math.PI, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: 0, charge: false });
    }
  }
  assert.equal(apexTriggered, true, '21u [R] Overboil Apex Rush must reliably trigger Apex Power Move');
  assert.equal(tortoise.boil, 0, 'Confirmed Apex Power Move must consume remaining Boil');
}

// Test 11: 3-Way Free-For-All Multi-Target Cleave, Third-Party Clinch Crash & Dual-Rival AI Target Selection
{
  const tortoise = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise, null);
  const yeti = new TitanFighter(1, TITAN_SPECS.yogurt_yeti, null);
  const basilisk = new TitanFighter(2, TITAN_SPECS.boba_basilisk, null);
  const trio = [tortoise, yeti, basilisk];
  const resolver = new CombatResolver({});

  // A. Wide melee arc cleaves BOTH adjacent rivals once each in a single swing (`_hitMask` per-slot tracking)
  tortoise.resetAt(0, 7.2, Math.PI);
  yeti.resetAt(-4.8, -4.6, 0);
  basilisk.resetAt(4.8, -4.6, 0);
  const yetiHp0 = yeti.hp;
  const basHp0 = basilisk.hp;
  assert.equal(tortoise.startMove('heavy', Math.PI), true);
  for (let i = 0; i < 170; i++) {
    if (!resolver.update(trio, 1 / 60)) {
      for (const f of trio) f.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: f.yaw, charge: false });
    }
  }
  assert.ok(yeti.hp < yetiHp0 && basilisk.hp < basHp0, 'Wide Club-Tail Sweep must cleave both rivals in a 3-way brawl');

  // B. Third-Party Clinch Crash: 3rd Titan tackling an active 2-Titan clinch shatters the clinch!
  tortoise.resetAt(0, 4.9, Math.PI);
  yeti.resetAt(0, -4.9, 0);
  basilisk.resetAt(11.5, 0, -Math.PI * 0.5);
  resolver.grapple.startClinch(tortoise, yeti);
  assert.equal(resolver.clinchActive, true);
  assert.equal(basilisk.startMove('clinch_attempt', -Math.PI * 0.5), true);
  for (let i = 0; i < 140 && resolver.clinchActive; i++) {
    if (!resolver.update(trio, 1 / 60)) {
      const aimToClinch = Math.atan2(tortoise.x - basilisk.x, tortoise.z - basilisk.z);
      basilisk.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: aimToClinch, charge: false });
      tortoise.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: tortoise.yaw, charge: false });
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: yeti.yaw, charge: false });
    }
  }
  assert.equal(resolver.clinchActive, false, 'Third-party tackle must crash and shatter an active 2-Titan clinch');

  // C. Multi-opponent AI prioritizes an opportunistically toppled rival in a 3-way brawl
  const ai = new KaijuRivalAI(303);
  yeti.resetAt(0, -14, 0);
  tortoise.resetAt(-12, 10, Math.PI);
  basilisk.resetAt(9, -4, -Math.PI * 0.5);
  basilisk.triggerTopple(5.0);
  /** @type {TitanFighter | null} */
  let executedVictim = null;
  ai.update(yeti, [tortoise, basilisk], resolver, 1 / 60, (vic) => {
    executedVictim = vic;
    return true;
  });
  assert.equal(executedVictim, basilisk, 'Rival AI must opportunistically execute a nearby toppled third Titan');

  // D. Melon Mint Mantis ("Melon-Grove Reaper") Crescent Mint-Acid Slash Wave & Acid-Corrosion Vulnerability
  const mantis = new TitanFighter(3, TITAN_SPECS.melon_mint_mantis, null);
  const quad = [tortoise, yeti, basilisk, mantis];
  mantis.resetAt(0, 12.0, Math.PI);
  yeti.resetAt(0, -10.0, 0);
  tortoise.resetAt(-30, 0, 0);
  basilisk.resetAt(30, 0, 0);
  const yetiPreWaveHp = yeti.hp;
  assert.equal(mantis.startMove('heavy', Math.PI), true);
  for (let i = 0; i < 185; i++) {
    if (!resolver.update(quad, 1 / 60)) {
      for (const f of quad) f.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: f.yaw, charge: false });
    }
  }
  assert.ok(yeti.hp < yetiPreWaveHp, 'Melon Mint Mantis heavy attack must project a ranged Crescent Mint-Acid Slash Wave downrange');

  yeti.resetAt(0, 0, 0);
  yeti.inMintAcid = false;
  const dryRes = yeti.receiveHit({
    damage: 100,
    armorDamage: 20,
    balanceDamage: 10,
    knockX: 0,
    knockZ: 0,
    attackerX: 10,
    attackerZ: 0,
    clockTime: 1.0,
  });
  yeti.resetAt(0, 0, 0);
  yeti.inMintAcid = true;
  const acidRes = yeti.receiveHit({
    damage: 100,
    armorDamage: 20,
    balanceDamage: 10,
    knockX: 0,
    knockZ: 0,
    attackerX: 10,
    attackerZ: 0,
    clockTime: 2.0,
  });
  assert.ok(acidRes.finalDamage > dryRes.finalDamage, 'Mint-Acid street corrosion must amplify incoming strike damage');
}

// Test 12: Sensational 3-Act Defeat Choreography, Armor-Shatter Overload, Death-Roar Audio & Timber-Fall Shockwave
{
  const { tortoise, yeti } = makePair();
  yeti.resetAt(0, 0, 0);
  yeti.hp = 40;
  let deathRoarPlayed = false;
  let collapsePlayed = false;
  let burstCount = 0;
  let craterCount = 0;
  let hazardSpawned = false;

  const koResolver = new CombatResolver({
    audio: {
      playDefeatRoar: (/** @type {string} */ id) => {
        if (id === 'yogurt_yeti') deathRoarPlayed = true;
      },
      playImpact: () => {},
      playCollapse: () => {
        collapsePlayed = true;
      },
      playFootstep: () => {},
    },
    fx: /** @type {any} */ ({
      burst: () => {
        burstCount++;
      },
      ring: () => {},
      dustPlume: () => {},
      clashHalo: () => {},
      spawnScar: (/** @type {number} */ _x, /** @type {number} */ _z, /** @type {number} */ _y, /** @type {number} */ _r, /** @type {string} */ kind) => {
        if (kind === 'crater') craterCount++;
      },
      setTelegraph: () => {},
      setBeam: () => {},
    }),
    hazards: /** @type {any} */ ({
      sampleAt: () => ({ inButter: false, inFrost: false, inTapioca: false, inMintAcid: false }),
      spawn: () => {
        hazardSpawned = true;
      },
    }),
  });

  const koRes = yeti.receiveHit({
    damage: 180,
    armorDamage: 40,
    balanceDamage: 30,
    knockX: 0,
    knockZ: -20,
    attackerX: 0,
    attackerZ: 12,
    clockTime: 4.0,
  });
  assert.equal(koRes.outcome, 'ko');
  assert.equal(yeti.isAlive, false);
  const zAtKo = yeti.z;

  for (let i = 0; i < 140; i++) {
    const hs = koResolver.update(tortoise, yeti, 1 / 60);
    if (!hs) {
      yeti.update({ dt: 1 / 60, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
    }
  }

  assert.equal(deathRoarPlayed, true, 'Fatal blow must trigger agonized multi-octave Kaiju Death-Roar');
  assert.equal(yeti.armorZones.every((z) => z.broken), true, 'Fatal overload must shatter remaining culinary armor zones');
  assert.ok(Math.abs(yeti.z - zAtKo) > 2.5, 'Defeated Titan must stagger & skid physically before collapsing');
  assert.equal(collapsePlayed, true, 'Act II Timber-Fall street touchdown must trigger seismic collapse rumble');
  assert.equal(hazardSpawned, true, 'Act II Timber-Fall must spill a signature culinary street hazard pool');
  assert.ok(burstCount >= 6 && craterCount >= 1, 'Multi-stage defeat must erupt culinary geysers and stamp a touchdown crater');
}

console.log('All 12 Deliberate Pacing, Telegraph, Kaiju Grappling, 4-Way Combat & Sensational Defeat suites passed.');

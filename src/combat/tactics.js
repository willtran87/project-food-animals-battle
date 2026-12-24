// @ts-check
/**
 * Advanced Kaiju Combat Tactics, Branching Routes, Species Defenses & Anatomy-Break Traits (`src/combat/tactics.js`).
 * Powers:
 *  1. Branching Combo Routes (`L -> H` Launcher / Sweep branch) + Retreating Back-Step Strike (`Back + LMB/RMB`) + Getup Shockwave Roar.
 *  2. Late-Tell Feint / Dash-Cancel (`[Space]` during `tell` phase before `commit` locks in).
 *  3. Smart Soft-Lock & Directional Crowd-Pivot Mid-Combo (`WASD` redirects combo follow-ups toward adjacent threats).
 *  4. Wake-Up Getup Options After Topple (`Getup Shockwave Roar` vs. `Rolling Surge Escape` with brief wakeup armor).
 *  8. Permanent Moveset Consequences on Anatomy Breaks (shell rage boil, scythe arc/speed shift, cauldron tapioca trail, frost chalice).
 *  9. Species-Signature Defensive Actions (`[Shift]`: 360° Shell Retreat & Reflect, Cryo-Catch Freeze, Hydra Side-Head Bite, Mantis Flash-Step Flank).
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 * @typedef {import('./clash.js').CombatResolver} CombatResolver
 */
import { TUNE } from '../core/tune.js';
import { angleDiff, clamp, rotateToward, wrapAngle } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';

/** @type {Record<KB.TitanId, { launcher: KB.MoveSpec, backstep: KB.MoveSpec, wakeup_roar: KB.MoveSpec }>} */
const TACTICAL_MOVES = {
  sandwich_tortoise: {
    launcher: {
      id: 'launcher',
      name: 'Brioche Upper-Jaw Sky-Scoop',
      kind: 'heavy',
      tell: 0.30,
      commit: 0.28,
      active: 0.36,
      recovery: 0.70,
      staminaCost: 19,
      boilGain: 23,
      damage: 196,
      armorDamage: 148,
      balanceDamage: 66,
      poise: 68,
      range: 18.8,
      arc: 1.32,
      lungeSpeed: 14.8,
      knockback: 24.0,
      hitstop: 0.24,
      buildingTier: 3,
      nextCombo: 'combo_finisher',
      slashColor: 0xffd85a,
    },
    backstep: {
      id: 'backstep',
      name: 'Retreating Cheddar Tail-Snap',
      kind: 'light',
      tell: 0.22,
      commit: 0.20,
      active: 0.33,
      recovery: 0.56,
      staminaCost: 16,
      boilGain: 18,
      damage: 146,
      armorDamage: 108,
      balanceDamage: 42,
      poise: 54,
      range: 19.4,
      arc: 1.54,
      lungeSpeed: -15.5,
      knockback: 21.5,
      hitstop: 0.195,
      buildingTier: 2,
      nextCombo: 'combo_finisher',
      hazard: 'butter',
      slashColor: 0xffb83c,
    },
    wakeup_roar: {
      id: 'wakeup_roar',
      name: 'Boiling Broiler Getup Shockwave',
      kind: 'heavy',
      tell: 0.22,
      commit: 0.20,
      active: 0.36,
      recovery: 0.72,
      staminaCost: 12,
      boilGain: 20,
      damage: 162,
      armorDamage: 120,
      balanceDamage: 60,
      poise: 240,
      range: 20.5,
      arc: Math.PI * 2,
      lungeSpeed: 0,
      knockback: 28.5,
      hitstop: 0.22,
      buildingTier: 2,
      hazard: 'butter',
      slashColor: 0xffe478,
    },
  },
  yogurt_yeti: {
    launcher: {
      id: 'launcher',
      name: 'Avalanche Double-Palm Sky-Toss',
      kind: 'heavy',
      tell: 0.29,
      commit: 0.27,
      active: 0.35,
      recovery: 0.68,
      staminaCost: 19,
      boilGain: 23,
      damage: 204,
      armorDamage: 156,
      balanceDamage: 68,
      poise: 66,
      range: 19.2,
      arc: 1.34,
      lungeSpeed: 15.6,
      knockback: 25.0,
      hitstop: 0.245,
      buildingTier: 3,
      nextCombo: 'combo_finisher',
      slashColor: 0x8ef8ff,
    },
    backstep: {
      id: 'backstep',
      name: 'Back-Vaulting Frost Backfist',
      kind: 'light',
      tell: 0.21,
      commit: 0.20,
      active: 0.32,
      recovery: 0.54,
      staminaCost: 15,
      boilGain: 18,
      damage: 152,
      armorDamage: 114,
      balanceDamage: 44,
      poise: 52,
      range: 19.0,
      arc: 1.46,
      lungeSpeed: -16.8,
      knockback: 22.0,
      hitstop: 0.195,
      buildingTier: 2,
      nextCombo: 'combo_finisher',
      hazard: 'frost',
      slashColor: 0x6ce8ff,
    },
    wakeup_roar: {
      id: 'wakeup_roar',
      name: 'Silverback Blizzard Getup Roar',
      kind: 'heavy',
      tell: 0.20,
      commit: 0.20,
      active: 0.35,
      recovery: 0.68,
      staminaCost: 12,
      boilGain: 20,
      damage: 168,
      armorDamage: 125,
      balanceDamage: 62,
      poise: 240,
      range: 20.5,
      arc: Math.PI * 2,
      lungeSpeed: 0,
      knockback: 29.0,
      hitstop: 0.22,
      buildingTier: 2,
      hazard: 'frost',
      slashColor: 0xb8ffff,
    },
  },
  boba_basilisk: {
    launcher: {
      id: 'launcher',
      name: 'Tri-Head Coiling Upper-Fang Sweep',
      kind: 'heavy',
      tell: 0.30,
      commit: 0.27,
      active: 0.36,
      recovery: 0.68,
      staminaCost: 19,
      boilGain: 24,
      damage: 200,
      armorDamage: 152,
      balanceDamage: 67,
      poise: 66,
      range: 19.6,
      arc: 1.38,
      lungeSpeed: 15.2,
      knockback: 24.5,
      hitstop: 0.242,
      buildingTier: 3,
      nextCombo: 'combo_finisher',
      slashColor: 0xd48cff,
    },
    backstep: {
      id: 'backstep',
      name: 'Evasive Pearl-Whip Retreat',
      kind: 'light',
      tell: 0.21,
      commit: 0.20,
      active: 0.33,
      recovery: 0.55,
      staminaCost: 16,
      boilGain: 19,
      damage: 148,
      armorDamage: 110,
      balanceDamage: 43,
      poise: 52,
      range: 19.8,
      arc: 1.56,
      lungeSpeed: -16.2,
      knockback: 22.0,
      hitstop: 0.195,
      buildingTier: 2,
      nextCombo: 'combo_finisher',
      hazard: 'tapioca',
      slashColor: 0xc474ff,
    },
    wakeup_roar: {
      id: 'wakeup_roar',
      name: 'Three-Octave Hydra Getup Burst',
      kind: 'heavy',
      tell: 0.21,
      commit: 0.20,
      active: 0.36,
      recovery: 0.70,
      staminaCost: 12,
      boilGain: 20,
      damage: 165,
      armorDamage: 122,
      balanceDamage: 61,
      poise: 240,
      range: 20.8,
      arc: Math.PI * 2,
      lungeSpeed: 0,
      knockback: 28.8,
      hitstop: 0.22,
      buildingTier: 2,
      hazard: 'tapioca',
      slashColor: 0xe6b8ff,
    },
  },
  melon_mint_mantis: {
    launcher: {
      id: 'launcher',
      name: 'Raptorial Rising Crescent Reap',
      kind: 'heavy',
      tell: 0.28,
      commit: 0.26,
      active: 0.34,
      recovery: 0.64,
      staminaCost: 18,
      boilGain: 23,
      damage: 206,
      armorDamage: 162,
      balanceDamage: 66,
      poise: 62,
      range: 19.5,
      arc: 1.36,
      lungeSpeed: 16.2,
      knockback: 24.5,
      hitstop: 0.24,
      buildingTier: 3,
      nextCombo: 'combo_finisher',
      slashColor: 0x8eff9c,
    },
    backstep: {
      id: 'backstep',
      name: 'Wing-Flick Back-Step Scythe Slash',
      kind: 'light',
      tell: 0.20,
      commit: 0.19,
      active: 0.31,
      recovery: 0.52,
      staminaCost: 14,
      boilGain: 19,
      damage: 154,
      armorDamage: 118,
      balanceDamage: 42,
      poise: 48,
      range: 19.6,
      arc: 1.48,
      lungeSpeed: -17.5,
      knockback: 21.5,
      hitstop: 0.19,
      buildingTier: 2,
      nextCombo: 'combo_finisher',
      hazard: 'mint_acid',
      slashColor: 0x72ff96,
    },
    wakeup_roar: {
      id: 'wakeup_roar',
      name: 'Ultrasonic Elytra Getup Vortex',
      kind: 'heavy',
      tell: 0.19,
      commit: 0.19,
      active: 0.34,
      recovery: 0.66,
      staminaCost: 12,
      boilGain: 20,
      damage: 166,
      armorDamage: 128,
      balanceDamage: 60,
      poise: 240,
      range: 20.4,
      arc: Math.PI * 2,
      lungeSpeed: 0,
      knockback: 28.0,
      hitstop: 0.215,
      buildingTier: 2,
      hazard: 'mint_acid',
      slashColor: 0xc8ffa4,
    },
  },
};

/**
 * Inject branching combo moves (`launcher`, `backstep`, `wakeup_roar`) idempotently into a TitanSpec.
 * @param {KB.TitanSpec} spec
 */
export function ensureTacticalMoves(spec) {
  const pack = TACTICAL_MOVES[spec.id];
  if (!pack || spec.moves.launcher) return;
  spec.moves.launcher = pack.launcher;
  spec.moves.backstep = pack.backstep;
  spec.moves.wakeup_roar = pack.wakeup_roar;
}

/**
 * Evaluate permanent mechanical kit shifts caused by shattered culinary anatomy zones (#8).
 *  - Tortoise broken `carapace`: Enraged Broiler (+1.8/s passive Boil, +18% back damage taken).
 *  - Mantis broken `scythes`: Lighter frame (+18% dash/walk speed, -18% slash arc, leaks Mint-Acid).
 *  - Basilisk broken `cauldron`: Cracked Cauldron (leaks sticky Tapioca trails while moving, wider mortar spread).
 *  - Yeti broken `gauntlets` / `crown`: Exposed Permafrost Core (+15% frost chill aura & faster stamina regen).
 * @param {TitanFighter} f
 */
export function getAnatomyBreakMods(f) {
  const z0 = f.armorZones[0]?.broken || false;
  const z1 = f.armorZones[1]?.broken || false;
  const id = f.spec.id;
  return {
    speedMul: id === 'melon_mint_mantis' && z0 ? 1.18 : id === 'yogurt_yeti' && z1 ? 1.08 : 1.0,
    arcMul: id === 'melon_mint_mantis' && z0 ? 0.82 : 1.0,
    passiveBoilPerSec: id === 'sandwich_tortoise' && z0 ? 2.4 : z0 || z1 ? 0.8 : 0,
    backVulnMul: id === 'sandwich_tortoise' && z0 ? 1.18 : 1.0,
    staminaRegenMul: id === 'yogurt_yeti' && z0 ? 1.22 : 1.0,
    cauldronBroken: id === 'boba_basilisk' && z0,
    scythesBroken: id === 'melon_mint_mantis' && z0,
    shellBroken: id === 'sandwich_tortoise' && z0,
    gauntletsBroken: id === 'yogurt_yeti' && z0,
  };
}

/** Boil that wrecking the city can hold in reserve, and how fast that reserve refills (per second). */
const SMASH_BOIL_MAX = 5;
const SMASH_BOIL_REFILL = 1.6;

/**
 * Boil for wrecking a building. Bays break on nearly every frame of a walk through a block, and boilers and
 * silos blow up along the way, so both draw on one reserve that refills slowly: a steady rampage warms the
 * core, it does not fill it in seconds.
 * @param {TitanFighter} f
 * @param {number} [want]
 */
export function grantSmashBoil(f, want = 3.5) {
  const fa = /** @type {any} */ (f);
  const got = Math.min(want, fa._smashBoil ?? SMASH_BOIL_MAX);
  fa._smashBoil = (fa._smashBoil ?? SMASH_BOIL_MAX) - got;
  f.boil = clamp(f.boil + got * TUNE.boilMul, 0, 100);
}

/**
 * Step passive broken-anatomy effects, cryo-limb slow decay, wakeup armor, and leaking culinary trails.
 * @param {TitanFighter} f
 * @param {CombatResolver | null} resolver
 * @param {number} dt
 */
export function stepFighterTacticalState(f, resolver, dt) {
  const fa = /** @type {any} */ (f);
  if (fa.cryoSlowTimer > 0) fa.cryoSlowTimer = Math.max(0, fa.cryoSlowTimer - dt);
  if (fa._brineShredTimer > 0) fa._brineShredTimer = Math.max(0, fa._brineShredTimer - dt);
  if (fa.wakeupArmorTimer > 0) fa.wakeupArmorTimer = Math.max(0, fa.wakeupArmorTimer - dt);
  if (fa.rootGlazeTimer > 0) fa.rootGlazeTimer = Math.max(0, fa.rootGlazeTimer - dt);
  fa._smashBoil = Math.min(SMASH_BOIL_MAX, (fa._smashBoil ?? SMASH_BOIL_MAX) + SMASH_BOIL_REFILL * dt);

  const mods = getAnatomyBreakMods(f);
  if (mods.passiveBoilPerSec > 0 && f.isAlive) {
    f.boil = clamp(f.boil + mods.passiveBoilPerSec * TUNE.boilMul * dt, 0, 100);
  }

  // Leaking Cracked Boba Cauldron or Shattered Mint-Scythes drip culinary hazards when sprinting/dashing!
  if (resolver?.hazards && (mods.cauldronBroken || mods.scythesBroken) && Math.hypot(f.vx, f.vz) > 13.5) {
    fa._leakAcc = (fa._leakAcc || 0) + dt;
    if (fa._leakAcc >= 1.65) {
      fa._leakAcc = 0;
      resolver.hazards.spawn(mods.cauldronBroken ? 'tapioca' : 'mint_acid', f.x, f.z, 5.0, 8.5, f.slot);
    }
  }
}

/**
 * #2 Late-Tell Feint / Dash-Cancel (`[Space]` during `tell` phase before `commit` locks in!).
 * Spends only 12 Stamina to abort a telegraphed heavy/light windup into an immediate Tactical Sidestep or Surge Dash.
 * @param {TitanFighter} f
 * @param {number} wishX
 * @param {number} wishZ
 */
export function tryTellFeintDash(f, wishX, wishZ) {
  if (!f.isAlive || f.phase !== 'tell' || !f.currentMove) return false;
  if (f.currentMove.isPowerStarter) return false;
  const cost = 12;
  if (f.stamina < cost) {
    f.rejectKind = 'stamina';
    f.rejectTimer = 0.45;
    return false;
  }
  f.phase = 'idle';
  f.currentMove = null;
  const preStam = f.stamina;
  f.stamina = Math.max(f.stamina, f.spec.heaveCost);
  const ok = f.startHeave(wishX, wishZ);
  if (ok) f.stamina = Math.max(0, preStam - cost);
  return ok;
}

/**
 * #4 Wake-Up Getup Options After Topple (`Rise Shockwave Roar` vs. `Rolling Surge Escape`)!
 * Available once a toppled Titan has weathered at least 1.05s of knockdown (prevents infinite 4-way corner stunlock).
 * @param {TitanFighter} f
 * @param {'roar' | 'roll'} kind
 * @param {number} wishX
 * @param {number} wishZ
 */
export function tryToppleWakeupOption(f, kind, wishX, wishZ) {
  if (!f.isAlive || f.phase !== 'toppled' || f.phaseTime < 1.05) return false;
  ensureTacticalMoves(f.spec);
  const fa = /** @type {any} */ (f);
  f.balance = 0;
  fa.wakeupArmorTimer = 0.85;
  f.phase = 'idle';
  if (kind === 'roll') {
    f.stamina = Math.max(f.stamina, f.spec.heaveCost);
    const dx = Math.hypot(wishX, wishZ) > 0.15 ? wishX : -Math.sin(f.yaw);
    const dz = Math.hypot(wishX, wishZ) > 0.15 ? wishZ : -Math.cos(f.yaw);
    return f.startHeave(dx, dz, true);
  }
  f.stamina = Math.max(f.stamina, 12);
  return f.startMove('wakeup_roar', f.yaw, true);
}

/**
 * #3 Smart Soft-Lock & Directional Crowd-Pivot Mid-Combo:
 * When the player holds a strong `WASD` direction (`> 0.45`) toward an adjacent rival or enemy minion,
 * redirect mid-combo follow-ups (`light_2`, `launcher`, `combo_finisher`) smoothly toward that threat!
 * @param {TitanFighter} player
 * @param {TitanFighter[]} rivals
 * @param {number} wishX
 * @param {number} wishZ
 * @param {number} defaultAimYaw
 */
export function resolveSmartComboYaw(player, rivals, wishX, wishZ, defaultAimYaw) {
  const mag = Math.hypot(wishX, wishZ);
  if (mag < 0.45) return defaultAimYaw;
  const wishYaw = Math.atan2(wishX, wishZ);
  let bestYaw = wishYaw;
  let bestScore = 1.05; // Snap to any living rival within ~60° of held WASD direction & within 30u
  for (const r of rivals) {
    if (!r || !r.isAlive) continue;
    const dx = r.x - player.x;
    const dz = r.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 32.0 * (TITAN_SCALE / 1.24)) continue;
    const ry = Math.atan2(dx, dz);
    const err = Math.abs(angleDiff(wishYaw, ry));
    if (err < bestScore) {
      bestScore = err;
      bestYaw = ry;
    }
  }
  return bestYaw;
}

/**
 * #1 Retreating Back-Step Strike check: triggers when player holds `WASD` away from aim direction (`> 118°`) + Attack!
 * @param {TitanFighter} player
 * @param {number} wishX
 * @param {number} wishZ
 * @param {number} aimYaw
 */
export function shouldTriggerBackstepStrike(player, wishX, wishZ, aimYaw) {
  const mag = Math.hypot(wishX, wishZ);
  if (mag < 0.55 || !player.canAct) return false;
  const wishYaw = Math.atan2(wishX, wishZ);
  return Math.abs(angleDiff(wishYaw, aimYaw)) > 2.44;
}

/**
 * #9 Species-Signature Defensive Actions on `[Shift]` Guard & Perfect Parry!
 *  - Banquet Shell (`sandwich_tortoise`): 360° Shell Retreat (blocks back/flank hits too!) + Molten Spatter Reflect on Perfect Parry.
 *  - Glacier Parfait (`yogurt_yeti`): Cryo-Catch & Frost Nova on Perfect Parry (chills attacker for 2.4s: -38% action speed & frost pool).
 *  - Taro Hydra (`boba_basilisk`): Side-Head Bite Counter even on regular Braced block (chips attacker HP & drains 8 Boil to Hydra!).
 *  - Melon-Grove Reaper (`melon_mint_mantis`): Flash-Step Cross-Parry on Perfect Parry (slides 45° onto attacker's exposed flank!).
 * @param {CombatResolver} resolver
 * @param {TitanFighter} defender
 * @param {TitanFighter} attacker
 * @param {'perfect_brace' | 'braced'} outcome
 */
export function applySpeciesSignatureDefense(resolver, defender, attacker, outcome) {
  if (!defender.isAlive || !attacker.isAlive) return;
  const id = defender.spec.id;
  const dx = attacker.x - defender.x;
  const dz = attacker.z - defender.z;
  const dist = Math.hypot(dx, dz) || 1;
  const nx = dx / dist;
  const nz = dz / dist;

  if (outcome === 'perfect_brace') {
    if (id === 'sandwich_tortoise') {
      // Shell Retreat Molten Spatter Counter + Hazard!
      attacker.receiveHit({
        damage: 58,
        armorDamage: 46,
        balanceDamage: 24,
        knockX: nx * 14,
        knockZ: nz * 14,
        attackerX: defender.x,
        attackerZ: defender.z,
        clockTime: resolver.clockTime,
        unblockable: true,
      });
      resolver.hazards?.spawn('butter', attacker.x, attacker.z, 6.2, 10.0, defender.slot);
      resolver.onCombatCallout?.('360° SHELL REFLECT!', 'Molten Brioche Spatter Scorched Attacker!', '#ffd45e');
    } else if (id === 'yogurt_yeti') {
      // Cryo-Catch Limb Freeze: slows attacker recovery by 40% + spawns permafrost nova!
      /** @type {any} */ (attacker).cryoSlowTimer = 2.6;
      attacker.phaseDur *= 1.38;
      resolver.hazards?.spawn('frost', defender.x + nx * 5.0, defender.z + nz * 5.0, 7.2, 11.0, defender.slot);
      resolver.fx?.ring(defender.x, defender.z, 2.0, 18.0, 0x7ef6ff, 0.45);
      resolver.onCombatCallout?.('CRYO-CATCH NOVA!', `${attacker.spec.name} Limb Frozen (-38% Speed)!`, '#7ef6ff');
    } else if (id === 'boba_basilisk') {
      // Hydra Twin-Fang Siphon Counter: steals 16 Boil from attacker!
      const drained = Math.min(16, attacker.boil);
      attacker.boil = Math.max(0, attacker.boil - drained);
      defender.boil = clamp(defender.boil + drained + 8, 0, 100);
      attacker.hp = Math.max(1, attacker.hp - 52);
      resolver.hazards?.spawn('tapioca', attacker.x, attacker.z, 6.0, 10.0, defender.slot);
      resolver.onCombatCallout?.('HYDRA SIPHON PARRY!', `Outer Heads Drained ${Math.round(drained)} Core Boil!`, '#d88cff');
    } else if (id === 'melon_mint_mantis') {
      // Flash-Step Cross-Parry: vaults 52° around attacker's flank for a guaranteed soft-spot riposte!
      const toDefYaw = Math.atan2(-nx, -nz);
      const flankYaw = wrapAngle(toDefYaw + (defender.slot % 2 === 0 ? 0.92 : -0.92));
      const standR = Math.max(10.6 * TITAN_SCALE, dist * 0.92);
      defender.x = attacker.x + Math.sin(flankYaw) * standR;
      defender.z = attacker.z + Math.cos(flankYaw) * standR;
      defender.yaw = rotateToward(flankYaw + Math.PI, Math.atan2(attacker.x - defender.x, attacker.z - defender.z), 4.0);
      resolver.fx?.slashArc?.(defender.x, 9.5, defender.z, defender.yaw, 12.0, 0x8eff9c, false);
      resolver.fx?.dustPlume?.(defender.x, defender.z, 8, 9.5);
      resolver.onCombatCallout?.('FLASH-STEP CROSS PARRY!', 'Teleported to Exposed Flank — Riposte Ready!', '#8eff9c');
    }
  } else if (outcome === 'braced') {
    if (id === 'boba_basilisk' && dist <= 15.5 * TITAN_SCALE) {
      // Side-Head Snap Counter even on standard block!
      attacker.hp = Math.max(1, attacker.hp - 22);
      const drain = Math.min(7, attacker.boil);
      attacker.boil = Math.max(0, attacker.boil - drain);
      defender.boil = clamp(defender.boil + drain, 0, 100);
      resolver.fx?.burst(attacker.x - nx * 3.2, 11.2, attacker.z - nz * 3.2, {
        count: 7,
        colors: [0xc982ff, 0xffe4bd],
        speed: 14,
        size: 0.52,
        life: 0.36,
      });
    }
  }
}

/**
 * Apply cross-culinary elemental hazard reaction effects across fighters (#7).
 * @param {CombatResolver} resolver
 * @param {{ reaction: 'thermal_shatter'|'brulee_glaze'|'cryo_brine'|'grease_blaze'|'caustic_pop'|'cryo_pearl_hail', x: number, z: number, radius: number, ownerId: number }} rx
 * @param {TitanFighter[]} fighters
 */
export function applyCulinaryHazardReaction(resolver, rx, fighters) {
  const caster = fighters.find((c) => c.slot === rx.ownerId) || null;
  for (const f of fighters) {
    if (!f.isAlive || Math.hypot(f.x - rx.x, f.z - rx.z) > rx.radius + f.spec.radius * 0.6) continue;
    if (f.slot === rx.ownerId) continue;
    if (resolver.campaignMode && rx.ownerId > 0 && f.slot > 0) continue;
    let dmg = 0;
    let popupOut = 'clean';
    if (rx.reaction === 'thermal_shatter') {
      dmg = 64;
      f.hp = Math.max(1, f.hp - dmg);
      f.balance = clamp(f.balance + 38 * TUNE.staggerMul, 0, f.spec.maxBalance);
      if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') {
        f.triggerTopple(5.2);
        popupOut = 'topple';
      }
    } else if (rx.reaction === 'brulee_glaze') {
      /** @type {any} */ (f).rootGlazeTimer = 2.6;
    } else if (rx.reaction === 'grease_blaze') {
      dmg = 58;
      f.hp = Math.max(1, f.hp - dmg);
      f.balance = clamp(f.balance + 28 * TUNE.staggerMul, 0, f.spec.maxBalance);
      for (const z of f.armorZones || []) {
        if (!z.broken) {
          z.hp = Math.max(0, z.hp - 34);
          if (z.hp <= 0) {
            z.broken = true;
            popupOut = 'part_break';
          }
          f._syncArmorMesh?.(z);
        }
      }
    } else if (rx.reaction === 'caustic_pop') {
      dmg = 60;
      f.hp = Math.max(1, f.hp - dmg);
      f.balance = clamp(f.balance + 42 * TUNE.staggerMul, 0, f.spec.maxBalance);
      if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') {
        f.triggerTopple(5.0);
        popupOut = 'topple';
      }
    } else if (rx.reaction === 'cryo_pearl_hail') {
      dmg = 56;
      f.hp = Math.max(1, f.hp - dmg);
      f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 2.6);
      f.balance = clamp(f.balance + 32 * TUNE.staggerMul, 0, f.spec.maxBalance);
      if (f.balance >= f.spec.maxBalance && f.phase !== 'toppled') {
        f.triggerTopple(4.6);
        popupOut = 'topple';
      }
    } else if (rx.reaction === 'cryo_brine') {
      dmg = 46;
      f.hp = Math.max(1, f.hp - dmg);
      f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 2.0);
      /** @type {any} */ (f)._brineShredTimer = 4.0;
      for (const z of f.armorZones || []) {
        if (!z.broken) {
          z.hp = Math.max(0, z.hp - 44);
          if (z.hp <= 0) {
            z.broken = true;
            popupOut = 'part_break';
          }
          f._syncArmorMesh?.(z);
        }
      }
    }
    if (dmg > 0) {
      f.damageTaken = (f.damageTaken || 0) + dmg;
      if (caster) caster.damageDealt = (caster.damageDealt || 0) + dmg;
      f.hitFlashTimer = Math.max(f.hitFlashTimer || 0, 0.22);
      f.hitShudder = Math.max(f.hitShudder || 0, 0.55);
      f.hitSeq = (f.hitSeq || 0) + 1;
      f.lastHitPopup = { dmg, outcome: popupOut, mitPct: 0, lateMs: 0, relSigned: 0 };
    }
  }
  if (rx.reaction !== 'brulee_glaze') {
    const hitCity = resolver.city?.damageArea?.(rx.x, rx.z, Math.min(9.5, rx.radius * 0.9), 2, 85, rx.ownerId) || 0;
    if (hitCity > 0) {
      resolver.audio?.playMaterialDestruction?.(rx.reaction === 'thermal_shatter' ? 'cryo_warehouse' : 'concrete', 0.85, rx.x, rx.z);
      if (rx.ownerId === 0) resolver.hud?.recordDemolitionEvent?.(1);
    }
  }
  resolver.camera?.addShake(0.95);
  resolver.camera?.addKick?.(0, 0, -0.75, 3.6);
  resolver.audio?.playCulinaryReaction?.(rx.reaction, rx.x, rx.z);
  resolver.fx?.spawnScar?.(rx.x, rx.z, 0, Math.min(8.5, rx.radius * 0.72), rx.reaction === 'thermal_shatter' ? 'frost_crater' : rx.reaction === 'caustic_pop' ? 'taro_scorch' : 'scorch');
  resolver.pixel?.triggerShockwave?.({ x: rx.x, y: 2.5, z: rx.z }, 0.026);
  const lightHex =
    rx.reaction === 'grease_blaze' ? 0xffc838 : rx.reaction === 'caustic_pop' ? 0xd478ff : rx.reaction === 'cryo_brine' ? 0x72ffd4 : 0xffe484;
  resolver.pixel?.pulseWorldLight?.(rx.x, 7.5, rx.z, lightHex, 1.45);
  const title =
    rx.reaction === 'thermal_shatter'
      ? 'THERMAL FLASH-SHATTER!'
      : rx.reaction === 'brulee_glaze'
        ? 'CARAMEL BRULEE GLAZE!'
        : rx.reaction === 'grease_blaze'
          ? 'FLAMBÉ GREASE BLAZE!'
          : rx.reaction === 'caustic_pop'
            ? 'CAUSTIC BOBA DETONATION!'
            : rx.reaction === 'cryo_pearl_hail'
              ? 'CRYO-PEARL HAIL!'
              : 'CRYO-MINT CORROSIVE BRINE!';
  const sub =
    rx.reaction === 'thermal_shatter'
      ? 'Butter + Frost Steam Explosion (+38 Posture)!'
      : rx.reaction === 'brulee_glaze'
        ? 'Rooted in Brittle Crust — Next Hit 1.4x!'
        : rx.reaction === 'grease_blaze'
          ? 'Butter + Mint-Acid Flash Fire (Armor Shred)!'
          : rx.reaction === 'caustic_pop'
            ? 'Tapioca + Acid Chain-Pop (+42 Posture Surge)!'
            : rx.reaction === 'cryo_pearl_hail'
              ? 'Frost + Boba Detonation (+32 Posture & Deep Freeze)!'
              : 'Armor Mitigation Reduced by 35%!';
  resolver.onCombatCallout?.(title, sub, '#ffe484');
}

/**
 * Resolve head-on mutual heavy strike / momentum stampede clash between two Titans.
 * @param {CombatResolver} resolver
 * @param {TitanFighter} f0
 * @param {TitanFighter} f1
 */
export function checkMutualStrikeClash(resolver, f0, f1) {
  if (!f0.isAlive || !f1.isAlive) return false;
  const m0 = f0.currentMove;
  const m1 = f1.currentMove;
  const s0 =
    m0 &&
    m0.kind !== 'breath' &&
    !f0.moveHitConfirmed &&
    !(m0.leapHeight && (f0.y || 0) > 3.5) &&
    (f0.phase === 'active' || (f0.phase === 'commit' && m0.poise >= 65 && f0.phaseTime >= f0.phaseDur * 0.35));
  const s1 =
    m1 &&
    m1.kind !== 'breath' &&
    !f1.moveHitConfirmed &&
    !(m1.leapHeight && (f1.y || 0) > 3.5) &&
    (f1.phase === 'active' || (f1.phase === 'commit' && m1.poise >= 65 && f1.phaseTime >= f1.phaseDur * 0.35));
  const c0 = f0.momentum >= 0.62 && Math.hypot(f0.vx, f0.vz) > 22;
  const c1 = f1.momentum >= 0.62 && Math.hypot(f1.vx, f1.vz) > 22;
  if ((!s0 && !c0) || (!s1 && !c1) || (f0.phase !== 'active' && f1.phase !== 'active' && !(c0 && c1))) return false;

  const dx = f1.x - f0.x;
  const dz = f1.z - f0.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 11.6 * TITAN_SCALE) return false;

  const yaw0to1 = Math.atan2(dx, dz);
  const yaw1to0 = Math.atan2(-dx, -dz);
  if (Math.abs(angleDiff(f0.yaw, yaw0to1)) > 0.92 || Math.abs(angleDiff(f1.yaw, yaw1to0)) > 0.92) {
    return false;
  }

  if (m0) f0.moveHitConfirmed = true;
  if (m1) f1.moveHitConfirmed = true;
  f0.momentum = 0;
  f1.momentum = 0;
  f0.recoilTimer = 0.65;
  f1.recoilTimer = 0.65;
  f0.phase = 'recovery';
  f1.phase = 'recovery';
  f0.phaseTime = 0;
  f1.phaseTime = 0;
  f0.phaseDur = 0.72 * TUNE.recoveryMul;
  f1.phaseDur = 0.72 * TUNE.recoveryMul;

  const nx = dist > 0.01 ? dx / dist : Math.sin(f0.yaw);
  const nz = dist > 0.01 ? dz / dist : Math.cos(f0.yaw);
  f0.knockVx = -nx * 22.0;
  f0.knockVz = -nz * 22.0;
  f1.knockVx = nx * 22.0;
  f1.knockVz = nz * 22.0;
  f0.boil = clamp(f0.boil + 24 * TUNE.boilMul, 0, 100);
  f1.boil = clamp(f1.boil + 24 * TUNE.boilMul, 0, 100);

  const mx = (f0.x + f1.x) * 0.5;
  const mz = (f0.z + f1.z) * 0.5;
  const bSlot = f0.slot === 0 || f1.slot === 0 ? 0 : f0.slot;
  const hitCity = resolver.city?.damageArea(mx, mz, 9.2, 2, 115, bSlot) || 0;
  if (hitCity > 0) {
    resolver.audio?.playMaterialDestruction?.('concrete', 0.9, mx, mz);
    if (bSlot === 0) {
      resolver.hud?.world?.spawnStructPopup?.(mx, 9.0, mz, 'CLASH SHATTER!!', 0xffe888);
      resolver.hud?.world?.recordDemolitionEvent?.(1);
    }
  }
  resolver.fx?.spawnScar?.(mx, mz, yaw0to1, 8.8, 'crater');
  resolver.fx?.clashHalo?.(mx, 10.6, mz, yaw0to1, 13.5, 0xffe89c);
  resolver.fx?.dustPlume?.(mx, mz, 14, 15.0);
  resolver._emitImpact(mx, 10.6, mz, 0.21, 1.95, 0xfff0a8, 0, 0, f0, f1);
  resolver.pixel?.triggerFlash(0.42, 0xfff4d0);
  resolver.audio?.playPerfectBrace();
  resolver.audio?.playImpact(1.2, 'clash');
  resolver.onCombatCallout?.('TITANIC CLASH!', 'Mutual 180,000-Ton Collision — +24 Core Boil!', '#ffe888');
  return true;
}

/**
 * Species-specific Clinch Pummel callout label (#10).
 * @param {TitanFighter} actor
 * @param {number} pummelIdx
 */
export function getSpeciesClinchPummelLabel(actor, pummelIdx) {
  switch (actor.spec.id) {
    case 'sandwich_tortoise':
      return pummelIdx === 0 ? 'SNAPPER COLLAR-BITE!' : 'BRIOCHE CLAW RIB-GOUGE!';
    case 'yogurt_yeti':
      return pummelIdx === 0 ? 'CRYO-KNEE GUT-SMASH!' : 'GLACIER SHORT-HOOK!';
    case 'boba_basilisk':
      return pummelIdx === 0 ? 'TRIPLE-FANG NECK WRENCH!' : 'CAULDRON CROWN HEADBUTT!';
    case 'melon_mint_mantis':
      return pummelIdx === 0 ? 'RAPTORIAL THORAX SAW!' : 'MANDIBLE ACID-PUNCTURE!';
  }
}

/**
 * True Evade I-Frames during Directional Surge Dash (`heave`) and Retreating Backstep Strike (`backstep`).
 * @param {TitanFighter} f
 */
export function isFighterEvading(f) {
  if (!f.isAlive) return false;
  if (f.phase === 'heave' && !f.heaveRecovering && f.phaseTime <= Math.max(0.24, f.phaseDur * 0.82)) {
    return true;
  }
  if (f.currentMove?.id === 'backstep') {
    if (f.phase === 'tell' || f.phase === 'commit') return true;
    if (f.phase === 'active' && f.phaseTime <= f.phaseDur * 0.5) return true;
  }
  return false;
}

/**
 * Reward a Just-Frame Dodge (`PERFECT EVADE!`) through an active enemy strike or projectile:
 * zero damage, +18 Stamina, +18 Boil, 1.35s Counter-Riposte window, brief slow-mo beat & popup!
 * @param {CombatResolver} resolver
 * @param {TitanFighter} defender
 * @param {TitanFighter | null} [attacker=null]
 * @param {string} [sourceName='Hazard']
 */
export function triggerPerfectEvade(resolver, defender, attacker = null, sourceName = 'Hazard') {
  const defAny = /** @type {any} */ (defender);
  if (resolver.clockTime - (defAny._lastEvadeRewardAt || -9) < 0.28) return;
  defAny._lastEvadeRewardAt = resolver.clockTime;
  defAny.evadeCount = (defAny.evadeCount || 0) + 1;
  defender.parryCount = (defender.parryCount || 0) + 1;
  defender.stamina = Math.min(defender.spec.maxStamina, defender.stamina + 20);
  defender.boil = clamp(defender.boil + 20 * TUNE.boilMul, 0, 100);
  defender.riposteTimer = Math.max(defender.riposteTimer, 1.45);
  defender.parryFlashTimer = Math.max(defender.parryFlashTimer, 0.36);
  defender.lastEvent = 'PERFECT EVADE';
  defender.lastEventTime = resolver.clockTime;
  defender.hitSeq = (defender.hitSeq || 0) + 1;
  defender.lastHitPopup = { dmg: 0, outcome: 'perfect_evade', mitPct: 100, lateMs: 0, relSigned: 0 };

  if (!resolver.hasPlayerContext || resolver.isPlayerParticipant(defender, attacker)) {
    resolver.hitSlowDur = 0.14;
    resolver.hitSlowTimer = Math.max(resolver.hitSlowTimer, 0.14);
  }
  resolver.fx?.ring?.(defender.x, defender.z, 1.8, 10.5, 0x8ef8ff, 0.36);
  resolver.fx?.clashHalo?.(defender.x, 9.5, defender.z, defender.yaw, 9.8, 0x9efaff);
  resolver.fx?.dustPlume?.(defender.x, defender.z, 8, 9.2);
  resolver.pixel?.triggerFlash?.(0.18, 0xc8ffff);
  resolver.audio?.playPerfectBrace?.();
  const foeName = attacker?.spec?.name || sourceName;
  resolver.onCombatCallout?.(
    'PERFECT EVADE!',
    `${defender.spec.name} Dodged ${foeName} — Press [LMB/RMB] for Riposte!`,
    '#8ef8ff'
  );
}

/**
 * Shared 1:1 geometric hit-envelope (`reach` and `halfArc` with zero invisible phantom cone padding!)
 * used identically by `_checkMeleeStrike` and 3D ground telegraphs so stepping 1 pixel outside a telegraph always dodges!
 * @param {TitanFighter} attacker
 * @param {KB.MoveSpec} mv
 */
export function getMoveHitEnvelope(attacker, mv) {
  const isTailWhip =
    (attacker.spec.id === 'sandwich_tortoise' || attacker.spec.id === 'boba_basilisk') && mv.id === 'heavy';
  const reach = mv.leapHeight ? mv.range + 2.5 : mv.range;
  const effArc = mv.arc * getAnatomyBreakMods(attacker).arcMul;
  return { reach, effArc, halfArc: effArc * 0.5, isTailWhip };
}

/**
 * Extra boil, stamina, clash halo & callout reward when an attacker lands a `COUNTER-HIT!` stuffing an enemy wind-up,
 * or a `WHIFF PUNISH!` on a missed attack's recovery.
 * @param {CombatResolver} resolver
 * @param {TitanFighter} attacker
 * @param {TitanFighter} defender
 */
export function rewardWhiffPunish(resolver, attacker, defender) {
  attacker.boil = clamp(attacker.boil + 14 * TUNE.boilMul, 0, 100);
  attacker.stamina = Math.min(attacker.spec.maxStamina, attacker.stamina + 10);
  const mx = (attacker.x + defender.x) * 0.5;
  const mz = (attacker.z + defender.z) * 0.5;
  resolver.fx?.clashHalo?.(mx, 10.4, mz, attacker.yaw, 10.8, 0xffdf72);
  resolver.onCombatCallout?.(
    'WHIFF PUNISH!',
    `${attacker.spec.name} Punished ${defender.spec.name}'s Missed Swing (1.35x Crit)!`,
    '#ffd85e'
  );
}

/**
 * Reward reading & stuffing an opponent's wind-up (`interrupted`, `grab_stuffed`, or `throat_backfire`).
 * @param {CombatResolver} resolver
 * @param {TitanFighter} attacker
 * @param {TitanFighter} defender
 * @param {string} outcome
 */
export function rewardCounterHit(resolver, attacker, defender, outcome) {
  attacker.boil = clamp(attacker.boil + 14 * TUNE.boilMul, 0, 100);
  attacker.stamina = Math.min(attacker.spec.maxStamina, attacker.stamina + 8);
  const mx = (attacker.x + defender.x) * 0.5;
  const mz = (attacker.z + defender.z) * 0.5;
  resolver.fx?.clashHalo?.(mx, 10.8, mz, attacker.yaw, 11.6, 0xff9a52);
  if (outcome === 'interrupted') {
    resolver.onCombatCallout?.(
      'COUNTER-HIT!',
      `${attacker.spec.name} Stuffed ${defender.spec.name}'s Wind-Up (1.28x Crit)!`,
      '#ffb45c'
    );
  }
}

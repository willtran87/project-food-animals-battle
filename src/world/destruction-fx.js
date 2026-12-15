// @ts-check
/**
 * Material-Matched Fracture Palettes, Building Recoil Wobble, Ballistic Street Props & Objective Demolition Payoffs (`src/world/destruction-fx.js`).
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { emitCrushedPropLandingResidue, emitProjectileGlanceFx, stepFlyingPropImpactsAndDomino, stepStructureMilestones } from '../combat/arena-weapon-geo.js';
import {
  getBuildingIntegrity,
  getBuildingMatFx,
  getMaterialComicStamp,
  queueNeighborDominoChain,
  stepBuildingRecoils,
  triggerBuildingRecoil,
} from './ruin-fx.js';
export { getBuildingIntegrity, getBuildingMatFx, getMaterialComicStamp, stepBuildingRecoils, triggerBuildingRecoil };

/** Periodic low-HP sparks, tilt & groan for Harbor Crane, Eden World-Tree & Dragon Wok.
 * @param {any} mgr @param {number} dt @param {number} hp @param {number} maxHp @param {any} mesh @param {string} kind @param {number} hex @param {number} y */
export function stepCenterpieceDistress(mgr, dt, hp, maxHp, mesh, kind, hex, y) {
  if (!mesh || hp <= 0) return;
  const mStage = hp <= maxHp * 0.25 ? 2 : hp <= maxHp * 0.50 ? 1 : 0;
  if (mStage > (mesh._dStage || 0)) {
    mesh._dStage = mStage;
    mgr.audio?.playStructuralGroan?.(3, 0, 0, kind);
    mgr.fx?.burst?.(0, y, 0, { count: mStage >= 2 ? 16 : 10, colors: [hex, 0xffffff], speed: 15, size: 0.62, life: 0.52 });
    mgr.camera?.addDestructionPulse?.(0, 0, 0.72, 0.68, 1.4, 0.008);
  }
  if (hp >= maxHp * 0.45) return;
  const sev = 1 - hp / (maxHp * 0.45);
  mesh.rotation.z = (mesh.rotation.z || 0) * 0.5 + Math.sin(mgr.clock * 19) * (0.015 + 0.028 * sev);
  if (Math.random() < dt * (2.6 + 4.0 * sev)) {
    mgr.fx?.burst?.((Math.random() - 0.5) * 4, y, (Math.random() - 0.5) * 4, { count: 4, colors: [hex, 0xffffff], speed: 10, size: 0.46, life: 0.4 });
  }
  if (Math.random() < dt * 0.45) mgr.audio?.playStructuralGroan?.(3, 0, 0, kind);
}

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();

/** @typedef {{ sparkCols: number[], glassRatio: number, dustCol: number, scarKind: 'crater'|'skid'|'scorch'|'frost_crater'|'acid_burn'|'taro_scorch', lightHex: number }} BuildingMatFx */

/** Launch a crushed street/arena prop along a genuine ballistic trajectory instead of instant flat pancaking.
 * @param {import('./arena-props.js').LivedInProp} p
 * @param {number} srcX @param {number} srcZ @param {any} [punter=null] @param {number} [dirX=0] @param {number} [dirZ=0]
 */
export function launchCrushedPropPhysics(p, srcX, srcZ, punter = null, dirX = 0, dirZ = 0) {
  const dx = p.x - srcX;
  const dz = p.z - srcZ;
  const len = Math.hypot(dx, dz) || 1;
  const dLen = Math.hypot(dirX, dirZ);
  const nx = dLen > 0.1 ? (dx / len) * 0.35 + (dirX / dLen) * 0.65 : dx / len;
  const nz = dLen > 0.1 ? (dz / len) * 0.35 + (dirZ / dLen) * 0.65 : dz / len;
  const nMag = Math.hypot(nx, nz) || 1;
  const speed = (p.tier === 0 ? 18 : p.tier === 1 ? 15 : 13) + (dLen > 0.1 ? 6 : 0) + Math.random() * 11;
  const pvx = punter?.vx || 0;
  const pvz = punter?.vz || 0;
  const pa = /** @type {any} */ (p);
  pa._fly = true;
  pa._vx = (nx / nMag) * speed + pvx * 0.45 + (Math.random() - 0.5) * 5;
  pa._vy = (p.tier <= 1 ? 10.5 : 8.5) + Math.random() * 9.5;
  pa._vz = (nz / nMag) * speed + pvz * 0.45 + (Math.random() - 0.5) * 5;
  pa._y = 0.25;
  pa._rx = 0;
  pa._rz = 0;
  pa._wx = (Math.random() - 0.5) * 11;
  pa._wz = (Math.random() - 0.5) * 11;
  pa._restT = 0;
  pa._ricHit = false;
  pa._punter = punter;
}

/**
 * Step all airborne flying crushed props, updating only dirty `propInsts` tiers (`+0` idle cost).
 * Emits landing sparks/audio and allows fast punted props (`tier <= 1`) to ricochet into rivals/minions.
 * @param {any[]} streetProps
 * @param {THREE.InstancedMesh[]} propInsts
 * @param {number} dt
 * @param {{ arenaId?: string, fx?: any, debris?: any, audio?: any, roster?: any[], minions?: any[], hud?: any, city?: any } | null} [ctx=null]
 */
export function stepFlyingProps(streetProps, propInsts, dt, ctx = null) {
  const dirty = [false, false, false, false];
  for (let i = 0; i < streetProps.length; i++) {
    const p = streetProps[i];
    if (!p._fly) continue;
    p._vy -= 30 * dt;
    p.x += p._vx * dt;
    p.z += p._vz * dt;
    p._y += p._vy * dt;
    p._rx += p._wx * dt;
    p._rz += p._wz * dt;
    stepFlyingPropImpactsAndDomino(streetProps, p, ctx, launchCrushedPropPhysics);

    if (ctx && Math.random() < dt * 9 && Math.hypot(p._vx, p._vz) >= 12) {
      const { cols } = getPropDestructColors(ctx.arenaId || 'downtown_bayfront', p.tier);
      ctx.fx?.burst?.(p.x, Math.max(0.4, p._y), p.z, { count: 1, colors: cols, speed: 3, size: 0.24, life: 0.24 });
    }

    if (p._y <= 0.14) {
      p._y = 0.14;
      if ((p._restT || 0) === 0 && ctx) {
        const aid = ctx.arenaId || 'downtown_bayfront';
        const { cols } = getPropDestructColors(aid, p.tier);
        ctx.fx?.burst?.(p.x, 0.5, p.z, { count: 4, colors: cols, speed: 10, size: 0.35, life: 0.35 });
        ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
        emitCrushedPropLandingResidue(p, ctx);
      }
      if (Math.abs(p._vy) > 4.2 && (p._restT || 0) < 2) {
        p._vy = -p._vy * 0.32;
        p._vx *= 0.58;
        p._vz *= 0.58;
        p._restT = (p._restT || 0) + 1;
      } else {
        p._fly = false;
        p._rx = clamp(p._rx, -0.45, 0.45);
        p._rz = clamp(p._rz, -0.45, 0.45);
      }
    }

    const inst = propInsts[p.tier];
    if (inst) {
      _e.set(p._rx, p.yaw + p._rx * 0.35, p._rz);
      _q.setFromEuler(_e);
      const sy = p._fly ? p.scale : p.scale * 0.42;
      _s.set(p.scale, sy, p.scale);
      _m.compose(_p.set(p.x, p._y, p.z), _q, _s);
      inst.setMatrixAt(p.idx, _m);
      dirty[p.tier] = true;
    }
  }
  for (let t = 0; t < 4; t++) {
    if (dirty[t] && propInsts[t]) propInsts[t].instanceMatrix.needsUpdate = true;
  }
}

/**
 * Get campaign-appropriate particle colors when trampling props in ANY of the 11 arenas.
 * @param {string} aid
 * @param {number} tier
 * @returns {{ debKind: string, cols: number[] }}
 */
export function getPropDestructColors(aid, tier) {
  if (aid === 'downtown_bayfront' && tier === 2) return { debKind: 'corner_retail', cols: [0x7ee8ff, 0xffffff, 0xffd24c] };
  if (aid === 'harbor_pier' || aid === 'coastal_agro_port') return { debKind: 'container_stack', cols: [0x6ef4ff, 0xf2b632, 0xffffff] };
  if (aid === 'eden_domes' || aid === 'subterranean_hatchery') return { debKind: 'geodesic_dome', cols: [0x66ff9e, 0xd8ff96, 0x98ffe8] };
  if (aid === 'lantern_market') return { debKind: 'market_hall', cols: [0xffbe3b, 0xff4a3a, 0xfff5e4] };
  if (aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard') return { debKind: 'broiler_gantry', cols: [0xff9a38, 0xff5228, 0x726e76] };
  if (aid === 'green_ark_blastgates') return { debKind: 'cryo_warehouse', cols: [0xa6e8ff, 0xffffff, 0x60c0f0] };
  return { debKind: 'corner_retail', cols: [0xc8b48a, 0xffb848, 0x9ad8f6] };
}

/**
 * Full high-impact payoff when a Campaign Objective or Key Structure crosses demolition threshold:
 * shockwave, flash, world light, hitSlow pulse, material shards, enemy knockback stagger, +Boil/+Stamina & HUD popup.
 * @param {any} g
 * @param {any} bld
 * @param {string} label
 * @param {number} [hex]
 */
export function emitObjectiveDemolishedPayoff(g, bld, label, hex) {
  if (!g || !bld || bld._objDone) return;
  bld._objDone = true;
  const clockNow = g.resolver?.clockTime || g._clock || 0;
  const alreadyVol = Boolean(bld.volatileTriggered);
  const recentVol = alreadyVol && bld._volTime > 0 && clockNow - bld._volTime < 0.45;
  const fx = getBuildingMatFx(bld.kind);
  const colHex = hex ?? fx.lightHex;
  const rad = Math.max(bld.w, bld.d) * 0.65 + 7.0;

  const breakerSlot = typeof bld._lastBreakerSlot === 'number' && bld._lastBreakerSlot >= 0 ? bld._lastBreakerSlot : 0;
  const breaker = g.activeRoster?.find((/** @type {any} */ f) => f.slot === breakerSlot) || g.player;
  const dxB = breaker ? bld.x - breaker.x : 0;
  const dzB = breaker ? bld.z - breaker.z : 1;
  const bLen = Math.hypot(dxB, dzB) || 1;
  if (g.city?.crushCompartmentAtY) {
    const cells = bld.cells || [];
    for (let ci = 0; ci < cells.length; ci++) {
      const c = cells[ci];
      if (c.stage < 3) {
        g.city.crushCompartmentAtY(bld, c, 0, dxB / bLen, dzB / bLen);
        for (let s = 1; s < c.tiers.length; s++) {
          c.tiers[s].delay = Math.max(c.tiers[s].delay || 0, ci * 0.06 + s * 0.11);
        }
      }
    }
  }
  g.city?.debris?.spawnArchitecturalDebris?.(bld.kind, bld.x, Math.max(4, bld.h * 0.4), bld.z, bld.w * 0.5, bld.d * 0.5, dxB / bLen, dzB / bLen, alreadyVol ? 4 : 8, alreadyVol ? 1 : 3);
  g.city?.debris?.scatterAt?.(bld.x, bld.z, dxB / bLen, dzB / bLen, rad * 1.15, 1.35);
  g.city?.crushStreetPropsAt?.(bld.x, bld.z, rad * 0.95, breaker, dxB / bLen, dzB / bLen);
  if (!bld._chain) {
    bld._chain = true;
    queueNeighborDominoChain(g.city, bld, 13.5, 76, breakerSlot, colHex);
  }

  g.city?.ruinFx?.register?.(bld.x, bld.z, bld.kind, rad * 0.58);
  g.fx?.ring?.(bld.x, bld.z, 2.2, rad + 6.5, colHex, 0.58);
  g.fx?.ring?.(bld.x, bld.z, 1.2, rad * 0.72, 0xffffff, 0.34);
  g.fx?.burst?.(bld.x, Math.max(4.5, bld.h * 0.42), bld.z, {
    count: alreadyVol ? 14 : 22,
    colors: [...fx.sparkCols, 0xffffff],
    speed: 22,
    size: 0.72,
    life: 0.62,
  });
  if (bld.kind === 'ark_umbilical_pylon' && g.basilisk?.isAlive) {
    for (let k = 0; k <= 4; k++) {
      const tB = k / 4;
      g.fx?.burst?.(bld.x + (g.basilisk.x - bld.x) * tB, 6 + tB * 6, bld.z + (g.basilisk.z - bld.z) * tB, {
        count: 6, colors: [0xc874ff, 0x72f8ff, 0xffffff], speed: 16, size: 0.68, life: 0.48,
      });
    }
  } else if (bld.kind === 'cloning_vat') {
    g.fx?.burst?.(bld.x, 5.5, bld.z, { count: 14, colors: [0x66ff9e, 0xd8fff0], speed: 24, size: 0.76, life: 0.7 });
  } else if (bld.kind === 'desalination_tower' || bld.kind === 'seawall_gate') {
    g.fx?.burst?.(bld.x, 6.5, bld.z, { count: 14, colors: [0xa6f4ff, 0xffffff], speed: 20, size: 0.74, life: 0.65 });
    if (bld.kind === 'desalination_tower') {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        g.fx?.spawnIceSpike?.(bld.x + Math.cos(a) * 6.5, bld.z + Math.sin(a) * 6.5, 4.5);
      }
    } else if (!alreadyVol) {
      conductElectricHazard(g, bld.x, bld.z, rad + 6.0, 28, breaker, g.resolver?.clockTime || 0);
    }
  } else if (bld.kind === 'radar_mast') {
    g.fx?.burst?.(bld.x, 7.5, bld.z, { count: 16, colors: [0x72f8ff, 0xffc858, 0xffffff], speed: 20, size: 0.68, life: 0.55 });
    g.audio?.playTeslaArc?.(0.95, bld.x, bld.z);
  } else if (bld.kind === 'suspension_pylon') {
    g.fx?.burst?.(bld.x, 9.0, bld.z, { count: 18, colors: [0xff5a36, 0xffe488, 0xffffff], speed: 22, size: 0.72, life: 0.58 });
    g.audio?.playSlabSlam?.(3, bld.x, bld.z, bld.kind);
  } else if (bld.kind === 'broiler_gantry') {
    g.fx?.burst?.(bld.x, 6.5, bld.z, { count: 18, colors: [0xff5822, 0xffd258, 0xffffff], speed: 24, size: 0.76, life: 0.62 });
  } else if (bld.kind === 'ark_train_loader') {
    g.fx?.burst?.(bld.x, 6.0, bld.z, { count: 15, colors: [0xa6f4ff, 0xffffff], speed: 21, size: 0.72, life: 0.6 });
    g.fx?.spawnIceSpike?.(bld.x - 4.2, bld.z + 3.2, 4.2);
    g.fx?.spawnIceSpike?.(bld.x + 4.2, bld.z - 3.2, 4.2);
  } else if ((bld.kind === 'power_substation' || bld.kind === 'proto_warframe_turret') && !alreadyVol) {
    conductElectricHazard(g, bld.x, bld.z, rad + 6.0, 28, breaker, g.resolver?.clockTime || 0);
  } else if (bld.kind === 'mock_block') {
    g.fx?.burst?.(bld.x, 5.5, bld.z, { count: 14, colors: [0xff4a3a, 0xffd258, 0xd8d4cc], speed: 18, size: 0.7, life: 0.56 });
    g.fx?.dustPlume?.(bld.x, bld.z, 12, 14.0);
  } else if (bld.kind === 'nursery_pen') {
    g.fx?.ring?.(bld.x, bld.z, 1.8, rad + 9, 0xffe266, 0.52);
    g.fx?.burst?.(bld.x, 4.5, bld.z, { count: 14, colors: [0xffe266, 0xd8dce8, 0xffffff], speed: 18, size: 0.64, life: 0.52 });
  }
  g.fx?.dustPlume?.(bld.x, bld.z, 10, 12.5);
  g.fx?.spawnScar?.(bld.x, bld.z, 0, Math.min(9.5, rad * 0.58), fx.scarKind);

  g.fx?.weather?.pulseGust?.(dxB / bLen, dzB / bLen, 18);
  g.pixel?.pulseWorldLight?.(bld.x, Math.max(6, bld.h * 0.45), bld.z, colHex, 2.6);
  if (!recentVol) {
    g.pixel?.triggerShockwave?.(_p.set(bld.x, 4.5, bld.z), 0.036);
    g.pixel?.triggerFlash?.(0.13, colHex);
  }
  if (g.soulsCam?.addDestructionPulse) {
    g.soulsCam.addDestructionPulse(bld.x, bld.z, 1.25, 1.35, 2.4, 0.014);
  } else {
    g.soulsCam?.addShake?.(1.22);
    g.soulsCam?.addRumble?.(1.35);
  }
  g.soulsCam?.addKick?.(0, 0, -0.82, 2.4);
  if (g.resolver) {
    g.resolver.hitSlowDur = 0.18;
    g.resolver.hitSlowTimer = Math.max(g.resolver.hitSlowTimer || 0, 0.18);
  }
  g.audio?.playObjectiveDemolished?.(bld.kind, bld.x, bld.z);

  if (breaker?.isAlive) {
    breaker.boil = clamp((breaker.boil || 0) + 14 * TUNE.boilMul, 0, 100);
    breaker.stamina = Math.min(breaker.spec.maxStamina, (breaker.stamina || 0) + 22);
  }
  const stamp = getMaterialComicStamp(bld.kind, label);
  g.hud?.world?.spawnStructPopup?.(bld.x, Math.max(7.5, bld.h * 0.55), bld.z, `${stamp} ${label}`, colHex);
  if (!bld._volDemoCounted && breakerSlot === 0) {
    bld._volDemoCounted = true;
    g.hud?.recordDemolitionEvent?.(1);
  }

  for (const r of g.activeRoster || []) {
    if (!r.isAlive || r.slot === breakerSlot) continue;
    const dx = r.x - bld.x;
    const dz = r.z - bld.z;
    const d = Math.hypot(dx, dz);
    if (d <= rad + r.spec.radius) {
      const dd = d || 1;
      r.receiveHit?.({
        damage: 28,
        armorDamage: 24,
        balanceDamage: 26,
        knockX: (dx / dd) * 14,
        knockZ: (dz / dd) * 14,
        attackerX: bld.x,
        attackerZ: bld.z,
        clockTime: g.resolver?.clockTime || 0,
      });
    }
  }
  for (const m of g.minions?.pool || []) {
    if (!m?.isAlive || m.owner === breaker) continue;
    const dx = m.x - bld.x;
    const dz = m.z - bld.z;
    const d = Math.hypot(dx, dz);
    if (d <= rad + (m.spec?.radius || 2.5)) {
      const dd = d || 1;
      m.receiveHit?.({ damage: 75, knockX: (dx / dd) * 15, knockZ: (dz / dd) * 15, attackerTitan: breaker });
    }
  }
}

/**
 * Shared volatile building rupture payoff: scar, real PixelRenderer shockwave, light pulse, living ruin,
 * domino chain (excluding self-damage to breaker), HUD comic stamp, demolition chain & material audio!
 * @param {any} env @param {any} bld @param {{ title: string, sub: string, hex: number, css: string }} meta
 * @param {string} kind @param {any} breaker @param {number} [rad=13.5]
 */
export function emitVolatileDetonationPayoff(env, bld, meta, kind, breaker, rad = 13.5) {
  if (/** @type {any} */ (bld)._objDone) return;
  /** @type {any} */ (bld)._volTime = env._clock || env.resolver?.clockTime || 0;
  if (!/** @type {any} */ (bld)._chain) {
    /** @type {any} */ (bld)._chain = true;
    queueNeighborDominoChain(env.city, bld, rad, 72, breaker ? breaker.slot : -1, meta.hex);
  }
  const fx = env.fx;
  fx?.spawnScar?.(bld.x, bld.z, 0, 8.2, kind === 'frost' ? 'frost_crater' : kind === 'mint_acid' ? 'acid_burn' : 'scorch');
  env.pixel?.triggerShockwave?.(_p.set(bld.x, 3.0, bld.z), 0.03);
  fx?.ring?.(bld.x, bld.z, 1.6, 11.2, meta.hex, 0.46);
  fx?.burst?.(bld.x, 4.5, bld.z, { count: 18, colors: [meta.hex, 0xffffff, 0xffd268], speed: 19, size: 0.68, life: 0.54 });
  env.pixel?.pulseWorldLight?.(bld.x, 5.5, bld.z, meta.hex, 1.35);
  fx?.weather?.pulseGust?.(bld.x - (breaker?.x || 0), bld.z - (breaker?.z || 0), 18);
  env.city?.ruinFx?.register?.(bld.x, bld.z, bld.kind, 6.2);
  env.audio?.playMaterialDestruction?.(bld.kind, 0.92, bld.x, bld.z);
  const stamp = kind === 'shock' ? 'KA-ZAP!!' : kind === 'frost' ? 'CRYO-CRACK!!' : 'BOOM-RUPTURE!!';
  if (!bld.isObjective) env.hud?.world?.spawnStructPopup?.(bld.x, 9.5, bld.z, stamp, meta.hex);
  if (!/** @type {any} */ (bld)._volDemoCounted && breaker?.slot === 0) {
    /** @type {any} */ (bld)._volDemoCounted = true;
    env.hud?.recordDemolitionEvent?.(1);
  }
  if (kind === 'shock') conductElectricHazard(env, bld.x, bld.z, 22.0, 35, breaker, env._clock || 0);
  if (env.onCallout) env.onCallout(meta.title, meta.sub, meta.css);
  else env.hud?.showCallout?.(meta.title, meta.sub, meta.css);
}

/** Downtown Bayfront painted rain puddles at `(±18,0),(0,±19),(±38,±16)` for electrical conduction without affecting water-zone wading. */
function isDowntownRainPuddle(x, z) {
  for (const [px, pz] of [[-18, 0], [18, 0], [0, -19], [0, 19], [-38, -16], [38, 16]]) {
    if (Math.hypot(x - px, z - pz) < 6.4) return true;
  }
  return false;
}

/**
 * Conduct electrical shock bursts through nearby flooded water channels (`isWaterAt`), rain puddles, or conductive hazards (`inButter`/`inMintAcid`).
 * @param {any} env @param {number} x @param {number} z @param {number} rad @param {number} dmg @param {any} breaker @param {number} clockTime
 */
export function conductElectricHazard(env, x, z, rad, dmg, breaker, clockTime) {
  const roster = env.city?._roster || env._lastRoster || [];
  const isDowntown = (env.city?.arenaId || env.arenaId) === 'downtown_bayfront';
  let hits = 0;
  for (const f of roster) {
    if (!f?.isAlive || f === breaker || f.phase === 'power_victim') continue;
    if (Math.hypot(f.x - x, f.z - z) > rad) continue;
    const inWater = env.isWaterAt?.(f.x, f.z) || env.city?.arenaEnv?.isWaterAt?.(f.x, f.z);
    const inPuddle = isDowntown && isDowntownRainPuddle(f.x, f.z);
    if (!inWater && !inPuddle && !f.inButter && !f.inMintAcid) continue;
    hits++;
    env.fx?.ring?.(f.x, f.z, 1.4, 9.5, 0x6ef4ff, 0.45);
    env.fx?.burst?.(f.x, 3.0, f.z, { count: 12, colors: [0x6ef4ff, 0xffffff], speed: 17, size: 0.6, life: 0.45 });
    f.receiveHit?.({ damage: dmg, armorDamage: 18, balanceDamage: 24, knockX: 0, knockZ: 0, attackerX: x, attackerZ: z, clockTime });
  }
  if (hits > 0) {
    if (env.onCallout) env.onCallout('HYDRO-ARC CONDUCTION!', 'Electricity surges through water & oil (+35 DMG • +24 Posture)!', '#7ef6ff');
    else env.hud?.showCallout?.('HYDRO-ARC CONDUCTION!', 'Electricity surges through water & oil (+35 DMG • +24 Posture)!', '#7ef6ff');
  }
}

/**
 * Shared melee/projectile structural impact feedback (material SFX, shockwave, light, comic popup, demolition chain).
 * @param {any} resolver @param {any} res @param {number} sx @param {number} sy @param {number} sz
 * @param {any} attacker @param {number} dmg
 */
export function emitBuildingMeleeHitFx(resolver, res, sx, sy, sz, attacker, dmg) {
  if (!res.hitBld && (res.spBroke || 0) > 0) return;
  const matFx = getBuildingMatFx(res.matKind || 'concrete');
  const full = res.breached > 0;
  const sheared = !full && (res.sheared || 0) > 0;
  resolver.audio?.playMaterialDestruction?.(res.matKind || 'concrete', full ? 1.0 : sheared ? 0.85 : 0.68, sx, sz);
  if (res.hasGlass && resolver.fx) resolver.audio?.playDebrisClatter?.('glass', sx, sz);
  resolver.fx?.clashHalo?.(sx, sy, sz, attacker?.yaw || 0, full ? 8.8 : sheared ? 6.8 : 5.4, matFx.lightHex);
  resolver.fx?.burst?.(sx, sy, sz, {
    count: full ? 12 : sheared ? 9 : 6,
    colors: [...matFx.sparkCols, 0xffffff],
    speed: full ? 18 : sheared ? 14 : 11,
    size: full ? 0.58 : sheared ? 0.48 : 0.42,
    life: 0.4,
  });
  if (full) {
    resolver.fx?.ring?.(sx, sz, 1.5, 9.5, matFx.lightHex, 0.4);
    resolver.audio?.playCollapse?.(0.72, sx, sz);
    resolver.pixel?.pulseWorldLight?.(sx, sy, sz, matFx.lightHex, 1.45);
    resolver.pixel?.triggerShockwave?.(_p.set(sx, sy, sz), 0.024);
    resolver.pixel?.triggerFlash?.(0.08, matFx.lightHex);
  } else if (sheared) {
    resolver.fx?.ring?.(sx, sz, 1.0, 6.8, matFx.lightHex, 0.34);
    resolver.pixel?.pulseWorldLight?.(sx, sy, sz, matFx.lightHex, 0.95);
    if (attacker?.slot === 0) resolver.camera?.addRumble?.(0.38);
  }
  const hb = res.hitBld;
  if (attacker?.slot === 0 && resolver.hud?.world?.spawnStructPopup) {
    const label = full
      ? getMaterialComicStamp(hb?.kind || res.matKind, 'BREACHED!')
      : sheared
        ? 'SHEARED!'
        : hb
          ? `${Math.round(dmg)} DMG (${Math.round(getBuildingIntegrity(hb) * 100)}%)`
          : typeof res.hpFrac === 'number'
            ? `${Math.round(res.hpFrac * 100)}%`
            : `${Math.round(dmg)} DMG`;
    resolver.hud.world.spawnStructPopup(sx, Math.max(6, sy + 2.5), sz, label, full || sheared ? matFx.lightHex : 0xdbe8ff);
  }
  if (full && attacker?.slot === 0) {
    resolver.hud?.recordDemolitionEvent?.(1);
  }
}

/**
 * Emit material-matched beam grazing sparks, bore-hole flare, scar, recoil, and collapse stamp.
 * @param {any} resolver @param {{ x: number, y: number, z: number }} endPos
 * @param {{ matKind?: string, collapsed?: boolean, hitBld?: any }} bRes
 * @param {number} dirX @param {number} dirZ @param {any} caster @param {number} [prob=0.6]
 */
export function emitBeamBuildingHitFx(resolver, endPos, bRes, dirX, dirZ, caster, prob = 0.6) {
  const matFx = getBuildingMatFx(bRes?.matKind || 'concrete');
  if (bRes?.hitBld) triggerBuildingRecoil(bRes.hitBld, dirX, dirZ, 0.55);
  if (Math.random() < prob) {
    resolver.fx?.burst?.(endPos.x, endPos.y, endPos.z, {
      count: 6,
      colors: [...matFx.sparkCols, 0xffffff],
      speed: 20,
      size: 0.78,
      life: 0.36,
      dirX: -dirX * 0.85,
      dirZ: -dirZ * 0.85,
    });
    resolver.fx?.clashHalo?.(endPos.x, endPos.y, endPos.z, Math.atan2(dirX, dirZ), 5.8, matFx.lightHex);
    if (Math.random() < 0.32) resolver.fx?.spawnScar?.(endPos.x, endPos.z, Math.atan2(dirX, dirZ), 3.8, matFx.scarKind);
  }
  if (bRes?.collapsed) {
    resolver.camera?.addShake?.(caster?.slot === 0 ? 1.15 : 0.32);
    if (caster?.slot === 0) resolver.camera?.addRumble?.(0.75);
    resolver.camera?.addKick?.(dirX * 0.7, dirZ * 0.7, -0.4, caster?.slot === 0 ? 1.5 : 0);
    resolver.pixel?.triggerShockwave?.(_p.set(endPos.x, endPos.y, endPos.z), 0.028);
    resolver.pixel?.pulseWorldLight?.(endPos.x, endPos.y, endPos.z, matFx.lightHex, 1.9);
    resolver.fx?.ring?.(endPos.x, endPos.z, 1.4, 10.5, matFx.lightHex, 0.45);
    resolver.fx?.dustPlume?.(endPos.x, endPos.z, 7, 9.5);
    resolver.audio?.playMaterialDestruction?.(bRes.matKind || 'concrete', 0.96, endPos.x, endPos.z);
    resolver.audio?.playCollapse?.(0.85, endPos.x, endPos.z);
    if (caster?.slot === 0) {
      resolver.hud?.world?.spawnStructPopup?.(endPos.x, Math.max(7, endPos.y + 2), endPos.z, getMaterialComicStamp(bRes.matKind, 'MELTED!!'), matFx.lightHex);
      resolver.hud?.recordDemolitionEvent?.(1);
    }
  } else if (Math.random() < prob * 0.25) {
    resolver.pixel?.pulseWorldLight?.(endPos.x, endPos.y, endPos.z, matFx.lightHex, 0.85);
  }
}

/**
 * Shared projectile/fissure city strike with material destruction audio, shake, popup & +Boil reward.
 * @param {any} resolver @param {any[]} fighters @param {number} ownerSlot
 * @param {number} x @param {number} y @param {number} z @param {number} rad @param {number} dmg
 * @param {number} dx @param {number} dz @param {number} boilGain @param {1|2|3} [maxTier=2]
 */
export function applyProjectileCityStrike(resolver, fighters, ownerSlot, x, y, z, rad, dmg, dx, dz, boilGain, maxTier = 2) {
  if (!resolver.city) return false;
  if (typeof resolver.city.strikeBuildingAt === 'function') {
    const hit = resolver.city.strikeBuildingAt(x, y, z, rad, maxTier, dmg, dx, dz, ownerSlot);
    if (hit.hits > 0 && (hit.hitBld || !(hit.spBroke > 0))) {
      const matFx = getBuildingMatFx(hit.matKind || 'concrete');
      resolver.audio?.playMaterialDestruction?.(hit.matKind || 'concrete', hit.breached > 0 ? 0.9 : 0.62, x, z);
      if (hit.breached > 0) {
        resolver.audio?.playCollapse?.(0.55, x, z);
        resolver.fx?.ring?.(x, z, 1.4, rad + 4.5, matFx.lightHex, 0.42);
        resolver.pixel?.pulseWorldLight?.(x, Math.max(4, y), z, matFx.lightHex, 1.25);
        resolver.pixel?.triggerShockwave?.(_p.set(x, Math.max(2, y), z), 0.018);
        resolver.camera?.addDestructionPulse?.(x, z, 0.45, 0.32, 0.5, 0.004);
        const mc = fighters.find((f) => f.slot === ownerSlot);
        if (mc?.isAlive) mc.boil = clamp(mc.boil + boilGain, 0, 100);
        if (ownerSlot === 0) {
          resolver.hud?.world?.spawnStructPopup?.(x, Math.max(6, y + 2), z, getMaterialComicStamp(hit.matKind, 'BREACHED!'), 0xffe46c);
          resolver.hud?.recordDemolitionEvent?.(1);
        }
      } else if ((hit.sheared || 0) > 0) {
        resolver.pixel?.pulseWorldLight?.(x, Math.max(4, y), z, matFx.lightHex, 0.85);
        resolver.camera?.addDestructionPulse?.(x, z, 0.32, 0.22, 0.35, 0.003);
        if (ownerSlot === 0) resolver.hud?.world?.spawnStructPopup?.(x, Math.max(5.5, y + 1.5), z, 'SHEARED!', matFx.lightHex);
      } else {
        emitProjectileGlanceFx(resolver, x, y, z, dx, dz, hit.matKind || 'concrete');
      }
    }
    return hit.hits > 0;
  }
  return (resolver.city.damageArea(x, z, rad, maxTier, dmg, ownerSlot) || 0) > 0;
}

/**
 * Update standing/damaged bay vertex positions, soot coloring, shattered black windows, and 0-DC electrical flicker.
 * @param {any} f @param {number} t @param {any} c @param {number} s @param {any} st
 * @param {Float32Array} oPos @param {Float32Array} oCol
 * @param {Float32Array} pArr @param {Float32Array} cArr @param {Float32Array | null} fxArr
 */
export function writeStandingBayVertexData(f, t, c, s, st, oPos, oCol, pArr, cArr, fxArr, kind = '') {
  const groaning = st.falling && st.delay > 0 && st.delay < 0.45;
  const tremor = groaning ? Math.sin(st.delay * 95 + t) * 0.10 : 0;
  const cellDmg = clamp(1 - (c.hp || 0) / Math.max(1, c.maxHp || 1), 0, 1);
  const bayDamaged = c.stage >= 1 || cellDmg > 0.22;
  const dmgLean = bayDamaged ? Math.min(0.55, s * (0.08 + cellDmg * 0.12)) : 0;
  const sag = groaning ? (0.45 - st.delay) * 0.35 : dmgLean * 0.45;
  const scarNeighbor = (s < 3 && c.tiers[s + 1].falling) || (s > 0 && c.tiers[s - 1].falling) || bayDamaged;
  const emKind = f.triEmissive[t];
  const windowBlown = emKind === 2 && scarNeighbor && f.triHash[t] < (0.35 + cellDmg * 0.35);
  const soot = scarNeighbor ? Math.min(0.32, 0.12 + cellDmg * 0.22) : 0;
  const fractureGlow = scarNeighbor && cellDmg > 0.48 && f.triHash[t] > 0.8;
  const isC = kind === 'cryo_warehouse' || kind === 'desalination_tower' || kind === 'seawall_gate' || kind === 'hatchery_manifold' || kind === 'ark_train_loader';
  const isB = kind === 'cloning_vat' || kind === 'geodesic_dome' || kind === 'seed_greenhouse' || kind === 'nutrient_silo' || kind === 'agri_lab';
  const isE = kind === 'power_substation' || kind === 'ark_umbilical_pylon' || kind === 'radar_mast' || kind === 'skyrail_span';
  const toneR = (groaning ? 0.80 : windowBlown ? 0.38 : 1.0 - soot) + (fractureGlow ? (isC ? 0.05 : isB ? 0.04 : isE ? 0.06 : 0.28) * cellDmg : 0);
  const toneG = (groaning ? 0.78 : windowBlown ? 0.38 : 1.0 - soot * 1.15) + (fractureGlow ? (isC ? 0.24 : isB ? 0.32 : isE ? 0.28 : 0.14) * cellDmg : 0);
  const toneB = (groaning ? 0.76 : windowBlown ? 0.42 : 1.0 - soot * 1.3) + (fractureGlow ? (isC ? 0.34 : isB ? 0.14 : isE ? 0.36 : 0.0) * cellDmg : 0);
  let fxDirty = false;
  if (fxArr && emKind === 1 && scarNeighbor) {
    const flickW = f.triHash[t] < 0.72 ? (cellDmg > 0.55 ? 5.0 : 6.0) : 0.0;
    const i0 = t * 3;
    if (fxArr[i0 * 4 + 3] !== flickW) {
      fxArr[i0 * 4 + 3] = flickW;
      fxArr[(i0 + 1) * 4 + 3] = flickW;
      fxArr[(i0 + 2) * 4 + 3] = flickW;
      fxDirty = true;
    }
  }
  const base = t * 9;
  for (let v = 0; v < 3; v++) {
    const vi = base + v * 3;
    pArr[vi] = oPos[vi] + tremor + c.leanX * dmgLean;
    pArr[vi + 1] = Math.max(0.08, oPos[vi + 1] - sag);
    pArr[vi + 2] = oPos[vi + 2] - tremor * 0.7 + c.leanZ * dmgLean;
    cArr[vi] = oCol[vi] * toneR;
    cArr[vi + 1] = oCol[vi + 1] * toneG;
    cArr[vi + 2] = oCol[vi + 2] * toneB;
  }
  return fxDirty;
}

/**
 * Step active building collapses, Stage 2+ ruin registration, living smoldering ruins & flying props.
 * @param {any} city @param {number} dt @param {Function} stepCollapseFn @param {Function} stepPropsFn
 */
export function stepCityLivingSystems(city, dt, stepCollapseFn, stepPropsFn) {
  stepBuildingRecoils(city.buildings, dt);
  const hooks = { audio: city._audio, camera: city._camera, pixel: city._pixel, city };
  for (const bld of city.buildings) {
    if (!bld.activeCollapse && !bld.damaged) continue;
    if (bld.activeCollapse) stepCollapseFn(bld, dt, city.debris, city.fx, hooks);
    else if (bld.cells) {
      for (const c of bld.cells) if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
    }
    const shearedTall = (bld.tier >= 2 && (bld.maxStandingH ?? bld.h) < bld.h * 0.78) || Boolean(bld.cells?.some((/** @type {any} */ c) => c.stage >= 2));
    if ((bld.destroyed || shearedTall) && !bld._ruinReg) {
      bld._ruinReg = true;
      city.ruinFx.register(bld.x, bld.z, bld.kind, Math.max(bld.w, bld.d) * 0.48);
    }
  }
  city.debris.update(dt, city._audio);
  stepStructureMilestones(city);
  city.ruinFx.stepObjectiveDistress?.(city.buildings, city.fx, dt, city._pixel, city._audio);
  city.ruinFx.update(dt, city.fx, city._pixel, city);
  city.propClock += dt;
  stepPropsFn(city.streetProps, city.propInsts, city.propClock, dt, {
    arenaId: city.arenaId,
    fx: city.fx,
    debris: city.debris,
    audio: city._audio,
    hud: city._hud,
    roster: city._roster,
    minions: city._minions,
    camera: city._camera,
    city,
  });
}

const THROW_OBJ_KINDS = new Set([
  'seawall_gate', 'desalination_tower', 'cloning_vat', 'suspension_pylon',
  'power_substation', 'nursery_pen', 'ark_train_loader', 'proto_warframe_turret',
  'ark_umbilical_pylon', 'radar_mast', 'mock_block', 'test_bunker', 'broiler_gantry',
]);

/**
 * Pick the highest-value throw target near `(vx, vz)`: prioritizes objective/volatile buildings, and when `allowEnvZones`
 * is enabled (clinch drive steering), also guides into active hazards, Snap-Pods, C5 Flensing Pit, or C6 Kill-Track.
 * @param {any} city @param {number} vx @param {number} vz @param {number} [maxD=21.5] @param {boolean} [allowEnvZones=false]
 */
export function pickBestThrowLandmark(city, vx, vz, maxD = 21.5, allowEnvZones = false) {
  if (!city?.buildings) return null;
  let best = null;
  let bestScore = -1e9;
  for (const b of city.buildings) {
    if (b.destroyed) continue;
    const d = Math.hypot(b.x - vx, b.z - vz);
    if (d > maxD + Math.max(b.w, b.d) * 0.45) continue;
    const score = (b.volatileKind ? 32 : 0) + (THROW_OBJ_KINDS.has(b.kind) ? 45 : 0) + (b.tier || 1) * 14 - d;
    if (score > bestScore) { bestScore = score; best = b; }
  }
  if (allowEnvZones) {
    const sp = city.arenaEnv?.setpieces;
    for (const pod of sp?.snapPods || []) {
      if (pod.broken) continue;
      const d = Math.hypot(pod.x - vx, pod.z - vz);
      if (d <= maxD && 54 - d > bestScore) { bestScore = 54 - d; best = pod; }
    }
    for (const h of city.arenaEnv?.hazards?.pool || []) {
      if (h.ttl <= 0.8) continue;
      const d = Math.hypot(h.x - vx, h.z - vz);
      if (d <= maxD && 52 - d > bestScore) { bestScore = 52 - d; best = h; }
    }
    if (city.arenaId === 'downtown_bayfront' || city.arenaId === 'atoll_proving_ground' || city.arenaId === 'subterranean_hatchery') {
      const d = Math.hypot(vx, vz);
      if (d <= maxD && 50 - d > bestScore) { bestScore = 50 - d; best = { x: 0, z: 0 }; }
    } else if (city.arenaId === 'green_ark_blastgates' && (sp?.campSet?.valveCd || 0) <= 0) {
      const d = Math.hypot(vx, vz + 14.0);
      if (d <= maxD && 56 - d > bestScore) { bestScore = 56 - d; best = { x: 0, z: -14.0 }; }
    } else if (city.arenaId === 'lantern_market' && !sp?.wokCollapsed) {
      const d = Math.hypot(vx, vz);
      if (d <= maxD && 56 - d > bestScore) { bestScore = 56 - d; best = { x: 0, z: 0 }; }
    } else if (city.arenaId === 'dmz_strait_bridge') {
      const gx = (vx >= 0 ? 1 : -1) * 22.5;
      const d = Math.abs(gx - vx);
      if (d <= maxD && 54 - d > bestScore) { bestScore = 54 - d; best = { x: gx, z: vz }; }
    } else if (city.arenaId === 'capital_processing_citadel') {
      const d = Math.hypot(vx, vz);
      if (d <= maxD && 60 - d > bestScore) { bestScore = 60 - d; best = { x: 0, z: 0 }; }
    } else if (city.arenaId === 'wasteland_ark_railyard' && (sp?.campSet?.trainActive || sp?.campSet?.trainWarned)) {
      const d = Math.abs(vx);
      if (d <= maxD && 58 - d > bestScore) { bestScore = 58 - d; best = { x: 0, z: vz }; }
    } else if (city.arenaId === 'harbor_pier') {
      const slipZ = Math.abs(vz) > 14.8 ? vz : vz >= 0 ? 18.0 : -18.0;
      const dSlip = Math.hypot(25.0 - vx, slipZ - vz);
      if (dSlip <= maxD && 52 - dSlip > bestScore) { bestScore = 52 - dSlip; best = { x: 25.0, z: slipZ }; }
      const dNorth = vz < -8 ? Math.hypot(0, -28.0 - vz) : 999;
      if (dNorth <= maxD && Math.abs(vx) > 19.2 && 52 - dNorth > bestScore) { bestScore = 52 - dNorth; best = { x: vx, z: -28.0 }; }
    }
  }
  return best || city.findNearestIntactBuilding?.(vx, vz, maxD) || null;
}

export function computeThrowSpinTotal(startYaw, target, ax, az, spinDir) {
  if (!target) return Math.PI * spinDir;
  let diff = Math.atan2(target.x - ax, target.z - az) - startYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (spinDir >= 0) {
    const dPos = diff < 0 ? diff + Math.PI * 2 : diff;
    return dPos < Math.PI ? dPos + Math.PI * 2 : dPos;
  }
  const dNeg = diff > 0 ? diff - Math.PI * 2 : diff;
  return dNeg > -Math.PI ? dNeg - Math.PI * 2 : dNeg;
}

const BIOME_FOOTSTEP_FX = {
  coastal_agro_port: { dustHex: 0xdaf2ff, markHex: 0x9ce2ff, sparkHex: 0xeaf8ff },
  wasteland_ark_railyard: { dustHex: 0xdaf2ff, markHex: 0x9ce2ff, sparkHex: 0xeaf8ff },
  green_ark_blastgates: { dustHex: 0xdaf2ff, markHex: 0x9ce2ff, sparkHex: 0xeaf8ff },
  subterranean_hatchery: { dustHex: 0x92f2b4, markHex: 0x6ce89c, sparkHex: 0xc2ffd8 },
  eden_domes: { dustHex: 0x92f2b4, markHex: 0x6ce89c, sparkHex: 0xc2ffd8 },
  capital_processing_citadel: { dustHex: 0xffa65c, markHex: 0xff7b3b, sparkHex: 0xffd088 },
  lantern_market: { dustHex: 0xffe094, markHex: 0xf4b856, sparkHex: 0xfff2c0 },
  atoll_proving_ground: { dustHex: 0xf4dfb4, markHex: 0xe6c88a, sparkHex: 0xfff0cc },
};

/** @param {string} arenaId @returns {{ dustHex: number, markHex: number, sparkHex: number }} */
export function getBiomeFootstepFx(arenaId) {
  return /** @type {any} */ (BIOME_FOOTSTEP_FX)[arenaId] || { dustHex: 0xc8c0b2, markHex: 0xc8c0b2, sparkHex: 0xffe4b8 };
}

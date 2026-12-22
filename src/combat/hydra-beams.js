// @ts-check
/**
 * Three-Headed Taro Hydra (`boba_basilisk`) Triple-Mouth Plasma Beam System (`src/combat/hydra-beams.js`).
 *  - Fires three distinct, non-crossing counter-wound plasma beams simultaneously from all three Hydra heads
 *    (`rig.muzzleAnchor`, `rig.muzzleAnchorL`, `rig.muzzleAnchorR`) across:
 *      1. Free-aim `[E]` Breath Torrents (3-pronged trident sweep / 3-point rival surface focus + city tracing)
 *      2. Cataclysmic 2-Way Beam Clashes (all 3 Hydra mouths converging into the central clash pressure sphere)
 *      3. Clinch Grapple `[E]` Point-Blank Mouth-Blasts & `triple_straw_siphon` Power Move cutscenes
 *      4. Breath Windup (`tell` / `commit`) triple-mouth intake charge particles
 *  - Every individual beam ray obeys true 3D ray-vs-12-sphere surface collision (`clipBeamRayAgainstTitans`).
 *
 * @typedef {import('./fighter.js').TitanFighter} TitanFighter
 * @typedef {import('./clash.js').CombatResolver} CombatResolver
 */
import * as THREE from 'three';
import { angleDiff, clamp, lerp } from '../core/util.js';
import { TITAN_SCALE } from '../titans/defeat.js';
import { clipBeamRayAgainstTitans } from '../titans/volumes.js';
import { emitBeamBuildingHitFx } from '../world/destruction-fx.js';

const _muzC = new THREE.Vector3();
const _muzL = new THREE.Vector3();
const _muzR = new THREE.Vector3();
const _endC = new THREE.Vector3();
const _endL = new THREE.Vector3();
const _endR = new THREE.Vector3();
const _hitPt = new THREE.Vector3();
const _aimBase = new THREE.Vector3();
const _aimSub = new THREE.Vector3();
const _aimChin = new THREE.Vector3();

export const HYDRA_CENTER_WIDTH = 0.78;
export const HYDRA_SIDE_WIDTH = 0.65;
const HYDRA_TRIDENT_SPREAD = 0.068;

/**
 * Return true when `f` has three articulated Hydra head muzzle anchors (`boba_basilisk`).
 * @param {TitanFighter | null | undefined} f
 */
export function hasHydraTripleMuzzles(f) {
  return Boolean(f?.rig?.muzzleAnchor && f?.rig?.muzzleAnchorL && f?.rig?.muzzleAnchorR);
}

/**
 * Sample exact 3D world-space mouth positions for Center, Left (+localX), and Right (-localX) Hydra heads.
 * @param {TitanFighter} f
 * @param {THREE.Vector3} outC
 * @param {THREE.Vector3} outL
 * @param {THREE.Vector3} outR
 */
export function getHydraMuzzleWorlds(f, outC, outL, outR) {
  if (hasHydraTripleMuzzles(f)) {
    f.rig.root.updateMatrixWorld(false);
    f.rig.muzzleAnchor.getWorldPosition(outC);
    f.rig.muzzleAnchorL.getWorldPosition(outL);
    f.rig.muzzleAnchorR.getWorldPosition(outR);
  } else {
    const sx = Math.sin(f.yaw);
    const cz = Math.cos(f.yaw);
    outC.set(f.x + sx * 4.2, 15.5, f.z + cz * 4.2);
    outL.set(outC.x + cz * 2.6, 14.8, outC.z - sx * 2.6);
    outR.set(outC.x - cz * 2.6, 14.8, outC.z + sx * 2.6);
  }
}

/**
 * Spawn intake energy swirl particles rushing into all 3 charging Hydra jaws during `tell` / `commit`.
 * @param {import('../gfx/fx.js').FxManager | null | undefined} fx
 * @param {TitanFighter} caster
 */
export function emitHydraChargeParticles(fx, caster) {
  if (!fx) return;
  getHydraMuzzleWorlds(caster, _muzC, _muzL, _muzR);
  const muzzles = [_muzC, _muzL, _muzR];
  for (let i = 0; i < 3; i++) {
    if (Math.random() > 0.45) continue;
    const m = muzzles[i];
    const a = Math.random() * Math.PI * 2;
    const r = 2.4 + Math.random() * 1.9;
    const sx = m.x + Math.cos(a) * r;
    const sy = m.y + (Math.random() - 0.5) * 2.4;
    const sz = m.z + Math.sin(a) * r;
    fx._spawnSingleParticle?.(
      sx,
      sy,
      sz,
      (m.x - sx) * 6.8,
      (m.y - sy) * 6.8,
      (m.z - sz) * 6.8,
      0.17,
      0.46,
      0,
      0,
      -0.4,
      caster.spec.themeColor
    );
  }
}

/**
 * Sync 1 beam (normal Titan) or 3 converging Hydra mouth-beams into the active 2-way Beam-Clash sphere!
 * @param {import('../gfx/fx.js').FxManager | null | undefined} fx
 * @param {TitanFighter} caster
 * @param {THREE.Vector3} startCenter
 * @param {THREE.Vector3} clashPos
 * @param {number} pulseTime
 */
export function syncClashBeamsForFighter(fx, caster, startCenter, clashPos, pulseTime) {
  if (!fx) return;
  if (!hasHydraTripleMuzzles(caster)) {
    fx.setBeam(caster.slot, true, startCenter, clashPos, pulseTime, caster.spec.themeColor, caster.spec.accentColor, 1, 0);
    return;
  }
  getHydraMuzzleWorlds(caster, _muzC, _muzL, _muzR);
  startCenter.copy(_muzC);
  fx.setBeam(caster.slot, true, _muzC, clashPos, pulseTime, caster.spec.themeColor, caster.spec.accentColor, HYDRA_CENTER_WIDTH, 0);
  fx.setBeam(caster.slot, true, _muzL, clashPos, pulseTime, caster.spec.themeColor, caster.spec.accentColor, HYDRA_SIDE_WIDTH, 1);
  fx.setBeam(caster.slot, true, _muzR, clashPos, pulseTime, caster.spec.themeColor, caster.spec.accentColor, HYDRA_SIDE_WIDTH, 2);
}

/**
 * Anchor all 3 targeted Hydra mouth-beams (`triple_straw_siphon` & Clinch `[E]` `'breath'`) to the 3 open mouths
 * and clip each ray flush on `target` / `opponents`' 12-sphere 3D outer model surface without crossing!
 *
 * @param {import('../gfx/fx.js').FxManager} fx
 * @param {number} slot
 * @param {TitanFighter} caster
 * @param {TitanFighter} target
 * @param {TitanFighter[]} opponents
 * @param {number} pulseTime
 * @param {number} bOuter
 * @param {number} bCore
 * @param {{ aimAtMouth?: boolean, reachFrac?: number, splash?: boolean, pixel?: any }} opts
 */
export function syncHydraTargetedMouthBeams(fx, slot, caster, target, opponents, pulseTime, bOuter, bCore, opts) {
  getHydraMuzzleWorlds(caster, _muzC, _muzL, _muzR);

  if (target.rig?.anchors?.chest) {
    target.rig.root.updateMatrixWorld(false);
    target.rig.anchors.chest.getWorldPosition(_aimBase);
    const upperAnchor = target.rig.anchors.chin || target.rig.muzzleAnchor;
    if (opts.aimAtMouth && upperAnchor) {
      upperAnchor.getWorldPosition(_aimChin);
      _aimBase.lerp(_aimChin, 0.16);
    }
  } else {
    _aimBase.set(target.x, (target.y || 0) + (opts.aimAtMouth ? 10.8 : 10.0), target.z);
  }

  // Lateral axis aligned with Hydra's own Left (+localX) -> Right (-localX) head span so beams never cross!
  let latX = _muzL.x - _muzR.x;
  let latZ = _muzL.z - _muzR.z;
  const latLen = Math.hypot(latX, latZ) || 1;
  latX /= latLen;
  latZ /= latLen;

  const rf = clamp(opts.reachFrac ?? 1, 0.05, 1);
  const heads = /** @type {const} */ ([
    { muz: _muzC, end: _endC, lat: 0, liftY: 0, w: HYDRA_CENTER_WIDTH, sub: /** @type {0} */ (0) },
    { muz: _muzL, end: _endL, lat: 1.65 * TITAN_SCALE, liftY: 0.42, w: HYDRA_SIDE_WIDTH, sub: /** @type {1} */ (1) },
    { muz: _muzR, end: _endR, lat: -1.65 * TITAN_SCALE, liftY: 0.42, w: HYDRA_SIDE_WIDTH, sub: /** @type {2} */ (2) },
  ]);

  for (let i = 0; i < 3; i++) {
    const h = heads[i];
    _aimSub.set(_aimBase.x + latX * h.lat, _aimBase.y + h.liftY, _aimBase.z + latZ * h.lat);
    const rdx = _aimSub.x - h.muz.x;
    const rdy = _aimSub.y - h.muz.y;
    const rdz = _aimSub.z - h.muz.z;
    const rLen = Math.hypot(rdx, rdy, rdz) || 1;
    const ux = rdx / rLen;
    const uy = rdy / rLen;
    const uz = rdz / rLen;
    h.end.set(h.muz.x + ux * (rLen + 6.5), h.muz.y + uy * (rLen + 6.5), h.muz.z + uz * (rLen + 6.5));
    clipBeamRayAgainstTitans(h.muz, h.end, caster, opponents, h.end);
    if (rf < 0.999) {
      h.end.lerpVectors(h.muz, h.end, rf);
    }
    fx.setBeam(slot, true, h.muz, h.end, pulseTime, bOuter, bCore, h.w, h.sub);

    if (opts.splash && rf >= 0.96) {
      fx.burst(h.end.x, h.end.y, h.end.z, {
        count: 3,
        colors: [bCore, bOuter, 0xffffff],
        speed: 17,
        size: 0.52,
        life: 0.28,
        dirX: -ux * 0.85,
        dirZ: -uz * 0.85,
      });
    }
  }
  opts.pixel?.setBeamLights?.(_muzC, _endC, bOuter, 1.05);
}

/**
 * Trace & sync all 3 free-aim `[E]` Hydra breath beams (with city building destruction when `traceCity` is true,
 * and 3-ray 12-sphere Titan surface collision on every pass).
 *
 * @param {CombatResolver} resolver
 * @param {TitanFighter} caster
 * @param {TitanFighter[]} fighters
 * @param {number} dt
 * @param {number} bCore
 * @param {boolean} traceCity
 */
export function traceAndSyncHydraFreeBeams(resolver, caster, fighters, dt, bCore, traceCity) {
  const casterAny = /** @type {any} */ (caster);
  const mv = caster.currentMove;
  if (!mv) return { hitTarget: null, hittingBuilding: false, effHorizLen: 0, endCenter: _endC, startCenter: _muzC };

  getHydraMuzzleWorlds(caster, _muzC, _muzL, _muzR);

  // Check if an opponent Titan is inside the Hydra's forward trident breath corridor so outer heads converge onto its shoulders!
  /** @type {TitanFighter | null} */
  let alignedRival = null;
  let alignedDist = Infinity;
  const beamTargets = resolver.campaignMode && caster.slot > 0 ? fighters.filter((f) => f.slot === 0) : fighters;
  for (const t of beamTargets) {
    if (t === caster || !t.isAlive) continue;
    const tdx = t.x - _muzC.x;
    const tdz = t.z - _muzC.z;
    const td = Math.hypot(tdx, tdz);
    if (td > 1.5 && td <= mv.range + 6 && Math.abs(angleDiff(caster.yaw, Math.atan2(tdx, tdz))) < 0.48 && td < alignedDist) {
      alignedRival = t;
      alignedDist = td;
    }
  }

  // Lateral axis in world space (`+localX` = `(cos(yaw), -sin(yaw))`)
  const rightX = Math.cos(caster.yaw);
  const rightZ = -Math.sin(caster.yaw);

  if (!casterAny._hydraBeamLens) casterAny._hydraBeamLens = [mv.range, mv.range, mv.range];

  /** @type {TitanFighter | null} */
  let primaryHitTarget = null;
  let anyHittingBuilding = false;
  let centerHorizLen = mv.range;

  const rays = /** @type {const} */ ([
    { idx: 0, muz: _muzC, end: _endC, spread: 0, latOff: 0, w: HYDRA_CENTER_WIDTH, sub: /** @type {0} */ (0) },
    { idx: 1, muz: _muzL, end: _endL, spread: HYDRA_TRIDENT_SPREAD, latOff: 1.72 * TITAN_SCALE, w: HYDRA_SIDE_WIDTH, sub: /** @type {1} */ (1) },
    { idx: 2, muz: _muzR, end: _endR, spread: -HYDRA_TRIDENT_SPREAD, latOff: -1.72 * TITAN_SCALE, w: HYDRA_SIDE_WIDTH, sub: /** @type {2} */ (2) },
  ]);

  for (let i = 0; i < 3; i++) {
    const r = rays[i];
    let rayYaw = caster.yaw + r.spread;
    if (alignedRival) {
      const tx = alignedRival.x + rightX * r.latOff;
      const tz = alignedRival.z + rightZ * r.latOff;
      const desiredYaw = Math.atan2(tx - r.muz.x, tz - r.muz.z);
      if (Math.abs(angleDiff(caster.yaw, desiredYaw)) < 0.34) {
        rayYaw = desiredYaw;
      }
    }
    const dirX = Math.sin(rayYaw);
    const dirZ = Math.cos(rayYaw);
    let rayLen = traceCity ? mv.range : (casterAny._hydraBeamLens[i] ?? mv.range);
    let aimEndY = lerp(r.muz.y, 3.2, clamp(rayLen / mv.range, 0, 1));
    if (alignedRival && alignedDist <= rayLen + 6) {
      const wantY = (alignedRival.phase === 'toppled' ? 6.8 : 10.4) * TITAN_SCALE + (alignedRival.y || 0) + (i === 0 ? 0 : 0.38);
      aimEndY = clamp(r.muz.y + ((wantY - r.muz.y) / Math.max(1.5, alignedDist)) * rayLen, 2.4, 18.5 * TITAN_SCALE);
    }
    r.end.set(r.muz.x + dirX * rayLen, aimEndY, r.muz.z + dirZ * rayLen);
    let hit = clipBeamRayAgainstTitans(r.muz, r.end, caster, beamTargets, r.end);
    const titanClipLen = hit.hitTarget ? Math.hypot(r.end.x - r.muz.x, r.end.z - r.muz.z) : rayLen;

    if (traceCity && resolver.city) {
      const maxCityLen = Math.min(rayLen, titanClipLen);
      if (typeof resolver.city.traceBeamDamage === 'function') {
        const bRes = resolver.city.traceBeamDamage(r.muz.x, r.muz.z, dirX, dirZ, maxCityLen, 62 * dt, r.muz.y * 0.72, caster.slot);
        rayLen = bRes.hitLen;
        if (bRes.hitting) anyHittingBuilding = true;
        if (bRes.hitting && rayLen < titanClipLen - 0.4) {
          hit = { hitTarget: null, hitDist: rayLen, dirX, dirY: 0, dirZ };
          r.end.set(r.muz.x + dirX * rayLen, lerp(r.muz.y, aimEndY, clamp(rayLen / mv.range, 0, 1)), r.muz.z + dirZ * rayLen);
        }
        if ((bRes.hitting || bRes.collapsed) && !hit.hitTarget) {
          _hitPt.set(r.muz.x + dirX * rayLen, r.muz.y * 0.72, r.muz.z + dirZ * rayLen);
          emitBeamBuildingHitFx(resolver, _hitPt, bRes, dirX, dirZ, caster, i === 0 ? 0.55 : 0.32);
        }
      }
      casterAny._hydraBeamLens[i] = rayLen;
    }
    if (hit.hitTarget && (!primaryHitTarget || i === 0)) {
      primaryHitTarget = hit.hitTarget;
    }
    if (i === 0) {
      casterAny._lastBeamCityLen = rayLen;
      centerHorizLen = Math.hypot(r.end.x - r.muz.x, r.end.z - r.muz.z);
    }

    resolver.fx?.setBeam(caster.slot, true, r.muz, r.end, resolver.clockTime, caster.spec.themeColor, bCore, r.w, r.sub);
  }

  resolver.pixel?.setBeamLights?.(_muzC, _endC, caster.spec.themeColor, primaryHitTarget ? 1.3 : 1.08);
  return {
    hitTarget: primaryHitTarget,
    hittingBuilding: anyHittingBuilding,
    effHorizLen: centerHorizLen,
    endCenter: _endC,
    endLeft: _endL,
    endRight: _endR,
    startCenter: _muzC,
  };
}

/**
 * Check mid-flight mortar impact against standing city buildings.
 * @param {any} resolver @param {any} m
 */
export function checkMortarBuildingHit(resolver, m) {
  const blds = resolver.city?.buildings;
  if (!blds || m.y <= 0.4) return false;
  const getTopY = resolver.city.getCellStandingTopY;
  for (let k = 0; k < blds.length; k++) {
    const b = blds[k];
    if (b.destroyed || m.y >= b.h || Math.abs(m.x - b.x) > b.w * 0.5 + 1.1 || Math.abs(m.z - b.z) > b.d * 0.5 + 1.1) continue;
    const cells = b.cells || [];
    if (cells.length === 0) return true;
    for (let j = 0; j < cells.length; j++) {
      const c = cells[j];
      if (c.stage >= 3) continue;
      const topY = getTopY ? getTopY.call(resolver.city, b, c) : b.h;
      if (topY > 0.5 && m.y <= topY + 0.6 && Math.abs(m.x - c.x) <= c.hw + 1.1 && Math.abs(m.z - c.z) <= c.hd + 1.1) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Apply collateral building/prop destruction & ground scorch beneath an active Cataclysmic Beam Clash.
 * @param {any} resolver @param {THREE.Vector3} pt @param {TitanFighter} cA @param {TitanFighter} cB @param {number} pulseIdx
 */
export function pulseBeamClashEnvironment(resolver, pt, cA, cB, pulseIdx) {
  const bSlot = cA.slot === 0 || cB.slot === 0 ? 0 : cA.slot;
  resolver.city?.damageArea?.(pt.x, pt.z, 10.5, 2, 34, bSlot);
  resolver.city?.crushStreetPropsAt?.(pt.x, pt.z, 10.5, bSlot === 0 ? (cA.slot === 0 ? cA : cB) : cA);
  resolver.city?.debris?.scatterAt?.(pt.x, pt.z, 0, 0, 11.5, 0.9);
  if ((pulseIdx & 1) === 0) {
    resolver.fx?.spawnScar?.(pt.x, pt.z, 0, 6.5, 'scorch');
  }
}

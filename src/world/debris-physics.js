// @ts-check
/**
 * Debris Ground Slide, Bounce Clatter, Water Splashdown & Neighbor Domino Chain Solver (`src/world/debris-physics.js`).
 */
import { BUMP_WORD_GAP } from '../combat/callout-words.js';
import { clamp } from '../core/util.js';

let _clatterAt = 0;
let _splashAt = 0;
let _physClock = 0;

/** Advance shared debounce clock once per `CityDebrisManager.update` tick. @param {number} dt */
export function advanceDebrisPhysicsClock(dt) {
  _physClock += dt;
}

/**
 * Push a circular body `(x, z, r)` cleanly out of an axis-aligned `staticCollider`, including when centered inside.
 * @param {number} x @param {number} z @param {number} r @param {{ x: number, z: number, hw: number, hd: number }} sc
 * @returns {{ px: number, pz: number } | null}
 */
export function resolveStaticColliderPush(x, z, r, sc) {
  const cx = clamp(x, sc.x - sc.hw, sc.x + sc.hw);
  const cz = clamp(z, sc.z - sc.hd, sc.z + sc.hd);
  const dx = x - cx;
  const dz = z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 0.00001) {
    const dist = Math.sqrt(d2);
    const push = r - dist;
    return { px: (dx / dist) * push, pz: (dz / dist) * push };
  }
  const sx = x >= sc.x ? 1 : -1;
  const sz = z >= sc.z ? 1 : -1;
  const ox = sc.x + sx * sc.hw - x + sx * r;
  const oz = sc.z + sz * sc.hd - z + sz * r;
  return Math.abs(ox) <= Math.abs(oz) ? { px: ox, pz: 0 } : { px: 0, pz: oz };
}

/**
 * Step a single active slab or girder chunk with gravity, air drag, ground slide friction,
 * water sink/splashdown, material clatter audio, and rest-tilt settling.
 * @param {any} ch
 * @param {boolean} isGirder
 * @param {number} dt
 * @param {((x: number, z: number) => boolean) | null} isWaterAt
 * @param {any} fx
 * @param {any} audio
 * @returns {boolean} `true` if the chunk finished moving (settled on ground or sank in water).
 */
export function stepDebrisBounceAndSettle(ch, isGirder, dt, isWaterAt, fx, audio) {
  ch.vy -= (isGirder ? 28 : 26) * dt;
  const airDrag = ch.drag || 0.08;
  if (airDrag > 0) {
    const aMul = Math.max(0, 1 - airDrag * dt * 0.35);
    ch.vx *= aMul;
    ch.vz *= aMul;
  }

  ch.x += ch.vx * dt;
  ch.y += ch.vy * dt;
  ch.z += ch.vz * dt;
  ch.rx += ch.wx * dt;
  ch.ry += ch.wy * dt;
  ch.rz += ch.wz * dt;

  if (ch.y > ch.restY) return false;

  if (isWaterAt?.(ch.x, ch.z)) {
    fx?.burst?.(ch.x, 0.35, ch.z, {
      count: 4,
      colors: [0xa6eeff, 0xffffff],
      speed: 7.5,
      size: 0.36,
      life: 0.36,
    });
    if (_physClock - _splashAt >= 0.09) {
      _splashAt = _physClock;
      audio?.playWaterSplash?.(0.32, ch.x, ch.z);
    }
    ch.active = false;
    ch.settled = true;
    ch.y = -20;
    return true;
  }

  ch.y = ch.restY;
  const maxBounces = isGirder ? 2 : 2;
  if (ch.bounces < maxBounces && Math.abs(ch.vy) > 2.2) {
    const restitution = isGirder ? 0.34 : ch.mat === 'glass' ? 0.22 : 0.30;
    ch.vy = Math.abs(ch.vy) * restitution;
    const hFric = isGirder ? 0.56 : 0.52;
    ch.vx *= hFric;
    ch.vz *= hFric;
    ch.wx *= 0.45;
    ch.wy *= 0.5;
    ch.wz *= 0.45;
    ch.bounces++;

    if (fx && (ch.bounces === 1 || (ch.bounces === 2 && ch._kicked)) && Math.random() < 0.28) {
      const m = ch.mat || (isGirder ? 'steel' : 'concrete');
      const col = m === 'glass' ? 0xc8f4ff : m === 'bio' ? 0x62ff9a : m === 'electric' ? 0x7ef6ff : m === 'steel' ? 0xffd27a : 0xb8b0a4;
      fx.burst?.(ch.x, ch.restY + 0.2, ch.z, {
        count: m === 'glass' ? 3 : 2,
        colors: [col, 0xffffff],
        speed: m === 'steel' || m === 'electric' ? 8.5 : 5.0,
        size: 0.26,
        life: 0.24,
      });
    }
    if (audio && (ch.bounces === 1 || (ch.bounces === 2 && ch._kicked)) && _physClock - _clatterAt >= 0.048) {
      _clatterAt = _physClock;
      audio.playDebrisClatter?.(ch.mat || (isGirder ? 'steel' : 'concrete'), ch.x, ch.z);
    }
    return false;
  }

  ch.vy = 0;
  ch.bounces = Math.max(ch.bounces, maxBounces);
  const spd2 = ch.vx * ch.vx + ch.vz * ch.vz;
  if (spd2 > 0.64) {
    const sMul = Math.max(0, 1 - 7.8 * dt);
    ch.vx *= sMul;
    ch.vz *= sMul;
    ch.wx *= sMul;
    ch.wy *= sMul;
    ch.wz *= sMul;
    ch.rx *= 0.90;
    ch.rz *= 0.90;
    return false;
  }

  ch.vx = 0;
  ch.vz = 0;
  ch.wx = 0;
  ch.wy = 0;
  ch.wz = 0;
  ch.rx = clamp((((ch.rx % 6.2831853) + 6.2831853 + Math.PI) % 6.2831853) - Math.PI, -ch.restTilt, ch.restTilt);
  ch.rz = clamp((((ch.rz % 6.2831853) + 6.2831853 + Math.PI) % 6.2831853) - Math.PI, -ch.restTilt, ch.restTilt);
  ch.settled = true;
  return true;
}

/**
 * Queue staggered domino detonations only into real adjacent intact structures within 11.5u edge-to-edge gap.
 * Never queues phantom self-detonations on empty ruins.
 * @param {any} city @param {any} bld @param {number} rad @param {number} dmg @param {number} breakerSlot @param {number} colHex
 */
export function queueNeighborDominoChain(city, bld, rad, dmg, breakerSlot, colHex) {
  const rq = city?.ruinFx;
  if (!rq?.queueChainDetonation || !city?.buildings) {
    city?.damageArea?.(bld.x, bld.z, rad, 2, dmg, breakerSlot);
    return;
  }
  const bw = (bld.w || 8) * 0.5;
  const bd = (bld.d || 8) * 0.5;
  /** @type {Array<{ nb: any, gap: number }>} */
  const cands = [];
  for (let i = 0; i < city.buildings.length; i++) {
    const nb = city.buildings[i];
    if (!nb || nb === bld || nb.destroyed) continue;
    const nw = (nb.w || 8) * 0.5;
    const nd = (nb.d || 8) * 0.5;
    const gx = Math.max(0, Math.abs(nb.x - bld.x) - (bw + nw));
    const gz = Math.max(0, Math.abs(nb.z - bld.z) - (bd + nd));
    const gap = Math.hypot(gx, gz);
    if (gap <= 11.5) cands.push({ nb, gap });
  }
  cands.sort((a, b) => a.gap - b.gap);
  const count = Math.min(3, cands.length);
  for (let i = 0; i < count; i++) {
    const nb = cands[i].nb;
    rq.queueChainDetonation(bld.x, bld.z, nb.x, nb.z, Math.max(8.5, rad), dmg, breakerSlot, colHex, 0.2 + i * 0.14, i + 2);
  }
}

/**
 * Process queued domino chain blasts and gate popups/audio on actual damaged bays (`hitBays > 0`).
 * @param {Array<any>} chainQueue @param {number} dt @param {any} fx @param {any} pixel @param {any} city
 */
export function stepDominoChainQueue(chainQueue, dt, fx, pixel, city) {
  for (let q = chainQueue.length - 1; q >= 0; q--) {
    const ev = chainQueue[q];
    ev.t -= dt;
    if (ev.t > 0) continue;
    chainQueue.splice(q, 1);
    const nb = city?.findNearestIntactBuilding?.(ev.x, ev.z, 10);
    const nbKind = nb?.kind || 'concrete';
    const hitBays = city?.damageArea?.(ev.x, ev.z, ev.rad, 3, ev.dmg, ev.breakerSlot) || 0;
    if (hitBays <= 0) continue;
    for (let k = 1; k <= 3; k++) {
      const tk = k / 4;
      fx?.burst?.(ev.srcX + (ev.x - ev.srcX) * tk, 4.5, ev.srcZ + (ev.z - ev.srcZ) * tk, {
        count: 4,
        colors: [ev.hex, 0xffffff],
        speed: 12,
        size: 0.46,
        life: 0.32,
      });
    }
    fx?.ring?.(ev.x, ev.z, 1.4, ev.rad * 1.15, ev.hex, 0.45);
    fx?.dustPlume?.(ev.x, ev.z, 6, ev.rad * 0.9);
    pixel?.pulseWorldLight?.(ev.x, 4.5, ev.z, ev.hex, 1.25);
    city?._camera?.addDestructionPulse?.(ev.x, ev.z, 0.65, 0.55, 0.9, 0.008);
    city?._audio?.playMaterialDestruction?.(nbKind, 0.85, ev.x, ev.z);
    city?._audio?.playDemolitionChain?.(ev.chainStep || 2, ev.x, ev.z);
    if (ev.breakerSlot === 0) {
      city?._hud?.world?.spawnStructPopup?.(ev.x, 8.8, ev.z, 'KRA-KRASH!!', ev.hex, BUMP_WORD_GAP);
      city?._hud?.recordDemolitionEvent?.(1);
    }
  }
}

/** @param {string} aid @param {number} tier */
function propSmashTag(aid, tier) {
  if (tier === 0) return 'WHANG!!';
  if (aid === 'eden_domes' || aid === 'subterranean_hatchery') return 'BONK!!';
  if (aid === 'lantern_market') return 'CRUNCH!!';
  return 'BLAM!!';
}

/**
 * Splash & sink flying street props that hit moat/ocean water instead of bouncing on asphalt.
 * @param {any} p @param {any} ctx
 * @returns {boolean}
 */
export function handleFlyingPropWaterSplash(p, ctx) {
  if (!ctx?.city?.arenaEnv?.isWaterAt?.(p.x, p.z)) return false;
  ctx.fx?.burst?.(p.x, 0.45, p.z, { count: 7, colors: [0xa6eeff, 0xffffff], speed: 10.5, size: 0.44, life: 0.42 });
  ctx.audio?.playWaterSplash?.(0.36, p.x, p.z);
  p._y = -20;
  p._vy = 0;
  p._vx = 0;
  p._vz = 0;
  p._fly = false;
  p._landed = true;
  return true;
}

/**
 * Prop-vs-building ricochets, fighter/minion hits (with valid clockTime & normalized knockback),
 * accurate 3D prop-tier elemental effects, and street-bowling prop domino chains.
 * @param {any[]} streetProps @param {any} p @param {any} ctx @param {Function} launchFn
 */
export function stepFlyingPropImpactsAndDomino(streetProps, p, ctx, launchFn) {
  if (!ctx) return;
  const spd = Math.hypot(p._vx, p._vz);
  const aid = ctx.arenaId || 'downtown_bayfront';
  const isBeaconArena = aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard';
  const isFuel = isBeaconArena && p.tier === 3;
  const isBeacon = p.tier === 2 && (isBeaconArena || aid === 'atoll_proving_ground' || aid === 'dmz_strait_bridge');
  const isHydrant = aid === 'downtown_bayfront' && p.tier === 2;
  const isCryoProp = p.tier === 2 && (aid === 'harbor_pier' || aid === 'green_ark_blastgates' || aid === 'coastal_agro_port');
  const isBioProp = (p.tier === 1 || p.tier === 2) && (aid === 'eden_domes' || aid === 'subterranean_hatchery');

  if (!p._ricHit && ctx.city && p._y > 0.8 && spd >= 12) {
    const getTopY = ctx.city.getCellStandingTopY;
    const hitB = ctx.city.buildings?.find(
      (/** @type {any} */ b) =>
        !b.destroyed &&
        p._y < b.h &&
        Math.abs(p.x - b.x) <= b.w * 0.5 + 1.4 &&
        Math.abs(p.z - b.z) <= b.d * 0.5 + 1.4 &&
        (!b.cells?.length ||
          b.cells.some(
            (/** @type {any} */ c) =>
              c.stage < 3 &&
              (!getTopY || p._y <= getTopY.call(ctx.city, b, c) + 0.8) &&
              Math.abs(p.x - c.x) <= c.hw + 1.4 &&
              Math.abs(p.z - c.z) <= c.hd + 1.4
          ))
    );
    if (hitB) {
      p._ricHit = true;
      const vMag = spd || 1;
      const ndx = p._vx / vMag;
      const ndz = p._vz / vMag;
      p._vx *= -0.45;
      p._vz *= -0.45;
      const punterObj = p._punter && typeof p._punter === 'object' ? p._punter : null;
      const bonusDmg = isFuel || isCryoProp || isBeacon ? 18 : 0;
      const cols = isCryoProp
        ? [0x9eeeff, 0xffffff]
        : isHydrant
          ? [0x82eaff, 0xffffff]
          : isBeacon
            ? [0x7ef6ff, 0xffe488, 0xffffff]
            : isBioProp
              ? [0x62ff9a, 0xd8ff96, 0xffffff]
              : isFuel
                ? [0xff7228, 0xffe488, 0xffffff]
                : [0xffe066, 0xff9438, 0xffffff];
      ctx.fx?.burst?.(p.x, p._y + 0.5, p.z, { count: bonusDmg > 0 || isBioProp || isHydrant ? 13 : 9, colors: cols, speed: bonusDmg > 0 ? 18 : 15, size: 0.48, life: 0.44 });
      if (isCryoProp) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 3.2, 'frost_crater');
        ctx.pixel?.pulseWorldLight?.(p.x, 3.0, p.z, 0x8ef4ff, 1.6);
        ctx.audio?.playMaterialDestruction?.('cryo_warehouse', 0.82, p.x, p.z);
      } else if (isHydrant) {
        ctx.fx?.ring?.(p.x, p.z, 0.8, 5.5, 0x82eaff, 0.4);
        ctx.pixel?.pulseWorldLight?.(p.x, 3.0, p.z, 0x82eaff, 1.3);
        ctx.audio?.playWaterSplash?.(0.35, p.x, p.z);
      } else if (isBeacon) {
        ctx.pixel?.pulseWorldLight?.(p.x, 3.2, p.z, 0x7ef6ff, 1.7);
        ctx.audio?.playTeslaArc?.(0.75, p.x, p.z);
      } else if (isBioProp) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 3.0, 'acid_burn');
        ctx.pixel?.pulseWorldLight?.(p.x, 3.0, p.z, 0x62ff9a, 1.45);
      } else if (isFuel) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 3.2, 'scorch');
        ctx.pixel?.pulseWorldLight?.(p.x, 3.0, p.z, 0xff7828, 1.8);
      }
      ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
      ctx.recoilBuilding?.(hitB, ndx, ndz, bonusDmg > 0 ? 0.65 : 0.45);
      if (punterObj?.slot === 0) {
        ctx.camera?.addShake?.(bonusDmg > 0 ? 0.28 : 0.18);
        const popTxt = isBeacon ? 'BZZAP!!' : isCryoProp ? 'KRAK!!' : isHydrant ? 'FWOOSH!' : isBioProp ? 'SPLASH!!' : isFuel ? 'KA-BOOM!!' : propSmashTag(aid, p.tier);
        const popHex = isBeacon ? 0x7ef6ff : isCryoProp || isHydrant ? 0x8ef4ff : isBioProp ? 0x62ff9a : isFuel ? 0xff9238 : 0xffe066;
        ctx.hud?.world?.spawnStructPopup?.(p.x, p._y + 1.6, p.z, popTxt, popHex, BUMP_WORD_GAP);
      }
      ctx.city.damageBuilding?.(hitB, 48 + bonusDmg, ndx, ndz, p.x, p.z, punterObj?.slot ?? -1);
      return;
    }
  }
  const canRicActor = p.tier <= 2 || (isBeaconArena && p.tier === 3);
  if (!p._ricHit && canRicActor && spd >= 13.5 && p._y > 0.3 && p._y < 11.5) {
    const punterObj = p._punter && typeof p._punter === 'object' ? p._punter : null;
    const pSlot = typeof punterObj?.slot === 'number' ? punterObj.slot : -1;
    const target = (ctx.roster || []).find((/** @type {any} */ f) => f?.isAlive && f !== punterObj && f.slot !== pSlot && Math.hypot(f.x - p.x, f.z - p.z) <= f.spec.radius + 1.4);
    const minTarget = !target ? (ctx.minions || []).find((/** @type {any} */ m) => m?.isAlive && m.owner !== punterObj && Math.hypot(m.x - p.x, m.z - p.z) <= (m.spec?.radius || 1.8) + 1.5) : null;
    const vMag = spd || 1;
    const fx = p._vx / vMag;
    const fz = p._vz / vMag;
    if (target) {
      p._ricHit = true;
      p._vx *= -0.35;
      p._vz *= -0.35;
      p._vy = Math.max(p._vy, 4.5);
      target.receiveHit?.({
        damage: isBioProp || isFuel ? 32 : 18,
        armorDamage: 10,
        balanceDamage: 0,
        knockX: fx * 6.5,
        knockZ: fz * 6.5,
        attackerX: p.x,
        attackerZ: p.z,
        clockTime: ctx.clockTime || 0,
        minorChip: !isBioProp && !isFuel,
      });
      if (isCryoProp) {
        target.cryoSlowTimer = Math.max(target.cryoSlowTimer || 0, 1.2);
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 2.8, 'frost_crater');
      } else if (isBioProp) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 2.8, 'acid_burn');
      } else if (isFuel) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 2.8, 'scorch');
      } else if (isHydrant) {
        ctx.fx?.ring?.(p.x, p.z, 0.8, 5.2, 0x82eaff, 0.38);
        ctx.audio?.playWaterSplash?.(0.32, p.x, p.z);
      }
      if (punterObj?.isAlive) {
        punterObj.boil = Math.min(100, (punterObj.boil || 0) + 2);
        if (punterObj.slot === 0) {
          const hitLbl = isCryoProp ? 'KRAK!' : isHydrant ? 'FWOOSH!' : isBioProp ? 'SPLASH!' : isBeacon ? 'BZZAP!' : isFuel ? 'KA-BOOM!!' : propSmashTag(aid, p.tier);
          const hitHex = isCryoProp || isHydrant ? 0x8ef4ff : isBioProp ? 0x66ff9e : isBeacon ? 0x7ef6ff : isFuel ? 0xff9238 : 0xffe066;
          ctx.hud?.world?.spawnStructPopup?.(p.x, p._y + 1.5, p.z, hitLbl, hitHex, BUMP_WORD_GAP);
        }
      }
      ctx.fx?.burst?.(p.x, p._y + 0.5, p.z, {
        count: 7,
        colors: isCryoProp || isHydrant ? [0x8ef4ff, 0xffffff] : isBioProp ? [0x66ff9e, 0xd8ff96] : isBeacon ? [0x7ef6ff, 0xffffff] : [0xffe066, 0xff9438, 0xffffff],
        speed: 15,
        size: 0.45,
        life: 0.42,
      });
      if (isBeacon) ctx.audio?.playTeslaArc?.(0.7, p.x, p.z);
      ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
      return;
    }
    if (minTarget) {
      p._ricHit = true;
      p._vx *= -0.35;
      p._vz *= -0.35;
      p._vy = Math.max(p._vy, 4.5);
      minTarget.receiveHit?.({ damage: 55, knockX: fx * 8.5, knockZ: fz * 8.5, attackerTitan: punterObj });
      ctx.fx?.burst?.(p.x, p._y + 0.5, p.z, { count: 6, colors: [0xffe066, 0xffffff], speed: 13, size: 0.4, life: 0.36 });
      ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
      return;
    }
  }
  const chainDepth = p._chainDepth || 0;
  if (chainDepth < 3 && spd >= 13.5 && p._y < 2.2) {
    const chain = streetProps.find((sp) => !sp.crushed && sp !== p && Math.hypot(sp.x - p.x, sp.z - p.z) <= sp.r + 1.7);
    if (chain) {
      chain.crushed = true;
      chain._chainDepth = chainDepth + 1;
      p._chainDepth = 3;
      launchFn(chain, p.x, p.z, p._punter || null, p._vx * 0.78, p._vz * 0.78);
      chain._vx = p._vx * 0.78;
      chain._vz = p._vz * 0.78;
      const punterObj = p._punter && typeof p._punter === 'object' ? p._punter : null;
      if (punterObj?.slot === 0 && chain._chainDepth >= 2) {
        ctx.hud?.world?.spawnStructPopup?.(chain.x, 2.4, chain.z, `Strike x${chain._chainDepth}!`, 0xffe066, BUMP_WORD_GAP);
      }
      ctx.audio?.playStreetPropCrunch?.(aid, chain.tier, chain.x, chain.z);
      ctx.fx?.burst?.(chain.x, 1.0, chain.z, { count: 6, colors: [0xffe066, 0xffa83e], speed: 12, size: 0.42, life: 0.36 });
    }
  }
}

/**
 * Emit bespoke material shatter bursts, hazards & spikes for every demolished campaign/skirmish objective kind.
 * @param {any} g @param {any} bld @param {number} rad @param {any} breaker @param {boolean} alreadyVol @param {Function} conductElectricFn
 */
export function emitBespokeObjectiveBurst(g, bld, rad, breaker, alreadyVol, conductElectricFn) {
  if (bld.kind === 'ark_umbilical_pylon' && g.basilisk?.isAlive) {
    for (let k = 0; k <= 4; k++) {
      const tB = k / 4;
      g.fx?.burst?.(bld.x + (g.basilisk.x - bld.x) * tB, 6 + tB * 6, bld.z + (g.basilisk.z - bld.z) * tB, {
        count: 6, colors: [0xc874ff, 0x72f8ff, 0xffffff], speed: 16, size: 0.68, life: 0.48,
      });
    }
  } else if (bld.kind === 'cloning_vat') {
    g.fx?.burst?.(bld.x, 5.5, bld.z, { count: 14, colors: [0x66ff9e, 0xd8fff0], speed: 24, size: 0.76, life: 0.7 });
  } else if (bld.kind === 'desalination_tower' || bld.kind === 'seawall_gate' || bld.kind === 'cryo_warehouse') {
    g.fx?.burst?.(bld.x, 6.5, bld.z, { count: 15, colors: [0xa6f4ff, 0xffffff], speed: 21, size: 0.74, life: 0.65 });
    if (bld.kind === 'desalination_tower') {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + 0.4;
        g.fx?.spawnIceSpike?.(bld.x + Math.cos(a) * 6.5, bld.z + Math.sin(a) * 6.5, 4.5);
      }
    } else if (bld.kind === 'cryo_warehouse') {
      g.fx?.spawnIceSpike?.(bld.x - 3.8, bld.z + 2.8, 3.8);
      g.fx?.spawnIceSpike?.(bld.x + 3.8, bld.z - 2.8, 3.8);
      if (!alreadyVol && !bld.volatileKind) {
        g.hazards?.spawn?.('frost', bld.x, bld.z, Math.min(8.5, rad), 9.0, breaker?.slot ?? -1);
      }
    } else if (!alreadyVol) {
      conductElectricFn?.(g, bld.x, bld.z, rad + 6.0, 28, breaker, g.resolver?.clockTime || 0);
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
    conductElectricFn?.(g, bld.x, bld.z, rad + 6.0, 28, breaker, g.resolver?.clockTime || 0);
  } else if (bld.kind === 'mock_block' || bld.kind === 'test_bunker') {
    g.fx?.burst?.(bld.x, 5.5, bld.z, { count: 15, colors: bld.kind === 'test_bunker' ? [0xffa642, 0xc8c0b4, 0xffffff] : [0xff4a3a, 0xffd258, 0xd8d4cc], speed: 19, size: 0.7, life: 0.56 });
    g.fx?.dustPlume?.(bld.x, bld.z, 12, 14.0);
    if (bld.kind === 'test_bunker') g.audio?.playSlabSlam?.(2, bld.x, bld.z, bld.kind);
  } else if (bld.kind === 'container_stack') {
    g.fx?.burst?.(bld.x, 4.5, bld.z, { count: 14, colors: [0x6ef4ff, 0xf2b632, 0xffffff], speed: 18, size: 0.64, life: 0.52 });
    g.audio?.playDebrisClatter?.('steel', bld.x, bld.z);
  } else if (bld.kind === 'nursery_pen') {
    g.fx?.ring?.(bld.x, bld.z, 1.8, rad + 9, 0xffe266, 0.52);
    g.fx?.burst?.(bld.x, 4.5, bld.z, { count: 14, colors: [0xffe266, 0xd8dce8, 0xffffff], speed: 18, size: 0.64, life: 0.52 });
  }
}

/**
 * Emit 50% and 25% pre-collapse distress (sparks, list roll, groan) on secondary multi-HP setpieces.
 * @param {any} mgr @param {number} dt
 */
export function stepSecondarySetpieceDistress(mgr, dt) {
  if (!mgr?.fx) return;
  const aid = mgr.city?.arenaId;
  if (aid === 'downtown_bayfront' && mgr.obelisks?.length) {
    for (const ob of mgr.obelisks) {
      if (ob.broken || ob.hp <= 0 || ob.hp > 65) continue;
      const crit = ob.hp <= 34;
      if (Math.random() < dt * (crit ? 4.2 : 1.8)) {
        mgr.fx.burst?.(ob.x + (Math.random() - 0.5) * 2, 7.5, ob.z + (Math.random() - 0.5) * 2, { count: crit ? 4 : 2, colors: [0x6ef4ff, 0xffffff], speed: 10, size: 0.42, life: 0.34 });
      }
    }
  } else if (aid === 'harbor_pier') {
    for (const [mesh, hp, maxHp, x, z, hex, dir] of [
      [mgr.freighterMesh, mgr.freighterHp, 190, 32.0, -35.0, 0xffaa44, 1],
      [mgr.tankerMesh, mgr.tankerHp, 140, 31.0, 34.5, 0x7ef6ff, -1],
    ]) {
      if (!mesh || hp <= 0 || hp > maxHp * 0.5) continue;
      const frac = hp / maxHp;
      mesh.rotation.z += dir * (1 - frac) * 0.14;
      if (Math.random() < dt * (frac <= 0.25 ? 4.5 : 2.0)) {
        mgr.fx.burst?.(x + (Math.random() - 0.5) * 6, 4.2, z + (Math.random() - 0.5) * 4, { count: 3, colors: [hex, 0xffffff], speed: 8.5, size: 0.44, life: 0.4 });
      }
    }
  } else if (aid === 'eden_domes') {
    for (const pod of mgr.snapPods || []) {
      if (pod.broken || pod.hp <= 0 || pod.hp > 45) continue;
      if (pod.root) pod.root.rotation.z = Math.sin((mgr.clock || 0) * 16 + pod.x) * 0.05;
      if (Math.random() < dt * 2.4) mgr.fx.burst?.(pod.x, 3.2, pod.z, { count: 2, colors: [0xff82c4, 0x62ff9a], speed: 7, size: 0.36, life: 0.32 });
    }
    for (const sp of mgr.sporePods || []) {
      if (sp.broken || sp.hp <= 0 || sp.hp > 80) continue;
      if (sp.mesh) sp.mesh.rotation.z = Math.sin((mgr.clock || 0) * 15 + sp.z) * 0.045;
      if (Math.random() < dt * 2.2) mgr.fx.burst?.(sp.x, 3.0, sp.z, { count: 2, colors: [0xc874ff, 0x66ff9e], speed: 7, size: 0.34, life: 0.3 });
    }
  }
}

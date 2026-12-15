// @ts-check
/**
 * 7 Bespoke 3D Campaign Arena Setpieces & Interactive Environmental Mechanics (`src/world/campaign-setpieces.js`).
 * Keeps total draw calls minimal (1–4 meshes per campaign arena) while giving every Course a signature physical hook:
 *  - Course 1 (`atoll_proving_ground`): Central Telemetry Collar Relay `[F]` EMP Discharge + Bullseye Boil Calibration.
 *  - Course 2 (`coastal_agro_port`): Glowing Seawall Cryo Force-Gate (blocks center until 4 gates fall) + Desalination Cryo-Mortars.
 *  - Course 3 (`subterranean_hatchery`): Pressurized Bio-Sump Valve `[F]` Steam Blast + 15s Vat Overgrowth Surge.
 *  - Course 4 (`dmz_strait_bridge`): Snapping High-Voltage Suspension Cables (`[F]`/hit near pylons) + Strait Rail Splashdowns.
 *  - Course 5 (`capital_processing_citadel`): Sweeping Amber Broiler Gantry (stops when 4 Tesla pylons fall) + Freed Nursery Pens.
 *  - Course 6 (`wasteland_ark_railyard`): Live Barreling Armored Ark Shuttle Train (`[F]`/slam Derailment + Ration Crate Heal!).
 *  - Course 7 (`green_ark_blastgates`): Live 3D Geothermal Umbilical Tether Beams to Taro Hydra + Proto-Frame Turret Lasers + Nursery Bulkhead Beacon!
 */
import * as THREE from 'three';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { isFighterEvading } from '../combat/tactics.js';
import { conductElectricHazard } from './destruction-fx.js';
import { emitSetpieceBreakFx } from './ruin-fx.js';
import {
  emitEnvImpactFx,
  isCampBldDown,
  onC2SeawallBreach,
  rewardHazardEvade,
} from './campaign-setpieces-geo.js';
import {
  C4_FLARE_POSITIONS,
  stepC4Bridge,
  stepC5Citadel,
  stepC6Railyard,
  stepC7GreenArk,
  triggerArkSwitch,
  triggerArkTrainDerail,
  triggerBridgeCableSnap,
  triggerBridgeFlare,
  triggerC5BroilerSurge,
  triggerC7SurgeValve,
} from './campaign-setpieces-b.js';
export { buildCampaignSetpieces, resetCampaignSetpieces } from './campaign-setpieces-geo.js';
export { collectCampaignSetpiecePrompts } from './campaign-setpieces-b.js';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _upY = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

/**
 * @param {any} mgr
 * @param {number} dt
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {import('../combat/minions.js').MinionFighter[]} minions
 * @param {number} clockTime
 */
export function stepCampaignSetpieces(mgr, dt, roster, minions, clockTime) {
  const st = mgr.campSet;
  if (!st) return;
  mgr._lastRoster = roster;
  mgr._lastMinions = minions;
  const aid = st.arenaId;
  if (st.cd > 0) st.cd = Math.max(0, st.cd - dt);
  if ((st.switchCd || 0) > 0) st.switchCd = Math.max(0, st.switchCd - dt);
  if ((st.valveCd || 0) > 0) st.valveCd = Math.max(0, st.valveCd - dt);
  if ((st.rationHealFlash || 0) > 0) st.rationHealFlash = Math.max(0, st.rationHealFlash - dt);
  st.pulseTimer += dt;
  const player = roster[0];

  if (aid === 'atoll_proving_ground') {
    stepC1TelemetryCruiser(mgr, st, dt, roster, player, clockTime);
    if (st.heroMesh) {
      st.heroMesh.rotation.y += dt * (st.cd > 0 ? 0.25 : 1.8);
      if (st.cd <= 0 && player?.isAlive && Math.hypot(player.x, player.z) < 34 && Math.floor(mgr.clock * 1.4) !== Math.floor((mgr.clock - dt) * 1.4)) {
        mgr.fx.ring(0, 0, 2.2, 9.5, 0x56f0ff, 0.55);
      }
    }
    for (const f of roster) {
      if (f?.isAlive && Math.hypot(f.x, f.z) <= 14.5) {
        f.boil = clamp((f.boil || 0) + 3.5 * TUNE.boilMul * dt, 0, 100);
        if (Math.floor(mgr.clock * 0.9) !== Math.floor((mgr.clock - dt) * 0.9)) mgr.fx.ring(f.x, f.z, 1.4, 5.2, 0x56f0ff, 0.35);
      }
    }
    if (st.cd <= 0) {
      for (const f of roster) {
        if (f?.isAlive) mgr._pushOutOfCylinder?.(f, 0, 0, 3.0);
        if (f?.isAlive && f.phase === 'active' && Math.hypot(f.x, f.z) < 7.8) {
          triggerAtollRelayEmp(mgr, f, roster, minions, clockTime);
          break;
        }
      }
    } else {
      for (const f of roster) if (f?.isAlive) mgr._pushOutOfCylinder?.(f, 0, 0, 3.0);
    }
    // Course 1 Active Pylon Pressure: intact Collar Calibration Pylons fire telegraphed shock rings every 3.8s (suppressed while EMP on CD!)
    if (st.pylonWarnTimer > 0) {
      st.pylonWarnTimer -= dt;
      if (st.pylonWarnTimer <= 0) {
        if (!st.pylonTarget || isCampBldDown(st.pylonTarget)) {
          mgr.fx.burst(st.pylonTx, 4.5, st.pylonTz, { count: 8, colors: [0x6ef4ff, 0x9aa4b4], speed: 12, size: 0.45, life: 0.36 });
          st.pylonTarget = null;
        } else {
          mgr.fx.ring(st.pylonTx, st.pylonTz, 2.0, 15.5, 0xffd258, 0.44);
          mgr.fx.burst(st.pylonTx, 5.5, st.pylonTz, { count: 14, colors: [0x6ef4ff, 0xffd258, 0xffffff], speed: 18, size: 0.62, life: 0.46 });
          mgr.audio?.playTeslaArc?.(0.55, st.pylonTx, st.pylonTz);
          for (const f of roster) {
            if (!f?.isAlive || (f.y || 0) >= 2.2) continue;
            const dx = f.x - st.pylonTx;
            const dz = f.z - st.pylonTz;
            const dist = Math.hypot(dx, dz) || 1;
            if (dist < 14.5) {
              for (let s = 1; s <= 3; s++) {
                mgr.fx.burst(st.pylonTx + dx * (s * 0.25), 7.5 - s * 1.0, st.pylonTz + dz * (s * 0.25), {
                  count: 4, colors: [0x6ef4ff, 0xffd258, 0xffffff], speed: 10, size: 0.45, life: 0.34,
                });
              }
              if (isFighterEvading(f)) {
                rewardHazardEvade(mgr, f, 'Collar Pylon Pulse', clockTime);
              } else {
                f.receiveHit({ damage: 22, armorDamage: 10, balanceDamage: 14, knockX: (dx / dist) * 10, knockZ: (dz / dist) * 10, attackerX: st.pylonTx, attackerZ: st.pylonTz, clockTime });
              }
            }
          }
          st.pylonTarget = null;
        }
      }
    } else if (st.cd <= 0 && st.pulseTimer >= 3.8) {
      const alive = roster.filter((f) => f?.isAlive);
      const tgt = mgr.city?.campaignMode === false ? alive[Math.floor(mgr.clock) % Math.max(1, alive.length)] : player;
      const pylons = tgt ? mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b)) : [];
      if (tgt?.isAlive && pylons.length > 0) {
        st.pulseTimer = 0;
        let near = pylons[0];
        let bestD = 999;
        for (const py of pylons) {
          const d = Math.hypot(py.x - tgt.x, py.z - tgt.z);
          if (d < bestD) { bestD = d; near = py; }
        }
        st.pylonWarnTimer = 1.05;
        st.pylonTarget = near;
        st.pylonTx = near.x;
        st.pylonTz = near.z;
        mgr.fx.ring(near.x, near.z, 2.0, 14.5, 0x56f0ff, 1.05);
        mgr.pixel?.pulseWorldLight?.(near.x, 7.5, near.z, 0x56f0ff, 1.1);
        mgr.audio?.playTeslaArc?.(0.4, near.x, near.z);
      }
    }
  } else if (aid === 'coastal_agro_port') {
    // Open the glowing Cryo Seawall Barrier once 4 Seawall Gates / Cryo-Silos fall!
    if (!st.seawallOpen) {
      let breached = 0;
      for (const b of mgr.city.buildings) {
        if (b.kind !== 'seawall_gate' && b.kind !== 'cryo_warehouse' && b.kind !== 'container_stack') continue;
        if (b.destroyed || (b.cells && b.cells.filter((/** @type {any} */ c) => c.stage >= 2).length >= Math.ceil(b.cells.length * 0.55))) {
          breached++;
        }
      }
      if (breached >= 4) {
        st.seawallOpen = true;
        st._seawallFallT = 0.42;
        const idx = mgr.city.staticColliders.indexOf(st.seawallCollider);
        if (idx >= 0) mgr.city.staticColliders.splice(idx, 1);
        mgr.fx.ring(0, 14.5, 2.0, 19.0, 0x6ef4ff, 0.58);
        mgr.fx.burst(0, 4.5, 14.5, { count: 24, colors: [0x7ef6ff, 0xffffff, 0xffd258], speed: 22, size: 0.72, life: 0.55 });
        mgr.city?.debris?.spawnArchitecturalDebris?.('seawall_gate', 0, 5.0, 14.5, 34.0, 2.0, 0, 1, 10, 4);
        mgr.pixel?.pulseWorldLight?.(0, 5.5, 14.5, 0x6ef4ff, 1.45);
        mgr.camera?.addDestructionPulse?.(0, 14.5, 1.1, 1.0, 1.6, 0.012);
        mgr.audio?.playCollapse?.(0.92, 0, 14.5);
        onC2SeawallBreach(mgr, st, clockTime);
      }
    }
    if ((st._seawallFallT || 0) > 0 && st.heroMesh) {
      st._seawallFallT = Math.max(0, st._seawallFallT - dt);
      const t = 1 - st._seawallFallT / 0.42;
      st.heroMesh.position.y = -t * 7.5;
      st.heroMesh.scale.y = Math.max(0.12, 1 - t * 0.85);
      st.heroMesh.rotation.x = t * 0.35;
      if (st._seawallFallT <= 0) {
        st.heroMesh.visible = false;
        st.heroMesh.position.y = 0;
        st.heroMesh.scale.y = 1;
        st.heroMesh.rotation.x = 0;
      }
    }
    for (const vm of st.valveMeshes || []) vm.scale.y = st.cd > 0 ? 0.55 : 1.0;
    // Intact Desalination Towers launch visible Cryo-Mortar shells across BOTH Zone A & Zone C!
    const mortarCd = st.seawallOpen ? 4.4 : 5.2;
    const isSk = mgr.city?.campaignMode === false;
    const alive = isSk ? roster.filter((f) => f?.isAlive) : player?.isAlive ? [player] : [];
    const mortarTgt = alive[Math.floor(mgr.clock * 0.7) % Math.max(1, alive.length)];
    if (st.pulseTimer >= mortarCd && mortarTgt?.isAlive) {
      const towers = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'desalination_tower' && !isCampBldDown(b));
      if (towers.length > 0) {
        st.pulseTimer = 0;
        const tw = towers[Math.floor(mgr.clock) % towers.length];
        const orb = st.orbs.find((/** @type {any} */ o) => !o.active);
        if (orb) {
          orb.active = true;
          orb.x = tw.x;
          orb.y = 21.0;
          orb.z = tw.z;
          const flightT = st.seawallOpen ? 1.35 : 1.55;
          orb.vx = (mortarTgt.x - tw.x) / flightT;
          orb.vz = (mortarTgt.z - tw.z) / flightT;
          orb.vy = (0.5 * 28 * flightT * flightT - 21.0) / flightT;
          orb.mesh.visible = true;
          mgr.fx.ring(mortarTgt.x, mortarTgt.z, 1.2, 6.4, 0x8ef8ff, flightT);
        }
      }
    }
    for (const orb of st.orbs) {
      if (!orb.active) continue;
      orb.vy -= 28 * dt;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      orb.z += orb.vz * dt;
      orb.mesh.position.set(orb.x, Math.max(0.5, orb.y), orb.z);
      if (orb.y <= 0.6) {
        orb.active = false;
        orb.mesh.visible = false;
        const mOwner = -1;
        mgr.city?.damageArea?.(orb.x, orb.z, 5.8, 2, 56, mOwner);
        mgr.audio?.playSlabSlam?.(1, orb.x, orb.z, 'cryo');
        mgr.hazards.spawn('frost', orb.x, orb.z, 5.8, 8.0, mOwner);
        mgr.fx.spawnScar?.(orb.x, orb.z, 0, 5.2, 'frost_crater');
        mgr.fx.ring(orb.x, orb.z, 1.2, 8.2, 0x7ef6ff, 0.45);
        mgr.fx.burst(orb.x, 2.2, orb.z, { count: 12, colors: [0x8ef8ff, 0xffffff], speed: 16, size: 0.55, life: 0.45 });
        for (const f of roster) {
          if (f?.isAlive && Math.hypot(f.x - orb.x, f.z - orb.z) < 6.6) {
            if (isFighterEvading(f)) {
              rewardHazardEvade(mgr, f, 'Cryo-Mortar', clockTime);
              continue;
            }
            const friendlyFire = mgr.city?.campaignMode !== false && f !== player;
            const dVal = mgr.city?.campaignMode === false ? 56 : friendlyFire ? 76 : 32;
            f.receiveHit({ damage: dVal, armorDamage: friendlyFire ? 42 : 20, balanceDamage: friendlyFire ? 34 : 16, knockX: 0, knockZ: 6, attackerX: orb.x, attackerZ: orb.z, clockTime });
            if (friendlyFire) mgr.onCallout?.('FRIENDLY FIRE MORTAR!', 'Desalination Cryo-Shell Staggered the Port Enforcer!', '#8ef8ff');
          }
        }
        for (const m of minions) {
          if (m.isAlive && (isSk || m.owner !== player) && Math.hypot(m.x - orb.x, m.z - orb.z) < 6.8) {
            m.receiveHit({ damage: 62, knockX: 0, knockZ: 5, attackerTitan: isSk ? null : player });
          }
        }
      }
    }
    if (st.seawallOpen && st.cd <= 0) {
      let triggered = false;
      for (const f of roster) {
        if (!f?.isAlive || f.phase !== 'active') continue;
        for (const vx of [-16.5, 16.5]) {
          if (Math.hypot(f.x - vx, f.z - 3.5) < 9.2) {
            triggerCryoManifoldVent(mgr, vx, f, roster, minions, clockTime);
            triggered = true;
            break;
          }
        }
        if (triggered) break;
      }
    }
  } else if (aid === 'subterranean_hatchery') {
    if (st.heroMesh) {
      st.heroMesh.rotation.y += dt * (st.cd > 0 ? 0.25 : 1.8);
      st.heroMesh.scale.setScalar(st.cd > 0 ? 0.78 : 1.0);
    }
    if (st.cd <= 0) {
      for (const f of roster) {
        if (f?.isAlive) mgr._pushOutOfCylinder?.(f, 0, 0, 3.6);
        if (f?.isAlive && f.phase === 'active' && Math.hypot(f.x, f.z) < 9.5) {
          triggerHatcherySumpVent(mgr, f, roster, minions, clockTime);
          break;
        }
      }
    } else {
      for (const f of roster) if (f?.isAlive) mgr._pushOutOfCylinder?.(f, 0, 0, 3.6);
    }
    for (const mb of mgr.city.buildings) {
      if (mb.kind === 'hatchery_manifold' && !st.brokenManifolds.has(mb) && isCampBldDown(mb)) {
        st.brokenManifolds.add(mb);
        const mSlot = typeof mb._lastBreakerSlot === 'number' && mb._lastBreakerSlot >= 0 ? mb._lastBreakerSlot : -1;
        mgr.hazards.spawn('frost', mb.x, mb.z, 5.2, 8.0, mSlot);
        emitSetpieceBreakFx(mgr, mb.x, mb.z, 5.5, 'hatchery_manifold', 0x62ffda, 'COOLANT-BLOW!!', { shake: 0.85, rumble: 0.7, breakerSlot: mSlot });
        mgr.audio?.playMaterialDestruction?.('cryo_warehouse', 0.92, mb.x, mb.z);
        st.pulseTimer = Math.max(-4, st.pulseTimer - 2.5);
        const nearVat = mgr.city.buildings.filter((/** @type {any} */ v) => v.kind === 'cloning_vat' && !isCampBldDown(v))
          .sort((/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - mb.x, a.z - mb.z) - Math.hypot(b.x - mb.x, b.z - mb.z))[0];
        if (nearVat) {
          mgr.city.damageArea?.(nearVat.x, nearVat.z, 9.0, 2, 105, mSlot);
          mgr.fx.ring(nearVat.x, nearVat.z, 1.5, 11.0, 0x6effa4, 0.48);
        }
        mgr.onCallout?.('MANIFOLD RUPTURED!', 'Coolant Chill Drops Vat Pressure (+2.5s) & Fractures Nearest Vat!', '#7effea');
      }
    }
    const intactVats = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'cloning_vat' && !isCampBldDown(b));
    if (!st.overpressurePhase && intactVats.length <= 4) {
      st.overpressurePhase = true;
      mgr.fx.ring(0, 0, 2.5, 26.0, 0x56f598, 0.65);
      mgr.fx.burst(0, 5.5, 0, { count: 24, colors: [0x6effa4, 0xffffff, 0x56f598], speed: 24, size: 0.75, life: 0.58 });
      mgr.pixel?.pulseWorldLight?.(0, 8.0, 0, 0x56f598, 1.5);
      mgr.onCallout?.('CAVERN OVERPRESSURIZED!', 'Half the incubation vats ruptured — emerald steam vents are live!', '#6effa4');
    }
    if ((st.vatWarnT || 0) > 0) {
      st.vatWarnT -= dt;
      if (st.vatWarnT <= 0 && intactVats.length > 0) {
        const v0 = intactVats[Math.floor(mgr.clock) % intactVats.length];
        mgr.hazards.spawn('mint_acid', v0.x * 0.72, v0.z * 0.72, 5.2, 7.5, -1);
        for (const v of intactVats.slice(0, 3)) {
          mgr.fx.ring(v.x, v.z, 1.2, 9.2, 0x56f598, 0.52);
          if (st.overpressurePhase) {
            for (const f of roster) {
              const dV = Math.hypot(f.x - v.x, f.z - v.z);
              if (!f?.isAlive || dV > 10.2) continue;
              if (isFighterEvading(f)) rewardHazardEvade(mgr, f, 'Vat Steam Burst', clockTime);
              else {
                const kx = dV > 0.1 ? ((f.x - v.x) / dV) * 10 : 8;
                const kz = dV > 0.1 ? ((f.z - v.z) / dV) * 10 : 0;
                f.receiveHit({ damage: 18, armorDamage: 10, balanceDamage: 12, knockX: kx, knockZ: kz, attackerX: v.x, attackerZ: v.z, clockTime });
              }
            }
          }
        }
        mgr.pixel?.pulseWorldLight?.(0, 5.5, 0, 0x56f598, 1.15);
        mgr.onCallout?.('CLONING VAT SURGE!', `${intactVats.length} intact vats venting bio-spores — Smash them or Vent Sump [F]!`, '#6effa4');
      }
    } else if (st.pulseTimer >= (st.overpressurePhase ? 10.5 : 15.0)) {
      st.pulseTimer = 0;
      if (intactVats.length > 0) {
        st.vatWarnT = 0.85;
        for (const v of intactVats.slice(0, 3)) mgr.fx.ring(v.x, v.z, 1.4, 10.2, 0x9cffba, 0.85);
      }
    }
  } else if (aid === 'dmz_strait_bridge') {
    stepC4Bridge(mgr, st, dt, roster, player, clockTime);
  } else if (aid === 'capital_processing_citadel') {
    stepC5Citadel(mgr, st, dt, roster, minions, player, clockTime);
  } else if (aid === 'wasteland_ark_railyard') {
    stepC6Railyard(mgr, st, dt, roster, minions, player, clockTime);
  } else if (aid === 'green_ark_blastgates') {
    stepC7GreenArk(mgr, st, dt, roster, minions, player, clockTime, _vA, _vB, _vMid, _upY, _quat);
  }
  if (mgr.city?.campaignMode === false) {
    st._skBreaks ||= new Set();
    for (const b of mgr.city.buildings || []) {
      if ((b.kind === 'mock_block' || b.kind === 'radar_mast' || b.kind === 'suspension_pylon') && isCampBldDown(b) && !st._skBreaks.has(b)) {
        st._skBreaks.add(b);
        const bs = typeof /** @type {any} */ (b)._lastBreakerSlot === 'number' ? /** @type {any} */ (b)._lastBreakerSlot : -1;
        emitSetpieceBreakFx(mgr, b.x, b.z, 7.0, b.kind, b.kind === 'radar_mast' ? 0x72f8ff : 0xffb848, b.kind === 'radar_mast' ? 'KA-ZAP!!' : 'BREACHED!', { shake: 1.0, rumble: 0.9, breakerSlot: bs });
        mgr.audio?.playMaterialDestruction?.(b.kind, 0.95, b.x, b.z);
      }
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
export function tryCampaignSetpieceInteract(mgr, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  if (!st) return false;
  const aid = st.arenaId;
  if (aid === 'atoll_proving_ground' && st.cd <= 0 && Math.hypot(actor.x, actor.z) < 13.5) {
    triggerAtollRelayEmp(mgr, actor, roster, minions, clockTime);
    return true;
  }
  if (aid === 'coastal_agro_port' && st.seawallOpen && st.cd <= 0) {
    for (const vx of [-16.5, 16.5]) {
      if (Math.hypot(actor.x - vx, actor.z - 3.5) < 13.0) {
        triggerCryoManifoldVent(mgr, vx, actor, roster, minions, clockTime);
        return true;
      }
    }
  }
  if (aid === 'subterranean_hatchery' && st.cd <= 0 && Math.hypot(actor.x, actor.z) < 14.0) {
    triggerHatcherySumpVent(mgr, actor, roster, minions, clockTime);
    return true;
  }
  if (aid === 'capital_processing_citadel' && st.cd <= 0 && st.broilerSurgeTimer <= 0 && Math.hypot(actor.x, actor.z) < 16.0) {
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    if (!pylonsLeft || mgr.city?.campaignMode === false) {
      triggerC5BroilerSurge(mgr, actor);
      return true;
    }
  }
  if (aid === 'dmz_strait_bridge') {
    let bestC = null;
    let bestCD = Infinity;
    for (const c of st.cables) {
      if (!c.snapped && Math.abs(actor.x - c.x) < 12.0 && Math.abs(actor.z) < 30.0) {
        const d = Math.abs(actor.x - c.x);
        if (d < bestCD) { bestCD = d; bestC = c; }
      }
    }
    if (bestC) {
      triggerBridgeCableSnap(mgr, bestC, actor, roster, clockTime);
      return true;
    }
    if ((st.flareCd || 0) <= 0 && C4_FLARE_POSITIONS.some(([fx, fz]) => Math.hypot(actor.x - fx, actor.z - fz) < 12.5)) {
      triggerBridgeFlare(mgr, actor, roster);
      return true;
    }
  }
  if (aid === 'wasteland_ark_railyard') {
    if (st.trainActive && st.trainZ > -58 && Math.abs(actor.x) < 14.5 && actor.z >= st.trainZ - 12.0 && actor.z <= st.trainZ + 32.0) {
      triggerArkTrainDerail(mgr, actor, roster, clockTime);
      return true;
    }
    if (!st.trainActive && !st.trainWarned && (st.switchCd || 0) <= 0 && Math.abs(actor.z) < 12.0 && Math.abs(Math.abs(actor.x) - 12.5) < 12.0) {
      triggerArkSwitch(mgr, actor.x);
      return true;
    }
  }
  if (aid === 'green_ark_blastgates' && (st.valveCd || 0) <= 0 && Math.hypot(actor.x, actor.z + 14.0) < 13.0) {
    triggerC7SurgeValve(mgr, st, actor, roster, clockTime);
    return true;
  }
  return false;
}

/** @param {any} mgr @param {number} x @param {number} z @param {number} radius @param {number} dmg @param {any} [actorArg=null] */
export function damageCampaignSetpieceAt(mgr, x, z, radius, dmg, actorArg = null) {
  const st = mgr.campSet;
  if (!st) return 0;
  const aid = st.arenaId;
  let targetHit = false;
  let cooling = false;
  let matKind = 'concrete';
  if (aid === 'atoll_proving_ground' && Math.hypot(x, z) <= radius + 4.5) {
    targetHit = true;
    cooling = st.cd > 0;
    matKind = 'power_substation';
  } else if (aid === 'coastal_agro_port' && st.seawallOpen) {
    for (const vx of [-16.5, 16.5]) {
      if (Math.hypot(x - vx, z - 3.5) <= radius + 4.5) {
        targetHit = true;
        cooling = st.cd > 0;
        matKind = 'cryo_warehouse';
        break;
      }
    }
  } else if (aid === 'subterranean_hatchery' && Math.hypot(x, z) <= radius + 5.0) {
    targetHit = true;
    cooling = st.cd > 0;
    matKind = 'cloning_vat';
  } else if (aid === 'dmz_strait_bridge') {
    for (const c of st.cables) {
      if (!c.snapped && Math.abs(x - c.x) <= radius + 5.5 && Math.abs(z) <= 32.0) {
        targetHit = true;
        matKind = 'suspension_pylon';
        break;
      }
    }
    if (!targetHit && C4_FLARE_POSITIONS.some(([fx, fz]) => Math.hypot(x - fx, z - fz) <= radius + 4.5)) {
      targetHit = true;
      cooling = st.flareCd > 0;
      matKind = 'suspension_pylon';
    }
  } else if (aid === 'wasteland_ark_railyard') {
    if (!st.trainActive && (Math.hypot(x + 12.5, z) <= radius + 4.5 || Math.hypot(x - 12.5, z) <= radius + 4.5)) {
      targetHit = true;
      cooling = (st.switchCd || 0) > 0;
      matKind = 'ark_train_loader';
    } else if (st.trainActive && Math.abs(x) <= radius + 6.5 && z >= st.trainZ - radius - 8 && z <= st.trainZ + radius + 28) {
      targetHit = true;
      matKind = 'ark_train_loader';
    }
  } else if (aid === 'capital_processing_citadel' && Math.hypot(x, z) <= radius + 6.0) {
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    if (!pylonsLeft) {
      targetHit = true;
      cooling = st.cd > 0 || st.broilerSurgeTimer > 0;
      matKind = 'broiler_gantry';
    }
  } else if (aid === 'green_ark_blastgates' && Math.hypot(x, z + 14.0) <= radius + 5.0) {
    targetHit = true;
    cooling = (st.valveCd || 0) > 0;
    matKind = 'ark_umbilical_pylon';
  }
  if (!targetHit) return { hits: 0, broke: 0, matKind };
  if (cooling) {
    mgr.fx?.burst?.(x, 4.2, z, { count: 4, colors: [0x92f6ff, 0xffe490], speed: 8, size: 0.36, life: 0.25 });
    return { hits: 0, broke: 0, matKind };
  }
  if (dmg < 24) {
    st.beamAcc = (st.beamAcc || 0) + dmg;
    if (st.beamAcc < 24) return { hits: 0, broke: 0, matKind };
  }
  st.beamAcc = 0;
  const roster = mgr._lastRoster || [];
  let actor = actorArg;
  if (!actor) {
    let bestD = Infinity;
    for (const f of roster) {
      if (!f?.isAlive) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < bestD) { bestD = d; actor = f; }
    }
  }
  const minions = mgr._lastMinions || [];
  if (aid === 'atoll_proving_ground' && actor) {
    triggerAtollRelayEmp(mgr, actor, roster, minions, mgr.clock || 0);
    return { hits: 1, broke: 1, matKind };
  }
  if (aid === 'coastal_agro_port' && actor) {
    const vx = x < 0 ? -16.5 : 16.5;
    triggerCryoManifoldVent(mgr, vx, actor, roster, minions, mgr.clock || 0);
    return { hits: 1, broke: 1, matKind };
  }
  if (aid === 'subterranean_hatchery' && actor) {
    triggerHatcherySumpVent(mgr, actor, roster, minions, mgr.clock || 0);
    return { hits: 1, broke: 1, matKind };
  }
  if (aid === 'dmz_strait_bridge') {
    for (const c of st.cables) {
      if (!c.snapped && Math.abs(x - c.x) <= radius + 5.5 && Math.abs(z) <= 32.0) {
        triggerBridgeCableSnap(mgr, c, actor, roster, mgr.clock || 0);
        return { hits: 1, broke: 1, matKind };
      }
    }
    if (actor) {
      triggerBridgeFlare(mgr, actor, roster);
      return { hits: 1, broke: 1, matKind };
    }
  }
  if (aid === 'wasteland_ark_railyard') {
    if (!st.trainActive && actor) {
      triggerArkSwitch(mgr, x);
      return { hits: 1, broke: 1, matKind };
    }
    if (st.trainActive && actor) {
      triggerArkTrainDerail(mgr, actor, roster, mgr.clock || 0);
      return { hits: 1, broke: 1, matKind };
    }
  }
  if (aid === 'capital_processing_citadel' && actor) {
    triggerC5BroilerSurge(mgr, actor);
    return { hits: 1, broke: 1, matKind };
  }
  if (aid === 'green_ark_blastgates' && actor) {
    triggerC7SurgeValve(mgr, st, actor, roster, mgr.clock || 0);
    return { hits: 1, broke: 1, matKind };
  }
  return { hits: 0, broke: 0, matKind };
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any} player @param {number} clockTime */
function stepC1TelemetryCruiser(mgr, st, dt, roster, player, clockTime) {
  const mastsUpCount = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'radar_mast' && !isCampBldDown(b)).length;
  if (mastsUpCount <= 0) return;
  const isSkirmish = mgr.city?.campaignMode === false;
  const tgt = isSkirmish ? roster.find((f) => f?.isAlive) : player;
  if (!tgt?.isAlive) return;
  if (st.cruiserWarnT > 0) {
    st.cruiserWarnT -= dt;
    const useSlot3 = roster.length < 4;
    if (useSlot3) mgr.fx.setTelegraph?.(3, true, st.cruiserTx, st.cruiserTz, 0, 8.6, 'target', 1 - Math.max(0, st.cruiserWarnT) / 1.35, Math.PI * 2);
    else if (Math.floor((st.cruiserWarnT + dt) / 0.28) > Math.floor(st.cruiserWarnT / 0.28)) {
      mgr.fx.ring(st.cruiserTx, st.cruiserTz, 2.0, 8.6, 0xffaa44, 0.28);
      mgr.pixel?.pulseWorldLight?.(st.cruiserTx, 7.0, st.cruiserTz, 0xffaa44, 1.1);
    }
    if (st.cruiserWarnT <= 0) {
      if (useSlot3) mgr.fx.setTelegraph?.(3, false, 0, 0, 0, 0, 'target', 0, 0);
      mgr.fx.ring(st.cruiserTx, st.cruiserTz, 1.5, 11.5, 0xffaa44, 0.52);
      mgr.audio?.playCollapse?.(0.75, st.cruiserTx, st.cruiserTz);
      emitEnvImpactFx(mgr, st.cruiserTx, st.cruiserTz, {
        hex: 0xffaa44, scar: 'scorch', scarR: 5.4, lightH: 6.5, lightI: 1.5, pulse: 0.9,
        sw: 0.028, dmgR: 9.0, dmgTier: 2, dmgAmt: 85, slot: -1, propR: 9.5, debR: 11.0,
      });
      mgr.fx.burst(st.cruiserTx, 3.0, st.cruiserTz, { count: 16, colors: [0xffc44d, 0xffffff, 0xff5a38], speed: 20, size: 0.65, life: 0.5 });
      for (const f of roster) {
        if (!f?.isAlive || Math.hypot(f.x - st.cruiserTx, f.z - st.cruiserTz) > 8.6) continue;
        if (isFighterEvading(f)) rewardHazardEvade(mgr, f, 'Telemetry Cruiser Shell', clockTime);
        else f.receiveHit({ damage: 38, armorDamage: 20, balanceDamage: 18, knockX: 0, knockZ: 8, attackerX: st.cruiserTx, attackerZ: st.cruiserTz, clockTime });
      }
    }
    return;
  }
  st.cruiserCd -= dt;
  if (st.cruiserCd <= 0) {
    st.cruiserCd = 6.5 + Math.max(0, 8 - mastsUpCount) * 1.0;
    st.cruiserWarnT = 1.35;
    if (!st._cruiserAnnounced) {
      st._cruiserAnnounced = true;
      mgr.onCallout?.('CRUISER BARRAGE INCOMING!', 'Offshore artillery locking on — Smash Radar Masts to blind shelling!', '#ffaa44');
    }
    const pick = isSkirmish ? roster.filter((f) => f?.isAlive)[Math.floor(mgr.clock) % Math.max(1, roster.filter((f) => f?.isAlive).length)] || tgt : tgt;
    const pd = Math.hypot(pick.x, pick.z) || 1;
    const tx = pick.x * 0.88;
    const tz = pick.z * 0.88;
    const td = Math.hypot(tx, tz) || 1;
    const lim = Math.min(td, 36.0);
    st.cruiserTx = (tx / (td || pd)) * lim;
    st.cruiserTz = (tz / (td || pd)) * lim;
    if (roster.length < 4) mgr.fx.setTelegraph?.(3, true, st.cruiserTx, st.cruiserTz, 0, 8.6, 'target', 0, Math.PI * 2);
    mgr.fx.ring(st.cruiserTx, st.cruiserTz, 1.6, 8.8, 0xffd866, 1.35);
    mgr.pixel?.pulseWorldLight?.(st.cruiserTx, 7.5, st.cruiserTz, 0xffaa44, 1.2);
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
function triggerAtollRelayEmp(mgr, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = 8.5;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.relayEmpUsed = true;
  mgr.interactionsCount++;
  actor.boil = clamp(actor.boil + 24 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(0, 0, 19.0, 2, 95, actor ? actor.slot : -1);
  conductElectricHazard(mgr, 0, 0, 24.0, 32, actor, clockTime);
  mgr.fx.spawnScar?.(0, 0, 0, 8.5, 'scorch');
  mgr.fx.ring(0, 0, 2.0, 22.0, 0x56f0ff, 0.56);
  mgr.fx.burst(0, 10.5, 0, { count: 22, colors: [0x6ef4ff, 0xffe266, 0xffffff], speed: 22, size: 0.68, life: 0.52 });
  mgr.pixel?.pulseWorldLight?.(0, 10.5, 0, 0x56f0ff, 1.5);
  mgr.camera?.addShake?.(1.1);
  mgr.camera?.addRumble?.(0.95);
  mgr.camera?.addKick?.(0, 0, -0.75, 3.2);
  mgr.audio?.playTeslaArc?.(0.95, 0, 0) ?? mgr.audio?.playCollapse?.(0.75, 0, 0);
  mgr.onCallout?.('COLLAR RELAY EMP!', 'Telemetry Surge (+24 Boil) Staggers All Targets Inside the Bullseye!', '#7ef6ff');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z) < 23.0) {
      if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Collar Relay EMP', clockTime); continue; }
      v.balance = clamp(v.balance + 38, 0, v.spec.maxBalance);
      v.receiveHit({ damage: 64, armorDamage: 40, balanceDamage: 0, knockX: v.x * 0.4, knockZ: v.z * 0.4, attackerX: 0, attackerZ: 0, clockTime });
    }
  }
  for (const m of minions) {
    if (m.isAlive && m.owner !== actor && Math.hypot(m.x, m.z) < 23.0) {
      m.receiveHit({ damage: 95, knockX: 0, knockZ: 0, attackerTitan: actor });
    }
  }
}

/** @param {any} mgr @param {number} vx @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
function triggerCryoManifoldVent(mgr, vx, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = 9.0;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.valveUsed = true;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 16 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(vx, -34.0, 16.5, 3, 185, actor ? actor.slot : -1);
  mgr.hazards?.spawn?.('frost', vx, -16.0, 6.2, 10.0, actor?.slot ?? -1);
  mgr.fx.ring(vx, 3.5, 1.6, 16.5, 0x7ef6ff, 0.52);
  mgr.fx.ring(vx, -28.0, 2.0, 19.0, 0x8ef8ff, 0.58);
  for (const pz of [-4, -14, -24, -34]) {
    mgr.fx.burst(vx, 4.5, pz, { count: 8, colors: [0x8ef8ff, 0xffffff, 0x56d4ff], speed: 20, size: 0.66, life: 0.5 });
  }
  mgr.pixel?.pulseWorldLight?.(vx, 7.5, -24.0, 0x7ef6ff, 1.5);
  mgr.pixel?.triggerShockwave?.(mgr._swPos?.set?.(vx, 3.0, -14.0) || { x: vx, y: 3.0, z: -14.0 }, 0.032);
  mgr.fx.spawnScar?.(vx, -16.0, 0, 7.5, 'frost_crater');
  mgr.camera?.addDestructionPulse?.(vx, -16.0, 1.05, 0.95, 1.4, 0.011);
  mgr.audio?.playMaterialDestruction?.('cryo_warehouse', 0.92, vx, -16.0);
  mgr.onCallout?.('CRYO-MANIFOLD VENTED!', 'Pressurized Brine-Steam Blasts North Into the Desalination Core (+16 Boil)!', '#8ef8ff');
  for (const v of roster) {
    if (!v?.isAlive || v === actor) continue;
    if (Math.abs(v.x - vx) < 11.5 && v.z >= -40.0 && v.z <= 8.0) {
      if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Cryo-Manifold Jet', clockTime); continue; }
      v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.6);
      v.receiveHit({ damage: 78, armorDamage: 46, balanceDamage: 34, knockX: 0, knockZ: -12, attackerX: vx, attackerZ: 3.5, clockTime });
    }
  }
  for (const m of minions) {
    if (m.isAlive && m.owner !== actor && Math.abs(m.x - vx) < 11.5 && m.z >= -40.0 && m.z <= 8.0) {
      m.receiveHit({ damage: 95, knockX: 0, knockZ: -10, attackerTitan: actor });
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
function triggerHatcherySumpVent(mgr, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = st.overpressurePhase ? 6.5 : 9.0;
  if (mgr.city?.campaignMode === false || actor?.slot === 0) st.sumpVented = true;
  st.pulseTimer = 0;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 18 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(0, 0, 24.0, 2, 95, actor ? actor.slot : -1);
  for (const h of mgr.hazards?.pool || []) {
    if (h.ttl > 0 && h.kind === 'mint_acid') { h.ttl = 0; h.mesh.visible = false; }
  }
  mgr.fx.spawnScar?.(0, 0, 0, 9.5, 'acid_burn');
  mgr.fx.ring(0, 0, 2.0, 34.0, 0x56f598, 0.58);
  mgr.fx.burst(0, 4.5, 0, { count: 26, colors: [0x6effa4, 0xd8fff0, 0xffffff], speed: 24, size: 0.78, life: 0.62 });
  mgr.pixel?.triggerShockwave?.(mgr._swPos?.set?.(0, 4.0, 0) || { x: 0, y: 4.0, z: 0 }, 0.034);
  mgr.camera?.addDestructionPulse?.(0, 0, 1.0, 0.9, 1.5, 0.011);
  mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0x56f598, 1.5);
  mgr.audio?.playMaterialDestruction?.('bio_vat', 0.85, 0, 0);
  mgr.onCallout?.('SUMP VALVE VENTED!', 'Bio-Steam Clears Acid, Scorches Broods & Cracks Cloning Vats (+18 Boil)!', '#6effa4');
  for (const v of roster) {
    if (!v?.isAlive || v === actor || Math.hypot(v.x, v.z) >= 20.0) continue;
    if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Bio-Sump Steam', clockTime);
    else v.receiveHit({ damage: 52, armorDamage: 28, balanceDamage: 24, knockX: v.x * 0.4, knockZ: v.z * 0.4, attackerX: 0, attackerZ: 0, clockTime });
  }
  for (const m of minions) {
    if (m.isAlive && m.owner !== actor && Math.hypot(m.x, m.z) < 34.0) {
      m.receiveHit({ damage: 125, knockX: m.x * 0.35, knockZ: m.z * 0.35, attackerTitan: actor });
    }
  }
}

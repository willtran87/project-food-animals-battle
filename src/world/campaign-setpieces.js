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
import {
  isCampBldDown,
  isPylonCracked,
  onC2SeawallBreach,
  rewardHazardEvade,
  stepC1TelemetryCruiser,
  stepC4NavalSupport,
  stepC5PitEruption,
  triggerArkTrainDerail,
  triggerAtollRelayEmp,
  triggerBridgeCableSnap,
  triggerC7SurgeValve,
  triggerCryoManifoldVent,
  triggerHatcherySumpVent,
} from './campaign-setpieces-geo.js';
export {
  buildCampaignSetpieces,
  collectCampaignSetpiecePrompts,
  resetCampaignSetpieces,
} from './campaign-setpieces-geo.js';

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
  st.pulseTimer += dt;
  const player = roster[0];

  if (aid === 'atoll_proving_ground') {
    stepC1TelemetryCruiser(mgr, st, dt, roster, player, clockTime);
    if (st.heroMesh) st.heroMesh.rotation.y += dt * 1.4;
    if (st.cd <= 0) {
      for (const f of roster) {
        if (f?.isAlive && f.phase === 'active' && Math.hypot(f.x, f.z) < 7.8) {
          triggerAtollRelayEmp(mgr, f, roster, minions, clockTime);
          break;
        }
      }
    }
    // Course 1 Active Pylon Pressure: intact Collar Calibration Pylons fire telegraphed shock rings every 3.8s (suppressed while EMP on CD!)
    if (st.pylonWarnTimer > 0) {
      st.pylonWarnTimer -= dt;
      if (st.pylonWarnTimer <= 0 && player?.isAlive) {
        if (!st.pylonTarget || isCampBldDown(st.pylonTarget)) {
          mgr.fx.burst(st.pylonTx, 4.5, st.pylonTz, { count: 8, colors: [0x6ef4ff, 0x9aa4b4], speed: 12, size: 0.45, life: 0.36 });
          st.pylonTarget = null;
        } else {
          mgr.fx.ring(st.pylonTx, st.pylonTz, 2.0, 15.5, 0xffd258, 0.44);
          mgr.fx.burst(st.pylonTx, 5.5, st.pylonTz, { count: 14, colors: [0x6ef4ff, 0xffd258, 0xffffff], speed: 18, size: 0.62, life: 0.46 });
          mgr.audio?.playTeslaArc?.(0.55);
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
    } else if (st.cd <= 0 && st.pulseTimer >= 3.8 && player?.isAlive) {
      const pylons = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
      if (pylons.length > 0) {
        st.pulseTimer = 0;
        let near = pylons[0];
        let bestD = 999;
        for (const py of pylons) {
          const d = Math.hypot(py.x - player.x, py.z - player.z);
          if (d < bestD) { bestD = d; near = py; }
        }
        st.pylonWarnTimer = 1.05;
        st.pylonTarget = near;
        st.pylonTx = near.x;
        st.pylonTz = near.z;
        mgr.fx.ring(near.x, near.z, 2.0, 14.5, 0x56f0ff, 1.05);
        mgr.pixel?.pulseWorldLight?.(near.x, 7.5, near.z, 0x56f0ff, 1.1);
        mgr.audio?.playTeslaArc?.(0.4);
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
        if (st.heroMesh) st.heroMesh.visible = false;
        const idx = mgr.city.staticColliders.indexOf(st.seawallCollider);
        if (idx >= 0) mgr.city.staticColliders.splice(idx, 1);
        mgr.fx.ring(0, 14.5, 2.0, 19.0, 0x6ef4ff, 0.58);
        mgr.fx.burst(0, 4.5, 14.5, { count: 24, colors: [0x7ef6ff, 0xffffff, 0xffd258], speed: 22, size: 0.72, life: 0.55 });
        mgr.pixel?.pulseWorldLight?.(0, 5.5, 14.5, 0x6ef4ff, 1.45);
        mgr.audio?.playCollapse?.(0.88);
        onC2SeawallBreach(mgr, st, clockTime);
      }
    }
    // Intact Desalination Towers launch visible Cryo-Mortar shells across BOTH Zone A (active pressure!) & Zone C!
    const mortarCd = st.seawallOpen ? 4.4 : 5.2;
    if (st.pulseTimer >= mortarCd && player?.isAlive) {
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
          orb.vx = (player.x - tw.x) / flightT;
          orb.vz = (player.z - tw.z) / flightT;
          orb.vy = (0.5 * 28 * flightT * flightT - 21.0) / flightT;
          orb.mesh.visible = true;
          mgr.fx.ring(player.x, player.z, 1.2, 6.4, 0x8ef8ff, flightT);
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
        mgr.hazards.spawn('frost', orb.x, orb.z, 5.8, 8.0, 1);
        mgr.fx.spawnScar?.(orb.x, orb.z, 0, 5.2, 'frost_crater');
        mgr.fx.ring(orb.x, orb.z, 1.2, 8.2, 0x7ef6ff, 0.45);
        mgr.fx.burst(orb.x, 2.2, orb.z, { count: 12, colors: [0x8ef8ff, 0xffffff], speed: 16, size: 0.55, life: 0.45 });
        for (const f of roster) {
          if (f?.isAlive && Math.hypot(f.x - orb.x, f.z - orb.z) < 6.6) {
            if (isFighterEvading(f)) {
              rewardHazardEvade(mgr, f, 'Cryo-Mortar', clockTime);
              continue;
            }
            const friendlyFire = f !== player;
            f.receiveHit({ damage: friendlyFire ? 76 : 32, armorDamage: friendlyFire ? 42 : 18, balanceDamage: friendlyFire ? 34 : 14, knockX: 0, knockZ: 6, attackerX: orb.x, attackerZ: orb.z, clockTime });
            if (friendlyFire) mgr.onCallout?.('FRIENDLY FIRE MORTAR!', 'Desalination Cryo-Shell Staggered the Port Enforcer!', '#8ef8ff');
          }
        }
        for (const m of minions) {
          if (m.isAlive && m.owner !== player && Math.hypot(m.x - orb.x, m.z - orb.z) < 6.8) {
            m.receiveHit({ damage: 62, knockX: 0, knockZ: 5, attackerTitan: player });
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
    if (st.heroMesh) st.heroMesh.rotation.y += dt * 1.6;
    if (st.cd <= 0) {
      for (const f of roster) {
        if (f?.isAlive && f.phase === 'active' && Math.hypot(f.x, f.z) < 9.5) {
          triggerHatcherySumpVent(mgr, f, roster, minions, clockTime);
          break;
        }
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
    if (st.pulseTimer >= 15.0) {
      st.pulseTimer = 0;
      if (intactVats.length > 0) {
        const v0 = intactVats[Math.floor(mgr.clock) % intactVats.length];
        mgr.hazards.spawn('mint_acid', v0.x * 0.72, v0.z * 0.72, 5.2, 7.5, -1);
        for (const v of intactVats.slice(0, 3)) {
          mgr.fx.ring(v.x, v.z, 1.2, 9.2, 0x56f598, 0.52);
        }
        mgr.pixel?.pulseWorldLight?.(0, 5.5, 0, 0x56f598, 1.15);
        mgr.onCallout?.('CLONING VAT SURGE!', `${intactVats.length} intact vats venting bio-spores — Smash them or Vent Sump [F]!`, '#6effa4');
      }
    }
  } else if (aid === 'dmz_strait_bridge') {
    stepC4NavalSupport(mgr, st, dt, roster, player, clockTime);
    // Snap bridge cables if either flanking `suspension_pylon` suffers heavy damage or a fighter slams near it!
    for (const c of st.cables) {
      if (c.snapped) continue;
      const pylons = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'suspension_pylon' && Math.sign(b.x) === Math.sign(c.x));
      const cracked = pylons.some((/** @type {any} */ b) => isPylonCracked(b));
      if (cracked) {
        triggerBridgeCableSnap(mgr, c, roster[0] || null, roster, clockTime);
      }
    }
    // Electric pylon ground sparks & Every-Frame Strait Guardrail Slam (`|X| >= 20.4`, per-fighter 3.0s CD!)
    if (st.pulseTimer >= 0.45) {
      st.pulseTimer = 0;
      if (Math.random() < 0.35) {
        const liveC = st.cables.find((/** @type {any} */ c) => !c.snapped);
        if (liveC) mgr.fx.ring(liveC.x * 0.85, (Math.random() - 0.5) * 32, 0.8, 4.4, 0xffd258, 0.42);
      }
    }
    for (const f of roster) {
      if (!f?.isAlive || Math.abs(f.x) < 20.4 || Math.hypot(f.knockVx, f.knockVz) <= 5.0) continue;
      const lastRail = st.railSlamCd?.get(f) ?? -99;
      if ((mgr.clock || 0) - lastRail >= 3.0) {
        st.railSlamCd?.set(f, mgr.clock || 0);
        f.receiveHit({
          damage: 55,
          armorDamage: 28,
          balanceDamage: 28,
          knockX: -Math.sign(f.x) * 11,
          knockZ: 0,
          attackerX: Math.sign(f.x) * 24,
          attackerZ: f.z,
          clockTime,
        });
        mgr.fx.ring(Math.sign(f.x) * 22.0, f.z, 1.4, 11.5, 0x8ef6ff, 0.48);
        mgr.fx.burst(Math.sign(f.x) * 24.0, 2.4, f.z, { count: 16, colors: [0x9ef6ff, 0xffffff, 0x3b8ec4], speed: 20, size: 0.72, life: 0.54 });
        mgr.audio?.playWaterSplash?.(0.88);
        if (f !== player) mgr.onCallout?.('STRAIT RAIL SLAM!', `${f.spec.name} crashed into the DMZ bridge guardrail!`, '#8ef6ff');
      }
    }
  } else if (aid === 'capital_processing_citadel') {
    // Check Nursery Pens smashed -> physically free/heal allied juveniles!
    for (const b of mgr.city.buildings) {
      if (b.kind !== 'nursery_pen' || st.freedPens.has(b)) continue;
      if (b.destroyed || (b.cells && b.cells.some((/** @type {any} */ c) => c.stage >= 2))) {
        st.freedPens.add(b);
        if (player?.isAlive) {
          player.boil = clamp(player.boil + 12 * TUNE.boilMul, 0, 100);
          const deadAlly =
            minions.find((m) => m.owner === player && !m.isAlive) ||
            minions.find((m) => !m.isAlive && m.spec.parentTitanId === 'yogurt_yeti') ||
            minions.find((m) => !m.isAlive && m.spec.parentTitanId === 'boba_basilisk');
          if (deadAlly) {
            /** @type {any} */ (deadAlly)._customScale = 0;
            /** @type {any} */ (deadAlly)._isEliteAlpha = false;
            /** @type {any} */ (deadAlly).campaignTeam = 'ally';
            deadAlly.spawnNear(player, b.x, b.z, player.yaw);
            mgr.onCallout?.(`NURSERY PEN ${st.freedPens.size}/4 BREACHED!`, `Freed ${deadAlly.spec.name} Joined Your Herd (+12 Boil)!`, '#ffe266');
          } else {
            player.hp = Math.min(player.spec.maxHp, player.hp + 65);
            for (const m of minions) {
              if (m.owner === player && m.isAlive) {
                m.hp = m.spec.maxHp;
                /** @type {any} */ (m)._herdShieldTimer = 3.5;
              }
            }
            mgr.onCallout?.(`NURSERY PEN ${st.freedPens.size}/4 — HERD SURGE!`, 'Full Brood Shielded & Banquet Rallied (+65 HP • +12 Boil)!', '#ffe266');
          }
          mgr.fx.ring(b.x, b.z, 1.4, 12.5, 0xffe266, 0.52);
          mgr.pixel?.pulseWorldLight?.(b.x, 4.5, b.z, 0xffe266, 1.25);
          mgr.audio?.playPipVocal?.('cheer');
        }
      }
    }
    // Sweeping Amber Rotary Broiler Gantry (stays visible! Only pauses spinning/beam hazard when pylons fall unless Surge [F] is active)
    stepC5PitEruption(mgr, st, roster, clockTime);
    if (st.broilerSurgeTimer > 0) st.broilerSurgeTimer = Math.max(0, st.broilerSurgeTimer - dt);
    if (st.gantryHitCd > 0) st.gantryHitCd = Math.max(0, st.gantryHitCd - dt);
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    const gantryOn = pylonsLeft || st.broilerSurgeTimer > 0;
    if (st.heroMesh) {
      st.heroMesh.visible = true;
      if (gantryOn) {
        const surge = st.broilerSurgeTimer > 0;
        st.gantryAngle += dt * (surge ? 1.32 : 0.56);
        st.heroMesh.rotation.y = st.gantryAngle;
        if (st.gantryHitCd <= 0) {
          const bx = Math.cos(st.gantryAngle);
          const bz = -Math.sin(st.gantryAngle);
          for (const f of roster) {
            if (!f?.isAlive || (surge && f === player)) continue;
            const along = f.x * bx + f.z * bz;
            const perp = Math.abs(-f.x * bz + f.z * bx);
            if (Math.abs(along) < 32.0 && perp < 3.5 && (f.y || 0) < 3.8) {
              if (isFighterEvading(f)) {
                rewardHazardEvade(mgr, f, 'Broiler Gantry', clockTime);
                continue;
              }
              st.gantryHitCd = surge ? 0.95 : 1.55;
              mgr.fx.spawnScar?.(f.x, f.z, st.gantryAngle, 4.4, 'scorch');
              mgr.fx.burst(f.x, 3.8, f.z, { count: 12, colors: [0xffa838, 0xffe478], speed: 15, size: 0.58, life: 0.44 });
              mgr.audio?.playMaterialDestruction?.('broiler_gantry', f.x, f.z, 0.72);
              mgr.camera?.addShake?.(0.65);
              f.receiveHit({
                damage: f === player ? 28 : surge ? 96 : 62,
                armorDamage: f === player ? 14 : 44,
                balanceDamage: f === player ? 12 : 28,
                knockX: -bz * 8,
                knockZ: bx * 8,
                attackerX: 0,
                attackerZ: 0,
                clockTime,
              });
              for (const m of minions) {
                if (m.isAlive && (!surge || m.owner !== player) && Math.hypot(m.x - f.x, m.z - f.z) < 12.0) {
                  m.receiveHit({ damage: 65, knockX: -bz * 8, knockZ: bx * 8 });
                }
              }
              break;
            }
          }
        }
      }
    }
  } else if (aid === 'wasteland_ark_railyard') {
    // Live Armored Ark Shuttle Train with 2.5s crossing strobe warning + live ramming of ANY Titan on `X = 0`!
    if (st.trainRamCd > 0) st.trainRamCd = Math.max(0, st.trainRamCd - dt);
    if (st.trainDerailT > 0 && st.heroMesh) {
      st.trainDerailT = Math.max(0, st.trainDerailT - dt);
      const fall = 0.9 - st.trainDerailT;
      st.heroMesh.position.set(fall * 8.5, Math.max(-1.2, 0.4 + fall * 5.2 - fall * fall * 11.5), st.trainZ - fall * 9.0);
      st.heroMesh.rotation.set(fall * 0.75, fall * 0.55, fall * 2.1);
      if (st.trainDerailT <= 0) {
        st.heroMesh.visible = false;
        st.heroMesh.rotation.set(0, 0, 0);
      }
    }
    if (!st.trainActive) {
      st.trainCd -= dt;
      if (!st.trainWarned && st.trainCd <= 3.0) {
        st.trainWarned = true;
        for (const wz of [42, 16, -10, -36]) {
          mgr.fx.ring(0, wz, 1.4, 7.2, 0xff5a38, 1.25);
        }
        mgr.pixel?.pulseWorldLight?.(0, 7.0, 20, 0xff5a38, 1.2);
        mgr.audio?.playTabsVoice?.(true);
        mgr.audio?.playRailHorn?.();
        mgr.onCallout?.('RAIL CROSSING ALERT (3.0s)!', 'Ark Shuttle Inbound on Center Track — Knock Bosses Onto Rails or Derail [F]!', '#ff9854');
      }
      if (st.trainCd <= 0) {
        st.trainActive = true;
        st.trainWarned = false;
        st.trainZ = 78;
        if (st.heroMesh) {
          st.heroMesh.rotation.set(0, 0, 0);
          st.heroMesh.visible = true;
        }
        mgr.onCallout?.('ARK SHUTTLE INBOUND!', 'Armored Seed-Train on Center Track — [F] or Slam to Derail!', '#72f5c0');
      }
    } else {
      st.trainZ -= 24.0 * dt;
      if (st.heroMesh) st.heroMesh.position.set(0, 0.15, st.trainZ);
      const derailActor = (mgr.city?.campaignMode === false ? roster : player ? [player] : []).find(
        (f) => f?.isAlive && f.phase === 'active' && Math.abs(f.x) < 12.0 && Math.abs(f.z - st.trainZ) < 15.0
      );
      if (derailActor) {
        triggerArkTrainDerail(mgr, derailActor, roster, clockTime);
      } else {
        for (const m of minions) {
          if (m.isAlive && Math.abs(m.x) < 6.0 && Math.abs(m.z - st.trainZ) < 11.0) {
            m.receiveHit({ damage: 95, knockX: (m.x >= 0 ? 1 : -1) * 14, knockZ: -10 });
          }
        }
        let hitBosses = 0;
        for (const f of roster) {
          if (!f?.isAlive) continue;
          const lastHit = st.trainHitMap?.get(f) ?? -99;
          if ((mgr.clock || 0) - lastHit < 1.1) continue;
          if (Math.abs(f.x) < 5.6 && Math.abs(f.z - st.trainZ) < 11.5) {
            st.trainHitMap?.set(f, mgr.clock || 0);
            if (isFighterEvading(f)) {
              rewardHazardEvade(mgr, f, 'Ark Shuttle', clockTime);
              continue;
            }
            const pushX = (f.x >= 0 ? 1 : -1) * 18;
            mgr.fx.ring(0, f.z, 2.0, 16.0, 0xffaa44, 0.52);
            mgr.fx.burst(0, 5.0, f.z, { count: 18, colors: [0xffc44d, 0xffffff, 0x72f5c0], speed: 22, size: 0.72, life: 0.52 });
            mgr.audio?.playCollapse?.(0.82);
            f.receiveHit({
              damage: f === player ? 52 : 120,
              armorDamage: f === player ? 24 : 72,
              balanceDamage: f === player ? 22 : 44,
              knockX: pushX,
              knockZ: -12,
              attackerX: 0,
              attackerZ: st.trainZ,
              clockTime,
            });
            if (f !== player) {
              hitBosses++;
              mgr.onCallout?.(
                hitBosses >= 2 ? 'DOUBLE RAILWAY IMPACT!!' : 'RAILWAY IMPACT!!',
                `Armored Ark Shuttle Slammed ${f.spec.name} Off the Tracks!`,
                '#ffe066'
              );
            }
          }
        }
        if (st.trainZ < -64) {
          st.trainActive = false;
          st.trainCd = 14.5;
          if (st.heroMesh) st.heroMesh.visible = false;
        }
      }
    }
    if (st.rationActive && st.auxMesh) {
      st.auxMesh.rotation.y += dt * 2.2;
      const claimers = mgr.city?.campaignMode === false ? roster : player ? [player] : [];
      for (const picker of claimers) {
        if (!picker?.isAlive || Math.hypot(picker.x - st.rationX, picker.z - st.rationZ) >= 9.5) continue;
        st.rationActive = false;
        st.auxMesh.visible = false;
        picker.hp = Math.min(picker.spec.maxHp, picker.hp + 120);
        picker.boil = clamp(picker.boil + 25, 0, 100);
        mgr.fx.ring(picker.x, picker.z, 1.4, 12.0, 0x6effa6, 0.5);
        mgr.onCallout?.('ARK RATION CRATE!', `${picker.spec.name} Claimed Bio-Stock (+120 HP / +25 Boil)!`, '#6effa6');
        break;
      }
    }
  } else if (aid === 'green_ark_blastgates') {
    for (const b of mgr.city.buildings) {
      if (b.kind !== 'nursery_pen' || st.freedPens.has(b)) continue;
      if (isCampBldDown(b) && player?.isAlive) {
        st.freedPens.add(b);
        player.boil = clamp(player.boil + 12 * TUNE.boilMul, 0, 100);
        player.hp = Math.min(player.spec.maxHp, player.hp + 60);
        for (const m of minions) {
          if (m.owner === player && m.isAlive) {
            m.hp = m.spec.maxHp;
            /** @type {any} */ (m)._herdShieldTimer = 3.0;
          }
        }
        mgr.fx.ring(b.x, b.z, 1.4, 12.0, 0xffe266, 0.5);
        mgr.pixel?.pulseWorldLight?.(b.x, 4.5, b.z, 0xffe266, 1.2);
        mgr.audio?.playPipVocal?.('cheer');
        mgr.onCallout?.(`EXTERIOR PEN ${st.freedPens.size}/2 LIBERATED!`, 'Juveniles Rallied Toward Vault Hatch (+60 HP • +12 Boil)!', '#ffe266');
      }
    }
    // Update Live 3D Geothermal Umbilical Energy Beams from intact `ark_umbilical_pylon`s -> Taro Hydra!
    const hydra = roster.find((f) => f.spec.id === 'boba_basilisk' && f.isAlive);
    const pylons = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'ark_umbilical_pylon');
    const brokenCount = pylons.filter((/** @type {any} */ p) => isCampBldDown(p)).length;
    if (!st.lockdownFlashed && pylons.length > 0 && brokenCount >= pylons.length) {
      st.lockdownFlashed = true;
      mgr.fx.ring(0, -61.0, 3.0, 26.0, 0xff4a3a, 0.72);
      mgr.pixel?.pulseWorldLight?.(0, 12.0, -58.0, 0xff4a3a, 1.6);
    }
    for (let i = 0; i < st.beams.length; i++) {
      const bm = st.beams[i];
      const py = pylons[i];
      const intact = py && !py.destroyed && (!py.cells || py.cells.filter((/** @type {any} */ c) => c.stage >= 2).length < Math.ceil(py.cells.length * 0.55));
      if (!hydra || !intact) {
        bm.visible = false;
        continue;
      }
      bm.visible = true;
      _vA.set(py.x, 19.5, py.z);
      _vB.set(hydra.x, 10.5 + (hydra.y || 0), hydra.z);
      _vMid.addVectors(_vA, _vB).multiplyScalar(0.5);
      const len = Math.max(0.5, _vA.distanceTo(_vB));
      bm.position.copy(_vMid);
      _vMid.subVectors(_vB, _vA).normalize();
      _quat.setFromUnitVectors(_upY, _vMid);
      bm.quaternion.copy(_quat);
      const pulse = 0.85 + 0.25 * Math.sin(mgr.clock * 14 + i * 2.1);
      bm.scale.set(pulse, len, pulse);
    }
    // Telegraphed Proto-Warframe Turret Laser Strikes (1.2s cyan ground warning -> laser strike if player doesn't dodge!)
    if (st.turretWarnTimer > 0) {
      st.turretWarnTimer -= dt;
      if (st.turretWarnTimer <= 0 && player?.isAlive) {
        mgr.fx.ring(st.turretTx, st.turretTz, 1.0, 7.6, 0x5ef8ff, 0.45);
        mgr.fx.spawnScar?.(st.turretTx, st.turretTz, 0, 4.2, 'frost_crater');
        mgr.fx.burst(st.turretTx, 2.5, st.turretTz, { count: 14, colors: [0x5ef8ff, 0xffffff, 0xd488ff], speed: 18, size: 0.58, life: 0.45 });
        mgr.audio?.playTeslaArc?.(0.75);
        if (Math.hypot(player.x - st.turretTx, player.z - st.turretTz) < 6.4) {
          if (isFighterEvading(player)) {
            rewardHazardEvade(mgr, player, 'Ark Turret Laser', clockTime);
          } else {
            player.receiveHit({ damage: 28, armorDamage: 14, balanceDamage: 12, knockX: 0, knockZ: 6, attackerX: st.turretTx, attackerZ: st.turretTz, clockTime });
          }
        }
        if (hydra?.isAlive && Math.hypot(hydra.x - st.turretTx, hydra.z - st.turretTz) < 8.4) {
          hydra.receiveHit({ damage: 112, armorDamage: 64, balanceDamage: 42, knockX: 0, knockZ: -10, attackerX: st.turretTx, attackerZ: st.turretTz, clockTime });
          mgr.camera?.addShake?.(0.85);
          mgr.onCallout?.('FRIENDLY FIRE LASER!', 'Baited Ark Proto-Turret Scorched Taro Hydra!', '#6ef8ff');
        }
      }
    } else if (st.pulseTimer >= (hydra ? 5.6 : 2.6) && player?.isAlive) {
      st.pulseTimer = 0;
      const turrets = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'proto_warframe_turret' && !isCampBldDown(b));
      if (turrets.length > 0) {
        const t = turrets[Math.floor(mgr.clock) % turrets.length];
        st.turretWarnTimer = 1.25;
        st.turretTx = player.x;
        st.turretTz = player.z;
        mgr.fx.ring(t.x, t.z, 1.2, 8.5, 0x5ef8ff, 0.5);
        mgr.fx.ring(player.x, player.z, 1.0, 6.2, 0x6ef4ff, 1.25);
        mgr.pixel?.pulseWorldLight?.(t.x, 8.5, t.z, 0x5ef8ff, 1.2);
      }
    }
    // Show glowing Nursery Hatch Climax Pillar once Hydra is defeated!
    if (st.hatchBeacon) {
      const showHatch = mgr.city?.campaignMode !== false && !hydra && Boolean(player?.isAlive);
      st.hatchBeacon.visible = showHatch;
      if (showHatch) st.hatchBeacon.rotation.y += dt * 1.8;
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
    if (!pylonsLeft) {
      st.broilerSurgeTimer = 3.8;
      st.cd = 8.5;
      st.gantryHitCd = 0.2;
      mgr.interactionsCount++;
      mgr.fx.ring(0, 0, 2.0, 18.0, 0xffaa38, 0.52);
      mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0xff9838, 1.5);
      mgr.audio?.playTeslaArc?.(0.95);
      mgr.onCallout?.('BROILER OVERDRIVE SURGE!', 'Pit Gantry Re-Ignited for 3.8s — Lure the Warden Into the Beam!', '#ffb84d');
      return true;
    }
  }
  if (aid === 'dmz_strait_bridge') {
    for (const c of st.cables) {
      if (!c.snapped && Math.abs(actor.x - c.x) < 12.0 && Math.abs(actor.z) < 30.0) {
        triggerBridgeCableSnap(mgr, c, actor, roster, clockTime);
        return true;
      }
    }
    if ((st.flareCd || 0) <= 0 && Math.abs(actor.z) < 28.0 && Math.abs(Math.abs(actor.x) - 18.5) < 12.5) {
      const target = roster.find((f) => f?.isAlive && f !== actor) || actor;
      st.flareCd = 12.0;
      st.flareWarnT = 1.2;
      st.flareTx = target.x;
      st.flareTz = target.z;
      mgr.interactionsCount++;
      mgr.fx.ring(target.x, target.z, 1.8, 13.5, 0xff8866, 1.2);
      mgr.onCallout?.('NAVAL BARRAGE LOCKED!', 'Off-Bridge Destroyer Batteries Firing in 1.2s!', '#ff9854');
      return true;
    }
  }
  if (aid === 'wasteland_ark_railyard') {
    if (st.trainActive && Math.abs(actor.x) < 14.5 && Math.abs(actor.z - st.trainZ) < 18.0) {
      triggerArkTrainDerail(mgr, actor, roster, clockTime);
      return true;
    }
    if (!st.trainActive && (st.switchCd || 0) <= 0 && Math.abs(actor.z) < 12.0 && Math.abs(Math.abs(actor.x) - 12.5) < 12.0) {
      st.switchCd = 12.0;
      st.trainCd = Math.min(st.trainCd, 2.4);
      mgr.interactionsCount++;
      mgr.fx.ring(actor.x, 0, 1.4, 9.5, 0xffd866, 0.5);
      mgr.onCallout?.('TRACK SWITCH THROWN!', 'Emergency Ark Shuttle Incoming!', '#ffd866');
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
  if (dmg < 24) {
    st.beamAcc = (st.beamAcc || 0) + dmg;
    if (st.beamAcc < 24) return 0;
  }
  st.beamAcc = 0;
  const aid = st.arenaId;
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
  if (aid === 'atoll_proving_ground' && st.cd <= 0 && Math.hypot(x, z) <= radius + 4.5 && actor) {
    triggerAtollRelayEmp(mgr, actor, roster, minions, mgr.clock || 0);
    return 1;
  }
  if (aid === 'coastal_agro_port' && st.seawallOpen && st.cd <= 0 && actor) {
    for (const vx of [-16.5, 16.5]) {
      if (Math.hypot(x - vx, z - 3.5) <= radius + 4.5) {
        triggerCryoManifoldVent(mgr, vx, actor, roster, minions, mgr.clock || 0);
        return 1;
      }
    }
  }
  if (aid === 'subterranean_hatchery' && st.cd <= 0 && Math.hypot(x, z) <= radius + 5.0 && actor) {
    triggerHatcherySumpVent(mgr, actor, roster, minions, mgr.clock || 0);
    return 1;
  }
  if (aid === 'dmz_strait_bridge') {
    for (const c of st.cables) {
      if (!c.snapped && Math.abs(x - c.x) <= radius + 5.5 && Math.abs(z) <= 32.0) {
        triggerBridgeCableSnap(mgr, c, actor, roster, mgr.clock || 0);
        return 1;
      }
    }
  }
  if (aid === 'wasteland_ark_railyard' && st.trainActive && Math.abs(x) <= radius + 6.5 && Math.abs(z - st.trainZ) <= radius + 12.0 && actor) {
    triggerArkTrainDerail(mgr, actor, roster, mgr.clock || 0);
    return 1;
  }
  if (aid === 'capital_processing_citadel' && st.cd <= 0 && st.broilerSurgeTimer <= 0 && Math.hypot(x, z) <= radius + 6.0 && actor) {
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    if (!pylonsLeft) {
      st.broilerSurgeTimer = 3.8;
      st.cd = 8.5;
      st.gantryHitCd = 0.2;
      mgr.interactionsCount++;
      mgr.fx.ring(0, 0, 2.0, 18.0, 0xffaa38, 0.52);
      mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0xff9838, 1.5);
      mgr.audio?.playTeslaArc?.(0.95);
      mgr.onCallout?.('BROILER OVERDRIVE SURGE!', 'Pit Gantry Re-Ignited for 3.8s!', '#ffb84d');
      return 1;
    }
  }
  if (aid === 'green_ark_blastgates' && (st.valveCd || 0) <= 0 && Math.hypot(x, z + 14.0) <= radius + 5.0 && actor) {
    triggerC7SurgeValve(mgr, st, actor, roster, mgr.clock || 0);
    return 1;
  }
  return 0;
}

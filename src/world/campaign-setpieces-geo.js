// @ts-check
/**
 * Procedural 3D Geometry Builders for all 7 Campaign Arena Setpieces (`src/world/campaign-setpieces-geo.js`).
 * Extracted from `campaign-setpieces.js` to keep modules modular and cleanly below the 34 KB ceiling.
 */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { isFighterEvading } from '../combat/tactics.js';
import { SET_PAL } from './arena-setpieces-b.js';
import { conductElectricHazard } from './destruction-fx.js';
import { emitSetpieceBreakFx } from './ruin-fx.js';

/**
 * @param {any} mgr
 * @param {KB.ArenaId} arenaId
 */
export function buildCampaignSetpieces(mgr, arenaId) {
  /** @type {any} */
  const st = {
    arenaId,
    cd: 0,
    pulseTimer: 0,
    pylonWarnTimer: 0,
    pylonTx: 0,
    pylonTz: 0,
    /** @type {any} */
    pylonTarget: null,
    gantryHitCd: 0,
    /** @type {WeakMap<object, number>} */
    railSlamCd: new WeakMap(),
    /** @type {WeakMap<object, number>} */
    trainHitMap: new WeakMap(),
    /** @type {THREE.Object3D | null} */
    heroMesh: null,
    /** @type {THREE.Object3D | null} */
    auxMesh: null,
    /** @type {THREE.Object3D | null} */
    auxMesh2: null,
    /** @type {THREE.Object3D[]} */
    valveMeshes: [],
    /** @type {THREE.Object3D[]} */
    switchMeshes: [],
    brokenManifolds: new Set(),
    /** @type {any} */
    flareCaller: null,
    /** @type {THREE.Mesh[]} */
    beams: [],
    /** @type {Array<{ active: boolean, x: number, y: number, z: number, vx: number, vy: number, vz: number, mesh: THREE.Object3D }>} */
    orbs: [],
    /** @type {Array<{ x: number, z: number, snapped: boolean, mesh: THREE.Object3D }>} */
    cables: [],
    trainZ: 82,
    trainCd: 5.5,
    trainWarned: false,
    trainActive: false,
    trainRamCd: 0,
    rationActive: false,
    rationX: 0,
    rationZ: 0,
    seawallOpen: false,
    /** @type {{ x:number, z:number, hw:number, hd:number } | null} */
    seawallCollider: null,
    freedPens: new Set(),
    gantryAngle: 0,
    broilerSurgeTimer: 0,
    turretWarnTimer: 0,
    turretTx: 0,
    turretTz: 0,
    hatchBeacon: null,
    cruiserCd: 5.0,
    cruiserWarnT: 0,
    cruiserTx: 0,
    cruiserTz: 0,
    overpressurePhase: false,
    flareCd: 0,
    flareWarnT: 0,
    flareTx: 0,
    flareTz: 0,
    ambientShellT: 3.5,
    flensingCd: new WeakMap(),
    switchCd: 0,
    valveCd: 0,
    lockdownFlashed: false,
    beamAcc: 0,
    relayEmpUsed: false,
    sumpVented: false,
    cableSnapped: false,
    trainDerailed: false,
    valveSurged: false,
    valveUsed: false,
    flareUsed: false,
    broilerSurged: false,
    rationHealFlash: 0,
  };
  mgr.campSet = st;

  if (arenaId === 'atoll_proving_ground') {
    const b = new Builder(SET_PAL);
    b.inlineGlow = true;
    b.cyl('concreteDark', 2.6, 3.2, 1.6, 10, 0, 0.8, 0);
    b.gtorus('cryoCyan', 1.8, 3.6, 0.2, 0, 0.22, 0, Math.PI * 0.5, 0, 0, 16);
    b.cyl('steel', 0.55, 1.0, 17.6, 8, 0, 9.6, 0);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      b.box('steel', 0.3, 9.2, 0.3, Math.cos(a) * 1.65, 5.2, Math.sin(a) * 1.65, Math.sin(a) * 0.26, 0, -Math.cos(a) * 0.26);
    }
    b.cyl('steel', 2.0, 0.5, 0.65, 10, 0, 15.8, 1.25, 0.65, 0, 0);
    b.flex(6.0);
    b.gtorus('cryoCyan', 2.0, 2.5, 0.26, 0, 17.6, 0, Math.PI * 0.5, 0, 0, 14);
    b.flex(5.0);
    b.gball('lanternGold', 2.2, 1.15, 1, 0, 20.0, 0);
    b.flex(0);
    st.heroMesh = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.heroMesh);
  } else if (arenaId === 'coastal_agro_port') {
    // Full-width Glowing Seawall Cryo Force-Gate at `Z = 14.5` (north of the 4 Seawall Gates at `Z = 20.5`) so Zone A cannot be bypassed!
    const gb = new Builder(SET_PAL);
    gb.inlineGlow = true;
    gb.gbox('cryoCyan', 1.75, 168.0, 7.6, 0.9, 0, 4.2, 0);
    gb.box('craneYellow', 170.0, 0.5, 1.3, 0, 8.2, 0);
    for (const px of [-68, -36, 36, 68]) {
      gb.box('steel', 2.0, 9.2, 2.0, px, 4.6, 0);
      gb.gball('cryoCyan', 2.0, 0.65, 0, px, 9.5, 0);
    }
    st.heroMesh = gb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.heroMesh.position.set(0, 0, 14.5);
    mgr.group.add(st.heroMesh);
    st.seawallCollider = { x: 0, z: 14.5, hw: 86.0, hd: 1.8 };
    if (mgr.city?.campaignMode === false) {
      st.seawallOpen = true;
      st.heroMesh.visible = false;
    } else {
      mgr.city.staticColliders.push(st.seawallCollider);
    }

    for (let i = 0; i < 2; i++) {
      const ob = new Builder(SET_PAL);
      ob.inlineGlow = true;
      ob.gball('cryoCyan', 2.1, 1.35, 1, 0, 0, 0);
      const mesh = ob.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      mesh.visible = false;
      mgr.group.add(mesh);
      st.orbs.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, mesh });
    }
    // 2 Origin-Centered Pressurized Cryo-Manifold Valves along the Twin Pipelines (`(±16.5, 3.5)`) -> `[F / HIT]` vent blast!
    for (const vx of [-16.5, 16.5]) {
      const vb = new Builder(SET_PAL);
      vb.inlineGlow = true;
      vb.cyl('steel', 1.8, 2.2, 2.2, 10, 0, 1.1, 0);
      vb.gtorus('cryoCyan', 1.95, 2.45, 0.24, 0, 2.4, 0, Math.PI * 0.5, 0, 0, 14);
      vb.gball('cryoWhite', 1.9, 0.85, 0, 0, 3.1, 0);
      const vm = vb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      vm.position.set(vx, 0, 3.5);
      mgr.group.add(vm);
      st.valveMeshes.push(vm);
    }
    st.auxMesh = st.valveMeshes[0] || null;
  } else if (arenaId === 'subterranean_hatchery') {
    const b = new Builder(SET_PAL);
    b.inlineGlow = true;
    b.cyl('ironBlack', 3.4, 4.0, 1.6, 12, 0, 0.8, 0);
    b.cyl('steel', 0.85, 1.35, 13.8, 10, 0, 7.6, 0);
    b.gtorus('sapGreen', 1.95, 3.3, 0.34, 0, 2.0, 0, Math.PI * 0.5, 0, 0, 18);
    b.gtorus('sapGreen', 1.95, 2.3, 0.26, 0, 11.2, 0, Math.PI * 0.5, 0, 0, 16);
    b.flex(6.0);
    b.gball('domeGlow', 2.2, 1.55, 1, 0, 15.6, 0);
    b.flex(0);
    st.heroMesh = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.heroMesh);
  } else if (arenaId === 'dmz_strait_bridge') {
    for (const sx of [-21.5, 21.5]) {
      const cb = new Builder(SET_PAL);
      cb.inlineGlow = true;
      cb.gbox('neonAmber', 1.85, 0.55, 0.55, 50.0, 0, 0, 0);
      cb.gball('cryoCyan', 2.0, 0.9, 0, 0, 0, -24.5);
      cb.gball('cryoCyan', 2.0, 0.9, 0, 0, 0, 24.5);
      cb.box('steel', 0.35, 21.8, 0.35, 0, -10.9, -14.0);
      cb.box('steel', 0.35, 21.8, 0.35, 0, -10.9, 14.0);
      cb.gtorus('neonAmber', 1.9, 2.3, 0.24, 0, -21.75, -14.0, Math.PI * 0.5, 0, 0, 14);
      cb.gtorus('neonAmber', 1.9, 2.3, 0.24, 0, -21.75, 14.0, Math.PI * 0.5, 0, 0, 14);
      const mesh = cb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      mesh.position.set(sx, 22.0, 0);
      mgr.group.add(mesh);
      st.cables.push({ x: sx, z: 0, snapped: false, mesh });
    }
    const fb = new Builder(SET_PAL);
    fb.inlineGlow = true;
    for (const [fx, fz] of [[-6.2, -11.5], [6.2, -11.5], [-6.2, 11.5], [6.2, 11.5]]) {
      fb.cyl('ironBlack', 0.9, 1.2, 2.2, 8, fx, 1.1, fz);
      fb.flex(5.0);
      fb.gball('lanternRed', 2.0, 0.72, 0, fx, 2.6, fz);
      fb.flex(0);
    }
    st.auxMesh = fb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.auxMesh);
  } else if (arenaId === 'capital_processing_citadel') {
    // Full 64u Sweeping Amber Rotary Broiler Gantry Arm (`r = 32u`, sweeping straight across all 4 Tesla substations!)
    const gb = new Builder(SET_PAL);
    gb.inlineGlow = true;
    gb.cyl('ironBlack', 1.8, 2.2, 2.6, 10, 0, 1.3, 0);
    gb.box('rustRed', 64.0, 1.2, 1.6, 0, 2.8, 0);
    gb.gbox('lanternGold', 2.1, 63.0, 0.65, 0.85, 0, 2.2, 0);
    gb.gbox('neonAmber', 1.65, 63.6, 0.14, 3.4, 0, 0.14, 0);
    gb.gball('lanternRed', 2.0, 1.1, 0, -31.8, 2.5, 0);
    gb.gball('lanternRed', 2.0, 1.1, 0, 31.8, 2.5, 0);
    st.heroMesh = gb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.heroMesh.position.set(0, 0.2, 0);
    mgr.group.add(st.heroMesh);
  } else if (arenaId === 'wasteland_ark_railyard') {
    const tb = new Builder(SET_PAL);
    tb.inlineGlow = true;
    for (let c = 0; c < 3; c++) {
      const cz = c * 11.2;
      tb.rbox('hullDark', 5.2, 4.4, 9.8, 0, 2.5, cz, 0.25);
      tb.box('craneYellow', 5.35, 0.45, 9.9, 0, 1.2, cz);
      tb.gbox('domeGlow', 1.85, 5.4, 0.85, 7.6, 0, 3.2, cz);
      if (c > 0) tb.box('ironBlack', 3.4, 3.4, 1.6, 0, 2.4, cz - 5.6);
    }
    // Armored Ark Locomotive Cowcatcher Plow, Cab Visor, Rooftop Pantograph & Twin Headlamps
    tb.tbox('steel', 5.1, 2.3, 3.2, 0.25, 0.35, 0, 1.45, -6.1);
    tb.gbox('cryoCyan', 2.0, 3.6, 0.65, 0.4, 0, 3.85, -4.85);
    tb.box('steel', 0.22, 1.35, 0.22, -0.8, 5.05, 0, 0.28, 0, 0);
    tb.box('steel', 0.22, 1.35, 0.22, 0.8, 5.05, 0, -0.28, 0, 0);
    tb.box('steel', 3.4, 0.24, 0.32, 0, 5.62, 0);
    tb.flex(6.0);
    tb.gball('neonAmber', 2.35, 0.62, 0, -1.65, 2.55, -5.05);
    tb.gball('neonAmber', 2.35, 0.62, 0, 1.65, 2.55, -5.05);
    tb.gball('cryoCyan', 2.4, 1.05, 1, 0, 2.95, -5.2);
    tb.flex(0);
    st.heroMesh = tb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.heroMesh.visible = false;
    mgr.group.add(st.heroMesh);

    const rb = new Builder(SET_PAL);
    rb.inlineGlow = true;
    rb.rbox('sapGreen', 3.4, 2.6, 3.4, 0, 1.3, 0, 0.2);
    rb.gbox('domeGlow', 2.0, 3.6, 0.55, 0.55, 0, 1.4, 0);
    rb.gbox('domeGlow', 2.0, 0.55, 0.55, 3.6, 0, 1.4, 0);
    st.auxMesh = rb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.auxMesh.visible = false;
    mgr.group.add(st.auxMesh);
    for (const sx of [-12.5, 12.5]) {
      const swb = new Builder(SET_PAL);
      swb.inlineGlow = true;
      swb.box('concreteDark', 2.2, 2.0, 2.2, 0, 1.0, 0);
      swb.gbox('neonAmber', 1.9, 1.5, 0.45, 2.4, 0, 1.4, 0);
      const sm = swb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      sm.position.set(sx, 0, 0);
      mgr.group.add(sm);
      st.switchMeshes.push(sm);
    }
    st.auxMesh2 = st.switchMeshes[0] || null;
  } else if (arenaId === 'green_ark_blastgates') {
    const beamGeo = new THREE.CylinderGeometry(0.85, 1.28, 1.0, 10, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x90fff6).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    for (let i = 0; i < 2; i++) {
      const bm = new THREE.Mesh(beamGeo, beamMat);
      bm.visible = false;
      bm.frustumCulled = false;
      mgr.group.add(bm);
      st.beams.push(bm);
    }
    const hb = new Builder(SET_PAL);
    hb.inlineGlow = true;
    hb.gtorus('sapGreen', 2.1, 4.6, 0.35, 0, 0.45, 0, Math.PI * 0.5, 0, 0, 20);
    hb.gcyl('domeGlow', 1.85, 1.8, 2.4, 18.0, 10, 0, 9.2, 0);
    st.hatchBeacon = hb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.hatchBeacon.position.set(38.0, 0, -61.0);
    st.hatchBeacon.visible = false;
    mgr.group.add(st.hatchBeacon);
    // C7 Geothermal Surge Valve pedestal built at local origin and positioned at `(0, 0, -14)` so scale changes never teleport!
    const vb = new Builder(SET_PAL);
    vb.inlineGlow = true;
    vb.cyl('concreteDark', 2.0, 2.5, 1.3, 10, 0, 0.65, 0);
    vb.gtorus('cryoCyan', 1.85, 2.2, 0.22, 0, 1.45, 0, Math.PI * 0.5, 0, 0, 14);
    vb.gball('domeGlow', 2.0, 0.9, 0, 0, 2.2, 0);
    st.auxMesh2 = vb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    st.auxMesh2.position.set(0, 0, -14.0);
    mgr.group.add(st.auxMesh2);
  }
}

/** Unified building-down check matching `countDemolishedBuildings` (`55%` stage-2) so C2/C3/C5/C7 setpieces stay in sync! @param {any} b */
export function isCampBldDown(b) {
  if (!b) return true;
  if (b.destroyed) return true;
  const cells = b.cells || [];
  if (!cells.length) return false;
  let br = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i].stage >= 2) br++;
  return br >= Math.max(1, Math.ceil(cells.length * 0.55));
}

/** @param {any} b */
export function isPylonCracked(b) {
  if (!b) return false;
  if (b.destroyed) return true;
  const cells = b.cells || [];
  if (!cells.length) return false;
  let br = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i].stage >= 1) br++;
  return br >= Math.max(1, Math.ceil(cells.length * 0.35));
}

/** @param {any} mgr @param {any} f @param {string} label @param {number} clockTime */
export function rewardHazardEvade(mgr, f, label, clockTime) {
  if (clockTime - (f._lastEvadeRewardAt || -9) < 0.28) return;
  f._lastEvadeRewardAt = clockTime;
  f.evadeCount = (f.evadeCount || 0) + 1;
  f.parryCount = (f.parryCount || 0) + 1;
  f.stamina = Math.min(f.spec.maxStamina, f.stamina + 18);
  f.boil = clamp(f.boil + 18 * TUNE.boilMul, 0, 100);
  f.riposteTimer = Math.max(f.riposteTimer, 1.35);
  f.parryFlashTimer = Math.max(f.parryFlashTimer, 0.34);
  f.lastEvent = 'PERFECT EVADE';
  f.lastEventTime = clockTime;
  f.hitSeq = (f.hitSeq || 0) + 1;
  f.lastHitPopup = { dmg: 0, outcome: 'perfect_evade', mitPct: 100, lateMs: 0, relSigned: 0 };
  mgr.fx?.ring?.(f.x, f.z, 1.6, 10.2, 0x8ef8ff, 0.36);
  mgr.pixel?.triggerFlash?.(0.14, 0xc8ffff);
  mgr.audio?.playPerfectBrace?.();
  mgr.onCallout?.('PERFECT EVADE!', `${f.spec.name} Dodged ${label} (+18 Boil)!`, '#8ef8ff');
}

/** @param {any} mgr */
export function resetCampaignSetpieces(mgr) {
  const st = mgr.campSet;
  if (!st) return;
  st.cd = 0;
  st.pulseTimer = 0;
  st.pylonWarnTimer = 0;
  st.pylonTarget = null;
  st.gantryHitCd = 0;
  st.gantryHitMap = new WeakMap();
  st.turretTarget = null;
  st.railSlamCd = new WeakMap();
  st.trainHitMap = new WeakMap();
  st.trainZ = 82;
  st.trainCd = 5.5;
  st.trainWarned = false;
  st.trainActive = false;
  st.trainDerailT = 0;
  st.trainRamCd = 0;
  st.rationActive = false;
  st.seawallOpen = false;
  st.freedPens.clear();
  st.gantryAngle = 0;
  st.broilerSurgeTimer = 0;
  st.turretWarnTimer = 0;
  st.cruiserCd = 5.0;
  st.cruiserWarnT = 0;
  st.overpressurePhase = false;
  st.flareCd = 0;
  st.flareWarnT = 0;
  st.ambientShellT = 3.5;
  st.flensingCd = new WeakMap();
  st.switchCd = 0;
  st.valveCd = 0;
  st.lockdownFlashed = false;
  st.beamAcc = 0;
  st.relayEmpUsed = false;
  st.sumpVented = false;
  st.cableSnapped = false;
  st.trainDerailed = false;
  st.valveSurged = false;
  st.valveUsed = false;
  st.flareUsed = false;
  st.broilerSurged = false;
  st.rationHealFlash = 0;
  st.brokenManifolds.clear();
  st.flareCaller = null;
  for (const vm of st.valveMeshes || []) { vm.scale.setScalar(1); vm.visible = st.arenaId === 'coastal_agro_port'; }
  for (const sm of st.switchMeshes || []) { sm.scale.setScalar(1); sm.visible = st.arenaId === 'wasteland_ark_railyard'; }
  if (st.auxMesh) st.auxMesh.scale.setScalar(1);
  if (st.auxMesh2) st.auxMesh2.scale.setScalar(1);
  if (st.auxMesh2) st.auxMesh2.visible = st.arenaId === 'wasteland_ark_railyard' || st.arenaId === 'green_ark_blastgates';
  if (st.auxMesh) st.auxMesh.visible = st.arenaId === 'coastal_agro_port' || st.arenaId === 'dmz_strait_bridge';
  if (st.heroMesh && st.arenaId === 'coastal_agro_port') {
    const autoOpen = mgr.city?.campaignMode === false;
    st.seawallOpen = autoOpen;
    st.heroMesh.visible = !autoOpen;
    st.heroMesh.position.y = 0;
    st.heroMesh.scale.y = 1;
    st.heroMesh.rotation.x = 0;
    if (autoOpen && st.seawallCollider) {
      const idx = mgr.city.staticColliders.indexOf(st.seawallCollider);
      if (idx >= 0) mgr.city.staticColliders.splice(idx, 1);
    } else if (st.seawallCollider && !mgr.city.staticColliders.includes(st.seawallCollider)) {
      mgr.city.staticColliders.push(st.seawallCollider);
    }
  }
  if (st.heroMesh && st.arenaId === 'capital_processing_citadel') st.heroMesh.visible = true;
  if (st.heroMesh && st.arenaId === 'wasteland_ark_railyard') {
    st.heroMesh.visible = false;
    st.heroMesh.rotation.set(0, 0, 0);
  }
  if (st.auxMesh) st.auxMesh.visible = st.arenaId === 'coastal_agro_port' || st.arenaId === 'dmz_strait_bridge';
  if (st.hatchBeacon) st.hatchBeacon.visible = false;
  st._skBreaks = 0;
  st._cruiserAnnounced = false;
  st._seawallFallT = 0;
  st.trainLanded = false;
  st.passHitBosses = 0;
  st.cruiserWarnT = 0;
  mgr.fx?.setTelegraph?.(3, false, 0, 0, 0, 0, 'target', 0, 0);
  mgr._beamFxT = -9;
  for (const o of st.orbs) { o.active = false; o.mesh.visible = false; }
  for (const c of st.cables) { c.snapped = false; c.respawnT = 0; c._seenCracked = 0; c.mesh.visible = true; }
  for (const bm of st.beams) bm.visible = false;
}

/** @param {any} mgr @param {any} st @param {number} clockTime */
export function onC2SeawallBreach(mgr, st, clockTime) {
  mgr.pixel?.heroLight?.position?.set(0, 18, -28);
  for (const bx of [-44, -22, 0, 22, 44]) {
    mgr.fx.ring(bx, 14.5, 1.5, 11.0, 0x7ef6ff, 0.52);
    mgr.fx.burst(bx, 4.2, 14.5, { count: 10, colors: [0x7ef6ff, 0xffffff], speed: 18, size: 0.56, life: 0.48 });
  }
  emitSetpieceBreakFx(mgr, 0, 14.5, 4.5, 'seawall_gate', 0x6ef4ff, 'SEAWALL SHATTERED!!', { debCount: 12, girderCount: 4, shake: 1.25, rumble: 1.1 });
  mgr.audio?.playObjectiveDemolished?.('seawall_gate', 0, 14.5);
  for (const px of [-16.5, 16.5]) {
    for (const pz of [12.0, -2.0, -16.0]) {
      mgr.fx.ring(px, pz, 1.2, 8.5, 0x7ef6ff, 0.48);
      mgr.hazards.spawn('frost', px, pz, 4.8, 8.0, -1);
    }
    mgr.fx.burst(px, 4.5, -2.0, { count: 14, colors: [0x8ef8ff, 0xffffff], speed: 18, size: 0.62, life: 0.48 });
  }
  mgr.onCallout?.('SEAWALL BREACHED — CRYO JETS FIRED!', 'Step into Zone B & vent Cryo-Manifolds [F] toward the Reactors!', '#7ef6ff');
}

/** @param {any} mgr @param {any} st @param {any[]} roster @param {number} clockTime */
export function stepC5PitEruption(mgr, st, roster, clockTime) {
  for (const f of roster) {
    if (!f?.isAlive || Math.hypot(f.x, f.z) >= 15.5) continue;
    const hitPit = f.phase === 'toppled' || Math.hypot(f.knockVx || 0, f.knockVz || 0) > 8.5;
    if (!hitPit) continue;
    const last = st.flensingCd.get(f) ?? -99;
    if ((mgr.clock || 0) - last < 3.5) continue;
    st.flensingCd.set(f, mgr.clock || 0);
    if (isFighterEvading(f)) {
      rewardHazardEvade(mgr, f, 'Flensing Grate', clockTime);
      continue;
    }
    const pusher = roster.find((r) => r?.isAlive && r !== f && Math.hypot(r.x - f.x, r.z - f.z) < 26);
    if (pusher) pusher.boil = clamp((pusher.boil || 0) + 14, 0, 100);
    const surge = (st.broilerSurgeTimer || 0) > 0;
    mgr.fx.ring(f.x, f.z, 1.5, surge ? 14.0 : 11.5, 0xff6a38, 0.52);
    mgr.fx.burst(f.x, 3.5, f.z, { count: surge ? 22 : 16, colors: [0xff7838, 0xffd24c, 0xffffff], speed: 18, size: 0.65, life: 0.48 });
    mgr.audio?.playMaterialDestruction?.('broiler_gantry', 1.0, f.x, f.z);
    mgr.audio?.playCollapse?.(0.95, f.x, f.z);
    emitEnvImpactFx(mgr, f.x, f.z, {
      hex: 0xff6a38,
      scar: 'scorch',
      scarR: surge ? 6.8 : 5.2,
      lightH: 5.5,
      lightI: surge ? 1.85 : 1.4,
      pulse: surge ? 1.15 : 0.9,
      sw: 0.03,
      propR: 11.0,
      debR: 12.0,
    });
    f.receiveHit({ damage: surge ? 75 : 55, armorDamage: surge ? 40 : 30, balanceDamage: 22, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: 0, clockTime });
    mgr.onCallout?.('FLENSING PIT ERUPTION!', `${f.spec.name} crashed onto the molten slaughter grate!`, '#ff8844');
  }
}

/**
 * Shared environmental impact payoff for setpieces, artillery & crane/shuttle/valve strikes.
 * @param {any} mgr @param {number} x @param {number} z @param {any} c
 */
export function emitEnvImpactFx(mgr, x, z, c) {
  if (!mgr) return;
  if (c.dmgR) mgr.city?.damageArea?.(x, z, c.dmgR, c.dmgTier || 2, c.dmgAmt || 80, c.slot ?? -1);
  if (c.propR) mgr.city?.crushStreetPropsAt?.(x, z, c.propR, c.punter || null, c.dx || 0, c.dz || 0);
  if (c.debR) mgr.city?.debris?.scatterAt?.(x, z, c.dx || 0, c.dz || 0, c.debR, 1.05);
  if (c.scar) mgr.fx?.spawnScar?.(x, z, 0, c.scarR || 5.0, c.scar);
  if (c.dust) mgr.fx?.dustPlume?.(x, z, c.dust, (c.dust || 6) + 2);
  if (c.hex) mgr.pixel?.pulseWorldLight?.(x, c.lightH || 6.0, z, c.hex, c.lightI || 1.35);
  if (c.sw) mgr.pixel?.triggerShockwave?.(mgr._swPos?.set?.(x, 3.5, z) || { x, y: 3.5, z }, c.sw);
  if (c.pulse) mgr.camera?.addDestructionPulse?.(x, z, c.pulse, c.pulse * 0.9, 1.4, 0.009) ?? mgr.camera?.addShake?.(c.pulse);
  if (c.mat) mgr.audio?.playMaterialDestruction?.(c.mat, 0.95, x, z);
}

/**
 * Throttle continuous breath-beam chip FX/debris on destructible setpieces to <= ~5.5 Hz.
 * @param {any} mgr @param {number} dmg
 */
export function canEmitSetpieceBeamFx(mgr, dmg) {
  if (dmg >= 16) return true;
  const clk = mgr?.clock || 0;
  if (clk - (mgr._beamFxT ?? -9) < 0.18) return false;
  mgr._beamFxT = clk;
  return true;
}

/**
 * Shared heavy ground-touchdown slam payoff for derailed trains & fallen centerpieces.
 * @param {any} mgr @param {number} x @param {number} z @param {number} hex @param {string} matKind @param {number} [rad=9.5]
 */
export function emitSetpieceTouchdownFx(mgr, x, z, hex, matKind, rad = 9.5) {
  if (!mgr) return;
  mgr.audio?.playSlabSlam?.(3, x, z, matKind);
  mgr.fx?.dustPlume?.(x, z, 14, Math.max(12, rad));
  mgr.fx?.ring?.(x, z, 2.0, rad * 1.55, hex, 0.56);
  mgr.fx?.spawnScar?.(x, z, 0, Math.min(8.5, rad * 0.6), 'crater');
  mgr.pixel?.pulseWorldLight?.(x, 6.0, z, hex, 1.35);
  mgr.pixel?.triggerShockwave?.(mgr._swPos?.set?.(x, 3.0, z) || { x, y: 3.0, z }, 0.028);
  mgr.camera?.addDestructionPulse?.(x, z, 1.05, 0.85, 1.3, 0.01) ?? mgr.camera?.addShake?.(0.95);
  mgr.city?.crushStreetPropsAt?.(x, z, rad, null);
  mgr.city?.debris?.scatterAt?.(x, z, 0, 1, rad, 1.3);
}

/**
 * Reset all Skirmish & shared hero centerpiece state cleanly on arena reset.
 * @param {any} mgr
 */
export function resetArenaSetpiecesState(mgr) {
  resetCampaignSetpieces(mgr);
  mgr._brokenTorii.clear();
  mgr._foghornAnnounced = false;
  mgr._splashCd = new WeakMap();
  mgr._lighthouseDown = false;
  mgr.craneCrownLanded = false;
  mgr.treeCrownLanded = false;
  mgr.wokLanded = false;
  mgr.trainLanded = false;
  mgr.craneBreakerSlot = -1;
  mgr.treeBreakerSlot = -1;
  for (const r of [mgr.craneRoot, mgr.worldTree, mgr.dragonWok]) if (r) r._dStage = 0;
  for (const oc of mgr.city?.setpieceOccluders || []) if (typeof oc.baseH === 'number') oc.h = oc.baseH;
  mgr.clock = 0;
  mgr.interactionsCount = 0;
  mgr.reactorVentCd = 0;
  mgr.reactorOverchargeT = 0;
  mgr.foghornTimer = 8.0;
  mgr.trainX = -68;
  mgr.trainDir = 1;
  mgr.trainDerailedTimer = 0;
  mgr.trainDerailDur = 15.0;
  if (mgr.trainMesh) {
    mgr.trainMesh.visible = true;
    mgr.trainMesh.position.set(mgr.trainX, 15.2, -19.8);
    mgr.trainMesh.rotation.set(0, 0, 0);
  }
  for (const ob of mgr.obelisks) { ob.cd = 0; ob.hp = 130; ob.broken = false; }
  mgr.craneHp = 240; mgr.craneCollapsed = false;
  if (mgr.craneRoot) { mgr.craneRoot.position.set(0, 0, 0); mgr.craneRoot.rotation.set(0, 0, 0); }
  mgr.freighterHp = 190; mgr.freighterBroken = false;
  mgr.tankerHp = 140; mgr.tankerBroken = false;
  mgr.jibYaw = 0.35; mgr.jibSpinVel = 0.28;
  mgr.pendSwing = 0.12; mgr.pendCooldown = 0; mgr._pendSender = null;
  mgr.shipRockTimer = 0; mgr.shipCatapultCd = 0;
  for (const c of mgr.tumblingCargo) { c.active = false; c.mesh.visible = false; }
  mgr.treeHp = 240; mgr.treeCollapsed = false;
  if (mgr.worldTree) { mgr.worldTree.position.set(0, 0, 0); mgr.worldTree.rotation.set(0, 0, 0); }
  mgr.treeShake = 0; mgr.treeDropCd = 0;
  for (const orb of mgr.nectarOrbs) { orb.active = false; orb.mesh.visible = false; }
  for (const pod of mgr.snapPods) { pod.shutTimer = 0; pod.hp = 90; pod.broken = false; pod._warned = false; pod.root.visible = true; }
  for (const sp of mgr.sporePods) { sp.cd = 0; sp.hp = 160; sp.broken = false; sp.mesh.visible = true; sp.mesh.scale.setScalar(1); }
  mgr.wokHp = 240; mgr.wokCollapsed = false;
  if (mgr.dragonWok) { mgr.dragonWok.position.set(0, 0, 0); mgr.dragonWok.rotation.set(0, 0, 0); mgr.dragonWok.scale.setScalar(1); }
  mgr.wokEruptCd = 0; mgr.wokRingShake = 0;
  for (const fl of mgr.waterFloaters) { fl.broken = false; fl.hp = 65; fl.regrowT = 0; fl.mesh.visible = true; }
  for (const rk of mgr.fireworkRacks) { rk.cd = 0; rk.mesh.visible = true; rk.mesh.scale.set(1, 1, 1); }
  for (const r of mgr.rockets) { r.active = false; r.mesh.visible = false; }
}

/** Resolve breaker attribution on Skirmish C5/C7 Nursery Pens.
 * @param {any} mgr @param {any} b @param {any[]} roster @param {any} player */
export function resolveSkirmishPenBeneficiary(mgr, b, roster, player) {
  if (mgr.city?.campaignMode !== false) return player;
  const sl = b._lastBreakerSlot;
  return (typeof sl === 'number' && sl >= 0 ? roster.find((f) => f?.slot === sl) : null) ||
    roster.find((f) => f?.isAlive && Math.hypot(f.x - b.x, f.z - b.z) < 28) ||
    player;
}

/** Normalized radial knockback away from `(ox, oz)`.
 * @param {number} vx @param {number} vz @param {number} ox @param {number} oz @param {number} force */
export function radialKnock(vx, vz, ox, oz, force) {
  const dx = vx - ox;
  const dz = vz - oz;
  const d = Math.hypot(dx, dz) || 1;
  return { x: (dx / d) * force, z: (dz / d) * force };
}

/** Step companion/minion chase-to-pounce lunge & remote facility demolition.
 * @param {any} m @param {any} city @param {number} dt @returns {number} */
/** Emit bursts, crater scar, material destruction audio, and subtle camera shake for Pip/minions ramming a facility.
 * @param {any} city @param {any} fx @param {any} audio @param {number} x @param {number} z @param {number} yaw @param {string} matKind */
export function emitMinionFacilityRamFx(city, fx, audio, x, z, yaw, matKind = 'concrete') {
  fx?.burst?.(x, 3.6, z, { count: 12, colors: [0xffd866, 0xff9438, 0xffffff], speed: 17, size: 0.56, life: 0.45 });
  fx?.dustPlume?.(x, z, 7, 8.5);
  fx?.spawnScar?.(x, z, yaw, 5.2, 'crater');
  audio?.playMaterialDestruction?.(matKind, 0.88, x, z);
  audio?.playSlabSlam?.(1, x, z, matKind);
  city?._camera?.addDestructionPulse?.(x, z, 0.38, 0.28, 0.5, 0.004);
}

/** Strike nearby buildings during a minion melee swing and emit sparks, SFX & owner Boil on breach.
 * @param {any} city @param {any} fx @param {any} audio @param {any} atk @param {number} sinY @param {number} cosY */
export function strikeMinionCityTarget(city, fx, audio, atk, sinY, cosY) {
  if (typeof city?.strikeBuildingAt !== 'function') return;
  const mTier = atk._syncPounceActive || atk.campaignTeam === 'ally' ? 2 : 1;
  const sx = atk.x + sinY * 3.1;
  const sz = atk.z + cosY * 3.1;
  const bHit = city.strikeBuildingAt(sx, 3.8, sz, 2.8, mTier, 26, sinY, cosY, atk.owner ? atk.owner.slot : -1);
  if (bHit?.hits > 0) {
    fx?.burst?.(sx, 3.4, sz, { count: bHit.breached > 0 ? 7 : 4, colors: [0xffd866, 0xffffff], speed: 11, size: 0.36, life: 0.32 });
    audio?.playMaterialDestruction?.(bHit.matKind || 'concrete', bHit.breached > 0 ? 0.72 : 0.48, sx, sz);
    if (bHit.breached > 0 && atk.owner?.isAlive) {
      atk.owner.boil = clamp(atk.owner.boil + 2 * TUNE.boilMul, 0, 100);
    }
  }
}

export function stepMinionPounceChase(m, city, dt) {
  m._pounceChaseT -= dt;
  const dx = m._pounceTarget.x - m.x;
  const dz = m._pounceTarget.z - m.z;
  const dist = Math.hypot(dx, dz) || 0.01;
  m.yaw = Math.atan2(dx, dz);
  if (dist <= 12.5 || m._pounceChaseT <= 0) {
    m._pounceChaseT = 0;
    if (dist <= 13.5 && m._pounceDemolish && m.owner) {
      m._pounceDemolish = false;
      const tx = m._pounceTarget.x;
      const tz = m._pounceTarget.z;
      const matKind = m._pounceTarget.kind || 'concrete';
      city?.damageArea?.(tx, tz, 7.5, 2, 95, m.owner.slot);
      emitMinionFacilityRamFx(city, city?.fx, city?._audio, tx, tz, m.yaw, matKind);
    }
    m._pounceDemolish = false;
    m._pounceTarget = null;
    if (dist > 13.5) { m._syncPounceActive = false; return 0; }
    m.vx = (dx / dist) * 32.0;
    m.vz = (dz / dist) * 32.0;
    m.phase = 'active';
    m.phaseTime = 0;
    m.phaseDur = m.spec.activeDur * 1.45;
    m.strikeDealt = false;
    m.slashSpawned = false;
    return 0;
  }
  const spd = 36.0;
  m.x += (dx / dist) * spd * dt;
  m.z += (dz / dist) * spd * dt;
  return spd;
}

/** Resolve minion body-to-city collision and keep minions cleanly outside central setpieces & unopened C2 seawall.
 * @param {any} m @param {any} city */
export function resolveMinionCenterpieceAndSlide(m, city) {
  const isLunging = m.phase === 'active';
  m._bodyProxy.x = m.x;
  m._bodyProxy.z = m.z;
  m._bodyProxy.radius = m.spec.radius * (m._isEliteAlpha ? 1.32 : 1.0);
  city.resolveBody(m._bodyProxy, isLunging ? 2 : 1, isLunging ? 34 : 10, m.owner || null);
  m.x = m._bodyProxy.x;
  m.z = m._bodyProxy.z;
  const aid = city?.arenaId;
  const sp = city?.arenaEnv?.setpieces;
  const cs = sp?.campSet;
  const cr =
    aid === 'eden_domes' && !sp?.treeCollapsed ? 5.6
    : aid === 'harbor_pier' && !sp?.craneCollapsed ? 5.2
    : aid === 'lantern_market' && !sp?.wokCollapsed ? 7.8
    : aid === 'downtown_bayfront' ? 6.2
    : aid === 'atoll_proving_ground' || aid === 'subterranean_hatchery' ? 5.2 : 0;
  if (cr > 0) {
    const d = Math.hypot(m.x, m.z) || 0.1;
    const minR = cr + (m.spec?.radius || 2.0);
    if (d < minR) { m.x = (m.x / d) * minR; m.z = (m.z / d) * minR; }
  }
  const mr = m._bodyProxy.radius || 2.0;
  if (aid === 'coastal_agro_port' && cs && !cs.seawallOpen && Math.abs(m.x) < 86.0 + mr && Math.abs(m.z - 14.5) < 1.8 + mr) {
    m.z = m.z >= 14.5 ? 16.3 + mr : 12.7 - mr;
  }
}

/** Apply Eden Spore-Pod rupture AoE with evade reward & normalized radial knockback.
 * @param {any} mgr @param {any} sp @param {any} breaker */
export function hitEdenSporeRoster(mgr, sp, breaker) {
  for (const v of mgr._lastRoster || []) {
    if (!v?.isAlive || v === breaker || Math.hypot(v.x - sp.x, v.z - sp.z) > 13.5 + v.spec.radius) continue;
    if (isFighterEvading(v)) { rewardHazardEvade(mgr, v, 'Spore-Burst', mgr.clock || 0); continue; }
    v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.2);
    const rk = radialKnock(v.x, v.z, sp.x, sp.z, 12);
    v.receiveHit?.({ damage: 44, armorDamage: 20, balanceDamage: 22, knockX: rk.x, knockZ: rk.z, attackerX: sp.x, attackerZ: sp.z, clockTime: mgr.clock || 0 });
  }
}

/** Handle Skirmish cable respawn and per-pylon-crack auto-snap without 24s infinite ghost loops.
 * @param {any} mgr @param {any} st @param {any} c @param {number} dt @param {any[]} roster @param {any} player @param {number} clockTime @param {Function} snapFn */
export function stepC4CableCheck(mgr, st, c, dt, roster, player, clockTime, snapFn) {
  const pylons = mgr.city.buildings.filter((/** @type {any} */ b) => b.kind === 'suspension_pylon' && Math.sign(b.x) === Math.sign(c.x));
  const crackedList = pylons.filter((/** @type {any} */ b) => isPylonCracked(b));
  if (c.snapped) {
    if (mgr.city?.campaignMode === false && c.respawnT > 0 && crackedList.length < pylons.length) {
      c.respawnT -= dt;
      if (c.respawnT <= 0) {
        c.snapped = false;
        c.mesh.visible = true;
        mgr.fx.ring(c.x, 0, 1.5, 9.0, 0xffd258, 0.48);
      }
    }
    return;
  }
  if (crackedList.length > (c._seenCracked || 0)) {
    c._seenCracked = crackedList.length;
    const cp = crackedList[crackedList.length - 1];
    const isCam4 = mgr.city?.campaignMode !== false;
    const sl = typeof cp._lastBreakerSlot === 'number' && cp._lastBreakerSlot >= 0 ? roster.find((f) => f.slot === cp._lastBreakerSlot) || (isCam4 ? player : null) : (isCam4 ? player : null);
    snapFn(mgr, c, sl, roster, clockTime);
  }
}

/** Step C6 derailed Ark Shuttle tumbling physics and touchdown slam FX.
 * @param {any} mgr @param {any} st @param {number} dt */
export function stepC6TrainDerailFall(mgr, st, dt) {
  if (st.trainDerailT <= 0 || !st.heroMesh) return;
  st.trainDerailT = Math.max(0, st.trainDerailT - dt);
  const fall = 0.9 - st.trainDerailT;
  st.heroMesh.position.set(fall * 8.5, Math.max(-1.2, 0.4 + fall * 5.2 - fall * fall * 11.5), st.trainZ - fall * 9.0);
  st.heroMesh.rotation.set(fall * 0.75, fall * 0.55, fall * 2.1);
  if (!st.trainLanded && fall >= 0.68) {
    st.trainLanded = true;
    emitSetpieceTouchdownFx(mgr, st.heroMesh.position.x, st.heroMesh.position.z, 0x72f5c0, 'gantry_crane', 10.0);
  }
  if (st.trainDerailT <= 0) {
    st.heroMesh.visible = false;
    st.heroMesh.rotation.set(0, 0, 0);
  }
}

/** @param {any} st */
export function getC6SwitchLabel(st) {
  if (!st.trainWarned && (st.switchCd || 0) <= 0) return '[F] CALL ARK SHUTTLE';
  if (st.trainWarned) return `⚠ SHUTTLE INBOUND ${Math.max(1, Math.ceil(st.trainCd))}s`;
  return `⏳ RECHARGING ${Math.ceil(st.switchCd)}s`;
}

/** @param {any} mgr @param {number} vx @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
export function triggerCryoManifoldVent(mgr, vx, actor, roster, minions, clockTime) {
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

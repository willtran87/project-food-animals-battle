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
  };
  mgr.campSet = st;

  if (arenaId === 'atoll_proving_ground') {
    const b = new Builder(SET_PAL);
    b.inlineGlow = true;
    b.cyl('concreteDark', 2.4, 2.9, 1.4, 10, 0, 0.7, 0);
    b.cyl('steel', 0.6, 0.9, 10.5, 8, 0, 6.4, 0);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      b.box('steel', 0.28, 5.2, 0.28, Math.cos(a) * 1.45, 3.4, Math.sin(a) * 1.45, Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34);
    }
    b.cyl('steel', 1.85, 0.45, 0.55, 10, 0, 8.9, 1.15, 0.65, 0, 0);
    b.flex(6.0);
    b.gtorus('cryoCyan', 1.9, 2.2, 0.24, 0, 10.2, 0, Math.PI * 0.5, 0, 0, 14);
    b.flex(5.0);
    b.gball('lanternGold', 2.1, 0.95, 1, 0, 12.2, 0);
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
    st.heroMesh = gb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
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
      const mesh = ob.build(WORLD_TOON, { shadow: false, receiveShadow: false });
      mesh.visible = false;
      mgr.group.add(mesh);
      st.orbs.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, mesh });
    }
    // 2 Pressurized Cryo-Manifold Valves along the Twin Pipelines (`(±16.5, 3.5)`) -> `[F / HIT]` vent blast!
    const vb = new Builder(SET_PAL);
    vb.inlineGlow = true;
    for (const vx of [-16.5, 16.5]) {
      vb.cyl('steel', 1.8, 2.2, 2.2, 10, vx, 1.1, 3.5);
      vb.gtorus('cryoCyan', 1.95, 2.45, 0.24, vx, 2.4, 3.5, Math.PI * 0.5, 0, 0, 14);
      vb.gball('cryoWhite', 1.9, 0.85, 0, vx, 3.1, 3.5);
    }
    st.auxMesh = vb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.auxMesh);
  } else if (arenaId === 'subterranean_hatchery') {
    const b = new Builder(SET_PAL);
    b.inlineGlow = true;
    b.cyl('ironBlack', 3.4, 4.0, 1.4, 12, 0, 0.7, 0);
    b.gtorus('sapGreen', 1.95, 3.1, 0.34, 0, 1.55, 0, Math.PI * 0.5, 0, 0, 18);
    b.gball('domeGlow', 2.1, 1.45, 1, 0, 2.4, 0);
    st.heroMesh = b.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.heroMesh);
  } else if (arenaId === 'dmz_strait_bridge') {
    for (const sx of [-21.5, 21.5]) {
      const cb = new Builder(SET_PAL);
      cb.inlineGlow = true;
      cb.gbox('neonAmber', 1.85, 0.55, 0.55, 50.0, 0, 0, 0);
      cb.gball('cryoCyan', 2.0, 0.9, 0, 0, 0, -24.5);
      cb.gball('cryoCyan', 2.0, 0.9, 0, 0, 0, 24.5);
      const mesh = cb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
      mesh.position.set(sx, 22.0, 0);
      mgr.group.add(mesh);
      st.cables.push({ x: sx, z: 0, snapped: false, mesh });
    }
    const fb = new Builder(SET_PAL);
    fb.inlineGlow = true;
    for (const fx of [-18.5, 18.5]) {
      fb.cyl('ironBlack', 0.9, 1.2, 2.2, 8, fx, 1.1, 0);
      fb.flex(5.0);
      fb.gball('lanternRed', 2.0, 0.72, 0, fx, 2.6, 0);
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
    st.heroMesh = gb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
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
    st.auxMesh = rb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
    st.auxMesh.visible = false;
    mgr.group.add(st.auxMesh);
    const swb = new Builder(SET_PAL);
    swb.inlineGlow = true;
    for (const sx of [-12.5, 12.5]) {
      swb.box('concreteDark', 2.2, 2.0, 2.2, sx, 1.0, 0);
      swb.gbox('neonAmber', 1.9, 1.5, 0.45, 2.4, sx, 1.4, 0);
    }
    st.auxMesh2 = swb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mgr.group.add(st.auxMesh2);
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
    st.hatchBeacon = hb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
    st.hatchBeacon.position.set(38.0, 0, -61.0);
    st.hatchBeacon.visible = false;
    mgr.group.add(st.hatchBeacon);
    // C7 Geothermal Surge Valve pedestal at `(0, 0, -14)` (+1 draw call in Blast-Gates)
    const vb = new Builder(SET_PAL);
    vb.inlineGlow = true;
    vb.cyl('concreteDark', 2.0, 2.5, 1.3, 10, 0, 0.65, -14.0);
    vb.gtorus('cryoCyan', 1.85, 2.2, 0.22, 0, 1.45, -14.0, Math.PI * 0.5, 0, 0, 14);
    vb.gball('domeGlow', 2.0, 0.9, 0, 0, 2.2, -14.0);
    st.auxMesh2 = vb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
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

/**
 * Append contextual `[F]` prompts for Campaign Arena Setpieces into `HudWorldOverlay`.
 * @param {any} mgr @param {any} player @param {(wx:number, wy:number, wz:number, label:string, color:string, maxD?:number, actDist?:number)=>void} add
 */
export function collectCampaignSetpiecePrompts(mgr, player, add) {
  const st = mgr.campSet;
  if (!st) return;
  const aid = st.arenaId;
  if (aid === 'atoll_proving_ground' && st.cd <= 0) {
    add(0, 12.5, 0, '[F / HIT] RELAY EMP PULSE', '#7ef6ff', 28, 13.5);
  } else if (aid === 'coastal_agro_port' && st.seawallOpen && st.cd <= 0) {
    const vx = player.x < 0 ? -16.5 : 16.5;
    add(vx, 5.2, 3.5, '[F / HIT] VENT CRYO-MANIFOLD', '#8ef8ff', 28, 13.0);
  } else if (aid === 'subterranean_hatchery' && st.cd <= 0) {
    add(0, 5.5, 0, '[F / HIT] VENT BIO-SUMP STEAM', '#6effa4', 30, 14.0);
  } else if (aid === 'dmz_strait_bridge' && Math.abs(player.z) < 30.0) {
    const c = st.cables.find((/** @type {any} */ x) => !x.snapped && Math.abs(player.x - x.x) < 18);
    if (c) add(c.x, 16.0, clamp(player.z, -22, 22), '[F / HIT] SNAP BRIDGE CABLE', '#ffd258', 30, 13.5);
    if ((st.flareCd || 0) <= 0) add(player.x < 0 ? -18.5 : 18.5, 4.5, 0, '[F] CALL NAVAL BARRAGE', '#ff8866', 28, 12.5);
  } else if (aid === 'capital_processing_citadel' && st.cd <= 0 && st.broilerSurgeTimer <= 0) {
    const pylonsLeft = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'power_substation' && !isCampBldDown(b));
    if (!pylonsLeft) add(0, 5.5, 0, '[F] BROILER SURGE TRAP', '#ffb84d', 28, 16.0);
  } else if (aid === 'wasteland_ark_railyard') {
    if (st.trainActive) add(0, 7.5, clamp(st.trainZ, -45, 45), '[F / HIT] DERAIL ARK SHUTTLE', '#72f5c0', 34, 18.0);
    else if ((st.switchCd || 0) <= 0) add(player.x < 0 ? -12.5 : 12.5, 5.2, 0, '[F] CALL ARK SHUTTLE', '#ffd866', 28, 12.0);
    if (st.rationActive) add(st.rationX, 4.4, st.rationZ, '★ ARK RATION (+120 HP)', '#6effa6', 44, 44);
  } else if (aid === 'green_ark_blastgates') {
    if ((st.valveCd || 0) <= 0) add(0, 4.8, -14.0, '[F / HIT] SURGE GEOTHERMAL VALVE', '#7effea', 30, 13.0);
    if (st.hatchBeacon?.visible && mgr.city?.campaignMode !== false) {
      add(38.0, 12.0, -61.0, '[F] WEDGE SHELL — HOLD BULKHEAD!', '#6effb0', 78, 18.0);
    }
  }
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
  if (st.auxMesh2) st.auxMesh2.visible = st.arenaId === 'wasteland_ark_railyard' || st.arenaId === 'green_ark_blastgates';
  if (st.auxMesh) st.auxMesh.visible = st.arenaId === 'coastal_agro_port' || st.arenaId === 'dmz_strait_bridge';
  if (st.heroMesh && st.arenaId === 'coastal_agro_port') {
    const autoOpen = mgr.city?.campaignMode === false;
    st.seawallOpen = autoOpen;
    st.heroMesh.visible = !autoOpen;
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
  for (const o of st.orbs) { o.active = false; o.mesh.visible = false; }
  for (const c of st.cables) { c.snapped = false; c.mesh.visible = true; }
  for (const bm of st.beams) bm.visible = false;
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any} player @param {number} clockTime */
export function stepC1TelemetryCruiser(mgr, st, dt, roster, player, clockTime) {
  if (!player?.isAlive) return;
  const mastsUp = mgr.city.buildings.some((/** @type {any} */ b) => b.kind === 'radar_mast' && !isCampBldDown(b));
  if (!mastsUp) return;
  if (st.cruiserWarnT > 0) {
    st.cruiserWarnT -= dt;
    if (st.cruiserWarnT <= 0) {
      mgr.fx.ring(st.cruiserTx, st.cruiserTz, 1.5, 11.5, 0xffaa44, 0.52);
      mgr.fx.spawnScar?.(st.cruiserTx, st.cruiserTz, 0, 5.2, 'scorch');
      mgr.fx.burst(st.cruiserTx, 3.0, st.cruiserTz, { count: 16, colors: [0xffc44d, 0xffffff, 0xff5a38], speed: 20, size: 0.65, life: 0.5 });
      mgr.audio?.playCollapse?.(0.75);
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
    st.cruiserCd = 7.5;
    st.cruiserWarnT = 1.35;
    const d = Math.hypot(player.x, player.z) || 1;
    const bias = Math.min(14.5, d * 0.72);
    st.cruiserTx = (player.x / d) * bias;
    st.cruiserTz = (player.z / d) * bias;
    mgr.fx.ring(st.cruiserTx, st.cruiserTz, 1.6, 8.8, 0xffd866, 1.35);
    mgr.pixel?.pulseWorldLight?.(st.cruiserTx, 7.5, st.cruiserTz, 0xffaa44, 1.2);
  }
}

/** @param {any} mgr @param {any} st @param {number} clockTime */
export function onC2SeawallBreach(mgr, st, clockTime) {
  mgr.pixel?.heroLight?.position?.set(0, 18, -28);
  for (const px of [-16.5, 16.5]) {
    for (const pz of [12.0, -2.0, -16.0]) {
      mgr.fx.ring(px, pz, 1.2, 8.5, 0x7ef6ff, 0.48);
      mgr.hazards.spawn('frost', px, pz, 4.8, 8.0, -1);
    }
    mgr.fx.burst(px, 4.5, -2.0, { count: 14, colors: [0x8ef8ff, 0xffffff], speed: 18, size: 0.62, life: 0.48 });
  }
  mgr.onCallout?.('SEAWALL BREACHED — CRYO JETS FIRED!', 'Step into Zone B & vent Cryo-Manifolds [F] toward the Reactors!', '#7ef6ff');
}

/** @param {any} mgr @param {any} st @param {number} dt @param {any[]} roster @param {any} player @param {number} clockTime */
export function stepC4NavalSupport(mgr, st, dt, roster, player, clockTime) {
  if (st.flareCd > 0) st.flareCd = Math.max(0, st.flareCd - dt);
  st.ambientShellT -= dt;
  if (st.ambientShellT <= 0) {
    st.ambientShellT = 4.6;
    const sx = (Math.random() < 0.5 ? -1 : 1) * (58 + Math.random() * 26);
    const sz = (Math.random() - 0.5) * 76;
    mgr.fx.ring(sx, sz, 1.5, 10.5, 0xff9854, 0.55);
    mgr.fx.burst(sx, 2.0, sz, { count: 10, colors: [0xffb84d, 0x9ef6ff, 0xffffff], speed: 16, size: 0.6, life: 0.45 });
  }
  if (st.flareWarnT > 0) {
    st.flareWarnT -= dt;
    if (st.flareWarnT <= 0) {
      mgr.fx.ring(st.flareTx, st.flareTz, 2.0, 16.5, 0xff7854, 0.58);
      mgr.fx.spawnScar?.(st.flareTx, st.flareTz, 0, 6.2, 'scorch');
      mgr.fx.burst(st.flareTx, 4.0, st.flareTz, { count: 22, colors: [0xff9854, 0xffe266, 0xffffff], speed: 22, size: 0.75, life: 0.55 });
      mgr.camera?.addShake?.(1.1);
      mgr.audio?.playCollapse?.(0.88);
      for (const v of roster) {
        if (!v?.isAlive || Math.hypot(v.x - st.flareTx, v.z - st.flareTz) > 13.5) continue;
        if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Destroyer Salvo', clockTime);
        else v.receiveHit({ damage: v === player ? 28 : 96, armorDamage: 56, balanceDamage: 38, knockX: 0, knockZ: v === player ? 6 : -10, attackerX: st.flareTx, attackerZ: st.flareTz, clockTime });
      }
    }
  }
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
    mgr.fx.spawnScar?.(f.x, f.z, 0, 5.2, 'scorch');
    mgr.fx.ring(f.x, f.z, 1.5, 11.5, 0xff6a38, 0.52);
    mgr.fx.burst(f.x, 3.5, f.z, { count: 16, colors: [0xff7838, 0xffd24c, 0xffffff], speed: 18, size: 0.65, life: 0.48 });
    mgr.pixel?.pulseWorldLight?.(f.x, 5.5, f.z, 0xff6a38, 1.4);
    f.receiveHit({ damage: 55, armorDamage: 30, balanceDamage: 22, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: 0, clockTime });
    mgr.onCallout?.('FLENSING PIT ERUPTION!', `${f.spec.name} crashed onto the molten slaughter grate!`, '#ff8844');
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
export function triggerAtollRelayEmp(mgr, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = 8.5;
  st.relayEmpUsed = true;
  mgr.interactionsCount++;
  actor.boil = clamp(actor.boil + 24 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(0, 0, 19.0, 2, 95);
  mgr.fx.spawnScar?.(0, 0, 0, 8.5, 'scorch');
  mgr.fx.ring(0, 0, 2.0, 22.0, 0x56f0ff, 0.56);
  mgr.fx.burst(0, 10.5, 0, { count: 22, colors: [0x6ef4ff, 0xffe266, 0xffffff], speed: 22, size: 0.68, life: 0.52 });
  mgr.pixel?.pulseWorldLight?.(0, 10.5, 0, 0x56f0ff, 1.5);
  mgr.camera?.addShake?.(1.1);
  mgr.camera?.addKick?.(0, 0, -0.75, 3.2);
  mgr.audio?.playTeslaArc?.(0.95) ?? mgr.audio?.playCollapse?.(0.75);
  mgr.onCallout?.('COLLAR RELAY EMP!', 'Telemetry Surge (+24 Boil) Staggers All Targets Inside the Bullseye!', '#7ef6ff');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z) < 23.0) {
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

/** @param {any} mgr @param {any} c @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerBridgeCableSnap(mgr, c, actor, roster, clockTime) {
  c.snapped = true;
  c.mesh.visible = false;
  if (mgr.campSet) mgr.campSet.cableSnapped = true;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 20 * TUNE.boilMul, 0, 100);
  mgr.fx.ring(c.x * 0.45, 0, 2.2, 22.0, 0xffb84d, 0.58);
  mgr.fx.burst(c.x * 0.6, 12.0, 0, { count: 26, colors: [0xffe066, 0x6ef4ff, 0xffffff], speed: 24, size: 0.72, life: 0.56 });
  for (const sz of [-24, -12, 0, 12, 24]) {
    mgr.fx.ring(c.x * 0.35, sz, 1.2, 7.2, 0xffe066, 0.46);
    mgr.fx.burst(c.x * 0.35, 3.4, sz, { count: 6, colors: [0xffe066, 0x6ef4ff, 0xffffff], speed: 15, size: 0.52, life: 0.44 });
  }
  mgr.pixel?.pulseWorldLight?.(c.x * 0.5, 11.0, 0, 0xffb84d, 1.55);
  mgr.camera?.addShake?.(1.25);
  mgr.camera?.addKick?.(0, 0, -0.85, 3.6);
  mgr.audio?.playTeslaArc?.(1.0) ?? mgr.audio?.playCollapse?.(0.9);
  mgr.onCallout?.('SUSPENSION CABLE SNAPPED!', 'High-Voltage Whip Sweeps the Strait Bridge Span!', '#ffd258');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.abs(v.z) < 34.0) {
      v.receiveHit({ damage: 84, armorDamage: 52, balanceDamage: 34, knockX: -Math.sign(c.x) * 12, knockZ: 0, attackerX: c.x, attackerZ: 0, clockTime });
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerArkTrainDerail(mgr, actor, roster, clockTime) {
  const st = mgr.campSet;
  st.trainActive = false;
  st.trainDerailed = true;
  st.trainCd = 17.0;
  const tz = clamp(st.trainZ, -32, 32);
  st.trainZ = tz;
  st.trainDerailT = 0.9;
  st.rationActive = true;
  st.rationX = actor.x > 0 ? -9.5 : 9.5;
  st.rationZ = tz;
  if (st.auxMesh) {
    st.auxMesh.position.set(st.rationX, 0.2, st.rationZ);
    st.auxMesh.visible = true;
  }
  mgr.interactionsCount++;
  mgr.fx.ring(0, tz, 2.5, 22.0, 0x72f5c0, 0.62);
  mgr.fx.burst(0, 6.5, tz, { count: 28, colors: [0x72f5c0, 0xffd258, 0xffffff], speed: 26, size: 0.85, life: 0.65 });
  mgr.pixel?.pulseWorldLight?.(0, 7.5, tz, 0x72f5c0, 1.6);
  mgr.camera?.addShake?.(1.45);
  mgr.camera?.addKick?.(0, 0, -1.0, 4.2);
  mgr.audio?.playCollapse?.(1.0);
  mgr.onCallout?.('ARK SHUTTLE DERAILED!', 'Heavy Smash Hits Coalition Kill-Team & Spills Ration Crate!', '#72f5c0');
  for (const v of roster) {
    if (!v.isAlive || v === actor) continue;
    if (Math.hypot(v.x, v.z - tz) < 26.0) {
      if (isFighterEvading(v)) rewardHazardEvade(mgr, v, 'Derailment Shockwave', clockTime);
      else v.receiveHit({ damage: 145, armorDamage: 88, balanceDamage: 46, knockX: Math.sign(v.x || 1) * 14, knockZ: -10, attackerX: 0, attackerZ: tz, clockTime });
    }
  }
}

/** @param {any} mgr @param {number} vx @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
export function triggerCryoManifoldVent(mgr, vx, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = 9.0;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 16 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(vx, -34.0, 16.5, 3, 185);
  mgr.fx.ring(vx, 3.5, 1.6, 16.5, 0x7ef6ff, 0.52);
  mgr.fx.ring(vx, -28.0, 2.0, 19.0, 0x8ef8ff, 0.58);
  mgr.fx.burst(vx, 6.0, -34.0, { count: 24, colors: [0x8ef8ff, 0xffffff, 0x56d4ff], speed: 24, size: 0.72, life: 0.54 });
  mgr.pixel?.pulseWorldLight?.(vx, 7.5, -24.0, 0x7ef6ff, 1.5);
  mgr.camera?.addShake?.(1.0);
  mgr.audio?.playCollapse?.(0.82);
  mgr.onCallout?.('CRYO-MANIFOLD VENTED!', 'Pressurized Brine-Steam Blasts North Into the Desalination Core (+16 Boil)!', '#8ef8ff');
  for (const v of roster) {
    if (!v?.isAlive || v === actor) continue;
    if (Math.hypot(v.x - vx, v.z - -8.0) < 23.0) {
      v.cryoSlowTimer = Math.max(v.cryoSlowTimer || 0, 2.6);
      v.receiveHit({ damage: 78, armorDamage: 46, balanceDamage: 34, knockX: 0, knockZ: -12, attackerX: vx, attackerZ: 3.5, clockTime });
    }
  }
  for (const m of minions) {
    if (m.isAlive && m.owner !== actor && Math.hypot(m.x - vx, m.z - -8.0) < 23.0) {
      m.receiveHit({ damage: 95, knockX: 0, knockZ: -10, attackerTitan: actor });
    }
  }
}

/** @param {any} mgr @param {any} actor @param {any[]} roster @param {any[]} minions @param {number} clockTime */
export function triggerHatcherySumpVent(mgr, actor, roster, minions, clockTime) {
  const st = mgr.campSet;
  st.cd = 9.0;
  st.sumpVented = true;
  st.pulseTimer = 0;
  mgr.interactionsCount++;
  if (actor?.isAlive) actor.boil = clamp(actor.boil + 18 * TUNE.boilMul, 0, 100);
  mgr.city?.damageArea?.(0, 0, 24.0, 2, 95);
  for (const h of mgr.hazards?.pool || []) {
    if (h.ttl > 0 && h.kind === 'mint_acid') {
      h.ttl = 0;
      h.mesh.visible = false;
    }
  }
  mgr.fx.spawnScar?.(0, 0, 0, 9.5, 'acid_burn');
  mgr.fx.ring(0, 0, 2.0, 34.0, 0x56f598, 0.58);
  mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0x56f598, 1.5);
  mgr.audio?.playCollapse?.(0.75);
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

/** @param {any} mgr @param {any} st @param {any} actor @param {any[]} roster @param {number} clockTime */
export function triggerC7SurgeValve(mgr, st, actor, roster, clockTime) {
  st.valveCd = 10.0;
  st.valveSurged = true;
  mgr.interactionsCount++;
  mgr.fx.ring(0, -14.0, 2.0, 18.5, 0x7effea, 0.56);
  mgr.fx.burst(0, 4.5, -14.0, { count: 22, colors: [0x7effea, 0x8ef8ff, 0xffffff], speed: 22, size: 0.72, life: 0.52 });
  mgr.pixel?.pulseWorldLight?.(0, 7.5, -14.0, 0x7effea, 1.55);
  mgr.audio?.playTeslaArc?.(0.95);
  mgr.onCallout?.('GEOTHERMAL SURGE VALVE!', 'Superheated vent shocks the tethered basin (+35 Balance vs Hydra)!', '#7effea');
  for (const v of roster) {
    if (!v?.isAlive || v === actor || Math.hypot(v.x, v.z + 14.0) > 19.5) continue;
    if (isFighterEvading(v)) {
      rewardHazardEvade(mgr, v, 'Geothermal Surge', clockTime);
      continue;
    }
    const isHydra = v.spec.id === 'boba_basilisk';
    if (isHydra) v._tetherShockT = 3.5;
    v.receiveHit({ damage: isHydra ? 82 : 68, armorDamage: 46, balanceDamage: isHydra ? 35 : 24, knockX: v.x * 0.4, knockZ: -10, attackerX: 0, attackerZ: -14.0, clockTime });
  }
}

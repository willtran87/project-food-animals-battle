// @ts-check
/** 3D Hero Centerpieces, Ships & Physical Setpieces (`src/world/arena-setpieces.js`). */
import { who } from '../combat/callout-words.js';
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp, damp } from '../core/util.js';
import { emitEnvImpactFx, emitSetpieceTouchdownFx, resetArenaSetpiecesState } from './campaign-setpieces-geo.js';
import {
  SET_PAL,
  buildEdenSetpieces,
  buildLanternSetpieces,
  stepEdenSetpieces,
  stepLanternSetpieces,
} from './arena-setpieces-b.js';
import {
  collectSetpiecePrompts,
  damageSetpieceAt,
  isFighterEvading,
  launchHarborPendulum,
  pushFighterOutOfCenterpiece,
  rewardHazardEvade,
  stepDowntownOvercharge,
  stepHarborCargoAndBlackout,
  stepHarborFoghornAndCrane,
  triggerDowntownDerail,
  triggerDowntownReactorVent,
  triggerDowntownTeslaChain,
  triggerHarborShipAvalanche,
  trySetpieceContextualInteract,
} from './arena-setpieces-dmg.js';
import {
  buildCampaignSetpieces,
  stepCampaignSetpieces,
} from './campaign-setpieces.js';
import { stepFallenCenterpieceCrown } from './ruin-fx.js';
import { stepSecondarySetpieceDistress } from './debris-physics.js';

const _obMat = new THREE.Matrix4();
const _obQuat = new THREE.Quaternion();
const _ruinQuat = new THREE.Quaternion();
const _idQuat = new THREE.Quaternion();
const _obEuler = new THREE.Euler();
const _obScale = new THREE.Vector3(1, 1, 1);
const _obPos = new THREE.Vector3();

/** @param {any} b */
function isSpanCracked(b) {
  if (!b) return false;
  if (b.destroyed) return true;
  const cells = b.cells || [];
  if (!cells.length) return false;
  let br = 0;
  for (let i = 0; i < cells.length; i++) if (cells[i].stage >= 1) br++;
  return br >= Math.max(1, Math.ceil(cells.length * 0.45));
}

export class ArenaSetpieceManager {
  /** @param {{ city: import('./city.js').CityArena, hazards: import('./hazards.js').HazardManager, fx: import('../gfx/fx.js').FxManager, audio: import('../core/audio.js').KaijuAudio, onCallout?: (main: string, sub: string, color: string) => void }} deps */
  constructor(deps) {
    this.city = deps.city;
    this.hazards = deps.hazards;
    this.fx = deps.fx;
    this.pixel = /** @type {any} */ (deps).pixel || null;
    this.camera = /** @type {any} */ (deps).camera || null;
    this.hud = /** @type {any} */ (deps).hud || null;
    this.audio = deps.audio;
    this.onCallout = deps.onCallout;
    /** @type {any} */
    this.campSet = null;
    /** @type {Set<any>} */
    this._brokenTorii = new Set();

    this.group = new THREE.Group();
    this.city.root.add(this.group);

    /** @type {KB.ArenaId | ''} */
    this._builtArena = '';
    this.clock = 0;
    this.interactionsCount = 0;
    /** @type {Array<{ wx:number, wy:number, wz:number, label:string, color:string }>} */
    this._promptBuf = [];

    /** @type {THREE.Object3D | null} */
    this.reactorRotor = null;
    this.reactorVentCd = 0;
    this.reactorOverchargeT = 0;
    this.foghornTimer = 8.0;
    /** @type {THREE.Group | null} */
    this.trainMesh = null;
    this.trainX = -70;
    this.trainDir = 1;
    this.trainDerailedTimer = 0;
    this.trainDerailDur = 15.0;
    this.trainLanded = false;
    this.craneBreakerSlot = -1;
    this.treeBreakerSlot = -1;
    for (const r of [this.craneRoot, this.worldTree, this.dragonWok]) if (r) /** @type {any} */ (r)._dStage = 0;
    /** @type {THREE.InstancedMesh | null} */
    this.globeInst = null;
    /** @type {THREE.InstancedMesh | null} */
    this.pylonInst = null;
    /** @type {import('../combat/fighter.js').TitanFighter[]} */
    this._lastRoster = [];
    /** @type {import('../combat/minions.js').MinionFighter[]} */
    this._lastMinions = [];
    /** @type {Array<{x:number, z:number, idx:number, cd:number, hp:number, broken:boolean}>} */
    this.obelisks = [];

    /** @type {THREE.Group | null} */
    this.craneRoot = null;
    /** @type {THREE.Group | null} */
    this.craneJib = null;
    /** @type {THREE.Group | null} */
    this.craneCable = null;
    this.craneHp = 240;
    this.craneCollapsed = false;
    this.jibYaw = 0.4;
    this.jibSpinVel = 0.28;
    this.pendSwing = 0;
    this.pendCooldown = 0;
    /** @type {{ slot?: number } | null} */
    this._pendSender = null;
    /** @type {WeakMap<object, number>} */
    this._splashCd = new WeakMap();
    /** @type {THREE.Group | null} */
    this.freighterMesh = null;
    /** @type {THREE.Group | null} */
    this.tankerMesh = null;
    this.freighterHp = 190;
    this.freighterBroken = false;
    this.tankerHp = 140;
    this.tankerBroken = false;
    this.shipRockTimer = 0;
    this.shipCatapultCd = 0;
    /** @type {Array<{active:boolean, isCryo?:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, age:number, ownerSlot:number, mesh:THREE.Object3D}>} */
    this.tumblingCargo = [];

    // 3. Eden state
    /** @type {THREE.Group | null} */
    this.worldTree = null;
    /** @type {THREE.Group | null} */
    this.fireflyHalo = null;
    this.treeHp = 240;
    this.treeCollapsed = false;
    this.treeShake = 0;
    this.treeDropCd = 0;
    /** @type {Array<{active:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, mesh:THREE.Object3D}>} */
    this.nectarOrbs = [];
    /** @type {Array<{x:number, z:number, root:THREE.Object3D, jawL:THREE.Object3D, jawR:THREE.Object3D, shutTimer:number, hp:number, broken:boolean}>} */
    this.snapPods = [];
    /** @type {Array<{x:number, z:number, mesh:THREE.Object3D, cd:number, hp:number, broken:boolean}>} */
    this.sporePods = [];

    // 4. Lantern Market + shared water floaters
    /** @type {THREE.Group | null} */
    this.dragonWok = null;
    /** @type {THREE.Group | null} */
    this.gongPivot = null;
    this.wokHp = 240;
    this.wokCollapsed = false;
    this.wokEruptCd = 0;
    this.wokRingShake = 0;
    /** @type {Array<{x:number, z:number, mesh:THREE.Object3D, cd:number}>} */
    this.fireworkRacks = [];
    /** @type {Array<{active:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, age:number, ownerSlot:number, mesh:THREE.Object3D}>} */
    this.rockets = [];
    /** @type {Array<{mesh:THREE.Object3D, x:number, z:number, r:number, hp:number, broken:boolean, baseY:number, phase:number}>} */
    this.waterFloaters = [];

    this.rebuildForArena(this.city.arenaId);
  }

  /** @param {KB.ArenaId} arenaId */
  rebuildForArena(arenaId) {
    if (this._builtArena === arenaId) {
      this.resetState();
      return;
    }
    this._disposeGroup();
    this._builtArena = arenaId;

    if (arenaId === 'downtown_bayfront') this._buildDowntownSetpieces();
    else if (arenaId === 'harbor_pier') this._buildHarborSetpieces();
    else if (arenaId === 'eden_domes') buildEdenSetpieces(this);
    else if (arenaId === 'lantern_market') buildLanternSetpieces(this);
    else buildCampaignSetpieces(this, arenaId);

    this.city.setpieceOccluders.length = 0;
    if (this.craneRoot) this.city.setpieceOccluders.push({ group: this.craneRoot, x: 0, z: 0, w: 14, d: 14, h: 42, baseH: 42, occluding: 0 });
    if (this.tankerMesh) this.city.setpieceOccluders.push({ group: this.tankerMesh, x: 31, z: 34.5, w: 15, d: 40, h: 24, baseH: 24, occluding: 0 });
    if (this.freighterMesh) this.city.setpieceOccluders.push({ group: this.freighterMesh, x: 32, z: -35.0, w: 16, d: 44, h: 22, baseH: 22, occluding: 0 });
    if (this.worldTree) this.city.setpieceOccluders.push({ group: this.worldTree, x: 0, z: 0, w: 18, d: 18, h: 46, baseH: 46, occluding: 0 });
    if (this.dragonWok) this.city.setpieceOccluders.push({ group: this.dragonWok, x: 0, z: 0, w: 18, d: 18, h: 33, baseH: 33, occluding: 0 });
    if (this.pylonInst) this.city.setpieceOccluders.push({ group: this.pylonInst, x: 8.2, z: 8.2, w: 4.5, d: 4.5, h: 22.4, baseH: 22.4, occluding: 0 });
    if (this.campSet?.heroMesh && (arenaId === 'atoll_proving_ground' || arenaId === 'subterranean_hatchery')) {
      const ch = arenaId === 'atoll_proving_ground' ? 22 : 17;
      this.city.setpieceOccluders.push({ group: this.campSet.heroMesh, x: 0, z: 0, w: 8, d: 8, h: ch, baseH: ch, occluding: 0 });
    }
    this._lighthouseDown = false;

    this.resetState();
  }

  _disposeGroup() {
    this.group.traverse((o) => {
      const m = /** @type {THREE.Mesh} */ (o);
      if (m.isMesh && m.geometry) m.geometry.dispose();
    });
    this.group.clear();
    this.reactorRotor = null;
    this.trainMesh = null;
    this.globeInst = null;
    this.pylonInst = null;
    this.obelisks.length = 0;
    this.craneRoot = null;
    this.craneJib = null;
    this.craneCable = null;
    this.freighterMesh = null;
    this.tankerMesh = null;
    this.tumblingCargo.length = 0;
    this.worldTree = null;
    this.fireflyHalo = null;
    this.nectarOrbs.length = 0;
    this.snapPods.length = 0;
    this.sporePods.length = 0;
    this.dragonWok = null;
    this.gongPivot = null;
    this.fireworkRacks.length = 0;
    this.rockets.length = 0;
    this.waterFloaters.length = 0;
    this.campSet = null;
  }

  resetState() {
    resetArenaSetpiecesState(this);
  }

  _buildDowntownSetpieces() {
    const rb = new Builder(SET_PAL);
    rb.inlineGlow = true;
    rb.cyl('steel', 8.2, 8.8, 0.26, 24, 0, 0.13, 0);
    rb.cyl('oceanDeep', 7.2, 7.2, 0.28, 24, 0, 0.14, 0);
    rb.gtorus('neonCyan', 1.85, 7.5, 0.22, 0, 0.28, 0, Math.PI * 0.5, 0, 0, 24);
    rb.gtorus('goldBright', 1.65, 4.2, 0.16, 0, 0.3, 0, Math.PI * 0.5, 0, 0, 20);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      rb.box('steel', 14.6, 0.08, 0.36, 0, 0.28, 0, 0, a, 0);
    }
    rb.gbox('neonCyan', 1.55, 0.52, 0.06, 68.0, 0, 0.05, 0);
    rb.gbox('neonCyan', 1.55, 68.0, 0.06, 0.52, 0, 0.05, 0);
    for (const sx of [-42.4, 42.4]) {
      rb.box('steel', 65.2, 0.95, 2.8, sx, 14.3, -19.8);
      rb.gbox('neonCyan', 1.6, 64.2, 0.2, 3.0, sx, 14.65, -19.8);
      rb.box('concreteDark', 2.4, 14.2, 2.6, sx > 0 ? 36 : -36, 7.1, -19.8);
    }
    const pylonCoords = [
      [-8.2, -8.2],
      [8.2, -8.2],
      [-8.2, 8.2],
      [8.2, 8.2],
    ];
    this.group.add(rb.build(WORLD_TOON, { shadow: false, receiveShadow: true, staticFreeze: true }));
    const pb = new Builder(SET_PAL);
    pb.inlineGlow = true;
    pb.cyl('concreteDark', 2.3, 2.8, 1.6, 8, 0, 0.8, 0);
    pb.tbox('hullDark', 2.5, 17.5, 2.5, 0.48, 0.48, 0, 10.3, 0);
    pb.gbox('goldBright', 1.65, 0.45, 15.6, 2.65, 0, 10.3, 0);
    pb.gbox('neonCyan', 1.75, 2.65, 15.6, 0.45, 0, 10.3, 0);
    for (const ry of [7.5, 12.5, 17.5]) pb.torus('goldBright', 1.65, 0.18, 0, ry, 0, Math.PI * 0.5, 0, 0, 12);
    const pylonGeo = /** @type {THREE.Mesh} */ (pb.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry;
    this.pylonInst = new THREE.InstancedMesh(pylonGeo, WORLD_TOON, 4);
    this.pylonInst.receiveShadow = true;
    this.pylonInst.frustumCulled = false;
    this.pylonInst.matrixAutoUpdate = false;
    const white = new THREE.Color(0xffffff);
    for (let i = 0; i < 4; i++) this.pylonInst.setColorAt(i, white);
    this.group.add(this.pylonInst);
    const rotB = new Builder(SET_PAL);
    rotB.inlineGlow = true;
    rotB.gball('neonCyan', 2.0, 1.45, 1, 0, 0.18, 0, 1.0, 0.3, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      rotB.gbox('goldBright', 1.75, 1.1, 0.08, 6.2, Math.sin(a) * 3.2, 0.22, Math.cos(a) * 3.2, 0, a + 0.25, 0);
    }
    this.reactorRotor = rotB.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    this.group.add(this.reactorRotor);
    const tb = new Builder(SET_PAL);
    tb.inlineGlow = true;
    for (const c of [-1.5, -0.5, 0.5, 1.5]) {
      const cx = c * 7.8;
      tb.rbox('cryoWhite', 7.2, 2.15, 2.55, cx, 1.1, 0, 0.38);
      tb.gbox('neonCyan', 1.85, 6.2, 0.56, 2.64, cx, 1.32, 0);
      tb.box('hullDark', 6.6, 0.4, 2.15, cx, 0.2, 0);
    }
    tb.gball('neonAmber', 2.0, 0.55, 0, 15.2, 1.1, 0);
    tb.gball('neonAmber', 2.0, 0.55, 0, -15.2, 1.1, 0);
    this.trainMesh = tb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    this.trainMesh.position.set(-68, 15.2, -19.8);
    this.group.add(this.trainMesh);
    const gb = new Builder(SET_PAL);
    gb.inlineGlow = true;
    gb.torus('goldBright', 2.25, 0.2, 0, 0, 0, 0.42, 0, 0, 14);
    gb.torus('goldBright', 2.25, 0.2, 0, 0, 0, -0.42, Math.PI * 0.5, 0, 14);
    gb.gball('neonCyan', 1.95, 1.28, 1, 0, 0, 0);
    const globeGeo = /** @type {THREE.Mesh} */ (gb.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry;
    this.globeInst = new THREE.InstancedMesh(globeGeo, WORLD_TOON, 4);
    this.globeInst.receiveShadow = true;
    this.globeInst.frustumCulled = false;
    this.globeInst.matrixAutoUpdate = false;
    for (let i = 0; i < 4; i++) this.globeInst.setColorAt(i, white);
    this.group.add(this.globeInst);
    for (let i = 0; i < pylonCoords.length; i++) {
      const [ox, oz] = pylonCoords[i];
      this.obelisks.push({ x: ox, z: oz, idx: i, cd: 0, hp: 130, broken: false });
    }
  }

  _buildHarborSetpieces() {
    this.craneRoot = new THREE.Group();
    const mastB = new Builder(SET_PAL);
    mastB.inlineGlow = true;
    mastB.cyl('dockConcrete', 5.0, 5.8, 2.6, 12, 0, 1.3, 0);
    mastB.box('craneYellow', 4.4, 28.5, 4.4, 0, 16.8, 0);
    for (let y = 4.5; y < 30.0; y += 4.2) {
      mastB.box('craneRed', 4.9, 0.68, 4.9, 0, y, 0);
    }
    mastB.cyl('steel', 3.0, 3.0, 2.0, 12, 0, 31.6, 0);
    this.craneRoot.add(mastB.build(WORLD_TOON, { shadow: true, receiveShadow: true }));

    const capB = new Builder(SET_PAL);
    capB.inlineGlow = true;
    for (const cz of [-17.5, 17.5]) {
      capB.cyl('hullDark', 1.9, 2.2, 1.2, 10, 19.5, 0.6, cz);
      capB.cyl('craneYellow', 1.2, 1.4, 2.2, 10, 19.5, 1.8, cz);
      capB.gtorus('neonAmber', 1.85, 2.4, 0.16, 19.5, 0.22, cz, Math.PI * 0.5, 0, 0, 14);
    }
    this.group.add(capB.build(WORLD_TOON, { shadow: false, receiveShadow: true, staticFreeze: true }));

    this.craneJib = new THREE.Group();
    this.craneJib.position.set(0, 32.6, 0);
    const jb = new Builder(SET_PAL);
    jb.inlineGlow = true;
    jb.box('craneRed', 2.9, 2.6, 31.5, 0, 1.3, 5.2);
    jb.box('craneYellow', 3.8, 3.4, 6.8, 0, 1.1, -9.8);
    jb.box('glassLit', 2.8, 2.4, 3.1, 2.0, -0.5, 3.8);
    jb.cone('craneRed', 2.0, 7.2, 4, 0, 6.2, 0);
    jb.box('steel', 0.26, 0.26, 18.0, 0, 4.6, 9.2, 0.28, 0, 0);
    jb.gball('neonAmber', 2.0, 0.85, 0, 0, 9.8, 0);
    this.craneJib.add(jb.build(WORLD_TOON, { shadow: true, receiveShadow: true }));

    this.craneCable = new THREE.Group();
    this.craneCable.position.set(0, 0.2, 14.8);
    const cb = new Builder(SET_PAL);
    cb.inlineGlow = true;
    cb.cyl('steel', 0.18, 0.18, 18.8, 6, -1.05, -9.4, 0);
    cb.cyl('steel', 0.18, 0.18, 18.8, 6, 1.05, -9.4, 0);
    cb.box('craneYellow', 4.4, 0.78, 7.6, 0, -18.8, 0);
    cb.rbox('contBlue', 4.6, 4.3, 8.8, 0, -21.2, 0, 0.26);
    cb.gbox('cryoCyan', 1.85, 4.75, 0.72, 8.2, 0, -21.2, 0);
    cb.box('craneYellow', 4.72, 0.48, 8.9, 0, -19.2, 0);
    this.craneCable.add(cb.build(WORLD_TOON, { shadow: true, receiveShadow: true }));

    this.craneJib.add(this.craneCable);
    this.craneRoot.add(this.craneJib);
    this.group.add(this.craneRoot);
    /** @param {boolean} isTanker */
    const buildShip = (isTanker) => {
      const sb = new Builder(SET_PAL);
      sb.inlineGlow = true;
      sb.rbox('rustRed', 17.5, 5.8, 34.0, 0, 2.4, 0, 2.0);
      sb.rbox('hullDark', 18.2, 2.4, 33.0, 0, 5.4, 0, 1.3);
      sb.cone('rustRed', 8.8, 14.0, 8, 0, 3.8, 21.5, Math.PI * 0.5, 0, 0);
      sb.box('cryoWhite', 14.2, 11.2, 9.2, 0, 11.8, -10.5);
      sb.box('glassLit', 14.6, 1.8, 7.0, 0, 15.6, -9.2);
      sb.cyl('craneRed', 1.9, 2.3, 6.2, 10, 0, 19.8, -12.0);
      sb.gball('neonAmber', 2.0, 0.65, 0, 0, 23.6, -9.2);
      if (isTanker) {
        for (const row of [-1.5, 6.0, 13.5]) {
          sb.ball('cryoWhite', 4.4, 1, 0, 8.6, row, 1.35, 0.95, 1.0);
          sb.gtorus('cryoCyan', 1.75, 4.5, 0.2, 0, 8.6, row, Math.PI * 0.5, 0, 0, 14);
        }
      } else {
        const deckCols = ['contRed', 'contAmber', 'contBlue', 'contTeal'];
        for (let row = -2; row <= 12; row += 7.0) {
          for (const sx of [-1, 1]) {
            for (let lv = 0; lv < 2; lv++) {
              const ck = deckCols[Math.abs(((row + sx * 3 + lv) | 0)) % 4];
              sb.rbox(ck, 6.0, 3.0, 6.2, sx * 3.7, 8.1 + lv * 3.1, row, 0.16);
            }
          }
        }
      }
      const g = new THREE.Group();
      g.add(sb.build(WORLD_TOON, { shadow: !isTanker, receiveShadow: true }));
      return g;
    };
    this.freighterMesh = buildShip(false);
    this.freighterMesh.position.set(32.0, -0.9, -35.0);
    this.freighterMesh.rotation.y = Math.PI;
    this.group.add(this.freighterMesh);

    this.tankerMesh = buildShip(true);
    this.tankerMesh.position.set(31.0, -0.9, 34.5);
    this.tankerMesh.rotation.y = 0;
    this.group.add(this.tankerMesh);

    for (const wz of [-28, -20, 22, 32]) {
      const wb = new Builder(SET_PAL);
      wb.box('oceanFoam', 1.2, 0.14, 7.6, 0, 0, 0);
      const wave = wb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      wave.position.set(25.2, -1.02, wz);
      this.group.add(wave);
      this.waterFloaters.push({ mesh: wave, x: 25.2, z: wz, r: 0, hp: 9999, broken: false, baseY: -1.02, phase: wz * 0.25 });
    }

    const cargoCols = ['contRed', 'contAmber', 'contBlue'];
    for (let i = 0; i < 3; i++) {
      const cb2 = new Builder(SET_PAL);
      cb2.rbox(cargoCols[i], 3.4, 3.2, 6.4, 0, 0, 0, 0.18);
      cb2.box('craneYellow', 3.5, 0.35, 6.5, 0, 0, 0);
      const mesh = cb2.build(WORLD_TOON, { shadow: false, receiveShadow: true });
      mesh.visible = false;
      this.group.add(mesh);
      this.tumblingCargo.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, ownerSlot: -1, mesh });
    }
  }

  /** @param {number} dt @param {import('../combat/fighter.js').TitanFighter[]} roster @param {import('../combat/minions.js').MinionFighter[]} minions @param {number} clockTime */
  update(dt, roster, minions, clockTime) {
    if (this._builtArena !== this.city.arenaId) this.rebuildForArena(this.city.arenaId);
    this._lastRoster = roster;
    this._lastMinions = minions;
    this.clock += dt;

    if (this.city.arenaId === 'downtown_bayfront') this._stepDowntown(dt, roster, clockTime);
    else if (this.city.arenaId === 'harbor_pier') this._stepHarbor(dt, roster, minions, clockTime);
    else if (this.city.arenaId === 'eden_domes') stepEdenSetpieces(this, dt, roster, minions, clockTime);
    else if (this.city.arenaId === 'lantern_market') stepLanternSetpieces(this, dt, roster, minions, clockTime);
    else stepCampaignSetpieces(this, dt, roster, minions, clockTime);
    stepSecondarySetpieceDistress(this, dt);
  }

  /** @param {number} dt @param {import('../combat/fighter.js').TitanFighter[]} roster @param {number} clockTime */
  _stepDowntown(dt, roster, clockTime) {
    if (this.reactorRotor) this.reactorRotor.rotation.y += dt * (this.reactorOverchargeT > 0 ? 5.4 : this.reactorVentCd > 0 ? 0.45 : 2.2);
    stepDowntownOvercharge(this, dt);
    if (this.reactorVentCd > 0) this.reactorVentCd = Math.max(0, this.reactorVentCd - dt);

    if (this.reactorVentCd <= 0) {
      for (const f of roster) {
        if (!f.isAlive) continue;
        const slammedCore = (f.phase === 'toppled' || Math.hypot(f.knockVx, f.knockVz) > 10) && Math.hypot(f.x, f.z) < 7.8;
        if (slammedCore) {
          const attacker = roster.filter((r) => r?.isAlive && r !== f).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0] || null;
          triggerDowntownReactorVent(this, attacker, roster, clockTime);
          break;
        }
      }
    }

    if (this.trainMesh) {
      if (this.trainDerailedTimer > 0) {
        this.trainDerailedTimer -= dt;
        if (this.trainDerailedTimer <= 0) {
          this.trainX = -76;
          this.trainDir = 1;
          this.trainLanded = false;
          this.trainMesh.position.set(this.trainX, 15.2, -19.8);
          this.trainMesh.visible = true;
          this.trainMesh.rotation.set(0, 0, 0);
        } else if (this.trainDerailedTimer > this.trainDerailDur - 0.9) {
          const fall = this.trainDerailDur - this.trainDerailedTimer;
          this.trainMesh.position.y = Math.max(1.0, 15.2 - fall * fall * 22);
          this.trainMesh.position.z = -19.8 + fall * 7.5;
          this.trainMesh.rotation.x = fall * 1.5;
          this.trainMesh.rotation.z = fall * 0.45;
          if (!this.trainLanded && this.trainMesh.position.y <= 1.2) {
            this.trainLanded = true;
            emitSetpieceTouchdownFx(this, this.trainMesh.position.x, this.trainMesh.position.z, 0x6ef4ff, 'monorail_span', 8.5);
          }
        } else if (this.trainDerailedTimer > 3.5) {
          this.trainMesh.visible = true;
          if (Math.random() < dt * 4.5) this.fx.dustPlume(this.trainMesh.position.x, this.trainMesh.position.z, 2, 4.0);
        } else {
          this.trainMesh.visible = false;
        }
      } else {
        this.trainX += this.trainDir * 24.0 * dt;
        if (this.trainX > 76) this.trainDir = -1;
        else if (this.trainX < -76) this.trainDir = 1;
        this.trainMesh.position.set(this.trainX, 15.2, -19.8);
        if (Math.abs(this.trainX) > 18 && Math.abs(this.trainX) < 34 && Math.floor(this.clock * 4) !== Math.floor((this.clock - dt) * 4)) {
          this.fx.ring(this.trainX + this.trainDir * 10, -19.8, 1.0, 5.2, 0x6ef4ff, 0.36);
        }

        const skySpan = this.city.buildings.find((b) => b.kind === 'skyrail_span');
        const nearSpan = roster.some((f) => f?.isAlive && Math.hypot(f.x, f.z - -19.8) < 34);
        if (isSpanCracked(skySpan) && nearSpan) {
          if (Math.abs(this.trainX) >= 16 && Math.abs(this.trainX) <= 32 && Math.floor(this.clock * 4) !== Math.floor((this.clock - dt) * 4)) {
            this.fx.ring(0, -19.8, 1.8, 14.0, 0xff943c, 0.45);
          }
          if (Math.abs(this.trainX) < 16.0) {
            const slotB = /** @type {any} */ (skySpan)?._lastBreakerSlot ?? -1;
            const bActor = slotB >= 0 ? roster.find((f) => f?.isAlive && f.slot === slotB) || null : null;
            triggerDowntownDerail(this, bActor, roster, clockTime, -16.5);
            this.trainDerailedTimer = 24.0;
            this.trainDerailDur = 24.0;
          }
        } else {
          for (const f of roster) {
            if (!f.isAlive) continue;
            const attacking = f.phase === 'active' || Math.hypot(f.knockVx, f.knockVz) > 9;
            const nearSkyRail = Math.abs(f.z - -19.8) < 10.5;
            if (attacking && nearSkyRail && Math.abs(f.x - this.trainX) < 14.0) {
              triggerDowntownDerail(this, f, roster, clockTime, -16.5);
              break;
            }
          }
        }
      }
    }

    _obEuler.set(0, this.clock * 1.8, 0);
    _obQuat.setFromEuler(_obEuler);
    for (const ob of this.obelisks) {
      const gScale = ob.broken ? 0 : ob.cd > 0 ? 0.52 : 1.0 + Math.sin(this.clock * 4.5 + ob.idx) * 0.06;
      if (this.globeInst) {
        _obMat.compose(_obPos.set(ob.x, 22.4, ob.z), _obQuat, _obScale.setScalar(gScale));
        this.globeInst.setMatrixAt(ob.idx, _obMat);
      }
      if (ob.broken) {
        _obEuler.set(0.18 * (ob.idx % 2 ? 1 : -1), ob.idx, 0.14);
        _ruinQuat.setFromEuler(_obEuler);
        if (this.pylonInst) {
          _obMat.compose(_obPos.set(ob.x, 0, ob.z), _ruinQuat, _obScale.set(1, 0.22, 1));
          this.pylonInst.setMatrixAt(ob.idx, _obMat);
        }
        continue;
      }
      _obScale.setScalar(1);
      if (this.pylonInst) {
        if (ob.hp > 0 && ob.hp <= 65) {
          _obEuler.set(0, 0, Math.sin(this.clock * 18 + ob.idx) * (ob.hp <= 34 ? 0.045 : 0.02));
          _ruinQuat.setFromEuler(_obEuler);
          _obMat.compose(_obPos.set(ob.x, 0, ob.z), _ruinQuat, _obScale);
        } else {
          _obMat.compose(_obPos.set(ob.x, 0, ob.z), _idQuat, _obScale);
        }
        this.pylonInst.setMatrixAt(ob.idx, _obMat);
      }
      if (ob.cd > 0) ob.cd = Math.max(0, ob.cd - dt);
      for (const f of roster) {
        if (!f.isAlive) continue;
        if (ob.cd <= 0 && f.phase === 'active' && Math.hypot(f.x - ob.x, f.z - ob.z) < 11.8) {
          triggerDowntownTeslaChain(this, ob, f, roster, clockTime);
          break;
        }
        this._pushOutOfCylinder(f, ob.x, ob.z, 2.3);
      }
    }
    if (this.globeInst) this.globeInst.instanceMatrix.needsUpdate = true;
    if (this.pylonInst) this.pylonInst.instanceMatrix.needsUpdate = true;
  }

  /** @param {number} dt @param {import('../combat/fighter.js').TitanFighter[]} roster @param {import('../combat/minions.js').MinionFighter[]} minions @param {number} clockTime */
  _stepHarbor(dt, roster, minions, clockTime) {
    if (!this.craneCollapsed) {
      for (const f of roster) if (f.isAlive) this._pushOutOfCylinder(f, 0, 0, 4.2);
    } else if (this.craneRoot) {
      stepFallenCenterpieceCrown(this, this.craneRoot, /** @type {any} */ (this).craneFallYaw, 'craneCrownLanded', 0xffa83e, roster, clockTime, dt);
    }
    if (this.pendCooldown > 0) this.pendCooldown = Math.max(0, this.pendCooldown - dt);
    if (this.shipCatapultCd > 0) this.shipCatapultCd = Math.max(0, this.shipCatapultCd - dt);
    if (this.shipRockTimer > 0) this.shipRockTimer = Math.max(0, this.shipRockTimer - dt * 1.6);

    if (this.freighterMesh) {
      const targetRock = this.freighterBroken ? 0.34 : Math.sin(this.clock * 1.6) * 0.035 + Math.sin(this.clock * 11.0) * this.shipRockTimer * 0.16;
      const targetY = (this.freighterBroken ? -3.1 : -0.9) + Math.sin(this.clock * 1.9) * 0.18;
      this.freighterMesh.rotation.z = this.freighterBroken ? damp(this.freighterMesh.rotation.z, targetRock, 2.2, dt) : targetRock;
      this.freighterMesh.position.y = this.freighterBroken ? damp(this.freighterMesh.position.y, targetY, 2.4, dt) : targetY;
    }
    if (this.tankerMesh) {
      const tRock = this.tankerBroken ? -0.32 : Math.sin(this.clock * 1.5 + 1.4) * 0.04 - Math.sin(this.clock * 11.0) * this.shipRockTimer * 0.16;
      const tY = (this.tankerBroken ? -2.9 : -0.9) + Math.cos(this.clock * 1.8) * 0.16;
      this.tankerMesh.rotation.z = this.tankerBroken ? damp(this.tankerMesh.rotation.z, tRock, 2.2, dt) : tRock;
      this.tankerMesh.position.y = this.tankerBroken ? damp(this.tankerMesh.position.y, tY, 2.4, dt) : tY;
    }
    for (const fl of this.waterFloaters) {
      fl.mesh.position.x = 24.8 - ((this.clock * 2.2 + fl.phase) % 2.4);
    }

    if (!this.craneCollapsed) {
      this.jibYaw += this.jibSpinVel * dt;
      this.jibSpinVel = damp(this.jibSpinVel, 0.28, 1.1, dt);
      const swingAngle = Math.sin(this.clock * 2.2) * 0.14 + Math.min(0.65, Math.abs(this.jibSpinVel) * 0.16);
      if (this.craneJib && this.craneCable) {
        this.craneJib.rotation.y = this.jibYaw;
        this.craneCable.rotation.z = swingAngle * Math.sign(this.jibSpinVel || 1);
      }

      const boxX = Math.sin(this.jibYaw) * 14.8;
      const boxZ = Math.cos(this.jibYaw) * 14.8;
      const isWhipping = Math.abs(this.jibSpinVel) > 1.25;
      stepHarborFoghornAndCrane(this, dt, boxX, boxZ, isWhipping);
      if (Math.floor(this.clock * (isWhipping ? 5 : 1.6)) !== Math.floor((this.clock - dt) * (isWhipping ? 5 : 1.6))) {
        this.fx.ring(boxX, boxZ, isWhipping ? 1.4 : 0.9, isWhipping ? 5.8 : 4.2, isWhipping ? 0x7ef4ff : 0xffc44d, isWhipping ? 0.25 : 0.45);
      }

      for (const f of roster) {
        if (!f.isAlive || f.phase === 'power_victim') continue;
        const dist = Math.hypot(f.x - boxX, f.z - boxZ);
        if (!isWhipping && f.phase === 'active' && dist < 12.5) {
          launchHarborPendulum(this, f, boxX, boxZ);
        } else if (isWhipping && f !== this._pendSender && this.pendCooldown <= 0 && (f.y || 0) < 5.2 && dist < f.spec.radius + 4.8) {
          this.pendCooldown = 0.55;
          if (isFighterEvading(f)) {
            rewardHazardEvade(this, f, 'the crane', clockTime);
            continue;
          }
          const tx = Math.cos(this.jibYaw) * Math.sign(this.jibSpinVel);
          const tz = -Math.sin(this.jibYaw) * Math.sign(this.jibSpinVel);
          f.receiveHit({
            damage: 140,
            armorDamage: 98,
            balanceDamage: 38,
            knockX: tx * 19,
            knockZ: tz * 19,
            attackerX: boxX,
            attackerZ: boxZ,
            clockTime,
          });
          this.hazards.spawn('frost', boxX, boxZ, 7.6, 11.0, this._pendSender?.slot ?? -1);
          emitEnvImpactFx(this, boxX, boxZ, { hex: 0x7ef4ff, scar: 'frost_crater', scarR: 5.5, pulse: 1, sw: 0.03, mat: 'container_stack' });
          this.fx.burst(boxX, 9.5, boxZ, { count: 20, colors: [0x7ef4ff, 0xf2b632, 0xffffff], speed: 23, size: 0.78, life: 0.55 });
        }
      }
      if (isWhipping) {
        for (const m of minions) {
          if (m.isAlive && Math.hypot(m.x - boxX, m.z - boxZ) < 5.8) {
            m.receiveHit({ damage: 95, knockX: Math.cos(this.jibYaw) * 16, knockZ: -Math.sin(this.jibYaw) * 16 });
          }
        }
      }
    }

    if (this.shipCatapultCd <= 0) {
      for (const f of roster) {
        if (!f.isAlive) continue;
        const nearCapstan = Math.abs(f.x - 19.5) < 8.5 && (Math.abs(f.z - -17.5) < 8.5 || Math.abs(f.z - 17.5) < 8.5);
        if (!nearCapstan) continue;
        const southSide = f.z > 2;
        if (southSide ? this.tankerBroken : this.freighterBroken) continue;
        if (f.phase === 'active' || Math.hypot(f.knockVx, f.knockVz) > 9) {
          triggerHarborShipAvalanche(this, f);
          break;
        }
      }
    }
    stepHarborCargoAndBlackout(this, dt, roster, clockTime);

    for (const f of roster) {
      if (!f.isAlive || f.phase === 'power_victim') continue;
      const offEastSlip = f.x > 23.0 && Math.abs(f.z) > 14.8;
      const onCauseway = f.x >= -33.5 && f.x <= -18.5 && Math.abs(f.z + 34.5) < 4.5;
      const offNorthSlip = f.z < -26.0 && Math.abs(f.x) > 19.2 && Math.hypot(f.x + 28.5, f.z + 34.5) > 7.2 && !onCauseway;
      if (offEastSlip || offNorthSlip) {
        const lastSplash = this._splashCd.get(f) || -99;
        if (this.clock - lastSplash > 3.0) {
          this._splashCd.set(f, this.clock);
          this.interactionsCount++;
          f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 3.0);
          this.fx.ring(f.x, f.z, 2.4, 14.5, 0x7ee8ff, 0.6);
          this.fx.burst(f.x, 2.4, f.z, { count: 32, colors: [0x9ef6ff, 0xffffff, 0x2b8cb8], speed: 28, size: 0.92, life: 0.78, upBias: 1.25 });
          this.audio.playWaterSplash?.(1.0, f.x, f.z);
          const pusher = roster.find((r) => r?.isAlive && r !== f && Math.hypot(r.x - f.x, r.z - f.z) < 26);
          if (pusher) pusher.boil = Math.min(100, (pusher.boil || 0) + 14);
          this.onCallout?.('Into the harbor', `${who(f)} fell in the freezing water`, '#7ef0ff');
          f.receiveHit({
            damage: 68,
            armorDamage: 30,
            balanceDamage: 22,
            knockX: offEastSlip && f.x <= 25.0 ? -16 : 0,
            knockZ: offNorthSlip ? 16 : offEastSlip && f.x > 25.0 ? -Math.sign(f.z || 1) * 14 : 0,
            attackerX: f.x + 5,
            attackerZ: f.z - 5,
            clockTime,
          });
        }
        if (offEastSlip && offNorthSlip) {
          f.x = 21.8;
          f.z = -24.8;
        } else if (offEastSlip) {
          if (f.x > 25.0) f.z = Math.sign(f.z || 1) * 13.6;
          else f.x = 21.8;
        } else if (offNorthSlip) {
          if (f.z < -28 && Math.abs(f.x) < 24) f.x = Math.sign(f.x || 1) * 17.8;
          else f.z = -24.8;
        }
      }
    }
  }

  /** @param {import('../combat/fighter.js').TitanFighter} actor @param {import('../combat/fighter.js').TitanFighter[]} roster @param {import('../combat/minions.js').MinionFighter[]} minions @param {number} clockTime */
  tryContextualInteract(actor, roster, minions, clockTime) {
    return trySetpieceContextualInteract(this, actor, roster, minions, clockTime);
  }

  /** @param {number} x @param {number} z @param {number} radius @param {number} dmg @param {import('../combat/fighter.js').TitanFighter | number | null} [breaker=null] */
  damageAt(x, z, radius, dmg, breaker = null) {
    const actor = typeof breaker === 'number' ? (this._lastRoster || []).find((f) => f?.isAlive && f.slot === breaker) || null : breaker;
    return damageSetpieceAt(this, x, z, radius, dmg, actor);
  }

  /** @param {number} ox @param {number} oz @param {number} dirX @param {number} dirZ @param {number} maxLen @param {number} dmg @param {number} [breakerSlot=-1] */
  damageBeam(ox, oz, dirX, dirZ, maxLen, dmg, breakerSlot = -1) {
    const actor = breakerSlot >= 0 ? (this._lastRoster || []).find((f) => f?.isAlive && f.slot === breakerSlot) || null : null;
    for (let s = 2; s <= maxLen; s += 4) {
      const res = damageSetpieceAt(this, ox + dirX * s, oz + dirZ * s, 5.5, dmg * 0.85, actor);
      if (res && res.hits > 0) return { hit: true, broke: res.broke, hitLen: s, matKind: res.matKind };
    }
    return { hit: false, broke: 0, hitLen: maxLen, matKind: '' };
  }

  /** @param {import('../combat/fighter.js').TitanFighter} player */
  getPrompts(player) {
    return collectSetpiecePrompts(this, player);
  }

  /** @param {import('../combat/fighter.js').TitanFighter} f @param {number} cx @param {number} cz @param {number} cr */
  _pushOutOfCylinder(f, cx, cz, cr) {
    return pushFighterOutOfCenterpiece(this, f, cx, cz, cr);
  }
}

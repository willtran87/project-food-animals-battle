// @ts-check
/** 3D Hero Centerpieces, Animated Ships/Trains & Physical Setpieces (`src/world/arena-setpieces.js`). */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp, damp } from '../core/util.js';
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
  trySetpieceContextualInteract,
} from './arena-setpieces-dmg.js';

export class ArenaSetpieceManager {
  /** @param {{ city: import('./city.js').CityArena, hazards: import('./hazards.js').HazardManager, fx: import('../gfx/fx.js').FxManager, audio: import('../core/audio.js').KaijuAudio, onCallout?: (main: string, sub: string, color: string) => void }} deps */
  constructor(deps) {
    this.city = deps.city;
    this.hazards = deps.hazards;
    this.fx = deps.fx;
    this.audio = deps.audio;
    this.onCallout = deps.onCallout;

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
    /** @type {THREE.Group | null} */
    this.trainMesh = null;
    this.trainX = -70;
    this.trainDir = 1;
    this.trainDerailedTimer = 0;
    /** @type {THREE.InstancedMesh | null} */
    this.globeInst = null;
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
    /** @type {object | null} */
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
    /** @type {Array<{active:boolean, x:number, y:number, z:number, vx:number, vy:number, vz:number, age:number, ownerSlot:number, mesh:THREE.Object3D}>} */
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
  }

  resetState() {
    this.clock = 0;
    this.interactionsCount = 0;
    this.reactorVentCd = 0;
    this.trainX = -68;
    this.trainDir = 1;
    this.trainDerailedTimer = 0;
    if (this.trainMesh) {
      this.trainMesh.visible = true;
      this.trainMesh.position.set(this.trainX, 15.2, -19.8);
      this.trainMesh.rotation.set(0, 0, 0);
    }
    for (const ob of this.obelisks) {
      ob.cd = 0;
      ob.hp = 130;
      ob.broken = false;
    }
    this.craneHp = 240;
    this.craneCollapsed = false;
    if (this.craneRoot) {
      this.craneRoot.position.set(0, 0, 0);
      this.craneRoot.rotation.set(0, 0, 0);
    }
    this.freighterHp = 190;
    this.freighterBroken = false;
    this.tankerHp = 140;
    this.tankerBroken = false;
    this.jibYaw = 0.35;
    this.jibSpinVel = 0.28;
    this.pendSwing = 0.12;
    this.pendCooldown = 0;
    this._pendSender = null;
    this.shipRockTimer = 0;
    this.shipCatapultCd = 0;
    for (const c of this.tumblingCargo) {
      c.active = false;
      c.mesh.visible = false;
    }
    this.treeHp = 240;
    this.treeCollapsed = false;
    if (this.worldTree) {
      this.worldTree.position.set(0, 0, 0);
      this.worldTree.rotation.set(0, 0, 0);
    }
    this.treeShake = 0;
    this.treeDropCd = 0;
    for (const orb of this.nectarOrbs) {
      orb.active = false;
      orb.mesh.visible = false;
    }
    for (const pod of this.snapPods) {
      pod.shutTimer = 0;
      pod.hp = 90;
      pod.broken = false;
      pod.root.visible = true;
    }
    for (const sp of this.sporePods) {
      sp.cd = 0;
      sp.hp = 80;
      sp.broken = false;
      sp.mesh.visible = true;
      sp.mesh.scale.setScalar(1);
    }
    this.wokHp = 240;
    this.wokCollapsed = false;
    if (this.dragonWok) {
      this.dragonWok.position.set(0, 0, 0);
      this.dragonWok.rotation.set(0, 0, 0);
      this.dragonWok.scale.setScalar(1);
    }
    this.wokEruptCd = 0;
    this.wokRingShake = 0;
    for (const fl of this.waterFloaters) {
      fl.broken = false;
      fl.hp = 65;
      fl.mesh.visible = true;
    }
    for (const rk of this.fireworkRacks) {
      rk.cd = 0;
      rk.mesh.visible = true;
    }
    for (const r of this.rockets) {
      r.active = false;
      r.mesh.visible = false;
    }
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
    for (const sx of [-46, 46]) {
      rb.box('steel', 58, 0.95, 2.8, sx, 14.3, -19.8);
      rb.gbox('neonCyan', 1.6, 57, 0.2, 3.0, sx, 14.65, -19.8);
      rb.box('concreteDark', 2.4, 14.2, 2.6, sx > 0 ? 36 : -36, 7.1, -19.8);
    }
    const pylonCoords = [
      [-9.2, -9.2],
      [9.2, -9.2],
      [-9.2, 9.2],
      [9.2, 9.2],
    ];
    for (const [ox, oz] of pylonCoords) {
      rb.at(ox, 0, oz, 0);
      rb.cyl('concreteDark', 2.3, 2.8, 1.6, 8, 0, 0.8, 0);
      rb.tbox('hullDark', 2.5, 17.5, 2.5, 0.48, 0.48, 0, 10.3, 0);
      rb.gbox('goldBright', 1.65, 0.45, 15.6, 2.65, 0, 10.3, 0);
      rb.gbox('neonCyan', 1.75, 2.65, 15.6, 0.45, 0, 10.3, 0);
      for (const ry of [7.5, 12.5, 17.5]) {
        rb.torus('goldBright', 1.65, 0.18, 0, ry, 0, Math.PI * 0.5, 0, 0, 12);
      }
    }
    rb.at(0, 0, 0, 0);
    this.group.add(rb.build(WORLD_TOON, { shadow: false, receiveShadow: true }));
    const rotB = new Builder(SET_PAL);
    rotB.inlineGlow = true;
    rotB.gball('neonCyan', 2.0, 1.45, 1, 0, 0.18, 0, 1.0, 0.3, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      rotB.gbox('goldBright', 1.75, 1.1, 0.08, 6.2, Math.sin(a) * 3.2, 0.22, Math.cos(a) * 3.2, 0, a + 0.25, 0);
    }
    this.reactorRotor = rotB.build(WORLD_TOON, { shadow: false, receiveShadow: false });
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
    this.trainMesh = tb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
    this.trainMesh.position.set(-68, 15.2, -19.8);
    this.group.add(this.trainMesh);
    const gb = new Builder(SET_PAL);
    gb.inlineGlow = true;
    gb.torus('goldBright', 2.25, 0.2, 0, 0, 0, 0.42, 0, 0, 14);
    gb.torus('goldBright', 2.25, 0.2, 0, 0, 0, -0.42, Math.PI * 0.5, 0, 14);
    gb.gball('neonCyan', 1.95, 1.28, 1, 0, 0, 0);
    const globeGeo = /** @type {THREE.Mesh} */ (gb.build(WORLD_TOON, { shadow: false, receiveShadow: false }).userData.solid).geometry;
    this.globeInst = new THREE.InstancedMesh(globeGeo, WORLD_TOON, 4);
    this.globeInst.frustumCulled = false;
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
    this.group.add(capB.build(WORLD_TOON, { shadow: false, receiveShadow: true }));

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
    this.craneJib.add(jb.build(WORLD_TOON, { shadow: true, receiveShadow: false }));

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
      sb.rbox('rustRed', 17.5, 5.8, 44.0, 0, 2.4, 0, 2.0);
      sb.rbox('hullDark', 18.2, 2.4, 42.5, 0, 5.4, 0, 1.3);
      sb.cone('rustRed', 8.8, 14.5, 8, 0, 3.8, 27.5, Math.PI * 0.5, 0, 0);
      sb.box('cryoWhite', 14.2, 11.2, 10.2, 0, 11.8, -13.5);
      sb.box('glassLit', 14.6, 1.8, 7.8, 0, 15.6, -12.0);
      sb.cyl('craneRed', 1.9, 2.3, 6.2, 10, 0, 19.8, -15.5);
      sb.gball('neonAmber', 2.0, 0.65, 0, 0, 23.6, -12.0);
      if (isTanker) {
        for (const row of [-1.5, 9.5, 19.0]) {
          sb.ball('cryoWhite', 4.6, 1, 0, 8.8, row, 1.35, 0.95, 1.0);
          sb.gtorus('cryoCyan', 1.75, 4.7, 0.2, 0, 8.8, row, Math.PI * 0.5, 0, 0, 14);
        }
      } else {
        const deckCols = ['contRed', 'contAmber', 'contBlue', 'contTeal'];
        for (let row = -2; row <= 18; row += 10.0) {
          for (const sx of [-1, 1]) {
            for (let lv = 0; lv < 2; lv++) {
              const ck = deckCols[Math.abs(((row + sx * 3 + lv) | 0)) % 4];
              sb.rbox(ck, 6.2, 3.1, 8.8, sx * 3.7, 8.1 + lv * 3.2, row, 0.16);
            }
          }
        }
      }
      const g = new THREE.Group();
      g.add(sb.build(WORLD_TOON, { shadow: !isTanker, receiveShadow: true }));
      return g;
    };
    this.freighterMesh = buildShip(false);
    this.freighterMesh.position.set(32.0, -0.9, -28.5);
    this.group.add(this.freighterMesh);

    this.tankerMesh = buildShip(true);
    this.tankerMesh.position.set(31.0, -0.9, 27.5);
    this.tankerMesh.rotation.y = Math.PI;
    this.group.add(this.tankerMesh);

    for (const wz of [-28, -20, 22, 32]) {
      const wb = new Builder(SET_PAL);
      wb.inlineGlow = true;
      wb.gbox('oceanFoam', 1.3, 1.2, 0.14, 7.6, 0, 0, 0);
      const wave = wb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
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
    this.clock += dt;

    if (this.city.arenaId === 'downtown_bayfront') this._stepDowntown(dt, roster, clockTime);
    else if (this.city.arenaId === 'harbor_pier') this._stepHarbor(dt, roster, minions, clockTime);
    else if (this.city.arenaId === 'eden_domes') stepEdenSetpieces(this, dt, roster, minions, clockTime);
    else if (this.city.arenaId === 'lantern_market') stepLanternSetpieces(this, dt, roster, minions, clockTime);
  }

  /** @param {number} dt @param {import('../combat/fighter.js').TitanFighter[]} roster @param {number} clockTime */
  _stepDowntown(dt, roster, clockTime) {
    if (this.reactorRotor) this.reactorRotor.rotation.y += dt * 2.2;
    if (this.reactorVentCd > 0) this.reactorVentCd = Math.max(0, this.reactorVentCd - dt);

    if (this.reactorVentCd <= 0) {
      for (const f of roster) {
        if (!f.isAlive) continue;
        const slammedCore = (f.phase === 'toppled' || Math.hypot(f.knockVx, f.knockVz) > 10) && Math.hypot(f.x, f.z) < 7.8;
        if (slammedCore) {
          this._triggerDowntownReactorVent(null, roster, clockTime);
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
          this.trainMesh.visible = true;
          this.trainMesh.rotation.set(0, 0, 0);
        } else if (this.trainDerailedTimer > 14.1) {
          const fall = 15.0 - this.trainDerailedTimer;
          this.trainMesh.position.y = Math.max(1.0, 15.2 - fall * fall * 22);
          this.trainMesh.position.z = -19.8 + fall * 7.5;
          this.trainMesh.rotation.x = fall * 1.5;
          this.trainMesh.rotation.z = fall * 0.45;
        } else {
          this.trainMesh.visible = false;
        }
      } else {
        this.trainX += this.trainDir * 24.0 * dt;
        if (this.trainX > 76) this.trainDir = -1;
        else if (this.trainX < -76) this.trainDir = 1;
        this.trainMesh.position.set(this.trainX, 15.2, -19.8);

        // If the destructible central `skyrail_span` bridge is collapsed while the train crosses it -> AUTOMATIC DERAILMENT!
        const skySpan = this.city.buildings.find((b) => b.kind === 'skyrail_span');
        if (skySpan && (skySpan.destroyed || skySpan.hp < skySpan.maxHp * 0.55) && Math.abs(this.trainX) < 16.0) {
          this._triggerDowntownDerail(roster[0], roster, clockTime, -16.5);
        } else {
          for (const f of roster) {
            if (!f.isAlive) continue;
            const attacking = f.phase === 'active' || Math.hypot(f.knockVx, f.knockVz) > 9;
            const nearSkyRail = Math.abs(f.z - -19.8) < 9.5 || Math.abs(f.z - -38.0) < 9.5;
            if (attacking && nearSkyRail && Math.abs(f.x - this.trainX) < 14.0) {
              this._triggerDowntownDerail(f, roster, clockTime, f.z < -29 ? -32.0 : -16.5);
              break;
            }
          }
        }
      }
    }

    const gMat = new THREE.Matrix4();
    const gQuat = new THREE.Quaternion();
    const gEuler = new THREE.Euler(0, this.clock * 1.8, 0);
    const gScale = new THREE.Vector3(1, 1, 1);
    const gPos = new THREE.Vector3();
    gQuat.setFromEuler(gEuler);
    for (const ob of this.obelisks) {
      if (this.globeInst) {
        gScale.setScalar(ob.broken ? 0 : 1);
        gMat.compose(gPos.set(ob.x, 22.4, ob.z), gQuat, gScale);
        this.globeInst.setMatrixAt(ob.idx, gMat);
      }
      if (ob.broken) continue;
      if (ob.cd > 0) ob.cd = Math.max(0, ob.cd - dt);
      for (const f of roster) {
        if (!f.isAlive) continue;
        this._pushOutOfCylinder(f, ob.x, ob.z, 2.3);
        if (ob.cd <= 0 && f.phase === 'active' && Math.hypot(f.x - ob.x, f.z - ob.z) < 11.8) {
          this._triggerDowntownTeslaChain(ob, f, roster, clockTime);
          break;
        }
      }
    }
    if (this.globeInst) this.globeInst.instanceMatrix.needsUpdate = true;
  }

  /** @param {import('../combat/fighter.js').TitanFighter} f @param {import('../combat/fighter.js').TitanFighter[]} roster @param {number} clockTime @param {number} crashZ */
  _triggerDowntownDerail(f, roster, clockTime, crashZ) {
    this.trainDerailedTimer = 15.0;
    this.interactionsCount++;
    this.fx.ring(this.trainX, crashZ, 2.2, 16.5, 0x56f4ff, 0.58);
    this.fx.burst(this.trainX, 10.5, crashZ, { count: 26, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 25, size: 0.82, life: 0.65 });
    this.audio.playCollapse(0.95);
    this.onCallout?.('BULLET MONORAIL DERAILED!', '4-car express train crashes off the sky-rail in an arc explosion!', '#6ef4ff');
    for (const v of roster) {
      if (!v.isAlive || v === f) continue;
      if (Math.hypot(v.x - this.trainX, v.z - crashZ) < 19.5) {
        v.receiveHit({
          damage: 125,
          armorDamage: 82,
          balanceDamage: 32,
          knockX: 0,
          knockZ: 14,
          attackerX: this.trainX,
          attackerZ: crashZ - 4,
          clockTime,
        });
      }
    }
  }

  /** @param {{x:number, z:number, idx:number, cd:number, hp:number, broken:boolean}} ob @param {import('../combat/fighter.js').TitanFighter} actor @param {import('../combat/fighter.js').TitanFighter[]} roster @param {number} clockTime */
  _triggerDowntownTeslaChain(ob, actor, roster, clockTime) {
    for (const p of this.obelisks) p.cd = 9.0;
    this.interactionsCount++;
    actor.boil = clamp(actor.boil + 30 * TUNE.boilMul, 0, 100);
    this.fx.ring(0, 0, 2.0, 15.5, 0x6ef4ff, 0.52);
    this.fx.ring(ob.x, ob.z, 1.4, 10.5, 0xffd24c, 0.45);
    for (const p of this.obelisks) {
      this.fx.burst(p.x * 0.5, 6.5, p.z * 0.5, { count: 8, colors: [0x6ef4ff, 0xffd24c, 0xffffff], speed: 20, size: 0.65, life: 0.46 });
    }
    this.audio.playCollapse(0.78);
    this.onCallout?.('TESLA REACTOR CHAIN-ARC!', `${actor.spec.name} siphons +30% Boil & shocks the central rotunda!`, '#7ef6ff');
    for (const v of roster) {
      if (!v.isAlive || v === actor) continue;
      if (Math.hypot(v.x, v.z) < 16.5 + v.spec.radius) {
        v.receiveHit({
          damage: 102,
          armorDamage: 58,
          balanceDamage: 34,
          knockX: (v.x / (Math.hypot(v.x, v.z) || 1)) * 12,
          knockZ: (v.z / (Math.hypot(v.x, v.z) || 1)) * 12,
          attackerX: 0,
          attackerZ: 0,
          clockTime,
        });
      }
    }
  }

  /** @param {import('../combat/fighter.js').TitanFighter | null} actor @param {import('../combat/fighter.js').TitanFighter[]} roster @param {number} clockTime */
  _triggerDowntownReactorVent(actor, roster, clockTime) {
    this.reactorVentCd = 10.0;
    this.interactionsCount++;
    this.fx.ring(0, 0, 1.8, 13.5, 0x56f4ff, 0.55);
    this.fx.burst(0, 2.5, 0, { count: 24, colors: [0x56f4ff, 0xffd24c, 0xffffff], speed: 26, size: 0.85, life: 0.65 });
    this.audio.playCollapse(0.85);
    this.onCallout?.('FUSION REACTOR VENT SURGE!', 'Subterranean plasma-steam column erupts through the glass rotunda!', '#7ef6ff');
    for (const v of roster) {
      if (!v.isAlive || v === actor) continue;
      if (Math.hypot(v.x, v.z) < 11.5 + v.spec.radius) {
        v.receiveHit({
          damage: 88,
          armorDamage: 45,
          balanceDamage: 26,
          knockX: (v.x / (Math.hypot(v.x, v.z) || 1)) * 11,
          knockZ: (v.z / (Math.hypot(v.x, v.z) || 1)) * 11,
          attackerX: 0,
          attackerZ: 0,
          clockTime,
        });
      }
    }
  }

  /** @param {number} dt @param {import('../combat/fighter.js').TitanFighter[]} roster @param {import('../combat/minions.js').MinionFighter[]} minions @param {number} clockTime */
  _stepHarbor(dt, roster, minions, clockTime) {
    if (!this.craneCollapsed) {
      for (const f of roster) if (f.isAlive) this._pushOutOfCylinder(f, 0, 0, 4.2);
    } else if (this.craneRoot && this.craneRoot.rotation.x < 1.38) {
      this.craneRoot.rotation.x = Math.min(1.4, this.craneRoot.rotation.x + dt * 1.65);
      this.craneRoot.position.y = Math.max(-1.8, this.craneRoot.position.y - dt * 1.8);
    }
    if (this.pendCooldown > 0) this.pendCooldown = Math.max(0, this.pendCooldown - dt);
    if (this.shipCatapultCd > 0) this.shipCatapultCd = Math.max(0, this.shipCatapultCd - dt);
    if (this.shipRockTimer > 0) this.shipRockTimer = Math.max(0, this.shipRockTimer - dt * 1.6);

    if (this.freighterMesh) {
      const rock = this.freighterBroken ? 0.34 : Math.sin(this.clock * 1.6) * 0.035 + Math.sin(this.clock * 11.0) * this.shipRockTimer * 0.16;
      this.freighterMesh.rotation.z = rock;
      this.freighterMesh.position.y = (this.freighterBroken ? -3.1 : -0.9) + Math.sin(this.clock * 1.9) * 0.18;
    }
    if (this.tankerMesh) {
      this.tankerMesh.rotation.z = this.tankerBroken ? -0.32 : Math.sin(this.clock * 1.5 + 1.4) * 0.04;
      this.tankerMesh.position.y = (this.tankerBroken ? -2.9 : -0.9) + Math.cos(this.clock * 1.8) * 0.16;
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

      for (const f of roster) {
        if (!f.isAlive || f.phase === 'power_victim') continue;
        const dist = Math.hypot(f.x - boxX, f.z - boxZ);
        if (!isWhipping && f.phase === 'active' && dist < 12.5) {
          this._launchHarborPendulum(f, boxX, boxZ);
        } else if (isWhipping && f !== this._pendSender && this.pendCooldown <= 0 && dist < f.spec.radius + 4.8) {
          this.pendCooldown = 0.55;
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
          this.hazards.spawn('frost', boxX, boxZ, 7.6, 11.0, -1);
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

    // 2. Broadside Freighter Winch Capstans (`(19.5, ±17.5)`) -> Foghorn + Tumbling Deck Container Avalanche!
    if (this.shipCatapultCd <= 0) {
      for (const f of roster) {
        if (!f.isAlive) continue;
        const nearCapstan = Math.abs(f.x - 19.5) < 8.5 && (Math.abs(f.z - -17.5) < 8.5 || Math.abs(f.z - 17.5) < 8.5);
        if (nearCapstan && (f.phase === 'active' || Math.hypot(f.knockVx, f.knockVz) > 9)) {
          this._triggerHarborShipAvalanche(f);
          break;
        }
      }
    }

    for (const c of this.tumblingCargo) {
      if (!c.active) continue;
      c.age += dt;
      c.vy -= 28 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      if (c.y < 1.6) {
        c.y = 1.6;
        c.vy = Math.abs(c.vy) * 0.44;
        c.vx *= 0.82;
        c.vz *= 0.82;
      }
      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.z += dt * 4.5;
      c.mesh.rotation.x += dt * 2.4;

      let hit = false;
      for (const v of roster) {
        if (!v.isAlive || v.slot === c.ownerSlot) continue;
        if (c.y < 13.5 && Math.hypot(v.x - c.x, v.z - c.z) < v.spec.radius + 3.4) {
          hit = true;
          v.receiveHit({
            damage: 105,
            armorDamage: 72,
            balanceDamage: 30,
            knockX: -14,
            knockZ: (c.vz / 12) * 8,
            attackerX: c.x + 6,
            attackerZ: c.z,
            clockTime,
          });
          break;
        }
      }
      if (hit || c.age > 2.6) {
        c.active = false;
        c.mesh.visible = false;
        this.fx.burst(c.x, 2.5, c.z, { count: 14, colors: [0xf2b632, 0xc43c34, 0x989ca6], speed: 18, size: 0.65, life: 0.48 });
      }
    }

    // 3. Quayside Deep-Water Shipping Slip Splashdown!
    for (const f of roster) {
      if (!f.isAlive || f.phase === 'power_victim') continue;
      const offEastSlip = f.x > 23.0 && Math.abs(f.z) > 14.8;
      const offNorthSlip = f.z < -26.0 && Math.abs(f.x) > 19.2;
      if (offEastSlip || offNorthSlip) {
        const lastSplash = this._splashCd.get(f) || -99;
        if (this.clock - lastSplash > 3.0) {
          this._splashCd.set(f, this.clock);
          this.interactionsCount++;
          f.cryoSlowTimer = Math.max(f.cryoSlowTimer || 0, 3.0);
          this.fx.ring(f.x, f.z, 2.4, 14.5, 0x7ee8ff, 0.6);
          this.fx.burst(f.x, 1.8, f.z, { count: 26, colors: [0x9ef6ff, 0xffffff, 0x2b8cb8], speed: 25, size: 0.88, life: 0.7 });
          this.audio.playCollapse(0.82);
          this.onCallout?.('QUAYSIDE OCEAN SPLASHDOWN!', `${f.spec.name} plunged into the deep harbor slip!`, '#7ef0ff');
          f.receiveHit({
            damage: 68,
            armorDamage: 30,
            balanceDamage: 22,
            knockX: offEastSlip ? -16 : 0,
            knockZ: offNorthSlip ? 16 : 0,
            attackerX: f.x + 5,
            attackerZ: f.z - 5,
            clockTime,
          });
        }
        if (offEastSlip) f.x = 21.8;
        if (offNorthSlip) f.z = -24.8;
      }
    }
  }

  /** @param {import('../combat/fighter.js').TitanFighter} f @param {number} boxX @param {number} boxZ */
  _launchHarborPendulum(f, boxX, boxZ) {
    const tangSign = Math.cos(this.jibYaw) * Math.sin(f.yaw) - Math.sin(this.jibYaw) * Math.cos(f.yaw) >= 0 ? 1 : -1;
    this.jibSpinVel = tangSign * 3.9;
    this._pendSender = f;
    this.pendCooldown = 0;
    this.interactionsCount++;
    this.fx.ring(boxX, boxZ, 1.5, 10.5, 0xffb838, 0.42);
    this.audio.playCollapse(0.78);
    this.onCallout?.('40-TON WRECKING CRANE WHIPPED!', 'Suspended cryo-container sweeps 360° across the pier!', '#ffc44d');
  }

  /** @param {import('../combat/fighter.js').TitanFighter} actor */
  _triggerHarborShipAvalanche(actor) {
    this.shipCatapultCd = 11.0;
    this.shipRockTimer = 1.0;
    this.interactionsCount++;
    this.audio.playCollapse(0.92);
    this.fx.ring(22.0, -18.0, 2.2, 16.0, 0xffa83e, 0.55);
    this.onCallout?.('FREIGHTER CARGO AVALANCHE!', `${actor.spec.name} rocks the moored cargo ship — containers rain onto the pier!`, '#ffb84d');
    for (let i = 0; i < this.tumblingCargo.length; i++) {
      const c = this.tumblingCargo[i];
      c.active = true;
      c.ownerSlot = actor.slot;
      c.age = 0;
      c.x = 31.0;
      c.y = 14.5 + i * 2.0;
      c.z = -25.0 + i * 9.5;
      c.vx = -17.5 - i * 2.2;
      c.vy = 7.5 + i * 1.5;
      c.vz = (i - 1) * 5.8;
      c.mesh.visible = true;
    }
  }

  /** @param {import('../combat/fighter.js').TitanFighter} actor @param {import('../combat/fighter.js').TitanFighter[]} roster @param {import('../combat/minions.js').MinionFighter[]} minions @param {number} clockTime */
  tryContextualInteract(actor, roster, minions, clockTime) {
    return trySetpieceContextualInteract(this, actor, roster, minions, clockTime);
  }

  /** @param {number} x @param {number} z @param {number} radius @param {number} dmg */
  damageAt(x, z, radius, dmg) {
    return damageSetpieceAt(this, x, z, radius, dmg);
  }

  /** @param {number} ox @param {number} oz @param {number} dirX @param {number} dirZ @param {number} maxLen @param {number} dmg */
  damageBeam(ox, oz, dirX, dirZ, maxLen, dmg) {
    for (let s = 6; s <= maxLen; s += 8) {
      damageSetpieceAt(this, ox + dirX * s, oz + dirZ * s, 5.5, dmg * 0.85);
    }
  }

  /** @param {import('../combat/fighter.js').TitanFighter} player */
  getPrompts(player) {
    return collectSetpiecePrompts(this, player);
  }

  /** @param {import('../combat/fighter.js').TitanFighter} f @param {number} cx @param {number} cz @param {number} cr */
  _pushOutOfCylinder(f, cx, cz, cr) {
    const dx = f.x - cx;
    const dz = f.z - cz;
    const d = Math.hypot(dx, dz) || 0.01;
    const minSep = f.spec.radius + cr;
    if (d < minSep) {
      f.x += (dx / d) * (minSep - d);
      f.z += (dz / d) * (minSep - d);
      return true;
    }
    return false;
  }
}

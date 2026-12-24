// @ts-check
/**
 * High-Density Isometric Arenas & Compartmentalized Destruction (`src/world/city.js`).
 */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { freezeStaticHierarchy } from '../gfx/geo-index.js';
import { clamp } from '../core/util.js';
import { getBuildingMatFx, stepCityLivingSystems, triggerBuildingRecoil } from './destruction-fx.js';
import { resolveStaticColliderPush } from './debris-physics.js';
import {
  buildGroundAndGrid,
  buildOuterDistrictAndSkyline,
  stampBuildingGeometry,
} from './city-arch.js';
import {
  ARENA_PAL,
  buildBiomeGroundAndSkyline,
  isCustomArenaStructure,
  stampCustomArenaStructure,
} from './arena-arch.js';
import {
  buildLivedInPropsAndHelis,
  crushLivedInPropsAt,
  stepLivedInProps,
} from './arena-props.js';
import { ARENA_SPECS } from './arenas.js';
import { applyCityDamageArea, resetCityDestructionState } from '../combat/arena-weapon-geo.js';
import { RuinFxManager } from './ruin-fx.js';
import { buildStoryTerrain, themeOf } from './story-arenas.js';
import {
  CityDebrisManager,
  advanceCompartmentStage,
  breakCompartmentStory,
  crushCompartmentAtY,
  getCellCollisionTopY,
  getCellStandingTopY,
  initBuildingCompartments,
  resetBuildingCompartments,
  stepBuildingCollapse,
} from './city-debris.js';

const _propMat = new THREE.Matrix4();
const _propPos = new THREE.Vector3();
const _propQuat = new THREE.Quaternion();
const _propScale = new THREE.Vector3();
const _propEuler = new THREE.Euler();

export class CityArena {
  /** @param {THREE.Scene} scene @param {import('../gfx/fx.js').FxManager} fx */
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.arenaRadius = 92;
    /** @type {KB.ArenaId} */
    this.arenaId = 'downtown_bayfront';
    /** Map edge as `[minX, maxX, minZ, maxZ]`, set by the story maps. @type {[number, number, number, number] | null} */
    this.bounds = null;
    this.root = new THREE.Group();
    this.arenaGroup = new THREE.Group();
    this.root.add(this.arenaGroup);
    scene.add(this.root);

    /** @type {KB.Building[]} */
    this.buildings = [];
    /** @type {Array<{x:number, z:number, hw:number, hd:number}>} */
    this.staticColliders = [];
    /** @type {import('./arena-props.js').LivedInProp[]} */
    this.streetProps = [];
    /** @type {Array<{group:THREE.Group, rotor:THREE.Object3D, angle:number, radius:number, height:number, speed:number}>} */
    this.helicopters = [];
    /** @type {THREE.Material[]} */
    this._occludeMatPool = [];
    /** @type {Array<{ group: THREE.Object3D, x: number, z: number, w: number, d: number, h: number, baseH?: number, occluding: number }>} */
    this.setpieceOccluders = [];
    /** @type {THREE.Material | null} */
    this._setpieceOccMat = null;

    /** @type {THREE.InstancedMesh[]} */
    this.propInsts = [];
    /** @type {THREE.InstancedMesh | null} */
    this.carInst = null;
    /** @type {THREE.InstancedMesh | null} */
    this.treeInst = null;
    this.propClock = 0;
    this.crushedPropsCount = 0;
    this.debris = new CityDebrisManager(this.root, fx);
    this.ruinFx = new RuinFxManager();

    this._nextId = 1;
    this._buildActiveArena();
  }

  /**
   * Switch to any of the 4 playable arenas at boot or mid-session with zero shader recompiles and zero geometry leaks.
   * @param {KB.ArenaId} arenaId
   */
  setArena(arenaId) {
    const nextId = ARENA_SPECS[arenaId] ? arenaId : 'downtown_bayfront';
    if (nextId === this.arenaId && this.buildings.length > 0) {
      this.reset();
      return;
    }
    this.arenaId = nextId;
    this._disposeArenaGeometry();
    this.debris.reset();
    this._buildActiveArena();
  }

  /** The place whose weather and sound this arena uses. */
  get themeId() {
    return themeOf(this.arenaId);
  }

  _disposeArenaGeometry() {
    this.arenaGroup.traverse((o) => {
      const m = /** @type {THREE.Mesh} */ (o);
      if (m.isMesh && m.geometry) m.geometry.dispose();
    });
    this.arenaGroup.clear();
    this.buildings.length = 0;
    this.staticColliders.length = 0;
    this.streetProps.length = 0;
    this.helicopters.length = 0;
    this.propInsts.length = 0;
    this.carInst = null;
    this.treeInst = null;
    this.crushedPropsCount = 0;
  }

  _buildActiveArena() {
    this._nextId = 1;
    const arenaSpec = ARENA_SPECS[this.arenaId] || ARENA_SPECS.downtown_bayfront;
    const story = /** @type {any} */ (arenaSpec).terrain ? /** @type {import('./story-terrain.js').StoryArena} */ (arenaSpec) : null;
    this.bounds = story?.bounds || null;
    if (story) {
      buildStoryTerrain(story, this.arenaGroup, this.staticColliders);
      this._populateBlocks();
    } else if (this.arenaId === 'downtown_bayfront') {
      buildGroundAndGrid(this.arenaGroup);
      this._populateBlocks();
      buildOuterDistrictAndSkyline(this.arenaGroup, this.staticColliders);
    } else {
      buildBiomeGroundAndSkyline(this.arenaId, this.arenaGroup, this.staticColliders);
      this._populateBlocks();
    }
    this.propInsts = buildLivedInPropsAndHelis(arenaSpec, this.arenaGroup, this.streetProps, this.helicopters);
    this.carInst = this.propInsts[0] || null;
    this.treeInst = this.propInsts[3] || null;
    this.crushedPropsCount = 0;
  }

  _populateBlocks() {
    const specList = (ARENA_SPECS[this.arenaId] || ARENA_SPECS.downtown_bayfront).buildings;
    for (let i = 0; i < specList.length; i++) {
      this._createBuilding(specList[i], i);
    }
  }

  /** @param {{x:number, z:number, w:number, d:number, h:number, tier:1|2|3, kind:string, shadow?:boolean, volatileKind?: KB.HazardKind | 'shock'}} spec @param {number} slotIdx */
  _createBuilding(spec, slotIdx) {
    const b = new Builder(ARENA_PAL);
    b.inlineGlow = true;
    b.keepNonIndexed = true;
    b.subdiv = true;
    const hMul = isCustomArenaStructure(spec.kind) ? 1.12 : 0.72;
    const scaledSpec = { ...spec, h: +(spec.h * hMul).toFixed(2) };
    const { w, d, h, kind } = scaledSpec;
    if (isCustomArenaStructure(kind)) {
      stampCustomArenaStructure(b, scaledSpec, 0, 0);
    } else {
      stampBuildingGeometry(b, scaledSpec, 0, 0);
    }

    const mesh = b.build(WORLD_TOON, { shadow: !!spec.shadow, receiveShadow: true });
    mesh.position.set(spec.x, 0, spec.z);
    freezeStaticHierarchy(mesh);
    this.arenaGroup.add(mesh);

    const maxHp = spec.tier === 3 ? 280 : spec.tier === 2 ? 120 : 48;
    const occludeMat = this._occludeMatPool[slotIdx];
    /** @type {KB.Building} */
    const bld = {
      id: this._nextId++,
      x: spec.x,
      z: spec.z,
      w,
      d,
      h,
      tier: spec.tier,
      hp: maxHp,
      maxHp,
      destroyed: false,
      collapseT: 0,
      occluding: 0,
      kind,
      mesh,
      occludeMat,
      volatileKind: spec.volatileKind,
      volatileTriggered: false,
    };
    initBuildingCompartments(bld);
    this.buildings.push(bld);
  }

  /** @param {boolean} on */
  setWarmVisibility(on) {
    this.scene.userData.hasOccluding = false;
    this.debris?.setWarmVisibility?.(on);
  }

  reset() {
    this.scene.userData.hasOccluding = false;
    this.debris.reset();
    this.ruinFx.reset();
    for (const bld of this.buildings) {
      const ba = /** @type {any} */ (bld);
      bld.destroyed = false;
      ba._ruinReg = false;
      ba._chain = false;
      ba._brokenByWalk = false;
      ba._volDemoCounted = false;
      ba._walkDemoCounted = false;
      delete ba._collapseAt;
      ba._lastBreakerSlot = -1;
      ba._recoilT = 0;
      ba._objDone = false;
      bld.volatileTriggered = false;
      bld.hp = bld.maxHp;
      bld.collapseT = 0;
      bld.occluding = 0;
      bld.mesh.visible = true;
      bld.mesh.matrixAutoUpdate = false;
      bld.mesh.position.set(bld.x, 0, bld.z);
      bld.mesh.rotation.set(0, 0, 0);
      bld.mesh.updateMatrix();
      bld.mesh.updateMatrixWorld(true);
      resetBuildingCompartments(bld);
      const solid = /** @type {THREE.Mesh | undefined} */ (bld.mesh.userData.solid);
      if (solid) {
        solid.material = WORLD_TOON;
        solid.layers.set(0);
      }
    }

    this.propClock = 0;
    this.crushedPropsCount = 0;
    const dirty = [false, false, false, false];
    for (const p of this.streetProps) {
      p.x = p.baseX;
      p.z = p.baseZ;
      /** @type {any} */ (p)._fly = false;
      if (!p.crushed && !p.motion) continue;
      p.crushed = false;
      _propEuler.set(0, p.yaw, 0);
      _propQuat.setFromEuler(_propEuler);
      _propScale.setScalar(p.scale || 0.85);
      _propMat.compose(_propPos.set(p.x, 0, p.z), _propQuat, _propScale);
      const inst = this.propInsts[p.tier];
      if (inst) {
        inst.setMatrixAt(p.idx, _propMat);
        dirty[p.tier] = true;
      }
    }
    for (let t = 0; t < 4; t++) {
      if (dirty[t] && this.propInsts[t]) this.propInsts[t].instanceMatrix.needsUpdate = true;
    }
    resetCityDestructionState(this);
  }

  /** @param {KB.Building} bld @param {KB.BuildingCompartment} cell */
  getCellStandingTopY(bld, cell) {
    return getCellStandingTopY(bld, cell);
  }

  /** @param {KB.Building} bld @param {KB.BuildingCompartment} cell */
  getCellCollisionTopY(bld, cell) {
    return getCellCollisionTopY(bld, cell);
  }

  /**
   * @param {KB.Building} bld @param {KB.BuildingCompartment} cell
   * @param {number} yCrush @param {number} dirX @param {number} dirZ
   */
  crushCompartmentAtY(bld, cell, yCrush, dirX, dirZ) {
    const res = crushCompartmentAtY(bld, cell, yCrush, dirX, dirZ, this.debris, this.fx);
    if (res.newlyBroken || res.stage3Breached) triggerBuildingRecoil(bld, dirX, dirZ, 0.65);
    return res;
  }

  /** @param {number} x @param {number} z @param {number} radius @param {any} [punter=null] @param {number} [dirX=0] @param {number} [dirZ=0] */
  crushStreetPropsAt(x, z, radius, punter = null, dirX = 0, dirZ = 0) {
    const pObj = typeof punter === 'number' ? (punter >= 0 ? /** @type {any} */ (this)._roster?.find((/** @type {any} */ f) => f?.slot === punter) || null : null) : punter;
    this.crushedPropsCount += crushLivedInPropsAt(
      this.themeId,
      this.streetProps,
      this.propInsts,
      this.fx,
      this.debris,
      x,
      z,
      radius,
      /** @type {any} */ (this)._audio || null,
      pObj,
      dirX,
      dirZ
    );
  }

  /** Transfer an intact street vehicle/pod directly into a Titan's hand without launching a duplicate ghost car.
   * @param {any} prop */
  consumeStreetProp(prop) {
    if (!prop || prop.crushed) return;
    prop.crushed = true;
    prop._fly = false;
    this.crushedPropsCount++;
    const inst = this.propInsts[prop.tier];
    if (inst) {
      _propScale.set(0, 0, 0);
      _propMat.compose(_propPos.set(prop.x, -50, prop.z), _propQuat, _propScale);
      inst.setMatrixAt(prop.idx, _propMat);
      inst.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Compartmentalized body-vs-building resolution:
   * Checks ONLY standing structural compartments (`cell.stage < 3`), so smashing through one wing or corner
   * leaves the unhit half of the building standing and carves a physical walkable breach through the ruined bay!
   *
   * @param {{ x:number, z:number, radius:number, slot?:number }} body
   * @param {number} [forceTier=1]
   * @param {number} [structDamage=0]
   * @param {any} [actor=null]
   * @returns {KB.Building | null}
   */
  resolveBody(body, forceTier = 1, structDamage = 0, actor = null) {
    if (forceTier >= 2 || structDamage > 0) {
      this.debris.scatterAt(body.x, body.z, 0, 0, body.radius * 1.15, forceTier >= 3 ? 1.15 : 0.75);
    } else if (Math.random() < 0.22) {
      this.debris.scatterAt(body.x, body.z, 0, 0, body.radius * 0.85, 0.38);
    }

    const actSlot = typeof actor === 'number' ? actor : typeof actor?.slot === 'number' ? actor.slot : typeof body.slot === 'number' ? body.slot : -1;
    this.crushStreetPropsAt(body.x, body.z, body.radius, actor || body);

    /** @type {KB.Building | null} */
    let breachedBuilding = null;

    for (const bld of this.buildings) {
      if (
        Math.abs(body.x - bld.x) >= bld.w * 0.5 + body.radius ||
        Math.abs(body.z - bld.z) >= bld.d * 0.5 + body.radius
      ) {
        continue;
      }

      const cells = bld.cells || [];

      // 1. Cutscene trajectory clearance (`structDamage >= 900`): cave all overlapping bays immediately
      if (structDamage >= 900) {
        for (const cell of cells) {
          const cx = clamp(body.x, cell.x - cell.hw, cell.x + cell.hw);
          const cz = clamp(body.z, cell.z - cell.hd, cell.z + cell.hd);
          const dx = body.x - cx;
          const dz = body.z - cz;
          if (dx * dx + dz * dz >= body.radius * body.radius) continue;
          const plen = Math.hypot(cell.x - body.x, cell.z - body.z) || 1;
          const res = crushCompartmentAtY(bld, cell, 0, (cell.x - body.x) / plen, (cell.z - body.z) / plen, this.debris, this.fx);
          if (res.newlyBroken || res.stage3Breached) {
            breachedBuilding = bld;
            if (actSlot >= 0) /** @type {any} */ (bld)._lastBreakerSlot = actSlot;
          }
        }
        continue;
      }

      // 2. Live gameplay contact: rank intersecting standing compartments by deepest contact (smallest d2)
      if (forceTier >= bld.tier || structDamage > 0) {
        /** @type {Array<{cell: KB.BuildingCompartment, d2: number}>} */
        const touched = [];
        const r2 = body.radius * body.radius;
        for (const cell of cells) {
          const cx = clamp(body.x, cell.x - cell.hw, cell.x + cell.hw);
          const cz = clamp(body.z, cell.z - cell.hd, cell.z + cell.hd);
          const dx = body.x - cx;
          const dz = body.z - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 < r2) touched.push({ cell, d2 });
        }
        touched.sort((a, b) => a.d2 - b.d2);

        const canFullBreach = forceTier >= bld.tier || structDamage >= 110;
        const maxBreak = canFullBreach ? touched.length : 2;
        const limit = Math.min(maxBreak, touched.length);
        for (let i = 0; i < limit; i++) {
          const cell = touched[i].cell;
          if (cell.stage >= 3 || (!canFullBreach && cell.cooldown > 0)) continue;
          cell.cooldown = canFullBreach ? 0.04 : 0.18;
          const plen = Math.hypot(cell.x - body.x, cell.z - body.z) || 1;
          const ndx = (cell.x - body.x) / plen;
          const ndz = (cell.z - body.z) / plen;

          if (canFullBreach) {
            const res = crushCompartmentAtY(bld, cell, 0, ndx, ndz, this.debris, this.fx);
            if (res.newlyBroken || res.stage3Breached) {
              breachedBuilding = bld;
              if (actSlot >= 0) /** @type {any} */ (bld)._lastBreakerSlot = actSlot;
            }
          } else {
            const nextStage = /** @type {1|2|3} */ (
              Math.min(3, cell.stage + (structDamage >= 55 ? 2 : 1))
            );
            if (advanceCompartmentStage(bld, cell, nextStage, ndx, ndz, this.debris, this.fx, i * 0.18) === 2) {
              breachedBuilding = bld;
              if (actSlot >= 0) /** @type {any} */ (bld)._lastBreakerSlot = actSlot;
            }
          }
        }
      }

      // 3. Push body out of any compartments whose structural columns are still intact (`getCellCollisionTopY > 1.8`)
      for (const cell of cells) {
        if (getCellCollisionTopY(bld, cell) <= 1.8) continue;
        const cx = clamp(body.x, cell.x - cell.hw, cell.x + cell.hw);
        const cz = clamp(body.z, cell.z - cell.hd, cell.z + cell.hd);
        const dx = body.x - cx;
        const dz = body.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= body.radius * body.radius) continue;

        if (d2 > 0.00001) {
          const dist = Math.sqrt(d2);
          const push = body.radius - dist;
          body.x += (dx / dist) * push;
          body.z += (dz / dist) * push;
        } else {
          const sxSign = body.x >= bld.x ? 1 : -1;
          const szSign = body.z >= bld.z ? 1 : -1;
          const outX = cell.x + sxSign * cell.hw - body.x + sxSign * body.radius;
          const outZ = cell.z + szSign * cell.hd - body.z + szSign * body.radius;
          if (Math.abs(outX) <= Math.abs(outZ)) body.x += outX;
          else body.z += outZ;
        }
      }
    }

    if (this.staticColliders.length > 0) {
      for (const sc of this.staticColliders) {
        const p = resolveStaticColliderPush(body.x, body.z, body.radius, sc);
        if (p) {
          body.x += p.px;
          body.z += p.pz;
        }
      }
    }

    if (this.bounds) {
      body.x = clamp(body.x, this.bounds[0], this.bounds[1]);
      body.z = clamp(body.z, this.bounds[2], this.bounds[3]);
    } else if (this.arenaId === 'downtown_bayfront' || this.arenaId === 'lantern_market') {
      body.x = clamp(body.x, -91.5, 91.5);
      body.z = clamp(body.z, -91.5, 91.5);
    } else if (this.arenaId === 'harbor_pier') {
      body.x = clamp(body.x, -89.5, 62.5);
      body.z = clamp(body.z, -64.5, 90.5);
    } else if (this.arenaId === 'dmz_strait_bridge') {
      body.x = clamp(body.x, -22.8, 22.8);
      body.z = clamp(body.z, -86.0, 86.0);
    } else if (this.arenaId === 'coastal_agro_port') {
      body.x = clamp(body.x, -72.0, 72.0);
      body.z = clamp(body.z, -60.0, 50.0);
    } else if (this.arenaId === 'green_ark_blastgates') {
      body.x = clamp(body.x, -72.0, 72.0);
      body.z = clamp(body.z, -56.5, 74.0);
    } else if (this.arenaId === 'wasteland_ark_railyard') {
      body.x = clamp(body.x, -74.0, 74.0);
      body.z = clamp(body.z, -57.5, 74.0);
    } else {
      const maxR =
        this.arenaId === 'eden_domes'
          ? 86.0
          : this.arenaId === 'atoll_proving_ground'
            ? 75.0
            : this.arenaId === 'subterranean_hatchery'
              ? 75.5
              : 63.5;
      const dCenter = Math.hypot(body.x, body.z);
      if (dCenter > maxR) {
        const k = maxR / dCenter;
        body.x *= k;
        body.z *= k;
      }
    }
    return breachedBuilding;
  }

  /**
   * Crush building compartments under a 60,000-ton monster falling, toppling over, or flying through the air!
   * Shears through every story at and above the monster's current falling elevation `y` (down to `story 0` near ground),
   * while leaving unhit wings of the building standing!
   *
   * @param {number} x @param {number} y @param {number} z
   * @param {number} radius
   * @param {number} [dirX=0] @param {number} [dirZ=0]
   * @param {number} [maxBays=3]
   * @returns {{ hits: number, breached: number, building: KB.Building | null }}
   */
  crushByFallingTitan(x, y, z, radius, dirX = 0, dirZ = 0, maxBays = 3) {
    this.debris.scatterAt(x, z, dirX, dirZ, radius * 1.2, 1.1);
    const r2 = radius * radius;
    /** @type {Array<{bld: KB.Building, cell: KB.BuildingCompartment, d2: number}>} */
    const cands = [];

    for (const bld of this.buildings) {
      const standH = bld.maxStandingH ?? bld.h;
      if (y > standH + 2.5) continue;
      if (
        Math.abs(x - bld.x) > bld.w * 0.5 + radius ||
        Math.abs(z - bld.z) > bld.d * 0.5 + radius
      ) {
        continue;
      }
      for (const cell of bld.cells || []) {
        const cx = clamp(x, cell.x - cell.hw, cell.x + cell.hw);
        const cz = clamp(z, cell.z - cell.hd, cell.z + cell.hd);
        const dx = x - cx;
        const dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 <= r2) cands.push({ bld, cell, d2 });
      }
    }

    cands.sort((a, b) => a.d2 - b.d2);
    let hits = 0;
    let breached = 0;
    /** @type {KB.Building | null} */
    let hitBuilding = null;
    const limit = Math.min(maxBays, cands.length);

    for (let i = 0; i < limit; i++) {
      const { bld, cell } = cands[i];
      if (getCellStandingTopY(bld, cell) <= y - 0.5) continue;
      const outX = dirX !== 0 || dirZ !== 0 ? dirX : cell.x - x;
      const outZ = dirX !== 0 || dirZ !== 0 ? dirZ : cell.z - z;
      const olen = Math.hypot(outX, outZ) || 1;
      const onx = outX / olen;
      const onz = outZ / olen;
      const res = crushCompartmentAtY(bld, cell, y, onx, onz, this.debris, this.fx);
      if (res.newlyBroken || res.stage3Breached) {
        hits++;
        hitBuilding = bld;
        triggerBuildingRecoil(bld, onx, onz, 0.65);
        if (res.stage3Breached) breached++;
      }
    }

    return { hits, breached, building: hitBuilding };
  }

  /**
   * @param {number} x @param {number} y @param {number} z
   * @param {number} radius @param {1|2|3} maxTier @param {number} dmg
   * @param {number} [dirX=0] @param {number} [dirZ=0] @param {number} [breakerSlot=-1]
   * @returns {{ hits: number, breached: number, spBroke?: number, sheared: number, hasGlass: boolean, matKind: string, hitBld: KB.Building | null, hpFrac?: number }}
   */
  strikeBuildingAt(x, y, z, radius, maxTier, dmg, dirX = 0, dirZ = 0, breakerSlot = -1) {
    const dl = Math.hypot(dirX, dirZ);
    const ndx = dl > 0.001 ? dirX / dl : 0;
    const ndz = dl > 0.001 ? dirZ / dl : 0;
    const punter = breakerSlot >= 0 ? /** @type {any} */ (this)._roster?.find((/** @type {any} */ f) => f?.slot === breakerSlot) || null : null;
    this.crushStreetPropsAt(x, z, radius * 1.35, punter, ndx, ndz);
    const spHit = /** @type {any} */ (this).arenaEnv?.setpieces?.damageAt?.(x, z, radius * 1.2, dmg, breakerSlot);
    this.debris.scatterAt(x, z, ndx, ndz, radius * 1.15, 0.95);
    const r2 = radius * radius;
    const maxBays = radius >= 6.2 ? 3 : 2;
    /** @type {Array<{bld: KB.Building, cell: KB.BuildingCompartment, d2: number}>} */
    const cands = [];

    for (const bld of this.buildings) {
      if (
        Math.abs(x - bld.x) > bld.w * 0.5 + radius ||
        Math.abs(z - bld.z) > bld.d * 0.5 + radius
      ) {
        continue;
      }
      for (const cell of bld.cells || []) {
        if (cell.stage >= 3) continue;
        const cx = clamp(x, cell.x - cell.hw, cell.x + cell.hw);
        const cz = clamp(z, cell.z - cell.hd, cell.z + cell.hd);
        const dx = x - cx;
        const dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 <= r2) cands.push({ bld, cell, d2 });
      }
    }

    cands.sort((a, b) => a.d2 - b.d2);
    let hits = 0;
    let breached = 0;
    let sheared = 0;
    let hasGlass = false;
    /** @type {KB.Building | null} */
    let hitBld = null;
    const recoiled = new Set();
    const limit = Math.min(maxBays, cands.length);

    for (let i = 0; i < limit; i++) {
      const { bld, cell, d2 } = cands[i];
      if (!hitBld) hitBld = bld;
      const ba = /** @type {any} */ (bld);
      ba._brokenByWalk = false;
      ba._combatDamaged = true;
      if (breakerSlot >= 0) ba._lastBreakerSlot = breakerSlot;
      const prox = 1 - Math.sqrt(d2) / Math.max(0.5, radius);
      const tierMul = bld.tier > maxTier ? 0.58 : 1.0;
      const effDmg = dmg * tierMul * (i === 0 ? 1.0 : 0.45 + 0.45 * prox);
      cell.hp -= effDmg;
      bld.hp = Math.max(0, bld.hp - effDmg);
      hits++;
      const matFxBld = getBuildingMatFx(bld.kind);
      if (matFxBld.glassRatio >= 0.25 || bld.kind === 'brick_midrise' || bld.kind === 'midrise_office' || bld.kind === 'stepped_artdeco') {
        hasGlass = true;
      }

      const storyHit = clamp(Math.floor((y / Math.max(4.0, bld.h)) * 4), 0, 3);
      const outX = dirX !== 0 || dirZ !== 0 ? dirX : cell.x - x;
      const outZ = dirX !== 0 || dirZ !== 0 ? dirZ : cell.z - z;
      const olen = Math.hypot(outX, outZ) || 1;
      const nx = outX / olen;
      const nz = outZ / olen;
      if (!recoiled.has(bld)) {
        recoiled.add(bld);
        triggerBuildingRecoil(bld, nx, nz, dmg >= 85 ? 1.25 : 0.85);
      }

      const hpFrac = cell.hp / cell.maxHp;
      if (hpFrac <= 0.68) {
        const breakStory = hpFrac <= 0.05 ? 0 : hpFrac <= 0.38 ? Math.min(storyHit, 1) : Math.max(1, storyHit);
        const stgRes = breakCompartmentStory(bld, cell, breakStory, nx, nz, this.debris, this.fx, i * 0.22);
        if (stgRes === 2) breached++;
        else if (stgRes === 1) sheared++;
      } else {
        bld.damaged = true;
        bld.activeCollapse = true;
        if (!cell.leanX && !cell.leanZ) {
          cell.leanX = nx;
          cell.leanZ = nz;
        }
        const chipY = clamp(y, 1.8, bld.h - 0.5);
        const matFx = getBuildingMatFx(bld.kind);
        this.debris.spawnArchitecturalDebris(bld.kind, cell.x, chipY, cell.z, cell.hw, cell.hd, nx, nz, 3, 1);
        this.fx.burst(cell.x - nx * cell.hw * 0.6, chipY, cell.z - nz * cell.hd * 0.6, {
          count: 6,
          colors: matFx.sparkCols,
          speed: 15,
          size: 0.42,
          life: 0.5,
          dirX: -nx,
          dirZ: -nz,
        });
      }
    }

    let spHp;
    let spMat = '';
    if (spHit && typeof spHit === 'object' && spHit.hits > 0) {
      hits += spHit.hits;
      breached += spHit.broke;
      if (!hitBld) {
        spMat = spHit.matKind || '';
        spHp = spHit.hpFrac;
      }
    }
    return {
      hits,
      breached,
      spBroke: spHit?.broke || 0,
      sheared,
      hasGlass,
      matKind: hitBld?.kind || spMat || (hasGlass ? 'glass' : 'concrete'),
      hitBld,
      hpFrac: spHp,
    };
  }

  /** @param {number} x @param {number} z @param {number} radius @param {1|2|3} maxTier @param {number} dmg @param {number} [breakerSlot=-1] */
  damageArea(x, z, radius, maxTier, dmg, breakerSlot = -1) {
    return applyCityDamageArea(this, x, z, radius, maxTier, dmg, breakerSlot, advanceCompartmentStage);
  }

  /**
   * @param {KB.Building} bld
   * @param {number} dmg
   * @param {number} [dirX=0] @param {number} [dirZ=0]
   * @param {number} [hitX] @param {number} [hitZ] @param {number} [breakerSlot=-1]
   */
  damageBuilding(bld, dmg, dirX = 0, dirZ = 0, hitX = bld.x, hitZ = bld.z, breakerSlot = -1) {
    const ba = /** @type {any} */ (bld);
    ba._brokenByWalk = false;
    if (breakerSlot >= 0) ba._lastBreakerSlot = breakerSlot;
    const cells = bld.cells || [];
    if (!cells.length) return false;

    if (dmg >= 900) {
      let anyBreached = false;
      const sorted = cells.slice().sort((a, b) => Math.hypot(a.x - hitX, a.z - hitZ) - Math.hypot(b.x - hitX, b.z - hitZ));
      const maxCore = Math.max(2, Math.floor(cells.length * 0.45));
      for (let i = 0; i < sorted.length; i++) {
        const c = sorted[i];
        /** @type {0|1|2|3} */
        const stg = i < maxCore ? 3 : i < Math.floor(cells.length * 0.78) ? 2 : 0;
        if (stg !== 0 && advanceCompartmentStage(bld, c, stg, dirX, dirZ, this.debris, this.fx, i * 0.18) === 2) {
          anyBreached = true;
        }
      }
      bld.destroyed = true;
      bld.hp = 0;
      return anyBreached ? 2 : 1;
    }

    /** @type {KB.BuildingCompartment | null} */
    let targetCell = null;
    let bestD2 = Infinity;
    for (const c of cells) {
      if (c.stage >= 3) continue;
      const dx = c.x - hitX;
      const dz = c.z - hitZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        targetCell = c;
      }
    }
    if (!targetCell) return 0;

    targetCell.hp -= dmg;
    bld.hp = Math.max(0, bld.hp - dmg);
    const hpFrac = targetCell.hp / targetCell.maxHp;
    /** @type {0|1|2|3} */
    const wantStage = hpFrac <= 0 ? 3 : hpFrac <= 0.36 ? 2 : hpFrac <= 0.72 ? 1 : 0;
    if (wantStage !== 0 && wantStage > targetCell.stage) {
      return advanceCompartmentStage(bld, targetCell, wantStage, dirX, dirZ, this.debris, this.fx);
    }
    bld.damaged = true;
    bld.activeCollapse = true;
    if (!targetCell.leanX && !targetCell.leanZ && (dirX !== 0 || dirZ !== 0)) {
      const dl2 = Math.hypot(dirX, dirZ) || 1;
      targetCell.leanX = dirX / dl2;
      targetCell.leanZ = dirZ / dl2;
    }
    triggerBuildingRecoil(bld, dirX, dirZ, 0.7);
    if (dmg >= 10 && Math.random() < 0.35) {
      this.debris.spawnArchitecturalDebris(bld.kind, targetCell.x, Math.min(bld.h * 0.6, 8), targetCell.z, 2.2, 2.2, dirX, dirZ, 1, 0);
    }
    return 0;
  }

  /**
   * Sweep a wide colossal Breath Beam against individual standing compartments (`cell.stage < 3`),
   * boring a blazing multi-bay breach through one wing of a skyscraper while showering molten debris & glass!
   *
   * @param {number} ox @param {number} oz
   * @param {number} dirX @param {number} dirZ
   * @param {number} maxLen @param {number} dmg
   * @param {number} [beamY=10.5]
   * @param {number} [breakerSlot=-1]
   * @returns {{ hitLen: number, collapsed: boolean, hitting: boolean, matKind: string, hitBld: KB.Building | null, spBroke: number }}
   */
  traceBeamDamage(ox, oz, dirX, dirZ, maxLen, dmg, beamY = 10.5, breakerSlot = -1) {
    let bestLen = maxLen;
    /** @type {KB.Building | null} */
    let hitBld = null;
    /** @type {KB.BuildingCompartment | null} */
    let hitCell = null;

    for (const bld of this.buildings) {
      const bdx = bld.x - ox;
      const bdz = bld.z - oz;
      const bProj = bdx * dirX + bdz * dirZ;
      const maxHalf = Math.max(bld.w, bld.d) * 0.75;
      if (bProj < -maxHalf || bProj > bestLen + maxHalf) continue;
      if (Math.abs(bdx * dirZ - bdz * dirX) > maxHalf + 3.4) continue;

      for (const c of bld.cells || []) {
        if (getCellCollisionTopY(bld, c) <= 2.4) continue;
        const cdx = c.x - ox;
        const cdz = c.z - oz;
        const proj = cdx * dirX + cdz * dirZ;
        if (proj <= 2.0 || proj >= bestLen) continue;
        const perp = Math.abs(cdx * dirZ - cdz * dirX);
        if (perp < Math.max(c.hw, c.hd) * 1.25 + 1.45) {
          bestLen = Math.max(2.2, proj - Math.min(c.hw, c.hd) * 0.65);
          hitBld = bld;
          hitCell = c;
        }
      }
    }

    const spRes = /** @type {any} */ (this).arenaEnv?.setpieces?.damageBeam?.(ox, oz, dirX, dirZ, bestLen, dmg, breakerSlot);
    const spHit = Boolean(spRes?.hit);
    const outLen = spHit && typeof spRes.hitLen === 'number' ? Math.min(bestLen, spRes.hitLen) : bestLen;

    let collapsed = false;
    if (hitBld && hitCell && (!spHit || spRes.hitLen >= bestLen - 0.5)) {
      const dmgRes = this.damageBuilding(hitBld, dmg, dirX, dirZ, hitCell.x, hitCell.z, breakerSlot);
      collapsed = dmgRes === 2;
      const sx = ox + dirX * bestLen;
      const sz = oz + dirZ * bestLen;
      const sy = clamp(beamY, 2.2, hitBld.h - 0.8);
      for (const c of hitBld.cells || []) {
        if (c === hitCell || c.stage >= 3) continue;
        if (Math.hypot(c.x - hitCell.x, c.z - hitCell.z) <= Math.max(c.hw, c.hd) * 2.3) {
          c.hp -= dmg * 0.45;
          if (c.hp <= c.maxHp * 0.55 && c.stage === 0) {
            advanceCompartmentStage(hitBld, c, 1, dirX, dirZ, this.debris, this.fx, 0.12);
          }
        }
      }
      const clk = this.propClock || 0;
      const hbAny = /** @type {any} */ (hitBld);
      if ((!hbAny._beamDebT || clk - hbAny._beamDebT >= 0.09) && Math.random() < 0.65) {
        hbAny._beamDebT = clk;
        this.debris.spawnArchitecturalDebris(hitBld.kind, sx, sy, sz, 2.4, 2.4, -dirX, -dirZ, 2, 1);
      }
    }
    const beamPunter = breakerSlot >= 0 ? /** @type {any} */ (this)._roster?.find((/** @type {any} */ f) => f?.slot === breakerSlot) || null : null;
    for (let s = 5; s <= outLen; s += 6.5) {
      this.crushStreetPropsAt(ox + dirX * s, oz + dirZ * s, 5.2, beamPunter, dirX, dirZ);
    }
    return {
      hitLen: outLen,
      collapsed: collapsed || (spRes?.broke || 0) > 0,
      hitting: Boolean(hitCell) || spHit,
      matKind: hitBld?.kind || spRes?.matKind || 'concrete',
      hitBld,
      spBroke: spRes?.broke || 0,
    };
  }

  /**
   * Collapse every remaining standing bay of a doomed building outward in staggered wave cadence.
   * @param {KB.Building} bld @param {number} [dirX=0] @param {number} [dirZ=1] @param {number} [stagger=0.08]
   */
  cascadeCollapseBuilding(bld, dirX = 0, dirZ = 1, stagger = 0.08) {
    if (!bld?.cells?.length) return;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;
    const open = bld.cells.filter((c) => c.stage < 3);
    open.sort((a, b) => Math.hypot(a.x - bld.x, a.z - bld.z) - Math.hypot(b.x - bld.x, b.z - bld.z));
    for (let i = 0; i < open.length; i++) {
      advanceCompartmentStage(bld, open[i], 3, nx, nz, this.debris, this.fx, i * stagger);
    }
    bld.destroyed = true;
    bld.hp = 0;
    bld.activeCollapse = true;
  }

  findNearestIntactBuilding(x, z, maxDist = 28) {
    /** @type {KB.Building | null} */
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (const bld of this.buildings) {
      if (bld.destroyed) continue;
      const dx = bld.x - x;
      const dz = bld.z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = bld;
      }
    }
    return best;
  }

  /**
   * @param {THREE.Vector3} _camFwd
   * @param {THREE.Vector3} _targetA @param {THREE.Vector3} _targetB @param {number} _dt
   * @param {THREE.Vector3 | null} [_targetC=null] @param {THREE.Vector3 | null} [_targetD=null]
   */
  updateOcclusion(_camFwd, _targetA, _targetB, _dt, _targetC = null, _targetD = null) {
    this.scene.userData.hasOccluding = false;
  }

  /** @param {number} dt */
  update(dt) {
    if (this.debris && !this.debris.isWaterAt && /** @type {any} */ (this).arenaEnv) {
      this.debris.isWaterAt = /** @type {any} */ (this).arenaEnv.isWaterAt;
    }
    stepCityLivingSystems(this, dt, stepBuildingCollapse, stepLivedInProps);

    for (const h of this.helicopters) {
      h.angle += h.speed * dt;
      const x = Math.cos(h.angle) * h.radius;
      const z = Math.sin(h.angle) * h.radius;
      h.group.position.set(x, h.height, z);
      h.group.rotation.y = -h.angle + Math.PI;
      h.rotor.rotation.y += dt * 22;
    }
  }
}

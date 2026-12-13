// @ts-check
/**
 * Coherent Art-Directed Isometric 3D VFX Engine (`src/gfx/fx.js`).
 *  - Dual-layer 3D crescent weapon/tail trails (wide elemental wake + HDR-blooming inner razor core + tangential particle peel).
 *  - Upright 3D Parry & Mutual-Clash shock-halos aligned perpendicular to the two-body collision plane.
 *  - Ground-hugging seismic dust billows under footsteps, run-ups, heel skids, and collapses (inside the 1-call `InstancedMesh`!).
 *  - Counter-wound double-helix Breath Beams with ground-scouring V-wakes, 1-call instanced 3D permafrost spikes,
 *    and 1-call instanced persistent asphalt craters & skid trenches.
 */
import * as THREE from 'three';
import {
  buildDoubleHelixGeo,
  buildDualSlashArcGeo,
  buildIceSpikeClusterGeo,
  buildImpactStarHaloGeo,
  buildJaggedScarGeo,
  buildMortarBombGeo,
  createBeamGroup,
  createClinchGaugeMesh,
  createTelegraphEntry,
  getBiomeStompPalette,
  orientStretchedSpark,
  resolveScarColor,
  updateBeamGroup,
  updateTelegraphBuffers,
} from './fx-geo.js';
import { createWeaponRibbonPool, stepWeaponRibbonPool, updateWeaponRibbonPool } from './weapon-ribbons.js';
import { BiomeWeather } from './weather.js';

const PARTICLE_POOL_SIZE = 384;
const PRIORITY_PARTICLE_SLOTS = 48;
const SPIKE_POOL_SIZE = 32;
const SCAR_POOL_SIZE = 56;
const RING_POOL_SIZE = 16;
const SLASH_POOL_SIZE = 6;
const HALO_POOL_SIZE = 3;
const MORTAR_POOL_SIZE = 9;

const _dummyM = new THREE.Matrix4();
const _dummyQ = new THREE.Quaternion();
const _dummyE = new THREE.Euler();
const _dummyP = new THREE.Vector3();
const _dummyS = new THREE.Vector3();
const _dummyC = new THREE.Color();
const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0);

export class FxManager {
  /** @param {THREE.Scene} scene */
  constructor(scene) {
    this.scene = scene;

    // 1. Single-draw-call InstancedMesh for ALL 260 3D particles & dust puffs!
    this.boxGeo = new THREE.BoxGeometry(1, 1, 1);
    this.instMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.instMesh = new THREE.InstancedMesh(this.boxGeo, this.instMat, PARTICLE_POOL_SIZE);
    this.instMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instMesh.frustumCulled = false;

    /** @type {Array<{x:number, y:number, z:number, rx:number, ry:number, vx:number, vy:number, vz:number, life:number, maxLife:number, grav:number, drag:number, grow:number, spin:number, s0:number}>} */
    this.particles = [];
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.instMesh.setMatrixAt(i, _zeroM);
      this.instMesh.setColorAt(i, _dummyC.setHex(0xffffff));
      this.particles.push({
        x: 0,
        y: -50,
        z: 0,
        rx: 0,
        ry: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        grav: 24,
        drag: 0,
        grow: 0,
        spin: 3,
        s0: 1,
      });
    }
    this.instMesh.instanceMatrix.needsUpdate = true;
    if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
    scene.add(this.instMesh);
    this._activeParticleCount = 0;

    // 2. 1-call InstancedMesh for 32 3D Permafrost Crystal Clusters!
    const spikeGeo = buildIceSpikeClusterGeo();
    this.spikeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false });
    this.spikeInst = new THREE.InstancedMesh(spikeGeo, this.spikeMat, SPIKE_POOL_SIZE);
    this.spikeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.spikeInst.frustumCulled = false;
    /** @type {Array<{x:number, z:number, yaw:number, tilt:number, scale:number, life:number, maxLife:number}>} */
    this.spikes = [];
    for (let i = 0; i < SPIKE_POOL_SIZE; i++) {
      this.spikeInst.setMatrixAt(i, _zeroM);
      this.spikeInst.setColorAt(i, _dummyC.setHex(i % 2 === 0 ? 0xffffff : 0xb2f2ff));
      this.spikes.push({ x: 0, z: 0, yaw: 0, tilt: 0, scale: 1, life: 0, maxLife: 1.65 });
    }
    this.spikeInst.instanceMatrix.needsUpdate = true;
    if (this.spikeInst.instanceColor) this.spikeInst.instanceColor.needsUpdate = true;
    scene.add(this.spikeInst);
    this._activeSpikeCount = 0;

    // 3. Single-draw-call Ring-Buffered InstancedMesh for 56 Jagged Elemental Impact Craters & Skid Trenches!
    const scarGeo = buildJaggedScarGeo();
    this.scarMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.scarInst = new THREE.InstancedMesh(scarGeo, this.scarMat, SCAR_POOL_SIZE);
    this.scarInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scarInst.frustumCulled = false;
    for (let i = 0; i < SCAR_POOL_SIZE; i++) {
      this.scarInst.setMatrixAt(i, _zeroM);
      this.scarInst.setColorAt(i, _dummyC.setHex(0x11131a));
    }
    this.scarInst.instanceMatrix.needsUpdate = true;
    if (this.scarInst.instanceColor) this.scarInst.instanceColor.needsUpdate = true;
    scene.add(this.scarInst);
    this._scarHead = 0;
    this._scarCraterHex = 0x10121a;
    this._scarSkidHex = 0x161924;
    this._weatherLookX = 0;
    this._weatherLookZ = 0;
    this._weatherYaw = 0.785;
    this.weather = new BiomeWeather(scene);

    // 4. Single-draw-call InstancedMesh for Pooled Ground Shockwave Rings (`-8..-15` peak calls!)
    this.ringGeo = new THREE.RingGeometry(0.75, 1.0, 26);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.ringInst = new THREE.InstancedMesh(this.ringGeo, this.ringMat, RING_POOL_SIZE);
    this.ringInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ringInst.frustumCulled = false;
    this.ringInst.visible = false;
    /** @type {Array<{x:number, y:number, z:number, hex:number, life:number, maxLife:number, r0:number, r1:number}>} */
    this.rings = [];
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      this.ringInst.setMatrixAt(i, _zeroM);
      this.ringInst.setColorAt(i, _dummyC.setHex(0xffffff));
      this.rings.push({ x: 0, y: 0.14, z: 0, hex: 0xffffff, life: 0, maxLife: 0.42, r0: 1, r1: 8 });
    }
    this.ringInst.instanceMatrix.needsUpdate = true;
    if (this.ringInst.instanceColor) this.ringInst.instanceColor.needsUpdate = true;
    scene.add(this.ringInst);
    this._activeRingCount = 0;

    // 5. Upright 3D Impact Star-Halos
    this.haloGeo = buildImpactStarHaloGeo();
    /** @type {Array<{mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, life:number, maxLife:number, r0:number, r1:number}>} */
    this.halos = [];
    for (let i = 0; i < HALO_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff2a8,
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.haloGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.halos.push({ mesh, life: 0, maxLife: 0.34, r0: 1.8, r1: 12.5 });
    }

    // 6. Pooled Dual-Layer 3D Melee Slash & Tail-Whip Smear Trails!
    this.slashGeo = buildDualSlashArcGeo();
    /** @type {Array<{mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, life:number, maxLife:number, baseYaw:number, flip:number, r0:number}>} */
    this.slashes = [];
    for (let i = 0; i < SLASH_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.slashGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.slashes.push({ mesh, life: 0, maxLife: 0.27, baseYaw: 0, flip: 1, r0: 10 });
    }

    // 7. Pooled Molten Cheddar & Pearl-Studded Taro Boba Mortar Bombs
    this.cheddarMortarGeo = buildMortarBombGeo(false);
    this.bobaMortarGeo = buildMortarBombGeo(true);
    this.mortarMat = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false });
    /** @type {THREE.Mesh[]} */
    this.mortars = [];
    for (let i = 0; i < MORTAR_POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.cheddarMortarGeo, this.mortarMat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.mortars.push(mesh);
    }

    // 8. Progressive Filling Directional Ground Telegraphs (1 Mesh/Draw-Call per fighter: 4 slots for 4-way free-for-all!)
    this.telegraphs = [
      createTelegraphEntry(scene, 0),
      createTelegraphEntry(scene, 1),
      createTelegraphEntry(scene, 2),
      createTelegraphEntry(scene, 3),
    ];
    this.clinchGauge = createClinchGaugeMesh(scene);

    // 9. Counter-Wound Double-Helix Breath Beams + Triple-Head Hydra Lateral Beams + Clash Sphere!
    this.helixGeo = buildDoubleHelixGeo();
    this.beams = [
      createBeamGroup(scene, this.helixGeo, 0xffa424, 0xfff5c0),
      createBeamGroup(scene, this.helixGeo, 0x52e2ff, 0xebffff),
      createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6),
      createBeamGroup(scene, this.helixGeo, 0x4ee878, 0xf2ffb8),
    ];
    this.sideBeams = [
      [createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6), createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6)],
      [createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6), createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6)],
      [createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6), createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6)],
      [createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6), createBeamGroup(scene, this.helixGeo, 0xb668ff, 0xfff0d6)],
    ];
    this.clashSphere = this._makeClashSphere();
    this.ribbons = createWeaponRibbonPool(scene);
    this._beamWakeTick = 0;
  }

  _makeClashSphere() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.05, 2),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.45), toneMapped: false })
    );
    const shell = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.45, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffd074).multiplyScalar(1.05),
        transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: true, toneMapped: false,
      })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 5.05, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x9ef6ff).multiplyScalar(1.1),
        transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      })
    );
    ring.rotation.x = Math.PI * 0.36;
    core.frustumCulled = shell.frustumCulled = ring.frustumCulled = false;
    group.add(core, shell, ring);
    group.visible = false;
    this.scene.add(group);
    return group;
  }

  /**
   * Update the diegetic ground grapple tension ring & push-vector chevron beneath locked Titans!
   * @param {boolean} active @param {number} [x=0] @param {number} [z=0] @param {number} [pushYaw=0]
   * @param {number} [hex=0xffd86b] @param {number} [strength=0.5]
   */
  setClinchGauge(active, x = 0, z = 0, pushYaw = 0, hex = 0xffd86b, strength = 0.5) {
    if (!this.clinchGauge) return;
    if (!active) {
      this.clinchGauge.visible = false;
      return;
    }
    this.clinchGauge.visible = true;
    this.clinchGauge.position.set(x, 0.085, z);
    this.clinchGauge.rotation.y = pushYaw;
    const pulse = 1 + Math.sin(performance.now() * 0.009) * 0.035;
    this.clinchGauge.scale.setScalar(pulse);
    this.clinchGauge.material.color.setHex(hex);
    this.clinchGauge.material.opacity = 0.46 + Math.min(0.42, strength * 0.42);
  }

  /** @param {boolean} on */
  setWarmVisibility(on) {
    if (on) {
      _dummyP.set(0, 0.2, 0);
      _dummyQ.identity();
      _dummyS.setScalar(2.0);
      _dummyM.compose(_dummyP, _dummyQ, _dummyS);
      this.ringInst.setMatrixAt(0, _dummyM);
      this.ringInst.instanceMatrix.needsUpdate = true;
      this.ringInst.visible = true;
    } else {
      this.ringInst.setMatrixAt(0, _zeroM);
      this.ringInst.instanceMatrix.needsUpdate = true;
      this.ringInst.visible = this._activeRingCount > 0;
    }
    this.halos[0].mesh.visible = on;
    this.slashes[0].mesh.visible = on;
    this.mortars[0].visible = on;
    this.telegraphs[0].mesh.visible = on;
    this.telegraphs[1].mesh.visible = on;
    this.clinchGauge.visible = on;
    this.beams[0].group.visible = on;
    this.beams[1].group.visible = on;
    this.sideBeams[2][0].group.visible = on;
    this.clashSphere.visible = on;
    if (this.ribbons[0]) this.ribbons[0].mesh.visible = on;
  }

  /** @param {any[]} fighters */
  stepWeaponRibbons(fighters) {
    stepWeaponRibbonPool(this.ribbons, fighters);
  }

  clearArenaScars() {
    for (let i = 0; i < SCAR_POOL_SIZE; i++) {
      this.scarInst.setMatrixAt(i, _zeroM);
    }
    this.scarInst.instanceMatrix.needsUpdate = true;
    this._scarHead = 0;

    for (let i = 0; i < SPIKE_POOL_SIZE; i++) {
      this.spikes[i].life = 0;
      this.spikeInst.setMatrixAt(i, _zeroM);
    }
    this.spikeInst.instanceMatrix.needsUpdate = true;
    this._activeSpikeCount = 0;
  }

  /**
   * Update biome-matched crater scar colors and 3D ambient weather particles (`0` late compiles).
   * @param {string} arenaId
   */
  setArenaTheme(arenaId) {
    this.weather.setArena(arenaId);
    this._stompCols = getBiomeStompPalette(arenaId);
    if (arenaId === 'green_ark_blastgates') {
      this._scarCraterHex = 0x3b6078;
      this._scarSkidHex = 0x527b96;
    } else if (arenaId === 'capital_processing_citadel' || arenaId === 'wasteland_ark_railyard') {
      this._scarCraterHex = 0x421a12;
      this._scarSkidHex = 0x261518;
    } else if (arenaId === 'subterranean_hatchery' || arenaId === 'eden_domes') {
      this._scarCraterHex = 0x143326;
      this._scarSkidHex = 0x1c3d30;
    } else if (arenaId === 'atoll_proving_ground') {
      this._scarCraterHex = 0x3c3024;
      this._scarSkidHex = 0x4d3f30;
    } else {
      this._scarCraterHex = 0x10121a;
      this._scarSkidHex = 0x161924;
    }
  }

  /**
   * @param {number} x @param {number} z @param {number} yaw @param {number} radius
   * @param {'crater'|'skid'|'scorch'|'frost_crater'|'acid_burn'|'taro_scorch'} kind
   */
  spawnScar(x, z, yaw, radius, kind) {
    const i = this._scarHead % SCAR_POOL_SIZE;
    this._scarHead++;
    _dummyP.set(x, 0.045 + (i % 5) * 0.004, z);
    _dummyE.set(0, yaw, 0);
    _dummyQ.setFromEuler(_dummyE);
    if (kind === 'skid') {
      _dummyS.set(radius * 0.44, 1, radius * 1.55);
      this.scarInst.setColorAt(i, _dummyC.setHex(this._scarSkidHex));
    } else {
      _dummyS.set(radius, 1, radius * 0.94);
      this.scarInst.setColorAt(i, _dummyC.setHex(resolveScarColor(kind, this._scarCraterHex)));
    }
    _dummyM.compose(_dummyP, _dummyQ, _dummyS);
    this.scarInst.setMatrixAt(i, _dummyM);
    this.scarInst.instanceMatrix.needsUpdate = true;
    if (this.scarInst.instanceColor) this.scarInst.instanceColor.needsUpdate = true;
  }

  /**
   * Spawn an upright 3D Parry / Mutual-Clash Shock-Halo perpendicular to the collision axis `(sin(yaw), 0, cos(yaw))`!
   * @param {number} x @param {number} y @param {number} z
   * @param {number} yaw @param {number} maxRadius @param {number} [hex=0xfff2a6]
   */
  clashHalo(x, y, z, yaw, maxRadius = 12.5, hex = 0xfff2a6) {
    for (const h of this.halos) {
      if (h.life > 0) continue;
      h.maxLife = 0.34;
      h.life = h.maxLife;
      h.r0 = 1.8;
      h.r1 = maxRadius;
      h.mesh.position.set(x, y, z);
      h.mesh.rotation.set(0, yaw, 0);
      h.mesh.scale.setScalar(h.r0);
      h.mesh.material.color.setHex(hex);
      h.mesh.material.opacity = 0.96;
      h.mesh.visible = true;

      // Coherent radial spark burst in the exact perpendicular clash plane!
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        this._spawnSingleParticle(
          x,
          y,
          z,
          rx * ca * 24,
          sa * 24,
          rz * ca * 24,
          0.42,
          0.62,
          12,
          0,
          0,
          k % 2 === 0 ? 0xffffff : hex
        );
      }
      return;
    }
  }

  /**
   * Spawn ground-hugging expanding seismic dust billows under heavy footsteps, run-ups, skids & collapses!
   * @param {number} x @param {number} z @param {number} [count=6] @param {number} [speed=8]
   */
  dustPlume(x, z, count = 6, speed = 8) {
    const dustCols = this._stompCols || [0xd4cabd, 0xa2a6b6, 0x7e8294];
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.55 + Math.random() * 0.7);
      this._spawnSingleParticle(
        x + Math.cos(a) * 1.1,
        0.48 + Math.random() * 0.45,
        z + Math.sin(a) * 1.1,
        Math.cos(a) * sp,
        1.6 + Math.random() * 2.4,
        Math.sin(a) * sp,
        0.55 + Math.random() * 0.3,
        0.78 + Math.random() * 0.45,
        2.5,
        3.8,
        1.35,
        dustCols[k % dustCols.length]
      );
    }
  }

  /**
   * @param {number} x @param {number} y @param {number} z
   * @param {number} vx @param {number} vy @param {number} vz
   * @param {number} life @param {number} s0 @param {number} grav @param {number} drag @param {number} grow @param {number} hex
   */
  _spawnSingleParticle(x, y, z, vx, vy, vz, life, s0, grav, drag, grow, hex, priority = false) {
    const startIdx = priority ? 0 : PRIORITY_PARTICLE_SLOTS;
    for (let i = startIdx; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.maxLife = life;
      p.life = life;
      p.s0 = s0;
      p.grav = grav;
      p.drag = drag;
      p.grow = grow;
      p.spin = (Math.random() - 0.5) * 7;
      p.rx = Math.random() * 3;
      p.ry = Math.random() * 3;

      _dummyP.set(x, y, z);
      _dummyQ.identity();
      _dummyS.setScalar(s0);
      _dummyM.compose(_dummyP, _dummyQ, _dummyS);
      this.instMesh.setMatrixAt(i, _dummyM);
      _dummyC.setHex(hex);
      const mx = Math.max(_dummyC.r, _dummyC.g, _dummyC.b);
      const mn = Math.min(_dummyC.r, _dummyC.g, _dummyC.b);
      if (mx > 0.72 && (mx - mn > 0.34 || mx > 0.94)) _dummyC.multiplyScalar(1.58);
      this.instMesh.setColorAt(i, _dummyC);
      this._activeParticleCount++;
      this.instMesh.instanceMatrix.needsUpdate = true;
      if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
      return;
    }
  }

  /** @param {number} x @param {number} z @param {number} [scale=1] */
  spawnIceSpike(x, z, scale = 1) {
    for (let i = 0; i < SPIKE_POOL_SIZE; i++) {
      const sp = this.spikes[i];
      if (sp.life > 0) continue;
      sp.x = x + (Math.random() - 0.5) * 1.1;
      sp.z = z + (Math.random() - 0.5) * 1.1;
      sp.yaw = Math.random() * Math.PI * 2;
      sp.tilt = (Math.random() - 0.5) * 0.36;
      sp.scale = scale * (0.85 + Math.random() * 0.35);
      sp.maxLife = 1.65;
      sp.life = sp.maxLife;
      this._activeSpikeCount++;

      this.burst(sp.x, 0.7, sp.z, {
        count: 4,
        colors: [0xa4f8ff, 0xffffff],
        speed: 12,
        size: 0.48,
        life: 0.38,
      });
      return;
    }
  }

  /**
   * Spawn a sweeping Dual-Layer 3D crescent weapon/tail trail + coherent tangential ember/frost peel!
   * @param {number} x @param {number} y @param {number} z
   * @param {number} yaw @param {number} radius @param {number} hex @param {boolean} [flip=false]
   */
  slashArc(x, y, z, yaw, radius, hex = 0xffc84a, flip = false) {
    for (const sl of this.slashes) {
      if (sl.life > 0) continue;
      sl.maxLife = 0.42;
      sl.life = sl.maxLife;
      sl.baseYaw = yaw;
      sl.flip = flip ? -1 : 1;
      sl.r0 = radius;
      sl.mesh.position.set(x, y, z);
      sl.mesh.scale.set(sl.flip * radius, radius * 0.68, radius);
      sl.mesh.rotation.set(0.14, yaw - sl.flip * 0.48, sl.flip * 0.16);
      sl.mesh.material.color.setHex(hex);
      sl.mesh.material.opacity = 0.96;
      sl.mesh.visible = true;

      // Coherently peel 8 glowing droplets/shards off the outer blade arc!
      for (let k = 0; k < 8; k++) {
        const u = k / 7;
        const ang = yaw + sl.flip * (-1.05 + u * 2.1);
        const px = x + Math.sin(ang) * radius * 0.96;
        const pz = z + Math.cos(ang) * radius * 0.96;
        const tangX = Math.cos(ang) * sl.flip * 15 + Math.sin(ang) * 9;
        const tangZ = -Math.sin(ang) * sl.flip * 15 + Math.cos(ang) * 9;
        this._spawnSingleParticle(
          px,
          y + (u - 0.5) * 1.2,
          pz,
          tangX,
          3.5 + Math.random() * 4.5,
          tangZ,
          0.38 + Math.random() * 0.18,
          0.56,
          16,
          1.2,
          0,
          k % 3 === 0 ? 0xffffff : hex
        );
      }
      return;
    }
  }

  /**
   * @param {number} idx @param {boolean} active
   * @param {number} x @param {number} y @param {number} z @param {number} scale
   * @param {boolean} [isBoba=false]
   */
  setMortarMesh(idx, active, x, y, z, scale, isBoba = false) {
    const m = this.mortars[idx];
    if (!m) return;
    m.visible = active;
    if (active) {
      const wantGeo = isBoba ? this.bobaMortarGeo : this.cheddarMortarGeo;
      if (m.geometry !== wantGeo) m.geometry = wantGeo;
      m.position.set(x, y, z);
      m.scale.setScalar(scale);
      m.rotation.x += 0.22;
      m.rotation.y += 0.18;
    }
  }

  /**
   * Progressive 0->100% Filling Directional Ground Telegraph (Sector Cone / Bullseye / Beam Corridor / Unblockable Grab Zone).
   * @param {number} slot @param {boolean} active
   * @param {number} x @param {number} z @param {number} yaw @param {number} radius
   * @param {'ring'|'target'|'line'|'cone'|'grab'} kind
   * @param {number} [progress=0.65] 0..1 windup completion
   * @param {number} [arc=1.5] directional sector width (radians)
   */
  setTelegraph(slot, active, x, z, yaw, radius, kind, progress = 0.65, arc = 1.5) {
    const tg = this.telegraphs[slot];
    if (!tg) return;
    if (!active) {
      tg.mesh.visible = false;
      return;
    }
    updateTelegraphBuffers(tg, slot, x, z, yaw, radius, kind, progress, arc);
  }

  /**
   * @param {number} x @param {number} y @param {number} z
   * @param {{ count?: number, colors?: number[], speed?: number, size?: number, life?: number, grav?: number, upBias?: number, dirX?: number, dirZ?: number, priority?: boolean }} [opts]
   */
  burst(x, y, z, opts = {}) {
    const count = opts.count ?? 12;
    const colors = opts.colors ?? [0xd8cbb8, 0x9c9488];
    const speed = opts.speed ?? 16;
    const size = opts.size ?? 0.65;
    const life = opts.life ?? 0.75;
    const grav = opts.grav ?? 28;
    const upBias = opts.upBias ?? 0.55;
    const dirX = opts.dirX ?? 0;
    const dirZ = opts.dirZ ?? 0;
    const startIdx = opts.priority || speed >= 20 ? 0 : PRIORITY_PARTICLE_SLOTS;

    let spawned = 0;
    for (let i = startIdx; i < PARTICLE_POOL_SIZE && spawned < count; i++) {
      const p = this.particles[i];
      if (p.life > 0) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.8);
      p.vx = Math.cos(a) * sp * 0.76 + dirX * sp * 0.75;
      p.vz = Math.sin(a) * sp * 0.76 + dirZ * sp * 0.75;
      p.vy = sp * (upBias + Math.random() * 0.65);
      p.maxLife = life * (0.7 + Math.random() * 0.5);
      p.life = p.maxLife;
      p.grav = grav;
      p.drag = 0.4;
      p.grow = 0;
      p.spin = (Math.random() - 0.5) * 10;
      p.s0 = size * (0.65 + Math.random() * 0.78);
      p.x = x + (Math.random() - 0.5) * 1.5;
      p.y = y + Math.random() * 1.2;
      p.z = z + (Math.random() - 0.5) * 1.5;
      p.rx = 0;
      p.ry = 0;

      _dummyP.set(p.x, p.y, p.z);
      _dummyQ.identity();
      _dummyS.setScalar(p.s0);
      _dummyM.compose(_dummyP, _dummyQ, _dummyS);
      this.instMesh.setMatrixAt(i, _dummyM);
      _dummyC.setHex(colors[spawned % colors.length]);
      const mx = Math.max(_dummyC.r, _dummyC.g, _dummyC.b);
      const mn = Math.min(_dummyC.r, _dummyC.g, _dummyC.b);
      if (mx > 0.72 && (mx - mn > 0.34 || mx > 0.94)) _dummyC.multiplyScalar(1.58);
      this.instMesh.setColorAt(i, _dummyC);
      spawned++;
    }

    if (spawned > 0) {
      this._activeParticleCount += spawned;
      this.instMesh.instanceMatrix.needsUpdate = true;
      if (this.instMesh.instanceColor) this.instMesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * @param {number} x @param {number} z @param {number} r0 @param {number} r1 @param {number} [hex=0xfff0d0] @param {number} [dur=0.42] @param {number} [y=0.14]
   */
  ring(x, z, r0, r1, hex = 0xfff0d0, dur = 0.42, y = 0.14) {
    for (let i = 0; i < RING_POOL_SIZE; i++) {
      const rg = this.rings[i];
      if (rg.life > 0) continue;
      rg.x = x;
      rg.y = y;
      rg.z = z;
      rg.hex = hex;
      rg.life = dur;
      rg.maxLife = dur;
      rg.r0 = r0;
      rg.r1 = r1;
      _dummyP.set(x, y, z);
      _dummyQ.identity();
      _dummyS.setScalar(r0);
      _dummyM.compose(_dummyP, _dummyQ, _dummyS);
      this.ringInst.setMatrixAt(i, _dummyM);
      this.ringInst.setColorAt(i, _dummyC.setHex(hex));
      this.ringInst.instanceMatrix.needsUpdate = true;
      if (this.ringInst.instanceColor) this.ringInst.instanceColor.needsUpdate = true;
      this.ringInst.visible = true;
      this._activeRingCount++;
      return;
    }
  }

  /**
   * @param {number} slot
   * @param {boolean} active
   * @param {THREE.Vector3} [start]
   * @param {THREE.Vector3} [end]
   * @param {number} [pulseTime=0]
   * @param {number} [outerHex]
   * @param {number} [coreHex]
   * @param {number} [widthScale=1]
   * @param {0 | 1 | 2} [subIdx=0]
   */
  setBeam(slot, active, start, end, pulseTime = 0, outerHex, coreHex, widthScale = 1, subIdx = 0) {
    const b = subIdx === 0 ? this.beams[slot] : this.sideBeams[slot]?.[subIdx - 1];
    if (!b) return;
    if (!active || !start || !end) {
      updateBeamGroup(b, slot * 3 + subIdx, false);
      if (subIdx === 0 && this.sideBeams[slot]) {
        updateBeamGroup(this.sideBeams[slot][0], slot * 3 + 1, false);
        updateBeamGroup(this.sideBeams[slot][1], slot * 3 + 2, false);
      }
      return;
    }
    const dist = updateBeamGroup(b, slot * 3 + subIdx, true, start, end, pulseTime, outerHex, coreHex, widthScale);
    const distScale = Math.min(1.08, Math.max(0.58, 0.54 + dist * 0.022)) * widthScale;

    // Controlled ground-scouring V-wake & crisp impact sparks (keeps helical coils & monster silhouettes legible!)
    this._beamWakeTick++;
    const pHex = outerHex ?? (slot === 0 ? 0xffb830 : 0x68eeff);
    const cHex = coreHex ?? 0xffffff;
    const dx = (end.x - start.x) / dist;
    const dz = (end.z - start.z) / dist;

    if (dist > 3.5 && (this._beamWakeTick % 12) === 0) {
      const scarKind =
        pHex === 0x58e4ff || pHex === 0x7ef4ff
          ? 'frost_crater'
          : pHex === 0x4dff9e || pHex === 0x58ffa8
            ? 'acid_burn'
            : pHex === 0xc864ff || pHex === 0xa858ff
              ? 'taro_scorch'
              : 'scorch';
      this.spawnScar(end.x, end.z, Math.atan2(dx, dz), 3.6 * distScale, scarKind);
    }

    if (dist > 3.5 && (this._beamWakeTick % 3) === 0) {
      const f = 0.2 + Math.random() * 0.68;
      const wx = start.x + (end.x - start.x) * f;
      const wz = start.z + (end.z - start.z) * f;
      const hLen = Math.hypot(dx, dz) || 1;
      const side = (this._beamWakeTick & 1) === 0 ? -1 : 1;
      const rx = (-dz / hLen) * side;
      const rz = (dx / hLen) * side;
      this._spawnSingleParticle(
        wx + rx * 1.1,
        0.55,
        wz + rz * 1.1,
        rx * 14 + dx * 7,
        4.6 + Math.random() * 4.5,
        rz * 14 + dz * 7,
        0.34,
        0.54,
        19,
        1.0,
        0.3,
        Math.random() < 0.3 ? cHex : pHex
      );
    }

    if ((this._beamWakeTick % 3) === 1) {
      const a = Math.random() * Math.PI * 2;
      this._spawnSingleParticle(
        end.x,
        end.y,
        end.z,
        Math.cos(a) * 13 - dx * 9,
        5.0 + Math.random() * 7.0,
        Math.sin(a) * 13 - dz * 9,
        0.30,
        0.58 * distScale,
        22,
        1.2,
        0.15,
        (this._beamWakeTick & 2) === 0 ? cHex : pHex
      );
    }
  }

  /**
   * @param {boolean} active
   * @param {THREE.Vector3} [pos]
   * @param {number} [time=0]
   */
  setClashSphere(active, pos, time = 0) {
    if (!active || !pos) {
      this.clashSphere.visible = false;
      return;
    }
    this.clashSphere.visible = true;
    this.clashSphere.position.copy(pos);
    const s = 1 + Math.sin(time * 24) * 0.14;
    this.clashSphere.scale.setScalar(s);
    this.clashSphere.rotation.y = time * 4.2;
    this.clashSphere.rotation.x = time * 2.8;
    const ring = this.clashSphere.children[2];
    if (ring) ring.rotation.z = -time * 8.5;
    if ((this._beamWakeTick % 3) === 0) {
      const a = Math.random() * Math.PI * 2;
      this._spawnSingleParticle(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(a) * 22,
        (Math.random() - 0.3) * 18,
        Math.sin(a) * 22,
        0.34,
        0.65,
        15,
        0.6,
        0.35,
        Math.random() < 0.5 ? 0xffffff : 0xffd264
      );
    }
  }

  /** @param {number} dt */
  update(dt) {
    if (this._activeParticleCount > 0) {
      let alive = 0;
      for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
        const p = this.particles[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          this.instMesh.setMatrixAt(i, _zeroM);
          continue;
        }
        alive++;
        if (p.drag > 0) {
          const d = Math.max(0, 1 - p.drag * dt);
          p.vx *= d;
          p.vz *= d;
        }
        p.vy -= p.grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.15) {
          p.y = 0.15;
          p.vy *= -0.24;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
        p.rx += p.spin * dt;
        p.ry += p.spin * 0.7 * dt;
        const lifeFrac = p.life / p.maxLife;
        const ageFrac = 1 - lifeFrac;
        const sizeScale = p.grow > 0 ? p.s0 * (1 + ageFrac * p.grow) * Math.min(1, lifeFrac * 2.2) : p.s0 * Math.max(0.06, lifeFrac);

        _dummyE.set(p.rx, p.ry, 0);
        _dummyQ.setFromEuler(_dummyE);
        _dummyP.set(p.x, p.y, p.z);
        if (p.grav >= 12 && p.grow === 0) orientStretchedSpark(_dummyQ, _dummyS, p.vx, p.vy, p.vz, sizeScale);
        else _dummyS.setScalar(sizeScale);
        _dummyM.compose(_dummyP, _dummyQ, _dummyS);
        this.instMesh.setMatrixAt(i, _dummyM);
      }
      this._activeParticleCount = alive;
      this.instMesh.instanceMatrix.needsUpdate = true;
    }

    if (this._activeSpikeCount > 0) {
      let aliveSpikes = 0;
      for (let i = 0; i < SPIKE_POOL_SIZE; i++) {
        const sp = this.spikes[i];
        if (sp.life <= 0) continue;
        sp.life -= dt;
        if (sp.life <= 0) {
          this.spikeInst.setMatrixAt(i, _zeroM);
          this.burst(sp.x, 1.2, sp.z, { count: 4, colors: [0x8ef4ff, 0xffffff], speed: 12, size: 0.4, life: 0.35 });
          continue;
        }
        aliveSpikes++;
        const age = 1 - sp.life / sp.maxLife;
        const pop = age < 0.14 ? age / 0.14 : sp.life < 0.25 ? sp.life / 0.25 : 1.0;
        _dummyP.set(sp.x, 0, sp.z);
        _dummyE.set(sp.tilt, sp.yaw, 0);
        _dummyQ.setFromEuler(_dummyE);
        _dummyS.set(sp.scale, sp.scale * pop, sp.scale);
        _dummyM.compose(_dummyP, _dummyQ, _dummyS);
        this.spikeInst.setMatrixAt(i, _dummyM);
      }
      this._activeSpikeCount = aliveSpikes;
      this.spikeInst.instanceMatrix.needsUpdate = true;
    }

    for (const sl of this.slashes) {
      if (sl.life <= 0) continue;
      sl.life -= dt;
      if (sl.life <= 0) {
        sl.mesh.visible = false;
        continue;
      }
      const prog = 1 - sl.life / sl.maxLife;
      sl.mesh.rotation.y = sl.baseYaw + sl.flip * (-0.48 + prog * 1.22);
      const grow = 1 + prog * 0.2;
      sl.mesh.scale.set(sl.flip * sl.r0 * grow, sl.r0 * 0.62, sl.r0 * grow);
      sl.mesh.material.opacity = (1 - prog * prog) * 0.95;
    }

    for (const h of this.halos) {
      if (h.life <= 0) continue;
      h.life -= dt;
      if (h.life <= 0) {
        h.mesh.visible = false;
        continue;
      }
      const t = 1 - h.life / h.maxLife;
      const rad = h.r0 + (h.r1 - h.r0) * (1 - Math.pow(1 - t, 2.4));
      h.mesh.scale.setScalar(rad);
      h.mesh.material.opacity = (1 - t) * 0.95;
    }

    if (this._activeRingCount > 0) {
      let aliveRings = 0;
      for (let i = 0; i < RING_POOL_SIZE; i++) {
        const rg = this.rings[i];
        if (rg.life <= 0) continue;
        rg.life -= dt;
        if (rg.life <= 0) {
          this.ringInst.setMatrixAt(i, _zeroM);
          continue;
        }
        aliveRings++;
        const t = 1 - rg.life / rg.maxLife;
        const rad = rg.r0 + (rg.r1 - rg.r0) * (1 - (1 - t) * (1 - t));
        _dummyP.set(rg.x, rg.y, rg.z);
        _dummyQ.identity();
        _dummyS.setScalar(rad);
        _dummyM.compose(_dummyP, _dummyQ, _dummyS);
        this.ringInst.setMatrixAt(i, _dummyM);
        this.ringInst.setColorAt(i, _dummyC.setHex(rg.hex).multiplyScalar(1 - t));
      }
      this._activeRingCount = aliveRings;
      this.ringInst.visible = aliveRings > 0;
      this.ringInst.instanceMatrix.needsUpdate = true;
      if (this.ringInst.instanceColor) this.ringInst.instanceColor.needsUpdate = true;
    }

    updateWeaponRibbonPool(this.ribbons, dt);
    this.weather.update(dt, this._weatherLookX, this._weatherLookZ, this._weatherYaw);
  }

  /** @param {number} lookX @param {number} lookZ @param {number} yaw */
  setWeatherFocus(lookX, lookZ, yaw) {
    this._weatherLookX = lookX;
    this._weatherLookZ = lookZ;
    this._weatherYaw = yaw;
    /** @type {any} */ (this)._audio?.setListener?.(lookX, lookZ, Math.cos(yaw), -Math.sin(yaw));
  }
}

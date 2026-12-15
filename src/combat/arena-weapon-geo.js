// @ts-check
/**
 * Multi-Part 3D Pixel-Art Architectural Weapon Geometries (`src/combat/arena-weapon-geo.js`).
 * Extracted from `arena-weapons.js` so all 7 biome-authentic interactive vehicles, pods, vats & debris chunks
 * bake cleanly into single `WORLD_TOON` draw calls within the 34 KB hygiene ceiling.
 */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { ARENA_PAL } from '../world/arena-arch.js';
import { getBuildingIntegrity, getBuildingMatFx, getMaterialComicStamp, queueNeighborDominoChain, triggerBuildingRecoil } from '../world/ruin-fx.js';

const _avPt = new THREE.Vector3();

/** @typedef {'monorail_car' | 'concrete_slab' | 'street_bus' | 'shipping_container' | 'bio_pod' | 'boba_vat' | 'military_truck'} PropWeaponKind */

/**
 * Bake a biome-authentic interactive architectural weapon into a single vertex-colored `WORLD_TOON` BufferGeometry.
 * @param {PropWeaponKind} kind
 * @returns {THREE.BufferGeometry}
 */
export function buildPropWeaponGeo(kind) {
  const b = new Builder(ARENA_PAL);
  b.inlineGlow = true;

  if (kind === 'monorail_car') {
    b.rbox('whiteSteel', 2.28, 1.66, 7.2, 0, 0.04, 0, 0.26);
    b.box('hullDark', 1.88, 0.42, 6.9, 0, -0.82, 0);
    b.box('ironBlack', 2.34, 0.56, 5.8, 0, 0.24, 0);
    for (let k = -2; k <= 2; k++) b.gbox('glassLit', 1.18, 2.37, 0.42, 0.88, 0, 0.24, k * 1.16);
    b.gbox('cryoCyan', 1.45, 2.34, 0.16, 6.85, 0, -0.22, 0);
    for (const sz of [-1, 1]) {
      b.box('ironBlack', 1.86, 0.62, 0.16, 0, 0.28, sz * 3.62);
      b.gbox('glassLit', 1.12, 1.68, 0.44, 0.08, 0, 0.28, sz * 3.66);
      b.box('steel', 0.68, 0.28, 0.42, 0, -0.66, sz * 3.74);
    }
    for (const rz of [-1.85, 0, 1.85]) b.rbox('dockConcrete', 1.38, 0.28, 1.15, 0, 0.98, rz, 0.08);
    for (const sx of [-0.68, 0.68]) {
      b.gbox('neonAmber', 1.95, 0.34, 0.2, 0.14, sx, -0.26, 3.66);
      b.gbox('carRed', 1.85, 0.34, 0.18, 0.14, sx, -0.26, -3.66);
    }
  } else if (kind === 'street_bus') {
    b.rbox('craneYellow', 2.02, 1.54, 5.28, 0, 0.08, 0, 0.2);
    b.rbox('cryoWhite', 1.88, 0.22, 4.95, 0, 0.88, -0.04, 0.09);
    b.rbox('dockEdge', 1.18, 0.24, 1.45, 0, 1.06, -0.55, 0.07);
    b.box('hullDark', 1.92, 0.34, 5.36, 0, -0.68, 0);
    b.box('contAmber', 2.06, 0.16, 5.18, 0, -0.14, 0);
    b.box('ironBlack', 2.06, 0.56, 4.28, 0, 0.32, -0.14);
    for (let k = -1.5; k <= 1.5; k += 1) b.gbox('glassLit', 1.12, 2.09, 0.42, 0.82, 0, 0.32, k * 1.04 - 0.14);
    b.box('ironBlack', 1.84, 0.64, 0.14, 0, 0.32, 2.66);
    b.gbox('glassLit', 1.1, 1.66, 0.48, 0.08, 0, 0.32, 2.7);
    b.gbox('neonAmber', 1.7, 1.05, 0.18, 0.1, 0, 0.74, 2.66);
    for (const sz of [-2.72, 2.72]) b.box('steel', 2.08, 0.2, 0.22, 0, -0.62, sz);
    for (const wz of [-1.58, 1.58]) {
      for (const sx of [-0.94, 0.94]) {
        b.cyl('ironBlack', 0.42, 0.42, 0.32, 10, sx, -0.68, wz, 0, 0, Math.PI * 0.5);
        b.cyl('steel', 0.2, 0.2, 0.35, 8, sx, -0.68, wz, 0, 0, Math.PI * 0.5);
      }
    }
    for (const sx of [-0.66, 0.66]) {
      b.gbox('neonAmber', 1.95, 0.3, 0.18, 0.12, sx, -0.34, 2.68);
      b.gbox('carRed', 1.85, 0.28, 0.18, 0.12, sx, -0.34, -2.68);
    }
  } else if (kind === 'shipping_container') {
    b.box('contRed', 2.18, 1.98, 5.8, 0, 0, 0);
    for (let k = -3; k <= 3; k++) b.box('rustRed', 2.28, 1.72, 0.28, 0, 0, k * 0.74);
    for (const sz of [-1, 1]) {
      b.box('hullDark', 2.34, 2.12, 0.24, 0, 0, sz * 2.9);
      for (const sx of [-1.06, 1.06]) {
        for (const sy of [-0.96, 0.96]) b.box('steel', 0.28, 0.28, 0.34, sx, sy, sz * 2.94);
      }
    }
    b.box('craneYellow', 2.3, 0.14, 5.5, 0, -0.82, 0);
    b.box('craneYellow', 2.3, 0.12, 5.5, 0, 0.84, 0);
    for (const sx of [-0.62, -0.22, 0.22, 0.62]) b.cyl('steel', 0.055, 0.055, 1.78, 6, sx, 0, -3.02);
    b.rbox('cryoWhite', 1.78, 1.56, 0.36, 0, 0.04, 2.96, 0.08);
    b.box('ironBlack', 1.38, 0.56, 0.12, 0, 0.36, 3.12);
    b.gbox('cryoCyan', 1.85, 0.64, 0.24, 0.1, 0, -0.36, 3.14);
  } else if (kind === 'bio_pod') {
    b.cyl('hullDark', 1.38, 1.52, 0.58, 8, 0, -1.55, 0);
    b.cyl('whiteSteel', 1.46, 1.46, 0.24, 8, 0, -1.16, 0);
    b.cyl('whiteSteel', 1.38, 1.46, 0.28, 8, 0, 1.32, 0);
    b.cyl('dockConcrete', 0.88, 1.28, 0.42, 8, 0, 1.62, 0);
    b.gball('cryoCyan', 1.9, 0.34, 1, 0, 1.94, 0);
    b.gcyl('domeGlow', 1.35, 1.06, 1.06, 2.24, 10, 0, 0.08, 0);
    b.ball('turfBright', 0.78, 1, 0, 0.12, 0, 1.0, 1.22, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.box('whiteSteel', 0.2, 2.48, 0.22, Math.cos(a) * 1.28, 0.08, Math.sin(a) * 1.28, 0, -a, 0);
    }
    b.gbox('sapGreen', 1.8, 0.62, 0.18, 0.16, 0, -1.48, 1.44);
    b.gbox('sapGreen', 1.8, 0.62, 0.18, 0.16, 0, -1.48, -1.44);
  } else if (kind === 'boba_vat') {
    b.cyl('ironBlack', 1.34, 1.48, 0.64, 10, 0, -1.24, 0);
    b.gcyl('lanternGold', 1.95, 1.38, 1.38, 0.22, 10, 0, -1.26, 0);
    b.cyl('copperVat', 1.48, 1.28, 1.05, 12, 0, -0.44, 0);
    b.cyl('copperVat', 1.36, 1.48, 1.08, 12, 0, 0.6, 0);
    b.cyl('timberDark', 1.54, 1.54, 0.16, 12, 0, -0.25, 0);
    b.cyl('timberDark', 1.54, 1.54, 0.16, 12, 0, 0.55, 0);
    b.cyl('pagodaGold', 1.52, 1.44, 0.22, 12, 0, 1.18, 0);
    for (const sx of [-1.58, 1.58]) {
      b.box('pagodaRed', 0.26, 0.68, 0.34, sx, 0.26, 0);
      b.box('pagodaGold', 0.18, 0.22, 0.44, sx * 0.96, 0.26, 0);
    }
    b.ball('marbleWarm', 1.26, 1, 0, 1.28, 0, 1.0, 0.36, 1.0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      b.ball('ironBlack', 0.24, 1, Math.cos(a) * 0.78, 1.46, Math.sin(a) * 0.78);
    }
    b.cyl('copperVat', 0.22, 0.28, 0.72, 8, 0.55, 1.68, -0.35, 0.18, 0, -0.22);
  } else if (kind === 'military_truck') {
    b.box('hullDark', 1.94, 0.38, 5.25, 0, -0.58, 0);
    b.rbox('dockConcrete', 1.92, 1.08, 1.65, 0, 0.14, 1.68, 0.14);
    b.box('ironBlack', 1.72, 0.44, 0.14, 0, 0.32, 2.5);
    b.gbox('glassLit', 1.12, 1.52, 0.3, 0.08, 0, 0.32, 2.54);
    b.gbox('neonAmber', 1.95, 0.68, 0.2, 0.26, 0, 0.78, 1.65);
    b.rbox('roofJade', 2.08, 1.38, 3.28, 0, 0.32, -0.84, 0.18);
    for (let k = -1; k <= 1; k++) b.box('hullDark', 2.14, 1.22, 0.18, 0, 0.32, -0.84 + k * 0.96);
    b.box('craneYellow', 2.14, 0.18, 3.24, 0, -0.14, -0.84);
    b.box('steel', 2.16, 0.28, 0.28, 0, -0.52, 2.66);
    b.box('steel', 2.12, 0.22, 0.22, 0, -0.54, -2.62);
    for (const sx of [-0.68, 0.68]) {
      b.gbox('neonAmber', 1.95, 0.28, 0.18, 0.12, sx, -0.2, 2.58);
      b.gbox('carRed', 1.85, 0.28, 0.18, 0.12, sx, -0.26, -2.56);
    }
    for (const wz of [-1.72, -0.35, 1.64]) {
      for (const sx of [-0.96, 0.96]) {
        b.cyl('ironBlack', 0.44, 0.44, 0.34, 10, sx, -0.62, wz, 0, 0, Math.PI * 0.5);
        b.cyl('steel', 0.2, 0.2, 0.37, 8, sx, -0.62, wz, 0, 0, Math.PI * 0.5);
      }
    }
  } else {
    b.rbox('dockConcrete', 2.85, 1.08, 3.25, 0, 0, 0, 0.18);
    b.rbox('concreteDark', 2.15, 0.78, 2.45, -0.42, 0.42, -0.28, 0.14, 0.08, 0.26, -0.1);
    b.rbox('dockEdge', 1.78, 0.72, 1.85, 0.62, -0.34, 0.58, 0.12, -0.06, -0.32, 0.08);
    b.box('hullDark', 2.45, 0.24, 2.85, 0, -0.52, 0, 0.04, 0.12, 0);
    b.box('rustRed', 0.42, 0.48, 4.45, 0.38, 0.12, 0.24, 0.1, 0.22, 0.18);
    b.box('steel', 0.62, 0.1, 4.42, 0.38, 0.34, 0.24, 0.1, 0.22, 0.18);
    b.box('steel', 0.62, 0.1, 4.42, 0.38, -0.1, 0.24, 0.1, 0.22, 0.18);
    for (const [rx, ry, rz, ax, ay, len] of [
      [-1.35, 0.22, 1.45, 1.32, 0.25, 1.65],
      [-1.12, -0.12, 1.65, 1.48, -0.18, 1.45],
      [1.25, 0.34, -1.35, 1.24, -0.32, 1.7],
      [0.95, -0.22, -1.55, 1.52, 0.22, 1.35],
      [-0.65, 0.68, -1.25, 1.18, 0.45, 1.25],
      [1.42, 0.18, 0.85, 1.38, -0.55, 1.3],
    ]) {
      b.cyl('steel', 0.065, 0.065, len, 6, rx, ry, rz, ax, ay, 0);
    }
    b.gbox('glassLit', 1.3, 0.76, 0.08, 0.92, -0.78, 0.66, 0.54, 0.24, 0.42, -0.18);
    b.gbox('glassLit', 1.25, 0.56, 0.08, 0.68, 0.82, 0.52, -0.44, -0.22, -0.36, 0.26);
  }
  return /** @type {THREE.Mesh} */ (b.build(WORLD_TOON, { shadow: false, receiveShadow: true }).userData.solid).geometry;
}

/** Map a destructible building kind to the architectural weapon held when ripped up.
 * @param {string} [bldKind=''] @returns {{ kind: PropWeaponKind, label: string, tag: string } | null} */
export function resolveBuildingPropWeapon(bldKind = '') {
  if (bldKind === 'container_stack' || bldKind === 'desalination_tower' || bldKind === 'seawall_gate' || bldKind === 'ark_train_loader' || bldKind === 'cryo_warehouse') {
    return { kind: 'shipping_container', label: bldKind === 'container_stack' ? '20-TON ISO SHIPPING CONTAINER' : 'CRYO CONTAINER', tag: '(FROST)' };
  }
  if (bldKind === 'geodesic_dome' || bldKind === 'seed_greenhouse' || bldKind === 'cloning_vat' || bldKind === 'hatchery_manifold' || bldKind === 'spore_tank') {
    return { kind: 'bio_pod', label: 'BIO-GLASS SPECIMEN VAT', tag: '(ACID)' };
  }
  if (bldKind === 'tea_vat_pavilion' || bldKind === 'floating_teahouse' || bldKind === 'broiler_gantry' || bldKind === 'neon_diner' || bldKind === 'ramen_stall') {
    const lbl = bldKind === 'broiler_gantry' ? 'MOLTEN BROILER CAULDRON' : bldKind === 'neon_diner' || bldKind === 'ramen_stall' ? 'GREASE-TRAP BOILER' : 'COPPER BOBA BOILER VAT';
    return { kind: 'boba_vat', label: lbl, tag: bldKind === 'broiler_gantry' || bldKind === 'neon_diner' || bldKind === 'ramen_stall' ? '(OIL)' : '(BOBA)' };
  }
  if (bldKind === 'power_substation' || bldKind === 'proto_warframe_turret' || bldKind === 'harbor_lighthouse') {
    return { kind: 'monorail_car', label: 'TESLA TRANSFORMER COIL', tag: '(SHOCK)' };
  }
  if (bldKind === 'radar_mast' || bldKind === 'suspension_pylon' || bldKind === 'ark_umbilical_pylon') {
    return { kind: 'monorail_car', label: 'ENERGIZED CONDUIT GIRDER', tag: '(SHOCK)' };
  }
  return null;
}

/** Resolve elemental trail color & ground scar kind for a hurled prop weapon.
 * @param {string} [kind=''] @param {string} [label='']
 * @returns {{ cols: number[], scarKind: 'crater'|'skid'|'scorch'|'frost_crater'|'acid_burn'|'taro_scorch' }} */
export function getPropWeaponMeta(kind = '', label = '') {
  if (kind === 'shipping_container' || label.includes('CRYO')) return { cols: [0x9cf0ff, 0xffffff], scarKind: 'frost_crater' };
  if (kind === 'bio_pod' || label.includes('BIO-GLASS')) return { cols: [0x66ff9e, 0xd8ff96], scarKind: 'acid_burn' };
  if (kind === 'boba_vat') return { cols: label.includes('GREASE') || label.includes('BROILER') ? [0xffb848, 0xffd86b] : [0xc87eff, 0xffe49c], scarKind: label.includes('GREASE') ? 'scorch' : 'taro_scorch' };
  if (kind === 'monorail_car') return { cols: label.includes('TESLA') || label.includes('CONDUIT') ? [0x6ef4ff, 0xffffff] : [0xffe066, 0x9ad8f6], scarKind: 'scorch' };
  if (kind === 'military_truck') return { cols: [0xff9830, 0xffe46c], scarKind: 'scorch' };
  return { cols: [0xd8ccb4, 0xffd268], scarKind: 'crater' };
}

/** Find nearest rippable architectural target for HUD `[F]` pre-pickup prompts (exact match with `tryGrabEnvProp`).
 * @param {any} city @param {any} player @param {string} grappleKey
 * @returns {{ x: number, y: number, z: number, label: string } | null} */
export function findRipPromptTarget(city, player, grappleKey) {
  if (!city || !player) return null;
  const aid = city.arenaId;
  const mono = aid === 'downtown_bayfront'
    ? city.buildings?.find((/** @type {any} */ b) => (b.kind === 'monorail_span' || b.kind === 'monorail_long' || b.kind === 'skyrail_span') && Math.hypot(b.x - player.x, b.z - player.z) < 28)
    : null;
  if (mono) return { x: mono.x, y: 12.0, z: mono.z, label: `[${grappleKey}] RIP MONORAIL CAR` };
  const car = city.streetProps?.find((/** @type {any} */ p) => !p.crushed && p.kind === 'car' && Math.hypot(p.x - player.x, p.z - player.z) < 16);
  if (car) {
    const tag = aid === 'harbor_pier' || aid === 'coastal_agro_port' ? 'CONTAINER (FROST)'
      : aid === 'eden_domes' || aid === 'subterranean_hatchery' ? 'BIO-POD (ACID)'
      : aid === 'lantern_market' ? 'BOBA BOILER'
      : 'VEHICLE / POD';
    return { x: car.x, y: 4.5, z: car.z, label: `[${grappleKey}] RIP ${tag}` };
  }
  const bld = city.buildings?.find((/** @type {any} */ b) => !b.destroyed && Math.hypot(b.x - player.x, b.z - player.z) <= Math.max(b.w, b.d) * 0.5 + 14.5);
  if (bld) {
    const pw = resolveBuildingPropWeapon(bld.kind);
    return { x: bld.x, y: 8.5, z: bld.z, label: pw ? `[${grappleKey}] RIP ${pw.label} ${pw.tag}` : `[${grappleKey}] RIP CONCRETE SLAB` };
  }
  return null;
}

/** Map held architectural weapon kind to its destruction SFX material kind.
 * @param {string} [kind=''] @returns {string} */
export function resolvePropAudioMaterial(kind = '') {
  if (kind === 'bio_pod') return 'bio_vat';
  if (kind === 'military_truck' || kind === 'shipping_container') return 'steel';
  if (kind === 'monorail_car') return 'skyrail_span';
  if (kind === 'boba_vat') return 'tea_vat_pavilion';
  if (kind === 'concrete_slab') return 'concrete';
  return 'glass';
}

/** Step pre-collapse amber danger rings & directional falling-tower avalanche crushes for Tier-2/3 landmarks.
 * @param {any} ctrl @param {any} resolver @param {any[]} fighters @param {number} titanScale */
export function stepSkyscraperAvalanches(ctrl, resolver, fighters, titanScale = 1.0) {
  if (!resolver.city?.buildings) return;
  for (const bld of resolver.city.buildings) {
    const bldAny = /** @type {any} */ (bld);
    if (bld.tier < 2 || bldAny._brokenByWalk) continue;
    const crushRad = Math.max(bld.w, bld.d) * 0.65 + 7.5 * titanScale;
    if (!bld.destroyed) {
      if (bld.damaged && bld.cells?.some((/** @type {any} */ c) => c.stage >= 2)) {
        const lastW = ctrl._avalancheWarnCd.get(bld) ?? -99;
        if (resolver.clockTime - lastW >= 0.95) {
          const near = fighters.some(
            (f) => f.isAlive && f.slot !== bldAny._lastBreakerSlot && Math.hypot(f.x - bld.x, f.z - bld.z) <= crushRad + 16
          );
          if (near) {
            ctrl._avalancheWarnCd.set(bld, resolver.clockTime);
            const c0 = bld.cells || [];
            let wx = 0; let wz = 0;
            for (let ci = 0; ci < c0.length; ci++) { wx += c0[ci].leanX || 0; wz += c0[ci].leanZ || 0; }
            if (c0.length) { wx /= c0.length; wz /= c0.length; }
            resolver.fx?.ring?.(bld.x + wx * 4.5, bld.z + wz * 4.5, crushRad * 0.45, crushRad * 1.05, 0xffaa44, 0.72);
          }
        }
      }
      continue;
    }
    if (ctrl._collapsedAvalancheSeen.has(bld)) continue;
    if (bldAny._collapseAt === undefined) bldAny._collapseAt = resolver.clockTime;
    if (resolver.clockTime - bldAny._collapseAt < 0.62) continue;
    ctrl._collapsedAvalancheSeen.add(bld);
    const cells = bld.cells || [];
    let mlx = 0;
    let mlz = 0;
    for (let ci = 0; ci < cells.length; ci++) {
      mlx += cells[ci].leanX || 0;
      mlz += cells[ci].leanZ || 0;
    }
    if (cells.length > 0) {
      mlx /= cells.length;
      mlz /= cells.length;
    }
    const ax = bld.x + mlx * 4.5;
    const az = bld.z + mlz * 4.5;
    const mfx = getBuildingMatFx(bld.kind);
    resolver.fx?.ring?.(ax, az, 2.0, crushRad * 1.08, mfx.lightHex, 0.56);
    resolver.fx?.ring?.(ax, az, 1.2, crushRad * 0.72, mfx.sparkCols[0] || 0xffe088, 0.4);
    resolver.fx?.spawnScar?.(ax, az, 0, Math.min(9.5, crushRad * 0.52), mfx.scarKind);
    resolver.fx?.dustPlume?.(ax, az, 14, 14.0);
    resolver.city?.crushStreetPropsAt?.(ax, az, crushRad * 0.85, null, mlx, mlz);
    resolver.city?.debris?.scatterAt?.(ax, az, mlx, mlz, crushRad, 1.4);
    resolver.pixel?.triggerShockwave?.(_avPt.set(ax, 3.0, az), 0.032);
    resolver.pixel?.pulseWorldLight?.(ax, 7.5, az, mfx.lightHex, 1.65);
    resolver.camera?.addDestructionPulse?.(ax, az, bld.tier === 3 ? 1.15 : 0.72, bld.tier === 3 ? 0.9 : 0.5, 1.4, bld.tier === 3 ? 0.012 : 0.006);
    resolver.audio?.playMaterialDestruction?.(bld.kind, 1.1, ax, az);
    resolver.audio?.playSlabSlam?.(bld.tier, ax, az, bld.kind);
    resolver.hud?.world?.spawnStructPopup?.(ax, 11.5, az, getMaterialComicStamp(bld.kind, 'AVALANCHE!!'), mfx.lightHex);
    if (bldAny._lastBreakerSlot === 0) resolver.hud?.recordDemolitionEvent?.(1);
    if (bld.tier === 3 && !bldAny._chain) {
      bldAny._chain = true;
      queueNeighborDominoChain(resolver.city, bld, crushRad * 0.9, 68, bldAny._lastBreakerSlot ?? -1, mfx.lightHex);
    }

    for (const f of fighters) {
      if (!f.isAlive || f.phase === 'power_victim' || f.slot === bldAny._lastBreakerSlot) continue;
      const dx = f.x - ax;
      const dz = f.z - az;
      const d = Math.hypot(dx, dz);
      if (d <= crushRad) {
        const nx = d > 0.1 ? dx / d : 1;
        const nz = d > 0.1 ? dz / d : 0;
        const avDmg = bld.tier === 3 ? 96 : 62;
        f.receiveHit({
          damage: avDmg,
          armorDamage: 85,
          balanceDamage: bld.tier === 3 ? 42 : 28,
          knockX: nx * 16,
          knockZ: nz * 16,
          attackerX: bld.x,
          attackerZ: bld.z,
          clockTime: resolver.clockTime,
          unblockable: true,
        });
        resolver.onCombatCallout?.('SKYSCRAPER AVALANCHE!', `${f.spec.name} Buried Under Falling High-Rise!`, '#ffa94d');
      }
    }
    for (const m of resolver.minions?.pool || []) {
      if (m?.isAlive && m.owner?.slot !== bldAny._lastBreakerSlot && Math.hypot(m.x - ax, m.z - az) <= crushRad) {
        m.receiveHit?.({ damage: 110, knockX: 0, knockZ: 0 });
      }
    }
  }
}

/** @param {string} aid @param {number} tier */
function propSmashTag(aid, tier) {
  if (tier === 0) return 'CAR PUNT!!';
  if (aid === 'eden_domes' || aid === 'subterranean_hatchery') return 'POD PUNT!!';
  if (aid === 'lantern_market') return 'CART SLAM!!';
  return 'BARREL BLAST!!';
}

/**
 * Prop-vs-building ricochets, fighter/minion hits, and street-bowling prop domino chains.
 * @param {any[]} streetProps @param {any} p @param {any} ctx @param {Function} launchFn
 */
export function stepFlyingPropImpactsAndDomino(streetProps, p, ctx, launchFn) {
  if (!ctx) return;
  const spd = Math.hypot(p._vx, p._vz);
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
      const aid = ctx.arenaId || 'downtown_bayfront';
      const punterObj = p._punter && typeof p._punter === 'object' ? p._punter : null;
      const isFuel = p.tier === 2 && (aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard');
      const bonusDmg = isFuel ? 18 : 0;
      ctx.fx?.burst?.(p.x, p._y + 0.5, p.z, { count: isFuel ? 13 : 9, colors: isFuel ? [0xff7228, 0xffe488, 0xffffff] : [0xffe066, 0xff9438, 0xffffff], speed: isFuel ? 18 : 15, size: 0.48, life: 0.44 });
      if (isFuel) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 3.2, 'scorch');
        ctx.pixel?.pulseWorldLight?.(p.x, 3.0, p.z, 0xff7828, 1.8);
      }
      ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
      triggerBuildingRecoil(hitB, ndx, ndz, isFuel ? 0.65 : 0.45);
      if (punterObj?.slot === 0) {
        ctx.camera?.addShake?.(isFuel ? 0.28 : 0.18);
        ctx.hud?.world?.spawnStructPopup?.(p.x, p._y + 1.6, p.z, isFuel ? 'FUEL BLAST!!' : propSmashTag(aid, p.tier), isFuel ? 0xff9238 : 0xffe066);
      }
      ctx.city.damageBuilding?.(hitB, 48 + bonusDmg, ndx, ndz, p.x, p.z, punterObj?.slot ?? -1);
      return;
    }
  }
  if (!p._ricHit && p.tier <= 2 && spd >= 13.5 && p._y > 0.3 && p._y < 11.5) {
    const punterObj = p._punter && typeof p._punter === 'object' ? p._punter : null;
    const pSlot = typeof punterObj?.slot === 'number' ? punterObj.slot : -1;
    const target = (ctx.roster || []).find((/** @type {any} */ f) => f?.isAlive && f !== punterObj && f.slot !== pSlot && Math.hypot(f.x - p.x, f.z - p.z) <= f.spec.radius + 1.4);
    const minTarget = !target ? (ctx.minions || []).find((/** @type {any} */ m) => m?.isAlive && m.owner !== punterObj && Math.hypot(m.x - p.x, m.z - p.z) <= (m.spec?.radius || 1.8) + 1.5) : null;
    const aid = ctx.arenaId || 'downtown_bayfront';
    const isCryoProp = p.tier === 2 && (aid === 'harbor_pier' || aid === 'green_ark_blastgates' || aid === 'coastal_agro_port');
    const isBioProp = (p.tier === 1 || p.tier === 2) && (aid === 'eden_domes' || aid === 'subterranean_hatchery');
    if (target) {
      p._ricHit = true; p._vx *= -0.35; p._vz *= -0.35; p._vy = Math.max(p._vy, 4.5);
      target.receiveHit?.({ damage: isBioProp ? 32 : 18, armorDamage: 10, balanceDamage: 0, knockX: Math.sign(p._vx) * -4.5, knockZ: Math.sign(p._vz) * -4.5, attackerX: p.x, attackerZ: p.z, clockTime: 0, minorChip: !isBioProp });
      if (isCryoProp) {
        target.cryoSlowTimer = Math.max(target.cryoSlowTimer || 0, 1.2);
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 2.8, 'frost_crater');
      } else if (isBioProp) {
        ctx.fx?.spawnScar?.(p.x, p.z, 0, 2.8, 'acid_burn');
      }
      if (punterObj?.isAlive) {
        punterObj.boil = Math.min(100, (punterObj.boil || 0) + 2);
        if (punterObj.slot === 0) ctx.hud?.world?.spawnStructPopup?.(p.x, p._y + 1.5, p.z, isCryoProp ? 'CRYO DRUM!' : isBioProp ? 'ACID VAT!' : propSmashTag(aid, p.tier), isCryoProp ? 0x8ef4ff : isBioProp ? 0x66ff9e : 0xffe066);
      }
      ctx.fx?.burst?.(p.x, p._y + 0.5, p.z, { count: 7, colors: isCryoProp ? [0x8ef4ff, 0xffffff] : isBioProp ? [0x66ff9e, 0xd8ff96] : [0xffe066, 0xff9438, 0xffffff], speed: 15, size: 0.45, life: 0.42 });
      ctx.audio?.playStreetPropCrunch?.(aid, p.tier, p.x, p.z);
      return;
    }
    if (minTarget) {
      p._ricHit = true; p._vx *= -0.35; p._vz *= -0.35; p._vy = Math.max(p._vy, 4.5);
      minTarget.receiveHit?.({ damage: 55, knockX: Math.sign(p._vx) * -8, knockZ: Math.sign(p._vz) * -8, attackerTitan: punterObj });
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
        ctx.hud?.world?.spawnStructPopup?.(chain.x, 2.4, chain.z, `STREET STRIKE x${chain._chainDepth}!`, 0xffe066);
      }
      ctx.audio?.playStreetPropCrunch?.(ctx.arenaId || 'downtown_bayfront', chain.tier, chain.x, chain.z);
      ctx.fx?.burst?.(chain.x, 1.0, chain.z, { count: 6, colors: [0xffe066, 0xffa83e], speed: 12, size: 0.42, life: 0.36 });
    }
  }
}

/**
 * Emit ground decal residue when a flying street prop settles on pavement.
 * @param {any} p @param {any} ctx
 */
export function emitCrushedPropLandingResidue(p, ctx) {
  if (!ctx?.fx) return;
  const aid = ctx.arenaId || 'downtown_bayfront';
  const fx = ctx.fx;
  if (p.tier === 2 && aid === 'downtown_bayfront') fx.burst?.(p.x, 0.7, p.z, { count: 8, colors: [0x82eaff, 0xffffff], speed: 15, size: 0.38, life: 0.48 });
  else if (p.tier === 1 && aid === 'downtown_bayfront') fx.burst?.(p.x, 0.7, p.z, { count: 5, colors: [0xb4e6ff, 0xffffff], speed: 12, size: 0.32, life: 0.38 });
  else if (p.tier === 2 && (aid === 'harbor_pier' || aid === 'green_ark_blastgates' || aid === 'coastal_agro_port')) fx.burst?.(p.x, 0.7, p.z, { count: 5, colors: [0x9ceeff, 0xffffff], speed: 12, size: 0.36, life: 0.42 });
  else if ((p.tier === 1 || p.tier === 2) && (aid === 'eden_domes' || aid === 'subterranean_hatchery')) fx.burst?.(p.x, 0.7, p.z, { count: 5, colors: [0x66ff9e, 0xd8ff96], speed: 12, size: 0.36, life: 0.42 });
  else if (p.tier === 1 && aid === 'lantern_market') fx.burst?.(p.x, 0.7, p.z, { count: 5, colors: [0xffb848, 0xff5230], speed: 12, size: 0.36, life: 0.4 });
  else if (p.tier === 2 && (aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard')) fx.burst?.(p.x, 0.7, p.z, { count: 5, colors: [0xff9a38, 0xff5228], speed: 12, size: 0.38, life: 0.4 });
  const scar =
    p.tier === 2 && (aid === 'harbor_pier' || aid === 'green_ark_blastgates' || aid === 'coastal_agro_port')
      ? 'frost_crater'
      : (p.tier === 1 || p.tier === 2) && (aid === 'eden_domes' || aid === 'subterranean_hatchery')
        ? 'acid_burn'
        : p.tier === 0 || (p.tier === 2 && (aid === 'capital_processing_citadel' || aid === 'wasteland_ark_railyard'))
          ? 'scorch'
          : null;
  if (scar) fx.spawnScar?.(p.x, p.z, Math.random() * Math.PI, 2.2, scar);
  if (aid === 'downtown_bayfront' && p.tier === 2) fx.ring?.(p.x, p.z, 0.5, 3.2, 0x92ecff, 0.34);
}

/**
 * Fire one-shot 50% cracking and 25% critical structural milestones on Tier-3 and objective buildings.
 * @param {any} city
 */
export function stepStructureMilestones(city) {
  if (!city?.buildings) return;
  for (const bld of city.buildings) {
    if (bld.destroyed || (!bld.damaged && !bld.activeCollapse)) continue;
    if (!bld.isObjective && (bld.tier || 0) < 3) continue;
    const integ = getBuildingIntegrity(bld);
    if (integ <= 0) continue;
    if (integ <= 0.50 && !bld._mile50) {
      bld._mile50 = true;
      const fx = getBuildingMatFx(bld.kind);
      city._audio?.playStructuralGroan?.(bld.tier || 2, bld.x, bld.z, bld.kind);
      city.debris?.spawnArchitecturalDebris?.(bld.kind, bld.x, Math.max(3, bld.h * 0.38), bld.z, bld.w * 0.4, bld.d * 0.4, 0, 1, 3, 1);
      triggerBuildingRecoil(bld, 0.7, 0.7, 0.5);
      city._hud?.world?.spawnStructPopup?.(bld.x, bld.h * 0.62, bld.z, 'CRACKING! 50%', fx.lightHex);
    }
    if (integ <= 0.25 && !bld._mile25) {
      bld._mile25 = true;
      city._audio?.playStructuralGroan?.(3, bld.x, bld.z, bld.kind);
      city.debris?.spawnArchitecturalDebris?.(bld.kind, bld.x, Math.max(3, bld.h * 0.46), bld.z, bld.w * 0.45, bld.d * 0.45, 0, -1, 4, 1);
      triggerBuildingRecoil(bld, -0.8, 0.6, 0.75);
      city._hud?.world?.spawnStructPopup?.(bld.x, bld.h * 0.74, bld.z, 'CRITICAL! 25%', 0xff7040);
    }
  }
}

/**
 * Reset per-building milestone/volatile timers and per-prop chain flags cleanly on arena reset.
 * @param {any} city
 */
export function resetCityDestructionState(city) {
  for (const bld of city.buildings || []) {
    bld._mile50 = false;
    bld._mile25 = false;
    bld._volTime = -99;
  }
  for (const p of city.streetProps || []) {
    p._chainDepth = 0;
    p._ricHit = false;
    p._punter = null;
  }
}

/**
 * Test whether a hurled architectural weapon intersects an active solid arena setpiece mid-flight.
 * @param {any} resolver @param {any} p
 */
export function checkHurledPropSetpieceHit(resolver, p) {
  if (!p || p.age <= 0.14) return false;
  const sp = resolver.city?.arenaEnv?.setpieces;
  if (!sp) return false;
  const aid = resolver.city.arenaId;
  if (aid === 'downtown_bayfront') {
    if (Math.hypot(p.x, p.z) <= 5.5) return true;
    for (const o of sp.obelisks || []) if (!o.broken && Math.hypot(o.x - p.x, o.z - p.z) <= 3.6) return true;
  } else if (aid === 'harbor_pier') {
    if (!sp.craneCollapsed && Math.hypot(p.x, p.z) <= 6.2) return true;
    if (!sp.freighterBroken && Math.hypot(32 - p.x, -35 - p.z) <= 10.5) return true;
    if (!sp.tankerBroken && Math.hypot(31 - p.x, 34.5 - p.z) <= 10.5) return true;
  } else if (aid === 'eden_domes') {
    if (!sp.treeCollapsed && Math.hypot(p.x, p.z) <= 6.4) return true;
    for (const s of sp.snapPods || []) if (!s.broken && Math.hypot(s.x - p.x, s.z - p.z) <= 4.6) return true;
    for (const s of sp.sporePods || []) if (!s.broken && Math.hypot(s.x - p.x, s.z - p.z) <= 4.2) return true;
  } else if (aid === 'lantern_market') {
    if (!sp.wokCollapsed && Math.hypot(p.x, p.z) <= 8.2) return true;
    for (const r of sp.fireworkRacks || []) if (r.cd <= 0 && Math.hypot(r.x - p.x, r.z - p.z) <= 3.4) return true;
  }
  return false;
}

/**
 * Emit compact chip burst on Tier-3 or partial-damage `damageArea` explosion hits.
 * @param {any} city @param {any} bld @param {any} cell @param {number} nx @param {number} nz
 */
export function emitAreaChipBurst(city, bld, cell, nx, nz) {
  const matFx = getBuildingMatFx(bld.kind);
  const chipY = Math.min(bld.h - 0.5, 4.5);
  city.debris?.spawnArchitecturalDebris?.(bld.kind, cell.x, chipY, cell.z, cell.hw, cell.hd, nx, nz, 2, 1);
  city.fx?.burst?.(cell.x, chipY, cell.z, { count: 4, colors: matFx.sparkCols, speed: 12, size: 0.4, life: 0.4 });
}

/**
 * Emit sparks and minor camera kick when a projectile chips an intact building without breaching/shearing it.
 * @param {any} resolver @param {number} x @param {number} y @param {number} z @param {number} dx @param {number} dz @param {string} matKind
 */
export function emitProjectileGlanceFx(resolver, x, y, z, dx, dz, matKind) {
  const matFx = getBuildingMatFx(matKind || 'concrete');
  const my = Math.max(2.5, y);
  resolver.fx?.burst?.(x, my, z, { count: 7, colors: [...matFx.sparkCols, 0xffffff], speed: 13, size: 0.44, life: 0.36 });
  resolver.pixel?.pulseWorldLight?.(x, Math.max(3, y), z, matFx.lightHex, 0.55);
  resolver.camera?.addKick?.(dx * 0.2, dz * 0.2, -0.1, 0.32);
}

/**
 * Apply area-of-effect blast destruction across Tier-1..3 buildings (scaled on >maxTier) and arena setpieces.
 * @param {any} city @param {number} x @param {number} z @param {number} radius @param {number} maxTier @param {number} dmg @param {number} breakerSlot @param {Function} advanceFn
 */
export function applyCityDamageArea(city, x, z, radius, maxTier, dmg, breakerSlot, advanceFn) {
  const punter = breakerSlot >= 0 ? city._roster?.find((/** @type {any} */ f) => f?.slot === breakerSlot) || null : null;
  city.crushStreetPropsAt(x, z, radius * 1.15, punter);
  const spHit = city.arenaEnv?.setpieces?.damageAt?.(x, z, radius, dmg, punter);
  city.debris.scatterAt(x, z, 0, 0, radius * 1.1, 1.15);
  let count = spHit?.hits || 0;
  let chipBlds = 0;
  const r2 = radius * radius;
  for (const bld of city.buildings) {
    const tierMul = bld.tier > maxTier && dmg < 300 ? 0.52 : 1.0;
    if (Math.abs(x - bld.x) > bld.w * 0.5 + radius || Math.abs(z - bld.z) > bld.d * 0.5 + radius) continue;
    bld._brokenByWalk = false;
    if (breakerSlot >= 0) bld._lastBreakerSlot = breakerSlot;
    const cells = bld.cells || [];
    const maxFull = Math.max(2, Math.floor(cells.length * 0.45));
    let fullBreaches = 0;
    /** @type {Array<{cell: any, dist: number}>} */
    const hitCells = [];
    for (const cell of cells) {
      if (cell.stage >= 3) continue;
      const cx = clamp(x, cell.x - cell.hw, cell.x + cell.hw);
      const cz = clamp(z, cell.z - cell.hd, cell.z + cell.hd);
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 <= r2) hitCells.push({ cell, dist: Math.sqrt(d2) });
    }
    hitCells.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < hitCells.length; i++) {
      const { cell, dist } = hitCells[i];
      const prox = 1 - dist / Math.max(0.5, radius);
      const effDmg = Math.min(cell.maxHp * 1.35, dmg * tierMul * Math.pow(prox, 1.8));
      cell.hp -= effDmg;
      bld.hp = Math.max(0, bld.hp - effDmg);
      const outX = cell.x - x;
      const outZ = cell.z - z;
      const olen = Math.hypot(outX, outZ) || 1;
      const waveDelay = (dist / Math.max(1.0, radius)) * 1.15 + i * 0.14;
      const hpFrac = cell.hp / cell.maxHp;
      let wantStage = hpFrac <= 0 ? 3 : hpFrac <= 0.40 ? 2 : hpFrac <= 0.76 ? 1 : 0;
      if (wantStage === 3) {
        if (fullBreaches >= maxFull) wantStage = 2;
        else fullBreaches++;
      }
      if (i === 0) triggerBuildingRecoil(bld, outX / olen, outZ / olen, wantStage >= 3 ? 1.2 : 0.8);
      if (wantStage !== 0 && wantStage > cell.stage) {
        advanceFn(bld, cell, wantStage, outX / olen, outZ / olen, city.debris, city.fx, waveDelay);
        count++;
      } else if (effDmg >= 12) {
        bld.damaged = true;
        bld.activeCollapse = true;
        if (!cell.leanX && !cell.leanZ) {
          cell.leanX = outX / olen;
          cell.leanZ = outZ / olen;
        }
        if (i === 0 && chipBlds < 2) {
          chipBlds++;
          emitAreaChipBurst(city, bld, cell, outX / olen, outZ / olen);
        }
      }
    }
  }
  return count;
}

// @ts-check
/** Centerpieces & Setpieces for Eden Bio-Conservatory & Grand Wok Lagoon (`src/world/arena-setpieces-b.js`). */
import * as THREE from 'three';
import { Builder, WORLD_TOON } from '../gfx/build.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from '../gfx/sculpt.js';
import { TUNE } from '../core/tune.js';
import { clamp } from '../core/util.js';
import { ARENA_PAL } from './arena-arch.js';
import { isFighterEvading } from '../combat/tactics.js';
import { emitSetpieceTouchdownFx, rewardHazardEvade } from './campaign-setpieces-geo.js';
import { damageSetpieceFloater, triggerEdenSporePod, triggerEdenTreeDrop } from './arena-setpieces-dmg.js';
import { stepCenterpieceDistress } from './destruction-fx.js';
import { emitSetpieceBreakFx, stepFallenCenterpieceCrown } from './ruin-fx.js';
export { triggerEdenSporePod, triggerEdenTreeDrop };

export const SET_PAL = {
  ...ARENA_PAL,
  ironBlack: 0x22252e,
  bronze: 0xc48438,
  goldBright: 0xffd64e,
  brothGlow: 0xffbe36,
  emberRed: 0xff4624,
  barkIvory: 0xc8bfa8,
  barkDeep: 0x3b2a1e,
  barkMoss: 0x386632,
  leafEmerald: 0x28b85c,
  leafLime: 0x82f572,
  blossomPink: 0xff82c4,
  sporeViolet: 0xc46eff,
  nectarGold: 0xffe25a,
  trapMagenta: 0xc8246c,
  trapTooth: 0xfaf4d8,
};

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr */
export function buildEdenSetpieces(mgr) {
  // A. Monumental 46u Spiral Bioluminescent "Prime-Harvest" World-Tree at `(0, 0)`!
  mgr.worldTree = new THREE.Group();
  const tb = new Builder(SET_PAL);
  tb.inlineGlow = true;

  // 6 Arching Braided Ivory-and-Moss Root Buttresses (`y = 0..10.5u`)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pushSweptTube(
      tb,
      [
        [ca * 8.6, 0.2, sa * 8.6],
        [ca * 5.2, 3.6, sa * 5.2],
        [ca * 2.4, 10.2, sa * 2.4],
      ],
      (u) => 1.75 - u * 0.65,
      { tubularSegs: 10, radialSegs: 7, color: (u) => lerpHex(SET_PAL.barkMoss, SET_PAL.barkIvory, u) }
    );
    tb.gball('domeGlow', 1.7, 0.62, 0, ca * 6.8, 1.4, sa * 6.8);
  }

  // Tall Slender Spiral Sap-Vein Trunk (`y = 0.6..29.5u`) so fighters remain clearly visible around the trunk!
  pushLoftedOrganism(
    tb,
    16,
    16,
    (u, ang, ca, sa) => {
      const y = 0.6 + u * 29.0;
      const twist = u * 3.4;
      const rib = 1 + 0.2 * Math.sin(ang * 5 + twist);
      const waist = 3.8 - u * 1.9 + u * u * 1.1;
      const r = waist * rib;
      const sapVein = Math.sin(ang * 5 + twist) > 0.68;
      return {
        x: ca * r + Math.sin(u * Math.PI * 1.5) * 1.1,
        y,
        z: sa * r + Math.cos(u * Math.PI) * 0.6,
        color: sapVein ? SET_PAL.domeGlow : lerpHex(SET_PAL.barkDeep, SET_PAL.barkIvory, u * 0.72),
      };
    },
    { tile: 4, matClass: 3 }
  );

  // Soaring Multi-Crown Bioluminescent Canopy (`y = 26..45.5u`, `30u` span) + Blossom Ribbons & Hanging Golden Nectar Melons!
  tb.ball('leafEmerald', 10.6, 2, 0, 34.5, 0, 1.42, 0.62, 1.42);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 9.8;
    const cz = Math.sin(a) * 9.8;
    pushSweptTube(
      tb,
      [
        [Math.cos(a) * 1.8, 25.5, Math.sin(a) * 1.8],
        [Math.cos(a) * 6.4, 28.8, Math.sin(a) * 6.4],
        [cx, 31.2, cz],
      ],
      (u) => 1.15 - u * 0.45,
      { tubularSegs: 7, radialSegs: 6, color: SET_PAL.barkIvory }
    );
    tb.ball(i % 2 === 0 ? 'leafLime' : 'leafEmerald', 6.8, 1, cx, 32.0 + (i % 2) * 2.2, cz, 1.3, 0.68, 1.3);
    tb.gball('blossomPink', 1.55, 2.2, 1, cx * 1.12, 29.8, cz * 1.12, 1.2, 0.55, 1.2);
    tb.gball('nectarGold', 1.9, 1.65, 1, Math.cos(a) * 8.4, 25.2, Math.sin(a) * 8.4, 0.92, 1.32, 0.92);
  }
  tb.ball('leafLime', 7.4, 1, 0, 40.2, 0, 1.25, 0.68, 1.25);
  tb.gball('domeGlow', 1.85, 3.4, 1, 0, 44.2, 0, 1.35, 0.72, 1.35);
  tb.gtorus('nectarGold', 1.65, 9.6, 0.22, 0, 0.68, 0, Math.PI * 0.5, 0, 0, 28);
  mgr.worldTree.add(tb.build(WORLD_TOON, { shadow: true, receiveShadow: true }));
  mgr.group.add(mgr.worldTree);

  // Orbiting 3D Bioluminescent Firefly / Pollen Motes Halo (`fireflyHalo`)
  mgr.fireflyHalo = new THREE.Group();
  const ffb = new Builder(SET_PAL);
  ffb.inlineGlow = true;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 9.5 + (i % 3) * 4.2;
    ffb.gball(i % 2 === 0 ? 'nectarGold' : 'domeGlow', 2.0, 0.46, 0, Math.cos(a) * r, 5.5 + (i % 4) * 3.8, Math.sin(a) * r);
  }
  mgr.fireflyHalo.add(ffb.build(WORLD_TOON, { shadow: false, receiveShadow: false }));
  mgr.group.add(mgr.fireflyHalo);

  // Pre-allocate 3 Giant Bouncing Golden Nectar Melons
  for (let i = 0; i < 3; i++) {
    const ob = new Builder(SET_PAL);
    ob.inlineGlow = true;
    ob.gball('nectarGold', 1.95, 1.75, 1, 0, 1.8, 0, 1.0, 1.22, 1.0);
    ob.ball('leafLime', 0.75, 0, 0, 3.5, 0, 1.4, 0.42, 0.85);
    ob.gtorus('domeGlow', 1.7, 2.3, 0.14, 0, 0.25, 0, Math.PI * 0.5, 0, 0, 16);
    const mesh = ob.build(WORLD_TOON, { shadow: false, receiveShadow: false });
    mesh.visible = false;
    mgr.group.add(mesh);
    mgr.nectarOrbs.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, mesh });
  }

  // B. 4 Bobbing Giant Floating Victoria Lily-Pad Platforms in the Aqua Moat!
  for (const [lx, lz] of [
    [13.4, -13.4],
    [-13.4, -13.4],
    [13.4, 13.4],
    [-13.4, 13.4],
  ]) {
    const lb = new Builder(SET_PAL);
    lb.inlineGlow = true;
    lb.cyl('leafEmerald', 3.4, 3.2, 0.32, 14, 0, 0.22, 0);
    lb.torus('leafLime', 3.3, 0.22, 0, 0.34, 0, Math.PI * 0.5, 0, 0, 14);
    lb.gball('blossomPink', 1.75, 0.82, 1, 0, 0.72, 0, 1.2, 0.75, 1.2);
    const pad = lb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    pad.position.set(lx, 0, lz);
    mgr.group.add(pad);
    mgr.waterFloaters.push({ mesh: pad, x: lx, z: lz, r: 3.6, hp: 55, broken: false, baseY: 0.04, phase: lx * 0.3 + lz * 0.2 });
  }

  // C. 4 Giant `7.8u` Articulated Carnivorous Venus Snap-Trap Flora Pods at `(±18.6, ±18.6)` (static bases merged into 1 draw call!)
  const podCoords = [
    [18.6, 18.6],
    [-18.6, 18.6],
    [18.6, -18.6],
    [-18.6, -18.6],
  ];
  const allBasesB = new Builder(SET_PAL);
  allBasesB.inlineGlow = true;
  for (const [px, pz] of podCoords) {
    allBasesB.at(px, 0, pz, 0);
    allBasesB.cyl('turfDark', 4.4, 4.9, 0.85, 14, 0, 0.42, 0);
    allBasesB.gtorus('trapMagenta', 1.65, 4.7, 0.18, 0, 0.22, 0, Math.PI * 0.5, 0, 0, 18);
    allBasesB.gball('nectarGold', 1.95, 0.92, 1, 0, 1.45, 0);
    for (let l = 0; l < 6; l++) {
      const la = (l / 6) * Math.PI * 2;
      allBasesB.ball('leafLime', 2.2, 1, Math.cos(la) * 3.6, 0.62, Math.sin(la) * 3.6, 1.55, 0.32, 0.95, 0, -la, 0);
    }
  }
  allBasesB.at(0, 0, 0, 0);
  mgr.group.add(allBasesB.build(WORLD_TOON, { shadow: false, receiveShadow: true }));

  for (const [px, pz] of podCoords) {
    const podRoot = new THREE.Group();
    podRoot.position.set(px, 0, pz);
    /** @param {1 | -1} side */
    const makeJaw = (side) => {
      const jg = new THREE.Group();
      jg.position.set(side * 0.55, 0.95, 0);
      const jb = new Builder(SET_PAL);
      jb.inlineGlow = true;
      jb.ball('trapMagenta', 3.4, 1, side * 2.1, 2.6, 0, 0.66, 1.25, 1.4, 0, 0, -side * 0.34);
      jb.ball('leafEmerald', 3.1, 1, side * 2.45, 2.4, 0, 0.38, 1.15, 1.3, 0, 0, -side * 0.34);
      for (let t = -2; t <= 2; t++) {
        jb.cone('trapTooth', 0.38, 1.55, 5, side * 3.2, 4.55, t * 1.35, 0, 0, side * 0.88);
      }
      jg.add(jb.build(WORLD_TOON, { shadow: false, receiveShadow: false }));
      podRoot.add(jg);
      return jg;
    };
    mgr.group.add(podRoot);
    mgr.snapPods.push({ x: px, z: pz, root: podRoot, jawL: makeJaw(1), jawR: makeJaw(-1), shutTimer: 0, hp: 90, broken: false });
  }

  // D. 4 Pressurized Bioluminescent Spore-Cannon Blossoms flanking the 4 Moat Bridgeheads!
  for (const [sx, sz] of [
    [9.2, 26.5],
    [-9.2, -26.5],
    [26.5, -9.2],
    [-26.5, 9.2],
  ]) {
    const sb = new Builder(SET_PAL);
    sb.inlineGlow = true;
    sb.cyl('barkMoss', 2.4, 3.0, 1.6, 10, 0, 0.8, 0);
    sb.ball('leafEmerald', 2.7, 1, 0, 2.5, 0, 1.15, 0.85, 1.15);
    sb.gball('sporeViolet', 1.85, 2.1, 1, 0, 4.4, 0, 1.05, 1.28, 1.05);
    sb.gtorus('domeGlow', 1.75, 2.9, 0.16, 0, 0.25, 0, Math.PI * 0.5, 0, 0, 16);
    const mesh = sb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mesh.position.set(sx, 0, sz);
    mgr.group.add(mesh);
    mgr.sporePods.push({ x: sx, z: sz, mesh, cd: 0, hp: 160, broken: false });
  }
}

/** @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr */
export function buildLanternSetpieces(mgr) {
  // A. Monumental `33u` "Emperor's Nine-Dragon Furnace Wok & Swinging Golden Temple Gong" at `(0, 0)`!
  mgr.dragonWok = new THREE.Group();
  const wb = new Builder(SET_PAL);
  wb.inlineGlow = true;

  // Roaring Octagonal Ruby-Ember Furnace Plinth (`y = 0..5.2u`)
  wb.cyl('ironBlack', 6.8, 7.8, 5.0, 8, 0, 2.5, 0);
  wb.gcyl('emberRed', 1.95, 7.0, 7.2, 2.1, 8, 0, 2.1, 0);
  // Colossal 16.8m Hammered Black-Iron & Bronze Dragon Cauldron (`y = 4.8..11.5u`)
  wb.cyl('ironBlack', 8.6, 5.4, 6.2, 16, 0, 7.8, 0);
  wb.torus('bronze', 8.6, 0.62, 0, 10.9, 0, Math.PI * 0.5, 0, 0, 16);
  wb.flex(7.0);
  wb.cyl('riverAqua', 7.8, 7.8, 0.36, 16, 0, 10.98, 0);
  wb.flex(0);
  wb.gtorus('goldBright', 1.85, 5.4, 0.24, 0, 11.24, 0, Math.PI * 0.5, 0, 0, 16);

  // 4 Giant Sculpted Golden Dragon-Head Spouts facing N / S / E / W!
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    wb.at(Math.sin(ang) * 8.7, 9.8, Math.cos(ang) * 8.7, ang);
    wb.rbox('goldBright', 2.8, 2.4, 3.6, 0, 0.5, 0.8, 0.42);
    wb.gball('emberRed', 2.0, 0.72, 0, 0, 0.2, 2.5);
    wb.cone('bronze', 0.42, 1.9, 5, -0.9, 2.0, -0.2, -0.45, 0, 0.22);
    wb.cone('bronze', 0.42, 1.9, 5, 0.9, 2.0, -0.2, -0.45, 0, -0.22);
  }
  wb.at(0, 0, 0, 0);

  // Towering `33u` Vermilion-and-Gold Temple Gong Archway straddling the Wok Cauldron!
  for (const s of [-1, 1]) {
    wb.cyl('pagodaRed', 0.92, 1.12, 27.5, 8, s * 6.8, 14.5, 0);
    wb.torus('goldBright', 1.18, 0.24, s * 6.8, 19.5, 0, Math.PI * 0.5, 0, 0, 8);
  }
  wb.box('pagodaRed', 17.5, 1.55, 1.65, 0, 27.8, 0);
  wb.tbox('roofJade', 20.4, 2.4, 3.8, 0.84, 0.72, 0, 30.0, 0);
  wb.box('goldBright', 19.2, 0.36, 3.2, 0, 28.8, 0);
  wb.gball('goldBright', 2.0, 1.05, 1, 0, 32.4, 0);
  mgr.dragonWok.add(wb.build(WORLD_TOON, { shadow: true, receiveShadow: true }));

  // Pivoting `7.2m` Suspended Golden Dragon Temple Gong (`gongPivot` at `y = 26.8u`)!
  mgr.gongPivot = new THREE.Group();
  mgr.gongPivot.position.set(0, 26.8, 0);
  const gb = new Builder(SET_PAL);
  gb.inlineGlow = true;
  gb.cyl('ironBlack', 0.14, 0.14, 5.2, 6, -1.8, -2.6, 0);
  gb.cyl('ironBlack', 0.14, 0.14, 5.2, 6, 1.8, -2.6, 0);
  gb.cyl('goldBright', 3.6, 3.6, 0.75, 18, 0, -6.2, 0, Math.PI * 0.5, 0, 0);
  gb.gtorus('brothGlow', 1.8, 3.45, 0.24, 0, -6.2, 0, 0, 0, 0, 18);
  gb.gball('emberRed', 1.95, 1.05, 1, 0, -6.2, 0, 1.0, 1.0, 0.65);
  mgr.gongPivot.add(gb.build(WORLD_TOON, { shadow: false, receiveShadow: false }));
  mgr.dragonWok.add(mgr.gongPivot);
  mgr.group.add(mgr.dragonWok);

  // B. 4 Rocking Night-Market Sampan Barges + 8 Drifting Glowing Lotus Water-Lanterns right in the visible Jade Lagoon!
  const sampans = [
    [12.2, -23.5, 0.2],
    [-12.2, -23.5, -0.2],
    [12.2, 23.5, 2.9],
    [-12.2, 23.5, -2.9],
  ];
  for (const [bx, bz, byaw] of sampans) {
    const sb = new Builder(SET_PAL);
    sb.inlineGlow = true;
    sb.rbox('timberDark', 4.2, 1.35, 10.6, 0, 0.45, 0, 0.52);
    sb.tbox('pagodaRed', 3.8, 2.1, 5.4, 0.72, 0.85, 0, 1.85, 0);
    sb.gball('lanternGold', 2.0, 0.62, 0, 0, 1.65, 4.6);
    sb.gball('lanternRed', 1.9, 0.52, 0, 0, 1.65, -4.6);
    const boat = sb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    boat.position.set(bx, -0.08, bz);
    boat.rotation.y = byaw;
    mgr.group.add(boat);
    mgr.waterFloaters.push({ mesh: boat, x: bx, z: bz, r: 4.8, hp: 65, broken: false, baseY: -0.08, phase: bx * 0.2 + bz * 0.15 });
  }

  // Merge floating Lotus Water-Lanterns into 1 bobbing group (`-6` draw calls!)
  const lotusGroup = new THREE.Group();
  const lbAll = new Builder(SET_PAL);
  lbAll.inlineGlow = true;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.38;
    if (Math.abs(Math.sin(a * 2)) < 0.35) continue;
    const r = 16.5 + (i % 2) * 8.5;
    lbAll.at(Math.cos(a) * r, 0, Math.sin(a) * r, 0);
    lbAll.cyl('leafEmerald', 1.15, 1.05, 0.18, 8, 0, 0.1, 0);
    lbAll.gball(i % 2 === 0 ? 'lanternGold' : 'lanternRed', 2.0, 0.68, 1, 0, 0.58, 0, 1.1, 0.9, 1.1);
  }
  lbAll.at(0, 0, 0, 0);
  lotusGroup.add(lbAll.build(WORLD_TOON, { shadow: false, receiveShadow: false }));
  mgr.group.add(lotusGroup);
  mgr.waterFloaters.push({ mesh: lotusGroup, x: 0, z: 0, r: 0, hp: 9999, broken: false, baseY: -0.04, phase: 0.7 });

  // C. 6 High-Visibility Red-and-Gold Bamboo Firework Artillery Carts (`4.6u` tall with glowing spark rings)!
  const rackCoords = [
    [9.2, 15.2],
    [-9.2, -15.2],
    [15.2, -9.2],
    [-15.2, 9.2],
    [9.2, 34.5],
    [-9.2, -34.5],
  ];
  for (const [rx, rz] of rackCoords) {
    const rb = new Builder(SET_PAL);
    rb.inlineGlow = true;
    rb.box('timberDark', 3.1, 2.2, 2.2, 0, 1.1, 0);
    rb.torus('goldBright', 0.72, 0.18, -1.6, 0.75, 0, 0, Math.PI * 0.5, 0, 10);
    rb.torus('goldBright', 0.72, 0.18, 1.6, 0.75, 0, 0, Math.PI * 0.5, 0, 10);
    for (const k of [-0.85, 0, 0.85]) {
      rb.cyl('pagodaRed', 0.36, 0.36, 3.4, 6, k, 3.1, 0, -0.24, 0, 0);
      rb.cone('goldBright', 0.48, 0.95, 6, k, 4.85, -0.38, -0.24, 0, 0);
    }
    rb.gball('emberRed', 2.0, 0.42, 0, 0, 2.4, 0.95);
    rb.gtorus('lanternGold', 1.75, 2.4, 0.14, 0, 0.18, 0, Math.PI * 0.5, 0, 0, 14);
    const mesh = rb.build(WORLD_TOON, { shadow: false, receiveShadow: true });
    mesh.position.set(rx, 0, rz);
    mgr.group.add(mesh);
    mgr.fireworkRacks.push({ x: rx, z: rz, mesh, cd: 0 });
  }

  // Pre-allocate 8 Flying 3D Festival Firework Sky-Rockets!
  for (let i = 0; i < 8; i++) {
    const fb = new Builder(SET_PAL);
    fb.inlineGlow = true;
    fb.cyl('pagodaRed', 0.38, 0.38, 2.2, 6, 0, 0, 0, Math.PI * 0.5, 0, 0);
    fb.cone('goldBright', 0.52, 1.05, 6, 0, 0, 1.45, Math.PI * 0.5, 0, 0);
    fb.gball('emberRed', 2.0, 0.52, 0, 0, 0, -1.2);
    const mesh = fb.build(WORLD_TOON, { shadow: false, receiveShadow: false });
    mesh.visible = false;
    mgr.group.add(mesh);
    mgr.rockets.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, ownerSlot: -1, mesh });
  }
}

/**
 * Step Eden Bio-Conservatory setpieces.
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {number} dt
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {import('../combat/minions.js').MinionFighter[]} minions
 * @param {number} clockTime
 */
export function stepEdenSetpieces(mgr, dt, roster, minions, clockTime) {
  if (mgr.treeDropCd > 0) mgr.treeDropCd = Math.max(0, mgr.treeDropCd - dt);
  for (const f of roster) {
    const fa = /** @type {any} */ (f);
    if (fa._padCd > 0) fa._padCd = Math.max(0, fa._padCd - dt);
  }
  if (mgr.fireflyHalo) {
    mgr.fireflyHalo.rotation.y += dt * 0.42;
    mgr.fireflyHalo.position.y = Math.sin(mgr.clock * 1.8) * 0.75;
  }
  for (const fl of mgr.waterFloaters) {
    const fla = /** @type {any} */ (fl);
    if (fl.broken) {
      if ((fla.regrowT || 0) > 0) {
        fla.regrowT -= dt;
        if (fla.regrowT <= 0) { fl.broken = false; fl.hp = 65; fl.mesh.visible = true; mgr.fx.ring(fl.x, fl.z, 1.0, 5.5, 0x8effa8, 0.4); }
      }
      continue;
    }
    fl.mesh.position.y = fl.baseY + Math.sin(mgr.clock * 2.1 + fl.phase) * 0.14;
    if (fl.r > 0) {
      for (const f of roster) {
        if (!f.isAlive || Math.hypot(f.x - fl.x, f.z - fl.z) >= f.spec.radius + fl.r * 0.6) continue;
        const fa = /** @type {any} */ (f);
        const kSpd = Math.hypot(f.knockVx || 0, f.knockVz || 0);
        if ((kSpd > 8 || f.phase === 'heave' || f.momentum > 0.35 || f.phase === 'active') && (f.y || 0) < 1.8 && (fa._padCd || 0) <= 0) {
          fa._padCd = 1.4;
          fa.padLaunchTimer = 0.52;
          fa.padLaunchDur = 0.52;
          fa.padLaunchH = 5.8;
          let lx = Math.sin(f.yaw) * 14;
          let lz = Math.cos(f.yaw) * 14;
          if (kSpd > 8) {
            let nearPod = null;
            let bestPD = Infinity;
            for (const pod of mgr.snapPods) {
              if (pod.broken || pod.shutTimer > 0) continue;
              const d = Math.hypot(pod.x - f.x, pod.z - f.z);
              if (d < bestPD) { bestPD = d; nearPod = pod; }
            }
            if (nearPod && bestPD > 0.5) {
              lx = ((nearPod.x - f.x) / bestPD) * 18;
              lz = ((nearPod.z - f.z) / bestPD) * 18;
            }
          }
          f.knockVx = (f.knockVx || 0) + lx;
          f.knockVz = (f.knockVz || 0) + lz;
          mgr.fx.ring(fl.x, fl.z, 1.0, 7.2, 0x8effa8, 0.38);
          mgr.audio?.playWaterSplash?.(0.62, fl.x, fl.z);
          mgr.onCallout?.('LILY-PAD SPRING LAUNCH!', `${f.spec.name} catapults across the conservatory moat!`, '#8effa8');
          break;
        }
      }
    }
  }
  if (mgr.treeCollapsed) {
    stepFallenCenterpieceCrown(mgr, mgr.worldTree, /** @type {any} */ (mgr).treeFallYaw, 'treeCrownLanded', 0x82ffc4, roster, clockTime, dt);
  } else {
    stepCenterpieceDistress(mgr, dt, mgr.treeHp ?? 240, 240, mgr.worldTree, 'world_tree', 0x66ff9e, 14.0);
    if (mgr.treeShake > 0) {
      mgr.treeShake = Math.max(0, mgr.treeShake - dt * 2.4);
      if (mgr.worldTree) mgr.worldTree.rotation.z = Math.sin(mgr.clock * 32) * mgr.treeShake * 0.055;
    }
  }

  if (!mgr.treeCollapsed) {
    for (const f of roster) {
      if (!f.isAlive) continue;
      mgr._pushOutOfCylinder(f, 0, 0, 4.2);
      if (mgr.treeDropCd <= 0 && f.phase === 'active' && Math.hypot(f.x, f.z) < 13.8) {
        triggerEdenTreeDrop(mgr, f);
      }
    }
  }

  for (const orb of mgr.nectarOrbs) {
    if (!orb.active) continue;
    orb.vy -= 26 * dt;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    orb.z += orb.vz * dt;
    if (orb.y < 0.25) {
      orb.y = 0.25;
      orb.vy = Math.abs(orb.vy) * 0.46;
      orb.vx *= 0.72;
      orb.vz *= 0.72;
    }
    orb.mesh.position.set(orb.x, orb.y, orb.z);
    orb.mesh.rotation.y += dt * 2.8;

    for (const f of roster) {
      if (!f.isAlive || orb.y > 10.0) continue;
      if (Math.hypot(f.x - orb.x, f.z - orb.z) < f.spec.radius + 2.8) {
        orb.active = false;
        orb.mesh.visible = false;
        mgr.interactionsCount++;
        f.hp = Math.min(f.spec.maxHp, f.hp + 110);
        f.boil = clamp(f.boil + 30 * TUNE.boilMul, 0, 100);
        f.stamina = Math.min(f.spec.maxStamina, f.stamina + 40);
        mgr.fx.ring(orb.x, orb.z, 1.2, 8.8, 0xffdf58, 0.45);
        mgr.fx.burst(orb.x, 3.8, orb.z, { count: 16, colors: [0xffdf58, 0x7effa2, 0xffffff], speed: 18, size: 0.65, life: 0.48 });
        mgr.pixel?.pulseWorldLight?.(orb.x, 4.0, orb.z, 0xffdf58, 1.15);
        mgr.audio?.playWaterSplash?.(0.45, orb.x, orb.z);
        mgr.onCallout?.('GOLDEN NECTAR DEVOURED!', `${f.spec.name} restored +110 HP & +30% Boil!`, '#ffe66d');
        break;
      }
    }
  }

  // 2. Giant Carnivorous Venus Snap-Trap Flora Pods (destructible!)
  for (const pod of mgr.snapPods) {
    if (pod.broken) continue;
    if (pod.shutTimer > 0) {
      pod.shutTimer = Math.max(0, pod.shutTimer - dt);
      pod.jawL.rotation.z = 0.62;
      pod.jawR.rotation.z = -0.62;
      continue;
    }
    const breathe = -0.4 + Math.sin(mgr.clock * 2.6 + pod.x) * 0.09;
    pod.jawL.rotation.z = breathe;
    pod.jawR.rotation.z = -breathe;

    let anyNear = false;
    for (const f of roster) {
      if (!f.isAlive || f.phase === 'power_victim') continue;
      const distP = Math.hypot(f.x - pod.x, f.z - pod.z);
      if (distP < 10.5) anyNear = true;
      if (distP < 9.5 && !/** @type {any} */ (pod)._warned) {
        /** @type {any} */ (pod)._warned = true;
        mgr.fx.ring(pod.x, pod.z, 1.6, 5.4, 0xff5a9c, 0.38);
      }
      if (distP < f.spec.radius * 0.68 + 3.8 && (f.y || 0) < 3.6) {
        pod.shutTimer = 5.5;
        if (isFighterEvading(f)) {
          rewardHazardEvade(mgr, f, 'Snap-Pod Jaw', clockTime);
          break;
        }
        const slammedIn = Math.hypot(f.knockVx || 0, f.knockVz || 0) > 6.0;
        const pusher = slammedIn
          ? roster.find((r) => r?.isAlive && r !== f && Math.hypot(r.x - pod.x, r.z - pod.z) < 26) || null
          : null;
        if (pusher) pusher.boil = Math.min(100, (pusher.boil || 0) + 14);
        mgr.interactionsCount++;
        f.receiveHit({
          damage: 68,
          armorDamage: 38,
          balanceDamage: slammedIn ? 62 : 20,
          knockX: 0,
          knockZ: 0,
          attackerX: pod.x,
          attackerZ: pod.z,
          clockTime,
          preserveRoot: true,
        });
        f.rootGlazeTimer = Math.max(f.rootGlazeTimer || 0, 2.0);
        mgr.hazards.spawn('mint_acid', pod.x, pod.z, 6.2, 9.5, pusher ? pusher.slot : -1);
        mgr.fx.burst(pod.x, 4.0, pod.z, { count: 16, colors: [0xd9387e, 0x7eff96, 0xf7f2d4], speed: 18, size: 0.65, life: 0.48 });
        mgr.pixel?.pulseWorldLight?.(pod.x, 4.5, pod.z, 0xd9387e, 1.1);
        mgr.audio?.playMaterialDestruction?.('bio_vat', 0.65, pod.x, pod.z);
        mgr.onCallout?.(slammedIn ? 'SNAP-POD SLAM!' : 'CARNIVOROUS VINE-TRAP!', `${f.spec.name} clamped in giant Snap-Pod fangs!`, '#ff7ab8');
        break;
      }
    }
    if (!anyNear) /** @type {any} */ (pod)._warned = false;
    for (const m of minions) {
      if (pod.shutTimer <= 0 && m.isAlive && Math.hypot(m.x - pod.x, m.z - pod.z) < 3.8) {
        pod.shutTimer = 4.5;
        m.receiveHit({ damage: 75, knockX: 0, knockZ: 0 });
      }
    }
  }

  // 3. Pressurized Bioluminescent Spore-Cannon Blossoms (destructible!)
  for (const sp of mgr.sporePods) {
    if (sp.broken) {
      if (sp.cd > 0) {
        sp.cd = Math.max(0, sp.cd - dt);
        if (sp.cd <= 0) {
          sp.broken = false;
          sp.hp = 160;
          sp.mesh.visible = true;
          sp.mesh.scale.setScalar(1.0);
          mgr.fx.ring(sp.x, sp.z, 0.8, 5.5, 0xc874ff, 0.4);
        }
      }
      continue;
    }
    if (sp.cd > 0) {
      sp.cd = Math.max(0, sp.cd - dt);
      sp.mesh.scale.setScalar(sp.cd > 0 ? 0.72 : 1.0);
      continue;
    }
    sp.mesh.scale.setScalar(1 + Math.sin(mgr.clock * 3.4 + sp.x) * 0.05);
    for (const f of roster) {
      if (!f.isAlive) continue;
      if ((f.phase === 'active' || f.phase === 'heave') && Math.hypot(f.x - sp.x, f.z - sp.z) < 9.5) {
        triggerEdenSporePod(mgr, sp, f, roster, minions, clockTime);
        break;
      }
    }
  }
}

/**
 * Step Grand Wok Lagoon setpieces.
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {number} dt
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {import('../combat/minions.js').MinionFighter[]} minions
 * @param {number} clockTime
 */
export function stepLanternSetpieces(mgr, dt, roster, minions, clockTime) {
  if (mgr.wokEruptCd > 0) mgr.wokEruptCd = Math.max(0, mgr.wokEruptCd - dt);
  if (mgr.wokCollapsed) {
    const mAny = /** @type {any} */ (mgr);
    if (mgr.dragonWok && mgr.dragonWok.position.y > -7.5) {
      mgr.dragonWok.position.y = Math.max(-7.8, mgr.dragonWok.position.y - dt * 8.5);
      mgr.dragonWok.rotation.z = Math.min(0.45, mgr.dragonWok.rotation.z + dt * 0.42);
      if (mgr.dragonWok.position.y <= -7.4 && !mAny.wokLanded) {
        mAny.wokLanded = true;
        emitSetpieceTouchdownFx(mgr, 0, 0, 0xffbe36, 'dragon_wok', 16.0);
      }
    }
  } else {
    stepCenterpieceDistress(mgr, dt, mgr.wokHp ?? 240, 240, mgr.dragonWok, 'dragon_wok', 0xff7830, 9.5);
    if (mgr.wokRingShake > 0) {
      mgr.wokRingShake = Math.max(0, mgr.wokRingShake - dt * 2.2);
      if (mgr.dragonWok) mgr.dragonWok.scale.setScalar(1 + Math.sin(mgr.clock * 40) * mgr.wokRingShake * 0.032);
      if (mgr.gongPivot) mgr.gongPivot.rotation.x = Math.sin(mgr.clock * 11.5) * mgr.wokRingShake * 0.55;
    } else if (mgr.gongPivot) {
      mgr.gongPivot.rotation.x = Math.sin(mgr.clock * 1.4) * 0.04;
    }
  }

  for (const fl of mgr.waterFloaters) {
    if (fl.broken) continue;
    fl.mesh.position.y = fl.baseY + Math.sin(mgr.clock * 2.3 + fl.phase) * 0.15;
    fl.mesh.rotation.z = Math.sin(mgr.clock * 1.7 + fl.phase) * 0.055;
    if (fl.r > 0) {
      for (const f of roster) {
        if (f.isAlive && Math.hypot(f.x - fl.x, f.z - fl.z) < f.spec.radius + fl.r * 0.55) {
          damageSetpieceFloater(mgr, fl, 95, f);
          break;
        }
      }
    }
  }

  /** @type {any} */ (mgr)._brokenTorii ||= new Set();
  const brokenTorii = /** @type {Set<any>} */ (/** @type {any} */ (mgr)._brokenTorii);
  for (const b of mgr.city.buildings) {
    if (b.kind === 'torii_gate' && b.destroyed && !brokenTorii.has(b)) {
      brokenTorii.add(b);
      const bAny = /** @type {any} */ (b);
      const bSlot = typeof bAny._lastBreakerSlot === 'number' ? bAny._lastBreakerSlot : -1;
      const near = (bSlot >= 0 ? roster.find((f) => f?.slot === bSlot && f.isAlive) : null) || roster.find((f) => f?.isAlive);
      if (near?.isAlive) near.boil = clamp(near.boil + 10 * TUNE.boilMul, 0, 100);
      emitSetpieceBreakFx(mgr, b.x, b.z, 7.5, 'torii_gate', 0xffbe3b, 'TORII SHATTER!!', { shake: 0.95, rumble: 0.85, breakerSlot: bSlot });
      mgr.audio?.playMaterialDestruction?.('torii_gate', 0.85, b.x, b.z);
      if (near?.isAlive) mgr.onCallout?.('TORII ARCH SHATTERED!', `${near.spec.name} surges (+10 Boil)!`, '#ffd258');
    }
  }
  if (!mgr.wokCollapsed) {
    for (const f of roster) {
      if (!f.isAlive) continue;
      const pushed = mgr._pushOutOfCylinder(f, 0, 0, 7.2);
      const slammedIntoWok = pushed && Math.hypot(f.knockVx, f.knockVz) > 6.5;
      const struckWok = f.phase === 'active' && Math.hypot(f.x, f.z) < 15.8;
      if (mgr.wokEruptCd <= 0 && (slammedIntoWok || struckWok)) {
        const ls = /** @type {any} */ (f)._lastAttackerSlot;
        const opp = slammedIntoWok && !struckWok
          ? (typeof ls === 'number' ? roster.find((r) => r !== f && r.isAlive && r.slot === ls) : null) ||
            roster.filter((r) => r !== f && r.isAlive).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0] || f
          : f;
        triggerLanternWokGong(mgr, opp, roster, clockTime, !struckWok && opp === f, minions);
        break;
      }
    }
  }

  // 2. 6 Firework Artillery Carts + Flying Homing Sky-Rockets!
  for (const rk of mgr.fireworkRacks) {
    if (rk.cd > 0) {
      rk.cd = Math.max(0, rk.cd - dt);
      if (rk.cd <= 0) rk.mesh.scale.setScalar(1.0);
      continue;
    }
    for (const f of roster) {
      if (!f.isAlive) continue;
      const hitRack = (f.phase === 'active' || f.phase === 'heave') && Math.hypot(f.x - rk.x, f.z - rk.z) < 9.2;
      if (hitRack) {
        triggerLanternFireworkRack(mgr, rk, f, roster);
        break;
      }
    }
  }

  for (const r of mgr.rockets) {
    if (!r.active) continue;
    r.age += dt;
    // Gentle homing steering toward nearest living opponent!
    let aimF = null;
    let bestD = 999;
    for (const f of roster) {
      if (!f.isAlive || f.slot === r.ownerSlot) continue;
      const d = Math.hypot(f.x - r.x, f.z - r.z);
      if (d < bestD) { bestD = d; aimF = f; }
    }
    if (aimF && r.age > 0.14 && r.age < 1.55) {
      const tx = (aimF.x - r.x) / Math.max(1, bestD);
      const tz = (aimF.z - r.z) / Math.max(1, bestD);
      r.vx += (tx * 30 - r.vx) * Math.min(1, 3.4 * dt);
      r.vz += (tz * 30 - r.vz) * Math.min(1, 3.4 * dt);
    }
    r.vy -= 23 * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.z += r.vz * dt;
    r.mesh.position.set(r.x, r.y, r.z);
    r.mesh.lookAt(r.x + r.vx, r.y + r.vy, r.z + r.vz);

    if (Math.random() < dt * 4.5 && r.y < 14.0) {
      mgr.fx.ring(r.x, r.z, 0.6, 3.8, 0xff5888, 0.28);
    }
    /** @type {import('../combat/fighter.js').TitanFighter | null} */
    let hitTarget = null;
    for (const f of roster) {
      if (!f.isAlive || f.slot === r.ownerSlot) continue;
      if (r.y < 15.5 && Math.hypot(f.x - r.x, f.z - r.z) < f.spec.radius + 3.0) {
        hitTarget = f;
        break;
      }
    }
    if (hitTarget || r.y <= 0.6 || r.age > 2.1) {
      r.active = false;
      r.mesh.visible = false;
      mgr.city?.damageArea?.(r.x, r.z, 7.0, 2, 85, r.ownerSlot);
      mgr.fx.spawnScar?.(r.x, r.z, 0, 4.8, 'scorch');
      mgr.audio?.playMaterialDestruction?.('neon_diner', 0.72, r.x, r.z);
      mgr.pixel?.pulseWorldLight?.(r.x, Math.max(4, r.y + 1), r.z, 0xff6e58, 1.25);
      mgr.camera?.addDestructionPulse?.(r.x, r.z, 0.72, 0.65, 1.4, 0.008);
      mgr.fx.ring(r.x, r.z, 1.3, 8.8, 0xff5888, 0.4);
      mgr.fx.burst(r.x, Math.max(2.2, r.y), r.z, {
        count: 18,
        colors: [0xff4a3a, 0xffd84c, 0x56f4ff, 0xd874ff],
        speed: 23,
        size: 0.72,
        life: 0.56,
      });
      if (hitTarget) {
        if (isFighterEvading(hitTarget)) {
          rewardHazardEvade(mgr, hitTarget, 'Sky-Rocket', clockTime);
        } else {
          hitTarget.receiveHit({
            damage: 62,
            armorDamage: 40,
            balanceDamage: 18,
            knockX: (r.vx / 28) * 8,
            knockZ: (r.vz / 28) * 8,
            attackerX: r.x - r.vx,
            attackerZ: r.z - r.vz,
            clockTime,
          });
        }
      }
      for (const m of minions) {
        if (m.isAlive && m.owner?.slot !== r.ownerSlot && Math.hypot(m.x - r.x, m.z - r.z) < 6.8) {
          m.receiveHit({ damage: 68, knockX: (r.vx / 28) * 10, knockZ: (r.vz / 28) * 10 });
        }
      }
    }
  }
}

/**
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {import('../combat/fighter.js').TitanFighter} actor
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 * @param {number} clockTime
 * @param {boolean} [hitActorToo=false]
 * @param {import('../combat/minions.js').MinionFighter[]} [minions=[]]
 */
export function triggerLanternWokGong(mgr, actor, roster, clockTime, hitActorToo = false, minions = []) {
  mgr.wokEruptCd = 8.5;
  mgr.wokRingShake = 1.0;
  mgr.interactionsCount++;
  mgr.audio.playGoldenGong();
  mgr.pixel?.pulseWorldLight?.(0, 6.5, 0, 0xffc838, 1.75);
  mgr.pixel?.triggerShockwave?.(/** @type {any} */ (mgr)._swPos?.set?.(0, 4.5, 0) || { x: 0, y: 4.5, z: 0 }, 0.032);
  mgr.camera?.addDestructionPulse?.(0, 0, 1.05, 0.95, 1.5, 0.011);
  mgr.fx.ring(0, 0, 3.2, 24.5, 0xffc838, 0.58);
  mgr.hud?.world?.spawnStructPopup?.(0, 10.5, 0, 'GONG-ERUPTION!!', 0xffc838);
  mgr.onCallout?.('EMPEROR GONG & DRAGON WOK!', 'Sonic gong stagger + 4 Dragon Spouts blast boiling broth jets!', '#ffd258');

  for (const m of minions) {
    if (m?.isAlive && m.owner !== actor && Math.hypot(m.x, m.z) < 26.0) {
      m.receiveHit({ damage: 45, knockX: m.x * 0.4, knockZ: m.z * 0.4, attackerTitan: actor });
    }
  }

  let ignited = 0;
  for (const rk of mgr.fireworkRacks) {
    if (ignited < 1 && rk.cd <= 0 && Math.hypot(rk.x - actor.x, rk.z - actor.z) < 20.0) {
      ignited++;
      triggerLanternFireworkRack(mgr, rk, actor, roster);
    }
  }

  const hitSet = new Set();
  for (let d = 0; d < 4; d++) {
    const ang = (d * Math.PI) / 2;
    const dx = Math.sin(ang);
    const dz = Math.cos(ang);
    for (const r of [11, 17, 24]) {
      mgr.fx.burst(dx * r, 8.2, dz * r, {
        count: 8,
        colors: [0xffd858, 0xff5428, 0xffffff],
        speed: 21,
        size: 0.72,
        life: 0.5,
        dirX: dx,
        dirZ: dz,
      });
    }
    mgr.hazards.spawn('butter', dx * 16.5, dz * 16.5, 6.0, 11.5, actor.slot);

    for (const v of roster) {
      if (!v.isAlive || (!hitActorToo && v === actor) || hitSet.has(v)) continue;
      const along = v.x * dx + v.z * dz;
      const perp = Math.abs(v.x * dz - v.z * dx);
      if (along > 5.5 && along < 29.5 && perp < v.spec.radius + 3.8) {
        hitSet.add(v);
        if (isFighterEvading(v)) {
          rewardHazardEvade(mgr, v, 'Dragon Wok Spout', clockTime);
          continue;
        }
        v.boil = clamp(v.boil + 18 * TUNE.boilMul, 0, 100);
        v.receiveHit({
          damage: 90,
          armorDamage: 56,
          balanceDamage: 28,
          knockX: dx * 15,
          knockZ: dz * 15,
          attackerX: 0,
          attackerZ: 0,
          clockTime,
        });
      }
    }
  }
  for (const v of roster) {
    if (!v.isAlive || (!hitActorToo && v === actor) || hitSet.has(v)) continue;
    const d = Math.hypot(v.x, v.z) || 1;
    if (d < 19.5) {
      hitSet.add(v);
      if (isFighterEvading(v)) {
        rewardHazardEvade(mgr, v, 'Emperor Gong', clockTime);
        continue;
      }
      v.boil = clamp(v.boil + 12 * TUNE.boilMul, 0, 100);
      v.receiveHit({
        damage: 48,
        armorDamage: 36,
        balanceDamage: 22,
        knockX: (v.x / d) * 14,
        knockZ: (v.z / d) * 14,
        attackerX: 0,
        attackerZ: 0,
        clockTime,
      });
    }
  }
}

/**
 * @param {import('./arena-setpieces.js').ArenaSetpieceManager} mgr
 * @param {{x:number, z:number, mesh:THREE.Object3D, cd:number}} rk
 * @param {import('../combat/fighter.js').TitanFighter} actor
 * @param {import('../combat/fighter.js').TitanFighter[]} roster
 */
export function triggerLanternFireworkRack(mgr, rk, actor, roster) {
  if (!mgr.rockets.some((r) => !r.active)) return;
  rk.cd = 11.0;
  rk.mesh.scale.set(1, 0.55, 1);
  mgr.interactionsCount++;
  mgr.audio.playFireworkLaunch();
  mgr.onCallout?.('FESTIVAL FIREWORK SALVO!', `${actor.spec.name} launches 4 homing sky-rockets!`, '#ff7a58');
  mgr.fx.burst(rk.x, 3.0, rk.z, { count: 12, colors: [0xffd24c, 0xff4838], speed: 15, size: 0.52, life: 0.4 });

  let enemy = null;
  let bestD = 999;
  for (const e of roster) {
    if (!e.isAlive || e === actor) continue;
    const d = Math.hypot(e.x - rk.x, e.z - rk.z);
    if (d < bestD) { bestD = d; enemy = e; }
  }
  let spawned = 0;
  for (const r of mgr.rockets) {
    if (r.active) continue;
    r.active = true;
    r.ownerSlot = actor.slot;
    r.age = 0;
    r.x = rk.x + (spawned - 1.5) * 1.0;
    r.y = 3.2;
    r.z = rk.z;
    const tx = enemy ? enemy.x - r.x : Math.sin(actor.yaw) * 24;
    const tz = enemy ? enemy.z - r.z : Math.cos(actor.yaw) * 24;
    const tLen = Math.hypot(tx, tz) || 1;
    r.vx = (tx / tLen) * 28 + (spawned - 1.5) * 2.5;
    r.vy = 16.5 + spawned * 2.0;
    r.vz = (tz / tLen) * 28;
    r.mesh.visible = true;
    if (++spawned >= 4) break;
  }
}





// @ts-check
/**
 * 03 · TARO HYDRA (`boba_basilisk`) Dorsal Boba Tea Cup (`src/gfx/basilisk-cup.js`).
 *
 * Signature title-screen dorsal vessel:
 *  - Smooth crisp tapered boba tea cup (`THREE.FrontSide`, closed cylinder `depthWrite: true`) with a painted
 *    512x256 procedural pixel-art canvas texture showing glossy plastic highlight bars, pastel lavender milk tea,
 *    submerged glistening ice cubes, and ~48 pitch-black tapioca pearls with crisp catchlights (eliminates depth
 *    outline artifacts from transparent shells).
 *  - Thick snow-white overflowing cheese-foam collar with short billowy lobes, rolled icy cyan-white rims,
 *    swirling foam pool, and 3 gleaming tilted ice cubes (`cauldronFoam`).
 *  - True flat-cut hollow candy-striped boba straw (`strawOrgan`) with diagonal lavender & white stripes,
 *    rolled straw lip rim, and recessed dark open bore.
 *  - 3-stage breakable states (`intact`, `damaged` crack/spill overlay, standalone `broken` shattered stump).
 */
import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { Builder } from './build.js';
import { SHADE } from './build-shaders.js';
import { pushCurvedHorn } from './anatomy.js';
import { pushGlossyBobaPearl } from './basilisk-parts.js';
import { pushVascularVein } from './culinary-sculpt.js';
import { lerpHex, pushLoftedOrganism, pushSweptTube } from './sculpt.js';
import { addJointBulb } from '../titans/sockets.js';

/**
 * Paint a crisp 512x256 pixel-art boba tea cup wrap texture:
 * translucent frosty plastic glare stripes, wavy lavender tea level, ice blocks, and bottom pitch-black pearls.
 * Returns null in headless Node environments (`typeof document === 'undefined'`).
 * @returns {THREE.CanvasTexture | null}
 */
export function createBobaCupTexture() {
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base vertical lavender-taro milk tea & frosted upper band gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#e8f5ff');
  grad.addColorStop(0.14, '#e0d6f8');
  grad.addColorStop(0.24, '#cfb0f0');
  grad.addColorStop(0.55, '#b47fe0');
  grad.addColorStop(0.84, '#9859c9');
  grad.addColorStop(1.0, '#783ca8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle frothy cream swirl + wavy taro tea meniscus near top quarter
  ctx.fillStyle = '#f6fbff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  for (let x = w; x >= 0; x -= 16) {
    const wave = 34 + Math.sin((x / w) * Math.PI * 8) * 5 + Math.cos((x / w) * Math.PI * 4) * 3;
    ctx.lineTo(x, wave);
  }
  ctx.closePath();
  ctx.fill();

  // Submerged translucent ice cube silhouettes near the upper tea meniscus
  const iceDefs = [
    [42, 48, 42, 0.24],
    [138, 56, 38, -0.32],
    [244, 46, 44, 0.18],
    [346, 54, 40, -0.26],
    [448, 50, 38, 0.3],
  ];
  for (const [ix, iy, sz, rot] of iceDefs) {
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(222, 245, 255, 0.42)';
    ctx.fillRect(-sz * 0.5, -sz * 0.46, sz, sz * 0.92);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-sz * 0.5, -sz * 0.46, sz, sz * 0.92);
    ctx.restore();
  }

  // Packed cluster of ~48 pitch-black glossy tapioca pearls resting in the lower cup half
  const pearlRows = [
    { y: 236, count: 14, r: 15.5, shift: 0 },
    { y: 214, count: 13, r: 14.5, shift: 18 },
    { y: 192, count: 12, r: 14.0, shift: 8 },
    { y: 170, count: 9, r: 13.0, shift: 26 },
  ];
  for (const row of pearlRows) {
    for (let i = 0; i < row.count; i++) {
      const px = ((i + 0.5) / row.count) * w + ((i % 2 === 0 ? 1 : -1) * 4 + row.shift) % 16;
      const py = row.y + ((i % 3) - 1) * 4;
      const pr = row.r + (i % 2) * 1.4;
      ctx.fillStyle = '#150922';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#361b50';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glossy crescent specular catchlight
      ctx.fillStyle = '#e7d8ff';
      ctx.beginPath();
      ctx.arc(px - pr * 0.34, py - pr * 0.34, pr * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp diagonal/vertical plastic highlight streaks to read as shiny clear cup plastic
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(68, 12, 18, h - 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(92, 18, 7, h - 32);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(318, 12, 16, h - 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(464, 14, 10, h - 26);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Paint diagonal helical lavender & snow-white candy stripes for the flat-cut straw (`512x256`, NearestFilter).
 * @returns {THREE.CanvasTexture | null}
 */
export function createStripedStrawTexture() {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Diagonal crisp purple-lavender candy stripes
  ctx.fillStyle = '#9f65dc';
  const stripeW = 42;
  for (let offset = -h; offset < w + h; offset += 96) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + stripeW, 0);
    ctx.lineTo(offset + stripeW - h, h);
    ctx.lineTo(offset - h, h);
    ctx.closePath();
    ctx.fill();
  }

  // Soft glossy highlight along one flank of the straw
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(52, 0, 26, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2.4);
  return tex;
}

/**
 * Attach shared stepped-toon quantization, Fresnel rim light, boil glow, and hit-flash
 * uniforms from a Kaiju rig onto UV-mapped / flat cup MeshToonMaterials so the dorsal cup
 * shades, flashes, and telegraphs identically to the rest of the character (`createToonMaterial`).
 * @param {THREE.MeshToonMaterial} mat
 * @param {Record<string, any> | null} [rigUd]
 * @param {boolean} [isGlass=false]
 */
function applyCupCharacterShader(mat, rigUd = null, isGlass = false) {
  if (!rigUd) return mat;
  mat.customProgramCacheKey = () => (isGlass ? 'kb-basilisk-cup-glass-v2' : 'kb-basilisk-cup-toon-v2');
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShade = SHADE.cfg;
    sh.uniforms.uCool = SHADE.cool;
    sh.uniforms.uWarm = SHADE.warm;
    sh.uniforms.uPixOff = SHADE.off;
    sh.uniforms.uChar = rigUd.charFlag;
    sh.uniforms.uRim = rigUd.rim;
    sh.uniforms.uRimColor = rigUd.rimColor;
    sh.uniforms.uHitFlash = rigUd.hitFlash;
    sh.uniforms.uHitFlashColor = rigUd.hitFlashColor;
    sh.uniforms.uBoil = rigUd.boil;
    sh.uniforms.uBoilColor = rigUd.boilColor;
    sh.uniforms.uWound = rigUd.wound || { value: 0 };
    sh.uniforms.uWoundColor = rigUd.woundColor || { value: new THREE.Color(0x3a1c28) };

    let frag = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec4 uShade;
uniform vec3 uCool;
uniform vec3 uWarm;
uniform vec2 uPixOff;
uniform float uChar;
uniform float uRim;
uniform vec3 uRimColor;
uniform float uHitFlash;
uniform vec3 uHitFlashColor;
uniform float uBoil;
uniform vec3 uBoilColor;
uniform float uWound;
uniform vec3 uWoundColor;
float kbCupBayer(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  const int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return float(m[q.x + q.y * 4]) * 0.0625;
}`
      )
      .replace(
        '#include <opaque_fragment>',
        `if (uShade.x > 0.5) {
  float kbL = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (kbL > 0.0001) {
    vec3 kbC = outgoingLight / kbL;
    float kbS = uShade.y;
    float kbBy = kbCupBayer(gl_FragCoord.xy + uPixOff) - 0.47;
    float cKnee = mix(0.82, 0.90, clamp(uBoil, 0.0, 1.0));
    float kbLo = kbL > cKnee ? cKnee + (kbL - cKnee) * 0.28 : kbL;
    float kbQ = floor(sqrt(min(kbLo, 4.0)) * kbS + kbBy * uShade.z * 0.44 + 0.5) / kbS;
    vec3 kbH = mix(uCool, vec3(1.0), smoothstep(0.24, 0.72, kbQ));
    kbH = mix(kbH, uWarm, smoothstep(0.84, 1.24, kbQ));
    outgoingLight = kbC * (kbQ * kbQ) * kbH;
  }
}
float kbCupFres = pow(1.0 - clamp(abs(normalize(normal).z), 0.0, 1.0), 1.85);
${!isGlass ? 'outgoingLight = mix(outgoingLight, uWoundColor * 0.65, clamp(uWound * 0.24, 0.0, 0.24));' : ''}
outgoingLight += uBoilColor * (uBoil * 0.34);
outgoingLight += uRimColor * (kbCupFres * uRim * 0.85);
outgoingLight = mix(outgoingLight, uHitFlashColor * 1.16, clamp(uHitFlash * 0.72, 0.0, 0.88));
#include <opaque_fragment>`
      );
    frag = frag.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a = uChar;');
    sh.fragmentShader = frag;
  };
  return mat;
}

/**
 * Smooth, sharp, depth-writing painted boba tea cup material so pixel-art edge ink stays crisp without translucent bubbles.
 * @param {Record<string, any> | null} [rigUd]
 * @returns {THREE.MeshToonMaterial}
 */
export function createCupPlasticMaterial(rigUd = null) {
  const tex = createBobaCupTexture();
  return applyCupCharacterShader(
    new THREE.MeshToonMaterial({
      color: tex ? 0xffffff : 0xb586e2,
      map: tex,
      emissive: tex ? 0xffffff : 0x5c3488,
      emissiveMap: tex,
      emissiveIntensity: tex ? 0.22 : 0.16,
      transparent: false,
      depthWrite: true,
      side: THREE.FrontSide,
    }),
    rigUd,
    false
  );
}

/**
 * Translucent icy-crystal material for floating & meniscus ice cubes inside the boba tea cup.
 * @param {Record<string, any> | null} [rigUd]
 * @returns {THREE.MeshToonMaterial}
 */
export function createIceCubeMaterial(rigUd = null) {
  const iceMat = new THREE.MeshToonMaterial({
    color: 0xe6f9ff,
    emissive: 0x8cc8ff,
    emissiveIntensity: 0.34,
    transparent: true,
    opacity: 0.84,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ConstantAlphaFactor,
    blendDst: THREE.OneMinusConstantAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.ZeroFactor,
    depthWrite: true,
    side: THREE.FrontSide,
  });
  /** @type {any} */ (iceMat).blendAlpha = 0.84;
  return applyCupCharacterShader(iceMat, rigUd, true);
}

/**
 * Build a crisp flat-cut hollow candy-striped boba straw (`openEnded = false` cylinder + rim torus + dark bore).
 * Avoids `pushLoftedOrganism` hemisphere endcaps so the tip is cleanly flat-cut and hollow.
 * @param {THREE.Group} parent
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 * @param {number} len
 * @param {number} radius
 * @param {THREE.Material} strawMat
 */
function addFlatCutStripedStraw(parent, buildChar, PAL, len, radius, strawMat) {
  const cylGeo = new THREE.CylinderGeometry(radius, radius, len, 24, 1, false);
  const cylMesh = new THREE.Mesh(cylGeo, strawMat);
  cylMesh.position.set(0, len * 0.5, 0);
  cylMesh.castShadow = true;
  cylMesh.receiveShadow = false;
  parent.add(cylMesh);

  // Clean icy-white rim + recessed pitch-black hollow bore flush at top (`y = len`)
  const rb = new Builder(PAL);
  rb.torus('foam', radius * 0.96, radius * 0.11, 0, len - 0.02, 0, Math.PI * 0.5, 0, 0, 24);
  rb.cyl('strawBore', radius * 0.72, radius * 0.72, 0.2, 20, 0, len - 0.06, 0);
  const rimGrp = buildChar(rb, false);
  parent.add(rimGrp);
}

/**
 * Build closed translucent-look ice cube meshes with crisp edge specular highlights.
 * @param {THREE.Group} parent
 * @param {THREE.Material} iceMat
 * @param {Array<[number, number, number, number, number, number, number]>} cubes
 */
function addTranslucentIceCubes(parent, iceMat, cubes) {
  const b = new Builder();
  for (const [cx, cy, cz, sz, rx, ry, rz] of cubes) {
    b.rbox(0xe6f9ff, sz, sz * 0.9, sz, cx, cy, cz, sz * 0.16, rx, ry, rz);
  }
  const grp = b.build(iceMat, { shadow: false, receiveShadow: false });
  if (grp.userData.solid) {
    grp.userData.solid.renderOrder = 1;
  }
  parent.add(grp);
}

/**
 * Push billowy snow-white cheese-foam rim collar with short crisp rounded drip lobes (matches title-screen silhouette).
 * @param {Builder} b
 * @param {Record<string, number>} PAL
 */
function pushOverflowingCheeseFoam(b, PAL) {
  // Billowy snow-white cheese-foam crown lapping generously over the cup lip (`y = 6.30..6.88`, `z = -0.18`)
  pushLoftedOrganism(
    b,
    9,
    26,
    (u, ang, ca, sa) => {
      const lobe = 1 + 0.085 * Math.cos(ang * 8) + 0.04 * Math.sin(ang * 5);
      const tubeAng = u * Math.PI;
      const archR = 3.04 * lobe + Math.sin(tubeAng) * 0.62;
      const y = 6.3 + Math.sin(tubeAng) * 0.58 + 0.05 * Math.sin(ang * 7);
      const col = u < 0.22 ? lerpHex(PAL.cream, PAL.foam, 0.58 + u * 1.8) : PAL.foam;
      return {
        x: ca * archR,
        y,
        z: -0.18 + sa * archR,
        color: col,
        flex: 1.3,
      };
    },
    { tile: 2, matClass: 6 }
  );

  // Short crisp billowy drip lobes blending smoothly out of the white foam overhang (`0.64..1.14` drops)
  const dripSpecs = [
    [0.06, 1.08, 0.44],
    [0.62, 0.78, 0.38],
    [1.24, 1.12, 0.44],
    [1.88, 0.72, 0.36],
    [2.52, 0.98, 0.42],
    [-0.54, 0.86, 0.4],
    [-1.16, 1.14, 0.44],
    [-1.82, 0.74, 0.36],
    [-2.48, 1.02, 0.42],
  ];
  for (const [ang, dropLen, w0] of dripSpecs) {
    const sx = Math.sin(ang);
    const cz = Math.cos(ang);
    const rTop = 3.2;
    const rBot = 3.2 - dropLen * 0.14;
    pushSweptTube(
      b,
      [
        [sx * (rTop - 0.12), 6.5, -0.18 + cz * (rTop - 0.12)],
        [sx * (rTop + 0.12), 6.36 - dropLen * 0.42, -0.18 + cz * (rTop + 0.12)],
        [sx * (rBot + 0.12), 6.36 - dropLen, -0.18 + cz * (rBot + 0.12)],
      ],
      (u) => w0 * (u < 0.72 ? 0.94 - u * 0.28 : 0.74 + Math.sin(((u - 0.72) / 0.28) * Math.PI) * 0.4),
      {
        tubularSegs: 8,
        radialSegs: 10,
        sx: 1.14,
        sy: 0.76,
        color: PAL.foam,
        tile: 2,
        matClass: 6,
      }
    );
  }
}

/**
 * Push ONLY the clean closed, outward-winding tapered plastic cup shell (`openEnded = false`).
 * Top/bottom caps use dedicated foam/rim materials so the pearl wrap never maps onto flat top caps.
 * @param {THREE.Group} parent
 * @param {THREE.Material | THREE.Material[]} cupMat
 */
function addPaintedBobaCupWall(parent, cupMat) {
  const cupGeo = new THREE.CylinderGeometry(3.24, 2.26, 5.96, 32, 1, false);
  const cupMesh = new THREE.Mesh(cupGeo, cupMat);
  cupMesh.position.set(0, 3.42, -0.18);
  cupMesh.castShadow = true;
  cupMesh.receiveShadow = false;
  parent.add(cupMesh);
}

/**
 * Build the Boba Basilisk's 3-stage Dorsal Tilted Boba Tea Cup (`cauldron`), including swirling top foam
 * & ice cubes (`cauldronFoam`), internal animated pearl cluster (`cauldronPearls`), and flat-cut
 * candy-striped straw (`strawOrgan`).
 *
 * @param {THREE.Group} cauldronPivot
 * @param {(b: Builder, shadow?: boolean) => THREE.Group} buildChar
 * @param {Record<string, number>} PAL
 * @param {Record<string, any> | null} [rigUd=null]
 */
export function buildBasiliskBobaCupMeshes(cauldronPivot, buildChar, PAL, rigUd = null) {
  const cupMat = createCupPlasticMaterial(rigUd);
  const cupTopFoamMat = applyCupCharacterShader(
    new THREE.MeshToonMaterial({ color: PAL.foam, emissive: PAL.cream, emissiveIntensity: 0.12, side: THREE.FrontSide }),
    rigUd
  );
  const cupBaseMat = applyCupCharacterShader(
    new THREE.MeshToonMaterial({ color: PAL.cupRim, side: THREE.FrontSide }),
    rigUd
  );
  const brokenTeaCapMat = applyCupCharacterShader(
    new THREE.MeshToonMaterial({ color: PAL.cupTeaDeep, emissive: PAL.cupTea, emissiveIntensity: 0.14, side: THREE.FrontSide }),
    rigUd
  );
  const cupMats = [cupMat, cupTopFoamMat, cupBaseMat];
  const brokenCupMats = [cupMat, brokenTeaCapMat, cupBaseMat];
  const iceMat = createIceCubeMaterial(rigUd);
  const strawTex = createStripedStrawTexture();
  const strawMat = applyCupCharacterShader(
    new THREE.MeshToonMaterial({
      color: strawTex ? 0xffffff : PAL.foam,
      map: strawTex,
      emissive: strawTex ? 0xffffff : PAL.straw,
      emissiveMap: strawTex,
      emissiveIntensity: 0.16,
      side: THREE.FrontSide,
    }),
    rigUd
  );

  const cauldronIntact = new THREE.Group();
  const cauldronFoam = new THREE.Group();
  const strawOrgan = new THREE.Group();
  const cauldronPearls = new THREE.Group();

  {
    const b = new Builder(PAL);

    // 1. Dorsal Scale Saddle fusing the tilted cup cleanly into the Hydra's upper back (`aabbGap = 0`)
    addJointBulb(b, {
      x: 0,
      y: 0.24,
      z: 0.22,
      rx: 2.52,
      ry: 1.24,
      rz: 2.7,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      ruffAmp: 0.07,
      tile: 2,
      matClass: 1,
    });

    // Caramel-gold sawtooth dorsal cradle spines seated strictly ALONG THE FRONT-OUTER JUNCTION (zero piercing cup wall!)
    b.sym((s) => {
      for (let k = 0; k < 4; k++) {
        const sy = 0.45 + k * 1.02;
        const sx = s * (1.72 + k * 0.14);
        const sz = 2.42 - k * 0.12;
        pushCurvedHorn(b, {
          pts: [
            [sx, sy, sz],
            [sx + s * 0.48, sy + 0.42, sz + 0.36],
            [sx + s * 0.86, sy + 0.88, sz + 0.68],
          ],
          r0: 0.28,
          r1: 0.04,
          keel: 0.38,
          baseHex: PAL.goldDark,
          tipHex: PAL.goldFin,
        });
      }
    });

    // 2. Solid Icy Cyan-White Cup Bottom Cap, Base Rim, Stepped Collar & Rolled Top Lip Rim
    b.cyl('cupRim', 2.28, 2.2, 0.22, 28, 0, 0.45, -0.18);
    b.torus('cupRim', 2.28, 0.16, 0, 0.48, -0.18, Math.PI * 0.5, 0, 0, 28);
    b.torus('cupRim', 3.18, 0.1, 0, 6.04, -0.18, Math.PI * 0.5, 0, 0, 28);
    b.torus('cupRim', 3.28, 0.2, 0, 6.56, -0.18, Math.PI * 0.5, 0, 0, 28);

    // 3. Billowy Snow-White Cheese-Foam Crown + Short Crisp Lip Drips
    pushOverflowingCheeseFoam(b, PAL);

    const solidGroup = buildChar(b, true);
    if (solidGroup.userData.solid) solidGroup.userData.solid.renderOrder = 0;
    cauldronIntact.add(solidGroup);

    // 4. Crisp Painted Tapered Boba Tea Cup Wall (`depthWrite: true` smooth cylinder outline + white foam top cap)
    addPaintedBobaCupWall(cauldronIntact, cupMats);

    // 5. Internal Animated Pearl Core (`cauldronPearls`, stays inside painted wall with valid restY for organ-anim)
    cauldronPearls.position.set(0, 2.5, -0.18);
    cauldronPearls.userData.restY = 2.5;
    const pb = new Builder(PAL);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      pushGlossyBobaPearl(pb, Math.cos(a) * 1.1, ((i % 2) - 0.5) * 0.38, Math.sin(a) * 1.1, 0.36);
    }
    cauldronPearls.add(buildChar(pb, false));
    cauldronIntact.add(cauldronPearls);

    // 6. Swirling Top Snow-White Foam Pool & 3 Large Glistening Ice Cubes (`cauldronFoam`)
    cauldronFoam.position.set(0, 6.02, -0.18);
    const fb = new Builder(PAL);
    pushLoftedOrganism(
      fb,
      10,
      20,
      (u, ang, ca, sa) => {
        const swirl = ang + u * 1.4;
        const wave = 0.08 * Math.cos(swirl * 5) * (1 - u);
        const y = Math.sin(u * Math.PI * 0.5) * 0.56 + wave;
        const r = (1 - u * 0.88) * (2.82 + 0.1 * Math.cos(swirl * 4));
        return {
          x: ca * r,
          y,
          z: sa * r,
          color: lerpHex(PAL.cream, PAL.foam, clamp(u * 0.45 + 0.55, 0, 1)),
          flex: 2.3 + u * 0.35,
        };
      },
      { tile: 2, matClass: 6 }
    );
    const foamGroup = buildChar(fb, false);
    if (foamGroup.userData.solid) foamGroup.userData.solid.renderOrder = 1;
    cauldronFoam.add(foamGroup);
    addTranslucentIceCubes(cauldronFoam, iceMat, [
      [-1.16, 0.56, 0.94, 1.32, 0.34, 0.54, 0.24],
      [1.14, 0.52, -1.02, 1.24, -0.32, 0.46, -0.28],
      [-0.38, 0.48, -1.24, 1.14, 0.26, -0.44, 0.34],
    ]);
    cauldronIntact.add(cauldronFoam);

    // 7. Giant Flat-Cut Hollow Candy-Striped Boba Straw (`strawOrgan`)
    strawOrgan.position.set(0.38, 5.75, -0.32);
    strawOrgan.userData.restY = 5.75;
    strawOrgan.rotation.set(-0.2, 0, 0.32);
    addFlatCutStripedStraw(strawOrgan, buildChar, PAL, 6.4, 0.62, strawMat);
    cauldronIntact.add(strawOrgan);
  }
  cauldronPivot.add(cauldronIntact);

  // DAMAGED OVERLAY (renders on top of `cauldronIntact` when HP <= 55%): crack seams, overflowing tea & foam spills!
  const cauldronDamaged = new THREE.Group();
  {
    const db = new Builder(PAL);
    for (const ang of [0.55, -0.78, 2.25, -2.1]) {
      const sx = Math.sin(ang);
      const cz = Math.cos(ang);
      pushVascularVein(db, {
        pts: [
          [sx * 2.52, 1.15, -0.18 + cz * 2.52],
          [sx * 2.94, 3.2, -0.18 + cz * 2.94],
          [sx * 3.28, 5.45, -0.18 + cz * 3.28],
        ],
        r0: 0.18,
        r1: 0.1,
        baseHex: PAL.cupTea,
        pulseHex: PAL.boilCore,
        glow: 1.55,
      });
      pushSweptTube(
        db,
        [
          [sx * 3.3, 5.75, -0.18 + cz * 3.3],
          [sx * 3.06, 3.75, -0.18 + cz * 3.06],
          [sx * 2.58, 1.45, -0.18 + cz * 2.58],
        ],
        (u) => 0.24 * (1 - u * 0.45),
        { tubularSegs: 8, radialSegs: 8, color: PAL.cupTea, tile: 14, matClass: 6 }
      );
    }
    cauldronDamaged.add(buildChar(db, false));
  }
  cauldronDamaged.visible = false;
  cauldronPivot.add(cauldronDamaged);

  // BROKEN STANDALONE REPLACEMENT (renders when `cauldron` breaks at 0 HP): shattered lower cup + spilled pearls + snapped straw stub!
  const cauldronBroken = new THREE.Group();
  {
    const bb = new Builder(PAL);
    addJointBulb(bb, {
      x: 0,
      y: 0.24,
      z: 0.16,
      rx: 2.66,
      ry: 1.32,
      rz: 2.74,
      topHex: PAL.taroMid,
      botHex: PAL.taroDeep,
      ruffAmp: 0.08,
      tile: 2,
    });
    bb.cyl('cupRim', 2.34, 2.26, 0.22, 22, 0, 0.46, -0.18);
    bb.torus('cupRim', 2.34, 0.16, 0, 0.5, -0.18, Math.PI * 0.5, 0, 0, 22);

    bb.cyl('cupTeaDeep', 2.18, 1.92, 1.38, 16, 0, 1.22, -0.18);
    bb.flex(4.8);
    bb.gball('boilCore', 1.85, 1.24, 1, 0, 1.68, -0.18, 1.15, 0.52, 1.15);
    bb.flex(0);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      const hJagged = 1.45 + (i % 3) * 0.55;
      pushCurvedHorn(bb, {
        pts: [
          [sx * 2.28, 0.56, -0.18 + cz * 2.28],
          [sx * 2.46, 0.56 + hJagged * 0.55, -0.18 + cz * 2.46],
          [sx * 2.62, 0.56 + hJagged, -0.18 + cz * 2.62],
        ],
        r0: 0.44,
        r1: 0.08,
        sx: 1.35,
        sy: 0.35,
        baseHex: PAL.cupRim,
        tipHex: PAL.iceCube,
      });
      pushGlossyBobaPearl(bb, Math.sin(a + 0.38) * 1.48, 1.88, -0.18 + Math.cos(a + 0.38) * 1.48, 0.4);
    }

    cauldronBroken.add(buildChar(bb, false));

    const stubGroup = new THREE.Group();
    stubGroup.position.set(0.45, 1.65, -0.25);
    stubGroup.rotation.set(-0.55, 0.2, 0.68);
    addFlatCutStripedStraw(stubGroup, buildChar, PAL, 2.35, 0.5, strawMat);
    cauldronBroken.add(stubGroup);

    const brokenCupGeo = new THREE.CylinderGeometry(2.6, 2.34, 1.5, 24, 1, false);
    const g0 = brokenCupGeo.groups[0];
    const bIdx = brokenCupGeo.index;
    const bUv = brokenCupGeo.attributes.uv;
    if (g0 && bIdx && bUv) {
      const seen = new Uint8Array(bUv.count);
      for (let i = g0.start; i < g0.start + g0.count; i++) {
        const vi = bIdx.getX(i);
        if (seen[vi]) continue;
        seen[vi] = 1;
        bUv.setY(vi, bUv.getY(vi) * 0.42);
      }
      bUv.needsUpdate = true;
    }
    const brokenCup = new THREE.Mesh(brokenCupGeo, brokenCupMats);
    brokenCup.position.set(0, 1.24, -0.18);
    cauldronBroken.add(brokenCup);
  }
  cauldronBroken.visible = false;
  cauldronPivot.add(cauldronBroken);

  return {
    cauldron: { intact: cauldronIntact, damaged: cauldronDamaged, broken: cauldronBroken },
    cauldronFoam,
    strawOrgan,
    cauldronPearls,
  };
}

// @ts-check
/**
 * Shared 60-144 FPS WebGL Z-Ordered Lagrangian Optical-Flow Sprite Morph Engine (`src/ui/title-flow-gl.js`).
 * Drives true sub-frame motion-compensated interpolation between curated Nano Banana pixel-art keyframes:
 *  - Uses a `96x96` hardware vertex mesh displaced by pre-baked coarse-to-fine pyramidal optical-flow maps (`flow-*.png`).
 *  - Assigns closer Z-depth to faster-moving limbs so swinging claws/scythes pass cleanly IN FRONT of stationary torsos.
 *  - Composites bidirectional forward/backward warps in premultiplied space with crisp pixel-art alpha reconstruction
 *    (`alpha >= 0.48 -> 1.0`), eliminating stop-motion choppiness, inter-frame AI texture boil, and ghost halos.
 */

const CELL = 480;
const GRID_N = 96;

/**
 * @typedef {{
 *   sheetTex: WebGLTexture,
 *   flowTex: WebGLTexture,
 *   framesCount: number,
 *   tilesTotal: number
 * }} FlowGpuHandle
 */

class SharedFlowMorphGL {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CELL;
    this.canvas.height = CELL;
    this.available = false;

    const gl = /** @type {WebGLRenderingContext | null} */ (
      this.canvas.getContext('webgl', {
        alpha: true,
        depth: true,
        antialias: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      })
    );
    if (!gl) {
      this.gl = null;
      return;
    }
    this.gl = gl;

    try {
      this._initPipeline(gl);
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  /** @param {WebGLRenderingContext} gl */
  _initPipeline(gl) {
    /**
     * @param {number} type
     * @param {string} src
     */
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      if (!sh) throw new Error('shader alloc failed');
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh) || 'shader compile failed');
      }
      return sh;
    };

    /**
     * @param {string} vs
     * @param {string} fs
     */
    const link = (vs, fs) => {
      const pr = gl.createProgram();
      if (!pr) throw new Error('program alloc failed');
      gl.attachShader(pr, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(pr) || 'program link failed');
      }
      return pr;
    };

    this.warpProg = link(
      `attribute vec2 aGrid;
       uniform sampler2D uFlow;
       uniform float uTileX;
       uniform float uTilesTotal;
       uniform float uPhase;
       uniform float uCell;
       varying vec2 vUv;
       varying float vInteg;
       void main() {
         vUv = aGrid;
         float tx = (uTileX + clamp(aGrid.x, 0.004, 0.996)) / uTilesTotal;
         float ty = clamp(aGrid.y, 0.004, 0.996);
         vec4 fl = texture2D(uFlow, vec2(tx, ty));
         float vx = ((fl.r * 255.0 - 1.0) / 254.0 * 128.0) - 64.0;
         float vy = ((fl.g * 255.0 - 1.0) / 254.0 * 128.0) - 64.0;
         vInteg = uPhase > 0.08 ? fl.b : 1.0;
         vec2 moved = aGrid + vec2(vx, vy) * (uPhase / uCell);
         float speed = min(1.0, length(vec2(vx, vy)) / 80.0);
         gl_Position = vec4(moved.x * 2.0 - 1.0, 1.0 - moved.y * 2.0, -speed * 0.8, 1.0);
       }`,
       `precision mediump float;
       uniform sampler2D uSheet;
       uniform float uFrameIdx;
       uniform float uFramesTotal;
       varying vec2 vUv;
       varying float vInteg;
       void main() {
         float sx = (uFrameIdx + clamp(vUv.x, 0.001, 0.999)) / uFramesTotal;
         vec4 c = texture2D(uSheet, vec2(sx, clamp(vUv.y, 0.001, 0.999)));
         if (c.a < 0.06) discard;
         gl_FragColor = vec4(c.rgb * c.a, c.a);
       }`
    );

    this.compProg = link(
      `attribute vec2 aQuad;
       varying vec2 vUv;
       void main() {
         vUv = aQuad * 0.5 + 0.5;
         gl_Position = vec4(aQuad, 0.0, 1.0);
       }`,
      `precision mediump float;
       uniform sampler2D uTexA;
       uniform sampler2D uTexB;
       uniform float uBlend;
       varying vec2 vUv;
       void main() {
         vec4 a = texture2D(uTexA, vUv);
         vec4 b = texture2D(uTexB, vUv);
         if (a.a < 0.1 && b.a > 0.5 && uBlend > 0.35) {
           gl_FragColor = vec4(clamp(b.rgb / b.a, 0.0, 1.0), 1.0);
           return;
         }
         if (b.a < 0.1 && a.a > 0.5 && uBlend < 0.65) {
           gl_FragColor = vec4(clamp(a.rgb / a.a, 0.0, 1.0), 1.0);
           return;
         }
         float s = uBlend * uBlend * (3.0 - 2.0 * uBlend);
         vec4 m = mix(a, b, s);
         if (m.a < 0.51) discard;
         vec3 rgb = clamp(m.rgb / max(m.a, 0.05), 0.0, 1.0);
         gl_FragColor = vec4(rgb, 1.0);
       }`
    );

    const gridVerts = new Float32Array((GRID_N + 1) * (GRID_N + 1) * 2);
    let gv = 0;
    for (let y = 0; y <= GRID_N; y++) {
      for (let x = 0; x <= GRID_N; x++) {
        gridVerts[gv++] = x / GRID_N;
        gridVerts[gv++] = y / GRID_N;
      }
    }
    const gridIdx = new Uint16Array(GRID_N * GRID_N * 6);
    let gi = 0;
    for (let y = 0; y < GRID_N; y++) {
      for (let x = 0; x < GRID_N; x++) {
        const i0 = y * (GRID_N + 1) + x;
        const i1 = i0 + 1;
        const i2 = i0 + (GRID_N + 1);
        const i3 = i2 + 1;
        gridIdx[gi++] = i0;
        gridIdx[gi++] = i2;
        gridIdx[gi++] = i1;
        gridIdx[gi++] = i1;
        gridIdx[gi++] = i2;
        gridIdx[gi++] = i3;
      }
    }
    this.indexCount = gridIdx.length;

    this.gridVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gridVbo);
    gl.bufferData(gl.ARRAY_BUFFER, gridVerts, gl.STATIC_DRAW);

    this.gridIbo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.gridIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gridIdx, gl.STATIC_DRAW);

    this.quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    this.fboA = this._createFbo(gl);
    this.fboB = this._createFbo(gl);

    this.uWarp = {
      aGrid: gl.getAttribLocation(this.warpProg, 'aGrid'),
      uFlow: gl.getUniformLocation(this.warpProg, 'uFlow'),
      uSheet: gl.getUniformLocation(this.warpProg, 'uSheet'),
      uTileX: gl.getUniformLocation(this.warpProg, 'uTileX'),
      uTilesTotal: gl.getUniformLocation(this.warpProg, 'uTilesTotal'),
      uPhase: gl.getUniformLocation(this.warpProg, 'uPhase'),
      uCell: gl.getUniformLocation(this.warpProg, 'uCell'),
      uFrameIdx: gl.getUniformLocation(this.warpProg, 'uFrameIdx'),
      uFramesTotal: gl.getUniformLocation(this.warpProg, 'uFramesTotal'),
    };
    this.uComp = {
      aQuad: gl.getAttribLocation(this.compProg, 'aQuad'),
      uTexA: gl.getUniformLocation(this.compProg, 'uTexA'),
      uTexB: gl.getUniformLocation(this.compProg, 'uTexB'),
      uBlend: gl.getUniformLocation(this.compProg, 'uBlend'),
    };
  }

  /** @param {WebGLRenderingContext} gl */
  _createFbo(gl) {
    const tex = gl.createTexture();
    if (!tex) throw new Error('fbo tex failed');
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CELL, CELL, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

    const fb = gl.createFramebuffer();
    const rb = gl.createRenderbuffer();
    if (!fb || !rb) throw new Error('fbo alloc failed');
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, CELL, CELL);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex };
  }

  /**
   * Upload atmospherically-lit sprite strip + baked optical-flow strip to GPU textures.
   * @param {HTMLCanvasElement} litSheetCanvas
   * @param {HTMLImageElement} flowImg
   * @param {number} framesCount
   * @param {number} pairsCount
   * @returns {FlowGpuHandle | null}
   */
  uploadPuppet(litSheetCanvas, flowImg, framesCount, pairsCount) {
    const gl = this.gl;
    if (!this.available || !gl) return null;

    const mkTex = (/** @type {TexImageSource} */ src) => {
      const t = gl.createTexture();
      if (!t) return null;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      return t;
    };

    const sheetTex = mkTex(litSheetCanvas);
    const flowTex = mkTex(flowImg);
    if (!sheetTex || !flowTex) return null;
    return {
      sheetTex,
      flowTex,
      framesCount,
      tilesTotal: pairsCount * 2,
    };
  }

  /**
   * Render motion-compensated intermediate frame at `u` (`0..1`) from `frameA -> frameB` into `this.canvas`.
   * @param {FlowGpuHandle} h
   * @param {number} frameA
   * @param {number} tileFwd
   * @param {number} frameB
   * @param {number} tileBwd
   * @param {number} u
   * @returns {HTMLCanvasElement | null}
   */
  renderMorph(h, frameA, tileFwd, frameB, tileBwd, u) {
    const gl = this.gl;
    if (!this.available || !gl || !this.warpProg || !this.compProg || !this.uWarp || !this.uComp || !this.fboA || !this.fboB) {
      return null;
    }

    gl.viewport(0, 0, CELL, CELL);
    gl.useProgram(this.warpProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gridVbo || null);
    gl.enableVertexAttribArray(this.uWarp.aGrid);
    gl.vertexAttribPointer(this.uWarp.aGrid, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.gridIbo || null);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, h.flowTex);
    gl.uniform1i(this.uWarp.uFlow, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, h.sheetTex);
    gl.uniform1i(this.uWarp.uSheet, 1);

    gl.uniform1f(this.uWarp.uTilesTotal, h.tilesTotal);
    gl.uniform1f(this.uWarp.uFramesTotal, h.framesCount);
    gl.uniform1f(this.uWarp.uCell, CELL);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboA.fb);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(this.uWarp.uTileX, tileFwd);
    gl.uniform1f(this.uWarp.uPhase, u);
    gl.uniform1f(this.uWarp.uFrameIdx, frameA);
    gl.drawElements(gl.TRIANGLES, this.indexCount || 0, gl.UNSIGNED_SHORT, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboB.fb);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(this.uWarp.uTileX, tileBwd);
    gl.uniform1f(this.uWarp.uPhase, 1 - u);
    gl.uniform1f(this.uWarp.uFrameIdx, frameB);
    gl.drawElements(gl.TRIANGLES, this.indexCount || 0, gl.UNSIGNED_SHORT, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.compProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadVbo || null);
    gl.enableVertexAttribArray(this.uComp.aQuad);
    gl.vertexAttribPointer(this.uComp.aQuad, 2, gl.FLOAT, false, 0, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fboA.tex);
    gl.uniform1i(this.uComp.uTexA, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.fboB.tex);
    gl.uniform1i(this.uComp.uTexB, 1);
    gl.uniform1f(this.uComp.uBlend, u);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    return this.canvas;
  }

  dispose() {
    const gl = this.gl;
    if (gl) {
      if (this.warpProg) gl.deleteProgram(this.warpProg);
      if (this.compProg) gl.deleteProgram(this.compProg);
      if (this.gridVbo) gl.deleteBuffer(this.gridVbo);
      if (this.gridIbo) gl.deleteBuffer(this.gridIbo);
      if (this.quadVbo) gl.deleteBuffer(this.quadVbo);
      for (const fbo of [this.fboA, this.fboB]) {
        if (!fbo) continue;
        gl.deleteFramebuffer(fbo.fb);
        gl.deleteTexture(fbo.tex);
      }
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    this.available = false;
    this.gl = null;
  }
}

/** @type {SharedFlowMorphGL | null} */
let _sharedFlowGL = null;

/** @returns {SharedFlowMorphGL} */
export function getSharedFlowMorphGL() {
  if (!_sharedFlowGL) _sharedFlowGL = new SharedFlowMorphGL();
  return _sharedFlowGL;
}

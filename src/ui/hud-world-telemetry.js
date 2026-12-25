// @ts-check
/**
 * World-Space Objective Beacons, Structural Popups, Demolition Chain & Story Barks (`src/ui/hud-world-telemetry.js`).
 */

import { placeLabel } from './hud-label-settle.js';
import { showKeys } from './key-labels.js';

/** @type {Array<{ left: number, top: number, right: number, bottom: number }>} */
const _hudSafeRects = [];

/** The HUD panels that world labels must not cover */
const SAFE_SELECTORS = [
  '.hud-left-top',
  '#top-bar-actions',
  '#arena-bar',
  '#campaign-obj-hud',
  '#standoff-banner',
  '.demo-chain-pill',
  '#comic-cutin',
  '.hud-bottom-left',
  '.clash-dock',
  '.timing-prompt',
  '.controls-card',
  '.manual-pill-btn',
  '.practice-panel',
];

/**
 * Panels grow and shrink as cards and event messages come and go. They are read here, just after the browser has laid the
 * page out: in the middle of a step the same question would make it lay everything out again.
 */
const _panelWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => readPanels());

/** @type {Map<string, HTMLElement>} */
const _safeElCache = new Map();
let _lastSafeRectMs = -1e9;
let _lastSafeW = 0;
let _lastSafeH = 0;
let _lastSafeScale = 1;
let _lastSafeVisMask = -1;

/** @param {HTMLElement | undefined} el @param {string} sel */
const isShown = (el, sel) =>
  Boolean(el && !el.classList.contains('hidden') && el.style.display !== 'none' && (sel !== '#comic-cutin' || el.classList.contains('visible')));

function readPanels() {
  const [W, H, scale] = [_lastSafeW, _lastSafeH, _lastSafeScale];
  _hudSafeRects.length = 0;
  for (const sel of SAFE_SELECTORS) {
    const el = _safeElCache.get(sel);
    if (!el || !isShown(el, sel) || typeof el.getBoundingClientRect !== 'function') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= H * scale || r.right <= 0 || r.left >= W * scale) continue;
    _hudSafeRects.push({
      left: r.left / scale - 12,
      top: r.top / scale - 10,
      right: r.right / scale + 12,
      bottom: r.bottom / scale + 10,
    });
  }
}

/**
 * Notice a new window size or a panel that came or went, and have the panels read again; otherwise every 1.2 s, for those
 * that moved without changing size. The answer comes with the next picture.
 * Safe no-op in Node/headless environments without `document`.
 * @param {number} W
 * @param {number} H
 * @param {number} [scale=1] zoom of the label layer; W, H and the stored rectangles are in its units
 */
export function refreshHudSafeRects(W, H, scale = 1) {
  if (typeof document === 'undefined') {
    _hudSafeRects.length = 0;
    _safeElCache.clear();
    _lastSafeRectMs = -1e9;
    _lastSafeVisMask = -1;
    return;
  }
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let visMask = 0;
  for (let i = 0; i < SAFE_SELECTORS.length; i++) {
    const sel = SAFE_SELECTORS[i];
    let el = _safeElCache.get(sel);
    if (!el || !el.isConnected) {
      el = /** @type {HTMLElement | null} */ (sel.startsWith('#') ? document.getElementById(sel.slice(1)) : document.querySelector(sel)) || undefined;
      if (el) {
        _safeElCache.set(sel, el);
        _panelWatch?.observe(el);
      }
    }
    if (isShown(el, sel)) visMask |= 1 << i;
  }
  if (now - _lastSafeRectMs < 1200 && W === _lastSafeW && H === _lastSafeH && scale === _lastSafeScale && visMask === _lastSafeVisMask) return;
  _lastSafeRectMs = now;
  _lastSafeW = W;
  _lastSafeH = H;
  _lastSafeScale = scale;
  _lastSafeVisMask = visMask;
  if (!_panelWatch) return readPanels();
  // Watching something anew is answered once, after the next layout
  _panelWatch.unobserve(document.body);
  _panelWatch.observe(document.body);
}

/** The panels as last measured, with a margin around each. */
export const hudSafeRects = () => _hudSafeRects;

/**
 * Keep a label's target point inside the window, below the top bar and above the bottom row.
 * @param {number} sx
 * @param {number} sy
 * @param {number} W
 * @param {number} H
 * @param {number} [marginX=76]
 * @param {number} [topPad=112]
 * @param {number} [botPad=86]
 * @param {number} [halfW=0]
 * @param {number} [boxH=0]
 * @param {number} [anchorY=1]
 * @returns {{ x: number, y: number }}
 */
export function clampWorldSafe(sx, sy, W, H, marginX = 76, topPad = 112, botPad = 86, halfW = 0, boxH = 0, anchorY = 1) {
  const minX = marginX + halfW;
  const maxX = Math.max(minX, W - marginX - halfW);
  const minY = topPad + boxH * anchorY;
  const maxY = Math.max(minY, H - botPad - boxH * (1 - anchorY));
  return { x: Math.max(minX, Math.min(maxX, Math.round(sx))), y: Math.max(minY, Math.min(maxY, Math.round(sy))) };
}

/**
 * Merge identical structural breach popups fired within 0.40s in nearby world space into `2x ...`.
 * @param {Array<{ active: boolean, wx: number, wy: number, wz: number, age: number, dur: number, el: HTMLElement }>} popups
 * @param {string} text
 * @param {number} wx
 * @param {number} wz
 * @returns {boolean}
 */
export function dedupeStructPopup(popups, text, wx, wz) {
  for (let i = 0; i < popups.length; i++) {
    const p = popups[i];
    const pa = /** @type {any} */ (p);
    if (p.active && p.age < 0.85 && pa._baseTxt === text && Math.hypot(p.wx - wx, p.wz - wz) < 78) {
      pa._dupeCnt = (pa._dupeCnt || 1) + 1;
      p.age = 0;
      p.wx = wx;
      p.wz = wz;
      p.el.textContent = `${pa._dupeCnt}x ${text}`;
      return true;
    }
  }
  return false;
}

/**
 * Step & project floating combat damage popups, demolition chain decay, and structural popups.
 * @param {any} hud
 * @param {any} pixel
 * @param {number} dt
 */
export function layoutDamageAndStructPopups(hud, pixel, dt) {
  const W = pixel.W || 1280;
  const H = pixel.H || 720;
  for (let i = 0; i < hud.pool.length; i++) {
    const p = hud.pool[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.dur) {
      p.active = false;
      p.el.style.display = 'none';
      continue;
    }
    const vis = pixel.worldToScreen(p.wx, p.wy + p.age * 4.5, p.wz, hud._pt);
    if (!vis) {
      p.el.style.display = 'none';
      continue;
    }
    p.el.style.display = 'block';
    const prog = p.age / p.dur;
    p.el.style.opacity = prog > 0.65 ? ((1 - prog) / 0.35).toFixed(2) : '1';
    const at = clampWorldSafe(hud._pt.x + p.jx, hud._pt.y - p.age * 24, W, H, 76, 98, 78, 28, 24, 0);
    placeLabel(p.el, at.x, at.y, 'translate(-50%, 0%)');
  }
  if (hud._demoChainT > 0) {
    hud._demoChainT = Math.max(0, hud._demoChainT - dt);
    if (hud.demoChainFill) hud.demoChainFill.style.transform = `scaleX(${(hud._demoChainT / 3.2).toFixed(3)})`;
    if (hud._demoChainT <= 0) {
      hud._demoChain = 0;
      if (hud.demoChainPill) hud.demoChainPill.style.display = 'none';
    }
  }
  for (let i = 0; i < hud.structPopups.length; i++) {
    const s = hud.structPopups[i];
    if (!s.active) continue;
    s.age += dt;
    if (s.age >= s.dur) {
      s.active = false;
      s.el.style.display = 'none';
      continue;
    }
    if (!pixel.worldToScreen(s.wx, s.wy + s.age * 5.2, s.wz, hud._pt)) {
      s.el.style.display = 'none';
      continue;
    }
    const at = clampWorldSafe(hud._pt.x, hud._pt.y - s.age * 22, W, H, 88, 108, 86, 84, 30, 1);
    const pr = s.age / s.dur;
    const isMaj = s.el.classList.contains('struct-major');
    const popScale = 1 + (1 - Math.min(1, s.age / 0.14)) * (isMaj ? 0.38 : 0.12);
    s.el.style.display = 'block';
    s.el.style.opacity = pr > 0.65 ? ((1 - pr) / 0.35).toFixed(2) : '1';
    placeLabel(s.el, at.x, at.y, `scale(${popScale.toFixed(2)}) translate(-50%, -100%)`);
  }
}

/**
 * Create optional telemetry overlay DOM elements inside `host`.
 * @param {HTMLElement | null | undefined} host
 */
export function createWorldTelemetryNodes(host) {
  /** @type {Array<{ root: HTMLElement, lbl: HTMLElement, fill: HTMLElement }>} */
  const minionTags = [];
  /** @type {HTMLElement[]} */
  const setpieceTags = [];
  /** @type {Array<{ root: HTMLElement, txt: HTMLElement, bar: HTMLElement, fill: HTMLElement, prevHp?: number, flashT?: number }>} */
  const objBeacons = [];
  /** @type {Array<{ active: boolean, wx: number, wy: number, wz: number, age: number, dur: number, el: HTMLElement }>} */
  const structPopups = [];
  /** @type {Array<{ active: boolean, actor: any, wx: number, wy: number, wz: number, age: number, dur: number, el: HTMLElement }>} */
  const barks = [];
  /** @type {HTMLElement | null} */
  let demoChainPill = null;
  /** @type {HTMLElement | null} */
  let heldPropTag = null;

  if (host && typeof document !== 'undefined') {
    for (let i = 0; i < 4; i++) {
      const root = document.createElement('div');
      root.className = 'over-tag minion-over-tag';
      root.style.cssText = 'display:none;position:absolute;top:0;left:0;width:max-content;opacity:0.88;transform:translate(-50%,-100%);pointer-events:none;';
      const lbl = document.createElement('div');
      lbl.className = 'over-tag-lbl';
      const bar = document.createElement('div');
      bar.className = 'over-tag-bar';
      bar.style.width = '100%';
      bar.style.minWidth = '54px';
      const fill = document.createElement('div');
      fill.className = 'over-tag-fill';
      bar.appendChild(fill);
      root.append(lbl, bar);
      host.appendChild(root);
      minionTags.push({ root, lbl, fill });
    }
    for (let i = 0; i < 2; i++) {
      const tag = document.createElement('div');
      tag.className = 'setpiece-tag';
      tag.style.display = 'none';
      host.appendChild(tag);
      setpieceTags.push(tag);
    }
    for (let i = 0; i < 4; i++) {
      const b = document.createElement('div');
      b.className = 'campaign-beacon';
      b.style.display = 'none';
      const txt = document.createElement('span');
      txt.className = 'beacon-txt';
      const bar = document.createElement('div');
      bar.className = 'beacon-bar';
      bar.style.display = 'none';
      const fill = document.createElement('div');
      fill.className = 'beacon-fill';
      bar.appendChild(fill);
      b.append(txt, bar);
      host.appendChild(b);
      objBeacons.push({ root: b, txt, bar, fill, prevHp: -1, flashT: 0 });
    }
    for (let i = 0; i < 4; i++) {
      const sp = document.createElement('div');
      sp.className = 'dmg-float pop-comic struct-float';
      sp.style.display = 'none';
      host.appendChild(sp);
      structPopups.push({ active: false, wx: 0, wy: 8, wz: 0, age: 0, dur: 1.05, el: sp });
    }
    demoChainPill = document.createElement('div');
    demoChainPill.className = 'demo-chain-pill';
    demoChainPill.style.display = 'none';
    const dcTxt = document.createElement('span');
    dcTxt.className = 'demo-chain-txt';
    const dcBar = document.createElement('div');
    dcBar.className = 'demo-chain-bar';
    const dcFill = document.createElement('div');
    dcFill.className = 'demo-chain-fill';
    dcBar.appendChild(dcFill);
    demoChainPill.append(dcTxt, dcBar);
    host.appendChild(demoChainPill);

    for (let i = 0; i < 4; i++) {
      const bk = document.createElement('div');
      bk.className = 'world-bark';
      bk.style.display = 'none';
      host.appendChild(bk);
      barks.push({ active: false, actor: null, wx: 0, wy: 15, wz: 0, age: 0, dur: 2.5, el: bk });
    }
    heldPropTag = document.createElement('div');
    heldPropTag.className = 'setpiece-tag held-prop-tag';
    heldPropTag.style.display = 'none';
    host.appendChild(heldPropTag);
    return { minionTags, setpieceTags, objBeacons, structPopups, barks, demoChainPill, demoChainTxt: dcTxt, demoChainFill: dcFill, heldPropTag };
  }
  return { minionTags, setpieceTags, objBeacons, structPopups, barks, demoChainPill, demoChainTxt: null, demoChainFill: null, heldPropTag };
}

/**
 * Update projected campaign objective beacons and 3D world-space barks.
 * @param {{ objBeacons: Array<{ root: HTMLElement, txt: HTMLElement, bar: HTMLElement, fill: HTMLElement, prevHp?: number, flashT?: number }>, barks: Array<{ active: boolean, actor: any, wx: number, wy: number, wz: number, age: number, dur: number, el: HTMLElement }>, _pt: { x: number, y: number } }} hud
 * @param {any} pixel
 * @param {any} player
 * @param {Array<{ bldId?: string | number, wx: number, wy: number, wz: number, label: string, color: string, hpFrac?: number }> | undefined} campaignBeacons
 * @param {number} dt
 */
export function updateBeaconsAndBarks(hud, pixel, player, campaignBeacons, dt) {
  const W = pixel.W || 1280;
  const H = pixel.H || 720;
  const ha = /** @type {any} */ (hud);
  /** @type {Map<string, number>} */
  const hpMap = ha._beaconHpMap || (ha._beaconHpMap = new Map());
  /** @type {Map<string, number>} */
  const flashMap = ha._beaconFlashMap || (ha._beaconFlashMap = new Map());
  for (let i = 0; i < hud.objBeacons.length; i++) {
    const bkUi = hud.objBeacons[i];
    const el = bkUi.root;
    const b = campaignBeacons ? campaignBeacons[i] : null;
    if (!b || !player.isAlive) {
      el.style.display = 'none';
      continue;
    }
    const key = b.bldId !== undefined ? String(b.bldId) : `${b.label}_${Math.round(b.wx)}_${Math.round(b.wz)}`;
    const onScr = pixel.worldToScreen(b.wx, b.wy, b.wz, hud._pt);
    const off = !onScr || hud._pt.x < 56 || hud._pt.x > W - 56 || hud._pt.y < 104 || hud._pt.y > H - 72;
    const safePt = clampWorldSafe(hud._pt.x, hud._pt.y, W, H, 68, 112, 82, 68, 28, 1);
    const dist = Math.hypot(b.wx - player.x, b.wz - player.z);
    el.style.display = 'flex';
    el.style.opacity = off ? '0.86' : '1';
    placeLabel(el, safePt.x, safePt.y, 'translate(-50%, -100%)');
    const arrow = off
      ? hud._pt.x < 56
        ? '◄ '
        : hud._pt.x > W - 56
          ? '► '
          : hud._pt.y < 104
            ? '▲ '
            : '▼ '
      : '◆ ';
    const pctTag = typeof b.hpFrac === 'number' ? (b.hpFrac <= 0.01 ? ' ✓ Destroyed' : ` ${Math.round(b.hpFrac * 100)}%`) : '';
    const distTag = off || dist > 28 ? ` ${Math.round(dist)}m` : '';
    const txt = `${arrow}${showKeys(b.label)}${pctTag}${distTag}`;
    if (bkUi.txt.textContent !== txt) bkUi.txt.textContent = txt;
    if (typeof b.hpFrac === 'number') {
      const prev = hpMap.get(key);
      if (typeof prev === 'number' && b.hpFrac < prev - 0.01) flashMap.set(key, 0.24);
      hpMap.set(key, b.hpFrac);
      let fl = flashMap.get(key) || 0;
      if (fl > 0) {
        fl = Math.max(0, fl - dt);
        flashMap.set(key, fl);
      }
      el.classList.toggle('hit', fl > 0);
      el.classList.toggle('critical', b.hpFrac <= 0.35);
      bkUi.bar.style.display = 'block';
      bkUi.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, b.hpFrac)).toFixed(3)})`;
    } else {
      el.classList.remove('hit', 'critical');
      bkUi.bar.style.display = 'none';
    }
    if (el.dataset.c !== b.color) {
      el.dataset.c = b.color;
      el.style.color = b.color;
      el.style.borderColor = b.color;
      bkUi.fill.style.background = b.color;
    }
  }

  for (let i = 0; i < hud.barks.length; i++) {
    const bk = hud.barks[i];
    if (!bk.active) continue;
    bk.age += dt;
    if (bk.age >= bk.dur) {
      bk.active = false;
      bk.el.style.display = 'none';
      continue;
    }
    let sameActorAhead = 0;
    for (let j = 0; j < i; j++) {
      if (hud.barks[j].active && hud.barks[j].actor === bk.actor) sameActorAhead++;
    }
    const bx = bk.actor ? bk.actor.x : bk.wx;
    const bz = bk.actor ? bk.actor.z : bk.wz;
    const by = (bk.actor ? (bk.actor.spec?.parentTitanId ? 12.2 : 19.6) + (bk.actor.y || 0) : bk.wy) + Math.min(1.8, bk.age * 0.9);
    pixel.worldToScreen(bx, by, bz, hud._pt);
    const safeBk = clampWorldSafe(hud._pt.x, hud._pt.y - sameActorAhead * 44, W, H, 96, 112, 86, 86, 36, 1);
    bk.el.style.display = 'block';
    const prog = bk.age / bk.dur;
    bk.el.style.opacity = prog > 0.78 ? ((1 - prog) / 0.22).toFixed(2) : '1';
    placeLabel(bk.el, safeBk.x, safeBk.y, 'translate(-50%, -100%)');
  }
}

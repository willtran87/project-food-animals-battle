// @ts-check
/**
 * World-Space Objective Beacons, Structural Popups, Demolition Chain & Story Barks (`src/ui/hud-world-telemetry.js`).
 */

/**
 * Create optional telemetry overlay DOM elements inside `host`.
 * @param {HTMLElement | null | undefined} host
 */
export function createWorldTelemetryNodes(host) {
  /** @type {Array<{ root: HTMLElement, lbl: HTMLElement, fill: HTMLElement }>} */
  const minionTags = [];
  /** @type {HTMLElement[]} */
  const setpieceTags = [];
  /** @type {Array<{ root: HTMLElement, txt: HTMLElement, bar: HTMLElement, fill: HTMLElement }>} */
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
      lbl.style.fontSize = '9px';
      const bar = document.createElement('div');
      bar.className = 'over-tag-bar';
      bar.style.width = '54px';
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
      objBeacons.push({ root: b, txt, bar, fill });
    }
    for (let i = 0; i < 6; i++) {
      const sp = document.createElement('div');
      sp.className = 'dmg-float pop-comic struct-float';
      sp.style.display = 'none';
      host.appendChild(sp);
      structPopups.push({ active: false, wx: 0, wy: 8, wz: 0, age: 0, dur: 1.05, el: sp });
    }
    demoChainPill = document.createElement('div');
    demoChainPill.className = 'demo-chain-pill';
    demoChainPill.style.display = 'none';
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
  }
  return { minionTags, setpieceTags, objBeacons, structPopups, barks, demoChainPill, heldPropTag };
}

/**
 * Update projected campaign objective beacons and 3D world-space barks.
 * @param {{ objBeacons: Array<{ root: HTMLElement, txt: HTMLElement, bar: HTMLElement, fill: HTMLElement }>, barks: Array<{ active: boolean, actor: any, wx: number, wy: number, wz: number, age: number, dur: number, el: HTMLElement }>, _pt: { x: number, y: number } }} hud
 * @param {any} pixel
 * @param {any} player
 * @param {Array<{ wx: number, wy: number, wz: number, label: string, color: string, hpFrac?: number }> | undefined} campaignBeacons
 * @param {number} dt
 */
export function updateBeaconsAndBarks(hud, pixel, player, campaignBeacons, dt) {
  const W = pixel.W || 1280;
  const H = pixel.H || 720;
  for (let i = 0; i < hud.objBeacons.length; i++) {
    const bkUi = hud.objBeacons[i];
    const el = bkUi.root;
    const b = campaignBeacons ? campaignBeacons[i] : null;
    if (!b || !player.isAlive) {
      el.style.display = 'none';
      continue;
    }
    const onScr = pixel.worldToScreen(b.wx, b.wy, b.wz, hud._pt);
    const off = !onScr || hud._pt.x < 56 || hud._pt.x > W - 56 || hud._pt.y < 84 || hud._pt.y > H - 72;
    const sx = off ? Math.max(66, Math.min(W - 66, Math.round(hud._pt.x))) : Math.round(hud._pt.x);
    const sy = off ? Math.max(94, Math.min(H - 82, Math.round(hud._pt.y))) : Math.round(hud._pt.y);
    el.style.display = 'block';
    el.style.opacity = off ? '0.86' : '1';
    el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
    const arrow = off
      ? hud._pt.x < 56
        ? '◄ '
        : hud._pt.x > W - 56
          ? '► '
          : hud._pt.y < 84
            ? '▲ '
            : '▼ '
      : '◆ ';
    const txt = `${arrow}${b.label}`;
    if (bkUi.txt.textContent !== txt) bkUi.txt.textContent = txt;
    if (typeof b.hpFrac === 'number') {
      bkUi.bar.style.display = 'block';
      bkUi.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, b.hpFrac)).toFixed(3)})`;
    } else {
      bkUi.bar.style.display = 'none';
    }
    if (el.style.color !== b.color) {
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
    const csx = Math.max(96, Math.min(W - 96, Math.round(hud._pt.x)));
    const csy = Math.max(88, Math.min(H - 86, Math.round(hud._pt.y - sameActorAhead * 44)));
    bk.el.style.display = 'block';
    const prog = bk.age / bk.dur;
    bk.el.style.opacity = prog > 0.78 ? ((1 - prog) / 0.22).toFixed(2) : '1';
    bk.el.style.transform = `translate3d(${csx}px, ${csy}px, 0) translate(-50%, -100%)`;
  }
}

// @ts-check
/**
 * Side Dishes: objectives that only the side stories use (`src/campaign/story-field.js`).
 *  - The Yeti protects: `escort` (a convoy on a road), `gather` (cubs that walk in the player's footprints), `intercept` (trucks to stop).
 *  - The Mantis searches: `search` (places to listen at or cut open).
 *  - The Hydra decides: `vote` (places to stand; which ones you pick changes what comes next).
 */
import * as THREE from 'three';
import { angleDiff, clamp } from '../core/util.js';
import { Flock } from './story-actors.js';

/** @typedef {import('./side-story-kit.js').SideStage} SideStage */
/** @typedef {import('./side-story-kit.js').StorySpot} StorySpot */

export const FIELD_TYPES = new Set(['escort', 'gather', 'search', 'intercept', 'vote']);

/** Cubs are drawn a little large, so they can be seen from the story camera. */
const CUB = 1.4;

const GOLD = '#ffe46c';
const ICE = '#7ef4ff';
const RED = '#ff9a7a';
/** Things too solid to walk through: half width and half depth. @type {Record<string, [number, number]>} */
const SOLID = { vat: [2.8, 2.8], car: [2.8, 6.6], well: [5, 5], mast: [1.2, 1.2] };
/** What a spot looks like once it is done. @type {Record<string, string>} */
const DONE = { vat: 'vatDark', car: 'carOpen', mast: 'mastOff' };

/** A line through `points`, measured from its start. @param {Array<[number, number]>} points */
export function makePath(points) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return {
    points,
    cum,
    len: cum[cum.length - 1],
    /** The place `d` along the line; before its start and past its end it runs on straight. @param {number} d */
    at(d) {
      let i = 1;
      while (i < points.length - 1 && cum[i] < d) i++;
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const k = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return { x: ax + (bx - ax) * k, z: az + (bz - az) * k, yaw: Math.atan2(bx - ax, bz - az) };
    },
  };
}

export class StoryField {
  /** @type {SideStage | null} */
  st = null;
  t = 0;
  /** True once the chapter cannot be won any more. */
  lost = false;
  /** The convoy of the running chapter. @type {any} */
  convoy = null;
  /** Breaks in the convoy's road. @type {any[]} */
  gapList = [];
  /** @type {any[]} */
  cubs = [];
  /** Where the player has walked, newest last. @type {Array<{ x: number, z: number }>} */
  trail = [];
  /** @type {any[]} */
  trucks = [];
  /** Every searchable place of the chapter. @type {Map<StorySpot, any>} */
  spots = new Map();
  /** Which heads got their way. @type {Set<string>} */
  votes = new Set();
  count = 0;

  /** @param {any} game */
  constructor(game) {
    this.g = game;
    this.root = new THREE.Group();
    game.scene.add(this.root);
    /** @type {Map<string, Flock>} */
    this.flocks = new Map();
    /** @type {any[]} */
    this.walls = [];
    this.clear();
  }

  clear() {
    for (const f of this.flocks.values()) f.dispose();
    this.flocks.clear();
    const list = this.g.city?.staticColliders || [];
    for (const w of this.walls) {
      const i = list.indexOf(w);
      if (i >= 0) list.splice(i, 1);
    }
    this.walls.length = 0;
    this.st = null;
    this.t = 0;
    this.lost = false;
    this.convoy = null;
    this.gapList = [];
    this.cubs = [];
    this.trail = [];
    this.trucks = [];
    this.spots = new Map();
    this.votes = new Set();
    this.count = 0;
  }

  /** @param {string} kind @param {string} [key] @param {number} [max] */
  _flock(kind, key = kind, max = 24) {
    let f = this.flocks.get(key);
    if (!f) this.flocks.set(key, (f = new Flock(this.root, kind, max)));
    return f;
  }

  /** @param {string} kind @param {number} x @param {number} z */
  _wall(kind, x, z) {
    const size = SOLID[kind];
    if (!size) return;
    const w = { x, z, hw: size[0], hd: size[1] };
    this.walls.push(w);
    this.g.city.staticColliders.push(w);
  }

  /**
   * Set out everything the chapter needs, so places are visible before their stage begins.
   * @param {{ stages: SideStage[], scenery?: StorySpot[] }} chapter @param {number} fromStage finished stages are put back as they were left
   */
  reset(chapter, fromStage) {
    this.clear();
    for (const s of chapter.scenery || []) this._place(s);
    for (const st of chapter.stages) for (const s of [...(st.spots || []), ...(st.options || [])]) this._place(s);
    for (const st of chapter.stages) for (const g of st.gaps || []) this._gap(st, g);
    chapter.stages.slice(0, fromStage).forEach((st) => this._restore(st));
  }

  /** @param {StorySpot} s */
  _place(s) {
    if (this.spots.has(s)) return;
    const n = [...this.spots.keys()].filter((o) => o.kind === s.kind).length;
    this.spots.set(s, { n, done: false, held: 0, chirp: 0.6 + n * 0.5 });
    this._flock(s.kind).put(n, s.x, s.z, s.yaw || 0);
    this._wall(s.kind, s.x, s.z);
  }

  /** @param {SideStage} st */
  _restore(st) {
    if (st.type === 'escort') {
      this._startConvoy(st);
      this.convoy.lead = this.convoy.goal;
      for (const g of this._gaps(st)) g.ice = 1;
      this._drawConvoy();
    } else if (st.type === 'search') for (const s of st.spots || []) if (s.live !== false) this._finishSpot(s);
    if (st.type === 'vote') for (const o of (st.options || []).slice(0, st.need)) {
      this.votes.add(o.id || '');
      this._finishSpot(o);
    }
  }

  /** @param {SideStage} st */
  enter(st) {
    this.st = st;
    this.t = 0;
    this.count = 0;
    this.lost = false;
    if (st.type === 'escort') this._startConvoy(st);
    if (st.type === 'gather') this._startCubs(st);
    if (st.type === 'intercept') {
      this.trucks = (st.trucks || []).map((k) => ({ path: makePath(k.path), delay: k.delay, d: 0, state: 'wait', left: st.unload || 12 }));
      this._flock('truck');
    }
    if (st.prints) {
      const path = makePath(st.prints);
      for (let i = 0, d = 0; d < path.len && i < 24; i++, d += path.len / 24) {
        const at = path.at(d);
        const side = i % 2 ? 2.4 : -2.4;
        this._flock('print').put(i, at.x + Math.cos(at.yaw) * side, at.z - Math.sin(at.yaw) * side, at.yaw);
      }
    }
  }

  /** Titans and prototypes the small ones are afraid of. */
  _foes() {
    const g = this.g;
    return [...g.rivals.filter((/** @type {any} */ r) => r.isAlive), ...g.minions.pool.filter((/** @type {any} */ m) => m.isAlive && m.campaignTeam === 'enemy')];
  }

  /** Is the player attacking something at this place right now? @param {number} x @param {number} z @param {number} reach */
  _hits(x, z, reach) {
    const p = this.g.player;
    if (p.phase !== 'active') return false;
    const d = Math.hypot(x - p.x, z - p.z);
    const off = Math.abs(angleDiff(Math.atan2(x - p.x, z - p.z), p.yaw));
    return p.currentMove?.kind === 'breath' ? d < 40 && off < 0.4 : d < reach && off < 1.2;
  }

  /** @param {number} x @param {number} z @param {string} text @param {string} [style] */
  _say(x, z, text, style = 'free') {
    this.g.hud.world?.spawnWorldBark?.({ x, y: 11, z }, text, style, 3.6);
  }

  // ---- Convoy ----

  /** @param {SideStage} st */
  _startConvoy(st) {
    const path = makePath(st.path || []);
    const n = st.shown || 1;
    if (!this.convoy) this.convoy = { n, lead: path.cum[st.from || 0], in: 0, nerve: 1, huddle: false, halt: '' };
    const last = path.points.length - 1;
    Object.assign(this.convoy, { path, start: path.cum[st.from || 0], goal: path.cum[st.to ?? last], final: (st.to ?? last) === last, who: st.who || 'sled', space: st.space || 4.4 });
    this._flock(this.convoy.who, 'convoy');
    this._drawConvoy();
  }

  /** @param {SideStage} st @param {number} pathIdx */
  _gap(st, pathIdx) {
    const [x, z] = /** @type {Array<[number, number]>} */ (st.path)[pathIdx];
    if (this.gapList.some((g) => g.st === st && g.idx === pathIdx)) return;
    this.gapList.push({ st, idx: pathIdx, x, z, ice: 0, n: this.gapList.length });
    this._flock('gap').put(this.gapList.length - 1, x, z);
  }

  /** @param {SideStage | null} st */
  _gaps(st) {
    return this.gapList.filter((g) => g.st === st);
  }

  _drawConvoy() {
    const c = this.convoy;
    const flock = this._flock(c.who, 'convoy');
    for (let i = 0; i < c.n; i++) {
      const d = c.lead - i * c.space;
      if (c.final && d >= c.goal) flock.hide(i);
      else {
        const at = c.path.at(d);
        const sway = c.halt ? 0 : Math.sin(this.t * 5 + i) * 0.05;
        flock.put(i, at.x, at.z, at.yaw, c.who === 'cub' ? CUB : 1, c.who === 'cub' && !c.halt ? Math.abs(Math.sin(this.t * 7 + i)) * 0.4 : 0, sway);
      }
    }
    for (const g of this.gapList) if (g.ice > 0) this._flock('ice').put(g.n, g.x, g.z, 0, clamp(g.ice, 0.05, 1));
  }

  /** @param {number} dt */
  _stepConvoy(dt) {
    const c = this.convoy;
    const st = /** @type {SideStage} */ (this.st);
    const g = this.g;
    const p = g.player;
    for (const gap of this._gaps(st)) {
      if (gap.ice >= 1) continue;
      const near = Math.hypot(p.x - gap.x, p.z - gap.z) < 13;
      const breath = p.currentMove?.kind === 'breath' && this._hits(gap.x, gap.z, 0);
      if (!near && !breath) continue;
      const before = gap.ice;
      gap.ice = Math.min(1, gap.ice + (dt / (st.seconds || 4)) * (breath ? 3 : 1));
      if (Math.floor(before * 5) !== Math.floor(gap.ice * 5)) g.fx.ring(gap.x, gap.z, 2, 10, 0x9ef6ff, 0.6);
      if (gap.ice >= 1) {
        g.audio.playMaterialDestruction?.('ice', 0.5, gap.x, gap.z);
        g.hud.showCallout('Road refrozen', st.frozen || 'They can cross here now', ICE);
      }
    }
    /** @type {Array<{ x: number, z: number }>} */
    const out = [];
    for (let i = 0; i < c.n; i++) {
      const d = c.lead - i * c.space;
      if (!c.final || d < c.goal) out.push(c.path.at(d));
    }
    const near = (/** @type {any} */ who, /** @type {number} */ r) => out.some((o) => Math.hypot(o.x - who.x, o.z - who.z) < r);
    const scared = !st.shy && this._foes().some((f) => near(f, st.scare || 13));
    c.nerve = clamp(c.nerve + (scared ? -dt / 9 : dt / 6), 0, 1);
    if (c.nerve <= 0 && !c.huddle) {
      c.huddle = true;
      g.audio.playPipVocal?.('whimper');
      const at = c.path.at(c.lead);
      this._say(at.x, at.z, st.huddle || 'TOO CLOSE! WE’LL WAIT!', 'hero');
    } else if (c.huddle && c.nerve >= 0.55) c.huddle = false;
    const blocked = this._gaps(st).some((/** @type {any} */ gap) => gap.ice < 1 && c.lead >= c.path.cum[gap.idx] - 9);
    c.halt = c.huddle ? 'huddle' : blocked ? 'gap' : st.shy && near(p, st.shy) ? 'shy' : '';
    if (!c.halt) c.lead += (st.speed || 4) * (scared ? 0.6 : 1) * dt;
    if (!c.final) c.lead = Math.min(c.lead, c.goal);
    const arrived = c.final ? clamp(Math.floor((c.lead - c.goal) / c.space) + 1, 0, c.n) : 0;
    if (arrived > c.in) {
      c.in = arrived;
      const at = c.path.at(c.goal);
      g.fx.ring(at.x, at.z, 2, 9, 0xffd98a, 0.7);
      g.audio.playPipVocal?.(arrived >= c.n ? 'cheer' : 'chirp');
    }
    this._drawConvoy();
  }

  // ---- Cubs that follow the player ----

  /** @param {SideStage} st */
  _startCubs(st) {
    this.cubs = (st.dens || []).flatMap((den) =>
      Array.from({ length: den.n }, (_, i) => ({ den, x: den.x + Math.cos(i * 2.1) * 3.4, z: den.z + Math.sin(i * 2.1) * 3.4, yaw: i, state: 'wait', calm: 0 }))
    );
    this.trail = [];
    this.cubs.forEach((c, i) => this._flock('cub', 'cubs').put(i, c.x, c.z, c.yaw, CUB));
  }

  /** @param {number} back how far behind the player, along the way they came */
  _footprint(back) {
    const t = this.trail;
    let left = back;
    for (let i = t.length - 1; i > 0; i--) {
      const seg = Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z);
      if (seg >= left) {
        const k = left / (seg || 1);
        return { x: t[i].x + (t[i - 1].x - t[i].x) * k, z: t[i].z + (t[i - 1].z - t[i].z) * k };
      }
      left -= seg;
    }
    return t[0] || this.g.player;
  }

  /** @param {number} dt */
  _stepCubs(dt) {
    const st = /** @type {SideStage} */ (this.st);
    const g = this.g;
    const p = g.player;
    const [gx, gz] = /** @type {[number, number]} */ (st.at);
    const end = this.trail[this.trail.length - 1];
    if (!end || Math.hypot(end.x - p.x, end.z - p.z) > 1.4) {
      this.trail.push({ x: p.x, z: p.z });
      if (this.trail.length > 320) this.trail.shift();
    }
    const foes = this._foes();
    const home = Math.hypot(p.x - gx, p.z - gz) < (st.radius || 12) + 6;
    let k = 0;
    this.cubs.forEach((c, i) => {
      if (c.state === 'in') return;
      c.calm = Math.max(0, c.calm - dt);
      const flock = this._flock('cub', 'cubs');
      const hide = this._flock('mound');
      const toMe = Math.hypot(c.x - p.x, c.z - p.z);
      if (c.state !== 'follow') {
        const danger = foes.some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 9);
        if (toMe < (c.state === 'wait' ? 14 : 11) && c.calm <= 0 && !danger) {
          if (c.state === 'hide') hide.hide(i);
          else if (!this.cubs.some((o) => o !== c && o.den === c.den && o.state !== 'wait')) this._say(c.x, c.z, c.den.say || '♪', 'free');
          c.state = 'follow';
          g.audio.playPipVocal?.('chirp');
        } else if (c.state === 'wait') flock.put(i, c.x, c.z, Math.atan2(p.x - c.x, p.z - c.z), CUB, Math.abs(Math.sin(this.t * 4 + i)) * 0.25);
        return;
      }
      if (foes.some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 8)) {
        c.state = 'hide';
        c.calm = 1.4;
        flock.hide(i);
        hide.put(i, c.x, c.z, c.yaw);
        g.audio.playPipVocal?.('whimper');
        return;
      }
      // With the player at the door, or the door in sight, they run for it
      const at = home || Math.hypot(c.x - gx, c.z - gz) < 24 ? { x: gx, z: gz } : this._footprint(8 + k++ * 3.1);
      const dx = at.x - c.x;
      const dz = at.z - c.z;
      const d = Math.hypot(dx, dz);
      const go = Math.min(d, Math.max(14, d * 1.6) * dt);
      if (d > 0.3) {
        c.x += (dx / d) * go;
        c.z += (dz / d) * go;
        c.yaw = Math.atan2(dx, dz);
      }
      if (Math.hypot(c.x - gx, c.z - gz) < (st.radius || 12)) {
        c.state = 'in';
        this.count++;
        flock.hide(i);
        g.fx.ring(gx, gz, 2, 10, 0xffd98a, 0.7);
        g.audio.playPipVocal?.(this.count >= this.cubs.length ? 'cheer' : 'chirp');
        return;
      }
      flock.put(i, c.x, c.z, c.yaw, CUB, d > 0.6 ? Math.abs(Math.sin(this.t * 9 + i)) * 0.6 : 0);
    });
    if (Math.floor(this.t) !== Math.floor(this.t - dt)) g.fx.ring(gx, gz, (st.radius || 12) * 0.86, st.radius || 12, 0xffe46c, 1);
  }

  // ---- Places to search, and places to vote ----

  /** @param {StorySpot} s */
  _finishSpot(s) {
    const o = this.spots.get(s);
    if (!o || o.done) return;
    o.done = true;
    this._flock(s.kind).hide(o.n);
    if (DONE[s.kind]) this._flock(DONE[s.kind]).put(o.n, s.x, s.z, s.yaw || 0);
    else if (s.id) this._flock(s.kind).put(o.n, s.x, s.z, 0, 0.8);
    if (s.leaves) this._flock('sprout').put(o.n, s.x + (s.x > 0 ? -5 : 5), s.z);
  }

  /** The player has found out what is here. @param {StorySpot} s */
  open(s) {
    const g = this.g;
    const st = /** @type {SideStage} */ (this.st);
    const o = this.spots.get(s);
    if (!o || o.done) return;
    this._finishSpot(s);
    if (s.live === false) {
      g.fx.ring(s.x, s.z, 3, 18, 0x9ef6ff, 0.8);
      g.fx.burst(s.x, 4, s.z, { count: 22, colors: [0xffffff, 0x9ef6ff], speed: 26, size: 0.8, life: 0.8 });
      g.audio.playCollapse?.(0.7, s.x, s.z);
      const d = Math.hypot(g.player.x - s.x, g.player.z - s.z) || 1;
      g.player.vx += ((g.player.x - s.x) / d) * 26;
      g.player.vz += ((g.player.z - s.z) / d) * 26;
      g.player.hp = Math.max(1, g.player.hp - g.player.spec.maxHp * 0.06);
      this._say(s.x, s.z, s.say || 'COLD BOMB!', 'hero');
      return;
    }
    const line = s.say || st.steps?.[this.count];
    this.count++;
    if (s.id) this.votes.add(s.id);
    if (s.id === 'taro') g.player.hp = Math.min(g.player.spec.maxHp, g.player.hp + g.player.spec.maxHp * 0.5);
    if (line) this._say(s.x, s.z, line);
    g.fx.ring(s.x, s.z, 2, 13, 0xffe46c, 0.9);
    g.audio.playPipVocal?.('chirp');
    if (s.told) g.hud.showCallout(s.told[0], s.told[1], GOLD);
  }

  /** Places still to do; with `inOrder`, only the next one. */
  _left() {
    const st = this.st;
    const left = [...(st?.spots || []), ...(st?.options || [])].filter((s) => !this.spots.get(s)?.done);
    return st?.inOrder ? left.slice(0, 1) : left;
  }

  /** @param {number} dt */
  _stepSpots(dt) {
    const st = /** @type {SideStage} */ (this.st);
    const g = this.g;
    const p = g.player;
    const done = this._total() <= this.count;
    for (const s of this._left()) {
      if (done) return;
      const o = this.spots.get(s);
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (st.cut2open) {
        if (this._hits(s.x, s.z, 18)) this.open(s);
      } else if (d < (st.radius || 13)) {
        o.held += dt;
        if (o.held >= (st.seconds || 1.6)) this.open(s);
      } else o.held = Math.max(0, o.held - dt);
      if (st.quiet && s.live !== false && !o.done) {
        o.chirp -= dt;
        if (o.chirp <= 0) {
          o.chirp = 2.8;
          if (d < 62) {
            g.fx.ring(s.x, s.z, 4, 13, 0xa8ffcf, 1.1);
            g.audio.playPipVocal?.('chirp');
          }
        }
      }
    }
    if (st.shock) {
      if (Math.floor(this.t / 3.2) !== Math.floor((this.t - dt) / 3.2)) {
        p.hp = Math.max(1, p.hp - p.spec.maxHp * st.shock);
        g.audio.playTeslaArc?.(0.7, p.x, p.z);
        g.fx.burst(p.x, 9, p.z, { count: 14, colors: [0x9ef6ff, 0xffffff], speed: 20, size: 0.5, life: 0.4 });
        g.soulsCam.addShake(0.4);
      }
    }
  }

  // ---- Trucks ----

  /** @param {number} dt */
  _stepTrucks(dt) {
    const st = /** @type {SideStage} */ (this.st);
    const g = this.g;
    const p = g.player;
    const flock = this._flock('truck');
    this.trucks.forEach((k, i) => {
      if (k.state === 'dead') return;
      if (k.state === 'wait' && this.t < k.delay) return;
      if (k.state === 'wait') k.state = 'go';
      if (k.state === 'go') {
        k.d += (st.speed || 6) * dt;
        if (k.d >= k.path.len) {
          k.d = k.path.len;
          k.state = 'unload';
          g.audio.playDistressSirenSnap?.();
          g.hud.showCallout('Truck at the well', 'Break it before it unloads', RED);
        }
      } else if ((k.left -= dt) <= 0) this.lost = true;
      const at = k.path.at(k.d);
      k.x = at.x;
      k.z = at.z;
      if (Math.hypot(p.x - at.x, p.z - at.z) < 7.5 || this._hits(at.x, at.z, 18)) {
        k.state = 'dead';
        this.count++;
        flock.hide(i);
        g.fx.ring(at.x, at.z, 2, 14, 0x9ef6ff, 0.7);
        g.fx.burst(at.x, 2.5, at.z, { count: 24, colors: [0xc43c34, 0x263240, 0x9ef6ff], speed: 24, size: 0.8, life: 0.8 });
        g.audio.playCollapse?.(0.55, at.x, at.z);
        g.soulsCam.addShake(0.5);
        return;
      }
      flock.put(i, at.x, at.z, at.yaw, 1.15, Math.abs(Math.sin(this.t * 11 + i)) * 0.08);
    });
  }

  // ---- What the director reads ----

  /** @param {number} dt */
  step(dt) {
    this.t += dt;
    if (!this.st) return;
    if (this.st.type === 'escort') this._stepConvoy(dt);
    else if (this.st.type === 'gather') this._stepCubs(dt);
    else if (this.st.type === 'intercept') this._stepTrucks(dt);
    else if (this.st.type === 'search' || this.st.type === 'vote') this._stepSpots(dt);
  }

  _total() {
    const st = this.st;
    if (st?.type === 'vote') return st.need || 1;
    if (st?.type === 'search') return (st.spots || []).filter((s) => s.live !== false).length;
    return st?.type === 'gather' ? this.cubs.length : this.trucks.length;
  }

  progress() {
    const c = this.convoy;
    if (this.st?.type === 'escort') {
      const frac = c.final ? c.in / c.n : clamp((c.lead - c.start) / (c.goal - c.start || 1), 0, 1);
      return { frac, n: c.final ? c.in : Math.floor(frac * 100), t: c.final ? c.n : 100, s: 0 };
    }
    const t = this._total();
    return { frac: t ? Math.min(1, this.count / t) : 1, n: this.count, t, s: 0 };
  }

  /** A short line on how the small ones are doing, or `''`. */
  status() {
    const st = this.st;
    if (st?.type === 'escort') {
      const c = this.convoy;
      if (c.halt === 'huddle') return st.words?.[0] || 'TOO SCARED TO MOVE // LEAD THE FIGHT AWAY';
      if (c.halt === 'gap') return st.words?.[1] || 'ROAD BROKEN AHEAD // STAND THERE TO REFREEZE IT';
      if (c.halt === 'shy') return 'YOU ARE TOO CLOSE // GIVE THEM ROOM';
      return c.nerve < 0.75 ? 'FRIGHTENED // LEAD THE FIGHT AWAY FROM THEM' : '';
    }
    if (st?.type === 'gather') {
      const hiding = this.cubs.filter((c) => c.state === 'hide').length;
      const along = this.cubs.filter((c) => c.state === 'follow').length;
      return hiding ? `${hiding} HIDING IN THE SNOW // GO BACK FOR THEM` : along ? `${along} WALKING IN YOUR FOOTPRINTS` : '';
    }
    return '';
  }

  /** @returns {Array<{ wx: number, wy: number, wz: number, label: string, color: string }>} */
  beacons() {
    const st = this.st;
    if (!st) return [];
    const mark = (/** @type {number} */ wx, /** @type {number} */ wz, /** @type {string} */ label, color = GOLD, wy = 8) => ({ wx, wy, wz, label, color });
    if (st.type === 'escort') {
      const c = this.convoy;
      const out = this._gaps(st).filter((/** @type {any} */ g) => g.ice < 1).slice(0, 1).map((/** @type {any} */ g) => mark(g.x, g.z, `BROKEN ICE ${Math.round(g.ice * 100)}%`, ICE));
      const i = clamp(c.in, 0, c.n - 1);
      const at = c.path.at(Math.min(c.lead - i * c.space, c.goal));
      out.push(mark(at.x, at.z, st.beacon || 'CONVOY', c.nerve < 0.75 ? RED : GOLD, 6));
      return out;
    }
    if (st.type === 'gather') {
      const seen = new Set();
      const out = [];
      for (const c of this.cubs) {
        if (c.state === 'hide') out.push(mark(c.x, c.z, 'HIDING', RED, 4));
        if (c.state !== 'wait' || seen.has(c.den)) continue;
        seen.add(c.den);
        out.push(mark(c.den.x, c.den.z, st.beacon || 'CUBS'));
      }
      if (this.cubs.some((c) => c.state === 'follow')) out.unshift(mark(/** @type {number[]} */ (st.at)[0], /** @type {number[]} */ (st.at)[1], st.shelter || 'SHELTER', ICE));
      return out.slice(0, 5);
    }
    if (st.type === 'intercept') {
      return this.trucks.filter((k) => k.state === 'go' || k.state === 'unload').map((k) => mark(k.x, k.z, k.state === 'unload' ? `UNLOADING ${Math.ceil(k.left)}s` : st.beacon || 'TRUCK', k.state === 'unload' ? RED : GOLD, 7));
    }
    const p = this.g.player;
    return this._left()
      .filter((s) => !st.quiet || (s.live !== false && this.spots.get(s).chirp > 1.7 && Math.hypot(s.x - p.x, s.z - p.z) < 62))
      .map((s) => mark(s.x, s.z, st.quiet ? '♪' : s.label || st.beacon || 'HERE', s.id === 'pearl' ? '#f4f6ff' : s.id === 'straw' ? RED : GOLD, 13));
  }
}

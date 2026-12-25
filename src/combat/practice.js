// @ts-check
/**
 * Practice (`src/combat/practice.js`): a duel nobody can lose. The rival does the one thing it is asked to, health comes
 * back by itself, and every blow is written down for the panel in `src/ui/practice-panel.js`.
 */
import { titleCase } from '../core/util.js';
import { difficulty } from './difficulty.js';

/** @typedef {import('./fighter.js').TitanFighter} TitanFighter */
/** @typedef {{ mine: boolean, name: string, note: string, dmg: number, times: number, at: number }} Blow `mine`: the player landed it */

/** @typedef {{ hp: number, taken: number, seq: number, dealt: number, hurtAt: number, downAt: number, filling: boolean, move: string }} Seen */

/** Is this a fight against one rival? @param {string} mode */
export const isDuel = (mode) => mode === 'duel_1v1' || mode === 'practice';

/** What the rival can be asked to do. `move` is the attack it repeats. */
export const DRILLS = [
  { id: 'still', name: 'Stand still', does: 'Stands still', tip: 'Try out your attacks' },
  { id: 'block', name: 'Block', does: 'Blocks', tip: 'Grab it, or wear its posture down' },
  { id: 'light', name: 'Quick attack', does: 'Quick attacks', tip: 'Tap {brace} just in time to parry', move: 'light' },
  { id: 'heavy', name: 'Heavy attack', does: 'Heavy attacks', tip: 'Parry with {brace} or dodge with {dash}', move: 'heavy' },
  { id: 'breath', name: 'Breath', does: 'Breathes at you', tip: 'Dodge with {dash} or answer with {breath}', move: 'breath' },
  { id: 'grab', name: 'Grab', does: 'Grabs you', tip: 'Hit it first, or dodge with {dash}', move: 'clinch_attempt' },
  { id: 'fight', name: 'Fight back', does: 'Fights back', tip: '' },
];

/**
 * Seconds without a blow before health comes back. The rival's waits for the slowest attack to come round again, so a
 * whole series can be watched adding up; the player's does not wait for the rival to stop.
 */
const REST = 4.5;
const REST_MINE = 2;
/** After a blow that would have ended the fight it comes back at once */
const REST_DOWN = 1.5;
/** Seconds to fill it */
const REFILL = 0.6;
/** Blows of one attack this close together count as one: a breath burns many times a second */
const SAME = 0.6;
/** Seconds of game time the rival waits between attacks: long enough to hit back after a block */
const PAUSE = 0.9;
/** How far off it breathes; otherwise it walks up until the attack reaches */
const BREATH_FROM = 34;
const LINES = 4;
const BURN = 'Burning ground';
const BURNS = 2;
/** Wreckage, sparks and other things that no attack is known to have caused */
const CITY = 'Something in the city';

/** What the pop-up over a hit titan says, as a note next to the number. @type {Record<string, string>} */
const NOTES = {
  braced: 'Blocked',
  guard_crush: 'Broke the guard',
  part_break: 'Broke the armor',
  topple: 'Knocked over',
  soft_spot: 'Weak spot',
  interrupted: 'Stopped an attack',
  grab_stuffed: 'Stopped a grab',
  throat_backfire: 'Stopped a breath',
  whiff_punish: 'Caught after a miss',
  armored: 'Into armor',
  perfect_brace: 'Parried',
  perfect_evade: 'Dodged',
};
/** What a hold is called. @type {Record<string, string>} */
const HOLDS = { throw: 'Throw', slam: 'Slam', maul: 'Maul', shove: 'Shove', breath: 'Breath up close' };

const STAY = Object.freeze({ wishX: 0, wishZ: 0, targetYaw: null, charge: false });

export class Practice {
  /** @param {any} game @param {{ show: (p: Practice | null) => void }} panel */
  constructor(game, panel) {
    this.game = game;
    this.panel = panel;
    this.drill = DRILLS[0];
    this.fullBoil = false;
    /** Newest first. @type {Blow[]} */
    this.blows = [];
    /** The player's blows since the rival last had full health; once it does, they stay on show until the next one */
    this.streak = { hits: 0, dmg: 0, over: true };
    this.best = 0;
    this.time = 0;
    this._wait = PAUSE;
    /** What each titan looked like a moment ago. @type {Map<TitanFighter, Seen>} */
    this._was = new Map();
    game.aiA.drill = (/** @type {TitanFighter} */ self, /** @type {TitanFighter} */ foe, /** @type {any} */ resolver, /** @type {number} */ dt) =>
      this.on ? this.think(self, foe, resolver, dt) : null;
  }

  get on() {
    return this.game.battleMode === 'practice' && !this.game.campaign?.active;
  }

  /** @param {string} [id] the next one if left out */
  setDrill(id) {
    const at = id ? DRILLS.findIndex((d) => d.id === id) : (DRILLS.indexOf(this.drill) + 1) % DRILLS.length;
    this.drill = DRILLS[at] || DRILLS[0];
    this._wait = PAUSE;
    const ai = this.game.aiA;
    ai.reset();
    this.game.hud?.showCallout(this.drill.does, this.tip, '#ffd86e');
  }

  get tip() {
    return this.drill.tip || `Difficulty: ${difficulty().name.toLowerCase()}`;
  }

  setFullBoil(on = !this.fullBoil) {
    this.fullBoil = on;
  }

  /**
   * Decide for the rival. Returns null where it should decide for itself, as in any other fight.
   * @param {TitanFighter} self @param {TitanFighter} foe @param {any} resolver @param {number} dt game time
   */
  think(self, foe, resolver, dt) {
    const { id, move } = this.drill;
    if (id === 'fight') return null;
    self.stamina = self.spec.maxStamina;
    const locked = self.phase === 'clinch' || self.phase === 'grapple' || (resolver.beamClashActive && (self === resolver.beamClashA || self === resolver.beamClashB));
    // Attacks are worth nothing if the rival then hangs limp in its own grab
    if (locked) return move ? null : STAY;

    const dx = foe.x - self.x;
    const dz = foe.z - self.z;
    const dist = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dx, dz);
    if (id === 'block') {
      self.updateBraceInput(true, false, resolver.clockTime);
      // Its first moment behind the guard would parry, and a parry is not what was asked for
      self.braceStartedAt = resolver.clockTime - 9;
      self.parryFlashTimer = 0;
      return { ...STAY, targetYaw: yaw };
    }
    if (self.phase === 'brace') self.updateBraceInput(false, false, resolver.clockTime);
    const mv = move ? self.spec.moves[move] : null;
    if (!mv) return STAY;

    const reach = mv.kind === 'breath' ? BREATH_FROM : mv.range + 1.5;
    if (dist > reach) return { ...STAY, wishX: dx / dist, wishZ: dz / dist, targetYaw: yaw };
    const facing = Math.cos(self.yaw - yaw) > 0.94;
    if (!self.canAct || foe.phase === 'toppled') this._wait = PAUSE;
    else if ((this._wait -= dt) <= 0 && facing) {
      self.boil = Math.max(self.boil, mv.boilCost || 0);
      if (self.startMove(mv.id, yaw)) this._wait = PAUSE;
    }
    return { ...STAY, targetYaw: yaw };
  }

  /** Once a frame, after the blows have landed and before the bars are drawn. @param {number} dt real time */
  step(dt) {
    const g = this.game;
    if (!this.on) {
      if (this._was.size) this._forget();
      this.panel.show(null);
      return;
    }
    if (dt > 0 && !g.userPaused && !g.titleMenu?.isOpen) {
      this.time += dt;
      const { player } = g;
      const rival = g.rivals[0];
      const known = this._was.get(player);
      const met = this._was.get(rival);
      // Another titan, or a fresh start: nothing written down belongs to this fight
      if (!known || !met || player.hitSeq < known.seq || rival.hitSeq < met.seq || player.damageTaken < known.taken || rival.damageTaken < met.taken) {
        this._forget();
        this._see(player);
        this._see(rival);
      }
      this._watch(rival, player, dt);
      this._watch(player, rival, dt);
      if (this.fullBoil && player.canAct) player.boil = 100;
      // Your companion comes when called or to end a combo, and otherwise leaves the rival to you
      for (const m of g.minions.pool) if (m.owner === player && !m._syncPounceActive) m._hesitateTimer = 0.5;
    }
    this.panel.show(this);
  }

  _forget() {
    this._was.clear();
    this.blows = [];
    this.streak = { hits: 0, dmg: 0, over: true };
    this.best = 0;
  }

  /** @param {TitanFighter} f */
  _see(f) {
    this._was.set(f, { hp: f.hp, taken: f.damageTaken, seq: f.hitSeq, dealt: f.damageDealt, hurtAt: -REST, downAt: 0, filling: false, move: '' });
  }

  /** Write down what `f` just took from `other`, then let its health come back. @param {TitanFighter} f @param {TitanFighter} other @param {number} dt */
  _watch(f, other, dt) {
    const was = /** @type {Seen} */ (this._was.get(f));
    const by = /** @type {Seen} */ (this._was.get(other));
    // Shots and shock waves land after the attack that sent them, so the last attack keeps its claim
    if (other.currentMove) by.move = other.currentMove.name;
    // Some blows only take health, others are also counted; at one health left only the count still moves
    const dmg = Math.round(Math.max(was.hp - f.hp, f.damageTaken - was.taken));
    const outcome = f.hitSeq !== was.seq ? /** @type {any} */ (f.lastHitPopup)?.outcome || '' : '';
    const puddle = !outcome && dmg <= 8 && (f.inButter || f.inMintAcid);
    if (dmg > 0 || outcome === 'perfect_brace' || outcome === 'perfect_evade') {
      const name = puddle ? BURN : this._name(f, other, other.damageDealt > by.dealt ? by.move : '', outcome);
      this._write(f, name, NOTES[outcome] || '', dmg);
      // Stray wreckage starts the wait but does not draw it out, or health might never come back
      if (!puddle && (name !== CITY || was.hp >= f.spec.maxHp)) was.hurtAt = this.time;
    }

    const mine = f !== this.game.player;
    const rest = mine ? REST : REST_MINE;
    if (f.hp <= f.hpFloor && !was.downAt) {
      was.downAt = this.time;
      this.game.hud?.showCallout(mine ? 'That was a knockout' : 'You would be out', 'In practice, health comes back', mine ? '#ffd86e' : '#ff9a7a');
    }
    // Not while it lies down or is held: the attack is not over yet
    if (f.phase === 'toppled' || f.phase === 'clinch' || f.phase === 'grapple' || this.game.powerDirector.active) was.hurtAt = Math.max(was.hurtAt, this.time - rest / 2);
    if (was.downAt ? this.time - was.downAt >= REST_DOWN : this.time - was.hurtAt >= rest) was.filling = true;
    if (was.filling) {
      f.hp = Math.min(f.spec.maxHp, f.hp + (f.spec.maxHp * dt) / REFILL);
      was.filling = f.hp < f.spec.maxHp;
      was.downAt = 0;
      if (mine) this.streak.over = true;
    }
    by.dealt = other.damageDealt;
    was.hp = f.hp;
    was.taken = f.damageTaken;
    was.seq = f.hitSeq;
  }

  /** @param {TitanFighter} f who was hit @param {string} name @param {string} note @param {number} dmg */
  _write(f, name, note, dmg) {
    const mine = f !== this.game.player;
    const last = this.blows.find((b) => b.mine === mine && b.name === name);
    const same = last && this.time - last.at < (name === BURN ? BURNS : SAME);
    if (same) {
      last.dmg += dmg;
      last.times++;
      last.at = this.time;
      last.note = note || last.note;
    } else {
      this.blows.unshift({ mine, name, note, dmg, times: 1, at: this.time });
      this.blows.length = Math.min(LINES, this.blows.length);
    }
    const blow = name !== BURN && name !== CITY;
    // A series starts with an attack; fire and wreckage only add to it
    if (!mine || !dmg || (this.streak.over && !blow)) return;
    if (this.streak.over) this.streak = { hits: 0, dmg: 0, over: false };
    if (blow && (!same || !this.streak.hits)) this.streak.hits++;
    this.streak.dmg += dmg;
    this.best = Math.max(this.best, this.streak.dmg);
  }

  /**
   * What hit `f`.
   * @param {TitanFighter} f @param {TitanFighter} other @param {string} attack the other titan's attack, if it did the damage
   * @param {string} outcome empty when the blow only took health
   */
  _name(f, other, attack, outcome) {
    const { powerDirector: pd, resolver, minions } = this.game;
    if (pd.active && pd.victim === f && pd.spec) return titleCase(pd.spec.name);
    if (f.phase === 'grapple' || other.phase === 'grapple') return HOLDS[resolver.grapple.finisherKind] || 'Throw';
    if (f.phase === 'clinch') return outcome ? 'Punch in a hold' : 'Into the wall';
    if (attack) return titleCase(attack);
    const helper = minions.pool.find((/** @type {any} */ m) => m.owner === other && m.phase === 'active' && m.strikeDealt && Math.hypot(m.x - f.x, m.z - f.z) < 20);
    if (helper) return helper.spec.name;
    if (outcome === 'perfect_brace' || outcome === 'perfect_evade') return titleCase(/** @type {Seen} */ (this._was.get(other)).move) || CITY;
    return !outcome && other.phase === 'brace' ? 'Counter' : CITY;
  }
}

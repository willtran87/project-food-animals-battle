// @ts-check
/**
 * Easy, Normal and Hard must play differently (`tests/difficulty-audit.mjs`).
 * A scripted player walks up, attacks at a steady pace, blocks some of what it sees coming and finishes a rival who is
 * down. It fights every pair of titans on every level. What counts is how the rival behaves and how the fights end.
 */
import assert from 'node:assert/strict';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { CombatResolver } from '../src/combat/clash.js';
import { LEVELS, difficulty, softenBlows } from '../src/combat/difficulty.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { TUNE } from '../src/core/tune.js';
import { mulberry32 } from '../src/core/util.js';
import { TITAN_SPECS } from '../src/titans/specs.js';

const DT = 1 / 60;
const LONGEST = 150;
const IDS = /** @type {KB.TitanId[]} */ (Object.keys(TITAN_SPECS));

/** @param {KB.TitanId} me @param {KB.TitanId} foe @param {number} level @param {number} seed */
function duel(me, foe, level, seed) {
  const player = new TitanFighter(0, TITAN_SPECS[me], null);
  const rival = new TitanFighter(1, TITAN_SPECS[foe], null);
  player.resetAt(0, 17, Math.PI);
  rival.resetAt(0, -17, 0);
  player.hurtMul = LEVELS[level].hurt;
  const pair = [player, rival];
  const powers = new PowerMoveDirector({});
  // Nobody is watching: skip the posing, which needs bodies, and keep the blow
  /** @type {any} */ (powers)._choreograph = () => {};
  const resolver = new CombatResolver({
    onPowerMoveTrigger: (/** @type {any} */ a, /** @type {any} */ v, /** @type {any} */ key) => powers.start(a, v, key, null),
  });
  resolver.hasPlayerContext = true;
  resolver.playerSlot = 0;
  const ai = new KaijuRivalAI(seed);
  ai.level = LEVELS[level];
  const rnd = mulberry32(seed * 7 + 3);
  const finish = (/** @type {TitanFighter} */ a, /** @type {TitanFighter} */ v) => powers.start(a, v, 'execution', null);

  let t = 0;
  let next = 1;
  let blocking = 0;
  let swings = 0;
  let was = '';
  for (; t < LONGEST && player.isAlive && rival.isAlive; t += DT) {
    if (powers.active) {
      powers.update(DT);
      continue;
    }
    // The game runs slower than the clock, but the player's hands do not
    const dt = DT * TUNE.timeScale * resolver.timeDilation;
    const dx = rival.x - player.x;
    const dz = rival.z - player.z;
    const d = Math.hypot(dx, dz) || 1;
    const aim = Math.atan2(dx, dz);
    const walk = d > 17 ? { wishX: dx / d, wishZ: dz / d } : { wishX: 0, wishZ: 0 };
    next -= DT;
    blocking -= DT;
    const pressed = blocking <= 0 && d < 26 && (rival.phase === 'tell' || rival.phase === 'commit') && rnd() < 0.03;
    if (pressed) blocking = 0.8;
    if (blocking > 0) player.updateBraceInput(true, pressed, resolver.clockTime);
    else if (player.phase === 'brace') player.updateBraceInput(false, false, resolver.clockTime);
    if (player.canAct && rival.phase === 'toppled' && d < 23) finish(player, rival);
    else if (next <= 0 && d < 21 && blocking <= 0 && player.canAct) {
      const k = rnd();
      player.startMove(player.boil >= 100 ? 'apex_starter' : k < 0.55 ? 'light' : k < 0.85 ? 'heavy' : 'clinch_attempt', aim);
      next = 0.9 + rnd() * 0.6;
    }
    const ask = ai.update(rival, [player], resolver, dt, (vic) => finish(rival, vic));
    rival.clinchWishX = ask.wishX;
    rival.clinchWishZ = ask.wishZ;
    if (!resolver.update(pair, dt) && !powers.active) {
      player.update({ dt, ...walk, targetYaw: aim, charge: false });
      rival.update({ dt, ...ask });
    }
    if (rival.phase === 'tell' && was !== 'tell') swings++;
    was = rival.phase;
  }
  return { won: player.isAlive && !rival.isAlive, lost: !player.isAlive, t, swings, hurt: player.damageTaken };
}

/** @param {number} level @param {number} rounds how many duels for each pair of titans */
function measure(level, rounds) {
  const all = [];
  for (const me of IDS) for (const foe of IDS) if (me !== foe) for (let r = 0; r < rounds; r++) all.push(duel(me, foe, level, 101 + r * 37));
  const sum = (/** @type {(d: ReturnType<typeof duel>) => number} */ fn) => all.reduce((a, d) => a + fn(d), 0);
  const minutes = sum((d) => d.t) / 60;
  return {
    level: LEVELS[level].name,
    duels: all.length,
    won: sum((d) => Number(d.won)) / all.length,
    lost: sum((d) => Number(d.lost)) / all.length,
    seconds: (minutes * 60) / all.length,
    hurtPerMinute: sum((d) => d.hurt) / minutes,
    swingsPerMinute: sum((d) => d.swings) / minutes,
  };
}

const [easy, normal, hard] = [0, 1, 2].map((level) => measure(level, 6));
const report = [easy, normal, hard]
  .map((m) => `${m.level}: wins ${Math.round(m.won * 100)}%, ${Math.round(m.hurtPerMinute)} damage and ${m.swingsPerMinute.toFixed(1)} attacks a minute`)
  .join('; ');
assert.ok(easy.won >= normal.won && normal.won > hard.won + 0.2, `Each level must be harder to win than the last. ${report}`);
// Without a companion or a city to help, this is harsher than the game, where the same player and a Hard rival end up about even
assert.ok(hard.won > 0.12, `Hard must still be a fight the player can win. ${report}`);
assert.ok(easy.hurtPerMinute < normal.hurtPerMinute * 0.75, `Easy must hurt less. ${report}`);
assert.ok(hard.hurtPerMinute > normal.hurtPerMinute * 1.25, `Hard must hurt more, by hitting more often. ${report}`);
assert.ok(hard.swingsPerMinute > normal.swingsPerMinute * 1.8, `Hard rivals must attack far more. ${report}`);

// The setting works in the middle of a fight, softens blows for the player only, and a broken save falls back to Normal
{
  const me = new TitanFighter(0, TITAN_SPECS.yogurt_yeti, null);
  const foe = new TitanFighter(1, TITAN_SPECS.sandwich_tortoise, null);
  const game = { player: me, activeRoster: [me, foe] };
  const blow = { damage: 100, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: -20, clockTime: 1 };
  /** @param {TitanFighter} f @param {number} level */
  const taken = (f, level) => {
    TUNE.difficulty = level;
    softenBlows(game);
    f.resetAt(0, 0, 0);
    return f.receiveHit(blow).finalDamage;
  };
  assert.equal(taken(me, 0), Math.round(taken(me, 1) * LEVELS[0].hurt), 'Easy must soften blows against the player');
  assert.equal(taken(me, 2), taken(me, 1), 'Hard rivals must not hit harder');
  assert.equal(taken(foe, 0), taken(foe, 1), 'Easy must not protect the rival');
  // A finisher takes its health directly, not as a hit
  /** @param {number} level */
  const finished = (level) => {
    TUNE.difficulty = level;
    softenBlows(game);
    me.resetAt(0, 0, 0);
    const director = new PowerMoveDirector(/** @type {any} */ ({}));
    /** @type {any} */ (director)._choreograph = () => {};
    director.start(foe, me, 'execution', null);
    for (let i = 0; i < 1200 && director.active; i++) director.update(1 / 60);
    return me.spec.maxHp - me.hp;
  };
  const full = finished(1);
  assert.ok(full > 100, 'The finisher must land');
  assert.equal(finished(0), Math.round(full * LEVELS[0].hurt), 'Easy must soften finishers too');
  TUNE.difficulty = 9;
  assert.equal(difficulty().name, 'Normal');
  TUNE.difficulty = 1;
}

console.log(`Difficulty audit passed! ${report}.`);

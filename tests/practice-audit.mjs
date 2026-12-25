// @ts-check
/**
 * Practice (`tests/practice-audit.mjs`): the rival does what it is asked and nothing else, nobody can lose, health comes
 * back, and the damage written on the panel is the damage that was done. Runs with `tests/tactics.test.mjs`.
 */
import assert from 'node:assert/strict';
import { KaijuRivalAI } from '../src/combat/ai.js';
import { CombatResolver } from '../src/combat/clash.js';
import { softenBlows } from '../src/combat/difficulty.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { PowerMoveDirector } from '../src/combat/powermoves.js';
import { DRILLS, Practice, isDuel } from '../src/combat/practice.js';
import { TUNE } from '../src/core/tune.js';
import { TITAN_SPECS } from '../src/titans/specs.js';

const DT = 1 / 60;
const IDS = /** @type {KB.TitanId[]} */ (Object.keys(TITAN_SPECS));

/** A fight without a screen, stepped the way `main.js` does. @param {KB.TitanId} me @param {KB.TitanId} foe @param {string} mode @param {number} [apart] */
function fight(me, foe, mode, apart = 34) {
  const player = new TitanFighter(0, TITAN_SPECS[me], null);
  const rival = new TitanFighter(1, TITAN_SPECS[foe], null);
  player.resetAt(0, apart / 2, Math.PI);
  rival.resetAt(0, -apart / 2, 0);
  const pair = [player, rival];
  const powerDirector = new PowerMoveDirector(/** @type {any} */ ({}));
  /** @type {any} */ (powerDirector)._choreograph = () => {};
  const resolver = new CombatResolver({
    onPowerMoveTrigger: (/** @type {any} */ a, /** @type {any} */ v, /** @type {any} */ key) => powerDirector.start(a, v, key, null),
  });
  resolver.hasPlayerContext = true;
  resolver.playerSlot = 0;
  /** @type {string[]} */
  const cards = [];
  const game = /** @type {any} */ ({
    player, rivals: [rival], activeRoster: pair, battleMode: mode, resolver, powerDirector, minions: { pool: [] }, aiA: new KaijuRivalAI(11), hud: { showCallout: (/** @type {string} */ t) => cards.push(t) },
  });
  const practice = new Practice(game, { show() {} });
  /** Every attack the rival starts @type {string[]} */
  const swings = [];
  let was = '';
  /** @param {number} seconds @param {(t: number) => void} [play] what the player does */
  const run = (seconds, play = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      if (powerDirector.active) {
        powerDirector.update(DT);
        practice.step(DT);
        continue;
      }
      const dt = DT * TUNE.timeScale * resolver.timeDilation;
      softenBlows(game);
      play(t);
      const ask = game.aiA.update(rival, [player], resolver, dt, () => false);
      rival.clinchWishX = ask.wishX;
      rival.clinchWishZ = ask.wishZ;
      if (!resolver.update(pair, dt) && !powerDirector.active) {
        player.update({ dt, wishX: 0, wishZ: 0, targetYaw: null, charge: false });
        rival.update({ dt, ...ask });
      }
      if (rival.phase === 'tell' && was !== 'tell') swings.push(rival.currentMove?.id || '?');
      was = rival.phase;
      practice.step(DT);
    }
  };
  /** Walk back in front of the rival and hit it. @param {string} move */
  const strike = (move) => () => {
    if (!player.canAct || rival.phase === 'toppled') return;
    player.x = rival.x + Math.sin(rival.yaw) * 16;
    player.z = rival.z + Math.cos(rival.yaw) * 16;
    player.yaw = rival.yaw + Math.PI;
    player.stamina = 100;
    player.startMove(move, player.yaw);
  };
  return { game, player, rival, practice, resolver, swings, cards, run, strike };
}

const HUGE = { damage: 99999, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, attackerX: 0, attackerZ: 40, clockTime: 1 };

assert.deepEqual(['duel_1v1', 'practice', 'four_way_ffa', 'campaign'].map(isDuel), [true, true, false, false]);

for (const foe of IDS) {
  const me = IDS[(IDS.indexOf(foe) + 1) % IDS.length];

  // ---- Standing still: it stays put, takes hits without answering, and the numbers add up
  {
    const f = fight(me, foe, 'practice');
    const at = [f.rival.x, f.rival.z, f.rival.yaw];
    f.run(12);
    assert.deepEqual([f.rival.x, f.rival.z, f.rival.yaw, f.swings.length], [...at, 0], `${foe} must stand still`);
    let lost = 0;
    let low = f.rival.spec.maxHp;
    const hit = f.strike('light');
    f.run(4, (t) => {
      hit();
      if (t > 0) low = Math.min(low, f.rival.hp);
    });
    lost = f.rival.damageTaken;
    assert.ok(lost > 100 && low < f.rival.spec.maxHp, `${foe} must take damage`);
    assert.equal(f.practice.streak.dmg, lost, 'The total in a row must be the damage done');
    assert.equal(f.practice.best, lost);
    assert.ok(f.practice.blows.every((b) => b.mine && b.dmg > 0 && b.name === f.player.spec.moves.light.name), 'Each hit must carry the name of the attack');
    f.run(12);
    assert.equal(f.rival.hp, f.rival.spec.maxHp, 'Health must come back');
    assert.deepEqual([f.practice.streak.dmg, f.practice.streak.over, f.swings.length], [lost, true, 0], 'The last total must stay on show');

    // Wreckage that keeps falling neither counts as a hit nor keeps the health away
    const g = fight(me, foe, 'practice');
    const once = g.strike('light');
    let fell = 0;
    let full = 0;
    g.run(8, (t) => {
      if (t === 0) once();
      if (t > 3 && t < 5.5 && t > fell + 0.8) {
        fell = t;
        g.rival.receiveHit({ ...HUGE, damage: 12, clockTime: t });
      }
      if (t > 3 && t < 7 && g.rival.hp === g.rival.spec.maxHp) full = t;
    });
    assert.equal(g.practice.streak.hits, 1, 'Wreckage must not count as a hit in a row');
    assert.ok(g.practice.blows.some((b) => b.name === 'Something in the city'));
    assert.ok(full > 0, 'Wreckage must not keep the health away');
  }

  // ---- Blocking: hits from the front are blocked, never parried, for as long as its posture holds
  {
    const f = fight(me, foe, 'practice');
    f.practice.setDrill('block');
    const hit = f.strike('light');
    f.run(9, (t) => t % 1.5 < DT && hit());
    const notes = f.practice.blows.map((b) => b.note);
    assert.ok(notes.includes('Blocked'), `${foe} must block: ${notes}`);
    assert.deepEqual([f.rival.parryCount, f.swings.length], [0, 0], `${foe} must only block`);
    f.practice.setDrill('still');
    f.run(1);
    assert.notEqual(f.rival.phase, 'brace', 'It must lower its guard when told to stand still');
  }

  // ---- Attacking: it walks up from across the street and repeats the one attack
  for (const { id, move } of DRILLS) {
    if (!move) continue;
    const f = fight(me, foe, 'practice', 70);
    f.practice.setDrill(id);
    f.run(40);
    assert.ok(f.swings.length >= 3 && f.swings.length <= 25, `${foe} must repeat its ${id} at a steady pace, not ${f.swings.length} times in 40 seconds`);
    assert.ok(f.swings.every((s) => s === f.rival.spec.moves[move].id), `${foe} must use only its ${id}: ${f.swings}`);
    assert.ok(f.player.damageTaken > 0 || f.player.phase === 'clinch', `${foe} must reach the player with its ${id}`);
    assert.ok(f.practice.blows.some((b) => !b.mine), 'What the player takes must be written down too');
    assert.ok(f.player.isAlive);
  }

  // ---- Fighting back is the ordinary rival, decision for decision
  {
    const a = fight(me, foe, 'practice');
    const b = fight(me, foe, 'duel_1v1');
    a.practice.setDrill('fight');
    b.game.aiA.reset();
    a.run(15);
    b.run(15);
    assert.deepEqual(a.swings, b.swings);
    assert.ok(Math.hypot(a.rival.x - b.rival.x, a.rival.z - b.rival.z) < 1e-9, 'A rival asked to fight must fight as in a duel');
  }
}

// ---- Nobody falls, whatever hits them, and a duel still ends
{
  const f = fight('sandwich_tortoise', 'yogurt_yeti', 'practice');
  f.run(0.1);
  for (const t of [f.player, f.rival]) t.receiveHit(HUGE);
  f.run(0.1);
  assert.deepEqual([f.player.hp, f.rival.hp, f.player.isAlive, f.rival.isAlive], [1, 1, true, true]);
  assert.deepEqual(f.cards, ['That was a knockout', 'You would be out']);
  f.run(14);
  assert.deepEqual([f.player.hp, f.rival.hp], [f.player.spec.maxHp, f.rival.spec.maxHp]);

  // A finisher takes its health directly, not as a hit
  f.rival.hp = 5;
  f.game.powerDirector.start(f.player, f.rival, 'execution', null);
  f.run(12);
  assert.ok(f.rival.isAlive, 'A finisher must not end practice');
  const [top] = f.practice.blows;
  assert.deepEqual([top.mine, top.dmg], [true, f.player.spec.powerMoves.execution.damage], 'A finisher must be written down in full');

  // Leaving practice takes its rules along
  f.game.battleMode = 'duel_1v1';
  f.run(0.1);
  assert.equal(f.practice.blows.length, 0);
  f.rival.receiveHit(HUGE);
  assert.equal(f.rival.isAlive, false, 'A duel must still have a loser');
}

// ---- A full boil on request, a fresh start, and the companion waits to be called
{
  const f = fight('boba_basilisk', 'melon_mint_mantis', 'practice');
  const pip = { owner: f.player, phase: 'idle', _hesitateTimer: 0, _syncPounceActive: false };
  const sent = { owner: f.player, phase: 'idle', _hesitateTimer: 0, _syncPounceActive: true };
  f.game.minions.pool = [pip, sent];
  f.run(0.1);
  assert.deepEqual([pip._hesitateTimer > 0, sent._hesitateTimer], [true, 0]);
  assert.ok(f.player.boil < 100);
  f.practice.setFullBoil();
  f.run(0.1);
  assert.equal(f.player.boil, 100);
  f.rival.receiveHit({ ...HUGE, damage: 90 });
  f.run(0.1);
  assert.equal(f.practice.blows.length, 1);
  f.player.resetAt(0, 17, Math.PI);
  f.rival.resetAt(0, -17, 0);
  f.run(0.1);
  assert.deepEqual([f.practice.blows.length, f.practice.best, f.practice.fullBoil], [0, 0, true], 'Starting over clears the numbers and keeps the choices');
  for (const d of [...DRILLS.slice(1), DRILLS[0]]) {
    f.practice.setDrill();
    assert.equal(f.practice.drill, d, 'One key must go through every choice');
  }
}

console.log(`Practice audit passed! ${DRILLS.length} things a rival can be asked to do, with all ${IDS.length} titans.`);

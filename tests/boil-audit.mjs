// @ts-check
/**
 * Boil pacing (`tests/boil-audit.mjs`): the finisher meter is earned by fighting, not by walking through a city block.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TITAN_SPECS } from '../src/titans/specs.js';
import { TitanFighter } from '../src/combat/fighter.js';
import { CombatResolver } from '../src/combat/clash.js';
import { grantSmashBoil } from '../src/combat/tactics.js';
import { CityArena } from '../src/world/city.js';
import { FxManager } from '../src/gfx/fx.js';

const DT = 1 / 60;

// Trampling: walking straight through the city for eight seconds warms the core without filling it
{
  const scene = new THREE.Scene();
  const fx = new FxManager(scene);
  const city = new CityArena(scene, fx);
  const resolver = new CombatResolver({ city, fx });
  const f = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise);
  const start = f.boil;
  let boil = start;
  let wrecked = 0;
  while (wrecked < 8) {
    const next = city.buildings.find((b) => !b.destroyed && b.tier >= 2);
    assert.ok(next, 'Expected standing buildings to walk through');
    f.resetAt(next.x, next.z - next.d * 0.5 - 3.4, 0);
    f.boil = boil;
    for (let i = 0; i < 60; i++) {
      f.update({ dt: DT, wishX: 0, wishZ: 1, targetYaw: 0, charge: false });
      resolver.update([f], DT);
    }
    boil = f.boil;
    next.destroyed = true;
    wrecked++;
  }
  if (process.env.BOIL_DEBUG) console.log(`trampling: ${start} -> ${boil.toFixed(1)}`);
  assert.ok(boil > start + 5, `Wrecking the city must still charge the meter (got ${boil.toFixed(1)} from ${start})`);
  assert.ok(boil < 60, `Eight seconds of trampling filled the meter to ${boil.toFixed(1)}`);
}

// A row of boilers and silos going up at once is worth no more than the reserve
{
  const f = new TitanFighter(0, TITAN_SPECS.sandwich_tortoise);
  const start = f.boil;
  for (let i = 0; i < 10; i++) grantSmashBoil(f, 10);
  assert.ok(f.boil > start && f.boil < start + 12, `Ten blasts at once must stay a small gain (got ${f.boil.toFixed(1)} from ${start})`);
}

// Hits: a full strike stokes the core, a kicked car only warms it
{
  const gain = (/** @type {number} */ damage) => {
    const f = new TitanFighter(0, TITAN_SPECS.yogurt_yeti);
    const before = f.boil;
    f.receiveHit(/** @type {any} */ ({ damage, armorDamage: 0, balanceDamage: 0, knockX: 0, knockZ: 0, fromX: 0, fromZ: 5 }));
    return f.boil - before;
  };
  const strike = gain(120);
  const car = gain(18);
  assert.ok(strike > 9, `A full strike must charge the victim (got ${strike.toFixed(1)})`);
  assert.ok(car > 0 && car < 3, `A kicked car must only warm the meter (got ${car.toFixed(1)})`);
}

console.log('Boil audit passed: trampling and stray hits no longer fill the finisher meter.');

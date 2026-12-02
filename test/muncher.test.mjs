// The Muncher Helmet's rules (src/lib/muncher.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foodOf, LEVELS, levelOf, toNext, xpOf } from '../src/lib/muncher.mjs';
import { KEEP, patternRegex } from '../src/movable.mjs';
import { items } from '../src/items.mjs';
import { langEntries, PAGES } from '../src/lang.mjs';

test('levels by blocks eaten', () => {
  assert.deepEqual([0, 49, 50, 199, 200, 500, 1000, 2499, 2500, 99999].map(levelOf), [0, 0, 1, 1, 2, 3, 4, 4, 5, 5]);
  assert.equal(toNext(0), 50);
  assert.equal(toNext(2500), 0);
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].at > LEVELS[i - 1].at);
    assert.ok(LEVELS[i].bite <= LEVELS[i - 1].bite, 'the jaws never get slower');
    assert.ok(LEVELS[i].effects.length >= LEVELS[i - 1].effects.length, 'nothing is taken away');
  }
});

test('food: tasty blocks feed you most, every block a little', () => {
  assert.equal(foodOf('minecraft:hay_block'), 4);
  assert.equal(foodOf('melon'), 4);
  assert.equal(foodOf('minecraft:melon_block'), 4);
  assert.equal(foodOf('minecraft:cake'), 7);
  assert.equal(foodOf('minecraft:oak_leaves'), 2);
  assert.equal(foodOf('minecraft:spruce_log'), 1);
  assert.equal(foodOf('minecraft:stone'), 0.25);
});

test('experience: ores and precious blocks', () => {
  assert.equal(xpOf('minecraft:coal_ore'), 1);
  assert.equal(xpOf('minecraft:deepslate_diamond_ore'), 5);
  assert.equal(xpOf('minecraft:nether_gold_ore'), 2);
  assert.equal(xpOf('minecraft:diamond_block'), 20);
  assert.equal(xpOf('minecraft:ancient_debris'), 8);
  assert.equal(xpOf('minecraft:stone'), 0);
  assert.equal(xpOf('minecraft:dirt'), 0);
});

test('the helmet never eats bedrock, portals or chests, but does eat sand', () => {
  const keep = new RegExp(patternRegex(KEEP));
  for (const id of ['bedrock', 'chest', 'trapped_chest', 'end_portal_frame', 'oak_sign', 'spawner']) assert.ok(keep.test(id), id);
  for (const id of ['sand', 'stone', 'dirt', 'oak_door']) assert.ok(!keep.test(id), id);
});

test('the helmet is an item with a recipe, names and a handbook page', () => {
  const helmet = items.find((i) => i.id === 'muncher_helmet');
  assert.ok(helmet?.recipe && helmet.armor);
  assert.ok(PAGES.muncher_helmet);
  const da = new Map(langEntries('da_DK', { description: 'x', version: '0' }));
  assert.equal(da.get('item.mechatronics:muncher_helmet.name'), 'Grovæder-hjelm');
  for (let l = 1; l < LEVELS.length; l++) assert.ok(da.get(`mechatronics.munch.level.${l}`));
});

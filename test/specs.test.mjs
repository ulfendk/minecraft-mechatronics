// The specs: blocks, items, recipes, texts and the shark kit hang together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, bedrockBlock } from '../src/blocks.mjs';
import { items, recipes } from '../src/items.mjs';
import { kitData, JAW_BOX, HINGE } from '../src/kit.mjs';
import { langEntries, LOCALES } from '../src/lang.mjs';
import { NEVER, patternRegex, REPLACEABLE } from '../src/movable.mjs';
import { layout, newDevice, sortPart, MAX_PART } from '../src/lib/pose.mjs';

test('ids are unique', () => {
  const ids = [...blocks, ...items].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('every block and item has a name in every language, and both languages have the same keys', () => {
  const keys = LOCALES.map((l) => langEntries(l, { description: 'x', version: '0.0.0' }).map(([k]) => k));
  assert.deepEqual(keys[0], keys[1]);
  const da = new Map(langEntries('da_DK', { description: 'x', version: '0.0.0' }));
  for (const b of blocks) assert.ok(da.get(`tile.mechatronics:${b.id}.name`), b.id);
  for (const i of items) assert.ok(da.get(`item.mechatronics:${i.id}.name`), i.id);
});

test('recipes use only known keys', () => {
  for (const r of recipes()) {
    const body = Object.values(r)[0];
    if (body.pattern) {
      const letters = new Set(body.pattern.join('').replace(/ /g, ''));
      for (const l of letters) assert.ok(body.key[l], `${body.description.identifier}: ${l}`);
    }
  }
});

test('block definitions have a geometry', () => {
  for (const b of blocks) assert.ok(bedrockBlock(b)['minecraft:block'].components['minecraft:geometry'], b.id);
});

test('the movable lists catch what they should', () => {
  const never = new RegExp(patternRegex(NEVER));
  for (const id of ['bedrock', 'chest', 'oak_sign', 'red_bed', 'iron_door', 'white_shulker_box', 'sand']) assert.ok(never.test(id), id);
  for (const id of ['stone', 'oak_planks', 'white_concrete', 'glass', 'oak_stairs']) assert.ok(!never.test(id), id);
  const repl = new RegExp(patternRegex(REPLACEABLE));
  assert.ok(repl.test('air') && repl.test('water') && !repl.test('stone'));
});

test('the shark kit: devices inside, jaw small enough, and the jaw opens without hitting its own body', () => {
  const kit = kitData();
  const at = (p) => kit.blocks.find(([x, y, z]) => x === p[0] && y === p[1] && z === p[2]);
  assert.equal(at(kit.hinge.at)[3], 'mechatronics:hinge');
  assert.equal(at(kit.sensor)[3], 'mechatronics:sensor');
  assert.equal(at(kit.controller)[3], 'mechatronics:controller');
  const [[x0, y0, z0], [x1, y1, z1]] = JAW_BOX;
  const inBox = ([x, y, z]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  const jaw = kit.blocks.filter(inBox);
  assert.ok(jaw.length > 50 && jaw.length <= MAX_PART, `${jaw.length} jaw blocks`);
  const [hx, hy, hz] = HINGE.at;
  const dev = { ...newDevice('hinge', HINGE.facing), s: { ...newDevice('hinge', 'east').s, ...kit.setup.hinge } };
  dev.part = sortPart(jaw.map(([x, y, z]) => [x - hx, y - hy, z - hz]));
  const fixed = new Set(kit.blocks.filter((b) => !inBox(b)).map(([x, y, z]) => `${x},${y},${z}`));
  for (let pose = 0; pose <= kit.setup.hinge.angle; pose += 15) {
    for (const [, x, y, z] of layout(dev, pose).blocks) assert.ok(!fixed.has(`${x + hx},${y + hy},${z + hz}`), `pose ${pose} hits the body at ${x + hx},${y + hy},${z + hz}`);
  }
  // Opening lifts the tip of the snout.
  const tip = (pose) => Math.max(...layout(dev, pose).blocks.map(([, , y]) => y + hy));
  assert.ok(tip(45) > tip(0) + 4);
});

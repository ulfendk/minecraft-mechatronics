// The specs: blocks, items, recipes, texts and the kits hang together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, bedrockBlock } from '../src/blocks.mjs';
import { items, recipes } from '../src/items.mjs';
import { KITS, kitBlocks, kitData, kitDevice, sweepPoses } from '../src/kits/index.mjs';
import { langEntries, LOCALES } from '../src/lang.mjs';
import { NEVER, patternRegex, REPLACEABLE } from '../src/movable.mjs';
import { ACTUATORS, DIRS, layout, MAX_PART } from '../src/lib/pose.mjs';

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

for (const kit of KITS) {
  test(`the ${kit.id} kit: devices, links, part sizes, room, and no moving part runs into the kit itself`, () => {
    const blocks = kitBlocks(kit);
    const data = kitData(kit);
    const at = new Map(blocks.map((b) => [b.slice(0, 3).join(), b]));
    const names = new Set(kit.devices.map((d) => d.name));
    assert.equal(names.size, kit.devices.length, 'device names are unique');
    const moving = new Set();
    for (const d of kit.devices) {
      assert.equal(at.get(d.at.join())[3], `mechatronics:${d.kind}`, `${d.name} is there`);
      for (const l of d.links ?? []) assert.ok(names.has(l), `${d.name} links to ${l}`);
      if (!ACTUATORS.includes(d.kind)) continue;
      assert.ok(d.box && d.facing, `${d.name} has a box and a facing`);
      const dev = kitDevice(kit, d, blocks);
      assert.ok(dev.part.length > 0 && dev.part.length <= MAX_PART, `${d.name}: ${dev.part.length} blocks`);
      for (const [x, y, z] of dev.part) moving.add([x + d.at[0], y + d.at[1], z + d.at[2]].join());
    }
    // Every block above ground is inside the box that must be free.
    const [[x0, y0, z0], [x1, y1, z1]] = data.clear;
    for (const [x, y, z] of blocks) if (y >= 0) assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1, `${x},${y},${z} in the clear box`);
    // Buttons hang on something and sit next to a controller.
    for (const [x, y, z, id, f] of blocks) {
      if (!id.endsWith('_button')) continue;
      const d = DIRS[f];
      assert.ok(at.has([x - d[0], y - d[1], z - d[2]].join()), `button at ${x},${y},${z} hangs on a block`);
      assert.ok(Object.values(DIRS).some(([a, b, c]) => at.get([x + a, y + b, z + c].join())?.[3] === 'mechatronics:controller'), `button at ${x},${y},${z} is next to a controller`);
    }
    // Swinging, turning or sliding all the way, no part meets a block of the kit that stays put.
    const fixed = new Set(blocks.filter((b) => !moving.has(b.slice(0, 3).join()) && b[3] !== 'water').map((b) => b.slice(0, 3).join()));
    for (const d of kit.devices.filter((x) => ACTUATORS.includes(x.kind))) {
      const dev = kitDevice(kit, d, blocks);
      for (const pose of sweepPoses(dev)) {
        const l = layout(dev, pose);
        for (const [x, y, z] of [...l.blocks.map((b) => b.slice(1)), ...l.rods]) {
          const k = [x + d.at[0], y + d.at[1], z + d.at[2]].join();
          assert.ok(!fixed.has(k), `${d.name} at ${pose} hits ${k} (${at.get(k)?.[3]})`);
        }
      }
    }
  });
}

test('the shark opens its mouth, and the dragon lifts both wings', () => {
  const tip = (kit, name, pose) => {
    const d = kit.devices.find((x) => x.name === name);
    return Math.max(...layout(kitDevice(kit, d), pose).blocks.map(([, , y]) => y + d.at[1]));
  };
  const shark = KITS.find((k) => k.id === 'shark'), dragon = KITS.find((k) => k.id === 'dragon');
  assert.ok(tip(shark, 'jaw', 45) > tip(shark, 'jaw', 0) + 4);
  assert.ok(tip(dragon, 'left', 45) > tip(dragon, 'left', 0) + 4);
  assert.ok(tip(dragon, 'right', 45) > tip(dragon, 'right', 0) + 4);
});

test('every kit has an item, a recipe, texts and site views', () => {
  for (const kit of KITS) {
    const item = items.find((i) => i.id === `${kit.id}_kit`);
    assert.ok(item?.recipe, kit.id);
    assert.equal(kit.name.length, 2);
    assert.equal(kit.page.length, 2);
    assert.ok(kit.site.views.length >= 2);
    for (const v of kit.site.views) for (const name of Object.keys(v.at)) assert.ok(kit.devices.some((d) => d.name === name), `${kit.id} view names ${name}`);
  }
});

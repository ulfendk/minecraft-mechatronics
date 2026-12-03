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

test('the helmet grows with every level, and its textures fit', async () => {
  const { muncherLooks, bedrockGeometry, faceRects } = await import('../src/lib/muncher_looks.mjs');
  const { PNG } = await import('pngjs');
  const looks = muncherLooks();
  assert.equal(looks.length, LEVELS.length);
  const width = (l) => l.boxes[0].size[0];
  for (let i = 1; i < looks.length; i++) {
    assert.ok(width(looks[i]) >= width(looks[i - 1]), `level ${i} is not smaller`);
    assert.ok(looks[i].boxes.length > looks[i - 1].boxes.length, `level ${i} has more parts`);
  }
  assert.ok(width(looks[5]) > width(looks[0]));
  for (const look of looks) {
    const png = PNG.sync.read(look.png);
    assert.equal(png.width, look.width);
    assert.equal(png.height, look.height);
    // Every face is painted, and no two boxes share texels.
    const owner = new Map();
    for (const b of look.boxes) for (const [u, v, w, h] of Object.values(faceRects(b))) {
      for (let y = v; y < v + h; y++) for (let x = u; x < u + w; x++) {
        assert.ok(x < look.width && y < look.height, `level ${look.level} ${b.name} outside the texture`);
        assert.equal(png.data[(y * png.width + x) * 4 + 3], 255, `level ${look.level} ${b.name} unpainted at ${x},${y}`);
        const k = `${x},${y}`;
        assert.ok(!owner.has(k) || owner.get(k) === b.name, `level ${look.level} ${b.name} overlaps ${owner.get(k)} at ${k}`);
        owner.set(k, b.name);
      }
    }
    // Bedrock's geometry is the same boxes with y up: the shell's bottom sits just under the head (y 23).
    const geo = bedrockGeometry(look, 'geometry.test')['minecraft:geometry'][0];
    assert.equal(geo.bones[0].name, 'head');
    assert.equal(geo.bones[0].cubes[0].origin[1], 23);
    assert.equal(geo.description.texture_width, look.width);
  }
});

test('the Muncher Helmet page mentions that it grows', () => {
  const en = new Map(langEntries('en_US', { description: '', version: '0' }));
  assert.match([...en.values()].join('\n'), /helmet grows/);
});

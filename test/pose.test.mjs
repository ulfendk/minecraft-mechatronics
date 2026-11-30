// The pose maths both editions share (src/lib/pose.mjs; Pose.java is checked against it in a game test).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIR_NAMES, DIRS, layout, newDevice, nextPose, quarterTurns, rotate, rotateDir, sortPart, targetOf, cycle, SETTINGS } from '../src/lib/pose.mjs';

const plate = () => {
  const part = [];
  for (let a = -2; a <= 2; a++) for (let b = 1; b <= 4; b++) part.push([a, b, 1]);
  return sortPart(part);
};
const hinge = (f, extra = {}) => ({ ...newDevice('hinge', f), ...extra, part: plate() });

test('rotation is right-handed and exact at quarter turns', () => {
  assert.deepEqual(rotate([0, 0, -1], 'up', 90), [-1, 0, 0]); // north -> west, anticlockwise from above
  assert.deepEqual(rotate([0, 1, 0], 'east', 90), [0, 0, 1]);
  assert.deepEqual(rotate([1, 2, 3], 'south', 360), [1, 2, 3]);
  assert.equal(rotateDir('north', 'up', 1), 'west');
  assert.equal(rotateDir('north', 'down', 1), 'east');
  assert.equal(rotateDir('up', 'east', 1), 'south');
});

test('at rest every block is where it was built', () => {
  for (const f of DIR_NAMES) {
    const d = hinge(f);
    const cells = layout(d, 0).blocks.map(([i, x, y, z]) => [x, y, z].join()).sort();
    assert.deepEqual(cells, d.part.map((p) => p.slice(0, 3).join()).sort());
  }
});

test('quarter turns move every block, with nothing lost or doubled', () => {
  for (const f of DIR_NAMES) {
    for (const pose of [90, 180, 270]) {
      const d = hinge(f);
      const { blocks } = layout(d, pose);
      assert.equal(blocks.length, d.part.length, `${f} ${pose}`);
      assert.equal(new Set(blocks.map(([i]) => i)).size, d.part.length);
      for (const [i, x, y, z] of blocks) assert.deepEqual([x, y, z], rotate(d.part[i], f, pose).map((v) => Math.round(v) + 0));
      assert.equal(quarterTurns(d, pose), pose / 90);
    }
  }
});

test('between quarter turns the part has no holes and keeps its shape roughly', () => {
  const d = hinge('east');
  for (const pose of [15, 30, 45, 60]) {
    const n = layout(d, pose).blocks.length;
    assert.ok(n >= d.part.length * 0.8 && n <= d.part.length * 1.5, `${pose}: ${n} cells for ${d.part.length} blocks`);
    assert.equal(quarterTurns(d, pose), -1);
  }
});

test('nothing ever lands on the device', () => {
  const d = { ...newDevice('hinge', 'up'), part: sortPart([[1, 0, 0], [0, 1, 0], [-1, 0, 0]]) };
  for (let pose = 0; pose <= 180; pose += 15) assert.ok(layout(d, pose).blocks.every(([, x, y, z]) => x || y || z));
});

test('the direction setting turns the other way', () => {
  const a = layout(hinge('east'), 90).blocks.map(([, ...c]) => c.join()).sort();
  const b = layout(hinge('east', { s: { ...newDevice('hinge', 'east').s, direction: 1 } }), 90).blocks.map(([, ...c]) => c.join()).sort();
  assert.notDeepEqual(a, b);
});

test('a linear actuator pushes its part out on a rod', () => {
  const d = { ...newDevice('linear_actuator', 'up'), part: [[0, 1, 0]] };
  const l = layout(d, 3);
  assert.deepEqual(l.blocks, [[0, 0, 4, 0]]);
  assert.deepEqual(l.rods, [[0, 1, 0], [0, 2, 0], [0, 3, 0]]);
  assert.deepEqual(layout(d, 0).rods, []);
});

test('steps head for the target and stop on it', () => {
  const d = { ...newDevice('hinge', 'east'), active: true };
  let steps = 0;
  while (d.pose !== targetOf(d) && steps < 100) { d.pose = nextPose(d); steps++; }
  assert.equal(d.pose, 90);
  assert.equal(steps, 15); // 6° a step at normal speed
  d.active = false;
  d.pose = nextPose(d);
  assert.equal(d.pose, 84);
});

test('a spinning turntable wraps round and stops at the next quarter turn', () => {
  const d = { ...newDevice('turntable', 'up'), active: true, pose: 354 };
  d.pose = nextPose(d);
  assert.equal(d.pose, 0);
  d.pose = 100;
  d.active = false;
  assert.equal(targetOf(d), 180);
});

test('every setting cycles through its values and back', () => {
  for (const [kind, list] of Object.entries(SETTINGS)) {
    for (const s of list) {
      const settings = newDevice(kind, 'up').s;
      let v = settings[s.id];
      for (let n = 0; n < s.values.length; n++) v = cycle(kind, { ...settings, [s.id]: v }, s.id);
      assert.equal(v, settings[s.id], `${kind}.${s.id}`);
    }
  }
  assert.ok(DIRS);
});

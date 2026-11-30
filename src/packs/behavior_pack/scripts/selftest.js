import { BlockPermutation, ItemStack, system, world } from '@minecraft/server';
import { ITEMS } from './data.js';
import { deviceAt, setActive, trigger } from './devices.js';
import { buildShark } from './kit.js';
import { getDevice } from './store.js';
import { NS } from './util.js';

/**
 * Used by tools/bds-test.sh (in a flat world, high up in the air so nothing touches the ground):
 * a hinge swings an arm when powered with redstone and swings it back, a linear actuator pushes
 * a block out on its rod, a hinge stops at a block in its way, and the shark kit builds a shark
 * whose jaw opens and snaps shut when its controller runs.
 */
export function selfTest() {
  const dim = world.getDimension('overworld');
  const fails = [];
  const check = (ok, what) => { if (!ok) fails.push(what); };
  const set = (p, id, states) => {
    const b = dim.getBlock(p);
    if (states) b.setPermutation(BlockPermutation.resolve(id, states));
    else b.setType(id);
    return b;
  };
  const is = (p, id) => dim.getBlock(p)?.typeId === id;
  for (const id of ITEMS) {
    try { new ItemStack(id, 1); } catch { fails.push(`item ${id}`); }
  }

  // A: hinge facing east with a three block arm standing on its front block, powered by a redstone block.
  const hinge = set({ x: 10, y: -50, z: 10 }, `${NS}:hinge`, { 'minecraft:block_face': 'west' });
  for (let y = -50; y <= -48; y++) set({ x: 11, y, z: 10 }, 'minecraft:stone');
  set({ x: 9, y: -50, z: 10 }, 'minecraft:redstone_block');
  const a = deviceAt(hinge);
  check(a?.dev.f === 'east', `hinge faces east (got ${a?.dev.f})`);

  // B: linear actuator pointing up with a block on it.
  const slider = set({ x: 20, y: -50, z: 10 }, `${NS}:linear_actuator`, { 'minecraft:block_face': 'down' });
  set({ x: 20, y: -49, z: 10 }, 'minecraft:gold_block');
  const b = deviceAt(slider);
  setActive(b.key, b.dev, true);

  // C: hinge whose arm would swing into bedrock.
  const blocked = set({ x: 30, y: -50, z: 10 }, `${NS}:hinge`, { 'minecraft:block_face': 'west' });
  set({ x: 31, y: -50, z: 10 }, 'minecraft:stone');
  set({ x: 31, y: -49, z: 10 }, 'minecraft:stone');
  set({ x: 31, y: -49, z: 11 }, 'minecraft:bedrock');
  const c = deviceAt(blocked);
  setActive(c.key, c.dev, true);

  // D: the shark.
  const shark = buildShark(dim, { x: 40, y: -60, z: 40 }, 'south');
  check(!!shark, 'shark kit has room');

  system.runTimeout(() => {
    check(getDevice(a.key)?.pose === 90, `hinge swung to 90 (pose ${getDevice(a.key)?.pose})`);
    check(is({ x: 11, y: -50, z: 11 }, 'minecraft:stone') && is({ x: 11, y: -50, z: 12 }, 'minecraft:stone'), 'arm lies along south');
    check(is({ x: 11, y: -49, z: 10 }, 'minecraft:air'), 'arm left its old place');
    check(getDevice(b.key)?.pose === 3, `actuator pushed out 3 (pose ${getDevice(b.key)?.pose})`);
    check(is({ x: 20, y: -46, z: 10 }, 'minecraft:gold_block'), 'block pushed up 3');
    check(is({ x: 20, y: -48, z: 10 }, `${NS}:actuator_rod`), 'rod behind it');
    check(getDevice(c.key)?.stuck === true, 'hinge stops at bedrock');
    check(is({ x: 31, y: -49, z: 10 }, 'minecraft:stone'), 'stopped arm stays whole');
    if (shark) {
      check(getDevice(shark.hingeKey)?.pose === 45, `shark jaw open (pose ${getDevice(shark.hingeKey)?.pose})`);
      trigger(shark.ctrlKey, getDevice(shark.ctrlKey));
    }
    dim.getBlock({ x: 9, y: -50, z: 10 }).setType('minecraft:air');
  }, 60);
  system.runTimeout(() => {
    if (shark) check(getDevice(shark.hingeKey)?.pose === 0, `shark jaw snapped shut (pose ${getDevice(shark.hingeKey)?.pose})`);
  }, 74);
  system.runTimeout(() => {
    check(getDevice(a.key)?.pose === 0, 'hinge swung back without redstone');
    check(is({ x: 11, y: -48, z: 10 }, 'minecraft:stone') && is({ x: 11, y: -50, z: 12 }, 'minecraft:air'), 'arm back exactly as built');
    check(getDevice(a.key)?.part === null, 'part forgotten at rest');
    if (shark) check(getDevice(shark.hingeKey)?.pose === 45, `shark jaw open again (pose ${getDevice(shark.hingeKey)?.pose})`);
    console.log(fails.length ? `[Mechatronics] selftest FAIL: ${fails.join('; ')}` : '[Mechatronics] selftest PASS');
  }, 130);
}

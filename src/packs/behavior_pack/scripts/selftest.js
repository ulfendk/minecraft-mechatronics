import { BlockPermutation, ItemStack, system, world } from '@minecraft/server';
import { HELMETS, ITEMS, KITS } from './data.js';
import { deviceAt, setActive, trigger } from './devices.js';
import { buildKit, frame } from './kit.js';
import { ACTUATORS, isSpin } from './pose.js';
import { getDevice } from './store.js';
import { eatBlock } from './muncher.js';
import { foodOf, levelOf, toNext, xpOf } from './muncher_rules.js';
import { NS } from './util.js';

/**
 * Used by tools/bds-test.sh (in a flat world, high up in the air so nothing touches the ground):
 * a hinge swings an arm when powered with redstone and swings it back, a linear actuator pushes
 * a block out on its rod, a hinge stops at a block in its way, and every kit builds, moves when
 * its controller runs (or by itself), and comes back to rest exactly as built.
 */
export function selfTest(only = '') {
  const wanted = only ? only.split(',') : undefined;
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
  // Every look of the Muncher Helmet is a wearable helmet that wears out.
  for (const id of HELMETS) {
    try {
      // (Its numbers can't be read on an item outside an inventory, so just that it has one.)
      check(new ItemStack(id, 1).hasComponent('minecraft:durability'), `${id} wears out`);
    } catch (e) { fails.push(`helmet ${id}: ${e}`); }
  }

  // The Muncher Helmet's rules, and eating a block.
  check(levelOf(0) === 0 && levelOf(49) === 0 && levelOf(50) === 1 && levelOf(2500) === 5 && toNext(49) === 1, 'muncher levels');
  check(foodOf('minecraft:melon_block') === 4 && foodOf('minecraft:stone') === 0.25, 'muncher food');
  check(xpOf('minecraft:diamond_ore') === 5 && xpOf('minecraft:stone') === 0, 'muncher xp');
  const meal = set({ x: 0, y: -50, z: 0 }, 'minecraft:hay_block');
  const ate = eatBlock(dim, meal);
  check(ate?.food === 4 && is({ x: 0, y: -50, z: 0 }, 'minecraft:air'), `helmet eats hay (${JSON.stringify(ate)})`);
  const rock = set({ x: 1, y: -50, z: 0 }, 'minecraft:bedrock');
  check(eatBlock(dim, rock) === undefined && is({ x: 1, y: -50, z: 0 }, 'minecraft:bedrock'), 'helmet does not eat bedrock');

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

  // D: every kit, side by side (inside the ticking area), facing south, one every few ticks.
  const kits = [];
  KITS.filter((kit) => !wanted || wanted.includes(kit.id)).forEach((kit, n) => system.runTimeout(() => {
    const base = { x: -48 + (n % 4) * 32, y: -40, z: n < 4 ? -62 : 2 };
    const t0 = Date.now();
    const keys = buildKit(dim, kit, base, 'south');
    console.log(`[Mechatronics] selftest built ${kit.id}: ${keys ? 'ok' : 'no room'} in ${Date.now() - t0} ms`);
    check(!!keys, `${kit.id} kit has room`);
    if (!keys) return undefined;
    // What is in each actuator's box, to compare once it is back at rest.
    const { toWorld } = frame(base, 'south');
    const snap = (d) => {
      const out = [];
      const [[x0, y0, z0], [x1, y1, z1]] = d.box;
      for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push(dim.getBlock(toWorld([x, y, z]))?.typeId);
      return out.join();
    };
    const actuators = kit.devices.filter((d) => ACTUATORS.includes(d.kind));
    kits.push({ kit, keys, snap, actuators, before: Object.fromEntries(actuators.map((d) => [d.name, snap(d)])), most: {} });
  }, 1 + n * 4));
  const found = () => kits.find((k) => k.kit.id === 'shark');
  const others = () => kits.filter((k) => k.kit.id !== 'shark');
  const watch = system.runInterval(() => {
    for (const k of kits) for (const d of k.actuators) k.most[d.name] = Math.max(k.most[d.name] ?? 0, getDevice(k.keys[d.name])?.pose ?? 0);
  }, 1);
  // Start every kit: its first controller (with a sensor, that is the one the sensor starts).
  const start = (k) => {
    const c = k.kit.devices.find((d) => d.kind === 'controller');
    if (c) trigger(k.keys[c.name], getDevice(k.keys[c.name]));
  };
  system.runTimeout(() => others().filter((k) => !k.kit.devices.some((d) => d.active)).forEach(start), 45);
  system.runTimeout(() => {
    for (const k of others()) {
      for (const d of k.actuators) {
        const dev = getDevice(k.keys[d.name]);
        if (k.kit.devices.find((c) => c.kind === 'controller')?.setup.program === 'bite3') continue; // flaps and is done
        if (isSpin(dev)) check(dev.active && dev.pose !== 0, `${k.kit.id} ${d.name} turning (pose ${dev.pose})`);
        else {
          const want = d.kind === 'linear_actuator' ? d.setup.distance : d.setup.angle;
          check(dev.pose === want, `${k.kit.id} ${d.name} moved to ${want} (pose ${dev.pose}${dev.stuck ? ', stuck' : ''})`);
        }
      }
      // And back: the same controller again, or switch the windmill off.
      if (k.kit.devices.some((d) => d.active)) for (const d of k.actuators) setActive(k.keys[d.name], getDevice(k.keys[d.name]), false);
      else if (k.kit.devices.find((c) => c.kind === 'controller')?.setup.program !== 'bite3') start(k);
    }
  }, 145);
  system.runTimeout(() => {
    system.clearRun(watch);
    for (const k of others()) {
      for (const d of k.actuators) {
        const dev = getDevice(k.keys[d.name]);
        check(k.most[d.name] > 0, `${k.kit.id} ${d.name} moved at all`);
        if (isSpin(dev)) check(!dev.active && dev.pose % 90 === 0, `${k.kit.id} ${d.name} stopped on a quarter turn (pose ${dev.pose})`);
        else check(dev.pose === 0, `${k.kit.id} ${d.name} back at rest (pose ${dev.pose})`);
        if (dev.pose === 0) check(k.snap(d) === k.before[d.name], `${k.kit.id} ${d.name} back exactly as built`);
      }
    }
  }, 255);

  system.runTimeout(() => {
    check(getDevice(a.key)?.pose === 90, `hinge swung to 90 (pose ${getDevice(a.key)?.pose})`);
    check(is({ x: 11, y: -50, z: 11 }, 'minecraft:stone') && is({ x: 11, y: -50, z: 12 }, 'minecraft:stone'), 'arm lies along south');
    check(is({ x: 11, y: -49, z: 10 }, 'minecraft:air'), 'arm left its old place');
    check(getDevice(b.key)?.pose === 3, `actuator pushed out 3 (pose ${getDevice(b.key)?.pose})`);
    check(is({ x: 20, y: -46, z: 10 }, 'minecraft:gold_block'), 'block pushed up 3');
    check(is({ x: 20, y: -48, z: 10 }, `${NS}:actuator_rod`), 'rod behind it');
    check(getDevice(c.key)?.stuck === true, 'hinge stops at bedrock');
    check(is({ x: 31, y: -49, z: 10 }, 'minecraft:stone'), 'stopped arm stays whole');
    const shark = found();
    if (shark) {
      check(getDevice(shark.keys.jaw)?.pose === 45, `shark jaw open (pose ${getDevice(shark.keys.jaw)?.pose})`);
      trigger(shark.keys.controller, getDevice(shark.keys.controller));
    }
    dim.getBlock({ x: 9, y: -50, z: 10 }).setType('minecraft:air');
  }, 60);
  system.runTimeout(() => {
    const shark = found();
    if (shark) check(getDevice(shark.keys.jaw)?.pose === 0, `shark jaw snapped shut (pose ${getDevice(shark.keys.jaw)?.pose})`);
  }, 74);
  system.runTimeout(() => {
    check(getDevice(a.key)?.pose === 0, 'hinge swung back without redstone');
    check(is({ x: 11, y: -48, z: 10 }, 'minecraft:stone') && is({ x: 11, y: -50, z: 12 }, 'minecraft:air'), 'arm back exactly as built');
    check(getDevice(a.key)?.part === null, 'part forgotten at rest');
    const shark = found();
    if (shark) check(getDevice(shark.keys.jaw)?.pose === 45, `shark jaw open again (pose ${getDevice(shark.keys.jaw)?.pose})`);
  }, 130);
  system.runTimeout(() => {
    console.log(fails.length ? `[Mechatronics] selftest FAIL: ${fails.join('; ')}` : '[Mechatronics] selftest PASS');
  }, 265);
}

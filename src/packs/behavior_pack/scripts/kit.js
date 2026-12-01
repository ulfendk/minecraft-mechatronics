// The kits: builds one from KITS (src/kits/), turned to face away from the player, and wires it up.
import { BlockPermutation } from '@minecraft/server';
import { KITS } from './data.js';
import { movable, replaceable } from './motion.js';
import { newDevice } from './pose.js';
import { putDevice } from './store.js';
import { blockAt, keyOf, NS } from './util.js';

const VEC = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const NAME = (v) => Object.keys(VEC).find((n) => VEC[n][0] === v[0] && VEC[n][2] === v[2]);
const OPP = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' };
/** Bedrock's facing_direction for buttons and the like. */
const FACING_DIRECTION = { down: 0, up: 1, north: 2, south: 3, west: 4, east: 5 };

export const kitById = (id) => KITS.find((k) => k.id === id || k.item === id);

/** Local (x across, y up, z away from the player) to world, for a kit facing `forward`. */
export function frame(base, forward) {
  const f = VEC[forward];
  const r = [f[2], 0, -f[0]]; // up x forward, so local axes stay right-handed
  const toWorld = ([x, y, z]) => ({ x: base.x + x * r[0] + z * f[0], y: base.y + y, z: base.z + x * r[2] + z * f[2] });
  const neg = (v) => v.map((c) => -c);
  const dir = (d) => (d === 'up' || d === 'down' ? d : NAME({ east: r, west: neg(r), south: f, north: neg(f) }[d]));
  return { toWorld, dir };
}

/** Is there room for the kit? Above ground its whole box must be free; below, its own cells must be diggable. */
export function hasRoom(dim, kit, base, forward) {
  const { toWorld } = frame(base, forward);
  const [[x0, y0, z0], [x1, y1, z1]] = kit.clear;
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) if (!replaceable(blockAt(dim, toWorld([x, y, z])))) return false;
  for (const [x, y, z] of kit.blocks) {
    if (y >= 0) continue;
    const b = blockAt(dim, toWorld([x, y, z]));
    if (!replaceable(b) && !movable(b)) return false;
  }
  return true;
}

function place(b, id, face, dir) {
  const typeId = id.includes(':') ? id : `minecraft:${id}`;
  if (id === `${NS}:shark_tooth`) b.setPermutation(BlockPermutation.resolve(typeId, { 'minecraft:block_face': face }));
  else if (face && id.startsWith(`${NS}:`)) b.setPermutation(BlockPermutation.resolve(typeId, { 'minecraft:block_face': OPP[dir(face)] }));
  else if (face && id.endsWith('_button')) b.setPermutation(BlockPermutation.resolve(typeId, { facing_direction: FACING_DIRECTION[dir(face)] }));
  else b.setType(typeId);
}

/**
 * Builds a kit and sets up its devices. Returns { name: key } for its devices, or undefined
 * (building nothing) when there is no room.
 */
export function buildKit(dim, kit, base, forward) {
  if (!hasRoom(dim, kit, base, forward)) return undefined;
  const { toWorld, dir } = frame(base, forward);
  // Buttons and the like last, once what they hang on is there.
  const late = (b) => b[3].endsWith('_button') || b[3] === 'lantern';
  for (const [x, y, z, id, face] of [...kit.blocks.filter((b) => !late(b)), ...kit.blocks.filter(late)]) {
    const b = blockAt(dim, toWorld([x, y, z]));
    try {
      place(b, id, face, dir);
    } catch (e) {
      console.warn(`[Mechatronics] kit ${kit.id}: could not place ${id}: ${e}`);
    }
  }
  const keys = Object.fromEntries(kit.devices.map((d) => [d.name, keyOf(dim.id, toWorld(d.at))]));
  for (const d of kit.devices) {
    const pos = toWorld(d.at);
    const dev = newDevice(d.kind, d.facing ? dir(d.facing) : 'up');
    Object.assign(dev.s, d.setup);
    if (d.box) {
      const [c0, c1] = d.box.map(toWorld);
      dev.box = [
        Math.min(c0.x, c1.x) - pos.x, Math.min(c0.y, c1.y) - pos.y, Math.min(c0.z, c1.z) - pos.z,
        Math.max(c0.x, c1.x) - pos.x, Math.max(c0.y, c1.y) - pos.y, Math.max(c0.z, c1.z) - pos.z,
      ];
    }
    dev.active = d.active;
    dev.links = d.links.map((n) => keys[n]);
    putDevice(keys[d.name], dev);
  }
  dim.playSound('random.anvil_use', toWorld(kit.devices[0].at), { volume: 0.8, pitch: 0.7 });
  return keys;
}

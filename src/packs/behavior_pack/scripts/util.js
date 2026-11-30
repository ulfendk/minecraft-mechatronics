import { world } from '@minecraft/server';
import { DEVICE_BLOCKS } from './data.js';
import { DIRS } from './pose.js';

export const NS = 'mechatronics';

/** A device is known by its dimension and position: "minecraft:overworld|x|y|z". */
export const keyOf = (dimId, p) => `${dimId}|${p.x}|${p.y}|${p.z}`;
export function parseKey(key) {
  const [dim, x, y, z] = key.split('|');
  return { dim, pos: { x: Number(x), y: Number(y), z: Number(z) } };
}

export const add = (p, [x, y, z]) => ({ x: p.x + x, y: p.y + y, z: p.z + z });
export const centre = (p) => ({ x: p.x + 0.5, y: p.y + 0.5, z: p.z + 0.5 });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The block at a position, or undefined when the chunk is not loaded. */
export function blockAt(dim, p) {
  try {
    return dim.getBlock(p);
  } catch {
    return undefined;
  }
}

export function dimension(id) {
  try {
    return world.getDimension(id);
  } catch {
    return undefined;
  }
}

/** The kind of device a block is (hinge, controller, ...) or undefined. */
export const deviceKind = (typeId) => (typeId?.startsWith(`${NS}:`) ? DEVICE_BLOCKS[typeId.slice(NS.length + 1)] : undefined);

/** Which way an actuator's front faces: the opposite of the face it was placed on. */
const OPP = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' };
export function frontOf(block) {
  try {
    const face = block.permutation.getState('minecraft:block_face');
    return face ? OPP[face] : 'north';
  } catch {
    return 'north';
  }
}

export const dirVec = (name) => DIRS[name];

export function actionBar(player, key, args = []) {
  try {
    player.onScreenDisplay.setActionBar({ rawtext: [{ translate: key, with: { rawtext: args.map((a) => (typeof a === 'object' ? a : { text: String(a) })) } }] });
  } catch {}
}

/** The translated text of a setting value (as rawtext). */
export const valueText = (id, v) => ({ translate: `${NS}.value.${id}.${v}` });
export const settingText = (id) => ({ translate: `${NS}.setting.${id}` });
export const nameText = (kind) => ({ translate: `tile.${NS}:${kind}.name` });

/** Nearest cardinal direction a yaw (Bedrock degrees) looks along. */
export function cardinal(yaw) {
  const q = ((Math.round(yaw / 90) % 4) + 4) % 4;
  return ['south', 'west', 'north', 'east'][q];
}

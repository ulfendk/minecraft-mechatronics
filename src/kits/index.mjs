// The kits: ready-made builds with their mechatronics wired up. Both editions build them from
// kitData() (tools/build.mjs writes it for the Bedrock scripts and for the Java mod).
//
// Local coordinates: x across, y up (0 is the first layer above the ground; below 0 is dug into
// it), z away from the player who uses the kit. Facings ('north' = towards the player, 'east' =
// +x and so on) are turned with the kit.
import { NS } from '../lib/constants.mjs';
import { ACTUATORS, defaults, isRotary, layout, newDevice, sortPart } from '../lib/pose.mjs';
import { shark } from './shark.mjs';
import { drawbridge } from './drawbridge.mjs';
import { swing_bridge } from './swing_bridge.mjs';
import { elevator } from './elevator.mjs';
import { windmill } from './windmill.mjs';
import { carousel } from './carousel.mjs';
import { dragon } from './dragon.mjs';
import { vault } from './vault.mjs';

export const KITS = [shark, drawbridge, swing_bridge, elevator, windmill, carousel, dragon, vault];

/** Blocks that never come along with a moving part, so a kit's box leaves them out. */
const STAYS = new Set(['water', 'air']);

const inBox = ([[x0, y0, z0], [x1, y1, z1]], [x, y, z]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;

/** Every block of a kit, the device blocks included, as [x, y, z, id, facing?]. */
export function kitBlocks(kit) {
  const cells = new Map(kit.blocks.map((b) => [`${b[0]},${b[1]},${b[2]}`, b]));
  for (const d of kit.devices) {
    const id = `${NS}:${d.kind}`;
    cells.set(d.at.join(','), ACTUATORS.includes(d.kind) ? [...d.at, id, d.facing] : [...d.at, id]);
  }
  return [...cells.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
}

/** A device record for one of a kit's actuators, with its part taken from the kit's blocks (local frame). */
export function kitDevice(kit, d, blocks = kitBlocks(kit)) {
  const dev = newDevice(d.kind, d.facing ?? 'up');
  Object.assign(dev.s, d.setup ?? {});
  if (ACTUATORS.includes(d.kind)) {
    dev.part = sortPart(blocks
      .filter((b) => inBox(d.box, b) && !STAYS.has(b[3]) && !(b[0] === d.at[0] && b[1] === d.at[1] && b[2] === d.at[2]))
      .map(([x, y, z, id, f]) => [x - d.at[0], y - d.at[1], z - d.at[2], id, f]));
  }
  return dev;
}

/** The poses an actuator passes through on its way out (and back). */
export function sweepPoses(dev) {
  if (!isRotary(dev.k)) return Array.from({ length: dev.s.distance + 1 }, (_, i) => i);
  const end = dev.s.angle === 360 ? 357 : dev.s.angle;
  const out = [];
  for (let p = 0; p <= end; p += 3) out.push(p);
  if (out[out.length - 1] !== end) out.push(end);
  return out;
}

/** Cells (local) a kit's moving parts pass through, rods included. */
export function sweptCells(kit, blocks = kitBlocks(kit)) {
  const cells = new Set();
  for (const d of kit.devices) {
    if (!ACTUATORS.includes(d.kind)) continue;
    const dev = kitDevice(kit, d, blocks);
    for (const pose of sweepPoses(dev)) {
      const l = layout(dev, pose);
      for (const [, x, y, z] of l.blocks) cells.add(`${x + d.at[0]},${y + d.at[1]},${z + d.at[2]}`);
      for (const [x, y, z] of l.rods) cells.add(`${x + d.at[0]},${y + d.at[1]},${z + d.at[2]}`);
    }
  }
  return [...cells].map((k) => k.split(',').map(Number));
}

/** Everything both editions need to build a kit. */
export function kitData(kit) {
  const blocks = kitBlocks(kit);
  const all = [...blocks.map((b) => b.slice(0, 3)), ...sweptCells(kit, blocks)];
  const lo = [0, 1, 2].map((i) => Math.min(...all.map((c) => c[i])));
  const hi = [0, 1, 2].map((i) => Math.max(...all.map((c) => c[i])));
  // Above ground the whole box must be free; below ground only the kit's own cells are dug out.
  const clear = [[lo[0], Math.max(0, lo[1]), lo[2]], hi];
  return {
    id: kit.id,
    item: `${kit.id}_kit`,
    blocks,
    devices: kit.devices.map((d) => ({ name: d.name, kind: d.kind, at: d.at, facing: d.facing ?? null, box: d.box ?? null, setup: { ...defaults(d.kind), ...d.setup }, active: !!d.active, links: d.links ?? [] })),
    clear,
    size: `${hi[0] - lo[0] + 1} x ${hi[1] - lo[1] + 1} x ${hi[2] - lo[2] + 1}`,
  };
}

export const kitsData = () => KITS.map(kitData);

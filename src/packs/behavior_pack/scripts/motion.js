// Taking a moving part from the world, and putting it down at each pose (Bedrock moves real
// blocks a step at a time; the Java edition animates the same steps smoothly).
import { BlockPermutation, system } from '@minecraft/server';
import { NEVER, REPLACEABLE } from './data.js';
import { BITE_DAMAGE, DIRS, isRotary, layout, MAX_BOX, MAX_PART, movePoint, quarterTurns, rotateDir, sortPart } from './pose.js';
import { add, blockAt, NS } from './util.js';

const bare = (typeId) => (typeId.startsWith('minecraft:') ? typeId.slice(10) : typeId);

/** May this block be part of a moving part? */
export function movable(block) {
  if (!block || block.isAir || block.isLiquid) return false;
  const id = block.typeId;
  if (id.startsWith(`${NS}:`) && !['shark_tooth', 'steel_plate', 'hazard_plate'].includes(id.slice(NS.length + 1))) return false;
  if (NEVER.test(bare(id))) return false;
  try {
    if (block.getComponent('minecraft:inventory')) return false;
  } catch {}
  return true;
}

/** May a part move into this cell? */
export function replaceable(block) {
  if (!block) return false;
  return block.isAir || block.isLiquid || REPLACEABLE.test(bare(block.typeId));
}

/**
 * Takes the moving part of an actuator from the world (at rest): the blocks in its box, or the
 * blocks attached to its front. Returns undefined when it is too big.
 */
export function assemble(dim, pos, dev) {
  const part = [];
  const take = (dx, dy, dz) => {
    const b = blockAt(dim, add(pos, [dx, dy, dz]));
    if (!movable(b)) return false;
    part.push([dx, dy, dz, b.typeId, b.permutation.getAllStates()]);
    return true;
  };
  if (dev.box) {
    const [x0, y0, z0, x1, y1, z1] = dev.box;
    if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > MAX_BOX) return undefined;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      if (x === 0 && y === 0 && z === 0) continue;
      take(x, y, z);
      if (part.length > MAX_PART) return undefined;
    }
  } else {
    const [fx, fy, fz] = DIRS[dev.f];
    const seen = new Set(['0,0,0']);
    const queue = [[fx, fy, fz]];
    seen.add(`${fx},${fy},${fz}`);
    while (queue.length) {
      const [x, y, z] = queue.shift();
      if (!take(x, y, z)) continue;
      if (part.length > MAX_PART) return undefined;
      for (const [dx, dy, dz] of Object.values(DIRS)) {
        const k = `${x + dx},${y + dy},${z + dz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push([x + dx, y + dy, z + dz]);
      }
    }
  }
  return sortPart(part);
}

// ---------------------------------------------------------------- block states

const FACING_INT = ['down', 'up', 'north', 'south', 'west', 'east'];
const DIRECTION_INT = ['south', 'west', 'north', 'east'];
const WEIRDO_INT = ['east', 'west', 'south', 'north'];
const AXIS_DIR = { x: 'east', y: 'up', z: 'south' };
const DIR_AXIS = { east: 'x', west: 'x', up: 'y', down: 'y', south: 'z', north: 'z' };

/** Block states turned by q quarter turns about the axis (only at whole quarter turns). */
export function turnStates(states, axis, q) {
  if (q <= 0) return states;
  const vertical = axis === 'up' || axis === 'down';
  const out = { ...states };
  for (const [name, v] of Object.entries(states)) {
    if (name === 'minecraft:facing_direction' || name === 'minecraft:block_face') out[name] = rotateDir(v, axis, q);
    else if (name === 'minecraft:cardinal_direction' && vertical) out[name] = rotateDir(v, axis, q);
    else if (name === 'facing_direction' && typeof v === 'number') out[name] = FACING_INT.indexOf(rotateDir(FACING_INT[v], axis, q));
    else if (name === 'pillar_axis') out[name] = DIR_AXIS[rotateDir(AXIS_DIR[v], axis, q)];
    else if (name === 'direction' && vertical && typeof v === 'number' && v < 4) out[name] = DIRECTION_INT.indexOf(rotateDir(DIRECTION_INT[v], axis, q));
    else if (name === 'weirdo_direction' && vertical) out[name] = WEIRDO_INT.indexOf(rotateDir(WEIRDO_INT[v], axis, q));
  }
  return out;
}

function setBlock(block, typeId, states) {
  try {
    block.setPermutation(BlockPermutation.resolve(typeId, states));
  } catch {
    try {
      block.setType(typeId);
    } catch {}
  }
}

const ROD = `${NS}:actuator_rod`;
const k3 = (x, y, z) => `${x},${y},${z}`;

/**
 * Moves an actuator's part from one pose to the next. Returns false (and changes nothing) when
 * a block that is not part of it is in the way.
 */
export function applyPose(dim, pos, dev, from, to) {
  const before = layout(dev, from);
  const after = layout(dev, to);
  const old = new Map();
  for (const [i, x, y, z] of before.blocks) {
    // Someone broke or replaced this block while it was away from rest: it is no longer part of it.
    const b = blockAt(dim, add(pos, [x, y, z]));
    if (b && b.typeId !== dev.part[i][3]) {
      dev.part[i] = null;
      continue;
    }
    old.set(k3(x, y, z), i);
  }
  for (const [x, y, z] of before.rods) old.set(k3(x, y, z), -1);

  const target = [...after.blocks.filter(([i]) => dev.part[i]), ...after.rods.map((r) => [-1, ...r])];
  for (const [, x, y, z] of target) {
    if (old.has(k3(x, y, z))) continue;
    const b = blockAt(dim, add(pos, [x, y, z]));
    if (!replaceable(b)) return false;
  }

  const q = quarterTurns(dev, to);
  const qBefore = quarterTurns(dev, from);
  const axis = DIRS[dev.f][0] ? 'x' : DIRS[dev.f][1] ? 'y' : 'z';
  const placed = new Set();
  for (const [i, x, y, z] of target) {
    const k = k3(x, y, z);
    placed.add(k);
    const b = blockAt(dim, add(pos, [x, y, z]));
    if (!b) continue;
    if (i < 0) {
      if (b.typeId !== ROD) setBlock(b, ROD, { [`${NS}:axis`]: axis });
      continue;
    }
    if (old.get(k) === i && q === qBefore) continue;
    const [, , , typeId, states] = dev.part[i];
    setBlock(b, typeId, isRotary(dev.k) ? turnStates(states, dev.f, q) : states);
  }
  for (const [k] of old) {
    if (placed.has(k)) continue;
    const [x, y, z] = k.split(',').map(Number);
    const b = blockAt(dim, add(pos, [x, y, z]));
    if (b) b.setType('minecraft:air');
  }
  return true;
}

/** The cells (offsets from the device) a part fills at a pose. */
export function cellsAt(dev, pose) {
  const out = new Set();
  const l = layout(dev, pose);
  for (const [, x, y, z] of l.blocks) out.add(k3(x, y, z));
  for (const [x, y, z] of l.rods) out.add(k3(x, y, z));
  return out;
}

// ---------------------------------------------------------------- entities

/**
 * Carries entities standing on the part along with it, pushes entities out of cells it moves
 * into, and bites (once per motion) those it closes on.
 */
export function moveEntities(dim, pos, dev, from, to, bitten, bite) {
  const before = cellsAt(dev, from);
  const after = cellsAt(dev, to);
  if (!before.size && !after.size) return;
  let reach = 2;
  for (const k of [...before, ...after]) reach = Math.max(reach, ...k.split(',').map((n) => Math.abs(Number(n)) + 2));
  const c = { x: pos.x + 0.5, y: pos.y + 0.5, z: pos.z + 0.5 };
  let entities;
  try {
    entities = dim.getEntities({ location: c, maxDistance: reach * 1.8 });
  } catch {
    return;
  }
  for (const e of entities) {
    if (!e.isValid || e.typeId === 'minecraft:item') continue;
    let loc;
    try { loc = e.location; } catch { continue; }
    const rel = { x: loc.x - pos.x, y: loc.y - pos.y, z: loc.z - pos.z };
    const under = k3(Math.floor(rel.x), Math.floor(rel.y - 0.05), Math.floor(rel.z));
    if (before.has(under) && !before.has(k3(Math.floor(rel.x), Math.floor(rel.y + 0.1), Math.floor(rel.z)))) {
      // Riding on the part: move with it.
      const p0 = [rel.x - 0.5, rel.y - 0.5, rel.z - 0.5];
      let p1;
      if (isRotary(dev.k)) {
        p1 = movePoint(dev, p0, to - from);
      } else {
        const d = DIRS[dev.f];
        const n = Math.round(to) - Math.round(from);
        p1 = [p0[0] + d[0] * n, p0[1] + d[1] * n, p0[2] + d[2] * n];
      }
      try {
        e.teleport({ x: pos.x + p1[0] + 0.5, y: pos.y + p1[1] + 0.55, z: pos.z + p1[2] + 0.5 }, { keepVelocity: false });
      } catch {}
      continue;
    }
    // In the way: push up out of the new cells, and bite.
    const h = entityHeight(e);
    const cellsOf = (yOff, grow) => {
      const out = [];
      for (let x = Math.floor(rel.x - 0.3 - grow); x <= Math.floor(rel.x + 0.3 + grow); x++)
        for (let y = Math.floor(rel.y + yOff - grow); y <= Math.floor(rel.y + yOff + h + grow - 0.01); y++)
          for (let z = Math.floor(rel.z - 0.3 - grow); z <= Math.floor(rel.z + 0.3 + grow); z++) out.push(k3(x, y, z));
      return out;
    };
    const fresh = (k) => after.has(k) && !before.has(k);
    // Only a part heading back to rest "closes" on someone (jaws, doors, a lift coming down).
    const closing = Math.abs(to) < Math.abs(from);
    if (bite && closing && !bitten.has(e.id) && cellsOf(0, 0.5).some(fresh)) {
      bitten.add(e.id);
      system.run(() => {
        try { e.applyDamage(BITE_DAMAGE); } catch {}
      });
    }
    if (cellsOf(0, 0).some((k) => after.has(k))) {
      let lift = 1;
      while (lift < 12 && cellsOf(lift, 0).some((k) => after.has(k))) lift++;
      try {
        e.teleport({ x: loc.x, y: loc.y + lift, z: loc.z }, { keepVelocity: false });
      } catch {}
    }
  }
}

function entityHeight(e) {
  try {
    return Math.max(0.5, e.getHeadLocation().y - e.location.y + 0.2);
  } catch {
    return 1.8;
  }
}

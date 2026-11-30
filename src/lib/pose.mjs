// The rules every device follows, shared by the build (tests, fixtures) and the Bedrock
// scripts (copied to scripts/pose.js). dk.ulfen.mechatronics.motion.Pose mirrors it on Java,
// and a game test checks both give the same cells (pose_fixtures.json).
//
// A moving part is stored as offsets from the actuator block, taken when it starts moving
// from rest. Every pose is computed from that stored original, so going back to rest always
// gives the build back exactly as it was.

export const DIRS = {
  down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0],
};
export const DIR_NAMES = Object.keys(DIRS);
export const OPPOSITE = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' };

/** Kinds of device and the settings the wrench cycles through (the first value is the default unless `def`). */
export const SETTINGS = {
  hinge: [
    { id: 'angle', values: [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180], def: 90 },
    { id: 'direction', values: [0, 1], def: 0 },
    { id: 'speed', values: [1, 2, 3, 4], def: 2 },
  ],
  turntable: [
    { id: 'angle', values: [90, 180, 270, 360], def: 360 },
    { id: 'direction', values: [0, 1], def: 0 },
    { id: 'speed', values: [1, 2, 3, 4], def: 2 },
  ],
  linear_actuator: [
    { id: 'distance', values: [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14, 16], def: 3 },
    { id: 'speed', values: [1, 2, 3, 4], def: 2 },
  ],
  controller: [
    { id: 'program', values: ['toggle', 'pulse', 'bite3', 'loop'], def: 'pulse' },
    { id: 'wait', values: [0, 5, 10, 20, 40, 80], def: 10 },
    { id: 'stagger', values: [0, 2, 5, 10, 20], def: 0 },
  ],
  sensor: [
    { id: 'range', values: [2, 3, 4, 5, 6, 8, 10, 12], def: 5 },
    { id: 'target', values: ['players', 'mobs', 'all'], def: 'players' },
  ],
};
export const ACTUATORS = ['hinge', 'turntable', 'linear_actuator'];
export const DEVICES = Object.keys(SETTINGS);

/** Degrees (hinge, turntable) or blocks (linear actuator) per step, by speed setting. */
export const SPEEDS = { rotate: [3, 6, 10, 15], slide: [0.125, 0.25, 0.5, 1] };
/** A step every STEP_TICKS game ticks (both editions). */
export const STEP_TICKS = 2;
/** At most this many blocks in one moving part. */
export const MAX_PART = 512;
/** A selected box may hold at most this many cells. */
export const MAX_BOX = 32768;
/** Links reach this far (blocks). */
export const LINK_RANGE = 64;
/** Damage dealt by a part that closes on someone (when biting is on). */
export const BITE_DAMAGE = 4;

export function defaults(kind) {
  return Object.fromEntries(SETTINGS[kind].map((s) => [s.id, s.def ?? s.values[0]]));
}

/** The next value of one setting (wraps). */
export function cycle(kind, settings, id) {
  const spec = SETTINGS[kind].find((s) => s.id === id);
  const i = spec.values.indexOf(settings[id]);
  return spec.values[(i + 1) % spec.values.length];
}

export const isRotary = (kind) => kind === 'hinge' || kind === 'turntable';
export const isSpin = (dev) => dev.k === 'turntable' && dev.s.angle === 360;

/** Rounds a coordinate to a cell; the tiny bias makes ties (x.5) go the same way on both editions. */
export const cell = (v) => Math.floor(v + 0.5 + 1e-7);

/** sin/cos in degrees, exact at multiples of 90 so grid-aligned poses lose nothing. */
function sincos(deg) {
  const d = ((deg % 360) + 360) % 360;
  if (d === 0) return [0, 1];
  if (d === 90) return [1, 0];
  if (d === 180) return [0, -1];
  if (d === 270) return [-1, 0];
  const r = (d * Math.PI) / 180;
  return [Math.sin(r), Math.cos(r)];
}

/** Rotates v about the axis through the origin along DIRS[axis], right-handed, by deg. */
export function rotate(v, axis, deg) {
  const [ax, ay, az] = DIRS[axis];
  const [s, c] = sincos(deg);
  const [x, y, z] = v;
  const dot = ax * x + ay * y + az * z;
  const cx = ay * z - az * y, cy = az * x - ax * z, cz = ax * y - ay * x;
  return [
    x * c + cx * s + ax * dot * (1 - c),
    y * c + cy * s + ay * dot * (1 - c),
    z * c + cz * s + az * dot * (1 - c),
  ];
}

/** Signed rotation angle of a rotary device at a pose (the direction setting flips it). */
export const signedAngle = (dev, pose) => (dev.s.direction ? -pose : pose);

/** Whole quarter turns at this pose (0-3), or -1 between them (then block states are kept as they are). */
export function quarterTurns(dev, pose) {
  if (!isRotary(dev.k)) return 0;
  const a = signedAngle(dev, pose);
  const q = Math.round(a / 90);
  if (Math.abs(a - q * 90) > 1e-6) return -1;
  return ((q % 4) + 4) % 4;
}

/** Turns a direction name a number of quarter turns about an axis. */
export function rotateDir(name, axis, q) {
  let v = DIRS[name];
  for (let i = 0; i < q; i++) v = rotate(v, axis, 90).map(Math.round);
  return DIR_NAMES.find((n) => DIRS[n].every((c, i) => c === v[i]));
}

/** The point p (relative to the device block's centre) moved to a pose. */
export function movePoint(dev, p, pose) {
  if (isRotary(dev.k)) return rotate(p, dev.f, signedAngle(dev, pose));
  const d = DIRS[dev.f];
  return [p[0] + d[0] * pose, p[1] + d[1] * pose, p[2] + d[2] * pose];
}

const key3 = (x, y, z) => `${x},${y},${z}`;

/**
 * Where the part's blocks are at a pose: { blocks: [[index, x, y, z]], rods: [[x, y, z]] },
 * offsets from the device block (an index can appear more than once between quarter turns).
 * Nothing ever lands on the device itself.
 */
export function layout(dev, pose) {
  const taken = new Set([key3(0, 0, 0)]);
  const blocks = [];
  const part = dev.part ?? [];
  if (isRotary(dev.k)) {
    // Each cell takes the block that turns onto it (sampling backwards), so a part at an
    // angle has no holes. At whole quarter turns this is exactly a turn of every block.
    const a = signedAngle(dev, pose);
    const index = new Map();
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < part.length; i++) {
      if (!part[i]) continue; // taken out of the part (broken or replaced while it was away from rest)
      const k = key3(part[i][0], part[i][1], part[i][2]);
      if (!index.has(k)) index.set(k, i);
      const r = rotate(part[i], dev.f, a).map(cell);
      for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], r[c] - 1); hi[c] = Math.max(hi[c], r[c] + 1); }
    }
    for (let y = lo[1]; y <= hi[1]; y++)
      for (let z = lo[2]; z <= hi[2]; z++)
        for (let x = lo[0]; x <= hi[0]; x++) {
          if (x === 0 && y === 0 && z === 0) continue;
          const [sx, sy, sz] = rotate([x, y, z], dev.f, -a).map(cell);
          const i = index.get(key3(sx, sy, sz));
          if (i !== undefined) blocks.push([i, x, y, z]);
        }
    return { blocks, rods: [] };
  }
  const d = DIRS[dev.f];
  const n = cell(pose);
  for (let i = 0; i < part.length; i++) {
    if (!part[i]) continue;
    const [x, y, z] = [part[i][0] + d[0] * n, part[i][1] + d[1] * n, part[i][2] + d[2] * n];
    const k = key3(x, y, z);
    if (taken.has(k)) continue;
    taken.add(k);
    blocks.push([i, x, y, z]);
  }
  const rods = [];
  for (let j = 1; j <= n; j++) {
    const k = key3(d[0] * j, d[1] * j, d[2] * j);
    if (!taken.has(k)) rods.push([d[0] * j, d[1] * j, d[2] * j]);
  }
  return { blocks, rods };
}

/** The order parts are stored in: bottom up, then north to south, then west to east. */
export function sortPart(part) {
  return part.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
}

/** The pose a device is heading for. */
export function targetOf(dev) {
  if (dev.k === 'linear_actuator') return dev.active ? dev.s.distance : 0;
  if (isSpin(dev)) return dev.active ? Infinity : Math.ceil(dev.pose / 90 - 1e-6) * 90;
  return dev.active ? dev.s.angle : 0;
}

/** One step: the next pose, or the same pose if it is already there. */
export function nextPose(dev) {
  const speed = (isRotary(dev.k) ? SPEEDS.rotate : SPEEDS.slide)[dev.s.speed - 1];
  const target = targetOf(dev);
  const p = dev.pose;
  let next;
  if (target === Infinity) next = p + speed;
  else if (Math.abs(target - p) <= speed + 1e-9) next = target;
  else next = p + Math.sign(target - p) * speed;
  if (isSpin(dev) && next >= 360 - 1e-9) next -= 360;
  return Math.round(next * 1e6) / 1e6;
}

/** Controller programs as steps: 'T' toggles every linked actuator, 'W' waits until they stop, then `wait` ticks. */
export const PROGRAMS = {
  toggle: ['T'],
  pulse: ['T', 'W', 'T'],
  bite3: ['T', 'W', 'T', 'W', 'T', 'W', 'T', 'W', 'T', 'W', 'T'],
  loop: ['T', 'W'],
};

/** A fresh device record (same shape on both editions). */
export function newDevice(kind, front) {
  return { k: kind, f: front, s: defaults(kind), pose: 0, active: false, blocked: false, part: null, box: null, links: [], powered: false };
}

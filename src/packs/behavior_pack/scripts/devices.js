// Every device, every STEP_TICKS ticks: redstone in, sensors looking around, controllers
// running their programs and actuators moving a step towards where they should be.
import { system, world } from '@minecraft/server';
import { ACTUATORS, isRotary, LINK_RANGE, newDevice, nextPose, PROGRAMS, targetOf } from './pose.js';
import { applyPose, assemble, moveEntities } from './motion.js';
import { allKeys, flush, getDevice, putDevice, removeDevice, touch } from './store.js';
import { blockAt, centre, deviceKind, dimension, dist, frontOf, keyOf, NS, parseKey } from './util.js';

/** Things that do not need to survive a reload: controller runs, who was bitten, sounds. */
const live = new Map();
const liveOf = (key) => {
  let s = live.get(key);
  if (!s) live.set(key, (s = { bitten: new Set(), run: undefined, pending: [], wasMoving: false }));
  return s;
};

const RULES = { moving: `${NS}:moving_off`, bite: `${NS}:bite_off` };
export const movingAllowed = () => !world.getDynamicProperty(RULES.moving);
export const biteAllowed = () => !world.getDynamicProperty(RULES.bite);
export function setRule(rule, on) {
  world.setDynamicProperty(RULES[rule], on ? undefined : true);
}

/** The record for the device block at a position, created if it is missing. */
export function deviceAt(block) {
  const kind = deviceKind(block?.typeId);
  if (!kind) return undefined;
  const key = keyOf(block.dimension.id, block.location);
  let dev = getDevice(key);
  if (!dev || dev.k !== kind) {
    dev = newDevice(kind, ACTUATORS.includes(kind) ? frontOf(block) : 'up');
    putDevice(key, dev);
  }
  return { key, dev };
}

export const isActuator = (dev) => ACTUATORS.includes(dev.k);
export const isMoving = (dev) => isActuator(dev) && !dev.stuck && Math.abs(targetOf(dev) - dev.pose) > 1e-9 && targetOf(dev) !== undefined;

/** Turns an actuator on or off (it then moves there over the next steps). */
export function setActive(key, dev, on) {
  if (dev.active === on && !dev.stuck) return;
  dev.active = on;
  dev.stuck = false;
  touch(key);
}

/** Starts a controller's program (or, for "loop", starts or stops it). */
export function trigger(key, dev, on) {
  const s = liveOf(key);
  if (dev.s.program === 'loop') {
    const run = on ?? !s.run;
    s.run = run ? { i: 0, wait: -1 } : undefined;
    return;
  }
  if (on === false) return;
  if (s.run) return; // already running
  s.run = { i: 0, wait: -1 };
}

function linkedDevices(key, dev) {
  const out = [];
  const keep = [];
  for (const k of dev.links ?? []) {
    const d = getDevice(k);
    if (!d) continue;
    keep.push(k);
    out.push([k, d]);
  }
  if (keep.length !== (dev.links ?? []).length) {
    dev.links = keep;
    touch(key);
  }
  return out;
}

function stepController(key, dev, tick) {
  const s = liveOf(key);
  // Toggles waiting for their turn (the "delay between" setting).
  s.pending = s.pending.filter(([at, k]) => {
    if (at > tick) return true;
    const d = getDevice(k);
    if (d) setActive(k, d, !d.active);
    return false;
  });
  const run = s.run;
  if (!run) return;
  const steps = PROGRAMS[dev.s.program] ?? PROGRAMS.toggle;
  const targets = linkedDevices(key, dev).filter(([, d]) => isActuator(d));
  if (run.i >= steps.length) {
    if (dev.s.program === 'loop') run.i = 0;
    else {
      s.run = undefined;
      return;
    }
  }
  const step = steps[run.i];
  if (step === 'T') {
    targets.forEach(([k], n) => s.pending.push([tick + n * dev.s.stagger, k]));
    run.i++;
  } else {
    // Wait until every toggle has been sent and every actuator has stopped, then the pause.
    if (s.pending.length || targets.some(([, d]) => isMoving(d))) return;
    if (run.wait < 0) run.wait = dev.s.wait;
    run.wait -= 2;
    if (run.wait < 0) {
      run.wait = -1;
      run.i++;
    }
  }
}

function detects(dim, pos, dev) {
  let found;
  try {
    found = dim.getEntities({ location: centre(pos), maxDistance: dev.s.range });
  } catch {
    return false;
  }
  return found.some((e) => {
    if (!e.isValid) return false;
    const player = e.typeId === 'minecraft:player';
    if (dev.s.target === 'players') return player;
    let living = false;
    try { living = !!e.getComponent('minecraft:health'); } catch {}
    if (!living) return false;
    return dev.s.target === 'all' || !player;
  });
}

function redstone(dim, pos) {
  let power = 0;
  for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    try {
      const p = dim.getBlock({ x: pos.x + dx, y: pos.y + dy, z: pos.z + dz })?.getRedstonePower();
      if (p) power = Math.max(power, p);
    } catch {}
  }
  return power > 0;
}

function stepActuator(dim, pos, key, dev) {
  const s = liveOf(key);
  if (dev.stuck) return;
  const target = targetOf(dev);
  if (Math.abs(target - dev.pose) < 1e-9) {
    if (s.wasMoving) {
      s.wasMoving = false;
      s.bitten.clear();
      dim.playSound(dev.pose === 0 ? 'tile.piston.in' : 'tile.piston.out', centre(pos), { volume: 0.5, pitch: 1.4 });
    }
    if (dev.pose === 0 && dev.part) {
      dev.part = null; // back at rest: ordinary blocks again
      touch(key);
    }
    return;
  }
  if (!movingAllowed()) return;
  if (!dev.part) {
    const part = assemble(dim, pos, dev);
    if (!part) {
      dev.active = false;
      touch(key);
      tell(dim, pos, `${NS}.too_big`, ['512']);
      return;
    }
    dev.part = part;
  }
  const from = dev.pose;
  const to = nextPose(dev);
  if (!applyPose(dim, pos, dev, from, to)) {
    dev.stuck = true;
    touch(key);
    dim.playSound('random.anvil_land', centre(pos), { volume: 0.4, pitch: 1.6 });
    tell(dim, pos, `${NS}.blocked`);
    return;
  }
  moveEntities(dim, pos, dev, from, to, s.bitten, biteAllowed());
  if (!s.wasMoving) {
    s.wasMoving = true;
    dim.playSound('tile.piston.out', centre(pos), { volume: 0.4, pitch: isRotary(dev.k) ? 0.7 : 1 });
  }
  dev.pose = to;
  touch(key);
}

/** Tells players near a device something (action bar). */
function tell(dim, pos, key, args = []) {
  for (const p of world.getPlayers()) {
    try {
      if (p.dimension.id === dim.id && dist(p.location, pos) < 24) {
        p.onScreenDisplay.setActionBar({ rawtext: [{ translate: key, with: args }] });
      }
    } catch {}
  }
}

let tick = 0;
export function tickDevices() {
  tick += 2;
  for (const key of allKeys()) {
    const dev = getDevice(key);
    const { dim: dimId, pos } = parseKey(key);
    const dim = dimension(dimId);
    if (!dim) continue;
    const block = blockAt(dim, pos);
    if (!block) continue; // not loaded
    if (!dev || deviceKind(block.typeId) !== dev.k) {
      // The device block is gone: its part stays where it is, as ordinary blocks.
      removeDevice(key);
      live.delete(key);
      continue;
    }
    const powered = redstone(dim, pos);
    if (powered !== !!dev.powered) {
      dev.powered = powered;
      touch(key);
      if (isActuator(dev)) setActive(key, dev, powered);
      else if (dev.k === 'controller') {
        if (dev.s.program === 'loop') trigger(key, dev, powered);
        else if (powered) trigger(key, dev);
      }
    }
    if (dev.k === 'sensor') {
      const seen = detects(dim, pos, dev);
      if (seen !== !!dev.seen) {
        dev.seen = seen;
        touch(key);
        try { block.setPermutation(block.permutation.withState(`${NS}:active`, seen)); } catch {}
        for (const [k, d] of linkedDevices(key, dev)) {
          if (d.k === 'controller') {
            if (d.s.program === 'loop') trigger(k, d, seen);
            else if (seen) trigger(k, d);
          } else if (isActuator(d)) setActive(k, d, seen);
        }
      }
    } else if (dev.k === 'controller') {
      stepController(key, dev, tick);
    } else {
      stepActuator(dim, pos, key, dev);
    }
  }
  flush();
}

/** Can `source` control `target`? */
export function canLink(source, target) {
  if (source.k === 'controller') return isActuator(target);
  if (source.k === 'sensor') return isActuator(target) || target.k === 'controller';
  return false;
}

export function linkRangeOk(a, b) {
  const pa = parseKey(a), pb = parseKey(b);
  return pa.dim === pb.dim && dist(pa.pos, pb.pos) <= LINK_RANGE;
}

export function startDeviceLoop() {
  system.runInterval(tickDevices, 2);
}

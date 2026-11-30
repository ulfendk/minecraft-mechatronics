// The Shark Kit: builds the shark from KIT (src/kit.mjs), turned to face the player, and wires it up.
import { BlockPermutation } from '@minecraft/server';
import { KIT } from './data.js';
import { replaceable } from './motion.js';
import { newDevice } from './pose.js';
import { putDevice } from './store.js';
import { blockAt, keyOf, NS } from './util.js';

const VEC = { north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] };
const NAME = (v) => Object.keys(VEC).find((n) => VEC[n][0] === v[0] && VEC[n][2] === v[2]);
const OPP = { down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' };

/** Local (x across, y up, z away from the player) to world, for a shark facing `forward`. */
export function frame(base, forward) {
  const f = VEC[forward];
  const r = [f[2], 0, -f[0]]; // up x forward, so local axes stay right-handed
  const toWorld = ([x, y, z]) => ({ x: base.x + x * r[0] + z * f[0], y: base.y + y, z: base.z + x * r[2] + z * f[2] });
  const neg = (v) => v.map((c) => -c);
  const dir = (d) => (d === 'up' || d === 'down' ? d : NAME({ east: r, west: neg(r), south: f, north: neg(f) }[d]));
  return { toWorld, dir };
}

/** Builds the shark; returns false (building nothing) when there is no room. */
export function buildShark(dim, base, forward) {
  const { toWorld, dir } = frame(base, forward);
  for (const [x, y, z] of KIT.blocks) if (!replaceable(blockAt(dim, toWorld([x, y, z])))) return false;
  for (const [x, y, z, id, face] of KIT.blocks) {
    const b = blockAt(dim, toWorld([x, y, z]));
    const typeId = id.includes(':') ? id : `minecraft:${id}`;
    try {
      if (id === `${NS}:shark_tooth`) b.setPermutation(BlockPermutation.resolve(typeId, { 'minecraft:block_face': face }));
      else if (id === `${NS}:hinge`) b.setPermutation(BlockPermutation.resolve(typeId, { 'minecraft:block_face': OPP[dir(face)] }));
      else b.setType(typeId);
    } catch {
      b.setType(typeId);
    }
  }
  const at = (p) => toWorld(p);
  const hingePos = at(KIT.hinge.at);
  const hingeKey = keyOf(dim.id, hingePos);
  const hinge = newDevice('hinge', dir(KIT.hinge.facing));
  Object.assign(hinge.s, KIT.setup.hinge);
  const [c0, c1] = KIT.jawBox.map(at);
  hinge.box = [
    Math.min(c0.x, c1.x) - hingePos.x, Math.min(c0.y, c1.y) - hingePos.y, Math.min(c0.z, c1.z) - hingePos.z,
    Math.max(c0.x, c1.x) - hingePos.x, Math.max(c0.y, c1.y) - hingePos.y, Math.max(c0.z, c1.z) - hingePos.z,
  ];
  hinge.active = true; // the mouth opens as soon as it is built
  putDevice(hingeKey, hinge);
  const ctrlKey = keyOf(dim.id, at(KIT.controller));
  const ctrl = newDevice('controller', 'up');
  Object.assign(ctrl.s, KIT.setup.controller);
  ctrl.links = [hingeKey];
  putDevice(ctrlKey, ctrl);
  const sensorKey = keyOf(dim.id, at(KIT.sensor));
  const sensor = newDevice('sensor', 'up');
  Object.assign(sensor.s, KIT.setup.sensor);
  sensor.links = [ctrlKey];
  putDevice(sensorKey, sensor);
  dim.playSound('random.anvil_use', hingePos, { volume: 0.8, pitch: 0.7 });
  return { hingeKey, ctrlKey, sensorKey };
}

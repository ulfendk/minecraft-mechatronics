// The blocks: actuators (hinge, turntable, linear actuator), controller, sensor, the rod a
// linear actuator pushes out, and building blocks (shark tooth, steel and hazard plates).
// Textures are painted here; tools/build.mjs and tools/java.mjs turn each spec into the
// Bedrock block JSON and the Java blockstates and models.
import { NS } from './lib/constants.mjs';
import { DIR_NAMES, OPPOSITE } from './lib/pose.mjs';
import { grain, hex, mix, paint, rivet, shade, steel } from './lib/texture.mjs';

// ---------------------------------------------------------------- textures

const ORANGE = '#e8731c', DARK = '#2b2f33', REDSTONE = '#d0261b';

const sideWith = (band) => paint((x, y) => {
  if (x === 0 || y === 0 || x === 15 || y === 15) return '#4c535a';
  const b = band(x, y);
  if (b) return b;
  return rivet(x, y) ? '#c9d0d6' : steel(x, y);
});

const TEX = {
  hinge_side: sideWith((x, y) => (y >= 6 && y <= 9 ? (y === 6 ? shade(ORANGE, 1.15) : y === 9 ? shade(ORANGE, 0.75) : ORANGE) : null)),
  turntable_side: sideWith((x, y) => (y >= 5 && y <= 10 ? ((x + (y < 8 ? 0 : 2)) % 4 < 2 ? '#3a8fd0' : '#256aa0') : null)),
  linear_actuator_side: sideWith((x, y) => (y >= 5 && y <= 10 ? (Math.floor((x + y) / 2) % 2 ? '#f2c21b' : '#1b1c1d') : null)),
  device_back: paint((x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 2) return REDSTONE;
    if (d < 3.4) return '#5d646b';
    return rivet(x, y) ? '#c9d0d6' : steel(x, y, { seed: 2 });
  }),
  hinge_front: paint((x, y) => {
    const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy);
    if (d < 1.6) return '#c9d0d6';
    if (d < 6.6) {
      const spoke = Math.abs(dx) < 1 || Math.abs(dy) < 1;
      if (d > 5.6) return shade(ORANGE, 0.8);
      return spoke ? ORANGE : shade(DARK, 0.9 + grain(x, y, 3) * 0.2);
    }
    return steel(x, y, { seed: 4 });
  }),
  turntable_front: paint((x, y) => {
    const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy);
    if (d > 7.2) return steel(x, y, { seed: 5 });
    if (d > 6.2) return '#256aa0';
    const a = Math.atan2(dy, dx);
    if (d > 3.6 && d < 5.4 && Math.sin(a * 3) > 0.2) return '#f2f2f2';
    if (d < 1.6) return '#c9d0d6';
    return shade('#3a8fd0', 0.85 + grain(x, y, 6) * 0.2);
  }),
  linear_actuator_front: paint((x, y) => {
    const m = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
    if (m < 2) return '#1a1c1e';
    if (m < 3) return '#c9d0d6';
    if (m < 6 && m >= 5) return '#f2c21b';
    return rivet(x, y) ? '#c9d0d6' : steel(x, y, { seed: 7 });
  }),
  controller_top: paint((x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return '#4c535a';
    if (x >= 3 && x <= 12 && y >= 2 && y <= 6) return x === 3 || x === 12 || y === 2 || y === 6 ? '#1a1c1e' : (y === 4 && x % 2 ? '#7cf27c' : '#1f5a2a');
    const button = (cx, cy, c) => Math.hypot(x - cx, y - cy) < 1.8 && c;
    return button(4.5, 10.5, '#d0261b') || button(7.5, 10.5, '#f2c21b') || button(10.5, 10.5, '#3ab54a') || steel(x, y, { seed: 8 });
  }),
  controller_side: sideWith((x, y) => (y === 12 && x > 1 && x < 14 ? REDSTONE : (x === 4 || x === 11) && y > 3 && y < 12 ? shade(REDSTONE, 0.7) : null)),
  steel_bottom: paint((x, y) => (rivet(x, y) ? '#c9d0d6' : steel(x, y, { seed: 9 }))),
  sensor_side: lens('#3aa6e8'),
  sensor_side_on: lens('#ff3b2f'),
  actuator_rod: paint((x, y) => (x === 0 || x === 15 ? '#6f777f' : shade('#d5dbe0', 0.9 + 0.12 * Math.sin(x * 0.9) + grain(x, y, 10) * 0.05))),
  shark_tooth: paint((x, y) => mix('#fffdf2', '#d9d0b8', y / 15 + grain(x, y, 11) * 0.15)),
  steel_plate: paint((x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return '#5d646b';
    if (rivet(x, y)) return '#d5dbe0';
    if ([[3, 2], [14, 2], [3, 13], [14, 13]].some(([a, b]) => a === x && b === y)) return '#4c535a';
    return shade('#9aa3ab', 0.9 + grain(x >> 1, y, 12) * 0.16);
  }),
  hazard_plate: paint((x, y) => {
    if (x === 0 || y === 0 || x === 15 || y === 15) return '#3a3a3a';
    return Math.floor((x + y) / 4) % 2 ? shade('#f2c21b', 0.95 + grain(x, y, 13) * 0.1) : shade('#1b1c1d', 1 + grain(x, y, 14) * 0.4);
  }),
};

function lens(colour) {
  return paint((x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 1.3) return '#ffffff';
    if (d < 3.6) return mix(colour, '#000000', d / 6);
    if (d < 4.8) return '#1a1c1e';
    if (d < 5.6) return '#c9d0d6';
    return rivet(x, y) ? '#c9d0d6' : steel(x, y, { seed: 15 });
  });
}

// ---------------------------------------------------------------- specs

/**
 * kind: actuator (front faces the block it was placed against), sensor, controller,
 * rod (no item), tooth (points away from the block it was placed against), cube.
 */
export const blocks = [
  { id: 'hinge', name: 'Hinge', kind: 'actuator', device: 'hinge', tex: { front: 'hinge_front', side: 'hinge_side', back: 'device_back' }, color: '#e8731c',
    recipe: { pattern: ['III', 'IRI', 'ICI'], key: { I: 'iron_ingot', R: 'redstone', C: 'copper_ingot' } } },
  { id: 'turntable', name: 'Turntable', kind: 'actuator', device: 'turntable', tex: { front: 'turntable_front', side: 'turntable_side', back: 'device_back' }, color: '#3a8fd0',
    recipe: { pattern: ['SSS', 'IRI', 'ICI'], key: { S: 'smooth_stone', I: 'iron_ingot', R: 'redstone', C: 'copper_ingot' } } },
  { id: 'linear_actuator', name: 'Linear Actuator', kind: 'actuator', device: 'linear_actuator', tex: { front: 'linear_actuator_front', side: 'linear_actuator_side', back: 'device_back' }, color: '#f2c21b',
    recipe: { pattern: ['III', 'CPC', 'IRI'], key: { I: 'iron_ingot', C: 'copper_ingot', P: 'piston', R: 'redstone' } } },
  { id: 'controller', name: 'Controller', kind: 'controller', device: 'controller', tex: { top: 'controller_top', side: 'controller_side', bottom: 'steel_bottom' }, color: '#3ab54a',
    recipe: { pattern: ['IRI', 'RQR', 'IRI'], key: { I: 'iron_ingot', R: 'redstone', Q: 'comparator' } } },
  { id: 'sensor', name: 'Sensor', kind: 'sensor', device: 'sensor', tex: { side: 'sensor_side', sideOn: 'sensor_side_on', top: 'steel_bottom' }, color: '#3aa6e8',
    recipe: { pattern: ['IGI', 'ROR', 'III'], key: { I: 'iron_ingot', G: 'glass', R: 'redstone', O: 'observer' } } },
  { id: 'actuator_rod', name: 'Actuator Rod', kind: 'rod', tex: { all: 'actuator_rod' }, color: '#d5dbe0' },
  { id: 'shark_tooth', name: 'Shark Tooth', kind: 'tooth', tex: { all: 'shark_tooth' }, color: '#fffdf2', count: 2,
    recipe: { pattern: ['B', 'B'], key: { B: 'bone' } } },
  { id: 'steel_plate', name: 'Steel Plate', kind: 'cube', tex: { all: 'steel_plate' }, color: '#9aa3ab', count: 4,
    recipe: { pattern: ['IS', 'SI'], key: { I: 'iron_ingot', S: 'smooth_stone' } } },
  { id: 'hazard_plate', name: 'Hazard Plate', kind: 'cube', tex: { all: 'hazard_plate' }, color: '#f2c21b', count: 4,
    recipe: { pattern: ['IY', 'YI'], key: { I: 'iron_ingot', Y: 'yellow_dye' } } },
];

/** All painted block textures, by name. */
export const blockTextures = TEX;

/** Blocks that are devices (have a record and tick). */
export const DEVICE_BLOCKS = Object.fromEntries(blocks.filter((b) => b.device).map((b) => [b.id, b.device]));

// ---------------------------------------------------------------- shapes

/** The shark tooth, pointing up: a stepped spike (pixels, 0-16). */
export const TOOTH_BOXES = [
  [1, 0, 1, 15, 3, 15], [2, 3, 2, 14, 6, 14], [3, 6, 3, 13, 9, 13], [4, 9, 4, 12, 12, 12], [5.5, 12, 5.5, 10.5, 14, 10.5], [7, 14, 7, 9, 16, 9],
];
/** The rod, along the z axis. */
export const ROD_BOXES = [[5, 5, 0, 11, 11, 16]];

function bedrockGeometry(id, boxes) {
  return {
    format_version: '1.12.0',
    'minecraft:geometry': [{
      description: { identifier: `geometry.${NS}.${id}`, texture_width: 16, texture_height: 16 },
      bones: [{
        name: 'root', pivot: [0, 0, 0],
        cubes: boxes.map(([x0, y0, z0, x1, y1, z1]) => ({
          origin: [x0 - 8, y0, z0 - 8], size: [x1 - x0, y1 - y0, z1 - z0],
          uv: Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => {
            const w = f === 'east' || f === 'west' ? z1 - z0 : x1 - x0;
            const h = f === 'up' || f === 'down' ? z1 - z0 : y1 - y0;
            const u = f === 'east' || f === 'west' ? z0 : x0;
            const v = f === 'up' || f === 'down' ? z0 : 16 - y1;
            return [f, { uv: [u, v], uv_size: [w, h] }];
          })),
        })),
      }],
    }],
  };
}

/** Bedrock geometry files this block needs: { name: json }. */
export function bedrockGeometries(b) {
  if (b.kind === 'tooth') return { [b.id]: bedrockGeometry(b.id, TOOTH_BOXES) };
  if (b.kind === 'rod') return { [b.id]: bedrockGeometry(b.id, ROD_BOXES) };
  return {};
}

const tex = (name) => ({ texture: `${NS}_${name}`, render_method: 'opaque' });
const texAlpha = (name) => ({ texture: `${NS}_${name}`, render_method: 'alpha_test', ambient_occlusion: false });

/** Rotations that turn a model pointing up so it points `dir` (Bedrock, right-handed degrees). */
const POINT_UP_TO = { up: [0, 0, 0], down: [180, 0, 0], north: [-90, 0, 0], south: [90, 0, 0], east: [0, 0, -90], west: [0, 0, 90] };

export function bedrockBlock(b) {
  const description = { identifier: `${NS}:${b.id}`, menu_category: { category: b.kind === 'rod' ? 'none' : 'construction' } };
  const components = {
    'minecraft:destructible_by_mining': { seconds_to_destroy: b.kind === 'rod' ? 0.6 : 1.2 },
    'minecraft:destructible_by_explosion': { explosion_resistance: 6 },
    'minecraft:map_color': b.color,
    'minecraft:display_name': `tile.${NS}:${b.id}.name`,
  };
  if (b.device) components[`${NS}:device`] = {};
  const permutations = [];
  if (b.kind === 'actuator') {
    description.traits = { 'minecraft:placement_position': { enabled_states: ['minecraft:block_face'] } };
    components['minecraft:geometry'] = 'minecraft:geometry.full_block';
    components['minecraft:material_instances'] = { '*': tex(b.tex.side) };
    for (const face of DIR_NAMES) {
      const front = OPPOSITE[face];
      permutations.push({
        condition: `q.block_state('minecraft:block_face') == '${face}'`,
        components: { 'minecraft:material_instances': { '*': tex(b.tex.side), [front]: tex(b.tex.front), [face]: tex(b.tex.back) } },
      });
    }
  } else if (b.kind === 'sensor') {
    description.states = { [`${NS}:active`]: [false, true] };
    components['minecraft:geometry'] = 'minecraft:geometry.full_block';
    components['minecraft:material_instances'] = { '*': tex(b.tex.side), up: tex(b.tex.top), down: tex(b.tex.top) };
    components['minecraft:light_emission'] = 0;
    permutations.push({
      condition: `q.block_state('${NS}:active')`,
      components: { 'minecraft:material_instances': { '*': tex(b.tex.sideOn), up: tex(b.tex.top), down: tex(b.tex.top) }, 'minecraft:light_emission': 7 },
    });
  } else if (b.kind === 'controller') {
    components['minecraft:geometry'] = 'minecraft:geometry.full_block';
    components['minecraft:material_instances'] = { '*': tex(b.tex.side), up: tex(b.tex.top), down: tex(b.tex.bottom) };
  } else if (b.kind === 'rod') {
    description.states = { [`${NS}:axis`]: ['x', 'y', 'z'] };
    components['minecraft:geometry'] = `geometry.${NS}.${b.id}`;
    components['minecraft:material_instances'] = { '*': texAlpha(b.tex.all) };
    components['minecraft:light_dampening'] = 0;
    components['minecraft:collision_box'] = { origin: [-3, 5, -8], size: [6, 6, 16] };
    components['minecraft:selection_box'] = { origin: [-3, 5, -8], size: [6, 6, 16] };
    components['minecraft:loot'] = 'loot_tables/empty.json';
    // The transformation turns the model and its boxes, which are along z in the model.
    for (const [axis, rotation] of [['x', [0, 90, 0]], ['y', [90, 0, 0]], ['z', [0, 0, 0]]]) {
      permutations.push({ condition: `q.block_state('${NS}:axis') == '${axis}'`, components: { 'minecraft:transformation': { rotation } } });
    }
  } else if (b.kind === 'tooth') {
    description.traits = { 'minecraft:placement_position': { enabled_states: ['minecraft:block_face'] } };
    components['minecraft:geometry'] = `geometry.${NS}.${b.id}`;
    components['minecraft:material_instances'] = { '*': texAlpha(b.tex.all) };
    components['minecraft:light_dampening'] = 0;
    for (const face of DIR_NAMES) {
      permutations.push({ condition: `q.block_state('minecraft:block_face') == '${face}'`, components: { 'minecraft:transformation': { rotation: POINT_UP_TO[face] } } });
    }
  } else {
    components['minecraft:geometry'] = 'minecraft:geometry.full_block';
    components['minecraft:material_instances'] = { '*': tex(b.tex.all) };
  }
  const out = { format_version: '1.21.90', 'minecraft:block': { description, components } };
  if (permutations.length) out['minecraft:block'].permutations = permutations;
  return out;
}

/** The texture names a block uses. */
export const texturesOf = (b) => [...new Set(Object.values(b.tex))];

/** Java model elements (pixels) with a texture on every face. */
export function javaElements(boxes) {
  return boxes.map(([x0, y0, z0, x1, y1, z1]) => ({
    from: [x0, y0, z0], to: [x1, y1, z1],
    faces: Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((f) => {
      const uv = f === 'up' || f === 'down' ? [x0, z0, x1, z1] : f === 'east' || f === 'west' ? [z0, 16 - y1, z1, 16 - y0] : [x0, 16 - y1, x1, 16 - y0];
      return [f, { uv, texture: '#all' }];
    })),
  }));
}

export const colourOf = (b) => hex(b.color);

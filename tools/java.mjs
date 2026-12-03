// Generates the Java edition's resources (java/src/generated/resources) from the same specs
// as the Bedrock packs: blockstates, models, textures, loot tables, recipes, language files,
// and the data the mod reads at startup (settings, movable blocks, kits, pose fixtures).
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { NS } from '../src/lib/constants.mjs';
import { blockTextures, javaElements, ROD_BOXES, TOOTH_BOXES } from '../src/blocks.mjs';
import { KEEP, NEVER, patternRegex, REPLACEABLE } from '../src/movable.mjs';
import * as MUNCHER from '../src/lib/muncher.mjs';
import { DIR_NAMES, layout, newDevice, quarterTurns, SETTINGS, sortPart, SPEEDS, STEP_TICKS, MAX_PART, MAX_BOX, LINK_RANGE, BITE_DAMAGE, PROGRAMS } from '../src/lib/pose.mjs';

async function write(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + '\n');
}

const javaId = (id) => (id.includes(':') ? id : `minecraft:${id}`);
const tex = (name) => `${NS}:block/${name}`;

/** Model rotations for a model whose front is north (like a piston). */
const FRONT_NORTH = { north: {}, south: { y: 180 }, east: { y: 90 }, west: { y: 270 }, up: { x: 270 }, down: { x: 90 } };
/** Model rotations for a model pointing up (like an end rod). */
const POINT_UP = { up: {}, down: { x: 180 }, north: { x: 90 }, south: { x: 90, y: 180 }, east: { x: 90, y: 90 }, west: { x: 90, y: 270 } };

function blockFiles(b) {
  const m = `${NS}:block/${b.id}`;
  const models = {};
  let states;
  if (b.kind === 'actuator') {
    models[b.id] = { parent: 'minecraft:block/cube', textures: { particle: tex(b.tex.side), north: tex(b.tex.front), south: tex(b.tex.back), east: tex(b.tex.side), west: tex(b.tex.side), up: tex(b.tex.side), down: tex(b.tex.side) } };
    states = { variants: Object.fromEntries(DIR_NAMES.map((d) => [`facing=${d}`, { model: m, ...FRONT_NORTH[d] }])) };
  } else if (b.kind === 'sensor') {
    models[b.id] = { parent: 'minecraft:block/cube_bottom_top', textures: { side: tex(b.tex.side), top: tex(b.tex.top), bottom: tex(b.tex.top) } };
    models[`${b.id}_on`] = { parent: 'minecraft:block/cube_bottom_top', textures: { side: tex(b.tex.sideOn), top: tex(b.tex.top), bottom: tex(b.tex.top) } };
    states = { variants: { 'powered=false': { model: m }, 'powered=true': { model: `${m}_on` } } };
  } else if (b.kind === 'controller') {
    models[b.id] = { parent: 'minecraft:block/cube_bottom_top', textures: { side: tex(b.tex.side), top: tex(b.tex.top), bottom: tex(b.tex.bottom) } };
    states = { variants: { '': { model: m } } };
  } else if (b.kind === 'rod') {
    models[b.id] = { textures: { all: tex(b.tex.all), particle: tex(b.tex.all) }, elements: javaElements(ROD_BOXES) };
    states = { variants: { 'axis=z': { model: m }, 'axis=x': { model: m, y: 90 }, 'axis=y': { model: m, x: 90 } } };
  } else if (b.kind === 'tooth') {
    models[b.id] = { parent: 'minecraft:block/block', render_type: 'minecraft:cutout', textures: { all: tex(b.tex.all), particle: tex(b.tex.all) }, elements: javaElements(TOOTH_BOXES) };
    states = { variants: Object.fromEntries(DIR_NAMES.map((d) => [`facing=${d}`, { model: m, ...POINT_UP[d] }])) };
  } else {
    models[b.id] = { parent: 'minecraft:block/cube_all', textures: { all: tex(b.tex.all) } };
    states = { variants: { '': { model: m } } };
  }
  return { models, states };
}

function javaRecipe(thing) {
  if (thing.shapeless) {
    return { type: 'minecraft:crafting_shapeless', category: 'misc', ingredients: thing.shapeless.map(javaId), result: { id: `${NS}:${thing.id}`, count: thing.count ?? 1 } };
  }
  return {
    type: 'minecraft:crafting_shaped',
    category: 'redstone',
    pattern: thing.recipe.pattern,
    key: Object.fromEntries(Object.entries(thing.recipe.key).map(([k, v]) => [k, javaId(v)])),
    result: { id: `${NS}:${thing.id}`, count: thing.count ?? 1 },
  };
}

/** Sample poses with the cells pose.mjs gives, for the Java game test that checks Pose.java agrees. */
export function poseFixtures() {
  const out = [];
  // A plate with a stick on it: blocks at several distances from the axis, including ties.
  const part = [];
  for (let a = -2; a <= 2; a++) for (let b = 1; b <= 4; b++) part.push([a, b, 1]);
  for (let c = 1; c <= 3; c++) part.push([0, 0, c]);
  part.push([3, 3, 2], [-3, 1, 2], [1, -2, 1]);
  const rotary = (k, f, s, pose) => ({ ...newDevice(k, f), s: { ...newDevice(k, f).s, ...s }, pose });
  for (const f of DIR_NAMES) {
    for (const [k, s] of [['hinge', { direction: 0 }], ['hinge', { direction: 1 }], ['turntable', { direction: 0 }]]) {
      for (const pose of [0, 15, 30, 45, 60, 90, 135, 180, 270]) {
        const dev = rotary(k, f, s, pose);
        // Turn the sample part so it sits in front of the device (z towards f).
        dev.part = sortPart(part.map(([a, b, c]) => {
          const d = { down: [a, -c, b], up: [a, c, b], north: [a, b, -c], south: [a, b, c], west: [-c, b, a], east: [c, b, a] }[f];
          return d;
        }));
        out.push({ k, f, s: dev.s, pose, part: dev.part, q: quarterTurns(dev, pose), ...layout(dev, pose) });
      }
    }
    for (const pose of [0, 0.5, 1, 2.25, 3]) {
      const dev = { ...newDevice('linear_actuator', f), pose };
      const d = { down: [0, -1, 0], up: [0, 1, 0], north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0] }[f];
      dev.part = sortPart([[d[0], d[1], d[2]], [d[0] * 2, d[1] * 2, d[2] * 2], [d[0] + (d[1] ? 1 : 0), d[1] + (d[1] ? 0 : 1), d[2]]]);
      out.push({ k: dev.k, f, s: dev.s, pose, part: dev.part, q: 0, ...layout(dev, pose) });
    }
  }
  return out;
}

export async function buildJava({ blocks, items, recipes, langs, icon, kits, helmetLayer, looks, pages, OUT }) {
  await rm(OUT, { recursive: true, force: true });
  const A = join(OUT, 'assets', NS);
  const D = join(OUT, 'data', NS);

  for (const [name, png] of Object.entries(blockTextures)) await write(join(A, 'textures', 'block', `${name}.png`), png);
  for (const b of blocks) {
    const { models, states } = blockFiles(b);
    for (const [name, model] of Object.entries(models)) await write(join(A, 'models', 'block', `${name}.json`), model);
    await write(join(A, 'blockstates', `${b.id}.json`), states);
    if (b.kind !== 'rod') {
      await write(join(A, 'items', `${b.id}.json`), { model: { type: 'minecraft:model', model: `${NS}:block/${b.id}` } });
    }
    await write(join(D, 'loot_table', 'blocks', `${b.id}.json`), b.kind === 'rod' ? { type: 'minecraft:block', pools: [] } : {
      type: 'minecraft:block',
      pools: [{ rolls: 1, entries: [{ type: 'minecraft:item', name: `${NS}:${b.id}` }], conditions: [{ condition: 'minecraft:survives_explosion' }] }],
    });
    if (b.recipe) await write(join(D, 'recipe', `${b.id}.json`), javaRecipe(b));
  }
  for (const item of items) {
    await write(join(A, 'textures', 'item', `${item.id}.png`), item.icon);
    await write(join(A, 'models', 'item', `${item.id}.json`), { parent: 'minecraft:item/handheld', textures: { layer0: `${NS}:item/${item.id}` } });
    await write(join(A, 'items', `${item.id}.json`), { model: { type: 'minecraft:model', model: `${NS}:item/${item.id}` } });
    if (item.recipe || item.shapeless) await write(join(D, 'recipe', `${item.id}.json`), javaRecipe(item));
  }
  void recipes;
  await write(join(OUT, 'data', 'minecraft', 'tags', 'block', 'mineable', 'pickaxe.json'), {
    replace: false, values: blocks.filter((b) => b.kind !== 'tooth').map((b) => `${NS}:${b.id}`),
  });

  // Data the mod reads at startup.
  await write(join(OUT, NS, 'rules.json'), {
    settings: SETTINGS, speeds: SPEEDS, stepTicks: STEP_TICKS, maxPart: MAX_PART, maxBox: MAX_BOX, linkRange: LINK_RANGE, biteDamage: BITE_DAMAGE,
    programs: PROGRAMS, never: patternRegex(NEVER), keep: patternRegex(KEEP), muncher: { reach: MUNCHER.REACH, levels: MUNCHER.LEVELS, food: MUNCHER.FOOD, xp: MUNCHER.XP, looks: looks.map((l) => ({ width: l.width, height: l.height, boxes: l.boxes.map((b) => ({ from: b.from, size: b.size, uv: b.uv })) })) }, replaceable: patternRegex(REPLACEABLE), pages,
  });
  await write(join(OUT, NS, 'kits.json'), kits);
  // The Muncher Helmet as worn.
  await write(join(A, 'textures', 'entity', 'equipment', 'humanoid', 'muncher.png'), helmetLayer);
  // How it looks at each level (MuncherHelmetRenderer draws it from the boxes in rules.json).
  for (const look of looks) await write(join(A, 'textures', 'entity', `muncher_${look.level}.png`), look.png);
  await write(join(D, 'tags', 'item', 'repairs_muncher_helmet.json'), { values: [`${NS}:steel_plate`] });
  await write(join(A, 'equipment', 'muncher.json'), { layers: { humanoid: [{ texture: `${NS}:muncher` }] } });
  await write(join(OUT, NS, 'pose_fixtures.json'), poseFixtures());

  // Language files: Bedrock keys -> Java keys.
  for (const [locale, entries] of Object.entries(langs)) {
    const out = {};
    for (const [k, v] of entries) {
      let m;
      if ((m = k.match(/^item\.mechatronics:(.+)\.name$/))) out[`item.${NS}.${m[1]}`] = v;
      else if ((m = k.match(/^tile\.mechatronics:(.+)\.name$/))) out[`block.${NS}.${m[1]}`] = v;
      else if (k.startsWith(`${NS}.`) || k.startsWith('itemGroup.')) out[k] = v;
    }
    out[`gamerule.${NS}.block_moving`] = locale === 'da_DK' ? 'Mekatroniske enheder kan flytte blokke' : 'Mechatronic devices can move blocks';
    out[`gamerule.${NS}.helmet_eating`] = locale === 'da_DK' ? 'Grovæder-hjelmen kan spise blokke' : 'The Muncher Helmet can eat blocks';
    out[`gamerule.${NS}.moving_parts_hurt`] = locale === 'da_DK' ? 'Bevægelige dele gør skade' : 'Moving parts hurt';
    await write(join(A, 'lang', `${locale.toLowerCase()}.json`), out);
  }

  await write(join(A, 'icon.png'), icon);
}

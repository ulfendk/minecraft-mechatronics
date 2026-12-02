// Items: the wrench (settings), the linker (links and boxes), the remote, the handbook and
// the kits (src/kits/). Recipes for items and blocks are written in Bedrock format here;
// tools/java.mjs converts them.
import { NS } from './lib/constants.mjs';
import { pixelIcon } from './lib/texture.mjs';
import { blocks } from './blocks.mjs';
import { KITS } from './kits/index.mjs';

const WRENCH = pixelIcon([
  '..........ss....',
  '.........s..s...',
  '.........s...s..',
  '..........s..s..',
  '.........sss.s..',
  '........sss.s...',
  '.......sss......',
  '......sss.......',
  '.....oos........',
  '....ooo.........',
  '...ooo..........',
  '..ooo...........',
  '.ooo............',
  '.oo.............',
  '................',
  '................',
], { s: '#c9d0d6', o: '#e8731c' });

const LINKER = pixelIcon([
  '............rr..',
  '...........rRRr.',
  '...........rRRr.',
  '............rr..',
  '...........k....',
  '..........k.....',
  '.........k......',
  '........gg......',
  '.......ggg......',
  '......ggg.......',
  '.....ggg........',
  '....ggg.........',
  '...ggg..........',
  '..gg............',
  '..g.............',
  '................',
], { r: '#8a1610', R: '#ff3b2f', k: '#333333', g: '#3ab54a' });

const REMOTE = pixelIcon([
  '.......k........',
  '.......k........',
  '......kRk.......',
  '.....dddddd.....',
  '.....dssssd.....',
  '.....dsggsd.....',
  '.....dssssd.....',
  '.....dddddd.....',
  '.....dRdGdd.....',
  '.....dddddd.....',
  '.....dYdBdd.....',
  '.....dddddd.....',
  '.....dddddd.....',
  '.....dddddd.....',
  '......dddd......',
  '................',
], { k: '#333333', R: '#ff3b2f', d: '#2b2f33', s: '#1f5a2a', g: '#7cf27c', G: '#3ab54a', Y: '#f2c21b', B: '#3a8fd0' });

const HANDBOOK = pixelIcon([
  '................',
  '..kkkkkkkkkkk...',
  '..kbbbbbbbbbbk..',
  '..kbbbbbbbbbbk..',
  '..kbbboooobbbk..',
  '..kbbo.oo.obbk..',
  '..kbbooooooobk..',
  '..kbbo.oo.obbk..',
  '..kbbboooobbbk..',
  '..kbbbbbbbbbbk..',
  '..kbbbbbbbbbbk..',
  '..kbbbbbbbbbbk..',
  '..kwwwwwwwwwwk..',
  '..kkkkkkkkkkk...',
  '................',
  '................',
], { k: '#1b1c1d', b: '#256aa0', o: '#e8731c', w: '#f4ecd8' });

const MUNCHER_HELMET = pixelIcon([
  '................',
  '....ssssssss....',
  '...sSSSSSSSSs...',
  '..sSSSSSSSSSSs..',
  '..sSkkkkkkkkSs..',
  '..oSgggggggkSo..',
  '.ooSkkkkkkkkSoo.',
  '..oSSSSSSSSSSo..',
  '..sSwSwSwSwSSs..',
  '..sS.w.w.w.wSs..',
  '..s..........s..',
  '..sSw.w.w.w.Ss..',
  '..sSwSwSwSwSSs..',
  '...ssssssssss...',
  '................',
  '................',
], { s: '#4c535a', S: '#8d969e', k: '#2b2f33', g: '#7cf27c', o: '#e8731c', w: '#fffdf2' });

export const items = [
  { id: 'wrench', name: 'Wrench', icon: WRENCH, stack: 1, recipe: { pattern: ['I I', ' I ', ' I '], key: { I: 'iron_ingot' } } },
  { id: 'linker', name: 'Linker', icon: LINKER, stack: 1, recipe: { pattern: ['R', 'I', 'S'], key: { R: 'redstone', I: 'iron_ingot', S: 'stick' } } },
  { id: 'remote', name: 'Remote', icon: REMOTE, stack: 1, recipe: { pattern: ['T', 'R', 'I'], key: { T: 'redstone_torch', R: 'redstone', I: 'iron_ingot' } } },
  { id: 'handbook', name: 'Mechatronics Handbook', icon: HANDBOOK, stack: 1, shapeless: ['book', 'redstone'] },
  { id: 'muncher_helmet', name: 'Muncher Helmet', icon: MUNCHER_HELMET, stack: 1, armor: { slot: 'head', protection: 2 },
    recipe: { pattern: ['SHS', 'T T'], key: { S: `${NS}:steel_plate`, H: `${NS}:hinge`, T: `${NS}:shark_tooth` } } },
  ...KITS.map((k) => ({ id: `${k.id}_kit`, name: k.name[0], icon: k.icon, stack: 1, recipe: k.recipe, kit: k.id })),
];

export function buildItem(item) {
  return {
    format_version: '1.21.90',
    'minecraft:item': {
      description: { identifier: `${NS}:${item.id}`, menu_category: { category: 'equipment' } },
      components: {
        'minecraft:icon': `${NS}_${item.id}`,
        'minecraft:display_name': { value: `item.${NS}:${item.id}.name` },
        'minecraft:max_stack_size': item.stack ?? 64,
        // Worn on the head (the helmet), or right-clicking blocks with it is handled in the scripts (scripts/tools.js).
        ...(item.armor
          ? { 'minecraft:wearable': { slot: 'slot.armor.head', protection: item.armor.protection }, 'minecraft:durability': { max_durability: 275 }, 'minecraft:repairable': { repair_items: [{ items: [`${NS}:steel_plate`], repair_amount: 100 }] } }
          : { [`${NS}:tool`]: {} }),
      },
    },
  };
}

const full = (id) => (id.includes(':') ? id : `minecraft:${id}`);

/** Bedrock recipes for every item and block that has one. */
export function recipes() {
  const out = [];
  for (const thing of [...items, ...blocks]) {
    if (thing.shapeless) {
      out.push({
        'minecraft:recipe_shapeless': {
          description: { identifier: `${NS}:${thing.id}` },
          tags: ['crafting_table'],
          ingredients: thing.shapeless.map((i) => ({ item: full(i) })),
          result: { item: `${NS}:${thing.id}`, count: thing.count ?? 1 },
          unlock: [{ item: full(thing.shapeless[0]) }],
        },
      });
    }
    if (!thing.recipe) continue;
    const keys = Object.values(thing.recipe.key);
    out.push({
      'minecraft:recipe_shaped': {
        description: { identifier: `${NS}:${thing.id}` },
        tags: ['crafting_table'],
        pattern: thing.recipe.pattern,
        key: Object.fromEntries(Object.entries(thing.recipe.key).map(([k, v]) => [k, { item: full(v) }])),
        result: { item: `${NS}:${thing.id}`, count: thing.count ?? 1 },
        unlock: [{ item: full(keys[keys.length > 1 ? 1 : 0]) }],
      },
    });
  }
  return out;
}

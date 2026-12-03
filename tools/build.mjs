// Generates the behavior pack and resource pack into build/, and the Java edition's
// resources into java/src/generated/resources (tools/java.mjs).
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { MIN_ENGINE, NS, PACK_NAME, SCRIPT_SERVER_VERSION, SCRIPT_UI_VERSION } from '../src/lib/constants.mjs';
import { packIcon } from '../src/lib/icon.mjs';
import { bedrockBlock, bedrockGeometries, blocks, blockTextures, DEVICE_BLOCKS } from '../src/blocks.mjs';
import { buildItem, items, recipes } from '../src/items.mjs';
import { kitsData } from '../src/kits/index.mjs';
import { KEEP, NEVER, patternRegex, REPLACEABLE } from '../src/movable.mjs';
import { muncherLayer } from '../src/lib/armor.mjs';
import { bedrockGeometry, muncherLooks } from '../src/lib/muncher_looks.mjs';
import { langEntries, LOCALES, pageParagraphs } from '../src/lang.mjs';
import { buildJava } from './java.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'build');
const BP = join(OUT, 'behavior_pack');
const RP = join(OUT, 'resource_pack');

const UUID = {
  bpHeader: '6b2d9e41-0c7a-4f3e-9d15-8a4c2e7b1f60',
  bpData: 'a3f17c52-58e4-4b9a-8c26-1d0e9b7f4a31',
  bpScript: '2e8c4a19-d7b3-4f60-a1e5-93c6b0d82f47',
  rpHeader: 'f05b3d86-1a29-4c7e-b4d8-6e2a91c3f5b2',
  rpResources: '7c91e2a4-3b6d-4058-9f1a-c82d5e0b7a63',
};

async function write(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + '\n');
}

function manifests(version) {
  const v = version.split('.').map(Number);
  const meta = { authors: ['Mechatronics contributors'], license: 'MIT' };
  const bp = {
    format_version: 2,
    header: { name: `${PACK_NAME} v${version} (Behavior)`, description: 'pack.description', uuid: UUID.bpHeader, version: v, min_engine_version: MIN_ENGINE },
    modules: [
      { type: 'data', uuid: UUID.bpData, version: v },
      { type: 'script', language: 'javascript', uuid: UUID.bpScript, version: v, entry: 'scripts/main.js' },
    ],
    dependencies: [
      { uuid: UUID.rpHeader, version: v },
      { module_name: '@minecraft/server', version: SCRIPT_SERVER_VERSION },
      { module_name: '@minecraft/server-ui', version: SCRIPT_UI_VERSION },
    ],
    metadata: meta,
  };
  const rp = {
    format_version: 2,
    header: { name: `${PACK_NAME} v${version} (Resources)`, description: 'pack.description', uuid: UUID.rpHeader, version: v, min_engine_version: MIN_ENGINE },
    modules: [{ type: 'resources', uuid: UUID.rpResources, version: v }],
    dependencies: [{ uuid: UUID.bpHeader, version: v }],
    metadata: meta,
  };
  return { bp, rp };
}

export async function build({ quiet = false } = {}) {
  const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  await rm(BP, { recursive: true, force: true });
  await rm(RP, { recursive: true, force: true });
  for (const [from, to] of [['behavior_pack', BP], ['resource_pack', RP]]) {
    if (existsSync(join(ROOT, 'src', 'packs', from))) await cp(join(ROOT, 'src', 'packs', from), to, { recursive: true });
  }

  const { bp, rp } = manifests(pkg.version);
  await write(join(BP, 'manifest.json'), bp);
  await write(join(RP, 'manifest.json'), rp);
  const icon = packIcon();
  await write(join(BP, 'pack_icon.png'), icon);
  await write(join(RP, 'pack_icon.png'), icon);

  // Blocks
  const terrain = {};
  const blockSounds = { format_version: [1, 1, 0] };
  for (const [name, png] of Object.entries(blockTextures)) {
    await write(join(RP, 'textures', 'blocks', NS, `${name}.png`), png);
    terrain[`${NS}_${name}`] = { textures: `textures/blocks/${NS}/${name}` };
  }
  for (const b of blocks) {
    await write(join(BP, 'blocks', `${b.id}.json`), bedrockBlock(b));
    for (const [name, geo] of Object.entries(bedrockGeometries(b))) await write(join(RP, 'models', 'blocks', `${name}.geo.json`), geo);
    blockSounds[`${NS}:${b.id}`] = { sound: b.kind === 'tooth' ? 'bone_block' : 'metal' };
  }
  await write(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrain });
  await write(join(RP, 'blocks.json'), blockSounds);
  await write(join(BP, 'loot_tables', 'empty.json'), { pools: [] });

  // Items
  const itemTextures = {};
  const looks = muncherLooks();
  for (const item of items) {
    await write(join(BP, 'items', `${item.id}.json`), buildItem(item));
    await write(join(RP, 'textures', 'items', NS, `${item.id}.png`), item.icon);
    itemTextures[`${NS}_${item.id}`] = { textures: `textures/items/${NS}/${item.id}` };
    if (item.armor) {
      // The helmet grows with its wearer's level (src/lib/muncher_looks.mjs): level 0 is the item
      // itself, levels 1-5 are hidden copies the scripts swap in (scripts/muncher.js).
      for (const look of looks) {
        const id = look.level ? `${item.id}_${look.level}` : item.id;
        if (look.level) {
          const copy = buildItem({ ...item, id });
          copy['minecraft:item'].description.menu_category = { category: 'none' };
          copy['minecraft:item'].components['minecraft:icon'] = `${NS}_${item.id}`;
          copy['minecraft:item'].components['minecraft:display_name'] = { value: `item.${NS}:${item.id}.name` };
          await write(join(BP, 'items', `${id}.json`), copy);
        }
        const geometry = `geometry.${NS}.muncher_${look.level}`;
        await write(join(RP, 'models', 'entity', `${NS}_muncher_${look.level}.geo.json`), bedrockGeometry(look, geometry));
        await write(join(RP, 'textures', 'models', 'armor', `${NS}_muncher_${look.level}.png`), look.png);
        await write(join(RP, 'attachables', `${id}.json`), {
          format_version: '1.10.0',
          'minecraft:attachable': {
            description: {
              identifier: `${NS}:${id}`,
              materials: { default: 'armor', enchanted: 'armor_enchanted' },
              textures: { default: `textures/models/armor/${NS}_muncher_${look.level}`, enchanted: 'textures/misc/enchanted_item_glint' },
              geometry: { default: geometry },
              scripts: { parent_setup: 'variable.helmet_layer_visible = 0.0;' },
              render_controllers: ['controller.render.armor'],
            },
          },
        });
      }
    }
  }
  const helmetLayer = muncherLayer();
  await write(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: itemTextures });

  const recipeList = recipes();
  for (const recipe of recipeList) {
    const body = Object.values(recipe)[0];
    await write(join(BP, 'recipes', `${body.description.identifier.split(':')[1]}.json`), { format_version: '1.12', ...recipe });
  }

  // Data for the scripts, and the rules they share with the build and the Java mod.
  const kits = kitsData();
  await write(join(BP, 'scripts', 'data.js'), [
    '// Generated by tools/build.mjs',
    `export const DEVICE_BLOCKS = ${JSON.stringify(DEVICE_BLOCKS)};`,
    `export const NEVER = new RegExp(${JSON.stringify(patternRegex(NEVER))});`,
    `export const REPLACEABLE = new RegExp(${JSON.stringify(patternRegex(REPLACEABLE))});`,
    `export const KEEP = new RegExp(${JSON.stringify(patternRegex(KEEP))});`,
    `export const KITS = ${JSON.stringify(kits)};`,
    `export const ITEMS = ${JSON.stringify([...items.map((i) => `${NS}:${i.id}`), ...blocks.filter((b) => b.kind !== 'rod').map((b) => `${NS}:${b.id}`)])};`,
    `export const HELMETS = ${JSON.stringify(looks.map((l) => `${NS}:muncher_helmet${l.level ? `_${l.level}` : ''}`))};`,
    `export const PAGES = ${JSON.stringify(pageParagraphs())};`,
    '',
  ].join('\n'));
  await copyFile(join(ROOT, 'src', 'lib', 'pose.mjs'), join(BP, 'scripts', 'pose.js'));
  await copyFile(join(ROOT, 'src', 'lib', 'muncher.mjs'), join(BP, 'scripts', 'muncher_rules.js'));

  // Language
  const langs = {};
  for (const locale of LOCALES) {
    const entries = langEntries(locale, { description: pkg.description, version: pkg.version });
    langs[locale] = entries;
    const text = entries.map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
    for (const pack of [BP, RP]) await write(join(pack, 'texts', `${locale}.lang`), text);
  }
  for (const pack of [BP, RP]) await write(join(pack, 'texts', 'languages.json'), LOCALES);

  await buildJava({ blocks, items, recipes: recipeList, langs, icon, kits, helmetLayer, looks, pages: pageParagraphs(), OUT: join(ROOT, 'java', 'src', 'generated', 'resources') });

  if (!quiet) console.log(`Built ${blocks.length} blocks (${blocks.map((b) => b.id).join(', ')}) and ${items.length} items (${items.map((i) => i.id).join(', ')}), ${kits.length} kits (${kits.map((k) => `${k.id} ${k.blocks.length}`).join(', ')} blocks)`);
  return { blocks, items, kits, version: pkg.version };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

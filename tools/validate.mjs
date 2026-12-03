// Static checks for build/ and the Java resources. The dedicated server validates the behavior
// pack and runs the scripts (tools/bds-test.sh); this mostly covers what only clients load.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';

const BP = 'build/behavior_pack';
const RP = 'build/resource_pack';
const JAVA = 'java/src/generated/resources';
const NS = 'mechatronics';
const errors = [];
const err = (msg) => errors.push(msg);

async function files(dir, ext) {
  const out = [];
  async function walk(d) {
    let names;
    try { names = await readdir(d); } catch { return; }
    for (const n of names) {
      const p = join(d, n);
      if ((await stat(p)).isDirectory()) await walk(p);
      else if (!ext || n.endsWith(ext)) out.push(p);
    }
  }
  await walk(dir);
  return out;
}

async function json(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (e) {
    err(`${path}: ${e.message}`);
    return null;
  }
}

const exists = (p) => stat(p).then(() => true, () => false);

async function png16(path, where) {
  if (!(await exists(path))) return err(`${where}: missing ${path}`);
  const p = PNG.sync.read(await readFile(path));
  if (p.width !== 16 || p.height !== 16) err(`${where}: ${path} is ${p.width}x${p.height}`);
}

// Every JSON file parses.
for (const f of [...(await files(BP, '.json')), ...(await files(RP, '.json')), ...(await files(JAVA, '.json'))]) await json(f);

const lang = new Map((await readFile(join(RP, 'texts', 'en_US.lang'), 'utf8')).split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
const langDa = new Map((await readFile(join(RP, 'texts', 'da_DK.lang'), 'utf8')).split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
for (const k of lang.keys()) if (!langDa.has(k)) err(`da_DK.lang: missing ${k}`);

// Bedrock blocks: textures and geometry they use exist, names are translated.
const terrain = (await json(join(RP, 'textures', 'terrain_texture.json'))).texture_data;
const geometries = new Set();
for (const f of await files(join(RP, 'models'), '.json')) for (const g of (await json(f))['minecraft:geometry']) geometries.add(g.description.identifier);
const bedrockIds = new Set();
for (const f of await files(join(BP, 'blocks'), '.json')) {
  const b = (await json(f))['minecraft:block'];
  const id = b.description.identifier;
  bedrockIds.add(id);
  const all = [b.components, ...(b.permutations ?? []).map((p) => p.components)];
  for (const c of all) {
    for (const m of Object.values(c['minecraft:material_instances'] ?? {})) {
      if (!terrain[m.texture]) err(`${id}: texture ${m.texture} is not in terrain_texture.json`);
    }
    const g = c['minecraft:geometry'];
    if (g && !g.startsWith('minecraft:') && !geometries.has(g)) err(`${id}: unknown geometry ${g}`);
  }
  if (!lang.has(b.components['minecraft:display_name'])) err(`${id}: no name in en_US.lang`);
  for (const p of b.permutations ?? []) if ((p.condition.match(/\(/g) ?? []).length !== (p.condition.match(/\)/g) ?? []).length) err(`${id}: bad condition ${p.condition}`);
}
for (const [k, v] of Object.entries(terrain)) await png16(join(RP, `${v.textures}.png`), k);

// Bedrock items.
const itemTex = (await json(join(RP, 'textures', 'item_texture.json'))).texture_data;
for (const f of await files(join(BP, 'items'), '.json')) {
  const it = (await json(f))['minecraft:item'];
  const id = it.description.identifier;
  bedrockIds.add(id);
  const icon = it.components['minecraft:icon'];
  if (!itemTex[icon]) err(`${id}: icon ${icon} is not in item_texture.json`);
  else await png16(join(RP, `${itemTex[icon].textures}.png`), id);
  if (!lang.has(it.components['minecraft:display_name'].value)) err(`${id}: no name in en_US.lang`);
}

// Attachables: their geometry and texture exist, and the texture is the size the geometry says.
const attachGeo = new Map();
for (const f of await files(join(RP, 'models', 'entity'), '.json')) for (const g of (await json(f))['minecraft:geometry'] ?? []) attachGeo.set(g.description.identifier, g);
for (const f of await files(join(RP, 'attachables'), '.json')) {
  const a = (await json(f))['minecraft:attachable'].description;
  if (!bedrockIds.has(a.identifier)) err(`${f}: no item ${a.identifier}`);
  const g = attachGeo.get(a.geometry.default);
  const tex = join(RP, `${a.textures.default}.png`);
  if (!g) { err(`${f}: no geometry ${a.geometry.default}`); continue; }
  if (!(await exists(tex))) { err(`${f}: no texture ${a.textures.default}`); continue; }
  const png = PNG.sync.read(await readFile(tex));
  if (png.width !== g.description.texture_width || png.height !== g.description.texture_height) err(`${f}: texture ${png.width}x${png.height}, geometry says ${g.description.texture_width}x${g.description.texture_height}`);
  for (const c of g.bones.flatMap((b) => b.cubes)) {
    const [w, h, d] = c.size.map(Math.floor), [u, v] = c.uv;
    if (u + 2 * (w + d) > png.width || v + d + h > png.height) err(`${f}: a cube's texture is outside ${tex}`);
  }
}

// Recipes only use our own ids that exist.
for (const f of await files(join(BP, 'recipes'), '.json')) {
  const text = await readFile(f, 'utf8');
  for (const [, id] of text.matchAll(/"(mechatronics:[a-z_]+)"/g)) if (!bedrockIds.has(id)) err(`${f}: unknown ${id}`);
}

// Java: blockstates -> models -> textures, item definitions, translations.
const A = join(JAVA, 'assets', NS);
const javaLang = await json(join(A, 'lang', 'en_us.json'));
const javaLangDa = await json(join(A, 'lang', 'da_dk.json'));
for (const k of Object.keys(javaLang)) if (!(k in javaLangDa)) err(`Java da_dk.json: missing ${k}`);
const modelExists = (ref) => ref.startsWith('minecraft:') || exists(join(A, 'models', `${ref.split(':')[1]}.json`));
for (const f of await files(join(A, 'blockstates'), '.json')) {
  const id = f.split('/').pop().replace('.json', '');
  for (const v of Object.values((await json(f)).variants)) if (!(await modelExists(v.model))) err(`${f}: missing model ${v.model}`);
  if (!javaLang[`block.${NS}.${id}`]) err(`Java: no name for block ${id}`);
}
for (const f of await files(join(A, 'models'), '.json')) {
  for (const t of Object.values((await json(f)).textures ?? {})) {
    if (t.startsWith('#') || t.startsWith('minecraft:')) continue;
    await png16(join(A, 'textures', `${t.split(':')[1]}.png`), f);
  }
}
for (const f of await files(join(A, 'items'), '.json')) {
  const m = (await json(f)).model.model;
  if (!(await modelExists(m))) err(`${f}: missing model ${m}`);
}
for (const f of ['rules.json', 'kits.json', 'pose_fixtures.json']) if (!(await exists(join(JAVA, NS, f)))) err(`Java: missing ${NS}/${f}`);

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  console.error(`${errors.length} problem(s)`);
  process.exit(1);
}
console.log('✓ Packs and Java resources look valid');

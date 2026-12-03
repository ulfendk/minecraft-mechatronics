// Renders every block and every kit (in each of its views) into build/preview/, plus contact sheets.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from './build.mjs';
import { sheet } from './render.mjs';
import { blockVoxels, helmetVoxels, kitVoxels, renderVoxels } from './scene.mjs';
import { KITS } from '../src/kits/index.mjs';

const OUT = 'build/preview';
const { blocks } = await build({ quiet: true });
await mkdir(OUT, { recursive: true });
const thumbs = [];
for (const b of blocks) {
  const png = renderVoxels(blockVoxels(b.id), { size: 256, yaw: -30, pitch: 28 });
  await writeFile(join(OUT, `${b.id}.png`), png);
  thumbs.push(png);
}
thumbs.push(renderVoxels(helmetVoxels(), { size: 256, yaw: -30, pitch: 20 }));
await writeFile(join(OUT, 'muncher_helmet.png'), thumbs[thumbs.length - 1]);
await writeFile(join(OUT, 'muncher_levels.png'), sheet([0, 1, 2, 3, 4, 5].map((l) => renderVoxels(helmetVoxels(l), { size: 256, yaw: -30, pitch: 20, scale: 140 })), { cols: 6 }));
await writeFile(join(OUT, 'sheet.png'), sheet(thumbs, { cols: 5 }));
const all = [];
for (const kit of KITS) {
  const views = [];
  for (const [i, view] of kit.site.views.entries()) {
    const png = renderVoxels(kitVoxels(kit, view.at), { size: 512, yaw: kit.site.yaw, pitch: kit.site.pitch ?? 24 });
    await writeFile(join(OUT, `${kit.id}_${i}.png`), png);
    views.push(png);
  }
  await writeFile(join(OUT, `${kit.id}.png`), sheet(views, { cols: views.length, cell: 512 }));
  for (const view of [kit.site.views[0], kit.site.views[kit.site.views.length - 1]]) {
    all.push(renderVoxels(kitVoxels(kit, view.at), { size: 384, yaw: kit.site.yaw, pitch: kit.site.pitch ?? 24 }));
  }
}
await writeFile(join(OUT, 'kits.png'), sheet(all, { cols: 4, cell: 384 }));
console.log(`Wrote previews of ${blocks.length} blocks and ${KITS.length} kits to ${OUT}/`);

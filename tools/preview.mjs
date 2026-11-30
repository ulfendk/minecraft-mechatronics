// Renders every block and the shark (open, half open, shut) into build/preview/, plus a contact sheet.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from './build.mjs';
import { sheet } from './render.mjs';
import { blockVoxels, renderVoxels, sharkVoxels } from './scene.mjs';

const OUT = 'build/preview';
const { blocks } = await build({ quiet: true });
await mkdir(OUT, { recursive: true });
const thumbs = [];
for (const b of blocks) {
  const png = renderVoxels(blockVoxels(b.id), { size: 256, yaw: -30, pitch: 28 });
  await writeFile(join(OUT, `${b.id}.png`), png);
  thumbs.push(png);
}
const views = [];
for (const pose of [45, 20, 0]) {
  const png = renderVoxels(sharkVoxels(pose), { size: 512, yaw: -35, pitch: 22 });
  await writeFile(join(OUT, `shark_${pose}.png`), png);
  views.push(png);
}
await writeFile(join(OUT, 'sheet.png'), sheet(thumbs, { cols: 5 }));
await writeFile(join(OUT, 'shark.png'), sheet(views, { cols: 3, cell: 512 }));
console.log(`Wrote previews of ${blocks.length} blocks and the shark to ${OUT}/`);

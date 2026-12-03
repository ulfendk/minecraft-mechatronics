// A small voxel renderer for previews and the website: blocks (with their real textures)
// and whole builds such as the shark, posed with the same code the add-on uses (pose.mjs).
import { PNG } from 'pngjs';
import { blocks, blockTextures, TOOTH_BOXES } from '../src/blocks.mjs';
import { kitBlocks, kitDevice } from '../src/kits/index.mjs';
import { ACTUATORS, DIRS, layout, quarterTurns, rotateDir } from '../src/lib/pose.mjs';
import { paint, shade, grain } from '../src/lib/texture.mjs';
import { faceRects, muncherLooks } from '../src/lib/muncher_looks.mjs';

const deg = Math.PI / 180;
const decode = (buf) => PNG.sync.read(buf);

/** Flat, slightly grainy textures for the vanilla blocks the kits are made of. */
const VANILLA = {
  gray_concrete: '#3e4447', light_gray_concrete: '#7d7d73', white_concrete: '#cfd5d6', pink_concrete: '#d5658e', black_concrete: '#08090d',
  green_concrete: '#495b24', lime_concrete: '#5ea918', red_concrete: '#8e2121', yellow_concrete: '#f1af15',
  stone: '#7d7d7d', grass_block: '#5d8a3a', dirt: '#866043', oak_planks: '#a2834f', gold_block: '#f5d33b', emerald_block: '#2fc46a', quartz_block: '#ece6dc',
  smooth_stone: '#a0a0a0', cobblestone: '#7a7a7a', spruce_planks: '#6b4f2e', dark_oak_planks: '#43301a', oak_slab: '#a2834f', oak_fence: '#a2834f',
  white_wool: '#e9ecec', red_wool: '#a12722', brown_wool: '#724728', black_wool: '#15151a', light_gray_wool: '#8e8e86', green_wool: '#546d1b',
  water: '#2f5fd0', glowstone: '#f9d49c', hay_block: '#c9a521', lantern: '#f0b54a', stone_button: '#8a8a8a', iron_bars: '#6d7378',
};
/** Textures with a pattern (alpha below 128 is see-through). */
const PATTERNS = {
  stone_bricks: (x, y) => shade((y % 8 === 7 || (x + (y >= 8 ? 8 : 0)) % 16 === 0) ? '#5e5e5e' : '#7b7b7b', 0.94 + grain(x, y, 3) * 0.12),
  glass: (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 ? '#dcecf2' : (x + y === 10 || x + y === 12) ? '#ffffff' : null),
  iron_bars: (x) => (x % 5 === 2 ? '#6d7378' : null),
  bookshelf: (x, y) => (y % 8 === 0 || y % 8 === 7 || x === 0 || x === 15 ? '#6b4f2e' : ['#a8322c', '#3a7a3a', '#2e4f9a', '#c9a24a', '#7a3f8f'][Math.floor(x / 2) % 5 + (y > 7 ? 1 : 0)] ?? '#a8322c'),
  water: (x, y) => shade('#2f5fd0', 0.9 + grain(x, y, 9) * 0.2),
};
const cache = new Map();
function texture(name) {
  if (cache.has(name)) return cache.get(name);
  let png;
  if (blockTextures[name]) png = decode(blockTextures[name]);
  else if (PATTERNS[name]) png = decode(paint(PATTERNS[name]));
  else png = decode(paint((x, y) => shade(VANILLA[name] ?? '#ff00ff', 0.94 + grain(x, y, name.length) * 0.12)));
  cache.set(name, png);
  return png;
}

/** Blocks that are not a full cube: [x0, y0, z0, x1, y1, z1] in pixels. */
const SHAPES = {
  oak_slab: [[0, 0, 0, 16, 8, 16]],
  oak_fence: [[6, 0, 6, 10, 16, 10]],
  lantern: [[5, 0, 5, 11, 9, 11]],
  water: [[0, 0, 0, 16, 14, 16]],
};
/** Blocks that hide the faces next to them. */
const opaque = (id) => !id.endsWith('shark_tooth') && !id.endsWith('_button') && !SHAPES[id.replace(/^minecraft:/, '')] && !['glass', 'iron_bars'].includes(id.replace(/^minecraft:/, ''));

/** Face textures for a block id (with namespace or not) and facing. */
function faces(id, facing) {
  const bare = id.replace(/^.*:/, '');
  const b = blocks.find((x) => x.id === bare && id.startsWith('mechatronics:'));
  const all = (t) => ({ north: t, south: t, east: t, west: t, up: t, down: t });
  if (!b) return all(bare);
  if (b.kind === 'actuator') {
    const f = all(b.tex.side);
    f[facing] = b.tex.front;
    f[{ down: 'up', up: 'down', north: 'south', south: 'north', west: 'east', east: 'west' }[facing]] = b.tex.back;
    return f;
  }
  if (b.kind === 'controller') return { ...all(b.tex.side), up: b.tex.top, down: b.tex.bottom };
  if (b.kind === 'sensor') return { ...all(b.tex.side), up: b.tex.top, down: b.tex.top };
  return all(b.tex.all);
}

/** Voxel: { x, y, z, id, facing?, box? } -> renderable boxes. */
function boxesOf(v) {
  if (v.boxes) return v.boxes;
  const f = faces(v.id, v.facing ?? 'north');
  const bare = v.id.replace(/^minecraft:/, '');
  if (bare === 'stone_button') {
    const d = DIRS[v.facing ?? 'up'];
    const c = [v.x + 0.5 - d[0] * 0.44, v.y + 0.5 - d[1] * 0.44, v.z + 0.5 - d[2] * 0.44];
    const half = d.map((k) => (k ? 0.06 : 0.19));
    return [{ min: c.map((k, i) => k - half[i]), max: c.map((k, i) => k + half[i]), f }];
  }
  if (SHAPES[bare]) {
    return SHAPES[bare].map(([x0, y0, z0, x1, y1, z1]) => ({ min: [v.x + x0 / 16, v.y + y0 / 16, v.z + z0 / 16], max: [v.x + x1 / 16, v.y + y1 / 16, v.z + z1 / 16], f }));
  }
  if (v.id.endsWith('shark_tooth')) {
    const down = v.facing === 'down';
    return TOOTH_BOXES.map(([x0, y0, z0, x1, y1, z1]) => ({
      min: [v.x + x0 / 16, v.y + (down ? 1 - y1 / 16 : y0 / 16), v.z + z0 / 16],
      max: [v.x + x1 / 16, v.y + (down ? 1 - y0 / 16 : y1 / 16), v.z + z1 / 16],
      f,
    }));
  }
  return [{ min: [v.x, v.y, v.z], max: [v.x + 1, v.y + 1, v.z + 1], f, cell: true }];
}

const FACES = [
  { n: 'north', axis: 2, side: 0, s: 0.8 }, { n: 'south', axis: 2, side: 1, s: 0.8 },
  { n: 'west', axis: 0, side: 0, s: 0.65 }, { n: 'east', axis: 0, side: 1, s: 0.65 },
  { n: 'down', axis: 1, side: 0, s: 0.5 }, { n: 'up', axis: 1, side: 1, s: 1 },
];

/**
 * Renders voxels to a PNG. opts: { size, yaw, pitch, background, scale }.
 */
export function renderVoxels(voxels, opts = {}) {
  const size = opts.size ?? 256;
  const yaw = (opts.yaw ?? 35) * deg, pitch = (opts.pitch ?? 30) * deg;
  const solid = new Set(voxels.filter((v) => opaque(v.id)).map((v) => `${v.x},${v.y},${v.z}`));
  const same = new Map(voxels.map((v) => [`${v.x},${v.y},${v.z}`, v.id]));
  const rot = ([x, y, z]) => {
    const x1 = x * Math.cos(yaw) - z * Math.sin(yaw), z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(pitch) + z1 * Math.sin(pitch), z2 = z1 * Math.cos(pitch) - y * Math.sin(pitch);
    return [x1, y2, z2];
  };
  const quads = [];
  for (const v of voxels) {
    for (const b of boxesOf(v)) {
      for (const face of FACES) {
        if (b.cell) {
          const d = DIRS[face.n];
          const n = `${v.x + d[0]},${v.y + d[1]},${v.z + d[2]}`;
          if (solid.has(n) || (same.get(n) === v.id && !opaque(v.id))) continue;
        }
        const c = face.side ? b.max[face.axis] : b.min[face.axis];
        const [ua, va] = [0, 1, 2].filter((a) => a !== face.axis);
        const corner = (u, w) => {
          const p = [0, 0, 0];
          p[face.axis] = c;
          p[ua] = u ? b.max[ua] : b.min[ua];
          p[va] = w ? b.max[va] : b.min[va];
          return p;
        };
        quads.push({ p: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)].map(rot), tex: b.sample ? null : texture(b.f[face.n]), s: face.s, axis: face.axis, b, face });
      }
    }
  }
  let min = [Infinity, Infinity], max = [-Infinity, -Infinity];
  for (const q of quads) for (const p of q.p) {
    min = [Math.min(min[0], p[0]), Math.min(min[1], p[1])];
    max = [Math.max(max[0], p[0]), Math.max(max[1], p[1])];
  }
  const span = Math.max(max[0] - min[0], max[1] - min[1]) || 1;
  const scale = opts.scale ?? (size * 0.88) / span;
  const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2;
  const png = new PNG({ width: size, height: size });
  const bg = opts.background ?? [0, 0, 0, 0];
  for (let i = 0; i < size * size; i++) png.data.set(bg, i * 4);
  const zbuf = new Float32Array(size * size).fill(Infinity);
  const sx = (p) => [size / 2 + (p[0] - cx) * scale, size / 2 - (p[1] - cy) * scale, p[2]];

  for (const q of quads) {
    const s = q.p.map(sx);
    // Texture coordinates: bilinear over the quad; the texel comes from the world position on the face.
    const tri = (a, b, c, ia, ib, ic) => {
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(area) < 1e-9) return;
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
          const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
          const k = y * size + x;
          if (z >= zbuf[k]) continue;
          const u = w0 * uv[ia][0] + w1 * uv[ib][0] + w2 * uv[ic][0];
          const v = w0 * uv[ia][1] + w1 * uv[ib][1] + w2 * uv[ic][1];
          let col;
          if (q.b.sample) col = q.b.sample(q.face.n, u, v);
          else {
            const t = q.tex;
            const tx = Math.min(15, Math.floor(u * 16)), ty = Math.min(15, Math.floor((1 - v) * 16));
            const ti = (ty * t.width + tx) * 4;
            col = t.data.subarray(ti, ti + 4);
          }
          if (col[3] < 128) continue;
          zbuf[k] = z;
          png.data[k * 4] = col[0] * q.s;
          png.data[k * 4 + 1] = col[1] * q.s;
          png.data[k * 4 + 2] = col[2] * q.s;
          png.data[k * 4 + 3] = 255;
        }
    };
    tri(s[0], s[1], s[2], 0, 1, 2);
    tri(s[0], s[2], s[3], 0, 2, 3);
  }
  return PNG.sync.write(png);
}

/**
 * A kit's voxels with its actuators at poses ({ name: pose }, rest when left out), using the
 * add-on's own layout code.
 */
export function kitVoxels(kit, at = {}, { ground = true } = {}) {
  const blocks = kitBlocks(kit);
  const key = (x, y, z) => `${x},${y},${z}`;
  const cells = new Map(blocks.map(([x, y, z, id, f]) => [key(x, y, z), { x, y, z, id, facing: f }]));
  const moved = [];
  for (const d of kit.devices) {
    if (!ACTUATORS.includes(d.kind)) continue;
    const dev = kitDevice(kit, d, blocks);
    const pose = at[d.name] ?? 0;
    for (const [x, y, z] of dev.part) {
      const [wx, wy, wz] = [x + d.at[0], y + d.at[1], z + d.at[2]];
      cells.delete(key(wx, wy, wz));
      // Water flows into where a part was.
      if (pose && blocks.some((o) => o[3] === 'water' && o[1] === wy && Math.abs(o[0] - wx) + Math.abs(o[2] - wz) <= 3)) {
        cells.set(key(wx, wy, wz), { x: wx, y: wy, z: wz, id: 'water' });
      }
    }
    const q = quarterTurns(dev, pose);
    const l = layout(dev, pose);
    for (const [i, x, y, z] of l.blocks) {
      const [, , , id, f] = dev.part[i];
      const facing = f && q > 0 ? rotateDir(f, dev.f, q) : f;
      moved.push({ x: x + d.at[0], y: y + d.at[1], z: z + d.at[2], id, facing });
    }
    for (const [x, y, z] of l.rods) moved.push({ x: x + d.at[0], y: y + d.at[1], z: z + d.at[2], id: 'mechatronics:actuator_rod', facing: dev.f });
  }
  for (const v of moved) cells.set(key(v.x, v.y, v.z), v);
  // Seen from outside: cut away what hides the inside (a roof, say).
  for (const [[x0, y0, z0], [x1, y1, z1]] of kit.site?.cutaway ?? []) {
    for (const [k, v] of cells) if (v.x >= x0 && v.x <= x1 && v.y >= y0 && v.y <= y1 && v.z >= z0 && v.z <= z1) cells.delete(k);
  }
  // The ground it stands on (what is dug in stays hidden in it).
  if (ground) {
    const xs = blocks.map((b) => b[0]), zs = blocks.map((b) => b[2]);
    const low = Math.min(-1, ...blocks.map((b) => b[1]));
    for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++)
      for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z++)
        for (let y = low; y <= -1; y++) if (!cells.has(key(x, y, z))) cells.set(key(x, y, z), { x, y, z, id: y === -1 ? 'grass_block' : 'dirt' });
  }
  return [...cells.values()].map((v) => ({ ...v, id: v.id.includes(':') ? v.id : `minecraft:${v.id}` }));
}

/**
 * The Muncher Helmet's look at a level (src/lib/muncher_looks.mjs): its boxes, painted with its
 * box UV texture, the face towards north. One voxel unit is a block; the model is in pixels.
 */
export function helmetVoxels(level = 0) {
  const look = muncherLooks()[level];
  const tex = PNG.sync.read(look.png);
  const boxes = look.boxes.map((b) => {
    const [w, h, d] = b.size;
    const r = faceRects(b);
    const sample = (face, a, c) => {
      const [u0, v0, fw, fh] = r[face];
      const at = {
        north: [a * w, (1 - c) * h], south: [(1 - a) * w, (1 - c) * h],
        west: [(1 - c) * d, (1 - a) * h], east: [c * d, (1 - a) * h],
        up: [a * w, (1 - c) * d], down: [a * w, c * d],
      }[face];
      const x = u0 + Math.min(fw - 1, Math.floor(at[0])), y = v0 + Math.min(fh - 1, Math.floor(at[1]));
      const i = (y * tex.width + x) * 4;
      return tex.data.subarray(i, i + 4);
    };
    return {
      min: [b.from[0] / 16, -(b.from[1] + h) / 16, b.from[2] / 16],
      max: [(b.from[0] + w) / 16, -b.from[1] / 16, (b.from[2] + d) / 16],
      sample,
    };
  });
  return [{ x: 0, y: 0, z: 0, id: 'mechatronics:muncher_helmet', boxes }];
}

/** A single block, front towards the viewer. */
export function blockVoxels(id) {
  const b = blocks.find((x) => x.id === id);
  return [{ x: 0, y: 0, z: 0, id: `mechatronics:${id}`, facing: b.kind === 'tooth' ? 'up' : 'north' }];
}

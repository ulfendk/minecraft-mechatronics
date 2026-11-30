// A small voxel renderer for previews and the website: blocks (with their real textures)
// and whole builds such as the shark, posed with the same code the add-on uses (pose.mjs).
import { PNG } from 'pngjs';
import { blocks, blockTextures, TOOTH_BOXES } from '../src/blocks.mjs';
import { kitData } from '../src/kit.mjs';
import { DIRS, layout, newDevice, rotateDir, sortPart } from '../src/lib/pose.mjs';
import { paint, shade, grain } from '../src/lib/texture.mjs';

const deg = Math.PI / 180;
const decode = (buf) => PNG.sync.read(buf);

/** Flat, slightly grainy textures for the vanilla blocks the shark is made of. */
const VANILLA = {
  gray_concrete: '#3e4447', light_gray_concrete: '#7d7d73', white_concrete: '#cfd5d6', pink_concrete: '#d5658e', black_concrete: '#08090d',
  stone: '#7d7d7d', grass_block: '#5d8a3a', oak_planks: '#a2834f', gold_block: '#f5d33b',
};
const cache = new Map();
function texture(name) {
  if (cache.has(name)) return cache.get(name);
  let png;
  if (blockTextures[name]) png = decode(blockTextures[name]);
  else png = decode(paint((x, y) => shade(VANILLA[name] ?? '#ff00ff', 0.94 + grain(x, y, name.length) * 0.12)));
  cache.set(name, png);
  return png;
}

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
  const f = faces(v.id, v.facing ?? 'north');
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
  const solid = new Set(voxels.filter((v) => !v.id.endsWith('shark_tooth')).map((v) => `${v.x},${v.y},${v.z}`));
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
          if (solid.has(`${v.x + d[0]},${v.y + d[1]},${v.z + d[2]}`)) continue;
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
        quads.push({ p: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)].map(rot), tex: texture(b.f[face.n]), s: face.s, axis: face.axis, b, face });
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
          const t = q.tex;
          const tx = Math.min(15, Math.floor(u * 16)), ty = Math.min(15, Math.floor((1 - v) * 16));
          const ti = (ty * t.width + tx) * 4;
          if (t.data[ti + 3] < 128) continue;
          zbuf[k] = z;
          png.data[k * 4] = t.data[ti] * q.s;
          png.data[k * 4 + 1] = t.data[ti + 1] * q.s;
          png.data[k * 4 + 2] = t.data[ti + 2] * q.s;
          png.data[k * 4 + 3] = 255;
        }
    };
    tri(s[0], s[1], s[2], 0, 1, 2);
    tri(s[0], s[2], s[3], 0, 2, 3);
  }
  return PNG.sync.write(png);
}

/** The shark's voxels with its jaw at a pose (degrees), using the add-on's own layout code. */
export function sharkVoxels(pose) {
  const kit = kitData();
  const [hx, hy, hz] = kit.hinge.at;
  const [[x0, y0, z0], [x1, y1, z1]] = kit.jawBox;
  const inBox = ([x, y, z]) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  const fixed = kit.blocks.filter((b) => !inBox(b));
  const jaw = kit.blocks.filter((b) => inBox(b));
  const dev = { ...newDevice('hinge', kit.hinge.facing), s: { ...newDevice('hinge', 'east').s, ...kit.setup.hinge } };
  dev.part = sortPart(jaw.map(([x, y, z, id, f]) => [x - hx, y - hy, z - hz, id, f]));
  const out = fixed.map(([x, y, z, id, f]) => ({ x, y, z, id, facing: f }));
  const q = Math.round(dev.s.direction ? -pose : pose) % 90 === 0 ? Math.round((dev.s.direction ? -pose : pose) / 90) : 0;
  for (const [i, x, y, z] of layout(dev, pose).blocks) {
    const [, , , id, f] = dev.part[i];
    out.push({ x: x + hx, y: y + hy, z: z + hz, id, facing: f && q ? rotateDir(f, dev.f, ((q % 4) + 4) % 4) : f });
  }
  return out;
}

/** A single block, front towards the viewer. */
export function blockVoxels(id) {
  const b = blocks.find((x) => x.id === id);
  return [{ x: 0, y: 0, z: 0, id: `mechatronics:${id}`, facing: b.kind === 'tooth' ? 'up' : 'north' }];
}

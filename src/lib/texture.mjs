// Small helpers for painting 16x16 textures and icons in code.
import { PNG } from 'pngjs';

/** '#rgb', '#rrggbb' or '#rrggbbaa'. */
export function hex(c) {
  if (Array.isArray(c)) return c;
  let s = c.replace('#', '');
  if (s.length === 3) s = s.replace(/./g, '$&$&');
  const n = parseInt(s.slice(0, 6), 16);
  const a = s.length === 8 ? parseInt(s.slice(6, 8), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

export function mix(a, b, t) {
  a = hex(a); b = hex(b);
  t = Math.max(0, Math.min(1, t));
  return [0, 1, 2, 3].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
}

export function shade(c, f) {
  c = hex(c);
  return [c[0] * f, c[1] * f, c[2] * f].map((v) => Math.max(0, Math.min(255, Math.round(v)))).concat(c[3]);
}

/** Deterministic per-texel noise in [0, 1). */
export function grain(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A width x height PNG painted by fn(x, y) -> colour (or null for transparent). */
export function paint(fn, width = 16, height = 16) {
  const png = new PNG({ width, height });
  png.data.fill(0);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = fn(x, y);
      if (c) png.data.set(hex(c), (y * width + x) * 4);
    }
  return PNG.sync.write(png);
}

/** A 16x16 icon from rows of palette letters ('.' = transparent). */
export function pixelIcon(rows, palette) {
  return paint((x, y) => {
    const ch = rows[y]?.[x];
    return ch && ch !== '.' && palette[ch] ? palette[ch] : null;
  });
}

/** Brushed steel with a darker rim: the base of most mechatronic blocks. */
export function steel(x, y, { base = '#8d969e', rim = '#4c535a', seed = 1 } = {}) {
  const edge = x === 0 || y === 0 || x === 15 || y === 15;
  if (edge) return rim;
  return shade(base, 0.92 + grain(x, y >> 2, seed) * 0.14);
}

export const rivet = (x, y) => [[2, 2], [13, 2], [2, 13], [13, 13]].some(([a, b]) => a === x && b === y);

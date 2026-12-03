// How the Muncher Helmet looks at each level (src/lib/muncher.mjs): it grows with every level,
// from a snug steel helmet (level 0) to a huge golden head with horns (level 5), and gains jaws,
// hinges, antennae, a brow, a crest and side tanks on the way.
//
// Each look is a list of boxes in the Java model frame of the head (pixels, y down, the neck at
// 0, the face towards -z), with a box UV texture painted here. Bedrock gets the same boxes as
// attachable geometry (y up, so y' = 24 - y - height); Java builds a model from them
// (rules.json `looks`, MuncherHelmetRenderer).
import { PNG } from 'pngjs';
import { grain, hex, mix, shade } from './texture.mjs';

/** The shell's size per level: a vanilla helmet is 10 (an 8 pixel head and a pixel all round). */
const SIZES = [10, 10, 12, 12, 14, 16];

const PALETTES = [
  { metal: '#8d969e', dark: '#4c535a', glow: '#7cf27c', accent: '#e8731c' },
  { metal: '#8d969e', dark: '#4c535a', glow: '#7cf27c', accent: '#e8731c' },
  { metal: '#9aa3ab', dark: '#4c535a', glow: '#62e0f0', accent: '#e8731c' },
  { metal: '#5d646b', dark: '#2e3338', glow: '#f2e25c', accent: '#e8731c' },
  { metal: '#b8693c', dark: '#5a2f18', glow: '#ff8a3b', accent: '#3fb6a8' },
  { metal: '#e8b923', dark: '#7a5212', glow: '#ff3b3b', accent: '#b02a2a' },
];
const VISOR = '#2b2f33', TOOTH = '#fffdf2', IVORY = '#efe6cf';

/** The boxes of one level: { name, from: [x, y, z], size: [w, h, d], style }. */
export function lookBoxes(level) {
  const s = SIZES[level], h = s / 2, top = 1 - s;
  const boxes = [{ name: 'shell', from: [-h, top, -h], size: [s, s, s], style: 'shell' }];
  const pair = (name, from, size, style) => {
    boxes.push({ name: `${name}_right`, from, size, style });
    boxes.push({ name: `${name}_left`, from: [-from[0] - size[0], from[1], from[2]], size, style });
  };
  if (level >= 1) {
    const deep = level >= 3 ? 3 : 2;
    boxes.push({ name: 'jaw', from: [-(h - 1), 1 - deep, -h - deep], size: [s - 2, deep, deep], style: 'jaw' });
  }
  if (level >= 2) {
    pair('hinge', [-h - 1, -4, -h + 1], [1, 4, 4], 'hinge');
    pair('antenna', [-h + 1, top - 3, 0], [1, 3, 1], 'rod');
    pair('bulb', [-h + 1, top - 4, 0], [1, 1, 1], 'glow');
  }
  if (level >= 3) boxes.push({ name: 'brow', from: [-h, top + Math.round(s * 0.3) - 1, -h - 1], size: [s, 1, 1], style: 'brow' });
  if (level >= 4) {
    for (const [i, z] of [-h + 1, -1, h - 3].entries()) boxes.push({ name: `spike${i}`, from: [-1, top - 2, z], size: [2, 2, 2], style: 'tooth' });
    pair('tank', [-h - 2, top + 3, h - 5], [2, 5, 3], 'tank');
  }
  if (level >= 5) pair('horn', [-h - 1, top - 3, -2], [2, 4, 2], 'horn');
  return boxes;
}

/** Packs boxes into a box UV texture (64 wide), shelf by shelf. Returns { width, height }. */
function pack(boxes) {
  const W = 64;
  let x = 0, y = 0, row = 0;
  for (const b of [...boxes].sort((p, q) => (q.size[2] + q.size[1]) - (p.size[2] + p.size[1]))) {
    const [w, hh, d] = b.size;
    const fw = 2 * (w + d), fh = d + hh;
    if (x + fw > W) { x = 0; y += row; row = 0; }
    b.uv = [x, y];
    x += fw;
    row = Math.max(row, fh);
  }
  let height = 16;
  while (height < y + row) height *= 2;
  return { width: W, height };
}

/**
 * Where each face of a box sits in the texture: [u, v, width, height]. Faces are seen from
 * outside: u to the right, v down (on the top and bottom, v runs towards the face).
 */
export function faceRects(box) {
  const [w, h, d] = box.size, [u, v] = box.uv;
  return {
    up: [u + d, v, w, d], down: [u + d + w, v, w, d],
    west: [u, v + d, d, h], north: [u + d, v + d, w, h], east: [u + d + w, v + d, d, h], south: [u + 2 * d + w, v + d, w, h],
  };
}

/** Paints one face texel: (x, y) on a face of width fw and height fh. */
function texel(style, face, x, y, fw, fh, p, seed) {
  const metal = () => shade(p.metal, 0.9 + grain(x, y >> 1, seed) * 0.16);
  switch (style) {
    case 'shell': {
      if (face === 'north') {
        const vy = Math.round(fh * 0.3);
        const inside = x >= 1 && x < fw - 1;
        // A visor with two glowing eyes, then the jaws: an orange frame with teeth.
        if (inside && (y === vy || y === vy + 1)) {
          const eye = Math.abs(x + 0.5 - fw * 0.3) < fw / 10 + 0.3 || Math.abs(x + 0.5 - fw * 0.7) < fw / 10 + 0.3;
          return eye && y === vy + 1 ? p.glow : eye ? mix(p.glow, VISOR, 0.5) : VISOR;
        }
        if (inside && y === fh - 4) return p.accent;
        if (inside && y === fh - 3) return x % 2 ? TOOTH : VISOR;
        if (inside && y === fh - 2) return x % 2 ? VISOR : TOOTH;
        if (y === fh - 1) return p.dark;
        return metal();
      }
      if (face === 'west' || face === 'east') {
        // A hinge disc near the front (the hinge boxes cover it from level 2 on).
        const cx = face === 'west' ? fw - 4 : 0;
        if (x >= cx && x <= cx + 3 && y >= fh - 6 && y <= fh - 3) {
          const corner = (x === cx || x === cx + 3) && (y === fh - 6 || y === fh - 3);
          return corner ? metal() : (x === cx + 1 && y === fh - 5) || (x === cx + 2 && y === fh - 4) ? p.dark : p.accent;
        }
        if (y === fh - 1) return p.dark;
        return y === 0 ? p.dark : metal();
      }
      if (face === 'south') {
        if ((x === 1 || x === fw - 2) && (y === 2 || y === fh - 3)) return p.dark;
        if (y === fh - 1 || y === 0) return p.dark;
        return metal();
      }
      if (face === 'up') {
        // A stripe over the top from level 2 on.
        if (fw >= 12 && Math.abs(x + 0.5 - fw / 2) < 1.5) return p.accent;
        return metal();
      }
      return p.dark;
    }
    case 'jaw':
      if (face === 'up') return x % 2 ? TOOTH : VISOR;
      if (face === 'north' && y === 0) return x % 2 ? TOOTH : p.accent;
      return shade(p.accent, 0.9 + grain(x, y, seed) * 0.15);
    case 'hinge': {
      const mid = (x === 1 || x === 2) && (y === 1 || y === 2);
      return mid && (face === 'west' || face === 'east') ? p.dark : p.accent;
    }
    case 'rod': return p.dark;
    case 'glow': return p.glow;
    case 'brow': return shade(p.dark, 0.9 + grain(x, y, seed) * 0.2);
    case 'tooth': return y === 0 && (face !== 'up' && face !== 'down') ? IVORY : TOOTH;
    case 'tank': return y === 1 ? p.accent : metal();
    case 'horn': return mix(IVORY, p.dark, y / (fh + 1) * 0.6);
    default: return '#ff00ff';
  }
}

/** Every look: [{ level, width, height, boxes (with uv), png }]. */
export function muncherLooks() {
  return SIZES.map((_, level) => {
    const boxes = lookBoxes(level);
    const { width, height } = pack(boxes);
    const png = new PNG({ width, height });
    png.data.fill(0);
    const p = PALETTES[level];
    boxes.forEach((b, i) => {
      for (const [face, [u, v, fw, fh]] of Object.entries(faceRects(b))) {
        for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) png.data.set(hex(texel(b.style, face, x, y, fw, fh, p, i + 1)), ((v + y) * width + u + x) * 4);
      }
    });
    return { level, width, height, boxes, png: PNG.sync.write(png) };
  });
}

/** Bedrock attachable geometry for a look (format 1.12.0), bound to the player's head bone. */
export function bedrockGeometry(look, identifier) {
  return {
    format_version: '1.12.0',
    'minecraft:geometry': [{
      description: { identifier, texture_width: look.width, texture_height: look.height, visible_bounds_width: 3, visible_bounds_height: 3.5, visible_bounds_offset: [0, 1.5, 0] },
      bones: [{
        name: 'head', pivot: [0, 24, 0],
        cubes: look.boxes.map((b) => ({ origin: [b.from[0], 24 - b.from[1] - b.size[1], b.from[2]], size: b.size, uv: b.uv })),
      }],
    }],
  };
}

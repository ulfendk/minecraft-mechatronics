// Pack icon: a giant shark mouth snapping over a hinge, with a hazard stripe along the bottom.
// Drawn at 32x32 and scaled up.
import { PNG } from 'pngjs';
import { hex, mix } from './texture.mjs';

export function packIcon(scale = 8) {
  const N = 32;
  const px = Array.from({ length: N }, (_, y) => new Array(N).fill(mix('#0d3b66', '#3a8fd0', y / 26)));
  const put = (x, y, c) => { if (x >= 0 && x < N && y >= 0 && y < N) px[y][x] = hex(c); };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };

  // Light rays from the surface.
  for (let y = 0; y < 22; y++) for (const x0 of [4, 15, 25]) put(x0 + Math.floor(y / 3), y, mix('#3a8fd0', '#9fd3e6', 0.35 - y / 80));

  // Upper jaw, swung open (a slanted wedge), and lower jaw.
  const grey = '#5f7a8f', light = '#e9eef2', pink = '#d96b84';
  for (let x = 2; x <= 27; x++) {
    const top = Math.round(3 + (27 - x) * 0.25), bottom = Math.round(9 + (27 - x) * 0.22);
    for (let y = top; y <= bottom; y++) put(x, y, y >= bottom - 1 ? light : grey);
    if (x % 3 === 0 && x < 26) { put(x, bottom + 1, '#fffdf2'); put(x, bottom + 2, '#fffdf2'); }
  }
  put(22, 6, '#111111'); put(23, 6, '#111111');
  fill(3, 20, 28, 22, light);
  fill(5, 19, 26, 19, pink);
  for (let x = 4; x <= 26; x += 3) { put(x, 18, '#fffdf2'); put(x, 17, '#fffdf2'); }
  fill(2, 23, 29, 25, grey);

  // The hinge at the back of the jaw: an orange disc with spokes.
  for (let y = 7; y <= 15; y++) for (let x = 24; x <= 32; x++) {
    const d = Math.hypot(x - 28, y - 11);
    if (d < 4.6) put(x, y, d < 1.2 ? '#c9d0d6' : Math.abs(x - 28) < 0.6 || Math.abs(y - 11) < 0.6 ? '#e8731c' : d > 3.6 ? '#b85a14' : '#2b2f33');
  }

  // Hazard stripe.
  for (let y = 27; y < N; y++) for (let x = 0; x < N; x++) px[y][x] = hex(Math.floor((x + y) / 3) % 2 ? '#f2c21b' : '#1b1c1d');

  const png = new PNG({ width: N * scale, height: N * scale });
  for (let y = 0; y < N * scale; y++) for (let x = 0; x < N * scale; x++) {
    png.data.set(px[Math.floor(y / scale)][Math.floor(x / scale)], (y * N * scale + x) * 4);
  }
  return PNG.sync.write(png);
}

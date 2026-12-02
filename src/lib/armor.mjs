// The Muncher Helmet as worn: a 64x32 armour layer in the vanilla layout (only the head part
// is painted). Head faces (layer 1): top 8-16 x 0-8, bottom 16-24 x 0-8, then at y 8-16 the
// right side 0-8, front 8-16, left side 16-24 and back 24-32.
import { PNG } from 'pngjs';
import { grain, hex, mix } from './texture.mjs';

const STEEL = '#8d969e', DARK = '#4c535a', VISOR = '#2b2f33', GLOW = '#7cf27c', ORANGE = '#e8731c', TOOTH = '#fffdf2';

export function muncherLayer() {
  const png = new PNG({ width: 64, height: 32 });
  png.data.fill(0);
  const put = (x, y, c) => png.data.set(typeof c === 'string' ? hex(c) : c, (y * 64 + x) * 4);
  const steel = (x, y) => mix(STEEL, '#b8c0c7', grain(x, y, 4) * 0.35);
  // Steel all over the head: top, bottom rim and the four sides.
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    if (y < 8 && (x < 8 || x >= 24)) continue; // not part of the head's net
    put(x, y, steel(x, y));
  }
  for (let x = 0; x < 32; x++) put(x, 8, DARK); // a rim round the top
  // Front: a dark visor with a green glow, then the jaws: an orange frame with teeth.
  for (let x = 8; x < 16; x++) {
    put(x, 10, VISOR);
    put(x, 11, x % 2 ? GLOW : VISOR);
    put(x, 13, ORANGE);
    put(x, 14, x % 2 ? TOOTH : VISOR);
    put(x, 15, x % 2 ? VISOR : TOOTH);
  }
  // Hinge discs on both sides, where the jaws turn.
  for (const cx of [3, 20]) {
    for (let y = 11; y <= 14; y++) for (let x = cx; x <= cx + 3; x++) put(x, y, (x === cx || x === cx + 3) && (y === 11 || y === 14) ? steel(x, y) : ORANGE);
    put(cx + 1, 12, DARK); put(cx + 2, 13, DARK);
  }
  // Rivets on the back.
  for (const [x, y] of [[25, 10], [30, 10], [25, 14], [30, 14]]) put(x, y, DARK);
  return PNG.sync.write(png);
}

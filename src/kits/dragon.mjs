// The Dragon Kit: a big green dragon lying with its wings spread. Each wing is the moving part
// of a hinge at the shoulder. A sensor hidden under its head notices you, and a controller
// linked to both hinges flaps the wings three times.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const SCALE = 'green_concrete', BELLY = 'lime_concrete', SPIKE = 'red_concrete', BONE = 'gray_concrete', SKIN = 'green_wool';
const TOOTH = `${NS}:shark_tooth`;
const SHOULDER = { y: 4, z: 10 };
/** Membrane length (towards the tail) at each distance from the shoulder. */
const WING = [7, 7, 7, 6, 6, 5, 4, 3, 2];

function blocks() {
  const g = new Grid();
  // Head, with eyes, nostrils, horns and teeth under the snout.
  g.box(-2, 5, 0, 2, 7, 3, SCALE);
  g.box(-1, 4, 0, 1, 4, 2, BELLY);
  g.put(-2, 7, 1, 'yellow_concrete').put(2, 7, 1, 'yellow_concrete');
  g.put(-1, 7, 0, 'black_concrete').put(1, 7, 0, 'black_concrete');
  for (const s of [-1, 1]) g.put(2 * s, 8, 3, 'white_concrete').put(2 * s, 9, 4, 'white_concrete');
  g.put(-1, 3, 0, TOOTH, 'down').put(1, 3, 0, TOOTH, 'down');
  // Neck, body with a pale belly, legs.
  g.box(-1, 3, 4, 1, 6, 6, SCALE);
  g.box(-2, 1, 7, 2, 4, 15, SCALE);
  g.box(-1, 1, 7, 1, 1, 15, BELLY);
  for (const x of [-2, 2]) for (const z of [8, 9, 13, 14]) g.put(x, 0, z, SCALE);
  // Spikes along the back, and the tail.
  for (let z = 5; z <= 19; z += 2) g.put(0, z < 7 ? 7 : z > 15 ? 4 : 5, z, SPIKE);
  g.box(-1, 2, 16, 1, 3, 19, SCALE);
  g.box(0, 2, 20, 0, 2, 23, SCALE);
  g.box(0, 1, 24, 0, 1, 26, SCALE);
  g.put(0, 2, 26, SPIKE).put(0, 1, 27, SPIKE);
  // Wings: a bone along the front edge and skin behind it, spread out flat from the shoulders.
  for (const s of [-1, 1]) {
    WING.forEach((len, i) => {
      const x = s * (4 + i);
      g.put(x, SHOULDER.y, SHOULDER.z - 2, BONE);
      for (let k = 1; k < len; k++) g.put(x, SHOULDER.y, SHOULDER.z - 2 + k, SKIN);
    });
  }
  return g.list();
}

export const dragon = {
  id: 'dragon',
  name: ['Dragon Kit', 'Drage-sæt'],
  icon: pixelIcon([
    '................',
    '.b...........b..',
    '.bb.........bb..',
    '.bsb.......bsb..',
    '.bssb.....bssb..',
    '.bsssb.r.bsssb..',
    '..bsssgggsssb...',
    '...bsgggggsb....',
    '.....ggggg......',
    '.....ggggg......',
    '......ggg.......',
    '......ggg.......',
    '.....gykg.......',
    '.....gggg.......',
    '......ww........',
    '................',
  ], { b: '#555b60', s: '#2f8a3a', g: '#3f9b2e', r: '#c8302c', y: '#f2c21b', k: '#111111', w: '#fffdf2' }),
  recipe: { pattern: ['GGG', 'HSH', 'GCG'], key: { G: 'green_wool', H: `${NS}:hinge`, S: `${NS}:sensor`, C: `${NS}:controller` } },
  blocks: blocks(),
  devices: [
    { name: 'left', kind: 'hinge', at: [-3, SHOULDER.y, SHOULDER.z], facing: 'north', box: [[-12, SHOULDER.y, SHOULDER.z - 2], [-4, SHOULDER.y, SHOULDER.z + 5]], setup: { angle: 45, direction: 0, speed: 4 } },
    { name: 'right', kind: 'hinge', at: [3, SHOULDER.y, SHOULDER.z], facing: 'south', box: [[4, SHOULDER.y, SHOULDER.z - 2], [12, SHOULDER.y, SHOULDER.z + 5]], setup: { angle: 45, direction: 0, speed: 4 } },
    { name: 'controller', kind: 'controller', at: [0, -1, 11], setup: { program: 'bite3', wait: 0, stagger: 0 }, links: ['left', 'right'] },
    { name: 'sensor', kind: 'sensor', at: [0, -1, 1], setup: { range: 6, target: 'players' }, links: ['controller'] },
  ],
  built: ['Walk up to its head and watch it flap', 'Gå hen til hovedet, og se den baske med vingerne'],
  page: [
    'A big dragon whose wings are each on a hinge at the shoulder. A sensor under its head notices you, and a controller linked to both hinges flaps the wings three times.',
    'En stor drage, hvis vinger hver sidder på et hængsel ved skulderen. En sensor under hovedet opdager dig, og en styreenhed, der er forbundet til begge hængsler, basker med vingerne tre gange.',
  ],
  site: {
    title: ['Flapping dragon', 'Baskende drage'],
    lede: [
      'One controller drives two hinges: walk up to the head, and a hidden sensor makes it flap both wings three times.',
      'Én styreenhed driver to hængsler: gå hen til hovedet, så får en skjult sensor den til at baske med begge vinger tre gange.',
    ],
    background: ['#3b2a5c', '#c99a6b'],
    yaw: -35,
    views: [
      { at: { left: 0, right: 0 }, label: ['Wings spread', 'Udbredte vinger'] },
      { at: { left: 45, right: 45 }, label: ['Flapping', 'Basker'] },
    ],
  },
};

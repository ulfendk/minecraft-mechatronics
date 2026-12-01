// The Carousel Kit: a fairground roundabout. Its floor, horses, golden pole and striped canopy
// stand on a turntable set to keep turning; the button by the gate starts and stops it, and
// whoever stands on it rides round.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const CZ = 10; // the centre, in z (x = 0)
const HORSES = ['white_wool', 'brown_wool', 'black_wool', 'light_gray_wool'];

function blocks() {
  const g = new Grid();
  const r = (x, z) => Math.hypot(x, z - CZ);
  const stripe = (x, z) => ((Math.floor(((Math.atan2(z - CZ, x) + Math.PI) / (Math.PI / 4)) + 0.5) % 2) ? 'red_wool' : 'white_wool');
  for (let z = CZ - 9; z <= CZ + 9; z++)
    for (let x = -9; x <= 9; x++) {
      const d = r(x, z);
      if (d <= 5.5) g.put(x, 0, z, 'spruce_planks'); // the turning floor
      else if (d >= 6.3 && d < 7.3 && (Math.abs(x) > 5 || Math.abs(z - CZ) > 5)) g.put(x, 0, z, 'oak_slab'); // a step up onto it
      if (d >= 8.3 && d < 9.2 && !(Math.abs(x) <= 1 && z < CZ)) g.put(x, 0, z, 'oak_fence'); // fence, open at the front
      if (d <= 5.5) g.put(x, 5, z, stripe(x, z));
      if (d <= 3.5) g.put(x, 6, z, stripe(x, z));
      if (d <= 1.5) g.put(x, 7, z, 'red_wool');
    }
  g.put(0, 8, CZ, 'gold_block');
  g.box(0, 1, CZ, 0, 4, CZ, 'gold_block');
  // Four horses on poles, each turned a quarter turn from the last: a body two blocks long and a head.
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([a, b], i) => {
    const at = (s, t) => [3 * a - t * b, 3 * b + t * a].map((v, k) => v + (k ? CZ : 0)).concat([s]);
    const [px, pz] = at(0, 0);
    g.put(px, 1, pz, 'oak_fence').put(px, 3, pz, 'oak_fence').put(px, 4, pz, 'oak_fence');
    g.put(px, 2, pz, HORSES[i]);
    const [bx, bz] = at(0, 1);
    g.put(bx, 2, bz, HORSES[i]).put(bx, 3, bz, HORSES[i]);
  });
  g.put(3, 1, 0, 'stone_button', 'up');
  return g.list();
}

export const carousel = {
  id: 'carousel',
  name: ['Carousel Kit', 'Karrusel-sæt'],
  icon: pixelIcon([
    '.......y........',
    '......rrr.......',
    '....rrwwrrw.....',
    '..rrwwrrwwrrww..',
    '.rwwrrwwrrwwrrw.',
    '...f...y...f....',
    '...f...y...f....',
    '..bbf..y..fkk...',
    '...f...y...f....',
    '...f...y...f....',
    '..ppppppppppppp.',
    '.sssssssssssssss',
    '................',
    '................',
    '................',
    '................',
  ], { y: '#f5d33b', r: '#c8302c', w: '#f4f4f4', f: '#a2834f', b: '#8a5a32', k: '#222222', p: '#6b4a2b', s: '#b8945a' }),
  recipe: { pattern: ['RWR', 'GTG', 'PCP'], key: { R: 'red_wool', W: 'white_wool', G: 'gold_ingot', T: `${NS}:turntable`, P: 'oak_planks', C: `${NS}:controller` } },
  blocks: blocks(),
  devices: [
    { name: 'ride', kind: 'turntable', at: [0, -1, CZ], facing: 'up', box: [[-5, 0, CZ - 5], [5, 8, CZ + 5]], setup: { angle: 360, direction: 0, speed: 1 } },
    { name: 'gate', kind: 'controller', at: [3, 0, 0], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['ride'] },
  ],
  built: ['Climb on and press the button by the gate', 'Kravl op, og tryk på knappen ved lågen'],
  page: [
    'A fairground carousel on a turntable set to keep turning. The button by the gate starts and stops it, and whoever stands on it rides round.',
    'En tivolikarrusel på en drejeskive, der er sat til at dreje hele tiden. Knappen ved lågen starter og stopper den, og den, der står på den, kører rundt.',
  ],
  site: {
    title: ['Carousel', 'Karrusel'],
    lede: [
      'Floor, horses, pole and canopy all stand on one turntable set to keep turning. Step on, press the button by the gate and ride round.',
      'Gulv, heste, stang og baldakin står alle på én drejeskive, der er sat til at dreje hele tiden. Træd op, tryk på knappen ved lågen, og kør rundt.',
    ],
    background: ['#7a3f8f', '#f2b8d2'],
    yaw: -20,
    views: [
      { at: { ride: 0 }, label: ['Standing still', 'Står stille'] },
      { at: { ride: 30 }, label: ['Going round', 'Kører rundt'] },
    ],
  },
};

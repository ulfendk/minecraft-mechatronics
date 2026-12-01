// The Swing Bridge Kit: a footbridge over a canal that sits on a turntable in the middle of
// the water. A quarter turn swings the span round to lie along the canal, so boats can pass.
// The span turns in a round basin, so nothing is in its way.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const BRICK = 'stone_bricks', PAVE = 'smooth_stone', WATER = 'water';
const C = [0, 7]; // the pier, in x and z

function blocks() {
  const g = new Grid();
  const wet = (x, z) => (z >= 4 && z <= 10 && Math.abs(x) <= 12) || Math.hypot(x - C[0], z - C[1]) <= 6.6;
  for (let z = 0; z <= 14; z++)
    for (let x = -13; x <= 13; x++) {
      g.put(x, -3, z, BRICK);
      g.put(x, -2, z, wet(x, z) ? WATER : BRICK);
      g.put(x, -1, z, wet(x, z) ? WATER : PAVE);
    }
  // The pier the turntable stands on.
  g.put(0, -3, 7, BRICK).put(0, -2, 7, BRICK);
  // The span: planks with railings and a lantern at each corner.
  g.box(-2, -1, 2, 2, -1, 12, 'spruce_planks');
  g.box(-2, 0, 2, -2, 0, 12, 'oak_fence').box(2, 0, 2, 2, 0, 12, 'oak_fence');
  for (const x of [-2, 2]) for (const z of [2, 12]) g.put(x, 1, z, 'lantern');
  // Bollards and buttons on the controllers.
  g.put(-5, 1, 1, 'stone_button', 'up');
  g.put(5, 1, 13, 'stone_button', 'up');
  return g.list();
}

export const swing_bridge = {
  id: 'swing_bridge',
  name: ['Swing Bridge Kit', 'Svingbro-sæt'],
  icon: pixelIcon([
    '................',
    '................',
    '..y..........y..',
    '..f..........f..',
    '..ffffffffffff..',
    '..pppppppppppp..',
    '.......tt.......',
    'wwwwwwwssswwwwww',
    'bbbbbbbsssbbbbbb',
    'bbbbbbbsssbbbbbb',
    'bbbbbbbsssbbbbbb',
    'bbbbbbbsssbbbbbb',
    'ssssssssssssssss',
    '................',
    '................',
    '................',
  ], { y: '#ffd25a', f: '#8a6a3d', p: '#6b4a2b', t: '#3a8fd0', s: '#8a8f94', w: '#9fd3e6', b: '#2e6fb8' }),
  recipe: { pattern: ['PPP', 'TCP', 'SSS'], key: { P: 'spruce_planks', T: `${NS}:turntable`, C: `${NS}:controller`, S: 'stone_bricks' } },
  blocks: blocks(),
  devices: [
    { name: 'span', kind: 'turntable', at: [0, -2, 7], facing: 'up', box: [[-2, -1, 2], [2, 1, 12]], setup: { angle: 90, direction: 0, speed: 2 } },
    { name: 'near', kind: 'controller', at: [-5, 0, 1], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['span'] },
    { name: 'far', kind: 'controller', at: [5, 0, 13], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['span'] },
  ],
  built: ['Press a button on the bank to swing the bridge open', 'Tryk på en knap på bredden for at svinge broen op'],
  page: [
    'A footbridge over a canal, on a turntable in the middle of the water. Press the button on either bank and it swings round to lie along the canal, so boats can pass.',
    'En gangbro over en kanal på en drejeskive midt i vandet. Tryk på knappen på en af bredderne, så svinger den rundt og ligger langs kanalen, så både kan komme forbi.',
  ],
  site: {
    title: ['Swing bridge', 'Svingbro'],
    lede: [
      'The span sits on a turntable in the middle of the canal. A quarter turn swings it round to open the channel for boats.',
      'Broen står på en drejeskive midt i kanalen. En kvart omgang svinger den rundt og åbner kanalen for både.',
    ],
    background: ['#2f7fb0', '#a8d8ee'],
    yaw: -30,
    views: [
      { at: { span: 0 }, label: ['Open to walkers', 'Åben for gående'] },
      { at: { span: 45 }, label: ['Swinging', 'Svinger'] },
      { at: { span: 90 }, label: ['Open to boats', 'Åben for både'] },
    ],
  },
};

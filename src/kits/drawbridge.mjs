// The Drawbridge Kit: a castle gate behind a moat. A hinge at the foot of the gate winds the
// plank deck up to stand in the gateway, and lowers it again. A controller with a button on
// each side of the moat raises or lowers it.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const BRICK = 'stone_bricks', DECK = 'spruce_planks', WATER = 'water';

function blocks() {
  const g = new Grid();
  // Near bank, the moat (two deep, walled in) and the paving behind the gate.
  g.box(-9, -1, 0, 9, -1, 2, BRICK);
  g.box(-6, -3, 2, 6, -1, 10, BRICK);
  g.box(-5, -2, 3, 5, -1, 9, WATER);
  g.box(-9, -1, 10, 9, -1, 17, BRICK);
  // The deck lies across the moat.
  g.box(-1, -1, 3, 1, -1, 9, DECK);
  // Gatehouse wall with its gateway, crenellations.
  g.box(-6, 0, 11, 6, 8, 13, BRICK);
  g.clear(-1, 0, 11, 1, 4, 13);
  for (let x = -6; x <= 6; x += 2) g.put(x, 9, 11, BRICK).put(x, 9, 13, BRICK);
  // Towers either side, with flags.
  for (const s of [-1, 1]) {
    g.box(7 * s, 0, 9, 9 * s, 11, 14, BRICK);
    for (const [x, z] of [[7, 9], [9, 9], [7, 14], [9, 14], [8, 9], [8, 14], [7, 11], [9, 12]]) g.put(x * s, 12, z, BRICK);
    g.put(8 * s, 6, 9, 'black_concrete').put(8 * s, 7, 9, 'black_concrete'); // arrow slits
    g.box(8 * s, 12, 12, 8 * s, 14, 12, 'oak_fence');
    g.box(8 * s + s, 13, 12, 8 * s + 2 * s, 14, 12, 'red_wool');
  }
  // Buttons on the controllers (the controllers themselves are devices).
  g.put(-4, 1, 1, 'stone_button', 'up');
  g.put(-3, 1, 15, 'stone_button', 'up');
  return g.list();
}

export const drawbridge = {
  id: 'drawbridge',
  name: ['Drawbridge Kit', 'Vindebro-sæt'],
  icon: pixelIcon([
    '................',
    '.ss........ss...',
    '.ssss....ssss...',
    '.ssssssssssss...',
    '.sssss..sssss...',
    '.ssss.dd.ssss...',
    '.ssss.dd.ssss...',
    '.ssss.dd.ssss...',
    '.ssss.dd.ssss...',
    '.ssss.dd.ssss...',
    '.ssss.hd.ssss...',
    'wwwwwwwwwwwwwwww',
    'wbbbbbbbbbbbbbbw',
    'wbbbbbbbbbbbbbbw',
    'wwwwwwwwwwwwwwww',
    '................',
  ], { s: '#8a8f94', d: '#6b4a2b', h: '#e8731c', w: '#5c6166', b: '#2e6fb8' }),
  recipe: { pattern: ['PPP', 'HCP', 'PPP'], key: { P: 'spruce_planks', H: `${NS}:hinge`, C: `${NS}:controller` } },
  blocks: blocks(),
  devices: [
    { name: 'deck', kind: 'hinge', at: [-2, -1, 10], facing: 'east', box: [[-1, -1, 3], [1, -1, 9]], setup: { angle: 90, direction: 0, speed: 2 } },
    { name: 'outside', kind: 'controller', at: [-4, 0, 1], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['deck'] },
    { name: 'inside', kind: 'controller', at: [-3, 0, 15], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['deck'] },
  ],
  built: ['Press a button by the moat to raise the bridge', 'Tryk på en knap ved voldgraven for at hejse broen'],
  page: [
    'A castle gate behind a moat. A hinge at the foot of the gate winds the bridge up into the gateway. Press the button on either side to raise or lower it.',
    'En borgport bag en voldgrav. Et hængsel ved foden af porten hejser broen op i portåbningen. Tryk på knappen på en af siderne for at hejse eller sænke den.',
  ],
  site: {
    title: ['Drawbridge', 'Vindebro'],
    lede: [
      'A hinge at the foot of the gate winds the deck up into the gateway. A button on each side of the moat raises or lowers it.',
      'Et hængsel ved foden af porten hejser broen op i portåbningen. En knap på hver side af voldgraven hejser eller sænker den.',
    ],
    background: ['#6f9fcf', '#c9e3f2'],
    yaw: 35,
    views: [
      { at: { deck: 0 }, label: ['Down', 'Nede'] },
      { at: { deck: 90 }, label: ['Raised', 'Hejst'] },
    ],
  },
};

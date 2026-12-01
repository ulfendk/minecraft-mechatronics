// The Windmill Kit: a white tower with a timber cap and four sails on a turntable lying on its
// side. The turntable is set to keep turning, so the sails go round as soon as it is built;
// right-click the turntable to stop or start them.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const WALL = 'white_concrete', BASE = 'cobblestone', ROOF = 'spruce_planks', SPOKE = 'dark_oak_planks', SAIL = 'white_wool';
const HUB = [0, 8, 2];

function blocks() {
  const g = new Grid();
  // Tower: a cobblestone floor and plinth, hollow white walls with a door and windows.
  g.box(-3, -1, 4, 3, -1, 10, BASE);
  for (let y = 0; y <= 9; y++)
    for (let z = 4; z <= 10; z++)
      for (let x = -3; x <= 3; x++) if (Math.abs(x) === 3 || z === 4 || z === 10) g.put(x, y, z, y <= 1 ? BASE : WALL);
  g.clear(0, 0, 4, 0, 1, 4);
  for (const [x, z] of [[-3, 7], [3, 7]]) g.put(x, 5, z, 'glass');
  g.put(0, 5, 10, 'glass');
  // Timber cap, stepped like a roof, overhanging at the front.
  for (let i = 0; i <= 3; i++) g.box(-3 + i, 10 + i, 3, 3 - i, 10 + i, 11, ROOF);
  // The sails: four arms, each a spoke with sailcloth on one side, turned a quarter turn each.
  g.put(HUB[0], HUB[1], HUB[2], SPOKE);
  const arm = [];
  for (let r = 1; r <= 7; r++) arm.push([0, r, SPOKE]);
  for (let r = 2; r <= 7; r++) arm.push([1, r, SAIL], [2, r, SAIL]);
  for (const [a, b, id] of arm) {
    for (const [x, y] of [[a, b], [b, -a], [-a, -b], [-b, a]]) g.put(HUB[0] + x, HUB[1] + y, HUB[2], id);
  }
  // Hay bales by the door.
  g.put(-2, 0, 3, 'hay_block').put(-1, 0, 3, 'hay_block').put(-2, 1, 3, 'hay_block');
  return g.list();
}

export const windmill = {
  id: 'windmill',
  name: ['Windmill Kit', 'Vindmølle-sæt'],
  icon: pixelIcon([
    '.w.....w........',
    '..ww..w.........',
    '...ww.w....w....',
    '....wwd..ww.....',
    '.....dhdw.......',
    '....ww.d........',
    '...w..rrr.ww....',
    '..w..rrrrr..w...',
    '.....ccccc......',
    '.....ccccc......',
    '.....ccccc......',
    '.....cc.cc......',
    '.....cc.cc......',
    '....bbbbbbb.....',
    '................',
    '................',
  ], { w: '#f4f4f4', d: '#4a3520', h: '#1f6fb3', r: '#6b4a2b', c: '#e8e8e8', b: '#7a7a7a' }),
  recipe: { pattern: ['WWW', 'WTW', 'SSS'], key: { W: 'white_wool', T: `${NS}:turntable`, S: 'stone_bricks' } },
  blocks: blocks(),
  devices: [
    { name: 'sails', kind: 'turntable', at: [0, 8, 3], facing: 'north', box: [[-8, 0, 2], [8, 16, 2]], setup: { angle: 360, direction: 0, speed: 1 }, active: true },
  ],
  built: ['The sails are turning. Right-click the turntable under the roof to stop them', 'Vingerne drejer. Højreklik på drejeskiven under taget for at stoppe dem'],
  page: [
    'A windmill whose four sails sit on a turntable lying on its side, set to keep turning. Right-click the turntable to stop or start the sails.',
    'En vindmølle, hvis fire vinger sidder på en drejeskive, der ligger på siden og er sat til at dreje hele tiden. Højreklik på drejeskiven for at stoppe eller starte vingerne.',
  ],
  site: {
    title: ['Windmill', 'Vindmølle'],
    lede: [
      'Four sails on a turntable lying on its side, set to keep turning. They go round from the moment the windmill is built.',
      'Fire vinger på en drejeskive, der ligger på siden og er sat til at dreje hele tiden. De drejer, fra møllen er bygget.',
    ],
    background: ['#5a9fd6', '#dff0fa'],
    yaw: -25,
    views: [
      { at: { sails: 0 }, label: ['Sails square', 'Vingerne lige'] },
      { at: { sails: 30 }, label: ['Turning', 'Drejer'] },
    ],
  },
};

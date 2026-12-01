// The Secret Vault Kit: a wall of bookshelves with a hidden door. A button among the shelves
// starts a hidden controller: a hinge swings part of the bookcase open, and a moment later a
// linear actuator lifts a gold treasure on a pedestal out of the vault floor. There is a
// floor button inside to close it all again.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const SHELF = 'bookshelf', TRIM = 'dark_oak_planks', WALL = 'stone_bricks', FLOOR = 'smooth_stone';

function blocks() {
  const g = new Grid();
  // A library floor in front, the bookcase wall with dark wood trim.
  g.box(-6, -1, 3, 6, -1, 5, FLOOR);
  g.box(-6, -1, 6, 6, -1, 6, WALL);
  g.box(-5, 0, 6, 5, 4, 6, SHELF);
  g.box(-6, 5, 6, 6, 5, 6, TRIM);
  g.box(-6, 0, 6, -6, 4, 6, TRIM).box(6, 0, 6, 6, 4, 6, TRIM);
  // The vault behind it: stone walls, floor and ceiling with lights, gold in the corners.
  g.box(-5, -1, 7, 5, -1, 13, FLOOR);
  g.box(-5, 0, 13, 5, 5, 13, WALL);
  for (const x of [-5, 5]) g.box(x, 0, 7, x, 5, 12, WALL);
  g.box(-4, 5, 7, 4, 5, 12, WALL);
  for (const x of [-3, 3]) g.put(x, 5, 10, 'glowstone');
  for (const [x, z] of [[-4, 12], [-3, 12], [-4, 11], [4, 12], [3, 12], [4, 11]]) g.put(x, 0, z, 'gold_block');
  g.put(-4, 1, 12, 'gold_block').put(4, 1, 12, 'emerald_block');
  // The treasure on its pedestal, down in the floor, on top of the linear actuator.
  g.put(0, -3, 10, 'quartz_block').put(0, -2, 10, 'quartz_block').put(0, -1, 10, 'gold_block');
  // Buttons: one among the shelves (next to a controller under the floor), one in the vault floor.
  g.put(4, 0, 5, 'stone_button', 'north');
  g.put(-3, 0, 8, 'stone_button', 'up');
  return g.list();
}

export const vault = {
  id: 'vault',
  name: ['Secret Vault Kit', 'Hemmeligt boks-sæt'],
  icon: pixelIcon([
    'dddddddddddddddd',
    'dbrbgbrbbgbrbgbd',
    'dbrbgbrbbgbrbgbd',
    'dddddddddddddddd',
    'dbgb.......bgbrd',
    'dbgb.......bgbrd',
    'dddd...y...dddd.',
    'dbrb..yyy..brbgd',
    'dbrb..qqq..brbgd',
    'dddd...q...dddd.',
    'dbgb...q...bgbrd',
    'dbgb...q...bgbrd',
    'dddd.sssss.dddd.',
    'dddddddddddddddd',
    '................',
    '................',
  ], { d: '#4a3520', b: '#7a5a3a', r: '#a8322c', g: '#3a7a3a', y: '#f5d33b', q: '#ece6dc', s: '#8a8f94' }),
  recipe: { pattern: ['BBB', 'HCL', 'BGB'], key: { B: 'bookshelf', H: `${NS}:hinge`, C: `${NS}:controller`, L: `${NS}:linear_actuator`, G: 'gold_ingot' } },
  blocks: blocks(),
  devices: [
    { name: 'door', kind: 'hinge', at: [2, -1, 6], facing: 'up', box: [[-1, 0, 6], [1, 2, 6]], setup: { angle: 90, direction: 0, speed: 2 } },
    { name: 'treasure', kind: 'linear_actuator', at: [0, -4, 10], facing: 'up', box: [[0, -3, 10], [0, -1, 10]], setup: { distance: 2, speed: 1 } },
    { name: 'shelf', kind: 'controller', at: [4, -1, 5], setup: { program: 'toggle', wait: 0, stagger: 10 }, links: ['door', 'treasure'] },
    { name: 'floor', kind: 'controller', at: [-3, -1, 8], setup: { program: 'toggle', wait: 0, stagger: 10 }, links: ['door', 'treasure'] },
  ],
  built: ['One of the bookshelves has a button...', 'En af bogreolerne har en knap...'],
  page: [
    'A wall of bookshelves with a hidden door. Press the button among the shelves: a hinge swings the bookcase open, and a linear actuator lifts a treasure out of the vault floor. A button in the vault floor closes it again.',
    'En væg af bogreoler med en skjult dør. Tryk på knappen mellem reolerne: et hængsel svinger reolen op, og en lineær aktuator løfter en skat op af boksens gulv. En knap i boksens gulv lukker den igen.',
  ],
  site: {
    title: ['Secret vault', 'Hemmelig boks'],
    lede: [
      'A button among the shelves starts a hidden controller: a hinge swings the bookcase open, and a moment later a linear actuator lifts the treasure out of the floor.',
      'En knap mellem reolerne starter en skjult styreenhed: et hængsel svinger reolen op, og et øjeblik efter løfter en lineær aktuator skatten op af gulvet.',
    ],
    background: ['#3a2a1f', '#b08a5a'],
    yaw: 30,
    pitch: 38,
    cutaway: [[[-4, 5, 7], [4, 5, 12]]],
    views: [
      { at: { door: 0, treasure: 0 }, label: ['Just a bookcase', 'Bare en reol'] },
      { at: { door: 90, treasure: 2 }, label: ['Open', 'Åben'] },
    ],
  },
};

// The Shark Kit: a giant shark lying on the ground with its mouth open. Its upper jaw is the
// moving part of a hinge at the back of the mouth; a sensor hidden under the tongue tells a
// controller to snap the jaw shut (and open it again) when someone walks into the mouth.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const GREY = 'gray_concrete', LIGHT = 'light_gray_concrete', WHITE = 'white_concrete', PINK = 'pink_concrete', BLACK = 'black_concrete';
const TOOTH = `${NS}:shark_tooth`;

function blocks() {
  const g = new Grid();
  // Lower jaw (stays put): white belly, a pink tongue inside a white rim with teeth pointing up.
  g.box(-3, 0, 0, 3, 1, 10, WHITE);
  g.box(-2, 1, 1, 2, 1, 9, PINK);
  for (let x = -2; x <= 2; x += 2) g.put(x, 2, 0, TOOTH, 'up');
  for (let z = 2; z <= 8; z += 2) g.put(-3, 2, z, TOOTH, 'up').put(3, 2, z, TOOTH, 'up');
  // Throat and cheeks.
  g.box(-2, 2, 10, 2, 3, 10, BLACK);
  g.box(-3, 2, 10, -3, 3, 10, GREY).box(3, 2, 10, 3, 3, 10, GREY);
  // Upper jaw (the hinge's part): teeth pointing down under a white rim, pink palate, grey head, eyes.
  for (const x of [-1, 1]) g.put(x, 3, 0, TOOTH, 'down');
  for (let z = 1; z <= 9; z += 2) g.put(-3, 3, z, TOOTH, 'down').put(3, 3, z, TOOTH, 'down');
  g.box(-3, 4, 0, 3, 4, 10, WHITE);
  g.box(-2, 4, 1, 2, 4, 9, PINK);
  g.box(-3, 5, 0, 3, 5, 10, GREY);
  g.box(-2, 6, 1, 2, 6, 10, GREY);
  g.put(-3, 5, 3, BLACK).put(3, 5, 3, BLACK);
  // Pillar under the hinge.
  g.box(-4, 0, 10, -4, 3, 10, GREY);
  // Body: a neck below the swinging jaw, then the full body, fins and tail.
  g.box(-3, 0, 11, 3, 0, 11, WHITE);
  g.box(-3, 1, 11, 3, 4, 11, GREY);
  g.box(-3, 0, 12, 3, 1, 17, WHITE);
  g.box(-3, 2, 12, 3, 5, 17, GREY);
  g.box(-2, 6, 12, 2, 6, 17, GREY);
  for (let z = 13; z <= 16; z++) g.put(-3, 3, z, LIGHT).put(3, 3, z, LIGHT); // gill line
  for (const [z, h] of [[13, 10], [14, 9], [15, 8], [16, 7]]) g.box(0, 7, z, 0, h, z, GREY); // dorsal fin
  g.box(-5, 1, 13, -4, 1, 14, GREY).box(4, 1, 13, 5, 1, 14, GREY); // pectoral fins
  g.box(-2, 1, 18, 2, 5, 19, GREY);
  g.box(-1, 2, 20, 1, 4, 21, GREY);
  for (const [y0, y1, z] of [[1, 7, 22], [0, 8, 23], [2, 6, 21]]) g.box(0, y0, z, 0, y1, z, GREY); // tail fin
  return g.list();
}

export const shark = {
  id: 'shark',
  name: ['Shark Kit', 'Hajsæt'],
  icon: pixelIcon([
    '................',
    '.......g........',
    '......gg........',
    '.....ggg........',
    '...gggggggggg...',
    '..ggggggggggggg.',
    '.ggggkgggggggg..',
    '.gggggggggggg...',
    '.gwwwwww........',
    '..t.t.t.........',
    '..t.t.t.........',
    '.wwwwwwww.......',
    '..wwwwwwwwww....',
    '...wwwwwwww.....',
    '................',
    '................',
  ], { g: '#5f7a8f', k: '#111111', w: '#e9eef2', t: '#fffdf2' }),
  recipe: { pattern: ['BBB', 'HCS', 'BBB'], key: { B: 'bone_block', H: `${NS}:hinge`, C: `${NS}:controller`, S: `${NS}:sensor` } },
  blocks: blocks(),
  devices: [
    { name: 'jaw', kind: 'hinge', at: [-4, 4, 10], facing: 'east', box: [[-3, 3, 0], [3, 7, 10]], setup: { angle: 45, direction: 0, speed: 4 }, active: true },
    { name: 'controller', kind: 'controller', at: [0, 0, 12], setup: { program: 'pulse', wait: 10, stagger: 0 }, links: ['jaw'] },
    { name: 'sensor', kind: 'sensor', at: [0, 0, 5], setup: { range: 4, target: 'players' }, links: ['controller'] },
  ],
  built: ['Walk into its mouth... if you dare!', 'Gå ind i gabet... hvis du tør!'],
  page: [
    'A giant shark, ready wired: a hinge swings its upper jaw, and a sensor under its tongue makes it snap shut when someone walks in.',
    'En kæmpehaj, klar til brug: et hængsel svinger dens overkæbe, og en sensor under tungen får den til at smække i, når nogen går ind.',
  ],
  site: {
    title: ['Shark', 'Haj'],
    lede: [
      'A hinge swings the upper jaw, a sensor hidden under the tongue notices you, and a controller snaps the jaw shut and opens it again.',
      'Et hængsel svinger overkæben, en sensor gemt under tungen opdager dig, og en styreenhed smækker kæben i og åbner den igen.',
    ],
    background: ['#1d5f96', '#6fb0de'],
    yaw: -35,
    views: [
      { at: { jaw: 45 }, label: ['Waiting, mouth open', 'Venter med åbent gab'] },
      { at: { jaw: 20 }, label: ['Snapping shut', 'Smækker i'] },
      { at: { jaw: 0 }, label: ['Shut', 'Lukket'] },
    ],
  },
};

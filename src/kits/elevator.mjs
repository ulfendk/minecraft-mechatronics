// The Elevator Kit: a glass lift shaft with a landing at the top. A linear actuator under the
// floor of the cabin pushes it up eight blocks on its rod; whoever stands on it rides along.
// There is a call button at the bottom and one on the landing.
import { NS } from '../lib/constants.mjs';
import { pixelIcon } from '../lib/texture.mjs';
import { Grid } from './grid.mjs';

const STEEL = `${NS}:steel_plate`, HAZARD = `${NS}:hazard_plate`, GLASS = 'glass';

function blocks() {
  const g = new Grid();
  // Corner posts, a steel rim at ground level, glass sides and back.
  for (const x of [-2, 2]) for (const z of [1, 5]) g.box(x, -1, z, x, 10, z, STEEL);
  for (const x of [-2, 2]) {
    g.box(x, -1, 2, x, -1, 4, STEEL);
    g.box(x, 0, 2, x, 9, 4, GLASS);
  }
  g.box(-1, -1, 5, 1, -1, 5, STEEL);
  g.box(-1, 0, 5, 1, 6, 5, GLASS);
  // The front is open at the bottom (the way in) and glazed above.
  g.box(-1, 2, 1, 1, 9, 1, GLASS);
  g.box(-1, -1, 1, 1, -1, 1, STEEL);
  // Roof with a light.
  g.box(-2, 10, 1, 2, 10, 5, STEEL);
  g.put(0, 10, 3, 'glowstone');
  // The landing at the top, on legs, with a railing; the back of the shaft is open onto it.
  g.box(-2, 7, 5, 2, 7, 9, STEEL);
  for (const x of [-2, 2]) g.box(x, -1, 9, x, 6, 9, STEEL);
  g.box(-2, 8, 9, 2, 8, 9, 'iron_bars');
  g.box(-2, 8, 6, -2, 8, 8, 'iron_bars').box(2, 8, 6, 2, 8, 8, 'iron_bars');
  // The cabin floor.
  g.box(-1, -1, 2, 1, -1, 4, HAZARD);
  // Call buttons on the controllers.
  g.put(-3, 1, 0, 'stone_button', 'up');
  g.put(1, 9, 8, 'stone_button', 'up');
  return g.list();
}

export const elevator = {
  id: 'elevator',
  name: ['Elevator Kit', 'Elevator-sæt'],
  icon: pixelIcon([
    '...ssssssssss...',
    '...s........s...',
    '...sggggggggs...',
    '...sg......gs...',
    '...sg......gs...',
    '...sg.hhhh.gs...',
    '...sg..r...gs...',
    '...sg..r...gs...',
    '...sg..r...gs...',
    '...sg..r...gs...',
    '...sg..r...gs...',
    '...sg..r...gs...',
    '...s...r....s...',
    '...ssssassssss..',
    '................',
    '................',
  ], { s: '#8d969e', g: '#bfe4f2', h: '#f2c21b', r: '#c9d0d6', a: '#e8731c' }),
  recipe: { pattern: ['SGS', 'SLS', 'SCS'], key: { S: `${NS}:steel_plate`, G: 'glass', L: `${NS}:linear_actuator`, C: `${NS}:controller` } },
  blocks: blocks(),
  devices: [
    { name: 'cabin', kind: 'linear_actuator', at: [0, -2, 3], facing: 'up', box: [[-1, -1, 2], [1, -1, 4]], setup: { distance: 8, speed: 2 } },
    { name: 'bottom', kind: 'controller', at: [-3, 0, 0], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['cabin'] },
    { name: 'top', kind: 'controller', at: [1, 8, 8], setup: { program: 'toggle', wait: 0, stagger: 0 }, links: ['cabin'] },
  ],
  built: ['Stand on the cabin floor and press the button', 'Stil dig på gulvet i kabinen, og tryk på knappen'],
  page: [
    'A glass lift shaft with a landing at the top. A linear actuator under the cabin floor pushes it up eight blocks, and you ride along. Call it with the button at the bottom or on the landing.',
    'En elevatorskakt af glas med en afsats øverst. En lineær aktuator under kabinens gulv skubber den otte blokke op, og du kører med. Kald den med knappen nederst eller på afsatsen.',
  ],
  site: {
    title: ['Elevator', 'Elevator'],
    lede: [
      'A linear actuator under the cabin floor pushes it eight blocks up on its rod, and you ride along. There is a call button at the bottom and one on the landing.',
      'En lineær aktuator under kabinens gulv skubber den otte blokke op på sin stang, og du kører med. Der er en kaldeknap nederst og en på afsatsen.',
    ],
    background: ['#46525e', '#a9b8c6'],
    yaw: 40,
    views: [
      { at: { cabin: 0 }, label: ['At the bottom', 'Nede'] },
      { at: { cabin: 8 }, label: ['At the top', 'Oppe'] },
    ],
  },
};

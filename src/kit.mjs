// The Shark Kit: a giant shark lying on the ground with its mouth open. Its upper jaw is the
// moving part of a hinge at the back of the mouth; a sensor hidden under the tongue tells a
// controller to snap the jaw shut (and open it again) when someone walks into the mouth.
//
// Local coordinates: x across (-3..3 is the head), y up from the ground, z away from the
// player who places it (the mouth is at z = 0 and faces the player). Both editions build it
// from this one list (tools/build.mjs writes it for the scripts and for Java).
import { NS } from './lib/constants.mjs';

const GREY = 'gray_concrete', LIGHT = 'light_gray_concrete', WHITE = 'white_concrete', PINK = 'pink_concrete', BLACK = 'black_concrete';
const TOOTH = `${NS}:shark_tooth`;

/** The hinge: on the left of the back of the mouth, its front facing across the head (+x). */
export const HINGE = { at: [-4, 4, 10], facing: 'east' };
/** The hinge's moving part: the whole upper jaw (local box, inclusive). */
export const JAW_BOX = [[-3, 3, 0], [3, 7, 10]];
export const SENSOR = [0, 0, 5];
export const CONTROLLER = [0, 0, 12];
/** How the kit sets up its devices. */
export const SETUP = {
  hinge: { angle: 45, direction: 0, speed: 4 },
  controller: { program: 'pulse', wait: 10, stagger: 0 },
  sensor: { range: 4, target: 'players' },
};

/** [x, y, z, block, facing?] in build order (bottom up). */
export function sharkBlocks() {
  const cells = new Map();
  const put = (x, y, z, b, f) => cells.set(`${x},${y},${z}`, [x, y, z, b, f]);
  const box = (x0, y0, z0, x1, y1, z1, b) => {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, b);
  };

  // Lower jaw (stays put): white belly, a pink tongue inside a white rim with teeth pointing up.
  box(-3, 0, 0, 3, 0, 10, WHITE);
  box(-3, 1, 0, 3, 1, 10, WHITE);
  box(-2, 1, 1, 2, 1, 9, PINK);
  for (let x = -2; x <= 2; x += 2) put(x, 2, 0, TOOTH, 'up');
  for (let z = 2; z <= 8; z += 2) { put(-3, 2, z, TOOTH, 'up'); put(3, 2, z, TOOTH, 'up'); }
  // Throat and cheeks.
  box(-2, 2, 10, 2, 3, 10, BLACK);
  put(-3, 2, 10, GREY); put(-3, 3, 10, GREY); put(3, 2, 10, GREY); put(3, 3, 10, GREY);
  // Upper jaw (the hinge's part): teeth pointing down under a white rim, pink palate, grey head, eyes.
  for (const x of [-1, 1]) put(x, 3, 0, TOOTH, 'down');
  for (let z = 1; z <= 9; z += 2) { put(-3, 3, z, TOOTH, 'down'); put(3, 3, z, TOOTH, 'down'); }
  box(-3, 4, 0, 3, 4, 10, WHITE);
  box(-2, 4, 1, 2, 4, 9, PINK);
  box(-3, 5, 0, 3, 5, 10, GREY);
  box(-2, 6, 1, 2, 6, 10, GREY);
  put(-3, 5, 3, BLACK); put(3, 5, 3, BLACK);
  // Pillar under the hinge.
  box(-4, 0, 10, -4, 3, 10, GREY);

  // Body: a neck below the swinging jaw, then the full body, fins and tail.
  box(-3, 0, 11, 3, 0, 11, WHITE);
  box(-3, 1, 11, 3, 4, 11, GREY);
  box(-3, 0, 12, 3, 1, 17, WHITE);
  box(-3, 2, 12, 3, 5, 17, GREY);
  box(-2, 6, 12, 2, 6, 17, GREY);
  for (let z = 13; z <= 16; z++) put(-3, 3, z, LIGHT), put(3, 3, z, LIGHT); // gill line
  for (const [z, h] of [[13, 10], [14, 9], [15, 8], [16, 7]]) box(0, 7, z, 0, h, z, GREY); // dorsal fin
  box(-5, 1, 13, -4, 1, 14, GREY); box(4, 1, 13, 5, 1, 14, GREY); // pectoral fins
  box(-2, 1, 18, 2, 5, 19, GREY);
  box(-1, 2, 20, 1, 4, 21, GREY);
  for (const [y0, y1, z] of [[1, 7, 22], [0, 8, 23], [2, 6, 21]]) box(0, y0, z, 0, y1, z, GREY); // tail fin

  // Devices.
  put(...HINGE.at, `${NS}:hinge`, HINGE.facing);
  put(...SENSOR, `${NS}:sensor`);
  put(...CONTROLLER, `${NS}:controller`);

  return [...cells.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
}

/** Everything the scripts and the Java mod need to build the kit. */
export function kitData() {
  return { blocks: sharkBlocks(), hinge: HINGE, jawBox: JAW_BOX, sensor: SENSOR, controller: CONTROLLER, setup: SETUP };
}

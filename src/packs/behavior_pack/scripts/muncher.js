// The Muncher Helmet: wear it and hold sneak (with no block in your hand), and its jaws eat the
// block you look at. Blocks feed you, ores give experience, and the more you eat, the better you
// get (muncher_rules.js, from src/lib/muncher.mjs; the Java mod follows the same rules).
import { BlockTypes, EquipmentSlot, GameMode, system, world } from '@minecraft/server';
import { KEEP } from './data.js';
import { foodOf, LEVELS, levelOf, REACH, toNext, xpOf } from './muncher_rules.js';
import { NS } from './util.js';

const HELMET = `${NS}:muncher_helmet`;
const EATEN = `${NS}:eaten`;
const RULE = `${NS}:munch_off`;
const bare = (id) => id.replace(/^minecraft:/, '');

/** Per player, not saved: ticks to the next bite, food not yet given, whether we gave effects. */
const live = new Map();
const liveOf = (player) => {
  let s = live.get(player.id);
  if (!s) live.set(player.id, (s = { wait: 0, food: 0, effects: false, healthLevel: -1 }));
  return s;
};

export const munchAllowed = () => !world.getDynamicProperty(RULE);
export function setMunch(on) {
  world.setDynamicProperty(RULE, on ? undefined : true);
}

export const eatenBy = (player) => Number(player.getDynamicProperty(EATEN) ?? 0);

/** May the helmet eat this block? */
export function edible(block) {
  if (!block || block.isAir || block.isLiquid) return false;
  const id = block.typeId;
  if (id.startsWith(`${NS}:`) && !['shark_tooth', 'steel_plate', 'hazard_plate'].includes(id.slice(NS.length + 1))) return false;
  if (KEEP.test(bare(id))) return false;
  try {
    if (block.getComponent('minecraft:inventory')) return false;
  } catch {}
  return true;
}

/** Eats a block (it is gone, nothing drops). Returns { food, xp } it was worth, or undefined. */
export function eatBlock(dim, block) {
  if (!edible(block)) return undefined;
  const id = block.typeId;
  const at = { x: block.location.x + 0.5, y: block.location.y + 0.5, z: block.location.z + 0.5 };
  block.setType('minecraft:air');
  try {
    dim.playSound('random.eat', at, { volume: 0.8, pitch: 0.7 + Math.random() * 0.3 });
    dim.playSound('dig.stone', at, { volume: 0.6 });
  } catch {}
  return { food: foodOf(id), xp: xpOf(id) };
}

const equipped = (player, slot) => {
  try {
    return player.getComponent('minecraft:equippable')?.getEquipment(slot);
  } catch {
    return undefined;
  }
};

/** The level's effects while the helmet is worn (health boost is only topped up, so you keep your hearts). */
function giveEffects(player, s, level) {
  for (const [id, amplifier] of LEVELS[level].effects) {
    try {
      if (id === 'health_boost') {
        const have = player.getEffect('health_boost');
        if (have && have.amplifier === amplifier && have.duration > 200) continue;
        player.addEffect(id, 2400, { amplifier, showParticles: false });
      } else player.addEffect(id, 300, { amplifier, showParticles: false });
    } catch {}
  }
  s.effects = level > 0;
}

function takeEffects(player, s, level) {
  for (const [id] of LEVELS[level].effects) {
    try { player.removeEffect(id); } catch {}
  }
  s.effects = false;
}

function status(player, count) {
  const level = levelOf(count);
  const next = toNext(count);
  try {
    player.onScreenDisplay.setActionBar({
      rawtext: [next
        ? { translate: `${NS}.munch.status`, with: [String(count), String(level), String(next)] }
        : { translate: `${NS}.munch.status_top`, with: [String(count), String(level)] }],
    });
  } catch {}
}

let tick = 0;
function step() {
  tick += 2;
  for (const player of world.getAllPlayers()) {
    if (!player.isValid) continue;
    const s = liveOf(player);
    const wearing = equipped(player, EquipmentSlot.Head)?.typeId === HELMET;
    const count = eatenBy(player);
    const level = levelOf(count);
    if (!wearing) {
      if (s.effects) takeEffects(player, s, level);
      continue;
    }
    if (tick % 20 === 0) giveEffects(player, s, level);
    s.wait -= 2;
    if (!player.isSneaking || s.wait > 0 || !munchAllowed()) continue;
    const held = equipped(player, EquipmentSlot.Mainhand)?.typeId;
    if (held && BlockTypes.get(held)) continue; // sneaking to place a block
    let mode;
    try { mode = player.getGameMode(); } catch {}
    if (mode === GameMode.Adventure || mode === GameMode.Spectator) continue;
    let hit;
    try { hit = player.getBlockFromViewDirection({ maxDistance: REACH }); } catch {}
    const got = hit && eatBlock(player.dimension, hit.block);
    if (!got) continue;
    s.wait = LEVELS[level].bite;
    // Food adds up, and whole points feed you.
    s.food += got.food;
    if (s.food >= 1) {
      const points = Math.floor(s.food);
      s.food -= points;
      try { player.addEffect('saturation', 1, { amplifier: points - 1, showParticles: false }); } catch {}
    }
    if (got.xp) try { player.addExperience(got.xp); } catch {}
    const now = count + 1;
    player.setDynamicProperty(EATEN, now);
    status(player, now);
    const reached = levelOf(now);
    if (reached > level) {
      try {
        player.onScreenDisplay.setTitle({ translate: `${NS}.munch.level`, with: [String(reached)] }, {
          subtitle: { translate: `${NS}.munch.level.${reached}` }, fadeInDuration: 5, stayDuration: 50, fadeOutDuration: 15,
        });
        player.dimension.playSound('random.levelup', player.location);
      } catch {}
      giveEffects(player, s, reached);
    }
  }
}

export function startMuncher() {
  system.runInterval(step, 2);
}

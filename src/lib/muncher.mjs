// The Muncher Helmet's rules, shared by the build (tests, Java's rules.json) and the Bedrock
// scripts (copied to scripts/muncher_rules.js). dk.ulfen.mechatronics.device.Muncher follows
// the same rules on Java. No imports: the Bedrock copy must stand alone.
//
// Wear the helmet and hold sneak (not holding a block): it eats the block you look at. Blocks
// feed you, ores give experience, and the more you eat, the better you get.

/** How far the jaws reach (blocks). */
export const REACH = 4.5;

/**
 * Levels by blocks eaten: the effects you have while wearing the helmet, and how many ticks
 * between bites. Effect ids are the same on both editions.
 */
export const LEVELS = [
  { at: 0, bite: 6, effects: [] },
  { at: 50, bite: 5, effects: [['haste', 0]] },
  { at: 200, bite: 5, effects: [['haste', 0], ['speed', 0]] },
  { at: 500, bite: 4, effects: [['haste', 1], ['speed', 0], ['strength', 0]] },
  { at: 1000, bite: 4, effects: [['haste', 1], ['speed', 0], ['strength', 0], ['health_boost', 0]] },
  { at: 2500, bite: 3, effects: [['haste', 1], ['speed', 0], ['strength', 0], ['health_boost', 1], ['resistance', 0]] },
];

/** Food points per block (patterns on the bare block id, first match wins). */
export const FOOD = [
  ['cake|.*candle_cake', 7],
  ['melon|melon_block|pumpkin|carved_pumpkin|hay_block|honey_block|sweet_berry_bush|cocoa|beetroots|carrots|potatoes|wheat', 4],
  ['.*_mushroom_block|.*_mushroom|kelp|dried_kelp_block|sugar_cane|bamboo|cactus|.*_leaves|moss_block|.*_wart_block|nether_wart', 2],
  ['.*_log|.*_wood|.*_planks|.*_stem|.*_hyphae|bamboo_block|.*_wool|.*_carpet', 1],
  ['.*', 0.25],
];

/** Experience per block (patterns on the bare block id). Blocks of nothing special give none. */
export const XP = [
  ['ancient_debris', 8],
  ['diamond_block|emerald_block|netherite_block', 20],
  ['gold_block|lapis_block|redstone_block', 6],
  ['iron_block|copper_block|coal_block|raw_.*_block', 4],
  ['(deepslate_)?(diamond|emerald)_ore', 5],
  ['(deepslate_|nether_)?(gold|redstone|lapis)_ore|nether_quartz_ore', 2],
  ['(deepslate_)?(coal|copper|iron)_ore', 1],
];

const lookup = (table, id) => {
  const bare = id.replace(/^minecraft:/, '');
  for (const [pattern, v] of table) if (new RegExp(`^(${pattern})$`).test(bare)) return v;
  return 0;
};

/** Food points one block is worth. */
export const foodOf = (id) => lookup(FOOD, id);
/** Experience one block is worth. */
export const xpOf = (id) => lookup(XP, id);

/** The level (0-5) for a number of blocks eaten. */
export function levelOf(count) {
  let level = 0;
  LEVELS.forEach((l, i) => { if (count >= l.at) level = i; });
  return level;
}

/** Blocks still to eat to the next level, or 0 at the top. */
export function toNext(count) {
  const next = LEVELS[levelOf(count) + 1];
  return next ? next.at - count : 0;
}

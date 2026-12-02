// Which blocks a moving part may take along, and which blocks it may move into.
// Patterns are block ids without the namespace; '*' matches any text. The same ids are used
// on both editions (Bedrock-only and Java-only names are both listed where they differ).
// On Java, blocks with a block entity (chests, signs, ...) are never moved either.

/** Special blocks and blocks with contents or text: never moved, and never eaten by the Muncher Helmet. */
export const KEEP = [
  'bedrock', 'barrier', 'structure_void', 'structure_block', 'jigsaw', 'light', 'light_block*',
  'command_block', 'chain_command_block', 'repeating_command_block',
  'end_portal', 'end_portal_frame', 'end_gateway', 'nether_portal', 'portal',
  'spawner', 'mob_spawner', 'trial_spawner', 'vault', 'reinforced_deepslate',
  'moving_piston', 'moving_block', 'piston_head', 'piston_arm_collision', 'sticky_piston_arm_collision',
  'piston', 'sticky_piston',
  // Blocks with contents or text (block entities): moving them would lose what is in them.
  '*chest', 'barrel', '*shulker_box', 'furnace', 'lit_furnace', 'blast_furnace', 'lit_blast_furnace', 'smoker', 'lit_smoker',
  'hopper', 'dropper', 'dispenser', 'crafter', 'brewing_stand', 'beacon', 'enchanting_table', 'lectern', 'jukebox',
  '*_sign', '*_hanging_sign', 'sign', '*_banner', 'banner', '*_skull', '*_head', 'skull', 'campfire', 'soul_campfire', 'bell',
  'beehive', 'bee_nest', 'decorated_pot', 'chiseled_bookshelf', 'conduit', 'frame', 'glow_frame', 'flower_pot', 'cauldron',
  'daylight_detector', 'daylight_detector_inverted', 'comparator', 'powered_comparator', 'unpowered_comparator',
  'sculk_sensor', 'calibrated_sculk_sensor', 'sculk_shrieker', 'sculk_catalyst', 'end_crystal', 'respawn_anchor',
  'brushable_block', 'suspicious_sand', 'suspicious_gravel', 'creaking_heart', 'test_block', 'test_instance_block',
];

/** Never part of a moving part: they stay where they are (and then block the motion). */
export const NEVER = [
  ...KEEP,
  // Two-block things that fall apart when moved a block at a time.
  '*_bed', 'bed', '*_door', 'tall_grass', 'large_fern', 'sunflower', 'lilac', 'rose_bush', 'peony', 'pitcher_plant',
  'double_plant', 'tall_seagrass', 'small_dripleaf*', 'big_dripleaf_stem',
  // Blocks that fall: they would drop out of a part in mid-air (and the ground is often made of them).
  'sand', 'red_sand', 'gravel', '*concrete_powder', 'anvil', 'chipped_anvil', 'damaged_anvil', 'dragon_egg', 'scaffolding', 'pointed_dripstone',
];

/** Cells a part may move into (besides air and liquids). */
export const REPLACEABLE = [
  'air', 'cave_air', 'void_air', 'water', 'flowing_water', 'lava', 'flowing_lava',
  'short_grass', 'tallgrass', 'fern', 'dead_bush', 'deadbush', 'snow_layer', 'fire', 'soul_fire',
  'vine', 'seagrass', 'short_dry_grass', 'tall_dry_grass', 'bush', 'leaf_litter',
];

/** Turns a pattern list into one RegExp over ids without the namespace. */
export function patternRegex(patterns) {
  const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return `^(?:${patterns.map(esc).join('|')})$`;
}

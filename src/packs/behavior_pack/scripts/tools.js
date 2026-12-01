// The wrench, linker, remote, kits and handbook, and right-clicking devices by hand.
import { GameMode, system } from '@minecraft/server';
import { buildKit, kitById } from './kit.js';
import { openHandbook } from './handbook.js';
import { canLink, deviceAt, isActuator, linkRangeOk, setActive, trigger } from './devices.js';
import { cycle, LINK_RANGE, MAX_BOX, SETTINGS } from './pose.js';
import { getDevice, touch } from './store.js';
import { actionBar, cardinal, nameText, NS, parseKey, settingText, valueText } from './util.js';

/** Per player: which setting the wrench changes (per kind), and the linker's selection. */
const players = new Map();
const stateOf = (player) => {
  let s = players.get(player.id);
  if (!s) players.set(player.id, (s = { setting: {}, source: undefined, corner: undefined, box: undefined, last: -1 }));
  return s;
};

function consume(player) {
  try {
    if (player.getGameMode() === GameMode.Creative) return;
    const inv = player.getComponent('minecraft:inventory').container;
    inv.setItem(player.selectedSlotIndex);
  } catch {}
}

// ---------------------------------------------------------------- wrench

function wrench(player, block) {
  const found = deviceAt(block);
  if (!found) return;
  const { key, dev } = found;
  const s = stateOf(player);
  const list = SETTINGS[dev.k];
  let idx = s.setting[dev.k] ?? 0;
  if (player.isSneaking) {
    idx = (idx + 1) % list.length;
    s.setting[dev.k] = idx;
    actionBar(player, `${NS}.setting.next`, [settingText(list[idx].id)]);
    player.playSound('random.click', { pitch: 1.4 });
    return;
  }
  const id = list[idx].id;
  // Turning the other way would leave the part where it is now in the wrong place: only at rest.
  if (id === 'direction' && dev.pose !== 0) {
    actionBar(player, `${NS}.at_rest`);
    return;
  }
  dev.s[id] = cycle(dev.k, dev.s, id);
  touch(key);
  actionBar(player, `${NS}.setting`, [settingText(id), valueText(id, dev.s[id])]);
  player.playSound('random.click');
}

// ---------------------------------------------------------------- linker

function linker(player, block) {
  const s = stateOf(player);
  const found = block ? deviceAt(block) : undefined;
  if (!block || (player.isSneaking && !found)) {
    s.source = s.corner = s.box = undefined;
    actionBar(player, `${NS}.cleared`);
    return;
  }
  if (found) {
    const { key, dev } = found;
    if (isActuator(dev) && player.isSneaking) {
      if (dev.pose !== 0) return actionBar(player, `${NS}.at_rest`);
      dev.box = null;
      touch(key);
      return actionBar(player, `${NS}.box_cleared`);
    }
    if (isActuator(dev) && s.box && s.box.dim === block.dimension.id) {
      if (dev.pose !== 0) return actionBar(player, `${NS}.at_rest`);
      const p = block.location;
      const [a, b] = s.box.corners;
      dev.box = [Math.min(a.x, b.x) - p.x, Math.min(a.y, b.y) - p.y, Math.min(a.z, b.z) - p.z, Math.max(a.x, b.x) - p.x, Math.max(a.y, b.y) - p.y, Math.max(a.z, b.z) - p.z];
      touch(key);
      s.box = s.corner = undefined;
      player.playSound('random.orb');
      return actionBar(player, `${NS}.box_set`);
    }
    const source = s.source && getDevice(s.source);
    if (source && s.source !== key && canLink(source, dev)) {
      if (!linkRangeOk(s.source, key)) return actionBar(player, `${NS}.too_far`, [LINK_RANGE]);
      source.links ??= [];
      const i = source.links.indexOf(key);
      if (i >= 0) source.links.splice(i, 1);
      else source.links.push(key);
      touch(s.source);
      player.playSound(i >= 0 ? 'random.pop' : 'random.orb');
      return actionBar(player, i >= 0 ? `${NS}.unlinked` : `${NS}.linked`);
    }
    if (dev.k === 'controller' || dev.k === 'sensor') {
      if (s.source === key) {
        s.source = undefined;
        return actionBar(player, `${NS}.cleared`);
      }
      s.source = key;
      player.playSound('random.click');
      return actionBar(player, `${NS}.source`, [nameText(dev.k)]);
    }
    return actionBar(player, `${NS}.cant_link`);
  }
  // Any other block: corners of a box.
  const p = block.location;
  if (!s.corner || s.box) {
    s.corner = { dim: block.dimension.id, p };
    s.box = undefined;
    return actionBar(player, `${NS}.corner1`);
  }
  const a = s.corner.p;
  const size = (Math.abs(a.x - p.x) + 1) * (Math.abs(a.y - p.y) + 1) * (Math.abs(a.z - p.z) + 1);
  if (s.corner.dim !== block.dimension.id || size > MAX_BOX) {
    s.corner = undefined;
    return actionBar(player, `${NS}.box_too_big`);
  }
  s.box = { dim: block.dimension.id, corners: [a, p] };
  actionBar(player, `${NS}.corner2`, [size]);
}

// ---------------------------------------------------------------- remote

function remote(player, item, block) {
  const found = block ? deviceAt(block) : undefined;
  if (found && player.isSneaking && found.dev.k === 'controller') {
    item.setDynamicProperty(`${NS}:controller`, found.key);
    player.getComponent('minecraft:inventory').container.setItem(player.selectedSlotIndex, item);
    player.playSound('random.orb');
    return actionBar(player, `${NS}.remote.bound`);
  }
  const key = item.getDynamicProperty(`${NS}:controller`);
  if (!key) return actionBar(player, `${NS}.remote.unbound`);
  const dev = getDevice(key);
  if (!dev || parseKey(key).dim !== player.dimension.id) return actionBar(player, `${NS}.remote.gone`);
  trigger(key, dev);
  player.playSound('random.click', { pitch: 1.8 });
}

// ---------------------------------------------------------------- dispatch

/** Handles a right-click; the item and the block events can both fire for one click. */
function use(player, item, block, face) {
  const s = stateOf(player);
  if (s.last === system.currentTick) return true;
  s.last = system.currentTick;
  const id = item?.typeId;
  if (id === `${NS}:wrench`) {
    if (block) wrench(player, block);
    return true;
  }
  if (id === `${NS}:linker`) {
    linker(player, block);
    return true;
  }
  if (id === `${NS}:remote`) {
    remote(player, item, block);
    return true;
  }
  if (id === `${NS}:handbook`) {
    openHandbook(player);
    return true;
  }
  const kit = id?.endsWith('_kit') ? kitById(id.slice(NS.length + 1)) : undefined;
  if (kit) {
    if (!block || face !== 'Up') return true;
    const base = { x: block.location.x, y: block.location.y + 1, z: block.location.z };
    if (buildKit(block.dimension, kit, base, cardinal(player.getRotation().y))) {
      consume(player);
      actionBar(player, `${NS}.kit.built.${kit.id}`);
    } else actionBar(player, `${NS}.kit.no_room`, [kit.size]);
    return true;
  }
  return false;
}

/** Right-click on a device with an empty hand (or anything else). */
function useDevice(player, block) {
  const found = deviceAt(block);
  if (!found) return;
  const { key, dev } = found;
  if (isActuator(dev)) setActive(key, dev, !dev.active);
  else if (dev.k === 'controller') trigger(key, dev);
  player.playSound('random.click');
  const status = dev.k === 'sensor'
    ? [valueText('range', dev.s.range), valueText('target', dev.s.target)]
    : dev.k === 'controller' ? [valueText('program', dev.s.program), { translate: `${NS}.links`, with: [String(dev.links?.length ?? 0)] }]
      : [nameText(dev.k), { translate: `${NS}.state.${dev.active ? 'open' : 'closed'}` }];
  actionBar(player, `${NS}.status`, status);
}

export function setupTools() {
  system.beforeEvents.startup.subscribe(({ itemComponentRegistry, blockComponentRegistry }) => {
    itemComponentRegistry.registerCustomComponent(`${NS}:tool`, {
      onUseOn(e) {
        const player = e.source;
        if (player?.typeId !== 'minecraft:player') return;
        const face = e.blockFace;
        const block = e.block;
        system.run(() => use(player, e.itemStack, block, face));
      },
      onUse(e) {
        const player = e.source;
        if (player?.typeId !== 'minecraft:player') return;
        system.run(() => {
          // Pointing at a block: the onUseOn event handles it.
          const hit = player.getBlockFromViewDirection({ maxDistance: 6 });
          if (hit && (e.itemStack.typeId !== `${NS}:remote` || hit.block.typeId === `${NS}:controller`)) return;
          use(player, e.itemStack, undefined);
        });
      },
    });
    blockComponentRegistry.registerCustomComponent(`${NS}:device`, {
      onPlace(e) {
        system.run(() => deviceAt(e.block));
      },
      onPlayerInteract(e) {
        const player = e.player;
        if (!player) return;
        const block = e.block;
        system.run(() => {
          let item;
          try { item = player.getComponent('minecraft:inventory').container.getItem(player.selectedSlotIndex); } catch {}
          if (use(player, item, block, e.face)) return;
          useDevice(player, block);
        });
      },
    });
  });
}

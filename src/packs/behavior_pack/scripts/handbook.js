// The Mechatronics Handbook: a page per device and tool.
import { ItemStack, system, world } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { PAGES } from './data.js';
import { NS } from './util.js';

const GIVEN = `${NS}:handbook_given`;
const ICONS = {
  hinge: 'textures/blocks/mechatronics/hinge_front', turntable: 'textures/blocks/mechatronics/turntable_front',
  linear_actuator: 'textures/blocks/mechatronics/linear_actuator_front', controller: 'textures/blocks/mechatronics/controller_top',
  sensor: 'textures/blocks/mechatronics/sensor_side_on', wrench: 'textures/items/mechatronics/wrench', linker: 'textures/items/mechatronics/linker',
  remote: 'textures/items/mechatronics/remote', kits: 'textures/items/mechatronics/shark_kit', muncher_helmet: 'textures/items/mechatronics/muncher_helmet', rules: 'textures/items/mechatronics/handbook',
};
const BLOCK_PAGES = ['hinge', 'turntable', 'linear_actuator', 'controller', 'sensor'];
const titleOf = (id) => ({ translate: BLOCK_PAGES.includes(id) ? `tile.${NS}:${id}.name` : id === 'rules' || id === 'kits' ? `${NS}.page_title.${id}` : `item.${NS}:${id}.name` });

export function openHandbook(player) {
  const ids = Object.keys(PAGES);
  const form = new ActionFormData().title({ translate: `${NS}.handbook.title` }).body({ translate: `${NS}.handbook.intro` });
  for (const id of ids) form.button(titleOf(id), ICONS[id]);
  form.show(player).then((res) => {
    if (res.canceled || res.selection === undefined) return;
    const id = ids[res.selection];
    const body = [];
    for (let n = 0; n < PAGES[id]; n++) {
      if (n) body.push({ text: '\n\n' });
      body.push({ translate: `${NS}.page.${id}.${n}` });
    }
    new ActionFormData().title(titleOf(id)).body({ rawtext: body }).button({ translate: `${NS}.handbook.back` }).show(player).then((r) => {
      if (!r.canceled) openHandbook(player);
    });
  }).catch(() => {});
}

export function setupHandbook() {
  // Everyone gets a handbook the first time they join a world with the add-on.
  world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn || player.getDynamicProperty(GIVEN)) return;
    player.setDynamicProperty(GIVEN, true);
    system.runTimeout(() => {
      try {
        player.getComponent('minecraft:inventory')?.container?.addItem(new ItemStack(`${NS}:handbook`, 1));
        player.sendMessage({ translate: `${NS}.handbook.welcome` });
      } catch {}
    }, 60);
  });
}

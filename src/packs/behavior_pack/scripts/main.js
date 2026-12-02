import { system, world } from '@minecraft/server';
import { setRule, startDeviceLoop } from './devices.js';
import { setupHandbook } from './handbook.js';
import { setMunch, startMuncher } from './muncher.js';
import { selfTest } from './selftest.js';
import { setupTools } from './tools.js';
import { NS } from './util.js';

setupTools(); // registers the custom components at startup

world.afterEvents.worldLoad.subscribe(() => {
  setupHandbook();
  startDeviceLoop();
  startMuncher();
  console.log('[Mechatronics] loaded');
});

system.afterEvents.scriptEventReceive.subscribe((event) => {
  const on = event.message.trim() !== 'off';
  if (event.id === `${NS}:selftest`) {
    try {
      selfTest(event.message.trim());
    } catch (e) {
      console.error(`[Mechatronics] selftest FAIL: ${e} ${e?.stack ?? ''}`);
    }
  }
  else if (event.id === `${NS}:moving`) {
    setRule('moving', on);
    world.sendMessage({ translate: `${NS}.moving.${on ? 'on' : 'off'}` });
  } else if (event.id === `${NS}:munch`) {
    setMunch(on);
    world.sendMessage({ translate: `${NS}.munch.${on ? 'on' : 'off'}` });
  } else if (event.id === `${NS}:bite`) {
    setRule('bite', on);
    world.sendMessage({ translate: `${NS}.bite.${on ? 'on' : 'off'}` });
  }
});

// In-game texts, English and Danish (.lang files on Bedrock; tools/java.mjs converts them for Java).
import { NS } from './lib/constants.mjs';
import { SETTINGS } from './lib/pose.mjs';
import { blocks } from './blocks.mjs';
import { items } from './items.mjs';
import { KITS } from './kits/index.mjs';

export const LOCALES = ['en_US', 'da_DK'];

const NAMES_DA = {
  hinge: 'Hængsel', turntable: 'Drejeskive', linear_actuator: 'Lineær aktuator', controller: 'Styreenhed', sensor: 'Sensor',
  actuator_rod: 'Aktuatorstang', shark_tooth: 'Hajtand', steel_plate: 'Stålplade', hazard_plate: 'Advarselsplade',
  wrench: 'Skruenøgle', linker: 'Forbinder', remote: 'Fjernbetjening', handbook: 'Mekatronik-håndbog', muncher_helmet: 'Grovæder-hjelm',
  ...Object.fromEntries(KITS.map((k) => [`${k.id}_kit`, k.name[1]])),
};

/** Setting names and value texts: [English, Danish]. */
const SETTING_NAMES = {
  angle: ['Angle', 'Vinkel'], direction: ['Direction', 'Retning'], speed: ['Speed', 'Hastighed'], distance: ['Distance', 'Afstand'],
  program: ['Program', 'Program'], wait: ['Pause', 'Pause'], stagger: ['Delay between', 'Forsinkelse imellem'],
  range: ['Range', 'Rækkevidde'], target: ['Detects', 'Opdager'],
};
const VALUE_NAMES = {
  'direction.0': ['Clockwise', 'Med uret'], 'direction.1': ['Anticlockwise', 'Mod uret'],
  'speed.1': ['Slow', 'Langsom'], 'speed.2': ['Normal', 'Normal'], 'speed.3': ['Fast', 'Hurtig'], 'speed.4': ['Snap', 'Lynhurtig'],
  'angle.360': ['Keep turning', 'Drej hele tiden'],
  'program.toggle': ['Toggle: open or close', 'Skift: åbn eller luk'],
  'program.pulse': ['Pulse: move, wait, move back', 'Puls: bevæg, vent, bevæg tilbage'],
  'program.bite3': ['Bite three times', 'Bid tre gange'],
  'program.loop': ['Loop while on', 'Gentag mens den er tændt'],
  'target.players': ['Players', 'Spillere'], 'target.mobs': ['Mobs', 'Væsner'], 'target.all': ['Players and mobs', 'Spillere og væsner'],
};
/** How a numeric value is shown, per setting. */
const UNITS = {
  angle: ['%s°', '%s°'], distance: ['%s blocks', '%s blokke'], wait: ['%s ticks', '%s tick'], stagger: ['%s ticks', '%s tick'], range: ['%s blocks', '%s blokke'],
};

/** Messages: key -> [English, Danish]. %s / %1$s are filled in at runtime. */
const UI = {
  [`${NS}.setting`]: ['%1$s: %2$s', '%1$s: %2$s'],
  [`${NS}.setting.next`]: ['Wrench now changes: %s (right-click to change, sneak + right-click for the next setting)', 'Skruenøglen ændrer nu: %s (højreklik for at ændre, snig + højreklik for næste indstilling)'],
  [`${NS}.status`]: ['%1$s · %2$s', '%1$s · %2$s'],
  [`${NS}.state.open`]: ['On', 'Tændt'],
  [`${NS}.state.closed`]: ['Off', 'Slukket'],
  [`${NS}.state.moving`]: ['Moving', 'Bevæger sig'],
  [`${NS}.blocked`]: ['Blocked! Something is in the way.', 'Blokeret! Noget er i vejen.'],
  [`${NS}.too_big`]: ['Too many blocks attached (at most %s). Use the Linker to pick a box of blocks to move.', 'For mange blokke hænger fast (højst %s). Brug Forbinderen til at vælge en kasse af blokke, der skal flyttes.'],
  [`${NS}.links`]: ['Linked to %s devices', 'Forbundet til %s enheder'],
  [`${NS}.source`]: ['%s selected. Right-click the devices it should control.', '%s valgt. Højreklik på de enheder, den skal styre.'],
  [`${NS}.linked`]: ['Linked', 'Forbundet'],
  [`${NS}.unlinked`]: ['Link removed', 'Forbindelse fjernet'],
  [`${NS}.too_far`]: ['Too far away (at most %s blocks)', 'For langt væk (højst %s blokke)'],
  [`${NS}.cant_link`]: ['That cannot be controlled from here', 'Den kan ikke styres herfra'],
  [`${NS}.corner1`]: ['First corner set. Right-click the opposite corner.', 'Første hjørne sat. Højreklik på det modsatte hjørne.'],
  [`${NS}.corner2`]: ['Box selected (%s blocks). Right-click an actuator to make this box its moving part.', 'Kasse valgt (%s blokke). Højreklik på en aktuator for at gøre kassen til dens bevægelige del.'],
  [`${NS}.box_too_big`]: ['That box is too big', 'Den kasse er for stor'],
  [`${NS}.box_set`]: ['This actuator now moves the blocks in the box', 'Denne aktuator flytter nu blokkene i kassen'],
  [`${NS}.box_cleared`]: ['Box cleared: the actuator moves the blocks attached to its front', 'Kassen er fjernet: aktuatoren flytter de blokke, der sidder på dens forside'],
  [`${NS}.at_rest`]: ['Move it back to rest before changing its blocks', 'Bevæg den tilbage til hvilestilling, før du ændrer dens blokke'],
  [`${NS}.cleared`]: ['Selection cleared', 'Valg nulstillet'],
  [`${NS}.remote.bound`]: ['Remote linked to this controller', 'Fjernbetjeningen er forbundet til denne styreenhed'],
  [`${NS}.remote.unbound`]: ['Not linked yet: sneak + right-click a controller with the remote', 'Ikke forbundet endnu: snig + højreklik på en styreenhed med fjernbetjeningen'],
  [`${NS}.remote.gone`]: ['The linked controller is gone or out of reach', 'Den forbundne styreenhed er væk eller uden for rækkevidde'],
  [`${NS}.kit.no_room`]: ['Not enough room here: this kit needs %s blocks of free space', 'Ikke plads nok her: dette sæt skal bruge %s blokke fri plads'],
  ...Object.fromEntries(KITS.map((k) => [`${NS}.kit.built.${k.id}`, k.built])),
  [`${NS}.munch.status`]: ['Eaten: %s · level %s · %s to the next', 'Spist: %s · niveau %s · %s til næste'],
  [`${NS}.munch.status_top`]: ['Eaten: %s · level %s, the top', 'Spist: %s · niveau %s, det højeste'],
  [`${NS}.munch.level`]: ['Level %s!', 'Niveau %s!'],
  [`${NS}.munch.level.1`]: ['Haste: you dig faster', 'Hast: du graver hurtigere'],
  [`${NS}.munch.level.2`]: ['Speed: you run faster', 'Fart: du løber hurtigere'],
  [`${NS}.munch.level.3`]: ['Strength, and even more Haste', 'Styrke og endnu mere hast'],
  [`${NS}.munch.level.4`]: ['Two extra hearts', 'To ekstra hjerter'],
  [`${NS}.munch.level.5`]: ['Iron skin, and two more hearts', 'Jernhud og to hjerter mere'],
  [`${NS}.munch.on`]: ['The Muncher Helmet can eat blocks', 'Grovæder-hjelmen kan spise blokke'],
  [`${NS}.munch.off`]: ['The Muncher Helmet can no longer eat blocks', 'Grovæder-hjelmen kan ikke længere spise blokke'],
  [`${NS}.moving.on`]: ['Mechatronic devices can move blocks', 'Mekatroniske enheder kan flytte blokke'],
  [`${NS}.moving.off`]: ['Mechatronic devices can no longer move blocks', 'Mekatroniske enheder kan ikke længere flytte blokke'],
  [`${NS}.bite.on`]: ['Moving parts hurt whoever they close on', 'Bevægelige dele gør skade på dem, de lukker sig om'],
  [`${NS}.bite.off`]: ['Moving parts no longer hurt anyone', 'Bevægelige dele gør ikke længere skade'],
  [`${NS}.handbook.title`]: ['Mechatronics Handbook', 'Mekatronik-håndbog'],
  [`${NS}.handbook.intro`]: [
    'Actuators move whatever you build in front of them. Power them with redstone, or link them to a controller, a sensor or a remote. Pick a page:',
    'Aktuatorer flytter det, du bygger foran dem. Giv dem strøm med redstone, eller forbind dem til en styreenhed, en sensor eller en fjernbetjening. Vælg en side:',
  ],
  [`${NS}.handbook.back`]: ['Back', 'Tilbage'],
  [`${NS}.handbook.welcome`]: ['§6You received a Mechatronics Handbook!§r Read it to see how to build things that move.', '§6Du har fået en mekatronik-håndbog!§r Læs den for at se, hvordan du bygger ting, der bevæger sig.'],
};

/** Handbook pages: id -> [English, Danish]. */
export const PAGES = {
  hinge: [
    'Place the hinge against the block you want to swing: its orange disc faces that block. Everything attached to the disc swings round the axis through it (up to 512 blocks). Redstone on: it swings to its angle. Redstone off: it swings back. Right-click it to swing it by hand.\n\nWrench: angle (15-180°), direction, speed.',
    'Sæt hængslet mod den blok, du vil svinge: dens orange skive vender mod blokken. Alt, der hænger fast på skiven, svinger rundt om aksen gennem den (op til 512 blokke). Redstone tændt: den svinger til sin vinkel. Redstone slukket: den svinger tilbage. Højreklik for at svinge den med hånden.\n\nSkruenøgle: vinkel (15-180°), retning, hastighed.',
  ],
  turntable: [
    'Like the hinge, but for things that go round and round: windmills, wheels, carousels. Set to "keep turning" it spins while powered and stops at the next quarter turn. At quarter turns, stairs, logs and other blocks that face a way turn too.\n\nWrench: angle (90°, 180°, 270° or keep turning), direction, speed.',
    'Som hængslet, men til ting, der drejer rundt og rundt: vindmøller, hjul, karruseller. Sat til "drej hele tiden" drejer den, mens den har strøm, og stopper ved næste kvarte omgang. Ved kvarte omgange drejer trapper, stammer og andre blokke, der vender en vej, også med.\n\nSkruenøgle: vinkel (90°, 180°, 270° eller drej hele tiden), retning, hastighed.',
  ],
  linear_actuator: [
    'Pushes everything attached to its front out in a straight line, on a steel rod, and pulls it back again: lifts, drawbridges, sliding doors, secret walls. Players standing on it ride along.\n\nWrench: distance (1-16 blocks), speed.',
    'Skubber alt, der sidder på dens forside, ud i en lige linje på en stålstang og trækker det tilbage igen: elevatorer, vindebroer, skydedøre, hemmelige vægge. Spillere, der står på den, kører med.\n\nSkruenøgle: afstand (1-16 blokke), hastighed.',
  ],
  controller: [
    'Runs a program on the actuators linked to it. Start it with redstone, by right-clicking it, with a remote or with a sensor.\n\nPrograms: toggle, pulse (move, wait, move back), bite three times, and loop (keeps going while on).\n\nWrench: program, pause, delay between actuators (for waves).',
    'Kører et program på de aktuatorer, der er forbundet til den. Start den med redstone, ved at højreklikke på den, med en fjernbetjening eller med en sensor.\n\nProgrammer: skift, puls (bevæg, vent, bevæg tilbage), bid tre gange og gentag (bliver ved, så længe den er tændt).\n\nSkruenøgle: program, pause, forsinkelse mellem aktuatorer (til bølger).',
  ],
  sensor: [
    'Notices players or mobs nearby. When someone comes close, it starts the controllers linked to it, and the actuators linked to it move while someone is there. On Java it also gives a redstone signal.\n\nWrench: range (2-12 blocks), players, mobs or both.',
    'Opdager spillere eller væsner i nærheden. Når nogen kommer tæt på, starter den de styreenheder, der er forbundet til den, og de aktuatorer, der er forbundet til den, bevæger sig, så længe der er nogen. På Java giver den også et redstonesignal.\n\nSkruenøgle: rækkevidde (2-12 blokke), spillere, væsner eller begge.',
  ],
  wrench: [
    'Right-click a device to change its current setting. Sneak + right-click to pick the next setting. Settings can be changed at any time.',
    'Højreklik på en enhed for at ændre den aktuelle indstilling. Snig + højreklik for at vælge den næste indstilling. Indstillinger kan ændres når som helst.',
  ],
  linker: [
    'Links: right-click a controller or a sensor, then the devices it should control (right-click again to unlink).\n\nBoxes: right-click two corners of a box, then an actuator. It now moves exactly the blocks in the box instead of the blocks attached to its front. Sneak + right-click an actuator to clear its box. Sneak + right-click elsewhere clears your selection.',
    'Forbindelser: højreklik på en styreenhed eller en sensor og derefter på de enheder, den skal styre (højreklik igen for at fjerne forbindelsen).\n\nKasser: højreklik på to hjørner af en kasse og derefter på en aktuator. Den flytter nu præcis blokkene i kassen i stedet for blokkene på dens forside. Snig + højreklik på en aktuator for at fjerne dens kasse. Snig + højreklik et andet sted nulstiller dit valg.',
  ],
  remote: [
    'Sneak + right-click a controller to link the remote to it. Then use the remote anywhere nearby to start the controller.',
    'Snig + højreklik på en styreenhed for at forbinde fjernbetjeningen til den. Brug derefter fjernbetjeningen hvor som helst i nærheden til at starte styreenheden.',
  ],
  kits: [
    ['Right-click the ground with a kit to build it in front of you, ready wired. Everything in a kit is ordinary blocks and the same devices you can craft, so change it with the wrench and linker like anything else.', ...KITS.map((k) => `${k.name[0]}: ${k.page[0]}`)].join('\n\n'),
    ['Højreklik på jorden med et sæt for at bygge det foran dig, klar til brug. Alt i et sæt er almindelige blokke og de samme enheder, du kan lave, så du kan ændre det med skruenøglen og forbinderen som alt andet.', ...KITS.map((k) => `${k.name[1]}: ${k.page[1]}`)].join('\n\n'),
  ],
  muncher_helmet: [
    'Wear it and hold sneak, with no block in your hand: its jaws eat the block you look at. Blocks feed you (melons, hay and leaves the most), and ores give experience. Nothing drops, and bedrock, chests and devices are never eaten.\n\nThe more you eat, the better you get while you wear it. 50 blocks: Haste. 200: Speed. 500: Strength and more Haste. 1000: two extra hearts. 2500: two more hearts and Resistance. And the jaws bite faster, and the helmet grows: bigger at every level, from steel to gold with horns.\n\nServers: /scriptevent mechatronics:munch off (Bedrock) or /gamerule mechatronics:helmet_eating false (Java).',
    'Tag den på, og snig uden en blok i hånden: dens kæber spiser den blok, du kigger på. Blokke mætter dig (meloner, hø og blade mest), og malm giver erfaring. Intet falder ud, og grundfjeld, kister og enheder bliver aldrig spist.\n\nJo mere du spiser, jo bedre bliver du, mens du har den på. 50 blokke: hast. 200: fart. 500: styrke og mere hast. 1000: to ekstra hjerter. 2500: to hjerter mere og modstand. Og kæberne bider hurtigere, og hjelmen vokser: større for hvert niveau, fra stål til guld med horn.\n\nServere: /scriptevent mechatronics:munch off (Bedrock) eller /gamerule mechatronics:helmet_eating false (Java).',
  ],
  rules: [
    'Moving parts never take bedrock, portals, spawners, beds, doors or blocks with contents (chests, signs and the like). A part that would run into a block stops. When a part is back at rest it is ordinary blocks again: build on it and it moves the new blocks next time.\n\nServers: /scriptevent mechatronics:moving off (Bedrock) or /gamerule mechatronics:block_moving false (Java) stops all motion; ...:bite off or the gamerule mechatronics:moving_parts_hurt turns off damage.',
    'Bevægelige dele tager aldrig grundfjeld, portaler, spawnere, senge, døre eller blokke med indhold (kister, skilte og lignende). En del, der ville køre ind i en blok, stopper. Når en del er tilbage i hvilestilling, er den almindelige blokke igen: byg videre på den, så flytter den også de nye blokke næste gang.\n\nServere: /scriptevent mechatronics:moving off (Bedrock) eller /gamerule mechatronics:block_moving false (Java) stopper al bevægelse; ...:bite off eller gamerule mechatronics:moving_parts_hurt slår skaden fra.',
  ],
};
/** Paragraphs per page (the same in every language). */
export const pageParagraphs = () => Object.fromEntries(Object.entries(PAGES).map(([id, [en, da]]) => {
  const n = en.split('\n\n').length;
  if (da.split('\n\n').length !== n) throw new Error(`Handbook page ${id}: English and Danish need the same number of paragraphs`);
  return [id, n];
}));

export const PAGE_TITLES = {
  rules: ['Good to know', 'Godt at vide'],
  kits: ['Kits', 'Byggesæt'],
};

export const blockName = (id, locale) => (locale === 'da_DK' ? NAMES_DA[id] : undefined) ?? [...blocks, ...items].find((b) => b.id === id)?.name ?? id;

/** Lang entries for one locale as [key, value] pairs. */
export function langEntries(locale, { description, version }) {
  const i = Math.max(0, LOCALES.indexOf(locale));
  const pick = (pair) => pair[i] ?? pair[0];
  const out = [];
  out.push(['pack.description', `${i ? 'Hængsler, drejeskiver og aktuatorer, der flytter det, du bygger' : description} (v${version})`]);
  for (const b of blocks) out.push([`tile.${NS}:${b.id}.name`, blockName(b.id, locale)]);
  for (const it of items) out.push([`item.${NS}:${it.id}.name`, blockName(it.id, locale)]);
  for (const [id, pair] of Object.entries(SETTING_NAMES)) out.push([`${NS}.setting.${id}`, pick(pair)]);
  for (const [kind, list] of Object.entries(SETTINGS)) {
    for (const s of list) {
      for (const v of s.values) {
        const key = `${s.id}.${v}`;
        const text = VALUE_NAMES[key] ? pick(VALUE_NAMES[key]) : UNITS[s.id] ? pick(UNITS[s.id]).replace('%s', String(v)) : String(v);
        if (!out.some(([k]) => k === `${NS}.value.${key}`)) out.push([`${NS}.value.${key}`, text]);
      }
    }
    void kind;
  }
  // Bedrock .lang values are one line: pages are split into paragraphs (keys .0, .1, ...).
  for (const [id, pair] of Object.entries(PAGES)) pick(pair).split('\n\n').forEach((p, n) => out.push([`${NS}.page.${id}.${n}`, p]));
  for (const [id, pair] of Object.entries(PAGE_TITLES)) out.push([`${NS}.page_title.${id}`, pick(pair)]);
  for (const [key, pair] of Object.entries(UI)) out.push([key, pick(pair)]);
  out.push([`itemGroup.${NS}`, i ? 'Mekatronik' : 'Mechatronics']);
  return out;
}

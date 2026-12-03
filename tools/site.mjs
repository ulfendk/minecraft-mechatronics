// Builds the GitHub Pages site into build/site/.
// The latest release is looked up in the browser (GitHub API), with the version
// from package.json as the fallback, so the page stays current between deploys.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { build } from './build.mjs';
import { blockVoxels, helmetVoxels, kitVoxels, renderVoxels } from './scene.mjs';
import { KITS } from '../src/kits/index.mjs';
import { items } from '../src/items.mjs';
import { LANGUAGES, STRINGS } from '../src/i18n.mjs';

const OUT = 'build/site';
const RP = 'build/resource_pack';
const repo = process.env.GITHUB_REPOSITORY ?? process.env.SITE_REPO ?? 'ulfendk/minecraft-mechatronics';
const [owner, name] = repo.split('/');

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function upscale(buf, k) {
  const src = PNG.sync.read(buf);
  const out = new PNG({ width: src.width * k, height: src.height * k });
  for (let y = 0; y < out.height; y++)
    for (let x = 0; x < out.width; x++) {
      const s = ((Math.floor(y / k) * src.width) + Math.floor(x / k)) * 4;
      out.data.set(src.data.subarray(s, s + 4), (y * out.width + x) * 4);
    }
  return PNG.sync.write(out);
}

const { version } = await build({ quiet: true });
await mkdir(join(OUT, 'img', 'blocks'), { recursive: true });
await mkdir(join(OUT, 'img', 'items'), { recursive: true });
await mkdir(join(OUT, 'img', 'kits'), { recursive: true });

const SHOWN = Object.keys(STRINGS.en.blocks);
for (const id of SHOWN) await writeFile(join(OUT, 'img', 'blocks', `${id}.png`), renderVoxels(blockVoxels(id), { size: 192, yaw: -30, pitch: 28 }));
for (const kit of KITS) {
  for (const [i, view] of kit.site.views.entries()) {
    await writeFile(join(OUT, 'img', 'kits', `${kit.id}_${i}.png`), renderVoxels(kitVoxels(kit, view.at), { size: 480, yaw: kit.site.yaw, pitch: kit.site.pitch ?? 24 }));
  }
}
await writeFile(join(OUT, 'img', 'muncher_helmet.png'), renderVoxels(helmetVoxels(), { size: 320, yaw: -30, pitch: 20 }));
// The helmet at every level, all at the same scale, so you can see it grow.
for (let level = 0; level <= 5; level++) await writeFile(join(OUT, 'img', `muncher_helmet_${level}.png`), renderVoxels(helmetVoxels(level), { size: 192, yaw: -30, pitch: 20, scale: 105 }));
// The shark's first view keeps its old address (the README shows it).
await mkdir(join(OUT, 'img', 'shark'), { recursive: true });
await copyFile(join(OUT, 'img', 'kits', 'shark_0.png'), join(OUT, 'img', 'shark', '45.png'));
for (const item of items) await writeFile(join(OUT, 'img', 'items', `${item.id}.png`), upscale(item.icon, 4));
await copyFile(join(RP, 'pack_icon.png'), join(OUT, 'img', 'icon.png'));
await copyFile(join(RP, 'pack_icon.png'), join(OUT, 'favicon.png'));

const releases = `https://github.com/${repo}/releases`;
const dl = (file) => `${releases}/latest/download/${file}`;

const ROOT_URL = `https://${owner}.github.io/${name}/`;
// The index of all our mods, which every mod's site links back to.
const INDEX_URL = `https://${owner}.github.io/minecraft-index/`;

/** Builds the page for one language. Pages for other languages live in a subfolder. */
function page(lang) {
  const L = LANGUAGES[lang];
  const t = STRINGS[lang];
  const up = L.dir ? '../' : '';
  const link = (href) => (text) => `<a href="${href}">${esc(text)}</a>`;
  const home = `${INDEX_URL}${L.dir ? L.dir + '/' : ''}`;

  const li = lang === 'da' ? 1 : 0;
  const kitHtml = KITS.map((kit) => `
      <article class="card kit${kit.id === 'shark' ? ' lead' : ''}" id="kit-${kit.id}">
        <div class="views" style="background: linear-gradient(180deg, ${kit.site.background[0]} 0, ${kit.site.background[1]} 100%)">${kit.site.views.map((v, i) => `
          <figure><img src="${up}img/kits/${kit.id}_${i}.png" alt="${esc(`${kit.site.title[li]}: ${v.label[li]}`)}" loading="lazy" width="480" height="480"><figcaption>${esc(v.label[li])}</figcaption></figure>`).join('')}
        </div>
        <div class="card-body">
          <h3><img src="${up}img/items/${kit.id}_kit.png" alt="" width="32" height="32"> ${esc(kit.site.title[li])}</h3>
          <p>${esc(kit.site.lede[li])}</p>
        </div>
      </article>`).join('');
  const itemName = (id) => t.items[id] ?? KITS.find((k) => `${k.id}_kit` === id)?.name[li] ?? id;

  const blockHtml = SHOWN.map((id) => `
      <article class="card block">
        <div class="portrait"><img src="${up}img/blocks/${id}.png" alt="" loading="lazy" width="192" height="192"></div>
        <div class="card-body">
          <h3>${esc(t.blocks[id][0])}</h3>
          <p>${esc(t.blocks[id][1])}</p>
        </div>
      </article>`).join('');

  const itemHtml = items.map((i) => `
        <li><img src="${up}img/items/${i.id}.png" alt="" width="48" height="48"><span>${esc(itemName(i.id))}</span></li>`).join('');

  const switcher = Object.entries(LANGUAGES)
    .filter(([code]) => code !== lang)
    .map(([code, other]) => `<a class="lang" href="${up}${other.dir ? other.dir + '/' : ''}" hreflang="${other.htmlLang}" lang="${other.htmlLang}">${esc(other.label)}</a>`)
    .join('');
  const alternates = Object.values(LANGUAGES)
    .map((other) => `<link rel="alternate" hreflang="${other.htmlLang}" href="${ROOT_URL}${other.dir ? other.dir + '/' : ''}">`)
    .join('\n');

const html = `<!doctype html>
<html lang="${L.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.description)}">
${alternates}
<link rel="icon" href="${up}favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@500&display=swap" rel="stylesheet">
<style>
:root {
  --bg: #eef1f4; --surface: #ffffff; --ink: #1b2228; --muted: #56616b; --line: #d5dce2;
  --accent: #c4580f; --accent-ink: #fff; --accent-2: #256aa0; --chip: #e2e7ec; --hero-from: #0d3b66; --hero-to: #2b2f33;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #101417; --surface: #192026; --ink: #e6ebef; --muted: #9ea9b3; --line: #2a333b;
    --accent: #f09a4a; --accent-ink: #15191c; --accent-2: #8fc3ec; --chip: #242c33; --hero-from: #071f36; --hero-to: #15191c;
  }
}
:root[data-theme="dark"] {
  --bg: #101417; --surface: #192026; --ink: #e6ebef; --muted: #9ea9b3; --line: #2a333b;
  --accent: #f09a4a; --accent-ink: #15191c; --accent-2: #8fc3ec; --chip: #242c33; --hero-from: #071f36; --hero-to: #15191c;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 16px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
img { image-rendering: pixelated; max-width: 100%; }
a { color: var(--accent); }
h1, h2, h3 { font-family: "Pixelify Sans", system-ui, sans-serif; font-weight: 500; line-height: 1.15; letter-spacing: .01em; }
.wrap { max-width: 1100px; margin: 0 auto; padding: 0 16px; }
header.hero { color: #fff8ec; background: linear-gradient(180deg, var(--hero-from), var(--hero-to)); padding: 48px 0 56px; }
.hero .wrap { display: grid; grid-template-columns: auto 1fr; gap: 32px; align-items: center; }
.hero img.icon { width: 160px; height: 160px; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / .35); }
.hero h1 { font-size: clamp(2.2rem, 6vw, 3.6rem); margin: 0 0 8px; }
.hero p { margin: 0 0 20px; font-size: 1.15rem; max-width: 52ch; color: #dfe3f7; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 12px 20px; border-radius: 10px; font-weight: 700; text-decoration: none; background: #ffd36b; color: #2b1d0e; box-shadow: 0 3px 0 #b8862c; }
.btn:hover { transform: translateY(-1px); }
.btn.ghost { background: transparent; color: #fff3df; box-shadow: inset 0 0 0 2px rgb(255 243 223 / .6); }
.version { font-size: .95rem; color: #dfe3f7; }
.which { margin: 16px 0 6px; background: rgb(0 0 0 / .22); border: 1px solid rgb(255 243 223 / .35); border-radius: 10px; padding: 10px 14px; max-width: 62ch; font-size: .95rem; color: #fff3df; }
.which b { color: #fff; }
.hero .langs { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; margin-top: -28px; margin-bottom: 8px; }
.hero .langs a { color: #fff3df; font-weight: 600; text-decoration: none; padding: 4px 12px; border-radius: 999px; box-shadow: inset 0 0 0 1.5px rgb(255 243 223 / .55); font-size: .9rem; }
.hero .langs a:hover { background: rgb(255 255 255 / .12); }
.version strong { color: #fff; }
main section { padding: 48px 0 8px; }
h2 { font-size: 2rem; margin: 0 0 8px; }
.lede { color: var(--muted); margin: 0 0 24px; max-width: 70ch; }
.steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; padding: 0; list-style: none; counter-reset: s; }
.steps li { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px 16px 16px 56px; position: relative; }
.steps li::before { counter-increment: s; content: counter(s); position: absolute; left: 16px; top: 14px; width: 28px; height: 28px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); display: grid; place-items: center; font-weight: 700; }
.helmet { display: grid; grid-template-columns: minmax(0, 260px) 1fr; gap: 24px; align-items: start; }
.helmet > img { width: 100%; height: auto; background: linear-gradient(180deg, #2b2f33 0, #4c535a 100%); border-radius: 14px; }
.levels { border-collapse: collapse; background: var(--surface); border: 1px solid var(--line); border-radius: 12px; overflow: hidden; width: 100%; max-width: 520px; }
.levels th, .levels td { padding: 8px 14px; text-align: left; border-bottom: 1px solid var(--line); }
.levels td:first-child { font-weight: 700; color: var(--accent); width: 7em; }
.grow { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; list-style: none; padding: 0; margin: 12px 0 0; }
.grow li { background: linear-gradient(180deg, #2b2f33 0, #4c535a 100%); color: #f3f4f5; border-radius: 12px; padding: 8px; text-align: center; }
.grow img { width: 100%; height: auto; display: block; }
.grow small { opacity: 0.75; }
@media (max-width: 640px) { .helmet { grid-template-columns: 1fr; } .helmet > img { max-width: 220px; } }
.steps.wide { grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
.note { color: var(--muted); font-size: .92rem; }
h3.edition { margin: 18px 0 10px; font: 700 1.15rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; }
.card { background: var(--surface); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
.portrait { aspect-ratio: 4 / 3; display: grid; place-items: center; background: linear-gradient(180deg, #cfe3f2 0, #e9f1f7 100%); }
.portrait img { width: 60%; height: auto; }
.kits { grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); }
.card.kit.lead { grid-column: 1 / -1; }
.card.kit .views { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; }
.card.kit figure { margin: 0; position: relative; }
.card.kit figure img { width: 100%; height: auto; display: block; }
.card.kit figcaption { position: absolute; left: 8px; bottom: 8px; padding: 2px 10px; border-radius: 999px; background: rgb(0 0 0 / .55); color: #fff; font-size: .85rem; font-weight: 600; }
.card.kit h3 { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.card.kit h3 img { width: 32px; height: 32px; }
.pagenav { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 20px; }
.pagenav a { text-decoration: none; font-weight: 600; padding: 6px 14px; border-radius: 999px; background: var(--chip); color: var(--ink); }
.pagenav a:hover { background: var(--line); }
.guide { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: 18px; align-items: start; }
.panel { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 16px 18px; }
.panel h3 { margin: 0 0 8px; font: 700 1.15rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; }
.panel ol, .panel ul { margin: 0; padding-left: 22px; }
.panel li { margin: 6px 0; }
code { background: var(--chip); padding: 1px 6px; border-radius: 6px; font-size: .9em; overflow-wrap: anywhere; }
.card-body { padding: 14px 16px 16px; }
.card h3 { margin: 0; font: 700 1.3rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; }
.card p { margin: 0 0 10px; }
.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
.feature { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 18px; }
.feature h3 { margin: 0 0 6px; font: 700 1.1rem/1.2 system-ui, -apple-system, "Segoe UI", sans-serif; }
.feature p { margin: 0; color: var(--muted); }
.items { display: flex; flex-wrap: wrap; gap: 12px; list-style: none; padding: 0; }
.items li { display: flex; align-items: center; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 8px 14px 8px 8px; }
footer { margin-top: 56px; padding: 28px 0 40px; border-top: 1px solid var(--line); color: var(--muted); font-size: .9rem; }
@media (max-width: 640px) {
  .hero .wrap { grid-template-columns: 1fr; text-align: center; justify-items: center; }
  .hero img.icon { width: 112px; height: 112px; }
  .actions { justify-content: center; }
}
.reload { display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; box-shadow: inset 0 0 0 1.5px currentColor; cursor: pointer; vertical-align: middle; }
.reload:hover, .reload:focus-visible { background: rgb(255 255 255 / .12); }
.reload svg { width: 16px; height: 16px; }
.langs span, .langs { align-items: center; }
.langs span { display: inline-flex; gap: 8px; }
.langs { gap: 8px; }
</style>
</head>
<body>
<header class="hero">
  <nav class="langs wrap"><a class="home" href="${home}">← ${esc(t.allMods)}</a><span>${switcher}<button class="reload" type="button" aria-label="${esc(t.reload)}" title="${esc(t.reload)}" onclick="location.replace(location.pathname + '?r=' + Date.now() + location.hash)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg></button></span></nav>
  <div class="wrap">
    <img class="icon" src="${up}img/icon.png" alt="" width="160" height="160">
    <div>
      <h1>${esc(t.name)}</h1>
      <p>${esc(t.tagline)}</p>
      <div class="actions">
        <a class="btn" id="download" href="${dl(`Mechatronics.mcaddon`)}">⬇ ${esc(t.download)}</a>
        <a class="btn" href="${dl('Mechatronics-fabric.jar')}">⬇ ${esc(t.downloadJava)}</a>
        <a class="btn ghost" href="${releases}">${esc(t.allVersions)}</a>
      </div>
      <p class="which">${t.which}</p>
      <p class="version" id="version">${esc(t.latestVersion)}: <strong>${esc(version)}</strong></p>
    </div>
  </div>
</header>
<main class="wrap">
  <nav class="pagenav">${Object.entries({ install: 'install', kits: 'kits', build: 'bedrock-building', helmet: 'helmet', blocks: 'blocks' }).map(([k, id]) => `<a href="#${id}">${esc(t.nav[k])}</a>`).join('')}</nav>
  <section id="install">
    <h2>${esc(t.install)}</h2>
    <h3 class="edition">${esc(t.bedrockTitle)}</h3>
    <ol class="steps">
${t.steps(`<a href="${dl('Mechatronics.mcaddon')}">Mechatronics.mcaddon</a>`).map((step) => `      <li>${step}</li>`).join('\n')}
    </ol>
    <p class="note">${t.serverNote(link(dl('Mechatronics_BP.mcpack')), link(dl('Mechatronics_RP.mcpack')))}</p>
    <h3 class="edition">${esc(t.javaTitle)}</h3>
    <ol class="steps">
${t.javaSteps(
    `<a href="${dl('Mechatronics-fabric.jar')}">Mechatronics-fabric.jar</a>`,
    '<a href="https://fabricmc.net/use/installer/">Fabric Loader</a>',
    '<a href="https://modrinth.com/mod/fabric-api">Fabric API</a>',
  ).map((step) => `      <li>${step}</li>`).join('\n')}
    </ol>
    <h3 class="edition">${esc(t.upgradeTitle)}</h3>
    <ol class="steps">
${t.upgradeSteps.map((step) => `      <li>${step}</li>`).join('\n')}
    </ol>
    <p class="note">${t.upgradeServer}</p>
    <p>${t.upgradeJava}</p>
  </section>

  <section id="kits">
    <h2>${esc(t.kitsTitle)}</h2>
    <p class="lede">${esc(t.kitsLede)}</p>
    <div class="grid kits">${kitHtml}
    </div>
  </section>

  <section id="bedrock-building">
    <h2>${esc(t.buildTitle)}</h2>
    <p class="lede">${esc(t.buildLede)}</p>
    <ol class="steps wide">
${t.buildSteps.map((step) => `      <li>${step}</li>`).join('\n')}
    </ol>
    <div class="guide">
      <div class="panel">
        <h3>${esc(t.exampleTitle)}</h3>
        <ol>
${t.exampleSteps.map((step) => `          <li>${esc(step)}</li>`).join('\n')}
        </ol>
      </div>
      <div class="panel">
        <h3>${esc(t.tipsTitle)}</h3>
        <ul>
${t.tips.map((tip) => `          <li>${tip}</li>`).join('\n')}
        </ul>
      </div>
    </div>
    <p class="note">${esc(t.javaNote)}</p>
  </section>

  <section id="helmet">
    <h2>${esc(t.helmetTitle)}</h2>
    <div class="helmet">
      <img src="${up}img/muncher_helmet.png" alt="" width="320" height="320" loading="lazy">
      <div>
        <p class="lede">${esc(t.helmetLede)}</p>
        <table class="levels">
          <thead><tr><th>${esc(t.helmetLevels[0][0])}</th><th>${esc(t.helmetLevels[0][1])}</th></tr></thead>
          <tbody>
${t.helmetLevels.slice(1).map(([n, what]) => `            <tr><td>${esc(n)}</td><td>${esc(what)}</td></tr>`).join('\n')}
          </tbody>
        </table>
        <p class="note">${t.helmetNote}</p>
      </div>
    </div>
    <h3>${esc(t.helmetGrowTitle)}</h3>
    <p>${esc(t.helmetGrow)}</p>
    <ol class="grow">
${[0, 1, 2, 3, 4, 5].map((level) => `      <li><img src="${up}img/muncher_helmet_${level}.png" alt="" width="192" height="192" loading="lazy"><span>${esc(t.helmetLevelLabel.replace('%d', level))}<br><small>${esc(level ? t.helmetLevels[level][0] : '0')} ${esc(t.helmetEaten)}</small></span></li>`).join('\n')}
    </ol>
  </section>

  <section id="blocks">
    <h2>${esc(t.blocksTitle)}</h2>
    <div class="grid">${blockHtml}
    </div>
  </section>

  <section id="features">
    <h2>${esc(t.featuresTitle)}</h2>
    <div class="features">
${t.features.map(([title, text]) => `      <div class="feature"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`).join('\n')}
    </div>
  </section>

  <section id="items">
    <h2>${esc(t.itemsTitle)}</h2>
    <ul class="items">${itemHtml}
    </ul>
  </section>
</main>
<footer>
  <div class="wrap">
    <p>${t.footerSource(link(`https://github.com/${repo}`), link(`https://github.com/${repo}/issues`))}</p>
    <p>${esc(t.footerLegal)}</p>
    <p>${esc(t.support)} ${link('https://github.com/sponsors/ulfendk')('GitHub Sponsors')} · ${link('https://buymeacoffee.com/ulfendk')('Buy Me a Coffee')}</p>
    <p>${link(home)(`← ${t.allMods}`)}</p>
  </div>
</footer>
<script>
// Latest release from GitHub
fetch('https://api.github.com/repos/${owner}/${name}/releases/latest')
  .then((r) => (r.ok ? r.json() : null))
  .then((rel) => {
    if (!rel || !rel.tag_name) return;
    const date = new Date(rel.published_at).toLocaleDateString('${L.dateLocale}', { year: 'numeric', month: 'long', day: 'numeric' });
    document.getElementById('version').innerHTML = '${t.latestVersion}: <strong>' + rel.tag_name.replace(/^v/, '') + '</strong> · ${t.released} ' + date;
  })
  .catch(() => {});

// Reload when a new release has been published. The site is redeployed with every release
// and writes version.json; compare it with the version this page was built with.
const PAGE_VERSION = '${version}';
let reloading = false;
function checkForUpdate() {
  if (reloading || document.hidden) return;
  fetch('${up}version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((v) => {
      if (!v || !v.version || v.version === PAGE_VERSION) return;
      // Reload once per new version: if the cached page is still the old one, don't loop.
      let tried = null;
      try { tried = sessionStorage.getItem('mechatronics-reloaded-for'); } catch {}
      if (tried === v.version) return;
      try { sessionStorage.setItem('mechatronics-reloaded-for', v.version); } catch {}
      reloading = true;
      location.reload();
    })
    .catch(() => {});
}
setInterval(checkForUpdate, 10 * 60 * 1000);
checkForUpdate();
document.addEventListener('visibilitychange', checkForUpdate);
</script>
</body>
</html>
`;
  return html;
}

for (const [lang, L] of Object.entries(LANGUAGES)) {
  const dir = join(OUT, L.dir);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'index.html'), page(lang));
}
await writeFile(join(OUT, '.nojekyll'), '');
await writeFile(join(OUT, 'version.json'), JSON.stringify({ version }) + '\n');
console.log(`Site written to ${OUT}/ (${Object.keys(LANGUAGES).join(' + ')}, repo ${repo})`);

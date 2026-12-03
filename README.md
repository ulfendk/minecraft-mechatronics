# Mechatronics

A Minecraft **Bedrock Edition** add-on and **Java Edition** (Fabric) mod with building blocks that move: hinges, turntables and linear actuators that move whatever you build, and controllers, sensors and remotes to run them. Drawbridges, lifts, secret doors, windmills – or a giant shark that snaps its jaws shut when you walk into its mouth.

**Download and info: https://ulfendk.github.io/minecraft-mechatronics/** (på dansk: https://ulfendk.github.io/minecraft-mechatronics/da/)

![The shark](https://ulfendk.github.io/minecraft-mechatronics/img/shark/45.png)

## Features
- **Hinge** (15°–180°), **Turntable** (quarter turns or spinning) and **Linear Actuator** (1–16 blocks, on a steel rod). Each moves the blocks attached to its front – up to 512 – or exactly the blocks in a box you pick with the Linker.
- **Controller**: runs a program on its actuators – toggle, pulse (move, wait, move back), bite three times, or loop – with a pause and a delay between actuators for waves.
- **Sensor**: notices players, mobs or both within 2–12 blocks. **Remote**: starts a controller from anywhere nearby.
- **Redstone**: powered actuators move out, unpowered they move back; a powered controller starts its program. On Java the sensor also gives a redstone signal.
- **Smooth on Java, stepped on Bedrock.** On Java parts glide as block displays; on Bedrock they move a few degrees or a fraction of a block at a time as real blocks. Both use the same rules and the same maths, and when a part stops it is real blocks again.
- **Back exactly as built.** Every pose is worked out from the part as it was at rest, so returning to rest gives the build back block for block. At rest it is ordinary blocks: build on it and the new blocks move too.
- Players and mobs **ride along** on moving parts. A part that **closes on someone bites** (Java: `/gamerule mechatronics:moving_parts_hurt false`, Bedrock: `/scriptevent mechatronics:bite off`).
- **Eight ready-made kits**, each built ready wired with one click on the ground: a **Shark** that snaps its jaw shut when you walk into its mouth, a castle **Drawbridge**, a **Swing Bridge** over a canal, a glass **Elevator**, a **Windmill**, a **Carousel** you can ride, a **Dragon** that flaps its wings when you come close, and a **Secret Vault** behind a bookcase.
- **Muncher Helmet**: wear it and hold sneak (with no block in your hand) and its steel jaws eat the block you look at. Blocks feed you, ores give experience, and the more you eat the better you get: Haste at 50 blocks, Speed at 200, Strength at 500, extra hearts at 1000 and 2500 (Java: `/gamerule mechatronics:helmet_eating false`, Bedrock: `/scriptevent mechatronics:munch off`). The helmet grows as you level up: bigger, with more jaws and gadgets, from steel to gold with horns.
- **Safe for your world**: never moves bedrock, portals, spawners, blocks with contents (chests, signs, …), beds, doors or falling blocks, and stops when something is in the way. All motion can be turned off (Java: `/gamerule mechatronics:block_moving false`, Bedrock: `/scriptevent mechatronics:moving off`).
- A Mechatronics Handbook for every player. English and Danish.

## How to use
| | |
| --- | --- |
| Place an actuator | Against the block you want to move: its front (the disc, the square plate) faces that block. |
| Move it | Redstone, or right-click it with an empty hand (on Bedrock, sneak to place blocks against a device). |
| **Wrench** | Right-click a device to change its current setting; sneak + right-click for the next setting. |
| **Linker** | Right-click a controller or sensor, then the devices it should control. Right-click two corners and then an actuator to give it a box. Sneak + right-click an actuator to clear its box. |
| **Remote** | Sneak + right-click a controller to link it, then use it anywhere nearby. |
| **Kits** | Right-click the ground: the kit is built in front of you, facing away from you. |

The website has a step-by-step guide to [building your own on Bedrock](https://ulfendk.github.io/minecraft-mechatronics/#bedrock-building).

## Install
1. Download `Mechatronics.mcaddon` from the [latest release](https://github.com/ulfendk/minecraft-mechatronics/releases/latest).
2. Open it on Windows, Android or iOS. Minecraft imports both packs.
3. In your world settings, turn on **Mechatronics** under *Behavior Packs*.

Requires Minecraft Bedrock 1.21.90 or newer.

### Java Edition
1. Install [Fabric Loader](https://fabricmc.net/use/installer/) for Minecraft 26.3.
2. Download `mechatronics-fabric-<version>.jar` from the [latest release](https://github.com/ulfendk/minecraft-mechatronics/releases/latest), plus [Fabric API](https://modrinth.com/mod/fabric-api).
3. Put both in your `mods` folder.

## Development
Everything is generated from code: textures, block models, the kits and the rules both editions follow.

```sh
npm ci
npm run build      # writes build/behavior_pack, build/resource_pack and java/src/generated/resources
npm run validate   # static checks of the packs and the Java resources
npm test           # unit tests (pose maths, specs, the kits)
npm run preview    # renders every block and every kit to build/preview/*.png
npm run package    # dist/*.mcaddon and *.mcpack
npm run site       # the website, in build/site/
npm run test:server  # loads the packs in a Bedrock Dedicated Server and runs the selftest, every kit included (needs Docker)

cd java                       # Java edition (needs JDK 25; run `npm run build` first)
./gradlew build               # the Fabric mod jar in java/build/libs
./gradlew runGameTest         # server-side game tests: hinge, actuator, blocking, sensor, every kit, JS/Java parity
./gradlew runClientGameTest   # starts a client and screenshots the shark
./gradlew runClient           # play it
```

How motion works: when an actuator leaves rest it stores its part as offsets from itself. Every step computes the cells the part fills at the new pose from that stored original (`src/lib/pose.mjs`), checks they are free, and moves the blocks. Turning parts are sampled backwards, so a part at an angle has no holes, and at whole quarter turns blocks that face a way (logs, stairs, …) turn too. The Bedrock scripts use `pose.mjs` directly; `dk.ulfen.mechatronics.device.Pose` does the same on Java, and a game test checks both give identical cells (`pose_fixtures.json`). Device records are JSON in the same shape on both editions (world dynamic properties on Bedrock, saved data on Java).

| Path | What it is |
| --- | --- |
| `src/lib/pose.mjs` | The shared rules: settings, speeds, layouts, steps, programs |
| `src/blocks.mjs`, `src/items.mjs` | Blocks (with painted textures) and items, recipes |
| `src/movable.mjs` | Which blocks a part may take along and move into (and which the helmet never eats) |
| `src/lib/muncher.mjs`, `src/lib/muncher_looks.mjs` | The Muncher Helmet's rules (levels, food, experience) and its look at every level (Bedrock geometry, Java model, textures) |
| `src/kits/` | The kits: one file each, plus `index.mjs` (the data both editions build them from) |
| `src/lang.mjs`, `src/i18n.mjs` | In-game texts and website texts, English and Danish |
| `src/packs/behavior_pack/scripts/` | The Bedrock scripts (devices, motion, tools, kit, handbook, selftest) |
| `tools/` | Build, validation, voxel renderer and previews, packaging, website, server test, Java resources |
| `java/` | The Fabric mod (Java edition) |

### Releases
Bump `version` in `package.json`, add a section to `CHANGELOG.md`, then push a tag such as `v0.2.0`. The release workflow builds and tests both editions, publishes a GitHub Release with the files, and updates the website.

## Support

If you enjoy our mods, you can support us on [GitHub Sponsors](https://github.com/sponsors/ulfendk) or [Buy Me a Coffee](https://buymeacoffee.com/ulfendk).

## License
MIT. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.

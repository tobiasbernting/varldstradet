# Illustrated Världsträdet in the original game client

Use Node 24 and pnpm from the repository root.

```sh
git fetch origin
git switch poc/illustrated-2.5d
pnpm install
pnpm illustrated
```

Open [the game](http://127.0.0.1:5180/) and create or select a character. The local launcher runs the regular game server with an in-memory world and the LittleJS client. Both listen only on loopback. A reload lets you pick the same character. Stopping the launcher clears the world. The launcher does not use Postgres or your saved characters.

To compare the pictures, open [pixel mode](http://127.0.0.1:5180/?art=pixel) in the same browser and choose the same character. Close the other tab first. The regular client also accepts `?art=illustrated`. Both modes use the server's actual world, route and combat state.

![Tinget with the original HUD](screenshots/client-town.jpg)

## Keyboard

- Move with WASD or arrows. Hold Shift to run. Face an object and use E or Space to interact.
- Follow the quest prompt to Völvan Sigrun. Use the regular class selection and Färdporten to start a run.
- I or Q opens the backpack. Escape closes it. H opens help, M toggles the map, G opens the wardrobe and J opens the journal.
- In combat, Tab or 6 cycles nearby enemies. Keys 1–4 use the class abilities and 5 drinks a potion. The normal automatic attack, targeting, cooldowns and server rules apply. When a HUD control has keyboard focus, Tab navigates the UI. Press Escape to return focus to the game.
- F opens emotes. The art study's automatic walk to the next enemy is gone.

![A server-generated crypt with the original combat bar](screenshots/client-crypt.jpg)

## What changed

`packages/clientljs/illustrated.mjs` starts Vite in illustrated mode alongside the real Game and MemoryStore. It uses the release LittleJS engine so Escape and the combat keys stay available to the game. The standard entry point, input, gamepad handling, accessibility settings, HUD, menus, multiplayer protocol, movement prediction and run progression are shared with the original client.

`src/illustrated/skin.ts` supplies pictures to the original WebGL atlas, terrain and depth-sorted draw queue. The original lighting, particles, camera, interaction tiles, collision and telegraphs stay in place. The skin covers parts of Tinget, Holme and Draugrkryptan, including Sigrun, Stina, Heimdall, class art and selected creatures. Unconverted pictures, special clothing, mounted riders, other chapters and many props use the original art. The illustrated heroes have limited poses and do not yet reflect all character creator choices. The HUD keeps its original portraits and icons.

The crypt uses the same editable PNGs and `packages/art-illustrated/theme.json`. Adjust `moss` and reload to change wall decoration density. For sprite replacements, rebuild the atlas with `pnpm art:crypt` and ImageMagick 6. The cosmetic seed comes from the map's entry and exit, plus the stop number. The game server chooses the actual run seed.

The [archived art study](art-study.md) documents the earlier single-player mockup, its reference screenshots and the asset workflow. Its scripted encounters, extra village errands and mock controls are isolated at `/art-study.html`.

## Checks

Run `pnpm --filter @varldstradet/clientljs typecheck` and `node packages/art-pipeline/check.mjs`. For the browser keyboard regression check, start a fresh disposable server with `DEV_TELEPORT=1 pnpm illustrated` and run `python illustrated/keyboard.py` with Playwright and Chromium installed. It creates a character, checks movement and the inventory, starts a generated run, moves near an enemy using the local development helper, then verifies targeting and casting over the game socket.

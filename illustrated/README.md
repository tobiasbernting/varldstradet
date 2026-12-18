# Illustrated Världsträdet in the original game client

[Art plan and integration decisions for Claude](ART_PLAN.md)

Use Node 24 and pnpm from the repository root.

```sh
git fetch origin
git switch poc/illustrated-2.5d
pnpm install
pnpm illustrated
```

Open [the game](http://127.0.0.1:5180/) and create or select a character. The local launcher runs the regular game server with an in-memory world and the LittleJS client. Both listen only on loopback. A reload lets you pick the same character. Stopping the launcher clears the world. The launcher does not use Postgres or your saved characters.

To run with Postgres and your saved characters instead, run `pnpm local`. It starts the database, creates `.env` from `.env.example` the first time, and runs the server and the client together. Open [the illustrated game](http://localhost:5173/?art=illustrated) or [pixel art](http://localhost:5173/?art=pixel).

To compare the pictures, open [pixel mode](http://127.0.0.1:5180/?art=pixel) in the same browser and choose the same character. Close the other tab first. The [creator](screenshots/client-creator.jpg) shows both the shared illustrated starting hero and the saved portrait. Skin, hair and shirt choices customize the portrait. The world sprite changes with the class. The regular client also accepts `?art=illustrated`. Both modes use the server's actual world, route and combat state.

![Tinget with the original HUD](screenshots/client-town.jpg)

## Art preview (for Astra)

Run `pnpm art:preview`. It opens `/art-preview.html` straight from `illustrated/cast/sheets`, with no server and no game. Pick an id on the left to see every clip in every facing, played at the index's timing. One-shot clips repeat after a short hold, and borrowed or mirrored views are labelled. Below the grid, every frame of each view is shown once.

- Choose a weapon and a hat to see them at the sockets, held the way the game holds them.
- The pivot (yellow) and the sockets (red for hand, blue for head) are marked.
- At the top, the page runs the same `index.json` checks as CI. Ids that fail are shown in red in the list.
- Reload after an export to see it.

With `pnpm illustrated` running, the same page is at http://127.0.0.1:5180/art-preview.html.

## Keyboard

- Move with WASD or arrows. Hold Shift to run. Face an object and use E or Space to interact.
- Follow the quest prompt to Völvan Sigrun. Use the regular class selection and Färdporten to start a run.
- I or Q opens the backpack. Escape closes it. H opens help, M toggles the map, G opens the wardrobe and J opens the journal.
- In combat, Tab or 6 cycles nearby enemies. Keys 1–4 use the class abilities and 5 drinks a potion. The normal automatic attack, targeting, cooldowns and server rules apply. When a HUD control has keyboard focus, Tab navigates the UI. Press Escape to return focus to the game.
- F opens emotes. The art study's automatic walk to the next enemy is gone.

![A server-generated crypt with the original combat bar](screenshots/client-crypt.jpg)

## What changed

`packages/clientljs/illustrated.mjs` starts Vite in illustrated mode alongside the real Game and MemoryStore. It uses the release LittleJS engine so Escape and the combat keys stay available to the game. The standard entry point, input, gamepad handling, accessibility settings, HUD, menus, multiplayer protocol, movement prediction and run progression are shared with the original client.

`src/illustrated/skin.ts` supplies pictures to the original WebGL atlas, terrain and depth-sorted draw queue. The original lighting, particles, camera, interaction tiles, collision and telegraphs stay in place. The HUD keeps its original layout and supports illustrated spell icons.

## Magiker and Isspjut

[Watch the animation study](screenshots/magiker.mp4). This staged preview uses the same pose selector and sheets, with the cast slowed to one-third speed. The screenshots show the running game.

Choose Magiker at Völvan Sigrun and start a run. Walk in each direction and hold Shift to sprint. Use Tab to select a monster within eight tiles, then press 2. Try casting while moving away from it. The mage turns to cast while movement continues in the original direction.

The three 4×4 sheets in `originals/mageFront.png`, `mageSide.png` and `mageBack.png` each contain a walk cycle, a sprint cycle, a cast and a row of idle, breath, recoil and fallen poses. Left mirrors right. The rendering clock in `packages/clientljs/src/illustrated/mage.ts` also sequences collapse and recovery. The client knows sprint input for the local player. Remote players use their walking cycle. On foot the painted robe takes priority over wardrobe changes. Gear without illustrated art remains equipped but is hidden on the mage. Mounted characters still use the original rider artwork.

`originals/frost.png` supplies the Isspjut button, projectile, casting ring and impact. The ring also marks slowed enemies while the server flag is active. The projectile launches 110 ms into the cast. This timing affects only presentation. The server still owns range, cooldowns, damage, slow and interrupts.

## Conversion phases

1. **Art pipeline.** The live client packs the source frames into LittleJS textures. `illustrated/atlas.mjs` registers the hero, creature and island sheets, with 41 additional frames across the three sheets. Run `node illustrated/atlas.mjs` with ImageMagick 6 after changing a sheet. Keep the PNG originals, WebPs and `frames.json` together in the commit. The whole-sheet builder and the individual crypt sprite packer are separate commands.
2. **Tinget and Holme.** The renderer uses server terrain for paths and deterministic plant placement. Holme has stepping stones, mushrooms, rune plates and shoreline plants. Larger illustrated props fade when they would hide the local hero. Hugin uses the same tutorial logic with painted bird poses.
3. **Heroes and gear.** The four class rows use the suffixes Back, Away, Step and Strike. The original walk clock, facing, swing, damage and downed state select the pictures. Magiker uses the dedicated animation sheets described above. The other classes reuse the standing picture for some steps and fall sideways. The unclassed hero still has one pose. Supported equipped items include the iron and rune swords, two axes, two staves, the wooden shield, the winged helmet and the draug crown. Edit grip height and shaft pivot in `skin.ts`. Other classes use the original sprites for unsupported wardrobe looks and mounts. Character creator details are not fully represented.
4. **Draugrkryptan.** `packages/art-illustrated/creatures.ts` maps server species to the base picture, height and optional step picture. The crypt's eight generated enemy types have illustrated art. The original attack warnings and spell effects remain in the game. Other chapters, some equipment and some animals still use pixel art.
5. **Verification.** Use the checks below for both generated layouts and actual input. The screenshots show the running client, including its original HUD. Four simultaneous players and tablet performance still need a separate playtest.

[Holme and equipment](screenshots/client-holme.jpg) · [Combat](screenshots/client-combat.jpg)

The crypt uses the same editable PNGs and `packages/art-illustrated/theme.json`. Adjust `moss` and reload to change wall decoration density. For sprite replacements, rebuild the atlas with `pnpm art:crypt` and ImageMagick 6. The cosmetic seed comes from the map's entry and exit, plus the stop number. The game server chooses the actual run seed.

The [archived art study](art-study.md) documents the earlier single-player mockup, its reference screenshots and the asset workflow. Its scripted encounters, extra village errands and mock controls are isolated at `/art-study.html`.

## Checks

For a keyboard playthrough with the regular server, launch a fresh `pnpm illustrated` and run `python illustrated/onboarding.py` with Playwright and Chromium installed. It walks across the [west bridge](screenshots/client-bridge.jpg), accepts Sigrun’s quest, chooses Magiker, claims the [reward](screenshots/client-reward.jpg) and enters a run. It checks [health](screenshots/client-health.jpg) at eight viewport heights The Hirdmannen check (waiting at spawn and following between fights) needs the companion change, which moved to its own PR against main. The [tutorial tip](screenshots/client-tip.jpg) leaves the party panel visible in combat. The shared UI changes apply to both clients on this branch.

Run `pnpm --filter @varldstradet/clientljs typecheck` and `node packages/art-pipeline/check.mjs`. For the browser keyboard regression check, start a fresh disposable server with `DEV_TELEPORT=1 pnpm illustrated` and run `python illustrated/keyboard.py` with Playwright and Chromium installed. It creates a character, checks movement and the inventory, equips Runsvärd, visits Holme, returns across Bifrost, starts a generated run, moves near an enemy using the local development helper, then verifies targeting and casting over the game socket.

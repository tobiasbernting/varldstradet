# Världsträdet • illustrated 2.5D experiment

Use Node 24 and pnpm from the repository root.

```sh
git fetch origin
git switch poc/illustrated-2.5d
pnpm install
pnpm illustrated
```

Open [the local game](http://127.0.0.1:5180/illustrated.html). Use that exact path. The default game still lives at the root. The experiment needs no server account, Postgres, API key or art tools.

![Tinget vid Asken](screenshots/town.jpg)

## Light and weather

Press **L** outside combat or choose **? → Ljus och väder**. Outdoors, Automatiskt runs a three-minute day starting in late afternoon. Dag, Skymning and Natt hold a particular time. Åskväder adds wind, rain and occasional lightning. Return to Automatiskt to follow the clock again. The longhouse and crypt have their own lighting.

[Twilight](screenshots/dusk.jpg) · [Tinget at night](screenshots/night.jpg) · [Holme at night](screenshots/holme-night.jpg) · [Storm](screenshots/storm.jpg)

The Canvas light map reuses the original sky curve, wind and shadow parameters. Lights add together before the map multiplies the painted scene. In Draugrkryptan, mist and spell light sit underneath enemy warnings. System reduced motion and the original reduced or disabled effects preference suppress weather animation, flicker, ambient particles and lightning.

## A first trip

- Walk with WASD, arrows or a tap on the ground. Tap an object or press E near it. Open help with ? or Escape. Sigrun and Smed-Stina now work on opposite sides of the square. Budkavlen offers shortcuts to Völvans holme, Sagahallen, Långelden and Smedjan.
- Follow Bifrost south from the square or choose Min holme. Walk north to return. Visit the longhouse, read Sagaboken, change clothes at Klädkistan and choose a dog or cat at Hundkojan. H switches class and K opens cosmetic equipment outside combat.
- Start at Färdporten. Try Magiker first. Tab selects a foe and tries a shot. Tap a foe or use Space to attack. Auto-attacks continue in range once engaged. Keys 2 and 3 build power, 1 spends it, 4 uses your class utility and 5 drinks a potion. Move out of red marks. Interrupt Hrolf with Isspjut, Stormsteg or Sköldslag.
- Press **F** or tap **Sök fiende** to walk toward a reachable enemy. Clear two generated stops, pick a rune and defeat Hrolf. Plant the awarded seed at Sagaträdet. Refreshing clears the session.

[Holme](screenshots/holme.jpg) · [Longhouse](screenshots/longhouse.jpg) · [Equipment](screenshots/warrior.jpg) · [Combat](screenshots/spells.jpg) · [Hrolf](screenshots/duel.jpg) · [Victory](screenshots/victory.jpg)

## Life on the islands

[West garden and mill](screenshots/mill.jpg) · [East pasture](screenshots/pasture.jpg) · [The forge](screenshots/forge.jpg)

On Holme, follow the path west to the mill or head east past the kennel to the pasture. **Utforska** also takes you directly to either end. Tap the [vegetable beds](screenshots/garden.jpg) to water them. Find Liv near the longhouse and accept her apples. Back in Tinget, deliver them to Tor, the lute player near the well, for a seed. This errand can be completed once per session.

The local terrain expands Holme and both southern town islands. In `village.ts`, meadow adds grass to void tiles before terrain caching. Resident routes update the same positions used for display, tapping and proximity prompts. Residents and livestock pause, turn and walk along short authored paths. Reduced motion keeps them stationary. Building widths define their blocked footprints. There is no autonomous NPC simulation or pathfinding.

## Implementation and limits

The extra Vite entry in `packages/clientljs/illustrated.html` loads a Canvas 2D renderer under `src/illustrated`. It projects tile coordinates onto a 48 × 36 ground grid. Painted surfaces are cached against the terrain masks from the shared town and Holme generators. Billboard feet determine draw order. Foreground props and enemies fade when they cover the hero.

`chapter.ts` creates a local hero and starts an existing easy run. It takes the first two flock stops and the boss from the shared run plan. Each stop starts fresh with the same seed through startRun and enterStop. The PoC advances tickSaga and tickRuns at 20 Hz, so the shared pack requirements control the gates. The shared code handles threat, enemy movement, boss phases, interrupts, cooldowns, auto-attacks and healing. The view consumes hit, spell, zone and yell events. The short encounter order, enemy multipliers, two rune choices, retries and reward are local. The healer faces a lower-health boss. The slice uses implemented spells such as Åskregn, Virvelvind and Läkekrets. Planned replacement kits are outside this build.

This is single-player. Visiting, gate permissions, the notice board, story, house, trophies and seed progression are simplified local interactions. Pets follow visually. Some decorative props share art, including Hrolf's summoned guards and sea draugr. The wardrobe uses local attachments independent of the full inventory. There is no save, network, audio, production HUD or controller integration. The Swedish controls support pointer and keyboard input and reduced ambient motion. Full accessibility parity, phone layouts and multiplayer readability remain unverified. Tap movement follows the collision grid inside the crypt. Outdoors it uses a straight line. The normal production build does not publish this extra development entry.

## Generated crypt

Compare [illustrated seed 3](http://127.0.0.1:5180/illustrated.html?seed=3&art=illustrated) with [pixel seed 3](http://127.0.0.1:5180/illustrated.html?seed=3&art=pixel). Press E in Tinget and choose Starta färden in each. Leave out the seed to roll a new run. The minimap shows the seed, hero and enemies. The pixel option uses the original terrain, object, character and monster drawing functions in the same Canvas view. Town, Holme, the HUD, pet and effects stay illustrated. A few illustrated enemies still use stand-ins, including a raven for the bat and a blue brazier for Gravljus.

[Illustrated entrance](screenshots/entrance.jpg) · [Pixel entrance](screenshots/pixel.jpg) · [Another layout](screenshots/seed42.jpg)

- The editable sources are 64 individual AI-generated PNG sprites in `packages/art-illustrated/crypt`. The old crypt plate remains as a concept. Only the new chapter atlas loads on entering the illustrated crypt.
- To adjust the amount of moss, edit `moss` in `packages/art-illustrated/theme.json` (0 to 1) and reload a fixed seed. This changes extra moss along walls. Some stone variants also have painted moss. The resolver hashes seed, stop, cell and layer independently of combat randomness.
- To restyle a sprite, replace its PNG under the same ID. Floors are opaque. Other sprites use transparency and are aligned at the bottom center. To add a variant, add its suffix to the corresponding group and supply the matching PNG. Some variants are reserved for later use.
- Run `pnpm art:crypt` with ImageMagick 6 installed. The pipeline validates the images and packs padded 192-pixel cells into `packages/clientljs/public/saga/draug.webp` and writes `packages/art-illustrated/atlas.json`. Commit both outputs with the sources. The optional import from `illustrated/originals/draug` takes the four 1254-pixel grids in stone, walls, relics, details order and overwrites the individual PNGs.
- Run `node packages/art-pipeline/check.mjs` to compare terrain, objects, occupancy, mob spawns, routing and boss access across eight seeds and check that cosmetics leave gameplay intact.

## Art direction and repeatable workflow

[Square study](concepts/town.jpg) · [Island study](concepts/holme.jpg) · [Crypt plate](originals/crypt.png) · [Cast](concepts/cast.jpg) · [Mage poses](originals/mage.png)

1. Use the original PNGs in `originals` as references. The twelve sheets and plates were generated with the assistant's image tool. The town and Holme studies combine the actual art in the renderer. Use an elevated orthographic view from the south, roughly 38 degrees. Design broad silhouettes, three-head-tall heroes and dark brown edge accents. Use upper-left golden light, moss jade, brass and vermilion over petrol shadows. Reserve cyan for portals and ice, red for danger and green for healing. Keep painted grain strongest on wood, carved stone, metal and cloth, with quiet walkable floors.
2. Keep the violet hood and crystal staff for Magiker, blue shield for Väktare, red fur and axe for Krigare, and green braids-and-leaves silhouette for Helare. Use roughly 300 source pixels per actor, 600 per building and 1536 × 1024 plates. At game scale heroes stand 104 units high, pets about 50 and houses about 320. Leave transparent gutters. Omit painted ground shadows.
3. For a variation, supply the relevant original as a reference to image generation. An optional Node API adapter is included. For example, with an authorized API key in OPENAI_API_KEY, `node illustrated/generate.mjs actors "Replace the rat with a frost wolf" wolf-v1` sends the reference to the Images API and writes a new PNG. This is a paid external request. The adapter was syntax checked only. The existing art requires no regeneration.
4. Inspect the new sheet, register its cell names and measured pixel boundaries in `illustrated/atlas.mjs`, and run `node illustrated/atlas.mjs` with ImageMagick 6 convert on PATH. It encodes WebP atlases, keys the props sheet's pale matte, and measures alpha bounds to produce virtual crops in frames.json. Remove the props-specific key for a clean transparent replacement. Recheck guides when sheet dimensions change. Commit originals, WebPs and frame metadata together.
5. Register new sheets in world.ts load and map objects by shared kind in scenery. Hero poses use the gait sequence and per-pose hand and helmet offsets in paint.ts. Coordinates are relative to the center of the feet, mirrored with facing. Magiker has three running cells, cast, recoil and defeat. The other classes use procedural tilt, stride and weapon movement on one pose. Aim for event-driven effects under a second, with attack footprints drawn from the simulation before actors.
6. Run `pnpm --filter @varldstradet/clientljs typecheck`. With the local game running, Python Playwright and Chromium installed, run `python illustrated/concepts.py` and `python illustrated/capture.py`. The latter walks Bifrost, visits the islands, changes equipment and plays the mage through victory. Inspect screenshots at full size for white fringes, clipped silhouettes, hidden targets and attachment drift. Timing and damage numbers can differ across machines.

Next, prioritize side and rear poses, exact hand masks and per-class animation sheets. Then connect the renderer to the existing client snapshots, wardrobe, input and accessibility layer. Test a four-player boss encounter on a tablet before expanding to another chapter.

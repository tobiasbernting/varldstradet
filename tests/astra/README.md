# Midgård browser checks

Install the repository dependencies using its pinned pnpm version first. Run the following in a Linux checkout with Node 24, from the repository root.

```sh
cd tests/astra
npm ci
npx playwright install --with-deps chromium
npm test
```

With a preinstalled Chromium, skip the browser install and run `CHROMIUM=/usr/bin/chromium npm test`. For the rescue journey append `-- journey.spec.mjs`. To select a layout for the full suite append `-- --project desktop`, `-- --project touch-1280`, `-- --project touch-1024` or `-- --project touch-820`. Keep one worker. The fixture starts the real illustrated server on 127.0.0.1 port 5180 with a fresh MemoryStore per project. It fails on a busy port. No external URL, login, database or saved family is needed. The server stops at teardown. Rest, roster return and reload exercise a reconnect to that running server. Disk recovery after restarting a production server belongs to the persistence suite.

Each rescue journey creates its own hero, tries a class, checks the dock and all six spell targets, inspects the equipped weapon, opens the map and party, accepts the rescue and tracks it. All four fight and turn in the rescue. Desktop also switches between two heroes. The clients use normal key, pointer and touch events. The test reads the game's debug view for screen positions and authoritative state observations. It never writes game state. Travel uses the keyboard even in the hybrid touch projects. Optional atmosphere is disabled via the supported fx parameter.

The book screenshot is clipped to the opaque panel to exclude changing world lighting, combat animations and notifications. Review any failure against the Swedish text and hit targets before regenerating. Run `npm test -- --project desktop --update-snapshots` only for intentional changes and inspect the resulting PNG diff. Keep the same Chromium build and Linux fonts when comparing. The other captures document live play for manual review. Check the first and returning terrain, visible weapon and repaired net in those captures.

Generated captures and failure traces are local under `test-results/`. Use `npx playwright show-trace path/to/trace.zip` to see the sequence of inputs and network events. The suite does not publish to the art team's playtest directory.

### Required weapon (#160)

The equipment card for a classed hero offers swaps and has no **Ta av** action for the weapon. All four projects check the equipped starter in Utrustning, after the kill, at hand-in and after reconnect. When another weapon is available, the journey equips it and switches back before combat. A fresh village normally gives the hero only the starter.

For a separate swap check, use a disposable Krigare with a Runsvärd, Dvärgsköld and Hels ring in the bag. Open Packning → Byt utrustning, equip Runsvärd and switch back to Järnyxa. Equip and remove the shield and ring. Confirm each returned item appears once in the bag and the equipped axe stays out of it. Never seed a family save.

### Party targeting (#159)

Run `npm test -- party.spec.mjs` in this directory. On a combined build with the realm filter from 3a74052, run `ASTRA_INTEGRATED=1 npm test -- party.spec.mjs` to also require zero remote rows in Midgård while Eira is online. The source branch alone lacks that filter.

The party test uses a fresh local server. Only that fixture enables developer positioning for dungeon entry. Dag plays through Chromium. Eira, Liv and Tor join through the local player API and WebSockets. The test checks two and four heroes in Draugkryptan, then enables left-handed controls and a large HUD and rotates touch viewports. It measures the gap below Dag’s card, checks names and HP, selects and clears allies with real clicks or taps and checks tracker and menu reachability. Review `duo.png`, `four.png` and `mirrored.png` under each project's test results.

### Cross-realm objectives (#164)

Use a disposable hero with an unheard chapter and Krabbor i näten at 2/4. Clear any pin in Uppdrag. With developer travel enabled on the isolated server, enter Jotunheim at (5, 64). Check the tracker, north-up minimap and Karta (M on desktop). All three should guide the hero west to Midgård. The marker belongs at tile (3, 64). In Uppdrag, choose Följ uppdrag, repeat the checks, then choose Sluta följa and repeat again.

Return to Midgård and check that Karta marks the hunt at (62, 13) with 2/4 intact. With no active or ready quest, Jotunheim should show Utforska Jotunheim without a goal marker. Check that an unheard chapter still points to Völvan Sigrun in town.

### First beach camp (#171)

Use the illustrated client at normal play zoom with a disposable hero on desktop and a 1024 × 768 touch viewport. Accept Krabbor i näten. Use a level-six hero so the first crab stays still until attacked. Walk in from the east or use developer travel on a disposable server to reach (64.5, 12.5) in Midgård.

1. Find the shell immediately left of the hero at (63.5, 12.5) by sight. Check both the shell and hero in daylight and shadow. Crowns in front should fade together. Trees away from the pair should remain opaque.
2. Click or tap the shell without Tab or a projected position. Check that the target frame says Jättekrabba. Defeat it, check that the hero remains visible and the hunt advances by one with no combat XP.
3. Leave the camp, wait for the crab to respawn and return. Select it again by sight. Check that the same shore tiles are walkable and the water boundary is unchanged.

### Clothing rewards (#172)

Use a fresh Krigare at desktop and 1024 × 768 touch sizes. Reach level two. Choose Visa i Garderoben on the banner and check that Mantel previews Vandrarmanteln. Repeat from the earned level in Sagan. Cancel and check that the shirt is unchanged. Choose Ta på, Ta av and Ta på again. The class shirt should return on removal.

Open Gravväktaren’s chest in Draugkryptan. When it drops Ringbrynja, follow Visa i Garderoben to Rustning. Check the warning about replacing the cloak before confirming. The two rewards share one cosmetic shirt slot. Repeat the wear and removal checks, leave the crypt, rest and resume. Check ownership on a second hero who has earned neither reward.

Until #175 supplies wearable layers, check the small outfit preview for the garment and the painted stage for the unchanged hero and axe. Confirm the axe in the world too. Verify that neither item adds combat power or takes a pack slot.

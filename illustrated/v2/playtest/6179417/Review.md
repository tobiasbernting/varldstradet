# A party in Draugkryptan

[Integrated build 61794174e6086e54358fee4fd47683c583898e2f](https://github.com/tobiasbernting/varldstradet/commit/61794174e6086e54358fee4fd47683c583898e2f) · [Earlier crypt report](../b259958/Review.md) · [Village recovery and range evidence](../4f917e4/Review.md)

## How to reproduce

In a separate checkout install the locked dependencies, then run npm ci from tests/astra and run the following command with system Chromium available.

```sh
ASTRA_INTEGRATED=1 CHROMIUM=/usr/bin/chromium node_modules/.bin/playwright test
```

The repository's unmodified projects each start the illustrated game through the same entry point as pnpm illustrated, with a fresh memory store. Touch projects use browser emulation and keyboard travel. The supplemental checks use the same build in a separate local illustrated server with disposable inventory and quest fixtures, developer positioning and a second live WebSocket peer. Some supplemental actions invoke UI handlers directly. No production saves or game code were changed.

## P1 · The rescue and the return

**Astra Development · #151, #152, #167.** Try a class ability, create Krigo, open equipment and accept Ylva's rescue. Pin the rescue, inspect the goal and return. Move to the crab and attack. Krigo received 5 XP in combat and reached 45 XP with one splinter at hand-in. The nameplate cleared the repaired net. Pin the claw follow-up, inspect another entry, filter completed quests and rest. The claw pin persisted after return. A second healer started with a staff, no quests and no splinter. Returning to Krigo restored his own progress.

![Repair after closing the reward](mended.png)

![Krigo's return](resume.png)

**Integration · #153.** Keep the nearby-art wait on fresh entry and return. [Cold start, forced image failure and successful retry](../4f917e4/Review.md) were verified on 4f917e4. The intervening rendering change adds crypt ground only. The network failure was not reinjected on this build.

## Required equipment · #160 and #166

**Astra Development · P1.** With only the starting weapon the panel explains how to swap. For the legal replacement case, give a separate warrior Runsvärd, Dvärgsköld and Hels ring in the disposable fixture. Select each through Packning → Byt utrustning. All three appeared equipped. Both optional slots offered Ta av and could be emptied. The weapon offered only a swap. Rest, choose the same hero and verify the server still reports runsvard and empty optional slots. Swapping back restored jarnyxa. Preserve the server's refusal of empty weapon slots. Keep visual grip alignment separate under #154.

![Required and removable equipment](worn.jpg)

![Optional gear removed](swapped.jpg)

## P2 · Family and party

**Astra Development · #168, #159.** Connect Tora alongside Åslög and open Lag. The list showed both names and the correct 2/4 personal hunt together with guidance for helping. No extra realm party row was needed. Enter the crypt with Eira and add Liv and Tor. On desktop the first row started 8 px below Dag's card in each party. Every remote name and HP was visible. Selecting each row targeted its hero and clearing deselected it. Keep the measured gap after large HUD and left-handed changes.

![Two live characters and current goal](online.jpg)

![Four in the crypt](desktop.png)

## Campaign and persistence

**Astra Development · #162.** All 83 shared tests in saga, zones and content/midgard passed, including the 26-quest combat and drop simulation, per-giver duplicate hand-in checks and rescue credit boundaries. The simulation accelerates fights. In the supplemental browser fixture the 2/4 hunt survived a roster round trip without a local pin. The fixture combines a partial hunt with a long archive to exercise both screens. It does not model normal unlock order.

![Resumed partial hunt](saved.jpg)

The final archive entry says to follow the path northwest to Draugkryptan. currentObjective points to DRAUGKRYPTAN_DOOR (22,30) once mg_dorr is done and there is no higher-priority active hunt. This matches the zone entrance tested in the shared suite. The last clue was read in the browser. The entire journey was not walked end to end.

![Final clue](mg_dorr.jpg)

## P1 · Astra Development · #164 fails in Jotunheim

**Observed.** Use a hero with no local pin, an unheard chapter and a Midgård hunt in progress. Enter Jotunheim at (5,64) and press M. The map correctly switched to Jotunheim, but the tracker and marker asked for Völvan Sigrun. This realm's NPC list was empty. In the same save, pinning the hunt through J → Pågår → Följ changed the marker to the western pass. Developer positioning bypassed normal travel gates. The rendering and objective logic were unmodified.

![Unpinned objective incorrectly plots a town NPC on the snow map](jotun.jpg)

![Pinned hunt points to the correct pass](pinned.jpg)

**Expected and fix.** In packages/client/src/ui/objective.ts, currentObjective can fall through to volva(world), which substitutes town coordinates. End zone resolution before the town fallback. If a valid active objective is across the border, return the local pass and its direction. Otherwise show zone guidance without a marker. Apply the same realm check to the HUD, minimap and full map. Preserve Sigrun in town. Test no pin, cleared pin, pinned hunt, local goal and a return trip. No town coordinates should appear in Jotunheim.

**Other checks.** Settings hid the minimap, N restored it and M opened the full map. Player markers moved from the coast to the east edge. Escape from quest preview returned focus inside the book. Custom input bindings were not tested.

![Quest preview](preview.jpg)

![Coast](beach.jpg)

![Eastern edge](pass.jpg)

## P1 · Astra Development · #163 and #165

Open the quest log with J. Switch to Klara with 25 completed entries and inspect the tower, rune and last quest. Swedish labels and Åslög rendered correctly. Scrolling to the later entries was assisted by the harness. The tower's black thread in the wood and the rune's three knocks matched the warrior discoveries. Ulfhild, Hallvard and Ragnar opened their own painted conversations at their village positions. The shared handover suite checked that a repeated claim did not pay twice. Retain the same class source for archives and dialogue.

![Tower](mg_vakten.jpg)

![Rune](mg_runan.jpg)

![Ulfhild](ulf.jpg)

![Hallvard](hallvard.jpg)

![Ragnar](ragna.jpg)

Sagan, Samlingar, Utrustning and Garderoben all opened from the book.

![Sagan](Sagan.jpg)

![Samlingar](Samlingar.jpg)

![Utrustning](Utrustning.jpg)

![Garderoben](Garderoben.jpg)

## Touch evidence

At 1024 × 768 the first row cleared the hero plate by the required 8 px. Names, HP, selection, clearing and reachability of the tracker and menu passed with both party sizes and again with a large, left-handed HUD after rotation. The village rendered without missing portraits on initial entry and after tracking the claw quest through the roster.

![Four-player tablet layout](tablet.png)

![Left-handed controls after rotation](portrait.png)

![First uncovered village sample](village.png)

![Touch resume](hunt.png)

**Browser coverage · #152.** On the first 1280 touch run, the journey waited eight seconds for horizontal separation below 15 world units. The final sample was 16. The run stopped before fighting. The screenshot shows the hero beside the crab. This is evidence of a test failure only. Astra Development should check both axes and valid attack range, recover from an obstructed approach and log position on timeout. Keep the quest-credit and reward assertions.

![1280 touch approach timeout](approach.png)

All four party projects passed in the original run. Rescue journeys passed on desktop, touch 1024 × 768 and touch 820 × 1180 on their first attempts. The initial combined result was 7/8.

![Portrait party](tall.png)

![Portrait repair](mage.png)

## Art and limits

Rechecked [missing-art.md at 79aa7f6](https://github.com/tobiasbernting/varldstradet/blob/79aa7f6/illustrated/v2/missing-art.md) against [Art delivery](../../Art-delivery.md) and the shared index. Both art sources are unchanged from the 102-sheet bounds check. The supplemental runtime samples in Midgård and Jotunheim returned empty missing lists. The generated water case remains under #169. No new artwork was required.

Outside this run were physical tablets, production saves, live multiplayer reward sharing, evaluation of every class's archive and the complete campaign at normal difficulty. Developer travel to Jotunheim verifies the map fallback independently of progression.

## Final verification

Rerunning the unchanged 1280 touch journey by itself passed, including the weapon, combat rewards and reconnect. Horizontal separation reached 9.6 units in that attempt. All four layouts completed both journeys across the two runs. Treat the earlier timeout as a reliability warning. No gameplay failure was reproduced. All 133 client tests passed on 6179417. The later 52c8930 missing-art file has no new requests. Its pool fix requires separate verification.

![1280 touch isolated retry](retry.png)

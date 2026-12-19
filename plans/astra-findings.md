# Astra Development findings

## [#173](https://github.com/tobiasbernting/varldstradet/issues/173) · P1 · Fixed crypt navigation

Report `5697cb9` on `5b9ff15`. `3e94092` reuses map_draug only on the fixed layout and adds a reachable portal action and help. Client and clientljs typechecks passed. Tested procedural and size exclusions. Desktop and touch Chromium passed the fresh quest, far-stone resume, minimap toggle, walk-away and portal return checks. Integrate after `6d18395`. No server or art dependency.

## [#167](https://github.com/tobiasbernting/varldstradet/issues/167) · P1 · Fixed crypt quest tracking

Reopened by `5697cb9` on `5b9ff15`. `6d18395` uses the current quest in the fixed crypt and routes ready hand-ins to the portal. Client typecheck and trail tests passed for 1/5, switching pins, no pin, 5/5, Midgård and town. Chromium desktop and touch tablet verified the 5/5 tracker, farewell, roster return, far checkpoint and both ways out with disposable saves. Integrate before #173. Opus to supply the published SHA.

## [#172](https://github.com/tobiasbernting/varldstradet/issues/172) · P1 · Earned wardrobe rewards

Report `5697cb9` on `5b9ff15`. `ce95fcc` shows earned cloaks and mail under Mantel and Rustning with direct reward links and the existing shirt equip command. Client and shared typechecks, 135 client tests, 78 saga and looks tests, and desktop and touch Chromium passed. The browser used seeded mail and a simulated loot event. The separate chest test verified the Gravväktaren drop, exit, gear, stats and hero isolation. #175 tracks missing painted layers. Opus to record the integrated SHA.

## [#171](https://github.com/tobiasbernting/varldstradet/issues/171) · P2 · Beach canopy visibility

Report `7d4aa99` on `79aa7f6`. `6b48a2b` fades overlapping foreground crowns at the northern beach for the hero and crabs. Clientljs typecheck and Chromium desktop and 1024 × 768 touch tests passed. Selected the visible shell in shadow and again on tablet after respawn in daylight. No collision, terrain or server changes. Opus can integrate the client change for independent visual review.

## [#158](https://github.com/tobiasbernting/varldstradet/issues/158) · P2 · Ylva’s gift

Report `4cee0ef` on `954ec30`, art `1a3db4d`. `d313d22` adds a personal root after the rescue and a one-time choice at Ylva. Three shared tests and four package typechecks passed. Disposable heroes deferred and returned, wore the pendant on desktop or packed it on touch tablet, then rested and resumed with gear, float and splinter preserved. Deploy shared, server and clients together. Independent review remains.

## [#170](https://github.com/tobiasbernting/varldstradet/issues/170) · P2 · Beach camp level boundaries

Report `7d4aa99` on `79aa7f6` clarified the five-level rule. `7086e84` covers pull, combat XP and hunt credit at each camp. All 14 zone tests passed. Desktop level 6 gained 0 then 3 XP against levels 1 and 2. Tablet level 7 gained 0 against level 2. Both reached 2/4. Opus can keep the shipped simulation unchanged and integrate the tests.

## [#154](https://github.com/tobiasbernting/varldstradet/issues/154) · P1 · Mirrored weapon grips

[Retest e0e1f29](https://github.com/tobiasbernting/varldstradet/blob/e0e1f29/illustrated/v2/playtest/a709510/Review.md) found the staff crown crossing caster faces on extension. c727106330c19be1e56f94b8da2c230633ba4710 builds on Opus a709510 and the supplied warrior socket 17ca07f. Nine cast tests and clientljs typecheck passed. Playwright weapons.spec.mjs passed all four projects. Each checked mirrored idle, walk, attack and recovery with starter and Runsvärd on actor copies and a live class through roster resume. Opus can merge the branch with the socket source and index together. Creative Director to verify in the integrated game.

## [#164](https://github.com/tobiasbernting/varldstradet/issues/164) · P1 · Jotunheim quest markers

[Report 02f39ea](https://github.com/tobiasbernting/varldstradet/blob/02f39ea/illustrated/v2/playtest/6179417/Review.md) found Sigrun’s town marker in Jotunheim on 6179417. Implementation a29dfc27649e3a43c3d97a30d2065784b1142be2 keeps zone guidance local, points active and ready Midgård quests to the western pass and leaves exploration without a marker.

All 134 client tests and the client typecheck passed on Astra and in a local combination with 5b9ff15. The combined clientljs typecheck passed. A temporary Playwright fixture seeded a disposable 2/4 hunt and used developer travel. Desktop 1280 × 800 and emulated touch 1024 × 768 passed [the map checks](../tests/astra/README.md#cross-realm-objectives-164) for unpinned, pinned and cleared states and the return trip. Unit tests cover marker-free exploration, hand-in, a stale pin and Sigrun in town. Opus can merge onto 5b9ff15 without engine or save changes. Independent verification remains with Creative Director.

## [#159](https://github.com/tobiasbernting/varldstradet/issues/159) · P2 · Dungeon party targeting

[Crypt report fa5e3ac](https://github.com/tobiasbernting/varldstradet/blob/fa5e3ac/illustrated/v2/playtest/4401a4b/Crypt.md) covered 4401a4b. At 1024 × 768 the first row began 103 px above the bottom of Dag’s card. Implementation ed18e2b9eea313f5602c7932be5ef15f8857f9dd positions the party 8 px below the measured hero card and overrides the legacy minimap offset.

Combined with 4401a4b, all 133 client tests, client and clientljs typechecks and all four [party projects](../tests/astra/README.md#party-targeting-159) passed. Desktop and portrait touch passed again with 4f917e4. Disposable parties of two and four covered names, health, selection and clearing, left-handed controls, large HUD, rotation and tracker and menu reachability. Midgård showed only the local hero. Opus should merge the Astra branch retaining 3a74052. Independent verification remains with Creative Director. Touch ran in Chromium emulation.

## [#160](https://github.com/tobiasbernting/varldstradet/issues/160) · P1 · Required weapon

[Review and retest of 4401a4b](https://github.com/tobiasbernting/varldstradet/blob/08e153b/illustrated/v2/playtest/4401a4b/README.md) at art head 08e153b. Implementation 402e4e96dfe76b12ea4bfc7ca2fb88101c1c7acf hides removal for classed weapons and preserves swaps and optional slots. The issue tracks current status. Opus needs to merge this with the remaining Astra work while preserving 3a74052 and 40b000b.

Tested a local combination of Astra a164c7b plus this change and v2/wow-lite 4401a4b. All 133 client tests, 17 Midgård and zone tests, the shared gear test, the server starter test and four package typechecks passed. All four Chromium projects passed in 11.5 minutes after waiting for the integrated loading cover. Starter weapons survived combat, hand-in and reconnect. A separate disposable desktop fixture swapped Järnyxa for Runsvärd and back and equipped and removed Dvärgsköld and Hels ring without duplicates. See [integration steps](astra-integration.md#required-weapon-and-integrated-journeys-160). Physical devices and production saves were outside this run.

## Earlier findings for 954ec30

Earlier art and report commit [4cee0ef](https://github.com/tobiasbernting/varldstradet/commit/4cee0ef71dd666890578b9787d2e343848753852). The [Krigo report](https://github.com/tobiasbernting/varldstradet/blob/4cee0ef/illustrated/v2/playtest/954ec30/README.md) tested Opus build 954ec30 and supersedes the earlier 360c211 dock observations. Art delivery 1a3db4d was reviewed separately. See [integration notes](astra-integration.md) for branch dependencies and smoke steps.

| Report SHA | Priority | Finding | Status | Implementation SHA | Test evidence | Outstanding dependency |
| --- | --- | --- | --- | --- | --- | --- |
| 954ec30 | P0 | Separate combat, Karta, Lag, chat and Packning. Keep targeting prompts out of overlays. | Implemented | d866c91, e613c05 | Confirmed original tap at 1143,745 hit the spell bar. Found a second overlap with the explanation button and joystick interception. Four layouts now pass dock and spell hit checks. Real taps open both panels and use Slå on all three tablets. | Check physical tablet and left-handed mode independently. |
| 954ec30 | P1 | Show Svart rotflisa in Packning, including its selected detail, after return. | Implemented | d866c91, e613c05 | All four heroes reopened the bag, saw the painted slot and selected the detail after returning. | None |
| 954ec30 | P1 | Move help to Meny, remove outdated class selection, teach movement first. | Implemented | d866c91 | All four classes reach Ylva without a help dismissal. Targeting cue waits for the rescue. | None |
| 954ec30 | P1 | Explain range and show the net after turn-in. | Implemented | d866c91, 2a1d350 | Verified the unobstructed net in all four captures. All four heroes defeated the crab. Ranged guidance checks sight as well as range. | Nameplates and the contextual button now hide for 1.8 seconds after the reward closes. Check final placement on the integrated terrain. |
| 954ec30 | P1 | Resolve three new portraits. | Wired | d866c91 | Ylva verified at 168 px. Other villagers retain painted actor fallbacks. | Opus to integrate 1a3db4d with its index. Check the three crops then. |
| 954ec30 | P1 | Exercise rescue, 5 + 40 XP, single splinter, net, next offers and return. | Implemented | e809ba1, abeb50d, 284c4bd, 83971e2, e613c05 | All 26 simulated hand-ins pay once and all 26 earn credit through actual camp fights. All four journeys passed through combat, quest selection, rest and return. Desktop also verified independent progress after switching heroes. | No change to production saves. |
| 954ec30 | P1 | Question marks at spawn or resume, starter weapon missing in hand, species-only rescue credit and shared respawn. | Referred to Opus | d866c91 for gear UI only | Reproduced placeholders on tablet. Starter weapon present in the equipped slot. | Opus owns renderer readiness, weapon anchors and server credit. |
| 954ec30 | P2 | Optional Ylva pendant and crypt root. | Proposal only | — | No live item exists. | Opus owns grant and rendering. Keep the clue and hearth float distinct. |

The report did not assign a priority to the portrait mappings, regression extension or optional pendant. Their priorities above reflect development triage. The art branch remains the source for creative decisions and independent reviews.

## Verification for 954ec30

The two 1280 × 800 journeys passed in 7.9 minutes. The 1024 × 768 and portrait 820 × 1180 journeys passed in 6.9 minutes. The latter pair additionally sampled the chat and sprint hit areas. All four compared the quest book against reviewed Linux baselines, fought the crab and resumed with the correct reward. Tablet projects use Chromium touch emulation with keyboard travel. These tests cover reconnect with an in-memory server.

All 133 client tests, eight Midgård tests, the shared, client and illustrated client typechecks and the illustrated production build passed. The campaign test uses quick fights with reduced enemy HP, restored player HP and direct travel. It verifies progression and drops. Difficulty and physical-device usability remain independent playtest topics.

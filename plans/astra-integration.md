# Midgård integration for Opus

Based on v2/wow-lite at 954ec30. Apply the commits in order, skipping any already integrated. No changes to the protocol, simulation, database, root scripts, CI or production dependencies. No migration. Keep the team's other worktrees intact.

| Commit | Scope |
| --- | --- |
| e809ba1 | 26 Midgård quests. The eight saved definitions remain first, with their original ids, targets, counts, prerequisites and rewards. |
| abeb50d | Real giver and reward simulation tests. Progress counters and drops are seeded in this unit test only. |
| d866c91 | Illustrated client UI, adventure book, equipment, local pins, maps, dialogue and pin tests. Requires the content module. |
| 284c4bd | Class-specific tower and rune dialogue. |
| 2a1d350 | Dialogue and archive wiring, net reveal, compass, keyboard focus and party guidance. |
| 83971e2 | Campaign regression through all 26 quests with actual drops, camp respawns and combat credit. The test shortens travel and fights and restores health. |
| e613c05 | Isolated Playwright suite with four reviewed Linux book baselines. No production art assets changed. |

## Journey

Begin with Krigo as Krigare. Look for Järnyxa in Packning and Utrustning. Walk north to Ylva, take Krabban i nätet, press J and choose Följ uppdrag. N hides the minimap. M opens Karta. Walk west along the south side of the net and approach the crab from below. Attack, hand in, inspect Svart rotflisa, accept both beach tasks, pin Klor till krokar and preview the other entry. Check the HUD, rest, roster, Ylvas flöte, then resume. Create a second hero and compare the starting gear and quest state.

The final trail starts with the rescue, then Övning vid tornet, Rygg mot rygg, Skuggan under sanden, Den fjärde runan, Någon knackar tillbaka, Rotens hjärta and Tre slag vid porten. Four class lessons use the player's permanent class. The server counts only supported kills and collections. Exploring landmarks, using a signature skill and sharing a task with a family member are optional. The village responses are dialogue. The repaired net and float use the existing per-hero state.

## Ownership and dependencies

- Opus should merge the art team's sheet and index together from art/v2-world, including 1a3db4d. Dialogue resolves byaldste_portratt, jagare_portratt and smed_portratt automatically when present. Keep the walking portraits as fallback. No extra duplicative paintings requested.
- The roster and HUD share a device-local pin keyed by hero id, plus the last observed objective line. A second device requires an authoritative tracked id in the roster and player state. The global minimap preference is independent. The hunt markers indicate camp areas, not exact live monsters.
- The server currently credits species, with no camp-specific check. Opus should distinguish the rescue crab from the beach, handle a new hero arriving during respawn, and preserve party credit. Do not remove old progress. The optional pendant needs an item definition and an idempotent grant before enabling it.
- On 954ec30 the world can show question-mark tiles during entry. Verify visible-sheet readiness and recovery on spawn and resume. The inventory and gear UI use real equipped weapons. The world skin still suppresses starter layers. Verify the hand anchors before enabling these in clientljs. Do not grant a second weapon.
- UI files use existing events and actions. The quest map preview is an internal DOM event named vt:questmap whose detail is a SagaQuest. Equipping sends the existing saga equip action with slot and item. Only an authoritative update changes the displayed gear. Acceptance and turn-in send the existing saga quest action with the quest id.

## Required weapon and integrated journeys (#160)

The [integration log at 4401a4b](https://github.com/tobiasbernting/varldstradet/blob/4401a4b/plans/opus-integration.md) records Astra through 284c4bd. Keep the 3a74052 weapon rule, starter rendering and party filtering, plus the 40b000b location checks. These supersede the corresponding 954ec30 observations above. Merge the remaining Astra commits including 2a1d350, 83971e2, e613c05 and the #160 follow-up together. No extra weapon grant or save migration is needed.

Run all four projects on the merged tree. The browser checks wait for the loading cover to clear before sampling hit targets. This does not verify sprite readiness, which remains tracked separately in #153. Check legal swaps and removable accessories using the [equipment steps](../tests/astra/README.md#required-weapon-160).

## Verification

Run the following after installing the workspace dependencies. Keep port 5180 free and run only one copy of the browser suite per machine.

```sh
(cd packages/shared && node_modules/.bin/tsc --noEmit && node_modules/.bin/vitest run src/content/midgard src/zones.test.ts)
(cd packages/client && node_modules/.bin/tsc --noEmit && node_modules/.bin/vitest run)
(cd packages/clientljs && node_modules/.bin/tsc --noEmit && node_modules/.bin/vite build)
(cd tests/astra && npm ci && npx playwright install --with-deps chromium && npm test)
```

See [browser fixtures](../tests/astra/README.md) for individual layouts, the CHROMIUM override and review instructions. The baselines were captured on Debian 13 with Chromium 156.0.8078.79. Use the same fonts and Chromium build in CI. Treat book comparison failures as changes to review. Never regenerate snapshots automatically in CI.

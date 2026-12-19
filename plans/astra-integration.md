# Midgård integration for Opus

Based on v2/wow-lite at 954ec30. Apply the commits in order, skipping any already integrated. No changes to the protocol, simulation, database, root scripts, CI or production dependencies. No migration. Keep the team's other worktrees intact.

| Commit | Scope |
| --- | --- |
| e809ba1 | 26 Midgård quests. The eight saved definitions remain first, with their original ids, targets, counts, prerequisites and rewards. |
| abeb50d | Real giver and reward simulation tests. Progress counters and drops are seeded in this unit test only. |
| d866c91 | Illustrated client UI, adventure book, equipment, local pins, maps, dialogue and pin tests. Requires the content module. |
| 284c4bd | Class-specific tower and rune dialogue. |
| 2a1d350 | Dialogue and archive wiring, net reveal, compass, keyboard focus and party guidance. |

## Journey

Begin with Krigo as Krigare. Look for Järnyxa in Packning and Utrustning. Walk north to Ylva, take Krabban i nätet, press J and choose Följ uppdrag. N hides the minimap. M opens Karta. Walk west along the south side of the net and approach the crab from below. Attack, hand in, inspect Svart rotflisa, accept both beach tasks, pin Klor till krokar and preview the other entry. Check the HUD, rest, roster, Ylvas flöte, then resume. Create a second hero and compare the starting gear and quest state.

The final trail starts with the rescue, then Övning vid tornet, Rygg mot rygg, Skuggan under sanden, Den fjärde runan, Någon knackar tillbaka, Rotens hjärta and Tre slag vid porten. Four class lessons use the player's permanent class. The server counts only supported kills and collections. Exploring landmarks, using a signature skill and sharing a task with a family member are optional. The village responses are dialogue. The repaired net and float use the existing per-hero state.

## Ownership and dependencies

- Opus should merge the art team's sheet and index together from art/v2-world, including 1a3db4d. Dialogue resolves byaldste_portratt, jagare_portratt and smed_portratt automatically when present. Keep the walking portraits as fallback. No extra duplicative paintings requested.
- The roster and HUD share a device-local pin keyed by hero id, plus the last observed objective line. A second device requires an authoritative tracked id in the roster and player state. The global minimap preference is independent. The hunt markers indicate camp areas, not exact live monsters.
- The server currently credits species, with no camp-specific check. Opus should distinguish the rescue crab from the beach, handle a new hero arriving during respawn, and preserve party credit. Do not remove old progress. The optional pendant needs an item definition and an idempotent grant before enabling it.
- On 954ec30 the world can show question-mark tiles during entry. Verify visible-sheet readiness and recovery on spawn and resume. The inventory and gear UI use real equipped weapons. The world skin still suppresses starter layers. Verify the hand anchors before enabling these in clientljs. Do not grant a second weapon.
- UI files use existing events and actions. The quest map preview is an internal DOM event named vt:questmap whose detail is a SagaQuest. Equipping sends the existing saga equip action with slot and item. Only an authoritative update changes the displayed gear. Acceptance and turn-in send the existing saga quest action with the quest id.

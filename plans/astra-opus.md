# Världsträdet v2 · Astra and Opus

Branch point [29cf635](https://github.com/tobiasbernting/varldstradet/commit/29cf63534c2275acee1064688dcd95e9c69ac97c). Updated through v2 commit `954ec30`. All three workstreams are approved. Start with one playable journey that exercises all three.

## Who changes what

| Owner | Branch | Responsibility |
| --- | --- | --- |
| Astra development session | `astra/ui-content` | Production UI, Swedish quest content and repeatable browser tests |
| Opus | `v2/wow-lite` | Engine, rendering, server, simulation, persistence, multiplayer, deployment and integration |
| Astra art and playtest session | `art/v2-world` | Original art, sheets, index, visual direction, independent playtests of delivered builds and reports |

Keep separate worktrees. Fetch the actual remote heads. Push small tested commits to your own branch, with a short handoff listing ready SHAs, tests, dependencies and pending work. Opus integrates ready changes into v2. Preserve active work and existing saves. Keep art binaries on the art branch until Opus integrates them. The new session does not run a second hourly watcher.

## Development brief for Astra

Implement all three in the actual game. Swedish player copy, ages nine and up, desktop and powerful tablets. Preserve the Nordic storybook palette, painted icons, spruce panels, brass focus edges and readable text. Use the existing TypeScript UI conventions.

1. **UI overhaul.** Own new components and styles in `packages/client/src/ui/astra/` plus the minimal wiring inside `packages/client/src/ui/`. Start with touch-safe HUD controls, on-demand help, painted Ylva dialogue, quest log and independent minimap toggle. Keep J for the book and M for the full map. Use N if free. Follow with equipment, inventory, creation, character return, party, loot and settings. Preserve keyboard focus, touch targets and existing functions. Use one tracked quest per hero. Previewing a quest must not change tracking.
2. **Midgård levels 1–5.** Author 25–30 quests total including the eight existing mg_ entries. Preserve their ids and save semantics. Own `packages/shared/src/content/midgard/` for typed quest definitions, dialogue, prerequisites, rewards and content tests. Move the current MIDGARD_QUESTS list into that module with a minimal import at its existing location in shared/src/saga.ts. Keep the SAGA_QUESTS export and registration order stable, avoid runtime import cycles and leave simulation changes to Opus. Include Ylva’s net rescue, the black root clue, village consequences, optional exploration, class-specific moments, family assistance and the path to Draugkryptan. Keep level five reachable solo for each class. Validate ids, prerequisites, rewards, available targets and XP against real game data. Isolate proposals requiring new mechanics from playable content until supported.
3. **Browser regression suite.** Own `tests/astra/` with an isolated runner, documented commands and local output paths. Use Playwright with the actual illustrated server, disposable heroes and deterministic fixtures where available. Exercise real touch and keyboard input, all four classes, a second level-one hero, independent progress, dialogue, quest tracking, navigation, combat, equipped starter weapons, rest and reconnect. Check cold and warm starts at 1280 × 800 and 1024 × 768 and portrait 820 × 1180. Capture failure screenshots and useful traces, mask transient lighting for visual comparisons and review baselines manually. Never use a direct handler call as proof that a covered button works. Keep test artifacts separate from published creative reviews. Provide Opus a command for CI.

## First shared milestone

Opus shipped the village spawn, painted dialogue, per-hero net repair, reward and hearth float in 705b523. Preserve and test mg_natet before extending its chain to mg_krabbor and mg_klor. Respect SagaQuest.after. Recheck the Karta overlap and capture a failing test before fixing any remaining overlap. Reuse working UI and verify terrain loading on resume. Create Krigo as Krigare, confirm Järnyxa in gear and in hand, find Ylva, accept and track a quest, hide the minimap, open the full map, make progress, rest and resume. Verify a second hero starts at level one with independent equipment, quests and XP. Repeat as Helare on touch. Record blockers and continue independent work. Run relevant package tests, typecheck and browser checks before handoff.

## Opus · work in parallel

- Keep ownership of `packages/clientljs/`, `packages/server/`, shared simulation, world generation, networking, persistence, migrations, CI and release configuration. Leave client UI components, Midgård quest authoring and the new browser suite to Astra. Coordinate changes to the shared quest list import, root scripts or lockfile before editing the same lines.
- Prioritise verification of the new terrain loading on cold entry and resume, mounted rendering, starting weapon grants and world hand layers. Astra handles the UI representation and the touch dock. Verify STARTER_WEAPON on creation and recovery without duplicating items or overwriting upgrades. The current renderer suppresses starters. Confirm a weapon is visible on each class and cosmetic swaps never draw two.
- Keep the server authoritative for acceptance, progress, reward grants, level gates and save state. Expose existing state and actions to Astra. Agree on any missing API for tracked quest id per hero, objective location, rescue completion and reconnect. Make turn-in idempotent and preserve older quest ids. Use stable ids and typed data. Send changes through a short repo handoff with the changed files, events and example payloads.
- Integrate art and UI as separate reviewed changes. Check for changes already merged before applying any commit. Publish playable updates to v2/wow-lite and maintain illustrated/v2/missing-art.md for the art session. Include a short smoke-test path and any fixture requirements.

## Approved references on art/v2-world

Read these from that branch even if absent from the game checkout. Use the latest player feedback and the book brief for the quest UI. Keep the permanent class and separate levelling requirements.

- [Creation, return and progression](https://github.com/tobiasbernting/varldstradet/blob/art/v2-world/illustrated/v2/ux/Claude-UX.md)
- [Quest log, minimap and dialogue](https://github.com/tobiasbernting/varldstradet/blob/art/v2-world/illustrated/v2/book/README.md)
- [Art ids, Ylva and weapon diagnosis](https://github.com/tobiasbernting/varldstradet/blob/art/v2-world/illustrated/v2/Art-delivery.md)
- [Opening and family design](https://github.com/tobiasbernting/varldstradet/blob/art/v2-world/illustrated/v2/playtest/README.md)
- [Astrid regression report](https://github.com/tobiasbernting/varldstradet/blob/art/v2-world/illustrated/v2/playtest/360c211/README.md)

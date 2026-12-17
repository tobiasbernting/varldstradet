# Plan 6 · Next steps handoff (17 Dec 2026)

For whoever picks up the dungeon layout work next. First read [plan 6](06-dungeon-layouts.md), the [kit handoff](06-kits-handoff.md), CONTRIBUTING.md and DESIGN.md §2.

## Where we are

| Plan step | State |
|---|---|
| PR 1 groundwork, PR 2 streams and options, PR 7 client atmosphere | On main |
| PR 3 · generator with base kits | On main ([#97](https://github.com/tobiasbernting/varldstradet/pull/97)). Playtested by Tobias |
| PRs 8–15 Phase A · art and atmosphere for eight chapters | On main ([#100](https://github.com/tobiasbernting/varldstradet/pull/100)–[#107](https://github.com/tobiasbernting/varldstradet/pull/107)) |
| **PR 4 · terrain engine** | **Work in progress** on branch `claude/dungeon-pr4-terrain` |
| **PR 6 · story engine and survivor** | **Work in progress** on branch `claude/dungeon-pr6-story` |
| PR 5 · Surts smedja kit | Not started. Waits for PRs 4 and 6 |
| 6.7 decision point | After PR 5 |
| PRs 8–15 Phase B · wire each chapter's kit | Waits for 6.7 |

Both work-in-progress branches have been rebased onto main `7ed798a`. Each holds two commits: the core engine, then a WIP commit. Both pass `pnpm -r run typecheck`. **Their tests have not been run since the WIP commit, and neither branch has a PR yet.**

## Order of work

```
PR 4 terrain ─┐
              ├─> PR 5 Surts smedja ─> 6.7 review ─> Phase B, 8 chapters (parallel)
PR 6 story ───┘
```

PRs 4 and 6 can be finished in parallel. Merge PR 4 first, then rebase PR 6 onto it: both touch `runmap.ts`, `stoplayout.ts`, `sagamap.ts`, `saga.ts` and `data.ts`.

## PR 4 · Terrain engine (`claude/dungeon-pr4-terrain`)

**What is done**

- `terrainengine.ts`:
  - `applyTerrain` places bands, pools, blockers and patches, and bridges the hazards.
  - `checkTerrain` checks the result.
  - Comes with fixtures and tests.
- `terrainspecs.ts` holds the specs for all chapters.
- `chasm` is in the `Terrain` union and in `WALL_TERRAIN`, next to main's `void`.
- In progress: `stopterrain.ts`.
  - It builds a `TerrainGrid` from the stop's geometry and pack spots (`terrainGrid`).
  - It calls the engine with up to `TERRAIN_TRIES = 6` tries of the terrain stream (`drawTerrain`).
  - It records attempt stats in `terrainLog`.
  - It is called from `runmap.ts`.

**What remains**

1. Finish the wiring:
   - When every terrain try fails, move on to the next layout attempt. Keep the counters deterministic, with no fallback.
   - Write the tiles into the stop.
   - Place blockers as solid objects.
   - Send bridges as data the client can draw, without breaking the per-tile `{t:'terrain'}` protocol.
2. Draw it on the client with the real art in `packages/art/src/dungeonterrain.ts` (on `getArt().terrain.dungeon`):
   - `chasm(mask,x,y)`
   - `bridge(look, axis, over, side, end, x, y, frame)`, with side `single|left|mid|right` and end `none|start|end`
   - `crust`, `vent`

   Bridge cells over a hazard count in that hazard's edge group, or a shore edge is drawn beside the bridge. Remove the placeholder chasm in `art/src/terrain2.ts`.
3. Blocker keys must use the names in the inventory table in [the kit handoff](06-kits-handoff.md). For example, Frost uses `saga_icecrystal` and Hel uses `saga_gravestone`; the rest are `blocker_*`. Surt uses `vent_surt`. Add a test that every blocker key in `terrainspecs.ts` exists in the art registry.
4. Base kits stay on `terrain: ['plain']`, so the game does not change visibly. Force Surt's three specs (`GLODANDE_ASSJAN`, `KALLNADE_SMEDJAN`, `RASADE_GJUTERIET`) through the test hook `RunOptions.kit` and validate them:
   - rules 1, 3, 4, 5 and 8 (hazards always bridged, bridges at least 3 wide)
   - at least 200 seeds across all stops
   - bots finish with no hero stuck
   - report the attempt stats
5. Tune from the earlier review:
   - Bands should read as rivers that cross rooms and corridors, with bridges where corridors cross.
   - Keep bands 2 or more tiles from room walls.
   - No short stubs.
   - Render top-down debug images and in-game screenshots at 1280 × 800 of a forced Surt stop for each option.
6. Leave `packcounts.test.ts` as it is.

## PR 6 · Story engine and survivor (`claude/dungeon-pr6-story`)

**What is done**

- `storyengine.ts` provides `placeStory`, `checkStory` and `placeSurvivorProp`.
- `storyspecs.ts`, and `survivor.ts` for the lifecycle and payout.
- Tests for both.
- `STORY_NAMES`, `STORY_PROP_NAMES` and `SURVIVOR_TEXT` in `sv.ts`.
- In progress:
  - Story placement is wired into `stoplayout.ts`.
  - The survivor stop is picked in `runmap.ts`.
  - Survivor state and its tick are in `runsim.ts`.
  - Bot support is in `runbot.ts`.
  - Prop light is in `lighting.ts`.

**What remains**

1. Camps:
   - Packs stand in a tight ring around the fire, at a radius of about 3–4 tiles.
   - Move the fire off the clear path rather than pushing packs aside.
2. Dense rooms (3 doorways, 3 packs, a cross shape): when the story returns `ok:false`, regenerate from the next story-stream attempt, then from the next layout attempt. Report the failure rates.
3. Pack spacing must not get tighter than PR 3's 3.5 tiles. These must pass: `run.hard`, `run.skill`, `run.solo`, `run.bots` and `packcounts`.
4. Props:
   - Barricades and wrecks do not block movement.
   - Fire gives light.
   - Base kits use the generic `prop_*`.
   - Surt uses `prop_*_surt`.
   - The chapter props from Phase A wait for Phase B.
5. Survivor. It follows the Frost rescue's pattern (`spawnRescueIce`, `endFrostRescue` and `tickFrostRescue` in `runsim.ts`). It must:
   - be free to ignore
   - pay `survivorSilver` once
   - cost nothing on failure
   - be safe if the target disappears or the party wipes
   - never appear in Frost story option 2

   Test the lifecycle: ignore, succeed once, fail, target gone, wipe.
6. Bot replays on Draugkryptan seeds 7–12 with the same six setups as PR 3. Compare wins, time to boss and stalls.
7. Screenshots at 1280 × 800 of a camp, a guard, an aftermath and a survivor being freed.
8. Update DESIGN.md §2 on story placement and the survivor. Ask Tobias to review the Swedish texts in `SURVIVOR_TEXT`.

## PR 5 · Surts smedja kit (after PRs 4 and 6)

- In `kits.ts`, replace Surt's base kit with its own:
  - shapes from 6.5
  - the three terrain options
  - the landmarks `landmark_surt_forge` and `landmark_surt_giant`
  - the `prop_*_surt` props
- Register the landmark and fire light in `packages/clientljs/src/lighting.ts`.
- Validate all 27 roll combinations over at least 200 seeds. Run bot runs and check pack counts.
- In the game: check the darkest atmosphere and the most hazardous terrain at 1024 × 768, with screenshots.
- Update DESIGN.md §2.4.

## 6.7 decision point (Tobias decides)

After PR 5, Tobias plays Surt twice in a row and checks:
- does he notice the difference without being told?
- does time to boss stay in band?
- do wins stay in band?

If layout and terrain show but story or atmosphere don't, rework PRs 6 and 7 before Phase B.

## Phase B · eight chapters (after 6.7)

Each chapter follows the Phase B steps in [the kit handoff](06-kits-handoff.md): kit, terrain specs, story looks, lights, validator, in-game check and DESIGN.md. The chapters can run in parallel. Expect small conflicts in `kits.ts` and `terrainspecs.ts`.

## Known issues to raise with Tobias

- Fog and aurora cost about 30% more frame time in software GL. Check on a real tablet.
- Weather sound plays inside the dungeon for Frost's "Snöyra" and Orm's "Storm".
- The PR 3 in-game check in the plan (before and after screenshots in three chapters, solo and pair runs on Draugkryptan) is still unticked. Tobias's playtest covered part of it.

## Rules that apply to every PR

- No feature flags, and no fallback to the old layouts.
- Every PR leaves the game playable.
- Run `pnpm -r run typecheck`, `pnpm -r run test` and `pnpm --filter @varldstradet/clientljs run build`.
- Long synchronous tests: split them per dungeon with `it.each`, add `beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)))`, and keep each test under 15 s. Otherwise CI fails with "Timeout calling onTaskUpdate".
- To run locally: `ACCESS=open`, plus `DEV_TELEPORT=1` for `dev unlock` and `dev warp`. After a client rebuild, clear the service worker cache (a hard reload), or the old client keeps running.

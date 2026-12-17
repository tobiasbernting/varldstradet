# Handoff · Chapter kits in parallel (plan 6, PRs 8–15)

For agents working on the chapter kits alongside the dungeon layout work. Read [plan 6](06-dungeon-layouts.md) first, especially 6.2 (the model and what each roll may touch), 6.3 (the rules every stop keeps), 6.5 (the kit table) and 6.6 (acceptance), and [CONTRIBUTING.md](../CONTRIBUTING.md).

## Where things stand (17 Dec 2026)

| Step | State |
|---|---|
| Plan 6 | On main |
| PR 1 · `stoplayout.ts`, validator `stopcheck.ts`, snapshot | On main |
| PR 2 · streams, look fields (`RunLook`), last-run options | On main. Every run already rolls terrain, atmosphere and story options 0–2 |
| PR 7 · atmosphere on the client | On main and live: each run shows one of three atmosphere looks per chapter |
| Art: base landmarks, Surt landmarks, story props | On main (`packages/art/src/dungeonkit.ts`) |
| Art: chasm, bridges, blockers, Surt props | On main (`packages/art/src/dungeonterrain.ts`) |
| PR 3 · new generator with base kits (`kits.ts`, room plans, shaped rooms, landmarks) | **In progress.** Not on main yet |
| PR 4 · terrain engine (`terrainengine.ts`, `terrainspecs.ts`) | Built on a branch, waits for PR 3 |
| PR 5 · Surts smedja kit | Not started. Owned by the layout orchestrator, as the decision point |
| PR 6 · story engine and survivor | In progress on a branch |
| **PRs 8–15 · the other eight chapter kits** | **This handoff** |

## The split: what you can do now, and what waits

A chapter kit has two halves. Only the first can start today.

**Phase A: content (start now, branch from main).** Art, chapter data the generator doesn't read yet, and atmosphere tuning. None of it touches the generator files that PRs 3, 4 and 6 are changing, so it cannot conflict with them or change the game's maps.

**Phase B: wiring (after PRs 3, 4 and 6 are on main).** The chapter's `ChapterKit` in `kits.ts`, its three terrain specs in `terrainspecs.ts`, its story looks, and the in-game checks. This handoff will be updated with exact steps when those PRs land. Until then, **do not edit**:

`packages/shared/src/runmap.ts`, `stoplayout.ts`, `stopcheck.ts`, `sagamap.ts`, `run.ts`, `runsim.ts`, `kits.ts`, `roomshape.ts`, `terrainengine.ts`, `terrainspecs.ts`, `storyengine.ts`, `types.ts` (the `Terrain` union), `frostrescue.ts`, and the `stopcheck*`, `stoplayout*`, `packcounts`, `run*` tests.

## Who does what

One PR per chapter, Phase A. Two small chapters may share a PR.

| PR | Chapter | `DungeonId` |
|---|---|---|
| 8 | 1 · Draugkryptan | `draug` |
| 9 | 2 · Frostjättens borg | `frost` |
| 10 | 5 · Helheim | `hel` |
| 11 | 6 · Svartalfheims gruvor | `dvarg` |
| 12 | 7 · Havsormens tempel | `orm` |
| 13 | 8 · Alvernas lund | `alv` |
| 14 | 9 · Fenrisklyftan | `fenrir` |
| 15 | 10 · Bifrost | `loke` |

Surts smedja (`surt`) is not in this handoff.

Branch name: `codex/kit-<id>-content` from the latest `main`. PR title: `Dungeon kit <id>: content (art, atmosphere)`. Open the PR against `main`.

## Phase A: what each chapter PR contains

Take the chapter's row in plan 6.5 as the brief. All names there are proposals; keep them unless the Swedish reads badly.

### 1. Two landmarks

- **Size:** 4 × 4 tiles (64 × 64 px), blocking, animated in 2 frames, with a clear light source.
- **Keys:** `landmark_<id>_<slug>`, for example `landmark_draug_throne` and `landmark_draug_guardian`.
- **Reference:** see `landmark_surt_forge` and `landmark_surt_giant` in `packages/art/src/dungeonkit.ts` for the size, origin (`ox, oy = 0, 0`, drawn from the top-left tile), outline and glow conventions.

### 2. The chapter's story props

The generic ones are `prop_fire`, `prop_barricade` (2 × 1), `prop_wreck` (3 variants) and `prop_survivor`. Draw the chapter's own: `prop_fire_<id>`, `prop_barricade_<id>`, `prop_wreck_<id>` (3 variants) and `prop_survivor_<id>`. Reference: `prop_*_surt` in `packages/art/src/dungeonterrain.ts`.
- Fire gives light.
- Barricades do not block movement, so they must look passable or low.

### 3. Blockers the chapter's terrain options need

Objects only. The terrain specs that place them land in PR 4. Naming convention: **`blocker_<thing>`**. Already drawn: `blocker_coral`, `blocker_mirror`, `blocker_beam`, `blocker_spire`, `blocker_web` (2 × 2) and `vent_surt`. Existing saga objects (`saga_icecrystal`, `saga_gravestone`, `saga_bones`, `saga_coral`, `saga_mirror`) may be reused if they read well as room blockers.

Still missing:

| Chapter | Blockers to draw (1 × 1 unless noted) |
|---|---|
| `draug` | `blocker_pillar` (crypt pillar), `blocker_rockfall` (2 × 2, shared with fenrir and dvarg: whoever gets there first draws it, the others reuse) |
| `frost` | `blocker_icecrystal` (or reuse `saga_icecrystal`) |
| `hel` | `blocker_gravestone` (or reuse `saga_gravestone`), `blocker_bonepile` |
| `dvarg` | uses `blocker_beam` and `blocker_rockfall` |
| `orm` | uses `blocker_coral` |
| `alv` | `blocker_tree` (elf tree trunk), uses `blocker_web` |
| `fenrir` | uses `blocker_rockfall` and `blocker_spire` |
| `loke` | uses `blocker_mirror` |

### 4. Atmosphere tuning

In `packages/client/src/atmosphere.ts`, edit **only your chapter's entry** in `ATMOSPHERES`.
- **Option 0 stays exactly neutral:** scales 1, no fog, no tint, no particles. A test enforces this.
- **Options 1 and 2:** tune them to the names in plan 6.5 (Swedish names are in `ATMOSPHERE_NAMES` in `packages/shared/src/sv.ts`).
- **Limits:** keep `ambientScale` and `lampReachScale` at least 0.5.

To check a look in the game, add a local-only override in `updateWeather` in `packages/clientljs/src/view.ts` that forces the option, for example from `localStorage`, and **do not commit it**. Check the darkest option during a fight.

### 5. Wiring the art

Put the chapter's art in a new file, `packages/art/src/kits/<id>.ts`, exporting `drawKit<Id>(set)`. Register it in `packages/art/src/world.ts` with one import line and one call line, next to `drawDungeonKit(set)`. Expect a trivial one-line conflict there with other chapter PRs: rebase on main and keep both lines.

Export only what you need from `saga.ts`, `dungeonkit.ts` or `dungeonterrain.ts` (palettes, helpers); do not change existing art. Nothing in the game references the new keys until Phase B, so Phase A causes no visible change except the atmosphere tuning.

## Art rules (all chapters)

- **Native style:** top-left light, the dark `OUTLINE` and the palettes in `saga.ts`. Compare against `saga_dwarfstatue`, `saga_brazier` and the base landmarks.
- **Never colour alone:** every landmark, blocker and prop must differ from that chapter's floor in brightness *and* outline, not only hue.
- **Readable on a tablet:** check at 1× on the chapter's own floor tile, not only zoomed in.
- **A contact sheet:** render every new key at 1× and 3× on the chapter's floor with Playwright and Chromium, and attach it to the PR. The PRs for `dungeonkit.ts` and `dungeonterrain.ts` show how: bundle `drawObjects()` with esbuild and draw it to a canvas.

## Checks before opening the PR

These are the same commands CI runs:

```bash
pnpm install --frozen-lockfile
```

```bash
pnpm -r run typecheck
```

```bash
pnpm -r run test
```

```bash
pnpm --filter @varldstradet/clientljs run build
```

- **The full test run takes about 5–8 minutes.** Tests in `packages/shared` cover many seeds.
- **Long tests:** if you add a long synchronous test, split it per dungeon with `it.each` and add `beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)))`, with each test under 15 s. Otherwise CI fails with vitest's "Timeout calling onTaskUpdate".
- **No feature flags, and no fallback to the old layouts** (plan 6.4).
- **In the PR description:** what you drew, the key names, the contact sheet, the atmosphere values you changed and why, and anything weak you know about.

## Phase B, preview (do not start yet)

Once PRs 3, 4 and 6 are on main, each chapter PR continues:

1. **`kits.ts`:** replace the chapter's base kit with its own. Set the room shapes from 6.5, the three terrain options, both landmark keys and the chapter's props.
2. **`terrainspecs.ts`:** tune the chapter's three options, which already exist as first sketches. Point the blockers at the `blocker_*` keys, and choose the bridge look and ground.
3. **Story looks:** the chapter's three story options use its own props.
4. **Validator:** it passes for the chapter across all 27 roll combinations and at least 200 seeds. Bots finish runs with no stuck heroes, and pack counts are unchanged.
5. **In the game:** check the darkest atmosphere and the most hazardous terrain at 1024 × 768, with before and after screenshots.
6. **`DESIGN.md` §2.4:** update the chapter's section.

This file will be updated with the exact API when those PRs land.

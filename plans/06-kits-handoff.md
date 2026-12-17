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
| PR 3 · generator with base kits | On main in [#97](https://github.com/tobiasbernting/varldstradet/pull/97) |
| PR 4 · terrain engine | Can now build on PR 3 |
| PR 5 · Surts smedja | Layout orchestrator owns the pilot and the decision in 6.7 |
| PR 6 · story engine and survivor | Can proceed in parallel with PR 4 |
| PRs 8–15 · Phase A | Draugkryptan merged in [#100](https://github.com/tobiasbernting/varldstradet/pull/100). Seven more PRs are open for review. |

## Phase A · Content inventory

All eight chapters have art and atmosphere tuning. Only the atmosphere changes are visible in current runs. The generator still places the base landmarks. Leave the generator, terrain and story engines to their owners until Phase B.

The first column gives the step in plan 6. Each GitHub PR includes a contact sheet. Combine the chapter ID and each suffix as `landmark_<id>_<suffix>`.

| Step | Chapter | ID | GitHub | Landmark suffixes | Blocker keys |
|---|---|---|---|---|---|
| 8 | 1 · Draugkryptan | `draug` | [#100](https://github.com/tobiasbernting/varldstradet/pull/100) | `throne`, `guardian` | `blocker_pillar`, `blocker_rockfall` |
| 9 | 2 · Frostjättens borg | `frost` | [#101](https://github.com/tobiasbernting/varldstradet/pull/101) | `giant`, `heart` | `saga_icecrystal` |
| 10 | 5 · Helheim | `hel` | [#104](https://github.com/tobiasbernting/varldstradet/pull/104) | `stones`, `tree` | `saga_gravestone`, `blocker_bonepile` |
| 11 | 6 · Svartalfheims gruvor | `dvarg` | [#105](https://github.com/tobiasbernting/varldstradet/pull/105) | `king`, `vein` | `blocker_beam`, `blocker_rockfall` |
| 12 | 7 · Havsormens tempel | `orm` | [#107](https://github.com/tobiasbernting/varldstradet/pull/107) | `skull`, `shrine` | `blocker_coral` |
| 13 | 8 · Alvernas lund | `alv` | [#106](https://github.com/tobiasbernting/varldstradet/pull/106) | `mother`, `ring` | `blocker_tree`, `blocker_web` |
| 14 | 9 · Fenrisklyftan | `fenrir` | [#102](https://github.com/tobiasbernting/varldstradet/pull/102) | `wolf`, `anchor` | `blocker_rockfall`, `blocker_spire` |
| 15 | 10 · Bifrost | `loke` | [#103](https://github.com/tobiasbernting/varldstradet/pull/103) | `pillars`, `prism` | `blocker_mirror` |

Each chapter registers `prop_fire_<id>`, `prop_barricade_<id>`, `prop_wreck_<id>` (three variants) and `prop_survivor_<id>` through `packages/art/src/kits/<id>.ts` and `world.ts`. The seven follow-up branches include the same drawing helpers in `kits/common.ts`. Draugkryptan supplies the shared 2 × 2 rockfall.

We tested the seven follow-up branches together on top of Draugkryptan. A local squash merge in plan order reproduced the tested tree without conflicts. Workspace type checks, the production client build and 896 tests passed (720 shared, 128 client, 48 server). Chromium checks covered every new sprite on its chapter floor and each chapter’s darkest atmosphere in combat at 1024 × 768. Checking the new objects in generated rooms remains part of Phase B.

## Phase A · Review criteria

- Landmarks cover 4 × 4 tiles at offset (0, 0), animate in two frames and show a light source. Fire glows. Barricades look low enough to cross.
- In `packages/client/src/atmosphere.ts`, option 0 stays neutral. Options 1 and 2 match the names in plan 6.5. Keep both light scales at least 0.5.
- Keep local weather overrides out of commits.

## Art rules (all chapters)

- **Native style:** top-left light, the dark `OUTLINE` and the palettes in `saga.ts`. Compare against `saga_dwarfstatue`, `saga_brazier` and the base landmarks.
- **Never colour alone:** every landmark, blocker and prop must differ from that chapter's floor in brightness *and* outline, not only hue.
- **Readable on a tablet:** check at 1× on the chapter's own floor tile, not only zoomed in.
- **A contact sheet:** render every new key at 1× and 3× on the chapter's floor with Playwright and Chromium, and attach it to the PR. The PRs for `dungeonkit.ts` and `dungeonterrain.ts` show how: bundle `drawObjects()` with esbuild and draw it to a canvas.

## Checks for kit changes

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

- Allow time for the full suite. The combined run took over 20 minutes locally. Tests in `packages/shared` cover many seeds.
- **Long tests:** if you add a long synchronous test, split it per dungeon with `it.each` and add `beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)))`, with each test under 15 s. Otherwise CI fails with vitest's "Timeout calling onTaskUpdate".
- **No feature flags, and no fallback to the old layouts** (plan 6.4).
- **In the PR description:** what you drew, the key names, the contact sheet, the atmosphere values you changed and why, and anything weak you know about.

## Phase B, preview (do not start yet)

PR 3 is on main. Wait for the chapter’s Phase A content, PR 4 and PR 6 to merge and review Surts smedja against plan 6.7 before wiring that chapter.

1. **`kits.ts`:** replace the chapter's base kit with its own. Set the room shapes from 6.5, the three terrain options, both landmark keys and the chapter's props.
2. **`terrainspecs.ts`:** tune the chapter's three options, which already exist as first sketches. Use the blocker keys in the inventory above, and choose the bridge look and ground.
3. **Story looks:** the chapter's three story options use its own props.
   Register both landmark keys and the chapter fire in `packages/clientljs/src/lighting.ts` so they illuminate nearby tiles. Painted glow alone only affects the sprite.
4. **Validator:** it passes for the chapter across all 27 roll combinations and at least 200 seeds. Bots finish runs with no stuck heroes, and pack counts are unchanged.
5. **In the game:** check the darkest atmosphere and the most hazardous terrain at 1024 × 768, with before and after screenshots.
6. **`DESIGN.md` §2.4:** update the chapter's section.

This file will be updated with the exact API when those PRs land.

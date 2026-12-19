# Cleanup manifest for DevOps

Author: Opus · 2026-12-19 · audited `v2/wow-lite@75f5fc8`, `art/v2-world@138ea92`, all 135 remote branches, PRs and open issues.

**Nothing in this manifest has been done. Every action needs approval** (tobias, with Astra Engine for code and Astra CD for art). Claude does not close issues, delete branches or remove files. Items are ordered by safety: tier 1 is reversible and low risk, tier 3 touches what still runs.

Verification rule for every branch deletion: `git log --oneline <merged-into>..origin/<branch>` must be empty, or every remaining commit must be confirmed as squashed into a merged PR. A branch can be restored from its SHA (recorded below) for 90 days via the GitHub API's events, but record SHAs first anyway.

## Fields (issue #179)

Every row is at ref `v2/wow-lite@75f5fc8` unless it names another. **Owner** is who approves removal (Engine = Astra Engine, Director = Astra Director, Sol = art/UI, DevOps). **v2 dep**: does the playable v2 build or its Docker image read it. **CI dep**: does a workflow, test or README-link check read it. **Recovery check**: what DevOps runs after the change to prove nothing was lost.

## Tier 1 · Archive (no code impact)

| # | Ref / path | Size | Owner | v2 dep | CI dep | Disposition and replacement | Recovery check |
|---|---|---|---|---|---|---|---|
| 1.1 | `illustrated/v2/playtest/<sha>/` (12 folders: 198 images, self-contained `Playtest.html` editions) | 104 MB | Director | No | Only through `README.md` links (`server/src/readme.test.ts` checks images linked from README.md; `.github/scripts` treats `gameplay-review/`, `plans/` and root docs as docs-only changes) | Archive store (release asset, LFS or project files). Keep `History.md` and every `Review.md` as text in `docs/archive/v2/playtests/`, links rewritten to the archive. | Every link in `History.md` resolves; blob hashes in the archive match `git ls-tree` at 75f5fc8 / 138ea92. |
| 1.1a | `art/v2-world@138ea92:illustrated/v2/playtest/5b9ff15/Varldstradet-Concept.pdf`, `Varldstradet-World-Vision.pdf` | 7.8 + 12.1 MB | Director | No | No | **Retain** (current v3 input; cited by DevOps, Sol and Director docs). Move only with the rest of 5b9ff15 and keep stable URLs. | Pinned blob URLs used by `docs/v3/*` still open. |
| 1.2 | `gameplay-review/` (v1 UI reviews; `ui-v3/V3.html` is a v1 mock, not v3) | ~102 files, ~10 MB | Director | No | Docs-only path in `.github/scripts`; README links (see below) | `docs/archive/v1/gameplay-review/`; rename `ui-v3` → `ui-mock-v1-3`. | Links from `plans/05` and `PLAN.md` archive copies resolve. |
| 1.3 | `PLAN.md`, `GAMEPLAY-MAP.md`, `plans/01`–`06*.md` | 8 docs | Director + Engine | No | Docs-only paths in `.github/scripts`; `readme.test.ts` fails if README links a moved image | `docs/archive/v1/` with a "superseded by" header. | Typecheck + `readme.test.ts` pass. |
| 1.4 | `plans/opus-integration.md`, `plans/astra-opus.md`, `plans/astra-integration.md`, `plans/astra-findings.md` | 4 docs | Engine | No | No | `docs/archive/v2/`. Referenced by `docs/v3/infrastructure/*` on `planning/v3-infrastructure` via pinned SHA links, which stay valid. | Pinned links still open (they point at 75f5fc8, not at a path on a moving branch). |
| 1.5 | `illustrated/ART_PLAN.md`, `illustrated/README.md`, `illustrated/art-study.md`, `illustrated/screenshots/` | 3 docs + images | Engine + Sol | No (`README.md` links `illustrated/README.md`) | README link check | `docs/archive/illustrated-2.5d/`; drop the "Claude, start here" line in the archived copy; fix the README link. | `readme.test.ts` passes. |
| 1.6 | `illustrated/originals/` and `illustrated/concepts/`, `capture.py`, `concepts.py`, `onboarding.py`, `keyboard.py`, `atlas.mjs`, `generate.mjs` | 58 MB + scripts | Sol | **Partly**: `atlas.mjs` built `packages/clientljs/public/saga/*.webp`, which `clientljs/src/main.ts`, `illustrated/world.ts`, `crypt.ts`, `skin.ts` still load | No | Archive masters outside git once Sol's inventory confirms which `public/saga` sheets v2 still ships. `generate.mjs` calls the OpenAI image API with `OPENAI_API_KEY`: keep out of any v3 pipeline unless approved. | `pnpm --filter @varldstradet/clientljs build` and a v2 smoke load with no missing `saga/*.webp` requests. |

## Tier 2 · Remove dead code and stale branches (verify first)

### 2.A Code with no importer (import scan at 75f5fc8; entry points `index.html`, `art-preview.html`, `art-study.html` excluded)

| # | Path | Lines | Owner | v2 dep | CI dep | Disposition | Recovery check |
|---|---|---:|---|---|---|---|---|
| 2.1 | `packages/client/src/ui/pickerscene.ts`, `pickersprite.ts`, `pickerlayout.ts` (+ `pickerlayout.test.ts`) | ~1,000 | Engine | No (picker rewritten to Astra's prototype 2026-12-19) | Yes: `pickerlayout.test.ts` runs in client tests | Delete together with the test. | `pnpm -r typecheck`, client tests (135 → 135 minus the removed file's cases). |
| 2.2 | `packages/clientljs/src/prefs.ts` | small | Engine | No | No | Delete. | clientljs typecheck + build. |
| 2.3 | `packages/art/src/icons.ts` | small | Engine | No | No | Delete (or with all of `packages/art`, 3.1). | Typecheck. |
| 2.4 | `packages/shared/src/runtune.ts`, `route-sweep.ts` | ~180 | Engine | No (CLI tools) | Uncertain: `route-sweep` may be used by nightly via `test-sweep.ts`; grep the workflow before removal | Archive with v1. | Nightly sweep runs green once. |

### 2.B Duplicated code

| # | Duplication | Where | Recommendation |
|---|---|---|---|
| 2.5 | Two clients joined by alias | `packages/client` (DOM UI, net, state; aliased `@v1`) and `packages/clientljs` (view, entry). Neither builds alone. | Merge into one client package for v3, or make `client` a UI library with a clear API. Do not carry the `@v1` alias into v3. |
| 2.6 | Three atmosphere modules | `client/src/atmosphere.ts` (data), `clientljs/src/atmosphere.ts` (2D draw), `clientljs/src/illustrated/atmosphere.ts` (painted draw) | One data module + one renderer per art path. In v3 only the data survives. |
| 2.7 | Two look-effect renderers | `client/src/ui/looksfx2d.ts` (canvas 2D for UI) and `clientljs/src/looksfx.ts` (WebGL batch) | Same vocabulary drawn twice; acceptable today, not to be copied into v3. |
| 2.8 | Two sound modules | `client/src/sound.ts` + `sagasfx.ts` (UI/combat synth) and `clientljs/src/sounds.ts` (ambience synth) | Fold into one audio module in v3. |
| 2.9 | Two art paths through the whole view | `?art=pixel` (`packages/art`, 16k lines) and `?art=illustrated` (`clientljs/src/illustrated/`) with fallbacks in view code | v2 bans pixel art; the pixel path survives only as fallback. Drop in v3. |
| 2.10 | Three map generators | `sagamap.ts` (saga dungeons), `runmap.ts` + `terrainengine.ts` + `stoplayout.ts` (v1 runs), `zones.ts` (v2 open world) | None survives 3D level building (reuse-assessment §C). Archive with v1. |
| 2.11 | Two crypt art pipelines | `packages/art-illustrated/crypt/` (9 MB PNG tiles + `atlas.json`, `theme.json`) built by `packages/art-pipeline/crypt.mjs`, and `public/saga/crypt.webp`/`draug.webp` | Keep the one `skin.ts` reads (`art-illustrated/atlas.json`); verify `public/saga/crypt.webp` and `draug.webp` are unused before removal. |
| 2.12 | Two cast readers | `packages/art-illustrated/cast.ts` (pure contract) and `clientljs/src/illustrated/cast.ts` (atlas glue) | Not a duplication: the client imports the contract. Keep as the pattern for a 3D asset contract. |

### 2.C Systems unused by v2's product but still compiled and ticked

v1 runs (`run.ts`, `runsim.ts`, `runmap.ts`, `runbot.ts`, `runor.ts`, `runplay.ts`, `events.ts`, `run.skill.fixture.ts`), farm sim (crops, animals, fishing, riding in `sim.ts`), pets (`pets.ts`, `petsim.ts`), houses and holmar (`house.ts`, `holme.ts`), Tinget, Färdporten (`client/src/ui/fardporten.ts`), run UI (`client/src/ui/run.ts` 1.5k, `runpick.ts`, `runshop.ts`, `lane.ts`). **Do not delete on the v2 branch while v2 is playable**: the town and raven roost sit in the v1 lobby, and `tickRuns` is called from `sim.ts` every tick. For v3 these are simply not ported unless the roadmap asks for them (creative decision for houses and pets).

### 2.D Remote branches

135 remote branches. Protected, keep: `main`, `v2/wow-lite`, `poc/illustrated-2.5d`, `art/v2-world`, `astra/ui-content`, `planning/v3-audit`.

Summary of the other 129 (+ 3 that are this audit's own working branches):

| Group | Count | Action |
|---|---:|---|
| Head merged via a merged PR (mostly squash) | 110 | Safe to delete after the verification rule. |
| Fully merged by ancestry | 6 | Safe to delete. |
| Open PR | 3 (#121 `art/start-page-concepts`, #127 `claude/project-thread-vkr0xn`, #161 `astra/board-cloud`) | Decide the PR first (see 2.E). |
| No PR, WIP by Claude, paused by tobias | 4 (`claude/project-thread-im4lia` training field, `claude/project-thread-p46kk0` Jordskalv, `claude/dungeon-pr4-terrain`, `claude/dungeon-pr6-story`) | Keep until tobias releases them; v1 only. Patches are also in project files. |
| No PR, Astra | 3 (`astra/existing-board`, `astra/project-board`, `art/illustrated-next`) | Astra decides. |
| No PR, other | 2 (`codex/wow-lite-deploy`: v2 image workflow, 1 commit; `claude/inspiring-hypatia-txeupy`: Godot-era, 2026-11-06, 361 commits not in main) | Record SHAs, then delete after tobias confirms. |

Full table (generated from `git merge-base` and the PR list on 2026-12-19) is in the appendix.

### 2.E Open pull requests and issues

| Item | State | Recommendation |
|---|---|---|
| PR #114 `poc/illustrated-2.5d → main` | open, tobias's own | Do not merge (tobias). Close when the 2.5D line is formally retired. |
| PR #121 start-page concepts | open | Superseded by the v2 picker; close after approval. |
| PR #127 readable mob fights step 1 | open | v1 combat readability; the concept (memory `mob-fight-readability`) is design input for 3D group fights. Close the PR, keep the concept. |
| PR #161 project board sync | open | Astra; tooling decision for the new team. |
| Issues #154–#175 | open, mostly `ready-for-test` | v2 work items. Relabel `v2-archived` or close per Astra CD. Claude never closes issues. |

## Tier 3 · Structural (only with the v3 roadmap)

| # | Item | Action |
|---|---|---|
| 3.1 | `packages/art` (16k lines of code-drawn pixel art) | Remove from the v3 line. It is still imported 33 times by the v2 client (`@art/*`), so it stays on v2. |
| 3.2 | `illustrated/cast/sheets/` (83 MB painted sprite sheets, 364 ids) and `packages/clientljs/public/saga/` (11.5 MB) | Keep on v2 while it runs. Not shipped by v3; icons, equipment icons and maps move into the v3 UI asset set. |
| 3.3 | Git history size (434 MB pack) | For v3, either start a fresh repository that imports only the surviving packages with history (`git filter-repo --path …`), or adopt Git LFS for binaries from day one. Rewriting this repo's history needs tobias's explicit approval and breaks every clone and open PR. |
| 3.4 | CI triggers | `server.yml` runs on PRs and `main` only; direct pushes to integration branches are untested (v2's last two push runs: failure, cancelled). Add the v3 integration branch to `push.branches` before work starts. |
| 3.5 | Stale config comments | `Dockerfile` header ("the art is packages/art"), `packages/art/package.json` description, homelab `cloud/` README (Godot). Fix when touched. |
| 3.6 | Dev hooks (`{t:'dev'}`, `DEV_TELEPORT`, `DEV_UNLOCK_ALL`) | Carry the gating pattern into v3; audit that none is reachable in production (today gated by env and `ACCESS`). |

## Appendix · remote branches (excluding protected)

| Branch | Last commit | Status |
|---|---|---|
| `art/illustrated-cast` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `art/illustrated-next` | 2026-12-18 | no PR |
| `art/start-page-concepts` | 2026-12-18 | #121 open→main |
| `astra/board-cloud` | 2026-12-19 | #161 open→main |
| `astra/existing-board` | 2026-12-19 | no PR |
| `astra/project-board` | 2026-12-19 | no PR |
| `claude/adoring-cerf-9d99sv` | 2026-12-17 | #80 closed merged→main, #78 closed merged→main |
| `claude/art-per-area` | 2026-12-18 | #139 closed merged→poc/illustrated-2.5d |
| `claude/art-preview` | 2026-12-18 | #140 closed merged→poc/illustrated-2.5d |
| `claude/astra-next` | 2026-12-18 | #142 closed merged→poc/illustrated-2.5d |
| `claude/cast-creature-hurt` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/cast-icons-gear` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/cast-town-kits` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/ci-time-and-import-path` | 2026-11-07 | #27 closed merged→main |
| `claude/creature-strike` | 2026-12-18 | #141 closed merged→poc/illustrated-2.5d |
| `claude/dev-unlock-all` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/dungeon-atmosphere-client` | 2026-12-17 | #81 closed merged→main |
| `claude/dungeon-crossings` | 2026-12-18 | #145 closed merged→poc/illustrated-2.5d |
| `claude/dungeon-kit-art` | 2026-12-17 | #82 closed merged→main |
| `claude/dungeon-pr2-streams` | 2026-12-17 | #85 closed merged→main |
| `claude/dungeon-pr3-generator` | 2026-12-17 | #97 closed merged→main |
| `claude/dungeon-pr4-terrain` | 2026-12-17 | no PR |
| `claude/dungeon-pr6-story` | 2026-12-17 | no PR |
| `claude/dungeon-pr7-atmosphere` | 2026-12-17 | #91 closed merged→main |
| `claude/dungeon-terrain-art` | 2026-12-17 | #88 closed merged→main |
| `claude/eloquent-rubin-0r5o0h` | 2026-11-07 | #23 closed merged→main |
| `claude/focused-johnson-wi3wwj` | 2026-12-17 | #73 closed merged→main |
| `claude/gear-grip` | 2026-12-18 | #137 closed merged→poc/illustrated-2.5d |
| `claude/hotfix-art-load-order` | 2026-12-17 | #92 closed merged→main |
| `claude/illustrated-next` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/inspiring-hypatia-txeupy` | 2026-11-06 | no PR |
| `claude/kits-handoff` | 2026-12-17 | #94 closed merged→main |
| `claude/koepingen-viking-look` | 2026-11-07 | #32 closed merged→main |
| `claude/local-one-command` | 2026-12-18 | #130 closed merged→poc/illustrated-2.5d |
| `claude/m6a-chapters-2-4` | 2026-11-07 | #17 closed merged→main |
| `claude/m6b-chapters-5-7` | 2026-11-07 | #18 closed merged→main |
| `claude/m6c-chapters-8-9` | 2026-11-07 | #19 closed merged→main |
| `claude/m7a-alive-world-visuals` | 2026-11-07 | #20 closed merged→main |
| `claude/m7b-alive-world-life-sound` | 2026-11-07 | #21 closed merged→main |
| `claude/m7b-startle-flake` | 2026-11-07 | #24 closed merged→main |
| `claude/m8a-cutover-server` | 2026-11-07 | #22 closed merged→main |
| `claude/m8b-settings-accessibility` | 2026-11-07 | #25 closed merged→main |
| `claude/m8c-design-rewrite` | 2026-11-07 | #28 closed merged→main |
| `claude/m9a-map-travel-arches` | 2026-11-07 | #31 closed merged→main |
| `claude/magical-wright-v0bjnw` | 2026-11-13 | #55 closed merged→main |
| `claude/open-world-design` | 2026-11-07 | #33 closed merged→main |
| `claude/painted-particles` | 2026-12-18 | #146 closed merged→poc/illustrated-2.5d |
| `claude/painted-picker` | 2026-12-18 | #143 closed merged→poc/illustrated-2.5d |
| `claude/painted-ui` | 2026-12-18 | #138 closed merged→poc/illustrated-2.5d |
| `claude/parity-books-family` | 2026-11-07 | #37 closed merged→main |
| `claude/parity-smedjan-paint` | 2026-11-07 | #35 closed merged→main |
| `claude/pet-gear-hugin` | 2026-12-18 | #144 closed merged→poc/illustrated-2.5d |
| `claude/phone-loading` | 2026-12-18 | #147 closed merged→poc/illustrated-2.5d |
| `claude/project-thread-2wx0zp` | 2026-12-18 | #125 closed merged→main, #123 closed merged→main, #119 closed merged→main, #116 closed merged→main, #110 closed merged→main |
| `claude/project-thread-dfh82b` | 2026-12-18 | ancestor of `v2` (fully merged) |
| `claude/project-thread-im4lia` | 2026-12-17 | no PR |
| `claude/project-thread-lvqq2t` | 2026-12-17 | #112 closed merged→main |
| `claude/project-thread-m77zus` | 2026-12-18 | #120 closed merged→main, #118 closed merged→main, #117 closed merged→main, #115 closed merged→main, #111 closed merged→main, #109 closed merged→main, #98 closed merged→main, #96 closed merged→main, #93 closed→main |
| `claude/project-thread-p46kk0` | 2026-12-17 | no PR |
| `claude/project-thread-vkr0xn` | 2026-12-18 | #127 open→main |
| `claude/project-thread-y80f81` | 2026-12-18 | #122 closed merged→main |
| `claude/project-thread-z6g9d4` | 2026-12-18 | #124 closed merged→main |
| `claude/runs-r2-latt-sagoandan` | 2026-11-07 | #39 closed merged→main |
| `claude/runs-r3-route` | 2026-11-07 | #41 closed merged→main |
| `claude/runs-v2-design` | 2026-11-07 | #30 closed merged→main |
| `claude/solo-runs-easier` | 2026-11-07 | #34 closed merged→main |
| `claude/sprint` | 2026-11-07 | #29 closed merged→main |
| `claude/startle-split` | 2026-11-07 | #40 closed merged→main |
| `claude/startle-threshold` | 2026-11-07 | #36 closed merged→main |
| `claude/startle-wait` | 2026-11-07 | #26 closed merged→main |
| `claude/sweet-heisenberg-wz4z1l` | 2026-11-10 | #54 closed merged→main, #53 closed merged→main, #52 closed merged→main, #51 closed merged→main, #50 closed merged→main, #49 closed merged→main, #48 closed merged→main, #47 closed merged→main, #46 closed merged→main, #45 closed merged→main, #44 closed merged→main, #43 closed merged→main, #42 closed merged→main |
| `claude/tidy-up-m5c-voice` | 2026-11-06 | #16 closed merged→main |
| `claude/trim-sweeps` | 2026-12-18 | #126 closed merged→main |
| `claude/ui-5-0-inventory` | 2026-12-17 | #74 closed merged→main |
| `claude/ui-5-1-actionbar` | 2026-12-17 | #77 closed merged→main |
| `claude/ui-5-1-topbar` | 2026-12-17 | #75 closed merged→main |
| `claude/ui-5-2-rune-sprites` | 2026-12-17 | #84 closed merged→main |
| `claude/ui-5-3-card-frames` | 2026-12-17 | #89 closed merged→main |
| `claude/ui-5-3-loot` | 2026-12-17 | #90 closed merged→main |
| `claude/ui-5-3-runes-shop` | 2026-12-17 | #76 closed merged→main |
| `claude/ui-5-3-vote` | 2026-12-17 | #86 closed merged→main |
| `claude/ui-5-4-fardporten` | 2026-12-17 | #87 closed merged→main |
| `claude/ui-5-4-garden` | 2026-12-17 | #83 closed merged→main |
| `claude/ui-5-5-wardrobe` | 2026-12-17 | #79 closed merged→main |
| `claude/undrawn-kinds-art` | 2026-11-07 | #38 closed merged→main |
| `claude/zen-noether-cu7uj4` | 2026-11-06 | #15 closed merged→main |
| `codex/arch` | 2026-12-16 | #60 closed merged→main |
| `codex/book` | 2026-12-17 | #69 closed merged→main |
| `codex/browser-gameplay-plans` | 2026-12-16 | #56 closed merged→main |
| `codex/collection` | 2026-12-16 | #66 closed merged→main |
| `codex/discoveries` | 2026-12-17 | #71 closed merged→main |
| `codex/evidence` | 2026-12-16 | #65 closed merged→main |
| `codex/faster-ci` | 2026-12-17 | #95 closed merged→main |
| `codex/frost` | 2026-12-16 | #62 closed merged→main |
| `codex/hunt` | 2026-12-17 | #68 closed merged→main |
| `codex/kit-alv-content` | 2026-12-17 | #106 closed merged→main |
| `codex/kit-draug-content` | 2026-12-17 | #100 closed merged→main |
| `codex/kit-dvarg-content` | 2026-12-17 | #105 closed merged→main |
| `codex/kit-fenrir-content` | 2026-12-17 | #102 closed merged→main |
| `codex/kit-frost-content` | 2026-12-17 | #101 closed merged→main |
| `codex/kit-hel-content` | 2026-12-17 | #104 closed merged→main |
| `codex/kit-loke-content` | 2026-12-17 | #103 closed merged→main |
| `codex/kit-orm-content` | 2026-12-17 | #107 closed merged→main |
| `codex/lessons` | 2026-12-16 | #63 closed merged→main |
| `codex/menu-design-alignment` | 2026-12-17 | ancestor of `main` (fully merged) |
| `codex/plan-6-kit-progress` | 2026-12-17 | #108 closed merged→main |
| `codex/portal-and-lobby-gear` | 2026-12-17 | #99 closed merged→main |
| `codex/recovery` | 2026-12-16 | #67 closed merged→main |
| `codex/replay` | 2026-12-17 | #70 closed merged→main |
| `codex/routes` | 2026-12-16 | #61 closed merged→main |
| `codex/shop` | 2026-12-16 | #59 closed merged→main |
| `codex/tablet` | 2026-12-16 | #64 closed merged→main |
| `codex/touch` | 2026-12-16 | #58 closed merged→main |
| `codex/votes` | 2026-12-16 | #57 closed merged→main |
| `codex/wow-lite-deploy` | 2026-12-19 | no PR |
| `docs/latest-gameplay-plans` | 2026-12-17 | #72 closed merged→main |
| `godot-character-creator` | 2026-11-06 | #12 closed merged→main |
| `godot-voice` | 2026-11-06 | #14 closed merged→main |
| `m1-remove-minigames` | 2026-11-01 | #1 closed merged→main |
| `m2-native-login-godot` | 2026-11-01 | #2 closed merged→main |
| `m3a-draugkryptan-on-screen` | 2026-11-01 | #3 closed merged→main |
| `m3b-krigare-combat` | 2026-11-01 | #4 closed merged→main |
| `m3c-macbook-fixups` | 2026-11-01 | #5 closed merged→main |
| `m3d-performance` | 2026-11-01 | #6 closed merged→main |
| `m4a-farm-map` | 2026-11-01 | #7 closed merged→main |
| `m4b-farming` | 2026-11-01 | #8 closed merged→main |
| `m4c-home-and-village` | 2026-11-01 | #9 closed merged→main |
| `m5a-retire-browser` | 2026-11-02 | #10 closed merged→main |
| `m5b-runs-server` | 2026-11-06 | #11 closed merged→main |
| `m5c-runs-client` | 2026-11-06 | #13 closed merged→main |

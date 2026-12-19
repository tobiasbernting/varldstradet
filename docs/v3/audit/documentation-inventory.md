# Documentation inventory

Author: Opus · 2026-12-19 · audited `v2/wow-lite@75f5fc8` and `art/v2-world@138ea92` (plus `astra/ui-content@f460583`).

Classes: **Current** (current and authoritative), **Reference** (useful reference), **Superseded**, **Conflicting**, **Obsolete**, **Archive** (safe to archive after approval). A document can carry two classes; the first is primary. "Authoritative for v3" is judged against the v3 direction set on 2026-12-19 (true 3D, third person, new roadmap pending). **Nothing here has been moved or deleted.**

## 1. Repository documents (v2/wow-lite unless noted)

| Document | Last change | Class | Reason / v3 note |
|---|---|---|---|
| `README.md` | 2026-12-19 | **Conflicting** | Top banner describes v2 (zones, DB 5436); the body still describes v1 ("youngest is 7", pixel art, runs, Gården lobby) and says so. Two products in one README. Rewrite for v3 when the roadmap is approved; keep the run/develop/production sections as reference. |
| `DESIGN.md` (1,194 lines) | 2026-12-18 | Reference, Superseded | "The design of the game as built", v1 roguelike. Valuable record of tuned rules (combat, threat, pips, telegraph timing, loot), numbers point at code. Mentions v2 3 times. Not the v3 design. |
| `CONTRIBUTING.md` | 2026-12-17 | Reference | Content-adding guide for v1 (pets, sets, runor, events, windows). Its rules (Swedish copy in `sv.ts`, decisions on the server, seeded randomness) are still good practice. |
| `PLAN.md` | 2026-12-17 | Superseded | v1 browser gameplay plan (plans 1–6). Work merged; open items are v1 playtests. |
| `GAMEPLAY-MAP.md` | 2026-12-18 | Superseded, Archive | v1 gameplay review at `e85d105`. Itself says it replaced the Godot analysis. |
| `plans/01`–`04-*.md` | 2026-12-17 | Superseded, Archive | v1 run/roguelike plans. |
| `plans/05-ui-redesign.md` | 2026-12-17 | Superseded, Reference | v1 combat UI plan; principle "keep depth, show less" is still relevant for a 3D HUD. |
| `plans/06-dungeon-layouts.md`, `plans/06-kits-handoff.md` | 2026-12-18 | Reference, Superseded | Procedural 2D dungeon rules for v1 runs. Lessons on pacing, door guards and pack spacing transfer to hand-built 3D dungeons. |
| `plans/opus-integration.md` | 2026-12-19 | Superseded | Integration log and hourly automation for v2. Automation stopped 2026-12-19 15:00 and the role moved to Astra Engine. Keep as the record of integrated SHAs. |
| `plans/astra-opus.md`, `plans/astra-integration.md`, `plans/astra-findings.md` | 2026-12-19 | Superseded, Reference | v2 team split and Astra Development findings. Ownership model replaced by the v3 reorganisation. Present on v2/wow-lite (merged from astra/ui-content); `art/v2-world` does not contain them. |
| `gameplay-review/implementation.md`, `ui-inventory.md`, `ui-plan-vs-v3.html`, `ui-v3/V3.html`, `start-page/implemented/README.md` | 2026-12-17/18 | Obsolete, Archive | v1 UI reviews. "V3" there means a v1 UI mock, **not** the v3 game: rename on archive to avoid confusion. |
| `illustrated/ART_PLAN.md` ("Claude, start here") | 2026-12-18 | Superseded, Conflicting | Illustrated 2.5D cast plan. Still instructs agents to start there. |
| `illustrated/TECH.md` | 2026-12-18 | Reference | Decisions for the 2D cast index contract. Useful as the precedent for an asset contract between art and engine. |
| `illustrated/README.md`, `illustrated/art-study.md` | 2026-12-18 | Superseded, Archive | 2.5D local setup and the "archived Canvas art study". |
| `illustrated/cast/README.md`, `cast/HANDOFF.md`, `cast/review.html` | 2026-12-18 | Reference | Index format and rebuild steps (`build.mjs --update`, ImageMagick 6) for the painted sheets that still ship. Remains needed while v2 runs. |
| `illustrated/v2/Art-delivery.md` | 2026-12-19 | Reference | Astra's list of painted assets for v2 bindings. Differs between branches (art/v2-world has a newer version). |
| `illustrated/v2/missing-art.md` | 2026-12-19 | Superseded, Conflicting | Engine-maintained list of 2D art gaps. Present on v2/wow-lite, **deleted** on art/v2-world. In 3D the gap list is a different list. |
| `illustrated/v2/ux/Claude-UX.md`, `ux/README.md`, `ux/*.html` | 2026-12-19 | **Current** (product rules), Conflicting (presentation) | Hero/class/save rules (permanent class, separate heroes, shared settings) remain the authoritative product contract. Its 2D screen flows conflict with the third-person camera direction. |
| `illustrated/v2/book/README.md`, `Aventyrsbok.html`, `book.html` | 2026-12-19 | Reference | Quest-book interaction design; renderer-independent DOM. |
| `illustrated/v2/playtest/README.md`, `Review.md` (22ddb5d), `History.md` | 2026-12-19 | Reference | Playtest index and the first review. Each later folder supersedes the previous finding set. |
| `illustrated/v2/playtest/<sha>/` (360c211 … 75f5fc8: README, Review, Playtest.html, screenshots) | 2026-12-19 | Reference, Archive | Evidence of what players met in v2. 104 MB in git. Archive outside the repo once v3 starts; keep `History.md` as an index. |
| `illustrated/v2/playtest/5b9ff15/Varldstradet-Concept.pdf` (art/v2-world) | 2026-12-19 | **Current** (input) | Astra's reassessment of Midgård and Draugkryptan, the 15-minute opening and the "no kill quota" first-session rule. Design input for v3. |
| `illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf` (art/v2-world) | 2026-12-19 | **Current** (input) | The third-person 3D camera decision, realm atlas 1–60, campaign. Main source for v3 technical requirements. Not on v2/wow-lite. |
| `illustrated/v2/playtest/75f5fc8/*` (art/v2-world) | 2026-12-19 | Reference | Last v2 playtest (partial weapon check). |
| `tests/astra/README.md` | 2026-12-19 | Reference | How to run the Playwright checks. |
| `.github/scripts/*`, workflow comments | 2026-12-18 | Reference | CI sharding notes. Workflows only trigger on PRs and `main`. |
| `Dockerfile` header comment | — | Conflicting | Says the art is `packages/art` (pixel); v2 ships painted art. |
| `packages/art/package.json` description | — | Conflicting | "The one source of the art": false since the illustrated pivot. |

## 2. Documents outside the repository

| Document | Where | Class | Note |
|---|---|---|---|
| v2 WoW-lite concept | Artifact `Ej8PijRL62yrzxnDwsWhw5` | Superseded (in part) | Approved 2026-12-19. Open world, levels, raids, Classic pacing still stand; any 2D-specific parts give way to the 3D vision. |
| v2 picks response | Artifact `PuVkXu5m3mf2miCh8dSB8C` | Superseded | 60-level scale, branch name, placeholder art first. |
| Town/home direction | Artifact `6uYQDgNvKkDrCTrVffbSTq` | Reference | Yggdrasil roots town. |
| Online play plan | Claude Doc `FG69npC1Qc9UP9BTcqcrQw` | Reference | Phases for invite-only play, hosting on Hetzner, voice. Still the operational baseline (~10 players). |
| Astra v2 art brief | Project file `illustrated/v2/astra-brief-v2.md` | Superseded | 2D index keys (grounds, cliffs, passes…). |
| Astra 2.5D brief, plan Dec 24, missing-art ids, pixel-art map | Project files `illustrated/*.md|json` | Obsolete, Archive | 2.5D illustrated pivot. |
| Concept scratch (garden town, training field, dungeon layouts, mob fights, story/terrain engine shots) | Project files | Reference, Archive | Concept captures of v1 systems. |
| homelab `cloud/` README | `tobiasbernting/homelab` | Conflicting | Still describes the Godot client (online-play notes). |
| GitHub Issues #154–#175 | GitHub | Superseded | v2 work items with workflow labels; most are `ready-for-test`. Close or relabel only on tobias's/Astra's decision (Claude never closes issues). |
| Open PRs 114, 121, 127, 161 | GitHub | Superseded | See cleanup-manifest.md. |

## 3. Gaps (documents v3 needs that do not exist)

1. A single **source-of-truth index** for v3 (which document wins on conflict). Today the precedence is spread across memory notes, issue labels and READMEs.
2. A **v3 technical architecture** (Astra Engine, pending) and an **asset contract for 3D** (formats, scale, skeleton, LOD, budgets, naming) to replace `index.json` v1.
3. A **save schema spec** with versioning and migration policy.
4. A **performance budget** per target device (computer and "capable tablet" need a concrete device list).
5. A record of **why the Godot client was retired** (Nov 2026). The commits record what was removed, not why.

## 4. Suggested end state (after approval)

- `docs/v3/` holds current documents; `docs/archive/v1/` and `docs/archive/v2/` hold superseded ones with a one-line header ("Archived 2026-12-xx, superseded by …").
- README becomes v3-only with a link to the archive.
- Playtest evidence leaves git (release asset, LFS or project files) with `History.md` kept as the index.

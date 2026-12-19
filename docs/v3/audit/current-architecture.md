# Current architecture · audit for v3

Author: Opus (Senior Technical Advisor) · 2026-12-19 · planning/v3-audit

Audited refs:

| Ref | SHA | Date | Role |
|---|---|---|---|
| `v2/wow-lite` | `75f5fc8` | 2026-12-19 | v2 integration branch (all v2 code) |
| `art/v2-world` | `138ea92` | 2026-12-19 | Astra Creative Director: art, playtests, vision PDFs (4 commits ahead of v2) |
| `astra/ui-content` | `f460583` | 2026-12-19 | Astra Development: UI, Midgård quests, Playwright (4 commits ahead of v2) |
| `poc/illustrated-2.5d` | `ea89408` | 2026-12-19 | v2's parent (illustrated 2.5D PoC) |
| `main` | `fbe4c05` | 2026-12-18 | v1 roguelike, deployed line |

Numbers below come from reading code at `75f5fc8` unless stated. Line counts exclude tests.

## 1. Shape of the system

```
browser ───────────────────────────────────────────────┐
  packages/clientljs  (entry, LittleJS 1.28 canvas view)│  Vite 7, PWA
     │ imports @v1 → packages/client  (DOM UI, net, state, sound)
     │ imports @art → packages/art    (pixel art drawn in code, v1)
     │ illustrated/  (painted sprite sheets via index.json)
     │ imports packages/shared  (same rules as the server, for prediction)
     └── WebSocket JSON /ws  +  HTTP /api, /access, /join, /admin
server (Node 24, one process) ──────────────────────────┘
  packages/server  game.ts loop 20 Hz · broadcast 10 Hz · flush 1 Hz
     │ imports packages/shared (the whole simulation)
     └── Postgres 17 (drizzle-orm, JSONB rows)   db varldstradet_v2 :5436
```

pnpm workspace, TypeScript 5.9 everywhere, no build step for `shared` (imported as `.ts` source by server via `tsx`, by client via Vite).

| Package | Src lines | Test files | Purpose |
|---|---:|---:|---|
| `shared` | 23.6k | 48 | All game rules: world sim, combat, quests, zones, dungeon generators, runs (v1), pets, houses, strings (`sv.ts`) |
| `client` | 15.4k | 16 | DOM HUD/menus, net, state, sound, picker, Astra UI (`ui/astra/`). Named `@v1` by clientljs |
| `clientljs` | 14.1k | 0 | The canvas renderer (LittleJS), `illustrated/` painted skin, lighting, weather, water |
| `art` | 16.2k | 0 | v1 pixel art generated in code (characters, animals, terrain, kits) |
| `server` | 3.5k | 6 | WebSocket game host, HTTP, access control, voice signalling, Postgres store |
| `art-illustrated` | 0.2k | 1 | Cast index reader + CI gate for `illustrated/cast/sheets/index.json` |
| `art-pipeline` | 0.2k | 0 | Crypt art build script (`pnpm art:crypt`) |

External runtime dependencies are few: `littlejsengine 1.28.0`, `ws`, `postgres`, `drizzle-orm`, `vite-plugin-pwa`. Dev: `vitest 3`, `tsx`, `drizzle-kit`, Playwright (only in `tests/astra`, own lockfile).

## 2. Simulation and game rules (`packages/shared`)

- **One mutable `WorldState`** (types.ts) holds the lobby map plus `areas` (houses, holmar, saga instances, v2 zones keyed `zone:<id>`). `tick(world, dt, ctx)` in `sim.ts` advances everything and returns a `Change[]` list that the server broadcasts. Rules are plain functions over this object.
- **Space is a 2D tile grid.** `TILE = 16` px, `PLAYER_SPEED = 64` px/s, `TICK_HZ = 20`. `terrain[]` is a flat array of `Terrain` strings per tile; objects occupy tiles; passability (`isSolidForAnimal`, applyMoveInner) is per tile. `Facing` is 4-way (`down/up/left/right`). `TILE` appears 312 times in 15 shared files.
- **Combat (`sagasim.ts`, 2.7k lines; data in `saga.ts`)**: tab-target style. Four classes (`vaktare`, `helare`, `krigare`, `magiker`), four spells each plus auto-attack (1.2 s), GCD 1 s, combo pips (max 3, spend multipliers 0/1/2.5/6), threat/aggro and leashing, mob roles (healer/archer/shield), elements and weaknesses, parry/"near" timing windows, boss telegraphs as `SagaZone` ground marks (circle/cone/line, radius in tiles, direction in radians), downs (10 s) and wipes, rest stones, chests with per-player loot. Ranges and areas are in **tiles on the ground plane**.
- **Quests (`saga.ts` `SagaQuest`)**: `kind: 'kill' | 'collect'`, target species, count, optional `at`/`away` circles, `after` chains, `zone`. Astra's 5b9ff15 review counted 26 Midgård objectives: 23 kill, 3 collect. No interaction, escort, discovery, or state-change quest types exist.
- **Progression**: `XP_LEVELS` (v1 curve, `MAX_LEVEL` = 20), level-gated zone pass (Jotunheim at 5), gear slots weapon/offhand/amulet + v1 looks/wardrobe tiers, titles, trophies.
- **v2 open world (`zones.ts`)**: two zones hard-coded in TypeScript (Midgård 160×128, Jotunheim 128×128), spot constants (village 52,48; crypt door 22,30; pass row 70), camps with 2-minute respawn, raven roost travel, pass gates, dungeon doors that enter a saga instance. Zones are generated on demand and never saved.
- **v1 systems still compiled and ticked**: farm sim (animals, crops, fishing, riding), runs/roguelike (`runsim`, `runmap`, `runbot`, `run`, `runor`), procedural dungeon pipeline (`terrainengine`, `stoplayout`, `storyengine`, `kits`), pets, houses, holmar, Tinget town. `sim.ts` imports `tickRuns`, `openFardport`, etc. unconditionally.
- **Randomness**: `mulberry32` seeded RNG for generators (deterministic, tested by seed sweeps); live sim uses `ctx.rnd` and `Date.now()`, so live play is not deterministic or replayable.

## 3. Networking and multiplayer

- **Transport**: one WebSocket per tab, JSON text frames, no binary, no compression configured. `ClientMsg` (~80 variants) and `Change` (~30 variants) in `protocol.ts`.
- **Authority**: server-authoritative for everything except **movement, which is client-authoritative with a server speed budget** (`applyMove`: credit = top speed × `MOVE_CREDIT_S`, clamps the step, then tile collision). The client runs the same shared sim for prediction; others are interpolated (`clientljs/view.ts`).
- **State**: every 100 ms `broadcastState()` sends positions of online players and animals (lobby: all of them; areas: per area with someone online). Discrete events are sent as `Change`s every tick. v2 zones send entities within 40 tiles of a player; the whole zone `WorldState` is still sent on entry (`areaData`).
- **Sessions**: `hello {playerId}` after the HTTP access check (device cookie). One connection per character (old one is kicked). Parties/runs are server-side lists; parallel runs per farm since PR 125.
- **Voice**: WebRTC peer-to-peer, server only relays signalling (`voice.ts`), rooms by IP, STUN/TURN from env (no TURN configured in production).
- **Scale assumption**: a single Node process, one world, ~10 players (memory: online-play.md). No sharding, no interest management beyond the v2 40-tile radius.

## 4. Character and account persistence

- **No accounts.** Access is per **device**: invite links → device cookie; kinds `family`/`guest`; a single parent password (+ optional TOTP) guards `/admin` (`access.ts`, 669 lines). Guests see only characters bound to their device; family devices see all.
- **Heroes**: `PlayerState` (types.ts) is one JSON object per hero (position in px, area, inventory, outfit, wardrobe, `saga: SagaProgress` with class, xp, level, quests, gear, looks…). v2 rules (Astra's Claude-UX.md, accepted 2026-12-19): permanent class per hero, settings and family shared, gold/items/progress per hero.
- **Lazy migrations**: there is no save version field. Old saves are upgraded on load by `ensureGear`, `ensureLevelRewards`, `ensureRunPlaces`, `rebuildOccupancy`, optional fields with `??=`.

## 5. Database and save formats

Postgres via drizzle, one migration (`drizzle/0000_initial.sql`, 9 tables):

| Table | Holds |
|---|---|
| `world` (1 row) | day, time, next id, season, **whole lobby terrain as JSONB array**, drops, sagaBest |
| `objects`, `animals` | lobby objects/animals, `data` JSONB |
| `players` | id, name, `data` JSONB = full `PlayerState` |
| `areas` | kept maps (houses) as full `WorldState` JSONB |
| `settings` | key/value |
| `devices`, `invites`, `access_log` | access control |

`PgStore` tracks dirty ids and flushes once a second (players moving: every 15 s). v2 uses a separate database (`varldstradet_v2`, port 5436, compose.yaml) so v1 saves are untouched. Zones and saga instances are rebuilt, never stored.

## 6. Content and quest data

All content is **TypeScript code**, not data files: `data.ts` (ITEMS, NPCS), `saga.ts` (SPELLS, CLASSES, SAGA_CHAPTERS, SAGA_QUESTS, XP), `content/midgard/` (Astra's Midgård quests and voices), `dialogue.ts`, `mobs.ts`, `mobpacks.ts`, `kits.ts`, `looks.ts`, `zones.ts` (geography as constants). Player-facing Swedish strings are centralised in `sv.ts` (2.1k lines). Coordinates in content are tile coordinates.

## 7. Asset loading and rendering

- **Renderer**: LittleJS 1.28 (2D WebGL/canvas) in `clientljs/view.ts` (2.4k) and `saga.ts` (2.4k). Top-down camera, y-sorted sprites, own lighting, weather, water, sky, "void" (Ginnungagap) effects.
- **Two art paths**: `?art=pixel` draws `packages/art` (code-generated pixel art, banned in v2 but still the fallback code path) and `?art=illustrated` (v2 default) draws painted WebP sheets described by `illustrated/cast/sheets/index.json` (version 1; 364 cast ids with `views {down,right,up}` frame lists and pivots, plus kits, icons 237, equipment 43, grounds, cliffs, passes, maps, ambient). Missing art draws a flagged gap (`skin.gap`, `illustrated/v2/missing-art.md`).
- **Loading**: v2 loads the visible set first (`skin.onLoad`/`nearShown`), sheets total ~83 MB in git; PWA caches files ≤4 MB.
- **UI**: DOM over the canvas (client/src/ui, Astra's `vh-*` scoped CSS, painted frames).

## 8. Tests and development tooling

- `vitest` unit tests: shared 48 files, 1,141 tests (seed sweeps of generators, combat, quests, zones), client 16 (135 tests), server 6 (54 tests incl. HTTP/WS integration), art-illustrated 1 (index contract gate). At `75f5fc8` all of them pass (install, typecheck, all suites; run 2026-12-19 by this audit, shared suite 686 s unsharded).
- Playwright browser checks in `tests/astra` (journey, party, weapons; screenshot snapshots), own npm lockfile, run manually with `CHROMIUM=/opt/pw-browsers/chromium`.
- CI (`.github/workflows/server.yml`): runs on **pull requests and pushes to `main` only**; typecheck, package tests, 8 shards of shared tests by timing file, Docker build + smoke + push to GHCR. `nightly.yml`: 200-seed generator sweep. **Direct pushes to `v2/wow-lite` get no CI**; the two recorded runs on that branch (10:35, 10:38) are failure and cancelled.
- Dev hooks: `{t:'dev', …}` messages (zone, warp, level, unlock, terrain…), gated by `DEV_TELEPORT`/`DEV_UNLOCK_ALL`; `pnpm local` (db + server + vite), `ACCESS=open` for no-DB/no-auth runs.
- Deploy: Docker image (node:24-alpine) serving the built client; homelab `cloud/` pulls `:latest` on Hetzner behind Cloudflare Tunnel. A `codex/wow-lite-deploy` branch (no PR) adds a separate v2 image workflow.

## 9. Existing technical debt (summary; detail in reuse-assessment.md and cleanup-manifest.md)

1. v1 and v2 live in one codebase and one tick: runs, farm, pets, houses still run in v2.
2. Two clients in one (`client` = DOM + net, `clientljs` = view) joined by a `@v1` alias; two art paths (pixel + painted) with branching everywhere in the view.
3. Content as code with tile coordinates; geography as constants in `zones.ts`.
4. Client-authoritative movement.
5. No save versioning; whole-object JSONB rows.
6. 434 MB git pack; 104 MB of playtest screenshots/PDFs and 83 MB sheets tracked without LFS.
7. Very large files (sagasim 2.7k, saga 2.5k, runsim 2.2k, sv 2.1k, view 2.4k) mixing rules, data and presentation.
8. No CI on the integration branch; 135 remote branches.

## 10. Institutional record: the Godot client (2026-11-01 → 2026-11-09)

Recovered from history (`bf11ec8^:packages/godot`, PR 42) because issue #176 asks for it and nothing current documents it.

- **What it was**: a native Godot 4.7 client (Forward+ renderer) against this same Node server, built in milestones M2–M8 (native login, Draugkryptan on screen, Krigare combat, farm, home and village, runs, settings and accessibility). 103 GDScript files, ~1.4 MB of script, 74 MB of scenes and CC0 art packs (KayKit hex/forest/halloween/furniture/skeletons, Kenney).
- **Its look was "HD-2D", not third person**: a low-poly 3D world lit in real time with the 2D pixel sprites standing in it as `Sprite3D` billboards (fixed-Y), 4 facings with mirrored left. Camera: perspective FOV 40°, 8 m behind and 10 m above, pitched ~51°, **never rotating** (north always up). Units: **1 tile = 1 m**, map x → scene +X, map y → scene +Z, server px ÷ 16 (`WorldView.to_scene()`). Telegraphs drawn on the floor plane. Torches as `OmniLight3D` with dungeon colours from the TS data.
- **How it shared rules**: it did **not** run the TS sim. `tools/export-data.mts` wrote `assets/game.json` from `packages/shared` (object footprints and solidity, dungeons, monsters, classes, spells, boss moves, reach and speed, items, timings), `export-strings.mts` exported Swedish strings, `export-fixture.mts` exported test fixtures, and the Godot CI workflow (639 lines) **failed when the exported JSON was stale**. Bots (`bot-check.mts`, `friend.mts`, `mate.mts`) drove the native client against the server for parity checks. Voice needed a WebRTC GDExtension (`fetch-webrtc.sh`) and was still a gap when it was removed.
- **Why it was removed**: PR 42 calls it "the first step of the pivot: Sagan om Världsträdet becomes a browser game again, with the Lilla Gården pixel art". No technical failure is recorded. The browser client had itself been retired a week earlier (M5a, 2026-11-02). **The project has switched client technology twice in nine days; the reason for the second switch should be recorded by tobias before v3 picks a client.**
- **What transfers**: the tile→metre mapping and floor-plane telegraphs (proven once), the data-export + stale-check CI pattern, the bot-driven parity checks. What did not exist: free camera, physical height, character controllers, 3D characters.

## 11. Answers for issue #176 (movement, combat, inventory, saves, fixtures)

| Area | Portable to 3D | Incompatible assumptions |
|---|---|---|
| Movement | Speed budget idea (`maxPlayerSpeed`, `MOVE_CREDIT_S`), mount/run multipliers, warp change for server-driven moves | Client-authoritative positions; 2D px; 4-way `Facing`; tile solidity; clamped to map rectangle; no height, jump, swim volume or ledge; portals as tile triggers |
| Combat | All rule math and tuning (section 2); threat/leash; telegraph timing (`warn`, `at`, `until`); downs/rest stones; per-player loot | Ranges/areas in tiles on one plane; no line of sight; target picked by id from a 2D list; cone `dir` in screen radians; monster pathing on tiles |
| Inventory | `inventory.ts` (slots, stacks, `MAX_STACK`, add/remove/swap/sort), gear slots weapon/offhand/amulet, looks collection | Hotbar of 8 + backpack is a v1 farm inventory shared with farm tools; apparel slots `hat/shirt/pants/shoes` are v1 outfit slots, not 3D equipment coverage (Sol's contract proposes sockets and coverage masks) |
| Saves | Separate DB per major version; dirty-set flush; lazy upgrade functions as a pattern | No version field; position stored as px in an area key; v1 fields inside the hero blob; zones not persisted (so world changes like a repaired ferry have nowhere to live) |
| Fixtures and tests | Seeded generator sweeps, `runbot` bot players (careful/clumsy/kid styles) for balance, `test-runcache.ts`, server HTTP/WS integration tests, Playwright journeys | Fixtures are 2D tile maps (`terrainengine.fixtures.ts`, `run.skill.fixture.ts`); bot pathing is tile BFS |

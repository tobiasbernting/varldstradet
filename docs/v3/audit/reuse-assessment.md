# Reuse assessment · what survives true 3D

Author: Opus · 2026-12-19 · audited `v2/wow-lite@75f5fc8`, `art/v2-world@138ea92`

Target taken from Astra's *Third-person world target* (art/v2-world `illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf`): real-time 3D, camera ~4.5 m behind a visible hero, 65° FOV, free orbit; run in any direction relative to the camera; jump low obstacles, wade, climb marked ledges; slopes, bridges, caves and **routes over other routes with physical height**; streamed terrain; WASD + mouse and a tablet stick; levels 1–60, Swedish, ages 9+, computers and capable tablets.

## The one decision that changes every row: client technology

Most of the value in this repository is **TypeScript game rules that run on both server and client** (`packages/shared`). How much of it survives depends on whether v3's client is still TypeScript.

| Client choice | Shared rules on the server | Shared rules on the client (prediction, UI previews) | Net reuse |
|---|---|---|---|
| **Web 3D in TypeScript** (three.js, Babylon.js, PlayCanvas) | Yes | Yes, same code | High |
| **Native engine** (Godot, Unity, Unreal) + Node server | Yes | No: rules must be re-implemented or the client stays dumb | Medium; parity cost |
| **Native engine with its own server** | No | No | Low: concepts and data only |

Institutional evidence: a native Godot 4.7 client (HD-2D: 3D world, pixel billboards, fixed camera) was built against this Node server from 2026-11-01 and removed on 2026-11-09 (`bf11ec8`, PR 42 "Back to the browser"). It did not run the TS rules; it read a JSON export of them (`export-data.mts` → `game.json`, CI failed on a stale export) and needed dedicated *parity* branches (`claude/parity-books-family`, `claude/parity-smedjan-paint`) and bot checks to stay in step. Prediction and UI previews were re-implemented in GDScript. PR 42 records the pivot as an art/product decision ("browser game again, with the Lilla Gården pixel art"), not a technical failure. Details: current-architecture.md §10. Ask tobias for the reason before re-proposing a native client.

Complexity scale: **S** ≤ 2 days, **M** ≤ 2 weeks, **L** ≤ 6 weeks, **XL** > 6 weeks (one experienced developer or agent pair, including tests). Estimates assume the web-TS path unless the row says otherwise.

## A. Survives nearly as-is

| Part | Files | Depends on | Notes | Complexity |
|---|---|---|---|---|
| Access control (devices, invites, parent page, TOTP, access log) | `server/src/access.ts`, `totp.ts`, `admin.ts`, `pages.ts`, `db/accessStore.ts` | HTTP server, Postgres | Renderer-independent, tested in `http.test.ts`. Tobias wants no extra admin; keep it. | S |
| HTTP host, health, Docker image, GHCR push, homelab deploy | `server/src/http.ts`, `main.ts`, `Dockerfile`, `.github/workflows/server.yml`, homelab `cloud/` | Node 24 | Client build step and asset copy change. A 3D asset bundle (hundreds of MB) needs a CDN or cache strategy; the PWA's 4 MB per-file cap will not hold. | S–M |
| Voice (WebRTC signalling, rooms, mute-for-me) | `server/src/voice.ts`, `ice.ts`, `shared/src/voice.ts`, `client/src/ui/voice.ts` | WebSocket, browser WebRTC | Survives on web. Positional voice in 3D is optional new work. On a native client this must be rebuilt (Godot had a "voice gap"). | S (web) / L (native) |
| Hero and save *rules* (permanent class, settings shared, progress per hero, no migration from v2) | `client/src/ui/picker.ts`, Astra's `illustrated/v2/ux/Claude-UX.md` | — | Product decisions, already accepted 2026-12-19. | S |
| Swedish strings | `shared/src/sv.ts` (2.1k lines) | — | Move to keyed data files; many strings name v1 features. | S |
| Seeded RNG, small utils | `rng.ts`, `filters.ts`, `season.ts`, `chat.ts` | — | Pure functions. | S |
| Test tooling | vitest config, sharded CI (`shared-shards.mjs`), Playwright in `tests/astra` | — | Keep the pattern; Playwright screenshot tests of a 3D canvas need fixed seeds and a frozen render loop. | S |

## B. Survives with adaptation (logic kept, spatial layer replaced)

| Part | Files | What survives | What must change | Complexity |
|---|---|---|---|---|
| Combat rules | `sagasim.ts` (2.7k), `saga.ts` SPELLS/CLASSES/ROLE/PIP/OPEN/PARRY constants | Classes, spells, cooldowns, GCD, pips and spenders, threat and leash, mob roles, elements, downs/wipes, rest stones, loot rolls. All tuned and tested. | Distances are tiles on a 2D plane (`range`, `radius`, `SagaZone` circle/cone/line). Map them to metres on the ground plane (XZ) as a first step; then add height (a cone below a ledge must not hit), line of sight, hit volumes, 3D soft targeting from the camera, telegraphs projected on uneven ground. Split rules from tile lookups first. | L |
| Quest engine | `saga.ts` `SagaQuest`, quest progress in `SagaProgress.quests` | Offer/accept/hand-in, chains (`after`), rewards, XP. | Only `kill`/`collect` exist; Astra's design needs interact, discover, escort, use-object, world-state change (ferry runs, beacon lit) and per-hero phasing. `at`/`away` circles are 2D tiles. A new objective model is needed. | M–L |
| Content data | `data.ts`, `content/midgard/`, `dialogue.ts`, `mobs.ts`, `mobpacks.ts`, `looks.ts`, `kits.ts` | NPC names, dialogue text, item ids, mob stats, voice lines | Content is TypeScript with tile coordinates baked in. Extract to JSON/YAML with stable ids; positions come from the 3D level editor, not code. Astra's playtest already plans to rebuild Midgård geography, so most coordinates are void anyway. | M |
| Progression | `XP_LEVELS`, `MAX_LEVEL` 20, `giveXp`, level gates | Mechanism | Curve must be re-authored for 1–60. | S |
| Server game loop and change broadcast | `server/src/game.ts` (739), `sim.ts` `tick` | 20 Hz loop, dirty flush, `Change` list idea, dev hooks | Single world object, global 10 Hz broadcast of all animals. Needs per-zone (or per-cell) simulation, interest management, and a snapshot/delta protocol. | L |
| Protocol | `protocol.ts` | Message vocabulary (cast, target, quest, loot, party, voice) | JSON text, 4-way `facing`, px positions. Third-person 3D needs 3D position + yaw (+ pitch for look), 20–30 Hz snapshots, input sequence numbers for reconciliation, binary encoding for bandwidth on tablets. | M |
| Persistence | `server/src/db/store.ts`, `schema.ts` | drizzle + Postgres, dirty-set flush, separate DB per major version | Whole-`PlayerState` JSONB with no version field; v1 fields (farm inventory, run saves, pets, houses) inside it. Define a versioned v3 hero schema with explicit migrations; keep JSONB for flexible parts only. | M |
| DOM UI (Astra's `vh-*` design system, HUD, talk/reward sheets, wardrobe, quest book) | `client/src/ui/*`, `client/src/ui/astra/*`, `illustrated/v2/ux/` | Layout, flows, painted frames, Swedish copy, accessibility (`a11y.ts`) | Works over a WebGL canvas on the web path. Lost on a native engine (rebuild in its UI system). World-space UI (names, health bars, telegraphs) moves into the 3D renderer. | M (web) / L (native) |
| Painted 2D art usable in a 3D game | icons (237), equipment icons, UI frames, portraits, maps (12), concept paintings, Astra's PDFs | As UI, loading screens, map, references for modellers | Cast sheets (364 ids, 3 views: down/right/up) are 2D billboards and cannot become 3D characters. Ground paintings can inform textures only. | S |

## C. Does not survive true 3D (replace; keep as reference)

| Part | Files | Why | Replacement scope |
|---|---|---|---|
| LittleJS renderer and all view code | `clientljs/src/*` (14k lines: view, saga view, lighting, water, weather, sky, void, fx, nature, roofs) | 2D tile renderer, top-down camera, y-sorting. LittleJS has no 3D. | New 3D renderer, camera rig, animation, VFX, LOD, streaming. **XL** |
| Tile terrain and collision | `types.ts` `Terrain`, `map.ts`, applyMoveInner, `isSolidForAnimal`, `paths.ts` | One terrain value per 16 px tile cannot express slopes, bridges over paths, caves, ledges. | Heightfield + meshes + navmesh (server) and character controller (client and server). **L** |
| Open-world layout as code | `zones.ts` (two zones as constants) | Geography is being redesigned (Astra 5b9ff15: village one bend in a river, streamed districts, no enclosing ocean). | World built in an editor, exported as data (terrain tiles, splines, spawn and quest markers). **L** (tooling) + content |
| Procedural dungeon pipeline | `terrainengine.ts` (1k), `stoplayout.ts`, `storyengine.ts`, `roomshape.ts`, `stopterrain.ts`, `terrainspecs.ts`, `kits.ts` | Generates 2D tile rooms for v1 runs; v2/v3 dungeons are hand-built continuous maps (concept approved 2026-12-19). | Reference only (pacing rules, "guards hold one doorway", pack spacing). |
| v1 pixel art | `packages/art` (16k lines) | v2 rule: no pixel art. Still the `?art=pixel` code path. | None. |
| Painted cast sheets | `illustrated/cast/sheets/*.webp` (83 MB) | 2D directional sprites. | 3D characters (modelled or generated) with a skeleton shared across classes. |

## D. Out of v3 scope unless tobias decides otherwise

v1 roguelike runs (`run*.ts`, `runor.ts`, `runbot.ts`), farm sim (crops, animals, fishing, riding in `sim.ts`), pets (`pets.ts`, `petsim.ts`), houses and holmar (`house.ts`, `holme.ts`), Tinget town, Färdporten. They are still compiled and ticked in v2. The v2 concept moved town/home to Yggdrasil's roots; whether houses and pets return in v3 is a **creative decision**, not a technical one. If they return, their rules (B-level reuse) are worth porting; their maps are not.

## Recommended salvage order

1. Decide the client technology (table at the top) with the evidence above. Everything else depends on it.
2. Extract **renderer-free rule modules** from `shared` (combat, quests, progression, loot, threat) behind a `Space` interface (distance, line of sight, ground height, area queries) so the 2D tile implementation and a future 3D implementation can both satisfy the existing tests. This keeps hundreds of tuned tests alive through the transition.
3. Move content to data files with stable ids.
4. Define the v3 hero save schema (versioned) and a fresh DB, as v2 did.
5. Only then start the 3D client vertical slice.

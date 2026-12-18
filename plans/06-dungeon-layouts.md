# 6 · Dungeon layouts and run variety

[Roadmap](../PLAN.md) · [Shipped rules](../DESIGN.md) · [Routes and encounters](03-routes-and-encounters.md)

Players find the caves similar and sparse from inside the game. Two runs of the same chapter in a row should look and play differently at every stop. Each chapter should still be recognisable at a glance. This plan covers all nine chapters. The new generator replaces today's layout generation for every stop kind. Nothing runs in parallel and nothing falls back to the old layouts. All nine chapters switch to the new generator in one PR on simple base kits. Each chapter then gets its own content in its own PR, Surts smedja first (6.4).

The evidence is the player's own feedback. Save data shows campaign progress and little repeat play for one hero, but it cannot say why rooms feel repetitive. The concept page ([Dungeon layouts: unique runs, nine styles](https://claude.ai/artifact/LaRfZW3U3TB1wkEEbMFGrP), private until shared) draws the proposed rules for all nine chapters with simple shapes, not the game's renderer. Use it as the reference for what each roll changes.

## 6.1 Starting point

- `generateRun` plans every stop when the run starts ([runmap.ts](../packages/shared/src/runmap.ts)). `buildStop` builds one stop's 64 × 64 map with `buildDungeon` ([sagamap.ts](../packages/shared/src/sagamap.ts)) when the party walks in.
- Flock, Stark vakt and Skatt pick one of the seven `ZONE_TEMPLATES` at random, whatever the chapter (`planStop`, `runmap.ts:373`). The templates are named after terrain types (skog, trask, berg, strand, svamp, is, vulkan), so Surts smedja can get the "is" layout. Vilosten, Köpman, Händelse, Mellanboss and Boss always use the fixed `REST_STOP`, `MINI_STOP` and `BOSS_STOP` layouts, flipped at random.
- Rooms are rectangles. Corridors are three tiles wide and routed around every other room, so no corridor can skip a gate. Walls are `saga_wall` objects in the chapter's `wall` variant. Torches sit on each room's top row and four decor objects along its sides.
- Monster groups are lined up evenly along the middle of each room's long side (`sagamap.ts:364`). They stand in the same place in every room shape.
- Most of a chapter's identity is floor terrain, wall variant, ambient light (`DUNGEONS[id].ambient`, read by [lighting.ts](../packages/clientljs/src/lighting.ts)), four decor kinds and its monsters.
- Hazard terrain already blocks movement: `water`, `lava`, `basalt` and `space` are in `WALL_TERRAIN` ([types.ts](../packages/shared/src/types.ts)). Walkable `ice`, `snow`, `ash`, `mud`, `moss`, `sand`, `rail`, `forge` and `bifrost` exist. A per-tile `terrain` message already exists in [protocol.ts](../packages/shared/src/protocol.ts), so a stop's ground can change while it is played.
- A stop already carries a weather kind (`fog` or `cloudy`, `planStop`), and the client draws `rain`, `snow`, `hail`, `storm` and `fog` ([weather.ts](../packages/clientljs/src/weather.ts)).

## 6.2 The model

Three layers, from fixed to per stop:

| Layer | When | What it decides |
|---|---|---|
| **Chapter kit** | Fixed, data in code | Palette, floor, wall and bridge looks; the room shapes it builds; its hazard; two landmarks; decor and props; three options for each roll below |
| **Run blueprint** | Rolled in `generateRun` from the seed | **Terrain** (the hazard's state), **Atmosphere** (light and weather), **Story** (what is going on, so where the packs stand). Plus a shuffled deck of room plans and the landmark order |
| **Stop layout** | Planned in `planStop` for every stop | Room positions and shapes along the stop's room plan, corridors, hazards and bridges, landmark, decor, lamps, pack spots, exit runes |

Three options per roll gives 27 combinations per chapter, each on a new layout every run. Three is the smallest number where "never the same option as last run" still feels random; two would simply alternate.

What each roll may touch, so the layers stay independent:

| Roll | Changes | Never changes |
|---|---|---|
| Terrain | Hazard tiles, bridges, blockers inside rooms, floor patches | Room positions, corridors, pack counts |
| Atmosphere | Ambient light, lamp reach, fog, particles, tint | Anything a player collides with or fights |
| Story | Where each pack stands, props around them, one optional survivor | Pack counts, sizes, species, roles, stars |

### Determinism and streams

Everything stays reproducible from the run seed (CONTRIBUTING.md), and the party sees the same map. Give each layer its own stream, as `varyStopPacks`, `assignRoles` and `assignStars` already have:

- **Layout stream** (rooms, corridors): `hashInts(seed, node.id, <new salt>)`. It does not depend on the rolls, so rerolling one roll in a test keeps the rooms where they are.
- **Terrain stream**: salted with the terrain option.
- **Story stream**: salted with the story option.
- **Atmosphere** is drawn only on the client from the stop's look fields. It needs no stream on the server.

`planStop`'s main stream also draws the pack counts (`n(range)`). If the template pick goes away, keep one throwaway draw in its place, or the pack counts of every existing seed shift. Decide this in PR 2 and record it in the seed regression test.

### Never the same as last run

Store the three options of each hero's last run per chapter next to the hero's cleared chapters, which `runsim.ts:689` reads as `clears`. When a run starts, roll each option from the seed among the two that differ from the starting hero's last run. Then write the result to every hero in the party. A replay rolls the same way, so it differs too. Bots and Hirdmannen never count.

### Where code goes

- `packages/shared/src/kits.ts` (new): the nine chapter kits as data. Swedish names go in `sv.ts`.
- `packages/shared/src/stoplayout.ts` (new): the layout generator and its checks, pure functions from (seed, node, kit, rolls) to a stop definition. `planStop` calls it for every stop kind and keeps the pack tables, required packs, gates and modifiers as they are.
- `SagaRoom` gains an optional shape (rect, oval, octagon, cross, cave, gallery) and pack spots. `StopPlan` gains the stop's terrain features (hazard tiles, bridges, landmark, props) and its look (`terrain`, `atmosphere`, `story` option indexes).
- `buildDungeon` carves shaped rooms and draws the features. Its walls, gates, rest stones, chests and bosses keep working as now. The hand-made saga dungeons outside runs are fixed content, not a second generator, and keep building through it.
- Removed: `ZONE_TEMPLATES`, `RUN_BIOMES`, `REST_STOP`, `MINI_STOP`, `BOSS_STOP` and the stop's `layout` field, once nothing reads them.
- The client reads the stop's look for ambient light, weather and particles (`lighting.ts`, `weather.ts`, `view.ts`).

## 6.3 Rules every generated stop must keep

These are the checks a stop must pass before it is accepted. A failing stop is regenerated: first from the next terrain or story stream, so the rooms stay, then from the next layout stream. There is no fallback layout. The test suite must show that every stop of every chapter, roll combination and test seed passes within a few tries, and must record the worst case.

1. From the start, every required pack spot, the rest stone, the shop or event spot, the boss and every exit rune can be reached on foot. Check this for a solo player, a bot and the Hirdmannen, which all use the same collision.
2. With the gate closed, the exit room cannot be reached. With it open, it can. This is the existing "no shortcut past the gate" rule. A room plan with two ways through may only join rooms before the gate.
3. Corridors and bridges are at least three tiles wide. No blocker, prop or hazard stands within two tiles of a corridor mouth, a rune or the spawn point.
4. Hazards never cut off the only way. Every hazard band that crosses a path gets a bridge.
5. A boss and mid-boss hall keeps an open floor at least the size of today's hall, so telegraphs and Guldringen fit.
6. Pack counts, sizes, species, roles and stars are exactly what the current tables and streams give. Only positions change.
7. No two stops in a row in a run share a room plan. Every stop's walkable tiles differ from the same stop in the run before.
8. Same seed and same rolls give the same stop on the server and in every client.

## 6.4 Pull requests

There are no feature flags, and every PR leaves the game fully playable. The work splits into **engine PRs**, which change generation for all nine chapters at once, and **chapter kit PRs**, which give one chapter its own content.

**Base kits.** Until a chapter's own kit lands, it runs on a base kit built from what `DUNGEONS` already has: floor, wall variant, decor, ambient light and its mid-boss and boss halls. The base kit uses rectangular rooms, a "plain" terrain option with no hazard, and generic props. It is the simplest content the new generator can run on, not a way back to the old layouts. A chapter on its base kit still gets a new layout every run and, from PR 6, moving packs. It gets its own hazards, shapes and landmarks when Phase B connects its kit to the generator.

**Every PR**, before it merges:
- passes typecheck and the affected package tests,
- passes the validator (6.3) for all nine chapters, every roll combination the PR can produce, and at least 200 seeds,
- keeps pack counts equal to today's in `route-sweep.ts`, and
- passes the Draugkryptan bot replays (seeds 7–12) and, from PR 5, the Surts smedja replays, inside the balance bands.

| # | PR | Visible change | Depends on |
|---|---|---|---|
| 1 | Groundwork: `stoplayout.ts`, validator, snapshot | None | — |
| 2 | Streams, look fields, last-run options | None | 1 |
| 3 | **New generator** with base kits | Every chapter's stops differ every run | 2 |
| 4 | Terrain engine | None until a kit uses it | 3 |
| 5 | Surts smedja kit | Surt gets its own look | 4 |
| 6 | Story engine and survivor | Packs move in every chapter | 3 |
| 7 | Atmosphere on the client | Every chapter | 2 |
| 8–15 A | Chapter art and atmosphere tuning | Atmosphere only | 7 |
| 8–15 B | Connect each chapter kit to the generator | Shapes, terrain, landmarks and story scenes | A, 3, 4, 6 and the Surt review in 6.7 |

**Progress on 17 Dec 2026.** Groundwork ([#80](https://github.com/tobiasbernting/varldstradet/pull/80)), run options ([#85](https://github.com/tobiasbernting/varldstradet/pull/85)), client atmosphere ([#91](https://github.com/tobiasbernting/varldstradet/pull/91)) and the generator with base kits ([#97](https://github.com/tobiasbernting/varldstradet/pull/97)) are on `main`. All eight Phase A chapters have PRs. The [kit handoff](06-kits-handoff.md) maps plan numbers to GitHub PRs, art keys and remaining checks.

### PR 1 · Groundwork, no visible change

- [x] Split the layout from `planStop` into `stoplayout.ts`. It should still produce today's templates and fixed layouts.
- [x] Add a snapshot test: seeds 1–50 for all nine chapters give byte-identical stops before and after. The snapshot only guards this move. PR 3 replaces it on purpose, because existing seeds will give new maps. Runs live in server memory only (`game.ts`), so a deploy already ends every run in progress.
- [x] Write the checks in 6.3 as a reusable validator, and run it on today's layouts as the baseline.

### PR 2 · Streams, look fields and last-run options

- [x] Add the layout, terrain and story streams. Settle the pack-count draw (6.2) and document the choice.
- [x] Add the stop's look fields (terrain, atmosphere and story option indexes) to `StopPlan` and the run snapshot. Nothing reads them yet.
- [x] Store each hero's last three options per chapter next to `clears`. Roll new options among the two that differ, and write them to the whole party.

### PR 3 · New generator with base kits

- [x] `kits.ts` with a base kit for each of the nine chapters.
- [x] Room plans: straight run, zigzag, U-bend, descent, diagonal, hub and loop (two ways, before the gate only). Deal them from a per-run shuffled deck.
- [x] Shaped rooms: carve rect, oval, octagon, cross, cave and gallery in `buildDungeon`. Move torches and decor to the shape's real edges instead of the rectangle's top row and sides. Base kits use rectangles, but the engine and validator cover every shape.
- [x] Generate every stop kind this way: Flock, Stark vakt, Skatt, Vilosten, Köpman, Händelse, Mellanboss and Boss. Keep the ten rows, the stop kinds and the room roles (start, packs, rest, glade, hall, exit) exactly as now.
- [x] Landmark slot: one blocking 4 × 4 object with its own light in each stop's main room (the hall, otherwise the rest or glade room, otherwise the last pack room), alternating the chapter's two landmarks through the run. Base kits show a generic landmark per chapter until Phase B enables its own pair.
- [x] Pack spots inside the shaped rooms, spaced and clear of the mouths.
- [x] Delete `ZONE_TEMPLATES`, `RUN_BIOMES`, `REST_STOP`, `MINI_STOP`, `BOSS_STOP` and the stop's `layout` field. Replace the template assertions in `run.test.ts` (about lines 330–441) and the stop signature in `run.bots.test.ts:77` with the validator.
- [ ] In-game check: before and after screenshots of the same stop in three chapters, and a solo and a pair run on Draugkryptan.

### PR 4 · Terrain engine

- [ ] Hazard bands and pools from the chapter's terrain option, with bridges wherever a band crosses a path.
- [ ] Blockers inside rooms (pillars, crystals, beams, trees, coral, mirrors) and floor patches (ice, crust, drifts).
- [ ] New ground: a blocking `chasm` with its cliff edge, and the bridge looks (wood, iron, bone, stone causeway, rainbow). Reuse existing terrain everywhere else: `lava`, `water`, `forge` for cooled crust, `ice`, `sand` for tide flats, `rail`, `bifrost`.
- [ ] Regenerate a failing stop from the next terrain stream, then from the next layout stream (6.3).
- [ ] Base kits keep their plain option, so nothing visible changes until a kit uses the engine.

### PR 5 · Surts smedja kit

- [x] Room shapes, the three terrain options, both landmarks and the chapter's props (6.5).
- [ ] In-game checks from 6.6: two Surt runs back to back, solo and as a pair, at desktop and tablet scale, with before and after screenshots.
- [ ] This is the decision point in 6.7: what is learned here shapes the other eight kits.

### PR 6 · Story engine and survivor

- [ ] Three placement rules shared by all chapters:
  - **Camp**: each pack room gets one fire, and its packs stand around it.
  - **Guard**: packs hold one of the room's doorways together, with barricades beside them, never on the path (one doorway, so the room stays one fight: see DESIGN.md §2.3).
  - **Aftermath**: packs are scattered among wreckage. One stop per run (a pack stop on row 1, 2, 6 or 7) has a survivor.
- [ ] Props: fire (gives light), barricade (does not block movement), wreck, survivor. Generic looks first; each kit PR draws its own.
- [ ] Survivor: an optional rescue that reuses the Frost rescue lifecycle ([frostrescue.ts](../packages/shared/src/frostrescue.ts)). It follows the [event rules](../CONTRIBUTING.md): free to ignore, one payout, no penalty for skipping or failing, and safe if the target disappears. Frostjättens borg's aftermath story is the existing Frost rescue.
- [ ] Monster sight and leash work as now. A camp or guard group only changes where a fight starts.

### PR 7 · Atmosphere on the client

- [x] Send the atmosphere option with the stop. On the client, scale the chapter's ambient light and lamp reach, and set fog, tint and particles.
- [x] Reuse the existing `snow`, `rain`, `storm` and `fog` weather. Add ash with embers, spores, motes, dust, glints, stars and aurora.
- [x] Keep it cosmetic at first. Boss and monster marks, Guldringen, runes and health bars stay drawn above fog and darkness at full contrast. A dark option never hides a telegraph.
- [x] Respect reduced motion and the effects preference ([fxprefs.ts](../packages/client/src/fxprefs.ts)): particles off, fog as a still layer.
- [x] Base kits get three atmosphere options from their current ambient light (as now, darker, foggier) until their kit PR names and tunes them.

### PRs 8–15 · One kit per remaining chapter

- [x] **Phase A** — Draw and register both landmarks, story props and missing blockers for all eight chapters. Tune the two alternate atmospheres and keep option 0 neutral.
- [x] Render contact sheets on each chapter’s floor at 1× and 3× and check the darkest atmosphere during combat at 1024 × 768.
- [ ] **Phase B** — Connect room shapes, three terrain options, three story looks, both landmarks and props (6.5). Register dynamic lights for the landmarks and fire.
- [ ] Validate all 27 roll combinations over at least 200 seeds per chapter and check bot runs and pack counts.
- [ ] In-game check of the chapter's darkest atmosphere and most hazardous terrain at tablet scale.
- [ ] Update DESIGN.md §2.4 for the chapter.

Update DESIGN.md §2.1–2.3 with each further engine PR, since the shipped rules change for every chapter at once.

## 6.5 Chapter kits

| Chapter | Room shapes | Terrain options | Atmosphere options | Story options | Landmarks |
|---|---|---|---|---|---|
| 1 · Draugkryptan | Hall, cross hall, octagon | **Sovande kryptan**: pillared aisles, carpet to the landmark · **Den översvämmade kryptan**: flooded channel and pools · **Den rasade kryptan**: rockfalls | Stilla · Gravdimma · Släckta ljus | Gravplundrarna (camp) · Vakten (guard) · Efter striden (aftermath) | Draugkungens tron · Gravväktaren i sten |
| 2 · Frostjättens borg | Oval cave, cave, octagon | **Snödrivorna**: deep drifts · **Blankisen**: ice sheets · **Isgrottorna**: crevasse and crystals | Klart · Snöyra · Polarnatt | Jaktlägret · Borgvakten · Den frusna fången (the Frost rescue) | Den frusna jätten · Isjättens hjärta |
| 3 · Surts smedja (built first) | Hall, octagon, cross hall | **Glödande ässjan**: lava channels, iron bridges · **Den kallnade smedjan**: walkable crust, hot vents · **Det rasade gjuteriet**: two narrow cracks, rockfalls | Klar luft · Rök · Askregn | Smedjan i arbete · Belägringen · Efter utbrottet | Stora ässjan · Smedjejätten |
| 5 · Helheim | Cave, oval cave | **Gjöll svämmar över**: the river with bone bridges · **Klyftstigen**: a crevasse · **Bengården**: bone paths, graves | Själsljus · Dimma · Mörker | Likvakan · Grindvakterna · Den vilsna själen | Själastenarna · Dödsträdet |
| 6 · Svartalfheims gruvor | Hall, gallery | **Guldådern**: gold in the walls · **Den översvämmade gruvan**: water channels, plank bridges · **Rasgruvan**: rubble, extra beams | Lampsken · Damm · Mörkt schakt | Skiftet · Spärrarna · Raset | Dvärgkungens staty · Malmådern |
| 7 · Havsormens tempel | Octagon, oval, hall, as islands in water | **Högvatten**: causeways only · **Lågvatten**: walkable tide flats · **Korallväxten**: coral reefs as walls | Solstrimmor · Havsdimma · Storm | Vraklägret · Tempelväktarna · Den strandade | Ormens skalle · Pärlhelgedomen |
| 8 · Alvernas lund | Cave, oval cave | **Fullmånen**: moon pools, open ground · **Spindelnätet**: webs between trees · **Rotvirket**: dense trees | Månsken · Sporregn · Dimskog | Festen · Nätvaktarna · Den bortrövade | Moderträdet · Svampringen |
| 9 · Fenrisklyftan | Hall, cave, octagon | **Stormklyftan**: one wide chasm, chain bridges · **Den frusna klyftan**: narrow chasm, ice ledges · **Rasbranterna**: two chasms, rockfalls | Klart · Snöstorm · Skymning | Vargflocken · Brovakten · Den fastfrusna | Ulvstatyn · Gleipners ankare |
| 10 · Bifrost | Octagon, hall, oval, as platforms in space | **Regnbågen**: rainbow bridges · **Spegelsalen**: mirrors · **Stjärnfallet**: holes in platforms | Stjärnljus · Norrsken · Tomrummet | Lokes lekstuga · Spegelvakterna · Den fångade | Runpelarna · Prisman |

All names are proposals, to be reviewed with the Swedish copy in `sv.ts`. Bifrost's hall of mirrors puzzle and the existing saga dungeons are not changed.

### Art to make

- **Landmarks**: two per chapter, 18 in all, each a 4 × 4-tile object with a light, in the native pixel style (`packages/art`).
- **Props** in each chapter's look: fire, barricade, wreck and a survivor figure. The Frost rescue already has its frozen ally.
- **Ground**: `chasm` with its cliff edge, and five bridge looks. Blockers that are missing today: coral, mirror, timber beam, rock spire, web.
- **Particles**: ash with embers, spores, motes, dust, glints, stars and aurora.

Every new object needs its look checked at tablet scale and without colour alone. For example, a hazard must differ from the floor in brightness and outline as well as hue.

## 6.6 Acceptance checks

**Automated**, for every chapter, all 27 roll combinations, at least 200 seeds and every stop:

- [ ] The rules in 6.3 hold. The concept generator passed the reachability part for 810 stops (9 chapters × 9 terrain and story combinations × 10 stops). Repeat it in the real generator.
- [ ] Same seed and rolls give byte-identical stops. Pack counts per stop equal today's for every seed (route sweep).
- [ ] No roll repeats the last run's option.
- [ ] The Draugkryptan bot replays (seeds 7–12, PLAN.md release checks) and the same replays for Surts smedja stay inside the balance bands: wins, time to boss, stalls.
- [ ] Bots finish runs on every chapter with no stuck heroes. Watch for bridges and barricades.

**In the game**, at desktop 1280 × 800 and tablet 1024 × 768:

- [ ] Before and after screenshots: today's layout and two new seeds of the same Surts smedja stop, from inside the game at player scale.
- [ ] Recognition: show players screenshots of stops with the HUD hidden. They can name the chapter and say whether two pictures are the same run.
- [ ] Two Surt runs back to back, solo with the Hirdmannen and as a pair. Players say the second felt different and can say how. Nobody gets lost, everyone reaches the exit runes, and nobody needs an adult to find the way.
- [ ] Each atmosphere: every telegraph, rune and health bar is readable. Reduced motion turns particles off.
- [ ] The survivor: a first-time pair notices it and tries the rescue without coaching, or ignores it with no cost (same bar as plan 3's §3.3 pilot).

## 6.7 Decision points and later steps

**After the Surts smedja kit (PR 5)**, before wiring the other eight kits in Phase B, check that:
- the in-game checks above pass,
- players notice the difference between two runs without being told, and
- time to boss and wins stay inside the bands.

If players notice layout and terrain but not atmosphere or story, rework the story and atmosphere engines (PRs 6 and 7) before finalising those options for the other eight chapters.

**Before filling in the other eight chapters**, these must be shared, not copied: the generator and validator, the stream split, the roll storage, the placement rules for camp, guard and aftermath, the survivor lifecycle and the client's look handling. Only kits, art and Swedish copy should be per chapter.

**Later**:
- Tide that changes during a stop (Havsormens tempel's "regroup before the water returns" from plan 3 §3.4), using `terrain` messages.
- More options per roll.
- Atmosphere that affects play (fog shortening monster sight, as the `dimma` modifier does) after the cosmetic version is tested.
- The other room interactions from plan 3 §3.4 (braziers, lava channels, minecart tracks) as story or terrain options.

## 6.8 Risks

- **Seed drift.** Any change to `planStop`'s main stream changes existing seeds' packs. PR 1's snapshot test catches it.
- **Readability in darkness and fog.** Keep every combat signal above the atmosphere layer, and test the darkest option per chapter on a tablet.
- **Bots and pathing.** Shaped rooms, bridges and blockers are new for `runbot.ts`. The validator checks reachability, but only bot runs show stalls.
- **Art volume.** 18 landmarks plus props per chapter is most of the cost. Ship each chapter with generic props first if its landmarks are late, but never without its hazard and room shapes.
- **All chapters at once.** Without flags, an engine PR reaches all nine chapters at once. The validator and bot replays run for all nine before every merge, and each kit PR's in-game check covers its chapter's darkest and most hazardous option.
- **Base kits for a while.** Until its kit PR lands, a chapter varies in layout and story but has no hazards. That is less than the goal, but never broken.
- **Gate shortcuts.** A loop plan, hazard or bridge must not open a way around the gate (rule 2).

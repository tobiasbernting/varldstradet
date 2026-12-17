# 5 · Dungeon layouts and run variety

[Roadmap](../PLAN.md) · [Shipped rules](../DESIGN.md) · [Routes and encounters](03-routes-and-encounters.md)

Players find the caves similar and sparse from inside the game. Two runs of the same chapter in a row should look and play differently at every stop. Each chapter should still be recognisable at a glance. This plan covers all nine chapters. The new generator replaces today's layout generation for every stop kind. Nothing runs in parallel and nothing falls back to the old layouts. Surts smedja is the first chapter checked in each phase, and all nine switch over together.

The evidence is the player's own feedback. Save data shows campaign progress and little repeat play for one hero, but it cannot say why rooms feel repetitive. The concept page ([Dungeon layouts: unique runs, nine styles](https://claude.ai/artifact/LaRfZW3U3TB1wkEEbMFGrP), private until shared) draws the proposed rules for all nine chapters with simple shapes, not the game's renderer. Use it as the reference for what each roll changes.

## 5.1 Starting point

- `generateRun` plans every stop when the run starts ([runmap.ts](../packages/shared/src/runmap.ts)). `buildStop` builds one stop's 64 × 64 map with `buildDungeon` ([sagamap.ts](../packages/shared/src/sagamap.ts)) when the party walks in.
- Flock, Stark vakt and Skatt pick one of the seven `ZONE_TEMPLATES` at random, whatever the chapter (`planStop`, `runmap.ts:373`). The templates are named after terrain types (skog, trask, berg, strand, svamp, is, vulkan), so Surts smedja can get the "is" layout. Vilosten, Köpman, Händelse, Mellanboss and Boss always use the fixed `REST_STOP`, `MINI_STOP` and `BOSS_STOP` layouts, flipped at random.
- Rooms are rectangles. Corridors are three tiles wide and routed around every other room, so no corridor can skip a gate. Walls are `saga_wall` objects in the chapter's `wall` variant. Torches sit on each room's top row and four decor objects along its sides.
- Monster groups are lined up evenly along the middle of each room's long side (`sagamap.ts:364`). They stand in the same place in every room shape.
- Most of a chapter's identity is floor terrain, wall variant, ambient light (`DUNGEONS[id].ambient`, read by [lighting.ts](../packages/clientljs/src/lighting.ts)), four decor kinds and its monsters.
- Hazard terrain already blocks movement: `water`, `lava`, `basalt` and `space` are in `WALL_TERRAIN` ([types.ts](../packages/shared/src/types.ts)). Walkable `ice`, `snow`, `ash`, `mud`, `moss`, `sand`, `rail`, `forge` and `bifrost` exist. A per-tile `terrain` message already exists in [protocol.ts](../packages/shared/src/protocol.ts), so a stop's ground can change while it is played.
- A stop already carries a weather kind (`fog` or `cloudy`, `planStop`), and the client draws `rain`, `snow`, `hail`, `storm` and `fog` ([weather.ts](../packages/clientljs/src/weather.ts)).

## 5.2 The model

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

`planStop`'s main stream also draws the pack counts (`n(range)`). If the template pick goes away, keep one throwaway draw in its place, or the pack counts of every existing seed shift. Decide this in phase 0 and record it in the seed regression test.

### Never the same as last run

Store the three options of each hero's last run per chapter next to the hero's cleared chapters, which `runsim.ts:689` reads as `clears`. When a run starts, roll each option from the seed among the two that differ from the starting hero's last run. Then write the result to every hero in the party. A replay rolls the same way, so it differs too. Bots and Hirdmannen never count.

### Where code goes

- `packages/shared/src/kits.ts` (new): the nine chapter kits as data. Swedish names go in `sv.ts`.
- `packages/shared/src/stoplayout.ts` (new): the layout generator and its checks, pure functions from (seed, node, kit, rolls) to a stop definition. `planStop` calls it for every stop kind and keeps the pack tables, required packs, gates and modifiers as they are.
- `SagaRoom` gains an optional shape (rect, oval, octagon, cross, cave, gallery) and pack spots. `StopPlan` gains the stop's terrain features (hazard tiles, bridges, landmark, props) and its look (`terrain`, `atmosphere`, `story` option indexes).
- `buildDungeon` carves shaped rooms and draws the features. Its walls, gates, rest stones, chests and bosses keep working as now. The hand-made saga dungeons outside runs are fixed content, not a second generator, and keep building through it.
- Removed: `ZONE_TEMPLATES`, `RUN_BIOMES`, `REST_STOP`, `MINI_STOP`, `BOSS_STOP` and the stop's `layout` field, once nothing reads them.
- The client reads the stop's look for ambient light, weather and particles (`lighting.ts`, `weather.ts`, `view.ts`).

## 5.3 Rules every generated stop must keep

These are the checks a stop must pass before it is accepted. A failing stop is regenerated: first from the next terrain or story stream, so the rooms stay, then from the next layout stream. There is no fallback layout. The test suite must show that every stop of every chapter, roll combination and test seed passes within a few tries, and must record the worst case.

1. From the start, every required pack spot, the rest stone, the shop or event spot, the boss and every exit rune can be reached on foot. Check this for a solo player, a bot and the Hirdmannen, which all use the same collision.
2. With the gate closed, the exit room cannot be reached. With it open, it can. This is the existing "no shortcut past the gate" rule. A room plan with two ways through may only join rooms before the gate.
3. Corridors and bridges are at least three tiles wide. No blocker, prop or hazard stands within two tiles of a corridor mouth, a rune or the spawn point.
4. Hazards never cut off the only way. Every hazard band that crosses a path gets a bridge.
5. A boss and mid-boss hall keeps an open floor at least the size of today's hall, so telegraphs and Guldringen fit.
6. Pack counts, sizes, species, roles and stars are exactly what the current tables and streams give. Only positions change.
7. No two stops in a row in a run share a room plan. Every stop's walkable tiles differ from the same stop in the run before.
8. Same seed and same rolls give the same stop on the server and in every client.

## 5.4 Phases

There are no feature flags. Each phase replaces what it covers for all nine chapters at once, so every chapter needs at least a basic kit before phase 1 lands: room shapes, hazard and three options per roll. Surts smedja is built and checked first in each phase; the other eight follow before the phase merges. Landmarks and chapter-specific props may ship later with generic stand-ins, as long as each chapter has its own hazard and room shapes.

### Phase 0 · Groundwork, no visible change

- [ ] Split the layout from `planStop` into `stoplayout.ts`. It should still produce today's templates and fixed layouts. Add a snapshot test: seeds 1–50 for all nine chapters give byte-identical stops before and after. The snapshot only guards this move. Phase 1 replaces it on purpose, because existing seeds will give new maps. Runs live in server memory only (`game.ts`), so a deploy already ends every run in progress.
- [ ] Add the streams and the stop's look fields. Settle the pack-count draw (5.2) and document the choice.
- [ ] Write the checks in 5.3 as a reusable validator, and run it on today's layouts as the baseline.

### Phase 1 · Shaped rooms and room plans, all stop kinds

- [ ] Room plans: straight run, zigzag, U-bend, descent, diagonal, hub and loop (two ways, before the gate only). Deal them from a per-run shuffled deck.
- [ ] Room shapes per chapter (table in 5.5). Carve them in `buildDungeon`. Move torches and decor to the shape's real edges instead of the rectangle's top row and sides.
- [ ] Generate every stop kind this way: Flock, Stark vakt, Skatt, Vilosten, Köpman, Händelse, Mellanboss and Boss. Keep the ten rows, the stop kinds and the room roles (start, packs, rest, glade, hall, exit) exactly as now.
- [ ] Place one landmark in each stop's main room: the hall, otherwise the rest or glade room, otherwise the last pack room. Alternate the chapter's two landmarks through the run. A landmark is a blocking 4 × 4 object with its own light.
- [ ] Pack spots inside the shaped rooms, spaced and clear of the mouths (story comes in phase 3).
- [ ] Delete the old templates and fixed layouts. Replace the template assertions in `run.test.ts` (about lines 330–441) and the stop signature in `run.bots.test.ts:77` with the validator. Rerun `route-sweep.ts`: pack counts must not change.

### Phase 2 · Terrain roll

- [ ] Hazard bands and pools from the chapter's terrain option, with bridges wherever a band crosses a path.
- [ ] Blockers inside rooms (pillars, crystals, beams, trees, coral, mirrors) and floor patches (ice, crust, drifts).
- [ ] New ground where nothing fits: a blocking `chasm` (Frost, Helheim, Fenrisklyftan) and bridge looks (wood, iron, bone, stone causeway, rainbow). Reuse existing terrain everywhere else: `lava`, `water`, `forge` for cooled crust, `ice`, `sand` for tide flats, `rail`, `bifrost`.
- [ ] Havsormens tempel's tide is a whole-run option first (Högvatten / Lågvatten). Changing the tide during a stop with `terrain` messages is a later step (5.7).

### Phase 3 · Story roll

- [ ] Three placement rules shared by all chapters:
  - **Camp**: each pack room gets one fire, and its packs stand around it.
  - **Guard**: packs stand at the room's doorways, with barricades beside them, never on the path.
  - **Aftermath**: packs are scattered among wreckage. One stop per run (a pack stop on row 1, 2, 6 or 7) has a survivor.
- [ ] Props: fire (gives light), barricade (does not block movement), wreck, survivor. Each chapter has its own look.
- [ ] Survivor: an optional rescue that reuses the Frost rescue lifecycle ([frostrescue.ts](../packages/shared/src/frostrescue.ts)). It follows the [event rules](../CONTRIBUTING.md): free to ignore, one payout, no penalty for skipping or failing, and safe if the target disappears. Frostjättens borg's aftermath story is the existing Frost rescue.
- [ ] Monster sight and leash work as now. A camp or guard group only changes where a fight starts.

### Phase 4 · Atmosphere roll

- [ ] Send the atmosphere option with the stop. On the client, scale the chapter's ambient light and lamp reach, and set fog, tint and particles.
- [ ] Reuse the existing `snow`, `rain`, `storm` and `fog` weather. Add ash with embers, spores, motes, dust, glints, stars and aurora.
- [ ] Keep it cosmetic at first. Boss and monster marks, Guldringen, runes and health bars stay drawn above fog and darkness at full contrast. A dark option never hides a telegraph.
- [ ] Respect reduced motion and the effects preference ([fxprefs.ts](../packages/client/src/fxprefs.ts)): particles off, fog as a still layer.

### Phase 5 · Chapter art and the second pass

- [ ] Replace the generic stand-ins with each chapter's own landmarks and props (5.5), and tune its kit after the acceptance checks in 5.6.
- [ ] Update DESIGN.md §2.1–2.4 as each phase merges, since the shipped rules change for every chapter at once.

## 5.5 Chapter kits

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

## 5.6 Acceptance checks

**Automated**, for every chapter, all 27 roll combinations, at least 200 seeds and every stop:

- [ ] The rules in 5.3 hold. The concept generator passed the reachability part for 810 stops (9 chapters × 9 terrain and story combinations × 10 stops). Repeat it in the real generator.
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

## 5.7 Decision points and later steps

**After Surts smedja is built in each phase**, before the other eight are filled in and the phase merges, check that:
- the in-game checks above pass,
- players notice the difference between two runs without being told, and
- time to boss and wins stay inside the bands.

If players notice layout and terrain but not atmosphere or story, merge phases 1 and 2 first and rework phases 3 and 4 before they land.

**Before filling in the other eight chapters**, these must be shared, not copied: the generator and validator, the stream split, the roll storage, the placement rules for camp, guard and aftermath, the survivor lifecycle and the client's look handling. Only kits, art and Swedish copy should be per chapter.

**Later**:
- Tide that changes during a stop (Havsormens tempel's "regroup before the water returns" from plan 3 §3.4), using `terrain` messages.
- More options per roll.
- Atmosphere that affects play (fog shortening monster sight, as the `dimma` modifier does) after the cosmetic version is tested.
- The other room interactions from plan 3 §3.4 (braziers, lava channels, minecart tracks) as story or terrain options.

## 5.8 Risks

- **Seed drift.** Any change to `planStop`'s main stream changes existing seeds' packs. Phase 0's snapshot test catches it.
- **Readability in darkness and fog.** Keep every combat signal above the atmosphere layer, and test the darkest option per chapter on a tablet.
- **Bots and pathing.** Shaped rooms, bridges and blockers are new for `runbot.ts`. The validator checks reachability, but only bot runs show stalls.
- **Art volume.** 18 landmarks plus props per chapter is most of the cost. Ship each chapter with generic props first if its landmarks are late, but never without its hazard and room shapes.
- **All chapters at once.** Without flags, a weak kit in one chapter ships with the rest. The automated checks in 5.6 run for all nine before each merge, and the in-game checks cover at least the darkest and most hazardous option of each chapter.
- **Gate shortcuts.** A loop plan, hazard or bridge must not open a way around the gate (rule 2).

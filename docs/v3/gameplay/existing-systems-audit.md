# Gameplay audit | What survives v2?

**Planning evidence, Astra Gameplay.** The classifications below are recommendations about specific responsibilities. Reusable means preserve the rule and its tests, adaptable means change its assumptions, replaceable means redesign the mechanism, and obsolete means exclude it from the v3 campaign. None implies a source port or removal from v2.

## Evidence and limits

- Read the [World Vision](https://github.com/tobiasbernting/varldstradet/blob/138ea92705/illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf) first. Sections 01–15 describe a concept for review. The [playtest](https://github.com/tobiasbernting/varldstradet/blob/75f5fc804a/illustrated/v2/playtest/5b9ff15/Review.md) reports one informed adult run at 5b9ff15 with touch emulation. It cannot establish child usability or current defect status.
- Baseline is [v2/wow-lite at 75f5fc804a](https://github.com/tobiasbernting/varldstradet/tree/75f5fc804a/packages/shared/src). Paths below start in that shared source directory unless prefixed with packages/. Source inspection and eight passing Midgård tests on the baseline. No play session, runtime benchmark or save import.
- Compared main fbe4c05 and docs/latest-gameplay-plans 31cf349 (earlier run plans), astra/ui-content f460583 (including plans/astra-findings.md) and art/v2-world 138ea92. The four gameplay, art-ui, direction and engine planning refs initially resolved to 75f5fc8 with no v3 documents there. A branch name does not establish approval. See [review dependencies](https://github.com/tobiasbernting/varldstradet/issues/177).

## Confirmed behaviour and recommended disposition

| Responsibility | Evidence at the baseline | Disposition and reason |
|---|---|---|
| Creation and permanent class | packages/server/src/game.ts createHero accepts appearance, emblem and a retry key. sagasim.ts chooseClass refuses a second class. | **Reusable** identity invariant and duplicate-request cases. Preserve preview before commitment and separate hero saves. |
| Level and advancement | saga.ts XP_LEVELS has 20 thresholds ending at 7,800. mobXp and mobSight fall to zero five levels below. sagasim.ts ensureLevelRewards revisits missed grants. | **Adaptable** threshold lookup and catch-up. Replace the curve and combat-heavy award mix for 60 levels and mixed parties. |
| Combat and cooldowns | saga.ts SPELLS and sagasim.ts castSpell check class, down/freeze, pips, per-spell and shared timers with reaction exceptions. pickMob and inZone use planar geometry. | **Adaptable** timing and resources. Replace spatial tests to prevent strikes through floors. |
| Weapons, armour, equipment | saga.ts GEAR_SLOTS lists weapon, offhand and amulet. BASE_ARMOR is flat. Shirts include cosmetic rewards. sagasim.ts ensureGear and equipGear handle loadout. | **Adaptable** item identity and mandatory weapon. A visible shirt does not establish an armour progression system. Define effects independently of appearance. |
| Enemies and encounters | sagasim.ts pull, chooseTarget, stepTowards, startCast and resetMob implement threat, movement, warnings and reset. | **Adaptable** threat and warning phases. Navigation, sound investigation and disengagement need routes around vertical obstacles. |
| Narrative and credit | content/midgard/index.ts defines five village kills, three collections and 18 kill entries via trail. sagasim.ts questState, questCount and questCredit use predecessor, counters, inventory and location. | **Replaceable** as the story model. Keep Swedish text, IDs and optional hunts. A counter cannot represent a clue remembered after giving away its source. |
| Exploration | zones.ts defines Midgård 160 × 128 and Jotunheim 128 × 128 with a pass and roost travel. | **Replaceable** tile topology. Preserve named destinations, then measure walking routes, crossings and recognisable views in 3D. |
| Objects | sagasim.ts sagaAct branches on exit, chest, rest, gate and plate and can fall through to attack. | **Replaceable** dispatch. Explicit verbs, state and reset rules allow the same winch in a rescue and a puzzle without accidental attacks. |
| NPC behaviour | sim.ts tickNpcs uses routineTarget, world time and a nearby player to pause and face. | **Adaptable** routines. Add service availability, event detours, escort interruption and recovery when a path closes. |
| Dynamic events | weather.ts shares changing weather. events.ts models run choices, votes and merchant outcomes. | **Adaptable** weather and choice outcomes. Run votes are **obsolete** as a simulation of a flood that proceeds while ignored. |
| Family play | sagasim.ts partyOf and mobDown share open-zone credit by threat or ten-tile proximity. protocol.ts carries marks and votes. | **Adaptable** shared participation. Distance misses a helper operating a remote sluice and can include a bystander upstairs. |
| Dungeons, bosses, raids | sagamap.ts builds corridors and gates, sagasim.ts mobDown drives boss outcomes. run.ts and runsim.ts describe separate run progression. | **Replaceable** gated layout and defeat-only victory. Mandatory stop selection is **obsolete** here. Retain warning patterns. No verified equivalent of three checkpointed story raids in these paths. |
| Loot, craft and economy | sagasim.ts rollLoot, inventory.ts, data.ts item prices and events.ts run shop provide separate pieces. The Recipes section in data.ts is empty. | **Adaptable** inventory and loot. Treat a persistent recipe economy as unproven. Run currency and prices cannot establish campaign balance. |
| Down, recovery and restart | sagasim.ts standUp, tickSaga and rejoinSaga use timers, wipe state and sagamap.ts sagaCheckpoint. | **Adaptable** short retry. Replace room indices with safe anchors and explicit encounter reset boundaries. |
| Lasting change | saga.ts SagaProgress tracks hero progress. packages/server/src/db/store.ts excludes saga and zone areas from area saves. | **Replaceable** for lasting geography. Rebuild routes and services from durable outcomes. A live open gate alone is insufficient. |

## Why the first hour matters

Torun could choose leads and see the net repaired, yet the book showed four kill/drop goals together. A side room yielded useful potions and the first boss opened a gate, while finding the earned cloak proved difficult and returning through emptied rooms took roughly four minutes including capture overhead. Preserve those successful local effects. Test new adventures for different actions, independent entrances, recognisable routes home and a changed service on return. A larger map alone cannot prove any of these.

The campaign.test.ts under content/midgard exercises drops and credit while bypassing travel and survival. Retain this distinction in [roadmap checks](gameplay-roadmap.md). Issues #162, #168, #170, #172 and #173 record related v2 work, not v3 acceptance.

# Björn on the crab beach

[Build 79aa7f65c6474f5fae023289ba7b3ace8d45e244](https://github.com/tobiasbernting/varldstradet/commit/79aa7f65c6474f5fae023289ba7b3ace8d45e244) · Chromium, 1024 × 768 touch emulation, keyboard combat and roster return, pnpm illustrated with a disposable save. Developer positioning and level selection shortened travel.

## Integration · P2 · #170

**Observed.** The five-level rule works. The blanket expectation that a level-six hero can pass every beach crab safely fails because the beach includes level-two camps.

1. As a level-one warrior, accept Ylva's rescue. Attack the net crab with touch targeting and keyboard abilities. It paid 5 XP and the quest paid 40 XP and a splinter.
2. Accept the beach hunt. Set level six using the level fixture. At (63.5,12.5) the level-one crab stayed passive. Deliberately kill it. Björn reached 1/4 and remained at the level-six threshold of 660 XP. Rest and resume from the roster. The credit, axe, XP and splinter persisted.
3. Stand two tiles east of the level-two crab at (94.5,13.5) without targeting it. It initiated combat. The resulting kill brought Björn to 2/4 and 663 XP.
4. Go back to the first camp after respawn. The level-one crab stayed idle one tile away. Attack it. Progress advanced to 3/4 with XP unchanged at 663.

![First kill](kill49.jpg)

![Ylva's reward](reward.jpg)

![Resume with beach credit](resumed.jpg)

![Second beach camp initiates combat](after.jpg)

**Independent simulation.** Seed 1337, fresh warrior per check, 50 ms ticks approaching from the east in quarter-tile increments. These are measured first pulls on that path, not universal radii.

| Hero | Monster | First pull in tiles | XP from kill |
|---|---|---:|---:|
| 1 | Crab 1 | 3.75 | 5 |
| 1 | Wolf 2 | 6 | Unmeasured |
| 6 | Crab 1 | None | 0 |
| 6 | Crab 2 | 2.5 | 3 |
| 7 | Crab 2 | None | 0 |

**Decision for Opus.** Preserve the five-level rule and variety along the coast. Specify level six for the first camp and level seven for a fully safe beach. Add an explicit level-two boundary regression for hero levels six and seven. Keep quest credit independent of combat XP. All 20 Midgård and zone tests passed. Wolf distances were simulated. Jotunheim balancing and multiplayer were outside this pass.

## Integration · P2 · The first crab disappears under the trees

**Observed.** Approach the hunt marker from the east and stop at (64.5,12.5). The client located a live level-one crab one tile to the left of Björn. Both silhouettes were difficult to pick out under several overlapping crowns. I used the client's projected coordinates to select it. The second beach is legible by comparison.

![Idle crab one tile left of Björn](canopy.jpg)

![After the third hunt kill](kill62.jpg)

**Fix and acceptance.** Keep the first beach spawn and its approach clear of canopy footprints, or fade the full overlapping cluster over heroes and selectable targets. Preserve the shoreline. Check the respawn, idle and combat at tablet zoom in both light and shadow. The player should see and tap the shell without knowing its coordinates.

## Art audit

Runtime samples returned empty missing lists. The art index matched the game index byte for byte. [Missing art](https://github.com/tobiasbernting/varldstradet/blob/a709510/illustrated/v2/missing-art.md) has no new asset request compared to [Art delivery](../../Art-delivery.md). The canopy finding concerns placement and rendering.

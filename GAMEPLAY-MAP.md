# Sagan om Världsträdet · browser gameplay review

Reviewed main at `e85d105`. LittleJS renders the world, the DOM client handles interaction, and the shared simulation runs the rules. This replaces the earlier Godot analysis. The old solo results and farm progression no longer apply.

## Player journey

| Moment | What players decide | What changes |
|---|---|---|
| Gården | Meet Sigrun, choose a class, visit the kennel, wardrobe, house and tree | Previously cleared dungeons and the next chapter are available. Levels and clothing carry identity, without combat stats. |
| Färdporten | Pick dungeon, difficulty, class, pet, dish and available horn power. Accept or decline Hirdmannen where offered. | Up to four human players in current code. Nearby eligible heroes within six tiles are included automatically. |
| Row 1 | Flock. Move, pick targets, use abilities, stay out of red marks, regroup in gold when it appears. | Learn the class. Win a personal rune choice. |
| Rows 2–4 | Vote by standing on floor runes. Pick fights, treasure, events, Bram's shop or rest. Row 4 always offers reachable rest. | Personal builds diverge. Hacksilver is shared. Rest heals everyone, then each can heal further or sharpen a rune. |
| Row 5 | Defeat the miniboss and specialize. | Each hero picks a path. Party also gains a shared rune. |
| Rows 6–8 | Test the new build. Strong guards can appear from row 3 on Medel and above. Row 8 offers rest. | Decide how much risk and spending the party wants before the boss. |
| Rows 9–10 | Guaranteed rest, then final encounter. | Collect individual loot. On victory, up to 90 seconds before automatic return. |
| Home | Plant sagafrön, display trophies, customize heroes, pets and homes, choose next chapter or replay. | Earned rewards persist. Every 12 leftover hacksilver grants one extra seed per remaining player. Run builds reset. |

Protect the split between personal runes and shared navigation. Family members can build different heroes while still discussing where to go. The rotating Stigfinnare already resolves route ties. [Event votes](packages/shared/src/runsim.ts#L1116) still favor the first tied vote. Use the same visible tie-breaker there.

## First release — make the first session easier to understand

### 1. Recommend Lätt at first launch

[The arch](packages/client/src/ui/run.ts#L131) initializes to [Medel](packages/shared/src/run.ts#L60). For a new hero, preselect Lätt and show Mycket lätt beside it as the most forgiving option. Remember deliberate choices per hero within parent caps. Collapse eight locked dungeon tiles behind “Visa hela sagan” until another dungeon unlocks. Keep party, difficulty and Start together above the fold.

![First arch at 1024 × 768 with Medel selected](gameplay-review/run-1024x768-arch.png)

Add **Redo** on each portrait. Proximity invites the hero. Only ready players should count toward [capacity and difficulty caps](packages/shared/src/runsim.ts#L640). Keep late join and Gå hem. Test with a capped sibling standing nearby who wants to stay in the lobby.

### 2. Give the first combat lesson clear space

At 0:05, the meal explanation obscures both the objective and targeting instructions. Queue Hugin behind the [message lane](packages/client/src/ui/lane.ts). Show one goal until the player acts. Move the dish reminder to its icon. Save [tips](packages/client/src/ui/hugin.ts#L22) per hero, class-specific tips per class, accessibility settings per device.

![Hugin covering first combat instructions](gameplay-review/run-1024x768-run-hud.png)

Acceptance test — a second sibling on the same tablet sees their own introduction. No bubble covers the current objective, even at enlarged text.

### 3. Make holding to mark safe

[Playfield](packages/clientljs/src/view.ts#L310) starts targeting on press before a long hold can mark. [Joystick side](packages/client/src/ui/hud.ts#L251) stops treating a press as a tap at 350 ms, while the default hold needs 450 ms. A stationary 400 ms press can do nothing there. Use one gesture recognizer. Show immediate selection feedback, commit tap on release, mark once on hold and cancel on drag. Test both sides, left-handed layout and every hold setting. A mark alone should leave a waiting group asleep.

## Level design — make route votes meaningful

**Show what differs at a fork.** The [comparison](packages/client/src/ui/run.ts#L518) checks stop kinds up to three steps ahead. In 9,000 plans per difficulty across all nine dungeons, 2,666 Mycket lätt and 1,752 Medel plans contained at least one fork eligible for “=”. These are available forks, not recorded player visits.

Draugkryptan, Mycket lätt, seed 1, node 2 offers two Flock stops with the same onward destinations. Node 4 has five packs and 19 monsters. Node 5 has four packs and 14. Replace “=” with four versus five group icons and one distinguishing threat or reward. Avoid implying that fewer enemies always means easier combat.

**Connect Vulkan's two branches.** The [current builder](packages/shared/src/runmap.ts#L369) removes the old side and rest rooms. On Medel, Draug seed 1 node 7 requires both branches, but only A reaches the exit directly.

```text
Today                     Proposed
        A → gate                   A → gate
start ↗                    start ↗ ↕
      ↘ B                        ↘ B
```

Add the A–B link [1,2] to this layout. A temporary pathfinding check on seed/node pairs 1/7, 2/1, 3/10 and 6/16 covered all four mirrors. Room-center travel fell from 62–63 to 36–37 tiles. The gate still blocked the exit until opened. Add one illuminated symbol per cleared branch at the fork.

**Use row 6 to teach the new path.** Offer one optional encounter immediately after specialization. Reuse the three-wave structure of Skogen rör sig. Preview a safe demonstration, combine it with one familiar group, then let the party use it under pressure. For Frost, let players free a frozen ally before Rimtursen uses the mechanic. Give solo players an NPC target. Keep the regular route available.

## Shared money and rewards

At Bram, preview the effect of personal purchases on the shared balance. With 120 silver, a 90-silver rare rune leaves 30. If the run ended there, each hero would receive two bonus seeds instead of ten. Example copy — **Bara du · 120 → 30 silver · Om ni går hem nu får alla 2 frön var.** Show the final conversion on the summary. [Prices](packages/shared/src/events.ts#L112) · [Payout](packages/shared/src/runsim.ts#L1692)

## Evidence and limits

Built a clean archive of the revision and ran the repository's [Chromium audit](packages/client/scripts/a11y-audit.cjs) against a local in-memory server. 31 scenes at 1024 × 768 with touch emulation and developer jumps. Four spacing flags at the sticky arch boundaries need hit testing. Six contrast flags covered kennel help, loot names and equip buttons. No undersized targets, tiny text or missing names reported among measured elements. Some scenes measured only one target. This does not certify accessibility.

[Bot harness](packages/shared/src/runplay.ts), Draugkryptan, hero level 1, seeds 7–12, default companions, no explicit pet, 60 simulated minutes maximum. Six setups — each class solo, Krigare + Magiker, Väktare + Helare + Magiker.

| Standard game | Wins | Winning time range |
|---|---:|---:|
| Mycket lätt, kid7 | 36/36 | 18.8–29.0 min |
| Lätt, clumsy | 36/36 | 16.8–26.4 min |
| Medel, careful | 36/36 | 10.2–22.1 min |

Generated stops (dungeon layouts PR 3, a deliberate pacing change). Same harness, setups and seeds, before and after the room generator replaced the fixed templates; no stalls and no wipes in either.

| Standard game | Wins before | Wins after | Mean time before | Mean time after | Winning range after |
|---|---:|---:|---:|---:|---:|
| Mycket lätt, kid7 | 36/36 | 36/36 | 22.3 min | 19.1 min (−14 %) | 15.5–22.4 min |
| Lätt, clumsy | 36/36 | 36/36 | 21.2 min | 18.5 min (−13 %) | 15.0–22.2 min |
| Medel, careful | 36/36 | 36/36 | 13.7 min | 13.6 min | 9.5–23.1 min |

Why faster: the corridors are shorter. Summed Manhattan distance between the rooms of a stop, over 60 seeds × 9 chapters at level 0, fell from 70.4 to 57.8 tiles (−18 %) with the same number of rooms; room area went up slightly (473 to 516 tiles). Walking dominates the two easy levels, fighting dominates Medel, so only the easy levels move. Pack counts and monsters are unchanged. Packs stand at least 3.5 tiles apart (the old rooms had them about 3 to 3.75 apart); at 5 tiles the Medel and Svår bands broke, which is why it is not wider.

Story placement (dungeon layouts PR 6: camps, guards and aftermaths place the packs). Same harness, setups and seeds, main before and the PR after; no stalls and no wipes in either.

| Standard game | Wins before | Wins after | Mean time before | Mean time after | Winning range after | Boss reached, mean after |
|---|---:|---:|---:|---:|---:|---:|
| Mycket lätt, kid7 | 36/36 | 36/36 | 19.1 min | 19.9 min (+4 %) | 15.7–24.1 min | 18.3 min |
| Lätt, clumsy | 36/36 | 36/36 | 18.5 min | 18.7 min | 15.0–22.8 min | 16.9 min |
| Medel, careful | 36/36 | 36/36 | 13.6 min | 13.9 min | 10.3–21.5 min | 11.1 min |

Svår, careful Krigare + Magiker over seeds 1–48: main 35 wins, the PR 36 (an earlier version that spread guards over every doorway won 41, which broke the Svår band; guards now hold one doorway together).

Surts smedja's own kit (dungeon layouts PR 5: shapes, terrain, landmarks). Same six setups and seeds 7–12, heroes at level 3 with Draugkryptan and Frostjättens borg cleared, main before and the PR after; no stalls and no wipes in either.

| Standard game | Wins before | Wins after | Mean time before | Mean time after | Winning range after | Boss reached, mean after |
|---|---:|---:|---:|---:|---:|---:|
| Mycket lätt, kid7 | 36/36 | 36/36 | 21.4 min | 21.8 min (+2 %) | 17.9–26.7 min | 19.7 min |
| Lätt, clumsy | 36/36 | 36/36 | 21.7 min | 23.0 min (+6 %) | 17.4–29.8 min | 20.4 min |
| Medel, careful | 36/36 | 36/36 | 22.0 min | 22.5 min (+2 %) | 14.2–45.2 min | 18.4 min |

Every chapter's own kit (dungeon layouts Phase B: Draugkryptan now draws terrain, pillars, flooded halls or rockfalls). Same harness, setups and seeds 7–12, main before and the PR after, both measured the same day; no stalls and no wipes in either.

| Standard game | Wins before | Wins after | Mean time before | Mean time after | Winning range after | Boss reached, mean after |
|---|---:|---:|---:|---:|---:|---:|
| Mycket lätt, kid7 | 36/36 | 36/36 | 21.4 min | 22.4 min (+5 %) | 16.9–28.9 min | 19.1 min |
| Lätt, clumsy | 36/36 | 36/36 | 20.2 min | 22.0 min (+9 %) | 16.7–24.9 min | 18.6 min |
| Medel, careful | 36/36 | 36/36 | 15.4 min | 15.9 min (+3 %) | 11.9–25.3 min | 11.5 min |

Matched comparison using the clumsy bot, solo Krigare, duo and trio above. Same six seeds. First two rows use shipped rules. Last two changed only the in-memory simulation.

| Rules | Solo | Duo | Trio | Total wins |
|---|---:|---:|---:|---:|
| Lätt | 6/6 | 6/6 | 6/6 | 18/18 |
| Medel | 0/6 | 0/6 | 1/6 | 1/18 |
| Medel with mark damage set to 32% | 0/6 | 1/6 | 6/6 | 7/18 |
| Medel with 20% mark damage and 1.4× warning duration | 5/6 | 6/6 | 6/6 | 17/18 |

162 runs total, including the reused Lätt subset. The last variant's wins took 26.5–34.2 minutes. It changes two factors together. Bots skip much deliberation and the clumsy profile does not deliberately dodge normal warnings. These results support changing the initial recommendation and testing an optional assist. Keep Medel intact until real families try it.

Next playtest — watch an uncoached child start, mark a waiting enemy, explain a fork by pointing, and spend shared silver. Record accidental pulls, adult interventions, first-run length and whether the child can explain what they brought home.

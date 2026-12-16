# Gameplay review of the proposed changes

These captures and measurements cover the combined work in #57–64. The individual PRs are independent. Compare the [original arch](run-1024x768-arch.png) and [original HUD](run-1024x768-run-hud.png) with the captures below.

## First adventure

- [Arch](after/arch.png) and [large text](after/arch-1024-large.png). A new hero sees Lätt, the easier alternative and the party before Start. Opening “Visa hela sagan” showed all nine chapters. A repeated Start produced an invitation to join the player's own run. The server now ignores that repeat while retaining the invitation for a bystander.
- [Targeting](after/hud.png), [large text](after/hud-large.png) and [meal](after/dish.png). The touch prompt remained legible beside the companion and dog. The dish has its own 48 × 48 control. Moving the card below the cue fixed an overlap at large text. The open card can temporarily cover part of the character name in the world. The automation waited five seconds after the party appeared. Rendering on the test machine advanced the game clock beyond five seconds by capture time.
- [Hugin visible](after/run-1024x768-run-hugin.png) and [dismissed](after/run-1024x768-run-dismissed.png). Check that a player can select a target without adult help. Automated gesture tests cover independent fingers and press thresholds. Physical touch, controller use and switching siblings still need observation.
- [Kennel](after/run-1024x768-kennel.png) and [loot](after/run-1024x768-run-loot.png) had zero contrast flags in all three Chromium audits. Each viewport passed ten pointer checks across the scroll boundaries of the arch, including the sticky controls.

The [landscape](after/1024x768.json), [portrait](after/768x1024.json) and [compact](after/640x360.json) reports are from the first combined pass. They retain geometry warnings for clipped tiles, a zero gap next to the chapter disclosure, and contrast flags on the arch and two compact shop badges. The later portrait role label was darkened. A fresh 1024 × 768 arch check found 18 targets, no geometry warnings and one contrast warning on “Du”. Its specified foreground and background are #2b2419 and #e3d7b8. Recheck the compact shop badges on hardware.

## Playing together

The invitation tests exercise a capped bystander, a capped participant, a full party, stale replies, disconnect and expiry. In a two-device session, watch whether each player understands who is ready, who decides a tie and whether they can stay home.

At [Bram](after/run-1024x768-run-shop.png), ask each player to name the recipient and predict the bonus before buying. A 90-silver purchase from 120 leaves 30 and changes the per-hero bonus from ten to two. The bonus is included in the total. Check this explanation at home after a victory and a wipe.

## Seeded runs

[Draugkryptan results](draug.csv) use seeds 7–12 with level-one heroes and default companion behavior. Each full set covers four solo classes, Krigare + Magiker and Väktare + Helare + Magiker. Clumsy Medel covers solo Krigare and the two groups. Run makeParty with the indicated style, classes and seed, then playRun with the same seed, difficulty and a 3,600,000 ms limit. Times use the ninth node change for boss arrival and winMs or elapsed time for completion.

| Difficulty and style | Wins | Reached boss | Minutes to boss |
|---|---:|---:|---:|
| Mycket lätt · kid7 | 36/36 | 36 | 17.4–24.1 |
| Lätt · clumsy | 36/36 | 36 | 15.4–24.1 |
| Medel · careful | 36/36 | 36 | 7.8–16.5 |
| Medel · clumsy | 2/18 | 10 | 23.8–30.3 |

All 126 runs finished. The other 16 ended in wipes. This sample supports starting on Lätt. Keep Medel unchanged pending family observation.

Rotating tie decisions changed the Extrem reference pair's results. The accepted range for seeds 1–16 went from 3–6 to 3–7 wins. The Vulkan shortcut also changed medals. The single-button gold check keeps the 30% ceiling across cleared fights for seeds 1–12, expanded from 1–6. The speed comparison still uses six seeds. Review both changes when assessing difficulty.

## Routes and encounters

The route sweep checked 336,436 stops in 18,000 routes. Each difficulty had 67,895 eligible forks. Group counts differed at 52,197 on Mycket lätt and 49,409 on Medel. These counts describe the graph. The Vulkan checks include all four mirrors, travel between branches without the start room, gate access and both clear orders. A split-party playtest remains open.

[Frost comparison](frost.csv) uses the first six Mycket lätt seeds where the pilot can replace a flock. A level-three careful Krigare without a companion jumped to the same node in each pair. The ordinary stop took 32.8–51.6 seconds and paid 38–46 silver. The rescue took 29.0–35.0 seconds and paid 50. All twelve returned to route choice. This controlled comparison skips earlier progression and cannot establish player preference. The rescue was faster and more lucrative in every pair, which could make it the automatic choice. Keep it development-only and watch a first-time pair attempt the boss rescue without coaching before expanding.

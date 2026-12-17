# 4 · Rewards, discoveries and replay

[Roadmap](../PLAN.md) · [Shipped rules](../DESIGN.md)

These changes help a child playing Mycket lätt with an NPC or with family understand why routes change, what repeated boss victories give, and which rewards persist. They do not reduce difficulty.

## 4.1 Collection, shine and the next reward

- [x] Separate outfit pieces from shine, and preview the next dungeon reward using the same class priority as the award roll. Show the final missing piece, signature guarantee and wardrobe progress. See [#66](https://github.com/tobiasbernting/varldstradet/pull/66), [wardrobe](../packages/client/src/ui/looks.ts) and [reward rules](../packages/shared/src/looks.ts).
Each clear gives one missing piece if available and raises shine on previously owned pieces. A typical four-piece set is complete after four clears and fully shining after eight; Helheim has two sets, so collecting both takes longer. A signature weapon has a 10% chance per clear and is guaranteed by the eighth, on any difficulty. These looks are cosmetic; tree upgrades provide persistent power.
- [ ] Watch players explain the difference between a new piece and shine, and find the next reward without help.

## 4.2 A tip after a fall

- [x] Have Hugin choose one evidence-based lesson from boss health, recent mark damage or potion availability. See [#67](https://github.com/tobiasbernting/varldstradet/pull/67) and [tip selection](../packages/client/src/hugin.ts).
- [ ] Observe whether the tip is noticed and useful after a fall in solo and family play.

## 4.3 Treasure hunts and family goals

- [x] Save a validated wardrobe goal per hero, show nearby heroes' goals and the matching dungeon at Färdporten, and clear the goal when awarded. See [#68](https://github.com/tobiasbernting/varldstradet/pull/68), [treasure UI](../packages/client/src/ui/treasure.ts) and [server](../packages/server/src/game.ts).
- [ ] Try pinning and completing goals with siblings on one tablet and with a family on separate devices.

## 4.4 Illustrated adventure book

- [x] Group illustrated outfits, pets and signature collections by dungeon with undiscovered silhouettes and victory counts. Keep the collection collapsed until opened so the story remains accessible. See [#69](https://github.com/tobiasbernting/varldstradet/pull/69) and [book](../packages/client/src/ui/saga.ts).
- [ ] Watch a new reader find both the story and a missing discovery on a tablet.

## 4.5 Shuffled routes and replay rewards

- [x] Announce actual replay modifiers and seed bonus at low priority; show their effects and fixed boss landmarks on the map, and explain replay challenges when starting a cleared dungeon. See [#70](https://github.com/tobiasbernting/varldstradet/pull/70) and [run UI](../packages/client/src/ui/run.ts).
The ten-row route keeps the start on row 1, miniboss on row 5, rest on row 9 and boss on row 10. Replays add one to three seeded modifiers, each adding a 15% seed bonus. The boss base payout can decrease, so the bonus does not guarantee a larger total payout.
- [ ] Ask players why a familiar route changed, where the boss remains and how the modifier bonus works. Compare solo NPC and family play.

## 4.6 Victory discoveries shared with the party

- [x] Distinguish new looks, completed sets, shine and signature weapons; explain permanent rewards and run-only runes. Each hero's personal summary shows teammates' discoveries. See [#71](https://github.com/tobiasbernting/varldstradet/pull/71), [summary](../packages/client/src/ui/run.ts) and [server rewards](../packages/shared/src/runsim.ts).
- [ ] After repeated boss victories, ask each player which discoveries persist and which power lasts only for the run.

## Combined verification

At `ce76e68`, typecheck passed across five packages, as did 99 client tests, 77 focused shared tests and the duo summary test. Tablet Chromium at 1024 × 768 covered pinning through the arch, boss rewards and a replay map with a +15% bonus. These are automated and browser checks, not family or physical-device playtests. The original [release checks](../PLAN.md#release-checks) remain open, as does the development-only [Frost pilot](03-routes-and-encounters.md#33-pilot-one-optional-encounter-after-specialization).

# Browser gameplay implementation plan

**Status — gameplay changes merged; family and hardware playtests remain open.** See the [combined UX review and seed results](gameplay-review/implementation.md). Based on the [gameplay review](GAMEPLAY-MAP.md) of `e85d105`. [DESIGN.md](DESIGN.md) describes shipped rules. Update it as changes land.

| Order | Plan | First playable result | Depends on |
|---|---|---|---|
| 1 | [First adventure](plans/01-first-adventure.md) | A new player can start on Lätt, understand the first objective and mark a target safely. | Existing arch, Hugin and touch controls |
| 2 | [Playing together](plans/02-playing-together.md) | Each player chooses whether to join and can see the consequences of shared decisions. | Agree on arch layout with plan 1. Voting and shop work can start independently. |
| 3 | [Routes and encounters](plans/03-routes-and-encounters.md) | Forks communicate meaningful differences. Both Vulkan branches reconnect. | Geometry can ship independently. Reuse plan 2’s voting behavior for new events. |
| 4 | [Rewards, discoveries and replay](plans/04-rewards-and-replay.md) | Players can follow collection goals and understand repeated victories and changing routes. | Shipped; family and device checks remain. |
| 5 | [Less clutter, more saga](plans/05-ui-redesign.md) | The combat screen shows one route chip, one message and six illustrated numbered slots, with no function lost. | Function inventory first. V3 prototype as visual reference. |
| 6 | [Dungeon layouts and run variety](plans/06-dungeon-layouts.md) | Two Surts smedja runs in a row look and play differently at every stop, and each chapter is recognisable at a glance. | Reuses plan 3's Frost rescue lifecycle for the survivor story. Replaces the current generation for all nine chapters in one PR on base kits; each chapter's own kit follows in its own PR, Surts smedja first. |

The linked plans record shipped work and outstanding checks. Keep experiments isolated until their playtest criteria are met.

## Release checks

- [ ] Follow [CONTRIBUTING.md](CONTRIBUTING.md). Keep Swedish copy in `sv.ts`, gameplay decisions on the server and random choices reproducible from seeds.
- [ ] Run `pnpm typecheck`, affected package tests and the [browser build and accessibility audit](README.md#testing) for UI changes. Check touch, keyboard and gamepad. Verify actual scenes opened before trusting audit totals.
- [x] Replay Draugkryptan seeds 7–12 using the [review's bot setups](GAMEPLAY-MAP.md#evidence-and-limits) after changes to pacing or party composition. Record wins, time to boss and stalls. Keep existing balance bands unless a deliberate change is documented.
- [ ] Play with a new solo player and a mixed-experience pair on separate devices. Then switch heroes on the same tablet. Record where an adult intervenes, accidental actions, total time and whether players can point out their next objective and explain their rewards.
- [ ] Attach before/after screenshots or seed reproductions to the relevant change. Mark completed items and update the shipped design.

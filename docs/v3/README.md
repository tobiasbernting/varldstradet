# Sagan om Världsträdet v3

**Astra Director · Milestones 1–2 approved for a private browser prototype**

[Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) covers [P07 and the implementation handoffs](decisions/decision-log.md#p07--private-browser-prototype--19-december-2026). [Engine #185](https://github.com/tobiasbernting/varldstradet/issues/185) must verify isolation before development. The live v2 host is excluded.

A dead courier brings back a thirty-year-old letter. Follow her beneath the road, open a crossing and come home to a village that now has visitors. The first test of the game is whether a child can guide a parent back by a different route.

**Producer update · 19 December 2026.** Browser preferred, installation allowed for quality. Windows and Mac first, iPad and Android tablets before family testing. One household with 1–4 online players. Defer voice until after the family playtest. Use the existing v2 host only if capacity permits. These decisions supersede prior assumptions in discipline proposals.

**For Tobias** — [Decision on milestones 1–2](roadmap/approval-request.md) · [Production roadmap](roadmap/production-roadmap.md) · [Decisions and approval](roadmap/approval-gates.md) · [Acceptance tests](design/18-playtesting-and-acceptance.md)

**For the team** — [Milestones](roadmap/milestones.md) · [Dependencies and reviewed commits](roadmap/dependencies.md) · [Risks](roadmap/risks.md) · [Decision log](decisions/decision-log.md) · [Coordination issue](https://github.com/tobiasbernting/varldstradet/issues/178) · [Projects](https://github.com/tobiasbernting/varldstradet/projects)

## Authority and evidence

The [18-page vision](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf) and Tobias’s v3 brief supersede conflicting historical direction. The branch starts from [v2/wow-lite 75f5fc8](https://github.com/tobiasbernting/varldstradet/commit/75f5fc804a50a21dd3a6129847439250ac574566). The [main branch snapshot](https://github.com/tobiasbernting/varldstradet/tree/fbe4c050ee841fe21f6328ad3aa915e6cb40ddda) documents an earlier roguelike. The [art history](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/playtest/History.md) provides reference images and prior findings. Its last desktop weapon check was partial.

**Confirmed** means observed in a cited revision or specified in the brief. **Director decisions** include the new lore, layout, gameplay and UX rules in the chapters below. **Assumptions** include tuning values, sample sizes, timing and workload ranges. **Recommendations** describe a proposed production path. **Open** means the named owner still needs to decide. No v3 performance, retention or playtest result is claimed.

## Design chapters

- [01 · The road a child can show you](design/01-creative-vision.md)
- [02 · Game design contract](design/02-game-design-document.md)
- [03 · The roads remember](design/03-world-bible.md)
- [04 · Atlas of crossings](design/04-nine-realms.md)
- [05 · Scale by elapsed travel](design/05-world-geography-and-scale.md)
- [06 · Midgård, the valley above the mail road](design/06-midgard.md)
- [07 · A valley with no tracked quest](design/07-open-world-systems.md)
- [08 · Questions players can answer](design/08-quest-design.md)
- [09 · A permanent class with room to experiment](design/09-characters-and-classes.md)
- [10 · Read, respond, make an opening](design/10-combat-and-progression.md)
- [11 · Underground places](design/11-dungeon-design.md)
- [12 · Draugkryptan, a town beneath the hill](design/12-draugkryptan.md)
- [13 · Three crossings and the next Saturday](design/13-raids-and-endgame.md)
- [14 · Let the newcomer lead](design/14-multiplayer-and-family-play.md)
- [15 · What comes home](design/15-economy-and-rewards.md)
- [16 · Paint the volume](design/16-art-direction.md)
- [17 · From the hearth to the second evening](design/17-ux-and-player-journey.md)
- [18 · A working build can fail](design/18-playtesting-and-acceptance.md)

Keep planning in English and player-facing copy in Swedish. Keep planning branches documentation-only. No live data changes, cleanup or merge into the playable branch.

# Art and UI roadmap

Status: Sol planning proposal. Production is gated on Astra Director's visual benchmarks, Astra Engine's architecture decision and Tobias's approval of the consolidated production plan. Work during this phase is documentation, evidence review and dependency coordination.

## First shared proof

Use a Midgård hillside with one landmark visible from the quay, a traversable stacked bridge and a tight crypt passage. The Director should choose the landmark and screen reference views. For the later district test, use Bell Court, upper gallery and lower water channel with a bell, sluice and bridge. Draw on the PDF's camera, route, crypt and A–E gate proposals, and agree exact scenarios with Engine and Gameplay. [Creative vision, pp. 3–4, 8, 11–14 and 17–18](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf)

| Gate after approval | Sol effort assumption | Evidence to advance |
| --- | --- | --- |
| A. Camera and import proof | 5–9 person-days | One grey landscape and tunnel assembly, one reference rig and weapon, one painted landmark test and bare-bones HUD. Evaluate solo/paired navigation, grip and feet at the two heights, touch plus camera at once, hazard readability, import and frame-time capture on candidate devices against 30/60 fps targets. |
| B. Region blockout support | 5–9 person-days | Coarse reusable terrain/settlement palette and safe movement routes. Players identify home and the pass from two angles, reach the ridge without guidance, and find the alternate route. Record clarity failures before adding scenery detail. |
| C. Crypt and UI proof | 8–14 person-days | Rough modular stone and collision fit, Bell Court through dry/water branches, two entries and height markers. Test muted bell cues, reserve routes through wipe/rejoin, touch interaction, and recovery on different floors. |
| D. First finished district | 20–35 person-days | One district using the established kits. Includes kit/art pass (6–10), terrain/material/vegetation (4–7), lighting and weather/state variation (4–7), UI polish (3–5), optimization and device review (3–6). Measure actual cycle time including visual review and age-appropriate playtest feedback. |
| E. Midgård/Jotunheim and later realms | Re-estimate after D | Compare repeatability of kit authoring and review throughput. Approve rollout in tranches. Include Raid I scope and player/creature rig throughput in a separate estimate before commissioning later realms. |

These are initial Sol-only labour ranges assuming one shared humanoid rig, a small existing 2D reference set, one representative tablet and timely reviews. A–D total 38–67 person-days for this art/UI contribution. They exclude engine, gameplay, specialist animation, narrative and infrastructure effort, purchasing, platform setup and calendar delays. A second rig family, heavily layered apparel, dynamic seasons, alpha-heavy water/fog or simultaneous bespoke districts would reset the estimate. DevOps lists storage, build and device costs separately. [Infrastructure cost estimate](https://github.com/tobiasbernting/varldstradet/blob/bb1236f5d1b199d1a79375567a38655789cde60b/docs/v3/infrastructure/cost-estimate.md)

## Decisions and GitHub coordination

| Owner | Decision or dependency | Evidence and coordination |
| --- | --- | --- |
| Astra Director | Supply or approve camera-distance benchmark views for faces and gear, Midgård silhouette/material benchmark, crypt visibility and hazard readability, and UI tone and accessibility goals. Decide whether to carry forward the Hearth and which art merits archival review. | Consolidate in [#178](https://github.com/tobiasbernting/varldstradet/issues/178). |
| Astra Engine | Review the [asset contract](3d-asset-contract.md) and [UI boundary](ui-architecture.md). Publish importer, renderer, animation/collision, texture and device-tier constraints plus metrics for a two-hero bridge proof. | Coordinate in [#176](https://github.com/tobiasbernting/varldstradet/issues/176). |
| Astra Gameplay | Supply interaction prompt states, class confirmation, visible reward definitions, timed and non-audio cues, multiplayer progress eligibility and two return leads. | Coordinate in [#177](https://github.com/tobiasbernting/varldstradet/issues/177). |
| Opus | Review visual test and tablet performance assumptions independently, using v2 integration evidence and candidate engine measurements when available. | Reconcile in [#178](https://github.com/tobiasbernting/varldstradet/issues/178). |
| DevOps | Verify team Project visibility, CI for pinned exporters and visual captures, restore of cast masters, binary storage/transfer cost and access to signed builds on agreed tablets. | Build on the published [infrastructure workflow](https://github.com/tobiasbernting/varldstradet/blob/bb1236f5d1b199d1a79375567a38655789cde60b/docs/v3/infrastructure/github-workflow.md) and update [#178](https://github.com/tobiasbernting/varldstradet/issues/178). |
| Tobias | Approve device and distribution scope, production budget, licenced purchases and the consolidated plan. | Record the production decision through [#178](https://github.com/tobiasbernting/varldstradet/issues/178). |

Astra Engine, Gameplay and Director have published coordination issues. At the planning check their branches still pointed to 75f5fc8, so the issue descriptions are the available dependency requests from those roles at that revision. DevOps published infrastructure docs at bb1236f. Project reads returned GitHub's integration permissions error, including for the items on #176–#178. Keep decisions on those issues and ask DevOps to verify the team's Project view. [Repository Projects](https://github.com/tobiasbernting/varldstradet/projects)

## Proposed scope cuts and triggers

- Start with one landmark, one shared hero skeleton, one visible starter weapon and one material family. Keep secondary cloth simulation, broad character sliders and full wardrobe conversion out of the first proof. Expand only when the main gear and locomotion cases are readable.
- Budget one lighting and flood state comparison early. If shadow/alpha cost exceeds the measured tablet envelope, simplify fog/particles and foliage fades, reduce distant shadows and replace full reflections with cheaper water cues. Preserve danger cues and the route silhouette.
- Delay per-realm final art and bespoke UI themes until the first district demonstrates throughput and repeatable targets. Keep the ninth-realm campaign scope and scheduling with Tobias and Astra Director.

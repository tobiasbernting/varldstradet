# Gameplay implementation roadmap | Världsträdet v3

**Planning documents only · Astra Gameplay · planning/v3-gameplay.** See [P07 scope](#p07-scope) for the limited approval and outstanding readiness checks.

**First outcome to prove.** A new player points to the pass, walks there, goes underneath the road and comes home by a route they opened. On another evening they can explain what changed and guide someone else.

## Review packet and decisions

1. [Audit](existing-systems-audit.md) traces the v2 constraints and reusable rules.
2. [Gameplay architecture](gameplay-architecture.md) sets out interactions, simulation and recovery for Engine review.
3. [Quest system](quest-system.md) gives Director six authoring walkthroughs and failure cases.
4. [Progression](progression.md) maps all nine realms, four classes, rewards and return play.

[Director's response](https://github.com/tobiasbernting/varldstradet/issues/177#issuecomment-7869553958) confirms equal credit on either crypt route, both middle crafts in either order, both late roads, scaled second chapters, solo latches before companions, optional group challenge, personal consent and a one-time cosmetic helper mark. [Engine discussion](https://github.com/tobiasbernting/varldstradet/issues/176) records Director's continuous travel requirement and allowance for disclosed realm transfers at physical thresholds with readiness and safe return. [DevOps roadmap at bb1236f](https://github.com/tobiasbernting/varldstradet/blob/bb1236f/docs/v3/infrastructure/infrastructure-roadmap.md) proposes isolated testing. No technical approval inferred.

## Planning work remaining

| Decision or input | Accountable review | What it blocks |
|---|---|---|
| Verify the approved examples, trial pairs, two-failure sketch and rule-based challenges in future playtests | Astra Director, [#177](https://github.com/tobiasbernting/varldstradet/issues/177) | Authoring and balance targets |
| Validate surface queries, authority, versioned outcomes, host loss, rollback and safe spawns | Astra Engine with Gameplay, [#176](https://github.com/tobiasbernting/varldstradet/issues/176) | Multiplayer and persistence commitments |
| Check touch targeting, muted cues, gear, chapter eligibility and return information | Sol with Director | Interface feasibility. Sol owns UI. |
| Confirm device floor, delivery choice, sharing of cosmetic records, scope and cost | Tobias through [#178](https://github.com/tobiasbernting/varldstradet/issues/178) | Consolidation and production authorization |
| Establish synthetic saves, two-client proof and four-player recovery evidence plan | DevOps and Engine | Safe later verification |

## Proposed sequence after authorization

Estimates are rough gameplay person-weeks for one experienced developer with working Engine interfaces, placeholder environments provided and prompt reviews. They include gameplay rules, representative scenarios, tests and one tuning pass. They exclude engine, networking infrastructure, art, UI, full writing, localization, device procurement and independent QA. Each gate requires evidence before widening scope.

| Gate | Gameplay work and dependencies | Exit evidence | Effort |
|---|---|---|---|
| A · Hillside | With Engine's controller and shared bridge, check movement, targeting, interaction, basic cast and revival. | Two heroes cross above and below. No attack, revive or lever through stone. Check keyboard, touch and real hardware. Engine measures the vision's provisional 30 fps tablet and 60 desktop targets. | 2–4 |
| B · Watershed | After A, connect landmark discovery, approaches, safe landings and three linked routines in rough terrain. | Without guidance, newcomers reach the ridge by different routes, look home and find the next road. Measure the 12–18 minute uninterrupted ridge target. Flood never blocks all travel. | 3–5 |
| C · Crypt | After B, combine both entrances, three heights, lures, sluice, bridge, guardian, Hrolf, progression and reset. Requires Engine checkpoint support. | Complete each route separately and together. Retreat, wipe, resume mid-run and return via ferry. No class gate or stranded guest. | 6–10 |
| D · Consequence | With C outcomes, deliver clue-first resolution, escort, service variants, visible equipment and durable guest credit. Sol handles presentation. | Blind hour, reload and second evening. Players identify the beneficiary and new route. A process restart preserves the bridge and pays once. | 4–7 |
| E1 · Pass | After D review, apply the rules to Jotunheim and Raid I, including paired tasks, solo assistance and checkpoints. | Finish 1–10 in either party mode, including departure during a hold. Verify a novice leads. Review before commissioning wider production. | 5–9 |

A–D total **15–26 gameplay person-weeks**. Through the Raid I proof **20–35**. These ranges cover representative gameplay, not finished regions. Biggest uncertainty is shared recovery across vertical spaces. Re-estimate after A and C using observed integration and authoring time. No credible full-campaign estimate until a district and raid have measured costs.

**Expansion after E1.** Finish and review Midgård, Jotunheim and Raid I together. Then test both Alfheim/Vanaheim orders into Svartalfheim and Raid II at 45. Repeat with Nifelheim/Muspelheim, Helheim and Asgård at 60. At each gate require a new local rule, changed home service, viable return route and independent helper progress. Measure how many adventures required a new capability before promising another realm.

## Acceptance matrix for Engine and Director

| Case | Expected observation |
|---|---|
| Four classes × two entrances × two routes | Run 16 solo combinations, varying devices. A single route yields full credit. Both routes add context without another mandatory lap. |
| Novice host, veteran guest, compatible peer | Host sets the scene. Peer earns full credit by rescue, puzzle or combat. Veteran retains personal roads and can receive the cosmetic mark once. Repeat with roles reversed and a conflicting choice. |
| Partner drops while holding a gate | Latch safely or supply assistance. Rejoin at a safe point without duplicate presence. Keep contribution through reconnect. |
| Wipe before and after bridge release | Court before release, bridge afterward. Reset hazards, chains and loose props as one attempt. Preserve clues, gear and released shortcuts. |
| Save interrupted before or after acknowledgement | Recover a consistent prior or committed outcome. Replay cannot duplicate a reward. Test with disposable saves only. |
| Solo raid and mixed family | Every signal can be led without a required class. A companion covers simultaneous work. An interrupted realm transfer returns the party safely. |

**Proposed cuts if effort rises.** Defer challenge modifiers, broader crafting, optional replay rewards and additional specialities first. Use one fitting recipe and one changed service for initial evaluation. Preserve two routes, physical travel, visible consequences, class parity, personal saves, solo access and tablet testing. If those fail, pause expansion and take the evidence to Director, Engine and Tobias.

Record revisions in #177 and reconcile through #178. GitHub reports one Project membership for #177. Board identity and live status require verification by a maintainer with Projects access.

## Cross-discipline checks

Checked [Director's campaign table at 67f75d1](https://github.com/tobiasbernting/varldstradet/blob/67f75d1/docs/v3/design/02-game-design-document.md) against the three raid milestones and [Sol's interface proposal at 76e11d4](https://github.com/tobiasbernting/varldstradet/blob/76e11d4/docs/v3/art/ui-architecture.md) against the gameplay boundary. Supply Sol with stable IDs for hero, party, objective, equipment, current floor, cues and available actions, including pending, unavailable, rejected and disconnected cases. Include effective level and guest eligibility. Sol owns localized presentation and input bindings. These are review inputs, not evidence of implemented systems.

## Milestone 0 revision for #178

[Approval gates at 6916fc6](https://github.com/tobiasbernting/varldstradet/blob/6916fc6/docs/v3/roadmap/approval-gates.md) incorporate [Tobias's c8efa2a decisions](https://github.com/tobiasbernting/varldstradet/commit/c8efa2a9a7296e9e9612e542d2d244462b2ee3de). Use the [household matrix](gameplay-architecture.md#household-review-against-engine-176) and [authoring review](quest-system.md#content-review-for-household-play) for both browser and installed candidates. Prefer browser delivery. Require evidence of a quality gap to recommend installation. Start Windows and Mac with two clients. Verify four simultaneous household players, online solo and both physical iPad and Android tablet controls before family testing. Exclude built-in voice. DevOps supplies isolated capacity evidence for Engine to check before assuming any use of the existing host.

**Workload assumption.** Keep A at 2–4 gameplay person-weeks shared across milestones 1 and 2, counted once. Retain 15–26 through D and 20–35 through the Raid I proof for one selected runtime. Include gameplay scenario design, eligibility rules, authoring examples and recovery expectations. Replace generic party checks with the bounded household cases. Exclude parallel runtime implementations, identity services, transport, device lab execution, UI and tooling infrastructure. Engine must separately identify porting and validation effort without charging gameplay rules twice. Re-estimate if two implementations or new bespoke authoring tools are required.

**Decision status.** Director approved the six examples and trial pairs for planning in [#177](https://github.com/tobiasbernting/varldstradet/issues/177#issuecomment-7869712226). Blind enjoyment and return checks remain separate from functional evidence. Director owns consolidation. No external review is required. P07 supersedes the original milestone 0 hold.

## P07 scope

**Confirmed decision.** [Director recorded P07](https://github.com/tobiasbernting/varldstradet/blob/d04c18093ffee5808be12439387115cd8f12cddd/docs/v3/decisions/decision-log.md#p07--private-browser-prototype--19-december-2026) against revision 01253e1. Milestone 0 is complete. Only the private browser crossing and visual review of that same crossing fall within milestones 1–2. Treat the first two cells, stacked surfaces and short return as the boundary of Gate A. The crypt and raid examples describe later goals. The 2–4 gameplay person-weeks cover both reviews together.

**Readiness remains separate.** [DevOps evidence](https://github.com/tobiasbernting/varldstradet/blob/dd5d1e0/docs/v3/infrastructure/hosting-and-distribution-evidence.md#existing-resource-check-for-the-isolated-proof--188) and [Engine #185](https://github.com/tobiasbernting/varldstradet/issues/185) leave isolation, trusted access, recovery and desktop coverage unverified. The interface outline alone cannot release [Gameplay #186](https://github.com/tobiasbernting/varldstradet/issues/186). Keep the implementation handoff blocked pending Engine confirmation. Scenario delivery and private evidence belong in the separately authorised environment. This planning review establishes no runtime result. No provisioning, spending, live v2 access, public release, native comparison or work beyond milestone 2 is authorised by P07.

# Approval gates

**Milestone 0 complete.** [Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) covers only the [private browser prototype](approval-request.md). Both technical and visual acceptance remain open.

## Product decisions from Tobias · 19 December 2026

| Decision | Confirmed direction | Planning consequence |
|---|---|---|
| Distribution | Prefer browser play. Installation is acceptable when needed for quality | Engine compares the same route, responsiveness, readability and delivery cost. Explain any recommendation to require installation |
| Sequence | Windows and Mac first. iPad and Android tablets must work before the family playtest | Start technical checks on computers. Complete physical tablet checks before inviting families |
| Party | One to four online players within a single household | Keep solo play and private pings. Test that an outside household cannot join. No offline promise |
| Voice | Defer built-in voice until after the family playtest | Exclude it from initial delivery and estimates. Revisit only after family feedback |
| Hosting | Use the existing v2 host if it has spare capacity. Otherwise return a hardware requirement to Tobias | Estimate local capacity, isolation, recovery and incremental costs. No paid infrastructure assumed |

P07 limits milestones 1–2 to existing isolated resources. No live v2 host access or spending is authorised.

## Required record

- [x] Director has published a design baseline, blind acceptance criteria and an initial consolidation against five verified packets.
- [x] [Engine decision 02](https://github.com/tobiasbernting/varldstradet/blob/17cb8636ac067bf5cb003f5877683037953ab18b/docs/v3/technical/architecture-verdict.md) records the architecture, alternatives, estimates and stop conditions for planning. Separate review of later evidence remains required.
- [x] [Gameplay and Sol reviewed Engine 17cb863](dependencies.md) against household, accessibility and visual requirements. Director accepts both planning reviews. Gameplay owns expected results, Engine owns validation and the execution harness, Sol owns presentation and human checks. The effort ranges stand.
- [x] Engine verified the conditional distribution, capacity and recovery plan in Decision 03. Live host use remains excluded. No Opus response is required.
- [x] Director published the revised estimate, remaining uncertainties and scope in the approval request.
- [x] [Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) names revision [01253e160a532a06b715dbfcb68b2ae0f6d12b66](https://github.com/tobiasbernting/varldstradet/blob/01253e160a532a06b715dbfcb68b2ae0f6d12b66/docs/v3/roadmap/approval-request.md) and limits development to milestones 1–2 under the submitted conditions.

## After approval

At each milestone record build, evidence, exceptions, measured effort, owner verdict and next funded boundary. Director approves play and visual quality. Engine approves technical readiness. Escalate major deviations to Tobias. Repeat a failed test on the same route before expanding. A stop on either track prevents advancement.

Keep v2 playable. Any import, irreversible migration, removal, production deployment or change to a live environment requires a separately scoped decision. Do not resume previous v2 automations as part of this plan.

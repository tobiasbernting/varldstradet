# Technical roadmap for the production decision

**Current gate P only.** Technical Director proposal for [Director consolidation #178](https://github.com/tobiasbernting/varldstradet/issues/178). Tobias must approve the consolidated plan before any development, including a proof. No gate authorizes live migration or retirement of v2.

Read [the choice](engine-evaluation.md), [contracts](architecture.md), [measurement rules](performance-budgets.md) and [stop conditions](technical-risks.md) together. The first review should show a new player pointing to the pass, walking beneath the road and finding a newly opened route home.

## P · Reconcile before scheduling

Reviewed [Director 67f75d1](https://github.com/tobiasbernting/varldstradet/tree/67f75d188fb398fcaa88d53e757c36585760aa51/docs/v3/design) for the initial design and independent play acceptance, and [Sol 76e11d4](https://github.com/tobiasbernting/varldstradet/tree/76e11d47518a516787b67a4ae2084edcebce0cca/docs/v3/art) for rig, interchange and tier proposals. See the architecture interface review.

- **Verified** — [#176](https://github.com/tobiasbernting/varldstradet/issues/176) records Director decisions on camera, continuity and guest outcomes. Its Project membership count is one. Board identity and fields require an authorized maintainer. Record decisions on issues and mirror ownership, status and gate on the shared Project. Include commit links and evidence before marking complete.
- **Verified** — [DevOps bb1236f](https://github.com/tobiasbernting/varldstradet/tree/bb1236f5d1b199d1a79375567a38655789cde60b/docs/v3/infrastructure) proposes isolated data, rollback, one disposable server and two clients. Adopt the existing repository with separate future v3 integration, build paths and release credentials. Review checkout cost after A. Require a dedicated migration role and explicit database configuration outside disposable tests. Preserve v2 source, lockfile, CI, exports, deployment refs and recovery artifacts under [#179](https://github.com/tobiasbernting/varldstradet/issues/179). No removal approved.
- **Current** — [Engine verdict and costs](architecture-verdict.md) apply P01–P06. Director reconciles #178. Confirm current Gameplay and Sol reviews and DevOps pricing, capacity and restore assumptions before exit.

Exit P with signed scope, named review owners, referenced discipline revisions, decision log and approval from Tobias. For each later gate attach build hash, manifests, traces, device matrix, failing cases and a rollback target. Astra Engine signs technical acceptance and Astra Director signs play acceptance. Return scope, platform and spend changes to Tobias.

## Sequenced evidence after approval

Effort ranges are initial **technical person-weeks**, including integration and automation, excluding final art, narrative, procurement, certification and waiting for reviewers. They assume one engine path and existing build access. Re-estimate after each gate. No calendar or nine-realm estimate is defensible before measuring one district.

| Gate and dependency | Work and accountable lead | Evidence required to advance | Effort |
|---|---|---|---|
| A · P approved | Engine with Gameplay and DevOps, Sol supplies one reference rig and landmark | One hillside, two streamed cells, bridge, tunnel, wearable and two household clients on Windows and Mac. Solo and paired keyboard/touch testers can point to pass, cross above and below, open a way back and retreat without instructions. Zero cross-floor hits, stuck cameras or missing floors. Pass physical frame and network gates with disposable saves. Prove browser recovery and reconnect. Complete both tablet checks at milestone 2. | 5–9 browser, 6–12 installed |
| B · A accepted | Engine plus Director and Gameplay, watershed blockout | Without a map testers reach the ridge by different paths, detour through woods, look home and find the pass. Ridge walk takes 12–18 minutes without stops. Test split party, reverse streaming, interrupted threshold, four-client soak and three linked mill, ferry and mule routines before enlarging the map. | 5–9 browser, 6–10 installed |
| C · B accepted | Gameplay with Engine, continuous Draugkryptan | Both entries, all three elevations, high bell and low sluice paths, bridge loop, Hrolf boat rescue and ferry return. Demonstrate solo latch and paired split, both reset sides, muted cues, wipe, mid-run resume, guest reconnect and durable bridge. Target 30–45 minute blind descent. No forced second route. | 6–10 browser, 7–11 installed |
| D · C accepted | Gameplay and Sol with Engine and DevOps | Finish one district. A player explains the letter and flood consequence after an hour, reload and second evening. Verify personal and shared state after host loss, conflicting choices and class switch. Rehearse restore and compatible rollback on isolated copies. Measure district cost. | 4–7 browser, 5–8 installed |
| E · D and scope review | Director coordinates Midgård, Jotunheim and Raid I | Demonstrate outward journey and homecoming, solo assistance, mixed-level participation and raid checkpoint recovery at approved capacity. Revalidate budgets and district throughput before commissioning paired realms. Repeat navigation, dungeon and homecoming evidence at 45 and 60. | Reforecast at D |

A covers milestones 1 and 2 once. See Decision 02 for scope and incremental ranges. Defer reflections, crowd density and secondary distribution before compromising accessibility or recovery.

## Ownership and testing

Engine owns motor, camera, physics, streaming, replication, save contracts, performance and architecture decisions. Gameplay owns rule definitions and encounter fixtures. Sol owns art/UI authoring and readability. Director decides design and player outcomes. Astra and Sol independently verify supporting evidence. DevOps owns environments, credentials, CI, restore and cost telemetry. Tobias approves product commitments. The vision's task names predate this roster. Confirm individual implementation assignments at P.

- **Each change** — validate manifests and schemas, run headless motor, collision, nav and quest fixtures, TypeScript service tests and cross-runtime golden packets. Compare approved legacy rule examples. Reject invalid content hashes, stale leases and duplicate grants.
- **Integration** — run dedicated server with two then four automated clients. Inject delay, loss, reordering, disconnect before and after commit, process death, unavailable storage and scene version skew. Assert checkpoint epoch, ownership, receipts and anchor validity. Capture tick, input sequence and collision revision for replay.
- **Nightly and gate** — traverse every portal in both directions, run repeated import and restore fixtures, budget soaks and device comparisons. Keep existing browser regression evidence for v2. Inspect real touch controls, reduced motion, Swedish labels and muted warnings with fresh players. Record observations without identifying children.
- **Failure** — link the reproducer, owner and failing metric to the gate issue. Repeat the same scenario after correction. Do not mask an unpassed device with an average across hardware.

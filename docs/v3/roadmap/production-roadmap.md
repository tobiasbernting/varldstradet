# Consolidated production roadmap · Director review draft

**Milestones 1–2 authorised.** [Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) covers the [private browser prototype](approval-request.md) only. See [reviewed dependencies](dependencies.md) and [approval gates](approval-gates.md).

## Recommendation to Tobias

Review the technical and visual evidence before considering a playable slice. Keep nine realms as the campaign design. Defer a commitment to ship all nine on a date until a finished district and first raid establish throughput.

The game succeeds when a child can guide a parent to a place that changed because they went there. The critical path is an agreed platform and recovery policy → controllable shared 3D space → legible character and landscape → freely navigable watershed → dungeon with two solutions → an evening worth repeating. A successful renderer alone retires only one risk.

## Work sequence

1. **Milestone 0 complete.** See the [decision log](../decisions/decision-log.md) for the approved revision and separate implementation handoffs.
2. **Milestones 1–2.** [Engine #185](https://github.com/tobiasbernting/varldstradet/issues/185) verifies isolation and establishes a two-client test. Gameplay supplies targeting and recovery cases. After technical and play acceptance, Sol tests one rig, axe, arch and material family on the same route. Stop after visual review. All later milestones require separate approval.
3. **Milestones 3–5.** Author the whole watershed in rough form, then both crypt paths. Finish only the quay district after orientation and recovery pass. Include one flood, one rescue, one meaningful gear change and the new ferry. Record where a family voluntarily goes next.
4. **Milestone 6.** Complete Midgård and Jotunheim together with Raid I. Re-estimate a second kit, two settlements in trade, an authored crossing and a raid. Compare reuse against actual time spent repairing variation.
5. **Milestones 7–8.** Commission one dependent group at a time. Pair the craft journeys before the foundry. Pair heat and mist before the ledger. End at the crown and return home. Revisit existing places before commissioning new territory.

## Reconciled effort assumptions

Astra Engine approved browser-first planning for milestones 1–2. The proposal uses Babylon.js/WebGL2, shared TypeScript/Rapier and Node authority over secure WebSockets. The installed alternative requires evidence of a browser-specific quality failure after a tuning pass, a successful matched comparison and Tobias’s approval. Both columns cover the same game and are alternatives.

| Gate | Milestones | Engine weeks, browser | Engine weeks, installed | Gameplay weeks | Sol common days |
|---|---|---:|---:|---:|---:|
| A | 1 and 2 combined | 5–9 | 6–12 | 2–4 | 5–9 |
| B | 3 | 5–9 | 6–10 | 3–5 | 5–9 |
| C | 4 | 6–10 | 7–11 | 6–10 | 8–14 |
| D | 5 | 4–7 | 5–8 | 4–7 | 20–35 |
| A–D | Through one finished district | 20–35 | 24–41 | 15–26 | 38–67 |

All units are person-effort. Sol’s common days include 30–51 art days and 8–16 UI days. Add the selected interface work once, giving **43–76 browser days** or **48–85 installed days** including common work. Engine covers the shell, input and transport. Gameplay owns rules and expected outcomes. Sol owns views and accessibility behaviour. DevOps estimates setup separately at 2–4 browser days or 5–10 installed days, plus 0.25–0.5 or 0.75–1.5 days per release respectively. Voice is deferred. Do not add earlier audit allowances for these same tasks.

Treat the visual review as a separate stop within A’s estimate. Reprice if it requires another scene. Gameplay adds 5–9 person-weeks for the pass and Raid I proof alone. These independent ranges overlap in integration and assume working interfaces. They omit full writing, independent QA, directing, procurement and portions of operations. Calendar dates require named capacity, dependency waits and a reconciled work breakdown. No total game budget follows from multiplying by nine.

**Hosting and review status.** Existing v2 host capacity and restore readiness remain unproven. Engine accepted the assumptions for planning in Decision 03. Setup plus four releases totals 3–6 browser or 8–16 installed operator days, replacing earlier allowances. No live checks, spending or deployment are authorised. Use only existing isolated resources for the approved prototype.

**Cut order.** Drop dynamic reflections, elaborate cloth, crowds, wide appearance sliders, challenge variants, market systems and additional distribution paths first. Preserve camera control, two genuinely different routes, solo access, mixed family play, meaningful rewards, real tablet checks and recovery. If those no longer fit, pause for a scope decision.

See [milestones](milestones.md) for proof, [risks](risks.md) for stop rules and [decisions](../decisions/decision-log.md) for rationale.

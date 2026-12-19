# Producer decision · First playable crossing

**Approved · 19 December 2026.** [Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) applies to [01253e160a532a06b715dbfcb68b2ae0f6d12b66](https://github.com/tobiasbernting/varldstradet/blob/01253e160a532a06b715dbfcb68b2ae0f6d12b66/docs/v3/roadmap/approval-request.md). See the [decision log](../decisions/decision-log.md) for handoffs.

**Original request.** Approve the [consolidated roadmap](production-roadmap.md) in principle and authorise only milestones 1–2 of the [milestone plan](milestones.md) as a private, isolated browser prototype using available resources. Stop after the visual review. No new expenditure, paid services, hardware purchases, use of the live v2 host or playable-branch changes are included. Approval would require a separate implementation handoff. Planning automations remain planning-only.

## What the family should be able to do

Point to a pass through the gap in a broken aqueduct. Walk over a bridge, see another hero beneath it, descend through a tunnel, open a shorter return and recognise the quay. The first question for a new player is where they want to go. A technically correct crossing that needs a developer to explain it fails.

1. **Technical proof.** Engine leads one hillside, two streamed cells, one stacked bridge and a tunnel in Babylon.js/WebGL2 with a Swedish DOM interface, shared TypeScript/Rapier movement and Node authority. Start on Windows Edge and Mac Safari. Gameplay supplies the solo and paired scenarios, household checks, surface-aware targeting, interruption and recovery cases. Use synthetic records and private authenticated HTTPS/WSS only.
2. **Visual proof.** Sol uses one reference rig, a held axe, a landmark and the same scene for five rough comparison views. Complete physical iPad Safari and Android Chrome checks before any family playtest. Test touch, zoom, assistive technology, muted warnings and focus recovery. Confirm four household seats under synthetic load before relying on that capacity. No built-in voice.
3. **Stop and report.** Apply the [device and interaction limits](milestones.md) and [blind protocol](../design/18-playtesting-and-acceptance.md). Require 60 fps desktop and 30 fps tablet with frame-time limits, zero cross-floor hits or stranded guests, correct consent and reward recovery, and 4/5 fresh viewers per device recognising weapon, route and danger. No family session until access, safety and physical device checks pass and guardian permission and child assent are available. A failure blocks expansion. No native comparison without separate authority.

The watershed, complete crypt, finished district, raids and later realms remain future scope. The rough lantern and wet bridge communicate the dungeon and weather ideas without producing a dungeon or a full flood system.

## Cost boundary

| Role | Proposed allowance for milestones 1–2 together | Counting rule |
|---|---:|---|
| Astra Engine | 5–9 person-weeks | One browser path, integration and one tuning pass |
| Astra Gameplay | 2–4 person-weeks | Scenarios and expected results, excluding the technical harness |
| Sol | 10–18 person-days reserved | 5–9 common days plus a conservative reserve of the entire 5–9 day browser interface allowance. Credit work done here against later phases |
| DevOps | 3–6 person-days | 2–4 setup plus four illustrative releases at 0.25–0.5 day each |

**Director planning assumption.** Five days per person-week gives 48–89 person-days across these workstreams. This is a capacity envelope. It cannot predict elapsed time, a cash price or autonomous agent runtime. Direction, recruitment, independent QA and procurement are outside the figures. No paid staffing is requested. Reduce the estimate after assigning actual UI work. Re-estimate before exceeding scope. The alternative installed operator scenario would be 8–16 days for setup and four releases. It is excluded.

## Conditions before using infrastructure

The v2 host has no verified spare capacity. Start in a separate disposable environment only. If none is available, stop before provisioning. The proposed incremental trial reserve is two schedulable vCPUs, 4 GiB RAM and 20 GiB working storage plus independent backup space. With a 1.25 reserve factor, test concurrent peaks against 1.60 cores, 3276.8 MiB and 16 GiB. Do not infer headroom from a successful image build.

Before any later host request, require operator allocation and peak records, actual running digest, ingress and device access, isolated identities and storage, backup receipt and a timed synthetic restore with compatible rollback. No shared live credentials or data. Mark missing capacity, equipment or trusted delivery as a stop condition. Return to Tobias before any expense, new host permission, distribution change or expanded scope.

## Evidence and dissent

[Engine 3a6b2d3](https://github.com/tobiasbernting/varldstradet/blob/3a6b2d39ae44f21818be59bca6458d184cac326f/docs/v3/technical/infrastructure-review.md) accepts the [DevOps comparison](https://github.com/tobiasbernting/varldstradet/tree/93fcdcb22d37e8cb1107b1335767e15d008c3cc4/docs/v3/infrastructure) for planning. [Gameplay c432e89](https://github.com/tobiasbernting/varldstradet/tree/c432e89e650b3951cabb9196b8af123e71df9a14/docs/v3/gameplay) and [Sol 172c12a](https://github.com/tobiasbernting/varldstradet/tree/172c12ad755a0a5a6917844d70a3a2836fcd3774/docs/v3/art) support the browser comparison. No outstanding discipline objection to this limited scope was found. Hardware performance, host readiness and player enjoyment remain unproven. Preserve the existing game and all original materials. Record Tobias’s explicit verdict against the submitted commit in [#178](https://github.com/tobiasbernting/varldstradet/issues/178).

# Director decision log

These decisions govern pre-production. Record a superseding entry with evidence when a decision changes. P07 grants limited implementation authority for the private prototype.

| ID | Decision and reason | Review evidence required |
|---|---|---|
| D01 | New vision pp. 1–4 supersede elevated views. Seeing home from the ridge establishes trust in geography | Test orientation with an unmarked horizon and free camera |
| D02 | Retire mandatory kill quotas. V2’s 23 of 26 kill goals explain how a tested chain felt repetitive | Review three adjacent actions and unaided recall |
| D03 | Keep nine realms and levels 1–60 as the design horizon. First prove one district with changing traffic to bound cost | Reforecast after the slice and first raid |
| D04 | Require both crafts and both late deliveries. Either branch can start independently so families can change plans | Traverse all four order combinations on a minimal route |
| D05 | Give each dungeon a physical rule. Either crypt branch frees the courier. Hrolf stands down when the boat crosses because his duty is containment | Complete each route solo and return without fighting him again |
| D06 | Preserve permanent hero class, independent equipment and free specialisation swaps. Identity should survive experimentation | Switch heroes and return to the original gear, road and choice |
| D07 | Host scene, personal consent and full once-only credit protect a guest’s story. Suspend on host loss | Disconnect before confirmation and after receipt. No new choice in the first case, no lost grant in the second |
| D08 | Every campaign raid has a solo route. Latches precede companions so the player still makes the deduction | Complete each simultaneous job without voice or a compulsory class |
| D09 | Broken aqueduct, visible axe, roof cluster and lantern below court anchor the first visual review. Each communicates a playable choice | Compare actual tablet views in motion and muted |
| D10 | Enjoyment has its own veto. Functional checks missed the small-world experience | Require voluntary exploration, changed-world recall and actual return in fresh cohorts |

Platform, family boundaries, voice, funding and authorisation belong to Tobias. Architecture belongs to Engine. See [approval gates](../roadmap/approval-gates.md) and [review register](../roadmap/dependencies.md). Director answers are recorded in [#176](https://github.com/tobiasbernting/varldstradet/issues/176), [#177](https://github.com/tobiasbernting/varldstradet/issues/177) and [#178](https://github.com/tobiasbernting/varldstradet/issues/178).

## Producer decisions · 19 December 2026

Tobias confirmed the following planning constraints after the initial review. These supersede the cross-household recommendation on #176 and earlier platform and hosting assumptions. Production remains on hold.

| ID | Confirmed decision | Owner and next check |
|---|---|---|
| P01 | Prefer browser delivery. Allow installation when needed for quality | Engine #176 compares a common scene and explains any quality gap |
| P02 | Windows and Mac first. iPad and Android tablets before family testing | Sol #182 and Engine check controls and budgets for all four |
| P03 | One household, 1–4 online | Gameplay #177 covers solo, guests, host loss and refusal of outside invitations |
| P04 | Defer built-in voice until after the family test | Sol and Gameplay keep all cues and cooperation usable without it |
| P05 | Use Tobias’s hardware, preferring the v2 host if capacity permits | DevOps #181 documents headroom, isolation and fallback requirements. No spending or host changes |

Director consolidates in #178 for a separate decision by Tobias.

## P06 · Review ownership · 19 December 2026

Tobias assigned critical work to Astra and Sol. The Director, Engine, Gameplay, Sol and DevOps planning tasks check GitHub every 15 minutes. DevOps supplies infrastructure evidence for Engine to verify. Gameplay checks the proposed architecture against player outcomes and Sol checks it against visual and interface requirements. Director verifies the cost comparison, reconciles conflicts and requires Engine approval before submitting a specific revision to Tobias.

The external Opus integration has an hourly limit. #184 requests confirmation of that schedule. #183 is an optional comparison of fixed historical estimates. It replaces the prior request for mandatory re-review. No work or approval depends on either issue. Astra or Sol must reproduce any finding before relying on it. All tasks remain in pre-production.

## D11 · Creative retention review for [#179](https://github.com/tobiasbernting/varldstradet/issues/179)

**Decision.** Retain the original references in place. No creative asset is approved for removal, relocation or automatic reuse. Keep the vision, portraits, wardrobe examples, UX studies, linked playtest captures and supporting fixtures with their source revisions. Preserve the earlier 3D studies with their attribution and third-party notices.

**Independent check.** The [v2 index](https://github.com/tobiasbernting/varldstradet/blob/75f5fc8/illustrated/cast/sheets/index.json) and [art index](https://github.com/tobiasbernting/varldstradet/blob/138ea92/illustrated/cast/sheets/index.json) have different Git objects. Both trees contain the same portrait sheet, but only the art snapshot contains the Torun reward sheet. Preserve each index with its own WebPs. The [checksum catalogue](https://github.com/tobiasbernting/varldstradet/blob/75f5fc8/illustrated/cast/masters.sha256) lists 41 masters. It does not establish custody, successful recovery or licence coverage.

**Revisit only for a specific future proposal.** Require source and export mapping, owner and usage rights, a verified recovery copy, intact evidence links and a visual comparison of the proposed replacement. Sol reviews visual fidelity and Engine checks runtime dependencies. For now exclude any uncleared item from reuse estimates. Missing originals do not block a planning comparison that assumes no reuse. No recovery or cleanup action is authorised.

## P07 · Private browser prototype · 19 December 2026

[Tobias’s approval](https://github.com/tobiasbernting/varldstradet/issues/178#issuecomment-7870777847) applies to revision [01253e160a532a06b715dbfcb68b2ae0f6d12b66](https://github.com/tobiasbernting/varldstradet/blob/01253e160a532a06b715dbfcb68b2ae0f6d12b66/docs/v3/roadmap/approval-request.md). Astra Director recorded the decision from the Director chat on #178.

> I approve revision 01253e1 and authorise development of milestones 1–2 under the agreed conditions.

Milestone 0 is complete. Only the technical crossing and the visual review of that same crossing are authorised. The [acceptance tests](../roadmap/milestones.md) still require measured evidence. The 48–89 person-day estimate is a capacity assumption. No spending, purchases, paid services or provisioning are authorised.

1. [Engine #185](https://github.com/tobiasbernting/varldstradet/issues/185) verifies existing private, disposable resources and independently checks [DevOps evidence #188](https://github.com/tobiasbernting/varldstradet/issues/188). Stop if isolation, trusted access or equipment is missing. P05 grants no live v2 access.
2. [Gameplay #186](https://github.com/tobiasbernting/varldstradet/issues/186) supplies household and recovery scenarios against Engine’s interface. Engine and Director review milestone 1 before visual work begins.
3. [Sol #187](https://github.com/tobiasbernting/varldstradet/issues/187) leads the five views and accessibility checks. Apply all physical device and family safeguards. Stop after milestone 2 and report results, failures, effort and risks to Tobias.

Keep implementation, builds and private evidence in an authorised private workspace. Use synthetic data only. Planning automations remain planning-only. No playable-branch changes, native comparison, public release or milestone 3. Return to Tobias for any expansion.

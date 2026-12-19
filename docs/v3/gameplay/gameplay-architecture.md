# Gameplay architecture | One crossing, several ways through

**Proposal for Astra Director and Astra Engine.** This describes observable rules. Engine owns runtime, authority, transport, storage and 3D implementation. Assume a shared session can order conflicting actions and identify heroes across reconnects. If that assumption fails, revisit shared puzzles before authoring content.

## From intent to consequence

1. A player requests a verb against a stable target in a scene. Keyboard and touch produce the same intent. For a bell, show Ring and its likely audience. A rejected interaction never becomes an attack.
2. Validate actor state, scene, reachable interaction point, line of sight where appropriate, current object revision and cooldown. A hero under the deck cannot pull the upper lever. A bell may deliberately carry through a shaft using authored sound connections.
3. Resolve one transition against current state. Two players releasing the same latch produce one release. Return the current state to the later player. Bind delayed signals to an encounter attempt so stale strikes cannot affect a reset.
4. Publish the outcome with a unique occurrence, actor, contributors, place, cause and changed facts. The encounter, [adventure rules](quest-system.md), NPC routines and journal consume the same outcome. A patrol hearing a bell does not imply the player saw the patrol.
5. Apply eligible lasting effects and reward entitlements together. Acknowledge a lasting unlock only when recoverable. A repeated delivery can recover a missing presentation without paying again. Sol owns how cues, choices and results appear.

## Whose world is this?

| Lifetime | Examples | On exit, failure or reload |
|---|---|---|
| Family, subject to consent and product scope | Chronicle and collected appearances | Share only approved entries. Never infer class, roads or equipment. |
| Hero | Class, XP, gear, letter, bridge release, boatman rescued, safe landing | Reconstruct services and dialogue from versioned facts. Retain independent choices and claims. |
| Host session | Chapter, flood, NPC detours, patrol and currently usable paths | Everyone sees one collision state. Resolve the host's permanent scene first, then temporary changes. |
| Attempt | Boss chains, loose skiff, threats, timed effects and temporary water level | Reset connected props and actors together. Reapply durable shortcuts before selecting safe spawns. |

**Family example.** A veteran at a novice's closed bridge sees it closed. Show helper status before commitment. The veteran can lure the guardian while the novice releases the latch. A guest with compatible prerequisites participating in either job earns full credit. Per [Director decision](https://github.com/tobiasbernting/varldstradet/issues/177#issuecomment-7869553958), a helper gets a one-time cosmetic chronicle mark with no power or chapter skip. Neither proximity nor final blow decides credit. An advanced host's open bridge cannot silently complete a beginner's rescue. Offer the beginner's chapter on a subsequent outing. Require individual consent for exclusive choices. A conflicting or declined choice stays unchanged at home.

**Recovery cases for [Engine #176](https://github.com/tobiasbernting/varldstradet/issues/176).** Preserve participation through a temporary disconnect. Record pending credit for qualified contributors at resolution. Rejoin from the latest safe landing with current state. On host departure, suspend at the last confirmed checkpoint and explain how to resume. Never promote another hero's story implicitly. If a location no longer resolves, use its designated safe entrance, then the home quay. Test reload after a confirmed unlock and before its notification. The bridge must exist and the reward appear once.

## Simulation contracts to review

- **Movement and combat.** Use camera-relative movement, soft directional targeting and optional lock. Filter by reachable surface and unobstructed attack volume before ranking. Check charge paths and blink destinations. Reserve resources on accepted casts, define refund on interruption per ability, and preserve remaining cooldowns across reconnect. Separate wind-up, impact and recovery. Preview threats through motion, shapes and sound. Revive uses a generous reachable ally target.
- **Encounter.** Patrol → investigate → warn → pursue → return. Sound can redirect the patrol before combat. A lost path leads back to a safe post. A surrendered guardian can end a fight. Scale simultaneous tasks to available participants at safe transitions. If a partner leaves mid-hold, latch or supply assistance immediately.
- **Living watershed.** Link mill, ferry and inn. Rising water changes posts and diverts the mule. Ferry staff warn travellers, the inn waits for supplies. Clearing the jam restores service early. An escort enables supper independently. Inaction restores normal service after a bounded interval without awarding a rescue. The ridge remains passable. After the forge, the repaired hammer warns the valley. Keep the durable hammer separate from today's water.
- **NPC priority.** Safety overrides escort, then conversation, event duty and ordinary schedule. Resume at the nearest valid waypoint. If an NPC is absent, give a location clue or alternate witness. Never despawn a passenger in transit. On area return, derive current duty from elapsed session time and resolved outcomes without replaying rewards.
- **Test boundary.** Engine and Gameplay should evaluate stacked actors, lost acknowledgements, save versions and simultaneous reset on disposable data. Gameplay supplies expected outcomes. Sol reviews muted cues, action priority and reward readability. No storage format or migration is selected here.

## First proof handoff to Sol

Proposed presentation data for [Sol's review](https://github.com/tobiasbernting/varldstradet/issues/177). Use localized keys and values. Final wording and timing need play review.

| Moment | Information and presentation condition |
|---|---|
| Aim at a lever or ally | Target and action IDs, name, floor, direction, usable or unavailable. Explain wrong side, out of reach, obstructed, on cooldown with remaining time, or already released. Hide unseen targets. |
| Request and result | Correlate pending with action ID. On acceptance show active, then completed with changed object and beneficiary. On rejection show reason and retry condition. On interruption clear hold progress. On disconnect suspend controls until a fresh state arrives. |
| Ring and lure | Supply source, destination, cue ID and ordered markers for wind-up, bell contact, sound emission, vane turn and patrol response. Contact aligns hand and bell. Emit ripples with sound. Cancel future markers on interruption before contact. |
| Charge or strike | Send warning start, committed direction, impact, recovery end and ready time on a common simulation clock, plus threatened surface and escape direction. Show dust and hammer lift at warning, floor crack through commitment, hit at impact. A cancelled attack clears the shape. Animation never decides damage. |
| Join and resolve | Show host chapter and any scaling. Compatible prerequisites show eligible pending participation. A witnessed contribution enables full credit, pending personal consent where required. A conflicting choice or prior completion shows helper status. Distinguish first cosmetic mark, already claimed and declined decision. Never announce a reward before confirmation. |
| Resume | Supply last confirmed change, place, beneficiary and safe landing. Rank an unfinished reachable personal lead first, then a different available activity with place, travel hint and duration band. After bridge release, suggest following the courier or returning via court to investigate the seal if still unknown. Omit inaccessible, completed or spoiler leads. |

## Household review against Engine #176

**Evidence.** [Producer decisions P01–P06](https://github.com/tobiasbernting/varldstradet/blob/6916fc6/docs/v3/decisions/decision-log.md) and [Director chapter 14](https://github.com/tobiasbernting/varldstradet/blob/6916fc6/docs/v3/design/14-multiplayer-and-family-play.md) supersede earlier invitation and host assumptions. [Engine 0843a6f](https://github.com/tobiasbernting/varldstradet/blob/0843a6f/docs/v3/technical/architecture.md) proposes a single simulation authority, hero leases, support IDs, scene revisions and transactional receipts. These can represent the outcomes below. Membership alone leaves household equality unspecified. Freezing a chapter alone would still allow guests to progress after host loss. Require explicit admission and suspension rules in either delivery option.

**Acceptance cases for later verification.** These are paper checks. No runtime result is claimed.

| Case | Action and required result |
|---|---|
| Private invitation | Before showing party details, verify authenticated account, invited hero and host belong to one household. Recheck on acceptance and reconnect. Reject forwarded invites from an outside account even with an empty seat. Reveal no roster, chapter, journal or household records. Reject expired, reused or revoked invitations and a fifth concurrent player. An authorised reconnect replaces its old seat once. |
| Online solo | One hero uses the same authority and receipt rules. Take either route, leave a latched control, finish the crossing, save and resume alone. Only genuinely simultaneous raid jobs need companion support. On connection loss suspend safely. No offline advancement. |
| Pair | Recommend the least advanced compatible host. Preview chapter, spoilers, scaling and eligibility before consent. Reverse hosts in a new outing. Keep choices private and personal. A beginner joining after the release receives no retroactive shortcut. |
| Four players | A hosts and releases the bridge. B redirects the patrol above, C drains the channel below and D is a veteran guarding the courier. A, B and C are eligible. All three receive the shared outcome once after passage. Only B and C retain their respective discoveries. D keeps personal progress and gets at most one cosmetic helper mark. Verify solo completion still works if all guests leave. |
| Guest loss | Disconnect C while holding a lift. Provide a latch or handoff and a safe exit for everyone. Keep prior contributions. Rejoin at a safe landing with a fresh scene and receipts. Before personal confirmation leave an exclusive choice unset. After a committed confirmation with lost acknowledgement return its original receipt. Preserve conflicting decisions. |
| Host loss and wipe | Lose A before bridge commit, then repeat after commit. Suspend the entire party and prevent further awards or host substitution. Restore court or bridge respectively with A. Recover all four heroes once. A subsequent wipe resets chains, loose props and hazards together. Reject delayed impacts from the prior attempt. Retain earned facts, equipment and committed grants. |
| Split surfaces | Stack two heroes above two others. Reject attacks, revival, latch access and proximity credit through the deck. Allow a deliberately linked bell response and credit its operator. Cross a seam and move the target onto a lift during wind-up. Recheck reach and obstruction at resolution. Reject a stale hit without a false success cue. |

**Network and control review.** Repeat the moving-target and recovery cases with the [Engine adverse profile](https://github.com/tobiasbernting/varldstradet/blob/0843a6f/docs/v3/technical/performance-budgets.md) of 180 ms round trip, ±40 ms jitter, 3% loss and a ten-second outage. Observe remote movement, telegraph visibility, hit agreement and resynchronisation within five seconds of restored connectivity. Record any wrong-floor correction, duplicate grant, lost unlock or stranded player as a failure. Use private wait, look, help and ready pings with direction, elevation and named landing. Require consent for regroup. Test muted and without built-in voice.

**Questions at 6196df6, resolved for planning below.** Show how each candidate enforces household membership, preserves pending participation without inventing consent, suspends the host session and validates authored outcomes. Confirm how a moving target is judged under latency and which rejection feedback reaches Sol. Gameplay will compare the revised contracts against this matrix. Architecture approval remains with Engine.

## Gameplay verdict on Engine 17cb863

**Compatible for planning.** Checked the [household contract](https://github.com/tobiasbernting/varldstradet/blob/17cb8636ac067bf5cb003f5877683037953ab18b/docs/v3/technical/architecture.md#household-and-device-acceptance) and [Decision 02, C7–10](https://github.com/tobiasbernting/varldstradet/blob/17cb8636ac067bf5cb003f5877683037953ab18b/docs/v3/technical/architecture-verdict.md) against the matrix above and [Sol's presentation states](https://github.com/tobiasbernting/varldstradet/blob/6cd68d2/docs/v3/art/ui-delivery-estimate.md). No gameplay mismatch found for the preferred browser path or the installed contingency. These are expected results for future tests.

| Boundary | Paired cases to retain |
|---|---|
| Admission | A forwarded invitation fails before any household details appear. A returning authorised fourth player replaces one seat. Race two applicants for the last place and admit at most one. |
| Solo and host loss | Disconnect the solo hero or host on either side of bridge commitment. Suspend all progress. Resume with the same host at court before commitment or bridge afterward. A stale guest action cannot release the bridge during suspension. |
| Four-player consent | Disconnect C after drainage but before confirming an exclusive choice. Preserve qualifying participation, discard the offer and require a fresh decision. If confirmation committed first, recover its receipt without another grant. Keep A/B/C credit, separate clues and D's cosmetic limit as above. A timeout never decides for the player. |
| Moving targets | A reachable same-surface strike must pass historical and impact checks. Cover, changed topology or a discontinuous lift invalidates it even inside the motion tolerance. Report the reason and retry direction. The 1.44 m travelled at 8 m/s over 180 ms grants no extra reach. Apply C8's invalid-hit and apparent-miss limits separately. |
| Authoring | At either entrance a bell or stone earns diversion credit only when the patrol reacts. A sound without response earns none. A sluice request without channel opening earns none. Passage grants one outcome even if both routes succeeded. Reject a missing solo exit or retired landing without successor before release. |

**Effort boundary.** Gameplay defines rules, fixture inputs and expected per-hero facts, shared changes, rejection reasons and reward counts. Engine owns adapters, schema and semantic validation, import parity, replay harness and fault injection. Sol owns accessible presentation and human checks. Count Gameplay once at 2–4 person-weeks for A and 15–26 cumulative through D for one runtime, consistent with [Director 90a1b0a](https://github.com/tobiasbernting/varldstradet/blob/90a1b0a/docs/v3/roadmap/production-roadmap.md). The 60-second offer timeout and motion tolerance are tuning assumptions. Runtime evidence and final acceptance remain outstanding. The subsequent [P07 scope decision](gameplay-roadmap.md#p07-scope) supersedes the milestone 0 hold.

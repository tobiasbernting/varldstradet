# 2 · Playing together

[Roadmap](../PLAN.md) · [Baseline](../GAMEPLAY-MAP.md#shared-money-and-rewards)

## 2.1 Make joining voluntary

The [server](../packages/shared/src/runsim.ts#L640) currently selects nearby heroes before applying difficulty caps. Someone browsing the lobby can join unintentionally or prevent a party from leaving.

- [x] Keep proximity as the invitation rule. Show portrait, selected dungeon, difficulty and “Redo” or “Stanna här” to each eligible player. Let a solo starter depart immediately.
- [x] Add a server-owned, short-lived invitation ID and readiness messages to the [protocol](../packages/shared/src/protocol.ts). Authenticate each response as that connection's hero. Broadcast accepted seats to the [arch](../packages/client/src/ui/run.ts).
- [x] Clear readiness on departure, disconnect or material changes to dungeon or difficulty. Reject stale replies. On Start, revalidate eligibility, parent limits and capacity atomically. Use the existing four-human limit. Update the three-hero wording in the README when implementing.
- [ ] Verify a nearby capped bystander can stay home, a capped participant cannot bypass limits, simultaneous starts create one run, and a fifth player cannot displace a ready hero. Preserve late join, companion replacement and Gå hem. Update [bot setup](../packages/shared/src/runplay.ts) to exercise actual readiness.

> Implementation: invitations, accepted seats and launch validation are in place; browser and full-CI checks remain.

## 2.2 Resolve equal votes consistently

- [x] Reuse the rotating Stigfinnare portrait and [route tie rule](../packages/shared/src/runsim.ts#L1299) for [events](../packages/shared/src/runsim.ts#L1116). Keep personal rune picks independent.
- [x] Advance the deciding turn once per resolved group vote. Preserve strict majorities, timeout, affordable fallback and no-vote behavior. Recheck funds before paying for the chosen outcome.
- [x] Test two successive splits with the same fast voter, a three-way tie, missing Stigfinnare, disconnect during voting and no votes. Show the deciding portrait before votes start and the winning choice after resolution.

## 2.3 Explain shared spending and the trip home

- [x] At Bram, show recipient, current and remaining purse, and estimated bonus per hero if the run ended now. Use [seedsFromSilver](../packages/shared/src/events.ts#L112) and live prices. Show this on focus or selection before a touch purchase as well as with mouse and gamepad.
- [x] Refresh previews after another purchase. Reject stale or unaffordable purchases without charging twice. Keep one shared purse and instant solo shopping.
- [x] Carry the existing end message's silver through the [client](../packages/client/src/run.ts) to the summary. Break earned seeds into run rewards and conversion bonus without counting the bonus twice. Show trophy destination and one affordable tree upgrade, if any.
- [x] Test 11, 12 and 13 silver. At 120 silver a 90-silver rune leaves 30 and changes the projected bonus from ten to two per hero. Check victory and wipe, two buyers racing for the same funds, and a player who left before payout.
- [x] After the accounting is clear, trial one personal recognition per hero using already recorded actions. Prefer concrete contributions such as helping a friend. Avoid rankings and omit recognition when evidence is unavailable.

**Playtest exit criterion.** Both players can identify who receives an item, point to what remains in the purse and explain the seeds awarded at home. If spending still causes disputes, test a teammate confirmation for large personal purchases separately.

Implementation review (shop accounting): Prices and purse conversion are shown on affordable wares before purchase; the summary separates the included conversion from total seeds. Code review confirmed the server checks stock and funds before deducting and broadcasts updated state. Conversion boundary coverage includes 11, 12, 13, 30 and 120 silver.

Follow-up: purchases include the displayed run, stop and purse; stale requests are rejected and refreshed. The summary suggests an affordable tree node and identifies where an upgraded trophy is. Integration tests cover purchase races, repeated potion requests, victory and wipe payouts, and a hero leaving before payout. First tap still buys: previews are rendered on the cards beforehand. A witnessed Samslag with another human earns a personal mention. Family playtesting remains open.

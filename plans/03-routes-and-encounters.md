# 3 · Routes and encounters

[Roadmap](../PLAN.md) · [Route evidence](../GAMEPLAY-MAP.md#level-design--make-route-votes-meaningful)

## 3.1 Show why two paths differ

- [x] Derive compact previews from the [seeded stop plan](../packages/shared/src/runmap.ts) for reachable choices. Include required group count and one known distinction such as a special opponent or guaranteed reward. Avoid exposing hidden event outcomes.
- [x] Extend the [route snapshot](../packages/shared/src/protocol.ts) and [vote cards](../packages/client/src/ui/run.ts#L518). Keep destination icons and Stigfinnare. Use repeated group icons plus an accessible Swedish label. Reserve “=” for equivalent displayed information. Do not equate group count with difficulty.
- [x] Pin Draugkryptan, Mycket lätt, seed 1, node 2. Node 4 has five groups with 19 monsters. Node 5 has four with 14. Both lead to nodes 6 and 7. A player should be able to point to the shorter option before voting.
- [x] Sweep seeds 1–1,000 across all nine dungeons on Mycket lätt and Medel. Compare preview counts against generated stops, including treasure and elite encounters. Count eligible forks separately from player visits. Verify unchanged layouts, rewards and vote timing.

## 3.2 Connect Vulkan's required rooms

- [x] Connect pack rooms A and B with link [1,2] in the [Vulkan template](../packages/shared/src/run.ts#L397). The [stop builder](../packages/shared/src/runmap.ts#L369) removes the old rest and side rooms. Keep the exit behind A and require both groups of rooms to clear.
- [x] Show each branch's completion at the fork and gate with distinct symbols and filled states. Derive progress from required packs, including after a reconnect.
- [x] Test Draugkryptan on Medel with seed/node pairs 1/7, 2/1, 3/10 and 6/16. Cover all four mirrors. Check direct A–B travel without the start room, blocked exit before both clears and reachable exit afterward. The prototype saved 26 tile steps in each case.
- [ ] Test both clear orders, a split party and solo pathfinding. Sweep all layouts for disconnected rooms and bypassable gates.

## 3.3 Pilot one optional encounter after specialization

Use the first stop after the miniboss to practise a new ability. Preserve ten rows, both guaranteed rest opportunities in the wings, row 9 rest and access to shops.

- [x] Prototype Frost's rescue in one reachable row 6 lane while retaining an ordinary alternative. Show a frozen friendly NPC and a safe demonstration. Let any class free the ally. Repeat with a familiar group, then under light time pressure. Reuse the visual cue for Rimtursen.
- [x] Reuse the [Skogen rör sig wave lifecycle](../packages/shared/src/runsim.ts#L1613) and [event authoring rules](../CONTRIBUTING.md). Include a free fallback, a clear finish and a single payout. Fall back safely if the target disappears. Keep skipped lessons and failed attempts free of permanent penalties.
- [ ] Add deterministic fixtures, a development jump and bot handling. Test every class solo, mixed parties, disconnected participants, timeout, wipe and re-entry. Confirm no duplicate rewards or stranded players. Compare duration and route choice with the normal lane.
- [ ] Watch a first-time pair encounter the boss. Expand only if players recognize the cue and attempt the rescue without coaching. If successful, trial one unusual encounter opportunity per run with a regular bypass.

Implementation note: the development-only `runnext` jump `frost-rescue` uses `frostPilotLane` to select a reachable row 6 candidate when a normal bypass and a shop remain. Some routes have no eligible lane. The prototype includes a safe rescue, timed repeat with waves, free skip and bot ice targeting; it is not part of normal route generation. First-time player observation, route-choice comparison and broader lifecycle coverage remain open.

## 3.4 Expand one dungeon at a time

These are candidates after the Frost pilot. Prototype one room before adding a full dungeon rule. Each must work solo, communicate without color alone and leave a path forward after mistakes.

| Dungeon | First interaction | Later challenge |
|---|---|---|
| Draugkryptan | Light a brazier | Reveal a shortcut by lighting a sequence |
| Frostjättens borg | Free a frozen NPC | Recognize the boss's freeze on a friend |
| Surts smedja | Redirect a lava channel | Reopen a route during an encounter |
| Helheim | Follow one spirit | Recognize a safe trail through several apparitions |
| Svartalfheims gruvor | Switch a minecart track | Collect treasure on a timed detour |
| Havsormens tempel | Watch a tide reveal a crossing | Regroup before water returns |
| Alvernas lund | Spot a false reflection | Identify the real target among illusions |
| Fenrisklyftan | Call a moving platform | Escort lost animals across a gap |
| Bifrost | Recall two familiar cues | Combine them in a cooperative floor puzzle |

Keep an ordinary escape route from prototypes. Retire a mechanic if players repeatedly wait for another class or need an adult to read the solution.

### Route verification

The seed 1 regression checks five groups with 19 monsters against four with 14 and identical outgoing edges. The sweep checked 336,436 generated stops across 18,000 routes. Each level had 67,895 eligible forks. Required group counts differed at 52,197 on Mycket lätt and 49,409 on Medel. These are graph counts, not player visits. No reward or voting timer changes were made.

The four Vulkan mirrors have a tile path between the two rooms with the start room excluded. Tests check the closed gate and open exit, plus both clear orders. Human split-party playtesting is pending.

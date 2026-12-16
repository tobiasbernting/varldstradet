# 3 · Routes and encounters

[Roadmap](../PLAN.md) · [Route evidence](../GAMEPLAY-MAP.md#level-design--make-route-votes-meaningful)

## 3.1 Show why two paths differ

- [ ] Derive compact previews from the [seeded stop plan](../packages/shared/src/runmap.ts) for reachable choices. Include required group count and one known distinction such as a special opponent or guaranteed reward. Avoid exposing hidden event outcomes.
- [ ] Extend the [route snapshot](../packages/shared/src/protocol.ts) and [vote cards](../packages/client/src/ui/run.ts#L518). Keep destination icons and Stigfinnare. Use repeated group icons plus an accessible Swedish label. Reserve “=” for equivalent displayed information. Do not equate group count with difficulty.
- [ ] Pin Draugkryptan, Mycket lätt, seed 1, node 2. Node 4 has five groups with 19 monsters. Node 5 has four with 14. Both lead to nodes 6 and 7. A player should be able to point to the shorter option before voting.
- [ ] Sweep seeds 1–1,000 across all nine dungeons on Mycket lätt and Medel. Compare preview counts against generated stops, including treasure and elite encounters. Count eligible forks separately from player visits. Verify unchanged layouts, rewards and vote timing.

## 3.2 Connect Vulkan's required rooms

- [ ] Connect pack rooms A and B with link [1,2] in the [Vulkan template](../packages/shared/src/run.ts#L397). The [stop builder](../packages/shared/src/runmap.ts#L369) removes the old rest and side rooms. Keep the exit behind A and require both groups of rooms to clear.
- [ ] Show each branch's completion at the fork and gate with distinct symbols and filled states. Derive progress from required packs, including after a reconnect.
- [ ] Test Draugkryptan on Medel with seed/node pairs 1/7, 2/1, 3/10 and 6/16. Cover all four mirrors. Check direct A–B travel without the start room, blocked exit before both clears and reachable exit afterward. The prototype saved 26 tile steps in each case.
- [ ] Test both clear orders, a split party and solo pathfinding. Sweep all layouts for disconnected rooms and bypassable gates.

## 3.3 Pilot one optional encounter after specialization

Use the first stop after the miniboss to practise a new ability. Preserve ten rows, both guaranteed rest opportunities in the wings, row 9 rest and access to shops.

- [ ] Prototype Frost's rescue in one reachable row 6 lane while retaining an ordinary alternative. Show a frozen friendly NPC and a safe demonstration. Let any class free the ally. Repeat with a familiar group, then under light time pressure. Reuse the visual cue for Rimtursen.
- [ ] Reuse the [Skogen rör sig wave lifecycle](../packages/shared/src/runsim.ts#L1613) and [event authoring rules](../CONTRIBUTING.md). Include a free fallback, a clear finish and a single payout. Fall back safely if the target disappears. Keep skipped lessons and failed attempts free of permanent penalties.
- [ ] Add deterministic fixtures, a development jump and bot handling. Test every class solo, mixed parties, disconnected participants, timeout, wipe and re-entry. Confirm no duplicate rewards or stranded players. Compare duration and route choice with the normal lane.
- [ ] Watch a first-time pair encounter the boss. Expand only if players recognize the cue and attempt the rescue without coaching. If successful, trial one unusual encounter opportunity per run with a regular bypass.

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

### Implementation evidence (partial)

- Seed 1, Draugkryptan, Mycket lätt: the generated destinations 4 and 5 require five and four groups respectively; a focused shared test pins these counts. Vote cards show repeated group symbols and an accessible Swedish count. The comparison for `=` includes the count.
- Vulkan's template now links pack rooms A and B. Branch completion indicators, traversal and gate checks, broad seed sweeps, and player-facing review remain open; the two sections above are not complete.
- Branch indicators now derive from live required packs and are sent again when a required group falls. Focused simulation tests cover both clear orders and verify that the gate stays closed until both are clear. Spatial readability, split-party travel, reconnect and tile-level bypass checks remain to be reviewed.

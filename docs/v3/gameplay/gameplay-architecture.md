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

**Recovery cases for [Engine #176](https://github.com/tobiasbernting/varldstradet/issues/176).** Preserve participation through a temporary disconnect. Record pending credit for qualified contributors at resolution. Rejoin from the latest safe landing with current state. On host departure, suspend at the last confirmed checkpoint pending a host policy. Never promote another hero's story implicitly. If a location no longer resolves, use its designated safe entrance, then the home quay. Test reload after a confirmed unlock and before its notification. The bridge must exist and the reward appear once.

## Simulation contracts to review

- **Movement and combat.** Use camera-relative movement, soft directional targeting and optional lock. Filter by reachable surface and unobstructed attack volume before ranking. Check charge paths and blink destinations. Reserve resources on accepted casts, define refund on interruption per ability, and preserve remaining cooldowns across reconnect. Separate wind-up, impact and recovery. Preview threats through motion, shapes and sound. Revive uses a generous reachable ally target.
- **Encounter.** Patrol → investigate → warn → pursue → return. Sound can redirect the patrol before combat. A lost path leads back to a safe post. A surrendered guardian can end a fight. Scale simultaneous tasks to available participants at safe transitions. If a partner leaves mid-hold, latch or supply assistance immediately.
- **Living watershed.** Link mill, ferry and inn. Rising water changes posts and diverts the mule. Ferry staff warn travellers, the inn waits for supplies. Clearing the jam restores service early. An escort enables supper independently. Inaction restores normal service after a bounded interval without awarding a rescue. The ridge remains passable. After the forge, the repaired hammer warns the valley. Keep the durable hammer separate from today's water.
- **NPC priority.** Safety overrides escort, then conversation, event duty and ordinary schedule. Resume at the nearest valid waypoint. If an NPC is absent, give a location clue or alternate witness. Never despawn a passenger in transit. On area return, derive current duty from elapsed session time and resolved outcomes without replaying rewards.
- **Test boundary.** Engine and Opus should evaluate stacked actors, lost acknowledgements, save versions and simultaneous reset on disposable data. Gameplay supplies expected outcomes. Sol reviews muted cues, action priority and reward readability. No storage format or migration is selected here.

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

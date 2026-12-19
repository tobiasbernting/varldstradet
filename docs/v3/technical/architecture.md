# Proposed runtime and data contracts

**Planning contract.** [Decision 02](architecture-verdict.md) governs both delivery options. Browser first, one household, 1–4 online, no built-in voice through family testing. Director owns gameplay semantics.

## One authority per party

| Boundary | Responsibilities | Contract |
|---|---|---|
| Babylon.js browser client (Godot native contingency) | Controls, camera, predicted local motor, interpolated peers, visuals, Swedish UI and accessibility | Sends intentions. Reads versioned snapshots and confirmed outcomes. Local caches are replaceable. |
| Node party worker (Godot headless contingency) | Sole writer of party simulation, clock, collision, nav, NPCs, combat, chapter projection, checkpoints and eligibility | Runs the same pinned movement code and collision bake as clients. Submits authenticated durable commands. No DB credentials on clients. |
| TypeScript service | Family access, roster, session allocation, short-lived tickets, schema validation and transactional persistence | HTTPS for clients, authenticated private server API. Adapt audited v2 components behind v3 contracts. |
| Isolated Postgres and versioned content store | Hero revisions, family unlocks, receipts, session checkpoints and immutable manifests | Separate credentials, backups and release namespace. No writes or reads against live v2 during proof. |

Start with one isolated authority per active party, idle shutdown after checkpoint. The host chooses the chapter. The server owns the simulation even in solo play. Party members may separate across loaded cells. Keep realm travel in the same process initially. Confirm destination readiness before releasing source residency. Defer distributed handoff, public matchmaking, voice and global persistent simulation pending scope and safety review.

### Session protocol

1. Authenticate and authorize hero membership. Allocate an exclusive hero lease with a fencing generation. Bind a short-lived single-use join ticket to session, hero, protocol major and content hash. Reject incompatible peers before spawn. Require WSS and verify endpoint identity. Keep tokens out of logs.
2. At 30 Hz consume bounded, sequenced input frames (tick, move axes, facing yaw, buttons, action ID and optional target). Drop repeats and stale generations. Cap speed, step, range, cooldowns and line of sight on authority. Neutralize missing sustained input after a short timeout. Validate every interaction against current world state.
3. Send sequenced replaceable snapshots at 15 Hz with server tick, acknowledged input, baseline ID, entity transforms, velocity, motor mode and support ID. Request full state on a missing baseline. Use logical priority queues on one reliable stream for joins, topology changes and transaction receipts. Revalidate late actions. Never depend on cross-channel order.
4. Predict the local capsule, rewind to acknowledged state and replay remaining inputs. Smooth visual corrections only. Buffer remote motion initially by 150–180 ms. Snap on discontinuities or floor changes. Physics is not assumed bitwise deterministic.
5. On reconnect rotate lease, load a fresh baseline and reconcile durable receipts before enabling input. Suspend the entire session on host loss. On crash recover the last committed safe point.

## Geography and simulation

Represent the nine realms as a graph of stable realm and crossing IDs with prerequisites, return anchors and views in both directions. Each realm has a metric frame, Y up, forward −Z. Start with 64 m horizontal cells plus explicit vertical volumes and portal adjacency. Use region-local transforms for distant realms. A cell key includes realm, grid X/Z and stratum. A support surface ID distinguishes a bridge, deck or tunnel even at identical map coordinates.

Author terrain as stitched meshes with shared edge samples. Cut openings for modular caves. Split by visibility and traversal, keeping the Hall-to-docks vista and the harbour silhouette as persistent low-detail proxies. Meshes, simplified static collision, nav regions, anchors, lightmaps, spawn sets and dependencies share a manifest hash. Test edge normals, nav joins and collision gaps in both directions.

- Stream from the union of party positions on the server. Each client prioritizes its own reachable neighbours, velocity cone and visible portals. Start with a 3×3 near ring per active stratum, extend along fast routes based on speed × measured worst load time plus braking distance. Budget vertical neighbours separately. Use hysteresis and reference counts for actors, lifts and transitions.
- Queue dependencies, decode off-thread, activate collision and navigation before entry, then visuals within a per-frame allowance. Retain the prior safe cell until readiness. On failure stop at solid ground and retry or return to an anchor. Repeated visible barriers fail the continuity gate. Evict high detail first. Never stream by camera direction alone.
- Replicate by spatial relevance plus visible connected volumes, party status and audible events. A bell may alert an upstairs patrol through an authored acoustic link. A melee strike still needs range and unobstructed geometry.
- Bake agent-sized navigation regions and explicit gated links for ladders, lifts, sluices and ferries. Change collision, path links and presentation on the same revision. Replan on invalidation. Run nearby NPC state machines at a staggered cadence. For distant cells advance scheduled flood, mill and ferry events from session time, with deterministic event IDs and bounded catch-up. Maintain a viable ridge route.

## Hands, camera and collision

Map WASD plus mouse and left stick plus right drag to the same camera-relative planar input. Normalize diagonal motion and preserve analog magnitude. Release pointer in menus and clear held actions on focus loss. Use grounded, airborne, wading, marked climb and riding states. Start with a 1.8 m capsule height, 0.35 m radius, 0.3 m step and 45° slope limit as tuning hypotheses. Sweep and slide, snap downward only when grounded, validate landing headroom, carry platform-local offsets and cap displacement per tick. Use in-place locomotion. Animation follows the motor.

Begin 4.5 m behind the hero at 65° horizontal FOV. Convert to vertical with 2 atan(tan(32.5°) / aspect) where needed. Frame boots low, constrain pitch, sweep a near-plane-sized volume from shoulder to desired camera, retract immediately and ease outward. Fade foliage and obstructing hero surfaces locally. Preserve floor warnings. Separate camera blockers, actors, static world, hurtboxes, water triggers and interactables by mask. Use simple convex dynamic colliders, static triangle surfaces and swept fast attacks. Drive lifts and skiffs kinematically on the server.

Allow free orbit, optional recenter and lock cycling, gentle group pullback, forgiving revive selection, rear indicators, adjustable sensitivity, reduced motion and no bob. Test touch capture with two fingers plus an action, safe areas and menu transitions. Director approves tuning and crypt clearance with Sol.

## Content contract with Sol

Retain editable DCC sources separately. Export glTF 2.0 GLB in metres with documented axes, applied scale, feet origin, neutral pose, stable skeleton version, bone names and hand/back sockets. Specify animation clip IDs, loop flags, contact markers and equipment hide masks. Skinned clothes share bind pose and weights policy. Rigid weapons attach to sockets. Include LODs, separate collision and camera proxies, material slots, sRGB colour and linear data maps. Prefer painted opaque surfaces, baked indirect light, one shadowed sun, cheap water normals and capped local weather. Gameplay cues survive low settings and muted audio.

Every import carries stable ID, revision, source digest, license, provenance including AI assistance, reviewer, bounds, dependencies and tier costs. Pin exporter and importer. Fail CI on missing sockets, duplicate IDs, broken clip references, incorrect scale, orphan anchors or mismatched server collision hashes. Review silhouette at tablet size, clipping on stairs and overhead strikes, and Swedish descriptions. Generated scripts and assets need human review and rights clearance. No private family data in generation tools.

## Persistence and migration

Use versioned JSONB documents behind typed validators. Keep schema, content and network versions independent.

| Scope | Required fields and invariants |
|---|---|
| Family | familyId, revision, appearance IDs and chronicle entries shared across characters |
| Hero | heroId, familyId, class, XP, level, loadout, gear instance IDs, quest facts, discoveries, persistent repairs, shortcut IDs, last change and leads. Independent per class character. |
| Location | realm, cell, stratum, support, local XYZ metres, yaw radians, safeAnchorId and content revision. Validate bounds, ground, headroom and access on restore. |
| Session | sessionId, host chapter, participant IDs, checkpoint, event epoch, weather, patrol and puzzle state. Reset encounter props and boss chains together on wipe. |
| Receipt | unique operation ID, event ID, beneficiary, grant kind, expected revision and committed result. Retry returns the prior result. |

Commit at discovery, safe landing and durable unlock. In one transaction check lease and revision, write checkpoint and eligible hero deltas plus receipts, then acknowledge. Exclude temporary scaling from saved levels. Helpers receive only approved rewards. Never replace a guest's unlock set with the host's. On conflict reload and reconcile by event ID. On outage pause durable progress and retry visibly.

Start with disposable fixtures. Later, with approval for sanitized copies, fingerprint source schema and snapshot, map class/item/quest IDs through reviewed tables, and map legacy area and tile to a curated safe anchor. Never infer elevation from two coordinates. For missing support try last safe landing, realm entry, then home quay. Quarantine unknown ownership or unmapped rewards with a report. Preserve originals. Run twice into isolated v3 storage, compare counts, ownership, balances, unlocks and normalized hashes, then rehearse restore. Reject future schema versions safely. Any live import needs separate Tobias approval, a write freeze, verified backups, reconciliation of post-cutover writes and rollback rehearsal. Keep v2 playable and independent.

## Director decisions and clearance review

[Director response in #176](https://github.com/tobiasbernting/varldstradet/issues/176) confirms continuous control from ridge through crypt and home. Only physical realm thresholds may use a short disclosed transfer with a view back, party readiness and safe cancellation. Preserve personal choices, award eligible outcomes once, grant helpers a cosmetic memory and prevent remote chapter skips. Evaluate participation from server-side presence and relevant actions at the event, record the eligibility snapshot before commit and show guests the consequence before a binding choice. Never require a last hit.

For the first clearance study try 3 m wide, 3 m high passages, 5 m turning bays and a 0.25 m camera sweep radius enlarged to cover the near plane. Reserve 5 m behind inspection positions where possible. Test a reduced arm down to 1.2 m with steps, low lintels and tall gear. Widen or raise geometry if retreat direction, boots or warnings disappear. Record minimum passing cross-sections on 4:3 and 16:9 before Sol freezes modules. No automatic turn during inspection.

## Interface review

Adopt [Sol's 76e11d4 contract](https://github.com/tobiasbernting/varldstradet/blob/76e11d47518a516787b67a4ae2084edcebce0cca/docs/v3/art/3d-asset-contract.md) as the proof baseline. Convert +Z asset forward to −Z motor forward once at the visual root and test a labelled direction marker. Use the JSON sidecar, hand_r, hand_l, back and head sockets, 0.5 m snap grid and 2 m bays. Count handhelds separately. Evaluate 30 Hz clip samples against fast motions. Gameplay supplies interaction state and traversal rules. Engine builds and validates the nav graph. Visual markers cannot grant hits.

## Household and device acceptance

Apply [Gameplay 6196df6](https://github.com/tobiasbernting/varldstradet/blob/6196df6/docs/v3/gameplay/gameplay-architecture.md) in the common TypeScript service for both runtimes. Verify authenticated account, invited hero and host household equality before revealing even a roster, again at acceptance and reconnect. Reject revoked, forwarded, expired, reused or fifth-seat joins atomically. Rotate a reconnecting seat once. Suspend on host or solo loss, fence old writers, reject further advances and resume only with that host from the confirmed checkpoint. A wipe advances the encounter epoch and invalidates late attacks.

Record contributions by encounter, hero, event, stratum and support when a meaningful effect occurs. Retain protective participation through guest loss. Latch or release abandoned controls safely. A releases, B diverts, C drains and veteran D protects. A/B/C earn the crossing once, B/C keep distinct clues and D gets at most one cosmetic memory. No backward grants to late joiners. Preserve qualified pending credit independently of consent. Show private Swedish consequence and pending state. Bind a choice to its offered revision. Cancel unconfirmed offers on disconnect or after a proposed 60 seconds, allow a fresh offer, never auto-choose. Serialize host loss against commit. Recover the earlier court or committed bridge accordingly. Replay confirmed receipts once.

For [Sol 6cd68d2](https://github.com/tobiasbernting/varldstradet/blob/6cd68d2/docs/v3/art/ui-delivery-estimate.md), Engine accepts GLB plus sidecar for planning. Pin Babylon glTF loader with engine, convert proxies by role to Rapier collision and separate camera masks, verify forward marker, walk, socket, grip and attached proxy after reload. Use discrete LOD meshes and instance repeated opaque props. Probe ASTC/ETC2 or BC support, budget decoded fallback before loading. Engine owns tier enforcement. Repeat the same fixtures with Godot importer if justified.

Compare quay axe, uphill aqueduct, dusk roofs, Court lantern and rainy bridge on both tiers. Require 4/5 recognition per device for weapon, route and threat. Test orbit with concurrent action, 48 logical pixel targets, scaled Swedish text, 4.5:1 normal contrast, 3:1 large text and controls, keyboard escape and restored focus. Expose pending, helper, confirmed, rejected and reconnect states to DOM semantics or native accessibility APIs. Test screen-reader announcements once per outcome, private directional pings with elevation and named landing, muted warnings and consent before regroup. A silent canvas or inaccessible native control fails even at target fps.

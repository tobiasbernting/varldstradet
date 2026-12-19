# Architecture decision 02 · browser first

**Astra Engine approves the following architecture for planning milestones 1–2. Hold at milestone 0.** This decision supersedes the native default, effort and transport assumptions of [0843a6f](https://github.com/tobiasbernting/varldstradet/tree/0843a6f/docs/v3/technical). It authorises no build, purchase, host use or production. Only Tobias can approve a specific consolidated plan. No performance claim follows from this paper review.

**Evidence.** [Producer constraints c8efa2a](https://github.com/tobiasbernting/varldstradet/commit/c8efa2a), [Director 6916fc6](https://github.com/tobiasbernting/varldstradet/tree/6916fc6/docs/v3), [Gameplay 6196df6](https://github.com/tobiasbernting/varldstradet/tree/6196df6/docs/v3/gameplay), [Sol 6cd68d2](https://github.com/tobiasbernting/varldstradet/tree/6cd68d2/docs/v3/art), [DevOps bb1236f](https://github.com/tobiasbernting/varldstradet/tree/bb1236f/docs/v3/infrastructure). The [audit questions](https://github.com/tobiasbernting/varldstradet/blob/86e766e/docs/v3/audit/architecture-review.md) are addressed below. No external reviewer is required.

## C1 · Choose one path

Use Babylon.js with WebGL2, a Swedish DOM interface and TypeScript. Share version-pinned Rapier WASM collision, movement and rules between browser prediction and a Node party worker. Keep Babylon presentation out of the authority. Begin with Windows Edge and macOS Safari, then physical iPad Safari and Android Chrome. Test storage pressure, canvas context loss, browser zoom, focus, pointer capture and foreground return. WebGPU is optional. This honours browser preference and preserves a path for existing web testing. [PR 42](https://github.com/tobiasbernting/varldstradet/pull/42) documents a return to browser delivery without establishing a 3D engine failure.

Reserve Godot 4 native with matching headless simulation and typed GDScript for a demonstrated quality gap. Both paths use the same service, signed household tickets, WSS, content IDs, outcome fixtures, scene, hardware, quality, camera, replay route and [performance gates](performance-budgets.md). Native uses built-in physics and navigation. Browser uses baked Recast regions and explicit traversal links with the same support IDs. Compare observable outcomes across candidates, never exact floating point positions.

**Switch rule.** After one bounded browser tuning pass repeat three runs per affected device. Escalate a reproducible platform-specific failure in at least two runs (frame or memory budget, lost input, recovery or combat limits) or a repeat failure of the 4/5 recognition test per device. Any safety or state corruption failure stops immediately. Isolate the cause. Fix shared content, backend and network defects in place. Only request an installed alternative if browser limits prevent a fix that preserves quality. Require separate authority to compare native, a pass on the identical failing workload and all other supported devices, and Director quality and Tobias distribution/cost approval before switching. No permanent dual client assumed.

## C2–3 · Same scope, two estimates

**Assumptions in technical person-weeks.** One chosen path through one finished district. A covers milestones 1 and 2 together. A–D includes A. Each line includes its own integration. These replace earlier Engine totals. Estimates use task decomposition, not measured velocity.

| Engine work | Browser A | Installed A | Browser A–D | Installed A–D |
|---|---:|---:|---:|---:|
| Scene, motor, nav, two cells then region, rig import and profiling | 2–3 | 1–2 | 8–13 | 6–10 |
| Authority, household, WSS, receipts, recovery and restore | 1–2 | 1–2 | 5–8 | 5–8 |
| Rule adapters, parity fixtures and content validation | 0.5–1 | 1–2 | 2–4 | 4–7 |
| Shell, input APIs and state transport for accessible Swedish UI | 0.5–1 | 1–2 | 2–4 | 4–7 |
| Input replay harness, fault injection and device instrumentation | 0.5–1 | 1–2 | 2–4 | 3–5 |
| Client release integration, cache/version or package/signing hooks | 0.5–1 | 1–2 | 1–2 | 2–4 |
| Built-in voice through family test | 0 | 0 | 0 | 0 |
| **Engine total** | **5–9** | **6–12** | **20–35** | **24–41** |

Incremental B/C/D working allocations are 5–9 / 6–10 / 4–7 browser and 6–10 / 7–11 / 5–8 installed. The shared server contract costs both paths. Browser pays for streaming, memory disposal and navigation integration. Installed pays for GDScript ports and platform exports. Inspected v2 at 75f5fc8 including shared/src/sagasim.ts, client/src/a11y.ts and tests/astra/playwright.config.mjs. Extract non-spatial rule examples, test equivalent health, eligibility and reward outputs, replace flat reach tests. Web tools help automate DOM flows but cannot certify a canvas or tablet. Native needs an input driver and focus bridge.

Gameplay's 2–4 A and 15–26 A–D weeks cover scenario design and expected results separately. Sol counts 30–51 visual and 8–16 common UI days plus 5–9 browser or 10–18 installed, giving 43–76 or 48–85 days respectively. Sol owns views, accessible behaviour and human tests. Engine owns only the shell, input APIs, state transport and automation. DevOps owns certificates, runners, release operations and restore drills. Director reconciles these boundaries before adding ranges.

| Cost or recovery | Browser | Installed |
|---|---|---|
| Initial access and setup | Private HTTPS origin, WSS upgrade, expiring invite and versioned cache. No storefront. | Same access plus Windows trust/signing, signed and notarised Mac build, iPad provisioning and test distribution, Android signed package and installation policy. Confirm Mac availability and account eligibility. |
| Recurring per release, provisional operator allowance outside Engine | 0.5–1 person-day for publishing checks, cache and rollback | 1–3 person-days for four package checks, signing, tester renewals and rollback. Track certificate and beta expiry. |
| First incremental cash exposure | Origin, storage, transfer or CI over allowance | Same plus signing identity, Apple membership, Mac runner or device shortfall. A private Android package may avoid a store fee. |
| Interrupted update | Stage immutable manifest, retain prior cache, reauthenticate and restore committed state after eviction | Keep compatible signed prior build or roll forward with fixed package when downgrade is barred. Reauthenticate and restore server state. |
| Session failure | Restart worker, reload checkpoint and reconcile receipts | Restart headless instance, same checkpoint and receipt tests |

Setup labour for client hooks is in the table. Operations pricing, tester access, certificate quotes, CI quotas and device inventory require [#181](https://github.com/tobiasbernting/varldstradet/issues/181). A zero incremental cash scenario assumes all entitlements and capacity exist. No free resources confirmed.

## C4–6 and C9 · Infrastructure and household boundary

[Decision 03](infrastructure-review.md) verifies the revised DevOps assumptions and supersedes the operator time and CI examples here. Host suitability remains open.

At 75f5fc8 server/src/http.ts:485 constructs a WebSocket server and main.ts:16 runs migrations. Neither establishes a public TLS endpoint, tunnel configuration, database isolation or spare capacity. Reject automatic startup migrations for v3. Use WSS first on both paths, test proxy upgrade, origin checks, ticket expiry, idle timeout, reconnect and backpressure. Coalesce queued obsolete snapshots before send. TCP loss delays newer messages. Separate logical queues cannot undo that delay. A reported tunnel or host model is unverified. Consider authenticated native UDP only after measured WSS blocking and separately verified routing and cost. No assumption of public UDP, relay or live change.

One active household party, 1–4 online, voice excluded through family test. Reject outsiders. See [admission and recovery](architecture.md). Prefer existing hardware only on evidence. A distinct v3 database and runtime role, separate migration credentials, independent backup destination and resource limits are mandatory even on shared Postgres. Test restore to isolated storage and compare receipts, revisions and ownership against synthetic fixtures. Retain last compatible artifact and schema. Block rollback if it would discard newer committed outcomes.

**Independent sizing check.** At 64 KiB/s down and 16 KiB/s up per player, four clients need 2 Mib/s host outbound and 0.5 Mib/s inbound before bursts. At 40 party-hours this is 35.16 GiB outbound plus builds and retries. At the 512 MiB session ceiling, reserve at least 640 MiB for the session with 25% margin plus separately measured service, OS, database and backup peaks. A 20 ms tick at 30 Hz occupies 60% of a core if sustained serially. Require simultaneous peak testing with synthetic competing load, p99 tick ≤30 ms, no v2 budget displacement and 25% headroom above incremental peak CPU, memory, disk and bandwidth needs. Include backup overlap and restore workspace. No live inspection. If evidence is absent or fails, leave v2 untouched and return isolated hardware requirements to Director.

DevOps's earlier 20-user alpha allowance cannot price this household. Its sample 120 × 15 = 1,800 CI minutes excludes platform multipliers. Price actual runner minutes by OS after credits. Four 2 GB packages would transfer 8 GB per full rollout, not 200 GB for 100 downloads. Compare browser cold bytes and actual patch bytes on four devices. Monthly incremental cash equals extra power, backup/storage, CI, transfer and amortised signing fees. Divide by actual party-hours and disclose one-time equipment separately. Unknown headroom, fees and restore evidence remain open.

## C7–8 · Motion and hit acceptance

At 15 Hz an omitted sample spans 133 ms. Start interpolation at 150 ms typical and 180 ms adverse, adapting to observed arrival gaps up to 220 ms. Extrapolate at most 50 ms then hold. Request a full baseline on dependency loss. Inject snapshot omission separately from TCP loss. Compare against 20 Hz only within traffic budget. At 180 ms RTT a target moving at 8 m/s travels 1.44 m per round trip before presentation delay. Do not add that distance to attack reach.

Use a target ID, authenticated input sequence and server-estimated view tick clamped to 300 ms history. Validate historical range, facing, support and obstruction against recorded geometry. At impact recheck current support continuity, life, cooldown, obstruction and reach with at most 0.25 m tolerance for continuous same-surface motion. Reject stale topology, lift discontinuity or cover. Never rewind rewards. Provide pending then confirmed or reasoned rejection with retry direction to UI.

For each network profile and input, run 100 clearly aligned strafing strikes plus 100 blocked or out-of-range controls, including a moving lift. Compare logged screen-time eligibility against server decisions. Allow ≤2 typical or ≤5 adverse unexplained misses per 100, zero invalid hits, zero consecutive unexplained misses. Measure p95 remote correction against authoritative position at the displayed tick ≤0.25 m typical and ≤0.50 m adverse. Require p95 input-to-verdict ≤250/450 ms for immediate strikes outside outage. Record presentation age separately. Any wrong-floor snap, repeated apparent contact failure or unreadable telegraph blocks advancement.

## C10 · One authoring source

Gameplay authors versioned JSON validated by JSON Schema and semantic checks in TypeScript. Director approves meaning and Swedish lines. Export stable sorted bundles, text and cue references, anchor remaps and content digest once. Browser and Node consume the same bundle. Godot imports it as derived resources. Reject stale exports in CI and mismatched hashes on join. Require a successor for every retired landing, reachable solo exits, unique grant identities, alternate witnesses, three signs and supported verbs. Validate both entrances with a bell or stone emitting the same sound event. Credit diversion only on patrol response and sluice operation on channel opening. Boat passage resolves crossing once without sharing clues. Separate living boatman, dead courier, letter and first traveller facts. No new verb needed for these substitutions.

**Outstanding review.** Gameplay and Sol should compare this revision with #177 and #182. DevOps should supply #181 assumptions for a second independent check. Director reconciles #178. No production, platform exception or spending is approved.

# Independent review of Astra Engine's v3 architecture

Author: Opus (Senior Technical Advisor) · 2026-12-19

Reviewed: `planning/v3-engine@0843a6f` (`docs/v3/technical/architecture.md`, `engine-evaluation.md`, `performance-budgets.md`, `technical-risks.md`, `technical-roadmap.md`), read against `planning/v3-infrastructure@bb1236f`, `planning/v3-art-ui@76e11d4`, `planning/v3-gameplay@909ffb0`, `planning/v3-direction@ed2965b` and this audit (`docs/v3/audit/*`).

Verdict in one line: **the architecture is technically sound and unusually well specified for pre-production, but its engine recommendation rests on an unanswered product question (install vs browser), under-counts the cost of leaving TypeScript, and has four concrete gaps (hosting/UDP, voice, cross-family parties, combat latency) that should be closed before gate P exits.**

## 1. What I agree with (keep)

| Proposal | Why it holds |
|---|---|
| One authoritative simulation per party, server-owned even in solo | Fixes v2's client-authoritative movement (migration-risks R3). Correct for stacked routes and durable per-hero outcomes. |
| Shared motor code between prediction and authority, no bitwise determinism assumed, rewind-and-replay | The right answer to R3. It is also the strongest argument *for* a single-language stack, whichever language that is. |
| Cell key = realm + grid X/Z + **stratum**, plus a **support surface id** | Directly answers R2 (identical XZ on different floors). Should be mandatory in every position the protocol, saves and quest credit carry. |
| Location save = realm, cell, stratum, support, XYZ, yaw, `safeAnchorId`, content revision; "never infer elevation from two coordinates" | Correct, and it makes v2 → v3 import a mapping to curated anchors, which matches my reuse finding that v2 coordinates are void anyway. |
| Receipts with unique operation ids, leases with fencing generations | Idempotent grants are the only reliable fix for "disconnect after commit, before ack" (Engine's review case 2). |
| Keep a narrow TypeScript service for access, roster, persistence | Reuses the best-tested part of v2 (`access.ts`, `http.test.ts`, drizzle store). Reuse-assessment §A. |
| Physical-device gates, p95/p99 frame intervals, thermal loops, raw traces kept | Exactly what R5 needs. Budgets are hypotheses, labelled as such. |
| Sol's glTF contract as the proof baseline, axis conversion once at the visual root | Low risk; standard. |

## 2. Challenges (evidence first)

### C1 · The engine choice is being made before its deciding input. **Blocking for gate P.**
The evaluation itself says: browser required → Babylon + TS/Rapier; otherwise Godot. Tobias has not answered #176's distribution question. Meanwhile the history shows the cost of guessing: browser → Godot on 2026-11-02, Godot → browser on 2026-11-09 (PR 42, recorded as a product pivot, no technical failure stated; current-architecture §10). The original product premise is invite-only play for **the kids' friends**, on their own devices, joined by link (memory: online-play, 2026-12-17).
**Ask:** Tobias answers (a) must a friend's child be able to join from a link without installing anything, (b) which tablet models, (c) why Godot was dropped in November. Only then lock the engine.

### C2 · Native distribution to friends' tablets is a real operational cost not in the estimates.
An iPad build reaches non-family testers through TestFlight or the App Store. TestFlight builds expire after 90 days and external testing goes through Apple's beta review ([TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/overview-of-testflight/)); that needs an Apple Developer membership, a Mac in CI, and a release every ≤90 days to keep friends playing. macOS desktop builds need notarization; Windows builds without a certificate trigger SmartScreen. The roadmap's gate A asks to "prove signed install" but no effort line covers signing, provisioning and store/beta operations.
**Ask:** add a distribution line item to A (I estimate 1–2 person-weeks to set up, plus a recurring release chore) and have DevOps price it.

### C3 · Leaving TypeScript costs more than "a port of gameplay rules". **Estimate challenge.**
Engine's A–D total is 19–34 technical person-weeks. Under the Godot path these are **not** in it, or not visibly:
- Re-implementing the combat rules (`sagasim.ts` 2.7k lines + `saga.ts` constants: pips, threat, roles, parry/near windows, telegraphs, downs) in GDScript with golden-packet parity tests: **3–5 pw** (*judgement*, based on size and the November parity branches).
- Rebuilding the Swedish UI and accessibility layer that today is DOM (`client/src/ui`, Astra's `vh-*` system, `a11y.ts`) in Godot Control nodes: **3–6 pw** (Sol's ui-architecture already flags the DOM overlay as uncertain).
- Losing the Playwright/Vitest client harness and building a Godot input-driven test harness: **1–2 pw**.
- Voice (C5): **2–4 pw** if kept.
Under the Babylon path most of this is reuse, but a Babylon renderer + Rapier controller + streaming is itself L–XL and the evaluation has no estimate for it either.
**Ask:** publish A–D estimates for **both** paths with these lines, so Tobias compares like with like. My rough totals: Godot 28–51 pw, Babylon/TS 24–44 pw (*judgement*, ±40 %); the gap is smaller than the evaluation implies, and it reverses if the browser is required.

### C4 · UDP/ENet does not fit today's hosting.
Production today runs on a Hetzner CX23 behind a **Cloudflare Tunnel** (memory: online-play; homelab `cloud/`). The free Tunnel publishes HTTP/WebSocket to the public, not arbitrary UDP; public UDP through Cloudflare is a Spectrum product ([Spectrum limitations](https://developers.cloudflare.com/spectrum/reference/limitations/)). ENet/DTLS therefore means opening a UDP port on the VPS directly (losing the tunnel's origin hiding and access layer) or paying for a relay. Godot's web export cannot use ENet at all ([Exporting for the Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)).
**Ask:** make the **secure WebSocket path the default** for gate A (it runs through the existing tunnel, the existing access cookie/ticket flow and the browser fallback), and treat ENet as an optimisation only if measured head-of-line blocking fails the 180 ms / 3 % loss gate. For four heroes at 15 Hz the TCP penalty is usually tolerable (*judgement*; the gate measures it).

### C5 · Voice is deferred, but it is a feature tobias asked for.
"Defer … voice" drops party voice with per-player mute, requested 2026-12-17 and working in v2 (`voice.ts`, WebRTC). In Godot it needs the webrtc-native GDExtension, which was the open "voice gap" when the Godot client was removed in November.
**Ask:** Tobias confirms whether voice is in scope for the first family playtest. If yes, it belongs in gate D at the latest.

### C6 · "One process per active family" does not match who plays together.
The players are siblings **and their friends from other families**; parties cross families (online-play.md). A process per family leaves open which process hosts a mixed party and what happens to the guest's family state.
**Ask:** define the unit as **one process per active party (host's chapter)**, with each hero's family record loaded read-mostly through the TS service. The lease/fencing design already supports this.

### C7 · Snapshot rate vs interpolation buffer.
Snapshots at 15 Hz arrive every 66.7 ms. A 100 ms remote buffer covers one lost or late snapshot only barely: with the "typical" gate (±15 ms jitter, 1 % loss) a single drop leaves a 133 ms gap, so remote heroes extrapolate about once every 100 snapshots, roughly every 7 s per entity. On the adverse profile it is constant.
**Ask:** either 20 Hz snapshots or a buffer of 2 × interval + jitter (≈150 ms at 15 Hz), adaptive per client; measure visible remote error in gate A, not only local correction.

### C8 · Melee and soft targeting under latency.
The authority "caps range and line of sight". At 80–180 ms RTT a target moving at 8 m/s has moved 0.6–1.4 m from where the attacker saw it. Without lag compensation, child players will see swings that visibly connect and do nothing. v2 sidestepped this by targeting **by id** with tile ranges.
**Ask:** keep v2's id-targeted abilities (soft target chosen on the client, validated on the server with a latency-scaled tolerance), and rewind positions for line-of-sight checks only. Add a gate A case: two clients on 180 ms, melee a strafing dummy.

### C9 · Persistence rigor vs scale.
Leases, fencing, receipts, event epochs and a migration role are right for correctness, but the user base is ~10 players. DevOps prices a private alpha at $82–525/month against today's single small VPS.
**Ask:** keep receipts and leases (they prevent the bugs children notice: lost or duplicated rewards), but run them in the existing single Postgres with one role per environment until a measured need appears. Tobias sets the cost ceiling before gate B.

### C10 · Content authoring path is unspecified.
Quest, NPC and dialogue data today is TypeScript constants (reuse-assessment §B). The architecture names a "versioned content store" and manifests but not who edits quest data or in which tool (Godot resources? JSON? the TS service?). Gameplay's quest-system plan needs this answer.
**Ask:** one content format (JSON with schemas validated by the TS service and imported by Godot, or Godot resources exported to JSON for the service). The November Godot client already proved the "TS data → JSON → engine, CI fails when stale" pattern (`export-data.mts`); reuse it in the other direction if Godot becomes the authoring tool.

## 3. Answers to Engine's three review cases (pre-registered expectations)

1. **Same XZ, different floors** (bell, swing, disconnect on a lift): passes only if every hit test and every audible event carries support id/stratum, and rejoin resolves to the lift's support or its anchor. Add: quest credit areas (v2's `at`/`away` circles) must carry stratum too, or a kill upstairs credits a quest below.
2. **Conflicting guest choice, disconnect between commit and ack**: receipts make the retry safe. Missing piece: the guest must see the binding consequence **before** commit (Director decision), so the client needs a pending state and the server a deadline; specify what happens if the guest disconnects during that window (my recommendation: no choice is recorded for them, host's world state applies, guest keeps their own unlocks).
3. **Removed landing referenced by a save**: the fallback chain (last safe landing → realm entry → home quay) is good. Add a CI check that every content revision ships a mapping for every anchor removed since the previous one, so the fallback is the exception.

## 4. Conditions I recommend for exiting gate P

1. Tobias answers C1 (distribution, device floor, reason for the November reversal), C5 (voice) and the cost ceiling (C9).
2. Engine publishes estimates for both engine paths including C3's lines.
3. Gate A defaults to WebSocket transport through the existing tunnel (C4) and includes C7/C8 measurements.
4. Session unit is the party, not the family (C6).
5. One content format is chosen (C10).

Nothing in this review authorises implementation. I will re-review when Engine revises the documents or Tobias answers the questions above.

# Performance budgets and evidence

**Current gate.** Apply [Decision 02](architecture-verdict.md) for adverse motion, melee, recovery and distribution. Windows and Mac first, then both physical tablet families before family testing. Use household-only WSS.

The [vision](engine-evaluation.md) targets stable **60 fps on computers and 30 fps on a real tablet**. All other numbers below are proposed limits for the first proof. None are measured results or minimum product specifications.

## Comparison protocol

Tobias selects the lowest supported hardware and OS combinations. Candidate probes are an M1 iPad Air, a Snapdragon 8 Gen 2 tablet, an M1 MacBook Air and a Windows laptop with integrated Iris Xe. Require physical devices for each proposed shipping family. Track browser and native builds separately. No inferred pass from desktop emulation.

Use release builds with identical camera, geometry, animation count, visibility and input route. Record commit, toolchain, driver, device, memory, OS, power mode, battery, ambient temperature, actual resolution, renderer, quality tier, cache state and network profile. Lock internal resolution for comparisons. Log instrumentation overhead separately.

Run three cold launches per device and three 30-minute warm loops unplugged on tablet. Include a village crowd, ridge turn toward home, woodland sprint, bridge split, cave reversal, moving lift, water, rain, gear swap and combat. Start A with two heroes. Add four separated heroes and 24 active NPCs for B, subject to party scope. Repeat after suspend and reconnect. Record each segment and worst run separately. Compare the first and last five minutes. Keep raw traces and summaries linked to the gate issue.

| Metric | Desktop | Powerful tablet |
|---|---:|---:|
| Initial internal render size | 1920×1080 | 1280×720 equivalent at device aspect |
| Target frame interval | 16.67 ms | 33.33 ms |
| Presented interval p95 / p99 | ≤17 / 25 ms | ≤34 / 50 ms |
| Main thread / GPU p95, overlapping | ≤12 / 14 ms | ≤24 / 27 ms |
| Streaming activation within main thread per frame | ≤2 ms | ≤3 ms |
| Peak process footprint including transition overlap | ≤3 GiB | ≤1.4 GiB |
| Resident texture estimate, included where unified | ≤1 GiB | ≤512 MiB |
| Visible triangles / draw submissions, starting guardrails | 1.2M / 1,200 | 400k / 450 |
| Hero body and outfit excluding handhelds / skinned influences per vertex | 45k triangles / 4 | 25k triangles / 4 |
| Per handheld item | 4k triangles | 2k triangles |
| Shadowed directional lights / shadow distance | 1 / 70 m | 1 / 32 m |
| Cold launch to controllable cached-content spawn | ≤10 s | ≤15 s |

Require mean delivered fps ≥59/29.5 respectively in each warm segment, no gameplay stall over 100 ms, no memory termination and ≤5% footprint growth between equivalent post-eviction loops. Fail thermal regression if late p95 rises over 10% or misses target. Report OS footprint and GPU allocations separately to avoid double counting. Geometry counts trigger investigation. Frame pacing, stability and readability determine passage.

For streaming, start at ≤1.5 s p99 from local request to usable cell. At assumed sprint speed 8 m/s this consumes 12 m before braking margin. Stress reversals, stacked cells and fast boats independently. Require zero missing floors, visible gaps or forced stops in ordinary traversal. Measure download size, first-install time and patch transfer separately from cached launch. Test a failed download and return to last valid manifest.

## Authority and network

| Per four-hero party unless stated | Proposed gate |
|---|---|
| Server tick at 30 Hz | p95 ≤20 ms, p99 ≤30 ms, no accumulating backlog in 60 min |
| Session memory | ≤512 MiB peak RSS with four distinct hot areas, measure shared pages for fleet sizing |
| Per client steady traffic including headers | ≤16 KiB/s up, ≤64 KiB/s down averaged over 60 s, report join bursts separately |
| Typical network | 80 ms RTT, ±15 ms jitter, 1% packet loss. Local predicted movement by next rendered frame, p95 correction ≤0.20 m excluding teleports |
| Adverse network | 180 ms RTT, ±40 ms jitter, 3% loss, 10 s outage. No wrong-floor snaps, duplicate rewards or lost committed unlocks. Resync ≤5 s after connectivity returns |
| Durable acknowledgement | p95 ≤500 ms on typical network, no blocking database calls on simulation thread |

Profile CPU, GPU, physics, nav, decompression, synchronization and save latency separately. If over budget first trim transparent foliage, shadow range, water reflections and cosmetic particles, then adjust LOD and scheduling. Preserve landmarks, collision, readable gear, bell cues and floor warnings. Repeat the same route. A lower resolution or changed target needs a recorded review.

DevOps should measure concurrency at these limits. Estimate monthly cost from provisioned instance-hours × hourly quote + egress GiB × rate + database, backups, logs, signing, licenses and CI. Divide by observed active party-hours. At the downstream ceiling four clients consume about 0.88 GiB per party-hour before join bursts. Report idle and peak cases and a capacity reserve. Tobias sets the spending ceiling before scale commitments.

For the web path include UI compositing and browser worker memory, report shared-process attribution limits and separate CSS viewport from render size. Check Safari with VoiceOver and Android Chrome with TalkBack, keyboard focus return, long Swedish strings and large text after rotation and resume. Compare native semantics on the same devices if a switch is proposed. Accessible operation remains unverified until physical tests.

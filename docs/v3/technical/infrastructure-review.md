# Engine review of distribution, recovery and retained dependencies

**Decision 03 · milestone 0.** Accept [DevOps 93fcdcb](https://github.com/tobiasbernting/varldstradet/blob/93fcdcb22d37e8cb1107b1335767e15d008c3cc4/docs/v3/infrastructure/hosting-and-distribution-evidence.md) as a conditional proof plan under [Director 90a1b0a](https://github.com/tobiasbernting/varldstradet/blob/90a1b0a3112ce146b74f4087c2743be2b3ea94b4/docs/v3/roadmap/approval-gates.md). [Decision 02](architecture-verdict.md) governs runtime selection. WSS is primary for both candidates. The current host, ingress, release credentials and recovery capability remain unverified. No live check, deployment, migration, expense or production is authorised.

## Capacity verdict for #181

The proposed **2 schedulable vCPU, 4 GiB RAM and 20 GiB working disk** are a reasonable starting reservation for one isolated party and disposable service/database. These are incremental resources after existing peak load. They are neither a measured minimum nor a description of the existing machine. The following are admission tests for a future authorised trial.

| Resource | Independent calculation and stop condition |
|---|---|
| CPU | At 30 Hz, 20 ms of serial CPU each tick would use 0.60 core, and 30 ms would use 0.90. Wall time alone cannot establish CPU demand. With a 1.25 reserve factor, 2 vCPU allow 1.60 cores of measured aggregate load, leaving 0.70 for service, database, TLS and backup in the latter illustration. Verify single-thread tail latency separately. |
| RAM | 4096 / 1.25 = 3276.8 MiB aggregate before reserve. Subtract the 512 MiB party ceiling to leave about 2764 MiB for other incremental peaks, including resident database, cache, restore and system overhead. Count the margin once. No swapping or memory kills. |
| Disk | 20 / 1.25 = 16 GiB concurrent working set. Include current and rollback images, extracted layers, database, WAL, logs and temporary restore workspace. Encrypted independent backups are additional. If both copies cannot fit, specify separate isolated restore capacity. Check free space and I/O delay independently. |
| Network | Four clients at 64/16 KiB/s each give 2/0.5 Mib/s host outbound/inbound. Reserve at least 2.5/0.625 Mib/s for steady traffic. Measure join bursts, content delivery and backups separately and apply margin to coincident peaks. |

Require operator records for actual allocation, running artifact digest, same-period peak load, disk pressure, uplink and service limits. Later use a 60-minute synthetic load with backup overlap, representative competing demand and solo then four separated clients. Require tick p95 ≤20 ms, p99 ≤30 ms, no backlog and no displacement of the existing service budget. If unknown or below threshold, leave the existing host untouched and return the incremental reservation to Director for Tobias. No public UDP or paid relay assumed.

## Common delivery proof

First use Windows and Mac, then physical iPad and Android before family tests. Repeat the same build revision, crossing, controls and [budgets](performance-budgets.md) over LAN and a second authorised network. One household can span two networks. Neither IP address nor invite possession proves membership. Use private authenticated HTTPS and WSS with trusted certificates even across public ingress. Validate browser Origin, native client authentication, upgrade, idle expiry and ticket replay. Test 1, 2, 3 and 4 seats, a refused fifth and a forwarded invite denied before roster disclosure. No built-in voice.

Repeat the C7–8 moving-target and dropped-baseline cases at 180 ms RTT, ±40 ms jitter and 3% loss. Require ≤5 unexplained misses per 100, no consecutive misses, zero invalid hits, p95 remote correction ≤0.50 m and immediate verdict p95 ≤450 ms. Interrupt for ten seconds and resynchronise within five seconds of connectivity returning. Suspend on host loss. A shared failure stays a shared defect. Installation requires the [matched repeat-failure and native-pass rule](architecture-verdict.md#c1--choose-one-path), Director quality acceptance and Tobias's approval.

| Path | Required release evidence before family use |
|---|---|
| Browser | Trusted HTTPS/WSS, versioned manifest and build digest, private invite negative tests, clean and cached loads, interrupted update and previous compatible cache recovery. No device code-signing assumption. |
| Windows | Record package digest, signer identity, valid signature and timestamp, clean-device trust result and upgrade recovery. A controlled installer alone does not prove acceptance. |
| Mac | For direct distribution record Developer ID signature, notarisation result, offline ticket verification, Gatekeeper acceptance and compatible recovery on the target Mac. |
| iPad | For TestFlight verify team access, build identity, review status where applicable, tester eligibility, actual expiry and replacement before expiry. Plan within the 90-day window. No assumption of entitlement or arbitrary downgrade. |
| Android | Verify signing certificate continuity, approved test channel or controlled installation policy, clean install, upgrade and signed forward fix if downgrade is blocked. |

## Cost reconciliation

Use DevOps's narrower release operation estimates **in place of** Decision 02's provisional operator days. Browser setup 2–4 days plus 0.25–0.5 per release gives 3–6 days for setup and four releases. Installed setup 5–10 plus 0.75–1.5 per release gives 8–16 days. Include tablets once. Track enrolment, renewals, review waits and failed release rework separately. Keep Engine integration, Sol views and Gameplay scenarios in their own estimates.

The illustrative shared CI workload is 40 × 10 = 400 worker-minutes. Four native releases add 4 × 4 × 20 = 320 packaging minutes, giving 720 if the shared workload is identical. Price by runner OS and credits. Browser release jobs beyond the assumed workload also need pricing. Keep compute/power, database and backup storage, delivery bytes, physical device availability and signing costs separate. The Apple $99/year figure is a placeholder subject to programme, region and existing membership. Windows credentials, Android channel, Mac runner access and actual quotas remain unknown. No confirmed zero-cost route.

## Recovery and evidence for #179

Require separate v3 identities, database, quotas and migration role. A backup receipt needs timestamp, source version, checksum, retention and an independent recovery location. Require an isolated synthetic restore with elapsed time, manifest and artifact digests, schema compatibility, ownership and receipt comparisons. Interrupt before choice confirmation and after bridge commit before acknowledgement. Verify no invented consent, one grant, correct support or mapped landing, stale writer rejection and compatible previous build or forward repair. Stop on discrepancies. Never roll data back over later acknowledged grants. Recovery time and permissible backup age require explicit acceptance before reliance.

Independent Git checks confirm the following retention dependencies. They supply no removal approval.

- [Publisher 37f7711](https://github.com/tobiasbernting/varldstradet/blob/37f77119569db17d5a06ae155dc9931163cebc56/.github/workflows/wow-lite-image.yml) triggers on codex/wow-lite-deploy, checks out the separate v2/wow-lite ref, smoke-tests and pushes a source revision tag. [Run 50477547724](https://github.com/tobiasbernting/varldstradet/actions/runs/50477547724) identifies the trigger and success. Preserve the resolved checkout SHA and registry digest separately. Neither the trigger SHA nor a moving tag proves the deployed source.
- [Source 75f5fc8](https://github.com/tobiasbernting/varldstradet/tree/75f5fc804a50a21dd3a6129847439250ac574566) Dockerfile requires Node 24 Alpine, workspace manifests, frozen lock, packages, cast sheets and UX assets. Preserve server and clientljs build inputs, Drizzle history, CI workflows and shared-test and image-smoke scripts. Capture exact base-image and tool versions for any future reproduction.
- Illustrated cast.ts imports the index and eager WebP glob. layers.ts consumes the index. Git object prefixes confirm index 21905837d2bf versus [art 138ea92](https://github.com/tobiasbernting/varldstradet/tree/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/cast/sheets) ea8659622857. Only the latter contains torun_rewards.webp 4a9fe4354b19. Both contain byportratt.webp 12b460806b39. Retain complete pairs. Master ZIP retrieval, rights, independent artifact recovery and any later candidate-specific dependency review remain outstanding.

## Cross-check disposition

[Gameplay c432e89](https://github.com/tobiasbernting/varldstradet/blob/c432e89e650b3951cabb9196b8af123e71df9a14/docs/v3/gameplay/gameplay-architecture.md#gameplay-verdict-on-engine-17cb863) and [Sol 2d5ecea](https://github.com/tobiasbernting/varldstradet/blob/2d5eceab717e86d6da7eced1241c69edeea5ebb2/docs/v3/art/ui-delivery-estimate.md#sol-verdict-on-engine-decision-02) independently accepted Decision 02 for planning. Retain last-seat concurrency, fresh consent after interruption, support discontinuity overriding tolerance and effect-based credit. Preserve Sol's accessibility veto independently of frame rate. Count Gameplay fixtures and Sol human checks once. Engine retains technical harness and runtime integration. No change to Engine effort for one path and one bounded tuning pass. A separate comparator requires re-estimation.

[Director 9a1fd49](https://github.com/tobiasbernting/varldstradet/blob/9a1fd49beddbd7412fdbafa813a2c26b29779151/docs/v3/decisions/decision-log.md) adds D11. Retain all materials in place and assume no uncleared reuse. Engine's records review is complete for the current planning comparison. Host readiness and physical acceptance remain unproven. Director consolidates costs and scope under #178. Milestone 0 stays open.

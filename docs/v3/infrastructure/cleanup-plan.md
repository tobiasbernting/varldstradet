# Repository cleanup, archival and recovery

**Status:** Inventory and review only. Candidate paths and branch counts are evidence for review. All physical cleanup requires a separately approved execution plan.


**Current evidence:** [Archive reconciliation](archive-reconciliation.md) verifies the first retention classes against Sol’s inventory, pinned v2 and art trees, and the v2 publication trigger. It records outstanding recovery evidence.
## Confirmed inputs

The inspected v2 branch contains playable source, deployment interfaces, illustrated exports and test artifacts. Opus has published an integration log and the art branch has an art delivery note. Neither is a per-item cleanup manifest for v3. Large-file candidates from the snapshot include self-contained playtest HTML, reference PDFs and image collections. The vision PDF itself is a retained planning source. [Repository strategy](repository-strategy.md) · [Opus log](https://github.com/tobiasbernting/varldstradet/blob/75f5fc804a50a21dd3a6129847439250ac574566/plans/opus-integration.md) · [Existing art handoff](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/Art-delivery.md)

## Ownership and requested inputs

| Role | Input or approval |
|---|---|
| Opus | Code and documentation cleanup manifest. For each item give exact ref and path, owner, v2/runtime and CI dependencies, issue or docs references, proposed disposition, replacement and recovery verification. Mark any uncertain case. |
| Sol | Asset inventory. Include asset or path identifiers, size, hash, authoring source and export relationship, rights, consumers, v2 dependency and recommended storage. Include captures and reference packs as well as shipped assets. |
| Astra Engine | Technical removal approval, including dependent code, schemas, docs, workflows and reproducibility. |
| Astra Director | Creative asset removal approval, including material with ongoing reference, campaign or art-direction value. |
| DevOps | Own archive and restore design, evidence, tracking, review sequencing and eventual execution after approval. |
| Tobias | Approves changes with material product, access, cost or retention implications and the consolidated plan. |

## Archive before removal

1. Produce a read-only inventory of relevant refs, annotated tags, current deployed digests if confirmed, runtime references, Git objects, possible LFS pointers, CI artifacts, issue and PR attachments, and licensed external sources. Identify active PRs or sessions before proposing ref changes. Classify each entry as retain, relocate with a verified link, candidate archive, or unresolved.
2. Design a private off-repository archive. Record explicit primary refs and SHAs, a verified full-history Git bundle or mirror, required LFS payloads if present, build digests and distribution manifests, asset hashes, and the restore owner. Bundle and mirror formats carry Git objects. Capture external payloads separately. Preserve attribution, licenses, and access controls. Keep database exports and signing material in their own restricted recovery systems.
3. Rehearse restore to an isolated location. Check archive verification, clone or fetch retained refs, validate asset hashes and history references, reconstruct required inputs, and prove the pinned v2 build can be started with disposable storage. Check link replacements from issues and docs. Record date, duration, backup access and exceptions. Have a second permitted operator confirm the procedure.
4. After the manifest owners and approvers have signed off, plan small reversible changes against an approved target with a restoration path per item. Prefer retaining exact historical objects and recording archived locations. Review blast radius for v2 deployment, external links, CI and current agent branches. Keep ref deletion, destructive database work or history rewriting outside this plan.

**Exit evidence for planning:** GitHub tracking issue with both published inventories or explicit gaps, signed decisions by category, archive inventory with recovery location and a reviewed restore procedure. The recovery rehearsal and any cleanup execution depend on approval.

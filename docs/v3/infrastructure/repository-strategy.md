# Repository strategy

**Status:** Pre-production recommendation. Repository topology and technical removals require Astra Engine review. Tobias approves a split or a change to the live product path.

## Confirmed snapshot

| Ref | Observed responsibility |
|---|---|
| [`main` at `fbe4c05`](https://github.com/tobiasbernting/varldstradet/tree/fbe4c050ee841fe21f6328ad3aa915e6cb40ddda) | Default branch. pnpm workspace with shared simulation, Node server, browser client and code-drawn art, plus review material, Docker and Compose. |
| [`v2/wow-lite` at `75f5fc8`](https://github.com/tobiasbernting/varldstradet/tree/75f5fc804a50a21dd3a6129847439250ac574566) | Current v2 integration source with illustrated art, integration log and browser tests. Source revision alone cannot identify the live host build. |
| [`art/v2-world` at `138ea92`](https://github.com/tobiasbernting/varldstradet/tree/138ea92705da4b8ce4e0c36a6614f6f33edd72dd) | Published asset branch with a delivery note and the v3 creative vision. |
| [`astra/ui-content` at `f460583`](https://github.com/tobiasbernting/varldstradet/tree/f46058312e187b617b202c48774192ab6f1bbb06) | Published v2 UI, browser coverage and verification records. |
| [`codex/wow-lite-deploy` at `37f7711`](https://github.com/tobiasbernting/varldstradet/tree/37f77119569db17d5a06ae155dc9931163cebc56) | Image publication trigger branch, checking out `v2/wow-lite`. |
| [`astra/board-cloud`](https://github.com/tobiasbernting/varldstradet/pull/161) | Open proposal for issue-label reconciliation to Projects. Its Actions workflow is outside the current active list. |

The branch API returned 135 refs in the snapshot. The five sibling planning branches for direction, engine, gameplay, art/UI and audit were observed at the same v2 base during inspection. Their coordination issues provide review input. Planning artifacts need to be verified against a published revision before consolidation. [Engine review #176](https://github.com/tobiasbernting/varldstradet/issues/176) · [Gameplay review #177](https://github.com/tobiasbernting/varldstradet/issues/177) · [Director consolidation #178](https://github.com/tobiasbernting/varldstradet/issues/178) [Opus integration log](https://github.com/tobiasbernting/varldstradet/blob/75f5fc804a50a21dd3a6129847439250ac574566/plans/opus-integration.md) · [Sol input baseline, existing art delivery](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/Art-delivery.md)

## Transition proposal

1. Keep the existing repository for planning and the v2 release lineage. Use `planning/v3-infrastructure` for these docs and short owner branches with planning-only PRs directed to an agreed planning base. Record per-topic approval on linked issues.
2. After approval, create a separate v3 integration ref and start with isolated source and build paths. Establish exact repo boundaries and asset contracts with Astra Engine and Sol before copying reusable modules or assets. The v2 build must remain reproducible from its own refs and published artifacts.
3. Revisit the single-repository choice after the engine proof. A separate v3 code or restricted source-asset repository may make sense if engine tooling, access boundaries, clone latency or LFS spend justify it. Compare measured checkout and build time, artifact reuse and review overhead. Keep issues linked to one coordination project whichever option is chosen.

## Binary storage and delivery

The non-truncated GitHub tree listings report approximately 19.6 MB at main, 340.3 MB at the v2 head and 361.9 MB on the art head in summed blob sizes. Those are snapshot sums, excluding history and external object storage. The art head has 65 blobs over 1 MB, including a 12.1 MB vision PDF and a 19.7 MB self-contained playtest HTML. No tracked root or nested `.gitattributes` or `.lfsconfig` appeared in the three inspected trees. Historical LFS usage, billing quotas and access controls still need account-level verification.

| Material | Recommended location after approval |
|---|---|
| Code, documentation, small source or metadata | Ordinary Git, with reviewable text changes. |
| Authoring binaries such as rigs, scenes and source textures | Inventory first. Adopt Git LFS selectively for formats needing versioning and coordination if storage, bandwidth and locking work for the team. Consider restricted external storage for licensed or sensitive source. |
| Generated game bundles, cooked assets, test captures | Use CI artifacts for time-limited review and approved object storage or registry for releases. Index builds and retained captures by SHA, asset version and checksum. |
| Runtime assets | Versioned bundles in object storage or a distribution service with immutable keys and a manifest. Measure initial install, updates, tablet cache pressure and egress before committing to a provider. |

Proposed guardrail for a future CI change: flag new normal-Git binaries above 10 MiB for review and route approved source formats through LFS or external storage. Record owner, license, source/export relationship and expected fetch/egress. Verify an empty-cache checkout and an offline archive restore before adopting LFS. Preserve existing Git history and object IDs during the transition. See the [cleanup plan](cleanup-plan.md).

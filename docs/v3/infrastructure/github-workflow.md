# GitHub workflow for six parallel roles

**Status:** Proposal. Issues hold evidence and decisions. The Project provides ownership and status views.


**Current evidence:** The six ownership labels now exist. [Issue routing and Project access](project-routing-evidence.md) records the labels applied to planning issues, the live Project permission gap and the legacy sync’s matching behavior.
## Confirmed baseline

The repo has `astra-art`, `astra-dev`, `integration`, category labels, priorities `P0`–`P3`, and the active status labels below. GitHub reports one repository-linked Project, and this integration cannot read its live fields. The reconciliation PR is open. The published Opus log records that its scheduled v2 issue check ran hourly at the environment minimum and that it also checked between work steps. Main is flagged protected, with an active ruleset exposing deletion and non-fast-forward rules. The branch-protection details endpoint returned 403. The branch summary did not flag `v2/wow-lite` as protected. [Existing labels](https://github.com/tobiasbernting/varldstradet/labels) · [Project entry](https://github.com/tobiasbernting/varldstradet/projects) · [Sync PR #161](https://github.com/tobiasbernting/varldstradet/pull/161) · [Opus log](https://github.com/tobiasbernting/varldstradet/blob/75f5fc804a50a21dd3a6129847439250ac574566/plans/opus-integration.md)

## Proposed ownership labels

| Label | Primary owner and scope |
|---|---|
| `director` | Astra Director owns creative direction, game design decisions and gameplay acceptance. |
| `engine` | Astra Engine owns architecture, rendering, streaming and network or persistence interfaces. |
| `gameplay` | Astra Gameplay owns mechanics, quests, progression and gameplay verification. The existing label also tags v2 topics, so use a v3 milestone or Project filter to disambiguate. |
| `art-ui` | Sol owns asset authoring, import specifications, interface delivery and asset inventory. |
| `integration` | Opus provides integration advice, cross-domain reviews and the cleanup manifest. The issue names the actual implementer or merger where another owner executes the work. |
| `devops` | DevOps owns repo organisation, CI/CD, environments, databases and release engineering. |

Tobias remains the approval owner for major scope, cost, platform and product decisions. Use one primary role label on v3 work. Add the expected reviewer and the next owner in the issue body when they differ from the primary owner. Keep legacy issues and ownership labels intact. Introduce the proposed labels and v3 milestone or Project view after workflow approval. The existing sync recognises legacy ownership labels plus `integration`. Any later automation must preserve that behavior and scope v3 rules to v3 work.

## Issue and handoff flow

1. Search for an existing issue before filing. Record the outcome, acceptance criteria, phase, ownership, prerequisites, source ref and next action. Use one priority. Keep the existing meanings where practical: P0 stops a core action or the next approved gate, P1 is a major regression or blocker, P2 is improvement, P3 is polish.
2. Use `ready` → `in-progress` → `awaiting-merge` → `ready-for-test` → close. Use `blocked` with the dependency and unblock condition and restore the appropriate status when it clears. A planning-only issue can close after its owner-approved artifact is linked. For implementation after approval, `ready-for-test` carries integrated build SHA or digest, environment and verification instructions. Close after the acceptance owner records the result.
3. Each role works in a short branch from the agreed planning base or, once approved, the v3 integration base. Use one writer per shared contract, schema, lockfile, or large source asset. Land small contract PRs first, then link dependent PRs. Record coordination in the same issue before starting overlapping work. A draft can show the intended file paths early.
4. Sort Project views by priority, grouped by status or owner, with a v3 milestone filter. Record each transition on its issue. Route P0/P1 handoffs directly to the responsible role with the issue link and next action during agreed working hours. Keep the periodic sweep for reconciliation. Track elapsed time from `awaiting-merge` to pickup and from `ready-for-test` to acceptance before investing in event-driven routing.

## Review and protection proposal

- Inventory current rules with the repository owner before proposing exact edits. Use PRs for the shared v3 planning and integration bases. Protect the v3 production refs from direct changes, force pushes and deletion. Use named required checks that report a result on both docs and implementation changes, require resolved review discussions and require an eligible reviewer to approve the latest changes.
- Introduce CODEOWNERS only for confirmed GitHub identities with review access. Route architecture and schema contracts to Astra Engine, creative assets and gameplay decisions to Astra Director, deployment and database operations to DevOps, and major scope, cost or platform choices to Tobias. Their decision can be recorded in an issue when GitHub identities are shared. Enforced independent review requires independently attributable accounts with repository access. Use an explicit approval record while account and team mapping is resolved.
- Use concise squash merges for routine changes after approval. Keep cross-domain review explicit and reserve direct release promotion for approved environment reviewers. Keep v2's working path separate. Branch protections, new Actions and automatic Project reconciliation need separate approval and a check of existing Project permissions, workflows and secret scope before activation.

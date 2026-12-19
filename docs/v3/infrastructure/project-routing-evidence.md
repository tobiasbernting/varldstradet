# Milestone 0 issue routing and Project access

**Status:** Verified label snapshot and documented Project permission gap for #180. Routing proposals remain documentation.

## Primary ownership

All six repository labels exist. GitHub issue records show one primary role label on each planning issue #176–#184. `integration` on #183 and #184 denotes optional isolated advisory work. The v3 plan has no dependency on either issue. [Repository labels](https://github.com/tobiasbernting/varldstradet/labels) · [Decision P06](https://github.com/tobiasbernting/varldstradet/blob/6916fc6330cc2725e39a88081f690231a1832663/docs/v3/decisions/decision-log.md)

| Issue | Primary label | Repository state and priority observed |
|---|---|---|
| [#176](https://github.com/tobiasbernting/varldstradet/issues/176) | `engine` | Open, P1 |
| [#177](https://github.com/tobiasbernting/varldstradet/issues/177) | `gameplay` | Closed, P1 |
| [#178](https://github.com/tobiasbernting/varldstradet/issues/178) | `director` | Open, P1 |
| [#179](https://github.com/tobiasbernting/varldstradet/issues/179) | `devops` | Open, `ready`, priority unset. P2 is suitable for the archive planning packet. |
| [#180](https://github.com/tobiasbernting/varldstradet/issues/180) | `devops` | Open, P1 |
| [#181](https://github.com/tobiasbernting/varldstradet/issues/181) | `devops` | Open, P1 |
| [#182](https://github.com/tobiasbernting/varldstradet/issues/182) | `art-ui` | Open, P1 |
| [#183](https://github.com/tobiasbernting/varldstradet/issues/183) | `integration` | Open, P3, non-gating |
| [#184](https://github.com/tobiasbernting/varldstradet/issues/184) | `integration` | Open, P2, non-gating |

## What GitHub returned

GraphQL reports one repository-linked Project and one Project item membership on each of #176–#181. It returns `FORBIDDEN: Resource not accessible by integration` for the Project nodes and item nodes. The integration can verify issue labels, state and membership count. The Project ID, identity, URL and item Status values are unavailable to it. Membership counts alone cannot establish the cards point at the same board. A Project-authorised owner can cross-check these cards and report the human-readable board URL and actual values without changing permissions. [Repository Projects entry](https://github.com/tobiasbernting/varldstradet/projects)

## Legacy sync review

PR #161 is open. The repository's active workflow list does not include its Project sync. The reviewed reconciler recognizes `astra-dev`, `astra-art` and `integration`, then maps a single status label to a column, multiple or absent statuses to Needs triage, and closed issues to Done. It has no v3 scope filter. If enabled as-is on the shared issue pool, it would skip v3 issues with only the other five ownership labels and accept the v3 `integration` advisory issues as eligible for the legacy mapping. This describes the proposed code path. It does not identify live Project automation or cards. [PR #161](https://github.com/tobiasbernting/varldstradet/pull/161) · [Reviewed status mapping](https://github.com/tobiasbernting/varldstradet/blob/a28120751028bd73705be20563e5472cdbce7eaf/tools/board/sync.mjs)

For a future approved update, scope reconciliation explicitly by v3 milestone or another stable phase marker before matching labels, preserve the legacy scope, and check mixed v2/v3 cases in a preview before enabling anything. Use issue state and labels for current routing evidence and keep Project card Status marked unverified until independently confirmed.

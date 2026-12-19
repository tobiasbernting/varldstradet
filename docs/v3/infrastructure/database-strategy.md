# Database and save compatibility strategy

**Status:** Pre-production proposal. Astra Engine approves persistence architecture, Astra Director approves progression and world-state semantics, and Tobias approves any live import or migration.

## Confirmed baseline

The current server uses PostgreSQL and Drizzle, runs migrations at boot, and uses a nonpersistent in-memory store without `DATABASE_URL`. Existing tables include a world row, object tile coordinates, JSONB player and area state, and access-control records in the same database. The README documents a separate v2 database and suggests `pg_dump`. Repository evidence does not establish a backup schedule, storage location or successful restore on the running host. [v2 README](https://github.com/tobiasbernting/varldstradet/blob/75f5fc804a50a21dd3a6129847439250ac574566/README.md) · [Current store and schema](https://github.com/tobiasbernting/varldstradet/tree/fbe4c050ee841fe21f6328ad3aa915e6cb40ddda/packages/server/src/db)

The vision separates shared-session weather and patrols from each hero's learned paths, letters and permanent repairs. It calls for host chapter selection, preservation of guest unlocks, disposable early saves, versioned positions and safe fallback spawns. [Creative vision, pp. 9, 15, 17](https://github.com/tobiasbernting/varldstradet/blob/138ea92705da4b8ce4e0c36a6614f6f33edd72dd/illustrated/v2/playtest/5b9ff15/Varldstradet-World-Vision.pdf)

## Recommendation

- Use disposable saves for the camera proof. Evaluate PostgreSQL first for durable v3 state if the chosen server supports it. A v3 database and credentials live separately from v2 with distinct build-time fixtures, preview schemas or databases, and environment-specific identities. Reserve a dedicated migration role. Require explicit database configuration outside disposable environments.
- Model durable hero progression, durable family unlocks and runtime session state separately. The game server owns credit. Checkpoint durable milestones transactionally, including reward or quest identifiers that prevent duplicates after retries. Keep transient ticks off the database hot path. The exact model depends on the approved host and guest rules.
- Record schema version, save format version, content revision, realm or region, and a stable safe landing ID. Validate position and checkpoint compatibility before resuming; when the current build has no safe mapping, resolve through the last valid landmark or an approved fallback spawn. Treat a future v2 import as a separate, one-way product feature and keep v2 authoritative for its own data.
- Prefer read-only exports and deterministic dry runs on synthetic data, followed by approved scrubbed copies if required. Map supported IDs explicitly, report skipped or incompatible content, preserve source data, and make imports idempotent and attributable by run ID. Decide whether items, quests, cosmetics, and family history carry over with Astra Director and Tobias. Plan fresh start and selective import as separate options. Device sessions, invite credentials and logs should be excluded from a hero import.

## Backup, restore and release procedure for approval

| Stage | Proposed control and evidence |
|---|---|
| Baseline | Ask the current operator to identify DB owner, corresponding release, backup age, encrypted off-host copy and most recent restore record. Treat undocumented settings as unknown. |
| Private v3 alpha | Begin with encrypted daily consistent backups in a separate account or failure domain and checksum/age monitoring. Planning targets are RPO ≤24 hours and RTO ≤4 hours. Test recovery into an isolated environment before family access and monthly thereafter during a test campaign. |
| Persistent production | Decide RPO/RTO and retention with Tobias. If daily recovery falls short, evaluate continuous WAL archiving or provider point-in-time recovery. Proposed costing baseline is 7–14 days of recovery history subject to privacy, retention and spend approval. |
| Rehearsal | Record DB/backup versions, elapsed time, integrity checks, two-hero join/resume, quest and gear totals, and guest unlock survival. Use disposable fixtures. Check restart between write and acknowledgment, replay, and fallback spawn. |
| Schema rollout | Use an auditable pre-deploy job with one migration writer and a verified recovery point. Favor expand, deploy compatible readers/writers, backfill, then separately approve any later contract step. Test old and new builds against the allowed schema range. Keep a rollback or forward-fix decision in the release record. |
| Recovery | Stop writes when necessary, restore to a fresh target and validate before routing traffic. Preserve the affected data for approved recovery review. An image rollback and a database rollback are separate operations. Record data loss exposure, approval and operator. |

## Unresolved decisions

Astra Engine supplies persistence boundary, accepted schema and compatibility window. Astra Gameplay supplies the replay and resume matrix. Astra Director decides the meaning of family ownership, hero state and world consequences. Tobias decides whether existing saves are offered an import, approves production retention and recovery targets, and approves any irreversible change.

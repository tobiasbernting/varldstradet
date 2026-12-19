# Världsträdet v2 board

Run from the repository root with Node 18+ and gh signed in as tobiasbernting with project access.

- Preview tracked issues with `node tools/board/sync.mjs --preview`.
- Run `node tools/board/sync.mjs --once` to create or reuse the linked project, configure Status and Team board, print the URL and import cards. This also recognises the earlier project title with the Development suffix.
- Run `node tools/board/sync.mjs --sync` to reconcile an existing board. This never creates a project or edits issue labels.

For cloud updates, put the workflow and tools on the default branch main. Add an Actions secret named VARLDSTRADET_PROJECT_TOKEN using a dedicated expiring credential for the project owner with Projects write access and read access to public issues. Never put it in a file or issue. The standard GITHUB_TOKEN cannot edit personal projects. Review who can change and run workflows before providing the secret. Run Sync Världsträdet board from Actions on main once and check the log. It reconciles after issue changes and every six hours to repair missed events.

Labels are authoritative. Cards require `astra-dev`, `astra-art` or `integration`. Use `integration` for engine, simulation and integration work. A single status label maps to its column. Missing or conflicting statuses go to Needs triage. Closed issues go to Done. Manual card moves may be overwritten. No desktop service is installed.

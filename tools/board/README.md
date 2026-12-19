# Världsträdet team board

Run with Node 18+ and the GitHub CLI signed in as tobiasbernting with project access. The script uses the local gh login. It does not store a token or modify issue labels. Use a standard keychain-backed login for unattended runs.

- `node sync.mjs --preview` lists the matching issues without writing.
- `node sync.mjs --once` creates or reuses the linked project named Världsträdet v2 · Development, sets up Team board with labels, syncs issues and prints the URL. The board uses GitHub's default Status grouping. Keep the project private.
- `node sync.mjs --install` does the same and installs a per-user macOS LaunchAgent. While logged in and awake it checks every five minutes and at login. It needs the local gh and node paths to remain valid. Rerun after changing your Node installation.

Change the status labels on issues. Manual card moves are overwritten by the next sync. One of astra-dev, astra-art or opus is required. Closed issues go to Done. Missing or conflicting active status labels go to Needs triage. Pull requests are ignored. The script leaves unrelated cards alone.

Check errors at `~/Library/Application Support/Varldstradet/error.log`. To stop and uninstall automatic sync, run:

```sh
launchctl bootout "gui/$(id -u)/se.varldstradet.project-sync"
rm "$HOME/Library/LaunchAgents/se.varldstradet.project-sync.plist"
```

The board remains in GitHub. Run `node test.mjs` to simulate transitions without writing to GitHub.

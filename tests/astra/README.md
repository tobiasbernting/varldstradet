# Midgård browser checks

Install the repository dependencies using its pinned pnpm version first. Run the following in a Linux checkout with Node 24, from the repository root.

```sh
cd tests/astra
npm ci
npx playwright install --with-deps chromium
npm test
```

With a preinstalled Chromium, skip the browser install and run `CHROMIUM=/usr/bin/chromium npm test`. For one journey append `-- --project desktop`, `-- --project touch-1280`, `-- --project touch-1024` or `-- --project touch-820`. Keep one worker. The fixture starts the real illustrated server on 127.0.0.1 port 5180 with a fresh MemoryStore per project. It fails on a busy port. No external URL, login, database or saved family is needed. The server stops at teardown. Rest, roster return and reload exercise a reconnect to that running server. Disk recovery after restarting a production server belongs to the persistence suite.

Each project creates its own hero, tries a class, checks the dock and all six spell targets, inspects the equipped weapon, opens the map and party, accepts the rescue and tracks it. All four fight and turn in the rescue. Desktop also switches between two heroes. The clients use normal key, pointer and touch events. The test reads the game's debug view for screen positions and authoritative state observations. It never writes game state. Travel uses the keyboard even in the hybrid touch projects. Optional atmosphere is disabled via the supported fx parameter.

The book screenshot is clipped to the opaque panel to exclude changing world lighting, combat animations and notifications. Review any failure against the Swedish text and hit targets before regenerating. Run `npm test -- --project desktop --update-snapshots` only for intentional changes and inspect the resulting PNG diff. Keep the same Chromium build and Linux fonts when comparing. The other captures document live play for manual review. Check the first and returning terrain, visible weapon and repaired net in those captures.

Generated captures and failure traces are local under `test-results/`. Use `npx playwright show-trace path/to/trace.zip` to see the sequence of inputs and network events. The suite does not publish to the art team's playtest directory.

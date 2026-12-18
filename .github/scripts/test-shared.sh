#!/usr/bin/env bash
set -euo pipefail

# Group the slow simulation files by measured runtime. New files go to the
# remaining shard unless explicitly assigned here.
runs=(src/run.bots.test.ts src/run.latt.test.ts src/run.solo.test.ts)
skill=(src/run.hard.test.ts src/run.skill.krigare.test.ts src/run.skill.magiker.test.ts src/run.skill.powers-and-gentle.test.ts)
# every chapter draws terrain (dungeon layouts Phase B), so the generator sweeps get two shards of their own
layouts=(src/stoplayout.test.ts src/packcounts.test.ts)
checks=(src/stopcheck.test.ts src/stopcheck.plans.test.ts src/stopterrain.test.ts)

case "${1:?expected a shared test shard}" in
  runs) pnpm --filter @varldstradet/shared run test "${runs[@]}" ;;
  skill) pnpm --filter @varldstradet/shared run test "${skill[@]}" ;;
  layouts) pnpm --filter @varldstradet/shared run test "${layouts[@]}" ;;
  checks) pnpm --filter @varldstradet/shared run test "${checks[@]}" ;;
  remaining)
    exclude=()
    for file in "${runs[@]}" "${skill[@]}" "${layouts[@]}" "${checks[@]}"; do
      exclude+=(--exclude "$file")
    done
    pnpm --filter @varldstradet/shared run test "${exclude[@]}"
    ;;
  *) echo "Unknown shared test shard: $1" >&2; exit 1 ;;
esac

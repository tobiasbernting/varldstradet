#!/usr/bin/env bash
set -euo pipefail

# Runs one CI shard of the shared package's tests: bash test-shared.sh <shard 1..N> <N>
# shared-shards.mjs spreads the files over the shards by the runtimes in .github/shared-test-times.json (see there);
# each line it prints is one vitest run. The runs of a shard go side by side, and the shard fails if any of them fails.
# A part of a split file takes one core; the whole files share the cores left, so the runner is never oversubscribed
# (on a crowded runner the heavy tests drift past vitest's 30 s timeout).
index="${1:?expected a shard number}"
count="${2:?expected the shard count}"
script_dir="$(cd "$(dirname "$0")" && pwd)"

mapfile -t runs < <(node "$script_dir/shared-shards.mjs" "$index" "$count")
if ((${#runs[@]} == 0)); then
  echo "Shard $index/$count has no test files."
  exit 0
fi

parts=0
for run in "${runs[@]}"; do [[ "$run" == *'"-t"'* ]] && parts=$((parts + 1)); done
cores="$(nproc)"
workers=$((cores - parts > 1 ? cores - parts : 1))

pids=()
for run in "${runs[@]}"; do
  mapfile -t args < <(node -e 'for (const a of JSON.parse(process.argv[1])) console.log(a)' "$run")
  [[ "$run" == *'"-t"'* ]] || args=(--minWorkers=1 "--maxWorkers=$workers" "${args[@]}")
  echo "vitest run ${args[*]}"
  pnpm --filter @varldstradet/shared exec vitest run --passWithNoTests "${args[@]}" &
  pids+=($!)
done

status=0
for pid in "${pids[@]}"; do
  wait "$pid" || status=1
done
exit "$status"

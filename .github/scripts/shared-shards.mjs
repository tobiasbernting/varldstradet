#!/usr/bin/env node
// Spreads the shared package's test files over N CI shards by measured runtime, and prints the vitest runs of one shard.
//
//   node .github/scripts/shared-shards.mjs <shard 1..N> <N>        one line per vitest run: a JSON array of its arguments
//   node .github/scripts/shared-shards.mjs --plan <N>              every shard with its files and estimated seconds
//
// Times come from .github/shared-test-times.json (seconds per file, from a CI log). A file it does not list counts as
// DEFAULT_SECONDS, so a new test file always runs somewhere. A file listed under `split` is cut into parts by test name with
// vitest's -t (the patterns are regular expressions on the full name, describe blocks included): one part per pattern, each part taking only the tests the patterns before it did not, and a last part with every
// test no pattern matched. So the parts never overlap and together they always hold the whole file, whatever its tests are named.
// Every shard holds whole files, run in one vitest call, and at most a few parts, each a vitest call of its own.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_SECONDS = 30;
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const { times, split = {} } = JSON.parse(readFileSync(join(root, '.github', 'shared-test-times.json'), 'utf8'));

const files = readdirSync(join(root, 'packages', 'shared', 'src'))
  .filter((f) => f.endsWith('.test.ts'))
  .map((f) => `src/${f}`)
  .sort();

/** The units to place: a whole file, or one name-filtered part of a split file. */
const units = [];
for (const file of files) {
  const secs = times[file] ?? DEFAULT_SECONDS;
  const patterns = split[file];
  if (!patterns?.length) {
    units.push({ file, secs });
    continue;
  }
  const parts = patterns.length + 1;
  patterns.forEach((p, i) => {
    const before = patterns.slice(0, i);
    const filter = before.length ? `^(?!.*(?:${before.join('|')})).*${p}` : p;
    units.push({ file, secs: secs / parts, filter, label: p });
  });
  units.push({ file, secs: secs / parts, filter: `^(?!.*(?:${patterns.join('|')}))`, label: 'the rest' });
}

function plan(n) {
  const shards = Array.from({ length: n }, () => ({ secs: 0, units: [] }));
  // longest first, each onto the least loaded shard (ties broken by file name, so the plan is the same on every runner)
  const order = [...units].sort((a, b) => b.secs - a.secs || a.file.localeCompare(b.file) || (a.filter ?? '').localeCompare(b.filter ?? ''));
  for (const u of order) {
    const s = shards.reduce((best, x) => (x.secs < best.secs ? x : best));
    s.units.push(u);
    s.secs += u.secs;
  }
  return shards;
}

const args = process.argv.slice(2);
if (args[0] === '--plan') {
  const n = Number(args[1]);
  plan(n).forEach((s, i) => {
    console.log(`shard ${i + 1}/${n}: ~${Math.round(s.secs)} s of test time`);
    for (const u of s.units) console.log(`  ${Math.round(u.secs).toString().padStart(4)} s  ${u.file}${u.label ? ` [${u.label}]` : ''}`);
  });
} else {
  const [index, n] = args.map(Number);
  if (!(n >= 1 && index >= 1 && index <= n)) {
    console.error('usage: shared-shards.mjs <shard 1..N> <N> | --plan <N>');
    process.exit(2);
  }
  const shard = plan(n)[index - 1];
  const whole = shard.units.filter((u) => !u.filter).map((u) => u.file);
  if (whole.length) console.log(JSON.stringify(whole));
  for (const u of shard.units.filter((u) => u.filter)) console.log(JSON.stringify([u.file, '-t', u.filter]));
}

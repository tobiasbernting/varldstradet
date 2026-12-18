// Gameplay tests (fights, paths, the Köpman...) start many runs on the same few seeds, and since every chapter draws terrain a run's plan
// takes about a quarter of a second to make. A test file that is not about the generator can share one plan per seed and options:
//   vi.mock('./runmap.ts', async (orig) => (await import('./test-runcache.ts')).withRunCache(await orig()));
// Each call gets its own copy, so a test that changes its plan changes nobody else's. Never use it in a generator test (stop*, packcounts,
// terrain, story): those compare plans made twice on purpose. A gameplay test that checks a plan is the same when made again compares
// against `freshRun`, which always makes it anew.
import type * as Runmap from './runmap.ts';

let real: typeof Runmap.generateRun | undefined;

/** The generator itself, past the cache (for a test that makes the same plan twice to see it is the same). */
export const freshRun: typeof Runmap.generateRun = (seed, opts) => real!(seed, opts);

export function withRunCache(mod: typeof Runmap): typeof Runmap {
  real = mod.generateRun;
  const cache = new Map<string, Runmap.RunPlan>();
  const generateRun: typeof mod.generateRun = (seed, opts) => {
    // the dev hook (`runTest`) can force a kit and look, so it is part of the key
    const key = JSON.stringify([seed, opts, mod.runTest]);
    let plan = cache.get(key);
    if (!plan) cache.set(key, (plan = mod.generateRun(seed, opts)));
    return structuredClone(plan);
  };
  return { ...mod, generateRun };
}

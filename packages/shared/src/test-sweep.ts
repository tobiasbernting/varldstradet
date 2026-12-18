// The generator sweeps (stopcheck, stopterrain, packcounts, stoplayout) make thousands of runs, a quarter of a second each since every
// chapter draws terrain. On a pull request they cover a quarter of their seeds; the nightly workflow (.github/workflows/nightly.yml) sets
// FULL_SWEEP=1 and runs them all.
export const FULL_SWEEP = process.env.FULL_SWEEP === '1';

import { defineConfig } from 'vitest/config';

// A run's plan is generated stop by stop (rooms, corridors, landmark and pack spots are checked as they are rolled, about 15 ms for
// the ten stops of a run), and many tests make hundreds of them: 5 s, vitest's default, is too tight for the heaviest on a slow runner.
// `test-setup.ts` yields to the runner before each test (see there).
export default defineConfig({ test: { testTimeout: 30_000, setupFiles: ['./src/test-setup.ts'] } });

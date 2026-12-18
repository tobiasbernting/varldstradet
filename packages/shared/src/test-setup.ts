// Every test file: let the test runner report in between two tests. Since every chapter draws terrain, many tests make whole runs for
// tens of seconds; a worker that never yields misses the runner's calls ("Timeout calling onTaskUpdate") on a busy CI machine.
import { beforeEach } from 'vitest';

beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

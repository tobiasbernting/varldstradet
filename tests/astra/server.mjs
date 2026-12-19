import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { test as base } from '@playwright/test';

// One village per journey. No two projects can compete for the same crab or save.
export const test = base.extend({
  devTeleport: [false, { option: true }],
  village: [
    async ({ devTeleport }, use) => {
      const server = spawn(process.execPath, ['--import', 'tsx', '../clientljs/illustrated.mjs'], {
        cwd: new URL('../../packages/server/', import.meta.url),
        env: { ...process.env, DEV_TELEPORT: devTeleport ? '1' : '0' },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      const exited = once(server, 'exit');
      try {
        await new Promise((resolve, reject) => {
          server.stdout.on('data', (chunk) => {
            if (chunk.toString().includes('Local illustrated game.')) resolve();
          });
          exited.then(() => reject(new Error('Cannot start disposable game. Is port 5180 free?')), reject);
        });
        await use();
      } finally {
        if (server.exitCode === null && server.signalCode === null) server.kill('SIGTERM');
        await exited;
      }
    },
    { auto: true },
  ],
});

// Local PoC only. Use the real server, with no access to the family's database or credentials.
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { Game } from '../server/src/game.ts';
import { MemoryStore } from '../server/src/db/store.ts';
import { createServers } from '../server/src/http.ts';

const host = '127.0.0.1';
const game = new Game(new MemoryStore(1337), { devTeleport: process.env.DEV_TELEPORT === '1' });
await game.start();
const { server } = createServers(game, { clientDist: null, seasonEnv: undefined });
server.listen(0, host);
await once(server, 'listening');
const root = fileURLToPath(new URL('.', import.meta.url));
const vite = await createServer({
  root,
  mode: 'illustrated',
  // Use the game's release engine. The debug engine steals Escape and number keys for its overlay.
  resolve: {
    alias: [
      { find: /^littlejsengine$/, replacement: fileURLToPath(import.meta.resolve('littlejsengine/dist/littlejs.esm.min.js')) },
    ],
  },
  server: { host, port: 5180, strictPort: true },
  plugins: [
    {
      name: 'local-game',
      configResolved(config) {
        for (const path of Object.keys(config.server.proxy)) {
          const target = 'http://' + host + ':' + server.address().port;
          config.server.proxy[path] = path === '/ws' ? { target, ws: true } : target;
        }
      },
    },
  ],
});
await vite.listen();
console.log('Local illustrated game. Progress lasts until the server stops.');
vite.printUrls();
async function close() {
  server.close();
  await game.stop();
  await vite.close();
  process.exit(0);
}
process.once('SIGINT', close);
process.once('SIGTERM', close);

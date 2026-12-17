import { generateWorld, tileIndex } from './src/index.ts';
const w = generateWorld();
for (let y = 26; y < 48; y++) { let r = ''; for (let x = 22; x < 44; x++) { const o = Object.values(w.objects).find(o => o.x === x && o.y === y); r += o ? o.kind[0] : ({void:'.',bifrost:'=',grass:',',path_stone:'#',gravel:':',path_dirt:'d',floor_wood:'w'} as any)[w.terrain[tileIndex(w, x, y)]] ?? '?'; } console.log(String(y).padStart(2), r); }

import { generateRun, KITS } from './src/index.ts';
import { buildStop } from './src/index.ts';
import { checkStop, playerSolid } from './src/stopcheck.ts';
const seed = 44, node = 8;
const plan = generateRun(seed, { boss: 'surt', level: (Math.floor(seed / 9) % 3) as 0, kit: KITS.surt, look: { terrain: 0, story: (seed % 3) as 0, atmosphere: (Math.floor(seed / 3) % 3) as 0 } });
const z = plan.stops[node]!;
console.log(z.kind, z.plan, 'attempts', z.attempts, 'tt', z.terrainTries, checkStop(plan, node));
const w = buildStop(plan, node, 'saga:x');
const solid = playerSolid(w, true);
const terr = new Map<number, string>(); for (const t of z.def.terrain?.tiles ?? []) terr.set(t.y * 64 + t.x, t.terrain);
const objs = new Map<number, string>(); for (const o of Object.values(w.objects) as any[]) objs.set(o.y * 64 + o.x, o.kind);
let out = '';
for (let y = 0; y < 64; y++) { let row = ''; for (let x = 0; x < 64; x++) { const i = y * 64 + x; const t = terr.get(i); const o = objs.get(i);
  row += t === 'bridge' ? '#' : t === 'lava' ? (solid(x, y) ? '~' : '?') : o && !o.startsWith('saga_wall') ? (solid(x, y) ? 'O' : 'o') : solid(x, y) ? (o ? '█' : ' ') : (x === w.saga!.start.x && y === w.saga!.start.y ? 'S' : '.'); }
  if (row.trim()) out += String(y).padStart(2) + ' ' + row + '\n'; }
console.log(out);
for (const [i, k] of objs) if (!k.startsWith('saga_wall')) {} 
const lava = new Set((z.def.terrain?.tiles ?? []).filter((t) => t.terrain === 'lava').map((t) => t.y * 64 + t.x));
const base = (x: number, y: number) => !lava.has(y * 64 + x) && solid(x, y) ? true : lava.has(y * 64 + x) ? false : false;
const er = (s: (x: number, y: number) => boolean) => (x: number, y: number) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (s(x + dx, y + dy)) return true; return false; };
const reach = (s: (x: number, y: number) => boolean, from: { x: number; y: number }) => { const seen = new Set<number>(); const q = [from]; seen.add(from.y * 64 + from.x); while (q.length) { const p = q.pop()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = p.x + dx!, ny = p.y + dy!; const k = ny * 64 + nx; if (nx < 0 || ny < 0 || nx >= 64 || ny >= 64 || seen.has(k) || s(nx, ny)) continue; seen.add(k); q.push({ x: nx, y: ny }); } } return seen; };
const r0 = reach(er(base), w.saga!.start);
console.log('base eroded reaches 29,22?', r0.has(22 * 64 + 29), 'start', w.saga!.start, 'room0', JSON.stringify(z.def.rooms.map((r) => [r.kind, r.x, r.y, r.w, r.h, r.shape])));

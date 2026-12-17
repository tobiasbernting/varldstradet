// Synthetic stops for the terrain engine tests and the debug render: rooms linked by three-wide corridors, as the stop generator carves them.
import { mulberry32, randInt } from './rng.ts';
import type { TPoint, TerrainGrid, TerrainRoom } from './terrainengine.ts';

export type FixtureLayout = 'straight' | 'zigzag' | 'hub' | 'uturn';
export const FIXTURE_LAYOUTS: FixtureLayout[] = ['straight', 'zigzag', 'hub', 'uturn'];

const W = 64;

/** A stop of the given layout; `seed` varies room sizes and positions a little. */
export function makeGrid(layout: FixtureLayout, seed: number): TerrainGrid {
  const r = mulberry32(seed * 7919 + 13);
  const jig = (n: number) => randInt(r, -n, n);
  const maxW = layout === 'straight' ? 13 : 17;
  const sizes = (): [number, number] => [randInt(r, 11, maxW), randInt(r, 10, 14)];
  const rooms: TerrainRoom[] = [];
  const centres: TPoint[] = [];
  const add = (cx: number, cy: number, kind: string, keepOpen = false, shape: 'rect' | 'oval' = 'rect') => {
    let [w, h] = sizes();
    if (kind === 'boss') (w = 14), (h = 13);
    const x = Math.max(2, Math.min(W - 2 - w, cx - (w >> 1)));
    const y = Math.max(2, Math.min(W - 2 - h, cy - (h >> 1)));
    let mask: boolean[] | undefined;
    if (shape === 'oval')
      mask = Array.from({ length: w * h }, (_, i) => {
        const dx = ((i % w) + 0.5 - w / 2) / (w / 2);
        const dy = (((i / w) | 0) + 0.5 - h / 2) / (h / 2);
        return dx * dx + dy * dy <= 1;
      });
    rooms.push({ x, y, w, h, kind, keepOpen, mask });
    centres.push({ x: x + (w >> 1), y: y + (h >> 1) });
  };
  let links: [number, number][];
  if (layout === 'straight') {
    add(9, 32 + jig(3), 'start');
    add(24, 32 + jig(4), 'pack', false, 'oval');
    add(38, 32 + jig(4), 'pack');
    add(54, 32 + jig(3), 'boss', true);
    links = [[0, 1], [1, 2], [2, 3]];
  } else if (layout === 'zigzag') {
    add(10 + jig(2), 10, 'start');
    add(40 + jig(3), 22 + jig(2), 'pack');
    add(14 + jig(3), 36 + jig(2), 'rest');
    add(46 + jig(3), 50, 'boss', true);
    links = [[0, 1], [1, 2], [2, 3]];
  } else if (layout === 'uturn') {
    add(12, 14, 'start');
    add(38 + jig(3), 14, 'pack', false, 'oval');
    add(40 + jig(3), 40, 'pack');
    add(12, 46 + jig(2), 'boss', true);
    links = [[0, 1], [1, 2], [2, 3]];
  } else {
    add(32, 32, 'pack');
    add(10 + jig(2), 12, 'start');
    add(52 + jig(2), 12, 'pack');
    add(10 + jig(2), 52, 'rest');
    add(52 + jig(2), 52, 'boss', true);
    links = [[0, 1], [0, 2], [0, 3], [0, 4]];
  }
  const floor = new Array<boolean>(W * W).fill(false);
  const roomOf = new Array<number>(W * W).fill(-1);
  rooms.forEach((rm, ri) => {
    for (let y = 0; y < rm.h; y++)
      for (let x = 0; x < rm.w; x++) if (!rm.mask || rm.mask[y * rm.w + x]) (floor[(rm.y + y) * W + rm.x + x] = true), (roomOf[(rm.y + y) * W + rm.x + x] = ri);
  });
  const corridor = new Array<boolean>(W * W).fill(false);
  const mouths: TPoint[] = [];
  const carve = (cx: number, cy: number) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const i = (cy + dy) * W + cx + dx;
        if (!floor[i]) corridor[i] = true;
        floor[i] = true;
      }
  };
  for (const [a, b] of links) {
    const A = centres[a]!;
    const B = centres[b]!;
    // a centre line: along x to B's column, then along y (the corridor is the 3 × 3 brush along it)
    const path: TPoint[] = [];
    for (let x = A.x; x !== B.x; x += Math.sign(B.x - A.x)) path.push({ x, y: A.y });
    for (let y = A.y; y !== B.y; y += Math.sign(B.y - A.y)) path.push({ x: B.x, y });
    path.push(B);
    let was = a;
    path.forEach((p, k) => {
      const here = roomOf[p.y * W + p.x]!;
      if (was === a && here === -1) mouths.push(p);
      if (was === -1 && here === b) mouths.push(path[k - 1]!);
      was = here;
      carve(p.x, p.y);
    });
  }
  // brush tiles that fell inside another room's rect are room tiles, not corridor
  const spawn = { x: centres[layout === 'hub' ? 1 : 0]!.x, y: centres[layout === 'hub' ? 1 : 0]!.y };
  const last = rooms[rooms.length - 1]!;
  const runes = [{ x: last.x + (last.w >> 1) - 1, y: last.y + 2 }, { x: last.x + (last.w >> 1) + 1, y: last.y + 2 }];
  const restRoom = rooms.findIndex((rm) => rm.kind === 'rest');
  const rests = restRoom >= 0 ? [centres[restRoom]!] : [];
  const gates = [mouths[mouths.length - 1]!];
  const targets = rooms.map((rm, i) => (rm.kind === 'pack' ? centres[i]! : null)).filter((p): p is TPoint => !!p);
  return { w: W, h: W, floor, corridor, rooms, mouths, spawn, runes, rests, gates, targets };
}

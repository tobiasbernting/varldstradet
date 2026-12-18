// The validator of a built stop (plans/06-dungeon-layouts.md, 6.3): `checkStop` builds stop `node` of a run with `buildStop` and
// returns what is wrong with it (empty: fine). It walks on the real collision of a player (`isSolidForPlayer`, the one bots and the
// Hirdmannen use too) and treats the saga gate as shut until a rule opens it. Each message starts with `rule <n>:`.
//
// Rule 4 (hazards never cut the only way) is rule 1 and 3 walked on the built ground, plus the bridges: every deck is three tiles wide,
// clear, and lands on walkable floor at both ends. Rule 6 (pack counts, sizes,
// species, roles and stars equal the tables) is pinned by packcounts.test.ts. Rule 7 (no two stops in a row share a room plan, and a stop
// differs from the same stop of the run before) is `checkRoomPlans` and `layoutDiffers`, run level checks.
import { MAP_H, MAP_W, TILE, type WorldState } from './types.ts';
import { objectAt } from './map.ts';
import { objectDef } from './data.ts';
import { isSolidForPlayer } from './sim.ts';
import { buildStop, type RunPlan } from './runmap.ts';
import { carve } from './sagamap.ts';
import { inRoom } from './roomshape.ts';
import { runeSlots } from './stoplayout.ts';
import { MIN_HALL_FLOOR } from './kits.ts';
export { MIN_HALL_FLOOR } from './kits.ts';

type Tile = { x: number; y: number };

const key = (x: number, y: number): number => y * MAP_W + x;

/** Tiles a player on foot can reach from `from` (4-neighbour steps); `solid` is the collision. */
export function reachable(solid: (x: number, y: number) => boolean, from: Tile): Uint8Array {
  const seen = new Uint8Array(MAP_W * MAP_H);
  if (solid(from.x, from.y)) return seen;
  const q: number[] = [key(from.x, from.y)];
  seen[q[0]!] = 1;
  for (let i = 0; i < q.length; i++) {
    const x = q[i]! % MAP_W;
    const y = Math.floor(q[i]! / MAP_W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || seen[key(nx, ny)] || solid(nx, ny)) continue;
      seen[key(nx, ny)] = 1;
      q.push(key(nx, ny));
    }
  }
  return seen;
}

/** The player collision of a built stop; with `open` the gate's tiles (the saga's gate) can be walked through. */
export function playerSolid(world: WorldState, open: boolean): (x: number, y: number) => boolean {
  const gate = new Set((world.saga?.gate ?? []).map((g) => key(g.x, g.y)));
  return (x, y) => {
    if (open && gate.has(key(x, y))) return false;
    return isSolidForPlayer(world, x, y);
  };
}

const tileOf = (a: { x: number; y: number }): Tile => ({ x: Math.floor(a.x / TILE), y: Math.floor(a.y / TILE) });
/** Reached itself or by a neighbour: a rest stone or a rune stands on a tile of its own. */
const touched = (seen: Uint8Array, t: Tile): boolean => [0, 1, -1].some((dx) => [0, 1, -1].some((dy) => !!seen[key(t.x + dx, t.y + dy)]));

/** A tile counts only if its whole 3 × 3 block can be walked (a path three tiles wide). */
function eroded(solid: (x: number, y: number) => boolean): (x: number, y: number) => boolean {
  return (x, y) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (solid(x + dx, y + dy)) return true;
    return false;
  };
}

/** Walkable tiles inside the room `r` with the gate open. */
export function hallFloor(world: WorldState, r: { x: number; y: number; w: number; h: number; shape?: import('./roomshape.ts').RoomShape; shapeSeed?: number }): number {
  const solid = playerSolid(world, true);
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inRoom(r, x, y) && !solid(x, y)) n++;
  return n;
}

/** The hall of a Mellanboss's or boss's stop (the room the mid-boss or boss stands in); undefined for the other kinds. */
export function hallOf(plan: RunPlan, node: number): { kind: 'mini' | 'boss'; x: number; y: number; w: number; h: number; shape?: import('./roomshape.ts').RoomShape; shapeSeed?: number } | undefined {
  const z = plan.stops[node]!;
  const rect = (i: number): { x: number; y: number; w: number; h: number; shape?: import('./roomshape.ts').RoomShape; shapeSeed?: number } => {
    const { x, y, w, h, shape, shapeSeed } = z.def.rooms[i]!;
    return { x, y, w, h, ...(shape ? { shape } : {}), ...(shapeSeed !== undefined ? { shapeSeed } : {}) };
  };
  if (z.kind === 'boss') return { kind: 'boss', ...rect(z.endRoom) };
  if (z.kind === 'mini') return { kind: 'mini', ...rect(z.endRoom - 1) };
  return undefined;
}

const fingerprint = (w: WorldState): string => JSON.stringify([w.terrain, Object.values(w.objects), Object.values(w.animals), w.saga]);

/** Everything wrong with stop `node` of `plan` (empty: it passes). */
export function checkStop(plan: RunPlan, node: number): string[] {
  const z = plan.stops[node]!;
  const problems: string[] = [];
  const world = buildStop(plan, node, `saga:check${node}`);
  const inst = world.saga!;
  const start = inst.start;
  const open = playerSolid(world, true);
  const shut = playerSolid(world, false);
  const exitRoom = z.def.rooms[z.endRoom]!;

  // 1. from the start (gate open): every required pack, the rest stone, the mid-boss or boss and the exit room can be reached
  const seen = reachable(open, start);
  if (open(start.x, start.y)) problems.push('rule 1: the start tile is solid');
  for (const i of z.required) {
    const pack = inst.packs[i];
    if (!pack) {
      problems.push(`rule 1: required pack ${i} does not exist`);
      continue;
    }
    for (const id of pack.members) {
      const t = tileOf(world.animals[id]!);
      if (!seen[key(t.x, t.y)]) problems.push(`rule 1: pack ${i} member at ${t.x},${t.y} cannot be reached`);
    }
  }
  inst.rests.forEach((r, i) => {
    if (!touched(seen, r)) problems.push(`rule 1: rest stone ${i} at ${r.x},${r.y} cannot be reached`);
  });
  for (const [what, id] of [['mid-boss', inst.mini], ['boss', inst.boss]] as const) {
    if (!id) continue;
    const t = tileOf(world.animals[id]!);
    if (!seen[key(t.x, t.y)]) problems.push(`rule 1: the ${what} at ${t.x},${t.y} cannot be reached`);
  }
  const mid = { x: exitRoom.x + Math.floor(exitRoom.w / 2), y: exitRoom.y + Math.floor(exitRoom.h / 2) };
  if (!touched(seen, mid) || !touched(seen, inst.exit)) problems.push(`rule 1: the exit room centre ${mid.x},${mid.y} cannot be reached`);

  // 2. with the gate shut the exit room cannot be reached (a stop with no gate has nothing to check)
  if (inst.gate.length) {
    const before = reachable(shut, start);
    let leaked: Tile | undefined;
    for (let y = exitRoom.y; y < exitRoom.y + exitRoom.h && !leaked; y++) for (let x = exitRoom.x; x < exitRoom.x + exitRoom.w; x++) if (before[key(x, y)]) { leaked = { x, y }; break; }
    if (leaked) problems.push(`rule 2: with the gate shut the exit room is reachable at ${leaked.x},${leaked.y}`);
    if (inst.gate.some((g) => objectAt(world, g.x, g.y)?.kind !== 'saga_gate')) problems.push('rule 2: a gate tile has no gate on it');
  }

  // 1 (cont.). every rune place of the exit room can be reached (for one, two and three ways on)
  if (z.kind !== 'boss')
    for (const n of [1, 2, 3])
      runeSlots(exitRoom, n).forEach((t, i) => {
        if (!seen[key(t.x, t.y)]) problems.push(`rule 1: rune ${i} of ${n} at ${t.x},${t.y} cannot be reached`);
      });

  // 3. a path three tiles wide from the start to the middle of every room (the exit room's centre, the hall's, ...; the rest stone stands on its room's middle)
  const wide = eroded(open);
  if (wide(start.x, start.y)) problems.push(`rule 3: the start ${start.x},${start.y} has no three-tile-wide floor round it`);
  else {
    const reach = reachable(wide, start);
    z.def.rooms.forEach((r, i) => {
      if (r.kind === 'rest') return;
      const m = { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
      if (wide(m.x, m.y) || !reach[key(m.x, m.y)]) problems.push(`rule 3: no three-tile-wide path from the start to the middle ${m.x},${m.y} of room ${i}`);
    });
  }
  // 3 (cont.). no blocker, prop or monster stands within two tiles of a corridor mouth, a rune place or the spawn point
  {
    const carved = carve(z.def);
    const near: Tile[] = [start];
    for (let k = 0; k < carved.floor.length; k++) {
      if (carved.floor[k] !== 2) continue;
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => carved.roomOf[(y + dy!) * MAP_W + x + dx!]! >= 0)) near.push({ x, y });
    }
    if (z.kind !== 'boss') for (const n of [1, 2, 3]) near.push(...runeSlots(exitRoom, n));
    const close = (x: number, y: number): Tile | undefined => near.find((t) => Math.abs(t.x - x) <= 2 && Math.abs(t.y - y) <= 2);
    for (const o of Object.values(world.objects)) {
      if (o.kind === 'saga_wall' || o.kind === 'saga_gate') continue;
      const def = objectDef(o.kind);
      for (let dy = 0; dy < def.h; dy++)
        for (let dx = 0; dx < def.w; dx++) {
          const t = close(o.x + dx, o.y + dy);
          if (t) {
            problems.push(`rule 3: ${o.kind} at ${o.x + dx},${o.y + dy} is within two tiles of ${t.x},${t.y} (a corridor mouth, a rune place or the spawn point)`);
            dy = def.h;
            break;
          }
        }
    }
    for (const a of Object.values(world.animals)) {
      const t = close(Math.floor(a.x / TILE), Math.floor(a.y / TILE));
      if (t) problems.push(`rule 3: ${a.species} at ${Math.floor(a.x / TILE)},${Math.floor(a.y / TILE)} is within two tiles of ${t.x},${t.y}`);
    }
  }

  // 4. hazards never cut the only way: rules 1 and 3 above walk on the built hazards; the bridges are three wide, clear, and land on floor
  for (const b of inst.bridges ?? []) {
    if (open(b.x, b.y)) problems.push(`rule 4: the bridge at ${b.x},${b.y} is blocked`);
    const [ax, ay] = b.axis === 'h' ? [0, 1] : [1, 0];
    let across = 1;
    for (const sgn of [1, -1]) for (let k = 1; k < 8 && !open(b.x + ax * k * sgn, b.y + ay * k * sgn); k++) across++;
    if (across < 3) problems.push(`rule 4: the bridge at ${b.x},${b.y} is ${across} wide`);
    if (b.end !== 'none') {
      const [fx, fy] = b.axis === 'h' ? [b.end === 'start' ? -1 : 1, 0] : [0, b.end === 'start' ? -1 : 1];
      if (open(b.x + fx, b.y + fy)) problems.push(`rule 4: the bridge at ${b.x},${b.y} ends on solid ground`);
    }
  }
  // (rule 6: packcounts.test.ts; rule 7: checkRoomPlans and layoutDiffers below)

  // 5. the halls keep at least today's open floor
  const hall = hallOf(plan, node);
  if (hall) {
    const floor = hallFloor(world, hall);
    const least = MIN_HALL_FLOOR[plan.boss]?.[hall.kind] ?? 0;
    if (floor < least) problems.push(`rule 5: the ${hall.kind} hall has ${floor} open tiles, today's least is ${least}`);
  }

  // 8. the same stop built twice is the same world
  if (fingerprint(world) !== fingerprint(buildStop(plan, node, `saga:check${node}`))) problems.push('rule 8: building the stop twice gives different worlds');

  return problems;
}

/** Rule 7 (first half): no two stops in a row of a run share a room plan: every stop differs from each stop that leads to it. */
export function checkRoomPlans(plan: RunPlan): string[] {
  const problems: string[] = [];
  for (const n of plan.route.nodes)
    for (const m of n.next) if (plan.stops[n.id]!.plan === plan.stops[m]!.plan) problems.push(`rule 7: stops ${n.id} and ${m} in a row share the room plan ${plan.stops[n.id]!.plan}`);
  return problems;
}

/** The walkable tiles of a stop as a string of 0 and 1 (what a player could stand on, before anything else is put there). */
function floorOf(plan: RunPlan, node: number): string {
  const world = buildStop(plan, node, `saga:floor${node}`);
  const open = playerSolid(world, true);
  let out = '';
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) out += open(x, y) ? '0' : '1';
  return out;
}

/** Rule 7 (second half): stop `node` of `a` has other walkable tiles than the same stop of `b` (the run before). */
export function layoutDiffers(a: RunPlan, b: RunPlan, node: number, nodeB: number = node): boolean {
  return floorOf(a, node) !== floorOf(b, nodeB);
}

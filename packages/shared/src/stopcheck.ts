// The validator of a built stop (plans/06-dungeon-layouts.md, 6.3): `checkStop` builds stop `node` of a run with `buildStop` and
// returns what is wrong with it (empty: fine). It walks on the real collision of a player (`isSolidForPlayer`, the one bots and the
// Hirdmannen use too) and treats the saga gate as shut until a rule opens it. Each message starts with `rule <n>:`.
//
// Rules 4 (hazards never cut the only way), 6 (pack counts, sizes, species, roles and stars equal the tables) and 7 (no two stops in a
// row share a room plan) come with the PRs that add hazards, shapes and room plans; today's stops have none of them to break.
import { MAP_H, MAP_W, TILE, type WorldState } from './types.ts';
import { objectAt } from './map.ts';
import { isSolidForPlayer } from './sim.ts';
import { buildStop, type RunPlan } from './runmap.ts';
import type { DungeonId } from './saga.ts';

type Tile = { x: number; y: number };

/**
 * Rule 5: the least open floor (walkable tiles inside the rectangle) of a Mellanboss's hall and of the boss's hall, per dungeon, as
 * today's stops give it (measured over seeds 1-200 at run levels 0 and 2). A hall of a new generator may not be smaller.
 */
export const MIN_HALL_FLOOR: Record<DungeonId, { mini: number; boss: number }> = {
  draug: { mini: 165, boss: 387 },
  frost: { mini: 206, boss: 470 },
  surt: { mini: 206, boss: 430 },
  hel: { mini: 206, boss: 475 },
  dvarg: { mini: 236, boss: 350 },
  orm: { mini: 252, boss: 347 },
  alv: { mini: 206, boss: 495 },
  fenrir: { mini: 236, boss: 519 },
  loke: { mini: 191, boss: 398 },
};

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
export function hallFloor(world: WorldState, r: { x: number; y: number; w: number; h: number }): number {
  const solid = playerSolid(world, true);
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (!solid(x, y)) n++;
  return n;
}

/** The hall of a Mellanboss's or boss's stop (the room the mid-boss or boss stands in); undefined for the other kinds. */
export function hallOf(plan: RunPlan, node: number): { kind: 'mini' | 'boss'; x: number; y: number; w: number; h: number } | undefined {
  const z = plan.stops[node]!;
  const rect = (i: number): { x: number; y: number; w: number; h: number } => {
    const { x, y, w, h } = z.def.rooms[i]!;
    return { x, y, w, h };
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

  // 3. a path three tiles wide from the start to the exit room's centre
  const wide = eroded(open);
  if (wide(start.x, start.y)) problems.push(`rule 3: the start ${start.x},${start.y} has no three-tile-wide floor round it`);
  else if (wide(mid.x, mid.y) || !reachable(wide, start)[key(mid.x, mid.y)]) problems.push(`rule 3: no three-tile-wide path from the start to the exit room centre ${mid.x},${mid.y}`);

  // (rules 4, 6 and 7: see the top of the file)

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

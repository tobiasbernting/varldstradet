// The generator of a stop's layout (plans/06-dungeon-layouts.md, 6.2 and 6.3): which rooms a stop has, how big and what outline, where
// they stand, how they are linked, where the corridors run, which room is the exit and what opens the gate before it; then the
// landmark and where every pack stands. A pure function of (seed, stop, chapter kit, room plan, pack counts): the only dice it
// uses are the LAYOUT stream of the stop (`stopStreams`) and its own sub-streams of it, so `planStop`'s main stream is untouched.
//
// A stop is a chain of room specs (`roomSpecs`: start, packs, rest, glade, hall, exit) laid out in one of seven ROOM PLANS (a recipe of
// steps from room to room: straight run, zigzag, U-bend, descent, diagonal, hub, loop). Every attempt rolls sizes, outlines, gaps and
// the plan's offsets, places the rooms, runs the corridors from the middle of each room (straight, or with one bend), puts the landmark
// in the main room and the packs at spots, and then checks the stop (`checkLayout`: the rules of 6.3 on the carved tiles). A stop that
// fails is made again from the next attempt of the layout stream (a counter, so the same seed always ends on the same attempt); there is
// no fallback layout. The carving itself is `carve` (sagamap.ts), the one the world is built with, so the checks see the real tiles.
import { hashInts, mulberry32 } from './rng.ts';
import { MAP_H, MAP_W } from './types.ts';
import type { DungeonId, SagaRoomKind } from './saga.ts';
import type { NodeKind } from './run.ts';
import { carve, type Carved } from './sagamap.ts';
import { edgeTiles, inRoom, roomCentre, roomFloor, type RoomShape, type ShapedRect } from './roomshape.ts';
import { MIN_HALL_FLOOR, type ChapterKit } from './kits.ts';
import { placeStory, placeSurvivorProp, type StoryPropKind, type StoryResult, type StoryRoom, type StoryRule } from './storyengine.ts';
import { storyPropArt, type PropKit } from './storyspecs.ts';

/** One option (0, 1 or 2) of each of the run's three rolls: the hazard's state, the light and weather, and what is going on. */
export interface RunLook {
  terrain: 0 | 1 | 2;
  atmosphere: 0 | 1 | 2;
  story: 0 | 1 | 2;
}

/** Salts of the per-stop streams (plans/06-dungeon-layouts.md 6.2). Each is mixed with the run seed and the stop's id. */
export const LAYOUT_SALT = 0x1a70;
export const TERRAIN_SALT = 0x7e44;
export const STORY_SALT = 0x5707;

/** The streams of one stop's generator. */
export interface StopStreams {
  /** Rooms and corridors. It does not depend on the rolls, so re-rolling one keeps the rooms where they are. */
  layout: () => number;
  /** Hazard tiles, bridges, blockers; salted with the terrain option. */
  terrain: () => number;
  /** Pack spots, props, the survivor; salted with the story option. */
  story: () => number;
}

/** Fresh streams for a stop. Each call returns new generators, so a stage may be run again from its start. */
export function stopStreams(seed: number, node: number, look: RunLook): StopStreams {
  return {
    layout: mulberry32(hashInts(seed, node, LAYOUT_SALT)),
    terrain: mulberry32(hashInts(seed, node, TERRAIN_SALT, look.terrain)),
    story: mulberry32(hashInts(seed, node, STORY_SALT, look.story)),
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Pt = { x: number; y: number };

// ---------------------------------------------------------------------------
// The rooms of a stop and the plans they are laid out in
// ---------------------------------------------------------------------------

/**
 * Which pack table range fills a room: `a` and `b` are the first and second room of packs of a Flock, a Stark vakt or a Skatt
 * (`spec.a`, `spec.b`); `mini` and `boss` are the one room of packs before the Mellanboss's and the boss's hall.
 */
export type PackSlot = 'a' | 'b' | 'mini' | 'boss';

/** What a room is for. */
export type RoomRole = 'start' | 'pack' | 'rest' | 'glade' | 'hall' | 'exit' | 'guard';

/** One room of a stop, before it has a place: what it is, which packs fill it and whether the gate closes its way in. */
export interface RoomSpec {
  role: RoomRole;
  kind: SagaRoomKind;
  /** The pack table range that fills this room (left out: no packs drawn for it). */
  pack?: PackSlot;
  /** The room holds an explicit empty list of packs (a camp's glade), not none at all. */
  noPacks?: true;
  /** The way into the room is closed by the gate. */
  gated?: true;
}

/** The rooms of a stop in the order its packs are filled; the exit room (or the boss's hall) is the last of the chain. */
export function roomSpecs(kind: NodeKind, guard: boolean): RoomSpec[] {
  const start: RoomSpec = { role: 'start', kind: 'start' };
  switch (kind) {
    case 'elite':
    case 'treasure':
    case 'flock':
      return [start, { role: 'pack', kind: 'pack', pack: 'a' }, { role: 'pack', kind: 'pack', pack: 'b' }, { role: 'exit', kind: 'pack', gated: true }];
    case 'rest':
      return [start, { role: 'rest', kind: 'rest' }, { role: 'exit', kind: 'pack' }];
    case 'shop':
    case 'event':
      // a camp: start, a glade in the middle (no stone, no packs) and the exit room; nobody fights here
      return [start, { role: 'glade', kind: 'pack', noPacks: true }, { role: 'exit', kind: 'pack' }];
    case 'mini':
      return [start, { role: 'pack', kind: 'pack', pack: 'mini' }, { role: 'hall', kind: 'mini' }, { role: 'exit', kind: 'pack', gated: true }];
    case 'boss':
      return [
        start,
        { role: 'pack', kind: 'pack', pack: 'boss' },
        ...(guard ? [{ role: 'guard', kind: 'mini' } as RoomSpec] : []),
        { role: 'hall', kind: 'boss', gated: true },
      ];
  }
}

/** The seven room plans. */
export type RoomPlanId = 'straight' | 'zigzag' | 'ubend' | 'descent' | 'diagonal' | 'hub' | 'loop';
export const ROOM_PLANS: readonly RoomPlanId[] = ['straight', 'zigzag', 'ubend', 'descent', 'diagonal', 'hub', 'loop'];

type Group = 'run4' | 'run3' | 'mini' | 'boss' | 'guard';
const groupOf = (kind: NodeKind, guard: boolean): Group =>
  kind === 'flock' || kind === 'elite' || kind === 'treasure' ? 'run4' : kind === 'mini' ? 'mini' : kind === 'boss' ? (guard ? 'guard' : 'boss') : 'run3';

/** The plans a kind of stop can be laid out in: a hub and a loop need four rooms, a loop three rooms before the gate. */
export function plansOf(kind: NodeKind, guard: boolean): RoomPlanId[] {
  const g = groupOf(kind, guard);
  if (g === 'run4' || g === 'mini') return [...ROOM_PLANS];
  return ROOM_PLANS.filter((p) => p !== 'hub' && p !== 'loop');
}

/** The corridors (room indices) of a plan: the exit room (or the boss's hall) has the one way in the gate stands in. Only rooms before the gate may have two ways. */
export function linksOf(kind: NodeKind, guard: boolean, plan: RoomPlanId): [number, number][] {
  const g = groupOf(kind, guard);
  if (g === 'run4' || g === 'mini') return plan === 'hub' ? [[0, 1], [1, 2], [1, 3]] : plan === 'loop' ? [[0, 1], [0, 2], [1, 2], [2, 3]] : [[0, 1], [1, 2], [2, 3]];
  return g === 'guard' ? [[0, 1], [1, 2], [2, 3]] : [[0, 1], [1, 2]];
}

type Dir = 'E' | 'W' | 'N' | 'S';
/** Room `i + 1` stands `dir` of room `parent`, `off` (−1…1) of the way sideways, in the plan's own frame (it is then turned and mirrored). */
interface Step {
  parent: number;
  dir: Dir;
  off: number;
  /** Stand level with this room along the step's direction (a loop's two rooms side by side). */
  align?: number;
  /** The corridor leaves the room sideways first (and comes in facing the room), instead of the other way round. Left out: a toss-up. */
  sideways?: boolean;
  /** Go far enough that rooms `a` and `b` (room numbers) stand clear of each other along this step's axis (a U-bend's last room above its first). */
  past?: [number, number];
}

const between = (rnd: () => number, a: number, b: number): number => a + (b - a) * rnd();

/** The steps of a plan for `n` rooms. */
function recipe(plan: RoomPlanId, n: number, rnd: () => number): Step[] {
  const out: Step[] = [];
  const sign = rnd() < 0.5 ? -1 : 1;
  // (a room is either level with the one before, so the corridor is straight, or a whole room's width off it, so the corridor bends
  // and comes in facing the room: a half-way offset would run the corridor along the wall)
  const diag = (): number => between(rnd, 0.95, 1.1);
  switch (plan) {
    case 'straight':
      for (let i = 1; i < n; i++) out.push({ parent: i - 1, dir: 'E', off: 0 });
      break;
    case 'zigzag':
      for (let i = 1; i < n; i++) out.push({ parent: i - 1, dir: 'E', off: sign * (i % 2 ? 1 : -1) * diag() });
      break;
    case 'descent':
      for (let i = 1; i < n; i++) out.push({ parent: i - 1, dir: 'S', off: sign * diag() });
      break;
    case 'diagonal':
      for (let i = 1; i < n; i++) out.push({ parent: i - 1, dir: i % 2 ? 'E' : 'S', off: 0 });
      break;
    case 'ubend': {
      const dirs: Dir[] = n === 3 ? ['E', 'N'] : ['E', 'N', 'W'];
      dirs.forEach((dir, i) => out.push({ parent: i, dir, off: 0, ...(i === 1 && n === 4 ? { past: [0, 3] as [number, number] } : {}) }));
      break;
    }
    case 'hub':
      // the second room in the middle with the start, the third and the exit round it
      out.push({ parent: 0, dir: 'E', off: 0 }, { parent: 1, dir: rnd() < 0.5 ? 'N' : 'S', off: 0 }, { parent: 1, dir: 'E', off: 0 });
      break;
    case 'loop':
      // the start, the first and the second room of packs round a block of rock, the exit on the far side of the second
      out.push({ parent: 0, dir: 'E', off: -sign * diag(), sideways: true }, { parent: 0, dir: 'E', off: sign * diag(), align: 1, sideways: true }, { parent: 2, dir: 'E', off: 0 });
      break;
  }
  return out;
}

const VEC: Record<Dir, [number, number]> = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };

/** A turn and mirror of the plan's frame: swap the axes, then flip each. */
interface Turn {
  swap: boolean;
  fx: boolean;
  fy: boolean;
}
const TURNS: Turn[] = [false, true].flatMap((swap) => [false, true].flatMap((fx) => [false, true].map((fy) => ({ swap, fx, fy }))));

/** Where the steps put the middle of each room (room 0 at 0, 0), given the sizes and the gaps. */
function place(steps: Step[], size: { w: number; h: number }[], gap: number[], turn: Turn, major?: boolean[]): Pt[] {
  const c: Pt[] = [{ x: 0, y: 0 }];
  steps.forEach((st, i) => {
    const k = i + 1;
    let [dx, dy] = VEC[st.dir];
    if (turn.swap) [dx, dy] = [dy, dx];
    if (turn.fx) dx = -dx;
    if (turn.fy) dy = -dy;
    const p = c[st.parent]!;
    const horizontal = dx !== 0;
    if (major) major[k] = horizontal;
    const along0 = horizontal ? (size[st.parent]!.w + size[k]!.w) / 2 : (size[st.parent]!.h + size[k]!.h) / 2;
    const minorExt = horizontal ? (size[st.parent]!.h + size[k]!.h) / 2 : (size[st.parent]!.w + size[k]!.w) / 2;
    let minor = Math.round(st.off * minorExt);
    if (Math.abs(minor) < 4) minor = 0;
    let along = Math.round(along0 + gap[i]!);
    if (st.past) {
      const e = (k2: number): number => (horizontal ? size[k2]!.w : size[k2]!.h);
      along = Math.max(along, Math.ceil((e(st.past[0]) + e(st.past[1])) / 2 + gap[i]! + 1));
    }
    const q = { x: p.x + dx * along + (horizontal ? 0 : minor), y: p.y + dy * along + (horizontal ? minor : 0) };
    if (st.align !== undefined) {
      const a = c[st.align]!;
      if (horizontal) q.x = a.x;
      else q.y = a.y;
    }
    c.push(q);
  });
  return c;
}

const bbox = (c: Pt[], size: { w: number; h: number }[]): { x0: number; y0: number; x1: number; y1: number } => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  c.forEach((p, i) => {
    x0 = Math.min(x0, p.x - Math.floor(size[i]!.w / 2));
    y0 = Math.min(y0, p.y - Math.floor(size[i]!.h / 2));
    x1 = Math.max(x1, p.x - Math.floor(size[i]!.w / 2) + size[i]!.w);
    y1 = Math.max(y1, p.y - Math.floor(size[i]!.h / 2) + size[i]!.h);
  });
  return { x0, y0, x1, y1 };
};

/** The room sizes (width and height ranges, as today's rooms were) by role; a hall is the dungeon's own. */
const SIZES: Record<Exclude<RoomRole, 'hall'>, { w: [number, number]; h: [number, number] }> = {
  start: { w: [10, 11], h: [10, 11] },
  pack: { w: [12, 15], h: [12, 15] },
  rest: { w: [10, 11], h: [10, 11] },
  glade: { w: [10, 12], h: [10, 12] },
  exit: { w: [11, 12], h: [11, 12] },
  guard: { w: [13, 14], h: [13, 14] },
};
/** The least a hall's floor is allowed to lose to the landmark and the decor along its walls. */
const HALL_DECOR = { mini: 4, boss: 10 };
const LANDMARK = 4;
/** The usable part of the map: rooms stand inside tiles 3 to 60. */
const LO = 3;
const HI = MAP_W - 3;
const MAX_ATTEMPTS = 80;

/** A hall's width and height: at least the dungeon's own, and big enough that the landmark and the decor leave today's open floor. */
export function hallSize(own: { w: number; h: number }, shape: RoomShape, boss: DungeonId, kind: 'mini' | 'boss', seed: number): { w: number; h: number } {
  const need = MIN_HALL_FLOOR[boss][kind] + LANDMARK * LANDMARK + HALL_DECOR[kind] + 6;
  let { w, h } = own;
  for (let i = 0; i < 12 && roomFloor({ x: 0, y: 0, w, h, shape, shapeSeed: seed }) < need; i++) {
    if (i % 2 === 0) w += 1;
    else h += 1;
  }
  return { w, h };
}

/** A room of an outline other than a rectangle grows until its floor is the floor its rectangle would have had (`extra` more where the landmark stands). */
function growForFloor(w: number, h: number, shape: RoomShape, seed: number, extra: number): { w: number; h: number } {
  if (shape === 'rect' && !extra) return { w, h };
  const target = w * h + extra;
  let nw = w;
  let nh = h;
  for (let i = 0; i < 14 && roomFloor({ x: 0, y: 0, w: nw, h: nh, shape, shapeSeed: seed }) < target; i++) {
    if (i % 2 === 0) nw += 1;
    else nh += 1;
  }
  return { w: nw, h: nh };
}

/**
 * The floor a room gets on top of its size: the landmark's, and room for every pack past the second (a story stands three packs round a
 * fire, at three doorways or among wreckage only in a room that has the floor for them). The packs' share shrinks with `tight`, as the
 * room does, so a plan that is tight on the map still fits on a later attempt.
 */
const extraFloor = (main: boolean, packs: number, tight: number): number => (main ? LANDMARK * LANDMARK + 8 : 0) + Math.round(Math.max(0, packs - 2) * EXTRA_PACK_FLOOR * (1 - tight));
const EXTRA_PACK_FLOOR = 30;

/** The base size of a room of `role` as a fraction `tight` towards its least, then grown for its outline. */
function roomSize(role: Exclude<RoomRole, 'hall'>, shape: RoomShape, seed: number, extra: number, tw: number, th: number, rnd: () => number): { w: number; h: number } {
  const sz = SIZES[role];
  const w = sz.w[0] + Math.floor(rnd() * (sz.w[1] - sz.w[0] + 1) * (1 - tw));
  const h = sz.h[0] + Math.floor(rnd() * (sz.h[1] - sz.h[0] + 1) * (1 - th));
  return growForFloor(w, h, shape, seed, extra);
}

/** The rune places of an exit room for `n` ways on: along its long side through the middle, two tiles in from the walls, as far apart as it allows. */
export function runeSlots(r: ShapedRect, n: number): Pt[] {
  const horizontal = r.w >= r.h;
  const c = roomCentre(r);
  let lo = horizontal ? c.x : c.y;
  let hi = lo;
  const on = (t: number): boolean => (horizontal ? inRoom(r, t, c.y) : inRoom(r, c.x, t));
  while (on(lo - 1)) lo--;
  while (on(hi + 1)) hi++;
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : i / (n - 1);
    const t = lo + 2 + Math.round(Math.max(0, hi - lo + 1 - 5) * f);
    out.push(horizontal ? { x: t, y: c.y } : { x: c.x, y: t });
  }
  return out;
}

// ---------------------------------------------------------------------------
// The generator
// ---------------------------------------------------------------------------

/** One room of a stop's layout, in the order its packs are filled. */
export interface LayoutRoom extends Rect {
  kind: SagaRoomKind;
  pack?: PackSlot;
  noPacks?: true;
  gated?: true;
  shape?: RoomShape;
  shapeSeed?: number;
  /** Where each pack stands (tile of its middle). */
  spots?: Pt[];
  landmark?: { kind: string; x: number; y: number };
  /** Rune places of the exit room: nothing stands within two tiles of them. */
  clear?: Pt[];
  /** The tile of every member of every pack (`members[pack][member]`), from the story engine. Left out: the members stand round `spots` (PACK_SPOTS). */
  members?: Pt[][];
  /** The story's props (fire, barricades, wreckage): the object kind (the art key), its top-left tile and which look. None of them blocks. */
  props?: { kind: string; x: number; y: number; variant: number }[];
  /** Where the room's survivor kneels (the stop's survivor, in an aftermath room). */
  survivor?: Pt;
}

export interface StopGeometry {
  rooms: LayoutRoom[];
  links: [number, number][];
  /** The corner points of each corridor. */
  paths: [number, number][][];
  /** The room (index in `rooms`) that holds the väg-runor, or the boss. */
  endRoom: number;
  /** What opens the gate in front of the exit room. */
  gate: 'packs' | 'mini';
  plan: RoomPlanId;
  /** The attempt of the layout stream that passed (0: the first). */
  attempts: number;
}

export interface LayoutInput {
  kind: NodeKind;
  /** The replay modifier `vakten`: the mid-boss guards the boss's hall. */
  guard: boolean;
  plan: RoomPlanId;
  seed: number;
  node: number;
  boss: DungeonId;
  kit: ChapterKit;
  /** The object kind of the stop's landmark. */
  landmark: string;
  /** The packs of each room as their sizes (members): `packs[room]`, empty for a room with none. */
  packs: number[][];
  /** The stop's streams: the first attempt draws from `streams.layout`. */
  streams?: StopStreams;
  /** Start from this attempt of the layout stream (the terrain stage asks for the next one when none of its tries fits the rooms). Default 0. */
  from?: number;
  /** What is going on (the Story roll): where the packs stand and what stands round them. Left out: packs at plain spread-out spots (old tests only). */
  story?: { rule: StoryRule; option: 0 | 1 | 2; kit: PropKit };
  /** The stop holds the run's survivor (needs the `aftermath` rule): it kneels in the first pack room that has space. */
  survivor?: boolean;
}

/** How many story streams a room tries before its layout attempt is given up (each try is `placeStory`'s own 60 attempts). */
export const STORY_TRIES = 3;
/** What the story engine did, for tests and tuning: rooms placed, how many tries they took, how many layout attempts it ended. */
export const storyLog = { rooms: 0, tries: [0, 0, 0, 0] as number[], failedAttempts: 0, byRule: {} as Record<string, { rooms: number; retried: number; failed: number }>, noSurvivor: 0, fails: [] as { sr: StoryRoom; counts: number[]; rule: string }[], reasons: {} as Record<string, number> };

const idx = (x: number, y: number): number => y * MAP_W + x;
const inMap = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
const pick = <T>(rnd: () => number, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;
const rint = (rnd: () => number, lo: number, hi: number): number => lo + Math.floor(rnd() * (hi - lo + 1));

/** Offsets of a pack's members round its spot (the same as the dungeon builder's). */
const MEMBER_OFFSETS: [number, number][] = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2]];

interface Placed {
  rooms: LayoutRoom[];
  links: [number, number][];
  paths: [number, number][][];
}

/** Marks every tile within `d` (square) of the tiles in `from`. */
function grow(from: Pt[], d: number, into: Uint8Array): void {
  for (const p of from) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (inMap(p.x + dx, p.y + dy)) into[idx(p.x + dx, p.y + dy)] = 1;
}

/** Everything wrong with a placed stop, from the carved tiles and the solid things on them (`solid`: landmark, rest stone). Empty: it passes. */
function checkLayout(inp: LayoutInput, specs: RoomSpec[], placed: Placed, c: Carved, solid: Uint8Array, soft: Uint8Array, spots: Pt[][], endRoom: number, gate: Pt[]): string[] {
  const { rooms, links } = placed;
  const bad: string[] = [];
  // the corridors do not share a tile, and nothing else comes within two tiles of a room or a corridor it is not linked to
  const owner = new Int16Array(MAP_W * MAP_H).fill(-1);
  for (let k = 0; k < owner.length; k++) if (c.roomOf[k]! >= 0) owner[k] = c.roomOf[k]!;
  for (let li = 0; li < links.length; li++)
    for (const k of c.corridorTiles[li]!) {
      if (owner[k] !== -1) return [`corridor ${li} meets ${owner[k]! >= 100 ? 'corridor ' + (owner[k]! - 100) : 'room ' + owner[k]}`];
      owner[k] = 100 + li;
    }
  const sharesRoom = (a: number, b: number): number => links[a]!.find((r) => links[b]!.includes(r)) ?? -1;
  for (let k = 0; k < owner.length; k++) {
    const o = owner[k]!;
    if (o < 0) continue;
    const x = k % MAP_W;
    const y = Math.floor(k / MAP_W);
    if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) return [`tile ${x},${y} is on the edge of the map`];
    // (only the tiles on the rim of a feature need to look: anything near an inner tile is near a rim tile)
    if (owner[k - 1] === o && owner[k + 1] === o && owner[k - MAP_W] === o && owner[k + MAP_W] === o) continue;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        if (!inMap(x + dx, y + dy)) continue;
        const q = owner[idx(x + dx, y + dy)]!;
        if (q < 0 || q === o) continue;
        if (o < 100 && q < 100) return [`rooms ${o} and ${q} are too close`];
        if (o >= 100 && q >= 100) {
          const s = sharesRoom(o - 100, q - 100);
          const r = s >= 0 ? rooms[s]! : undefined;
          if (r && x >= r.x - 4 && y >= r.y - 4 && x < r.x + r.w + 4 && y < r.y + r.h + 4) continue;
          return [`corridors ${o - 100} and ${q - 100} are too close`];
        }
        const room = o < 100 ? o : q;
        const cor = (o < 100 ? q : o) - 100;
        if (!links[cor]!.includes(room)) return [`corridor ${cor} runs by room ${room}`];
      }
  }
  // walking: with the gate open everything can be reached; with it shut the exit room cannot
  const walk = (blocked: (k: number) => boolean, from: number): Uint8Array => {
    const seen = new Uint8Array(MAP_W * MAP_H);
    const q = [from];
    seen[from] = 1;
    for (let i = 0; i < q.length; i++) {
      const x = q[i]! % MAP_W;
      const y = Math.floor(q[i]! / MAP_W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inMap(nx, ny)) continue;
        const k = idx(nx, ny);
        if (seen[k] || blocked(k)) continue;
        seen[k] = 1;
        q.push(k);
      }
    }
    return seen;
  };
  const rock = (k: number): boolean => !c.floor[k] || !!solid[k];
  const start = roomCentre(rooms[0]!);
  const open = walk(rock, idx(start.x, start.y));
  rooms.forEach((r, i) => {
    const m = roomCentre(r);
    if (specs[i]!.role !== 'rest' && !open[idx(m.x, m.y)]) bad.push(`room ${i}'s middle cannot be reached`);
  });
  spots.forEach((row, i) =>
    row.forEach((s, pi) => {
      if (!open[idx(s.x, s.y)]) bad.push(`pack ${pi} of room ${i} cannot be reached`);
    }),
  );
  // (a Vilosten, a Köpman and a Händelse have no gate)
  if (rooms.some((r) => r.gated)) {
    const gateSet = new Set(gate.map((g) => idx(g.x, g.y)));
    const shut = walk((k) => rock(k) || gateSet.has(k), idx(start.x, start.y));
    const end = rooms[endRoom]!;
    for (let y = end.y; y < end.y + end.h; y++) for (let x = end.x; x < end.x + end.w; x++) if (shut[idx(x, y)]) return [...bad, `with the gate shut the exit room is reached at ${x},${y}`];
    if (!gate.length) bad.push('no gate');
  }
  // a path three tiles wide from the start to the middle of every room (the rest room's stone stands on its middle: next to it); `soft` is
  // where decor may stand (the tiles along the walls, but for those near a corridor), so the path keeps off the walls
  const wideBlocked = (k: number): boolean => {
    const x = k % MAP_W;
    const y = Math.floor(k / MAP_W);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!inMap(x + dx, y + dy) || rock(idx(x + dx, y + dy)) || soft[idx(x + dx, y + dy)]) return true;
    return false;
  };
  const wide = walk(wideBlocked, idx(start.x, start.y));
  if (wideBlocked(idx(start.x, start.y))) bad.push('no three-tile-wide floor round the start');
  rooms.forEach((r, i) => {
    const m = roomCentre(r);
    if (specs[i]!.role === 'rest') return;
    if (!wide[idx(m.x, m.y)]) bad.push(`no three-tile-wide path to the middle of room ${i} (${specs[i]!.role})`);
  });
  // the halls keep today's open floor
  specs.forEach((s, i) => {
    if (s.role !== 'hall') return;
    const r = rooms[i]!;
    let n = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (c.roomOf[idx(x, y)] === i && !solid[idx(x, y)]) n++;
    const kind = s.kind === 'boss' ? 'boss' : 'mini';
    if (n - HALL_DECOR[kind] < MIN_HALL_FLOOR[inp.boss][kind]) bad.push(`the ${kind} hall has ${n} open tiles`);
  });
  return bad;
}

/** A pack room as the story engine sees it: the floor it may use (the rim and the solid things left out), its doorways, the way in from the start and the runes. */
function storyRoomOf(rooms: LayoutRoom[], ri: number, specs: RoomSpec[], links: [number, number][], c: Carved, solid: Uint8Array, endRoom: number, runes: boolean): StoryRoom {
  const r = rooms[ri]!;
  const rim = new Set(edgeTiles(r).map((e) => idx(e.x, e.y)));
  const mouths: Pt[] = [];
  links.forEach(([a, b], li) => {
    if (a !== ri && b !== ri) return;
    // the room tiles that touch this corridor: its doorway is the middle one
    const touching: Pt[] = [];
    for (const k of c.corridorTiles[li]!) {
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (inMap(x + dx, y + dy) && c.roomOf[idx(x + dx, y + dy)] === ri) touching.push({ x: x + dx, y: y + dy });
    }
    touching.sort((p, q) => p.y - q.y || p.x - q.x);
    if (touching.length) mouths.push(touching[Math.floor(touching.length / 2)]!);
  });
  // (the validator's mouths are every corridor tile that touches the room: nothing within two tiles of any of them)
  const keepClear: Pt[] = [];
  links.forEach(([a, b], li) => {
    if (a !== ri && b !== ri) return;
    for (const k of c.corridorTiles[li]!) {
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(x + dx!, y + dy!) && c.roomOf[idx(x + dx!, y + dy!)] === ri)) keepClear.push({ x, y });
    }
  });
  if (ri === 0) keepClear.push(roomCentre(r));
  if (specs[ri]!.role === 'rest') keepClear.push(roomCentre(r));
  if (ri === endRoom && runes) for (const k of [1, 2, 3]) keepClear.push(...runeSlots(r, k));
  return {
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    walk: (x, y) => c.roomOf[idx(x, y)] === ri && !solid[idx(x, y)] && !rim.has(idx(x, y)),
    mouths,
    keepClear,
    ...(r.landmark ? { obstacles: [{ x: r.landmark.x, y: r.landmark.y, w: LANDMARK, h: LANDMARK }] } : {}),
  };
}

/** The main room of a stop (the landmark's): the hall, else the rest or glade room, else the last room of packs. */
function mainRoom(specs: RoomSpec[], packs: number[][]): number {
  const hall = specs.findIndex((s) => s.role === 'hall');
  if (hall >= 0) return hall;
  const mid = specs.findIndex((s) => s.role === 'rest' || s.role === 'glade');
  if (mid >= 0) return mid;
  for (let i = specs.length - 1; i >= 0; i--) if (packs[i]!.length) return i;
  return specs.length - 1;
}

/** The kinds of solid tiles in the way of a landmark or a pack: tiles within two of the way in and out. */
function keepOut(rooms: LayoutRoom[], c: Carved, endRoom: number, runes: boolean): { mouth: Uint8Array } {
  const mouth = new Uint8Array(MAP_W * MAP_H);
  const pts: Pt[] = [];
  for (let k = 0; k < c.floor.length; k++) {
    if (c.floor[k] !== 2) continue;
    const x = k % MAP_W;
    const y = Math.floor(k / MAP_W);
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(x + dx!, y + dy!) && c.roomOf[idx(x + dx!, y + dy!)]! >= 0)) pts.push({ x, y });
  }
  pts.push(roomCentre(rooms[0]!));
  if (runes) for (const n of [1, 2, 3]) pts.push(...runeSlots(rooms[endRoom]!, n));
  grow(pts, 2, mouth);
  return { mouth };
}

/** Puts the landmark in room `ri`: a 4 × 4 block of floor off the ways through, preferring the walls, never leaving a one-tile pocket. */
function findLandmark(rooms: LayoutRoom[], ri: number, specs: RoomSpec[], c: Carved, mouth: Uint8Array, rnd: () => number): Pt | null {
  const r = rooms[ri]!;
  const m = roomCentre(r);
  const hall = specs[ri]!.role === 'hall' || specs[ri]!.role === 'guard';
  const need = specs[ri]!.kind === 'boss' ? 5 : hall ? 3 : 2;
  const cands: { p: Pt; score: number }[] = [];
  for (let y = r.y; y <= r.y + r.h - LANDMARK; y++)
    for (let x = r.x; x <= r.x + r.w - LANDMARK; x++) {
      let ok = true;
      for (let dy = 0; dy < LANDMARK && ok; dy++) for (let dx = 0; dx < LANDMARK; dx++) if (c.roomOf[idx(x + dx, y + dy)] !== ri || mouth[idx(x + dx, y + dy)]) { ok = false; break; }
      if (!ok) continue;
      // far enough from the middle (the stone, the boss's place)
      const dx = Math.max(x - m.x, 0, m.x - (x + LANDMARK - 1));
      const dy = Math.max(y - m.y, 0, m.y - (y + LANDMARK - 1));
      if (Math.max(dx, dy) < need) continue;
      // no pocket of one tile round it: a floor tile next to the block that has three sides shut
      let pocket = false;
      for (let ty = y - 1; ty <= y + LANDMARK && !pocket; ty++)
        for (let tx = x - 1; tx <= x + LANDMARK; tx++) {
          if ((tx >= x && tx < x + LANDMARK && ty >= y && ty < y + LANDMARK) || !inMap(tx, ty) || !c.floor[idx(tx, ty)]) continue;
          let shut = 0;
          for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = tx + ax;
            const ny = ty + ay;
            if (!inMap(nx, ny) || !c.floor[idx(nx, ny)] || (nx >= x && nx < x + LANDMARK && ny >= y && ny < y + LANDMARK)) shut++;
          }
          if (shut >= 3) { pocket = true; break; }
        }
      if (pocket) continue;
      cands.push({ p: { x, y }, score: Math.hypot(x + 1.5 - m.x, y + 1.5 - m.y) + rnd() * 3 });
    }
  if (!cands.length) return null;
  cands.sort((a, b) => b.score - a.score);
  return cands[Math.floor(rnd() * Math.min(cands.length, 6))]!.p;
}

/** Where the packs of room `ri` stand: inside the room, off its edge, clear of the ways in and of the solid things, three and a half tiles apart (as close as the packs of the old rooms stood: their sight overlaps, which is what makes a room a fight). */
function findSpots(r: LayoutRoom, ri: number, sizes: number[], c: Carved, mouth: Uint8Array, solid: Uint8Array, rnd: () => number): Pt[] | null {
  const near = new Uint8Array(MAP_W * MAP_H);
  grow(edgeTiles(r), 0, near);
  const cands: Pt[] = [];
  const most = Math.max(...sizes);
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      let ok = true;
      for (let i = 0; i < most && ok; i++) {
        const [ox, oy] = MEMBER_OFFSETS[i % MEMBER_OFFSETS.length]!;
        const tx = x + ox;
        const ty = y + oy;
        if (!inMap(tx, ty) || c.roomOf[idx(tx, ty)] !== ri || near[idx(tx, ty)] || mouth[idx(tx, ty)] || solid[idx(tx, ty)]) ok = false;
        // (a tile next to the landmark or the stone is no place to stand)
        else for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (solid[idx(tx + dx, ty + dy)]) ok = false;
      }
      if (ok) cands.push({ x, y });
    }
  // greedy with restarts: each pack at a random candidate that is far enough from the packs already placed (three and a half tiles, three when that fails)
  for (let t = 0; t < 40; t++) {
    const far = t < 25 ? 3.5 : 3;
    const out: Pt[] = [];
    for (let k = 0; k < sizes.length; k++) {
      const ok = cands.filter((p) => out.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= far));
      if (!ok.length) break;
      out.push(ok[Math.floor(rnd() * ok.length)]!);
    }
    if (out.length === sizes.length) return out;
    if (!cands.length) return null;
  }
  return null;
}

/** Everything an attempt rolls and places. Returns what is wrong when it does not pass. */
function attempt(inp: LayoutInput, specs: RoomSpec[], rnd: () => number, attemptNo: number): { geo: Omit<StopGeometry, 'attempts'> } | { bad: string } {
  const n = specs.length;
  const { kit } = inp;
  const links = linksOf(inp.kind, inp.guard, inp.plan);
  const endRoom = n - 1;
  // later attempts shrink the rooms and the gaps, so a plan that is tight gets there
  const turn = pick(rnd, TURNS);
  // a plan along one axis that is tight on the map: its rooms shrink along that axis first (the other keeps its size)
  const base = n >= 4 && (inp.plan === 'straight' || inp.plan === 'zigzag' || inp.plan === 'descent') ? 0.85 : 0;
  const tight = Math.max(base, Math.min(1, attemptNo / 6));
  const majorIsW = (inp.plan === 'descent') === turn.swap;
  const main = mainRoom(specs, inp.packs);
  const rooms: LayoutRoom[] = specs.map((s, i) => {
    const shape = pick(rnd, shapesFor(kit, s, inp.kind));
    const shapeSeed = rint(rnd, 1, 0xffff);
    let w: number;
    let h: number;
    if (s.role === 'hall') {
      const own = s.kind === 'boss' ? kit.bossHall : kit.miniHall;
      ({ w, h } = hallSize(own, shape, inp.boss, s.kind === 'boss' ? 'boss' : 'mini', shapeSeed));
    } else {
      const tw = base > 0 ? (majorIsW ? tight : Math.min(tight, attemptNo / 6)) : tight;
      const th = base > 0 ? (majorIsW ? Math.min(tight, attemptNo / 6) : tight) : tight;
      ({ w, h } = roomSize(s.role, shape, shapeSeed, extraFloor(i === main, inp.packs[i]?.length ?? 0, Math.max(tw, th)), tw, th, rnd));
    }
    return { x: 0, y: 0, w, h, kind: s.kind, ...(s.pack ? { pack: s.pack } : {}), ...(s.noPacks ? { noPacks: true as const } : {}), ...(s.gated ? { gated: true as const } : {}), ...(shape !== 'rect' ? { shape, shapeSeed } : {}) } as LayoutRoom;
  });
  const steps = recipe(inp.plan, n, rnd);
  const gap = steps.map(() => 3 + Math.floor(rnd() * 5 * (1 - tight)));
  const horizontal: boolean[] = [];
  const centres = place(steps, rooms, gap, turn, horizontal);
  const bb = bbox(centres, rooms);
  if (bb.x1 - bb.x0 > HI - LO || bb.y1 - bb.y0 > HI - LO) return { bad: 'the plan does not fit the map' };
  const tx = LO - bb.x0 + Math.floor(rnd() * (HI - bb.x1 - (LO - bb.x0) + 1));
  const ty = LO - bb.y0 + Math.floor(rnd() * (HI - bb.y1 - (LO - bb.y0) + 1));
  rooms.forEach((r, i) => {
    r.x = centres[i]!.x + tx - Math.floor(r.w / 2);
    r.y = centres[i]!.y + ty - Math.floor(r.h / 2);
  });
  // the corridors: from the middle of a room to the middle of the next, straight or with one bend
  const used = rooms.map(() => new Set<string>());
  const dirOf = (from: Pt, to: Pt): string => (from.x !== to.x ? (to.x > from.x ? 'E' : 'W') : to.y > from.y ? 'S' : 'N');
  const paths = links.map(([a, b]) => {
    const ca = roomCentre(rooms[a]!);
    const cb = roomCentre(rooms[b]!);
    if (ca.x === cb.x || ca.y === cb.y) {
      used[a]!.add(dirOf(ca, cb));
      used[b]!.add(dirOf(cb, ca));
      return [[ca.x, ca.y], [cb.x, cb.y]] as [number, number][];
    }
    // two ways to bend: the corridor leaves `a` along one axis first; its way out of `a` and into `b` must be free (one corridor to a room side)
    const options: [number, number][][] = [[[ca.x, ca.y], [ca.x, cb.y], [cb.x, cb.y]], [[ca.x, ca.y], [cb.x, ca.y], [cb.x, cb.y]]];
    const k = steps.findIndex((st, i) => st.parent === a && i + 1 === b);
    // (the plan may say which: leaving sideways first, i.e. along the step's minor axis)
    const first = k >= 0 && steps[k]!.sideways !== undefined ? (steps[k]!.sideways === horizontal[b]! ? 0 : 1) : rnd() < 0.5 ? 0 : 1;
    const order = first === 0 ? [0, 1] : [1, 0];
    const fits = (o: [number, number][][][number]): boolean => {
      const p0 = { x: o[0]![0], y: o[0]![1] };
      const p1 = { x: o[1]![0], y: o[1]![1] };
      const p2 = { x: o[2]![0], y: o[2]![1] };
      return !used[a]!.has(dirOf(p0, p1)) && !used[b]!.has(dirOf(p2, p1));
    };
    const o = options[order.find((i) => fits(options[i]!)) ?? order[0]!]!;
    used[a]!.add(dirOf({ x: o[0]![0], y: o[0]![1] }, { x: o[1]![0], y: o[1]![1] }));
    used[b]!.add(dirOf({ x: o[2]![0], y: o[2]![1] }, { x: o[1]![0], y: o[1]![1] }));
    return o;
  });
  const placed: Placed = { rooms, links, paths };
  const carved = carve({ rooms: rooms.map((r) => ({ ...r })), links, paths });
  // the way in and out of the rooms
  const { mouth } = keepOut(rooms, carved, endRoom, inp.kind !== 'boss');
  const solid = new Uint8Array(MAP_W * MAP_H);
  // the landmark in the main room, the stone in the rest room
  specs.forEach((s, i) => {
    if (s.role === 'rest') {
      const m = roomCentre(rooms[i]!);
      solid[idx(m.x, m.y)] = 1;
    }
  });
  const at = findLandmark(rooms, main, specs, carved, mouth, rnd);
  if (!at) return { bad: `no place for the landmark in room ${main} (${specs[main]!.role} ${rooms[main]!.w}x${rooms[main]!.h})` };
  rooms[main]!.landmark = { kind: inp.landmark, x: at.x, y: at.y };
  for (let dy = 0; dy < LANDMARK; dy++) for (let dx = 0; dx < LANDMARK; dx++) solid[idx(at.x + dx, at.y + dy)] = 1;
  // the packs
  const spots: Pt[][] = specs.map(() => []);
  const told: { room: StoryRoom; res: Extract<StoryResult, { ok: true }>; i: number }[] = [];
  const storySeed = attemptNo === 0 && inp.streams ? Math.floor(inp.streams.story() * 0x100000000) : hashInts(inp.seed, inp.node, STORY_SALT, inp.story?.option ?? 0, attemptNo);
  for (let i = 0; i < n; i++) {
    if (!inp.packs[i]!.length) continue;
    if (!inp.story) {
      const s = findSpots(rooms[i]!, i, inp.packs[i]!, carved, mouth, solid, rnd);
      if (!s) return { bad: `no room for ${inp.packs[i]!.length} packs in room ${i}` };
      spots[i] = s;
      rooms[i]!.spots = s;
      continue;
    }
    const sr = storyRoomOf(rooms, i, specs, links, carved, solid, endRoom, inp.kind !== 'boss');
    const log = (storyLog.byRule[inp.story.rule] ??= { rooms: 0, retried: 0, failed: 0 });
    let res: StoryResult = { ok: false, reason: 'no try', attempts: 0 };
    let tries = 0;
    for (; tries < STORY_TRIES; tries++) {
      res = placeStory(sr, inp.packs[i]!, inp.story.rule, mulberry32(hashInts(storySeed, i, tries)));
      if (res.ok) break;
    }
    storyLog.rooms++;
    log.rooms++;
    if (tries > 0) log.retried++;
    if (!res.ok) {
      storyLog.failedAttempts++;
      if (storyLog.fails.length < 40) storyLog.fails.push({ sr, counts: inp.packs[i]!, rule: inp.story.rule });
      log.failed++;
      const why = `${inp.story.rule}: ${res.reason.replace(/[0-9]+/g, '#')}`;
      storyLog.reasons[why] = (storyLog.reasons[why] ?? 0) + 1;
      return { bad: `no story for the packs of room ${i} (${inp.story.rule}, ${res.reason})` };
    }
    storyLog.tries[Math.min(tries, 3)]!++;
    spots[i] = res.packs.map((p) => ({ x: p.x, y: p.y }));
    rooms[i]!.spots = spots[i]!;
    rooms[i]!.members = res.packs.map((p) => p.members.map((m) => ({ x: m.x, y: m.y })));
    rooms[i]!.props = res.props.map((p) => ({ kind: storyPropArt(inp.story!.kit, p.kind as StoryPropKind).key, x: p.x, y: p.y, variant: p.variant ?? 0 }));
    told.push({ room: sr, res, i });
  }
  // the survivor: in the first room of packs that has a tile of its own, well away from every pack
  if (inp.survivor && inp.story) {
    const rs = mulberry32(hashInts(storySeed, 0x5a71));
    const found = told.map((t) => ({ t, at: placeSurvivorProp(t.room, t.res, rs) })).find((x) => x.at);
    if (found?.at) rooms[found.t.i]!.survivor = { x: found.at.x, y: found.at.y };
    else storyLog.noSurvivor++;
  }
  if (inp.kind !== 'boss') rooms[endRoom]!.clear = [1, 2, 3].flatMap((k) => runeSlots(rooms[endRoom]!, k));
  // the gate: the corridor tiles that touch the gated room
  const gate: Pt[] = [];
  links.forEach(([, b], li) => {
    if (!rooms[b]!.gated) return;
    for (const k of carved.corridorTiles[li]!) {
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inMap(x + dx!, y + dy!) && carved.roomOf[idx(x + dx!, y + dy!)] === b)) gate.push({ x, y });
    }
  });
  const soft = new Uint8Array(MAP_W * MAP_H);
  const nearCorridor = new Uint8Array(MAP_W * MAP_H);
  const corridorTiles: Pt[] = [];
  for (let k = 0; k < carved.floor.length; k++) if (carved.floor[k] === 2) corridorTiles.push({ x: k % MAP_W, y: Math.floor(k / MAP_W) });
  grow(corridorTiles, 2, nearCorridor);
  for (const r of rooms) for (const e of edgeTiles(r)) if (!nearCorridor[idx(e.x, e.y)]) soft[idx(e.x, e.y)] = 1;
  const bad = checkLayout(inp, specs, placed, carved, solid, soft, spots, endRoom, gate);
  if (bad.length) return { bad: bad[0]! };
  return { geo: { rooms, links, paths, endRoom, gate: inp.kind === 'mini' || (inp.kind === 'boss' && inp.guard) ? 'mini' : 'packs', plan: inp.plan } };
}

/** The reasons attempts failed, for the tests and tuning: the last call's, and how often each kind of reason came up since the start (digits left out). */
export const layoutLog: { last: string[]; reasons: Record<string, number> } = { last: [], reasons: {} };

/** Tests only: seeds whose stops all fail to lay out, to check that a run start survives it. Empty in production. */
export const layoutFaults: { seeds: Set<number> } = { seeds: new Set() };

/** The rooms, links, corridors, landmark and pack spots of one stop, from the first attempt of the layout stream that passes the checks. */
export function layoutStop(inp: LayoutInput): StopGeometry {
  if (layoutFaults.seeds.has(inp.seed)) throw new Error(`no layout for stop ${inp.node} of seed ${inp.seed} (forced by a test)`);
  const specs = roomSpecs(inp.kind, inp.guard);
  const why: string[] = [];
  for (let a = inp.from ?? 0; a < MAX_ATTEMPTS; a++) {
    const rnd = a === 0 && inp.streams ? inp.streams.layout : mulberry32(hashInts(inp.seed, inp.node, LAYOUT_SALT, a));
    const r = attempt(inp, specs, rnd, a);
    if ('geo' in r) {
      layoutLog.last = why;
      return { ...r.geo, attempts: a };
    }
    why.push(r.bad);
    const kind = `${inp.plan}: ${r.bad.replace(/[0-9]+/g, '#')}`;
    layoutLog.reasons[kind] = (layoutLog.reasons[kind] ?? 0) + 1;
  }
  throw new Error(`no layout for stop ${inp.node} of seed ${inp.seed} (${inp.kind}, ${inp.plan}): ${why.slice(-4).join('; ')}`);
}

/** Can the plan hold the stop's rooms at their least sizes on the map? Used to deal plans; cheap (no attempts). */
/**
 * The outlines a room may take. A hall (a mid-boss's or boss's) and every room of a boss's stop are never caves, whose ragged walls
 * make a room grow so much that the bigger plans stop fitting the map; a room of packs is never a gallery, whose pillar rows leave a
 * story too little joined floor to stand its packs on (a kit with nothing else left gives ovals for caves, rectangles for galleries).
 */
function shapesFor(kit: ChapterKit, s: RoomSpec, kind: NodeKind): readonly RoomShape[] {
  const noCave = s.role === 'hall' || kind === 'boss';
  const noGallery = !!s.pack;
  if (!(noCave && kit.shapes.includes('cave')) && !(noGallery && kit.shapes.includes('gallery'))) return kit.shapes;
  const rest = kit.shapes.filter((x) => !(noCave && x === 'cave') && !(noGallery && x === 'gallery'));
  return rest.length ? rest : [kit.shapes.includes('cave') && noCave ? 'oval' : 'rect'];
}

export function planFits(kind: NodeKind, guard: boolean, plan: RoomPlanId, boss: DungeonId, kit: ChapterKit): boolean {
  const specs = roomSpecs(kind, guard);
  // (the biggest the kit's outlines make each room: the shape that needs the most growing)
  const main = mainRoom(specs, specs.map(() => [1]));
  const size = specs.map((s, i) => {
    let best = { w: 0, h: 0 };
    for (const shape of shapesFor(kit, s, kind)) {
      const q = s.role === 'hall' ? hallSize(s.kind === 'boss' ? kit.bossHall : kit.miniHall, shape, boss, s.kind === 'boss' ? 'boss' : 'mini', 0) : roomSize(s.role, shape, 0, i === main ? LANDMARK * LANDMARK + 8 : 0, 1, 1, () => 0);
      if (q.w * q.h > best.w * best.h) best = q;
    }
    return best;
  });
  const steps = recipe(plan, specs.length, () => 0.5);
  const gap = steps.map(() => 3);
  return TURNS.some((t) => {
    const b = bbox(place(steps, size, gap, t), size);
    return b.x1 - b.x0 <= HI - LO && b.y1 - b.y0 <= HI - LO;
  });
}

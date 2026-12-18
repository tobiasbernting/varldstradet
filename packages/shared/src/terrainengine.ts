// The terrain engine (plans/06-dungeon-layouts.md, PR 4): puts a chapter's hazard on a stop whose rooms and corridors are already
// carved. A pure function of (grid, spec, random stream): no world, no objects, no other module. The stop generator (PR 3) calls
// it with the terrain stream (`stopStreams(...).terrain`) after it has carved the rooms and corridors and placed the spawn, the
// runes, the rest stones and the gate, and then writes the result into the map.
//
// What the engine guarantees (6.3):
//  - rule 1: from the spawn, every target, rune, rest stone and gate tile that could be reached before can still be reached;
//  - rule 3: the route stays open on a 3 × 3-eroded mask (three tiles wide everywhere), bridges are at least three wide, and no
//    hazard, pool or blocker stands within two tiles of a corridor mouth, a rune, the spawn, a rest stone, the gate or a
//    protected tile (one tile of a pack spot);
//  - rule 4: a band that crosses a corridor turns the crossing into a bridge, and one that crosses a room gets a bridge in it;
//  - rule 5: a room marked `keepOpen` (a boss or mid-boss hall) is never touched;
//  - blockers never split a room: the walkable tiles of every room stay in as few pieces as they were.
// A feature that breaks a rule is retried with the next draw of the stream and given up (and reported in `failures`) after
// `tries` draws, so the engine never loops. Same grid, spec and stream give the same result.
import { hashInts, mulberry32, randInt } from './rng.ts';
import { WALL_TERRAIN, type Terrain } from './types.ts';

export interface TPoint {
  x: number;
  y: number;
}

/** A room of the carved stop. `mask` (w × h, row by row) is the room's shape when it is not a plain rectangle. */
export interface TerrainRoom {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The room's kind in the generator (`start`, `pack`, `rest`, `mini`, `boss`, ...); a spec may leave some kinds alone. */
  kind?: string;
  mask?: boolean[];
  /** A hall that must stay open floor (rule 5): nothing is put in it, and no band may cross it. */
  keepOpen?: boolean;
}

/** The carved stop, 64 × 64 unless the map says otherwise. */
export interface TerrainGrid {
  w: number;
  h: number;
  /** Walkable carved tiles (rooms and corridors), `y * w + x`. */
  floor: boolean[];
  /** Tiles of corridors. Left out: every floor tile outside a room's shape. */
  corridor?: boolean[];
  rooms: TerrainRoom[];
  /** The first tile of each corridor outside the room it leaves, and the last before the room it enters. */
  mouths: TPoint[];
  spawn: TPoint;
  runes: TPoint[];
  rests: TPoint[];
  /** The gate tile(s). The engine checks the stop with the gate open. */
  gates: TPoint[];
  /** Anything else nothing may be put near (the shop or event spot). */
  protectedTiles?: TPoint[];
  /** Tiles of solid things the generator already put on the floor (a landmark, a rest stone): not walkable, and no hazard or blocker touches them. */
  solidTiles?: TPoint[];
  /** Spots that must stay reachable: the middle of a room, the boss, the shop. One tile around each is kept free. */
  targets?: TPoint[];
  /** The tiles monsters stand on (every member of every pack): reachable, and nothing blocking on them, but no ring round them. */
  members?: TPoint[];
}

/** The looks of a bridge deck (the art has five). */
export type BridgeLook = 'wood' | 'iron' | 'bone' | 'stone' | 'rainbow';
/** What a bridge crosses (the art draws the hazard under the deck and a shore where it lands). */
export type BridgeOver = 'lava' | 'water' | 'chasm';

export interface BridgeSpec {
  look: BridgeLook;
  /** Tiles across the deck (its width); at least 3 (rule 3). */
  width?: number;
}

/** A river or channel. `kind` must be blocking ground (`lava`, `water`, `chasm`, `bog`, `space`, ...). */
export interface BandSpec {
  kind: Terrain;
  /** `map`: across the whole stop, crossing corridors and rooms; `room`: edge to edge across one room. */
  scope: 'map' | 'room';
  /** How many bands, and how many tiles wide each is. */
  count: [number, number];
  width: [number, number];
  /** The direction the band runs. `any`: drawn per band. */
  axis?: 'h' | 'v' | 'any';
  /** How far the band may wander from its first line, in tiles. */
  wobble?: number;
  bridge: BridgeSpec;
  /** Bridges in each room the band crosses (a second one only fits a long crossing). */
  crossings?: [number, number];
  /** A `room` band only goes in a room at least this wide and this high (default 9). */
  minRoom?: number;
  /** Room kinds a `room` band stays out of. */
  skipKinds?: string[];
}

/** Blobs of blocking ground inside rooms. */
export interface PoolSpec {
  kind: Terrain;
  /** Pools per stop and the radius of each. */
  count: [number, number];
  radius: [number, number];
  minRoom?: number;
  skipKinds?: string[];
}

/** Objects that block movement (pillars, vents, rockfalls, crystals). */
export interface BlockerSpec {
  /** The object kind (one is drawn per blocker when several are given). */
  object: string | string[];
  size: 1 | 2;
  /** Blockers per eligible room. */
  perRoom: [number, number];
  /** Empty tiles between two blockers (default 2). */
  spacing?: number;
  /** A room needs at least this many tiles (default 36). */
  minRoomArea?: number;
  skipKinds?: string[];
}

/** Walkable ground in patches on the floor of rooms (ice, crust, snow, sand). */
export interface PatchSpec {
  terrain: Terrain;
  /** Share of each eligible room's floor the patches cover. */
  coverage: [number, number];
  blobs?: [number, number];
  minRoomArea?: number;
  skipKinds?: string[];
}

/** One option of a chapter's terrain roll, as data. */
export interface TerrainSpec {
  id: string;
  /** Swedish name, for the options list in 6.5. */
  name?: string;
  bands?: BandSpec[];
  pools?: PoolSpec[];
  blockers?: BlockerSpec[];
  patches?: PatchSpec[];
  /** Draws per feature before it is given up (default 24). */
  tries?: number;
}

/** The base kits' option: changes nothing. */
export const PLAIN_TERRAIN: TerrainSpec = { id: 'plain', name: 'Slät' };

export interface TerrainTile {
  x: number;
  y: number;
  terrain: Terrain;
}
/** One tile of a bridge deck, with everything the client needs to draw it (`TerrainBridge` is the engine's own record of a tile). */
export interface BridgeTile {
  x: number;
  y: number;
  /** `h`: the way over it runs along x; `v`: along y. */
  axis: 'h' | 'v';
  look: BridgeLook;
  over: BridgeOver;
  /** The tile's place across the deck: `left` is the top row (axis `h`) or the left column (`v`), `right` the other edge, `mid` between, `single` a one-wide deck. */
  side: 'single' | 'left' | 'mid' | 'right';
  /** `start` and `end` are the tiles at the low and high end of the deck, where it meets the floor; `none` in the middle. */
  end: 'none' | 'start' | 'end';
}
interface TerrainBridge {
  x: number;
  y: number;
  orient: 'h' | 'v';
  look: BridgeLook;
  over: BridgeOver;
}
export interface TerrainBlocker {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface TerrainFailure {
  feature: string;
  reason: string;
  tries: number;
}

/** What a stop keeps of a result: the ground to write, the bridge decks and the blockers (objects). */
export type StopTerrain = Pick<TerrainResult, 'tiles' | 'bridges' | 'blockers'>;

export interface TerrainResult {
  /** Tiles whose terrain changes (hazards, patches, and `bridge` for the deck of every bridge), sorted by y then x. */
  tiles: TerrainTile[];
  /** The deck of every bridge, tile by tile, sorted by y then x. */
  bridges: BridgeTile[];
  blockers: TerrainBlocker[];
  /** Features that could not be placed within the draws (the stop is still valid, only without that feature). */
  failures: TerrainFailure[];
  /** Draws used: all of them, and the most one feature needed. */
  attempts: { total: number; max: number; features: number };
}

/** Floor a band leaves between itself and a room's wall. */
const BAND_MARGIN = 2;

const EMPTY: TerrainResult = { tiles: [], bridges: [], blockers: [], failures: [], attempts: { total: 0, max: 0, features: 0 } };

interface State {
  /** Overridden terrain, or undefined. */
  terr: (Terrain | undefined)[];
  /** Blocking ground. */
  haz: boolean[];
  bridge: (TerrainBridge | undefined)[];
  /** Blocker footprints (index of the blocker + 1, or 0). */
  occ: number[];
  blockers: TerrainBlocker[];
}

const cloneState = (s: State): State => ({ terr: s.terr.slice(), haz: s.haz.slice(), bridge: s.bridge.slice(), occ: s.occ.slice(), blockers: s.blockers.slice() });

interface Ctx {
  g: TerrainGrid;
  W: number;
  H: number;
  roomAt: number[];
  isCorr: boolean[];
  /** Tiles nothing blocking may be put on (rule 3). */
  keep: boolean[];
  /** Everything that must stay reachable, with the spawn first. */
  musts: TPoint[];
  /** Per must: true where the tile itself must stand on the 3-wide path (a room's middle, as the validator checks it), not just a tile beside it. */
  exact: boolean[];
  baseEroded: boolean[];
  basePlain: boolean[];
  baseComps: number[];
  /** Floor tiles a map band may start over: all but the halls. */
  bandFloor: number[];
  /** Cached `bandLines`. */
  lines: Map<string, number[]>;
  /** Cached costs of `bandPath`'s cells, by axis and width (they draw nothing, so caching keeps every seed's draws). */
  cellCosts: Map<string, Float64Array>;
  /** Cached `canHost`. */
  hostable: Map<string, number[]>;
}

const NEIGH4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

function buildCtx(grid: TerrainGrid): Ctx {
  const { w: W, h: H } = grid;
  // a landmark or a rest stone is no floor to walk on, and nothing blocking touches it
  const g: TerrainGrid = grid.solidTiles?.length ? { ...grid, floor: grid.floor.map((f, i) => f && !grid.solidTiles!.some((t) => t.y * W + t.x === i)) } : grid;
  const roomAt = new Array<number>(W * H).fill(-1);
  g.rooms.forEach((r, ri) => {
    for (let y = 0; y < r.h; y++)
      for (let x = 0; x < r.w; x++) {
        if (r.mask && !r.mask[y * r.w + x]) continue;
        const tx = r.x + x;
        const ty = r.y + y;
        if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        if (g.floor[ty * W + tx]) roomAt[ty * W + tx] = ri;
      }
  });
  const isCorr = g.floor.map((f, i) => f && (g.corridor ? g.corridor[i]! && roomAt[i]! < 0 : roomAt[i]! < 0));
  const keep = new Array<boolean>(W * H).fill(false);
  const mark = (p: TPoint, r: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = p.x + dx;
        const y = p.y + dy;
        if (x >= 0 && y >= 0 && x < W && y < H) keep[y * W + x] = true;
      }
  };
  for (const p of [...g.mouths, g.spawn, ...g.runes, ...g.rests, ...g.gates, ...(g.protectedTiles ?? [])]) mark(p, 2);
  for (const p of g.targets ?? []) mark(p, 1);
  for (const p of g.members ?? []) mark(p, 0);
  for (const p of g.solidTiles ?? []) mark(p, 1);
  const musts = [g.spawn, ...g.runes, ...g.rests, ...g.gates, ...(g.targets ?? []), ...(g.members ?? [])];
  const exact = musts.map((_, k) => k >= musts.length - (g.members?.length ?? 0) - (g.targets?.length ?? 0) && k < musts.length - (g.members?.length ?? 0));
  const ctx: Ctx = { g, W, H, roomAt, isCorr, keep, musts, exact, baseEroded: [], basePlain: [], baseComps: [], bandFloor: [], lines: new Map(), cellCosts: new Map(), hostable: new Map() };
  for (let i = 0; i < g.floor.length; i++) if (g.floor[i] && !(roomAt[i]! >= 0 && g.rooms[roomAt[i]!]!.keepOpen)) ctx.bandFloor.push(i);
  const st = emptyState(W * H);
  const m = measure(ctx, st);
  ctx.baseEroded = m.eroded;
  ctx.basePlain = m.plain;
  ctx.baseComps = m.comps;
  return ctx;
}

const emptyState = (n: number): State => ({ terr: new Array<Terrain | undefined>(n).fill(undefined), haz: new Array<boolean>(n).fill(false), bridge: new Array<TerrainBridge | undefined>(n).fill(undefined), occ: new Array<number>(n).fill(0), blockers: [] });

/** Walkable ground: carved floor that is neither blocking ground nor under a blocker. A bridge is floor. */
const walkOf = (ctx: Ctx, st: State): boolean[] => ctx.g.floor.map((f, i) => f && !st.haz[i] && st.occ[i] === 0);

/** Reach of each must-point on plain walking and on the 3 × 3-eroded mask, and the number of walkable pieces in each room. */
function measure(ctx: Ctx, st: State): { plain: boolean[]; eroded: boolean[]; comps: number[] } {
  const { W, H, g } = ctx;
  const walk = walkOf(ctx, st);
  const er = walk.map((ok, i) => {
    if (!ok) return false;
    const x = i % W;
    const y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || !walk[ny * W + nx]) return false;
      }
    return true;
  });
  const flood = (mask: boolean[], seeds: number[]): boolean[] => {
    const seen = new Array<boolean>(W * H).fill(false);
    const q: number[] = [];
    for (const s of seeds) if (mask[s] && !seen[s]) (seen[s] = true), q.push(s);
    for (let h = 0; h < q.length; h++) {
      const i = q[h]!;
      const x = i % W;
      const y = (i / W) | 0;
      for (const [dx, dy] of NEIGH4) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (mask[ni] && !seen[ni]) (seen[ni] = true), q.push(ni);
      }
    }
    return seen;
  };
  const at = (p: TPoint) => p.y * W + p.x;
  const near = (p: TPoint, r: number): number[] => {
    const out: number[] = [];
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = p.x + dx;
        const y = p.y + dy;
        if (x >= 0 && y >= 0 && x < W && y < H) out.push(y * W + x);
      }
    return out;
  };
  const plainSeen = flood(walk, [at(g.spawn)]);
  // (from the spawn tile itself, as the validator walks: a 3-wide tile beside the spawn that the spawn cannot reach on a 3-wide path is no way out)
  const erSeen = flood(er, [at(g.spawn)]);
  const plain = ctx.musts.map((p) => plainSeen[at(p)]!);
  const eroded = ctx.musts.map((p, k) => (ctx.exact[k] ? erSeen[at(p)]! : near(p, 1).some((i) => erSeen[i])));
  const comps = g.rooms.map((_, ri) => {
    const mask = walk.map((ok, i) => ok && ctx.roomAt[i] === ri);
    const seen = new Array<boolean>(W * H).fill(false);
    let n = 0;
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i] || seen[i]) continue;
      n++;
      const f = flood(mask, [i]);
      for (let j = 0; j < f.length; j++) if (f[j]) seen[j] = true;
    }
    return n;
  });
  return { plain, eroded, comps };
}

/** Why a state breaks the rules, or null. */
function broken(ctx: Ctx, st: State): string | null {
  const m = measure(ctx, st);
  for (let i = 0; i < ctx.musts.length; i++) {
    if (ctx.basePlain[i] && !m.plain[i]) return 'cut off';
    if (ctx.baseEroded[i] && !m.eroded[i]) return 'too narrow';
  }
  for (let r = 0; r < m.comps.length; r++) if (m.comps[r]! > ctx.baseComps[r]!) return 'splits a room';
  // a pool or blocker may not squeeze a bridge made earlier
  const walk = walkOf(ctx, st);
  for (const b of st.bridge) if (b && runAcross(ctx.W, ctx.H, walk, b.x, b.y, b.orient) < 3) return 'narrows a bridge';
  if (!decksLand(ctx, st, walk)) return 'blocks a bridge';
  return null;
}

/** Every plank of every deck ends on walkable ground at both ends (the tile past the deck along the way over it). */
function decksLand(ctx: Ctx, st: State, walk: boolean[]): boolean {
  const { W, H } = ctx;
  for (const b of st.bridge) {
    if (!b) continue;
    const [ax, ay] = b.orient === 'h' ? [1, 0] : [0, 1];
    for (const sgn of [1, -1]) {
      const nx = b.x + ax * sgn;
      const ny = b.y + ay * sgn;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
      const o = st.bridge[ny * W + nx];
      if (o && o.orient === b.orient) continue; // the deck goes on
      if (!walk[ny * W + nx] || o) return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------

class Tally {
  total = 0;
  max = 0;
  features = 0;
  failures: TerrainFailure[] = [];
  lastReason = '';
  /** Runs `attempt` with fresh draws until it returns true or the draws are used up. */
  run(feature: string, tries: number, attempt: (n: number) => string | null, quiet = false): boolean {
    this.features++;
    let reason = '';
    for (let n = 1; n <= tries; n++) {
      this.total++;
      const r = attempt(n);
      if (r === null) {
        if (n > this.max) this.max = n;
        return true;
      }
      reason = r;
      // nothing a new draw could change
      if (r === 'no spot' || r === 'no room' || r === 'no floor') {
        this.max = Math.max(this.max, n);
        if (!quiet) this.failures.push({ feature, reason, tries: n });
        else this.lastReason = reason;
        return false;
      }
    }
    this.max = Math.max(this.max, tries);
    if (!quiet) this.failures.push({ feature, reason, tries });
    else this.lastReason = reason;
    return false;
  }
}

const eligibleRooms = (ctx: Ctx, skip: string[] | undefined, minW: number, minH: number): number[] =>
  ctx.g.rooms.map((r, i) => i).filter((i) => {
    const r = ctx.g.rooms[i]!;
    return !r.keepOpen && !(r.kind && skip?.includes(r.kind)) && r.w >= minW && r.h >= minH;
  });

const roomTiles = (ctx: Ctx, ri: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < ctx.roomAt.length; i++) if (ctx.roomAt[i] === ri) out.push(i);
  return out;
};

/** Tiles of walkable ground across a bridge tile (perpendicular to the way over it), the tile included. */
function runAcross(W: number, H: number, walk: boolean[], x: number, y: number, orient: 'h' | 'v'): number {
  const [dx, dy] = orient === 'h' ? [0, 1] : [1, 0];
  let run = 1;
  for (const sgn of [1, -1])
    for (let k = 1; ; k++) {
      const nx = x + dx * k * sgn;
      const ny = y + dy * k * sgn;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !walk[ny * W + nx]) break;
      run++;
    }
  return run;
}

/** What a deck over this kind of hazard is drawn over. */
const overOf = (kind: Terrain): BridgeOver => (kind === 'lava' ? 'lava' : kind === 'water' || kind === 'bog' ? 'water' : 'chasm');

const pick = <T>(rnd: () => number, a: readonly T[]): T => a[Math.floor(rnd() * a.length)]!;

/**
 * One band of hazard with its bridges, or the reason it did not fit. The geometric rules (halls, margins, corridor crossings) are
 * cheap, so up to GEOMETRY_DRAWS lines are drawn for one attempt; only a line that passes them is checked against the whole stop.
 */
const GEOMETRY_DRAWS = 160;
function tryBand(ctx: Ctx, st: State, spec: BandSpec, rnd: () => number): string | null {
  let why = 'no line';
  let hosted = false;
  const missed = new Set<string>();
  for (let k = 0; k < GEOMETRY_DRAWS; k++) {
    const s = buildBand(ctx, st, spec, rnd, missed);
    if (typeof s === 'string') {
      why = s;
      if (s === 'no room' || s === 'no floor') return s;
      if (s !== 'no room hosts it') hosted = true;
      continue;
    }
    const w = broken(ctx, s);
    if (w) return w;
    Object.assign(st, s);
    return null;
  }
  // not one of the drawn lines found a room to run through: the rooms are too small for this band, and more draws will not change that
  return hosted ? why : 'no room';
}

/** How far a band shows in the rock beside a corridor it crosses. */
const RIVER_IN_ROCK = 3;

/** The shortest run of hazard along its flow a room gets: shorter is a stub, not a channel (the room is left alone). */
const MIN_RUN = 7;

/**
 * Where a band could stand in the rooms it crosses. A room is hosted when the whole strip of floor in it keeps the rules: no hall, no
 * kept tile (a mouth, the spawn, a rune...), BAND_MARGIN tiles of floor to either side of it against the walls, and a run along the
 * flow of at least MIN_RUN. A room the strip crosses that fails is left alone (no stub, no hugging a wall): the band is a river that
 * runs through the rooms it fits and is a bridge where it crosses a corridor.
 */
function hostRooms(ctx: Ctx, axis: 'h' | 'v', strip: number[], flowOf: (i: number) => number, crossOf: (i: number) => number, only?: number): Map<number, number[]> {
  const { g } = ctx;
  const by = new Map<number, number[]>();
  for (const i of strip) {
    if (!g.floor[i]) continue;
    const ri = ctx.roomAt[i]!;
    if (ri < 0 || (only !== undefined && ri !== only)) continue;
    (by.get(ri) ?? by.set(ri, []).get(ri)!).push(i);
  }
  for (const [ri, tiles] of by) {
    const r = g.rooms[ri]!;
    let ok = !r.keepOpen && !tiles.some((i) => ctx.keep[i]);
    if (ok) {
      let cLo = Infinity;
      let cHi = -Infinity;
      let fLo = Infinity;
      let fHi = -Infinity;
      for (const i of tiles) (cLo = Math.min(cLo, crossOf(i))), (cHi = Math.max(cHi, crossOf(i))), (fLo = Math.min(fLo, flowOf(i))), (fHi = Math.max(fHi, flowOf(i)));
      const [r0, r1] = axis === 'v' ? [r.x, r.x + r.w - 1] : [r.y, r.y + r.h - 1];
      ok = cLo - r0 >= BAND_MARGIN && r1 - cHi >= BAND_MARGIN && fHi - fLo + 1 >= MIN_RUN;
    }
    if (!ok) by.delete(ri);
  }
  return by;
}

/**
 * The line of a band across the whole stop: one position across the flow for every step along it, drawn by dynamic programming so it
 * threads between the things it must keep clear of (the kept tiles, the halls, the floor against a room's walls) wherever there is a way,
 * and goes straight where there is none (the rooms it then fails in are left alone, see `hostRooms`). A line moves at most one tile
 * across per step, prefers to stay straight, and is drawn towards a random line across the map (`aim`); `noise` makes two lines of the same
 * aim differ.
 */
/** What a step of a band's line through a room that can host it is worth (against 0 for rock and 1.2 for a step across). */
const ROOM_PULL = 4;
/** What standing a band's strip at each place costs (see `bandPath`), cached per axis and width; the cells draw nothing. */
function cellCosts(ctx: Ctx, axis: 'h' | 'v', width: number): Float64Array {
  const key = `${axis}${width}`;
  const hit = ctx.cellCosts.get(key);
  if (hit) return hit;
  const { W, H, g } = ctx;
  const flowLen = axis === 'v' ? H : W;
  const crossLen = axis === 'v' ? W : H;
  const at = (c: number, f: number) => (axis === 'v' ? f * W + c : c * W + f);
  // standing the strip's left edge at c on step f: a hall or a kept tile 1000, floor against a wall 1000, a room that can host it -ROOM_PULL
  const cell = (c: number, f: number): number => {
    let cost = 0;
    let room = false;
    for (let k = 0; k < width; k++) {
      const i = at(c + k, f);
      if (!g.floor[i]) continue;
      const ri = ctx.roomAt[i]!;
      if (ri < 0) continue;
      room = true;
      if (g.rooms[ri]!.keepOpen || ctx.keep[i]) cost += 1000;
    }
    if (room) {
      // BAND_MARGIN tiles of the same room's floor to either side
      for (let m = 1; m <= BAND_MARGIN; m++) {
        const l = at(c - m, f);
        const r = at(c + width - 1 + m, f);
        const ri = ctx.roomAt[at(c, f)]! >= 0 ? ctx.roomAt[at(c, f)]! : ctx.roomAt[at(c + width - 1, f)]!;
        if (ri >= 0 && (ctx.roomAt[l] !== ri || ctx.roomAt[r] !== ri)) cost += 1000;
      }
      // a step through a room that can host the band pulls the line in: a river runs through the rooms, not round them in the rock
      if (cost === 0) cost = -ROOM_PULL;
    }
    return cost;
  };
  const costs = new Float64Array(flowLen * crossLen);
  for (let f = 0; f < flowLen; f++) for (let c = 3; c < crossLen - 3 - width; c++) costs[f * crossLen + c] = cell(c, f);
  ctx.cellCosts.set(key, costs);
  return costs;
}

/**
 * Whether a band of this axis and width can be hosted anywhere: some place across the flow where MIN_RUN steps in a row could stand in
 * a room. A cheap test before the line is drawn; the line itself is still checked by `hostRooms` and the stop by `broken`.
 */
function canHost(ctx: Ctx, axis: 'h' | 'v', width: number): boolean {
  return hostLines(ctx, axis, width).length > 0;
}

/** The places across the flow where a band of this axis and width has MIN_RUN steps in a row in a room that can host it (cached). */
function hostLines(ctx: Ctx, axis: 'h' | 'v', width: number): number[] {
  const key = `${axis}${width}`;
  const known = ctx.hostable.get(key);
  if (known !== undefined) return known;
  const costs = cellCosts(ctx, axis, width);
  const flowLen = axis === 'v' ? ctx.H : ctx.W;
  const crossLen = axis === 'v' ? ctx.W : ctx.H;
  const out: number[] = [];
  for (let c = 0; c < crossLen; c++) {
    let run = 0;
    for (let f = 0; f < flowLen; f++) {
      run = costs[f * crossLen + c]! < 0 ? run + 1 : 0;
      if (run >= MIN_RUN) {
        out.push(c);
        break;
      }
    }
  }
  ctx.hostable.set(key, out);
  return out;
}

/** How many lines (of different noise) may be drawn towards one aim. */
const LINE_LOOKS = 8;
function bandPath(ctx: Ctx, axis: 'h' | 'v', width: number, lo: number, hi: number, aim: number, look: number): number[] {
  const key = `${axis}${width}:${lo}:${hi}:${aim}:${look}`;
  const known = ctx.lines.get(key);
  if (known) return known;
  // (the noise comes from the line's own key, so the same aim gives the same line and is drawn once per stop)
  const rnd = mulberry32(hashInts(aim, look, width, lo, hi, axis === 'v' ? 1 : 0));
  const { W, H } = ctx;
  const flowLen = axis === 'v' ? H : W;
  const n = hi - lo;
  const crossLen = axis === 'v' ? W : H;
  const costs = cellCosts(ctx, axis, width);
  const best = new Float64Array(flowLen * n);
  const from = new Int8Array(flowLen * n);
  for (let f = 0; f < flowLen; f++) {
    const row = f * n;
    const prev = row - n;
    const crow = f * crossLen + lo;
    for (let j = 0; j < n; j++) {
      const here = costs[crow + j]! + rnd() * 0.6 + Math.abs(lo + j - aim) * 0.04;
      if (f === 0) {
        best[j] = here;
        continue;
      }
      // the same order of comparison as before (-1, 0, +1; strictly less wins), so a tie picks the same step
      let v = Infinity;
      let d = 0;
      if (j > 0) (v = best[prev + j - 1]! + here + 1.2), (d = -1);
      const v0 = best[prev + j]! + here;
      if (v0 < v) (v = v0), (d = 0);
      if (j + 1 < n) {
        const v1 = best[prev + j + 1]! + here + 1.2;
        if (v1 < v) (v = v1), (d = 1);
      }
      best[row + j] = v;
      from[row + j] = d;
    }
  }
  let j = 0;
  for (let k = 1; k < n; k++) if (best[(flowLen - 1) * n + k]! < best[(flowLen - 1) * n + j]!) j = k;
  const line = new Array<number>(flowLen);
  for (let f = flowLen - 1; f >= 0; f--) {
    line[f] = lo + j;
    j -= from[f * n + j]!;
  }
  ctx.lines.set(key, line);
  return line;
}

function buildBand(ctx: Ctx, st: State, spec: BandSpec, rnd: () => number, missed: Set<string> = new Set()): State | string {
  const { W, H, g } = ctx;
  const axis = spec.axis === 'any' || !spec.axis ? (rnd() < 0.5 ? 'v' : 'h') : spec.axis;
  const width = randInt(rnd, spec.width[0], spec.width[1]);
  const bw = Math.max(3, spec.bridge.width ?? 3);
  const wobble = spec.wobble ?? 0;
  let room = -1;
  let lo: number; // the band's line may start anywhere in [lo, hi) across the flow
  let hi: number;
  if (spec.scope === 'room') {
    const cand = eligibleRooms(ctx, spec.skipKinds, spec.minRoom ?? 9, spec.minRoom ?? 9);
    if (!cand.length) return 'no room';
    room = pick(rnd, cand);
    const r = g.rooms[room]!;
    lo = (axis === 'v' ? r.x : r.y) + BAND_MARGIN + wobble;
    hi = (axis === 'v' ? r.x + r.w : r.y + r.h) - BAND_MARGIN - width - wobble;
    if (hi <= lo) return 'room too small';
  } else {
    lo = 3;
    hi = (axis === 'v' ? W : H) - 3 - width;
  }
  // the band's line along the flow: a river threading round what it keeps clear of (map), or a straight line that may wander (one room)
  const flowLen = axis === 'v' ? H : W;
  let line: number[];
  let aimAt = -1;
  if (spec.scope === 'map') {
    // the line is aimed at a place where some room can host it (one of them at random); a line that hosted nothing is not drawn again
    const aims = hostLines(ctx, axis, width).filter((c) => c >= lo && c < hi);
    if (!aims.length) return 'no room hosts it';
    const aim = aims[Math.floor(rnd() * aims.length)]!;
    const look = Math.floor(rnd() * LINE_LOOKS);
    aimAt = aim * LINE_LOOKS + look;
    if (missed.has(`${axis}${width}:${aimAt}`)) return 'no room hosts it';
    line = bandPath(ctx, axis, width, lo, hi, aim, look);
  }
  else {
    const c0 = randInt(rnd, lo, hi - 1);
    line = [];
    let c = c0;
    for (let f = 0; f < flowLen; f++) {
      if (wobble > 0 && rnd() < 0.3) c = Math.max(c0 - wobble, Math.min(c0 + wobble, c + (rnd() < 0.5 ? -1 : 1)));
      line.push(c);
    }
  }
  const sIdx = (cross: number, flow: number) => (axis === 'v' ? flow * W + cross : cross * W + flow);
  const strip: number[] = [];
  for (let f = 0; f < flowLen; f++) for (let k = 0; k < width; k++) strip.push(sIdx(line[f]! + k, f));
  const flowOf = (i: number) => (axis === 'v' ? (i / W) | 0 : i % W);
  const crossOf = (i: number) => (axis === 'v' ? i % W : (i / W) | 0);
  const orient: 'h' | 'v' = axis === 'v' ? 'h' : 'v';
  // the rooms that host the drawn line (a room it fails in is left alone); most drawn lines fail here, so this comes before the copy
  const roomsHit = new Map<number, number[]>();
  for (const [ri, tiles] of hostRooms(ctx, axis, strip, flowOf, crossOf, spec.scope === 'room' ? room : undefined)) {
    const live = tiles.filter((i) => !st.bridge[i] && !st.haz[i] && !st.occ[i]);
    if (live.length) roomsHit.set(ri, live);
  }
  if (!roomsHit.size) {
    if (spec.scope === 'map') missed.add(`${axis}${width}:${aimAt}`);
    return spec.scope === 'room' ? 'misses the room' : 'no room hosts it';
  }
  const s = cloneState(st);
  const inStrip = new Set(strip);
  for (const tiles of roomsHit.values())
    for (const i of tiles) {
      s.haz[i] = true;
      s.terr[i] = spec.kind;
    }
  const corr: number[] = [];
  const corrSet = new Set<number>();
  if (spec.scope === 'map')
    for (const i of strip) if (g.floor[i] && ctx.isCorr[i] && !s.bridge[i]) (corr.push(i), corrSet.add(i));
  const setBridge = (i: number, way: 'h' | 'v' = orient) => {
    s.haz[i] = false;
    s.terr[i] = 'bridge';
    s.bridge[i] = { x: i % W, y: (i / W) | 0, orient: way, look: spec.bridge.look, over: overOf(spec.kind) };
  };
  // corridors: group the crossing tiles into crossings and bridge the whole corridor stretch inside each box
  const seen = new Set<number>();
  for (const start of corr) {
    if (seen.has(start)) continue;
    const comp = [start];
    seen.add(start);
    for (let h = 0; h < comp.length; h++) {
      const i = comp[h]!;
      const x = i % W;
      const y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const ni = ny * W + nx;
          if (!seen.has(ni) && inStrip.has(ni) && ctx.isCorr[ni] && !s.bridge[ni] && corrSet.has(ni)) (seen.add(ni), comp.push(ni));
        }
    }
    let f0 = Infinity;
    let f1 = -Infinity;
    let c1 = -Infinity;
    let c2 = Infinity;
    for (const i of comp) {
      f0 = Math.min(f0, flowOf(i));
      f1 = Math.max(f1, flowOf(i));
      c2 = Math.min(c2, crossOf(i));
      c1 = Math.max(c1, crossOf(i));
    }
    const span = f1 - f0 + 1;
    if (span < 3) return 'clips a corridor';
    if (span > 7) return 'runs along a corridor';
    // the deck runs the way the corridor does: along x when the corridor goes on past both sides of the box along x
    const xs = comp.map((i) => i % W);
    const ys = comp.map((i) => (i / W) | 0);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const ym = (y0 + y1) >> 1;
    const xm = (x0 + x1) >> 1;
    const alongX = x0 > 0 && x1 < W - 1 && g.floor[ym * W + x0 - 1] && g.floor[ym * W + x1 + 1];
    const alongY = y0 > 0 && y1 < H - 1 && g.floor[(y0 - 1) * W + xm] && g.floor[(y1 + 1) * W + xm];
    // a crossing at a bend has no straight way over it: a deck there would end on a wall
    if (alongX === alongY) return 'crosses a bend';
    const way: 'h' | 'v' = alongX ? 'h' : 'v';
    for (let f = f0; f <= f1; f++)
      for (let k = c2; k <= c1; k++) {
        const i = sIdx(k, f);
        if (g.floor[i] && ctx.isCorr[i] && !s.bridge[i]) setBridge(i, way);
      }
    // the river runs on through the rock on both sides of the corridor, so the bridge is seen to cross it (no one walks on rock, so the
    // ways do not change; the dungeon builder puts no wall where the river runs)
    const [a0, a1] = way === 'h' ? [x0, x1] : [y0, y1];
    for (let a = a0; a <= a1; a++)
      for (const [edge, sgn] of [[way === 'h' ? y0 : x0, -1], [way === 'h' ? y1 : x1, 1]] as const)
        for (let d = 1; d <= RIVER_IN_ROCK; d++) {
          const x = way === 'h' ? a : edge + sgn * d;
          const y = way === 'h' ? edge + sgn * d : a;
          if (x < 0 || y < 0 || x >= W || y >= H || g.floor[y * W + x]) break;
          s.terr[y * W + x] = spec.kind;
        }
  }
  // rooms: bridge slices across the band
  const [cMin, cMax] = spec.crossings ?? [1, 1];
  for (const [ri, tiles] of roomsHit) {
    let fMin = Infinity;
    let fMax = -Infinity;
    for (const i of tiles) {
      fMin = Math.min(fMin, flowOf(i));
      fMax = Math.max(fMax, flowOf(i));
    }
    const len = fMax - fMin + 1;
    if (len < bw) {
      // the band only clips the room's edge: leave that floor alone
      for (const i of tiles) (s.haz[i] = false), (s.terr[i] = st.terr[i]);
      continue;
    }
    const n = len >= bw * 2 + 6 ? randInt(rnd, cMin, cMax) : 1;
    const starts: number[] = [];
    for (let k = 0; k < Math.max(1, n); k++) {
      for (let tries = 0; tries < 6; tries++) {
        const t = fMin + (len > bw ? Math.floor(rnd() * (len - bw + 1)) : 0);
        // a deck stands where the band runs straight, so every plank lands on the floor beside it
        let straight = true;
        for (let f = t + 1; f < t + bw && f < line.length; f++) if (line[f] !== line[t]) straight = false;
        if (straight && starts.every((o) => Math.abs(o - t) >= bw + 2)) {
          starts.push(t);
          break;
        }
      }
    }
    void ri;
    for (const t of starts) for (const i of tiles) if (flowOf(i) >= t && flowOf(i) < t + bw && s.haz[i]) setBridge(i);
  }
  if (!s.haz.some((h, i) => h && !st.haz[i])) return 'nothing left';
  const walk = walkOf(ctx, s);
  if (!decksLand(ctx, s, walk)) return 'bridge lands on the hazard';
  for (let i = 0; i < s.bridge.length; i++) {
    const b = s.bridge[i];
    if (b && !st.bridge[i] && runAcross(W, H, walk, b.x, b.y, b.orient) < 3) return 'narrow bridge';
  }
  return s;
}

function tryPool(ctx: Ctx, st: State, spec: PoolSpec, rnd: () => number): string | null {
  const cand = eligibleRooms(ctx, spec.skipKinds, spec.minRoom ?? 8, spec.minRoom ?? 8);
  if (!cand.length) return 'no room';
  const ri = pick(rnd, cand);
  const r = ctx.g.rooms[ri]!;
  const rad = randInt(rnd, spec.radius[0], spec.radius[1]);
  const m = rad + 2;
  if (r.w <= 2 * m || r.h <= 2 * m) return 'room too small';
  const cx = r.x + m + Math.floor(rnd() * (r.w - 2 * m));
  const cy = r.y + m + Math.floor(rnd() * (r.h - 2 * m));
  const s = cloneState(st);
  let n = 0;
  for (let dy = -rad; dy <= rad; dy++)
    for (let dx = -rad; dx <= rad; dx++) {
      const wob = 0.85 + rnd() * 0.3;
      if (Math.hypot(dx, dy) > rad * wob + 0.2) continue;
      const i = (cy + dy) * ctx.W + cx + dx;
      if (ctx.roomAt[i] !== ri || ctx.keep[i] || s.haz[i] || s.occ[i] || s.bridge[i]) continue;
      s.haz[i] = true;
      s.terr[i] = spec.kind;
      n++;
    }
  if (!n) return 'empty';
  const why = broken(ctx, s);
  if (why) return why;
  Object.assign(st, s);
  return null;
}

/** Every spot in the room a blocker could stand: its footprint and a ring of one tile round it are plain room floor. */
function blockerSpots(ctx: Ctx, st: State, spec: BlockerSpec, ri: number): number[] {
  const r = ctx.g.rooms[ri]!;
  const sz = spec.size;
  const gap = spec.spacing ?? 2;
  const out: number[] = [];
  for (let y = r.y; y <= r.y + r.h - sz; y++)
    for (let x = r.x; x <= r.x + r.w - sz; x++) {
      let ok = true;
      for (let dy = -1; dy <= sz && ok; dy++)
        for (let dx = -1; dx <= sz && ok; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          const i = ty * ctx.W + tx;
          if (tx < 0 || ty < 0 || tx >= ctx.W || ty >= ctx.H || ctx.roomAt[i] !== ri || st.haz[i] || st.occ[i]) ok = false;
          else if (dx >= 0 && dx < sz && dy >= 0 && dy < sz && (ctx.keep[i] || st.bridge[i])) ok = false;
        }
      if (!ok) continue;
      for (const b of st.blockers) {
        const sepX = Math.max(b.x - (x + sz), x - (b.x + b.w));
        const sepY = Math.max(b.y - (y + sz), y - (b.y + b.h));
        if (Math.max(sepX, sepY) < gap) ok = false;
      }
      if (ok) out.push(y * ctx.W + x);
    }
  return out;
}

/** One blocker: draws from the spots until one keeps every rule (rule 1, 3, no split room). */
function tryBlocker(ctx: Ctx, st: State, spec: BlockerSpec, ri: number, rnd: () => number): string | null {
  const spots = blockerSpots(ctx, st, spec, ri);
  if (!spots.length) return 'no spot';
  const sz = spec.size;
  const at = spots[Math.floor(rnd() * spots.length)]!;
  const x = at % ctx.W;
  const y = (at / ctx.W) | 0;
  const kind = Array.isArray(spec.object) ? pick(rnd, spec.object) : spec.object;
  const s = cloneState(st);
  s.blockers.push({ kind, x, y, w: sz, h: sz });
  for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) s.occ[(y + dy) * ctx.W + x + dx] = s.blockers.length;
  const why = broken(ctx, s);
  if (why) return why;
  Object.assign(st, s);
  return null;
}

function applyPatch(ctx: Ctx, st: State, spec: PatchSpec, rnd: () => number): void {
  if (WALL_TERRAIN.has(spec.terrain)) return;
  const minArea = spec.minRoomArea ?? 36;
  for (let ri = 0; ri < ctx.g.rooms.length; ri++) {
    const r = ctx.g.rooms[ri]!;
    if (r.keepOpen || (r.kind && spec.skipKinds?.includes(r.kind))) continue;
    const tiles = roomTiles(ctx, ri);
    if (tiles.length < minArea) continue;
    const share = spec.coverage[0] + rnd() * (spec.coverage[1] - spec.coverage[0]);
    const blobs = randInt(rnd, spec.blobs?.[0] ?? 1, spec.blobs?.[1] ?? 3);
    const rad = Math.max(1.5, Math.sqrt((tiles.length * share) / blobs / Math.PI));
    for (let b = 0; b < blobs; b++) {
      const cx = r.x + rnd() * r.w;
      const cy = r.y + rnd() * r.h;
      for (const i of tiles) {
        if (st.haz[i] || st.bridge[i] || st.occ[i]) continue;
        const d = Math.hypot((i % ctx.W) + 0.5 - cx, ((i / ctx.W) | 0) + 0.5 - cy);
        if (d < rad * (0.7 + rnd() * 0.6)) st.terr[i] = spec.terrain;
      }
    }
  }
}

/** A deck tile with its place in the deck: the neighbours of the same deck along and across the way over it decide the side and the end. */
function deckTile(ctx: Ctx, st: State, b: TerrainBridge): BridgeTile {
  const { W, H } = ctx;
  const same = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const o = st.bridge[y * W + x];
    return !!o && o.orient === b.orient && o.look === b.look && o.over === b.over;
  };
  const [ax, ay] = b.orient === 'h' ? [1, 0] : [0, 1];
  const [cx, cy] = b.orient === 'h' ? [0, 1] : [1, 0];
  const before = same(b.x - cx, b.y - cy);
  const after = same(b.x + cx, b.y + cy);
  const lo = same(b.x - ax, b.y - ay);
  const hi = same(b.x + ax, b.y + ay);
  const side = before && after ? 'mid' : after ? 'left' : before ? 'right' : 'single';
  const end = lo && hi ? 'none' : hi ? 'start' : lo ? 'end' : 'none';
  return { x: b.x, y: b.y, axis: b.orient, look: b.look, over: b.over, side, end };
}

/**
 * Puts a terrain option on a carved stop. `rnd` is the stop's terrain stream. Nothing is changed in `grid`; the result lists the
 * tiles to overwrite, the bridges to draw and the blockers to place.
 */
export function applyTerrain(grid: TerrainGrid, spec: TerrainSpec, rnd: () => number): TerrainResult {
  if (!spec.bands?.length && !spec.pools?.length && !spec.blockers?.length && !spec.patches?.length) return EMPTY;
  const ctx = buildCtx(grid);
  const st = emptyState(ctx.W * ctx.H);
  const tries = spec.tries ?? 24;
  const t = new Tally();
  for (const [bi, b] of (spec.bands ?? []).entries()) {
    if (!WALL_TERRAIN.has(b.kind)) throw new Error(`band kind ${b.kind} does not block`);
    const n = randInt(rnd, b.count[0], b.count[1]);
    for (let k = 0; k < n; k++) t.run(`${spec.id}/band${bi}`, tries, () => tryBand(ctx, st, b, rnd));
  }
  for (const [pi, p] of (spec.pools ?? []).entries()) {
    const n = randInt(rnd, p.count[0], p.count[1]);
    for (let k = 0; k < n; k++) t.run(`${spec.id}/pool${pi}`, tries, () => tryPool(ctx, st, p, rnd));
  }
  for (const [bi, b] of (spec.blockers ?? []).entries()) {
    for (const ri of eligibleRooms(ctx, b.skipKinds, 1, 1)) {
      const area = roomTiles(ctx, ri).length;
      if (area < (b.minRoomArea ?? 36)) continue;
      const n = randInt(rnd, b.perRoom[0], b.perRoom[1]);
      let placed = 0;
      // a blocker that finds no spot is dropped, not retried for ever: the room just gets fewer
      for (let k = 0; k < n; k++) if (t.run(`${spec.id}/blocker${bi}`, tries, () => tryBlocker(ctx, st, b, ri, rnd), true)) placed++;
      if (placed < b.perRoom[0]) t.failures.push({ feature: `${spec.id}/blocker${bi}/room${ri}`, reason: t.lastReason, tries });
    }
  }
  for (const p of spec.patches ?? []) applyPatch(ctx, st, p, rnd);
  const tiles: TerrainTile[] = [];
  const bridges: BridgeTile[] = [];
  for (let i = 0; i < st.terr.length; i++) {
    const tt = st.terr[i];
    if (tt !== undefined) tiles.push({ x: i % ctx.W, y: (i / ctx.W) | 0, terrain: tt });
    const b = st.bridge[i];
    if (b) bridges.push(deckTile(ctx, st, b));
  }
  return { tiles, bridges, blockers: st.blockers, failures: t.failures, attempts: { total: t.total, max: t.max, features: t.features } };
}

/**
 * An independent check of a result against the rules, for tests and for the stop validator (6.3). Returns the rules it breaks
 * (empty: all hold). It does not use the engine's own state: it rebuilds the walkable mask from the grid and the result.
 */
export function checkTerrain(grid: TerrainGrid, res: TerrainResult): string[] {
  const ctx = buildCtx(grid);
  const { W, H } = ctx;
  const out: string[] = [];
  const st = emptyState(W * H);
  const bridgeAt = new Set(res.bridges.map((b) => b.y * W + b.x));
  for (const t of res.tiles) {
    const i = t.y * W + t.x;
    // (a band shows in the rock beside a corridor it crosses: hazard there is allowed, nothing else)
    if (!grid.floor[i] && !WALL_TERRAIN.has(t.terrain)) out.push(`terrain on a wall at ${t.x},${t.y}`);
    st.terr[i] = t.terrain;
    if (WALL_TERRAIN.has(t.terrain)) st.haz[i] = true;
    if (WALL_TERRAIN.has(t.terrain) && bridgeAt.has(i)) out.push(`bridge on blocking ground at ${t.x},${t.y}`);
  }
  for (const b of res.bridges) if (!res.tiles.some((t) => t.x === b.x && t.y === b.y && !WALL_TERRAIN.has(t.terrain))) out.push(`bridge without ground at ${b.x},${b.y}`);
  res.blockers.forEach((b, bi) => {
    for (let dy = 0; dy < b.h; dy++)
      for (let dx = 0; dx < b.w; dx++) {
        const i = (b.y + dy) * W + b.x + dx;
        if (!grid.floor[i]) out.push(`blocker on a wall at ${b.x},${b.y}`);
        if (st.occ[i]) out.push(`blockers overlap at ${b.x},${b.y}`);
        st.occ[i] = bi + 1;
      }
  });
  // rule 3: nothing blocking within two tiles of a mouth, rune, the spawn, a rest stone, the gate (one of a pack spot)
  for (let i = 0; i < W * H; i++) if ((st.haz[i] || st.occ[i]) && ctx.keep[i] && grid.floor[i]) out.push(`blocks a kept tile at ${i % W},${(i / W) | 0}`);
  // rule 1 and 3: the route and a 3-wide path
  const m = measure(ctx, st);
  ctx.musts.forEach((p, k) => {
    if (ctx.basePlain[k] && !m.plain[k]) out.push(`rule 1: ${p.x},${p.y} cut off`);
    if (ctx.baseEroded[k] && !m.eroded[k]) out.push(`rule 3: ${p.x},${p.y} not reachable on a 3-wide path`);
  });
  m.comps.forEach((n, r) => {
    if (n > ctx.baseComps[r]!) out.push(`room ${r} split`);
  });
  // rule 3: a bridge is at least three wide (the walkable run across it)
  const walk = walkOf(ctx, st);
  for (const b of res.bridges) {
    const run = runAcross(W, H, walk, b.x, b.y, b.axis);
    if (run < 3) out.push(`bridge at ${b.x},${b.y} is ${run} wide`);
  }
  // rule 4: no band cuts a corridor without a bridge: every corridor tile is walkable
  for (let i = 0; i < W * H; i++) if (ctx.isCorr[i] && !walk[i]) out.push(`corridor tile ${i % W},${(i / W) | 0} blocked`);
  // rule 5: halls are untouched
  grid.rooms.forEach((r) => {
    if (!r.keepOpen) return;
    for (const t of res.tiles) if (t.x >= r.x && t.y >= r.y && t.x < r.x + r.w && t.y < r.y + r.h) out.push(`hall touched at ${t.x},${t.y}`);
    for (const b of res.blockers) if (b.x >= r.x && b.y >= r.y && b.x < r.x + r.w && b.y < r.y + r.h) out.push(`hall touched at ${b.x},${b.y}`);
  });
  return [...new Set(out)];
}

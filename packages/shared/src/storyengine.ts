// The story engine (plans/06-dungeon-layouts.md 6.2, PR 6): where the packs of one room stand and which props stand around them.
// Pure and self-contained: it knows a room's shape (a rect and an optional walkable mask), its doorways and the tiles that must stay
// free, and it is given the packs' member counts. It never changes how many packs there are, how big they are or what they are; it
// only answers "where". The generator draws the room, calls `placeStory` with its story stream and keeps the answer, or, when the
// answer is a failure, regenerates from the next story stream (6.3).
//
// Three rules (the Story roll): `camp` (one fire, the packs in a loose ring round it), `guard` (the packs at the doorways with
// barricades beside them, never on the way through) and `aftermath` (the packs scattered among wreckage).
//
// Guarantees, all checked by `checkStory` (which the engine runs on every answer and the tests run again):
//  - every member stands on a walkable tile, no two members share a tile or stand side by side (a mob is a tile wide);
//  - nothing stands within two tiles of a doorway, the spawn, a rune or a rest stone (`keepClear`), or on a landmark (`obstacles`);
//  - a three-wide path between every pair of doorways (and from every doorway to each `keepClear` point in the room) stays free of
//    members and props;
//  - the packs' centres are at least `PACK_GAP` tiles apart, so monster sight (at most six tiles) does not pull two packs into one
//    fight by accident any more than today's evenly lined packs do;
//  - props do not block movement (`blocks: false`) and do not overlap each other or any member.
// It is deterministic for a given `rnd` and every call ends: a bounded number of attempts, then `{ ok: false }`.

export type StoryRule = 'camp' | 'guard' | 'aftermath';
export const STORY_RULES: readonly StoryRule[] = ['camp', 'guard', 'aftermath'];

export interface StoryPt {
  x: number;
  y: number;
}
export interface StoryRect extends StoryPt {
  w: number;
  h: number;
}

/** A room as the engine sees it: its rect, which tiles of it are floor, and what must stay free. All coordinates are tiles. */
export interface StoryRoom extends StoryRect {
  /** Is this tile floor? Left out: the whole rect is. Only asked for tiles inside the rect. */
  walk?: (x: number, y: number) => boolean;
  /** The doorway tiles (the first floor tile of each corridor, inside the room or just outside it). */
  mouths: StoryPt[];
  /** The spawn point, runes and rest stones in this room: nothing within two tiles, and a clear path from each mouth. */
  keepClear?: StoryPt[];
  /** Solid things with a footprint (the landmark): nothing on them or within a tile of them. */
  obstacles?: StoryRect[];
}

export type StoryPropKind = 'fire' | 'barricade' | 'wreck' | 'survivor';
export interface StoryProp extends StoryRect {
  kind: StoryPropKind;
  /** No story prop blocks movement. */
  blocks: false;
  /** Light radius in tiles (the fire). */
  light?: number;
  /** Which of the art's looks (wrecks have three). */
  variant?: number;
}
export interface PlacedPack {
  /** Where the pack stands (the first member's tile). */
  x: number;
  y: number;
  /** One tile per member, in the order of the pack's members. */
  members: StoryPt[];
}
export type StoryResult =
  | { ok: true; packs: PlacedPack[]; props: StoryProp[]; attempts: number }
  | { ok: false; reason: string; attempts: number };

/** Packs' centres at least this far apart: as close as PR 3's spots (3.5 tiles); their sight overlaps, which is what makes a room one fight. */
export const PACK_GAP = 3.5;
/** Nothing within this many tiles (Chebyshev) of a mouth, the spawn or a rune. */
export const CLEAR_ZONE = 2;
/** The path between mouths is this many tiles wide. */
export const PATH_WIDTH = 3;
export const FIRE_LIGHT = 6;
export const MAX_ATTEMPTS = 24;

const key = (x: number, y: number): number => (y + 64) * 256 + (x + 64);
const cheb = (a: StoryPt, b: StoryPt): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const dist = (a: StoryPt, b: StoryPt): number => Math.hypot(a.x - b.x, a.y - b.y);
const pick = <T>(rnd: () => number, xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(rnd() * xs.length))]!;

/** Member offsets from a pack's tile, nearest first: today's diagonal cross (`PACK_SPOTS`) then the next ring. */
const MEMBER_OFFSETS: readonly [number, number][] = [
  [0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2], [3, 1], [-3, -1], [1, 3],
];

/** The room's facts, worked out once: floor, clear zones, the path. */
class Grid {
  readonly floor = new Set<number>();
  readonly zone = new Set<number>();
  readonly path = new Set<number>();
  readonly tiles: StoryPt[] = [];
  /** Tiles taken by a member or a prop in the answer being built. */
  taken = new Map<number, string>();
  pathFailed = false;

  constructor(readonly room: StoryRoom) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) if (room.walk ? room.walk(x, y) : true) this.floor.add(key(x, y));
    }
    const mark = (p: StoryPt, r: number): void => {
      for (let y = p.y - r; y <= p.y + r; y++) for (let x = p.x - r; x <= p.x + r; x++) this.zone.add(key(x, y));
    };
    for (const m of room.mouths) mark(m, CLEAR_ZONE);
    for (const k of room.keepClear ?? []) mark(k, CLEAR_ZONE);
    for (const o of room.obstacles ?? []) {
      for (let y = o.y - 1; y < o.y + o.h + 1; y++) for (let x = o.x - 1; x < o.x + o.w + 1; x++) this.zone.add(key(x, y));
    }
    this.buildPath();
    for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (this.standable(x, y)) this.tiles.push({ x, y });
  }

  isFloor(x: number, y: number): boolean {
    return this.floor.has(key(x, y));
  }
  /** Floor, outside every clear zone and off the path: a member or a prop may stand here (if nothing else does). */
  standable(x: number, y: number): boolean {
    const k = key(x, y);
    return this.floor.has(k) && !this.zone.has(k) && !this.path.has(k);
  }
  free(x: number, y: number): boolean {
    return this.standable(x, y) && !this.taken.has(key(x, y));
  }
  /** Distance (Chebyshev) to the nearest path tile, capped at `cap`. */
  pathDist(p: StoryPt, cap = 6): number {
    let best = cap;
    for (let r = 0; r < cap && best === cap; r++) {
      for (let dy = -r; dy <= r && best === cap; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (this.path.has(key(p.x + dx, p.y + dy))) { best = r; break; }
        }
      }
    }
    return best;
  }

  /** Dijkstra from each mouth over the floor, preferring tiles with a full 3×3 of floor so the path stays three wide, then widen it. */
  private buildPath(): void {
    const { mouths } = this.room;
    if (mouths.length === 0 || mouths.length + (this.room.keepClear ?? []).filter((k) => this.isFloor(k.x, k.y)).length < 2) return;
    const open = (x: number, y: number): boolean => this.isFloor(x, y) || mouths.some((m) => m.x === x && m.y === y);
    const wide = (x: number, y: number): boolean => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(x + dx, y + dy)) return false;
      return true;
    };
    const cost = (x: number, y: number): number => (wide(x, y) ? 1 : 6);
    // the doorways and keep-clear points are joined by a tree (each joins the nearest one already joined), not every pair: a room with three
    // doorways keeps a Y of path instead of a triangle that would leave no floor for the packs
    const nodes: StoryPt[] = [...mouths, ...(this.room.keepClear ?? []).filter((k) => this.isFloor(k.x, k.y))];
    if (mouths.length === 1 && nodes.length === 1) return;
    const joined: StoryPt[] = [nodes[0]!];
    const rest = nodes.slice(1);
    while (rest.length) {
      let bi = 0;
      let bj = 0;
      let bd = Infinity;
      rest.forEach((r, i) => joined.forEach((j, jj) => { const d = dist(r, j); if (d < bd) { bd = d; bi = i; bj = jj; } }));
      const a = joined[bj]!;
      const b = rest.splice(bi, 1)[0]!;
      joined.push(b);
      const route = this.route(a, b, open, cost);
      if (!route) { this.pathFailed = true; continue; }
      for (const t of route) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.path.add(key(t.x + dx, t.y + dy));
    }
  }

  private route(a: StoryPt, b: StoryPt, open: (x: number, y: number) => boolean, cost: (x: number, y: number) => number): StoryPt[] | null {
    const best = new Map<number, number>([[key(a.x, a.y), 0]]);
    const from = new Map<number, number>();
    const heap: [number, number, number, number][] = [[0, a.x, a.y, 0]];
    const push = (e: [number, number, number, number]): void => {
      heap.push(e);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p]![0] <= heap[i]![0]) break;
        [heap[p], heap[i]] = [heap[i]!, heap[p]!];
        i = p;
      }
    };
    const pop = (): [number, number, number, number] => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
          if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i]!, heap[m]!];
          i = m;
        }
      }
      return top;
    };
    while (heap.length) {
      const [d, x, y] = pop();
      if (d > (best.get(key(x, y)) ?? Infinity)) continue;
      if (x === b.x && y === b.y) {
        const out: StoryPt[] = [];
        let k = key(x, y);
        let cx = x;
        let cy = y;
        for (;;) {
          out.push({ x: cx, y: cy });
          const p = from.get(k);
          if (p === undefined) break;
          cx = (p % 256) - 64;
          cy = Math.floor(p / 256) - 64;
          k = p;
        }
        return out;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (!open(nx, ny)) continue;
        const nd = d + cost(nx, ny);
        const nk = key(nx, ny);
        if (nd < (best.get(nk) ?? Infinity)) {
          best.set(nk, nd);
          from.set(nk, key(x, y));
          push([nd, nx, ny, 0]);
        }
      }
    }
    return null;
  }
}

const ORTH: readonly [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Put one pack's members round `at`; null when they do not fit. Marks the tiles in `g.taken` only on success. */
function placeMembers(g: Grid, at: StoryPt, n: number, tag: string): StoryPt[] | null {
  const out: StoryPt[] = [];
  for (let i = 0; i < n; i++) {
    let spot: StoryPt | undefined;
    for (const [ox, oy] of MEMBER_OFFSETS) {
      const t = { x: at.x + ox, y: at.y + oy };
      if (i === 0 && (ox !== 0 || oy !== 0)) break;
      if (!g.free(t.x, t.y)) continue;
      if (out.some((o) => dist(o, t) < 1.4)) continue;
      if (ORTH.some(([dx, dy]) => g.taken.get(key(t.x + dx, t.y + dy)) === 'm')) continue;
      spot = t;
      break;
    }
    if (!spot) return null;
    out.push(spot);
    g.taken.set(key(spot.x, spot.y), tag);
  }
  return out;
}
function release(g: Grid, tiles: StoryPt[]): void {
  for (const t of tiles) g.taken.delete(key(t.x, t.y));
}
/** Take a prop's tiles if all are free. */
function placeProp(g: Grid, p: StoryProp): boolean {
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) if (!g.free(x, y)) return false;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) g.taken.set(key(x, y), p.kind);
  return true;
}

/** Is `c` far enough from every pack already placed? */
const packOk = (placed: PlacedPack[], c: StoryPt): boolean => placed.every((p) => dist(p, c) >= PACK_GAP);

function attemptCamp(g: Grid, counts: number[], rnd: () => number): { packs: PlacedPack[]; props: StoryProp[] } | string {
  const centre = { x: g.room.x + g.room.w / 2, y: g.room.y + g.room.h / 2 };
  // A camp is a tight ring (radius 3 to 4.5) round the fire, and the fire is the one that moves: it may stand anywhere off the
  // way through, nearest the middle of the room first, so the ring has the room it needs. The packs never wander off to the corners.
  const ranked = g.tiles.map((t) => ({ t, s: dist(t, centre) + rnd() * 4 })).sort((a, b) => a.s - b.s || a.t.y - b.t.y || a.t.x - b.t.x);
  if (ranked.length === 0) return 'no room for a fire off the path';
  const a0 = rnd() * Math.PI * 2;
  const fireProp = (fire: StoryPt): StoryProp => ({ kind: 'fire', x: fire.x, y: fire.y, w: 1, h: 1, blocks: false, light: FIRE_LIGHT, variant: Math.floor(rnd() * 2) });
  const n = counts.length;
  for (const { t: fire } of ranked.slice(0, 60)) {
    g.taken.set(key(fire.x, fire.y), 'fire');
    for (const radius of [3, 3.5, 4, 4.5, 5]) {
      // a ring of n packs needs chords of PACK_GAP: the radius must at least allow that
      if (n > 1 && 2 * radius * Math.sin(Math.PI / n) < PACK_GAP - 0.3) continue;
      for (const rot of [0, 0.4, -0.4, 0.8, -0.8, 1.2]) {
        const placed: PlacedPack[] = [];
        let good = true;
        for (let i = 0; i < n && good; i++) {
          const base = a0 + rot + (i * Math.PI * 2) / n;
          let done = false;
          for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]) {
            const c = { x: Math.round(fire.x + Math.cos(base + da) * radius), y: Math.round(fire.y + Math.sin(base + da) * radius) };
            if (!packOk(placed, c)) continue;
            const members = placeMembers(g, c, counts[i]!, 'm');
            if (members) { placed.push({ x: c.x, y: c.y, members }); done = true; break; }
          }
          if (!done) good = false;
        }
        if (good) return { packs: placed, props: [fireProp(fire)] };
        for (const p of placed) release(g, p.members);
      }
    }
    g.taken.delete(key(fire.x, fire.y));
  }
  g.taken.clear();
  return 'the ring does not fit round any fire';
}

function attemptGuard(g: Grid, counts: number[], rnd: () => number): { packs: PlacedPack[]; props: StoryProp[] } | string {
  const mouths = [...g.room.mouths];
  if (mouths.length === 0) return 'a guard needs a doorway';
  for (let i = mouths.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [mouths[i], mouths[j]] = [mouths[j]!, mouths[i]!]; }
  // the guards hold one doorway together: their sight overlaps, so the room stays one fight (packs spread over every doorway are
  // pulled one at a time, which made Svår wins rise from about three in four to nine in ten)
  mouths.length = 1;
  const placed: PlacedPack[] = [];
  const props: StoryProp[] = [];
  for (let i = 0; i < counts.length; i++) {
    const mouth = mouths[i % mouths.length]!;
    // just past the clear zone, beside the way in (tiles on the way are not standable), nearest first with a little noise
    const cands = g.tiles
      .filter((t) => cheb(t, mouth) >= CLEAR_ZONE + 1 && cheb(t, mouth) <= CLEAR_ZONE + 6 + Math.floor(i / mouths.length) * 3)
      .map((t) => ({ t, s: dist(t, mouth) + rnd() * 1.6 }))
      .sort((a, b) => a.s - b.s || a.t.y - b.t.y || a.t.x - b.t.x);
    let done = false;
    for (const { t } of cands) {
      if (!packOk(placed, t)) continue;
      const members = placeMembers(g, t, counts[i]!, 'm');
      if (!members) continue;
      // barricades beside the pack, on the side of the mouth, lying across the way in rather than along it
      const fence: StoryProp[] = [];
      const want = counts[i]! >= 4 ? 2 : 1;
      // (a barricade is two tiles wide and one tall; the art has no upright one, so only the flat footprint is tried)
      const spots: StoryProp[] = [];
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) spots.push({ kind: 'barricade', x: t.x + dx, y: t.y + dy, w: 2, h: 1, blocks: false });
      const scored = spots
        .map((s) => ({ s, d: dist({ x: s.x + 0.5, y: s.y }, t) + dist({ x: s.x + 0.5, y: s.y }, mouth) * 0.35 + rnd() * 0.5 }))
        .filter(({ s, d }) => d >= 1.5 && d <= 5)
        .sort((a, b) => a.d - b.d || a.s.y - b.s.y || a.s.x - b.s.x);
      for (const { s } of scored) {
        if (fence.length >= want) break;
        if (fence.some((f) => Math.abs(f.x - s.x) < 3 && Math.abs(f.y - s.y) < 2)) continue;
        if (placeProp(g, s)) fence.push(s);
      }
      // (a barricade is the decoration of the doorway: a pack with no room for one still stands; the room needs one somewhere, checked below)
      placed.push({ x: t.x, y: t.y, members });
      props.push(...fence);
      done = true;
      break;
    }
    if (!done) {
      g.taken.clear();
      return `no spot for pack ${i + 1} at its doorway`;
    }
  }
  if (props.length === 0) { g.taken.clear(); return 'no room for a barricade'; }
  return { packs: placed, props };
}

function attemptAftermath(g: Grid, counts: number[], rnd: () => number): { packs: PlacedPack[]; props: StoryProp[] } | string {
  const placed: PlacedPack[] = [];
  const props: StoryProp[] = [];
  const order = g.tiles.map((t) => ({ t, s: rnd() })).sort((a, b) => a.s - b.s).map((e) => e.t);
  for (let i = 0; i < counts.length; i++) {
    let done = false;
    for (const t of order) {
      if (!packOk(placed, t)) continue;
      const members = placeMembers(g, t, counts[i]!, 'm');
      if (!members) continue;
      placed.push({ x: t.x, y: t.y, members });
      done = true;
      break;
    }
    if (!done) {
      g.taken.clear();
      return `no spot for pack ${i + 1}`;
    }
  }
  // wreckage among the packs: one or two bits beside each, and a few more lying about the room
  const wreck = (c: StoryPt, rmin: number, rmax: number): void => {
    const near = g.tiles
      .filter((t) => dist(t, c) >= rmin && dist(t, c) <= rmax && g.free(t.x, t.y))
      .map((t) => ({ t, s: rnd() }))
      .sort((a, b) => a.s - b.s);
    for (const { t } of near) {
      const p: StoryProp = { kind: 'wreck', x: t.x, y: t.y, w: 1, h: 1, blocks: false, variant: Math.floor(rnd() * 3) };
      if (props.some((q) => q.kind === 'wreck' && cheb(q, p) < 2)) continue;
      if (placeProp(g, p)) { props.push(p); return; }
    }
  };
  for (const p of placed) {
    wreck(p, 2, 3.2);
    if (rnd() < 0.6) wreck(p, 2, 4);
  }
  const extra = 1 + Math.floor(rnd() * 3);
  for (let i = 0; i < extra; i++) wreck(pick(rnd, g.tiles), 0, 0.01);
  if (props.length < counts.length) return 'not enough room for the wreckage';
  return { packs: placed, props };
}

/** Everything `placeStory` promises, checked against an answer. An empty list means it holds. */
export function checkStory(room: StoryRoom, counts: number[], res: Extract<StoryResult, { ok: true }>): string[] {
  const g = new Grid(room);
  const bad: string[] = [];
  if (res.packs.length !== counts.length) bad.push('pack count changed');
  const seen = new Set<number>();
  const all: StoryPt[] = [];
  res.packs.forEach((p, i) => {
    if (p.members.length !== counts[i]) bad.push(`pack ${i} has ${p.members.length} members, wanted ${counts[i]}`);
    for (const m of p.members) {
      if (!g.isFloor(m.x, m.y)) bad.push(`member off the floor at ${m.x},${m.y}`);
      if (g.zone.has(key(m.x, m.y))) bad.push(`member in a clear zone at ${m.x},${m.y}`);
      if (g.path.has(key(m.x, m.y))) bad.push(`member on the path at ${m.x},${m.y}`);
      if (seen.has(key(m.x, m.y))) bad.push(`two things on ${m.x},${m.y}`);
      seen.add(key(m.x, m.y));
      for (const o of all) if (dist(o, m) < 1.4 && !(o.x === m.x && o.y === m.y)) bad.push(`members touching at ${m.x},${m.y}`);
      all.push(m);
    }
    res.packs.forEach((q, j) => { if (j > i && dist(p, q) < PACK_GAP) bad.push(`packs ${i} and ${j} are ${dist(p, q).toFixed(1)} apart`); });
  });
  for (const pr of res.props) {
    if (pr.blocks !== false) bad.push('a prop blocks');
    for (let y = pr.y; y < pr.y + pr.h; y++) {
      for (let x = pr.x; x < pr.x + pr.w; x++) {
        if (!g.isFloor(x, y)) bad.push(`${pr.kind} off the floor at ${x},${y}`);
        if (g.zone.has(key(x, y))) bad.push(`${pr.kind} in a clear zone at ${x},${y}`);
        if (g.path.has(key(x, y))) bad.push(`${pr.kind} on the path at ${x},${y}`);
        if (seen.has(key(x, y))) bad.push(`two things on ${x},${y}`);
        seen.add(key(x, y));
      }
    }
  }
  return bad;
}

/**
 * Place the packs and props of one room. `counts[i]` is pack i's member count (unchanged); the answer's `packs[i].members[j]` is
 * member j of pack i. Deterministic in `rnd`; tries up to `MAX_ATTEMPTS` times and then reports why it could not.
 */
export function placeStory(room: StoryRoom, counts: number[], rule: StoryRule, rnd: () => number): StoryResult {
  const g = new Grid(room);
  if (g.pathFailed) return { ok: false, reason: 'the doorways are not joined by floor', attempts: 0 };
  if (counts.length === 0) return { ok: true, packs: [], props: [], attempts: 0 };
  let reason = 'no attempt';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    g.taken.clear();
    const r = rule === 'camp' ? attemptCamp(g, counts, rnd) : rule === 'guard' ? attemptGuard(g, counts, rnd) : attemptAftermath(g, counts, rnd);
    if (typeof r === 'string') { reason = r; continue; }
    const res = { ok: true as const, ...r, attempts: attempt };
    const bad = checkStory(room, counts, res);
    if (bad.length === 0) return res;
    reason = bad[0]!;
  }
  return { ok: false, reason, attempts: MAX_ATTEMPTS };
}

/**
 * Where the survivor kneels: a free tile among the wreckage, at least `SURVIVOR_GAP` tiles from every member (so walking up to it
 * does not wake a pack) and off the path. Null when the room has no such tile; the generator then simply has no survivor here.
 */
export const SURVIVOR_GAP = 5;
export function placeSurvivorProp(room: StoryRoom, res: Extract<StoryResult, { ok: true }>, rnd: () => number): StoryProp | null {
  const g = new Grid(room);
  for (const p of res.packs) for (const m of p.members) g.taken.set(key(m.x, m.y), 'm');
  for (const p of res.props) for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) g.taken.set(key(x, y), p.kind);
  const wrecks = res.props.filter((p) => p.kind === 'wreck');
  const cands = g.tiles
    .filter((t) => g.free(t.x, t.y) && res.packs.every((p) => p.members.every((m) => dist(m, t) >= SURVIVOR_GAP)))
    .map((t) => ({ t, s: (wrecks.length ? Math.min(...wrecks.map((w) => dist(w, t))) : 0) + rnd() * 2 }))
    .sort((a, b) => a.s - b.s || a.t.y - b.t.y || a.t.x - b.t.x);
  const best = cands[0]?.t;
  return best ? { kind: 'survivor', x: best.x, y: best.y, w: 1, h: 1, blocks: false, light: 3 } : null;
}

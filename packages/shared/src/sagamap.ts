// Builds a dungeon of Sagan om Världsträdet from its plan in saga.ts: the rooms, three-wide corridors
// between them, walls, torches, things along the walls, the gate after the mid-boss, the rest stones and
// every monster where it waits. Like Spelhallen it is its own map (`saga:<id>`), built fresh whenever the
// dungeon starts over, so nothing of it is saved. Every dungeon is drawn for a 64×64 map (STANDARD_MAP).
import { addObject, emptyWorld, inBounds, removeObject, tileIndex } from './map.ts';
import { objectDef } from './data.ts';
import { mulberry32, randInt } from './rng.ts';
import { addSpecies, spawnSkin } from './mobpacks.ts';
import { mobSkins, mobVariant } from './mobs.ts';
import { DUNGEONS, SAGA_BOSSES, SURVIVOR_SPECIES, SAGA_MOBS, sagaKey, type DungeonId, type SagaDungeonDef, type SagaInstance, type MobRole, type SagaMob, type SagaRoom } from './saga.ts';
import { mobRoleName } from './sv.ts';
import { edgeTiles, inRoom } from './roomshape.ts';
import { MAP_H, MAP_W, STANDARD_MAP, TILE, WALL_TERRAIN, type AnimalState, type Terrain, type WorldState } from './types.ts';

/** What is outside the rooms: rock nobody walks on (the sea around the temple, the starry sky under Bifrost). */
export const SOLID: Record<DungeonId, Terrain> = { draug: 'rock', frost: 'rock', surt: 'basalt', hel: 'rock', dvarg: 'rock', orm: 'water', alv: 'rock', fenrir: 'rock', loke: 'space' };
/** Members of a monster group stand around its middle like this. */
const PACK_SPOTS: [number, number][] = [
  [0, 0],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [0, 2],
];

const centre = (r: SagaRoom): { x: number; y: number } => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

const STEPS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const TURN = 6;

/** The cheapest way across the free tiles from one tile to another, where every turn costs extra. */
function route(from: { x: number; y: number }, to: { x: number; y: number }, blocked: Uint8Array): number[] {
  const n = MAP_W * MAP_H * 4;
  const cost = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const heap: [number, number][] = [];
  const push = (c: number, s: number): void => {
    heap.push([c, s]);
    for (let i = heap.length - 1; i > 0; ) {
      const up = (i - 1) >> 1;
      if (heap[up]![0] <= heap[i]![0]) break;
      [heap[up], heap[i]] = [heap[i]!, heap[up]!];
      i = up;
    }
  };
  const pop = (): [number, number] => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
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
  const startTile = tileIndex(STANDARD_MAP, from.x, from.y);
  for (let d = 0; d < 4; d++) {
    cost[startTile * 4 + d] = 0;
    push(0, startTile * 4 + d);
  }
  const goal = tileIndex(STANDARD_MAP, to.x, to.y);
  let end = -1;
  while (heap.length) {
    const [c, s] = pop();
    if (c > cost[s]!) continue;
    const k = s >> 2;
    if (k === goal) {
      end = s;
      break;
    }
    const d = s & 3;
    const x = k % MAP_W;
    const y = Math.floor(k / MAP_W);
    for (let nd = 0; nd < 4; nd++) {
      const nx = x + STEPS[nd]![0];
      const ny = y + STEPS[nd]![1];
      if (!inBounds(STANDARD_MAP, nx, ny)) continue;
      const nk = tileIndex(STANDARD_MAP, nx, ny);
      if (blocked[nk] && nk !== goal) continue;
      const ns = nk * 4 + nd;
      const nc = c + 1 + (nd === d ? 0 : TURN);
      if (nc < cost[ns]!) {
        cost[ns] = nc;
        prev[ns] = s;
        push(nc, ns);
      }
    }
  }
  if (end < 0) {
    // no way around: straight across (an L), better than no corridor
    const tiles: number[] = [];
    for (let x = Math.min(from.x, to.x); x <= Math.max(from.x, to.x); x++) tiles.push(tileIndex(STANDARD_MAP, x, from.y));
    for (let y = Math.min(from.y, to.y); y <= Math.max(from.y, to.y); y++) tiles.push(tileIndex(STANDARD_MAP, to.x, y));
    return tiles;
  }
  const tiles: number[] = [];
  for (let s = end; s >= 0; s = prev[s]!) tiles.push(s >> 2);
  return tiles.reverse();
}

/** What the rooms and corridors of a plan carve out of the rock. */
export interface Carved {
  /** 0 rock, 1 room, 2 corridor. */
  floor: Uint8Array;
  /** The room (index) a tile is floor of, or -1. */
  roomOf: Int16Array;
  /** 1 where a corridor was carved (also inside a room). */
  corridor: Uint8Array;
  /** The corridor tiles of each link that are outside every room. */
  corridorTiles: Set<number>[];
}

/** The tiles of a corridor given as corner points: every tile on the straight lines between them. */
export function pathTiles(pts: readonly (readonly [number, number])[]): number[] {
  const out: number[] = [];
  let [x, y] = pts[0]!;
  out.push(tileIndex(STANDARD_MAP, x, y));
  for (const [tx, ty] of pts.slice(1)) {
    while (x !== tx || y !== ty) {
      if (x !== tx) x += Math.sign(tx - x);
      else y += Math.sign(ty - y);
      out.push(tileIndex(STANDARD_MAP, x, y));
    }
  }
  return out;
}

/**
 * Carves a plan's rooms (their outlines) and its corridors three tiles wide. A link with a `path` follows it; a link without one
 * (a hand-made dungeon) is routed from the middle of one room to the middle of the other, around the other rooms and corridors,
 * with as few turns as possible, so no corridor makes a shortcut past the gate.
 */
export function carve(def: Pick<SagaDungeonDef, 'rooms' | 'links' | 'paths'>): Carved {
  const floor = new Uint8Array(MAP_W * MAP_H);
  const roomOf = new Int16Array(MAP_W * MAP_H).fill(-1);
  def.rooms.forEach((r, i) => {
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!inRoom(r, x, y)) continue;
        const k = tileIndex(STANDARD_MAP, x, y);
        floor[k] = 1;
        roomOf[k] = i;
      }
  });
  const corridorTiles: Set<number>[] = [];
  const corridor = new Uint8Array(MAP_W * MAP_H);
  def.links.forEach(([ia, ib], li) => {
    let path: number[];
    const given = def.paths?.[li];
    if (given) path = pathTiles(given);
    else {
      const blocked = new Uint8Array(MAP_W * MAP_H);
      const own = (x: number, y: number): boolean =>
        [def.rooms[ia]!, def.rooms[ib]!].some((r) => x >= r.x - 2 && y >= r.y - 2 && x < r.x + r.w + 2 && y < r.y + r.h + 2);
      for (let y = 0; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) {
          const k = tileIndex(STANDARD_MAP, x, y);
          if (x < 2 || y < 2 || x >= MAP_W - 2 || y >= MAP_H - 2) blocked[k] = 1;
          else if (own(x, y)) continue;
          else
            for (let dy = -2; dy <= 2 && !blocked[k]; dy++)
              for (let dx = -2; dx <= 2; dx++) {
                const j = tileIndex(STANDARD_MAP, Math.min(MAP_W - 1, Math.max(0, x + dx)), Math.min(MAP_H - 1, Math.max(0, y + dy)));
                if (roomOf[j]! >= 0 || corridor[j]) {
                  blocked[k] = 1;
                  break;
                }
              }
        }
      path = route(centre(def.rooms[ia]!), centre(def.rooms[ib]!), blocked);
    }
    const set = new Set<number>();
    for (const k of path) {
      const x0 = k % MAP_W;
      const y0 = Math.floor(k / MAP_W);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = x0 + dx;
          const y = y0 + dy;
          if (!inBounds(STANDARD_MAP, x, y)) continue;
          const j = tileIndex(STANDARD_MAP, x, y);
          if (floor[j] === 0) floor[j] = 2;
          if (roomOf[j] === -1) {
            set.add(j);
            corridor[j] = 1;
          }
        }
    }
    corridorTiles.push(set);
  });
  return { floor, roomOf, corridor, corridorTiles };
}

/** Puts a monster (or a boss) on the map and gives it its fight record. */
export function spawnSagaMob(world: WorldState, inst: SagaInstance, species: string, x: number, y: number, kind: SagaMob['kind'], pack: number, role?: MobRole | null, stars?: 0 | 1 | 2): AnimalState {
  // a boss's helper may be the helper's mate, where that suits the boss (mobs.ts)
  if (kind === 'add') species = addSpecies(species, world.nextId);
  const boss = SAGA_BOSSES[species];
  const def = SAGA_MOBS[species];
  const a: AnimalState = {
    id: world.nextId++,
    species,
    name: boss?.name ?? def?.name ?? species,
    x,
    y,
    facing: 'down',
    moving: false,
    hearts: 0,
    heartProgress: 0,
    fed: false,
    petted: false,
    brushed: false,
    hasProduct: false,
    named: true,
    age: 10,
    homeId: 0,
    waitMs: 0,
  };
  // in Loke's dungeon the monsters are illusions (drawn ghostly); Loke and his shadow are real enough
  // (an illusion is an odd variant; an ordinary monster's skin is the rest of it: mobVariant)
  const illusion = !!DUNGEONS[inst.id].illusions && !boss && kind !== 'ice';
  if (illusion || (!boss && mobSkins(species) > 1)) a.variant = mobVariant(mobSkins(species) > 1 ? spawnSkin(species, a.id, pack) : 0, illusion);
  // a special pack monster: the role is on the animal too (so it shows before the pack is pulled) and in its name
  if (role) {
    a.role = role;
    a.name = mobRoleName(a.name, role);
  }
  // a starred monster: the stars are on the animal (they show before the pull) and after its name
  if (stars) {
    a.stars = stars;
    a.name = `${a.name} ${'★'.repeat(stars)}`;
  }
  world.animals[a.id] = a;
  const hp = boss?.hp ?? def?.hp ?? 1;
  inst.mobs[a.id] = { id: a.id, species, kind, hp, max: hp, home: { x, y }, pack, state: 'idle', threat: {}, atkAt: 0, ...(role ? { role } : {}), ...(stars ? { stars } : {}) };
  return a;
}

/** Builds dungeon `id` with all its monsters, ready for the family to walk in. */
export function generateSaga(id: DungeonId): WorldState {
  return buildDungeon(DUNGEONS[id], mulberry32(0x5a6a + DUNGEONS[id].chapter * 7919), SOLID[id], sagaKey(id));
}

/**
 * Builds any dungeon plan (`def`): a saga dungeon from the table above, or a zone of a run (`runmap.ts` makes the plan
 * from a template). `solid` is what lies outside the rooms, `key` the map's area key, `rnd` the decor's random stream.
 */
export function buildDungeon(def: SagaDungeonDef, rnd: () => number, solid: Terrain, key: string): WorldState {
  const id = def.id;
  const world = emptyWorld();
  world.area = key;
  world.biome = 'saga';
  world.players = {};
  const T = world.terrain;
  T.fill(solid);
  const { floor, roomOf, corridorTiles } = carve(def);
  const isFloor = (x: number, y: number): boolean => inBounds(STANDARD_MAP, x, y) && floor[tileIndex(STANDARD_MAP, x, y)]! > 0;
  for (let k = 0; k < floor.length; k++) if (floor[k]) T[k] = roomOf[k]! >= 0 && def.rooms[roomOf[k]!]!.kind === 'boss' ? def.bossFloor : def.floor;

  // The terrain engine's ground (a run's stop): hazards, the deck of every bridge, patches, and the blockers standing in the rooms.
  const terr = def.terrain;
  if (terr) for (const t of terr.tiles) T[tileIndex(STANDARD_MAP, t.x, t.y)] = t.terrain;
  // (a river in the rock beside a bridge stays open: no wall stands on it)
  const river = new Set(terr ? terr.tiles.filter((t) => WALL_TERRAIN.has(t.terrain)).map((t) => tileIndex(STANDARD_MAP, t.x, t.y)) : []);

  // Walls: every rock tile that touches the floor.
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (isFloor(x, y) || river.has(tileIndex(STANDARD_MAP, x, y))) continue;
      let touch = false;
      for (let dy = -1; dy <= 1 && !touch; dy++) for (let dx = -1; dx <= 1; dx++) if (isFloor(x + dx, y + dy)) touch = true;
      if (!touch) continue;
      T[tileIndex(STANDARD_MAP, x, y)] = def.floor;
      addObject(world, 'saga_wall', x, y, { variant: def.wall });
    }

  const inst: SagaInstance = {
    id,
    start: { x: 0, y: 0 },
    exit: { x: 0, y: 0 },
    rests: [],
    checkpoint: -1,
    gate: [],
    gateOpen: false,
    packs: [],
    mobs: {},
    fighters: {},
    zones: [],
    mini: 0,
    boss: 0,
    miniDown: false,
    bossDown: false,
    looted: {},
    plates: [],
    puzzleGate: [],
    puzzleOpen: !def.rooms.some((r) => r.kind === 'puzzle'),
    seq: 1,
    markHits: 0,
    mobHeals: 0,
  };
  world.saga = inst;
  if (terr?.bridges.length) inst.bridges = terr.bridges.map((b) => ({ ...b }));
  // (a blocker is an object that blocks, so the decor, the torches and the packs, which look for free tiles, keep clear of it)
  if (terr) for (const b of terr.blockers) addObject(world, b.kind, b.x, b.y, { variant: (b.x * 7 + b.y * 13) % 2 });

  /** Closes corridor `li` with a gate where it meets room `ri`. */
  const gateAt = (li: number, ri: number, into: { x: number; y: number }[]): void => {
    for (const k of corridorTiles[li]!) {
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      const touches = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => {
        const nx = x + dx!;
        const ny = y + dy!;
        return inBounds(STANDARD_MAP, nx, ny) && roomOf[tileIndex(STANDARD_MAP, nx, ny)] === ri;
      });
      if (touches && addObject(world, 'saga_gate', x, y, { variant: def.wall })) into.push({ x, y });
    }
  };
  // The gate: the corridor tiles right outside the gated room, on the way in. A puzzle room's gate closes the
  // corridor that leaves it on the way on (towards the boss), until its plates are all lit.
  def.links.forEach(([ia, ib], li) => {
    if (def.rooms[ib]!.gated) gateAt(li, ib, inst.gate);
    if (def.rooms[ia]!.kind === 'puzzle') gateAt(li, ia, inst.puzzleGate);
  });

  /** Tiles next to a corridor mouth stay clear, so nothing blocks the way through a room. */
  const nearMouth = (x: number, y: number): boolean => {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (inBounds(STANDARD_MAP, nx, ny) && floor[tileIndex(STANDARD_MAP, nx, ny)] === 2) return true;
      }
    return false;
  };
  // The terrain engine measured its paths without the decor and the torches, which stand along the walls: they keep three tiles from its
  // hazards, bridges and blockers, so they never narrow a way between a wall and the terrain.
  const nearTerrain = new Uint8Array(MAP_W * MAP_H);
  if (terr) {
    const mark = (x0: number, y0: number, w: number, h: number) => {
      for (let y = y0 - 3; y < y0 + h + 3; y++) for (let x = x0 - 3; x < x0 + w + 3; x++) if (inBounds(STANDARD_MAP, x, y)) nearTerrain[tileIndex(STANDARD_MAP, x, y)] = 1;
    };
    for (const t of terr.tiles) if (WALL_TERRAIN.has(t.terrain) || t.terrain === 'bridge') mark(t.x, t.y, 1, 1);
    for (const b of terr.blockers) mark(b.x, b.y, b.w, b.h);
  }
  const free = (x: number, y: number): boolean =>
    isFloor(x, y) && world.occupancy[`${x},${y}`] === undefined && !WALL_TERRAIN.has(T[tileIndex(STANDARD_MAP, x, y)]!) && T[tileIndex(STANDARD_MAP, x, y)] !== 'bridge' && !nearTerrain[tileIndex(STANDARD_MAP, x, y)];
  const px = (t: number): number => t * TILE + TILE / 2;

  const decor: number[] = [];
  def.rooms.forEach((r, ri) => {
    const c = centre(r);
    // a puzzle room's three plates: two near the top corners and one near the bottom, clear of the corridor mouths
    if (r.kind === 'puzzle')
      for (const want of [
        { x: r.x + 2, y: r.y + 2 },
        { x: r.x + r.w - 3, y: r.y + 2 },
        { x: c.x, y: r.y + r.h - 3 },
      ]) {
        let best: { x: number; y: number } | null = null;
        let bestD = Infinity;
        for (let y = r.y + 1; y < r.y + r.h - 1; y++)
          for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
            const d = Math.hypot(x - want.x, y - want.y);
            if (d < bestD && free(x, y) && !nearMouth(x, y) && Math.abs(x - c.x) + Math.abs(y - c.y) > 2) {
              bestD = d;
              best = { x, y };
            }
          }
        if (best && addObject(world, 'saga_plate', best.x, best.y, { variant: 0 })) inst.plates.push({ ...best, lit: false });
      }
    const shaped = !!r.shape && r.shape !== 'rect';
    // nothing stands within two tiles of the way in (the runes of the exit room), or of where you arrive
    const keep = [...(r.clear ?? []), ...(r.kind === 'start' ? [c] : [])];
    const clearOf = (x: number, y: number): boolean => !keep.some((k) => Math.abs(k.x - x) <= 2 && Math.abs(k.y - y) <= 2);
    // a landmark of 4 × 4 tiles with a light of its own
    if (r.landmark) addObject(world, r.landmark.kind, r.landmark.x, r.landmark.y, { variant: 0 });
    // torches on the top wall, every few tiles (on a shaped room: on the tiles that have a wall above them)
    if (!shaped) {
      for (let x = r.x + 1; x < r.x + r.w - 1; x += 4) if (free(x, r.y) && !nearMouth(x, r.y) && clearOf(x, r.y)) addObject(world, 'saga_torch', x, r.y, { variant: def.wall });
    } else {
      const placed: { x: number; y: number }[] = [];
      for (const t of edgeTiles(r).filter((e) => !inRoom(r, e.x, e.y - 1)).sort((a, b) => a.x - b.x || a.y - b.y)) {
        if (placed.some((q) => Math.abs(q.x - t.x) < 4 && Math.abs(q.y - t.y) < 4)) continue;
        if (free(t.x, t.y) && !nearMouth(t.x, t.y) && clearOf(t.x, t.y) && addObject(world, 'saga_torch', t.x, t.y, { variant: def.wall })) placed.push(t);
      }
    }
    // things along the walls
    const along: { x: number; y: number }[] = [];
    if (!shaped) {
      for (let x = r.x; x < r.x + r.w; x++) along.push({ x, y: r.y + r.h - 1 });
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) along.push({ x: r.x, y }, { x: r.x + r.w - 1, y });
    } else along.push(...edgeTiles(r).filter((e) => inRoom(r, e.x, e.y - 1)));
    const want = r.kind === 'boss' ? 10 : r.kind === 'rest' ? 2 : 4;
    for (let n = 0, tries = 0; n < want && tries < 60; tries++) {
      const s = along[Math.floor(rnd() * along.length)]!;
      if (!free(s.x, s.y) || nearMouth(s.x, s.y) || !clearOf(s.x, s.y)) continue;
      const kind = def.decor[Math.floor(rnd() * def.decor.length)]!;
      const o = addObject(world, kind, s.x, s.y, { variant: randInt(rnd, 0, 2) });
      if (o) n++, decor.push(o.id);
    }
    if (r.kind === 'start') {
      // the way out on the far side from the first corridor, and where you arrive in the middle
      const next = centre(def.rooms[def.links.find(([a]) => a === ri)?.[1] ?? 1]!);
      const dx = Math.sign(next.x - c.x);
      const dy = dx === 0 ? Math.sign(next.y - c.y) : 0;
      let ex = c.x - dx * (Math.floor(r.w / 2) - 1);
      let ey = c.y - dy * (Math.floor(r.h / 2) - 1);
      // (a shaped room may not reach so far: as far as its floor goes)
      while (!inRoom(r, ex, ey) && (ex !== c.x || ey !== c.y)) {
        ex -= Math.sign(ex - c.x);
        ey -= Math.sign(ey - c.y);
      }
      addObject(world, 'saga_exit', ex, ey, { variant: def.wall });
      inst.exit = { x: ex, y: ey };
      inst.start = { x: c.x, y: c.y };
    }
    if (r.kind === 'rest') {
      addObject(world, 'saga_rest', c.x, c.y, { variant: 0 });
      inst.rests.push({ x: c.x, y: c.y });
    }
    if (r.kind === 'treasure') addObject(world, 'saga_chest', c.x, c.y - 1, { variant: 0 });
    if (r.kind === 'mini') inst.mini = spawnSagaMob(world, inst, def.mini, px(c.x), px(c.y), 'mini', -1).id;
    if (r.kind === 'boss') inst.boss = spawnSagaMob(world, inst, def.boss, px(c.x), px(c.y), 'boss', -1).id;
    // monster groups: at the spots the layout chose, else spread along the room's long side
    const packs = r.packs ?? [];
    packs.forEach((members, pi) => {
      const f = (pi + 1) / (packs.length + 1);
      const spot = r.spots?.[pi];
      const mx = spot ? spot.x : r.w >= r.h ? r.x + Math.round(r.w * f) : c.x;
      const my = spot ? spot.y : r.w >= r.h ? c.y : r.y + Math.round(r.h * f);
      const pack = { members: [] as number[], dead: false };
      const index = inst.packs.length;
      inst.packs.push(pack);
      members.forEach((species, mi) => {
        // the story engine's own tile for each member, else the old cross round the pack's spot
        const own = r.members?.[pi]?.[mi];
        const [ox, oy] = own ? [own.x - mx, own.y - my] : PACK_SPOTS[mi % PACK_SPOTS.length]!;
        pack.members.push(spawnSagaMob(world, inst, species, px(mx + ox), px(my + oy), 'mob', index, r.roles?.[pi]?.[mi], r.stars?.[pi]?.[mi]).id);
      });
    });
    // the story's props: fire, barricades, wreckage (nothing in the way: none of them is solid)
    for (const p of r.props ?? []) addObject(world, p.kind, p.x, p.y, { variant: p.variant });
    // the survivor: a bound target (hit its bonds to free it); `runsim.ts` keeps the lifecycle
    if (r.survivor) {
      inst.survivor = spawnSagaMob(world, inst, SURVIVOR_SPECIES, px(r.survivor.x), px(r.survivor.y), 'ice', -1).id;
      inst.mobs[inst.survivor]!.rescueTarget = true;
    }
  });
  if (terr) keepWide(world, def, inst.start, decor);
  return world;
}

/**
 * The terrain engine measured its 3-wide ways (rule 3) without the decor, which is drawn after it: where a piece of decor beside a
 * blocker or a pool narrows the way from the start to a room's middle, the pieces go, one at a time, until the way is wide again
 * (rare; every draw stays as it was, so a stop that was fine does not change).
 */
function keepWide(world: WorldState, def: SagaDungeonDef, start: { x: number; y: number }, decor: number[]): void {
  const middles = def.rooms.filter((r) => r.kind !== 'rest').map(centre);
  const solid = (x: number, y: number): boolean => {
    if (!inBounds(world, x, y) || WALL_TERRAIN.has(world.terrain[tileIndex(world, x, y)]!)) return true;
    const id = world.occupancy[`${x},${y}`];
    return id !== undefined && !!world.objects[id] && objectDef(world.objects[id]!.kind).solid;
  };
  const narrow = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (solid(x + dx, y + dy)) return true;
    return false;
  };
  const wide = (): boolean => {
    if (narrow(start.x, start.y)) return true;
    const seen = new Uint8Array(MAP_W * MAP_H);
    const q = [start.y * MAP_W + start.x];
    seen[q[0]!] = 1;
    for (let h = 0; h < q.length; h++) {
      const x = q[h]! % MAP_W;
      const y = (q[h]! / MAP_W) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        const i = ny * MAP_W + nx;
        if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H || seen[i] || narrow(nx, ny)) continue;
        seen[i] = 1;
        q.push(i);
      }
    }
    return middles.every((m) => !!seen[m.y * MAP_W + m.x]);
  };
  if (wide()) return;
  const solidDecor = decor.filter((id) => world.objects[id] && objectDef(world.objects[id]!.kind).solid);
  // the one piece in the way, if one is enough; else the pieces in the order they were drawn, until the way is wide
  for (const id of solidDecor) {
    const o = removeObject(world, id)!;
    if (wide()) return;
    world.objects[id] = o;
    for (let dy = 0; dy < objectDef(o.kind).h; dy++) for (let dx = 0; dx < objectDef(o.kind).w; dx++) world.occupancy[`${o.x + dx},${o.y + dy}`] = id;
  }
  for (const id of solidDecor) {
    removeObject(world, id);
    if (wide()) return;
  }
}

/** Where a fallen player gets up: the last rest stone someone reached, else where you came in. */
export const sagaCheckpoint = (inst: SagaInstance): { x: number; y: number } => {
  const r = inst.rests[inst.checkpoint];
  return r ? { x: r.x, y: r.y + 1 } : inst.start;
};

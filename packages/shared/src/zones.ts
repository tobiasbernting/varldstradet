// v2's open world (concept: https://claude.ai/artifact/Ej8PijRL62yrzxnDwsWhw5): each realm is one big map you walk
// through, shared by everyone in it. Zones meet where nature puts a border (a mountain pass here), and a raven roost flies
// you between the town and Midgård. The layout lives here, in code; the art only skins it (illustrated/v2/astra-brief-v2.md).
import { addObject, emptyWorld, inBounds, objectAt, tileIndex } from './map.ts';
import { mulberry32 } from './rng.ts';
import { isZoneKey, zoneKey, zoneOfKey } from './homekeys.ts';
import { spawnSagaMob } from './sagamap.ts';
import { isSolidForAnimal } from './sim.ts';
import { TILE, type Facing, type Terrain, type WorldState } from './types.ts';
import type { Change } from './protocol.ts';
import type { DungeonId, SagaInstance } from './saga.ts';

export type ZoneId = 'midgard' | 'jotunheim';

export interface ZoneDef {
  id: ZoneId;
  /** Shown when you arrive. */
  name: string;
  w: number;
  h: number;
  /** The hero levels the zone is made for (the 60 scale). */
  levels: [number, number];
  biome?: string;
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  midgard: { id: 'midgard', name: 'Midgårds strand', w: 160, h: 128, levels: [1, 5] },
  jotunheim: { id: 'jotunheim', name: 'Jotunheim', w: 128, h: 128, levels: [5, 10], biome: 'is' },
};
export const ZONE_IDS = Object.keys(ZONES) as ZoneId[];
export const isZoneId = (s: string): s is ZoneId => s in ZONES;

/** A tile and the way you face when you arrive there. */
export interface Spot {
  x: number;
  y: number;
  facing: Facing;
}

/** Where the raven sets you down in Midgård, and its roost there. */
export const MIDGARD_ARRIVAL: Spot = { x: 30, y: 117, facing: 'up' };
const MIDGARD_ROOST = { x: 32, y: 116 };
/** The mountain pass between Midgård (east) and Jotunheim (west): the row it runs along, and where each side's gate stands. */
const PASS_ROW = 70;
const MIDGARD_PASS_GATE = { x: 156, y: PASS_ROW };
const MIDGARD_FROM_PASS: Spot = { x: 154, y: PASS_ROW, facing: 'left' };
const JOTUN_PASS_ROW = 64;
const JOTUN_PASS_GATE = { x: 3, y: JOTUN_PASS_ROW };
const JOTUN_FROM_PASS: Spot = { x: 5, y: JOTUN_PASS_ROW, facing: 'right' };
/** The raven roost on Tinget's square, and where you land beside it. */
export const TOWN_ROOST = { x: 42, y: 20 };
const TOWN_FROM_ROOST: Spot = { x: 42, y: 21, facing: 'down' };
/** Midgård's village (Ylva Havsdotter's) and Draugkryptan's door, in tiles. */
export const MIDGARD_VILLAGE = { x: 52, y: 48 };
/** Ylva's torn net beside her on the plaza (2 x 1), and where a new hero first stands: Ylva and the net in view (Astra's
 * playtest: the long road from the raven's landing comes after the hero knows why they travel). */
export const YLVA_NET = { x: 50, y: 51 };
export const MIDGARD_FIRST: Spot = { x: 55, y: 55, facing: 'up' };
export const DRAUGKRYPTAN_DOOR = { x: 22, y: 30 };

/** v2: dungeons whose door stands out in a zone: the door's tile, and where you come out when you leave the dungeon. */
export const DUNGEON_DOORS: Partial<Record<DungeonId, { zone: ZoneId; door: { x: number; y: number }; out: Spot }>> = {
  draug: { zone: 'midgard', door: DRAUGKRYPTAN_DOOR, out: { x: DRAUGKRYPTAN_DOOR.x, y: DRAUGKRYPTAN_DOOR.y + 2, facing: 'down' } },
};
/** The dungeon whose door is at tile (x,y) of a zone, if any. */
export const dungeonDoorAt = (areaKey: string, x: number, y: number): DungeonId | undefined =>
  (Object.keys(DUNGEON_DOORS) as DungeonId[]).find((id) => {
    const d = DUNGEON_DOORS[id]!;
    return zoneKey(d.zone) === areaKey && d.door.x === x && d.door.y === y;
  });

/** Where a pass object (zone_pass / zone_roost) in a map takes you: the map's key and the spot, or nothing. */
export function passTarget(areaKey: string, kind: string): { key: string; spot: Spot } | undefined {
  const zone = isZoneKey(areaKey) ? zoneOfKey(areaKey) : undefined;
  if (areaKey === 'farm' && kind === 'zone_roost') return { key: zoneKey('midgard'), spot: MIDGARD_ARRIVAL };
  if (zone === 'midgard' && kind === 'zone_roost') return { key: 'farm', spot: TOWN_FROM_ROOST };
  if (zone === 'midgard' && kind === 'zone_pass') return { key: zoneKey('jotunheim'), spot: JOTUN_FROM_PASS };
  if (zone === 'jotunheim' && kind === 'zone_pass') return { key: zoneKey('midgard'), spot: MIDGARD_FROM_PASS };
  return undefined;
}

/** The name shown for a zone's key. */
export const zoneName = (key: string): string | undefined => {
  const id = zoneOfKey(key);
  return isZoneId(id) ? ZONES[id].name : undefined;
};

// ---- building a zone ----

/** A smooth hill-like value in about -1..1, from a few sine waves (deterministic, no noise tables). */
const wave = (x: number, y: number, s: number): number =>
  (Math.sin(x * 0.11 + s) + Math.sin(y * 0.13 - s * 0.7) + Math.sin((x + y) * 0.07 + s * 1.3) + Math.sin((x - y) * 0.05 + s * 2.1)) / 4;

function tools(world: WorldState, seed: number) {
  const rnd = mulberry32(seed);
  const T = world.terrain;
  const set = (x: number, y: number, t: Terrain) => {
    if (inBounds(world, x, y)) T[tileIndex(world, x, y)] = t;
  };
  const get = (x: number, y: number): Terrain | undefined => (inBounds(world, x, y) ? T[tileIndex(world, x, y)] : undefined);
  /** A road: a thick line through the points. Water on the way becomes a ford (shallow gravel). */
  const road = (pts: readonly (readonly [number, number])[], t: Terrain, r = 1) => {
    const cells: [number, number][] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[i + 1]!;
      const n = Math.ceil(Math.hypot(bx - ax, by - ay));
      for (let k = 0; k <= n; k++) {
        const cx = Math.round(ax + ((bx - ax) * k) / n);
        const cy = Math.round(ay + ((by - ay) * k) / n);
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) cells.push([cx + dx, cy + dy]);
      }
    }
    for (const [x, y] of cells) {
      const g = get(x, y);
      if (g === undefined || g === 'rock') continue;
      set(x, y, g === 'water' || g === 'gravel' ? 'gravel' : t);
    }
    return cells;
  };
  const add = (kind: string, x: number, y: number, variant?: number) => addObject(world, kind, x, y, variant !== undefined ? { variant } : {});
  /** Keeps the scatter off roads, plazas and the places in `keep`. */
  const clear = new Set<number>();
  const keep = (x: number, y: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inBounds(world, x + dx, y + dy)) clear.add(tileIndex(world, x + dx, y + dy));
  };
  const free = (x: number, y: number) => inBounds(world, x, y) && !clear.has(tileIndex(world, x, y)) && !objectAt(world, x, y);
  return { rnd, set, get, road, add, keep, free };
}

function generateMidgard(): WorldState {
  const Z = ZONES.midgard;
  const world = emptyWorld(Z.w, Z.h);
  const { rnd, set, get, road, add, keep, free } = tools(world, 31);
  const coast = (x: number) => 9 + 3 * Math.sin(x * 0.07) + 2 * Math.sin(x * 0.19 + 1);
  const ridge = (y: number) => Z.w - 16 + 2 * Math.sin(y * 0.13) + Math.sin(y * 0.31);
  const river = (y: number) => 104 + 5 * Math.sin(y * 0.09) + 2 * Math.sin(y * 0.23);
  for (let y = 0; y < Z.h; y++)
    for (let x = 0; x < Z.w; x++) {
      const c = coast(x);
      let t: Terrain = 'grass';
      if (y < c) t = 'water';
      else if (y < c + 2.5) t = 'sand';
      else if (x >= ridge(y)) t = 'rock';
      else if (Math.abs(x - river(y)) < 1.6) t = 'water';
      // the west and south edges: old rock under the forest, so the map ends in nature, not at a line
      else if (x < 3 + 2 * wave(x, y, 4) || y > Z.h - 3 - 2 * wave(x, y, 5)) t = 'rock';
      set(x, y, t);
    }
  // the pass east to Jotunheim: a cut through the ridge, the gate at its end
  for (let x = Math.floor(ridge(PASS_ROW)) - 3; x <= MIDGARD_PASS_GATE.x; x++)
    for (let dy = -1; dy <= 1; dy++) set(x, PASS_ROW + dy, 'gravel');
  // the roads: from the raven's roost to the village, a spur to the crypt, and east over the river's ford to the pass
  const V = MIDGARD_VILLAGE;
  const roads = [
    road([[MIDGARD_ARRIVAL.x, MIDGARD_ARRIVAL.y], [34, 98], [44, 74], [V.x, V.y + 4]], 'path_dirt'),
    road([[V.x - 4, V.y - 2], [36, 36], [DRAUGKRYPTAN_DOOR.x + 1, DRAUGKRYPTAN_DOOR.y + 2]], 'path_dirt', 0),
    road([[V.x + 4, V.y], [72, 56], [90, 66], [118, PASS_ROW], [MIDGARD_PASS_GATE.x - 4, PASS_ROW]], 'path_dirt'),
  ];
  for (const cells of roads) for (const [x, y] of cells) keep(x, y, 1);
  // the village: a plaza with a well, the inn, three cottages, a guard tower, torches and a rune stone
  for (let dy = -3; dy <= 3; dy++) for (let dx = -4; dx <= 4; dx++) if (Math.hypot(dx / 4, dy / 3) <= 1) set(V.x + dx, V.y + dy, 'path_stone');
  keep(V.x, V.y, 11);
  add('inn', V.x - 10, V.y - 9);
  add('hut', V.x + 3, V.y - 8);
  add('hut', V.x - 12, V.y + 3);
  add('fisher_shed', V.x + 8, V.y + 3);
  add('guard_tower', V.x + 10, V.y - 7);
  add('well', V.x + 2, V.y - 3);
  add('quest_board', V.x - 4, V.y - 4);
  add('drying_rack', V.x + 9, V.y + 7);
  add('rune_stone', V.x, V.y - 1);
  for (const [dx, dy] of [[-5, -3], [5, -3], [-5, 3], [5, 3]] as const) add('saga_torch', V.x + dx, V.y + dy, (dx + dy + 9) % 9);
  add('barrel_stack', V.x + 7, V.y - 3);
  add('mead_barrel', V.x - 7, V.y - 3);
  add('bench', V.x - 2, V.y + 4);
  // (two tiles east of Ylva's southern approach: the walk up to her from the road stays clear)
  add('bench', V.x + 4, V.y + 4);
  add('fisknat', YLVA_NET.x, YLVA_NET.y);
  // Draugkryptan's door in the north-west, gravestones around it (the dungeon comes in P3)
  const D = DRAUGKRYPTAN_DOOR;
  keep(D.x, D.y, 6);
  add('saga_gate', D.x, D.y);
  add('saga_torch', D.x - 2, D.y + 1, 3);
  add('saga_torch', D.x + 2, D.y + 1, 5);
  for (const [dx, dy] of [[-4, -2], [4, -1], [-3, 3], [5, 3], [-5, 1]] as const) add('saga_gravestone', D.x + dx, D.y + dy);
  // the raven's roost (home to the town) and the pass gate
  keep(MIDGARD_ARRIVAL.x, MIDGARD_ARRIVAL.y, 4);
  // no tree crowns over a monster camp: a crown reaches about three tiles up from its trunk, so the ground below
  // and around each camp stays open (Astra's 79aa7f6 playtest: the first beach crab hid under the canopy, #171)
  for (const c of CAMPS.midgard) keepCamp(keep, c.at);
  add('zone_roost', MIDGARD_ROOST.x, MIDGARD_ROOST.y);
  add('zone_pass', MIDGARD_PASS_GATE.x, MIDGARD_PASS_GATE.y);
  // forest and meadow: dense woods where the hills are high, flowers and tufts in the open
  for (let y = 0; y < Z.h; y++)
    for (let x = 0; x < Z.w; x++) {
      const g = get(x, y);
      if (!free(x, y)) continue;
      if (g === 'sand') {
        if (rnd() < 0.015) add('rock_small', x, y);
        continue;
      }
      if (g !== 'grass') continue;
      const wood = wave(x, y, 1.7) + 0.25 * wave(x * 3, y * 3, 9);
      const r = rnd();
      if (wood > 0.25) {
        if (r < 0.22) add('tree', x, y, Math.floor(rnd() * 3));
        else if (r < 0.34) add('tree_pine', x, y, Math.floor(rnd() * 3));
        else if (r < 0.37) add('bush', x, y);
        else if (r < 0.38) add('stump', x, y);
      } else {
        if (r < 0.006) add('tree', x, y, Math.floor(rnd() * 3));
        else if (r < 0.012) add('rock', x, y);
        else if (r < 0.02) add('bush', x, y);
        else if (r < 0.05) add('flower', x, y, Math.floor(rnd() * 4));
        else if (r < 0.1) add('grass_tuft', x, y, Math.floor(rnd() * 3));
      }
    }
  return world;
}

function generateJotunheim(): WorldState {
  const Z = ZONES.jotunheim;
  const world = emptyWorld(Z.w, Z.h);
  world.biome = Z.biome;
  const { rnd, set, get, road, add, keep, free } = tools(world, 47);
  const wall = (y: number) => 12 + 2 * Math.sin(y * 0.17) + Math.sin(y * 0.41);
  for (let y = 0; y < Z.h; y++)
    for (let x = 0; x < Z.w; x++) {
      let t: Terrain = 'snow';
      if (x < wall(y) || x > Z.w - 4 + 2 * wave(x, y, 2) || y < 3 + 2 * wave(x, y, 3) || y > Z.h - 4 + 2 * wave(x, y, 6)) t = 'rock';
      else if (Math.hypot((x - 70) / 15, (y - 38) / 9) < 1) t = 'ice';
      else if (wave(x, y, 8) > 0.55) t = 'rock';
      set(x, y, t);
    }
  // the pass from Midgård comes in from the west
  for (let x = JOTUN_PASS_GATE.x; x <= Math.ceil(wall(JOTUN_PASS_ROW)) + 3; x++) for (let dy = -1; dy <= 1; dy++) set(x, JOTUN_PASS_ROW + dy, 'gravel');
  const cells = road([[JOTUN_PASS_GATE.x + 4, JOTUN_PASS_ROW], [40, 66], [66, 74], [96, 70], [110, 82]], 'path_stone');
  for (const [x, y] of cells) keep(x, y, 1);
  keep(JOTUN_FROM_PASS.x, JOTUN_FROM_PASS.y, 3);
  for (const c of CAMPS.jotunheim) keepCamp(keep, c.at);
  add('zone_pass', JOTUN_PASS_GATE.x, JOTUN_PASS_GATE.y);
  // the giants' camp at the road's end (Utgårds borg's door comes with Raid 1)
  keep(110, 82, 5);
  for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2]] as const) add('saga_torch', 110 + dx, 82 + dy, (dx + 9) % 9);
  add('saga_frozenpillar', 108, 80);
  add('saga_frozenpillar', 112, 80);
  for (let y = 0; y < Z.h; y++)
    for (let x = 0; x < Z.w; x++) {
      if (get(x, y) !== 'snow' || !free(x, y)) continue;
      const wood = wave(x, y, 2.9);
      const r = rnd();
      if (wood > 0.2 && r < 0.3) add('tree_pine', x, y, Math.floor(rnd() * 3));
      else if (r < 0.012) add('rock', x, y);
      else if (r < 0.02) add('saga_icecrystal', x, y);
      else if (r < 0.03) add('saga_snowdrift', x, y);
    }
  return world;
}

// ---- monsters: camps that come back ----

/** Monster camps per zone: who, and roughly where (tiles). Each camp is a pack; it comes back CAMP_BACK_MS after it is beaten. */
/**
 * Each realm's monster camps. `level`: the camp's monster level (Midgård 1-5 around the village and out to the crypt,
 * Jotunheim 5-10 from the pass inwards), which sets XP and how far off they notice a hero (mobXp, mobSight).
 */
const CAMPS: Record<ZoneId, { at: [number, number]; who: string[]; level: number; back?: number; passive?: boolean }[]> = {
  midgard: [
    // wolves in the woods
    { at: [72, 92], who: ['ulv', 'ulv'], level: 3 },
    { at: [86, 38], who: ['ulv'], level: 2 },
    { at: [122, 96], who: ['ulv', 'ulv'], level: 4 },
    { at: [130, 40], who: ['ulv', 'ulv', 'ulv'], level: 4 },
    // the crab caught in Ylva's net, the first fight (it stays by the net, just west of it)
    // (back soon, so the next hero who arrives does not wait two minutes for their first fight)
    // (tangled, it never comes for anyone: a hero idling by Ylva is not drawn into fights, Astra's 4401a4b playtest)
    { at: [YLVA_NET.x - 2, YLVA_NET.y + 1], who: ['jattekrabba'], level: 1, back: 20_000, passive: true },
    // crabs on the beach
    { at: [62, 13], who: ['jattekrabba'], level: 1 },
    { at: [92, 13], who: ['jattekrabba'], level: 2 },
    { at: [132, 12], who: ['jattekrabba', 'jattekrabba'], level: 2 },
    // the dead stir round Draugkryptan
    { at: [30, 24], who: ['gravrotta', 'gravrotta'], level: 3 },
    { at: [14, 36], who: ['gravrotta', 'skelett'], level: 4 },
    { at: [34, 38], who: ['skelett', 'draugbage'], level: 5 },
  ],
  jotunheim: [
    { at: [40, 50], who: ['isvarg', 'isvarg'], level: 5 },
    { at: [60, 92], who: ['isvarg', 'isvarg', 'isvarg'], level: 6 },
    { at: [92, 40], who: ['isvarg', 'isande'], level: 7 },
    { at: [80, 58], who: ['frosttroll'], level: 7 },
    { at: [56, 30], who: ['isande', 'isande'], level: 6 },
    { at: [104, 74], who: ['rimtroll', 'frosttroll'], level: 9 },
    { at: [116, 90], who: ['bergsjatte'], level: 10 },
  ],
};
/** Keeps a camp's spot and the ground south of it (where a tree's crown would reach up over it) free of growth. */
function keepCamp(keep: (x: number, y: number, r: number) => void, at: [number, number]): void {
  keep(at[0], at[1], 2);
  keep(at[0], at[1] + 3, 2);
}
/** A realm's monster camps (where they stand, who they are): the client cuts their paintings with the realm's. */
export function zoneCamps(id: string): { x: number; y: number; who: string[] }[] {
  return (CAMPS[id as ZoneId] ?? []).map((c) => ({ x: c.at[0], y: c.at[1], who: c.who }));
}
/** How long a beaten camp stays empty. */
export const CAMP_BACK_MS = 2 * 60 * 1000;
/** Which dungeon's rules (names, looks) a zone's fights use. */
const FIGHT_RULES: Record<ZoneId, DungeonId> = { midgard: 'draug', jotunheim: 'frost' };

/** The nearest tile to (x,y) a monster can stand on and nothing stands on. */
function standable(world: WorldState, x: number, y: number): { x: number; y: number } {
  for (let r = 0; r < 12; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = x + dx;
        const ty = y + dy;
        if (inBounds(world, tx, ty) && !isSolidForAnimal(world, tx, ty) && !objectAt(world, tx, ty)) return { x: tx, y: ty };
      }
  return { x, y };
}

/** A zone's fight record (the dungeon engine's, sagasim.ts), with its camps placed and the rest spots where the fallen get up. */
function addFights(world: WorldState, id: ZoneId, rests: { x: number; y: number }[]): void {
  const inst: SagaInstance = {
    id: FIGHT_RULES[id],
    start: rests[0]!,
    exit: rests[0]!,
    rests,
    checkpoint: 0,
    gate: [],
    gateOpen: true,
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
    puzzleOpen: true,
    seq: 1,
    markHits: 0,
    mobHeals: 0,
    camps: [],
    campBackAt: {},
    campBackMs: CAMPS[id].map((c) => c.back ?? CAMP_BACK_MS),
    campPassive: CAMPS[id].map((c) => !!c.passive),
    campLevel: CAMPS[id].map((c) => c.level),
  };
  world.saga = inst;
  for (const camp of CAMPS[id]) {
    const members = camp.who.map((species, i) => {
      const a = (i / camp.who.length) * Math.PI * 2;
      const t = standable(world, Math.round(camp.at[0] + Math.cos(a) * 1.5), Math.round(camp.at[1] + Math.sin(a) * 1.5));
      return { species, x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2 };
    });
    inst.camps!.push(members);
    spawnCamp(world, inst, inst.camps!.length - 1);
  }
}

/** Puts camp `i`'s monsters (back) at their spots, as pack `i`. Returns the new animals. */
function spawnCamp(world: WorldState, inst: SagaInstance, i: number) {
  const made = inst.camps![i]!.map((m) => spawnSagaMob(world, inst, m.species, m.x, m.y, 'mob', i));
  if (inst.campPassive?.[i]) for (const a of made) inst.mobs[a.id]!.passive = true;
  const level = inst.campLevel?.[i];
  if (level !== undefined)
    for (const a of made) {
      a.level = level;
      inst.mobs[a.id]!.level = level;
    }
  inst.packs[i] = { members: made.map((a) => a.id), dead: false };
  return made;
}

/** Beaten camps come back after CAMP_BACK_MS (and not while a hero stands right on the spot). */
export function tickCamps(area: WorldState, key: string, now: number, out: Change[]): void {
  const inst = area.saga;
  if (!inst?.camps) return;
  const back = (inst.campBackAt ??= {});
  inst.packs.forEach((pack, i) => {
    if (!pack.dead) return;
    if (back[i] === undefined) {
      back[i] = now + (inst.campBackMs?.[i] ?? CAMP_BACK_MS);
      return;
    }
    if (now < back[i]!) return;
    const spot = inst.camps![i]![0]!;
    const crowded = Object.values(area.players).some((p) => p.online && Math.hypot(p.x - spot.x, p.y - spot.y) < 4 * TILE);
    if (crowded) return;
    delete back[i];
    for (const a of spawnCamp(area, inst, i)) out.push({ t: 'animal', id: a.id, animal: a, area: key });
  });
}

/** Builds a zone's map. Deterministic: every server lays the same world. */
export function generateZone(id: ZoneId): WorldState {
  const world = id === 'midgard' ? generateMidgard() : generateJotunheim();
  world.area = zoneKey(id);
  world.players = {};
  // the fallen get up at the raven's landing or in the village (Midgård), or inside the pass (Jotunheim)
  addFights(world, id, id === 'midgard' ? [MIDGARD_ARRIVAL, { x: MIDGARD_VILLAGE.x, y: MIDGARD_VILLAGE.y + 2 }, MIDGARD_FROM_PASS] : [JOTUN_FROM_PASS]);
  return world;
}

/** How far (tiles) a player sees others in a zone: the server only sends what is nearer than this. */
export const ZONE_VIEW_TILES = 40;

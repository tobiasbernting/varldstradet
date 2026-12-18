// The run generator (DESIGN.md section 2): a run is one dungeon (a chapter) as a route, a graph of stops in ten rows, up to
// three lanes wide. `generateRoute` makes the graph from a seed; `generateRun` adds the plan of every stop (rooms, packs,
// the numbers that make it a stop of a run); `buildStop` builds one stop's map with the same builder as the saga's dungeons
// (sagamap.ts), so a stop has the object kinds the client already draws: walls, gates, torches, rest stones, decor. It has the
// chapter's own look (floor, walls, light, decor, monsters); its rooms are laid out by stoplayout.ts from the chapter's kit (kits.ts).
// The väg-runor on the floor of the exit room are put there by runsim.ts when the stop is cleared.
import { hashInts, mulberry32, randInt } from './rng.ts';
import { DUNGEONS, DUNGEON_IDS, MOB_ROLES, SAGA_BOSSES, SAGA_MOBS, type DungeonId, type MobRole, type SagaDungeonDef, type SagaRoom } from './saga.ts';
import { SOLID, buildDungeon } from './sagamap.ts';
import { skinStop, varyStopPacks } from './mobpacks.ts';
import { MOB_ARCHETYPE } from './mobs.ts';
import { addObject, objectAt, removeObject } from './map.ts';
import {
  BOSS_PACKS,
  FLOCK_PACKS,
  LATT_BOSS_PACKS,
  LATT_FLOCK_PACKS,
  LATT_MINI_PACKS,
  MAX_MODIFIERS,
  AFFIXES,
  RUN_LEVELS,
  isEasy,
  MINI_PACKS,
  MODIFIERS,
  ROUTE_MINI_ROW,
  ROUTE_REST_ROW,
  ROUTE_ROWS,
  WING_HP,
  ELITE_HP,
  ELITE_PACKS,
  TREASURE_PACKS,
  PACK_ROLES,
  STAR_CHANCE,
  BIG_CHANCE,
  BIG_GENTLE,
  ELITE_ROLES,
  modifier,
  wingOf,
  type NodeKind,
  type RouteNodeSnap,
  type RunLevel,
} from './run.ts';
import { ROOM_PLANS, layoutStop, planFits, plansOf, roomSpecs, runeSlots, stopStreams, type RoomPlanId, type RunLook, type StopGeometry, type StopStreams } from './stoplayout.ts';
import { drawTerrain, specOf, type StopTerrainResult } from './stopterrain.ts';
import { TERRAIN_OPTIONS } from './terrainspecs.ts';
import type { TerrainSpec } from './terrainengine.ts';
import type { Change } from './protocol.ts';
import { KITS, type ChapterKit } from './kits.ts';
import { pickSurvivorStop, survivorMode } from './survivor.ts';
import { storySpec } from './storyspecs.ts';
export { stopStreams, ROOM_PLANS, roomSpecs, plansOf, linksOf, runeSlots, layoutLog } from './stoplayout.ts';
export type { RunLook, StopStreams, RoomPlanId, RoomSpec, StopGeometry } from './stoplayout.ts';
import { STOP_INTROS, STOP_NAMES, STORY_NAMES } from './sv.ts';
import { type Terrain, type WeatherKind, type WorldState } from './types.ts';

// ---------------------------------------------------------------------------
// The route: a graph of stops
// ---------------------------------------------------------------------------

/** A stop on the route: row 1..10, lane 0..lanes-1, its kind and the stops of the next row it leads to (by id). */
export interface RouteNode {
  id: number;
  row: number;
  lane: number;
  lanes: number;
  kind: NodeKind;
  next: number[];
}

export interface RoutePlan {
  seed: number;
  dungeon: DungeonId;
  level: RunLevel;
  /** Row-major: the ids are the indices; node 0 is the only stop of row 1 and the last node is the boss. */
  nodes: RouteNode[];
}

/** Rows with one stop only: the start, the mid-boss, the last rest and the boss. */
const SINGLE_ROWS = new Set([1, ROUTE_MINI_ROW, ROUTE_REST_ROW, ROUTE_ROWS]);
/** Rows where one lane is always a Vilosten (the safe lane), reachable from every stop of the row before. */
const SAFE_ROWS = new Set([4, 8]);

/**
 * The route of a run, deterministic from the seed (like every generator here). The hard rules (DESIGN.md section 2.1, for the
 * kinds there are in R3): row 1 a Flock, row 5 the Mellanboss, row 9 a Vilosten, row 10 the Boss; rows 2–4 and 6–8 have two or three
 * lanes; rows 4 and 8 always have a Vilosten lane that every stop before can walk to; a Vilosten also turns up now and then on rows
 * 2 and 6 (never on 3 and 7: no two in a row); every stop has a way in and a way on, so all of them can be reached from the start
 * and all of them lead to the boss.
 */
export function generateRoute(seed: number, opts: { dungeon: DungeonId; level: RunLevel }): RoutePlan {
  const rnd = mulberry32(hashInts(seed, 0x2007e, DUNGEON_IDS.indexOf(opts.dungeon)));
  const rows: RouteNode[][] = [];
  let id = 0;
  for (let row = 1; row <= ROUTE_ROWS; row++) {
    const lanes = SINGLE_ROWS.has(row) ? 1 : rnd() < 0.45 ? 3 : 2;
    const kinds: NodeKind[] = Array.from({ length: lanes }, () => 'flock');
    if (row === ROUTE_MINI_ROW) kinds[0] = 'mini';
    else if (row === ROUTE_REST_ROW) kinds[0] = 'rest';
    else if (row === ROUTE_ROWS) kinds[0] = 'boss';
    else if (SAFE_ROWS.has(row)) kinds[randInt(rnd, 0, lanes - 1)] = 'rest';
    else if ((row === 2 || row === 6) && rnd() < 0.3) kinds[randInt(rnd, 0, lanes - 1)] = 'rest';
    // the free lanes are not all fights (DESIGN.md 2.1): a Händelse, a Skatt, a Stark vakt (not before row 3 and not on the two easiest levels) or a Köpman
    if (!SINGLE_ROWS.has(row))
      kinds.forEach((k, lane) => {
        if (k !== 'flock') return;
        const roll = rnd() * 100;
        const elite = row >= 3;
        const wanted: NodeKind = roll < 18 ? 'event' : roll < 28 ? 'treasure' : roll < 40 ? (elite ? 'elite' : 'flock') : roll < 47 ? 'shop' : 'flock';
        // never two Händelser in one row, and one lane of every row is a plain fight (the party can always choose to fight, and a row is never all surprises)
        if (wanted === 'event' && kinds.includes('event')) return;
        kinds[lane] = wanted;
      });
    // (one roll for the fix, used or not, so the map does not depend on the level)
    const fixAt = rnd();
    if (!SINGLE_ROWS.has(row) && !kinds.some((k) => k === 'flock' || k === 'rest')) kinds[Math.floor(fixAt * lanes)] = 'flock';
    // (the two easiest levels have no Stark vakt: it is a plain Flock there, after everything else has been decided)
    if (isEasy(opts.level)) kinds.forEach((k, i) => { if (k === 'elite') kinds[i] = 'flock'; });
    rows.push(kinds.map((kind, lane) => ({ id: id++, row, lane, lanes, kind, next: [] })));
  }
  // a Köpman on every route, in each of the first two wings (rows 2-4 and 6-8): the party can spend what it earns
  for (const [lo, hi] of [[2, 4], [6, 8]] as const) {
    const inWing = rows.slice(lo - 1, hi).flat();
    const pickAt = rnd();
    if (inWing.some((n) => n.kind === 'shop')) continue;
    // a surprise lane makes way for it; else a fight lane in a row that keeps another fight or a Vilosten
    // (a Stark vakt counts as a Flock here, so the map is the same on every level)
    const fight = (k: NodeKind): boolean => k === 'flock' || k === 'elite';
    const surprise = inWing.filter((n) => n.kind === 'event' || n.kind === 'treasure');
    const free = inWing.filter((n) => fight(n.kind) && rows[n.row - 1]!.filter((m) => fight(m.kind) || m.kind === 'rest').length >= 2);
    const from = surprise.length ? surprise : free;
    from[Math.floor(pickAt * from.length)]!.kind = 'shop';
  }
  for (let r = 0; r + 1 < rows.length; r++) {
    const from = rows[r]!;
    const to = rows[r + 1]!;
    const pos = (n: RouteNode): number => (n.lane + 0.5) / n.lanes;
    const link = (a: RouteNode, b: RouteNode): void => {
      if (!a.next.includes(b.id)) a.next.push(b.id);
    };
    const nearest = (a: RouteNode, xs: RouteNode[]): RouteNode[] => [...xs].sort((p, q) => Math.abs(pos(p) - pos(a)) - Math.abs(pos(q) - pos(a)) || rnd() - 0.5);
    for (const a of from) {
      const near = nearest(a, to);
      link(a, near[0]!);
      if (near[1] && rnd() < 0.35) link(a, near[1]);
    }
    for (const b of to) if (!from.some((a) => a.next.includes(b.id))) link(nearest(b, from)[0]!, b);
    // the safe lane: every stop of the row before can walk to it
    if (SAFE_ROWS.has(r + 2)) for (const a of from) link(a, to.find((n) => n.kind === 'rest')!);
    for (const a of from) a.next.sort((p, q) => p - q);
  }
  return { seed, dungeon: opts.dungeon, level: opts.level, nodes: rows.flat() };
}

/** The route as the clients need it (RunSnap.route). */
export const routeSnap = (route: RoutePlan): RouteNodeSnap[] => route.nodes.map((n) => ({ id: n.id, row: n.row, lane: n.lane, lanes: n.lanes, kind: n.kind, next: [...n.next] }));

// ---------------------------------------------------------------------------
// The plan of a stop
// ---------------------------------------------------------------------------

/** One map of a run: the dungeon plan it is built from and the numbers that make it a stop. */
export interface StopPlan {
  /** The stop's id in the route. */
  node: number;
  row: number;
  kind: NodeKind;
  /** The room plan the stop's rooms are laid out in (stoplayout.ts). */
  plan: RoomPlanId;
  /** Which attempt of the stop's layout stream passed the checks (0: the first; the rest were made again). */
  attempts: number;
  /** The try of the terrain stream that passed (0: the first); left out for a plain option, which draws nothing. */
  terrainTries?: number;
  name: string;
  intro: string;
  weather: WeatherKind;
  /** The run's three rolls (the same on every stop of the run). Nothing reads them yet: the terrain, story and atmosphere engines will. */
  look: RunLook;
  def: SagaDungeonDef;
  solid: Terrain;
  /** The packs (indices in the map's packs) that must fall before the gate opens; empty when the mid-boss opens it (or nothing closes it). */
  required: number[];
  /** What opens the gate in front of the exit room (or the boss's hall). */
  gate: 'packs' | 'mini';
  /** The room (index in `def.rooms`) that holds the väg-runor (every kind but the boss's) or the boss. */
  endRoom: number;
  hpMul: number;
  /** Särdrag: bosses hit harder, a monster below a quarter health enrages, the rest of a pack hit harder for each fallen member (fraction). */
  bossDmg?: number;
  enrage?: boolean;
  grow?: number;
  dmgMul: number;
  bossMul: number;
  sight: number;
  leash: number;
}

export interface RunPlan {
  seed: number;
  /** The chapter's boss (a dungeon id; the boss is that dungeon's boss). */
  boss: DungeonId;
  replay: boolean;
  modifiers: string[];
  /** The boss's attacks that are unlocked (indices into its moves); left out: all of them. */
  moves?: number[];
  route: RoutePlan;
  /** The plan of every stop, by the stop's id. */
  stops: StopPlan[];
  /** The run blueprint's rolls: the option (0 to 2) of terrain, atmosphere and story, copied to every stop. */
  look: RunLook;
  /** The run's shuffled deck of room plans, dealt to the stops in order (no two stops in a row share a plan). */
  deck: RoomPlanId[];
}

export interface RunOptions {
  boss: DungeonId;
  /** The boss was beaten before: all attacks, and a modifier for each earlier clear. */
  replay?: boolean;
  /** How many times the starter has cleared this chapter (a replay's number of modifiers; at most 3). */
  clears?: number;
  /** Modifiers chosen by the caller instead of by the seed. */
  modifiers?: string[];
  /** 0 Lätt or 1 Vanlig (the default). The route is the same for both. */
  level?: RunLevel;
  /** The options of the starting hero's last run of this chapter: each roll is made among the two others (left out: no restriction). */
  last?: Partial<RunLook>;
  /** A kit instead of the chapter's own (tests force room shapes and a chapter's terrain options with it). */
  kit?: ChapterKit;
  /** Rolls to use instead of the seed's (tests force a terrain option with it). */
  look?: Partial<RunLook>;
}

/**
 * Tests and the dev server only: a kit and rolls every `generateRun` of the kit's own chapter without its own uses, so a whole run
 * (`startRun` makes its own plan) can be forced onto a chapter's terrain options. Set by tests and by `devTerrain`; empty in production.
 */
export const runTest: { kit?: ChapterKit; look?: Partial<RunLook> } = {};

/**
 * Development only (DEV_TELEPORT=1, `{t:'dev', a:'terrain', id}`): the next runs of terrain option `id`'s chapter (on this server, for
 * everyone) use that option, e.g. `surt-assjan`; `off` goes back to the chapters' own kits. Answers with a toast to the asker.
 */
export function devTerrain(playerId: string, id: string): Change[] {
  if (id === 'off') {
    delete runTest.kit;
    delete runTest.look;
    return [{ t: 'toast', to: playerId, text: 'Terräng: kapitlens egna' }];
  }
  // `atmosphere-0`, `-1`, `-2`: added to what is forced already (Surts smedja's runs when nothing is)
  const atmo = ['atmosphere-0', 'atmosphere-1', 'atmosphere-2'].indexOf(id);
  if (atmo >= 0) {
    runTest.kit ??= KITS.surt;
    runTest.look = { ...runTest.look, atmosphere: atmo as 0 | 1 | 2 };
    return [{ t: 'toast', to: playerId, text: `Stämning ${atmo} i nästa ${runTest.kit.id}-run` }];
  }
  // `story-camp`, `story-guard`, `story-aftermath`: the next Draugkryptan runs use that Story roll (the aftermath brings the survivor)
  const story = ['story-camp', 'story-guard', 'story-aftermath'].indexOf(id);
  if (story >= 0) {
    runTest.kit = KITS.draug;
    runTest.look = { story: story as 0 | 1 | 2 };
    return [{ t: 'toast', to: playerId, text: `Berättelse: ${STORY_NAMES.draug![story]} i nästa draug-run` }];
  }
  for (const [chapter, specs] of Object.entries(TERRAIN_OPTIONS) as [DungeonId, readonly TerrainSpec[]][]) {
    const k = specs.findIndex((s) => s.id === id);
    if (k < 0) continue;
    runTest.kit = { ...KITS[chapter], terrain: specs.map((s) => s.id) };
    runTest.look = { terrain: k as 0 | 1 | 2 };
    return [{ t: 'toast', to: playerId, text: `Terräng: ${specs[k]!.name} i nästa ${chapter}-run` }];
  }
  return [{ t: 'toast', to: playerId, text: `Okänd terräng: ${id}` }];
}

const pick = <T>(rnd: () => number, xs: readonly T[]): T => xs[Math.floor(rnd() * xs.length)]!;

/** The dungeon's monsters in three strengths (by health): the weakest, those between, the strongest. */
export function dungeonMobs(d: DungeonId): { small: string[]; medium: string[]; big: string[] } {
  const species = [...new Set(DUNGEONS[d].rooms.flatMap((r) => (r.packs ?? []).flat()))].sort((a, b) => (SAGA_MOBS[a]?.hp ?? 0) - (SAGA_MOBS[b]?.hp ?? 0));
  if (species.length <= 2) return { small: [species[0]!], medium: [species[species.length - 1]!], big: [species[species.length - 1]!] };
  return { small: [species[0]!], medium: species.slice(1, -1), big: [species[species.length - 1]!] };
}

/** A pack: `size` members out of the dungeon's monsters, one big one when asked; the later wings have fewer of the small ones. */
function pack(mobs: ReturnType<typeof dungeonMobs>, wing: number, size: number, big: boolean, rnd: () => number): string[] {
  const m: string[] = [];
  if (big) m.push(pick(rnd, mobs.big));
  while (m.length < size) {
    const smallChance = wing === 0 ? 0.5 : 0.3;
    m.push(pick(rnd, rnd() < smallChance ? mobs.small : mobs.medium));
  }
  return m;
}

/**
 * The special members of a stop's packs (DESIGN.md: Besvärjare, Skytt, Sköldbärare), by the seed: writes `roles` beside `packs` on
 * each room. Mycket lätt has none; Lätt has `perStop` in the whole stop; from Medel every pack has `perPack` (a Stark vakt at least
 * ELITE_ROLES), except that on Medel the first pack of the first stop has none. Two roles in one pack are never the same, so never two Besvärjare.
 */
export function assignRoles(rooms: SagaRoom[], rnd: () => number, level: RunLevel, kind: NodeKind, row: number): void {
  const spec = PACK_ROLES[level];
  const perPack = spec.perPack > 0 && kind === 'elite' ? Math.max(spec.perPack, ELITE_ROLES) : spec.perPack;
  const packs = rooms.flatMap((r) => (r.packs ?? []).map((members, pi) => ({ r, pi, members })));
  if (!packs.length || (perPack <= 0 && spec.perStop <= 0)) return;
  const give = (p: (typeof packs)[number], n: number): void => {
    const roles = [...MOB_ROLES];
    const free = p.members.map((_, i) => i);
    const row: (MobRole | null)[] = p.members.map(() => null);
    for (let k = 0; k < n && roles.length && free.length; k++) {
      const role = roles.splice(Math.floor(rnd() * roles.length), 1)[0]!;
      // a Skytt is a shooter and a Sköldbärare a brute where the pack has one free; else anyone
      const want = role === 'archer' ? 'shooter' : role === 'shield' ? 'brute' : undefined;
      const fits = want ? free.filter((i) => MOB_ARCHETYPE[p.members[i]!] === want) : [];
      const pool = fits.length ? fits : free;
      const at = pool[Math.floor(rnd() * pool.length)]!;
      free.splice(free.indexOf(at), 1);
      row[at] = role;
    }
    (p.r.roles ??= (p.r.packs ?? []).map((m) => m.map(() => null)))[p.pi] = row;
  };
  if (perPack > 0) {
    // (Medel: the run's very first pack teaches nothing new)
    packs.forEach((p, k) => {
      if (!(level === 2 && row === 1 && k === 0)) give(p, perPack);
    });
    return;
  }
  const pool = packs.length > 1 && row === 1 ? packs.slice(1) : [...packs];
  for (let k = 0; k < spec.perStop && pool.length; k++) give(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!, 1);
}

/**
 * Stjärnmonster: writes `stars` beside `packs`: by the level's chance a pack gets one starred member (one or two stars), never a
 * member with a role, never in the run's first stop. Dice of its own.
 */
export function assignStars(rooms: SagaRoom[], rnd: () => number, level: RunLevel, row: number): void {
  const [one, two] = STAR_CHANCE[level];
  if (row <= 1 || one + two <= 0) return;
  for (const r of rooms) {
    (r.packs ?? []).forEach((members, pi) => {
      const roll = rnd();
      const at = rnd();
      const stars: 0 | 1 | 2 = roll < two ? 2 : roll < two + one ? 1 : 0;
      const free = members.map((_, i) => i).filter((i) => !r.roles?.[pi]?.[i]);
      if (!stars || !free.length) return;
      const row: (0 | 1 | 2)[] = members.map(() => 0);
      row[free[Math.floor(at * free.length)]!] = stars;
      (r.stars ??= (r.packs ?? []).map((m) => m.map(() => 0 as const)))[pi] = row;
    });
  }
}

/** Chooses the modifiers of a run: the caller's, or one more for every earlier clear (up to three), by the seed. */
function pickModifiers(rnd: () => number, opts: RunOptions): string[] {
  if (opts.modifiers) return opts.modifiers.filter((id) => !!modifier(id)).slice(0, MAX_MODIFIERS);
  const n = opts.replay ? Math.min(MAX_MODIFIERS, Math.max(1, opts.clears ?? 1)) : 0;
  const pool = MODIFIERS.map((m) => m.id);
  const out: string[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!);
  return out;
}

/** The attacks of the chapter's boss that are unlocked: all on a replay, else one of the later ones is left out. */
function pickMoves(rnd: () => number, boss: DungeonId, replay: boolean): number[] | undefined {
  const moves = SAGA_BOSSES[DUNGEONS[boss].boss]!.moves;
  if (replay || moves.length < 3) return undefined;
  const keep = new Set([0]);
  const kick = moves.findIndex((m) => m.interrupt);
  if (kick >= 0) keep.add(kick);
  const lockable = moves.map((_, i) => i).filter((i) => !keep.has(i));
  const locked = pick(rnd, lockable);
  return moves.map((_, i) => i).filter((i) => i !== locked);
}

/** Salt of the stream that rolls a run's look; a stream of its own, so no draw of `generateRun` or `planStop` moves. */
const LOOK_SALT = 0x100c;
const LOOK_KEYS = ['terrain', 'atmosphere', 'story'] as const;

/**
 * The run's three options, from the seed (and the chapter, so two chapters on one seed differ). Each is one of 0, 1 and 2, never
 * the one in `last` (the starting hero's last run of the chapter) when that is given: it is drawn among the two others.
 */
export function rollLook(seed: number, boss: DungeonId, last?: Partial<RunLook>): RunLook {
  const rnd = mulberry32(hashInts(seed, LOOK_SALT, DUNGEON_IDS.indexOf(boss)));
  const look = { terrain: 0, atmosphere: 0, story: 0 } as RunLook;
  for (const k of LOOK_KEYS) {
    const from = ([0, 1, 2] as const).filter((o) => o !== last?.[k]);
    // (one draw per roll whether or not it is restricted, so the three rolls stay independent of each other)
    look[k] = from[Math.floor(rnd() * from.length)]!;
  }
  return look;
}

/**
 * The draw that used to pick a Flock's biome template (seven of them) from `planStop`'s main stream, between the two flips and the
 * first pack count. Flock, Stark vakt and Skatt made it; the other kinds never did. The templates are gone, but the draw is still
 * made (its result is ignored), or the main stream shifts by one and the pack counts, pack sizes and big monsters of every existing
 * seed change (packcounts.test.ts pins them).
 */
export function drawLegacyTemplate(rnd: () => number, kind: NodeKind): void {
  if (kind === 'elite' || kind === 'treasure' || kind === 'flock') rnd();
}

/** The plan of one stop. `look` is the run's rolls; `streams` (default: from the seed and `look`) are the generator streams; `plan` is the room plan it is laid out in. */
export function planStop(
  seed: number,
  node: RouteNode,
  boss: DungeonId,
  mods: string[],
  level: RunLevel,
  look: RunLook = { terrain: 0, atmosphere: 0, story: 0 },
  streams: StopStreams = stopStreams(seed, node.id, look),
  plan: RoomPlanId = plansOf(node.kind, false)[0]!,
  kit: ChapterKit = KITS[boss],
  survivor = false,
): StopPlan {
  const rnd = mulberry32(hashInts(seed, node.id, 0x20ae));
  // (the two flips of the old layouts and the template pick are still drawn, so the pack counts of every seed stay what they were)
  rnd();
  rnd();
  const mod = mods.map((id) => modifier(id)!);
  const extra = mod.reduce((n, m) => n + (m.extra ?? 0), 0);
  const d = DUNGEONS[boss];
  const mobs = dungeonMobs(boss);
  const wing = wingOf(node.row);
  const members = (lo: number, hi: number, big: boolean): string[] => pack(mobs, wing, Math.min(6, randInt(rnd, lo, hi) + extra), big, rnd);
  const n = (range: readonly number[]): number => randInt(rnd, range[0]!, range[1]!);
  drawLegacyTemplate(rnd, node.kind);
  const guard = mod.some((m) => m.guard);
  const story = storySpec(boss, look.story);
  const specs = roomSpecs(node.kind, guard);
  const required: number[] = [];
  let packIndex = 0;
  // a big monster (a brute) in a pack: by the wing's chance on every level (half as often on Mycket lätt); always in a Stark vakt
  // (never in the first two rows: those show two slots, so the newcomers are met a stop at a time; the big ones' mates come with them)
  const bigChance = node.kind === 'elite' ? 1 : node.row <= 2 ? 0 : (BIG_CHANCE[Math.min(wing, BIG_CHANCE.length - 1)] ?? 0) * (level === 0 ? BIG_GENTLE : 1);
  // the packs of every room, from the table of the room's slot (the rooms are placed afterwards, from the layout stream)
  const packRoom = (count: number, size: readonly number[]): string[][] => {
    const packs = Array.from({ length: count }, () => members(size[0]!, size[1]!, bigChance > 0 && rnd() < bigChance));
    for (let k = 0; k < count; k++) required.push(packIndex + k);
    packIndex += count;
    return packs;
  };
  // the pack tables: the range of packs in a room (by its slot) and the size of each pack
  const table = isEasy(level) ? LATT_FLOCK_PACKS : FLOCK_PACKS;
  const spec = node.kind === 'elite' ? ELITE_PACKS : node.kind === 'treasure' ? TREASURE_PACKS : table[Math.min(wing, table.length - 1)]!;
  const mp = isEasy(level) ? LATT_MINI_PACKS : MINI_PACKS;
  const bp = isEasy(level) ? LATT_BOSS_PACKS : BOSS_PACKS;
  const slots = { a: spec.a, b: spec.b, mini: mp.count, boss: bp.count };
  const sizes = { a: spec.size, b: spec.size, mini: mp.size, boss: bp.size };
  const roomPacks = specs.map((r) => (r.pack ? packRoom(n(slots[r.pack]), sizes[r.pack]) : undefined));
  // the geometry (stoplayout.ts): rooms, outlines, corridors, landmark and pack spots, from the stop's layout stream, with the packs
  // standing as the Story roll says (and the run's survivor kneeling in an aftermath, PR 6); then the terrain
  // option's ground on it (stopterrain.ts), from the terrain stream. When no try of the terrain stream fits the rooms, the next attempt
  // of the layout stream lays them out again (rule 6.3: no fallback layout)
  const tspec = specOf(kit, look);
  const packSizes = roomPacks.map((p) => (p ?? []).map((m) => m.length));
  let geo: StopGeometry;
  let terrain: StopTerrainResult | null | undefined;
  for (let from = 0; ; ) {
    geo = layoutStop({ kind: node.kind, guard, plan, seed, node: node.id, boss, kit, landmark: kit.landmarks[(node.row - 1) % kit.landmarks.length]!, packs: packSizes, streams, from, story: { rule: story.rule, option: story.option, kit: story.kit }, survivor: survivor && story.rule === 'aftermath' && survivorMode(boss, look.story) === 'generic' });
    terrain = drawTerrain({ spec: tspec, kind: node.kind, seed, node: node.id, look, streams, geo, packs: packSizes, layoutAttempt: geo.attempts });
    if (terrain !== null) break;
    from = geo.attempts + 1;
  }
  const { links, endRoom, gate } = geo;
  const rooms: SagaRoom[] = geo.rooms.map(({ pack: _pack, noPacks, ...r }, i) => ({ ...r, ...(roomPacks[i] ? { packs: roomPacks[i] } : noPacks ? { packs: [] } : {}) }));
  // (the packs before a mid-boss are not what opens the gate behind it)
  if (gate === 'mini') required.length = 0;
  // which species fill the slots (each one's original or its mate), with dice of their own (mobpacks.ts)
  varyStopPacks(rooms, { seed, node: node.id, row: node.row, bulk: [...mobs.small, ...mobs.medium] });
  // the special pack monsters, from a stream of their own (so the rooms and packs of a seed are what they were)
  assignRoles(rooms, mulberry32(hashInts(seed, node.id, 0x401e)), level, node.kind, node.row);
  assignStars(rooms, mulberry32(hashInts(seed, node.id, 0x57a2)), level, node.row);
  const def: SagaDungeonDef = { ...d, rooms, links, paths: geo.paths, ...(terrain ? { terrain: terrain.terrain } : {}) };
  const fog = mod.some((m) => m.fog);
  return {
    node: node.id,
    row: node.row,
    kind: node.kind,
    plan: geo.plan,
    attempts: geo.attempts,
    ...(terrain ? { terrainTries: terrain.tries } : {}),
    name: node.kind === 'boss' ? d.name : STOP_NAMES[node.kind]!,
    intro: node.kind === 'boss' ? d.intro : STOP_INTROS[node.kind]!,
    weather: fog ? 'fog' : 'cloudy',
    look,
    def,
    solid: SOLID[boss],
    required,
    gate,
    endRoom,
    hpMul: (WING_HP[wing] ?? 1) * (node.kind === 'elite' ? ELITE_HP : 1) * mod.reduce((m, x) => m * (x.hpMul ?? 1) * (x.packHp ?? 1), 1),
    dmgMul: mod.reduce((m, x) => m * (x.dmgMul ?? 1), 1),
    bossMul: (node.kind === 'boss' ? mod.reduce((m, x) => m * (x.hpMul ?? 1), 1) : 1) * (node.kind === 'boss' || node.kind === 'mini' ? mod.reduce((m, x) => m * (x.bossHp ?? 1), 1) : 1),
    ...(mod.some((m) => m.bossDmg) ? { bossDmg: mod.reduce((m, x) => m * (x.bossDmg ?? 1), 1) } : {}),
    ...(mod.some((m) => m.enrage) ? { enrage: true } : {}),
    ...(mod.some((m) => m.grow) ? { grow: mod.reduce((m, x) => m + (x.grow ?? 0), 0) } : {}),
    sight: mod.reduce((m, x) => m * (x.sight ?? 1), 1),
    leash: mod.reduce((s, x) => s + (x.leash ?? 0), 0),
  };
}

/** The run's deck of room plans: the seven in an order of the seed's own (a stream of its own, so nothing else moves). */
export function dealDeck(seed: number, boss: DungeonId): RoomPlanId[] {
  const rnd = mulberry32(hashInts(seed, 0xdec4, DUNGEON_IDS.indexOf(boss)));
  const deck = [...ROOM_PLANS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/**
 * Plans every stop of the route in order, dealing each its room plan from the deck: the next plan of the deck that fits the stop's rooms
 * and is not the plan of any stop that leads to it (rule 7: no two stops in a row share a plan), going round the deck again when it runs out.
 */
export function dealStops(route: RoutePlan, deck: readonly RoomPlanId[], guard: boolean, boss: DungeonId, kit: ChapterKit, plan: (n: RouteNode, p: RoomPlanId) => StopPlan): StopPlan[] {
  const stops: StopPlan[] = [];
  const before = route.nodes.map(() => [] as number[]);
  for (const n of route.nodes) for (const m of n.next) before[m]!.push(n.id);
  const fits = new Map<string, boolean>();
  let at = 0;
  // the boss behind a guard room has two or three plans that fit its four big rooms: the stops that lead to it leave the first of them alone
  const bossNode = route.nodes.find((n) => n.kind === 'boss');
  const reserve = guard && bossNode ? deck.find((p) => plansOf('boss', true).includes(p) && planFits('boss', true, p, boss, kit)) : undefined;
  for (const n of route.nodes) {
    const g = n.kind === 'boss' && guard;
    const ok = (p: RoomPlanId): boolean => {
      const k = `${n.kind}:${g}:${p}`;
      if (!fits.has(k)) fits.set(k, plansOf(n.kind, g).includes(p) && planFits(n.kind, g, p, boss, kit));
      return fits.get(k)!;
    };
    const used = new Set(before[n.id]!.map((id) => stops[id]!.plan));
    let chosen: RoomPlanId | undefined;
    for (let j = 0; j < deck.length && !chosen; j++) {
      const p = deck[(at + j) % deck.length]!;
      if (ok(p) && !used.has(p) && !(reserve && p === reserve && bossNode && n.next.includes(bossNode.id))) {
        chosen = p;
        at = (at + j + 1) % deck.length;
      }
    }
    stops.push(plan(n, chosen ?? deck.find(ok) ?? deck[0]!));
  }
  return stops;
}

/** A run's whole plan, from a seed: deterministic, so the same seed gives the same run. */
export function generateRun(seed: number, opts: RunOptions): RunPlan {
  const rnd = mulberry32(hashInts(seed, 0x7a11));
  const modifiers = pickModifiers(rnd, opts);
  // the särdrag of Svår and Extrem, by the seed (after the replay's modifiers, so those stay as they were)
  if (!opts.modifiers) {
    const pool = AFFIXES.map((m) => m.id);
    const n = RUN_LEVELS[opts.level ?? 2].affixes;
    for (let i = 0; i < n && pool.length; i++) modifiers.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]!);
  }
  const replay = !!opts.replay;
  const route = generateRoute(seed, { dungeon: opts.boss, level: opts.level ?? 1 });
  const forced = runTest.kit?.id === opts.boss;
  const look = { ...rollLook(seed, opts.boss, opts.last), ...(opts.look ?? (forced ? runTest.look : undefined)) };
  const kit = opts.kit ?? (forced ? runTest.kit : undefined) ?? KITS[opts.boss];
  const guard = modifiers.some((id) => modifier(id)?.guard);
  const deck = dealDeck(seed, opts.boss);
  const survivorStop = pickSurvivorStop(seed, route.nodes);
  const stops = dealStops(route, deck, guard, opts.boss, kit, (n, plan) => planStop(seed, n, opts.boss, modifiers, route.level, look, stopStreams(seed, n.id, look), plan, kit, n.id === survivorStop));
  const moves = pickMoves(rnd, opts.boss, replay);
  return { seed, boss: opts.boss, replay, modifiers, ...(moves ? { moves } : {}), route, stops, look, deck };
}

/** The first dungeon a player has not cleared: the chapter's boss for a run. Null when every dungeon is cleared. */
export function chapterBoss(cleared: readonly DungeonId[]): DungeonId | null {
  return DUNGEON_IDS.find((id) => !cleared.includes(id)) ?? null;
}

/** Builds the map of stop `node` of the plan as a world with its monsters; `key` is its area key. */
export function buildStop(plan: RunPlan, node: number, key: string): WorldState {
  const z = plan.stops[node]!;
  const rnd = mulberry32(hashInts(plan.seed, node, 0xdec0));
  const world = buildDungeon(z.def, rnd, z.solid, key);
  const inst = world.saga!;
  skinStop(world, plan.seed, node);
  // the dungeon's way out is gone (a run is left with `leave`); the way on is the väg-runor of the exit room
  const old = objectAt(world, inst.exit.x, inst.exit.y);
  if (old?.kind === 'saga_exit') removeObject(world, old.id);
  if (z.kind !== 'boss') {
    const r = z.def.rooms[z.endRoom]!;
    inst.exit = { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
  }
  return world;
}

/**
 * Puts a väg-runa (`run_exit`) on the floor of the exit room for each stop the next row leads to, side by side along the
 * room's long side: returns them with the stop each leads to. The variant of the object is the kind of the stop it leads to.
 */
export function placeRunes(world: WorldState, z: StopPlan, route: RoutePlan, nextIds: readonly number[]): { node: number; kind: NodeKind; x: number; y: number; id: number }[] {
  const r = z.def.rooms[z.endRoom]!;
  const out: { node: number; kind: NodeKind; x: number; y: number; id: number }[] = [];
  const slots = runeSlots(r, nextIds.length);
  nextIds.forEach((nid, i) => {
    const { x, y } = slots[i]!;
    const kind = route.nodes[nid]!.kind;
    const o = addObject(world, 'run_exit', x, y, { variant: NODE_KIND_CODE[kind] });
    if (o) out.push({ node: nid, kind, x, y, id: o.id });
  });
  return out;
}

/** The variant of a väg-runa object: which stop's picture it carries. */
export const NODE_KIND_CODE: Record<NodeKind, number> = { flock: 0, rest: 1, mini: 2, boss: 3, shop: 4, event: 5, treasure: 6, elite: 7 };

/** Public information about mandatory packs only. Never roll or inspect event outcomes. */
export function routePreview(stop: StopPlan): { groups: number; monsters: number } {
  const packs = stop.def.rooms.flatMap((room) => room.packs ?? []);
  return { groups: stop.required.length, monsters: stop.required.reduce((sum, i) => sum + packs[i]!.length, 0) };
}

// The terrain of a generated stop (plans/06-dungeon-layouts.md 6.3 and 6.4 PR 4): builds the engine's grid from a laid-out stop (its
// rooms, corridors, spawn, runes, rest stones, gate, pack spots, landmark), draws the stop's terrain option on it with the TERRAIN
// stream, and checks the result. A try that leaves a feature out or breaks a rule is made again from the next draw of the terrain
// stream (a counter, so a seed always ends on the same try); when every try of a layout fails, `planStop` takes the next attempt of
// the layout stream. There is no fallback. A feature that no room of the stop can take at all (the engine's `no room`) is left out of
// that stop: a river that does not fit a small stop's rooms does not run through it. A base kit's option is `plain` and costs nothing: no grid is built.
import { hashInts, mulberry32 } from './rng.ts';
import { MAP_H, MAP_W } from './types.ts';
import type { NodeKind } from './run.ts';
import { carve } from './sagamap.ts';
import { inRoom, roomCentre } from './roomshape.ts';
import { applyTerrain, checkTerrain, PLAIN_TERRAIN, type StopTerrain, type TerrainGrid, type TerrainResult, type TerrainSpec, type TPoint } from './terrainengine.ts';
import { terrainSpec } from './terrainspecs.ts';
import { TERRAIN_SALT, runeSlots, type RunLook, type StopGeometry, type StopStreams } from './stoplayout.ts';
import type { ChapterKit } from './kits.ts';

/** Draws of the terrain stream a layout gets before the next layout attempt is taken. */
export const TERRAIN_TRIES = 6;

/** The spec of a stop's terrain option: the kit's own option, or `plain` (a base kit: no hazard, nothing drawn). */
export function specOf(kit: ChapterKit, look: RunLook): TerrainSpec {
  const name = kit.terrain[look.terrain];
  return name === undefined || name === 'plain' ? PLAIN_TERRAIN : terrainSpec(kit.id, look.terrain);
}

export const isPlain = (spec: TerrainSpec): boolean => !spec.bands?.length && !spec.pools?.length && !spec.blockers?.length && !spec.patches?.length;

/** Offsets of a pack's members round its spot (the dungeon builder's `PACK_SPOTS`). */
const MEMBER_OFFSETS: [number, number][] = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2]];

/** The engine's view of a laid-out stop. `packs[room]` are the sizes of the room's packs. */
export function terrainGrid(geo: StopGeometry, kind: NodeKind, packs: number[][]): TerrainGrid {
  const carved = carve({ rooms: geo.rooms, links: geo.links, paths: geo.paths });
  const floor = Array.from(carved.floor, (f) => f > 0);
  const corridor = Array.from(carved.corridor, (c) => c > 0);
  const rooms = geo.rooms.map((r) => {
    const mask: boolean[] | undefined = r.shape && r.shape !== 'rect' ? Array.from({ length: r.w * r.h }, (_, k) => inRoom(r, r.x + (k % r.w), r.y + Math.floor(k / r.w))) : undefined;
    return { x: r.x, y: r.y, w: r.w, h: r.h, kind: r.kind, ...(mask ? { mask } : {}), ...(r.kind === 'mini' || r.kind === 'boss' ? { keepOpen: true } : {}) };
  });
  // the way in and out of a room: the corridor tiles that touch it
  const mouths: TPoint[] = [];
  for (let k = 0; k < carved.floor.length; k++) {
    if (carved.floor[k] !== 2) continue;
    const x = k % MAP_W;
    const y = Math.floor(k / MAP_W);
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => carved.roomOf[(y + dy!) * MAP_W + x + dx!]! >= 0)) mouths.push({ x, y });
  }
  const start = geo.rooms.findIndex((r) => r.kind === 'start');
  const exit = geo.rooms[geo.endRoom]!;
  const runes = kind === 'boss' ? [] : [1, 2, 3].flatMap((n) => runeSlots(exit, n));
  const rests = geo.rooms.filter((r) => r.kind === 'rest').map((r) => roomCentre(r));
  const targets: TPoint[] = [];
  const members: TPoint[] = [];
  geo.rooms.forEach((r, i) => {
    if (r.kind !== 'rest' && i !== start) targets.push(roomCentre(r));
    // (the story engine's own tiles for each member where it placed them; otherwise round the pack's spot)
    if (r.members?.length) for (const pm of r.members) members.push(...pm);
    // the story's props and the survivor keep their ground too (no lava under a camp fire)
    for (const pr of r.props ?? []) members.push({ x: pr.x, y: pr.y });
    if (r.survivor) members.push(r.survivor);
    else (r.spots ?? []).forEach((s, pi) => {
      for (let m = 0; m < (packs[i]?.[pi] ?? 1); m++) {
        const [ox, oy] = MEMBER_OFFSETS[m % MEMBER_OFFSETS.length]!;
        members.push({ x: s.x + ox, y: s.y + oy });
      }
    });
  });
  // the gate: the corridor tiles that touch the gated room
  const gates: TPoint[] = [];
  geo.links.forEach(([, b], li) => {
    if (!geo.rooms[b]!.gated) return;
    for (const k of carved.corridorTiles[li]!) {
      const x = k % MAP_W;
      const y = Math.floor(k / MAP_W);
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => carved.roomOf[(y + dy!) * MAP_W + x + dx!] === b)) gates.push({ x, y });
    }
  });
  const solidTiles: TPoint[] = [];
  for (const r of geo.rooms) if (r.landmark) for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) solidTiles.push({ x: r.landmark.x + dx, y: r.landmark.y + dy });
  // a rest stone stands on its tile too (the dungeon builder puts it on the room's middle)
  solidTiles.push(...rests);
  return { w: MAP_W, h: MAP_H, floor, corridor, rooms, mouths, spawn: roomCentre(geo.rooms[start]!), runes, rests, gates, targets, members, solidTiles };
}

/** What the terrain stage of the stops has needed so far (for the tests and tuning): tries per stop, layouts given up, and why a try failed. */
export const terrainLog: { stops: number; tries: Record<number, number>; layoutsGivenUp: number; reasons: Record<string, number> } = { stops: 0, tries: {}, layoutsGivenUp: 0, reasons: {} };

export interface StopTerrainResult {
  terrain: StopTerrain;
  /** The try of the layout's terrain draws that passed (0: the first). */
  tries: number;
  /** The engine's own account of the passing try: draws used. */
  draws: number;
}

/**
 * The terrain of a laid-out stop from the terrain stream of `layoutAttempt` (the first layout attempt reads the stop's own stream, the
 * later ones streams salted with the attempt): the first try of up to TERRAIN_TRIES that places everything and passes the checks.
 * Returns null when none does (the caller then lays the stop out again); `plain` options return an empty terrain at once.
 */
export function drawTerrain(inp: { spec: TerrainSpec; kind: NodeKind; seed: number; node: number; look: RunLook; streams: StopStreams; geo: StopGeometry; packs: number[][]; layoutAttempt: number }): StopTerrainResult | null | undefined {
  if (isPlain(inp.spec)) return undefined;
  const grid = terrainGrid(inp.geo, inp.kind, inp.packs);
  for (let t = 0; t < TERRAIN_TRIES; t++) {
    const rnd = inp.layoutAttempt === 0 && t === 0 ? inp.streams.terrain : mulberry32(hashInts(inp.seed, inp.node, TERRAIN_SALT, inp.look.terrain, inp.layoutAttempt * 64 + t));
    const res: TerrainResult = applyTerrain(grid, inp.spec, rnd);
    // a feature no room of this stop can take ('no room': too small or too crowded, whatever is drawn) is left out of this stop; any
    // other failure is a bad draw, and the try is made again
    const bad = res.failures.filter((f) => f.reason !== 'no room');
    const why = bad.length ? `failed: ${bad[0]!.feature} ${bad[0]!.reason}` : checkTerrain(grid, res)[0];
    if (!why) {
      terrainLog.stops++;
      terrainLog.tries[t] = (terrainLog.tries[t] ?? 0) + 1;
      return { terrain: { tiles: res.tiles, bridges: res.bridges, blockers: res.blockers }, tries: t, draws: res.attempts.total };
    }
    const k = `${inp.spec.id}: ${why.replace(/[0-9]+/g, '#')}`;
    terrainLog.reasons[k] = (terrainLog.reasons[k] ?? 0) + 1;
  }
  terrainLog.layoutsGivenUp++;
  return null;
}

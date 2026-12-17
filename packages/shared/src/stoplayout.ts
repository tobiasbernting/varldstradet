// The geometry of a stop (plans/06-dungeon-layouts.md): which rooms it has, where, how they are linked, which room is the exit and
// what opens the gate before it. Pure functions of the stop's kind and the few dice `planStop` has drawn (the flip, the biome
// template); no random stream of its own, so the draws of `planStop` stay in the order they always had. `planStop` (runmap.ts)
// walks the rooms in order and fills each room's packs from the table named by its `pack` slot.
import { hashInts, mulberry32 } from './rng.ts';
import { MAP_H, MAP_W } from './types.ts';
import type { SagaRoomKind } from './saga.ts';
import { BOSS_STOP, MINI_STOP, REST_STOP, ZONE_TEMPLATES, type NodeKind, type RunBiome, type ZoneRoom } from './run.ts';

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

/** The streams of one stop's new generator (PR 3 onward): none of them is read yet, and none of them moves a draw of `planStop`. */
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

/**
 * Which pack table range fills a room: `a` and `b` are the first and second room of packs of a Flock, a Stark vakt or a Skatt
 * (`spec.a`, `spec.b`); `mini` and `boss` are the one room of packs before the Mellanboss's and the boss's hall.
 */
export type PackSlot = 'a' | 'b' | 'mini' | 'boss';

/** One room of a stop's layout, in the order its packs are filled. */
export interface LayoutRoom extends Rect {
  kind: SagaRoomKind;
  /** The pack table range that fills this room (left out: no packs drawn for it). */
  pack?: PackSlot;
  /** The room holds an explicit empty list of packs (a camp's glade), not none at all. */
  noPacks?: true;
  /** The way into the room is closed by the gate. */
  gated?: true;
}

export interface StopGeometry {
  rooms: LayoutRoom[];
  links: [number, number][];
  /** The room (index in `rooms`) that holds the väg-runor, or the boss. */
  endRoom: number;
  /** What opens the gate in front of the exit room. */
  gate: 'packs' | 'mini';
  /** The biome template of a Flock-like stop. */
  layout?: RunBiome;
}

export interface LayoutInput {
  kind: NodeKind;
  /** The stop's mirroring (drawn by `planStop`). */
  flipX: boolean;
  flipY: boolean;
  /** The template a Flock, a Stark vakt or a Skatt is laid out in (drawn by `planStop`; unused by the other kinds). */
  biome: RunBiome;
  /** The dungeon's own mid-boss and boss halls (their sizes). */
  miniHall: { w: number; h: number };
  bossHall: { w: number; h: number };
  /** The replay modifier `vakten`: the mid-boss guards the boss's hall. */
  guard: boolean;
  /** The stop's new streams (layout, terrain, story). Not read until the new generator (PR 3); the geometry still draws nothing itself. */
  streams?: StopStreams;
}

/** Mirrors a room left-right and/or top-bottom on the 64 × 64 map. */
export function flip(r: Rect, fx: boolean, fy: boolean): Rect {
  return { x: fx ? MAP_W - r.x - r.w : r.x, y: fy ? MAP_H - r.y - r.h : r.y, w: r.w, h: r.h };
}

/** Drops optional rooms of a template: the children of a dropped room are tied to its parent. */
export function dropRooms(rooms: ZoneRoom[], links: [number, number][], drop: number[]): { rooms: ZoneRoom[]; links: [number, number][]; newIndex: number[] } {
  let ls = links.map((l) => [...l] as [number, number]);
  for (const d of drop) {
    const parent = ls.find(([, c]) => c === d)?.[0];
    ls = ls.filter(([, c]) => c !== d).map(([p, c]) => [p === d && parent !== undefined ? parent : p, c] as [number, number]);
  }
  const newIndex: number[] = [];
  const kept: ZoneRoom[] = [];
  rooms.forEach((r, i) => {
    if (drop.includes(i)) newIndex.push(-1);
    else {
      newIndex.push(kept.length);
      kept.push(r);
    }
  });
  return { rooms: kept, links: ls.map(([p, c]) => [newIndex[p]!, newIndex[c]!] as [number, number]), newIndex };
}

/** The rooms, links, exit room and gate of one stop, in the room order `planStop` fills packs in. */
export function layoutStop(inp: LayoutInput): StopGeometry {
  const at = (r: Rect): Rect => flip(r, inp.flipX, inp.flipY);
  switch (inp.kind) {
    case 'elite':
    case 'treasure':
    case 'flock': {
      // start, the two rooms of packs and the exit room of one of the seven biome templates (the rest stone and the side room go)
      const t = ZONE_TEMPLATES[inp.biome];
      const cut = dropRooms(t.rooms as ZoneRoom[], t.links, [3, 5]);
      const rooms: LayoutRoom[] = [];
      let endRoom = 0;
      let order = 0;
      cut.rooms.forEach((r, i) => {
        const f = at(r);
        if (r.role === 'start') rooms.push({ ...f, kind: 'start' });
        else if (r.role === 'pack') rooms.push({ ...f, kind: 'pack', pack: order++ === 0 ? 'a' : 'b' });
        else if (r.role === 'exit') {
          rooms.push({ ...f, kind: 'pack', gated: true });
          endRoom = i;
        }
      });
      return { rooms, links: cut.links, endRoom, gate: 'packs', layout: t.biome };
    }
    case 'rest':
      return {
        rooms: [{ ...at(REST_STOP.start), kind: 'start' }, { ...at(REST_STOP.rest), kind: 'rest' }, { ...at(REST_STOP.exit), kind: 'pack' }],
        links: [[0, 1], [1, 2]],
        endRoom: 2,
        gate: 'packs',
      };
    case 'shop':
    case 'event':
      // a camp: start, a glade in the middle (no stone, no packs) and the exit room; nobody fights here
      return {
        rooms: [{ ...at(REST_STOP.start), kind: 'start' }, { ...at(REST_STOP.rest), kind: 'pack', noPacks: true }, { ...at(REST_STOP.exit), kind: 'pack' }],
        links: [[0, 1], [1, 2]],
        endRoom: 2,
        gate: 'packs',
      };
    case 'mini':
      return {
        rooms: [
          { ...at(MINI_STOP.start), kind: 'start' },
          { ...at(MINI_STOP.pack), kind: 'pack', pack: 'mini' },
          { ...at({ x: MINI_STOP.hall.x, y: MINI_STOP.hall.y, w: inp.miniHall.w, h: inp.miniHall.h }), kind: 'mini' },
          { ...at(MINI_STOP.exit), kind: 'pack', gated: true },
        ],
        links: [[0, 1], [1, 2], [2, 3]],
        endRoom: 3,
        gate: 'mini',
      };
    case 'boss': {
      const rooms: LayoutRoom[] = [{ ...at(BOSS_STOP.start), kind: 'start' }, { ...at(BOSS_STOP.pack), kind: 'pack', pack: 'boss' }];
      const links: [number, number][] = [[0, 1]];
      if (inp.guard) {
        rooms.push({ ...at(BOSS_STOP.guard), kind: 'mini' });
        links.push([1, 2]);
      }
      const hallAt = { x: BOSS_STOP.hall.x, y: BOSS_STOP.hall.y, w: Math.min(inp.bossHall.w, BOSS_STOP.hall.w), h: Math.min(inp.bossHall.h, BOSS_STOP.hall.h) };
      links.push([inp.guard ? 2 : 1, rooms.length]);
      const endRoom = rooms.length;
      rooms.push({ ...at(hallAt), kind: 'boss', gated: true });
      return { rooms, links, endRoom, gate: inp.guard ? 'mini' : 'packs' };
    }
  }
}

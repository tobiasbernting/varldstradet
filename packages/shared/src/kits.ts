// The chapter kits (plans/06-dungeon-layouts.md 6.2 and 6.4): what a chapter's stops are made of, as data. Until a chapter has a kit of its
// own it runs on a BASE KIT built from what `DUNGEONS` already has: floor, wall look, decor, ambient light, the mid-boss and boss halls.
// A base kit builds rectangular rooms, has one terrain option ("plain": no hazard) and one generic landmark (`landmark_base_<id>`,
// drawn in packages/art/src/dungeonkit.ts). It is the simplest content the generator runs on, not a way back to the old layouts.
import { DUNGEONS, DUNGEON_IDS, type DungeonId } from './saga.ts';
import type { RoomShape } from './roomshape.ts';
import type { Terrain } from './types.ts';

export interface ChapterKit {
  id: DungeonId;
  floor: Terrain;
  bossFloor: Terrain;
  /** The look of the walls (the `saga_wall` variant). */
  wall: number;
  /** The colour of the light (the client's lighting reads it). */
  ambient: [number, number, number];
  /** Object kinds put along the walls. */
  decor: string[];
  /** The mid-boss's and the boss's own halls (width and height). */
  miniHall: { w: number; h: number };
  bossHall: { w: number; h: number };
  /** The outlines the chapter's rooms may have. A base kit builds rectangles only. */
  shapes: readonly RoomShape[];
  /** The hazard's three states. A base kit has the one without a hazard. */
  terrain: readonly string[];
  /** The chapter's landmarks (object kinds of 4 × 4 tiles), shown one after the other through a run. */
  landmarks: readonly string[];
}

/** The object kind of a chapter's generic landmark. */
export const baseLandmark = (id: DungeonId): string => `landmark_base_${id}`;

/** The base kit of a chapter, from its dungeon's data. */
export function baseKit(id: DungeonId): ChapterKit {
  const d = DUNGEONS[id];
  const hall = (kind: 'mini' | 'boss'): { w: number; h: number } => {
    const r = d.rooms.find((q) => q.kind === kind)!;
    return { w: r.w, h: r.h };
  };
  return {
    id,
    floor: d.floor,
    bossFloor: d.bossFloor,
    wall: d.wall,
    ambient: d.ambient,
    decor: d.decor,
    miniHall: hall('mini'),
    bossHall: hall('boss'),
    shapes: ['rect'],
    terrain: ['plain'],
    landmarks: [baseLandmark(id)],
  };
}

/** The kit of every run chapter. Each chapter's own kit replaces its base kit in its own PR. */
export const KITS: Record<DungeonId, ChapterKit> = Object.fromEntries(DUNGEON_IDS.map((id) => [id, baseKit(id)])) as Record<DungeonId, ChapterKit>;

/**
 * Rule 5: the least open floor (walkable tiles inside the rectangle) of a Mellanboss's hall and of the boss's hall, per dungeon, as the
 * first generator gave it (measured over seeds 1-200 at run levels 0 and 2). A hall of any generator may not be smaller.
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

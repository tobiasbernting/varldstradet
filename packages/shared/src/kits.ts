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

/** A chapter's own kit (plan 6.5): its room outlines, its three terrain options (the ids in `terrainspecs.ts`) and its two landmarks. */
const own = (id: DungeonId, shapes: RoomShape[], terrain: [string, string, string], landmarks: [string, string]): ChapterKit => ({ ...baseKit(id), shapes, terrain, landmarks });

/**
 * Surts smedja's own kit (plan 6.5, PR 5): halls, octagons and cross halls; its three terrain options (Glödande ässjan, Den kallnade
 * smedjan, Det rasade gjuteriet, `terrainspecs.ts`); Stora ässjan and Smedjejätten as landmarks. Its story props are the `prop_*_surt`
 * ones (`storyspecs.ts`).
 */
// (the terrain ids are written out: kits.ts stays free of the terrain modules; a test checks they are TERRAIN_OPTIONS' own)
export const SURT_KIT: ChapterKit = own('surt', ['rect', 'octagon', 'cross'], ['surt-assjan', 'surt-kallnade', 'surt-gjuteriet'], ['landmark_surt_forge', 'landmark_surt_giant']);

/** The kit of every run chapter: each its own (plan 6.5; Surts smedja first in PR 5, the other eight in Phase B). */
export const KITS: Record<DungeonId, ChapterKit> = {
  draug: own('draug', ['rect', 'cross', 'octagon'], ['draug-sovande', 'draug-oversvamma', 'draug-rasade'], ['landmark_draug_throne', 'landmark_draug_guardian']),
  frost: own('frost', ['oval', 'cave', 'octagon'], ['frost-snodrivor', 'frost-blankisen', 'frost-isgrottorna'], ['landmark_frost_giant', 'landmark_frost_heart']),
  surt: SURT_KIT,
  hel: own('hel', ['oval', 'cave', 'rect'], ['hel-gjoll', 'hel-klyftstigen', 'hel-bengarden'], ['landmark_hel_stones', 'landmark_hel_tree']),
  dvarg: own('dvarg', ['rect', 'gallery'], ['dvarg-guldadern', 'dvarg-oversvamma', 'dvarg-rasgruvan'], ['landmark_dvarg_king', 'landmark_dvarg_vein']),
  orm: own('orm', ['octagon', 'oval', 'rect'], ['orm-hogvatten', 'orm-lagvatten', 'orm-korallen'], ['landmark_orm_skull', 'landmark_orm_shrine']),
  alv: own('alv', ['cave', 'oval', 'rect'], ['alv-fullmanen', 'alv-spindelnatet', 'alv-rotvirket'], ['landmark_alv_mother', 'landmark_alv_ring']),
  fenrir: own('fenrir', ['rect', 'cave', 'octagon'], ['fenrir-storm', 'fenrir-frusna', 'fenrir-rasbranter'], ['landmark_fenrir_wolf', 'landmark_fenrir_anchor']),
  loke: own('loke', ['octagon', 'rect', 'oval'], ['loke-regnbagen', 'loke-spegelsalen', 'loke-stjarnfallet'], ['landmark_loke_pillars', 'landmark_loke_prism']),
};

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

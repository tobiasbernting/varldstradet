// The chapters' terrain options as data for the terrain engine (plans/06-dungeon-layouts.md 6.5). Surts smedja is written out in
// full; the other chapters' options are first sketches that PR 8-15 tune. Blocker object kinds follow the art's names (`blocker_*`,
// `vent_surt`); the ones that are drawn are registered in data.ts (`READY_BLOCKERS`), and only a spec made of those may be active
// (`specReady`). A kit of a later chapter needs its blockers drawn first. A base kit uses PLAIN_TERRAIN.
import type { DungeonId } from './saga.ts';
import { OBJECTS } from './data.ts';
import { PLAIN_TERRAIN, type TerrainSpec } from './terrainengine.ts';

/** Every object kind a spec stands as a blocker. */
export const blockerKinds = (spec: TerrainSpec): string[] => (spec.blockers ?? []).flatMap((b) => (Array.isArray(b.object) ? b.object : [b.object]));
/** A spec whose blockers all exist as objects (art drawn and registered): the only kind a kit may use. */
export const specReady = (spec: TerrainSpec): boolean => blockerKinds(spec).every((k) => k in OBJECTS);

/** Glödande ässjan: lava channels with iron bridges. */
export const GLODANDE_ASSJAN: TerrainSpec = {
  id: 'surt-assjan',
  name: 'Glödande ässjan',
  bands: [{ kind: 'lava', scope: 'map', count: [1, 2], width: [2, 3], axis: 'any', wobble: 1, bridge: { look: 'iron' }, crossings: [1, 2] }],
  pools: [{ kind: 'lava', count: [0, 2], radius: [2, 2] }],
};

/** Den kallnade smedjan: walkable crust over the floor, hot vents in the rooms. */
export const KALLNADE_SMEDJAN: TerrainSpec = {
  id: 'surt-kallnade',
  name: 'Den kallnade smedjan',
  patches: [{ terrain: 'crust', coverage: [0.25, 0.45], blobs: [2, 4] }],
  blockers: [{ object: 'vent_surt', size: 1, perRoom: [1, 3], spacing: 3, minRoomArea: 60 }],
};

/** Det rasade gjuteriet: two narrow cracks, rock spires (the fallen rock) in the rooms. */
export const RASADE_GJUTERIET: TerrainSpec = {
  id: 'surt-gjuteriet',
  name: 'Det rasade gjuteriet',
  bands: [{ kind: 'chasm', scope: 'map', count: [2, 2], width: [2, 2], axis: 'any', wobble: 1, bridge: { look: 'stone' } }],
  blockers: [{ object: 'blocker_spire', size: 1, perRoom: [1, 3], spacing: 3, minRoomArea: 80 }],
};

const pillars = (object: string, n: [number, number], size: 1 | 2 = 1): TerrainSpec['blockers'] => [{ object, size, perRoom: n, spacing: 3, minRoomArea: 60 }];

/** Three options per chapter; chapter 4 does not exist. Everything but Surts smedja is a sketch. */
export const TERRAIN_OPTIONS: Record<DungeonId, readonly [TerrainSpec, TerrainSpec, TerrainSpec]> = {
  draug: [
    { id: 'draug-sovande', name: 'Sovande kryptan', blockers: pillars('blocker_pillar', [3, 6]) },
    { id: 'draug-oversvamma', name: 'Den översvämmade kryptan', bands: [{ kind: 'water', scope: 'map', axis: 'any', count: [1, 1], width: [2, 3], wobble: 1, bridge: { look: 'stone' } }], pools: [{ kind: 'water', count: [1, 3], radius: [2, 2] }] },
    { id: 'draug-rasade', name: 'Den rasade kryptan', blockers: pillars('blocker_rockfall', [1, 3], 2) },
  ],
  frost: [
    { id: 'frost-snodrivor', name: 'Snödrivorna', patches: [{ terrain: 'snow', coverage: [0.3, 0.5], blobs: [2, 4] }] },
    { id: 'frost-blankisen', name: 'Blankisen', patches: [{ terrain: 'ice', coverage: [0.35, 0.6], blobs: [1, 3] }] },
    { id: 'frost-isgrottorna', name: 'Isgrottorna', bands: [{ kind: 'chasm', scope: 'room', count: [1, 2], width: [2, 2], wobble: 1, bridge: { look: 'stone' } }], blockers: pillars('saga_icecrystal', [1, 3]) },
  ],
  surt: [GLODANDE_ASSJAN, KALLNADE_SMEDJAN, RASADE_GJUTERIET],
  hel: [
    { id: 'hel-gjoll', name: 'Gjöll svämmar över', bands: [{ kind: 'water', scope: 'room', count: [1, 1], width: [2, 2], wobble: 1, bridge: { look: 'bone' } }] },
    { id: 'hel-klyftstigen', name: 'Klyftstigen', bands: [{ kind: 'chasm', scope: 'room', count: [1, 1], width: [2, 2], wobble: 2, bridge: { look: 'bone' } }] },
    { id: 'hel-bengarden', name: 'Bengården', patches: [{ terrain: 'gravel', coverage: [0.2, 0.4] }], blockers: pillars('saga_gravestone', [2, 4]) },
  ],
  dvarg: [
    { id: 'dvarg-guldadern', name: 'Guldådern', patches: [{ terrain: 'gravel', coverage: [0.1, 0.25] }] },
    { id: 'dvarg-oversvamma', name: 'Den översvämmade gruvan', bands: [{ kind: 'water', scope: 'map', axis: 'any', count: [1, 2], width: [2, 3], wobble: 1, bridge: { look: 'wood' } }] },
    { id: 'dvarg-rasgruvan', name: 'Rasgruvan', blockers: [{ object: 'blocker_rockfall', size: 2, perRoom: [0, 2], spacing: 2, minRoomArea: 60 }, { object: 'blocker_beam', size: 1, perRoom: [1, 2], spacing: 2, minRoomArea: 60 }] },
  ],
  orm: [
    { id: 'orm-hogvatten', name: 'Högvatten', bands: [{ kind: 'water', scope: 'map', axis: 'any', count: [2, 2], width: [2, 3], wobble: 1, bridge: { look: 'stone' } }], pools: [{ kind: 'water', count: [1, 3], radius: [2, 2] }] },
    { id: 'orm-lagvatten', name: 'Lågvatten', patches: [{ terrain: 'sand', coverage: [0.4, 0.7], blobs: [2, 4] }] },
    { id: 'orm-korallen', name: 'Korallväxten', blockers: pillars('blocker_coral', [3, 6]) },
  ],
  alv: [
    { id: 'alv-fullmanen', name: 'Fullmånen', pools: [{ kind: 'water', count: [1, 3], radius: [2, 3] }] },
    { id: 'alv-spindelnatet', name: 'Spindelnätet', blockers: pillars('blocker_tree', [2, 4]), patches: [{ terrain: 'moss', coverage: [0.2, 0.4] }] },
    { id: 'alv-rotvirket', name: 'Rotvirket', blockers: pillars('blocker_tree', [4, 7]) },
  ],
  fenrir: [
    { id: 'fenrir-storm', name: 'Stormklyftan', bands: [{ kind: 'chasm', scope: 'room', count: [1, 1], width: [2, 2], wobble: 0, bridge: { look: 'iron', width: 3 } }] },
    { id: 'fenrir-frusna', name: 'Den frusna klyftan', bands: [{ kind: 'chasm', scope: 'map', axis: 'any', count: [1, 1], width: [2, 2], wobble: 1, bridge: { look: 'stone' } }], patches: [{ terrain: 'ice', coverage: [0.2, 0.4] }] },
    { id: 'fenrir-rasbranter', name: 'Rasbranterna', bands: [{ kind: 'chasm', scope: 'map', axis: 'any', count: [2, 2], width: [2, 3], wobble: 1, bridge: { look: 'stone' } }], blockers: pillars('blocker_rockfall', [1, 2], 2) },
  ],
  loke: [
    { id: 'loke-regnbagen', name: 'Regnbågen', bands: [{ kind: 'space', scope: 'room', count: [1, 1], width: [2, 2], wobble: 0, bridge: { look: 'rainbow' } }] },
    { id: 'loke-spegelsalen', name: 'Spegelsalen', blockers: pillars('blocker_mirror', [2, 4]) },
    { id: 'loke-stjarnfallet', name: 'Stjärnfallet', pools: [{ kind: 'space', count: [2, 4], radius: [2, 2] }] },
  ],
};

/** A chapter's terrain option (0, 1 or 2); `plain` is what a base kit uses. */
export const terrainSpec = (dungeon: DungeonId, option: 0 | 1 | 2 | 'plain'): TerrainSpec => (option === 'plain' ? PLAIN_TERRAIN : TERRAIN_OPTIONS[dungeon][option]);

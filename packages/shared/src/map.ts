import { NPCS, objectDef } from './data.ts';
import type { MapSize, Terrain, WorldObject, WorldState } from './types.ts';
import { MAP_H, MAP_W, key } from './types.ts';

/** A map's width and height in tiles (64 unless the map says otherwise). */
export const mapW = (m: MapSize): number => m.w ?? MAP_W;
export const mapH = (m: MapSize): number => m.h ?? MAP_H;
/** Is (x, y) a tile of this map? */
export const inBounds = (m: MapSize, x: number, y: number): boolean => x >= 0 && y >= 0 && x < mapW(m) && y < mapH(m);
/** Index of tile (x, y) in this map's terrain array (rows of mapW tiles). */
export const tileIndex = (m: MapSize, x: number, y: number): number => y * mapW(m) + x;

/** The spot new characters appear at (tile coords): the square of Tinget vid Asken, before the färdport. */
export const SPAWN = { x: 32, y: 22 };

/** Add an object to the world, registering its footprint. Returns null if blocked. */
export function addObject(
  world: WorldState,
  kind: string,
  x: number,
  y: number,
  extra: Partial<WorldObject> = {},
): WorldObject | null {
  const def = objectDef(kind);
  for (let dy = 0; dy < def.h; dy++)
    for (let dx = 0; dx < def.w; dx++) {
      const tx = x + dx;
      const ty = y + dy;
      if (!inBounds(world, tx, ty)) return null;
      if (world.occupancy[key(tx, ty)] !== undefined) return null;
      if (world.terrain[tileIndex(world, tx, ty)] === 'water') return null;
    }
  const id = world.nextId++;
  const obj: WorldObject = { id, kind, x, y, ...extra };
  world.objects[id] = obj;
  for (let dy = 0; dy < def.h; dy++)
    for (let dx = 0; dx < def.w; dx++) world.occupancy[key(x + dx, y + dy)] = id;
  return obj;
}

export function removeObject(world: WorldState, id: number): WorldObject | undefined {
  const obj = world.objects[id];
  if (!obj) return undefined;
  const def = objectDef(obj.kind);
  for (let dy = 0; dy < def.h; dy++)
    for (let dx = 0; dx < def.w; dx++) delete world.occupancy[key(obj.x + dx, obj.y + dy)];
  delete world.objects[id];
  return obj;
}

export const objectAt = (world: WorldState, x: number, y: number): WorldObject | undefined => {
  const id = world.occupancy[key(x, y)];
  return id === undefined ? undefined : world.objects[id];
};

/** Rebuild occupancy from objects (after loading from DB). */
export function rebuildOccupancy(world: WorldState): void {
  world.occupancy = {};
  for (const obj of Object.values(world.objects)) {
    const def = objectDef(obj.kind);
    for (let dy = 0; dy < def.h; dy++)
      for (let dx = 0; dx < def.w; dx++) world.occupancy[key(obj.x + dx, obj.y + dy)] = obj.id;
  }
}

/** The lobby's house door: stepping onto it asks whose house to go into (see house.ts). Players' houses are their own maps. */
export const HOUSE_DOOR = { x: 10, y: 8 };
export const isHouseDoor = (tx: number, ty: number): boolean => tx === HOUSE_DOOR.x && ty === HOUSE_DOOR.y;

/** A blank map of grass; any size other than 64×64 is written on the map. */
export function emptyWorld(w = MAP_W, h = MAP_H): WorldState {
  const world: WorldState = {
    quests: [],
    questsDay: 0,
    npcs: {},
    day: 1,
    timeMs: 2 * 60 * 1000, // start mid-morning
    terrain: new Array<Terrain>(w * h).fill('grass'),
    objects: {},
    occupancy: {},
    animals: {},
    drops: {},
    players: {},
    nextId: 1,
    seasonOverride: null,
  };
  if (w !== MAP_W || h !== MAP_H) {
    world.w = w;
    world.h = h;
  }
  return world;
}


/** Clears the tiles the lobby's villagers stand on (and one around) so they are reachable. Idempotent. */
export function ensureNpcSpots(world: WorldState): void {
  for (const n of Object.values(NPCS)) {
    if (n.area && n.area !== 'farm') continue;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = n.x + dx;
        const y = n.y + dy;
        if (!inBounds(world, x, y)) continue;
        const o = objectAt(world, x, y);
        const d = o ? objectDef(o.kind) : undefined;
        if (o && d && d.solid && !d.interact && !d.houses && o.kind !== 'house' && o.kind !== 'house_small') removeObject(world, o.id);
        if (world.terrain[tileIndex(world, x, y)] === 'water') world.terrain[tileIndex(world, x, y)] = 'sand';
      }
  }
}

// Tinget vid Asken and a hero's holme (DESIGN.md 7.5): the town on Yggdrasil's roots, which is the lobby (the root
// world, 'farm'), and one home islet, both floating in Ginnungagap ('void').
import { NPCS } from './data.ts';
import { SPAWN, addObject, emptyWorld, ensureNpcSpots, inBounds, mapH, mapW, objectAt, rebuildOccupancy, removeObject, tileIndex } from './map.ts';
import { mulberry32, randInt } from './rng.ts';
import { TILE } from './types.ts';
import { HOLME_BIFROST_TOP, TOWN_BIFROST_END, holmeKey } from './homekeys.ts';
import { DUNGEON_IDS } from './saga.ts';
import { TOWN_ROOST } from './zones.ts';
import type { DungeonId } from './saga.ts';
import type { Terrain, WorldState } from './types.ts';

/**
 * The nine root doors at the foot of the trunk (art/tinget.ts askTrunk), one per dungeon in DUNGEON_IDS order. Door i's
 * middle is `ROOT_DOOR_DX(i)` tiles right of the trunk's corner; heroes gather on the row just below the trunk.
 */
const ROOT_DOOR_DX = (i: number): number => (42 + 36 * i) / 16;
/** How near (tiles) a hero must stand to a door's step to count as gathered there. */
export const ROOT_DOOR_REACH = 1.1;
const trunkOf = (world: WorldState) => Object.values(world.objects).find((o) => o.kind === 'ask_trunk');
/** The step before a dungeon's root door, in tiles (its middle), if the map has the trunk. */
export function rootDoorSpot(world: WorldState, dungeon: DungeonId): { x: number; y: number } | undefined {
  const t = trunkOf(world);
  const i = DUNGEON_IDS.indexOf(dungeon);
  return t && i >= 0 ? { x: t.x + ROOT_DOOR_DX(i), y: t.y + 15.5 } : undefined;
}
/** The dungeon whose root door the point (pixels) stands before, if any. */
export function rootDoorNear(world: WorldState, px: number, py: number): DungeonId | undefined {
  for (const id of DUNGEON_IDS) {
    const s = rootDoorSpot(world, id);
    if (s && Math.hypot(px / TILE - s.x, py / TILE - s.y) <= ROOT_DOOR_REACH) return id;
  }
  return undefined;
}
/** The door a tap on the trunk's foot means (tile coordinates), if any. */
export function rootDoorTapped(world: WorldState, tx: number, ty: number): DungeonId | undefined {
  const t = trunkOf(world);
  if (!t || ty < t.y + 11 || ty > t.y + 15) return undefined;
  return DUNGEON_IDS.find((_, i) => Math.abs(tx + 0.5 - (t.x + ROOT_DOOR_DX(i))) <= 1.1);
}

/** Hides the villagers (a holme has none). */
export function hideNpcs(): void {
  for (const n of Object.values(NPCS)) {
    n.x = 0;
    n.y = 0;
    n.routine = [{ at: 0, x: 0, y: 0 }];
  }
}

function kit(world: WorldState, seed: number) {
  const rnd = mulberry32(seed);
  const T = world.terrain;
  T.fill('void');
  const set = (x: number, y: number, t: Terrain) => {
    if (inBounds(world, x, y)) T[tileIndex(world, x, y)] = t;
  };
  const get = (x: number, y: number): Terrain => (inBounds(world, x, y) ? T[tileIndex(world, x, y)]! : 'void');
  // a rough outline, so an islet is never a clean ellipse
  const wobble = (x: number, y: number) => (Math.sin(x * 1.7 + y * 0.9) + Math.sin(x * 0.6 - y * 1.3) + Math.sin(x * 2.3 + y * 2.1)) / 3;
  const islet = (cx: number, cy: number, rx: number, ry: number, t: Terrain = 'grass') => {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
      for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) if (Math.hypot((x - cx) / rx, (y - cy) / ry) < 1 + 0.14 * wobble(x, y)) set(x, y, t);
  };
  const box = (x0: number, y0: number, x1: number, y1: number, t: Terrain) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, t);
  };
  /**
   * A straight bridge, `w` wide, over the void. It never paints over ground, except that a step of the bridge that is
   * partly over void is laid full width (over the ragged grass of a rim), so the planks never jog.
   */
  const bridge = (x0: number, y0: number, x1: number, y1: number, t: Terrain = 'floor_wood', w = 2) => {
    const vertical = x0 === x1;
    const a0 = vertical ? Math.min(y0, y1) : Math.min(x0, x1);
    const a1 = vertical ? Math.max(y0, y1) : Math.max(x0, x1);
    for (let a = a0; a <= a1; a++) {
      const step = Array.from({ length: w }, (_, i) => (vertical ? [x0 + i, a] : [a, y0 + i]) as [number, number]);
      if (!step.some(([x, y]) => get(x, y) === 'void')) continue;
      for (const [x, y] of step) if (get(x, y) === 'void' || get(x, y) === 'grass') set(x, y, t);
    }
  };
  const add = (k: string, x: number, y: number, v?: number) => addObject(world, k, x, y, v === undefined ? {} : { variant: v });
  /** Fill one-tile holes in the void and trim one-tile spurs of grass, so a rim reads as a clean edge. */
  const tidy = () => {
    // bridges don't count, or the void beside a bridge would fill in and swallow it
    const land = (x: number, y: number) => !['void', 'floor_wood', 'bifrost'].includes(get(x, y));
    const isBridge = (x: number, y: number) => get(x, y) === 'floor_wood' || get(x, y) === 'bifrost';
    const nearBridge = (x: number, y: number) => isBridge(x - 1, y) || isBridge(x + 1, y) || isBridge(x, y - 1) || isBridge(x, y + 1);
    const around = (x: number, y: number) => +land(x - 1, y) + +land(x + 1, y) + +land(x, y - 1) + +land(x, y + 1);
    for (let pass = 0; pass < 2; pass++)
      for (let y = 0; y < mapH(world); y++)
        for (let x = 0; x < mapW(world); x++) {
          const t = get(x, y);
          if (t === 'void' && around(x, y) >= 3) set(x, y, 'grass');
          // (a spur that a bridge lands on stays)
          else if (t === 'grass' && around(x, y) <= 1 && !objectAt(world, x, y) && !nearBridge(x, y)) set(x, y, 'void');
        }
  };
  /** Tufts and flowers on the grass, glowing mushrooms and stones along the rims. */
  const dress = (density = 1) => {
    tidy();
    for (let y = 0; y < mapH(world); y++)
      for (let x = 0; x < mapW(world); x++) {
        if (objectAt(world, x, y) || get(x, y) !== 'grass') continue;
        const rim = get(x - 1, y) === 'void' || get(x + 1, y) === 'void' || get(x, y + 1) === 'void' || get(x, y - 1) === 'void';
        if (rim && rnd() < 0.1 * density) add(rnd() < 0.6 ? 'saga_glowshroom' : 'rock_small', x, y);
        else if (rnd() < 0.06 * density) add('grass_tuft', x, y, randInt(rnd, 0, 2));
        else if (rnd() < 0.03 * density) add('flower', x, y, randInt(rnd, 0, 3));
      }
  };
  return { set, islet, box, bridge, add, dress };
}

/** The town: the trunk's foot and its nine doors in the north, the square, four islets round it, Bifrost south. */
export function generateTown(seed = 7): WorldState {
  const world = emptyWorld();
  const K = kit(world, seed);
  const { set, islet, box, bridge, add } = K;
  // the great root islet and the square on it
  islet(32, 22, 21, 11);
  box(18, 13, 46, 17, 'grass');
  for (let y = 15; y <= 30; y++)
    for (let x = 18; x <= 46; x++) {
      const d = Math.hypot((x - 32) / 14, (y - 22) / 8.5);
      if (d < 1) set(x, y, 'path_stone');
      else if (d < 1.12) set(x, y, 'gravel');
    }
  box(19, 15, 45, 16, 'path_stone');
  // Völvans holme (west), Sagahallen (east), Långelden (south-west), Smedjan (south-east)
  islet(7, 22, 6, 5);
  islet(57, 21, 6, 6);
  islet(15, 41, 6, 4.5);
  islet(48, 41, 7, 4.5);
  // a strait of void between the square's islet and the two side holmes, so they read as islets of their own
  box(11, 10, 12, 32, 'void');
  box(50, 10, 51, 32, 'void');
  bridge(11, 21, 12, 21);
  bridge(50, 21, 51, 21);
  bridge(15, 26, 15, 38);
  bridge(47, 26, 47, 38);
  bridge(31, 30, 31, TOWN_BIFROST_END, 'bifrost', 3);
  // the trunk, the färdport before its doors, the sagaträd's shoot on the square, Budkavlen
  add('ask_trunk', 21, 0);
  add('fardport', 31, 19);
  add('yggdrasil', 27, 24);
  add('party_board', 37, 24);
  for (const [x, y] of [[22, 17], [42, 17], [20, 26], [44, 26], [26, 29], [38, 29]] as const) add('saga_torch', x, y, (x + y) % 9);
  for (const [x, y, v] of [[24, 23, 0], [40, 23, 1], [28, 28, 2], [36, 28, 0]] as const) add('banner_pole', x, y, v);
  // Völvans holme: Kämpastenen, rune pillars, candles, Hugin's perch
  add('saga_stone', 8, 21);
  add('saga_runepillar', 4, 19);
  add('saga_runepillar', 10, 25);
  add('saga_candles', 5, 23, 0);
  add('saga_candles', 9, 19, 1);
  add('raven_perch', 6, 19);
  // Sagahallen and Minnesstenarna: a stone and the trophy for every boss
  add('saga_hall', 54, 18);
  ['draugkung', 'rimturs', 'surt', 'hel', 'fafner', 'jormungand', 'nattmara', 'fenrisulven', 'loke'].forEach((b, i) => {
    const x = 53 + (i % 3) * 3;
    const y = 21 + Math.floor(i / 3) * 2;
    add('rune_stone', x, y);
    add('trophy_' + b, x + 1, y, 0); // (syncMemorials: the best level anyone has won it on)
  });
  // Smedjan: an open forge
  add('saga_anvil', 48, 40);
  add('saga_brazier', 45, 39);
  add('saga_brazier', 51, 39);
  add('weapon_rack', 51, 42);
  add('gear_stand', 44, 42);
  add('barrel_stack', 53, 41);
  // Långelden
  add('saga_brazier', 15, 40);
  add('bench', 12, 41);
  add('bench', 17, 41);
  add('bench', 14, 43);
  add('mead_barrel', 19, 40);
  add('drinking_horn', 11, 39);
  // the way to the holmar
  add('yard_gate', 32, 34);
  // v2: the raven roost that flies you out into Midgård (zones.ts)
  add('zone_roost', TOWN_ROOST.x, TOWN_ROOST.y);
  K.dress();
  return world;
}

/** Sagastigen on a holme: the keepsake of each chapter that has one, and the plinth it stands on (two rows east of the yard). */
export const SAGASTIGEN: readonly { item: string; x: number; y: number }[] = ['solruna', 'hels_lykta', 'dvargstaty', 'ormtand', 'alvlykta', 'fenrislanka', 'bifrostbit'].map((item, i) => ({
  item,
  x: 35 + (i % 4) * 2,
  y: 38 + Math.floor(i / 4) * 3,
}));

/** Builds the lobby: Tinget vid Asken, where everyone meets between runs. Deterministic for a given seed. */
export function generateWorld(seed = 7): WorldState {
  const world = generateTown(seed);
  ensureNpcSpots(world);
  return world;
}

/**
 * A lobby saved before the town (the old homestead, no void) is laid again as Tinget vid Asken, once: terrain, objects
 * and drops are the town's; the heroes and pets that were there stand on the square. Ids go on from the save's, so no
 * stored row is reused. Returns whether anything changed.
 */
export function relayLobby(world: WorldState): boolean {
  if (world.terrain.includes('void')) return false;
  const town = generateWorld();
  world.terrain = town.terrain;
  world.objects = {};
  world.drops = {};
  for (const o of Object.values(town.objects).sort((a, b) => a.id - b.id)) {
    const { id: _id, kind, x, y, ...rest } = o;
    addObject(world, kind, x, y, rest);
  }
  const at = (i: number) => ({ x: (SPAWN.x + (i % 5) - 2) * TILE + TILE / 2, y: (SPAWN.y + Math.floor(i / 5)) * TILE + TILE / 2 });
  let i = 0;
  for (const p of Object.values(world.players)) {
    if ((p.area ?? 'farm') !== 'farm') continue;
    Object.assign(p, at(i++ % 15));
    p.moving = false;
  }
  for (const a of Object.values(world.animals)) {
    const owner = a.owner ? world.players[a.owner] : undefined;
    const spot = owner && (owner.area ?? 'farm') === 'farm' ? { x: owner.x, y: owner.y + 3 } : at(i++ % 15);
    Object.assign(a, spot, { moving: false });
    delete a.tx;
    delete a.ty;
  }
  rebuildOccupancy(world);
  return true;
}

/** One hero's holme: the longhouse, wardrobe, kennel, the sagaträd cutting, Sagastigen, Grinden and its bridge. */
/**
 * A holme. With `ownerId` it is that hero's own (area `holme:<id>`): the yard as it starts, the Sagastigen plates dark until
 * the keepsakes are won. Without, the greybox shown as the lobby (LOBBY_PREVIEW=holme), dressed with sample loot.
 */
export function generateHolme(seed = 11, ownerId?: string): WorldState {
  const world = emptyWorld();
  if (ownerId) world.area = holmeKey(ownerId);
  const sample = !ownerId;
  const K = kit(world, seed);
  const { set, islet, box, bridge, add } = K;
  islet(32, 36, 13, 10);
  // Bifrost comes in from the north (you keep walking the way you came), through Grinden and down the path to the yard
  bridge(31, HOLME_BIFROST_TOP, 31, 28, 'bifrost', 3);
  box(31, 28, 33, 37, 'path_dirt');
  add('yard_gate', 32, 28);
  // the longhouse, its door to the south onto a stone yard (HOLME_DOOR in holme.ts is the step in front of it)
  add('longhouse', 22, 33);
  box(20, 35, 30, 37, 'path_stone');
  add('raven_perch', 20, 34);
  add('mead_barrel', 29, 34);
  add('sea_chest', 36, 32);
  add('hound_hut', 39, 33);
  if (sample) {
    // the owner's loot can stand outside too
    add('gear_stand', 21, 39);
    add('viking_shield', 22, 41);
    add('trophy_draugkung', 41, 35, 3);
    add('trophy_rimturs', 42, 35, 1);
  }
  // the cutting of Asken on a little stone floor
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]] as const) set(26 + dx, 41 + dy, 'path_stone');
  add('yggdrasil', 26, 41, 2);
  // Sagastigen: a plinth per chapter, its keepsake once won (four in the preview), a dark rune plate until then (holme.ts)
  SAGASTIGEN.forEach(({ item, x, y }, i) => {
    set(x, y, 'path_stone');
    if (sample && i < 4) add(item, x, y);
    else add('saga_plate', x, y, 0);
  });
  // (as the lobby: the färdport is the town's; this one only stops the run code from placing one here)
  if (sample) add('fardport', 0, 0);
  K.dress(0.8);
  // nothing grows under the longhouse's roof
  for (const o of Object.values(world.objects)) if (o.kind === 'grass_tuft' && o.y >= 29 && o.y <= 32 && o.x >= 20 && o.x <= 29) removeObject(world, o.id);
  return world;
}

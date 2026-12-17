// Övningsholmen: a small root islet where any hero can borrow any class and try it on dummies that never fall.
// It is a fight map like a dungeon room (key `saga:ovning`, so the fight sim and the fight HUD work as they are), but
// outdoors, shared by everyone online, and without rewards: no XP, drops, quest credit or best times (sagasim.ts reads
// `inst.training`). Its way in is Övningsgrinden in the lobby, beside Kämpastenen.
import { addObject, emptyWorld, inBounds, objectAt, tileIndex } from './map.ts';
import { SAGA_MOBS, type ClassId, type SagaInstance } from './saga.ts';
import { spawnSagaMob } from './sagamap.ts';
import { TILE, WALL_TERRAIN, type PlayerState, type Terrain, type WorldObject, type WorldState } from './types.ts';

export const TRAINING_KEY = 'saga:ovning';
export const isTrainingKey = (k: string | undefined): boolean => k === TRAINING_KEY;
/** The islet's middle and size in tiles (an ellipse with a slightly ragged rim). */
const ISLET = { x: 33, y: 31, rx: 13.5, ry: 10.5 };
/** Where you arrive: on the bridge's end, facing the islet. */
export const TRAINING_START = { x: 21, y: 31 };
/** The dummies: they never fall, and only Sköldgubben hits back. */
export const TRAINING_DUMMIES: readonly string[] = ['halmdocka', 'skoldgubbe', 'stendocka'];
export const isDummy = (species: string): boolean => TRAINING_DUMMIES.includes(species);
/** Where Övningsgrinden goes in the lobby: beside Kämpastenen. */
const GATE_NEAR = { x: 24, y: 16 };

const onIslet = (x: number, y: number): boolean => {
  const n = Math.sin(x * 0.9 + y * 0.4) * 0.06 + Math.sin(y * 1.3 - x * 0.7) * 0.05;
  return ((x - ISLET.x) / ISLET.rx) ** 2 + ((y - ISLET.y) / ISLET.ry) ** 2 <= 1 + n;
};

/** Builds Övningsholmen: the islet in the void, the bridge, the weapon rack and the dummies. */
export function generateTraining(): WorldState {
  const world = emptyWorld();
  world.area = TRAINING_KEY;
  world.players = {};
  const T = world.terrain;
  const set = (x: number, y: number, t: Terrain): void => {
    if (inBounds(world, x, y)) T[tileIndex(world, x, y)] = t;
  };
  T.fill('space');
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (onIslet(x, y)) set(x, y, 'grass');
  const put = (kind: string, x: number, y: number): void => {
    if (onIslet(x, y)) addObject(world, kind, x, y);
  };
  // the plank bridge from the west (Völvans holme in the town plan), with a brazier on each side where it lands
  let rim = 0;
  while (!onIslet(rim, 31)) rim++;
  for (let x = TRAINING_START.x - 6; x < rim; x++) for (let y = 30; y <= 32; y++) set(x, y, 'floor_wood');
  addObject(world, 'saga_exit', TRAINING_START.x - 5, 31);
  for (const y of [29, 33]) {
    let x = 0;
    while (!onIslet(x, y)) x++;
    addObject(world, 'saga_brazier', x, y);
  }
  // stone paths: from the bridge across, and up to the floor round Vapenstället
  for (let x = rim; x <= 32; x++) for (let y = 30; y <= 32; y++) set(x, y, 'path_stone');
  for (let y = 25; y <= 30; y++) for (let x = 32; x <= 34; x++) set(x, y, 'path_stone');
  for (let y = 22; y <= 25; y++) for (let x = 29; x <= 37; x++) set(x, y, 'path_stone');
  addObject(world, 'ovning_rack', 32, 22);
  addObject(world, 'viking_shield', 30, 22);
  addObject(world, 'viking_banner', 35, 22);
  addObject(world, 'saga_brazier', 28, 23);
  addObject(world, 'saga_brazier', 38, 23);
  // trampled earth under each station
  const patch = (cx: number, cy: number, rx: number, ry: number): void => {
    for (let y = cy - ry; y <= cy + ry; y++)
      for (let x = cx - rx; x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && onIslet(x, y)) set(x, y, 'dirt');
  };
  patch(26, 27, 4, 3);
  patch(41, 27, 3, 3);
  patch(40, 37, 4, 2);
  patch(28, 37, 2, 2);
  put('bench', 33, 39);
  put('mead_barrel', 46, 31);
  put('hay_cart', 22, 34);
  put('raven_perch', 24, 39);
  put('rune_stone', 45, 34);

  const inst: SagaInstance = {
    id: 'draug',
    training: true,
    start: { ...TRAINING_START },
    exit: { x: TRAINING_START.x - 5, y: 31 },
    rests: [],
    checkpoint: -1,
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
  };
  world.saga = inst;
  const dummy = (species: string, x: number, y: number): void => {
    spawnSagaMob(world, inst, species, (x + 0.5) * TILE, (y + 0.5) * TILE, 'mob', -1);
  };
  // Halmdockorna: a row of three, and three close together for the spells that hit many
  for (const x of [23, 26, 29]) dummy('halmdocka', x, 26);
  for (const [x, y] of [[25, 28], [27, 28], [26, 29]] as const) dummy('halmdocka', x, y);
  // Sköldgubben, for the Väktare to hold and the Helare to heal against
  dummy('skoldgubbe', 41, 26);
  // Stendockan by the place for Röda ringen (its red marks come in a later step)
  dummy('stendocka', 40, 36);
  // Märkstolpen: one dummy alone, to practise holding to mark
  dummy('halmdocka', 28, 37);
  return world;
}

/** A dummy that would fall gets its health back instead (and the floating number still shows the blow). */
export const dummyHealth = (species: string): number => SAGA_MOBS[species]?.hp ?? 1;

/**
 * Borrows class `cls` while on Övningsholmen: the hero's own class is kept to give back, and nothing else changes
 * (no clothes, no potions, no stats). Returns the class the hero had before borrowing (null: none yet).
 */
export function borrowClass(p: PlayerState, cls: ClassId): void {
  const prog = p.saga;
  if (!prog) return;
  if (prog.ownCls === undefined) prog.ownCls = prog.cls ?? null;
  prog.cls = cls;
}

/** Gives the hero's own class back after borrowing one (true if there was a loan). */
export function endBorrow(p: PlayerState): boolean {
  const prog = p.saga;
  if (!prog || prog.ownCls === undefined) return false;
  if (prog.ownCls) prog.cls = prog.ownCls;
  else delete prog.cls;
  delete prog.ownCls;
  return true;
}

/** Övningsgrinden in the lobby beside Kämpastenen: placed once on a free tile (a fresh lobby, or one from before the islet). */
export function ensureTrainingGate(farm: WorldState): WorldObject | null {
  const have = Object.values(farm.objects).find((o) => o.kind === 'ovning_gate');
  if (have) return have;
  for (let r = 0; r <= 8; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = GATE_NEAR.x + dx;
        const y = GATE_NEAR.y + dy;
        if (!inBounds(farm, x, y) || WALL_TERRAIN.has(farm.terrain[tileIndex(farm, x, y)]!)) continue;
        // a free tile with a free tile in front of it (to stand on when using it)
        if (objectAt(farm, x, y) || objectAt(farm, x, y + 1)) continue;
        const o = addObject(farm, 'ovning_gate', x, y);
        if (o) return o;
      }
  return null;
}

// Core shared types. Identifiers are English; all player-facing text lives in sv.ts.

import type { ClassId, DungeonId, GearSlot, SagaBest, SagaInstance, SagaProgress } from './saga.ts';
import type { RunSave } from './run.ts';
import type { PetsSave, PetWear } from './pets.ts';

export const TILE = 16;
/** The usual map size: the farm, cities, caves, buildings and dungeons are all 64×64 (and so is any map without a size). */
export const MAP_W = 64;
export const MAP_H = 64;
/** Anything that knows its map size (a WorldState); no size means 64×64. */
export interface MapSize {
  w?: number;
  h?: number;
}
/** The size every handmade plan (the farm, the city, the buildings, the dungeons) is drawn for. */
export const STANDARD_MAP: Readonly<Required<MapSize>> = { w: MAP_W, h: MAP_H };
export const DAY_LENGTH_MS = 10 * 60 * 1000; // one game day = 10 real minutes
export const TICK_HZ = 20;
export const PLAYER_SPEED = 64; // px per second
export const RIDE_SPEED_MUL = 1.8; // on horseback
/** Holding Shift / LT (the browser's 🏃): faster on foot, never stacked with a mount. No stamina. The server takes the walk as it comes (`move` carries positions), so this is the client's rule; see the run test in sim.test.ts. */
export const RUN_SPEED_MUL = 1.7;
/** How many characters a server holds when the parent page has not said otherwise (every character ever made counts). */
export const DEFAULT_MAX_PLAYERS = 20;
/** The most the parent page may set. */
export const MAX_PLAYERS_LIMIT = 100;
/** Hearts a player has outside a dungeon (always full now). */
export const MAX_HEARTS = 5;
export const HOTBAR_SIZE = 8;
export const BACKPACK_SIZE = 24;
export const INVENTORY_SIZE = HOTBAR_SIZE + BACKPACK_SIZE;
export const MAX_STACK = 99;

export type Terrain =
  | 'grass'
  | 'soil'
  | 'soil_wet'
  | 'water'
  | 'sand'
  | 'path_stone'
  | 'path_dirt'
  | 'floor_wood'
  | 'floor_stone'
  | 'snow'
  | 'gravel'
  | 'ice'
  | 'pool' // swimmable water (the bath house)
  | 'road' // asphalt (the city)
  | 'sidewalk'
  | 'crossing' // zebra crossing
  | 'rail'
  | 'dirt' // bare earth
  | 'stone' // bare rock
  // The wider world (2026-10-29): biome grounds, and ground nobody walks on (see WALL_TERRAIN)
  | 'rock' // a cliff, or the rock around a cave
  | 'sandstone' // red cliffs (the desert and Dinodalen)
  | 'basalt' // black cliffs (the volcano)
  | 'lava' // the volcano's glowing rivers
  | 'ash' // volcanic ground
  | 'mud' // the swamp's soft ground
  | 'bog' // the swamp's murky water (fish live in it)
  | 'moss' // the mushroom forest's soft ground
  | 'redsand' // Dinodalen
  | 'candy' // Godislandet's sugar ground
  | 'choco' // Godislandet's chocolate river
  | 'moon' // moon dust
  | 'space' // the starry sky around the moon
  // Minigames (2026-10-30)
  // Dungeons (2026-10-30)
  | 'crypt' // Draugkryptan's old flagstones
  | 'forge' // Surts smedja: black stone with glowing seams
  // Sagan om Världsträdet II (2026-10-31)
  | 'bifrost' // the rainbow bridge: pale glass tiles with faint rainbow bands
  // The town and the homes (DESIGN.md 7.5)
  | 'void' // Ginnungagap, the void the islets float in
  // Terrain engine (plans/06-dungeon-layouts.md PR 4)
  | 'chasm' // a crack in the floor nobody walks on; only bridges cross it
  | 'bridge' // the deck of a bridge over lava, water or a chasm (walkable); which look it has is in the stop's `bridges` (SagaInstance)
  | 'crust'; // Surts smedja: cooled crust over the floor (walkable)

/** Ground nobody walks on or builds on: water and the like, cliffs, and the sky around the moon. */
export const WALL_TERRAIN: ReadonlySet<Terrain> = new Set<Terrain>(['water', 'bog', 'lava', 'choco', 'rock', 'sandstone', 'basalt', 'space', 'void', 'chasm']);
/** Cliffs (and the rock around a cave). */
export const isCliff = (t: Terrain | undefined): boolean => t === 'rock' || t === 'sandstone' || t === 'basalt';

export type Facing = 'down' | 'up' | 'left' | 'right';

export type Season = 'none' | 'halloween' | 'jul' | 'pask' | 'midsommar';

export type ItemCategory =
  | 'tool'
  | 'seed'
  | 'crop'
  | 'material'
  | 'placeable'
  | 'animal_product'
  | 'feed'
  | 'clothing'
  | 'animal'
  | 'decor'
  | 'fish';

export type ClothingSlot = 'hat' | 'shirt' | 'pants' | 'shoes';

export interface ItemDef {
  id: string;
  category: ItemCategory;
  /** Max stack size (tools 1). */
  stack: number;
  /** Price when sold in the sell box; undefined = cannot be sold. */
  sell?: number;
  /** Price in the catalogue; undefined = not for sale. */
  buy?: number;
  /** Catalogue tab, if sold. */
  tab?: 'seeds' | 'animals' | 'feed' | 'materials' | 'furniture' | 'clothes' | 'season' | 'stars' | 'pizzeria' | 'vehicles';
  /** Edible: eating restores hearts and gives a speed boost for this long. */
  food?: { boostMs: number };
  /** Price in stars (Stjärnor tab) instead of kr. */
  stars?: number;
  /** Season this item is only available in (catalogue). */
  season?: Season;
  /** For seeds: the crop they grow. */
  crop?: string;
  /** For placeables: the object kind placed. */
  places?: string;
  /** For clothing. */
  clothing?: { slot: ClothingSlot; style: string; color: string };
  /** For animals: species that moves in. */
  species?: string;
  /** Vehicles: colour variant of the bought vehicle. */
  variant?: number;
  /** For tools. */
  tool?: 'hoe' | 'can' | 'axe' | 'pick' | 'scythe' | 'hammer' | 'brush' | 'rod' | 'sword' | 'shield' | 'bow' | 'bazooka' | 'lasso';
  /** Paint buckets: colour index (1..6) applied to houses and wall pieces. */
  paint?: number;
  /** Icon reference in the generated atlas. */
  icon: string;
}

export interface ObjectDef {
  kind: string;
  w: number;
  h: number;
  solid: boolean;
  /** Item dropped when broken with the hammer/axe/pick (and tool needed). The hoe digs up dig spots. */
  breakWith?: 'hammer' | 'axe' | 'pick' | 'scythe' | 'hoe';
  drops?: { item: string; min: number; max: number }[];
  /** Resource that regrows: days until it comes back. */
  regrowDays?: number;
  /** Housing capacity for a species. */
  houses?: { species: string; capacity: number };
  /** Opens a UI when interacted with. */
  interact?: 'chest' | 'catalogue' | 'sell' | 'workbench' | 'wardrobe' | 'water' | 'feed' | 'cook' | 'cave' | 'exit' | 'treasure' | 'pizzeria' | 'bath' | 'sleep' | 'bus' | 'train' | 'grotto' | 'loot' | 'rocket' | 'fairy' | 'saga' | 'sagaclass' | 'rest' | 'sagachest' | 'landmark' | 'fardport' | 'runexit' | 'yggdrasil' | 'stand' | 'kennel' | 'petgear' | 'lectern' | 'pass';
  /** A loot table (LOOT in data.ts) rolled when it is broken, dug up or opened. */
  loot?: string;
  /** Gives light at night (client). */
  light?: boolean;
  /** Walkable floor-like decoration (rendered under the player). */
  flat?: boolean;
  /** Picked up by hand with any (or no) tool held. */
  harvest?: boolean;
}

export interface AnimalDef {
  species: string;
  /** Building kind required. */
  house: string;
  /** Days until a baby is grown. */
  growDays: number;
  speed: number;
  /** Pets follow their owner instead of wandering near a house. */
  pet?: boolean;
  /** Wild animals live in these biomes only ('skog' or 'skog|berg'). */
  wild?: string;
  /** How many of them an area gets (default 3..5). */
  wildCount?: [number, number];
  /** Wild animals that come in several colours (AnimalState.variant). */
  variants?: number;
  /** Chance that a lasso throw tames it (default 0.6). */
  tame?: number;
  /** Predators chase players within aggroRange tiles and bite; hp like a monster, they drop fur. */
  predator?: { hp: number; aggroRange: number };
  /**
   * Monsters (the cave's, and Loke's roaming ones out in the world): hit points, whether it is the boss, what it drops,
   * and for a roaming one how close you must come before it notices you (aggro, tiles; 4.5 if left out).
   */
  mob?: { hp: number; boss?: boolean; drops: { item: string; min: number; max: number; chance: number }[]; aggro?: number };
  /** Vehicles: speed multiplier when driven; traffic = AI-driven city vehicles; rideable = players may drive/board it. */
  vehicle?: { speed: number; ride?: number; traffic?: boolean; seats?: number; rideable?: boolean };
  /** Dungeon monsters and bosses (see saga.ts): they fight by the dungeon's rules. */
  saga?: boolean;
  /** Mounts from the dungeons: ridden like a horse, anywhere outdoors, this much faster than walking. */
  mount?: { speed: number };
}

// ---- World state ----

export interface ItemStack {
  item: string;
  count: number;
  /** A painted tavla: its pixels. Stacks with data never merge. */
  data?: string;
}

export type Inventory = (ItemStack | null)[];

export interface Appearance {
  skin: string;
  hair: string;
  hairStyle: string;
}

export interface Outfit {
  hat?: string;
  shirt?: string;
  pants?: string;
  shoes?: string;
  /** The looks (cool gear, only for show) a hero has on, as `piece|tier|way` codes per slot; made by syncLooks (looks.ts), drawn over the clothes. */
  looks?: Partial<Record<'hat' | 'shoulders' | 'shirt' | 'cloak' | 'weapon' | 'offhand' | 'amulet', string>>;
}

/**
 * How a hero looked when they last went into a run: the class, the clothes and looks they wore, and their visible gear.
 * Shown on the character picker ("Vem är du?"). A copy: a later wardrobe change in town does not rewrite it.
 */
export interface LastRunLook {
  cls: ClassId;
  outfit: Outfit;
  gear?: Partial<Record<GearSlot, string>>;
}

export interface PlayerState {
  id: string;
  name: string;
  /** v2: the hero's mark, shown by their name (one of HERO_EMBLEMS). */
  emblem?: string;
  /** Grinden on their holme: 'invite' lets only those they invite visit (left out: open to everyone). */
  holmeGate?: 'invite';
  appearance: Appearance;
  outfit: Outfit;
  /** Owned clothing item ids. */
  wardrobe: string[];
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  inventory: Inventory;
  selected: number;
  online: boolean;
  emote?: { id: string; until: number };
  /** Pending catalogue animal deliveries (arrive next morning). */
  orders: { species: string; homeId: number }[];
  /** Ids of quests this player has completed. */
  questsDone: string[];
  /** Stars earned from quests. */
  stars: number;
  /** Fishing in progress. */
  fishing?: { x: number; y: number; biteAt: number; bite: boolean; until: number };
  /** Lifetime counters for the Gårdsbok (harvest, chop, …). */
  stats: Record<string, number>;
  /** Which map the player is on: 'farm', 'dungeon' or an area key 'a:x,y'. */
  area: string;
  /** Area keys the player has been to (for the world map and teleport). */
  visited: string[];
  /** Hearts left (dungeon); restored when leaving. */
  hearts: number;
  /** Ticks during which client positions are ignored (just moved to another map). */
  moveLock?: number;
  /** Id of the horse the player is riding. */
  riding?: number;
  /** Pizzapower: moves faster until this server time. */
  boostUntil?: number;
  /** A run's dish (Rökt fisk): walks this much faster for the whole run (a fraction; the client's own step uses it too). */
  runSpeed?: number;
  /** What this hero brings to their next run, chosen at the arch: a boss power (a dungeon id; null: none; left out: the latest trophy's) and a dish (left out: the first offered). */
  runPrefs?: { power?: string | null; dish?: string; level?: 0 | 1 | 2 | 3 | 4 };
  /** Standing in a pool (set by the server tick, drives the splash and the Gårdsbok). */
  swimming?: boolean;
  /** In bed: the night passes once every online player sleeps. */
  sleeping?: boolean;
  /** Unlocked achievement ids. */
  achievements: string[];
  /** Dungeons: class, Völvan's story, cleared dungeons, quests, titles. */
  saga?: SagaProgress;
  /** Runs: sagafrön, the bought nodes of the sagaträd and run statistics. Optional: old saves load as they were. */
  run?: RunSave;
  /** How the hero looked going into their last run (set when they are brought in: see runsim's bring). Old saves have none. */
  lastRun?: LastRunLook;
  /** When this character was last in the game (server clock, ms): set on connect and disconnect, shown on the parent page. */
  lastPlayed?: number;
  /** Boss trophies won: the highest difficulty level (0..4) each dungeon boss was beaten on. */
  trophies?: Record<string, number>;
  /** A fighter the server runs (the hired companion of a run): not a character, never saved, never listed. */
  bot?: true;
  /** The pets this player owns, the one that comes along and whether it is out (pets.ts). Pets are stored here, not as animals on a map. */
  pets?: PetsSave;
  /** The highest run level a parent lets this player start (0-4); absent when nothing is capped. Set by the server so the arch window can mark the tiles above it before Starta is pressed. */
  levelCap?: number;
}

export interface Achievement {
  id: string;
  /** Which stat it counts. */
  stat: string;
  goal: number;
  stars: number;
  /** Item id for the icon. */
  icon: string;
}

export interface NpcState {
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  /** Ms spent blocked on the way to the current target. */
  stuckMs: number;
}

export interface Quest {
  id: string;
  npc: string;
  want: { item: string; count: number };
  reward: { stars: number; item?: { item: string; count: number } };
  /** Dialogue line (Swedish). */
  text: string;
  /** Fixed story quest (not replaced daily). */
  fixed?: boolean;
}

export interface NpcDef {
  id: string;
  name: string;
  x: number;
  y: number;
  appearance: Appearance;
  outfit: Outfit;
  greeting: string[];
  /** Daily walking routine: where to be from `at` (fraction of the day, sorted). */
  routine: { at: number; x: number; y: number }[];
  /** Map the villager lives on: 'farm' (default) or an area key. */
  area?: string;
}

export interface WorldObject {
  id: number;
  kind: string;
  x: number;
  y: number;
  /** Chest / trough contents. */
  items?: Inventory;
  /** Placed by (player id) — informational. */
  by?: string;
  /** Decorations: variant/tint. */
  variant?: number;
  /** A painted tavla hung up: its pixels. */
  data?: string;
  /** A loot chest's own loot table (else the kind's). */
  loot?: string;
}

export interface AnimalState {
  id: number;
  species: string;
  name: string;
  /** An open-world monster's level (its camp's): XP and how far off it notices a hero follow the difference. */
  level?: number;
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  hearts: number; // 0..5
  /** Progress towards the next heart 0..1 */
  heartProgress: number;
  fed: boolean;
  petted: boolean;
  brushed: boolean;
  hasProduct: boolean;
  /** False until a player has given it a name. */
  named: boolean;
  age: number; // days; < growDays = baby
  homeId: number; // object id of its house
  /** Pets: the player they follow. Horses: the player who bought it (only they may ride). */
  owner?: string;
  /** Told to stay (2D game): waits around this spot until the owner whistles. */
  stay?: { x: number; y: number };
  /** Horses: whistled for, so it follows its owner around the farm like a pet. */
  follow?: boolean;
  /** Vehicles (and some wild animals): colour variant. */
  variant?: number;
  /** A special pack monster of a run's stop ('healer' Besvärjare, 'archer' Skytt, 'shield' Sköldbärare; `MobRole` in saga.ts): the client draws its marker, also before the pack is pulled. */
  role?: 'healer' | 'archer' | 'shield';
  /** Stjärnmonster: a starred pack monster (1 or 2 stars: tougher, hits harder, drawn 15 % or 30 % bigger; `STAR` in saga.ts). Shows before the pack is pulled. */
  stars?: 1 | 2;
  /** Mobs and predators: remaining hit points and next time it may attack. */
  hp?: number;
  /** Wander target (vehicles: the next corner of their route). */
  tx?: number;
  ty?: number;
  /** Traffic: which loop it drives and the corner it is heading for. */
  route?: { loop: number; leg: number };
  /** A pet of the pets table (pets.ts): its kind. Pets live with their owner (PlayerState.pets); this animal is only where it shows. */
  petKind?: string;
  /** What the pet wears (pet gear, drawn at its anchors). */
  wear?: PetWear;
  /** The pet in a fight (petsim.ts): its state, what is left of its courage, and when it may act again. Not shown to the owner as numbers. */
  pf?: PetFight;
  waitMs: number;
}

/** A pet's fight record. `st`: helping, scared (runs to its owner, out for a few seconds) or hidden (the lodjur waiting to pounce). */
export interface PetFight {
  st: 'help' | 'scared' | 'hidden';
  courage: number;
  /** Wall clock: when it may act again, when it comes back from being scared, when it last acted (for the sprite). */
  cd: number;
  scaredUntil?: number;
  actAt?: number;
  /** The second ability (the varg's howl, the björn's roar) and the lodjur's last fight. */
  cd2?: number;
  fightAt?: number;
}

export interface DropState {
  id: number;
  item: string;
  count: number;
  x: number;
  y: number;
  /** The player who dropped it cannot pick it up again for this many ticks. */
  ignore?: { player: string; ticks: number };
  /** A dropped painted tavla keeps its pixels. */
  data?: string;
}

export interface WorldState {
  /** Runs: the seed of the next run started here (so the arch can show its three dishes before it starts). Not saved. */
  nextRunSeed?: number;
  day: number;
  /** Milliseconds into the current day. */
  timeMs: number;
  /** Map size in tiles (undefined: MAP_W × MAP_H). Read it with mapW()/mapH(). */
  w?: number;
  h?: number;
  terrain: Terrain[]; // w * h, row by row
  objects: Record<number, WorldObject>;
  /** Fast lookup: tile key -> object id (including footprint tiles). */
  occupancy: Record<string, number>;
  animals: Record<number, AnimalState>;
  drops: Record<number, DropState>;
  players: Record<string, PlayerState>;
  nextId: number;
  seasonOverride: Season | null;
  /** Today's quest offers from the villagers. */
  quests: Quest[];
  /** Day the quests were generated for. */
  questsDay: number;
  /** Villager positions (not persisted; rebuilt from routines). */
  npcs: Record<string, NpcState>;
  /** 'dungeon', an area key 'a:x,y', or undefined for the farm. */
  area?: string;
  /** Biome of a generated area. */
  biome?: string;
  /** The current cave instance (farm world only, not persisted). */
  dungeon?: WorldState;
  /** Loaded overworld areas by key (farm world only). */
  areas?: Record<string, WorldState>;
  /** 2D game: today's weather, the same everywhere in the world (not persisted). */
  weather?: WeatherState;
  /** A cave out in the world: its look, the box it fills, and the map and tile its mouth is on. */
  cave?: CaveInfo;
  /** A dungeon (Sagan om Världsträdet) while the family is in it. */
  saga?: SagaInstance;
  /** Farm world only (saved with it): the family's best clear time of each dungeon. */
  sagaBest?: Partial<Record<DungeonId, SagaBest>>;
}

/** The look of a cave out in the world (each biome has its own). */
export type CaveTheme = 'rot' | 'is' | 'kristall' | 'sjorovare' | 'pyramid' | 'tempel' | 'lava' | 'svamp' | 'fossil' | 'godis' | 'rymd';

export interface CaveInfo {
  /** The cave fills the top-left w × h tiles of the map; everything else is rock. */
  w: number;
  h: number;
  /** Where you appear (next to the way out). */
  start: { x: number; y: number };
  /** The map the cave mouth is on, and the tile in front of the mouth. */
  parent: string;
  out: { x: number; y: number };
}

/** 2D game: what the sky is doing. */
export type WeatherKind = 'sun' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'hail' | 'wind' | 'fog';

export interface WeatherState {
  kind: WeatherKind;
  /** Wall clock (ms) when this weather began and when it changes. */
  since: number;
  until: number;
  /** The weather before this one (sun after rain shows a rainbow). */
  prev?: WeatherKind;
  /** Chosen on the parent page: lasts its time and then the random pattern takes over again. */
  forced?: boolean;
  /** When the rain last watered the fields. */
}

export const key = (x: number, y: number): string => `${x},${y}`;

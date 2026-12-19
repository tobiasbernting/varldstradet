import { castFacing } from './illustrated/mage.ts';
import type { IllustratedSkin } from './illustrated/skin.ts';
// The world view: the 2D game's scene (GameScene) redrawn with LittleJS. Same rules, prediction and interpolation,
// but drawn at screen resolution so things can lean, squash and turn smoothly, and lit by LittleJS's light system:
// the sun's shadows turn through the day, and at night lamps, torches, windows and everyone's lantern push back the
// dark.
import { keyIsDown, keyWasPressed, mainCanvasSize, setCameraPos, setCameraScale, vec2, drawRect, rgb, setAdditiveBlendMode } from 'littlejsengine';
import {
  ANIMALS,
  auraOf,
  BOOST_SPEED_MUL,
  countItem,
  decodeLook,
  STAND_PREFIX,
  DAY_LENGTH_MS,
  dungeonOfKey,
  NODE_KIND_CODE,
  LOG_T,
  fmt,
  STOP_WORDS,
  PETS,
  type LookSlot,
  facingTile,
  shownHeld,
  HOUSE_ROOM,
  isMount,
  isSagaKey,
  isFightKey,
  isZoneKey,
  isHomeKey,
  objectAt,
  ITEMS,
  MAP_H,
  MAP_W,
  mapH,
  mapW,
  tileIndex,
  NPC_LINES,
  NPCS,
  objectDef,
  REACH,
  rideSpeedMul,
  sagaItem,
  stepPlayer,
  TILE,
  tileOf,
  WALL_KINDS,
  type AnimalState,
  type Change,
  type DungeonId,
  type DropState,
  type Facing,
  type PlayerState,
  type WeatherKind,
  type WorldObject,
  type WorldState,
  isIllusion,
  STAR,
  SAGA_MOBS as SAGA_MOBS_,
  SAGA_BOSSES,
} from '@varldstradet/shared';
import { ANIMAL_SIZE, ANIMAL_VARIANTS, RIDE_LIFT } from '@art/animals.ts';
import { CHAR_H, dirOf, frameIndex, HEADROOM } from '@art/characters.ts';
import { SAGA_LOOKS, SAGA_STEPPED } from '@art/saga.ts';
import { EMOTE_GLYPH, PAINT_COLORS } from '@art/world.ts';
import { net } from '@v1/net.ts';
import { nearbyExit } from '@v1/ui/astra/crypt.ts';
import { underHud } from '@v1/ui/lane.ts';
import { SFX } from '@v1/sound.ts';
import { activeWorld, bus, client, furnish, canFurnish, myArea, myPlayer, serverNow } from '@v1/state.ts';
import { prefs } from '@v1/a11y.ts';
import { TouchPress, touchFeedback } from '@v1/ui/touch-press.ts';
import { zoomPx } from '@v1/ui/hud.ts';
import { setHuginView } from '@v1/ui/hugin.ts';
import { attackTarget, levelOf, sagaMarker, sagaSnap, sagaSpeed, titleOf, toggleMark } from '@v1/saga.ts';
import { KIND_COLOR, KIND_ICON, myRun, runClient } from '@v1/run.ts';
import { portraitUrl } from '@art/textures.ts';
import type { HudTarget } from '@v1/ui/hud.ts';
import { animalSprites, characterSprites, roleGearSprite, loadSprites, lookSprite, type ObjectSprites, type Sprites } from './art.ts';
import { LooksFx, type FxActor } from './looksfx.ts';
import type { Sprite } from './atlas.ts';
import { Effects } from './fx.ts';
import { SagaView, type Spot } from './saga.ts';
import { alpha, clamp01, DrawQueue, drawSheared, drawSprite, easeOutBack, lerp, rgba, smooth, WHITE } from './gfx.ts';
import { dungeonAmbient, dungeonLamps, Lamp, lampFor, lampForAnimal, LightPainter, setAmbient } from './lighting.ts';
import { Critters } from './critters.ts';
import { loadExtras, SNOWY, type Extras } from './extras.ts';
import { on, yearSeason, type YearSeason } from './features.ts';
import { Homes } from './homes.ts';
import { Nature, treeLook, type LeafyTree } from './nature.ts';
import { CozySounds } from './sounds.ts';
import { buildRoofs, releaseRoofs, type Roof } from './roofs.ts';
import type { Scene } from './scene.ts';
import { skyLight, type SkyLight } from './sky.ts';
import { Ground } from './terrain.ts';
import { Water } from './water.ts';
import { drawAskenGrowth, drawBridgeRails, drawRootDoors, drawVoidDepth } from './void.ts';
import { WeatherView } from './weather.ts';
import { Atmosphere } from './atmosphere.ts';
import { runAtmosphere, scaledAmbient } from '@v1/atmosphere.ts';

export const VIEW_W = 320;
export const VIEW_H = 180;
const DEG = Math.PI / 180;
/** Width factor while turning around: squeezes through the middle without vanishing. */
const turnScale = (flip: number): number => (flip < 0 ? -1 : 1) * Math.max(0.3, Math.abs(flip));

/** Swaying in the wind: how far (radians) each kind of plant leans. */
const SWAY: Record<string, number> = {
  tree: 0.03,
  tree_pine: 0.022,
  tree_apple: 0.03,
  palm: 0.04,
  bush: 0.045,
  grass_tuft: 0.13,
  flower: 0.11,
  wild_flower_mid: 0.11,
  plant: 0.05,
  iceberry: 0.06,
  maypole: 0.01,
  scarecrow: 0.02,
  blueberry_bush: 0.04,
  cloudberry: 0.06,
  reed: 0.12,
  jungle_tree: 0.025,
  banana_plant: 0.05,
  jungle_flower: 0.08,
  fern: 0.09,
  dead_tree: 0.008,
  giant_mushroom: 0.008,
  giant_glowshroom: 0.008,
  lollipop_tree: 0.012,
};
/** Small things that cast no sun shadow. */
const FLAT_LOOKING = new Set(['grass_tuft', 'flower', 'wild_flower_mid', 'rock_small', 'mushroom', 'shell', 'rug', 'painting', 'clock', 'stump', 'ore', 'egg_basket', 'wild_pumpkin', 'iceberry', 'cloudberry', 'moon_rock', 'moon_cheese', 'gold_vein', 'gem_vein', 'fossil_rock', 'obsidian_rock', 'dragon_egg', 'wisp', 'loot_chest']);
/** How far right of the middle of its footprint a thing's light sits (pixels): the crashed satellite's beacon. */
const LAMP_SHIFT: Record<string, number> = { lm_satellit: 17, landmark_base_dvarg: -18, landmark_base_fenrir: 8, landmark_base_loke: -4, landmark_base_surt: -2 };
/** How far above the middle of its footprint a thing's light sits (pixels): the glowing part is up high. */
const LAMP_LIFT: Record<string, number> = { hearth: 6, candle_stick: 12, yggdrasil_sapling: 10, rune_stone: 6, giant_glowshroom: 14, crystal: 4, fire_crystal: 4, star_crystal: 4, wisp: 6, wisp_jar: 4, volcano: 34, rocket: 18, crystal_lamp: 8, mushroom_lamp: 8, saga_torch: 22, saga_rest: 6, saga_portal: 6, saga_stone: 12, saga_candles: 4, saga_icecrystal: 6, saga_brazier: 12, solruna: 6, yggdrasil: 14, saga_ghostlight: 10, saga_goldpile: 4, saga_minelamp: 12, saga_pearl: 5, saga_glowshroom: 9, saga_fairylight: 12, saga_rainbowshard: 9, saga_starlamp: 14, lm_jatteek: 6, lm_lykttrad: 12, lm_dvargport: 5, lm_svampring: -6, lm_eldbrunn: 15, lm_vardkase: 32, lm_manporten: 4, lm_satellit: 20, lm_mossaltare: 19, hels_lykta: 8, dvargstaty: 8, ormtand: 8, alvlykta: 8, fenrislanka: 6, bifrostbit: 8, landmark_base_draug: 20, landmark_base_frost: 2, landmark_base_surt: 12, landmark_base_hel: 6, landmark_base_dvarg: 12, landmark_base_orm: 7, landmark_base_alv: -16, landmark_base_fenrir: 20, landmark_base_loke: 10, landmark_surt_forge: 4, landmark_surt_giant: 10, prop_fire: 6, prop_fire_surt: 6 };
/** Things hung on the wall above their tile: they sort with the wall, behind whoever stands in front of them. */
const ON_WALL = new Set(['saga_torch']);
/** The dungeon looks whose torches burn with a real flame (the crypt, the forge, the mines, Fenrir's cold fire). */
const FLAME_LOOKS = new Set([0, 2, 4, 7]);
/** Places where the trees never turn: the tropics, the desert, the volcano, candy land, the moon, the caves. */
const TIMELESS = new Set(['djungel', 'oken', 'strand', 'dino', 'vulkan', 'godis', 'rymdbas', 'mane']);
/** How high animals hop as they walk (pixels). */
const HOP: Record<string, number> = { rabbit: 3, hare: 3.5, hen: 1.6, dog: 1.2, cat: 1, sheep: 0.9, goat: 1.2, pig: 0.8, fox: 1.4, deer: 1.6, lizard: 0.4, crab: 0.3, penguin: 1, slime: 2.5, wolf: 1.2, lynx: 1.2, boar: 0.8, frog: 3.5, parrot: 1, monkey: 1.8, salamander: 0.3, hedgehog: 0.4, dino: 1.2, gummy: 2.8, alien: 1.4, dragon: 1.6, skelett: 1, draugbage: 1, gravrotta: 1.2, isvarg: 1.2, isande: 1.5, eldimp: 2.2, eldhund: 1.2, korp: 2.4, fenrisvalp: 1.8, gullinbursti: 0.8 };

interface ObjView {
  o: WorldObject;
  art: ObjectSprites | null;
  sprite: Sprite;
  frame: number;
  /** Picture's top-left in world pixels. */
  x: number;
  y: number;
  depth: number;
  flat: boolean;
  /** Casts a sun shadow / has a soft shadow on the ground under it. */
  cast: boolean;
  blob: boolean;
  sway: number;
  phase: number;
  /** Rustle when walked through: strength and time since. */
  rustle: number;
  /** When it appeared (seconds), for the pop-in; -1 for things that were already there. */
  born: number;
  lamp?: Lamp;
  /** Autumn: the colour of its leaves (they fall and lie around it). */
  leaf: [number, number, number] | null;
  /** Top of its chimney, where smoke rises; `ownChimney` if it is drawn on (the village houses have none). */
  chimney?: { x: number; y: number };
  ownChimney?: boolean;
}

interface DropView {
  d: DropState;
  icon: Sprite | undefined;
  born: number;
  phase: number;
}

interface Actor {
  kind: 'player' | 'npc' | 'animal';
  frames: Sprite[];
  key: string;
  x: number;
  y: number;
  label: HTMLDivElement;
  bubble?: HTMLDivElement;
  /** Seconds spent walking (step frames and bounce). */
  walk: number;
  /** Mirror shown now, eased between -1 and 1, so turning around is a quick flip. */
  flip: number;
  /** Squash-and-stretch spring: positive is wider and lower. */
  squash: number;
  squashV: number;
  hurtUntil?: number;
  /** When a creature was last hit (the painted cast flinches). */
  hurtAt?: number;
  /** A monster's blows and warned attacks, in view seconds (painted strike and tell clips, cast.ts creature). */
  strikeAt?: number;
  tellFrom?: number;
  tellUntil?: number;
  wasMoving: boolean;
  held?: { s: Sprite; key: string } | null;
  /** Seconds left of a tool swing. */
  swing: number;
  running?: boolean;
  aim?: Facing;
  fallAt?: number;
  riseAt?: number;
  whistled?: number;
  /** A lantern carried at night. */
  lamp?: Lamp;
  /** A hero's glowing weapon at night, and the colour and forge level it was made for ("#ffb347|2"). */
  weaponLamp?: Lamp;
  weaponGlow?: string;
  /** The hero level's aura (0 none, 1 a warm glow, 2 a rainbow shimmer) and its light. */
  aura?: number;
  auraLamp?: Lamp;
  /** Glowing clothes: the light, and the glows it was made for ("#ffb347", "rainbow", or two joined by a comma). */
  clothLamp?: Lamp;
  clothGlow?: string;
  /** Seconds to the next puff of dust while running. */
  dust: number;
  seed: number;
  species?: string;
}

/** A glow colour ("#ffb347") as light. */
const glowRgb = (glow: string): [number, number, number] => {
  const n = parseInt(glow.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
/** The rainbow a 'rainbow' glow (and the highest aura) glides through, soft and pale enough to read as light. */
const RAINBOW: [number, number, number][] = [
  [1, 0.5, 0.5],
  [1, 0.82, 0.42],
  [0.55, 1, 0.55],
  [0.45, 0.82, 1],
  [0.78, 0.55, 1],
];
/** The rainbow at a point 0..1 along it (blended between its colours). */
const rainbowAt = (u: number): [number, number, number] => {
  const n = RAINBOW.length;
  const x = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(x);
  const e = x - i;
  const a = RAINBOW[i % n]!;
  const b = RAINBOW[(i + 1) % n]!;
  return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
};

export class View implements HudTarget {
  joystick = { dx: 0, dy: 0 };
  runHeld = false;
  uiOpen = false;
  touch = false;

  private art!: Sprites;
  private world: WorldState | null = null;
  private area = 'farm';
  private cave = false;
  /** In one of the saga's dungeons (dark like a cave, lit in its own colour). */
  private saga: DungeonId | null = null;
  private inside = false;
  private ground: Ground | null = null;
  private objects = new Map<number, ObjView>();
  private drops = new Map<number, DropView>();
  private players = new Map<string, Actor>();
  private npcs = new Map<string, Actor>();
  private animals = new Map<number, Actor>();
  private doorOpen = new Map<number, boolean>();
  private roofs: Roof[] = [];
  private roofsDirty = true;
  private queue = new DrawQueue();
  private fx!: Effects;
  /** Sagan om Världsträdet: telegraphs, spells, numbers and bars in the dungeons. */
  private sagaFx!: SagaView;
  /** The looks' glows, sparks and trails (looksfx.ts), and the players it was told about this frame. */
  private looksFx!: LooksFx;
  private fxList: FxActor[] = [];
  private weather!: WeatherView;
  private atmo!: Atmosphere;
  private flashLamps: { lamp: Lamp; fl: { t: number; dur: number } }[] = [];
  private sky: SkyLight = skyLight(0, null, 'none');
  private outdoor: SkyLight = this.sky;
  /** How much lamps shine now (0 daylight … 1 night or underground). */
  private lampsOn = 0;
  private snowGround = false;
  /** Painted buildings show their night painting (see the end of `update`). */
  private nightLook = false;
  private talk = new Map<string, { partner: string | null; until: number; text: string; cooldownUntil: number }>();
  private hoverTile: { tx: number; ty: number } | null = null;
  private lastMoveSent = 0;
  private wasMoving = false;
  /** Camera centre (world pixels) and zoom (screen pixels per world pixel). */
  private camX = 0;
  private camY = 0;
  private zoom = 4;
  private snapCamera = true;
  /** Seconds since the view started, for animations. */
  private t = 0;
  private loading = false;
  private fireflies: { x: number; y: number; vx: number; vy: number; phase: number }[] = [];
  private extras!: Extras;
  private nature = new Nature();
  private critters = new Critters();
  private water = new Water();
  private homes = new Homes();
  private sounds = new CozySounds();
  private year: YearSeason = 'summer';
  /** The zoom in use (closer inside the farmhouse), and a fade from black after moving between places. */
  private z = 4;
  private fade = 0;
  private scene: Scene | null = null;

  /** The view lives as long as the page: it listens for good. */
  constructor(
    private labels: HTMLElement,
    gameEl: HTMLElement,
    private skin?: IllustratedSkin,
  ) {
    bus.on('change', (c) => this.onChange(c));
    bus.on('fx', (c) => {
      if ((c.area ?? 'farm') !== this.area || !this.world) return;
      this.fx.spawn(c.x, c.y, c.kind, c.from);
      // an explosion lights up everything around it for a moment
      if (c.kind === 'boom') this.flash(c.x, c.y, 5, [1, 0.6, 0.25], 0.45);
    });
    bus.on('season', () => this.applySeason());
    bus.on('state', () => this.onState());

    // Touch selection waits for release; a hold marks without choosing or waking a target.
    const select = (x: number, y: number): void => {
      if (this.uiOpen) return;
      const w = this.screenToWorld(x, y);
      if (this.sagaFx?.pick(w.x, w.y)) attackTarget();
      else if (!this.heroAt(w.x, w.y)) this.actAt(tileOf(w.x), tileOf(w.y), true);
    };
    const presses = new TouchPress(select, (x, y) => this.hold(x, y, Infinity), touchFeedback());
    gameEl.addEventListener('pointerdown', (e) => {
      if (this.uiOpen) return;
      if (e.pointerType !== 'mouse') {
        presses.down(e.pointerId, e.clientX, e.clientY, prefs().hold, 3 * zoomPx());
        gameEl.setPointerCapture(e.pointerId);
      } else if (e.button === 0) select(e.clientX, e.clientY);
      else if (e.button === 2) {
        const at = this.screenToWorld(e.clientX, e.clientY);
        const mob = this.sagaFx?.mobAt(at.x, at.y) ?? null;
        if (mob !== null) toggleMark(mob);
      }
    });
    gameEl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') presses.move(e.pointerId, e.clientX, e.clientY); });
    gameEl.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') presses.up(e.pointerId, e.clientX, e.clientY); });
    gameEl.addEventListener('pointercancel', (e) => presses.cancel(e.pointerId));
    gameEl.addEventListener('lostpointercapture', (e) => presses.cancel(e.pointerId));
    gameEl.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.hoverTile = this.screenToTile(e.clientX, e.clientY);
    });
    gameEl.addEventListener('pointerleave', () => (this.hoverTile = null));
    gameEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Called once the engine is up. */
  init(): void {
    this.art = loadSprites();
    this.skin?.init();
    // the painted art comes in the background after the start: draw the area again once its paintings are in
    if (this.skin) this.skin.onArt = () => {
      if (!this.loading && this.world) this.load();
    };
    this.extras = loadExtras();
    new LightPainter(() => this.paintLight());
    this.fx = new Effects(this.art);
    this.sagaFx = new SagaView(this.art, this.labels, this.fx, (id) => this.spotOf(id), this.skin?.frost());
    // Hugin lands beside the hero where there is room: never in a telegraph
    setHuginView({ pick: () => this.huginSpot(), screen: (wx, wy) => this.worldToScreen(wx, wy) });
    // a hit body squashes (the fight's juice decides how hard, under the settings)
    this.sagaFx.onPunch = (id, power) => {
      const a = typeof id === 'number' ? this.animals.get(id) : this.players.get(id);
      if (a) a.squashV += power;
    };
    this.looksFx = new LooksFx(this.art);
    this.looksFx.painted = !!this.skin;
    (window as unknown as { __looksFx?: LooksFx }).__looksFx = this.looksFx; // (for the frame cost check)
    this.weather = new WeatherView(this.art);
    this.atmo = new Atmosphere(this.art);
  }

  setZoom(z: number): void {
    this.zoom = z;
  }

  /** 0 bright day … 1 night (or indoors at night, or the cave). */
  darkness(): number {
    return this.cave ? 1 : smooth((this.sky.dark - 0.2) / 0.6);
  }

  // ------------------------------------------------------------------ loading a map

  /** (Re)builds everything for the map the local player is on. */
  load(): void {
    this.clear();
    const world = activeWorld();
    if (!world) return;
    this.loading = true;
    this.world = world;
    this.area = myArea();
    // a stop of a run (saga:run<n>z<i>) has the look of the chapter's dungeon, which its map carries
    this.saga = isFightKey(this.area) ? (dungeonOfKey(this.area) ?? world.saga?.id ?? null) : null;
    // (v2's open-world zones fight like a dungeon but lie under the open sky)
    this.cave = this.saga !== null && !isZoneKey(this.area);
    // a player's house: the longhouse room, lit inside, a little closer than the rest
    this.inside = isHomeKey(this.area);
    this.snowGround = this.wantSnowGround();
    // the real calendar's seasons turn the trees only where there are seasons
    this.year = TIMELESS.has(world.biome ?? '') ? 'summer' : yearSeason(client.season);
    if (on('indoors')) this.fade = 1;
    this.skin?.load(world, this.area);
    this.ground = new Ground(world, this.area === 'dungeon' ? 'dungeon' : this.cave ? 'cave' : 'out', this.art.terrain, this.skin?.tiles);
    this.ground.snowy = this.snowGround;
    this.ground.rebuild();
    for (const o of Object.values(world.objects)) this.putObject(o, false);
    for (const d of Object.values(world.drops)) this.putDrop(d);
    for (const a of Object.values(world.animals)) this.putAnimal(a);
    for (const p of Object.values(world.players)) if (p.online && (p.area ?? 'farm') === this.area) this.putPlayer(p);
    for (const npc of Object.values(NPCS).filter((n) => (n.area ?? 'farm') === this.area)) {
      const snap = client.snaps.npcs.get(npc.id);
      const x = snap?.x ?? npc.x * TILE + TILE / 2;
      const y = snap?.y ?? npc.y * TILE + TILE / 2;
      // (painted only: a person Astra has not painted yet stands as a marked gap, listed for her)
      const frames = this.skin ? (this.skin.npc(npc.id) ?? this.skin.gap('person', npc.id, 16, 28)) : characterSprites(npc.appearance, npc.outfit);
      this.npcs.set(npc.id, this.newActor('npc', frames, npc.id, x, y, this.makeLabel(npc.name, 'npc')));
    }
    this.roofsDirty = true;
    this.snapCamera = true;
    this.weather.julSnow = client.season === 'jul' && this.area === 'farm';
    this.sagaFx.load(this.area);
    this.loading = false;
  }

  private clear(): void {
    for (const ov of this.objects.values()) ov.lamp?.destroy();
    for (const a of [...this.players.values(), ...this.npcs.values(), ...this.animals.values()]) a.lamp?.destroy();
    for (const f of this.flashLamps) f.lamp.destroy();
    this.flashLamps = [];
    this.objects.clear();
    this.drops.clear();
    this.players.clear();
    this.npcs.clear();
    this.animals.clear();
    this.doorOpen.clear();
    releaseRoofs(this.roofs);
    this.roofs = [];
    this.talk.clear();
    this.labels.innerHTML = '';
    this.runeLabels.clear();
    this.branchLabels = [];
    this.fx?.clear();
    this.sagaFx?.clear();
    this.weather?.reset();
    this.fireflies = [];
    this.nature.clear();
    this.critters.clear();
    this.water.clear();
    this.homes.clear();
    this.scene = null;
    this.world = null;
  }

  // ------------------------------------------------------------------ objects

  /** Neighbour mask (1 up, 2 right, 4 down, 8 left) over tiles whose object passes `linked`. */
  private linkMask(x: number, y: number, linked: (kind: string) => boolean): number {
    const w = this.world!;
    const is = (tx: number, ty: number) => {
      const id = w.occupancy[`${tx},${ty}`];
      const k = id === undefined ? undefined : w.objects[id]?.kind;
      return k !== undefined && linked(k);
    };
    return (is(x, y - 1) ? 1 : 0) | (is(x + 1, y) ? 2 : 0) | (is(x, y + 1) ? 4 : 0) | (is(x - 1, y) ? 8 : 0);
  }

  private wallMask(x: number, y: number): number {
    return this.linkMask(x, y, (k) => WALL_KINDS.has(k));
  }

  /** Redraws fences and wall pieces next to a tile so they connect up. */
  private refreshNeighbours(x: number, y: number): void {
    const w = this.world!;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const id = w.occupancy[`${x + dx},${y + dy}`];
      const o = id === undefined ? undefined : w.objects[id];
      if (o && (o.kind === 'fence' || o.kind === 'gate' || WALL_KINDS.has(o.kind))) this.putObject(o, false, false);
    }
  }

  /** Doors swing open while a player or villager stands on or next to them. */
  private doorIsOpen(o: WorldObject): boolean {
    const cx = o.x * TILE + TILE / 2;
    const cy = o.y * TILE + TILE / 2;
    const near = (a: { x: number; y: number }) => Math.abs(a.x - cx) < TILE * 1.2 && Math.abs(a.y - cy) < TILE * 1.2;
    for (const a of this.players.values()) if (near(a)) return true;
    for (const a of this.npcs.values()) if (near(a)) return true;
    return false;
  }

  private putObject(o: WorldObject, animate = true, refresh = true): void {
    const old = this.objects.get(o.id);
    // winter: the town's and the holmar's buildings with snow on them (art/tinget.ts `<kind>_snow`)
    const art = (this.snowGround ? this.art.objects[`${o.kind}_snow`] : undefined) ?? this.art.objects[o.kind] ?? null;
    const def = objectDef(o.kind);
    if (!art) {
      old?.lamp?.destroy();
      this.objects.delete(o.id);
      return;
    }
    let variant = (o.variant ?? 0) % art.frames.length;
    const isWall = WALL_KINDS.has(o.kind);
    if (o.kind === 'saga_gate') {
      // the dungeon's look in o.variant; across a corridor that runs sideways it stands on end
      const m = this.linkMask(o.x, o.y, (k) => k === 'saga_gate' || k === 'saga_wall');
      variant = ((o.variant ?? 0) % SAGA_LOOKS) * 2 + (m & 5 && !(m & 10) ? 1 : 0);
    } else if (isWall) {
      // painted colour in o.variant; orientation from the neighbours
      const colour = (o.variant ?? 0) % PAINT_COLORS.length;
      const m = this.wallMask(o.x, o.y);
      const vertical = m & 5 && !(m & 10) ? 1 : 0;
      if (o.kind === 'window') variant = colour * 2 + vertical;
      else if (o.kind === 'door') {
        const open = this.doorIsOpen(o);
        this.doorOpen.set(o.id, open);
        variant = colour * 4 + vertical * 2 + (open ? 1 : 0);
      } else variant = colour * 16 + m;
    }
    if (refresh && (o.kind === 'fence' || o.kind === 'gate' || isWall)) this.refreshNeighbours(o.x, o.y);
    // trees through the year: autumn colours, snow on the branches, blossom
    const look = treeLook(o.kind, o.x, o.y, this.year, this.snowGround, this.extras);
    const frames = look?.frames ?? art.frames;
    const illustration = this.skin ? (this.skin.object(o, this.area, this.year === 'winter' || this.snowGround, this.nightLook) ?? this.skin.gapObject(o)) : undefined;
    const sprite = illustration?.sprite ?? frames[variant] ?? frames[0]!;
    const x = o.x * TILE + (illustration?.ox ?? art.ox);
    const y = o.y * TILE + (illustration?.oy ?? art.oy);
    const tall = sprite.h >= 14 && !def.flat && !FLAT_LOOKING.has(o.kind);
    // a lamp, a torch, a lit house: keep its light when only its picture changes
    let lamp = old?.lamp;
    const spec = lampFor(o.kind, o.kind === 'loot_chest' ? variant : o.variant);
    if (lamp && (!spec || old?.o.kind !== o.kind)) {
      lamp.destroy();
      lamp = undefined;
    }
    // lamps and torches shine from their flame, a little above the middle of their tile
    const lx = o.x * TILE + (def.w * TILE) / 2 + (LAMP_SHIFT[o.kind] ?? 0);
    const ly = o.y * TILE + (def.h * TILE) / 2 - (LAMP_LIFT[o.kind] ?? (o.kind.includes('lamp') || o.kind.includes('torch') ? 6 : 0));
    if (spec && !lamp) lamp = new Lamp(lx, ly, spec);
    else lamp?.moveTo(lx, ly);
    const chimney = on('smoke') ? (o.kind === 'house' ? { x: x + 62, y: y + 2 } : o.kind === 'house_small' ? { x: x + 34.5, y: y + 4 } : undefined) : undefined;
    const view: ObjView = {
      o,
      art: illustration ? null : art,
      sprite,
      frame: variant,
      x,
      y,
      depth: def.flat ? 1 : ON_WALL.has(o.kind) ? o.y * TILE + 1 : (o.y + def.h) * TILE,
      flat: !!def.flat,
      cast: tall,
      blob: o.kind.startsWith('tree') || o.kind === 'palm' || o.kind === 'bush',
      sway: SWAY[o.kind] ?? 0,
      phase: (o.x * 0.7 + o.y * 1.3) % (Math.PI * 2),
      rustle: old?.rustle ?? 0,
      born: animate && !this.loading && !old ? this.t : (old?.born ?? -1),
      lamp,
      leaf: look?.leaf ?? null,
      chimney,
      ownChimney: o.kind === 'house_small',
    };
    this.objects.set(o.id, view);
  }

  private removeObject(id: number): void {
    const ov = this.objects.get(id);
    if (!ov) return;
    ov.lamp?.destroy();
    this.objects.delete(id);
    this.doorOpen.delete(id);
    if (!ov.flat) this.fx.vanish(ov.sprite, ov.x + ov.sprite.w / 2, ov.y + ov.sprite.h / 2, 1, ov.depth);
    this.refreshNeighbours(ov.o.x, ov.o.y);
  }

  private updateDoors(): void {
    for (const [id, open] of this.doorOpen) {
      const o = this.world!.objects[id];
      if (!o) {
        this.doorOpen.delete(id);
        continue;
      }
      if (this.doorIsOpen(o) !== open) this.putObject(o, false, false);
    }
  }

  private putDrop(d: DropState): void {
    this.drops.set(d.id, { d, icon: this.art.icons[d.item], born: this.loading ? -1 : this.t, phase: Math.random() * 6 });
  }

  private removeDrop(id: number): void {
    const dv = this.drops.get(id);
    if (!dv) return;
    this.drops.delete(id);
    if (!dv.icon) return;
    // picked up: it jumps to whoever is nearest
    let best: Actor | null = null;
    let bestD = 30;
    for (const a of this.players.values()) {
      const dist = Math.hypot(a.x - dv.d.x, a.y - dv.d.y);
      if (dist < bestD) {
        bestD = dist;
        best = a;
      }
    }
    if (best) {
      const to = best;
      this.fx.pickup(dv.icon, dv.d.x, dv.d.y, () => to);
    } else this.fx.vanish(dv.icon, dv.d.x, dv.d.y, 0.75, dv.d.y);
  }

  // ------------------------------------------------------------------ actors

  private newActor(kind: Actor['kind'], frames: Sprite[], key: string, x: number, y: number, label: HTMLDivElement, species?: string): Actor {
    return { kind, frames, key, x, y, label, walk: 0, flip: 1, squash: 0, squashV: 0, wasMoving: false, swing: 0, dust: 0, seed: Math.random() * 10, species };
  }

  private makeLabel(text: string, cls: string): HTMLDivElement {
    const el = document.createElement('div');
    el.className = `label ${cls}`;
    el.textContent = text;
    this.labels.appendChild(el);
    return el;
  }

  private putPlayer(p: PlayerState): void {
    const frames = characterSprites(p.appearance, p.outfit);
    const key = frames[0] ? `${frames[0].u0},${frames[0].v0}` : '';
    let actor = this.players.get(p.id);
    if (!actor) {
      actor = this.newActor('player', frames, key, p.x, p.y, this.makeLabel(p.name, p.id === client.me ? 'me' : 'other'));
      // everyone carries a lantern after dark
      actor.lamp = new Lamp(p.x, p.y - 6, { color: [1, 0.82, 0.58], radius: p.id === client.me ? 4.4 : 3.4, strength: 0.85, flicker: 0.25 });
      this.players.set(p.id, actor);
    } else if (actor.key !== key) {
      actor.frames = frames;
      actor.key = key;
    }
    actor.label.textContent = p.name;
    // the saga's newest title under the name
    const title = titleOf(p);
    if (title) actor.label.append(Object.assign(document.createElement('small'), { textContent: `<${title}>` }));
  }

  private removePlayer(id: string): void {
    const a = this.players.get(id);
    if (!a) return;
    a.lamp?.destroy();
    a.weaponLamp?.destroy();
    a.auraLamp?.destroy();
    a.clothLamp?.destroy();
    a.label.remove();
    a.bubble?.remove();
    this.players.delete(id);
  }

  private putAnimal(a: AnimalState): void {
    const variant = (a.variant ?? 0) % (ANIMAL_VARIANTS[a.species] ?? 1);
    const frames = this.skin
      ? ((!a.wear && this.skin.animal(a.species)) || this.skin.gap('creature', a.wear ? `${a.species} (pet gear)` : a.species, 16, 14))
      : animalSprites(a.species, false, client.season === 'jul', variant, a.wear);
    const key = `${a.species}-false-${client.season === 'jul'}-${variant}${a.wear ? `-${JSON.stringify(a.wear)}` : ''}`;
    let actor = this.animals.get(a.id);
    if (!actor) {
      actor = this.newActor('animal', frames, key, a.x, a.y, this.makeLabel(a.name, 'animal'), a.species);
      // the carts and coaches carry a lantern at the front (warm amber, swinging a little)
      {
        // creatures of fire, frost spirits and the golden boar glow in the dark
        const glow = lampForAnimal(a.species);
        if (glow) actor.lamp = new Lamp(a.x, a.y, glow);
      }
      this.animals.set(a.id, actor);
    } else if (actor.key !== key) {
      actor.frames = frames;
      actor.key = key;
    }
    const def = ANIMALS[a.species];
    const mob = def?.mob ?? (def?.predator && !a.owner ? { hp: def.predator.hp } : undefined);
    actor.label.textContent = mob ? `${a.name} ${'♥'.repeat(Math.max(0, a.hp ?? mob.hp))}` : `${a.name}${a.hasProduct ? ' ✨' : ''}${a.hearts > 0 ? ' ' + '♥'.repeat(a.hearts) : ''}`;
    actor.label.classList.toggle('mob', !!mob);
  }

  /** Slain creatures of the painted cast, lying where they fell for their fall clip (illustrated only). */
  private fallen: { species: string; x: number; y: number; flip: number; at: number }[] = [];

  private removeAnimal(id: number, slain = false): void {
    const a = this.animals.get(id);
    if (!a) return;
    if (slain && this.skin && a.species && this.area.startsWith('saga:')) this.fallen.push({ species: a.species, x: a.x, y: a.y, flip: a.flip < 0 ? -1 : 1, at: this.t });
    a.lamp?.destroy();
    a.label.remove();
    this.animals.delete(id);
  }

  // ------------------------------------------------------------------ changes from the server

  private onChange(c: Change): void {
    const world = this.world;
    if (!world || c.t === 'areaData') return;
    const forArea = ('area' in c && c.area) || 'farm';
    if ((c.t === 'terrain' || c.t === 'object' || c.t === 'animal' || c.t === 'drop') && forArea !== this.area) return;
    switch (c.t) {
      case 'terrain':
        this.ground?.set(c.x, c.y);
        break;
      case 'object':
        this.roofsDirty = true;
        if (c.obj) this.putObject(c.obj);
        else this.removeObject(c.id);
        break;
      case 'animal':
        if (c.animal) this.putAnimal(c.animal);
        else this.removeAnimal(c.id, true);
        break;
      case 'drop':
        if (c.drop) this.putDrop(c.drop);
        else this.removeDrop(c.id);
        break;
      case 'player': {
        const p = c.player ?? world.players[c.id];
        if (!c.player || !p || !p.online || (p.area ?? 'farm') !== this.area) this.removePlayer(c.id);
        else this.putPlayer(world.players[c.id] ?? p);
        break;
      }
      case 'hit': {
        if (this.skin && c.area === this.area && (c.kind === 'dmg' || c.kind === 'crit') && !prefs().calm) {
          if (typeof c.on === 'string') {
            const actor = this.players.get(c.on);
            if (actor) actor.hurtUntil = this.t + 0.18;
          } else if (typeof c.on === 'number') {
            const actor = this.animals.get(c.on);
            if (actor) actor.hurtAt = this.t;
          }
        }
        break;
      }
      case 'spell': {
        if (typeof c.by === 'number' && c.spell.startsWith('pet_')) this.petCue.set(c.by, c.spell);
        // a monster's blow lands now (a claw, a shot, a boss's move), or a boss starts gathering a warned move
        if (typeof c.by === 'number' && c.area === this.area) {
          const m = this.animals.get(c.by);
          if (m && c.spell.startsWith('cast_')) {
            const species = world.animals[c.by]?.species ?? '';
            const warn = SAGA_BOSSES[species]?.moves.find((mv) => mv.move === c.spell.slice(5))?.warn ?? 1500;
            m.tellFrom = this.t;
            m.tellUntil = this.t + warn / 1000;
          } else if (m && (c.spell === 'claw' || c.spell.startsWith('mob_') || c.spell.startsWith('land_'))) {
            m.strikeAt = this.t;
            m.tellUntil = this.t;
          }
        }
        // a hero swings their weapon (or staff) with every spell, like the ✋ button
        if (typeof c.by !== 'string' || c.area !== this.area || c.spell.startsWith('cast_') || c.spell.startsWith('land_') || c.spell === 'potion') break;
        const a = this.players.get(c.by);
        if (a) {
          if (this.skin?.painted(world.players[c.by]!)) {
            a.aim = castFacing((c.tx ?? c.x) - c.x, (c.ty ?? c.y) - c.y);
          }
          a.swing = 0.26;
          a.squashV += 1.6;
        }
        break;
      }
      case 'warp': {
        // a blink, a charge, getting up at a rest stone: straight there (the camera too, if it is far)
        const a = this.players.get(c.id);
        if (!a) break;
        if (c.id === client.me && Math.hypot(c.x - a.x, c.y - a.y) > 6 * TILE) this.snapCamera = true;
        a.x = c.x;
        a.y = c.y;
        break;
      }
    }
  }

  private onState(): void {
    const world = client.world;
    if (!world || !this.world) return;
    // monsters casting (a Besvärjare's heal, a Skytt aiming, a boss's move): their tell, from when it began to when it lands
    for (const [ids, c] of Object.entries(sagaSnap()?.c ?? {})) {
      const m = this.animals.get(Number(ids));
      if (!m || (m.tellUntil !== undefined && m.tellUntil > this.t)) continue;
      const now = serverNow();
      if (c[2] <= now) continue;
      m.tellFrom = this.t - (now - c[1]) / 1000;
      m.tellUntil = this.t + (c[2] - now) / 1000;
    }
    for (const [id, snap] of client.snaps.players) {
      const here = (snap.area ?? 'farm') === this.area;
      const p = world.players[id];
      if (p && here && !this.players.has(id)) this.putPlayer(p);
      if (!here && this.players.has(id)) this.removePlayer(id);
    }
    for (const id of [...this.players.keys()]) if (!client.snaps.players.has(id)) this.removePlayer(id);
    for (const [id, snap] of client.snaps.animals) {
      const here = (snap.area ?? 'farm') === this.area;
      if (!here && this.animals.has(id)) this.removeAnimal(id);
    }
  }

  /** The weather over this map (whether or not you are indoors); null in the cave and the bath house. */
  private mapWeather(): WeatherKind | null {
    const w = client.weather;
    if (!w || !this.world || this.cave || this.inside) return null;
    return w.kind;
  }

  private wantSnowGround(): boolean {
    if (client.season === 'jul') return !this.cave && !TIMELESS.has(this.world?.biome ?? '');
    return this.mapWeather() === 'snow' && serverNow() - (client.weather?.since ?? 0) > 25_000;
  }

  private applySeason(): void {
    if (!this.world || !this.ground) return;
    this.snowGround = this.wantSnowGround();
    this.ground.snowy = this.snowGround;
    this.ground.rebuild();
    for (const a of Object.values(this.world.animals)) this.putAnimal(a);
    this.weather.julSnow = client.season === 'jul' && this.area === 'farm';
  }

  // ------------------------------------------------------------------ acting

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const offX = (innerWidth - mainCanvasSize.x) / 2;
    const offY = (innerHeight - mainCanvasSize.y) / 2;
    return { x: this.camX + (clientX - offX - mainCanvasSize.x / 2) / this.z, y: this.camY + (clientY - offY - mainCanvasSize.y / 2) / this.z };
  }

  private screenToTile(clientX: number, clientY: number): { tx: number; ty: number } {
    const w = this.screenToWorld(clientX, clientY);
    return { tx: tileOf(w.x), ty: tileOf(w.y) };
  }

  /** Where a player (id) or an animal (number) stands on screen and how big it is (the dungeons' effects follow them). */
  private spotOf(id: string | number): Spot | null {
    if (typeof id === 'string') {
      // Leave space for the illustrated hood and the top of the walk cycle.
      const p = this.players.get(id);
      return p ? { x: p.x, y: p.y, w: 16, h: this.skin ? 31 : 24 } : null;
    }
    const a = this.animals.get(id);
    const s = a?.frames[0];
    // (a starred monster is drawn bigger: its bars, markers and hits follow its real size)
    const k = STAR[(this.world?.animals[id]?.stars ?? 0) as 1 | 2]?.size ?? 1;
    return a && s ? { x: a.x, y: a.y, w: s.w * k, h: s.h * k } : null;
  }

  /** The touch action button. */
  act(): void {
    this.actFacing();
  }

  /** A quick tap on the joystick's side of a touch screen: in a dungeon, a monster there becomes the target (and a waiting one in reach is woken). */
  tap(clientX: number, clientY: number): void {
    if (this.uiOpen) return;
    const w = this.screenToWorld(clientX, clientY);
    if (this.sagaFx?.pick(w.x, w.y)) attackTarget();
  }

  /** Where a spot of the world is on the screen (px), as the labels are placed. */
  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const z = this.z;
    const cx = Math.round(this.camX * z) / z;
    const cy = Math.round(this.camY * z) / z;
    return { x: Math.round((wx - cx) * z + innerWidth / 2), y: Math.round((wy - cy) * z + innerHeight / 2) };
  }

  /** A spot beside the hero for Hugin to land on: a little to one side and in front, not inside anything marked on the ground. */
  private huginSpot(): { wx: number; wy: number } | null {
    const me = myPlayer();
    if (!me) return null;
    const zones = this.saga ? (this.world?.saga?.zones ?? []) : [];
    const free = (x: number, y: number): boolean => !zones.some((zn) => zn.kind !== 'orb' && Math.hypot(x - zn.x, y - zn.y) <= zn.r * TILE + 10);
    for (const [dx, dy] of [[-30, 10], [30, 10], [-44, -6], [44, -6], [-30, 34], [30, 34], [-60, 16], [60, 16]] as const) if (free(me.x + dx, me.y + dy)) return { wx: me.x + dx, wy: me.y + dy };
    return null;
  }

  /** A tap on another hero in the town or on a holme opens their card (visit their holme, invite them home: ui/menus.ts). */
  private heroAt(wx: number, wy: number): boolean {
    if (this.saga || !this.world || (this.area !== 'farm' && !this.area.startsWith('holme:'))) return false;
    const me = myPlayer();
    for (const p of Object.values(this.world.players)) {
      if (p.id === me?.id || p.bot || !p.online || (p.area ?? 'farm') !== this.area) continue;
      // a hero stands on their feet: the body is the 16 by 24 above the spot
      if (Math.abs(wx - p.x) <= 9 && wy <= p.y + 6 && wy >= p.y - 22) {
        document.dispatchEvent(new CustomEvent('vt:hero', { detail: p.id }));
        return true;
      }
    }
    return false;
  }

  /** Mark the monster under a stationary touch without selecting it. */
  hold(clientX: number, clientY: number, ms: number): void {
    if (this.uiOpen || ms < prefs().hold) return;
    const w = this.screenToWorld(clientX, clientY);
    const mob = this.sagaFx?.mobAt(w.x, w.y) ?? null;
    if (mob !== null) toggleMark(mob);
  }

  private actFacing(): void {
    if (this.uiOpen) return;
    const me = myPlayer();
    if (!me) return;
    const exit = nearbyExit(me, this.world);
    if (exit) return this.actAt(exit.x, exit.y, false);
    const f = facingTile(me);
    this.actAt(f.tx, f.ty, false);
  }

  private actAt(tx: number, ty: number, fromPointer: boolean): void {
    const me = myPlayer();
    if (!me || !this.world) return;
    const ptx = tileOf(me.x);
    const pty = tileOf(me.y);
    if (Math.abs(tx - ptx) > REACH || Math.abs(ty - pty) > REACH) {
      if (fromPointer) {
        // turn towards the tapped tile instead
        const dx = tx - ptx;
        const dy = ty - pty;
        me.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        this.sendMove(true);
      }
      return;
    }
    if (tx !== ptx || ty !== pty) {
      const dx = tx - ptx;
      const dy = ty - pty;
      me.facing = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    }
    // furnishing your own house: a tap on a piece takes it up (and selects it, so the next tap on the floor puts it down)
    if (furnish.on && canFurnish() && objectAt(this.world, tx, ty)) {
      net.send({ t: 'house', a: 'pick', x: tx, y: ty });
      return;
    }
    net.send({ t: 'act', tx, ty });
    const a = this.players.get(me.id);
    if (a) {
      a.squashV += 2.4; // a little bounce
      a.swing = 0.26;
    }
  }

  private sendMove(force = false): void {
    const me = myPlayer();
    if (!me) return;
    const now = performance.now();
    if (!force && now - this.lastMoveSent < 50) return;
    this.lastMoveSent = now;
    net.send({ t: 'move', x: me.x, y: me.y, facing: me.facing, moving: me.moving });
  }

  // ------------------------------------------------------------------ update (60 times a second)

  update(dt: number): void {
    this.t += dt;
    const world = this.world;
    const me = myPlayer();
    if (!world || !me || !this.ground) return;
    if (myArea() !== this.area) return; // a reload is on its way
    const dtMs = dt * 1000;

    // --- own movement (predicted) ---
    let dx = 0;
    let dy = 0;
    // in a dungeon: no walking while fallen or frozen, slower when slowed
    const sagaMul = sagaSpeed();
    if (!this.uiOpen && !me.sleeping && sagaMul > 0) {
      if (keyIsDown('ArrowLeft') || keyIsDown('KeyA')) dx -= 1;
      if (keyIsDown('ArrowRight') || keyIsDown('KeyD')) dx += 1;
      if (keyIsDown('ArrowUp') || keyIsDown('KeyW')) dy -= 1;
      if (keyIsDown('ArrowDown') || keyIsDown('KeyS')) dy += 1;
      if (dx === 0 && dy === 0) {
        dx = this.joystick.dx;
        dy = this.joystick.dy;
      }
      if (keyWasPressed('KeyE') || keyWasPressed('Space')) this.actFacing();
    }
    const running = !this.uiOpen && (keyIsDown('ShiftLeft') || keyIsDown('ShiftRight') || this.runHeld);
    const boost = me.boostUntil !== undefined && me.boostUntil > serverNow() ? BOOST_SPEED_MUL : 1;
    // (Gillet: the dish Rökt fisk makes the hero faster for the whole run; the server allows the same and no more)
    stepPlayer(world, me, dx, dy, dtMs, (me.riding !== undefined ? rideSpeedMul(world, me) : running ? 1.7 : 1) * boost * sagaMul * (1 + (me.runSpeed ?? 0)));
    if (me.moving || this.wasMoving) this.sendMove(!me.moving && this.wasMoving);
    this.wasMoving = me.moving;

    // reconcile with the server if we drifted a lot
    const mySnap = client.snaps.players.get(me.id);
    if (mySnap && Math.hypot(mySnap.x - me.x, mySnap.y - me.y) > 40) {
      me.x = mySnap.x;
      me.y = mySnap.y;
    }

    // --- actors ---
    const k = 1 - Math.pow(0.001, dt);
    const follow = (a: Actor, x: number, y: number, jump: number) => {
      if (Math.hypot(x - a.x, y - a.y) > jump) {
        a.x = x;
        a.y = y;
      } else {
        a.x += (x - a.x) * k;
        a.y += (y - a.y) * k;
      }
    };
    for (const [id, actor] of this.players) {
      const p = world.players[id];
      if (!p) continue;
      if (id === me.id) {
        actor.x = me.x;
        actor.y = me.y;
      } else {
        const snap = client.snaps.players.get(id);
        if (snap) follow(actor, snap.x, snap.y, 64);
      }
      // (a hit-stop holds the picture for a blink: the swing, the step and the squash wait; where the hero stands never does)
      if (!this.sagaFx.held(id)) this.animateActor(actor, p.facing, p.moving, dt, id === me.id && (running || boost > 1) && p.riding === undefined);
      if (this.skin?.painted(p)) {
        if (this.sagaFx.pose(id) === 'down') {
          actor.fallAt ??= this.t;
          actor.swing = 0;
        } else if (actor.fallAt !== undefined) {
          actor.fallAt = undefined;
          actor.riseAt = this.t;
        }
      }
      if (p.sleeping) actor.squash = 0;
    }
    for (const [id, actor] of this.animals) {
      const a = world.animals[id];
      if (!a) continue;
      const rider = isMount(a) ? Object.values(world.players).find((p) => p.riding === id) : undefined;
      const riderActor = rider ? this.players.get(rider.id) : undefined;
      if (riderActor && rider) {
        // glued under its rider (predicted for me, interpolated for others)
        actor.x = riderActor.x;
        actor.y = riderActor.y + 1;
        this.animateActor(actor, rider.facing, rider.moving, dt, false);
        continue;
      }
      if (this.sagaFx.held(id)) continue; // (a hit-stop: the hit monster stands still for a blink)
      const snap = client.snaps.animals.get(id);
      if (snap) follow(actor, snap.x, snap.y, 48);
      this.animateActor(actor, a.facing, a.moving, dt, false);
    }
    for (const [id, actor] of this.npcs) {
      const snap = client.snaps.npcs.get(id);
      if (snap) {
        follow(actor, snap.x, snap.y, 64);
        this.animateActor(actor, snap.facing, snap.moving, dt, false);
      } else this.animateActor(actor, 'down', false, dt, false);
      this.updateNpcTalk(id, actor, me);
    }

    // --- bushes rustle as someone walks through them ---
    for (const a of [...this.players.values(), ...this.animals.values(), ...this.npcs.values()]) {
      if (!a.wasMoving) continue;
      const key = `${tileOf(a.x)},${tileOf(a.y)}`;
      const id = world.occupancy[key];
      const ov = id === undefined ? undefined : this.objects.get(id);
      if (ov && ov.sway) ov.rustle = 1;
    }
    for (const ov of this.objects.values()) if (ov.rustle > 0) ov.rustle = Math.max(0, ov.rustle - dt * 1.6);

    // --- roofs: the one over the room I'm in fades away ---
    const myTile = tileIndex(world, tileOf(me.x), tileOf(me.y));
    if (this.roofsDirty) {
      this.roofsDirty = false;
      releaseRoofs(this.roofs);
      this.roofs = this.cave || this.inside ? [] : buildRoofs(world, myTile);
    }
    for (const r of this.roofs) {
      const target = r.tiles.has(myTile) ? 0 : 1;
      r.alpha = clamp01(r.alpha + Math.sign(target - r.alpha) * dt * 5);
    }

    this.updateDoors();
    this.updateCamera(me, dt);
    this.updateWeather(dt);
    this.updateLight(me, dt);
    this.fx.update(dt);
    this.sagaFx.update(dt);
    this.looksFx.update(dt, (this.fxList = this.fxActors(world)));

    const sc = this.makeScene(world, dt);
    this.scene = sc;
    this.nature.update(sc, this.leafyTrees(sc));
    // the fields' sparrows and butterflies: Astra's paintings with painted art (skin.ts wildlife)
    if (this.skin) this.critters.painted = this.skin.wildlife;
    this.critters.update(sc, Object.values(world.objects));
    this.water.update(sc, this.mapWeather());
    this.homes.update(sc, this.chimneys(sc));
    this.sounds.update(sc, this.nearFire(me));
    if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / 0.45);
  }

  /** What the cozy extras need to know this frame. */
  private makeScene(world: WorldState, dt: number): Scene {
    const [vx, vy, vw, vh] = this.viewRect();
    const movers: { x: number; y: number }[] = [];
    for (const a of this.players.values()) movers.push(a);
    for (const a of this.animals.values()) movers.push(a);
    for (const a of this.npcs.values()) movers.push(a);
    return {
      world,
      art: this.art,
      extras: this.extras,
      t: this.t,
      dt,
      day: (((client.timeMs / DAY_LENGTH_MS) % 1) + 1) % 1,
      sky: this.sky,
      outdoor: this.outdoor,
      lampsOn: this.lampsOn,
      weather: this.mapWeather(),
      year: this.year,
      snowGround: this.snowGround,
      vx,
      vy,
      vw,
      vh,
      where: this.cave ? 'cave' : this.inside ? 'inside' : 'out',
      room: this.inside ? HOUSE_ROOM : null,
      movers,
      water: this.ground?.water ?? [],
      nearLava: this.nearLava(),
    };
  }

  /** 0..1: how close the local player stands to lava (for its bubbling). */
  private nearLava(): number {
    const lava = this.ground?.lava;
    const me = this.world?.players[client.me];
    if (!lava?.length || !me) return 0;
    let best = Infinity;
    for (const [x, y] of lava) best = Math.min(best, Math.hypot((x + 0.5) * TILE - me.x, (y + 0.5) * TILE - me.y));
    return clamp01(1 - best / (7 * TILE));
  }

  /** The turned trees in and around the view, whose leaves fall. */
  private leafyTrees(sc: Scene): LeafyTree[] {
    const out: LeafyTree[] = [];
    for (const ov of this.objects.values()) {
      if (!ov.leaf) continue;
      const s = ov.sprite;
      if (ov.x + s.w < sc.vx - 30 || ov.x > sc.vx + sc.vw + 30 || ov.y + s.h < sc.vy - 30 || ov.y > sc.vy + sc.vh + 30) continue;
      out.push({ x: ov.x, y: ov.y, w: s.w, h: s.h, leaf: ov.leaf, tx: ov.o.x, ty: ov.o.y });
    }
    return out;
  }

  /** 0..1: how close the player stands to a burning torch or stove (for its crackle). */
  private nearFire(me: PlayerState): number {
    let best = 0;
    for (const ov of this.objects.values()) {
      const k = ov.o.kind;
      // (of the dungeons' torches only some are flames: the others hold a crystal, a ghost-light, a pearl, a fairy light…)
      if (k !== 'torch' && k !== 'cave_torch' && k !== 'stove' && k !== 'saga_brazier' && k !== 'prop_fire' && k !== 'prop_fire_surt' && !(k === 'saga_torch' && FLAME_LOOKS.has((ov.o.variant ?? 0) % SAGA_LOOKS))) continue;
      const d = Math.hypot(ov.o.x * TILE + TILE / 2 - me.x, ov.o.y * TILE + TILE / 2 - me.y);
      if (d < 96) best = Math.max(best, 1 - d / 96);
    }
    return best * this.lampsOn;
  }

  /** Chimneys in and just below the view (their smoke drifts up into it). */
  private chimneys(sc: Scene): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (const ov of this.objects.values())
      if (ov.chimney && ov.chimney.x > sc.vx - 40 && ov.chimney.x < sc.vx + sc.vw + 40 && ov.chimney.y > sc.vy - 10 && ov.chimney.y < sc.vy + sc.vh + 80) out.push(ov.chimney);
    return out;
  }

  /** Walk cycle, turning, squash-and-stretch and dust for one actor. */
  private animateActor(a: Actor, facing: Facing, moving: boolean, dt: number, running: boolean): void {
    a.running = running;
    if (moving) a.walk += dt * (running ? 1.5 : 1);
    else a.walk = 0;
    // starting and stopping give a little bounce
    if (moving !== a.wasMoving) a.squashV += moving ? -1.2 : 1.5;
    a.wasMoving = moving;
    // spring back to rest
    a.squashV += (-a.squash * 260 - a.squashV * 16) * dt;
    a.squash += a.squashV * dt;
    // turning around: squeeze through the middle instead of snapping
    if (a.aim && a.swing > 0) facing = a.aim;
    else a.aim = undefined;
    const target = (a.kind === 'animal' ? facing === 'left' : dirOf(facing).flip) ? -1 : 1;
    if (a.flip !== target) a.flip = target > a.flip ? Math.min(target, a.flip + dt * 12) : Math.max(target, a.flip - dt * 12);
    if (a.swing > 0) a.swing = Math.max(0, a.swing - dt);
    if (running && moving) {
      a.dust -= dt;
      if (a.dust <= 0) {
        a.dust = 0.16;
        this.fx.dust(a.x, a.y + 4, 1);
      }
    }
  }

  private updateCamera(me: PlayerState, dt: number): void {
    // what the camera may show: the map, or the room of a house and a little around it
    let bx = 0;
    let by = 0;
    let bw = (this.world ? mapW(this.world) : MAP_W) * TILE;
    let bh = (this.world ? mapH(this.world) : MAP_H) * TILE;
    if (this.inside) {
      bx = (HOUSE_ROOM.x - 1) * TILE;
      by = (HOUSE_ROOM.y - 1.5) * TILE;
      bw = (HOUSE_ROOM.w + 2) * TILE;
      bh = (HOUSE_ROOM.h + 2.5) * TILE;
    }
    let tx = me.x;
    let ty = me.y;
    if (this.inside) {
      tx = (HOUSE_ROOM.x + HOUSE_ROOM.w / 2) * TILE;
      ty = (HOUSE_ROOM.y + HOUSE_ROOM.h / 2) * TILE;
    } else if (me.moving) {
      // look a little ahead of where you are going
      tx += me.facing === 'left' ? -10 : me.facing === 'right' ? 10 : 0;
      ty += me.facing === 'up' ? -7 : me.facing === 'down' ? 7 : 0;
    }
    // inside the farmhouse the camera comes closer, so the little room fills the screen
    let z = this.zoom;
    if (this.inside) {
      // the whole house on screen (to see what you are decorating), as big as it fits
      const fit = Math.min(mainCanvasSize.x / ((HOUSE_ROOM.w + 1) * TILE), mainCanvasSize.y / ((HOUSE_ROOM.h + 3) * TILE));
      z = Math.max(1, Math.min(fit < 3 ? Math.floor(fit * 4) / 4 : Math.floor(fit), this.zoom * 2));
    }
    this.z = z;
    const vw = mainCanvasSize.x / z;
    const vh = mainCanvasSize.y / z;
    const clampTo = (v: number, lo: number, size: number, view: number) => (view >= size ? lo + size / 2 : Math.min(lo + size - view / 2, Math.max(lo + view / 2, v)));
    tx = clampTo(tx, bx, bw, vw);
    ty = clampTo(ty, by, bh, vh);
    if (this.snapCamera) {
      this.camX = tx;
      this.camY = ty;
      this.snapCamera = false;
    } else {
      const k = 1 - Math.pow(0.0005, dt);
      this.camX += (tx - this.camX) * k;
      this.camY += (ty - this.camY) * k;
    }
    // whole screen pixels, so the pixel art stays crisp
    const cx = Math.round(this.camX * z) / z;
    const cy = Math.round(this.camY * z) / z;
    setCameraScale(TILE * z);
    setCameraPos(vec2(cx / TILE, -cy / TILE));
  }

  private updateWeather(dt: number): void {
    // a run stop's atmosphere (plans/06 PR 7): the snapshot's look picks it, outside a run (or a dungeon) there is none
    const run = this.saga ? myRun() : null;
    this.atmo.lite = this.touch;
    this.atmo.applyAtmosphere(run ? runAtmosphere(run) : null);
    const kind = this.atmo.weatherKind ?? this.mapWeather();
    const w = client.weather;
    // a weather the atmosphere asks for has no server timeline: show it from the start
    this.weather.setKind(this.inside && !this.atmo.weatherKind ? null : kind, this.atmo.weatherKind ? undefined : w?.prev, this.atmo.weatherKind ? 1e9 : serverNow() - (w?.since ?? 0), this.t, !!this.atmo.weatherKind);
    const [vx, vy, vw, vh] = this.viewRect();
    this.weather.update(dt, vx, vy, vw, vh, this.t);
    this.atmo.update(dt, vw, vh);
    const snowy = this.wantSnowGround();
    if (snowy !== this.snowGround && this.ground) {
      this.snowGround = snowy;
      this.ground.snowy = snowy;
      this.ground.rebuild();
      if (on('seasons')) for (const ov of [...this.objects.values()]) if (SNOWY.has(ov.o.kind) || this.art.objects[`${ov.o.kind}_snow`]) this.putObject(ov.o, false, false);
    }
    // painted buildings with night paintings (the hall, the trunk) change over at dusk and dawn
    const night = this.darkness() > 0.5;
    if (night !== this.nightLook) {
      this.nightLook = night;
      if (this.skin) for (const ov of [...this.objects.values()]) if (this.skin.hasNight(ov.o.kind)) this.putObject(ov.o, false, false);
    }
  }

  /** Sky colour, sun shadows, and every lamp's brightness for this frame. */
  private updateLight(me: PlayerState, dt: number): void {
    const kind = this.mapWeather();
    let sky = skyLight(client.timeMs, kind, client.season);
    this.outdoor = sky;
    let on = smooth((sky.dark - 0.12) / 0.5);
    if (this.cave) {
      // the caves out in the world are for exploring, not fighting: a little less pitch black than the troll cave;
      // a saga dungeon is as dark as a cave but in its own colour, so its torches and rest stones pool light
      const amb: [number, number, number] = this.saga ? scaledAmbient(dungeonAmbient(this.saga), this.atmo.look) : this.area === 'dungeon' ? [0.2, 0.19, 0.27] : [0.3, 0.28, 0.37];
      sky = { ...sky, ambient: amb, dark: 1, shadowAlpha: 0, wind: 0 };
      on = 1;
    } else if (this.inside) {
      // indoors: daylight through the windows, cosy lamp light at night
      const d = sky.dark;
      sky = { ...sky, ambient: [lerp(1, 0.4, d), lerp(0.97, 0.34, d), lerp(0.92, 0.36, d)], shadowAlpha: 0, wind: 0 };
      on = smooth(d * 1.4);
    }
    if (me.sleeping) {
      // eyes closed: everything fades to dark except a little glow around the bed
      sky = { ...sky, ambient: [0.05, 0.045, 0.08], shadowAlpha: 0 };
      on = 1;
    }
    this.sky = sky;
    this.lampsOn += (on - this.lampsOn) * Math.min(1, dt * 2);
    const flash = this.weather.flash;
    const [r, g, b] = sky.ambient;
    setAmbient(Math.min(1, r + flash * 0.9), Math.min(1, g + flash * 0.95), Math.min(1, b + flash));

    // lamps (a lantern only outdoors after dark, or in the cave; the one in bed glows softly; in a saga dungeon as
    // bright as its floor allows). Indoors, the haze of lamps outside the room would show over the dark around it.
    const lit = this.lampsOn * (this.saga && this.cave ? dungeonLamps(this.saga) * this.atmo.lampReachScale : 1);
    const room = this.inside ? HOUSE_ROOM : null;
    const inRoom = (l: Lamp) => !room || (l.x >= room.x * TILE && l.x < (room.x + room.w) * TILE && l.y >= room.y * TILE && l.y < (room.y + room.h) * TILE);
    for (const ov of this.objects.values()) ov.lamp?.update(lit, this.t, inRoom(ov.lamp));
    for (const [id, a] of this.players) {
      if (!a.lamp) continue;
      const p = this.world!.players[id];
      const carried = (this.cave ? 1 : this.inside ? 0 : 1) * (p?.sleeping ? 0.6 : 1);
      a.lamp.level += (carried - a.lamp.level) * Math.min(1, dt * 3);
      a.lamp.moveTo(a.x, a.y - 6);
      a.lamp.update(lit, this.t);
      if (p) {
        this.updateWeaponLamp(a, p, lit);
        this.updateGlowLamps(a, p, lit);
      }
    }
    for (const [id, a] of this.animals) {
      if (!a.lamp) continue;
      const an = this.world!.animals[id];
      // a glowing creature shines from its middle
      if (an) a.lamp.moveTo(a.x, a.y + 4 - (ANIMAL_SIZE[an.species]?.h ?? 16) / 2);
      a.lamp.update(lit, this.t);
    }
    for (const f of this.flashLamps) {
      f.fl.t -= dt;
      f.lamp.level = clamp01(f.fl.t / f.fl.dur);
      f.lamp.update(1, this.t);
    }
    const gone = this.flashLamps.filter((f) => f.fl.t <= 0);
    for (const f of gone) f.lamp.destroy();
    if (gone.length) this.flashLamps = this.flashLamps.filter((f) => f.fl.t > 0);

    // fireflies on warm nights, outdoors
    const month = new Date().getMonth();
    const warm = month >= 4 && month <= 8;
    const want = !this.cave && !this.inside && kind !== 'rain' && kind !== 'storm' && kind !== 'snow' && (warm || client.season === 'midsommar') ? Math.round(14 * smooth((sky.dark - 0.5) / 0.3)) : 0;
    const [vx, vy, vw, vh] = this.viewRect();
    while (this.fireflies.length < want) this.fireflies.push({ x: vx + Math.random() * vw, y: vy + Math.random() * vh, vx: 0, vy: 0, phase: Math.random() * 10 });
    if (this.fireflies.length > want) this.fireflies.length = want;
    for (const f of this.fireflies) {
      f.vx += (Math.random() - 0.5) * 60 * dt - f.vx * dt;
      f.vy += (Math.random() - 0.5) * 60 * dt - f.vy * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < vx - 20 || f.x > vx + vw + 20 || f.y < vy - 20 || f.y > vy + vh + 20) {
        f.x = vx + Math.random() * vw;
        f.y = vy + Math.random() * vh;
      }
    }
  }

  /** A light that fades out over `dur` seconds (explosions). */
  private flash(x: number, y: number, radius: number, color: [number, number, number], dur: number): void {
    const lamp = new Lamp(x, y, { color, radius, strength: 1, always: true, glow: 3 });
    this.flashLamps.push({ lamp, fl: { t: dur, dur } });
  }

  /** Straight into the light map: at night the lit windows throw soft patches of light onto the ground in front. */
  private paintLight(): void {
    if (!this.world) return;
    this.sagaFx.paintLight();
    const [vx, vy, vw, vh] = this.viewRect();
    // lava lights up its surroundings, day and night
    const lava = this.ground?.lava ?? [];
    if (lava.length && !this.inside) {
      const glow = this.art.glow;
      for (const [x, y] of lava) {
        const px = x * TILE + TILE / 2;
        const py = y * TILE + TILE / 2;
        if (px < vx - 40 || px > vx + vw + 40 || py < vy - 40 || py > vy + vh + 40) continue;
        const fl = 0.85 + 0.15 * Math.sin(this.t * 2.1 + x * 1.7 + y * 2.3);
        drawSprite(glow, px, py, TILE * 3, TILE * 3, 0, rgba(1, 0.42, 0.12, 0.32 * fl));
      }
    }
    if (!on('windows') || this.inside || this.cave) return;
    const lit = this.lampsOn;
    if (lit < 0.02) return;
    const beam = this.extras.beam;
    for (const ov of this.objects.values()) {
      const panes = ov.art?.panes[ov.frame];
      if (!panes?.length) continue;
      const s = ov.sprite;
      if (ov.x + s.w < vx - 40 || ov.x > vx + vw + 40 || ov.y + s.h < vy - 40 || ov.y > vy + vh + 60) continue;
      const fl = 0.92 + 0.08 * Math.sin(this.t * 1.3 + ov.phase * 3);
      for (const p of panes) {
        // from the foot of the wall under the pane, fading out over the ground
        const len = 20 + p.w * 1.4;
        drawSprite(beam, ov.x + p.x + p.w / 2, ov.y + s.h - 2 + len / 2, p.w * 1.5 + 6, len, 0, rgba(1, 0.72, 0.4, 0.5 * lit * fl));
      }
    }
  }

  /** The visible part of the world in world pixels: x, y, width, height. */
  private viewRect(): [number, number, number, number] {
    const vw = mainCanvasSize.x / this.z;
    const vh = mainCanvasSize.y / this.z;
    return [this.camX - vw / 2, this.camY - vh / 2, vw, vh];
  }

  // ------------------------------------------------------------------ villagers' chatter and bubbles

  private talkOf(id: string) {
    let st = this.talk.get(id);
    if (!st) {
      st = { partner: null, until: 0, text: '', cooldownUntil: 0 };
      this.talk.set(id, st);
    }
    return st;
  }

  /** Speech bubbles: greet a player who comes close, chat with another villager, or show a quest marker. */
  private updateNpcTalk(id: string, actor: Actor, me: PlayerState): void {
    const now = performance.now();
    const st = this.talkOf(id);
    const world = client.world!;
    const near = Math.hypot(me.x - actor.x, me.y - actor.y) < 2.5 * TILE ? me.id : null;
    let npcNear: string | null = null;
    if (!near)
      for (const [oid, other] of this.npcs) {
        if (oid === id) continue;
        if (Math.hypot(other.x - actor.x, other.y - actor.y) < 2.2 * TILE) npcNear = oid;
      }
    const partner = near ?? npcNear;
    if (partner && partner !== st.partner && now > st.cooldownUntil) {
      const lines = NPC_LINES[id];
      const f = client.timeMs / DAY_LENGTH_MS;
      const pool = (near ? (f < 0.25 ? lines?.morning : f > 0.65 ? lines?.evening : lines?.day) : lines?.meet) ?? [];
      if (pool.length) {
        st.text = pool[Math.floor(Math.random() * pool.length)]!.replace('{name}', me.name);
        st.until = now + 3500 + (npcNear ? Math.random() * 2000 : 0);
      }
      st.partner = partner;
      st.cooldownUntil = now + 8000;
    }
    if (!partner) st.partner = null;

    const quests = world.quests.filter((q) => q.npc === id && !me.questsDone.includes(q.id));
    const canHandIn = quests.some((q) => countItem(me.inventory, q.want.item) >= q.want.count);
    // the saga's markers: yellow ! for something new, yellow ? to hand in, grey ? while it goes on
    const saga = sagaMarker(id);
    let text = '';
    let cls = 'bubble';
    if (now < st.until) text = st.text;
    else if (saga && !saga.cls.endsWith('busy')) ({ text, cls } = saga);
    else if (canHandIn) {
      text = '❗';
      cls = 'bubble marker';
    } else if (quests.length) {
      text = '?';
      cls = 'bubble marker';
    } else if (saga) ({ text, cls } = saga);
    if (text) {
      if (!actor.bubble) actor.bubble = this.makeLabel(text, cls);
      actor.bubble.className = `label ${cls}`;
      actor.bubble.textContent = text;
    } else if (actor.bubble) {
      actor.bubble.remove();
      actor.bubble = undefined;
    }
  }

  private updateBubble(actor: Actor, p: PlayerState): void {
    const glyph = p.sleeping ? EMOTE_GLYPH.sova! : p.emote && p.emote.until > serverNow() ? (EMOTE_GLYPH[p.emote.id] ?? p.emote.id) : null;
    if (p.emote?.id === 'vissla' && actor.whistled !== p.emote.until) {
      actor.whistled = p.emote.until;
      const me = myPlayer();
      if (me && Math.hypot(me.x - actor.x, me.y - actor.y) < 12 * TILE) SFX.whistle();
    }
    // a fresh chat line wins over an emote
    const chat = client.chatBubbles.get(p.id);
    const said = chat && chat.until > performance.now() ? chat.text : null;
    const text = said ?? glyph;
    if (!text) {
      actor.bubble?.remove();
      actor.bubble = undefined;
      return;
    }
    if (!actor.bubble) actor.bubble = this.makeLabel(text, 'bubble');
    actor.bubble.className = `label bubble ${said ? 'chat' : 'emote'}`;
    if (actor.bubble.textContent !== text) actor.bubble.textContent = text;
  }

  // ------------------------------------------------------------------ drawing

  /** How a rider sits: on a horse or moped high up, in a car lower with the legs hidden. */
  private rideInfo(p: PlayerState): { lift: number; cropLegs: boolean } {
    if (p.riding === undefined) return { lift: 0, cropLegs: false };
    const a = this.world!.animals[p.riding];
    if (a?.species === 'car') return { lift: 4, cropLegs: true };
    return { lift: RIDE_LIFT[a?.species ?? ''] ?? 7, cropLegs: false };
  }

  /**
   * A sun shadow from the foot line (bx, by): long and leaning in the morning and evening, short and behind at noon.
   * `len` scales its length; `depth` (pixels) is how far back the thing reaches, so even with the sun straight to
   * the side its shadow has some breadth.
   */
  private castShadow(s: Sprite, bx: number, by: number, w: number, h: number, len: number, depth: number, mirror = 1): void {
    const sky = this.sky;
    if (sky.shadowAlpha <= 0.01) return;
    const L = sky.shadowLen * len;
    drawSheared(s, bx, by, w * mirror, h, sky.shadowX * L, sky.shadowY * L - depth / h, rgba(0, 0, 0.06, sky.shadowAlpha));
  }

  /** Before LittleJS draws its objects: ground, shadows, then everything y-sorted, then the weather. */
  render(): void {
    const world = this.world;
    const me = myPlayer();
    if (!world || !me || !this.ground) return;
    const art = this.art;
    const t = this.t;
    const [vx, vy, vw, vh] = this.viewRect();
    const inView = (x: number, y: number, w: number, h: number) => x + w > vx - 8 && x < vx + vw + 8 && y + h > vy - 8 && y < vy + vh + 8;
    const waterFrame = Math.floor(t / 0.4) % 2;
    const wind = this.sky.wind;

    // --- ground ---
    this.ground.draw(Math.floor(vx / TILE) - 1, Math.floor(vy / TILE) - 1, Math.ceil((vx + vw) / TILE), Math.ceil((vy + vh) / TILE), waterFrame);
    const sc = this.scene;
    if (sc) {
      // the deep under the islets of the town and the holmar
      drawVoidDepth(sc);
      drawBridgeRails(sc, !!this.skin);
      // lily pads, wet earth and puddles, fallen leaves; dew in the morning sun
      // (painted: no pixel lily pads or leaves over the paintings)
      if (!this.skin) {
        this.water.drawGround(sc);
        this.nature.drawGround(sc, this.leafyTrees(sc));
      }
      setAdditiveBlendMode(true);
      this.nature.drawDew(sc);
      setAdditiveBlendMode(false);
    }
    // sunlight glinting on water (warm at golden hour)
    if (this.sky.shadowAlpha > 0.05 && !this.cave) {
      const sp = art.fx.sparkle?.[1];
      if (sp) {
        setAdditiveBlendMode(true);
        for (const [x, y] of this.ground.water) {
          const px = x * TILE;
          const py = y * TILE;
          if (!inView(px, py, TILE, TILE)) continue;
          const tw = Math.sin(t * 2.2 + x * 1.7 + y * 2.9);
          if (tw < 0.82) continue;
          const g = this.sky.golden;
          const a = ((tw - 0.82) / 0.18) * this.sky.shadowAlpha * 2.4;
          drawSprite(sp, px + ((x * 7 + y * 3) % 11) + 3, py + ((x * 5 + y * 11) % 9) + 4, 5, 5, 0, rgba(1, 1 - g * 0.15, 1 - g * 0.45, a));
        }
        setAdditiveBlendMode(false);
      }
    }

    this.skin?.decorate(inView);

    // flat things lie on the ground under everything
    for (const ov of this.objects.values()) if (ov.flat && inView(ov.x, ov.y, ov.sprite.w, ov.sprite.h)) drawSprite(this.stepped(ov) ?? ov.sprite, ov.x + ov.sprite.w / 2, ov.y + ov.sprite.h / 2);

    // --- shadows: soft ones under trees and feet, and the sun's ---
    const blob = art.fx.shadowBig?.[0];
    const small = art.fx.shadow?.[0];
    for (const ov of this.objects.values()) {
      if (ov.flat || !inView(ov.x - 40, ov.y - 40, ov.sprite.w + 80, ov.sprite.h + 80)) continue;
      if (ov.blob && blob) drawSprite(blob, ov.o.x * TILE + TILE / 2, (ov.o.y + 1) * TILE - 2, blob.w, blob.h, 0, alpha(0.7));
      if (ov.cast) {
        const s = ov.sprite;
        const tree = ov.o.kind.startsWith('tree') || ov.o.kind === 'palm';
        this.castShadow(s, ov.x + s.w / 2, ov.y + s.h, s.w, s.h, tree ? 1 : 0.8, Math.min(s.w, s.h) * 0.4);
      }
    }
    if (small) {
      for (const [id, a] of this.players) {
        const p = world.players[id];
        if (!p || !inView(a.x - 30, a.y - 40, 60, 60)) continue;
        if (p.riding !== undefined) continue;
        drawSprite(small, a.x, a.y + 3, small.w, small.h, 0, alpha(0.6));
        const s = this.skin?.hero(a.aim ? { ...p, facing: a.aim } : p, a, t, prefs().calm) ?? this.characterFrame(a, p.facing, p.moving);
        if (s && this.sagaFx.pose(id) !== 'down') this.castShadow(s, a.x, a.y + 4, s.w, s.h, 0.85, 3, a.flip < 0 ? -1 : 1);
      }
      for (const [id, a] of this.npcs) {
        if (!inView(a.x - 30, a.y - 40, 60, 60)) continue;
        drawSprite(small, a.x, a.y + 3, small.w, small.h, 0, alpha(0.6));
        const snap = client.snaps.npcs.get(id);
        const s = this.characterFrame(a, snap?.facing ?? 'down', snap?.moving ?? false);
        if (s) this.castShadow(s, a.x, a.y + 4, s.w, s.h, 0.85, 3, a.flip < 0 ? -1 : 1);
      }
      for (const [id, a] of this.animals) {
        const an = world.animals[id];
        if (!an || !inView(a.x - 40, a.y - 40, 80, 60)) continue;
        const size = ANIMAL_SIZE[an.species] ?? { w: 16, h: 16 };
        const hop = this.hopOf(a);
        const k = 1 - hop / 8;
        drawSprite(small, a.x, a.y + 2, (size.w / 12) * small.w * k, small.h * k, 0, alpha(0.5 * k));
        const s = this.skin?.creatureFrame(an.species, a.wasMoving, a.walk, t, prefs().calm, a.hurtAt, a) ?? a.frames[a.wasMoving ? Math.floor(a.walk * 5) % 2 : 0];
        if (s) this.castShadow(s, a.x, a.y + 4 - hop, s.w, s.h, 0.75, s.h * 0.3, a.flip < 0 ? -1 : 1);
      }
    }

    // the dungeons' marks on the ground: a boss's attacks on their way, runes, the ring under your target
    this.atmo.drawGround(vx, vy, vw, vh, this.t);
    this.sagaFx.drawGround();

    // --- everything else, back to front ---
    const q = this.queue;
    if (this.area === 'farm') this.skin?.queueTown(q, world, t, prefs().calm);
    // the painted fall of what was just slain, then it is gone
    if (this.skin && this.fallen.length) {
      this.fallen = this.fallen.filter((f) => {
        const ms = (t - f.at) * 1000;
        const s = this.skin!.creatureFall(f.species, prefs().calm ? 1e9 : ms);
        if (!s || !inView(f.x - 40, f.y - 60, 80, 80)) return !!s;
        const fade = Math.min(1, Math.max(0, 1 - (ms - 500) / 600));
        q.push(f.y + 4, s, f.x, f.y + 4 - s.h / 2, s.w * f.flip, s.h, 0, alpha(fade));
        return true;
      });
    }
    // Fade every foreground crown touching a silhouette. Even several layers
    // should leave the beach hunt legible without changing terrain or collision.
    const beach = this.skin && this.area === 'zone:midgard' && vy < 20 * TILE;
    const silhouettes = beach ? [{ x: me.x, y: me.y }] : undefined;
    if (silhouettes) {
      for (const a of this.animals.values()) {
        if (a.species === 'jattekrabba' && a.y < 20 * TILE && inView(a.x - TILE, a.y - TILE, 2 * TILE, 2 * TILE)) silhouettes.push(a);
      }
    }
    for (const ov of this.objects.values()) {
      if (ov.flat) continue;
      const s = ov.sprite;
      if (!inView(ov.x, ov.y, s.w, s.h)) continue;
      let sprite = s;
      if (ov.art?.animated && ov.art.frames.length > 1) sprite = ov.art.frames[Math.floor(t / 0.4) % ov.art.frames.length] ?? s;
      else sprite = this.stepped(ov) ?? s;
      const footX = ov.x + s.w / 2;
      const footY = ov.y + s.h;
      let angle = 0;
      if (ov.sway) {
        angle = ov.sway * wind * (Math.sin(t * 1.6 + ov.phase) * 0.65 + Math.sin(t * 2.9 + ov.phase * 1.7) * 0.35);
        if (ov.rustle > 0) angle += Math.sin(ov.rustle * 22) * ov.rustle * ov.sway * 2.2;
      }
      let sx = 1;
      let sy = 1;
      if (ov.born >= 0 && t - ov.born < 0.45) {
        const k = easeOutBack((t - ov.born) / 0.45);
        sx = 0.4 + 0.6 * k;
        sy = 0.4 + 0.6 * k;
      }
      const w = s.w * sx;
      const h = s.h * sy;
      const cx = footX + Math.sin(angle) * (h / 2);
      const cy = footY - Math.cos(angle) * (h / 2);
      const coversHero = this.skin && !ov.art && ov.depth > me.y + 4 && Math.abs(me.x - cx) < w * 0.41 && me.y > cy - h / 2 && me.y < cy + h / 2;
      let tint = coversHero ? alpha(0.38) : WHITE;
      if (silhouettes && (ov.o.kind === 'tree' || ov.o.kind === 'tree_pine')) {
        const covers = (actor: { x: number; y: number }) =>
          ov.depth >= actor.y + 4 && Math.abs(actor.x - cx) < w / 2 + TILE && actor.y + 4 >= cy - h / 2;
        if (silhouettes.some(covers)) tint = alpha(0.06);
      }
      q.push(ov.depth, sprite, cx, cy, w, h, angle, tint);
      // The blue root is a personal story detail on the left jamb, never a world object.
      if (ov.o.kind === 'saga_gate' && this.area === 'zone:midgard') {
        const root = this.skin?.cryptRoot();
        if (root) q.push(ov.depth + 0.01, root, cx - w * 0.32, footY - root.h / 2, root.w, root.h);
      }
      // a weapon, shield or amulet put on a gear stand hangs on its arms
      if (ov.o.kind === 'gear_stand' && ov.o.data) {
        // (a look from the owner's collection stands there with its shine; an old stand holds an item)
        const shown = ov.o.data.startsWith(STAND_PREFIX) ? lookSprite(ov.o.data.slice(STAND_PREFIX.length)) : this.art.icons[ov.o.data];
        if (shown) q.push(ov.depth + 0.01, shown, ov.x + s.w / 2, ov.y + 17, 15, 15, 0);
      }
    }
    for (const dv of this.drops.values()) {
      if (!dv.icon) continue;
      const d = dv.d;
      if (!inView(d.x - 8, d.y - 12, 16, 20)) continue;
      const bob = 1.5 - 1.5 * Math.cos((t + dv.phase) * Math.PI * 1.6);
      let sc = 0.75;
      let lift = bob;
      if (dv.born >= 0 && t - dv.born < 0.5) {
        const k = (t - dv.born) / 0.5;
        sc = 0.75 * easeOutBack(Math.min(1, k * 1.6));
        lift += Math.sin(k * Math.PI) * 10; // tossed out in a little arc
      }
      if (small) q.push(d.y - 1, small, d.x, d.y + 4, small.w * 0.6, small.h * 0.6, 0, alpha(0.35));
      q.push(d.y, dv.icon, d.x, d.y - lift, dv.icon.w * sc, dv.icon.h * sc);
    }
    for (const [id, a] of this.players) {
      const p = world.players[id];
      if (!p || !inView(a.x - 20, a.y - 40, 40, 50)) continue;
      this.queueCharacter(a, p);
      this.updateBubble(a, p);
      a.label.classList.toggle('talking', client.talking.has(id));
    }
    for (const [id, a] of this.npcs) {
      if (!inView(a.x - 20, a.y - 40, 40, 50)) continue;
      const snap = client.snaps.npcs.get(id);
      const painted = this.skin?.npcFrame(id, snap?.facing ?? 'down', snap?.moving ?? false, a.walk, t, prefs().calm);
      this.queueCharacterAt(a, snap?.facing ?? 'down', snap?.moving ?? false, 0, false, painted);
    }
    for (const [id, a] of this.animals) {
      const an = world.animals[id];
      if (!an || !inView(a.x - 30, a.y - 64, 60, 74)) continue;
      const rider = isMount(an) ? Object.values(world.players).some((p) => p.riding === id) : false;
      // a pet in gear is painted once its gear is (else the pixel pet wears the pixel gear)
      const paintedWear = !an.wear || !!this.skin?.petWearPainted(an.wear);
      const paintedPet = paintedWear ? this.skin?.creatureFrame(an.species, a.wasMoving, a.walk, t, prefs().calm, a.hurtAt, a) : undefined;
      const petGear = an.wear && paintedPet ? this.skin?.petGear(an.wear) : undefined;
      const s = paintedPet || a.frames[a.wasMoving ? Math.floor(a.walk * 5) % 2 : 0];
      if (!s) continue;
      const hop = rider ? 0 : this.hopOf(a);
      // Stjärnmonster: one star is 15 % bigger, two stars 30 %
      const big = STAR[(an.stars ?? 0) as 1 | 2]?.size ?? 1;
      const w = s.w * big * (1 + a.squash * 0.6) * turnScale(a.flip);
      const h = s.h * big * (1 - a.squash * 0.6);
      // a pet: a small bounce in its step, and in a fight a pose when it acts that reads at sprite size, by what it does:
      // bite and ram lunge, pounce leaps, purr hops and floats a heart, guard rears up, howl lifts its nose, peck dips, dig dips and throws dirt
      if (an.petKind) {
        const bob = a.wasMoving && Math.floor(a.walk * 5) % 2 === 1 ? 1 : 0;
        let dx = 0;
        let dy = -bob;
        let ang = 0;
        let sw = w;
        let sh = h;
        let tint: ReturnType<typeof rgba> | undefined;
        if (an.pf) {
          const since = serverNow() - (an.pf.actAt ?? 0);
          const act = since >= 0 && since < 650 ? Math.sin((since / 650) * Math.PI) : 0; // (a pose is held for about half a second so it can be seen)
          const side = a.flip < 0 ? -1 : 1;
          const cue = act > 0 ? this.petCue.get(id) : undefined;
          switch (cue) {
            case 'pet_pounce':
              dx = side * act * 7;
              dy -= act * 9;
              ang = side * act * 0.5;
              break;
            case 'pet_purr':
              dy -= act * 3;
              this.petHeart(q, a.x - side * 1, a.y + 4 - hop - sh - 3 - act * 5, act);
              break;
            case 'pet_roar':
              sw = w * (1 + 0.22 * act);
              sh = h * (1 + 0.3 * act);
              ang = -side * act * 0.35;
              break;
            case 'pet_howl':
              ang = -side * act * 0.55;
              dy -= act * 2;
              break;
            case 'pet_mark':
              ang = side * act * 0.55;
              dy += act;
              break;
            case 'pet_dig':
              ang = side * act * 0.45;
              dy += act;
              dx = Math.sin(this.t * 50) * act * 0.7;
              this.petDirt(q, a.x + side * 7, a.y + 4, act);
              break;
            case 'pet_ram':
              dx = side * act * 6;
              ang = side * act * 0.25;
              break;
            case undefined:
              break;
            default:
              // pet_bite and anything new: a lunge
              dx = side * act * 3;
              dy -= act * 4;
              ang = side * act * 0.32;
          }
          const shake = an.pf.st === 'scared' ? Math.sin(this.t * 45) * 0.9 : 0;
          dx += shake;
          tint = an.pf.st === 'hidden' ? alpha(0.4) : an.pf.st === 'scared' ? rgba(0.72, 0.82, 1, 1) : undefined;
        }
        q.push(a.y + 4, s, a.x + dx, a.y + 4 - hop - sh / 2 + dy, sw, sh, ang, tint);
        // its painted gear at the painting's sockets, scaled and mirrored with it
        if (petGear) {
          const kx = sw / s.w;
          const ky = sh / s.h;
          for (const g of petGear) q.push(a.y + 4.01, g.s, a.x + dx + (g.x - g.ax) * kx, a.y + 4 - hop + dy + (g.y - g.ay) * ky, g.s.w * kx, g.s.h * ky, ang, tint);
        }
        continue;
      }
      // a hit monster flashes white for a moment
      const fl = this.sagaFx.flashOf(id);
      const add = fl > 0 ? rgba(fl, fl, fl, 0) : 0;
      q.push(a.y + 4, s, a.x, a.y + 4 - hop - h / 2, w, h, 0, undefined, add);
      // a special pack monster carries its role's gear (a leafy staff, a bow, a round shield): its own quad on top of the body,
      // mirrored with it; one of Loke's illusions carries a ghostly one
      const gear = an.role ? roleGearSprite(an.role, an.species, a.wasMoving ? Math.floor(a.walk * 5) % 2 : 0) : null;
      if (gear) {
        const kx = w / s.w;
        const ky = h / s.h;
        const gx = (gear.x + gear.s.w / 2 - s.w / 2) * kx;
        const gy = (gear.y + gear.s.h / 2 - s.h / 2) * ky;
        q.push(a.y + 4.01, gear.s, a.x + gx, a.y + 4 - hop - h / 2 + gy, gear.s.w * kx, gear.s.h * ky, 0, isIllusion(an.variant) && !!SAGA_MOBS_[an.species] ? rgba(0.75, 0.9, 1, 0.6) : undefined, add);
      }
    }
    for (const r of this.roofs) if (r.alpha > 0.01 && inView(r.x, r.y, r.sprite.w, r.sprite.h)) q.push(r.depth, r.sprite, r.x + r.sprite.w / 2, r.y + r.sprite.h / 2, r.sprite.w, r.sprite.h, 0, alpha(r.alpha));
    // the cursor on the tile you would use
    const target = !this.touch && this.hoverTile ? this.hoverTile : facingTile(me);
    const inReach = Math.abs(target.tx - tileOf(me.x)) <= REACH && Math.abs(target.ty - tileOf(me.y)) <= REACH;
    const cursor = this.skin?.cursor() ?? art.fx.cursor?.[0];
    if (cursor && inReach && !this.uiOpen) {
      const pulse = 1 + Math.sin(t * 5) * 0.04;
      const behind = this.skin && Math.abs(target.tx * TILE + TILE / 2 - me.x) < 14 && target.ty * TILE < me.y;
      q.push(behind ? me.y + 3 : 9000, cursor, target.tx * TILE + TILE / 2, target.ty * TILE + TILE / 2, cursor.w * pulse, cursor.h * pulse, 0, alpha(0.85));
    }
    // the village houses get a chimney to smoke from
    if (on('smoke'))
      for (const ov of this.objects.values())
        if (ov.ownChimney && ov.chimney && inView(ov.x, ov.y, ov.sprite.w, ov.sprite.h)) q.push(ov.depth + 0.01, this.extras.chimney, ov.chimney.x, ov.chimney.y + 4);
    if (sc) this.critters.queue(sc, q);
    this.fx.draw(q);
    this.sagaFx.queue(q);
    q.flush();
    this.fx.drawRopes();
    if (sc) {
      this.water.drawOver(sc);
      this.homes.drawOver(sc);
      this.nature.drawOver(sc);
    }

    // --- weather over everything (lit like the rest) ---
    this.weather.draw(vx, vy, vw, vh);
    this.atmo.draw(vx, vy, this.t);
  }

  /** The dungeons' flames and glows: their frames hold every look, then every look again a step on (SAGA_STEPPED). */
  private stepped(ov: ObjView): Sprite | null {
    const looks = SAGA_STEPPED[ov.o.kind];
    if (!looks || !ov.art) return null;
    const steps = Math.floor(ov.art.frames.length / looks);
    return ov.art.frames[(ov.frame % looks) + looks * (Math.floor(this.t / 0.3 + ov.phase) % steps)] ?? null;
  }

  private hopOf(a: Actor): number {
    if (!a.wasMoving) return 0;
    const amp = HOP[a.species ?? ''] ?? 0;
    return Math.abs(Math.sin(a.walk * Math.PI * 4)) * amp;
  }

  private characterFrame(a: Actor, facing: Facing, moving: boolean): Sprite | undefined {
    const { dir } = dirOf(facing);
    const b = frameIndex(dir, 0);
    const seq = [b + 1, b, b + 2, b];
    return a.frames[moving ? seq[Math.floor(a.walk * 7) % 4]! : b];
  }

  private queueCharacter(a: Actor, p: PlayerState): void {
    const pose = this.sagaFx.pose(p.id);
    if (pose === 'down') {
      // fallen in a dungeon: lying on the ground, grey, until a healer (or the rest stone) gets them up
      const fallen = this.skin?.hero(p, a, this.t, prefs().calm, true);
      if (fallen) {
        const kneeling = !!this.skin?.painted(p);
        this.queue.push(a.y + 2, fallen, a.x, a.y + 4 - (kneeling ? fallen.h : fallen.w) / 2, fallen.w * (kneeling && p.facing === 'left' ? -1 : 1), fallen.h, kneeling ? 0 : Math.PI / 2, rgba(0.62, 0.62, 0.72, 1));
        return;
      }
      const s = this.characterFrame(a, 'down', false);
      // (the frame's empty headroom over the head turns to one side: the body itself lies centred)
      if (s) this.queue.push(a.y + 2, s, a.x + HEADROOM / 2, a.y + 4 - s.w / 2, s.w, s.h, Math.PI / 2, rgba(0.62, 0.62, 0.72, 1));
      return;
    }
    // Cast toward the target without changing the player's movement or interaction tile.
    if (a.aim && a.swing > 0) p = { ...p, facing: a.aim };
    const ride = this.rideInfo(p);
    const lift = ride.lift;
    this.queueGhosts(a, p, lift);
    // Keep the original avatar when equipped looks or a mount need its exact clothing and leg masks.
    const hurt = (a.hurtUntil ?? 0) > this.t;
    const picture = this.skin?.hero(p, a, this.t, prefs().calm);
    this.queueCharacterAt(a, p.facing, p.moving, lift, ride.cropLegs, picture, hurt);
    const hat = picture && this.skin?.headgear(p);
    if (picture && hat) {
      const offset = p.facing === 'up' ? 0 : (a.flip < 0 ? -1 : 1) * (a.swing > 0 ? 4 : p.moving ? 3 : 1);
      const bob = p.moving && Math.floor(a.walk * 7) % 2 === 1 ? -1 : 0;
      this.queue.push(a.y + 4.1, hat, a.x + offset, a.y + 4 + bob - picture.h + 2, hat.w * turnScale(a.flip), hat.h);
    }
    this.queueHeld(a, p, lift, !!picture);
  }

  /** The fading copies behind a hero whose set leaves a trail (tier 5 Björnbärsärken, Skuggornas hatt, Lokes lek). */
  private queueGhosts(a: Actor, p: PlayerState, lift: number): void {
    for (const g of this.looksFx.ghostsOf(p.id)) {
      const s = this.skin?.hero({ ...p, facing: g.facing, moving: true }, a, this.t, prefs().calm) ?? this.characterFrame(a, g.facing, true);
      if (!s) continue;
      const [r, gg, b] = g.tint;
      this.queue.push(g.y + 3.5, s, g.x, g.y + 4 - lift - s.h / 2, s.w * (g.facing === 'left' ? -1 : 1), s.h, 0, rgba(0.55 + r * 0.45, 0.55 + gg * 0.45, 0.55 + b * 0.45, g.alpha));
    }
  }

  /** A person: walk frames, the body rising as the legs pass, squash on actions, a quick squeeze when turning. */
  private queueCharacterAt(a: Actor, facing: Facing, moving: boolean, lift: number, cropLegs: boolean, picture?: Sprite, hurt = false): void {
    const s = picture ?? this.characterFrame(a, facing, moving);
    if (!s) return;
    const passing = moving && Math.floor(a.walk * 7) % 2 === 1;
    const bob = passing ? -1 : 0;
    const sq = a.squash;
    const w = s.w * (1 + sq) * turnScale(a.flip);
    const h = s.h * (1 - sq);
    const footY = a.y + 4 - lift + bob;
    const part = cropLegs ? (HEADROOM + 16) / CHAR_H : 1;
    this.queue.push(a.y + 4 + (lift > 0 ? 2 : 0), s, a.x, footY - h / 2, w, h, hurt ? -0.1 : 0, hurt ? rgba(1, 0.72, 0.69, 1) : WHITE, 0, part);
  }

  /** The players in sight that wear looks, for the effects (the others cost nothing). */
  /** What a pet did last (its spell name), to pose it: set from the server's spell changes. */
  private petCue = new Map<number, string>();

  /** A little pixel heart that floats up from a purring pet. */
  private petHeart(q: DrawQueue, x: number, y: number, k: number): void {
    const cells: [number, number][] = [[0, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2], [1, 2], [2, 2], [1, 3]];
    const c = rgba(1, 0.42, 0.55, Math.min(1, k * 1.6));
    for (const [cx, cy] of cells) q.push(9500, this.art.white, x + cx - 1, y + cy, 1, 1, 0, c);
  }

  /** Dirt thrown up where a fox digs. */
  private petDirt(q: DrawQueue, x: number, y: number, k: number): void {
    for (let i = 0; i < 4; i++) {
      const u = (this.t * 9 + i * 0.37) % 1;
      q.push(9500, this.art.white, x + (i - 1.5) * 2.2, y - 2 - Math.sin(u * Math.PI) * 6 * k, 1, 1, 0, rgba(0.55, 0.38, 0.2, k));
    }
  }

  private fxActors(world: WorldState): FxActor[] {
    const out: FxActor[] = [];
    const [vx, vy, vw, vh] = this.viewRect();
    for (const [id, a] of this.players) {
      const p = world.players[id];
      if (!p || p.sleeping || !p.outfit.looks || this.sagaFx.pose(id) === 'down') continue;
      if (a.x < vx - 40 || a.x > vx + vw + 40 || a.y < vy - 50 || a.y > vy + vh + 40) continue;
      out.push({ id, x: a.x, y: a.y + 4 - this.rideInfo(p).lift, facing: p.facing, moving: p.moving, seed: a.seed, looks: p.outfit.looks });
    }
    // the pets' gear: each animal with something on is its own small actor (looksfx.ts gives it a smaller budget)
    for (const [id, a] of this.animals) {
      const an = world.animals[id];
      if (!an?.petKind || !an.wear || this.skin?.petWearPainted(an.wear) || a.x < vx - 40 || a.x > vx + vw + 40 || a.y < vy - 50 || a.y > vy + vh + 40) continue;
      const def = PETS[an.petKind];
      if (!def) continue;
      const size = ANIMAL_SIZE[an.species] ?? { w: 16, h: 16 };
      const f = a.wasMoving ? Math.floor(a.walk * 5) % 2 : 0;
      const side = a.flip < 0 ? -1 : 1;
      const hop = this.hopOf(a);
      const at = (k: 'head' | 'neck' | 'back', dy: number): [number, number] => {
        const [ax, ay] = def.anchors[k][f] ?? def.anchors[k][0]!;
        return [a.x + side * (ax - size.w / 2), a.y + 4 - hop - size.h + ay + dy];
      };
      const looks: Partial<Record<LookSlot, string>> = {};
      if (an.wear.head) looks.hat = an.wear.head;
      if (an.wear.neck) looks.amulet = an.wear.neck;
      if (an.wear.back) looks.cloak = an.wear.back;
      out.push({ id: `pet${id}`, x: a.x, y: a.y + 4 - hop, facing: side < 0 ? 'left' : 'right', moving: a.wasMoving, seed: a.seed, looks, pet: { head: at('head', -2), chest: at('neck', 1), back: at('back', 0) } });
    }
    return out;
  }

  /**
   * A hero wears their equipped weapon in town and in dungeons.
   * Other players' snapshots carry it as `held` too, for a record that has not caught up yet.
   */
  private weaponOf(p: PlayerState): string | null {
    const worn = p.saga?.gear?.weapon;
    if (worn) return worn;
    const held = client.snaps.players.get(p.id)?.held;
    return held && sagaItem(held)?.kind === 'weapon' ? held : null;
  }

  /** A hero's weapon glows in its own colour at night (a rainbow one shifts through them all). */
  private updateWeaponLamp(a: Actor, p: PlayerState, lit: number): void {
    const id = this.weaponOf(p);
    // a weapon look glows from tier 3 in its own colour, brighter as it shines more (tier 4 and 5 stand for the old "forge" level)
    const wl = decodeLook(p.outfit.looks?.weapon);
    const forged = wl && wl.tier >= 3 ? wl.tier - 2 : 0;
    const glow = wl && !p.sleeping ? (wl.tier >= 3 ? wl.pal.glow : null) : id && !p.sleeping ? (sagaItem(id)?.glow ?? null) : null;
    const want = glow ? `${glow}|${forged}` : null;
    if (want !== (a.weaponGlow ?? null)) {
      a.weaponLamp?.destroy();
      a.weaponLamp = undefined;
      a.weaponGlow = want ?? undefined;
      if (glow) {
        const rainbow = glow === 'rainbow';
        const k = 1 + 0.15 * forged;
        a.weaponLamp = new Lamp(a.x, a.y, { color: rainbow ? [1, 1, 1] : glowRgb(glow), radius: 1.8 * (1 + 0.08 * forged), strength: 0.55 * k, flicker: 0.2, glow: 0.6 * k, twinkle: rainbow });
      }
    }
    if (!a.weaponLamp) return;
    const s = p.facing === 'left' ? -1 : p.facing === 'right' ? 1 : p.facing === 'down' ? 0.8 : -0.8;
    a.weaponLamp.moveTo(a.x + s * 6, a.y - 8);
    a.weaponLamp.update(lit, this.t);
  }

  /** The glows of a player's worn hat and shirt (the saga's level clothes light up), joined by a comma. */
  private clothGlowOf(p: PlayerState): string {
    const glows: string[] = [];
    for (const id of [p.outfit.hat, p.outfit.shirt]) {
      const g = id ? sagaItem(id)?.glow : undefined;
      if (g && !glows.includes(g)) glows.push(g);
    }
    return glows.join(',');
  }

  /**
   * A high level's aura and glowing clothes, as light: a warm glow (aura 1) or a slowly shifting rainbow (aura 2)
   * around the player, and a light in the clothes' colour. Like every lamp they mostly show at night and in the dark.
   */
  private updateGlowLamps(a: Actor, p: PlayerState, lit: number): void {
    const aura = p.sleeping ? 0 : auraOf(levelOf(p));
    if (aura !== (a.aura ?? 0)) {
      a.auraLamp?.destroy();
      a.auraLamp = undefined;
      a.aura = aura;
      if (aura === 1) a.auraLamp = new Lamp(a.x, a.y, { color: [1, 0.84, 0.55], radius: 2.4, strength: 0.4, flicker: 0.15 });
      else if (aura === 2) a.auraLamp = new Lamp(a.x, a.y, { color: [1, 0.9, 0.8], radius: 3, strength: 0.55, flicker: 0.1, glow: 0.5, cycle: RAINBOW, cycleSec: 2.5 });
    }
    const glow = p.sleeping ? '' : this.clothGlowOf(p);
    if (glow !== (a.clothGlow ?? '')) {
      a.clothLamp?.destroy();
      a.clothLamp = undefined;
      a.clothGlow = glow;
      if (glow) {
        const glows = glow.split(',');
        // a rainbow glides through every colour; two glowing pieces take turns
        const cycle = glows.includes('rainbow') ? RAINBOW : glows.length > 1 ? glows.map(glowRgb) : undefined;
        a.clothLamp = new Lamp(a.x, a.y, { color: cycle ? cycle[0]! : glowRgb(glows[0]!), radius: 2.2, strength: 0.5, flicker: 0.15, glow: 0.35, cycle, cycleSec: glows.includes('rainbow') ? 1.6 : 2.5 });
      }
    }
    const lift = this.rideInfo(p).lift;
    if (a.auraLamp) {
      // from the ground at the feet, so its haze (aura 2) is a pool of light and does not wash out the body
      a.auraLamp.moveTo(a.x, a.y + 2 - lift);
      a.auraLamp.update(lit, this.t);
    }
    if (a.clothLamp) {
      a.clothLamp.moveTo(a.x, a.y - 10 - lift);
      a.clothLamp.update(lit, this.t);
    }
  }

  /**
   * Over the lit scene (additive): the aura's slow sparkles drifting up around a player, and a faint halo of pixels
   * around glowing clothes. Gentle by day (a few sparkles), richer at night and in the dungeons.
   */
  private drawPlayerGlows(): void {
    const world = this.world;
    if (!world) return;
    const [vx, vy, vw, vh] = this.viewRect();
    const night = smooth((this.sky.dark - 0.2) / 0.5);
    const vis = 0.35 + 0.65 * night;
    const glowS = this.art.glow;
    const px = this.art.white;
    for (const [id, a] of this.players) {
      const aura = a.aura ?? 0;
      const cloth = a.clothGlow ?? '';
      if (!aura && !cloth) continue;
      if (a.x < vx - 30 || a.x > vx + vw + 30 || a.y < vy - 40 || a.y > vy + vh + 30) continue;
      const p = world.players[id];
      if (!p || p.sleeping || this.sagaFx.pose(id) === 'down') continue;
      const lift = this.rideInfo(p).lift;
      const footY = a.y + 4 - lift;
      if (aura) {
        // a few sparkles rising slowly around the player, each on its own beat
        const n = Math.round(aura === 2 ? lerp(3, 7, night) : lerp(1.5, 4, night));
        for (let i = 0; i < n; i++) {
          const period = 2.8 + (i % 3) * 0.45;
          const u = (this.t / period + a.seed * 0.37 + i * 0.618) % 1;
          const ang = a.seed + i * 2.4 + this.t * 0.35;
          const r = 7 + 3 * Math.sin(i * 1.7 + a.seed);
          const x = a.x + Math.cos(ang) * r;
          const y = footY - 2 - u * 24 + Math.sin(ang) * 2;
          const tw = Math.sin(u * Math.PI) * (0.65 + 0.35 * Math.sin(this.t * 6 + i * 3));
          const [r0, g0, b0] = aura === 2 ? rainbowAt(this.t * 0.06 + i / n + a.seed) : [1, 0.85, 0.45];
          drawSprite(glowS, x, y, 5, 5, 0, rgba(r0, g0, b0, 0.45 * tw * vis));
          drawSprite(px, x, y, 1, 1, 0, rgba(1, 1, 0.92, 0.9 * tw * vis));
        }
        // the highest aura: a faint shimmering ring at the feet
        if (aura === 2) {
          const [r0, g0, b0] = rainbowAt(this.t * 0.05 + a.seed);
          drawSprite(glowS, a.x, footY - 1, 26, 9, 0, rgba(r0, g0, b0, 0.22 * vis));
        }
      }
      if (cloth) {
        // a faint halo of pixels around the body, slowly turning, each pixel twinkling in the clothes' colour
        const glows = cloth.split(',');
        const rainbow = glows.includes('rainbow');
        const N = 12;
        const cy = footY - 12;
        for (let i = 0; i < N; i++) {
          const ang = (i / N) * Math.PI * 2 + this.t * 0.5;
          const x = a.x + Math.cos(ang) * 8.5;
          const y = cy + Math.sin(ang) * 13;
          const tw = 0.5 + 0.5 * Math.sin(this.t * 3.1 + i * 1.9 + a.seed);
          const [r0, g0, b0] = rainbow ? rainbowAt(i / N + this.t * 0.15) : glowRgb(glows[i % glows.length]!);
          drawSprite(px, Math.round(x), Math.round(y), 1, 1, 0, rgba(r0, g0, b0, (0.25 + 0.35 * tw) * vis));
          drawSprite(glowS, x, y, 4, 4, 0, rgba(r0, g0, b0, 0.12 * tw * vis));
        }
        const [r0, g0, b0] = rainbow ? rainbowAt(this.t * 0.12 + a.seed) : glowRgb(glows[0]!);
        drawSprite(glowS, a.x, cy, 24, 34, 0, rgba(r0, g0, b0, 0.1 * vis));
      }
    }
  }

  /** Wardrobe weapons and offhands take priority over older equipped gear. */
  private queueHeld(a: Actor, p: PlayerState, lift: number, illustrated: boolean): void {
    if (p.sleeping) return;
    const f = p.facing;
    const bob = p.moving ? Math.round(Math.sin(this.t * 11)) : 0;
    // Wardrobe offhands are already part of the character sprite.
    const offhand = p.saga?.gear?.offhand;
    const mage = illustrated && !!this.skin?.painted(p);
    const drawnShield = illustrated && offhand && !mage ? this.skin?.shield(offhand) : undefined;
    const shield = offhand && !p.outfit.looks?.offhand ? (drawnShield ?? (mage ? undefined : this.art.icons[offhand])) : undefined;
    if (shield && !(drawnShield && p.saga?.cls === 'vaktare' && f !== 'up')) {
      const behind = f === 'up' || f === 'left';
      const dx = f === 'down' ? -6 : f === 'up' ? 6 : 0;
      const depth = a.y + 4 + (lift > 0 ? 2 : 0);
      this.queue.push(depth + (behind ? -1 : 1), shield, a.x + dx, a.y - 5 - lift + bob, shield.w * (drawnShield ? 1 : 0.65), shield.h * (drawnShield ? 1 : 0.65));
    }
    const lookCode = p.outfit.looks?.weapon;
    const weapon = lookCode ? null : this.weaponOf(p);
    const item = weapon ?? shownHeld(p);
    const swing = a.swing > 0 ? Math.sin((1 - a.swing / 0.26) * Math.PI) : 0;
    // A painted hero holds their weapon in the painting: other gear goes on its hand and head sockets, never a thumbnail or pixel layer.
    if (mage) {
      const passing = p.moving && Math.floor(a.walk * 7) % 2 === 1;
      this.skin?.gear(this.queue, p, a, a.x, a.y + 4 - lift + (passing ? -1 : 0), a.y + 4 + (lift > 0 ? 2 : 0), a.flip < 0 ? -1 : 1);
      return;
    }
    if (illustrated && weapon && this.skin?.weapon(this.queue, weapon, p, a.x, a.y + 4 + bob, a.y + 4, swing)) return;
    const icon = lookCode ? lookSprite(lookCode) : item ? this.art.icons[item] : undefined;
    if (!icon) return;
    const looks = !!lookCode;
    const tool = !!weapon || looks || (!!item && ITEMS[item]?.category === 'tool');
    const w = icon.w * (looks ? 0.7 : 0.55);
    const h = icon.h * (looks ? 0.7 : 0.55);
    if (f === 'right' || f === 'left') {
      const s = f === 'right' ? 1 : -1;
      const ang = (tool ? s * -25 * DEG : 0) + s * swing * 1.4;
      this.queue.push(a.y + 5, icon, a.x + s * (6 + swing * 3), a.y - 5 - lift + bob + swing * 2, w * s, h, ang);
    } else if (f === 'down') {
      this.queue.push(a.y + 5, icon, a.x + 5, a.y - 3 - lift + bob + swing * 3, w, h, (tool ? 15 * DEG : 0) + swing * 1.2);
    } else {
      this.queue.push(a.y + 3, icon, a.x - 5, a.y - 5 - lift + bob - swing * 2, -w, h, (tool ? -15 * DEG : 0) - swing * 1.2);
    }
  }

  /** After LittleJS's objects, before the light map: black out what can't be seen from indoors. */
  renderPost(): void {
    if (!this.world) return;
    const black = rgb(0, 0, 0, 1);
    const hole = (x: number, y: number, w: number, h: number) => {
      // four black slabs around the room
      const [vx, vy, vw, vh] = this.viewRect();
      const L = vx - 64;
      const T0 = vy - 64;
      const Rr = vx + vw + 64;
      const B = vy + vh + 64;
      const rect = (x0: number, y0: number, x1: number, y1: number) => {
        if (x1 <= x0 || y1 <= y0) return;
        drawRect(vec2((x0 + x1) / 2 / TILE, -(y0 + y1) / 2 / TILE), vec2((x1 - x0) / TILE, (y1 - y0) / TILE), black);
      };
      rect(L, T0, Rr, y);
      rect(L, y + h, Rr, B);
      rect(L, y, x, y + h);
      rect(x + w, y, Rr, y + h);
    };
    if (this.inside) hole(HOUSE_ROOM.x * TILE, (HOUSE_ROOM.y - 0.5) * TILE, HOUSE_ROOM.w * TILE, (HOUSE_ROOM.h + 0.5) * TILE);
  }

  /** Over the lit scene: what shines by itself (lit windows, fireflies, lightning). */
  renderBright(): void {
    if (!this.world) return;
    const me = myPlayer();
    const [vx, vy, vw, vh] = this.viewRect();
    const night = smooth((this.sky.dark - 0.35) / 0.4);
    const outdoors = !this.inside && !me?.sleeping;
    if (outdoors && night > 0.01) {
      // windows lit from inside
      setAdditiveBlendMode(false);
      for (const ov of this.objects.values()) {
        const win = ov.art?.windows[ov.frame];
        if (!win) continue;
        if (ov.x + win.w < vx || ov.x > vx + vw || ov.y + win.h < vy || ov.y > vy + vh) continue;
        // a gentle flicker, as if someone walks past the lamp now and then
        const fl = 0.9 + 0.1 * Math.sin(this.t * 1.3 + ov.phase * 3);
        drawSprite(win, ov.x + win.w / 2, ov.y + win.h / 2, win.w, win.h, 0, rgba(1, 1, 1, night * fl));
        // and a warm haze around each pane
        if (on('windows')) {
          setAdditiveBlendMode(true);
          for (const p of ov.art?.panes[ov.frame] ?? []) {
            const size = Math.max(p.w, p.h) * 3.2;
            drawSprite(this.art.glow, ov.x + p.x + p.w / 2, ov.y + p.y + p.h / 2, size, size, 0, rgba(1, 0.7, 0.35, 0.32 * night * fl));
          }
          setAdditiveBlendMode(false);
        }
      }
      // fireflies
      setAdditiveBlendMode(true);
      for (const f of this.fireflies) {
        const blink = Math.max(0, Math.sin(this.t * 2.3 + f.phase * 7));
        if (blink <= 0) continue;
        drawSprite(this.art.glow, f.x, f.y, 7, 7, 0, rgba(0.75, 1, 0.35, blink * 0.8));
        drawSprite(this.art.glow, f.x, f.y, 2, 2, 0, rgba(1, 1, 0.8, blink));
      }
      setAdditiveBlendMode(false);
    }
    // the root doors where heroes gather (the town only)
    if (outdoors && this.scene) {
      setAdditiveBlendMode(true);
      const inv = runClient.invitation;
      drawRootDoors(this.scene, inv?.door ? inv.dungeon : undefined, night);
      // Asken grows with everyone's sagaträd (its stage is the shoot's on the square)
      const shoot = Object.values(this.world.objects).find((o) => o.kind === 'yggdrasil');
      drawAskenGrowth(this.scene, shoot?.variant ?? 0, night);
      setAdditiveBlendMode(false);
    }
    if (outdoors) this.weather.drawBright(vx, vy);
    const sc = this.scene;
    if (sc && !me?.sleeping) {
      setAdditiveBlendMode(true);
      this.water.drawBright(sc);
      this.homes.drawBright(sc);
      setAdditiveBlendMode(false);
    }
    // the looks' effects first, so a boss's marks lie over them
    this.looksFx.draw(this.t, this.fxList);
    for (const ov of this.objects.values()) {
      const data = ov.o.kind === 'gear_stand' ? ov.o.data : undefined;
      if (data?.startsWith(STAND_PREFIX) && ov.x > vx - 40 && ov.x < vx + vw + 40 && ov.y > vy - 40 && ov.y < vy + vh + 40) this.looksFx.drawStand(ov.x + ov.sprite.w / 2, ov.y + 17, data.slice(STAND_PREFIX.length), this.t);
    }
    this.atmo.drawBright(vx, vy, vw, vh, this.t);
    this.sagaFx.drawBright();
    setAdditiveBlendMode(true);
    this.drawPlayerGlows();
    this.drawVoteGlows();
    setAdditiveBlendMode(false);
    // a soft fade from black after going in or out
    if (this.fade > 0) drawRect(vec2((vx + vw / 2) / TILE, -(vy + vh / 2) / TILE), vec2(vw / TILE + 2, vh / TILE + 2), rgb(0, 0, 0, smooth(this.fade)));
  }

  // ------------------------------------------------------------------ labels (DOM)

  // ------------------------------------------------------------------ vote rings (plan 5.3)

  /** The kind a väg-runa leads to (its variant is the stop's code). */
  private ringKind(o: { variant?: number }): keyof typeof NODE_KIND_CODE {
    return (Object.keys(NODE_KIND_CODE) as (keyof typeof NODE_KIND_CODE)[]).find((k) => NODE_KIND_CODE[k] === (o.variant ?? 0)) ?? 'flock';
  }

  /** A soft glow in the colour of the stop on each ring, stronger and pulsing while somebody stands in it. Drawn in the additive pass. */
  private drawVoteGlows(): void {
    const run = runClient.run;
    if (run?.phase !== 'route') return;
    const glow = this.art.glow;
    for (const ov of this.objects.values()) {
      if (ov.o.kind !== 'run_exit') continue;
      const kind = this.ringKind(ov.o);
      const on = run.choices?.find((c) => c.x === ov.o.x && c.y === ov.o.y)?.on.length ?? 0;
      const hex = KIND_COLOR[kind];
      const k = on ? 0.55 + 0.15 * Math.sin(this.t * 4) : 0.3;
      drawSprite(glow, ov.o.x * TILE + TILE / 2, ov.o.y * TILE + TILE / 2, 56, 50, 0, rgba(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, k));
    }
  }

  /**
   * Each väg-runa of a run carries the picture of its stop on the ring, a label under it ("Skatt · 1"), what comes after it, and the
   * face of each friend who stands in it (so you see who voted for what, also off screen). One zero-height anchor on the ring's middle.
   */
  private runeLabels = new Map<number, { el: HTMLDivElement; sig: string }>();
  private placeRuneLabels(place: (el: HTMLElement, x: number, y: number) => void): void {
    const run = runClient.run;
    const live = new Set<number>();
    for (const [id, ov] of this.objects) {
      if (ov.o.kind !== 'run_exit') continue;
      live.add(id);
      const kind = this.ringKind(ov.o);
      const choice = run?.choices?.find((c) => c.x === ov.o.x && c.y === ov.o.y);
      const on = choice?.on ?? [];
      const node = (n: number) => run?.route.find((r) => r.id === n);
      const next = [...new Set((node(choice?.node ?? -1)?.next ?? []).map((n) => node(n)?.kind).filter((k): k is NonNullable<typeof k> => !!k))];
      const sig = `${kind}|${on.join(',')}|${next.join(',')}`;
      let rec = this.runeLabels.get(id);
      if (!rec) {
        rec = { el: this.makeLabel('', 'voteRing'), sig: '' };
        rec.el.setAttribute('aria-hidden', 'true');
        this.runeLabels.set(id, rec);
      }
      if (rec.sig !== sig) {
        rec.sig = sig;
        const faces = document.createElement('div');
        faces.className = 'faces';
        for (const pid of on) {
          const p = this.world?.players[pid];
          const mate = run?.party.find((q) => q.id === pid);
          if (p) {
            const img = document.createElement('img');
            img.src = portraitUrl(p.appearance, p.outfit, 3);
            img.alt = '';
            faces.appendChild(img);
          } else {
            const ini = document.createElement('span');
            ini.className = 'ini';
            ini.textContent = (mate?.name ?? '?').slice(0, 1);
            faces.appendChild(ini);
          }
        }
        const tag = document.createElement('div');
        tag.className = 'tag';
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = `${STOP_WORDS[kind]} · ${on.length}`;
        tag.appendChild(name);
        if (next.length) {
          const nx = document.createElement('span');
          nx.className = 'next';
          nx.textContent = `→ ${next.map((k) => KIND_ICON[k]).join(' ')}`;
          tag.appendChild(nx);
        }
        if (on.length) tag.appendChild(faces);
        const pic = document.createElement('span');
        pic.className = 'pic';
        pic.textContent = KIND_ICON[kind];
        rec.el.replaceChildren(pic, tag);
        rec.el.style.setProperty('--c', KIND_COLOR[kind]);
        rec.el.classList.toggle('on', on.length > 0);
      }
      // the ring is about 30 px across in the world: the picture sits in its middle, the label hangs under it
      rec.el.style.setProperty('--d', `${Math.round(19 * this.z)}px`);
      rec.el.style.setProperty('--r', `${Math.round(13 * this.z)}px`);
      place(rec.el, ov.o.x * TILE + TILE / 2, ov.o.y * TILE + TILE / 2);
      // the label hangs under the ring unless a HUD panel (the spell bar) would cover it: then it stands above (the ring itself stays)
      const tag = rec.el.firstElementChild?.nextElementSibling as HTMLElement | null;
      if (tag) {
        const c = rec.el.getBoundingClientRect();
        const r = Math.round(13 * this.z) + 6;
        const w = tag.offsetWidth;
        const hgt = tag.offsetHeight;
        const down = new DOMRect(c.left - w / 2, c.top + r, w, hgt);
        rec.el.classList.toggle('up', underHud(down));
      }
    }
    for (const [id, rec] of this.runeLabels) {
      if (live.has(id)) continue;
      rec.el.remove();
      this.runeLabels.delete(id);
    }
  }

  private branchLabels: HTMLDivElement[] = [];
  private placeBranchLabels(place: (el: HTMLElement, x: number, y: number) => void): void {
    const run = runClient.run;
    const branches = run?.area === myArea() ? run.branches : undefined;
    if (!branches) {
      for (const el of this.branchLabels) el.remove();
      this.branchLabels = [];
      return;
    }
    const label = (done: boolean, empty: string, filled: string) => `${done ? filled : empty} ${done ? LOG_T.branchOpen : LOG_T.branchPending}`;
    const text = fmt(LOG_T.branchProgress, { a: label(branches.done[0], '△', '▲'), b: label(branches.done[1], '○', '●') });
    branches.markers.forEach((marker, i) => {
      const el = this.branchLabels[i] ?? (this.branchLabels[i] = this.makeLabel('', 'rune'));
      const markerText = i < 2 ? text : i === 2 ? label(branches.done[0], '△', '▲') : label(branches.done[1], '○', '●');
      if (el.textContent !== markerText) el.textContent = markerText;
      place(el, marker.x * TILE, marker.y * TILE);
      el.style.visibility = underHud(el.getBoundingClientRect()) ? 'hidden' : '';
    });
  }

  /** Names and bubbles follow their owners on screen. Called after the camera moved. */
  placeLabels(): void {
    const world = this.world;
    const me = myPlayer();
    if (!world || !me) return;
    const z = this.z;
    const offX = (innerWidth - mainCanvasSize.x) / 2 + mainCanvasSize.x / 2;
    const offY = (innerHeight - mainCanvasSize.y) / 2 + mainCanvasSize.y / 2;
    const cx = Math.round(this.camX * z) / z;
    const cy = Math.round(this.camY * z) / z;
    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate(${Math.round((x - cx) * z + offX)}px, ${Math.round((y - cy) * z + offY)}px) translate(-50%, -100%)`;
    };
    // the dungeons' floating numbers and health bars
    this.sagaFx.placeLabels(place, (y) => (y - cy) * z + offY);
    this.placeRuneLabels(place);
    this.placeBranchLabels(place);
    for (const [id, a] of this.players) {
      // a fallen friend lies down: the name comes down too
      const low = this.sagaFx.pose(id) === 'down' ? (this.skin ? 10 : 12) : 0;
      const height = this.skin ? 31 : 24;
      // (in a dungeon a hero's pips stand over their health bar: the name goes above them)
      place(a.label, a.x, a.y - height + low - (low ? 0 : this.sagaFx.nameLift(id) / z));
      if (a.bubble) place(a.bubble, a.x, a.y - height - 10 + low);
    }
    for (const a of this.npcs.values()) {
      place(a.label, a.x, a.y - 24);
      if (a.bubble) place(a.bubble, a.x, a.y - 34);
    }
    for (const [id, a] of this.animals) {
      const an = world.animals[id];
      if (an && this.sagaFx.ownsLabel(an.species)) {
        // dungeon monsters have health bars instead (saga.ts)
        a.label.style.display = 'none';
        continue;
      }
      const onOwner = an?.owner && Math.hypot(an.x - me.x, an.y - me.y) < 14; // pet sitting at its owner's feet
      const hostile = an && (ANIMALS[an.species]?.mob || (ANIMALS[an.species]?.predator && !an.owner));
      const near = an && !onOwner && Math.hypot(an.x - me.x, an.y - me.y) < (hostile ? 140 : 40);
      a.label.style.display = near ? '' : 'none';
      // over the head of a big one (a boss is twice as tall as a sheep)
      if (near) place(a.label, a.x, a.y - Math.max(18, (ANIMAL_SIZE[an.species]?.h ?? 16) + 1));
    }
  }
}

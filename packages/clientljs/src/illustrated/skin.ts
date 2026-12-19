import { Cast, EDGE_DIRS, release, type CreatureAttack, type Motion } from './cast.ts';
import { layerDepth, layersOf, wears } from './layers.ts';
import { UiArt } from './uiart.ts';
import { animals } from '../../../art-illustrated/creatures.ts';
// Pictures for the normal LittleJS view. Server coordinates, input and HUD never depend on the skin.
import {
  CLASSES,
  DUNGEONS,
  DUNGEON_IDS,
  dungeonSpecies,
  rootDoorSpot,
  hashInts,
  isHolmeKey,
  isZoneKey,
  zoneOfKey,
  mapW,
  mapH,
  objectDef,
  TILE,
  type WorldState,
  type WorldObject,
  type PlayerState,
  zoneCamps,
  zoneKey,
  DRAUGKRYPTAN_DOOR,
  type BridgeTile,
} from '@varldstradet/shared';
import { atlas, type Sprite, type Picture } from '../atlas.ts';
import { drawSprite, type DrawQueue } from '../gfx.ts';
import frames from './frames.json' with { type: 'json' };
import crypt from '../../../art-illustrated/atlas.json' with { type: 'json' };
import { resolveCrypt } from '../../../art-illustrated/resolve.ts';

type Name = keyof typeof frames;
type Spec = [Name, number];
/** Which bridge painting (index `crossings`) each deck look of the terrain engine uses. */
const CROSSING: Record<string, string> = { wood: 'plank', stone: 'stone', iron: 'iron', bone: 'rope', rainbow: 'ice' };
const props: Record<string, Spec> = {
  ask_trunk: ['ash', 296],
  fardport: ['portal', 58],
  yggdrasil: ['tree', 53],
  party_board: ['board', 35],
  saga_torch: ['lamp', 29],
  banner_pole: ['flag', 36],
  saga_stone: ['stone', 34],
  saga_runepillar: ['stone', 40],
  saga_candles: ['fire', 13],
  raven_perch: ['korp', 19],
  zone_roost: ['korp', 19],
  saga_hall: ['hall', 94],
  rune_stone: ['stone', 18],
  saga_anvil: ['anvil', 22],
  saga_brazier: ['fire', 24],
  weapon_rack: ['rack', 29],
  barrel_stack: ['barrels', 25],
  bench: ['bench', 17],
  mead_barrel: ['barrels', 22],
  yard_gate: ['gate', 30],
  zone_pass: ['gate', 30],
  longhouse: ['home', 94],
  sea_chest: ['chest', 22],
  hound_hut: ['hut', 38],
  saga_plate: ['plate', 15],
  saga_glowshroom: ['mushrooms', 14],
  grass_tuft: ['tuft', 11],
  flower: ['bloom', 13],
  rock_small: ['rock', 13],
};
const people: Record<string, Name> = { stina: 'stina', sigrun: 'sigrun', heimdall: 'heimdall' };
/** v2's open-world people, by the cast painting that plays them. */
const PEOPLE_ART: Record<string, string> = { ylva: 'ylva_havsdotter', hallvard: 'byaldste', ragna: 'smed', ulf: 'jagare' };
/** v2: which painted pass stands for an object in a zone. */
const PASS_ART: Record<string, [string, string]> = { zone_pass: ['mountain_pass', 'open'], zone_roost: ['raven_roost', 'base'], saga_gate: ['cave_mouth', 'open'] };
/** Side-view staff rotation in radians about the grip, mirrored with the hero. */
function staffAngle(handX: number, flip: number, swing: number): number {
  // Follow the painted hand, including the recovery frames. A backward lean
  // crosses the eyes on extension and on the mage’s half-retracted frame.
  const reach = handX * flip;
  if (swing <= 0 || reach < 4) return -0.62 * flip;
  return (0.2 + Math.max(0, 6 - reach) * 0.25) * flip;
}
/**
 * Where a held item's centre goes (relative to the hero's anchor) so its grip stays on the hand socket when it is turned
 * by `angle` (clockwise, about its centre, y down): the grip's offset from the centre turns with it.
 */
function held(g: { x: number; y: number; ax: number; ay: number }, angle: number): { x: number; y: number; angle: number } {
  if (!angle) return { x: g.x - g.ax, y: g.y - g.ay, angle: 0 };
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return { x: g.x - (g.ax * c - g.ay * s), y: g.y - (g.ax * s + g.ay * c), angle };
}
/** Which ground lies over which where two meet (the higher one's soft edge is laid over the lower). */
// (a dirt road wears into the grass beside it; the grass grows in over the plaza's stones)
const GROUND_RANK: Record<string, number> = { water: 0, frozen_water: 0, road_stone: 1, ice: 2, sand: 3, frozen_rock: 3, meadow: 5, snow: 5, forest_floor: 6, road_dirt: 7 };
/** A zone's realm (the `biome` of its paintings). */
const biomeOf = (area: string) => (zoneOfKey(area) === 'jotunheim' ? 'jotunheim' : 'midgard');
/** Which painted ground material stands for a terrain, per realm (undefined: the pixel tile stays). */
function groundMat(t: string, biome: string, forest: boolean): string | undefined {
  const north = biome === 'jotunheim';
  switch (t) {
    case 'grass':
      return north ? 'snow' : forest ? 'forest_floor' : 'meadow';
    case 'sand':
      return 'sand';
    case 'path_dirt':
    case 'gravel':
      return north ? 'road_stone' : 'road_dirt';
    case 'path_stone':
      return 'road_stone';
    case 'water':
    case 'bog':
      return north ? 'frozen_water' : 'water';
    case 'snow':
      return 'snow';
    case 'ice':
      return 'ice';
    case 'rock':
      return north ? 'frozen_rock' : 'forest_floor';
  }
  return undefined;
}

const hats: Record<string, Name> = { hat_draugkrona: 'crown', hat_norrskenshjalm: 'helm', hat_vaktarhjalm: 'helm' };
// Height, pivot along the shaft from the top, and rotation at rest.
const weapons: Record<string, [Name, number, number, number]> = {
  jarnsvard: ['sword', 23, 0.16, Math.PI],
  runsvard: ['sword', 25, 0.16, Math.PI],
  jarnyxa: ['axe', 22, 0.72, 0],
  draugyxa: ['axe', 24, 0.72, 0],
  ekstav: ['staff', 28, 0.76, 0],
  volvastav: ['leaf', 29, 0.76, 0],
};

const resized = (s: Sprite, h: number, w = (h * s.w) / s.h): Sprite => ({ ...s, w, h });

export class IllustratedSkin {
  private sprites = new Map<string, Sprite>();
  private objects = new Map<number, Sprite>();
  private decorations: { s: Sprite; x: number; y: number; angle?: number }[] = [];
  /** Paintings that stand among the actors (sorted with them by their foot, unlike the flat decorations). */
  private stands: { s: Sprite; x: number; y: number }[] = [];
  readonly startingHero = document.createElement('canvas');
  readonly tiles = new Map<number, Sprite>();
  private pictures = new Map<string, Picture>();
  private birds = new Map<string, HTMLCanvasElement>();
  /**
   * What the game wanted to draw and Astra has not painted yet, by kind (object, creature, person, ground, rider): v2
   * never falls back to pixel art, it draws a marked gap and lists it here (`missingArt()`, for her next brief).
   */
  readonly missing = new Map<string, Set<string>>();
  private gaps = new Map<string, Sprite>();
  private flag(kind: string, id: string, where?: string) {
    let set = this.missing.get(kind);
    if (!set) this.missing.set(kind, (set = new Set()));
    const key = where ? `${id} @ ${where}` : id;
    if (!set.has(key)) {
      set.add(key);
      console.info(`[art] missing ${kind}: ${key}`);
    }
  }
  /** Astra's meadow wildlife (cast.sparrow, cast.butterfly, right view; left is mirrored by the caller). */
  readonly wildlife = {
    // sparrow frames: 0 idle, 1 peck, 6 hop, 2 7 3 4 in flight (Art-delivery.md)
    bird: (state: 'idle' | 'peck' | 'hop' | 'fly', t: number): Sprite | undefined =>
      this.cast.pictureAt('sparrow', 'right', state === 'fly' ? [2, 7, 3, 4][Math.floor(t * 14) % 4]! : state === 'peck' ? 1 : state === 'hop' ? 6 : 0),
    fly: (colour: number, open: boolean): Sprite | undefined => {
      const pair = this.cast.colours('butterfly', 'right')?.[colour % 4] ?? [0, 1];
      return this.cast.pictureAt('butterfly', 'right', open ? pair[0]! : pair[1]!);
    },
  };
  /** Lists a missing painting that is simply left out (too small for a marked gap), such as the fields' sparrows. */
  note(kind: string, id: string): void {
    this.flag(kind, id);
  }
  /** A marked gap (a dark plate with a dashed gold edge), sized in world units, for a missing painting. */
  gap(kind: string, id: string, w: number, h: number): Sprite[] {
    // (a painting that exists but is still on its way is not missing: the area is drawn again when it arrives)
    if (!this.cast.has(PEOPLE_ART[id] ?? id)) this.flag(kind, id, this.areaKey);
    return Array<Sprite>(9).fill(this.gapSprite(w, h));
  }
  private gapSprite(w: number, h: number): Sprite {
    const key = `${w}x${h}`;
    let s = this.gaps.get(key);
    if (!s) this.gaps.set(key, (s = resized(this.sprites.get('missing')!, h, w)));
    return s;
  }
  /** An object's gap, over its footprint (or undefined for things that are never drawn, such as a dungeon's markers). */
  gapObject(o: WorldObject) {
    const def = objectDef(o.kind);
    if (!this.cast.has(this.artOf(o.kind)) && !PASS_ART[o.kind] && !props[o.kind]) this.flag('object', o.kind, this.areaKey);
    const sprite = this.gapSprite(def.w * TILE, def.h * TILE);
    return { sprite, ox: 0, oy: 0 };
  }
  /** Every missing painting so far, by kind, as plain text lines. */
  missingArt(): Record<string, string[]> {
    return Object.fromEntries([...this.missing].map(([k, v]) => [k, [...v].sort()]));
  }
  private areaKey = '';

  /** Astra's painted cast: heroes, the starter, town people and creatures. */
  private cast = new Cast();
  /** The painted cast for the windows (portraits, items, the wardrobe's live hero). */
  readonly ui = new UiArt(this.cast);
  bird(pose: string) {
    // Astra's Hugin once his sheet is in (after the start), else the older raven painting
    return this.cast.huginPoses.get(pose) ?? this.birds.get(pose === 'up' ? 'ravenStep' : 'raven')!;
  }
  /** HUD pictures from the cast index, ready once preload is done. */
  icons = new Map<string, string>();
  /** Called with the items' pictures, which come after the start (main.ts adds them to the windows' pictures). */
  onIcons?: (more: Map<string, string>) => void;
  async preload() {
    // the cast, the HUD's icons and the older paintings below decode side by side
    const cast = Promise.all([this.cast.preload(), this.cast.icons().then((icons) => (this.icons = this.ui.icons = icons))]);
    const sheets = new Set([...Object.values(frames).map((f) => f.sheet), 'draug', 'town', 'holme', 'sky']);
    await Promise.all(
      [...sheets].map(async (sheet) => {
        const src = new Image();
        src.src = '/saga/' + sheet + '.webp';
        await src.decode();
        if (sheet === 'sky') {
          this.pictures.set(sheet, { src, sx: 0, sy: 0, sw: src.width, sh: src.height, extrude: true });
        } else if (sheet === 'town' || sheet === 'holme') {
          // Sample continuous painted ground across neighbouring cells, keeping the server's path edges.
          const plaza = sheet === 'town';
          const cols = plaza ? 27 : 8,
            rows = plaza ? 16 : 8;
          const sw = Math.floor((src.width * (plaza ? 0.79 : 0.32)) / cols);
          const sh = Math.floor((src.height * (plaza ? 0.77 : 0.48)) / rows);
          const sx = plaza ? Math.floor((src.width - cols * sw) / 2) : 0;
          const sy = plaza ? Math.floor((src.height - rows * sh) / 2) : src.height - rows * sh;
          for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++) {
              this.pictures.set(sheet + (y * cols + x), { src, sx: sx + x * sw, sy: sy + y * sh, sw, sh, extrude: true });
            }
        } else if (sheet === 'draug') {
          for (const [id, f] of Object.entries(crypt))
            this.pictures.set(id, { src, sx: f.x, sy: f.y, sw: f.w, sh: f.h, extrude: id.startsWith('floor.') });
        } else
          for (const [id, f] of Object.entries(frames)) {
            if (f.sheet === sheet) this.pictures.set(id, { src, sx: f.x, sy: f.y, sw: f.w, sh: f.h });
          }
      }),
    );
    await cast;

    const hero = this.cast.portrait('hird') ?? this.pictures.get('hird')!;
    this.startingHero.width = hero.sw;
    this.startingHero.height = hero.sh;
    this.startingHero.getContext('2d')!.drawImage(hero.src, hero.sx, hero.sy, hero.sw, hero.sh, 0, 0, hero.sw, hero.sh);

    // Rounded gilt corners leave the centre clear when aiming through the character.
    const cursor = document.createElement('canvas');
    cursor.width = cursor.height = 96;
    const ctx = cursor.getContext('2d')!;
    ctx.translate(48, 48);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffdf98';
    ctx.shadowColor = '#392213';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-41, -21);
      ctx.arcTo(-41, -41, -21, -41, 12);
      ctx.lineTo(-21, -41);
      ctx.stroke();
      ctx.rotate(Math.PI / 2);
    }
    this.pictures.set('cursor', { src: cursor, sx: 0, sy: 0, sw: 96, sh: 96 });
    // the marked gap for a painting that is missing (see `gap`)
    const gap = document.createElement('canvas');
    gap.width = gap.height = 64;
    const g = gap.getContext('2d')!;
    g.fillStyle = 'rgba(9, 29, 35, 0.72)';
    g.fillRect(2, 2, 60, 60);
    g.strokeStyle = '#ffda8b';
    g.lineWidth = 3;
    g.setLineDash([8, 6]);
    g.strokeRect(3.5, 3.5, 57, 57);
    g.fillStyle = '#ffda8b';
    g.font = 'bold 30px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 32, 34);
    this.pictures.set('missing', { src: gap, sx: 0, sy: 0, sw: 64, sh: 64 });

    for (const id of ['raven', 'ravenStep']) {
      const f = this.pictures.get(id)!;
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 168;
      const h = (152 * f.sh) / f.sw;
      c.getContext('2d')!.drawImage(f.src, f.sx, f.sy, f.sw, f.sh, 4, 162 - h, 152, h);
      this.birds.set(id, c);
    }
  }
  init() {
    const packed = atlas.addMany([...this.pictures.values()]);
    let i = 0;
    for (const key of this.pictures.keys()) this.sprites.set(key, packed[i++]!);
    this.pictures.clear();
    const cast = this.cast.pictureList();
    const castPacked = atlas.addMany([...cast.values()]);
    let j = 0;
    for (const key of cast.keys()) this.cast.adopt(key, castPacked[j++]!);
    cast.clear();
    atlas.flush();
    this.cast.onWant = () => this.stream();
    this.stream();
    // (after the first area is drawn: the pets' gear and Hugin, then the bag's item pictures)
    void new Promise<void>((r) => setTimeout(r, 1000))
      .then(() => this.cast.petGear())
      .then(() => {
        const cast = this.cast.pictureList();
        const packed = atlas.addMany([...cast.values()]);
        let j = 0;
        for (const key of cast.keys()) this.cast.adopt(key, packed[j++]!);
        cast.clear();
        atlas.flush();
      })
      .catch((error) => console.warn('Pet gear did not load', error));
    void new Promise<void>((r) => setTimeout(r, 1500))
      .then(() => this.cast.icons(128, 'items'))
      .then((more) => {
        for (const [id, url] of more) this.ui.icons.set(id, url);
        this.onIcons?.(more);
      })
      .catch((error) => console.warn('Item pictures did not load', error));
  }

  /** The cast ids the current area shows (its creatures, ground and props): their sheets are cut first. */
  private want: string[] = [];
  /** The area was drawn before all of its art had arrived: redraw it once it has. */
  private wantMissing = false;
  /** Set by the view: draw the current area again (its art just arrived). */
  onArt?: () => void;
  private streaming = false;
  private retries = 0;
  private lastArt = 0;
  /** Cut the sheets the current area (and anything drawn that is not cut yet) needs, in the background, one at a time. */
  private stream(): void {
    if (this.streaming) return;
    this.streaming = true;
    void (async () => {
      // (after the first area is loaded, so its paintings come first)
      await new Promise((r) => setTimeout(r, 0));
      for (;;) {
        // a look just put on comes before the remaining sheets
        const sheet = this.cast.wantsLooks() ? undefined : this.cast.nextSheet(this.want);
        if (this.cast.wantsLooks()) await this.cast.cutLooks();
        else if (!sheet) break;
        else await this.cast.more(sheet);
        const cast = this.cast.pictureList();
        const packed = atlas.addMany([...cast.values()]);
        let j = 0;
        for (const key of cast.keys()) this.cast.adopt(key, packed[j++]!);
        cast.clear();
        atlas.flush();
        if (this.wantMissing && !this.nearDrawn && this.near.length && this.cast.ready(this.near)) {
          // the hero's surroundings are complete: draw them now, before the far parts of the realm
          this.lastArt = performance.now();
          this.onArt?.();
        } else if (this.wantMissing && this.cast.ready(this.want)) {
          this.wantMissing = false;
          this.lastArt = performance.now();
          this.onArt?.();
        } else if (this.wantMissing && sheet && performance.now() - this.lastArt > 1500) {
          // a long area (a whole realm entered straight from the roster) is drawn again as its paintings come, not
          // left as marked gaps until the very last sheet
          this.lastArt = performance.now();
          this.onArt?.();
        }
        // (a breath between sheets, so walking around stays smooth)
        await new Promise((r) => setTimeout(r, 30));
      }
    })()
      .catch((error) => {
        // a sheet that failed to arrive (a dropped connection): try again in a moment, the loading veil stays up meanwhile
        console.warn('Painted art stopped loading, retrying', error);
        this.retries++;
        if (this.retries <= 5) window.setTimeout(() => this.stream(), 2000 * this.retries);
      })
      .finally(() => (this.streaming = false));
  }
  /** Where the hero stands (in tiles, not world units), so the paintings around them are cut first; set by the game. */
  focus?: () => { x: number; y: number } | undefined;
  /** The ids around the hero when the area was entered (a subset of `want`, at its front). */
  private near: string[] = [];
  private nearDrawn = false;
  /** In a realm, a prop's own realm paintings (`<id>@<biome>`) when it has some, else the prop. */
  private realmArt(id: string, area: string): string {
    if (!isZoneKey(area)) return id;
    const scoped = `${id}@${biomeOf(area)}`;
    return this.cast.known(scoped) ? scoped : id;
  }
  /** The ids a screen around the hero shows: its ground, cliffs, passes, props and creatures (undefined: no hero). */
  private nearIds(world: WorldState, area: string): Set<string> | undefined {
    const f = this.focus?.();
    if (!f) return undefined;
    // (a tablet landscape screen shows about 20 x 13 tiles around the hero: a few steps more on each side)
    const rx = 16, ry = 11;
    const zone = isZoneKey(area);
    // (a realm is painted from its grounds; the old tiles and the dungeon wall are not drawn there)
    const near = new Set<string>(zone ? [] : ['saga_wall']);
    const width = mapW(world), height = mapH(world);
    for (let y = Math.max(0, Math.floor(f.y - ry)); y < Math.min(height, f.y + ry); y++) {
      for (let x = Math.max(0, Math.floor(f.x - rx)); x < Math.min(width, f.x + rx); x++) {
        const t = world.terrain[y * width + x]!;
        if (!zone) near.add(t);
        else {
          const m = groundMat(t, biomeOf(area), false);
          if (m) near.add(`ground:${m}`);
        }
        if (t === 'grass') for (const id of ['sparrow', 'butterfly']) near.add(id);
        if (t === 'bifrost') near.add('ground:bifrost');
      }
    }
    const close = (o: { x: number; y: number }) => Math.abs(o.x - f.x) < rx + 4 && Math.abs(o.y - f.y) < ry + 4;
    for (const o of Object.values(world.objects)) {
      if (!close(o)) continue;
      near.add(this.realmArt(this.artOf(o.kind), area));
      if (area === 'zone:midgard' && o.kind === 'saga_gate' && this.netMended?.()) near.add('kryptrot');
      if (zone && PASS_ART[o.kind]) near.add(`pass:${PASS_ART[o.kind]![0]}`);
    }
    // (monsters stand in world units; the realm's camps are known before their monsters arrive from the server)
    for (const a of Object.values(world.animals)) if (close({ x: a.x / TILE, y: a.y / TILE })) near.add(a.species);
    if (world.saga?.id === 'draug') {
      near.add('ground:draug_rock');
      if (world.terrain.includes('water') || world.saga?.bridges?.some((b) => b.over === 'water')) near.add('ground:water');
    }
    if (zone) for (const c of zoneCamps(zoneOfKey(area))) if (close(c)) for (const id of c.who) near.add(id);
    if (zone) {
      near.add('ground:forest_floor');
      near.add(`cliff:${biomeOf(area)}_rock`);
      for (const id of Object.values(PEOPLE_ART)) near.add(id);
    }
    return near;
  }
  /** Whether the paintings around the hero are in: the rest of the realm streams in behind them. */
  nearReady(): boolean {
    return this.cast.ready(this.near.length ? this.near : this.want);
  }
  /** Set by the game: an area was drawn; `complete` when the paintings around the hero were all in for it. */
  onLoad?: (complete: boolean) => void;
  /** Whether the paintings stopped arriving (every retry failed): the veil offers to try again. */
  get artFailed(): boolean {
    return this.retries > 5;
  }
  /** Try the paintings that did not arrive again (the veil's "Försök igen"). */
  retryArt(): void {
    this.retries = 0;
    this.stream();
  }
  private redrawAsked = 0;
  /**
   * Whether the area on screen was drawn with the paintings around the hero (the loading veil lifts on this). When they
   * are in but the area was drawn before (its redraw was skipped mid-load), it is drawn again, at most once a second.
   */
  nearShown(): boolean {
    if (this.nearDrawn) return true;
    if (this.nearReady() && performance.now() - this.redrawAsked > 1000) {
      this.redrawAsked = performance.now();
      this.onArt?.();
    }
    return this.nearDrawn;
  }
  /** Whether every painting the current area needs is in (tests and the preview wait on it). */
  areaReady(): boolean {
    return this.cast.ready(this.want);
  }
  /** How many of the current area's paintings are in, of how many (the loading veil's bar). */
  areaProgress(): [number, number] {
    const ids = this.near.length ? this.near : this.want;
    return [ids.filter((id) => this.cast.ready([id])).length, ids.length];
  }
  /** The area the skin last drew. */
  get drawnArea(): string {
    return this.areaKey;
  }

  load(world: WorldState, area: string) {
    this.areaKey = area;
    const want = new Set<string>();
    for (const a of Object.values(world.animals)) want.add(a.species);
    if (isZoneKey(area)) for (const c of zoneCamps(zoneOfKey(area))) for (const id of c.who) want.add(id);
    if (area === zoneKey('midgard') && this.netMended?.()) want.add('kryptrot');
    const d = world.saga?.id;
    if (d === 'draug') {
      want.add('ground:draug_rock');
      if (world.terrain.includes('water') || world.saga?.bridges?.some((b) => b.over === 'water')) want.add('ground:water');
    }
    if (d && DUNGEONS[d]) {
      for (const sp of dungeonSpecies(d)) want.add(sp);
      want.add(DUNGEONS[d].boss);
    }
    if (!isZoneKey(area)) {
      for (const t of new Set(world.terrain)) want.add(t);
      want.add('saga_wall');
    }
    for (const o of Object.values(world.objects)) want.add(this.realmArt(this.artOf(o.kind), area));
    // the fields' small life, wherever there is grass
    if (world.terrain.includes('grass')) for (const id of ['sparrow', 'butterfly']) want.add(id);
    if (world.terrain.includes('bifrost')) want.add('ground:bifrost');
    if (isZoneKey(area)) {
      for (const t of new Set(world.terrain)) {
        const m = groundMat(t, biomeOf(area), false);
        if (m) want.add(`ground:${m}`);
      }
      if (area === 'zone:midgard' && this.netMended?.()) want.add('kryptrot');
      want.add('ground:forest_floor');
      want.add(`cliff:${biomeOf(area)}_rock`);
      for (const o of Object.values(world.objects)) if (PASS_ART[o.kind]) want.add(`pass:${PASS_ART[o.kind]![0]}`);
      for (const id of Object.values(PEOPLE_ART)) want.add(id);
    }
    // the ground and the trees first: they fill the screen, the rest stands on them
    const first = (id: string) => (id.startsWith('ground:') || id.startsWith('cliff:') ? 0 : id.startsWith('tree') || id.startsWith('pass:') ? 1 : 2);
    const usable = (id: string) => this.cast.has(id) || this.cast.known(id);
    // what the hero sees on arrival comes before the rest of the realm (the veil lifts on it: #153)
    const near = this.nearIds(world, area);
    const byFirst = (a: string, b: string) => first(a) - first(b);
    this.near = near ? [...near].filter(usable).sort(byFirst) : [];
    this.want = [...this.near, ...[...want].filter((id) => usable(id) && !near?.has(id)).sort(byFirst)];
    // a stop with bridges wants their paintings
    for (const look of new Set((world.saga?.bridges ?? []).map((b) => CROSSING[b.look] ?? 'plank'))) this.want.push(`crossing:${look}`);
    // a kit's floors are tiles named after the chapter's terrain; their sheets are among `want` by now
    this.wantMissing = !this.cast.ready(this.want);
    // (an area without a hero in it is "near" in full)
    this.nearDrawn = this.cast.ready(this.near.length ? this.near : this.want);
    // (told at once, before the next frame: the loading veil goes up over a fresh area that would show gaps)
    this.onLoad?.(this.nearDrawn);
    if (this.wantMissing) this.stream();
    this.tiles.clear();
    this.objects.clear();
    this.decorations = [];
    this.stands = [];
    const width = mapW(world);
    if (isZoneKey(area)) this.loadZone(world, area);
    else if (world.saga?.id === 'draug') {
      // The snapshot includes geometry for both regular dungeons and generated stops.
      const start = world.saga.start;
      const seed = hashInts(start.x, start.y, world.saga.exit.x, world.saga.exit.y);
      for (const o of Object.values(world.objects)) {
        if (o.kind === 'saga_rest') this.objects.set(o.id, resized(this.sprites.get('rest')!, 28));
      }
      // the bedrock around the crypt's rooms (Astra's draug_rock, #169): one quiet slate variant per 4 x 4 block,
      // laid under the resolver's walls and floors; collision is the terrain's, untouched
      // and a generated stop's pools (Astra's b259958 playtest): the realm's painted water, one still frame, under the walls
      // (a bridge's cells show what it crosses: water, else the bedrock of the chasm; its deck is laid over below)
      const bridges = new Map((world.saga.bridges ?? []).map((b) => [b.y * width + b.x, b]));
      world.terrain.forEach((t, i) => {
        const x = i % width,
          y = Math.floor(i / width);
        const under = t === 'bridge' ? (bridges.get(i)?.over === 'water' ? 'water' : 'rock') : t;
        if (under !== 'rock' && under !== 'water') return;
        const cell = (y & 3) * 4 + (x & 3);
        const s =
          under === 'rock'
            ? this.cast.world(`ground:draug_rock:${hashInts(seed, x >> 2, y >> 2) % 4}:${cell}`)
            : this.cast.world(`ground:water:0:${cell}`);
        if (s) this.tiles.set(i, s);
      });
      const ids = new Map(Object.values(world.objects).map((o) => [o.y * width + o.x, o.id]));
      for (const p of resolveCrypt(world, seed, world.saga.run?.node ?? 0)) {
        const cell = (p.y - 1) * width + p.x - 0.5;
        const s = this.sprites.get(p.id)!;
        if (p.kind === 'crypt' || p.kind === 'floor_stone') this.tiles.set(cell, s);
        else if (p.kind) {
          const id = ids.get(cell);
          if (id !== undefined) this.objects.set(id, resized(s, p.h / 3, p.w / 3));
        } else this.decorations.push({ s: resized(s, p.h / 3, p.w / 3), x: p.x * TILE, y: p.y * TILE });
      }
      this.bridgeDecks(world, bridges);
    } else if (world.saga?.id && this.cast.kit(world.saga.id)) {
      this.loadKit(world, this.cast.kit(world.saga.id)!);
    } else if (area === 'farm' || isHolmeKey(area)) {
      const height = mapH(world);
      const sky = this.sprites.get('sky')!;
      const du = (sky.u1 - sky.u0) / width, dv = (sky.v1 - sky.v0) / height;
      world.terrain.forEach((t, i) => {
        const x = i % width,
          y = Math.floor(i / width);
        if (t === 'void' || t === 'floor_wood') {
          this.tiles.set(i, { ...sky, u0: sky.u0 + x * du, u1: sky.u0 + (x + 1) * du,
            v0: sky.v0 + y * dv, v1: sky.v0 + (y + 1) * dv });
          // One two-tile-wide deck per rectangular bridge, anchored at its north-west corner.
          if (t === 'floor_wood' && world.terrain[i - 1] !== t && world.terrain[i - width] !== t) {
            const vertical = world.terrain[i - 1] === 'void';
            const stride = vertical ? width : 1;
            let length = 1;
            while (world.terrain[i + length * stride] === t) length++;
            const cx = (x + (vertical ? 1 : length / 2)) * TILE;
            const cy = (y + (vertical ? length / 2 : 1)) * TILE;
            const deck = resized(this.sprites.get('footbridge')!, TILE * 2.45, length * TILE + 4);
            this.decorations.push({ s: deck, x: cx, y: cy + deck.h / 2, angle: vertical ? Math.PI / 2 : 0 });
          }
          return;
        }
        const trail = t === 'gravel' || (isHolmeKey(area) && (t === 'path_dirt' || t === 'path_stone'));
        if (t === 'grass' || trail) {
          const u = x % 16,
            v = y % 16;
          const ground = this.sprites.get('holme' + ((v < 8 ? v : 15 - v) * 8 + (u < 8 ? u : 15 - u)))!;
          this.tiles.set(i, {
            ...ground,
            ...(u >= 8 ? { u0: ground.u1, u1: ground.u0 } : {}),
            ...(v >= 8 ? { v0: ground.v1, v1: ground.v0 } : {}),
          });
          const salt = hashInts(x, y, 101);
          if (trail) {
            const name = t === 'gravel' ? 'gravel' : ['pavingA', 'pavingB', 'pavingC'][salt % 3]!;
            const size = t === 'gravel' ? 19 + salt % 5 : t === 'path_dirt' ? 14 : 18;
            this.decorations.push({
              s: resized(this.sprites.get(name)!, size, size + 1),
              x: (x + 0.5) * TILE,
              y: (y + 0.5) * TILE + size / 2,
              angle: t === 'gravel' ? (salt % 13 - 6) * 0.07 : 0,
            });
            // Break up the stair-step boundary where the gravel meets the plaza.
            if (t === 'gravel') {
              for (const [offset, dx, dy] of [[-width, 0, -1], [1, 1, 0], [width, 0, 1], [-1, -1, 0]] as const) {
                if (world.terrain[i + offset] !== 'path_stone') continue;
                const h = 7 + salt % 4;
                this.decorations.push({ s: resized(this.sprites.get('gravel')!, h, 17),
                  x: (x + 0.5) * TILE + dx * 8, y: (y + 0.5) * TILE + dy * 8 + h / 2, angle: dx * Math.PI / 2 });
              }
            }
          } else if (hashInts(x, y, 100) % 8 === 0) {
            const edge = [i - 1, i + 1, i + width, i - width].some((j) => world.terrain[j] === 'void');
            const name = edge ? 'grove' : ['tuft', 'bloom', 'clover', 'reeds', 'fern'][salt % 5]!;
            this.decorations.push({
              s: resized(this.sprites.get(name)!, edge ? 18 : 7 + (salt % 6)),
              x: (x + 0.5) * TILE,
              y: (y + 0.9) * TILE,
            });
          }
        }
        if (t === 'grass') {
          const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE;
          for (const [offset, dx, dy] of [[-width, 0, -1], [1, 1, 0], [width, 0, 1], [-1, -1, 0]] as const) {
            if (world.terrain[i + offset] !== 'void') continue;
            const ledge = dy === 1;
            const s = resized(this.sprites.get(ledge ? 'cliff' : 'verge')!, ledge ? 12 + hashInts(x, y, 35) % 4 : 6, 19);
            this.decorations.push({ s, x: cx + dx * 7, y: cy + dy * 7 + s.h / 2 + (ledge ? 4 : 0), angle: dx * Math.PI / 2 });
          }
        }
        // The 27 x 16 plaza is centred at (32, 22) in generateTown.
        if (area === 'farm' && t === 'path_stone')
          this.tiles.set(i, this.sprites.get('town' + (((y - 15 + 16) % 16) * 27 + ((x - 19 + 27) % 27)))!);
      });
    }
    // Bifröst's rainbow deck (town and the home islands): lanes across, rows along, one variant per row
    if (world.terrain.includes('bifrost')) {
      const lanes = new Map<number, number>();
      world.terrain.forEach((t, i) => {
        if (t !== 'bifrost' || this.tiles.has(i)) return;
        const x = i % width,
          y = Math.floor(i / width);
        // the lane counts from the deck's left edge in this row (in town that is x = 31)
        let left = lanes.get(y);
        if (left === undefined) {
          left = x;
          while (left > 0 && world.terrain[y * width + left - 1] === 'bifrost') left--;
          lanes.set(y, left);
        }
        const v = hashInts(0, y, 31) % 4;
        const s = this.cast.world(`bifrost:${v}:${((y % 4) + 4) % 4}:${(x - left) % 3}`);
        if (s) this.tiles.set(i, s);
      });
    }
    this.fillGaps(world, area);
  }
  /** v2 is painted only: every cell still without a painting gets the marked gap, and its terrain is listed. */
  private fillGaps(world: WorldState, area: string) {
    world.terrain.forEach((t, i) => {
      if (this.tiles.has(i)) return;
      if (!this.wantMissing) this.flag('ground', t, area);
      this.tiles.set(i, this.gapSprite(TILE, TILE));
    });
  }
  /**
   * v2's open world: Astra's ground materials (a base crop is 4 x 4 tiles, so the cell picks its quarter of it and every
   * 4 x 4 block picks one variant), foam where water meets land, cliff faces where rock meets open ground below, and
   * the painted passes. Unpainted terrain keeps its pixel tile.
   */
  private loadZone(world: WorldState, area: string) {
    const width = mapW(world),
      height = mapH(world);
    const biome = biomeOf(area);
    // ground under and near trees is forest floor
    const forest = new Set<number>();
    for (const o of Object.values(world.objects))
      if (o.kind === 'tree' || o.kind === 'tree_pine' || o.kind === 'stump')
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) <= 3) forest.add((o.y + dy) * width + o.x + dx);
    const land = (t: string | undefined) => t !== undefined && t !== 'water' && t !== 'bog' && t !== 'void' && t !== 'rock';
    const mats = world.terrain.map((t, i) => groundMat(t, biome, forest.has(i)));
    // soft edges first (under the shore's foam and the cliffs): each higher neighbouring ground fades in over this cell
    const STEP: Record<string, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0], ne: [1, -1], se: [1, 1], sw: [-1, 1], nw: [-1, -1] };
    mats.forEach((mat, i) => {
      if (!mat) return;
      const x = i % width,
        y = Math.floor(i / width);
      const rank = GROUND_RANK[mat] ?? 4;
      const at = (dx: number, dy: number) => (x + dx < 0 || y + dy < 0 || x + dx >= width || y + dy >= height ? undefined : mats[(y + dy) * width + x + dx]);
      for (const dir of EDGE_DIRS) {
        const [dx, dy] = STEP[dir]!;
        const m = at(dx, dy);
        if (!m || m === mat || (GROUND_RANK[m] ?? 4) <= rank) continue;
        // a corner only where neither side next to it already brings that ground
        if (dx && dy && (at(dx, 0) === m || at(0, dy) === m)) continue;
        const s = this.cast.world(`edge:${m}:${(y & 3) * 4 + (x & 3)}:${dir}`);
        if (s) this.decorations.push({ s: resized(s, TILE, TILE), x: (x + 0.5) * TILE, y: (y + 1) * TILE });
      }
    });
    world.terrain.forEach((t, i) => {
      const x = i % width,
        y = Math.floor(i / width);
      const mat = mats[i];
      const g = mat && this.cast.groundOf(mat);
      if (!g) return;
      // one crop per material, so every cell meets its neighbours and its soft edges seamlessly (the other variants,
      // and water's animation frames, are not used yet)
      const v = 0;
      const s = this.cast.world(`ground:${mat}:${v}:${(y & 3) * 4 + (x & 3)}`);
      if (s) this.tiles.set(i, s);
      // foam along the shore, over the border, turned to face the land
      if (g.shore)
        for (const [dx, dy, angle] of [[0, -1, 0], [1, 0, Math.PI / 2], [0, 1, Math.PI], [-1, 0, -Math.PI / 2]] as const) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || !land(world.terrain[ny * width + nx])) continue;
          const f = this.cast.world(`shore:${mat}:${hashInts(x, y, 78) % g.shore}:${(dx ? y : x) & 3}`);
          if (!f) continue;
          this.decorations.push({ s: f, x: (x + 0.5 + dx * 0.4) * TILE, y: (y + 0.5 + dy * 0.4) * TILE + f.h / 2, ...(angle ? { angle } : {}) });
        }
    });
    // cliff faces: each run of rock with open ground below it, filled with the widest straight pieces that fit
    const set = `${biome}_rock`;
    const widths = this.cast.cliffPieces(set, 'straight');
    const face = (x: number, y: number) =>
      x >= 0 && x < width && y + 1 < height && world.terrain[y * width + x] === 'rock' && land(world.terrain[(y + 1) * width + x]);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; ) {
        if (!face(x, y)) {
          x++;
          continue;
        }
        let run = 0;
        while (face(x + run, y)) run++;
        while (run > 0) {
          let k = widths.length - 1;
          while (k > 0 && widths[k]! > run) k--;
          const w = widths[k] ?? 1;
          const s = this.cast.world(`cliff:${set}:straight:${k}`);
          if (s) this.decorations.push({ s, x: (x + w / 2) * TILE, y: (y + 1) * TILE + 2 });
          x += w;
          run -= w;
        }
      }
    // the black root by Draugkryptan's door, for a hero who has the splinter from Ylva's net (Astra's kryptrot, #158):
    // against the entrance's left jamb, about two tiles high, drawn only (the entrance and its collision are unchanged)
    if (area === zoneKey('midgard') && this.netMended?.()) {
      const root = this.cast.still('kryptrot', 0);
      if (root) {
        const s = resized(root, TILE * 2.2);
        this.stands.push({ s, x: (DRAUGKRYPTAN_DOOR.x - 0.6) * TILE, y: (DRAUGKRYPTAN_DOOR.y + 1) * TILE });
      }
    }
    // the painted passes, standing on their objects
    for (const o of Object.values(world.objects)) {
      const art = PASS_ART[o.kind];
      const s = art && (this.cast.world(`pass:${art[0]}:${art[1]}`) ?? this.cast.world(`pass:${art[0]}:base`));
      if (s) this.objects.set(o.id, s);
    }
  }
  /** A chapter's painted ground and walls (the crypt has its own resolver above). Anything unpainted stays pixel art. */
  private loadKit(world: WorldState, kit: { floor: string; bossFloor: string; tiles: Record<string, number[]> }) {
    const width = mapW(world);
    const pick = (id: string, list: number[] | undefined, x: number, y: number, salt: number) =>
      list?.length ? this.cast.still(id, list[hashInts(x, y, salt) % list.length]!) : undefined;
    const bridges = new Map((world.saga?.bridges ?? []).map((b) => [b.y * width + b.x, b]));
    const walk = (i: number) => {
      const t = world.terrain[i];
      return t !== undefined && t !== 'void' && t !== 'chasm' && t !== 'water' && t !== 'lava';
    };
    world.terrain.forEach((t, i) => {
      const x = i % width,
        y = Math.floor(i / width);
      let s: Sprite | undefined;
      if (t === kit.floor) s = pick(kit.floor, kit.tiles.floor, x, y, 91);
      else if (t === kit.bossFloor) s = pick(kit.bossFloor, kit.tiles.bossFloor, x, y, 92);
      else if (t === 'void' || t === 'chasm') s = pick('saga_wall', kit.tiles.void, x, y, 93);
      else if (t === 'water' || t === 'bog') s = pick('saga_wall', kit.tiles.water, x, y, 94);
      else if (t === 'lava') s = pick('saga_wall', kit.tiles.lava, x, y, 95);
      else if (t === 'bridge') {
        // under a bridge: the hazard it crosses (the deck is a painting laid over it, below)
        const over = bridges.get(i)?.over;
        s = pick('saga_wall', over === 'lava' ? kit.tiles.lava : over === 'water' ? kit.tiles.water : kit.tiles.void, x, y, 98);
      }
      else if (this.cast.kindOf(t) === 'tile') {
        const n = this.cast.count(t);
        if (n) s = this.cast.still(t, hashInts(x, y, 96) % n);
      }
      if (s) this.tiles.set(i, s);
    });
    // where the floor meets a hazard: the kit's edge painting (floor above, the hazard's shore below), laid across the border,
    // turned to face the hazard (the hazard cell keeps its own tile; this only softens the line between them)
    const height = mapH(world);
    const edgeOf = (t: string | undefined) => (t === 'void' || t === 'chasm' ? 'chasmEdge' : t === 'water' || t === 'bog' ? 'riverEdge' : t === 'lava' ? 'lavaEdge' : t === 'ice' ? 'iceEdge' : undefined);
    world.terrain.forEach((t, i) => {
      if (t !== kit.floor) return;
      const x = i % width,
        y = Math.floor(i / width);
      for (const [dx, dy, angle] of [[0, 1, 0], [1, 0, -Math.PI / 2], [0, -1, Math.PI], [-1, 0, Math.PI / 2]] as const) {
        const nx = x + dx,
          ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || bridges.has(ny * width + nx)) continue;
        const role = edgeOf(world.terrain[ny * width + nx]);
        const e = role && pick(kit.floor, kit.tiles[role], x, y, 99);
        if (!e) continue;
        const sz = resized(e, TILE, TILE);
        this.decorations.push({ s: sz, x: (x + 0.5 + dx / 2) * TILE, y: (y + 0.5 + dy / 2) * TILE + TILE / 2, ...(angle ? { angle } : {}) });
      }
    });
    this.bridgeDecks(world, bridges);
    // a wall with open floor in front of it shows its face; the rest of the wall shows its top
    for (const o of Object.values(world.objects)) {
      if (o.kind !== 'saga_wall') continue;
      const front = o.y + 1 < mapH(world) && walk((o.y + 1) * width + o.x) && !Object.values(world.objects).some((w) => w.kind === 'saga_wall' && w.x === o.x && w.y === o.y + 1);
      const s = pick('saga_wall', front ? kit.tiles.face : kit.tiles.cap, o.x, o.y, 97);
      if (s) this.objects.set(o.id, resized(s, (TILE * 1.1 * s.h) / s.w, TILE * 1.1));
    }
  }
  /** Each bridge of a stop: its painting stretched over the deck, along the way across (kits and the crypt). */
  private bridgeDecks(world: WorldState, bridges: Map<number, BridgeTile>) {
    const width = mapW(world);
    const seen = new Set<number>();
    for (const [i0, b0] of bridges) {
      if (seen.has(i0)) continue;
      const deck: number[] = [];
      for (const stack = [i0]; stack.length; ) {
        const i = stack.pop()!;
        if (seen.has(i) || !bridges.has(i)) continue;
        seen.add(i);
        deck.push(i);
        stack.push(i - 1, i + 1, i - width, i + width);
      }
      const art = this.cast.crossing(CROSSING[b0.look] ?? 'plank');
      if (!art) continue;
      const xs = deck.map((i) => i % width),
        ys = deck.map((i) => Math.floor(i / width));
      const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      const along = (b0.axis === 'h' ? x1 - x0 : y1 - y0) * TILE + 6;
      const across = (b0.axis === 'h' ? y1 - y0 : x1 - x0) * TILE * 1.3;
      const sz = resized(art, across, along);
      const cx = ((x0 + x1) / 2) * TILE,
        cy = ((y0 + y1) / 2) * TILE;
      this.decorations.push({ s: sz, x: cx, y: cy + sz.h / 2, ...(b0.axis === 'v' ? { angle: Math.PI / 2 } : {}) });
    }
  }
  /** Painted town things over the lit scene: the nine root doors on Asken's trunk and its growth, stage by stage. */
  queueTown(q: DrawQueue, world: WorldState, t: number, calm: boolean) {
    const trunk = Object.values(world.objects).find((o) => o.kind === 'ask_trunk');
    if (!trunk) return;
    const depth = (trunk.y + 15) * TILE + 0.5;
    for (const id of DUNGEON_IDS) {
      const spot = rootDoorSpot(world, id);
      const s = this.cast.townSprite('door', id);
      if (spot && s) q.push(depth, s, spot.x * TILE, (spot.y - 2.2) * TILE - 4, s.w, s.h);
    }
    const stage = Object.values(world.objects).find((o) => o.kind === 'yggdrasil')?.variant ?? 0;
    const cx = trunk.x * TILE + 176, y0 = trunk.y * TILE;
    for (let kind = 0; kind < Math.min(stage, 4); kind++) {
      const s = this.cast.townSprite('growth', kind);
      if (!s) continue;
      for (let i = 0; i < 6; i++) {
        const h = hashInts(i, kind, 515);
        const x = cx + ((h % 300) - 150);
        const y = y0 + 40 + ((h >> 9) % 160) + (calm ? 0 : Math.sin(t * 0.8 + i + kind) * 2);
        q.push(depth + 0.1, s, x, y, s.w, s.h, calm ? 0 : Math.sin(t * 0.5 + i) * 0.15);
      }
    }
  }
  /** The standing paintings (see `stands`), y-sorted with the actors and objects by their foot. */
  queueStands(q: DrawQueue) {
    for (const { s, x, y } of this.stands) q.push(y + 0.5, s, x, y - s.h / 2, s.w, s.h);
  }
  decorate(visible: (x: number, y: number, w: number, h: number) => boolean) {
    for (const { s, x, y, angle } of this.decorations) {
      const w = angle ? s.h : s.w, h = angle ? s.w : s.h;
      const cy = y - s.h / 2;
      if (visible(x - w / 2, cy - h / 2, w, h)) drawSprite(s, x, cy, s.w, s.h, angle);
    }
  }
  /** Whether a prop has night paintings (four: day, snow, night, snowy night). */
  hasNight(kind: string): boolean {
    return this.cast.kindOf(kind) === 'prop' && this.cast.count(kind) >= 4;
  }
  /** Set by the client: whether this hero has handed in Ylva's first quest (her net is drawn mended then, for them only). */
  netMended?: () => boolean;
  cryptRoot() {
    if (this.areaKey !== 'zone:midgard' || !this.netMended?.()) return;
    const root = this.cast.still('kryptrot', 0);
    return root && resized(root, 2 * TILE);
  }
  /** The cast id an object is painted as: most are their kind; a few change with the hero's own progress. */
  private artOf(kind: string): string {
    if (kind === 'fisknat') return this.netMended?.() ? 'fisknat_lagat' : 'fisknat_trasigt';
    return kind;
  }

  object(obj: WorldObject, area: string, winter = false, night = false) {
    const o = { ...obj, kind: this.artOf(obj.kind) };
    let sprite = this.objects.get(o.id);
    // a painted prop from the cast: its paintings are day, then snow, then (the hall, the trunk) night and snowy night
    // v2: a prop or building painted for this realm, at its painted size (one of its paintings, by the object)
    if (!sprite && isZoneKey(area)) {
      const list = this.cast.frames(o.kind, biomeOf(area));
      if (!list.length && this.cast.kindOf(o.kind) === 'building') list.push(0);
      if (list.length) sprite = this.cast.still(o.kind, list[hashInts(o.x, o.y, 79) % list.length]!);
      if (sprite) {
        const def = objectDef(obj.kind);
        return { sprite, ox: (def.w * TILE - sprite.w) / 2, oy: def.h * TILE - sprite.h };
      }
    }
    if (!sprite && this.cast.kindOf(o.kind) === 'prop') {
      const n = this.cast.count(o.kind);
      const still = this.cast.still(o.kind, (winter && n >= 2 ? 1 : 0) + (night && n >= 4 ? 2 : 0));
      if (still) {
        const across = objectDef(obj.kind).w * TILE;
        sprite = resized(still, (across * still.h) / still.w, across);
      }
    }
    const spec = props[o.kind];
    if (!sprite && spec && (area === 'farm' || isHolmeKey(area))) sprite = resized(this.sprites.get(spec[0])!, spec[1]);
    if (!sprite) return;
    const def = objectDef(obj.kind);
    return { sprite, ox: (def.w * TILE - sprite.w) / 2, oy: def.h * TILE - sprite.h };
  }
  npc(id: string) {
    id = PEOPLE_ART[id] ?? id;
    if (this.cast.has(id)) {
      const still = this.cast.npc(id, 'down', false, 0, 0, true);
      if (still) return Array<Sprite>(9).fill(still);
    }
    const key = people[id];
    return key ? this.frames(key, 28) : undefined;
  }
  /** A town person's painting for this moment, when the cast has them. */
  npcFrame(id: string, facing: PlayerState['facing'], moving: boolean, walk: number, t: number, calm: boolean) {
    id = PEOPLE_ART[id] ?? id;
    return this.cast.has(id) ? this.cast.npc(id, facing, moving, walk, t, calm) : undefined;
  }
  animal(species: string) {
    if (this.cast.has(species)) {
      const still = this.cast.creature(species, false, 0, 0, true);
      if (still) return Array<Sprite>(9).fill(still);
    }
    const spec = animals[species];
    return spec ? this.frames(...spec) : undefined;
  }
  /** A creature's painting for this moment, when the cast has it. */
  creatureFrame(species: string, moving: boolean, walk: number, t: number, calm: boolean, hurtAt?: number, attack?: CreatureAttack) {
    return this.cast.has(species) ? this.cast.creature(species, moving, walk, t, calm, hurtAt, attack) : undefined;
  }
  /** A pet's painted gear (its worn pieces), placed on the creature painting `creatureFrame` just chose; undefined while
   * any piece is not painted (then the pixel pet with its pixel gear is drawn). */
  petGear(wear: Record<string, string | undefined>) {
    const pieces = Object.values(wear).flatMap((code) => (code ? [code.split('|')[0]!] : []));
    if (!this.cast.petPainted(pieces)) return;
    return pieces.flatMap((id) => {
      const g = this.cast.petGearAt(id);
      return g ? [g] : [];
    });
  }
  /** Whether a pet wearing these pieces can be drawn painted. */
  petWearPainted(wear: Record<string, string | undefined>) {
    return this.cast.petPainted(Object.values(wear).flatMap((code) => (code ? [code.split('|')[0]!] : [])));
  }
  /** A slain creature's painted fall, `ms` after it died (undefined when it has none or it is over). */
  creatureFall(species: string, ms: number) {
    return this.cast.has(species) ? this.cast.fall(species, ms) : undefined;
  }
  /** A hero drawn whole from the cast on foot: their weapon and shield are in the painting. */
  painted(p: PlayerState) {
    return p.riding === undefined && this.cast.has(p.saga?.cls ?? 'hird');
  }
  private frames(name: Name, h: number, step?: Name) {
    const frames = Array<Sprite>(9).fill(resized(this.sprites.get(name)!, h));
    if (step) frames[1] = resized(this.sprites.get(step)!, h);
    return frames;
  }
  cursor() {
    return resized(this.sprites.get('cursor')!, TILE);
  }
  frost() {
    return { spear: this.sprites.get('iceSpear')!, rune: this.sprites.get('iceRune')!, burst: this.sprites.get('iceBurst')!, release };
  }
  hero(p: PlayerState, a: Motion, t: number, calm: boolean, down = false) {
    const { walk, swing } = a;
    const cls = p.saga?.cls;
    if (p.riding !== undefined) return this.gap('rider', `${cls ?? 'hird'} riding`, 18, 29)[0];
    // On foot the painted cast takes priority over wardrobe cosmetics (mounts keep the original rider art).
    const id = cls ?? 'hird';
    if (this.cast.has(id)) {
      const s = this.cast.hero(id, p, a, t, calm);
      if (s) return s;
    }
    if (Object.values(p.outfit.looks ?? {}).some(Boolean)) return;
    const hat = p.outfit.hat;
    if (hat && !hats[hat] && (!cls || hat !== CLASSES[cls].outfit.hat)) return;
    if (cls && p.outfit.shirt !== CLASSES[cls].outfit.shirt) return;
    if (!cls) return resized(this.sprites.get('hird')!, 29);
    let key: Name = cls;
    const beat = Math.floor(walk * 7) % 4;
    if (!down) {
      if (p.facing === 'up') key = p.moving && beat % 2 === 0 ? `${cls}Away` : `${cls}Back`;
      else if (swing > 0) key = `${cls}Strike`;
      else if (p.moving && p.facing !== 'down' && beat % 2 === 0) key = `${cls}Step`;
    }
    return resized(this.sprites.get(key)!, key.endsWith('Strike') ? 26 : 29);
  }
  /** An equipped weapon and hat on a painted hero, at the sockets of the painting shown this frame. The heroes are
   * painted empty-handed, so every weapon is layered, the class's starter too (Astra: Krigo had empty fists); the
   * class's own hat is painted in, so only other hats are. */
  gear(q: DrawQueue, p: PlayerState, a: Motion, x: number, foot: number, depth: number, flip: number) {
    const cls = p.saga?.cls;
    const weapon = p.saga?.gear?.weapon;
    const hat = p.outfit.hat;
    // Garderoben's looks (only for show) take the place of the equipped weapon and hat they cover
    const looks = layersOf(p, cls ?? 'hird');
    for (const l of looks) {
      const g = this.cast.look(a, l, p.facing, flip);
      if (!g) continue;
      const long = l.slot === 'weapon' && p.facing !== 'down' && p.facing !== 'up' && g.s.h >= 15;
      const at = held(g, long ? staffAngle(g.x, flip, a.swing) : 0);
      q.push(depth + layerDepth(l, p.facing, false), g.s, x + at.x, foot + at.y, g.s.w * flip, g.s.h, at.angle);
    }
    const items: string[] = [];
    if (weapon && !wears(looks, 'weapon')) items.push(weapon);
    if (hat && (!cls || hat !== CLASSES[cls].outfit.hat) && !wears(looks, 'hat')) items.push(hat);
    for (const item of items) {
      const g = this.cast.gear(a, item, flip);
      if (!g) continue;
      // a hand item goes behind the body seen from behind. A long staff or spear seen from the side stays in the hand,
      // in front of the body, leant back about its grip over the shoulder so its head clears the face (Astra's 4401a4b
      // weapons playtest: drawn behind, the shaft hid behind the hood and the hand looked empty; leant forward from the
      // hand socket, the crown covered the face)
      const long = g.socket === 'hand' && p.facing !== 'down' && p.facing !== 'up' && g.s.h >= 15;
      const behind = g.socket === 'hand' && p.facing === 'up';
      const at = held(g, long ? staffAngle(g.x, flip, a.swing) : 0);
      q.push(depth + (behind ? -0.5 : g.socket === 'head' ? 0.6 : 0.4), g.s, x + at.x, foot + at.y, g.s.w * flip, g.s.h, at.angle);
    }
  }
  headgear(p: PlayerState) {
    if (this.painted(p)) return;
    const key = hats[p.outfit.hat ?? ''];
    if (key) return resized(this.sprites.get(key)!, key === 'helm' ? 16 : 10);
  }
  shield(id: string) {
    if (id === 'traskold') return resized(this.sprites.get('shield')!, 14);
  }
  // Rotate around the grip, so long weapons stay attached through the entire swing.
  weapon(q: DrawQueue, id: string, p: PlayerState, x: number, foot: number, depth: number, swing: number) {
    const spec = weapons[id];
    if (!spec) return false;
    const [key, h, pivot, base] = spec;
    const s = resized(this.sprites.get(key)!, h);
    const back = p.facing === 'up';
    const side = back || p.facing === 'left' ? -1 : 1;
    const angle = base + side * (0.14 + swing * 1.12);
    const handX = x + side * (back ? 7 : p.moving ? 10 : 8) + side * swing * 5;
    const handY = foot - (p.moving ? 14 : 11) - swing * 4;
    const offset = (0.5 - pivot) * h;
    q.push(depth + (back ? -1 : 1), s, handX - Math.sin(angle) * offset, handY + Math.cos(angle) * offset, s.w * side, h, angle);
    return true;
  }
}

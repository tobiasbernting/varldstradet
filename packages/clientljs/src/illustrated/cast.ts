// The painted cast in the live game: Astra's sheets and index (illustrated/cast/sheets) turned into atlas sprites, and the
// game's clocks (walk, swing, hurt, fall) turned into the painting to show. Gameplay never reads this file; when an actor,
// view or clip is missing the caller falls back to the older art.
import { ITEMS, OBJECTS, sagaItem, TILE, type Facing, type PlayerState } from '@varldstradet/shared';
import { ANIMAL_SIZE } from '@art/animals.ts';
import castIndex from '../../../../illustrated/cast/sheets/index.json' with { type: 'json' };
import { clipMs, eventMs, HERO_ACTION_S, heroRelease, pick, stepAt, type CastActor, type CastFrame, type CastIndex, type CastView } from '../../../art-illustrated/cast.ts';
import { animals } from '../../../art-illustrated/creatures.ts';
import type { Picture, Sprite } from '../atlas.ts';
import { cutLayer, cropOf, type Layer } from './layers.ts';

export const index = castIndex as unknown as CastIndex;
const sheetUrls = import.meta.glob('../../../../illustrated/cast/sheets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
export const urlOf = (sheet: string) => Object.entries(sheetUrls).find(([path]) => path.endsWith('/' + sheet))?.[1];

/** Atlas pixels per world unit: sharp at the usual zoom without keeping the full paintings in memory. */
const PX = 4;
/** Game height (world units) of a hero and a town person; creatures keep their sizes from the PoC or the pixel art. */
const HERO_H = 29;
const NPC_H = 28;
/** Tall props (the Ask trunk) are cut at most this tall in world units, to keep their atlas size sane. */
const MAX_PROP_H = 240;
/** Game height of an equipped hat. */
export const HAT_H = 11;
/**
 * How a weapon painting is held: its game length, the height of its grip (0 top, 1 bottom) and whether the painting points
 * down (it is turned blade up, like the rest). The index's paintings have their pivot at the bottom edge, not at the grip,
 * so the grip is found here: the middle of the first painted run of pixels at that height. An index entry with its own
 * `grip: [x, y]` (crop pixels) wins.
 */
const HOLD: Record<string, { len: number; at: number }> = { sword: { len: 12, at: 0.86 }, axe: { len: 12, at: 0.86 }, hammer: { len: 17, at: 0.86 }, bow: { len: 14, at: 0.5 } };
const HOLD_ITEM: Record<string, { len?: number; at?: number; down?: boolean }> = {
  gungner: { len: 18, at: 0.8 },
  korallspjut: { len: 18 },
  fafnerstand: { at: 0.8 },
  fenristand: { len: 8, at: 0.45 },
  garmklo: { len: 8, at: 0.45 },
  heimdallshorn: { len: 8, at: 0.6 },
  mjolner: { len: 11 },
  gruvhacka: { len: 11 },
};
export function holdOf(id: string) {
  const base = HOLD[sagaItem(id)?.tool ?? ''] ?? HOLD.sword!;
  return { len: base.len, at: base.at, down: false, ...HOLD_ITEM[id] };
}
/** The grip's x in a painted row: the middle of the first run of opaque pixels (a bow's grip, not its string). */
export function gripX(ctx: CanvasRenderingContext2D, w: number, y: number): number | undefined {
  const row = ctx.getImageData(0, Math.round(y), w, 1).data;
  let start = -1;
  for (let x = 0; x < w; x++) {
    const solid = row[x * 4 + 3]! > 128;
    if (solid && start < 0) start = x;
    if (!solid && start >= 0) return (start + x) / 2;
  }
  return start >= 0 ? (start + w) / 2 : undefined;
}
/** A root door's painted arch, in world units across. */
const DOOR_W = 34;
/** How long a fallen creature lies before it is gone (after its fall clip), in ms. */
export const FALL_HOLD_MS = 600;

/** Seconds from the start of a hero's action to the release, from the paintings' timing (Magiker: 0.11). */
export const release = heroRelease(index);

function standingHeight(id: string, kind: string): number {
  if (kind === 'hero') return HERO_H;
  if (kind === 'npc' || kind === 'villager' || kind === 'guard') return NPC_H;
  if (kind === 'critter') return CRITTER_H[id] ?? 10;
  // a ground tile is one cell; a prop is as wide as its footprint, as tall as its painting says
  if (kind === 'tile') return TILE;
  if (kind === 'prop') {
    const a = index.cast[id] as CastActor & { footprint?: [number, number] };
    const f = a.views.down?.frames[0];
    const across = (OBJECTS[id]?.w ?? a.footprint?.[0] ?? 1) * TILE;
    return f ? Math.min(MAX_PROP_H, (across * f.h) / f.w) : TILE;
  }
  const known = animals[id]?.[1];
  if (known) return known;
  const size = ANIMAL_SIZE[id];
  return size ? Math.max(12, size.h * 1.25) : 18;
}

/** A creature's attack clocks, in view seconds (view.ts sets them from the game's blows and warnings). */
export interface CreatureAttack {
  strikeAt?: number;
  tellFrom?: number;
  tellUntil?: number;
}
/** Where a clip's first frame ends: the hit of an `action` clip with no named event (its wind-up is the first frame). */
/** v2's small animals, in world units (a hero is 29). */
const CRITTER_H: Record<string, number> = { hare: 8, radjur: 20, fiskmas: 7, ekorre: 6, lax: 6, sparrow: 10, butterfly: 6 };
/** v2's world paintings are made at 6 px per world unit (96 px a tile): drawn at that size, not fitted to a footprint. */
const PAINT = 6;
/** Kinds drawn at their painted size. */
const NATURAL = new Set(['building', 'decal', 'boat', 'utgardaloke']);
type Crop = CastFrame & { sheet: string; footprint?: [number, number]; topY?: number; biome?: string };
type WorldIndex = {
  grounds?: Record<string, { biome?: string; base: Crop[]; shore?: Crop[] }>;
  cliffs?: Record<string, { pieces: Record<string, Crop[]> }>;
  passes?: Record<string, Crop & { states?: Record<string, Crop> }>;
};

/** The sides and corners a ground's soft edge can come from (`skin.ts` lays them over the lower neighbour). */
export const EDGE_DIRS = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'] as const;
export type EdgeDir = (typeof EDGE_DIRS)[number];
/** A ground cell faded out away from one side (or corner): opaque at that border, gone by about half the cell, with a wavy, grainy line. */
function soften(cell: HTMLCanvasElement, dir: EdgeDir, salt: number): HTMLCanvasElement {
  const n = 48;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cell, 0, 0, n, n);
  const img = ctx.getImageData(0, 0, n, n);
  let seed = salt * 7919 + dir.length * 104729 + dir.charCodeAt(0);
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n,
        v = (y + 0.5) / n;
      // distance from the side the ground comes from (0 there), and a wobble along it
      let d: number, along: number;
      if (dir.length === 1) {
        d = dir === 'n' ? v : dir === 's' ? 1 - v : dir === 'w' ? u : 1 - u;
        along = dir === 'n' || dir === 's' ? u : v;
      } else {
        const cx = dir.includes('e') ? 1 : 0,
          cy = dir.includes('s') ? 1 : 0;
        d = Math.hypot(u - cx, v - cy) * 0.9;
        along = Math.atan2(v - cy, u - cx);
      }
      const edge = 0.36 + 0.07 * Math.sin(along * 9 + salt) + 0.04 * Math.sin(along * 23 + salt * 3) + (rnd() - 0.5) * 0.08;
      const a = Math.max(0, Math.min(1, (edge - d) / 0.16));
      img.data[(y * n + x) * 4 + 3] = Math.round(img.data[(y * n + x) * 4 + 3]! * a);
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

const durations1 = (clip: { ms: number | number[] }) => (Array.isArray(clip.ms) ? clip.ms[0]! : clip.ms);

/** The motion clocks the view keeps per actor (view.ts Actor). */
export interface Motion {
  walk: number;
  running?: boolean;
  swing: number;
  hurtUntil?: number;
  fallAt?: number;
  riseAt?: number;
}

/** How each equipment painting is held, in pixels of its crop as drawn (turned blade up when painted down): the grip, its game length. */
export const gearHold = new Map<string, { x: number; y: number; len: number; down: boolean; socket: string }>();

export class Cast {
  private sprites = new Map<string, Sprite>();
  private pictures = new Map<string, Picture>();
  /** The painting a hero showed last, so gear can follow its hand and head. */
  private poses = new WeakMap<Motion, { id: string; dir: string; index: number; scale: number }>();
  private last?: { id: string; dir: string; index: number; scale: number };
  /** Equipped weapons and hats: the sprite and where its grip sits from the sprite's centre (world units). */
  private gearArt = new Map<string, { s: Sprite; ax: number; ay: number }>();
  private gearPictures = new Map<string, { pic: Picture; ax: number; ay: number }>();
  private townPictures = new Map<string, Picture>();
  private stillPictures = new Map<string, Picture>();
  private townSprites = new Map<string, Sprite>();
  /** Garderoben looks (layers.ts), cut when first worn: per `look:<key>|<way>|<dir>|<class>`, the sprite and its anchor. */
  private lookArt = new Map<string, { s: Sprite; ax: number; ay: number }>();
  private lookAnchors = new Map<string, { ax: number; ay: number }>();
  private lookWant = new Map<string, { l: Layer; dir: Facing; cls: string }>();
  private lookBusy = new Set<string>();
  private lookSheets = new Map<string, Promise<HTMLImageElement | undefined>>();
  /** Set by skin.ts: a look is wanted that is not cut yet (start the background loader). */
  onWant?: () => void;

  has(id: string): boolean {
    return !!index.cast[id];
  }
  /** Whether an id (cast, or a world key such as `ground:meadow`) has sheets to cut. */
  known(id: string): boolean {
    this.plan();
    return this.sheetsOfId.has(id);
  }

  /** Per sheet, the frames cut from it (atlas key, crop, scale). */
  private bySheet = new Map<string, { key: string; f: CastFrame; s: number }[]>();
  /** Per cast id, the sheets its frames live on. */
  private sheetsOfId = new Map<string, Set<string>>();
  /** Sheets already cut (their frames are in the atlas, or waiting in `pictures` to be packed). */
  private cutSheets = new Set<string>();

  private plan(): void {
    if (this.bySheet.size) return;
    for (const [id, actor] of Object.entries(index.cast)) {
      const mine = new Set<string>();
      // (a v2 prop painted per realm: `<id>@<biome>` names only that realm's sheets, so a realm doesn't wait on another's)
      const byBiome = new Map<string, Set<string>>();
      for (const [dir, view] of Object.entries(actor.views)) {
        if (!view) continue;
        const h = standingHeight(id, actor.kind);
        view.frames.forEach((f, i) => {
          const sheet = f.sheet ?? view.sheet;
          // (a v2 frame for one realm, or a building, is drawn at its painted size)
          const natural = (f as Crop).biome !== undefined || NATURAL.has(actor.kind);
          const s = natural ? PX / PAINT : (PX * h * (f.scale ?? 1)) / view.height;
          let list = this.bySheet.get(sheet);
          if (!list) this.bySheet.set(sheet, (list = []));
          list.push({ key: `${id}:${dir}:${i}`, f, s });
          mine.add(sheet);
          const biome = (f as Crop).biome;
          if (biome !== undefined) {
            let set = byBiome.get(biome);
            if (!set) byBiome.set(biome, (set = new Set()));
            set.add(sheet);
          }
        });
      }
      this.sheetsOfId.set(id, mine);
      for (const [biome, set] of byBiome) this.sheetsOfId.set(`${id}@${biome}`, set);
    }
    // the bridge paintings (index `crossings`), cut like a prop about three tiles tall: `crossing:<look>`
    for (const [key, f] of Object.entries((castIndex as unknown as { crossings?: Record<string, CastFrame & { sheet: string }> }).crossings ?? {})) {
      let list = this.bySheet.get(f.sheet);
      if (!list) this.bySheet.set(f.sheet, (list = []));
      list.push({ key: `crossing:${key}:down:0`, f, s: (PX * 3 * TILE) / f.h });
      this.sheetsOfId.set(`crossing:${key}`, new Set([f.sheet]));
    }
    // v2's open world (index grounds, cliffs, passes). A ground base crop is 4 x 4 tiles: cut into its 16 cells,
    // `ground:<mat>:<variant>:<cell>`; a water shore strip into tile-wide slices, `shore:<mat>:<i>:<slice>`
    const w = castIndex as unknown as WorldIndex;
    const put = (id: string, key: string, f: CastFrame & { sheet: string }, s: number) => {
      let list = this.bySheet.get(f.sheet);
      if (!list) this.bySheet.set(f.sheet, (list = []));
      list.push({ key, f, s });
      let mine = this.sheetsOfId.get(id);
      if (!mine) this.sheetsOfId.set(id, (mine = new Set()));
      mine.add(f.sheet);
    };
    const cell = PAINT * TILE;
    for (const [mat, g] of Object.entries(w.grounds ?? {})) {
      g.base.forEach((b, v) => {
        for (let c = 0; c < 16; c++)
          put(`ground:${mat}`, `ground:${mat}:${v}:${c}`, { sheet: b.sheet, x: b.x + (c % 4) * cell, y: b.y + Math.floor(c / 4) * cell, w: cell, h: cell, px: cell / 2, py: cell }, (PX * TILE) / cell);
      });
      (g.shore ?? []).forEach((b, i) => {
        for (let k = 0; k * cell < b.w; k++)
          put(`ground:${mat}`, `shore:${mat}:${i}:${k}`, { sheet: b.sheet, x: b.x + k * cell, y: b.y, w: Math.min(cell, b.w - k * cell), h: b.h, px: cell / 2, py: b.h }, PX / PAINT);
      });
    }
    // Bifröst's deck (Astra: the centre 288 px of each variant, three 96 px lanes at 48, 144 and 240, a row per tile):
    // `bifrost:<variant>:<row>:<lane>`, cut with the bifrost ground
    (w.grounds?.bifrost?.base ?? []).forEach((b, v) => {
      for (let row = 0; row < 4; row++)
        for (let lane = 0; lane < 3; lane++)
          put('ground:bifrost', `bifrost:${v}:${row}:${lane}`, { sheet: b.sheet, x: b.x + 48 + lane * cell, y: b.y + row * cell, w: cell, h: cell, px: cell / 2, py: cell }, (PX * TILE) / cell);
    });
    for (const [set, c] of Object.entries(w.cliffs ?? {}))
      for (const [piece, list] of Object.entries(c.pieces)) list.forEach((f, i) => put(`cliff:${set}`, `cliff:${set}:${piece}:${i}`, f, PX / PAINT));
    for (const [id, p] of Object.entries(w.passes ?? {})) {
      put(`pass:${id}`, `pass:${id}:base`, p, PX / PAINT);
      for (const [state, f] of Object.entries(p.states ?? {})) put(`pass:${id}`, `pass:${id}:${state}`, f, PX / PAINT);
    }
  }
  /** A v2 world painting by its key (ground, shore, cliff or pass; see `plan`), once its sheet is cut. */
  world(key: string): Sprite | undefined {
    return this.sprites.get(key);
  }
  /** How many cliff pieces of a kind a cliff set has, and their footprints (tiles wide). */
  cliffPieces(set: string, piece: string): number[] {
    return ((castIndex as unknown as WorldIndex).cliffs?.[set]?.pieces[piece] ?? []).map((f) => f.footprint?.[0] ?? 1);
  }
  /** How many base crops (variants) and shore strips a ground material has. */
  groundOf(mat: string): { base: number; shore: number; anim: boolean } | undefined {
    const g = (castIndex as unknown as WorldIndex).grounds?.[mat] as { base: Crop[]; shore?: Crop[]; anim?: unknown } | undefined;
    return g && { base: g.base.length, shore: g.shore?.length ?? 0, anim: !!g.anim };
  }
  /** The painting indices of a prop: those for one realm (`biome`), or the older ones made for no realm. */
  frames(id: string, biome?: string): number[] {
    const frames = index.cast[id]?.views.down?.frames ?? [];
    return frames.flatMap((f, i) => ((f as Crop).biome === biome ? [i] : []));
  }
  /** A bridge painting (plank, stone, iron, ice, rope), once its sheet is cut. */
  crossing(key: string): Sprite | undefined {
    return this.sprites.get(`crossing:${key}:down:0`);
  }

  /** Decode one sheet and cut it into pivot-centred frames (a frame's bottom centre is its ground contact), into `pictures`. */
  private async cut(sheet: string): Promise<void> {
    if (this.cutSheets.has(sheet)) return;
    this.cutSheets.add(sheet);
    const url = urlOf(sheet);
    if (!url) return;
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (error) {
      // not cut after all: a later try (skin.ts stream's retry) fetches it again
      this.cutSheets.delete(sheet);
      throw error;
    }
    for (const { key, f, s } of this.bySheet.get(sheet) ?? []) {
      const half = Math.max(f.px, f.w - f.px);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(2 * half * s));
      c.height = Math.max(1, Math.ceil(f.py * s));
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, f.x, f.y, f.w, f.py, (half - f.px) * s, 0, f.w * s, f.py * s);
      this.pictures.set(key, { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height });
      // a ground cell of the first variant also gives its soft edges: the cell faded out from one side or corner, laid
      // over a neighbouring cell of a lower material, so two grounds meet in a brushed line, not along the tile grid
      const g = /^ground:(\w+):0:(\d+)$/.exec(key);
      if (g) for (const dir of EDGE_DIRS) {
          const e = soften(c, dir, +g[2]!);
          this.pictures.set(`edge:${g[1]}:${g[2]}:${dir}`, { src: e, sx: 0, sy: 0, sw: e.width, sh: e.height });
        }
    }
  }

  /** The sheets an id needs. */
  sheetsOf(id: string): ReadonlySet<string> {
    this.plan();
    return this.sheetsOfId.get(id) ?? new Set();
  }
  /** Whether every sheet of these ids is cut. */
  ready(ids: Iterable<string>): boolean {
    for (const id of ids) for (const sh of this.sheetsOf(id)) if (!this.cutSheets.has(sh)) return false;
    return true;
  }
  /**
   * The next sheet to cut: one that `want` (the current area) needs; undefined when they are all cut. Sheets no area has
   * asked for are left alone: cutting all of them in the background held a slow phone at about 10 frames a second for a
   * minute after the start, and kept every painting in memory.
   */
  nextSheet(want: Iterable<string>): string | undefined {
    this.plan();
    for (const id of [...want, ...this.asked]) for (const sh of this.sheetsOf(id)) if (!this.cutSheets.has(sh)) return sh;
    this.asked.clear();
    return undefined;
  }
  /** Ids drawn while their sheets were not cut (a creature the area did not list): cut next. */
  private asked = new Set<string>();
  /** Cut one more sheet; its pictures come back from `pictureList()` for packing. */
  async more(sheet: string): Promise<void> {
    await this.cut(sheet);
  }

  /**
   * At start: only what every screen needs (heroes, town people, gear, the town's doors and growth). Creatures, props
   * and dungeon tiles follow in the background (skin.ts), the current area's first.
   */
  async preload(): Promise<void> {
    this.plan();
    const core = new Set(['hero', 'npc', 'wanderer']);
    const sheets = new Set<string>();
    for (const [id, actor] of Object.entries(index.cast)) if (core.has(actor.kind)) for (const sh of this.sheetsOf(id)) sheets.add(sh);
    // three at a time: the browser decodes them side by side, and at most three full paintings are in memory
    const queue = [...sheets];
    await Promise.all([0, 1, 2].map(async () => {
      for (let sh = queue.shift(); sh; sh = queue.shift()) await this.cut(sh);
    }));
    // equipment layers: the whole painting, with its grip (px, py) remembered as an offset from the centre
    const equipment = (castIndex as unknown as { equipment?: Record<string, CastFrame & { sheet: string; socket: string }> }).equipment ?? {};
    const images = new Map<string, HTMLImageElement>();
    for (const [id, f] of Object.entries(equipment)) {
      let img = images.get(f.sheet);
      if (!img) {
        const url = urlOf(f.sheet);
        if (!url) continue;
        img = new Image();
        img.src = url;
        await img.decode();
        images.set(f.sheet, img);
      }
      const hand = f.socket !== 'head';
      const hold = hand ? holdOf(id) : undefined;
      const s = (PX * (hold ? hold.len : HAT_H)) / f.h;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(f.w * s));
      c.height = Math.max(1, Math.round(f.h * s));
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.imageSmoothingQuality = 'high';
      if (hold?.down) {
        ctx.translate(0, c.height);
        ctx.scale(1, -1);
      }
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // where it is held, in canvas pixels: a hat by its bottom middle (the pivot), a weapon by its grip
      // (a hat sits a fifth of its height down over the head socket, the crown, so its brim meets the hair)
      let gx = f.px * s;
      let gy = f.py * s - (hand ? 0 : 0.2 * c.height);
      const grip = (f as { grip?: [number, number] }).grip;
      if (grip) [gx, gy] = [grip[0] * s, (hold?.down ? f.h - grip[1] : grip[1]) * s];
      else if (hold) {
        gy = hold.at * c.height;
        gx = gripX(ctx, c.width, gy) ?? c.width / 2;
      }
      gearHold.set(id, { x: gx / s, y: gy / s, len: hold ? hold.len : HAT_H, down: !!hold?.down, socket: f.socket });
      this.gearPictures.set(id, { pic: { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height }, ax: (gx - c.width / 2) / PX, ay: (gy - c.height / 2) / PX });
    }
    const town = (castIndex as unknown as { town?: { doors?: Record<string, CastFrame & { sheet: string }>; growth?: (CastFrame & { sheet: string })[] } }).town ?? {};
    const cut = async (key: string, f: CastFrame & { sheet: string }, size: number) => {
      let img = images.get(f.sheet);
      if (!img) {
        const url = urlOf(f.sheet);
        if (!url) return;
        img = new Image();
        img.src = url;
        await img.decode();
        images.set(f.sheet, img);
      }
      const k = (PX * size) / Math.max(f.w, f.h);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(f.w * k));
      c.height = Math.max(1, Math.round(f.h * k));
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      this.townPictures.set(key, { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height });
    };
    for (const [id, f] of Object.entries(town.doors ?? {})) await cut(`door:${id}`, f, DOOR_W);
    for (const [i, f] of (town.growth ?? []).entries()) await cut(`growth:${i}`, f, 12);
  }

  /** HUD pictures (spells, potion, runes) from the index's `icons`, as small image URLs keyed by spell or `runa_<id>`; or the items'. */
  async icons(size = 128, which: 'hud' | 'items' = 'hud'): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const icons = (castIndex as unknown as { icons?: Record<string, CastFrame & { sheet: string }> }).icons ?? {};
    const images = new Map<string, HTMLImageElement>();
    for (const [id, f] of Object.entries(icons)) {
      // the HUD's (spells, runes) at start; the bag's items after, in the background (their six loot sheets are big)
      if ((which === 'items') !== (id in ITEMS)) continue;
      let img = images.get(f.sheet);
      if (!img) {
        const url = urlOf(f.sheet);
        if (!url) continue;
        img = new Image();
        img.src = url;
        await img.decode();
        images.set(f.sheet, img);
      }
      const k = size / Math.max(f.w, f.h);
      const c = document.createElement('canvas');
      c.width = Math.round(f.w * k);
      c.height = Math.round(f.h * k);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      out.set(id, c.toDataURL('image/webp', 0.9));
    }
    return out;
  }

  /** After the atlas packs `pictures()`: keep the sprites, sized in world units. */
  pictureList(): Map<string, Picture> {
    // the windows' stills (uiart.ts) outlive the atlas packing: keep each view's first idle (or move) picture
    for (const [id, actor] of Object.entries(index.cast)) {
      const clip = index.clips[actor.kind]?.idle ?? index.clips[actor.kind]?.move;
      for (const dir of Object.keys(actor.views)) {
        const key = `${id}:${dir}:${clip?.frames[0] ?? 0}`;
        const pic = this.pictures.get(key);
        if (pic) this.stillPictures.set(key, pic);
      }
    }
    // (gear and the town's pictures go with the first batch only)
    for (const [id, g] of this.gearPictures) if (!this.gearArt.has(id)) this.pictures.set(`gear:${id}`, g.pic);
    for (const [key, pic] of this.townPictures) if (!this.townSprites.has(key)) this.pictures.set(`town:${key}`, pic);
    return this.pictures;
  }
  adopt(key: string, s: Sprite): void {
    const sized = { ...s, w: s.w / PX, h: s.h / PX };
    const anchor = this.lookAnchors.get(key);
    const pet = key.startsWith('pet:') ? this.petArt.get(key.slice(4)) : undefined;
    if (pet) pet.s = sized;
    else if (anchor) {
      this.lookArt.set(key, { s: sized, ...anchor });
      this.lookAnchors.delete(key);
    } else if (key.startsWith('town:')) this.townSprites.set(key.slice(5), sized);
    else if (key.startsWith('gear:')) {
      const id = key.slice(5);
      const g = this.gearPictures.get(id)!;
      this.gearArt.set(id, { s: sized, ax: g.ax, ay: g.ay });
    } else this.sprites.set(key, sized);
  }

  /** What kind of art the index has for an id (hero, npc, creature, wild, combat, prop, tile …). */
  kindOf(id: string): string | undefined {
    return index.cast[id]?.kind;
  }
  /** How many paintings an id's front view has. */
  count(id: string): number {
    // (v2's paintings for one realm are not counted: the count picks v1's day, snow and night paintings)
    return this.frames(id).length;
  }
  /** One painting of a prop or tile, by its index in the front view. */
  still(id: string, i: number): Sprite | undefined {
    return this.sprites.get(`${id}:down:${i}`);
  }
  /** A chapter's art: which tile paintings stand for its floor, boss floor, void, water and lava, wall face and cap. */
  kit(id: string): { floor: string; bossFloor: string; tiles: Record<string, number[]> } | undefined {
    return (castIndex as unknown as { kits?: Record<string, { floor: string; bossFloor: string; tiles: Record<string, number[]> }> }).kits?.[id];
  }
  /** Painted things for the town: the root doors (by dungeon) and Asken's growth (leaf, orb, blossom, rune). */
  townPicture(kind: 'door' | 'growth', key: string | number): Picture | undefined {
    return this.townPictures.get(`${kind}:${key}`);
  }
  townSprite(kind: 'door' | 'growth', key: string | number): Sprite | undefined {
    return this.townSprites.get(`${kind}:${key}`);
  }

  /** An equipment painting as cut for the atlas (for the windows' item pictures). */
  gearPicture(id: string): Picture | undefined {
    return this.gearPictures.get(id)?.pic;
  }
  hasGear(id: string): boolean {
    return this.gearArt.has(id);
  }

  /**
   * Where an item goes on the hero this frame: the socket of the painting the hero last showed, from the feet, in world
   * units (x already mirrored for a hero facing left). Undefined when the painting has no such socket.
   */
  gear(a: Motion, item: string, flip: number): { s: Sprite; x: number; y: number; ax: number; ay: number; socket: string } | undefined {
    const pose = this.poses.get(a);
    const art = this.gearArt.get(item);
    const socket = (castIndex as unknown as { equipment?: Record<string, { socket: string }> }).equipment?.[item]?.socket;
    if (!pose || !art || !socket) return;
    const view = index.cast[pose.id]?.views[pose.dir as Facing] as (CastView & { sockets?: Record<string, [number, number][]> }) | undefined;
    const point = view?.sockets?.[socket]?.[pose.index];
    const f = view?.frames[pose.index];
    if (!point || !f) return;
    return { s: art.s, x: (((point[0] - f.px) * pose.scale) / PX) * flip, y: ((point[1] - f.py) * pose.scale) / PX, ax: art.ax * flip, ay: art.ay, socket };
  }

  /**
   * Where a worn look goes on the hero this frame (as `gear`), or undefined until its painting is cut: the first ask
   * queues the cut (skin.ts packs it in the background).
   */
  look(a: Motion, l: Layer, facing: Facing, flip: number): { s: Sprite; x: number; y: number; ax: number; ay: number } | undefined {
    const pose = this.poses.get(a);
    if (!pose) return;
    const dir = (facing === 'left' ? 'right' : facing) as Facing;
    const key = `look:${l.key}|${l.way}|${dir}|${pose.id}`;
    const art = this.lookArt.get(key);
    if (!art) {
      if (!this.lookAnchors.has(key) && !this.lookBusy.has(key)) {
        this.lookWant.set(key, { l, dir, cls: pose.id });
        // (asked every frame until it is in: the loader may just have finished)
        this.onWant?.();
      }
      return;
    }
    const view = index.cast[pose.id]?.views[pose.dir as Facing] as (CastView & { sockets?: Record<string, [number, number][]> }) | undefined;
    const point = view?.sockets?.[l.socket]?.[pose.index];
    const f = view?.frames[pose.index];
    if (!point || !f) return;
    return { s: art.s, x: (((point[0] - f.px) * pose.scale) / PX) * flip, y: ((point[1] - f.py) * pose.scale) / PX, ax: art.ax * flip, ay: art.ay };
  }
  /** Pet gear (index `petLooks`) and Hugin (index `hugin`), cut once from their sheet after the start. */
  private petArt = new Map<string, { s?: Sprite; pic: Picture; ax: number; ay: number; socket: string }>();
  readonly huginPoses = new Map<string, HTMLCanvasElement>();
  async petGear(): Promise<void> {
    const ix = castIndex as { petLooks?: Record<string, CastFrame & { sheet: string; socket: string }>; hugin?: { sheet: string; frames: CastFrame[]; clips: Record<string, { frames: number[] }> } };
    const images = new Map<string, Promise<HTMLImageElement | undefined>>();
    const load = (sheet: string) => {
      let p = images.get(sheet);
      if (!p) {
        const url = urlOf(sheet);
        p = url ? (async () => { const i = new Image(); i.src = url; await i.decode(); return i; })().catch(() => undefined) : Promise.resolve(undefined);
        images.set(sheet, p);
      }
      return p;
    };
    // game sizes (world units): a hat's height, a collar's and a saddle cloth's width
    const size: Record<string, [number, 'w' | 'h']> = { head: [6, 'h'], neck: [7, 'w'], back: [10, 'w'] };
    for (const [id, f] of Object.entries(ix.petLooks ?? {})) {
      const img = await load(f.sheet);
      const [units, by] = size[f.socket] ?? [7, 'w'];
      if (!img) continue;
      const k = (PX * units) / (by === 'w' ? f.w : f.h);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(f.w * k));
      c.height = Math.max(1, Math.round(f.h * k));
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      const pic = { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height };
      this.petArt.set(id, { pic, ax: (f.px * k - c.width / 2) / PX, ay: (f.py * k - c.height / 2) / PX, socket: f.socket });
      this.pictures.set(`pet:${id}`, pic);
    }
    // Hugin: his poses in the box the raven used (160×168, feet at the bottom), as the helper draws them
    const h = ix.hugin;
    const img = h && (await load(h.sheet));
    if (h && img)
      for (const pose of ['land', 'up', 'down']) {
        const f = h.frames[h.clips[pose]?.frames[0] ?? 0];
        if (!f) continue;
        const c = document.createElement('canvas');
        c.width = 160;
        c.height = 168;
        const k = Math.min(152 / f.w, 162 / f.h);
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, f.x, f.y, f.w, f.h, 80 - f.px * k, 166 - f.py * k, f.w * k, f.h * k);
        this.huginPoses.set(pose, c);
      }
  }
  /** Whether every piece a pet wears is painted (then the painted pet is drawn, with its gear). */
  petPainted(pieces: readonly string[]): boolean {
    return pieces.every((id) => this.petArt.get(id)?.s);
  }
  /**
   * Where a pet's gear goes on the creature painting shown last (call right after `creature`): the sprite, its socket point
   * from the feet and its anchor, in world units at the painting's size (unmirrored).
   */
  petGearAt(piece: string): { s: Sprite; x: number; y: number; ax: number; ay: number } | undefined {
    const art = this.petArt.get(piece);
    const pose = this.last;
    if (!art?.s || !pose) return;
    const view = index.cast[pose.id]?.views[pose.dir as Facing] as (CastView & { sockets?: Record<string, [number, number][]> }) | undefined;
    const point = view?.sockets?.[art.socket]?.[pose.index];
    const f = view?.frames[pose.index];
    if (!point || !f) return;
    return { s: art.s, x: ((point[0] - f.px) * pose.scale) / PX, y: ((point[1] - f.py) * pose.scale) / PX, ax: art.ax, ay: art.ay };
  }
  /** Looks asked for and not cut yet. */
  wantsLooks(): boolean {
    return this.lookWant.size > 0;
  }
  /** Cut the wanted looks into `pictures` (for `pictureList`). */
  async cutLooks(): Promise<void> {
    const want = [...this.lookWant];
    this.lookWant.clear();
    for (const [key] of want) this.lookBusy.add(key);
    for (const [key, { l, dir, cls }] of want) {
      const f = cropOf(l, dir);
      const heroH = index.cast[cls]?.views[dir]?.height;
      if (!f || !heroH) continue;
      let img = this.lookSheets.get(f.sheet);
      if (!img) {
        const url = urlOf(f.sheet);
        img = url
          ? (async () => {
              const i = new Image();
              i.src = url;
              await i.decode();
              return i;
            })().catch(() => undefined)
          : Promise.resolve(undefined);
        this.lookSheets.set(f.sheet, img);
      }
      const sheet = await img;
      if (!sheet) continue;
      const { c, ax, ay } = cutLayer(sheet, l, f, PX, heroH);
      this.pictures.set(key, { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height });
      this.lookAnchors.set(key, { ax: (ax - c.width / 2) / PX, ay: (ay - c.height / 2) / PX });
    }
    // (one that could not be cut stays busy: it is not asked for again)
    for (const [key] of want) if (this.lookAnchors.has(key)) this.lookBusy.delete(key);
    // (the wardrobe sheets are let go of once nothing more is being cut from them)
    if (!this.lookWant.size) this.lookSheets.clear();
  }

  /** One painting of an actor by its view and frame index (the fields' sparrows and butterflies pick their own frames). */
  pictureAt(id: string, dir: string, i: number): Sprite | undefined {
    const sprite = this.sprites.get(`${id}:${dir}:${i}`);
    if (!sprite && !this.asked.has(id) && !this.ready([id])) {
      this.asked.add(id);
      this.onWant?.();
    }
    return sprite;
  }
  /** The view's colour pairs (butterfly: [open, folded] per colour slot). */
  colours(id: string, dir: string): number[][] | undefined {
    return (index.cast[id]?.views[dir as Facing] as { colours?: number[][] } | undefined)?.colours;
  }

  /** The painting for a clip at `ms` into it, or undefined when the actor lacks it. */
  frame(id: string, clip: string, facing: Facing, ms: number): Sprite | undefined {
    const got = pick(index, id, clip, facing);
    if (!got) return;
    const dir = Object.entries(index.cast[id]!.views).find(([, v]) => v === got.view)?.[0] ?? 'down';
    const i = got.clip.frames[stepAt(got.clip, ms)]!;
    this.last = { id, dir, index: i, scale: (PX * standingHeight(id, index.cast[id]!.kind) * (got.view.frames[i]?.scale ?? 1)) / got.view.height };
    const sprite = this.sprites.get(`${id}:${dir}:${i}`);
    if (!sprite && !this.asked.has(id) && !this.ready([id])) {
      this.asked.add(id);
      this.onWant?.();
    }
    return sprite;
  }

  private clip(id: string, name: string) {
    const kind = index.cast[id]?.kind;
    return kind ? index.clips[kind]?.[name] : undefined;
  }

  /** A hero (class id, or 'hird' for the classless starter) from the view's clocks. Calm: no flinch, no breath, no stumble. */
  hero(id: string, p: PlayerState, a: Motion, t: number, calm: boolean): Sprite | undefined {
    this.last = undefined;
    const s = this.heroFrame(id, p, a, t, calm);
    if (this.last) this.poses.set(a, this.last);
    else this.poses.delete(a);
    return s;
  }

  private heroFrame(id: string, p: PlayerState, a: Motion, t: number, calm: boolean): Sprite | undefined {
    if (a.fallAt !== undefined) return this.frame(id, 'fall', p.facing, calm ? 1e9 : (t - a.fallAt) * 1000);
    const rise = this.clip(id, 'rise');
    if (!calm && rise && a.riseAt !== undefined && (t - a.riseAt) * 1000 < clipMs(rise)) return this.frame(id, 'rise', p.facing, (t - a.riseAt) * 1000);
    if (a.swing > 0) {
      // the painted action is fitted into the game's own action clock, so its release lands when the spell leaves
      const action = this.clip(id, 'action');
      const k = (HERO_ACTION_S - a.swing) / HERO_ACTION_S;
      return this.frame(id, 'action', p.facing, action ? k * clipMs(action) : 0);
    }
    if (!calm && (a.hurtUntil ?? 0) > t) return this.frame(id, 'hurt', p.facing, 0);
    if (p.moving) {
      const run = a.running && this.clip(id, 'run');
      // (the walk clock runs 1.5× when running: back to real seconds for the painted cadence)
      return this.frame(id, run ? 'run' : 'walk', p.facing, (a.walk / (a.running ? 1.5 : 1)) * 1000);
    }
    return this.frame(id, 'idle', p.facing, calm ? 0 : t * 1000);
  }

  /** A town person: walking, or turned to the camera at rest. */
  npc(id: string, facing: Facing, moving: boolean, walk: number, t: number, calm: boolean): Sprite | undefined {
    if (moving) return this.frame(id, 'walk', facing, walk * 1000);
    return this.frame(id, 'idle', 'down', calm ? 0 : t * 1000);
  }

  /**
   * A creature, pet or boss: one painted angle, mirrored by the view when it faces left. `attack` (view seconds) times its
   * blows to the game: `strikeAt` is when a blow landed (the strike clip, or `action`, is placed so its hit frame shows
   * then), and `tellFrom`..`tellUntil` is a warned attack gathering (the tell clip, its last frame held until it lands).
   */
  creature(id: string, moving: boolean, walk: number, t: number, calm: boolean, hurtAt?: number, attack?: CreatureAttack): Sprite | undefined {
    const strike = this.clip(id, 'strike') ? 'strike' : this.clip(id, 'action') ? 'action' : undefined;
    if (strike && attack?.strikeAt !== undefined) {
      const clip = this.clip(id, strike)!;
      const ms = (t - attack.strikeAt) * 1000 + eventMs(clip, 'hit', durations1(clip));
      if (ms >= 0 && ms < clipMs(clip)) return this.frame(id, strike, 'right', ms);
    }
    if (this.clip(id, 'tell') && attack?.tellFrom !== undefined && t >= attack.tellFrom && t < (attack.tellUntil ?? Infinity)) return this.frame(id, 'tell', 'right', (t - attack.tellFrom) * 1000);
    const hurt = this.clip(id, 'hurt');
    if (!calm && hurt && hurtAt !== undefined && (t - hurtAt) * 1000 < clipMs(hurt)) return this.frame(id, 'hurt', 'right', (t - hurtAt) * 1000);
    if (moving) return this.frame(id, 'move', 'right', walk * 1000);
    return this.frame(id, 'idle', 'right', calm ? 0 : t * 1000);
  }

  /** A creature's fall, `ms` after it died; undefined once the clip is over or when it has none. */
  fall(id: string, ms: number): Sprite | undefined {
    const clip = this.clip(id, 'fall');
    if (!clip || ms > clipMs(clip) + FALL_HOLD_MS) return;
    return this.frame(id, 'fall', 'right', ms);
  }

  /** The picture of an actor's clip frame (`clip` frame `step`) in a facing's view, pivot-centred, ground at the bottom. */
  pose(id: string, clip = 'idle', facing: Facing = 'down', step = 0): { pic: Picture; mirror: boolean } | undefined {
    const got = pick(index, id, clip, facing);
    if (!got) return;
    const dir = Object.entries(index.cast[id]!.views).find(([, v]) => v === got.view)?.[0] ?? 'down';
    const key = `${id}:${dir}:${got.clip.frames[Math.min(step, got.clip.frames.length - 1)]!}`;
    const pic = this.pictures.get(key) ?? this.stillPictures.get(key);
    return pic && { pic, mirror: got.mirror };
  }

  /** The front idle picture, for the character creator. */
  portrait(id: string): Picture | undefined {
    return this.pictures.get(`${id}:down:${index.clips[index.cast[id]?.kind ?? '']?.idle?.frames[0] ?? 0}`);
  }
}

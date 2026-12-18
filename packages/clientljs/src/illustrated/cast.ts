// The painted cast in the live game: Astra's sheets and index (illustrated/cast/sheets) turned into atlas sprites, and the
// game's clocks (walk, swing, hurt, fall) turned into the painting to show. Gameplay never reads this file; when an actor,
// view or clip is missing the caller falls back to the older art.
import type { Facing, PlayerState } from '@varldstradet/shared';
import { ANIMAL_SIZE } from '@art/animals.ts';
import castIndex from '../../../../illustrated/cast/sheets/index.json' with { type: 'json' };
import { clipMs, HERO_ACTION_S, heroRelease, pick, stepAt, type CastFrame, type CastIndex, type CastView } from '../../../art-illustrated/cast.ts';
import { animals } from '../../../art-illustrated/creatures.ts';
import type { Picture, Sprite } from '../atlas.ts';

const index = castIndex as unknown as CastIndex;
const sheetUrls = import.meta.glob('../../../../illustrated/cast/sheets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (sheet: string) => Object.entries(sheetUrls).find(([path]) => path.endsWith('/' + sheet))?.[1];

/** Atlas pixels per world unit: sharp at the usual zoom without keeping the full paintings in memory. */
const PX = 4;
/** Game height (world units) of a hero and a town person; creatures keep their sizes from the PoC or the pixel art. */
const HERO_H = 29;
const NPC_H = 28;
/** Game height of an equipped hat and of a weapon in the hand. */
const HAT_H = 11;
const WEAPON_H = 17;

/** Seconds from the start of a hero's action to the release, from the paintings' timing (Magiker: 0.11). */
export const release = heroRelease(index);

function standingHeight(id: string, kind: string): number {
  if (kind === 'hero') return HERO_H;
  if (kind === 'npc') return NPC_H;
  const known = animals[id]?.[1];
  if (known) return known;
  const size = ANIMAL_SIZE[id];
  return size ? Math.max(12, size.h * 1.25) : 18;
}

/** The motion clocks the view keeps per actor (view.ts Actor). */
export interface Motion {
  walk: number;
  running?: boolean;
  swing: number;
  hurtUntil?: number;
  fallAt?: number;
  riseAt?: number;
}

export class Cast {
  private sprites = new Map<string, Sprite>();
  private pictures = new Map<string, Picture>();
  /** The painting a hero showed last, so gear can follow its hand and head. */
  private poses = new WeakMap<Motion, { id: string; dir: string; index: number; scale: number }>();
  private last?: { id: string; dir: string; index: number; scale: number };
  /** Equipped weapons and hats: the sprite and where its grip sits from the sprite's centre (world units). */
  private gearArt = new Map<string, { s: Sprite; ax: number; ay: number }>();
  private gearPictures = new Map<string, { pic: Picture; ax: number; ay: number }>();

  has(id: string): boolean {
    return !!index.cast[id];
  }

  /** Decode each sheet once and cut it into pivot-centred frames: a frame's bottom centre is the ground contact. */
  async preload(): Promise<void> {
    const bySheet = new Map<string, { key: string; f: CastFrame; s: number }[]>();
    for (const [id, actor] of Object.entries(index.cast)) {
      for (const [dir, view] of Object.entries(actor.views)) {
        if (!view) continue;
        const h = standingHeight(id, actor.kind);
        view.frames.forEach((f, i) => {
          const sheet = f.sheet ?? view.sheet;
          const s = (PX * h * (f.scale ?? 1)) / view.height;
          let list = bySheet.get(sheet);
          if (!list) bySheet.set(sheet, (list = []));
          list.push({ key: `${id}:${dir}:${i}`, f, s });
        });
      }
    }
    // (one sheet decoded at a time: the full paintings never sit in memory together)
    for (const [sheet, list] of bySheet) {
      const url = urlOf(sheet);
      if (!url) continue;
      const img = new Image();
      img.src = url;
      await img.decode();
      for (const { key, f, s } of list) {
        const half = Math.max(f.px, f.w - f.px);
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(2 * half * s));
        c.height = Math.max(1, Math.ceil(f.py * s));
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, f.x, f.y, f.w, f.py, (half - f.px) * s, 0, f.w * s, f.py * s);
        this.pictures.set(key, { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height });
      }
    }
    // equipment layers: the whole painting, with its grip (px, py) remembered as an offset from the centre
    const equipment = (castIndex as { equipment?: Record<string, CastFrame & { sheet: string; socket: string }> }).equipment ?? {};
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
      const h = f.socket === 'head' ? HAT_H : WEAPON_H;
      const s = (PX * h) / f.h;
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(f.w * s));
      c.height = Math.max(1, Math.round(f.h * s));
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      this.gearPictures.set(id, { pic: { src: c, sx: 0, sy: 0, sw: c.width, sh: c.height }, ax: ((f.px - f.w / 2) * s) / PX, ay: ((f.py - f.h / 2) * s) / PX });
    }
  }

  /** HUD pictures (spells, potion, runes) from the index's `icons`, as small image URLs keyed by spell or `runa_<id>`. */
  async icons(size = 128): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    const icons = (castIndex as { icons?: Record<string, CastFrame & { sheet: string }> }).icons ?? {};
    const images = new Map<string, HTMLImageElement>();
    for (const [id, f] of Object.entries(icons)) {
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
    for (const [id, g] of this.gearPictures) this.pictures.set(`gear:${id}`, g.pic);
    return this.pictures;
  }
  adopt(key: string, s: Sprite): void {
    const sized = { ...s, w: s.w / PX, h: s.h / PX };
    if (key.startsWith('gear:')) {
      const id = key.slice(5);
      const g = this.gearPictures.get(id)!;
      this.gearArt.set(id, { s: sized, ax: g.ax, ay: g.ay });
    } else this.sprites.set(key, sized);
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
    const socket = (castIndex as { equipment?: Record<string, { socket: string }> }).equipment?.[item]?.socket;
    if (!pose || !art || !socket) return;
    const view = index.cast[pose.id]?.views[pose.dir as Facing] as (CastView & { sockets?: Record<string, [number, number][]> }) | undefined;
    const point = view?.sockets?.[socket]?.[pose.index];
    const f = view?.frames[pose.index];
    if (!point || !f) return;
    return { s: art.s, x: (((point[0] - f.px) * pose.scale) / PX) * flip, y: ((point[1] - f.py) * pose.scale) / PX, ax: art.ax * flip, ay: art.ay, socket };
  }

  /** The painting for a clip at `ms` into it, or undefined when the actor lacks it. */
  frame(id: string, clip: string, facing: Facing, ms: number): Sprite | undefined {
    const got = pick(index, id, clip, facing);
    if (!got) return;
    const dir = Object.entries(index.cast[id]!.views).find(([, v]) => v === got.view)?.[0] ?? 'down';
    const i = got.clip.frames[stepAt(got.clip, ms)]!;
    this.last = { id, dir, index: i, scale: (PX * standingHeight(id, index.cast[id]!.kind) * (got.view.frames[i]?.scale ?? 1)) / got.view.height };
    return this.sprites.get(`${id}:${dir}:${i}`);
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

  /** A creature, pet or boss: one painted angle, mirrored by the view when it faces left. */
  creature(id: string, moving: boolean, walk: number, t: number, calm: boolean): Sprite | undefined {
    if (moving) return this.frame(id, 'move', 'right', walk * 1000);
    return this.frame(id, 'idle', 'right', calm ? 0 : t * 1000);
  }

  /** The front idle picture, for the character creator. */
  portrait(id: string): Picture | undefined {
    return this.pictures.get(`${id}:down:${index.clips[index.cast[id]?.kind ?? '']?.idle?.frames[0] ?? 0}`);
  }
}

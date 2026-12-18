// The painted cast in the live game: Astra's sheets and index (illustrated/cast/sheets) turned into atlas sprites, and the
// game's clocks (walk, swing, hurt, fall) turned into the painting to show. Gameplay never reads this file; when an actor,
// view or clip is missing the caller falls back to the older art.
import type { Facing, PlayerState } from '@varldstradet/shared';
import { ANIMAL_SIZE } from '@art/animals.ts';
import castIndex from '../../../../illustrated/cast/sheets/index.json' with { type: 'json' };
import { clipMs, HERO_ACTION_S, heroRelease, pick, stepAt, type CastFrame, type CastIndex } from '../../../art-illustrated/cast.ts';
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
  }

  /** After the atlas packs `pictures()`: keep the sprites, sized in world units. */
  pictureList(): Map<string, Picture> {
    return this.pictures;
  }
  adopt(key: string, s: Sprite): void {
    this.sprites.set(key, { ...s, w: s.w / PX, h: s.h / PX });
  }

  /** The painting for a clip at `ms` into it, or undefined when the actor lacks it. */
  frame(id: string, clip: string, facing: Facing, ms: number): Sprite | undefined {
    const got = pick(index, id, clip, facing);
    if (!got) return;
    const dir = Object.entries(index.cast[id]!.views).find(([, v]) => v === got.view)?.[0];
    return this.sprites.get(`${id}:${dir}:${got.clip.frames[stepAt(got.clip, ms)]!}`);
  }

  private clip(id: string, name: string) {
    const kind = index.cast[id]?.kind;
    return kind ? index.clips[kind]?.[name] : undefined;
  }

  /** A hero (class id, or 'hird' for the classless starter) from the view's clocks. Calm: no flinch, no breath, no stumble. */
  hero(id: string, p: PlayerState, a: Motion, t: number, calm: boolean): Sprite | undefined {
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

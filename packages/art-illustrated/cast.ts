// The contract between the painted cast (illustrated/cast/sheets/index.json, owned by art) and the game.
// The game reads only this index: ids, clips, views, crops and pivots. Gameplay clocks choose WHEN; the index says WHAT is shown.
// Pure functions, no DOM: the client draws with them and the validator checks the same rules in CI.

export type Facing = 'down' | 'up' | 'left' | 'right';
export interface CastFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The ground contact inside the crop. */
  px: number;
  py: number;
  sheet?: string;
  scale?: number;
}
export interface CastView {
  sheet: string;
  /** Painted standing height in sheet pixels: a hero drawn this tall stands at its game height. */
  height: number;
  frames: CastFrame[];
}
export interface CastClip {
  /** Indices into the selected view's frames. */
  frames: number[];
  /** Per frame, or one duration for all. */
  ms: number | number[];
  loop: boolean;
  /** Named moments, as a position in `frames`: release (a hero's spell or blow leaves), hit (a creature's strike lands). */
  events?: Record<string, number>;
}
export interface CastActor {
  kind: string;
  views: Partial<Record<Facing, CastView>>;
}
export interface CastIndex {
  version: number;
  clips: Record<string, Record<string, CastClip>>;
  cast: Record<string, CastActor>;
}

/** The game's own action clock for a hero (view.ts swing): the painted action is fitted into it. */
export const HERO_ACTION_S = 0.26;
/** Where a hero's action releases when the index names no release: the third painting of the action. */
const DEFAULT_RELEASE = 2;

export const durations = (clip: CastClip): number[] =>
  clip.frames.map((_, i) => (Array.isArray(clip.ms) ? clip.ms[i] ?? clip.ms[clip.ms.length - 1] ?? 100 : clip.ms));
export const clipMs = (clip: CastClip): number => durations(clip).reduce((a, b) => a + b, 0);

/** The view to draw for a facing, and whether to mirror it. Left mirrors right unless a left view is painted; one-angle actors use whatever they have. */
export function viewFor(actor: CastActor, facing: Facing): { view: CastView; mirror: boolean } | undefined {
  const v = actor.views;
  if (facing === 'left') {
    if (v.left) return { view: v.left, mirror: false };
    if (v.right) return { view: v.right, mirror: true };
  }
  const own = v[facing];
  if (own) return { view: own, mirror: false };
  const any = v.right ?? v.down ?? v.up ?? v.left;
  return any ? { view: any, mirror: false } : undefined;
}

export const clipFor = (index: CastIndex, id: string, name: string): CastClip | undefined => {
  const actor = index.cast[id];
  return actor ? index.clips[actor.kind]?.[name] : undefined;
};

/**
 * The view and clip to draw: the facing's own view when it holds every painting the clip asks for, else the front view
 * (an NPC paints its sides and back as walks only, so it turns to the camera to talk). Undefined: no such actor or clip.
 */
export function pick(index: CastIndex, id: string, name: string, facing: Facing): { view: CastView; mirror: boolean; clip: CastClip } | undefined {
  const actor = index.cast[id];
  const clip = actor && index.clips[actor.kind]?.[name];
  if (!actor || !clip) return;
  const fits = (v?: CastView) => !!v && clip.frames.every((i) => i < v.frames.length);
  const own = viewFor(actor, facing);
  if (own && fits(own.view)) return { ...own, clip };
  const front = actor.views.down;
  if (fits(front)) return { view: front!, mirror: false, clip };
  return;
}

/** The position in the clip at `ms` after it started: looping clips wrap, the others hold their last painting. */
export function stepAt(clip: CastClip, ms: number): number {
  const d = durations(clip);
  const total = d.reduce((a, b) => a + b, 0);
  if (total <= 0 || d.length === 0) return 0;
  let t = clip.loop ? ((ms % total) + total) % total : Math.max(0, ms);
  for (let i = 0; i < d.length; i++) {
    if (t < d[i]!) return i;
    t -= d[i]!;
  }
  return d.length - 1;
}

/** When (ms into the clip) a named moment starts. */
export function eventMs(clip: CastClip, name: string, fallback: number): number {
  const at = clip.events?.[name] ?? fallback;
  return durations(clip).slice(0, at).reduce((a, b) => a + b, 0);
}

/** Seconds from the start of a hero's action to its release, read from the paintings (Magiker's is 0.11). */
export function heroRelease(index: CastIndex, id = 'magiker'): number {
  const clip = clipFor(index, id, 'action');
  return clip ? eventMs(clip, 'release', DEFAULT_RELEASE) / 1000 : 0.11;
}

/**
 * Everything the validator holds the art to. `ids` are the game's ids; `sheets` the size of each sheet file.
 * Returns readable problems, empty when the index is good.
 */
export function validateCast(index: CastIndex, ids: ReadonlySet<string>, sheets: Readonly<Record<string, [number, number]>>): string[] {
  const out: string[] = [];
  if (index.version !== 1) out.push(`index version ${index.version}: the game reads version 1`);
  for (const [kind, clips] of Object.entries(index.clips)) {
    for (const [name, clip] of Object.entries(clips)) {
      const at = `clips.${kind}.${name}`;
      if (!clip.frames.length) out.push(`${at}: no frames`);
      if (Array.isArray(clip.ms) && clip.ms.length !== clip.frames.length) out.push(`${at}: ${clip.ms.length} durations for ${clip.frames.length} frames`);
      if (durations(clip).some((d) => !(d > 0))) out.push(`${at}: every duration must be above 0 ms`);
      for (const [ev, i] of Object.entries(clip.events ?? {}))
        if (!Number.isInteger(i) || i < 0 || i >= clip.frames.length) out.push(`${at}: event ${ev} points at frame ${i}, the clip has ${clip.frames.length}`);
    }
  }
  for (const [id, actor] of Object.entries(index.cast)) {
    if (!ids.has(id)) out.push(`cast.${id}: not an id the game knows`);
    const clips = index.clips[actor.kind];
    if (!clips) {
      out.push(`cast.${id}: kind ${actor.kind} has no clips`);
      continue;
    }
    const views = Object.entries(actor.views);
    if (!views.length) out.push(`cast.${id}: no views`);
    for (const [dir, view] of views) {
      const at = `cast.${id}.${dir}`;
      if (!(view.height > 0)) out.push(`${at}: height must be above 0`);
      view.frames.forEach((f, i) => {
        const sheet = f.sheet ?? view.sheet;
        const size = sheets[sheet];
        if (!size) return out.push(`${at}[${i}]: sheet ${sheet} is missing`);
        if (f.w <= 0 || f.h <= 0 || f.x < 0 || f.y < 0 || f.x + f.w > size[0] || f.y + f.h > size[1])
          out.push(`${at}[${i}]: crop ${f.x},${f.y} ${f.w}×${f.h} is outside ${sheet} (${size[0]}×${size[1]})`);
        if (f.px < 0 || f.px > f.w || f.py < 0 || f.py > f.h) out.push(`${at}[${i}]: pivot ${f.px},${f.py} is outside its crop`);
      });
      for (const [name, clip] of Object.entries(clips)) {
        const bad = clip.frames.filter((i) => !Number.isInteger(i) || i < 0 || i >= view.frames.length);
        // (NPCs paint their side and back views as walks only: a clip they can't play falls back to the front view)
        if (bad.length && !(actor.kind === 'npc' && dir !== 'down')) out.push(`${at}: clip ${name} uses frame ${bad[0]}, the view has ${view.frames.length}`);
      }
    }
  }
  return out;
}

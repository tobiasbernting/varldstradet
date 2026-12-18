// Garderoben's looks on a painted hero: Astra's wardrobe paintings (index.json `looks`) layered at the hero painting's
// sockets. Shared by the game (cast.ts, atlas sprites) and the windows' live stage (uiart.ts, full-size canvases).
// Lookup per the art handoff: `looks[piece@class]` first, then `looks[piece]`; then the way's colours, then the facing's view.
import { decodeLook, LOOK_SLOTS, type ClassId, type Facing, type LookSlot, type PlayerState } from '@varldstradet/shared';
import type { CastFrame } from '../../../art-illustrated/cast.ts';
import castIndex from '../../../../illustrated/cast/sheets/index.json' with { type: 'json' };

export type LayerCrop = CastFrame & { sheet: string; grip?: [number, number]; scale?: number };
type LookEntry = LayerCrop & { socket: string; views?: Partial<Record<'down' | 'right' | 'up', LayerCrop>>; ways?: Record<string, LayerCrop & { views?: Partial<Record<'down' | 'right' | 'up', LayerCrop>> }> };
const looks = (castIndex as unknown as { looks?: Record<string, LookEntry> }).looks ?? {};

/** One worn look to draw: its entry key and colour way, the slot and the socket it hangs on. */
export interface Layer {
  key: string;
  piece: string;
  way: string;
  slot: LookSlot;
  socket: string;
}

/** A hero's game height in units (cast.ts HERO_H). */
export const HERO_UNITS = 29;
/** How big a non-cloth look is, in hero units: a weapon's length, a hat's and a shield's height, an amulet's. */
const SIZE: Partial<Record<LookSlot, number>> = { weapon: 13, hat: 11, offhand: 12, amulet: 5 };
const LEN: Record<string, number> = { sig_mjolner: 11, sig_gungner: 18, sig_frostbett: 13, sig_surtsvard: 14 };

/** The painted looks a hero wears (the outfit's look codes), in drawing order; pieces Astra has not painted are left out. */
export function layersOf(p: Pick<PlayerState, 'outfit'>, cls: ClassId | 'hird'): Layer[] {
  const out: Layer[] = [];
  for (const slot of LOOK_SLOTS) {
    const look = decodeLook(p.outfit.looks?.[slot]);
    if (!look) continue;
    const key = looks[`${look.piece.id}@${cls}`] ? `${look.piece.id}@${cls}` : look.piece.id;
    const e = looks[key];
    if (!e) continue;
    out.push({ key, piece: look.piece.id, way: look.way && e.ways?.[look.way] ? look.way : '', slot, socket: e.socket });
  }
  return out;
}
/** Whether a slot is worn as a painted look (then the equipped item's layer in that place is not drawn). */
export const wears = (layers: readonly Layer[], slot: LookSlot) => layers.some((l) => l.slot === slot);

/** The crop of a look for a facing (left uses right, mirrored by the caller). */
export function cropOf(l: Layer, facing: Facing): LayerCrop | undefined {
  const e = looks[l.key];
  if (!e) return;
  const way = l.way ? e.ways?.[l.way] : undefined;
  const base = way ?? e;
  const dir = facing === 'left' ? 'right' : facing;
  return base.views?.[dir] ?? base;
}

/**
 * Cut a look's crop at `unit` canvas pixels per hero unit; `heroH` is the height (sheet pixels) of the hero view it goes
 * on, for cloth, which the index sizes against the hero painting. The anchor is where it meets the socket, in canvas pixels.
 */
export function cutLayer(img: CanvasImageSource, l: Layer, f: LayerCrop, unit: number, heroH: number): { c: HTMLCanvasElement; ax: number; ay: number } {
  const cloth = f.scale !== undefined && !SIZE[l.slot];
  const k = cloth ? (f.scale! * unit * HERO_UNITS) / heroH : (unit * (l.slot === 'weapon' ? (LEN[l.piece] ?? SIZE.weapon!) : SIZE[l.slot] ?? 8)) / (l.slot === 'offhand' ? Math.max(f.w, f.h) : f.h);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(f.w * k));
  c.height = Math.max(1, Math.round(f.h * k));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
  const [gx, gy] = f.grip ?? [f.px, f.py];
  // (a hat sits a fifth of its height down over the head socket, the crown, as the equipped hats do in cast.ts)
  return { c, ax: gx * k, ay: gy * k + (l.slot === 'hat' ? 0.2 * c.height : 0) };
}

/** Draw order against the body: behind it (negative) or over it (positive, higher is nearer). */
export function layerDepth(l: Layer, facing: Facing, long: boolean): number {
  switch (l.slot) {
    case 'cloak':
      return facing === 'up' ? 0.35 : -0.55;
    case 'offhand':
      // a shield is in front when facing the viewer, on the far arm from the side
      return facing === 'down' ? 0.45 : -0.5;
    case 'weapon':
      return long || facing === 'up' ? -0.5 : 0.4;
    case 'shirt':
      return 0.2;
    case 'amulet':
      return 0.3;
    case 'shoulders':
      return 0.32;
    case 'hat':
      return 0.6;
  }
  return 0.3;
}

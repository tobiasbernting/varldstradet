// The outlines a room can have inside its rectangle (plans/06-dungeon-layouts.md 6.2): rect, oval, octagon, cross, cave and gallery.
// `inRoom` is the one definition of which tiles of a room are floor; the dungeon builder, the layout generator and the validator
// all read it. The middle tile and the middle row and column of every shape are floor, so a corridor from the middle of a room
// to the middle of another always starts on floor.
import { hashInts } from './rng.ts';

export type RoomShape = 'rect' | 'oval' | 'octagon' | 'cross' | 'cave' | 'gallery';
export const ROOM_SHAPES: readonly RoomShape[] = ['rect', 'oval', 'octagon', 'cross', 'cave', 'gallery'];

export interface ShapedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  shape?: RoomShape;
  shapeSeed?: number;
}

/** The width of the arms of a cross. */
export const crossArm = (w: number, h: number): number => Math.max(5, Math.round(Math.min(w, h) * 0.5));

/** Is tile (x, y) floor of room `r`? Tiles outside the rectangle never are. */
export function inRoom(r: ShapedRect, x: number, y: number): boolean {
  const u = x - r.x;
  const v = y - r.y;
  const { w, h } = r;
  if (u < 0 || v < 0 || u >= w || v >= h) return false;
  switch (r.shape ?? 'rect') {
    case 'rect':
      return true;
    case 'oval': {
      const a = (u + 0.5 - w / 2) / (w / 2);
      const b = (v + 0.5 - h / 2) / (h / 2);
      return a * a + b * b <= 1;
    }
    case 'octagon': {
      const cut = Math.max(2, Math.round(Math.min(w, h) * 0.28));
      return Math.min(u, w - 1 - u) + Math.min(v, h - 1 - v) >= cut;
    }
    case 'cross': {
      const arm = crossArm(w, h);
      const u0 = Math.floor((w - arm) / 2);
      const v0 = Math.floor((h - arm) / 2);
      return (u >= u0 && u < u0 + arm) || (v >= v0 && v < v0 + arm);
    }
    case 'cave': {
      const a = (u + 0.5 - w / 2) / (w / 2);
      const b = (v + 0.5 - h / 2) / (h / 2);
      const d = Math.sqrt(a * a + b * b);
      const th = Math.atan2(b, a);
      const s = r.shapeSeed ?? 0;
      const ph1 = ((hashInts(s, 1) >>> 0) % 628) / 100;
      const ph2 = ((hashInts(s, 2) >>> 0) % 628) / 100;
      const ragged = (((hashInts(s, x, y) >>> 0) % 1000) / 1000 - 0.5) * 0.07;
      return d <= 0.9 - 0.12 * (0.5 + 0.5 * Math.sin(3 * th + ph1)) - 0.07 * (0.5 + 0.5 * Math.sin(5 * th + ph2)) + ragged + 0.1;
    }
    case 'gallery': {
      // a long hall with a bay in each long wall every six tiles
      const along = w >= h ? u : v;
      const across = w >= h ? v : u;
      const depth = w >= h ? h : w;
      if (across >= 2 && across < depth - 2) return true;
      return along % 6 < 3;
    }
  }
}

/** Every floor tile of the room. */
export function roomTiles(r: ShapedRect): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inRoom(r, x, y)) out.push({ x, y });
  return out;
}

/** The number of floor tiles of the room. */
export function roomFloor(r: ShapedRect): number {
  let n = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inRoom(r, x, y)) n++;
  return n;
}

/** Floor tiles of the room with a neighbour (up, down, left or right) outside the outline: where walls, torches and decor stand. */
export function edgeTiles(r: ShapedRect): { x: number; y: number }[] {
  return roomTiles(r).filter(({ x, y }) => !inRoom(r, x + 1, y) || !inRoom(r, x - 1, y) || !inRoom(r, x, y + 1) || !inRoom(r, x, y - 1));
}

/** The middle tile of a room's rectangle (always floor). */
export const roomCentre = (r: ShapedRect): { x: number; y: number } => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });

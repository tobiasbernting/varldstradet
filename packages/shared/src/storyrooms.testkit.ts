// Synthetic rooms for the story engine's tests and the debug render: the six shapes of plan 06 (6.2) with one to four doorways.
import type { StoryPt, StoryRoom } from './storyengine.ts';

export type Shape = 'rect' | 'oval' | 'octagon' | 'cross' | 'cave';
export const SHAPES: readonly Shape[] = ['rect', 'oval', 'octagon', 'cross', 'cave'];

export function shapeMask(shape: Shape, w: number, h: number, salt = 0): (x: number, y: number) => boolean {
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  switch (shape) {
    case 'rect':
      return () => true;
    case 'oval':
      return (x, y) => ((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2 <= 1;
    case 'octagon': {
      const c = Math.min(w, h) / 3;
      return (x, y) => Math.abs(x - cx) + Math.abs(y - cy) <= (w + h) / 2 - c * 0.8 && true;
    }
    case 'cross': {
      const aw = Math.max(5, Math.floor(w / 3));
      const ah = Math.max(5, Math.floor(h / 3));
      return (x, y) => Math.abs(x - cx) <= aw / 2 || Math.abs(y - cy) <= ah / 2;
    }
    case 'cave':
      return (x, y) => {
        const a = Math.atan2(y - cy, x - cx);
        const wob = 0.82 + 0.14 * Math.sin(a * 3 + salt) + 0.08 * Math.sin(a * 5 + salt * 2.3);
        return ((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2 <= wob * wob;
      };
  }
}

/** A room at (x, y) of w × h with `mouths` doorways on its sides (north, south, west, east in turn), each on the first floor tile in. */
export function makeRoom(shape: Shape, w: number, h: number, mouths: number, salt = 0, x = 10, y = 10, spawn = false): StoryRoom {
  const mask = shapeMask(shape, w, h, salt);
  const walk = (tx: number, ty: number): boolean => mask(tx - x, ty - y);
  const sides: StoryPt[] = [];
  const find = (dx: number, dy: number): StoryPt => {
    // from the middle of a side walk inwards to the first floor tile
    let px = dx === 0 ? Math.floor(w / 2) : dx < 0 ? 0 : w - 1;
    let py = dy === 0 ? Math.floor(h / 2) : dy < 0 ? 0 : h - 1;
    for (let i = 0; i < 40 && !mask(px, py); i++) { px -= dx; py -= dy; }
    return { x: x + px, y: y + py };
  };
  const order: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (let i = 0; i < mouths; i++) sides.push(find(order[i]![0], order[i]![1]));
  const room: StoryRoom = { x, y, w, h, walk, mouths: sides };
  if (spawn) room.keepClear = [{ x: x + Math.floor(w / 2), y: y + Math.floor(h / 2) }];
  return room;
}

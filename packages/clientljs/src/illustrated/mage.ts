import type { Facing } from '@varldstradet/shared';

// The shared action clock counts down from 260ms. Frame 10 is the hand thrust.
export const release = 0.11;
export interface MageMotion {
  walk: number;
  running?: boolean;
  swing: number;
  hurtUntil?: number;
  fallAt?: number;
  riseAt?: number;
}

export function mageFrame(facing: Facing, moving: boolean, a: MageMotion, t: number, calm: boolean) {
  const row = facing === 'down' ? 'mageFront' : facing === 'up' ? 'mageBack' : 'mageSide';
  let i: number;
  if (a.fallAt !== undefined) i = calm || t - a.fallAt >= 0.12 ? 15 : 14;
  else if (!calm && a.riseAt !== undefined && t - a.riseAt < 0.24) i = t - a.riseAt < 0.09 ? 15 : 8;
  else if (a.swing > 0) {
    i = a.swing > 0.21 ? 8 : a.swing > 0.26 - release ? 9 : a.swing > 0.06 ? 10 : 11;
  } else if (!calm && (a.hurtUntil ?? 0) > t) i = 14;
  else if (moving) i = (a.running ? 4 : 0) + Math.floor(a.walk * 7) % 4;
  else i = !calm && t % 3.2 > 2.85 ? 13 : 12;
  return { key: row + i, height: i === 15 ? 21 : i === 13 ? 29.5 : i >= 4 && i <= 7 ? 27 : 29 };
}

export function castFacing(dx: number, dy: number): Facing | undefined {
  if (!dx && !dy) return;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

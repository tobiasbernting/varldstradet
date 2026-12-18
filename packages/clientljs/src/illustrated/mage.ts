import type { Facing } from '@varldstradet/shared';

/** A painted hero turns to face what they cast at, without changing where they walk. */
export function castFacing(dx: number, dy: number): Facing | undefined {
  if (!dx && !dy) return;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

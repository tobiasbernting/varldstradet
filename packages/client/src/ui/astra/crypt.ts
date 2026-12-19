import { REACH, tileOf, mapH, mapW, sagaKey, type PlayerState, type WorldState } from '@varldstradet/shared';

/** Only the fixed 64 × 64 crypt matches the painted map. */
export function fixedCrypt(me?: PlayerState, world?: WorldState | null) {
  const inst = world?.saga;
  if (me?.area !== sagaKey('draug') || !world || !inst || inst.id !== 'draug' || inst.run || mapW(world) !== 64 || mapH(world) !== 64) return;
  return inst;
}

export function nearbyExit(me: PlayerState, world?: WorldState | null) {
  const exit = fixedCrypt(me, world)?.exit;
  if (!exit || Math.max(Math.abs(tileOf(me.x) - exit.x), Math.abs(tileOf(me.y) - exit.y)) > REACH) return;
  return exit;
}

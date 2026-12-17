import { dungeonOfPiece, lookPiece, tierOf, type PlayerState } from '@varldstradet/shared';

export function treasureGoal(p: PlayerState | undefined): string | null {
  const id = p?.saga?.treasureGoal;
  return id && lookPiece(id) && dungeonOfPiece(id) && tierOf(p?.saga, id) === 0 ? id : null;
}

// A device-local goal, scoped to the current hero. Storage can be unavailable in private browsing.
import { dungeonOfPiece, lookPiece, readProgress, tierOf, type PlayerState } from '@varldstradet/shared';

const key = (p: PlayerState): string => `vt:treasure:${p.id}`;
export function treasureGoal(p: PlayerState | undefined): string | null {
  if (!p) return null;
  try {
    const id = localStorage.getItem(key(p));
    if (!id) return null;
    if (!lookPiece(id) || !dungeonOfPiece(id) || tierOf(readProgress(p), id) > 0) {
      localStorage.removeItem(key(p));
      return null;
    }
    return id;
  } catch { return null; }
}
export function setTreasureGoal(p: PlayerState | undefined, id: string | null): void {
  if (!p) return;
  try {
    if (id && lookPiece(id) && dungeonOfPiece(id) && tierOf(readProgress(p), id) === 0) localStorage.setItem(key(p), id);
    else localStorage.removeItem(key(p));
  } catch { /* Storage is optional. */ }
}

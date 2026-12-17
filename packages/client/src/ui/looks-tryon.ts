// The wardrobe's try-on (plan 5.5): what the hero looks like with ONE piece tried on (or taken off) before it is saved.
// Pure on purpose, so "Avbryt" reverting is testable: nothing here sends anything; the saved wear (server) is never touched.
import { encodeLook, hasWay, dungeonOfPiece, looksOutfit, lookPiece, ownsLook, tierOf, wearOf, wearableBy, type ClassId, type LookSlot, type SagaProgress, type WayId } from '@varldstradet/shared';

/** One pending try-on: a piece for a slot (null = bare), maybe in a colourway. */
export interface Trial {
  slot: LookSlot;
  piece: string | null;
  way?: WayId;
}

/** The look codes to draw: what is worn, with the trial laid over it. A piece that is not owned or not wearable is ignored. */
export function tryLooks(prog: SagaProgress | undefined, cls: ClassId | undefined, trial: Trial | null): Partial<Record<LookSlot, string>> | undefined {
  const out: Partial<Record<LookSlot, string>> = { ...(looksOutfit(prog, cls) ?? {}) };
  if (trial) {
    if (trial.piece === null) delete out[trial.slot];
    else if (lookPiece(trial.piece)?.slot === trial.slot && ownsLook(prog, trial.piece) && wearableBy(trial.piece, cls)) {
      const d = dungeonOfPiece(trial.piece);
      out[trial.slot] = encodeLook(trial.piece, tierOf(prog, trial.piece), trial.way && d && hasWay(prog, d, trial.way) ? trial.way : undefined);
    }
  }
  return Object.keys(out).length ? out : undefined;
}

/** Does the trial differ from what is worn now? (Then "Ta på" has something to save.) */
export function trialChanges(prog: SagaProgress | undefined, cls: ClassId | undefined, trial: Trial | null): boolean {
  if (!trial) return false;
  const w = wearOf(prog, cls)[trial.slot];
  if (trial.piece === null) return !!w;
  return w?.piece !== trial.piece || (w?.way ?? undefined) !== (trial.way ?? undefined);
}

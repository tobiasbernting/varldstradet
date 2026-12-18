// The character picker's choices that need no drawing: which layout a window gets, and what a hero is shown wearing.
import type { Appearance, LastRunLook, Outfit } from '@varldstradet/shared';

/** The roster needs this much width (CSS px at normal text size) beside the scenery; less, and the scenery goes on top. */
export const SPLIT_MIN_PANEL = 440;
/** The share of the width the roster gets in the split. */
export const SPLIT_PANEL = 0.55;

/** Whether the picker stacks the scenery over the roster in a window this size (taller than wide, or too narrow a panel). */
export function stackedFor(w: number, h: number, textScale = 1): boolean {
  return h > w || w * SPLIT_PANEL < SPLIT_MIN_PANEL * Math.max(1, textScale);
}

/** What the picker shows for a hero: how they last went into a run, else how they look now (no weapon then). */
export function pickerLook(s: { appearance: Appearance; outfit: Outfit; preview?: LastRunLook }): { outfit: Outfit; gear: LastRunLook['gear'] } {
  return s.preview ? { outfit: s.preview.outfit, gear: s.preview.gear } : { outfit: s.outfit, gear: undefined };
}

// Painted pictures for the windows, when the game runs with the illustrated art (?art=illustrated). The illustrated skin
// registers itself here (clientljs main.ts); without it every helper falls back to the pixel art, so the windows work
// the same in both looks. Only pictures change here: what a window shows and does stays in its own file.
import { CLASSES, STARTER_WEAPON, type Appearance, type ClassId, type Outfit } from '@varldstradet/shared';
import { CHAR_H, CHAR_W } from '@art/characters.ts';
import { portraitUrl } from '@art/textures.ts';

export type PaintedFacing = 'down' | 'right' | 'up' | 'left';
export interface PaintedArt {
  /** A still painting of a cast id (hero class, 'hird', npc, creature) fitted into a w×h box, ground at the bottom. */
  still(id: string, w: number, h: number, facing?: PaintedFacing): string | undefined;
  /** A live hero on a stage: breathes, turns when tapped, wears the given gear (item ids). Height in CSS pixels. */
  stage(id: string, h: number, gear?: readonly string[], label?: string): HTMLElement | undefined;
  /** An item's painting (weapons and hats), as a picture URL. */
  item(id: string): string | undefined;
}

let art: PaintedArt | undefined;
export const setPaintedArt = (a: PaintedArt): void => {
  art = a;
};
export const paintedArt = (): PaintedArt | undefined => art;

interface Figure {
  appearance: Appearance;
  outfit: Outfit;
  saga?: { cls?: ClassId; gear?: { weapon?: string } };
}
/** The cast id a player is painted as: their class, or the classless starter. */
export const castIdOf = (p: Figure): string => p.saga?.cls ?? 'hird';

/** A player's portrait: their painted class when there is one, else the pixel figure, in the same box (16×32 × scale). */
export function heroPortraitUrl(p: Figure, scale = 4): string {
  return art?.still(castIdOf(p), CHAR_W * scale, CHAR_H * scale) ?? portraitUrl(p.appearance, p.outfit, scale);
}

/** A town person's portrait: their painting when they have one (Sigrun, Stina, Heimdall), else the pixel figure. */
export function npcPortraitUrl(npc: { id: string; appearance: Appearance; outfit: Outfit }, scale = 4): string {
  return art?.still(npc.id, CHAR_W * scale, CHAR_H * scale) ?? portraitUrl(npc.appearance, npc.outfit, scale);
}

/** What is layered on a painted hero of class `cls`: the weapon (not the class's starter, already painted in) when the
 * player has that class, and the hat (not the class's own). As the game draws it (clientljs illustrated/skin.ts gear). */
export function paintedGear(p: Figure, cls: ClassId | undefined): string[] {
  const out: string[] = [];
  const weapon = p.saga?.cls === cls ? p.saga?.gear?.weapon : undefined;
  if (weapon && (!cls || weapon !== STARTER_WEAPON[cls])) out.push(weapon);
  const hat = p.outfit.hat;
  if (hat && (!cls || hat !== CLASSES[cls].outfit.hat)) out.push(hat);
  return out;
}

// The arch window's pictures (plan 5.4): the portal itself, drawn once in code like the rest of the art.
import { getArt } from '@art/textures.ts';
import { drawAnimal } from '@art/animals.ts';
import { CHAR_H, CHAR_W } from '@art/characters.ts';
import { PETS, PET_ANCHORS, dungeonOfPiece, encodeLook, hasWay, readProgress, type PetAnchor, type PlayerState } from '@varldstradet/shared';

let portal = '';
/** The Färdporten arch as a picture for the middle of the window. */
export function portalUrl(): string {
  if (!portal) portal = getArt().objects.fardport?.frames[0]?.dataUrl() ?? '';
  return portal;
}

/** Arrow keys move the focus along the row of picks or the cards of a picker (Tab does too). */
export function arrowFocus(e: KeyboardEvent, list: HTMLElement[]): boolean {
  const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
  if (!back && e.key !== 'ArrowRight' && e.key !== 'ArrowDown') return false;
  if (!list.length) return false;
  const at = list.indexOf(document.activeElement as HTMLElement);
  e.preventDefault();
  list[(at + (back ? -1 : 1) + list.length) % list.length]!.focus();
  return true;
}

/** Whole-pixel scale of the stage by window height: 4x where there is room (portal 224 px, hero 96+ px), 2x on small screens. */
export const stageScale = (): number => (window.innerHeight >= 700 ? 4 : 2);

/** The portal's size at that scale. */
export function portalSize(k: number): { w: number; h: number } {
  const f = getArt().objects.fardport?.frames[0];
  return { w: (f?.w ?? 48) * k, h: (f?.h ?? 56) * k };
}

/** The hero's size at that scale (the character frame is CHAR_W x CHAR_H). */
export const heroSize = (k: number): { w: number; h: number } => ({ w: CHAR_W * k, h: CHAR_H * k });

/** The pet as the wardrobe's Djur tab draws it (same sprite, same worn pet looks), at a whole-pixel scale that makes it about `target` px tall.
 *  Null when the pet has no sprite: the caller falls back to the emoji. (Same recipe as looks.ts petPicture, which is not exported.) */
export function petSprite(me: PlayerState, kind: string, target: number): { url: string; w: number; h: number } | null {
  const def = PETS[kind];
  if (!def) return null;
  const wear: Partial<Record<PetAnchor, string>> = {};
  for (const a of PET_ANCHORS) {
    const w = me.pets?.dress?.[kind]?.[a];
    const tier = w ? (me.pets?.gear?.[w.piece]?.tier ?? 0) : 0;
    const dungeon = w ? dungeonOfPiece(w.piece) : undefined;
    if (w && tier > 0) wear[a] = encodeLook(w.piece, tier, w.way && dungeon && hasWay(readProgress(me), dungeon, w.way) ? w.way : undefined);
  }
  const px = drawAnimal(def.species, 0, false, false, 0, wear);
  if (!px.w || !px.h) return null;
  const k = Math.max(1, Math.round(target / px.h));
  return { url: px.dataUrl(), w: px.w * k, h: px.h * k };
}

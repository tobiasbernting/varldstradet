// The arch window's pictures (plan 5.4): the portal itself, drawn once in code like the rest of the art.
import { getArt } from '@art/textures.ts';
import { CHAR_H, CHAR_W } from '@art/characters.ts';
import { PETS, type PlayerState } from '@varldstradet/shared';
import { petPicture } from './looks.ts';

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

/** The pet as the wardrobe's Djur tab draws it (looks.ts petPicture, worn pet looks included), at the whole-pixel scale that makes it
 *  about `target` px tall. Null when the pet has no sprite: the caller falls back to the emoji. */
export function petFigure(me: PlayerState, kind: string, target: number): HTMLElement | null {
  if (!PETS[kind]) return null;
  const native = parseFloat(petPicture(me, kind, 1).style.height);
  if (!native) return null;
  const img = petPicture(me, kind, Math.max(1, Math.round(target / native)));
  img.classList.add('fp-petpic');
  return img;
}

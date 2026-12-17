// The arch window's pictures (plan 5.4): the portal itself, drawn once in code like the rest of the art.
import { getArt } from '@art/textures.ts';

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

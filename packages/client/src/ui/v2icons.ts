// Astra's painted icons (index.json `icons`: a crop of a sheet each), drawn at any size in the HTML windows: the crop is
// shown through a box scaled down to the size wanted, so no canvas and no knowledge of the sheet's size is needed.
import castIndex from '../../../../illustrated/cast/sheets/index.json' with { type: 'json' };

const sheetUrls = import.meta.glob('../../../../illustrated/cast/sheets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const icons = (castIndex as unknown as { icons?: Record<string, { sheet: string; x: number; y: number; w: number; h: number }> }).icons ?? {};

/** Whether Astra has painted this icon. */
export const hasIcon = (id: string): boolean => !!icons[id] && !!sheetUrls[`../../../../illustrated/cast/sheets/${icons[id]!.sheet}`];

/** An icon `size` CSS pixels tall (its width follows), as HTML; '' when it is not painted. `cls` goes on the outer box. */
export function iconHtml(id: string, size: number, cls = 'v2i'): string {
  const f = icons[id];
  const url = f && sheetUrls[`../../../../illustrated/cast/sheets/${f.sheet}`];
  if (!f || !url) return '';
  const k = size / f.h;
  return `<span class="${cls}" aria-hidden="true" style="display:inline-block;flex:none;width:${Math.round(f.w * k)}px;height:${size}px;overflow:hidden;position:relative;vertical-align:middle"><span style="position:absolute;left:0;top:0;width:${f.w}px;height:${f.h}px;overflow:hidden;transform:scale(${k});transform-origin:0 0"><img alt="" draggable="false" src="${url}" style="position:absolute;left:${-f.x}px;top:${-f.y}px;max-width:none;width:auto;height:auto"></span></span>`;
}

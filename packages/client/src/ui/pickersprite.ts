// A hero on the character picker: the full front-facing 16×32 figure as they last went into a run (class clothes, looks),
// with the weapon in the hand and an equipped shield, on a small canvas that CSS scales with nearest-neighbour.
// The figure's own drawing (lookOf) leaves weapons out; like the game view (clientljs view.ts queueHeld), a weapon look wins over
// the equipped weapon, and an offhand look is already in the figure, so the equipped shield is drawn only without one.
import { decodeLook, type Appearance, type LastRunLook, type Outfit } from '@varldstradet/shared';
import { CHAR_H, CHAR_W, drawCharacter, lookIcon, lookOf } from '@art/characters.ts';
import { sagaIcons } from '@art/saga.ts';
import type { Px } from '@art/px.ts';

/** The canvas: room on the left for a weapon held up and out, and on the right for a shield. */
export const SPRITE_W = 34;
export const SPRITE_H = CHAR_H;
/** Where the figure stands on it. */
const BODY_X = 12;
/** The figure's right hand (the viewer's left) seen from the front, in figure pixels. */
const HAND = { x: 1, y: 22 };

let icons: Record<string, Px> | null = null;
const solid = new Map<string, HTMLCanvasElement>();
/**
 * An equipped item's icon without its soft glow: the inventory icons have a see-through halo that reads as a square haze
 * at the picker's size, so only the (nearly) solid pixels are kept.
 */
function gearIcon(id: string | undefined): HTMLCanvasElement | undefined {
  if (!id) return undefined;
  let c = solid.get(id);
  if (c) return c;
  const icon = (icons ??= sagaIcons())[id];
  if (!icon) return undefined;
  c = document.createElement('canvas');
  c.width = icon.w;
  c.height = icon.h;
  const g = c.getContext('2d')!;
  g.drawImage(icon.canvas, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < img.data.length; i += 4) if (img.data[i]! < 200) img.data[i] = 0;
  g.putImageData(img, 0, 0);
  solid.set(id, c);
  return c;
}

/** Draws the hero on a fresh canvas SPRITE_W × SPRITE_H. */
export function drawPickerSprite(appearance: Appearance, outfit: Outfit, gear?: LastRunLook['gear']): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  // the weapon: a look's own drawing, else the equipped one; held in the right hand, mirrored so the tip points up and out
  const lookCode = outfit.looks?.weapon;
  const look = decodeLook(lookCode);
  const weapon = look ? lookIcon(look).canvas : lookCode ? undefined : gearIcon(gear?.weapon);
  const shield = outfit.looks?.offhand ? undefined : gearIcon(gear?.offhand);
  const body = drawCharacter(lookOf(appearance, outfit), 'down', 0);
  if (weapon) {
    // the handle (the icon's lower right once mirrored) in the fist, the blade or head away from the face
    const hx = BODY_X + HAND.x;
    const hy = HAND.y;
    g.save();
    g.translate(hx + 3, hy - 13);
    g.scale(-1, 1);
    g.drawImage(weapon, 0, 0);
    g.restore();
  }
  g.drawImage(body.canvas, BODY_X, 0, CHAR_W, CHAR_H);
  // the fist over the handle
  if (weapon) g.drawImage(body.canvas, HAND.x - 1, HAND.y - 1, 3, 3, BODY_X + HAND.x - 1, HAND.y - 1, 3, 3);
  if (shield) g.drawImage(shield, 0, 0, shield.width, shield.height, BODY_X + 9, 15, 11, 11);
  return c;
}

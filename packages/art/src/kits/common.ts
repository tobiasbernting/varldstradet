// Shared drawing conventions for the chapter kits. All positions are in native pixels.
import { OUTLINE, Px } from '../px.ts';
import { BONE, GOLD, flame, glowOn, halo, lump, twinkle, type GLOW, type Pal } from '../saga.ts';
import { block, type SetArt } from '../dungeonkit.ts';

type Light = (typeof GLOW)[number];
type Sprite = (frame: number) => Px;

export function shine(p: Px, x: number, y: number, g: Light, f: number, radius = 14): void {
  glowOn(p, x, y, radius, g.light, f ? 0.32 : 0.17);
  halo(p, x, y, radius, g.outer, f ? 0.3 : 0.19);
  twinkle(p, x, y, f ? g.core : g.mid);
}

export function brazier(f: number, g: Light, stand: (p: Px) => void): Px {
  const p = new Px(16, 24);
  stand(p);
  flame(p, 8, 15, 10, f ? 13 : 11, f ? -2 : 2, g.outer, g.mid, g.core);
  p.outline(OUTLINE);
  shine(p, 8, 12, g, f, 9);
  return p;
}

// A kneeling figure in the chapter's colours, looking up and raising one hand.
export function kneeling(f: number, coat: Pal, hood: (p: Px) => void): Px {
  const p = new Px(16, 20);
  lump(p, 1, 12, 12, 7, coat);
  block(p, 4, 9, 7, 7, coat);
  p.line(4, 10, 9, 15, BONE.b).rect(8, 13, 3, 2, BONE.l);
  p.line(10, 12, 13, 8 - f, coat.l).rect(12, 6 - f, 3, 3, '#ecb68c');
  p.rect(3, 4, 8, 6, '#ecb68c').px(5, 7, OUTLINE).px(9, 7, OUTLINE).px(7, 9, '#974432');
  p.rect(6, 10, 2, 2, GOLD.b);
  hood(p);
  return p.outline(OUTLINE);
}

export function storyProps(set: SetArt, id: string, fire: Sprite, barricade: Px, wrecks: [Px, Px, Px], survivor: Sprite): void {
  set(`prop_fire_${id}`, [fire(0), fire(1)], 0, -8, true);
  set(`prop_barricade_${id}`, [barricade.outline(OUTLINE)], 0, -4);
  set(`prop_wreck_${id}`, wrecks.map((p) => p.outline(OUTLINE)));
  set(`prop_survivor_${id}`, [survivor(0), survivor(1)], 0, -4, true);
}

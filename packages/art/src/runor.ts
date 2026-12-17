// Sprites of the runor (shared/src/runor.ts): 24x24, each a motif that shows what the runa does (an axe, a flame, a heart ...)
// on a small carved rune-stone with a faint Norse glyph. About forty motifs are drawn once each, in a tint; RUNA_SPRITES maps every
// runa id to its motif and tint. The rarity is not baked in (the card's frame shows it). The UI looks the picture up as
// iconUrl['runa_<id>'] and falls back to the runa's emoji.
import { Px, shade } from './px.js';

const OUT = '#1b1a17';
const STEEL = '#c9ced8';
const STEEL_D = '#8b92a3';
const WOOD = '#9a6a3a';
const WOOD_D = '#6f4a26';
const GOLD = '#f2d35a';
const GOLD_D = '#b8902a';
const WHITE = '#fff8e6';

/** A colour in three steps (main, dark, light). */
export interface Tint {
  m: string;
  d: string;
  l: string;
}
const tint = (m: string): Tint => ({ m, d: shade(m, 0.62), l: shade(m, 1.35) });

export const TINTS = {
  fire: tint('#ee6a24'),
  ice: tint('#5aaee8'),
  nature: tint('#4fa83a'),
  life: tint('#e0486a'),
  gold: tint('#e8c040'),
  storm: tint('#9a74e0'),
  steel: tint('#aab2c4'),
  earth: tint('#a8793f'),
  water: tint('#3f86d6'),
  dusk: tint('#6b5aa8'),
  sky: tint('#8ccbe8'),
} as const;
export type TintName = keyof typeof TINTS;

type Shape = (x: number, y: number) => boolean;
/** Paints every pixel of a 16x16 canvas where the shape says so (pixel centres). */
const fill = (p: Px, c: string, f: Shape): void => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (f(x + 0.5, y + 0.5)) p.px(x, y, c);
};
/** Filled polygon (even-odd). */
const poly =
  (pts: [number, number][]): Shape =>
  (x, y) => {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]!;
      const [xj, yj] = pts[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
const disc =
  (cx: number, cy: number, r: number): Shape =>
  (x, y) =>
    (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const starPoly = (cx: number, cy: number, R: number, r: number, n: number, rot = -Math.PI / 2): [number, number][] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as [number, number];
  });

type Motif = (p: Px, t: Tint) => void;

const heart: Motif = (p, t) => {
  const s: Shape = (x, y) => disc(5, 5.5, 3.6)(x, y) || disc(11, 5.5, 3.6)(x, y) || poly([[1.6, 6.5], [14.4, 6.5], [8, 14.5]])(x, y);
  fill(p, t.m, s);
  fill(p, t.d, (x, y) => s(x, y) && x + y > 17.5);
  p.rect(3, 3, 2, 2, t.l).px(3, 5, t.l);
};
const star: Motif = (p, t) => {
  fill(p, t.d, poly(starPoly(8, 8.6, 7.4, 3.2, 5)));
  fill(p, t.m, poly(starPoly(8, 8.4, 6.2, 2.7, 5)));
  p.px(7, 6, t.l).px(8, 5, t.l).px(8, 7, WHITE);
};
const sparkle: Motif = (p, t) => {
  fill(p, t.m, poly(starPoly(8, 8, 7, 1.6, 4)));
  fill(p, t.l, poly(starPoly(8, 8, 4, 1, 4)));
  fill(p, t.m, poly(starPoly(3, 3, 2.5, 0.6, 4)));
  fill(p, t.m, poly(starPoly(13, 12.5, 2.5, 0.6, 4)));
};
const burst: Motif = (p, t) => {
  fill(p, t.d, poly(starPoly(8, 8, 7.5, 3.6, 8, -Math.PI / 8)));
  fill(p, t.m, poly(starPoly(8, 8, 6, 2.8, 8, -Math.PI / 8)));
  fill(p, WHITE, disc(8, 8, 2));
};
const flame: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(8, 10, 5.4)(x, y) || poly([[3.2, 9], [8.8, 0.8], [11.5, 6], [13, 9]])(x, y));
  fill(p, t.m, (x, y) => disc(8, 10.6, 4.2)(x, y) || poly([[4.6, 9.5], [8, 2.8], [10.6, 7], [11.4, 10]])(x, y));
  fill(p, t.l, disc(8, 11.6, 2.6));
  fill(p, WHITE, disc(8, 12.4, 1.2));
};
const snow: Motif = (p, t) => {
  // six-armed flake drawn as four crossing lines, with a tick on each arm
  for (const [dx, dy] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) for (let k = -6; k <= 6; k++) p.px(8 + dx * k, 8 + dy * k, k % 2 ? t.m : t.l);
  for (const [dx, dy] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const)
    for (const s of [-1, 1]) {
      const bx = 8 + dx * s * 4;
      const by = 8 + dy * s * 4;
      p.px(bx - dy, by + dx, t.m).px(bx + dy, by - dx, t.m);
    }
  p.rect(7, 7, 2, 2, WHITE);
};
const crystal: Motif = (p, t) => {
  fill(p, t.d, poly([[8, 0.5], [13.5, 6], [8, 15.5], [2.5, 6]]));
  fill(p, t.m, poly([[8, 1.8], [12, 6], [8, 13.8], [4, 6]]));
  fill(p, t.l, poly([[8, 1.8], [4, 6], [7, 6]]));
  p.rect(4, 6, 8, 1, t.l);
};
const ice: Motif = (p, t) => {
  p.rect(2, 4, 12, 10, t.d).rect(3, 3, 12, 10, t.m).rect(3, 3, 12, 2, t.l).rect(3, 3, 2, 10, t.l);
  p.px(8, 7, WHITE).px(9, 8, WHITE).px(7, 8, WHITE).line(10, 10, 12, 12, t.l);
  p.rect(12, 5, 2, 7, t.d);
};
const bolt: Motif = (p, t) => {
  fill(p, t.d, poly([[10.5, 0.5], [3, 9], [7.6, 9], [5, 15.5], [13, 6], [8.4, 6]]));
  fill(p, t.m, poly([[10, 2], [4.6, 8.4], [8.8, 8.4], [6.4, 13], [11.6, 6.6], [7.4, 6.6]]));
  p.px(9, 3, WHITE).px(8, 4, WHITE);
};
const wind: Motif = (p, t) => {
  p.rect(2, 4, 8, 2, t.m).rect(10, 3, 3, 1, t.m).rect(12, 4, 2, 2, t.m).rect(10, 6, 3, 1, t.m);
  p.rect(1, 8, 11, 2, t.l).rect(12, 7, 2, 1, t.l).rect(13, 8, 1, 1, t.l);
  p.rect(3, 11, 7, 2, t.m).rect(10, 10, 3, 1, t.m).rect(12, 11, 2, 2, t.m).rect(10, 13, 3, 1, t.m);
};
const swirl: Motif = (p, t) => {
  // two spiral arms, each a thick curve that widens outwards
  for (const arm of [0, Math.PI])
    for (let i = 0; i < 46; i++) {
      const a = arm + i * 0.2;
      const r = 1 + i * 0.15;
      const x = Math.round(7.5 + Math.cos(a) * r);
      const y = Math.round(7.5 + Math.sin(a) * r);
      p.px(x, y, t.m).px(x + 1, y, i > 20 ? t.l : t.m);
      if (i > 28) p.px(x, y + 1, t.l);
    }
  p.rect(7, 7, 2, 2, WHITE);
};
const cloud: Motif = (p, t) => {
  const s: Shape = (x, y) => disc(5, 8, 3.6)(x, y) || disc(9, 6, 4.6)(x, y) || disc(12, 9, 3)(x, y) || (y > 8 && y < 11.8 && x > 4 && x < 13);
  fill(p, t.d, s);
  fill(p, t.m, (x, y) => s(x, y - 0.5) && y < 10.5);
  fill(p, t.l, (x, y) => disc(8, 4.6, 2.6)(x, y));
};
const stormcloud: Motif = (p, t) => {
  cloud(p, t);
  fill(p, GOLD, poly([[8.5, 9], [5.5, 13.4], [7.8, 13.4], [6.6, 15.8], [11, 11.4], [8.6, 11.4], [10, 9]]));
};
const drop: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(8, 10, 5.2)(x, y) || poly([[8, 0.8], [12.6, 8.6], [3.4, 8.6]])(x, y));
  fill(p, t.m, (x, y) => disc(8, 10, 4.2)(x, y) || poly([[8, 2.6], [11.6, 8.6], [4.4, 8.6]])(x, y));
  p.rect(5, 9, 2, 3, t.l).px(6, 8, t.l);
};
const wave: Motif = (p, t) => {
  for (let x = 0; x < 16; x++) {
    const top = Math.round(6 + Math.sin(x * 0.55) * 2.2);
    p.rect(x, top, 1, 12 - top + 1, t.m).px(x, top, t.l);
    p.rect(x, top + 5 > 12 ? 12 : top + 5, 1, 1, t.d);
  }
  p.rect(0, 12, 16, 3, t.d);
  for (let x = 0; x < 16; x++) p.px(x, Math.round(6 + Math.sin(x * 0.55) * 2.2), t.l);
};
const shield: Motif = (p, t) => {
  const s = poly([[1.5, 1.5], [14.5, 1.5], [14.5, 8], [8, 15.5], [1.5, 8]]);
  fill(p, t.d, s);
  fill(p, t.m, (x, y) => s(x, y) && x > 2.6 && x < 13.4 && y > 2.6 && y < 12 - Math.abs(x - 8) * 0.2 - (x < 4 || x > 12 ? 2 : 0));
  p.rect(7, 3, 2, 10, t.l).rect(3, 6, 10, 2, t.l);
  p.rect(7, 7, 2, 1, GOLD);
};
const badge: Motif = (p, t) => {
  shield(p, t);
  p.rect(7, 3, 2, 10, WHITE).rect(3, 6, 10, 2, WHITE);
};
const sword: Motif = (p, t) => {
  fill(p, STEEL_D, poly([[14.5, 0.5], [15.5, 3], [5.5, 11.5], [4.2, 10]]));
  fill(p, STEEL, poly([[14, 1], [14.6, 2.6], [5.8, 10.4], [5, 9.6]]));
  p.line(3, 8, 8, 13, t.m).line(4, 7, 9, 12, t.d).line(2, 9, 7, 14, t.l);
  p.line(5, 11, 1, 15, WOOD).px(1, 14, WOOD_D).px(0, 15, GOLD);
};
const swords: Motif = (p, t) => {
  p.line(2, 2, 13, 13, STEEL).line(3, 2, 14, 13, STEEL_D).line(13, 2, 2, 13, STEEL).line(14, 2, 3, 13, STEEL_D);
  p.line(9, 7, 11, 5, t.m).line(4, 7, 6, 5, t.m).rect(7, 7, 2, 2, GOLD);
  p.px(1, 1, WHITE).px(14, 1, WHITE).px(1, 14, WOOD).px(14, 14, WOOD);
  p.rect(3, 11, 2, 2, t.m).rect(11, 11, 2, 2, t.m);
};
const axe: Motif = (p, t) => {
  p.line(3, 14, 10, 6, WOOD).line(4, 14, 11, 6, WOOD_D);
  fill(p, STEEL_D, poly([[7, 2], [11, 0.8], [15, 2.4], [15, 9.5], [12.2, 11], [10, 8.2]]));
  fill(p, STEEL, poly([[7.6, 2.6], [11, 1.8], [14, 3], [14, 7.5], [11.6, 8.6]]));
  p.rect(13, 3, 1, 5, WHITE).rect(9, 5, 2, 2, t.m);
};
const axe2: Motif = (p, t) => {
  p.line(8, 15, 8, 2, WOOD).line(9, 15, 9, 2, WOOD_D);
  fill(p, STEEL_D, poly([[7.5, 1.5], [1, 1], [0.8, 8], [7.5, 7.5]]));
  fill(p, STEEL, poly([[7, 2], [2, 2], [2, 7], [7, 6.6]]));
  fill(p, STEEL_D, poly([[9.5, 1.5], [15.5, 1], [15.3, 8], [9.5, 7.5]]));
  fill(p, STEEL, poly([[10, 2], [14, 2], [14, 7], [10, 6.6]]));
  p.rect(7, 4, 3, 2, t.m).rect(2, 2, 1, 5, WHITE).rect(13, 2, 1, 5, WHITE);
};
const hammer: Motif = (p, t) => {
  p.line(4, 14, 11, 7, WOOD).line(5, 14, 12, 7, WOOD_D);
  p.rect(7, 1, 8, 7, STEEL_D).rect(7, 1, 8, 2, STEEL).rect(7, 1, 2, 7, STEEL).rect(13, 1, 2, 7, t.d).rect(10, 4, 2, 2, t.m);
};
const paw: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(8, 10.6, 4.6)(x, y) || disc(3.6, 6.2, 1.9)(x, y) || disc(6.4, 3.2, 2)(x, y) || disc(9.8, 3.2, 2)(x, y) || disc(12.6, 6.2, 1.9)(x, y));
  fill(p, t.m, (x, y) => disc(8, 10.4, 3.8)(x, y) || disc(3.6, 6, 1.4)(x, y) || disc(6.4, 3, 1.5)(x, y) || disc(9.8, 3, 1.5)(x, y) || disc(12.6, 6, 1.4)(x, y));
  p.rect(6, 9, 2, 1, t.l);
};
const clover: Motif = (p, t) => {
  p.line(8, 9, 11, 15, t.d);
  for (const [cx, cy] of [[5.3, 5], [10.7, 5], [5.3, 10], [10.7, 10]] as const) {
    fill(p, t.d, disc(cx, cy, 3.6));
    fill(p, t.m, disc(cx, cy - 0.3, 3));
  }
  fill(p, t.d, disc(8, 7.5, 1.6));
  p.px(4, 3, t.l).px(9, 3, t.l);
};
const note: Motif = (p, t) => {
  p.rect(10, 2, 2, 10, t.d).rect(10, 2, 5, 2, t.d).rect(13, 4, 2, 3, t.d);
  fill(p, t.m, disc(7.5, 12, 3.6));
  fill(p, t.d, (x, y) => disc(7.5, 12, 3.6)(x, y) && x + y > 20.5);
  p.rect(10, 2, 1, 9, t.m).px(6, 11, t.l);
  p.px(2, 4, t.l).px(3, 2, t.l).px(1, 7, t.l);
};
const target: Motif = (p, t) => {
  fill(p, t.d, disc(8, 8, 7));
  fill(p, WHITE, disc(8, 8, 5.6));
  fill(p, t.m, disc(8, 8, 4));
  fill(p, WHITE, disc(8, 8, 2.4));
  fill(p, t.m, disc(8, 8, 1.2));
  p.line(15, 1, 9, 7, WOOD).px(14, 1, STEEL).px(15, 2, STEEL).rect(13, 0, 2, 1, '#e04a2a');
};
const potion: Motif = (p, t) => {
  p.rect(6, 1, 4, 3, WOOD).rect(7, 4, 2, 3, STEEL);
  fill(p, STEEL_D, disc(8, 10.6, 5));
  fill(p, t.m, disc(8, 10.8, 4));
  fill(p, t.l, (x, y) => disc(8, 10.8, 4)(x, y) && y < 9);
  p.rect(5, 8, 1, 3, WHITE).px(10, 12, t.l).px(9, 13, t.l);
};
const leaf: Motif = (p, t) => {
  const s = poly([[1.5, 14.5], [2.5, 6], [8, 1.2], [14.5, 1.5], [14, 8], [9, 13.5]]);
  fill(p, t.d, s);
  fill(p, t.m, (x, y) => s(x, y) && x - y < 12 && x + 1.6 > y + 0.6 - 3 && x > 2.6 && y < 13.4);
  p.line(2, 14, 12, 3, t.l).line(6, 9, 6, 6, t.l).line(9, 7, 9, 10, t.l);
};
const sprout: Motif = (p, t) => {
  p.rect(7, 7, 2, 7, t.d).rect(4, 13, 8, 2, WOOD_D).rect(5, 12, 6, 1, WOOD);
  fill(p, t.m, poly([[7, 8], [1.5, 7.5], [2, 3], [7, 4]]));
  fill(p, t.l, poly([[9, 6], [14.5, 5.5], [14, 1.2], [9, 2.4]]));
  p.rect(3, 5, 3, 1, t.l);
};
const tree: Motif = (p, t) => {
  p.rect(7, 9, 2, 6, WOOD).rect(8, 9, 1, 6, WOOD_D).px(5, 14, WOOD).px(10, 14, WOOD);
  for (const [cx, cy, r] of [[8, 4.5, 4], [4.5, 7, 3.4], [11.5, 7, 3.4]] as const) fill(p, t.d, disc(cx, cy, r + 0.6));
  for (const [cx, cy, r] of [[8, 4.2, 3.4], [4.5, 6.6, 2.8], [11.5, 6.6, 2.8]] as const) fill(p, t.m, disc(cx, cy, r));
  p.rect(6, 2, 2, 1, t.l).px(3, 5, t.l).px(10, 5, t.l);
};
const bell: Motif = (p, t) => {
  const s = poly([[8, 1.5], [11, 4], [11.5, 9], [14, 12], [2, 12], [4.5, 9], [5, 4]]);
  fill(p, t.d, s);
  fill(p, t.m, (x, y) => s(x, y) && x < 11 && y < 11.4 && x > 4);
  p.rect(6, 3, 1, 6, t.l).rect(2, 12, 12, 1, t.l).rect(7, 13, 2, 2, GOLD_D).px(2, 11, t.d);
  p.rect(7, 0, 2, 2, STEEL_D);
};
const horn: Motif = (p, t) => {
  fill(p, t.d, poly([[1.5, 3], [5, 3.4], [11, 7], [14.5, 12.5], [11.5, 14], [8, 9], [3, 6.4]]));
  fill(p, t.m, poly([[2.4, 3.8], [5, 4.2], [10.4, 7.6], [12.8, 11.6], [10.6, 12], [7.4, 8.4]]));
  p.rect(1, 1, 5, 2, GOLD).rect(1, 1, 5, 1, WHITE);
  p.rect(12, 12, 3, 2, GOLD_D).px(14, 6, t.l).px(15, 8, t.l);
};
const wall: Motif = (p, t) => {
  p.rect(1, 2, 14, 12, t.d);
  for (let r = 0; r < 4; r++) {
    const y = 2 + r * 3;
    const off = r % 2 ? 0 : 3;
    for (let x = -3 + off; x < 15; x += 6) p.rect(Math.max(1, x + 1), y, Math.min(5, 15 - Math.max(1, x + 1)), 2, t.m).rect(Math.max(1, x + 1), y, Math.min(5, 15 - Math.max(1, x + 1)), 1, t.l);
  }
};
const face: Motif = (p, t) => {
  fill(p, t.d, disc(8, 8, 7));
  fill(p, t.m, disc(8, 7.8, 6));
  p.line(3, 4, 6, 6, OUT).line(13, 4, 10, 6, OUT).rect(5, 7, 2, 2, OUT).rect(9, 7, 2, 2, OUT);
  p.rect(5, 11, 6, 1, OUT).px(4, 12, OUT).px(11, 12, OUT);
  p.rect(3, 2, 3, 1, t.l);
};
const cactus: Motif = (p, t) => {
  p.rect(6, 2, 4, 13, t.m).rect(6, 2, 1, 13, t.l).rect(9, 2, 1, 13, t.d);
  p.rect(2, 6, 4, 2, t.m).rect(2, 3, 2, 4, t.m).rect(10, 8, 4, 2, t.m).rect(12, 5, 2, 4, t.m);
  p.px(7, 4, WHITE).px(8, 7, WHITE).px(7, 10, WHITE).px(3, 2, WHITE).px(13, 4, WHITE);
};
const castle: Motif = (p, t) => {
  p.rect(2, 5, 12, 10, t.m).rect(2, 2, 3, 4, t.m).rect(6, 2, 4, 4, t.m).rect(11, 2, 3, 4, t.m);
  p.rect(3, 1, 1, 1, t.m).rect(2, 1, 1, 1, t.l).rect(6, 1, 1, 1, t.l).rect(9, 1, 1, 1, t.l).rect(12, 1, 1, 1, t.l);
  p.rect(2, 5, 12, 1, t.l).rect(12, 6, 2, 9, t.d).rect(6, 10, 4, 5, OUT).rect(7, 9, 2, 1, OUT).rect(4, 7, 1, 2, OUT).rect(11, 7, 1, 2, OUT);
};
const golem: Motif = (p, t) => {
  fill(p, t.d, poly([[3, 1], [13, 1], [14.5, 6], [13, 15], [3, 15], [1.5, 6]]));
  fill(p, t.m, poly([[3.6, 2], [12.4, 2], [13.4, 6], [12, 14], [4, 14], [2.6, 6]]));
  p.rect(4, 5, 3, 2, OUT).rect(9, 5, 3, 2, OUT).px(5, 5, GOLD).px(10, 5, GOLD).rect(7, 8, 2, 3, t.d).rect(5, 12, 6, 1, t.d);
  p.rect(4, 2, 4, 1, t.l);
};
const sun: Motif = (p, t) => {
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i * Math.PI) / 6;
    p.line(Math.round(8 + Math.cos(a) * 5), Math.round(12 + Math.sin(a) * 5), Math.round(8 + Math.cos(a) * 7.4), Math.round(12 + Math.sin(a) * 7.4), t.l);
  }
  fill(p, t.m, (x, y) => disc(8, 12, 4.4)(x, y) && y < 12.6);
  fill(p, t.l, (x, y) => disc(8, 12, 2.6)(x, y) && y < 12.6);
  p.rect(1, 12, 14, 1, t.d).rect(0, 13, 16, 2, '#4a6a8a').rect(3, 14, 3, 1, t.l).rect(9, 14, 4, 1, t.l);
};
const dove: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(8, 9, 4.8)(x, y) || poly([[10, 6], [15.5, 3], [13, 9]])(x, y) || poly([[4, 10], [0.5, 14], [6, 13]])(x, y));
  fill(p, WHITE, (x, y) => disc(8, 8.8, 4)(x, y) || poly([[3, 12], [0.8, 14], [5, 13]])(x, y));
  fill(p, t.l, poly([[7, 6], [12, 1.5], [14, 2.5], [9, 8.5]]));
  p.rect(11, 7, 1, 1, OUT).px(13, 8, GOLD).px(14, 8, GOLD);
};
const bubble: Motif = (p, t) => {
  fill(p, t.d, disc(8, 8, 7));
  fill(p, 'rgba(160,215,245,0.85)', disc(8, 8, 5.8));
  fill(p, t.m, (x, y) => disc(8, 8, 5.8)(x, y) && !disc(7.2, 7.2, 4.4)(x, y));
  p.rect(4, 4, 3, 1, WHITE).px(4, 5, WHITE).px(5, 5, WHITE);
  p.px(11, 11, WHITE);
};
const meat: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(6.5, 6.5, 5.4)(x, y) || poly([[8, 9], [12, 13], [10, 15]])(x, y));
  fill(p, t.m, disc(6.5, 6.2, 4.4));
  p.rect(4, 3, 3, 2, t.l).line(10, 10, 13, 13, WHITE).rect(12, 12, 3, 3, WHITE).rect(13, 14, 1, 1, STEEL_D);
};
const fist: Motif = (p, t) => {
  fill(p, t.d, poly([[2, 5], [12, 3], [15, 6], [14.5, 12], [10, 15], [3, 14]]));
  fill(p, t.m, poly([[2.8, 5.6], [11.6, 4], [13.8, 6.6], [13.4, 11.4], [9.6, 13.8], [3.8, 13]]));
  p.rect(5, 5, 1, 4, t.d).rect(8, 4, 1, 4, t.d).rect(11, 5, 1, 4, t.d).rect(3, 10, 8, 1, t.d);
  p.rect(3, 6, 2, 1, t.l).rect(6, 5, 2, 1, t.l).rect(9, 5, 2, 1, t.l);
};
const lion: Motif = (p, t) => {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    fill(p, t.d, disc(8 + Math.cos(a) * 5.6, 8 + Math.sin(a) * 5.6, 2.2));
  }
  fill(p, t.m, disc(8, 8, 5.6));
  fill(p, GOLD, disc(8, 8.6, 4));
  p.rect(5, 6, 2, 2, OUT).rect(9, 6, 2, 2, OUT).rect(7, 9, 2, 2, '#d0607a').rect(6, 11, 4, 1, OUT);
};
const volcano: Motif = (p, t) => {
  fill(p, t.d, poly([[0.5, 15], [5.5, 6], [10.5, 6], [15.5, 15]]));
  fill(p, t.m, poly([[3, 15], [6.4, 7.5], [9.6, 7.5], [13, 15]]));
  fill(p, '#ee6a24', poly([[5.5, 6], [6.6, 3], [8, 4.4], [9, 1.5], [10.5, 6]]));
  fill(p, GOLD, poly([[7, 6], [8, 3.6], [9, 6]]));
  p.rect(8, 8, 1, 6, '#ee6a24').px(8, 14, GOLD).px(5, 12, t.d).px(11, 11, t.d);
};
const moon: Motif = (p, t) => {
  fill(p, t.d, (x, y) => disc(8, 8, 7)(x, y) && !disc(11, 6.5, 5.6)(x, y));
  fill(p, t.m, (x, y) => disc(8, 8, 6)(x, y) && !disc(11.4, 6.2, 5.2)(x, y));
  fill(p, t.l, poly(starPoly(12.5, 10.5, 2.2, 0.8, 4)));
  p.px(4, 7, t.l);
};
const comet: Motif = (p, t) => {
  fill(p, t.d, poly([[10, 4], [0.5, 1.5], [3, 6], [1, 10], [6, 11], [10, 13]]));
  fill(p, t.m, poly([[9.6, 5.2], [3, 3], [4.6, 6.4], [3.4, 9], [7, 9.6], [9.6, 11]]));
  fill(p, GOLD_D, disc(10.6, 9, 4.8));
  fill(p, '#ee6a24', disc(10.6, 8.8, 4));
  fill(p, GOLD, disc(10.4, 8.6, 2.4));
  p.px(9, 7, WHITE);
};
const wand: Motif = (p, t) => {
  p.line(2, 14, 10, 6, WOOD).line(3, 14, 11, 6, WOOD_D).rect(4, 11, 2, 2, GOLD_D);
  fill(p, t.m, poly(starPoly(11.5, 4.5, 4.6, 1.4, 4)));
  fill(p, t.l, poly(starPoly(11.5, 4.5, 2.6, 0.7, 4)));
  p.px(14, 11, t.l).px(2, 3, t.l).px(14, 1, t.l);
};
const orb: Motif = (p, t) => {
  p.rect(3, 13, 10, 2, WOOD_D).rect(4, 12, 8, 1, WOOD);
  fill(p, t.d, disc(8, 7, 6.4));
  fill(p, t.m, disc(8, 7, 5.4));
  fill(p, t.l, disc(7, 6, 3));
  p.rect(4, 3, 3, 1, WHITE).px(4, 4, WHITE).px(10, 9, t.l).px(9, 10, t.l);
};
const chain: Motif = (p, t) => {
  for (const [x, y] of [[1, 1], [8, 8]] as const) {
    p.rect(x, y + 1, 7, 5, t.d).rect(x + 1, y, 5, 7, t.d).rect(x + 1, y + 1, 5, 5, t.m);
    p.rect(x + 2, y + 2, 3, 3, OUT);
  }
  p.rect(5, 5, 6, 2, t.m).rect(5, 5, 6, 1, t.l).rect(7, 6, 2, 4, t.m);
};
const rock: Motif = (p, t) => {
  fill(p, t.d, poly([[1, 13], [2.5, 7], [6, 3], [11, 3.4], [14.5, 8], [15, 13.6], [8, 14.5]]));
  fill(p, t.m, poly([[2.4, 12.4], [3.4, 7.6], [6.4, 4.4], [10.6, 4.6], [13.4, 8.4], [13.2, 12.4]]));
  p.rect(6, 5, 3, 1, t.l).rect(4, 7, 2, 1, t.l).line(8, 8, 10, 11, t.d).px(5, 11, t.d);
};
const boot: Motif = (p, t) => {
  fill(p, t.d, poly([[4, 1], [10, 1], [10.5, 9], [15, 11], [15, 15], [2.5, 15], [3, 9]]));
  fill(p, t.m, poly([[4.8, 2], [9.4, 2], [9.6, 9.6], [13.6, 11.6], [13.6, 13.2], [4, 13.2], [4.2, 9]]));
  p.rect(4, 2, 6, 2, t.l).rect(3, 14, 12, 1, WOOD_D).rect(1, 6, 3, 1, t.l).rect(0, 9, 4, 1, t.l);
};
const arrow: Motif = (p, t) => {
  fill(p, t.m, poly([[8, 0.5], [14.5, 8], [10, 8], [10, 15], [6, 15], [6, 8], [1.5, 8]]));
  fill(p, t.l, poly([[8, 2.6], [11.4, 7], [7.4, 7], [7.4, 14]]));
};

export const MOTIFS = { heart, star, sparkle, burst, flame, snow, crystal, ice, bolt, wind, swirl, cloud, stormcloud, drop, wave, shield, badge, sword, swords, axe, axe2, hammer, paw, clover, note, target, potion, leaf, sprout, tree, bell, horn, wall, face, cactus, castle, golem, sun, dove, bubble, meat, fist, lion, volcano, moon, comet, wand, orb, chain, rock, boot, arrow } satisfies Record<string, Motif>;
export type MotifName = keyof typeof MOTIFS;

/** Every runa id → the motif that shows its effect, and a tint. Add a line here when a runa is added (a test fails otherwise). */
export const RUNA_SPRITES: Record<string, [MotifName, TintName]> = {
  // vaktare
  v_tjock: ['shield', 'water'], v_hugg: ['sword', 'steel'], v_ropet: ['horn', 'gold'], v_mur: ['wall', 'steel'], v_slag: ['burst', 'fire'],
  v_hjarta: ['heart', 'life'], v_trots: ['face', 'fire'], v_lugn: ['wave', 'water'], v_taggar: ['cactus', 'nature'], v_skyddar: ['badge', 'gold'],
  v_skjuts: ['hammer', 'earth'], v_eko: ['bell', 'gold'], v_vakt: ['castle', 'steel'], v_titan: ['golem', 'earth'],
  // helare
  h_runa: ['heart', 'nature'], h_ring: ['leaf', 'nature'], h_pil: ['star', 'gold'], h_vack: ['sun', 'gold'], h_snabb: ['bolt', 'gold'],
  h_flod: ['drop', 'water'], h_ro: ['leaf', 'nature'], h_skydd: ['dove', 'sky'], h_ranka: ['sprout', 'nature'], h_efter: ['heart', 'life'],
  h_stjarna: ['star', 'gold'], h_skal: ['bubble', 'sky'], h_under: ['sun', 'fire'], h_livsflod: ['wave', 'nature'],
  // krigare
  k_yx: ['axe', 'steel'], k_storm: ['wind', 'sky'], k_virvel: ['swirl', 'steel'], k_raseri: ['flame', 'fire'], k_glupsk: ['meat', 'earth'],
  k_hjarta: ['fist', 'life'], k_kraft: ['swords', 'fire'], k_egg: ['target', 'fire'], k_hammare: ['hammer', 'steel'], k_skar: ['swirl', 'fire'],
  k_eldyxa: ['volcano', 'fire'], k_dubbel: ['axe2', 'steel'], k_mod: ['lion', 'earth'], k_ragnarok: ['moon', 'dusk'],
  // magiker
  m_eld: ['comet', 'fire'], m_is: ['snow', 'ice'], m_ask: ['bolt', 'storm'], m_blink: ['swirl', 'storm'], m_snabb: ['wand', 'storm'],
  m_kraft: ['orb', 'storm'], m_tur: ['clover', 'nature'], m_skal: ['bubble', 'ice'], m_glod: ['flame', 'fire'], m_frost: ['ice', 'ice'],
  m_kedja: ['chain', 'steel'], m_sprak: ['stormcloud', 'storm'], m_isskal: ['crystal', 'ice'], m_stormen: ['swirl', 'storm'],
  // for everyone
  p_hjarta: ['heart', 'fire'], p_vila: ['rock', 'earth'], p_kraft: ['star', 'fire'], p_flaska: ['potion', 'life'], p_vakna: ['sun', 'sky'],
  p_fro: ['sprout', 'earth'], p_mod: ['shield', 'nature'], p_hast: ['sparkle', 'gold'], p_lycka: ['clover', 'gold'], p_sang: ['note', 'storm'],
  p_djur: ['paw', 'earth'], p_yggdrasil: ['tree', 'nature'],
};

/** Faint carved glyphs (Elder Futhark-like strokes in a 7 x 14 box); the glyph of a runa is picked from its id. */
const GLYPHS: [number, number, number, number][][] = [
  [[0, 0, 0, 13], [0, 3, 6, 0], [0, 7, 6, 4]], // fehu
  [[0, 13, 0, 0], [0, 0, 6, 4], [6, 4, 6, 13]], // uruz
  [[0, 0, 0, 13], [0, 3, 6, 6], [6, 6, 0, 9]], // thurs
  [[0, 0, 0, 13], [0, 2, 6, 6], [0, 7, 6, 11]], // ansuz
  [[0, 0, 0, 13], [0, 0, 6, 4], [6, 4, 0, 8], [0, 8, 6, 13]], // raido
  [[6, 1, 0, 6], [0, 6, 6, 12]], // kaun
  [[0, 1, 6, 12], [6, 1, 0, 12]], // gebo
  [[0, 0, 0, 13], [6, 0, 6, 13], [0, 3, 6, 7]], // hagal
  [[0, 0, 0, 13], [0, 0, 6, 4], [6, 4, 0, 8], [0, 8, 6, 12], [3, 0, 3, 13]], // bjarkan
  [[0, 0, 6, 13], [6, 0, 0, 13], [3, 0, 3, 13]], // ing / star
  [[3, 0, 0, 5], [3, 0, 6, 5], [0, 5, 6, 12], [6, 5, 0, 12]], // othala
  [[0, 0, 6, 6], [6, 6, 0, 12], [3, 0, 3, 13]], // sol
];
const hash = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The carved stone: a rounded slab with a light top edge, a dark foot, and the glyph cut into it. */
function stone(id: string): Px {
  const p = new Px(24, 24);
  const rr: Shape = (x, y) => x >= 2 && x < 22 && y >= 1 && y < 23 && !((x < 4 || x >= 20) && (y < 3 || y >= 21));
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (rr(x + 0.5, y + 0.5)) p.px(x, y, y > 18 ? '#4a4f5f' : '#5b6173');
  p.rect(4, 1, 16, 1, '#8e95aa').rect(2, 3, 1, 18, '#7a8196').rect(4, 22, 16, 1, '#383c49').rect(21, 3, 1, 18, '#434857');
  p.px(3, 2, '#7a8196').px(20, 21, '#383c49').px(3, 21, '#434857').px(20, 2, '#7a8196');
  p.px(5, 4, '#7a8196').px(18, 4, '#434857').px(5, 19, '#434857').px(18, 19, '#434857');
  const g = GLYPHS[hash(id) % GLYPHS.length]!;
  for (const [x0, y0, x1, y1] of g) p.line(8 + x0 + 1, 5 + y0 + 1, 8 + x1 + 1, 5 + y1 + 1, 'rgba(14,16,28,0.55)').line(8 + x0, 5 + y0, 8 + x1, 5 + y1, 'rgba(190,200,230,0.42)');
  return p;
}

/** One runa's sprite: the stone with its motif on top (outlined, so it stands out from the stone). */
export function runaSprite(id: string): Px {
  const [motif, tintName] = RUNA_SPRITES[id] ?? ['star', 'gold'];
  const m = new Px(16, 16);
  MOTIFS[motif](m, TINTS[tintName]);
  m.outline(OUT);
  return stone(id).blit(m, 4, 4);
}

/** The runor's sprites under their `runa_<id>` keys (what the cards look up in iconUrl). */
export function runaIcons(): Record<string, Px> {
  const out: Record<string, Px> = {};
  for (const id of Object.keys(RUNA_SPRITES)) out[`runa_${id}`] = runaSprite(id);
  return out;
}

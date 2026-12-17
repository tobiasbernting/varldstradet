// Bifrost · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, GOLD, ICE, IRON, OBSIDIAN, PEARL, RAINBOW, lump, rune, shard, twinkle } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[8]!;

// Runpelarna. The centre stone carries the keystone, the others catch its light.
function pillars(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, OBSIDIAN, 58);
  for (const x of [6, 25, 44]) {
    const y = x === 25 ? 8 : 20;
    const c = RAINBOW[x === 25 ? 2 : x === 6 ? 0 : 4]!;
    block(p, x - 2, 48, 18, 7, OBSIDIAN);
    block(p, x, 45, 14, 4, GOLD);
    column(p, x + 1, y + 4, 12, 45 - y - 4, OBSIDIAN);
    block(p, x - 1, y, 16, 5, GOLD);
    block(p, x + 1, y - 3, 12, 4, OBSIDIAN);
    p.rect(x + 2, y + 5, 1, 39 - y, c);
    for (let j = y + 7; j < 42; j += 7) rune(p, x + 6, j, j + x, f && j === y + 7 ? g.core : c);
    p.ellipse(x + 3, y - 6, 8, 8, c).rect(x + 5, y - 5, 3, 3, g.core);
    p.rect(x, 51, 14, 1, c);
  }
  for (let i = 0; i < 6; i++) p.rect(9 + i * 8, 59, 6, 2, RAINBOW[i]!);
  p.outline(OUTLINE);
  shine(p, 32, 6, g, f, 13);
  for (const x of [13, 51]) shine(p, x, 18, g, 1 - f, 10);
  return p;
}

// Prisman. White starlight splits into six rays across a suspended diamond.
function prism(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, OBSIDIAN, 44);
  block(p, 19, 49, 26, 5, GOLD);
  for (const side of [-1, 1]) {
    shard(p, 32 + side * 13, 52, 10, 22, side * 7, OBSIDIAN);
    shard(p, 32 + side * 9, 53, 5, 12, side * 5, GOLD);
  }
  const cy = 24 - f;
  for (let y = -21; y <= 21; y++) {
    const width = Math.round(18 * (1 - Math.abs(y) / 22));
    for (let x = -width; x <= width; x++) {
      const col = x < 0 ? (y < 0 ? ICE.l : ICE.d) : (y < 0 ? g.outer : OBSIDIAN.l2);
      p.px(32 + x, cy + y, Math.abs(x) === width ? OBSIDIAN.b : x === 0 || y === 0 ? PEARL.l : col);
    }
  }
  p.rect(2, cy - 1, 31, 3, PEARL.b);
  RAINBOW.forEach((c, i) => {
    const y = cy - 15 + i * 6;
    p.line(32, cy, 61, y, c).line(32, cy + 1, 61, y + 1, c);
  });
  p.outline(OUTLINE);
  shine(p, 32, cy, g, f, 16);
  twinkle(p, 23 + f, cy - 5, ICE.l);
  twinkle(p, 5 + f * 5, cy);
  return p;
}

export function drawKitLoke(set: SetArt): void {
  set('landmark_loke_pillars', [pillars(0), pillars(1)], 0, 0, true);
  set('landmark_loke_prism', [prism(0), prism(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    block(p, 4, 16, 8, 6, OBSIDIAN);
    block(p, 1, 14, 14, 3, GOLD);
    RAINBOW.forEach((c, i) => p.rect(5 + i, 18, 1, 2, c));
  });
  // Two fallen mirror frames with a clear break between them.
  const fence = new Px(32, 20);
  for (const x of [1, 18]) {
    block(fence, x, 10, 13, 7, OBSIDIAN);
    block(fence, x + 2, 11, 9, 4, ICE);
    fence.line(x + 4, 14, x + 7, 11, PEARL.l);
    fence.rect(x, 15, 13, 1, GOLD.b);
  }
  const mask = lump(new Px(16, 16), 2, 4, 12, 10, GOLD);
  mask.rect(4, 8, 3, 2, OBSIDIAN.b).rect(9, 8, 3, 2, OBSIDIAN.b);
  for (const x of [4, 12]) shard(mask, x, 6, 4, 5, x - 8 > 0 ? 2 : -2, GOLD);
  const fragments = new Px(16, 16);
  shard(fragments, 4, 12, 5, 9, 3, ICE);
  shard(fragments, 10, 14, 6, 7, 3, PEARL);
  const die = block(new Px(16, 16), 3, 3, 10, 10, OBSIDIAN);
  for (const x of [5, 9]) for (const y of [5, 9]) die.rect(x, y, 2, 2, GOLD.l);
  die.rect(7, 7, 2, 2, g.mid);
  storyProps(set, 'loke', fire, fence, [mask, fragments, die], (f) => kneeling(f, OBSIDIAN, (p) => {
    lump(p, 1, 1, 11, 5, OBSIDIAN);
    p.rect(2, 4, 10, 2, GOLD.b).rect(6, 3, 2, 3, g.mid);
    RAINBOW.forEach((c, i) => p.rect(2 + i, 16, 1, 2, c));
    p.rect(12, 8 - f, 3, 2, IRON.l).px(14, 10 - f, GOLD.b);
  }));
}

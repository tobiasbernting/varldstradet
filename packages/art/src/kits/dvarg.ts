// Svartalfheims gruvor · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, DWARF, GOLD, IRON, WOOD, lump, rune, shard } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[4]!;

// Dvärgkungens staty. A bronze crown, braided gold beard and a two-handed hammer.
function king(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, DWARF, 54);
  block(p, 14, 25, 36, 27, DWARF);
  for (const x of [16, 36]) {
    block(p, x, 44, 12, 8, IRON);
    block(p, x - 1, 49, 14, 4, DWARF);
  }
  for (const x of [6, 42]) {
    column(p, x + 1, 26, 14, 17, DWARF);
    lump(p, x, 19, 16, 15, IRON);
    block(p, x, 27, 16, 3, GOLD);
    rune(p, x + 6, 22, 2, GOLD.l);
  }
  block(p, 18, 8, 28, 22, DWARF);
  for (const x of [18, 24, 30, 36, 42]) {
    const h = x === 30 ? 11 : x === 24 || x === 36 ? 6 : 8;
    block(p, x, 12 - h, 4, h, GOLD);
  }
  block(p, 17, 10, 30, 5, GOLD);
  p.rect(30, 10, 4, 4, g.outer).rect(31, 10, 2, 3, g.core);
  for (const x of [21, 36]) {
    p.rect(x, 17, 7, 4, OUTLINE).rect(x + 1, 18, 5, 2, g.mid);
    p.rect(x - 1, 15, 9, 2, DWARF.l2);
  }
  for (let i = -2; i <= 2; i++) {
    const x = 30 + i * 5;
    const h = 16 - Math.abs(i) * 3;
    column(p, x, 23, 5, h, GOLD);
    for (let y = 24; y < 21 + h; y += 4) p.line(x, y, x + 4, y + 2, GOLD.d2);
    block(p, x, 22 + h, 5, 3, IRON);
  }
  lump(p, 18, 22, 14, 6, GOLD);
  lump(p, 32, 22, 14, 6, GOLD);
  block(p, 29, 17, 6, 8, DWARF);
  // One hand on the haft, the other at the head of the hammer.
  block(p, 8, 40, 50, 5, WOOD);
  block(p, 5, 34, 15, 16, IRON);
  for (const y of [34, 47]) block(p, 3, y, 19, 4, GOLD);
  rune(p, 11, 40, 3, g.core);
  for (const x of [21, 43]) {
    for (let i = 0; i < 3; i++) block(p, x + i * 3, 38, 3, 8, DWARF);
  }
  for (let i = 0; i < 5; i++) rune(p, 18 + i * 6, 58, i, GOLD.l);
  p.outline(OUTLINE);
  shine(p, 32, 12, g, f);
  shine(p, 12, 41, g, 1 - f, 8);
  return p;
}

// Malmådern. A branching seam breaks through a face of dark, split ore.
function vein(f: number): Px {
  const p = new Px(64, 64);
  lump(p, 3, 31, 58, 31, DWARF, 0.6);
  shard(p, 18, 45, 22, 32, -4, IRON);
  shard(p, 31, 42, 24, 40, 4, DWARF);
  shard(p, 46, 49, 23, 34, 4, IRON);
  const seam = (x: number, y: number, u: number, v: number) => {
    for (let i = -2; i <= 2; i++) p.line(x + i, y, u + i, v, i === -2 ? GOLD.l2 : i === 2 ? GOLD.d2 : GOLD.b);
    p.line(x - 1, y - 1, u - 1, v - 1, GOLD.l);
  };
  seam(37, 10, 28, 23);
  seam(28, 23, 35, 32);
  seam(35, 32, 25, 43);
  seam(25, 43, 29, 55);
  seam(16, 25, 21, 32);
  seam(21, 32, 27, 41);
  seam(35, 32, 44, 29);
  seam(44, 29, 48, 23);
  for (const x of [8, 17, 38, 49]) {
    lump(p, x - 6, 45, 14, 12, DWARF, 0.5, x);
    lump(p, x - 1, 47, 6, 5, GOLD);
  }
  for (let i = 0; i < 7; i++) lump(p, 10 + i * 6, 55 + i % 3, 7, 5, GOLD, 0.3, i);
  p.outline(OUTLINE);
  shine(p, 34, 32, g, f, 17);
  shine(p, f ? 22 : 47, f ? 34 : 24, g, 1 - f, 8);
  shine(p, f ? 41 : 18, 57, g, f, 7);
  return p;
}

export function drawKitDvarg(set: SetArt): void {
  set('landmark_dvarg_king', [king(0), king(1)], 0, 0, true);
  set('landmark_dvarg_vein', [vein(0), vein(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    block(p, 3, 16, 10, 6, IRON);
    block(p, 1, 14, 14, 3, DWARF);
    for (const x of [5, 8, 11]) p.rect(x, 18, 1, 2, g.mid);
  });
  // Broken mine rails with the sleepers still attached.
  const rails = new Px(32, 20);
  for (const x of [3, 10, 21, 26]) block(rails, x, 8, 3, 10, WOOD);
  for (const y of [9, 14]) {
    block(rails, 1, y, 13, 3, IRON);
    block(rails, 18, y, 13, 3, IRON);
    for (const x of [4, 11, 22, 27]) rails.px(x, y + 1, GOLD.l);
  }
  const pick = new Px(16, 16);
  pick.line(2, 13, 10, 5, WOOD.l).line(3, 13, 11, 5, WOOD.b);
  pick.line(4, 2, 9, 3, IRON.l2).line(9, 3, 13, 7, IRON.l).line(13, 7, 14, 11, IRON.b);
  const cart = new Px(16, 16);
  for (const x of [2, 10]) lump(cart, x, 10, 4, 4, IRON);
  block(cart, 2, 6, 12, 5, WOOD);
  block(cart, 1, 4, 14, 3, IRON);
  const spill = lump(new Px(16, 16), 1, 3, 9, 9, DWARF);
  for (const x of [5, 8, 11]) lump(spill, x, 8 + x % 4, 4, 3, GOLD);
  storyProps(set, 'dvarg', fire, rails, [pick, cart, spill], (f) => kneeling(f, WOOD, (p) => {
    lump(p, 1, 1, 11, 6, GOLD);
    p.rect(1, 5, 12, 1, GOLD.d2).rect(6, 2, 4, 4, IRON.d).rect(7, 3, 2, 2, g.core);
  }));
}

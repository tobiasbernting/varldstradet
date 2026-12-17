// Alvernas lund · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, type SetArt } from '../dungeonkit.ts';
import { GLOW, ALV_LEAF, BARK, BONE, GOLD, PEARL, SHROOM, lump, rune, twinkle } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[6]!;

// Moderträdet. The hollow between the roots holds a little moon.
function mother(f: number): Px {
  const p = new Px(64, 64);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 21; i++) {
      const x = 32 + side * i;
      p.rect(x, 32 - i, 3, 10, BARK.d).rect(x, 32 - i, 2, 4, BARK.l);
      p.rect(x, 46 + Math.floor(i / 2), 3, 7, BARK.d).rect(x, 46 + Math.floor(i / 2), 2, 3, BARK.l);
    }
    lump(p, 23 + side * 19, 51, 18, 9, ALV_LEAF);
  }
  column(p, 23, 18, 18, 39, BARK);
  for (const x of [22, 38]) column(p, x, 35, 5, 25, BARK);
  p.ellipse(26, 34, 12, 20, BARK.d2);
  lump(p, 27, 38, 10, 10, PEARL);
  // Trailing flowers hang below the crown.
  for (const x of [6, 12, 18, 45, 50, 56]) {
    const y = 33 + (x * 7) % 10;
    p.rect(x, 24, 1, y - 24, BARK.b);
    p.ellipse(x - 1, y - 1, 3, 5, SHROOM.pink).px(x, y, SHROOM.pinkL);
  }
  for (const [x, y, w] of [[2, 14, 23], [38, 13, 24], [11, 6, 23], [29, 5, 22], [20, 1, 22], [15, 16, 20], [31, 13, 18]] as const) {
    lump(p, x, y, w, 17, ALV_LEAF, 0.38, x);
    for (let i = 0; i < 3; i++) {
      const u = x + 5 + i * 4;
      const v = y + 4 + (i % 2) * 3;
      p.rect(u, v, 3, 1, SHROOM.violetL).px(u - 1, v + 1, SHROOM.violet);
    }
  }
  p.outline(OUTLINE);
  shine(p, 31, 42, g, f, 17);
  for (const x of [11, 31, 50]) twinkle(p, x, 22 - (x % 7) + f, SHROOM.cyanL);
  return p;
}

function mushroom(p: Px, x: number, y: number, cap: string): void {
  p.rect(x - 2, y - 8, 5, 9, SHROOM.stemD).rect(x - 1, y - 6, 2, 6, SHROOM.stem);
  p.ellipse(x - 6, y - 14, 13, 9, cap).rect(x - 6, y - 8, 13, 2, ALV_LEAF.d);
  p.rect(x - 3, y - 12, 3, 2, PEARL.l).rect(x + 2, y - 10, 2, 2, PEARL.b);
}

// Svampringen. Alternate caps light up around a carved moonstone.
function ring(f: number): Px {
  const p = new Px(64, 64);
  lump(p, 3, 12, 58, 49, BARK, 0.4);
  lump(p, 7, 14, 50, 42, ALV_LEAF);
  p.ellipse(14, 22, 36, 27, ALV_LEAF.d2).ellipse(16, 24, 32, 23, ALV_LEAF.b);
  for (let i = 0; i < 8; i++) rune(p, 19 + (i % 4) * 7, i < 4 ? 26 : 41, i, SHROOM.violetL);
  lump(p, 24, 30, 16, 10, PEARL);
  p.ellipse(29, 30, 10, 7, ALV_LEAF.b);
  const caps = [[32, 16], [15, 22], [49, 22], [8, 38], [56, 38], [15, 54], [49, 54], [32, 61]] as const;
  caps.forEach(([x, y], i) => mushroom(p, x, y, (i + f) % 2 ? SHROOM.violet : SHROOM.cyan));
  p.outline(OUTLINE);
  caps.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0) shine(p, x - 2, y - 11, g, f, 9);
  });
  return p;
}

export function drawKitAlv(set: SetArt): void {
  set('landmark_alv_mother', [mother(0), mother(1)], 0, 0, true);
  set('landmark_alv_ring', [ring(0), ring(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    block(p, 5, 15, 6, 8, BARK);
    for (const x of [4, 8, 12]) lump(p, x - 3, 13, 6, 6, ALV_LEAF);
  });
  const fence = new Px(32, 20);
  for (const x of [2, 20]) {
    block(fence, x, 11, 10, 5, BARK);
    lump(fence, x, 8, 7, 5, ALV_LEAF);
  }
  for (let x = 8; x < 22; x += 4) fence.line(x, 11, x + 4, 16, PEARL.b).line(x, 16, x + 4, 11, PEARL.l);
  const goblet = block(new Px(16, 16), 6, 7, 3, 6, GOLD);
  lump(goblet, 2, 3, 11, 7, GOLD).rect(5, 12, 6, 2, GOLD.b);
  const cap = new Px(16, 16).ellipse(1, 5, 14, 8, SHROOM.pink).rect(5, 6, 3, 2, SHROOM.pinkL);
  const cocoon = lump(new Px(16, 16), 3, 2, 10, 12, PEARL);
  cocoon.line(4, 6, 11, 10, PEARL.d2).line(4, 10, 11, 6, PEARL.d2);
  storyProps(set, 'alv', fire, fence, [goblet, cap, cocoon], (f) => kneeling(f, ALV_LEAF, (p) => {
    lump(p, 1, 1, 11, 5, ALV_LEAF);
    p.line(2, 7, 1, 5, BONE.b).line(11, 7, 12, 5, BONE.b).rect(5, 3, 3, 2, SHROOM.cyan);
  }));
  const trunk = column(new Px(16, 16), 3, 4, 10, 10, BARK);
  trunk.ellipse(1, 1, 14, 7, BARK.l2).ellipse(3, 2, 10, 5, BARK.d).ellipse(5, 3, 6, 3, BARK.l);
  trunk.rect(1, 12, 4, 3, BARK.b).rect(11, 12, 4, 3, BARK.b);
  rune(trunk, 6, 9, 2, SHROOM.violetL);
  set('blocker_tree', [trunk.outline(OUTLINE)]);
}

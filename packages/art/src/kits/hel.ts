// Helheim · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, BONE, GOLD, HEL, STONE, flame, glowOn, lump, rune, shard } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[3]!;

// Själastenarna. Three carved faces stand watch over the soul between them.
function stones(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, HEL, 54);
  for (const [x, y] of [[32, 3], [12, 19], [52, 19]] as const) {
    column(p, x - 8, y + 5, 16, 50 - y, HEL, x);
    lump(p, x - 8, y, 16, 14, HEL);
    block(p, x - 9, y + 7, 18, 3, STONE);
    block(p, x - 9, 50, 18, 5, STONE);
    p.rect(x - 6, y + 10, 12, 7, HEL.d2);
    for (const dx of [-5, 2]) p.rect(x + dx, y + 12, 3, 2, f ? g.core : g.mid);
    block(p, x - 1, y + 9, 2, 9, STONE);
    for (let h = y + 20; h < 46; h += 7) rune(p, x - 1, h, h % 5, g.mid);
  }
  block(p, 22, 46, 20, 7, HEL);
  block(p, 20, 44, 24, 3, STONE);
  for (const x of [23, 39]) shard(p, x, 44, 5, 10, x < 32 ? -2 : 2, BONE);
  flame(p, 32, 43, 13, f ? 20 : 17, f ? -3 : 3, g.outer, g.mid, g.core);
  p.outline(OUTLINE);
  shine(p, 32, 37, g, f, 18);
  for (const x of [12, 52]) glowOn(p, x, 32, 10, g.light, f ? 0.22 : 0.14);
  return p;
}

function skull(p: Px, x: number, y: number): void {
  lump(p, x, y, 8, 7, BONE);
  p.rect(x + 2, y + 6, 4, 2, BONE.b).px(x + 3, y + 7, BONE.d2);
  for (const dx of [1, 5]) p.rect(x + dx, y + 3, 2, 2, OUTLINE);
}

// Dödsträdet. Crooked roots and bare forks hung with three ghost lanterns.
function tree(f: number): Px {
  const p = new Px(64, 64);
  const limb = (x: number, y: number, u: number, v: number, w: number) => {
    for (let i = 0; i < w; i++) {
      const col = i === 0 ? HEL.l2 : i === 1 ? HEL.l : i >= w - 2 ? HEL.d2 : HEL.b;
      p.line(x + i, y, u + i, v, col);
    }
  };
  lump(p, 6, 48, 52, 14, HEL);
  limb(24, 54, 29, 34, 13);
  limb(29, 34, 22, 18, 10);
  limb(22, 18, 31, 4, 6);
  limb(25, 16, 16, 7, 3);
  limb(31, 34, 48, 19, 7);
  limb(48, 19, 45, 5, 4);
  limb(50, 19, 59, 11, 3);
  limb(30, 34, 10, 26, 6);
  limb(10, 26, 4, 13, 4);
  limb(12, 26, 16, 16, 3);
  limb(32, 12, 40, 2, 2);
  for (const x of [3, 14, 24, 40, 54]) {
    limb(28, 44, x, 54, 6);
    limb(x, 54, x < 30 ? x - 2 : x + 3, 58, 4);
  }
  p.ellipse(30, 33, 8, 14, HEL.d2);
  flame(p, 34, 45, 6, 10, f ? 1 : -1, g.outer, g.mid, g.core);
  for (const [x, y] of [[10, 26], [22, 14], [52, 19]] as const) {
    p.rect(x, y, 1, 10, BONE.d);
    lump(p, x - 4, y + 9, 9, 11, HEL);
    p.ellipse(x - 2, y + 11, 5, 7, g.mid);
  }
  skull(p, 20, 51);
  p.outline(OUTLINE);
  for (const [x, y] of [[10, 40], [22, 28], [52, 33], [34, 41]] as const) shine(p, x, y, g, f, 10);
  return p;
}

export function drawKitHel(set: SetArt): void {
  set('landmark_hel_stones', [stones(0), stones(1)], 0, 0, true);
  set('landmark_hel_tree', [tree(0), tree(1)], 0, 0, true);
  const bones = new Px(16, 16);
  skull(bones, 4, 1);
  skull(bones, 1, 7);
  skull(bones, 7, 6);
  set('blocker_bonepile', [bones.outline(OUTLINE)]);

  const fire = (f: number) => brazier(f, g, (p) => {
    block(p, 2, 16, 12, 6, HEL);
    block(p, 1, 14, 14, 3, STONE);
    skull(p, 4, 14);
  });
  const fence = new Px(32, 20);
  for (const x of [2, 19]) {
    block(fence, x, 12, 11, 5, HEL);
    fence.line(x, 10, x + 10, 16, BONE.b).line(x, 16, x + 10, 10, BONE.l);
    skull(fence, x + 2, 8);
  }
  const remains = new Px(16, 16);
  remains.line(2, 13, 13, 9, BONE.l).line(2, 9, 13, 13, BONE.b);
  skull(remains, 3, 2);
  const urn = lump(new Px(16, 16), 1, 5, 11, 9, HEL);
  block(urn, 2, 4, 9, 2, GOLD);
  urn.line(8, 4, 5, 9, OUTLINE).line(5, 9, 8, 13, OUTLINE).rect(13, 11, 2, 3, HEL.l2);
  const candles = block(new Px(16, 16), 1, 11, 14, 3, HEL);
  for (const x of [3, 7, 11]) block(candles, x, x === 7 ? 3 : 7, 3, x === 7 ? 8 : 4, BONE);
  storyProps(set, 'hel', fire, fence, [remains, urn, candles], (f) => kneeling(f, HEL, (p) => {
    lump(p, 1, 1, 11, 6, HEL);
    p.rect(3, 6, 8, 4, HEL.d2).px(5, 7, g.mid).px(9, 7, g.mid);
    p.line(2, 4, 1, 12, HEL.l2).rect(12, 6 - f, 3, 3, g.mid);
  }));
}

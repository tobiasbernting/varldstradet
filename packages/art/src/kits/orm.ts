// Havsormens tempel · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, BONE, CORAL, GOLD, PEARL, SEA, WOOD, lump, rune, shard, twinkle } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[5]!;

// Ormens skalle. Twin swept horns, empty sockets and a pair of long fangs above the tide.
function skull(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, SEA, 52);
  for (const side of [-1, 1]) {
    const x = 32 + side * 16;
    shard(p, x, 24, 13, 22, side * 13, BONE);
    lump(p, x - 10, 18, 20, 19, BONE);
    shard(p, x, 34, 9, 14, side * 12, BONE);
  }
  lump(p, 11, 6, 42, 30, BONE);
  lump(p, 18, 21, 28, 19, BONE);
  p.ellipse(17, 35, 30, 17, SEA.d2);
  for (const side of [-1, 1]) {
    const x = 32 + side * 12;
    p.ellipse(x - 7, 17, 14, 12, BONE.d2).ellipse(x - 6, 18, 12, 10, OUTLINE);
    p.line(x - side * 6, 20, x + side * 6, 15, BONE.l2);
    p.rect(x - 3, 22, 6, 2, g.outer).rect(x - 1, 20, 2, 6, g.core);
    p.ellipse(30 + side * 4, 29, 4, 6, BONE.d2);
    for (let i = 0; i < 13; i++) {
      const w = 6 - Math.floor(i * 0.4);
      const u = x - Math.floor(w / 2) - side * Math.floor(i / 4);
      p.rect(u, 37 + i, w, 1, BONE.b).px(u, 37 + i, BONE.l2);
    }
    for (const dx of [2, 6]) block(p, 30 + side * dx, 37, 4, 6, BONE);
    // Staghorn coral growing up the sides of the plinth.
    const base = 32 + side * 23;
    for (const dx of [-5, 0, 5]) {
      const tip = dx ? 45 : 40;
      p.line(base, 53, base + dx, tip, CORAL.d).line(base - 1, 53, base + dx - 1, tip, CORAL.b);
      lump(p, base + dx - 2, tip - 1, 3, 3, CORAL);
    }
  }
  p.line(32, 7, 29, 11, BONE.d2).line(29, 11, 32, 13, BONE.d2).line(32, 13, 30, 17, BONE.d);
  for (const x of [12, 24, 36, 48]) rune(p, x, 58, x / 12, g.mid);
  p.outline(OUTLINE);
  for (const x of [20, 44]) shine(p, x, 23, g, f, 11);
  return p;
}

// Pärlhelgedomen. The shell's fluted fan opens behind a floating pearl.
function shrine(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, SEA, 56);
  for (let i = -4; i <= 4; i++) {
    const x = 32 + i * 6;
    const y = 8 + i * i;
    lump(p, x - 6, y - 6, 12, 14, CORAL);
    for (let k = 0; k < 39 - y; k++) {
      const u = x + Math.round((32 - x) * k / (39 - y));
      const w = 6 - Math.floor(4 * k / (39 - y));
      p.rect(u - w, y + k, w * 2, 1, CORAL.d).rect(u - w, y + k, w, 1, CORAL.b);
      p.px(u - w, y + k, CORAL.l);
    }
  }
  lump(p, 7, 36, 50, 18, CORAL);
  p.ellipse(9, 36, 46, 11, CORAL.l2).ellipse(13, 37, 38, 8, SEA.d2);
  for (let i = -3; i <= 3; i++) lump(p, 29 + i * 6, 47 - Math.floor(i * i / 2), 6, 6, GOLD);
  const y = 30 - f * 2;
  lump(p, 20, y - 12, 24, 24, SEA);
  lump(p, 21, y - 11, 22, 22, PEARL, 0.04);
  p.ellipse(24, y - 8, 7, 4, g.mid);
  p.outline(OUTLINE);
  shine(p, 27, y - 6, g, f, 21);
  for (const x of [8, 55]) twinkle(p, x, f ? 33 : 29, g.mid);
  return p;
}

export function drawKitOrm(set: SetArt): void {
  set('landmark_orm_skull', [skull(0), skull(1)], 0, 0, true);
  set('landmark_orm_shrine', [shrine(0), shrine(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    lump(p, 1, 14, 14, 8, CORAL);
    for (const x of [2, 8, 14]) shard(p, 8, 21, 4, 8, x - 8, CORAL);
    lump(p, 6, 17, 4, 4, PEARL);
  });
  // Driftwood and the remains of a fishing net.
  const fence = new Px(32, 20);
  block(fence, 2, 11, 27, 4, WOOD);
  for (const x of [4, 9, 14]) {
    fence.line(x, 10, x + 5, 16, BONE.b).line(x, 16, x + 5, 10, BONE.l);
  }
  lump(fence, 21, 9, 6, 6, CORAL);
  const anchor = block(new Px(16, 16), 7, 3, 3, 10, SEA);
  anchor.line(2, 8, 8, 13, SEA.l).line(8, 13, 14, 8, SEA.b).rect(4, 5, 9, 2, GOLD.b);
  const barrel = column(new Px(16, 16), 3, 4, 10, 10, WOOD);
  barrel.rect(3, 10, 10, 2, SEA.b).ellipse(3, 2, 10, 5, WOOD.l).ellipse(4, 3, 8, 3, WOOD.d2);
  const beads = new Px(16, 16);
  for (const [x, y] of [[1, 6], [5, 9], [10, 8], [9, 2]] as const) lump(beads, x, y, 4, 4, PEARL);
  storyProps(set, 'orm', fire, fence, [anchor, barrel, beads], (f) => kneeling(f, SEA, (p) => {
    lump(p, 2, 1, 10, 5, CORAL);
    p.rect(2, 4, 10, 2, CORAL.l).rect(1, 5, 2, 6, CORAL.b);
    p.px(3, 8, PEARL.l2);
  }));
}

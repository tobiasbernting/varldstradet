// Fenrisklyftan · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, BONE, GOLD, ICE, IRON, ROCK, SNOW, WOOD, lump, rune, shard, twinkle } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[7]!;

// Ulvstatyn. A sentinel of dark rock with a split frost-white ruff.
function wolf(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, ROCK, 56);
  block(p, 14, 43, 36, 12, IRON);
  for (const x of [18, 26, 34, 42]) rune(p, x, 49, x % 5, ICE.l);
  for (const side of [-1, 1]) {
    const x = 32 + side * 14;
    shard(p, x, 27, 16, 25, side * 8, ROCK);
    shard(p, x, 23, 9, 15, side * 5, IRON);
    for (let i = 0; i < 3; i++) {
      shard(p, x, 34 + i * 7, 16, 12, side * (14 - i * 3), ROCK);
    }
  }
  lump(p, 12, 12, 40, 33, ROCK);
  // Chevrons above the eyes, then scalloped cheeks tapering to the jaw.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const x = 32 + side * (4 + i);
      const y = 27 - Math.floor(i / 2);
      p.rect(x, y - 3, 1, 3, ROCK.l).rect(x, y, 1, 6, IRON.d2);
      if (i > 1 && i < 11) p.rect(x, y + 1, 1, 3, g.mid);
      const h = 16 - Math.floor(i / 2) - (i % 5);
      p.rect(x, y + 6, 1, h, i < 8 ? SNOW.d : ROCK.l2).px(x, y + 6, SNOW.l);
    }
  }
  shard(p, 32, 38, 13, 23, 0, ROCK);
  lump(p, 23, 33, 18, 13, SNOW);
  lump(p, 26, 33, 12, 8, IRON);
  p.line(32, 39, 32, 43, OUTLINE).line(32, 43, 26, 41, OUTLINE).line(32, 43, 38, 41, OUTLINE);
  p.outline(OUTLINE);
  for (const x of [22, 42]) shine(p, x, 26, g, f, 11);
  return p;
}

// Gleipners ankare. Links lead from both sides of the cleft into the golden shackle.
function anchor(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, ROCK, 54);
  for (const x of [14, 50]) shard(p, x, 53, 12, 25, x < 32 ? -5 : 5, ROCK);
  column(p, 21, 28, 22, 26, ROCK);
  block(p, 17, 26, 30, 7, IRON);
  block(p, 19, 47, 26, 5, GOLD);
  for (const x of [26, 31, 36]) rune(p, x, 39, x % 4, g.mid);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 32 + side * (27 - i * 5);
      const y = 9 + i * 4;
      p.ellipse(x - 4, y - 4, 8, 9, IRON.d2).ellipse(x - 3, y - 4, 6, 7, IRON.l2);
      p.ellipse(x - 2, y - 2, 4, 4, IRON.d2).line(x, y, x - side * 5, y + 4, IRON.l);
    }
  }
  p.ellipse(17, 4, 30, 30, GOLD.d2).ellipse(18, 4, 28, 27, GOLD.b);
  p.ellipse(20, 5, 24, 24, GOLD.l).ellipse(22, 8, 20, 21, GOLD.d2);
  p.ellipse(23, 10, 18, 17, IRON.d2);
  shard(p, 32, 22, 8, 10, 0, ICE);
  block(p, 26, 27, 12, 9, GOLD);
  p.rect(30, 29, 4, 5, ICE.d);
  p.outline(OUTLINE);
  shine(p, 32, 18, g, f, 16);
  twinkle(p, f ? 20 : 41, f ? 14 : 9, GOLD.l2);
  return p;
}

export function drawKitFenrir(set: SetArt): void {
  set('landmark_fenrir_wolf', [wolf(0), wolf(1)], 0, 0, true);
  set('landmark_fenrir_anchor', [anchor(0), anchor(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    block(p, 4, 17, 8, 6, ROCK);
    block(p, 2, 14, 12, 4, IRON);
    for (const x of [3, 12]) shard(p, x, 17, 3, 7, x < 8 ? -1 : 1, BONE);
  });
  // A slack bridge chain hanging from two snapped posts.
  const fence = new Px(32, 20);
  for (const x of [2, 24]) {
    block(fence, x, 8, 6, 10, WOOD);
    block(fence, x, 11, 6, 3, IRON);
    lump(fence, x - 1, 6, 8, 4, SNOW);
  }
  for (let i = 0; i < 6; i++) {
    const y = 14 - Math.floor(Math.abs(2.5 - i));
    fence.box(5 + i * 4, y, 5, 4, IRON.l2).rect(5 + i * 4, y + 3, 5, 1, IRON.b);
  }
  const link = new Px(16, 16).ellipse(2, 3, 12, 10, IRON.l).ellipse(4, 5, 8, 6, IRON.d2);
  link.clear(5, 6, 6, 4).clear(10, 2, 4, 5).rect(9, 3, 2, 2, GOLD.b);
  const fang = shard(new Px(16, 16), 5, 12, 7, 10, 7, BONE);
  block(fang, 2, 10, 7, 4, GOLD);
  const boot = block(new Px(16, 16), 3, 4, 6, 9, WOOD);
  block(boot, 3, 10, 11, 4, WOOD);
  lump(boot, 2, 2, 8, 5, ROCK);
  storyProps(set, 'fenrir', fire, fence, [link, fang, boot], (f) => kneeling(f, ROCK, (p) => {
    for (const x of [4, 10]) shard(p, x, 5, 5, 4, x < 7 ? -1 : 1, ROCK);
    lump(p, 1, 2, 11, 5, ROCK);
    p.rect(5, 5, 3, 2, IRON.d2).rect(2, 10, 8, 2, ICE.l);
    shard(p, 10, 18, 5, 6, 2, ICE);
  }));
}

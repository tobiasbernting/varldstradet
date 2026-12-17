// Frostjättens borg · plan 6.5
import { OUTLINE, Px } from '../px.ts';
import { block, column, plinth, type SetArt } from '../dungeonkit.ts';
import { GLOW, BONE, GOLD, ICE, IRON, ROCK, SNOW, WOOD, lump, shard } from '../saga.ts';
import { brazier, kneeling, shine, storyProps } from './common.ts';

const g = GLOW[1]!;

// Den frusna jätten. A sleeping giant locked into the glacier, beard and all.
function giant(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, ROCK);
  for (const side of [-1, 1]) {
    shard(p, 32 + side * 16, 51, 15, 47, side * 9, ICE);
    lump(p, 19 + side * 14, 33, 26, 19, ROCK);
  }
  lump(p, 14, 6, 36, 36, ICE);
  for (let i = -3; i <= 3; i++) {
    shard(p, 32 + i * 4, 33, 6, 14, i, SNOW);
    const h = 20 - 3 * Math.abs(i);
    column(p, 30 + i * 4, 32, 5, h, SNOW);
    p.rect(31 + i * 4, 32 + h, 2, 2, ICE.l);
  }
  lump(p, 13, 5, 38, 21, ROCK);
  block(p, 13, 17, 38, 5, IRON);
  block(p, 30, 4, 4, 18, GOLD);
  for (const x of [19, 36]) {
    p.rect(x, 23, 9, 4, ICE.d2).rect(x + 1, 24, 7, 2, g.core);
    p.rect(x - 1, 22, 11, 1, SNOW.l);
  }
  lump(p, 27, 22, 10, 12, ICE);
  p.rect(28, 35, 8, 2, ICE.d2);
  for (const side of [-1, 1]) {
    shard(p, 32 + side * 21, 54, 15, 26, side * 5, ICE);
    shard(p, 32 + side * 15, 57, 8, 17, -side * 3, ICE);
  }
  p.outline(OUTLINE);
  for (const x of [23, 40]) shine(p, x, 25, g, f, 10);
  return p;
}

// Isjättens hjärta. The pulse runs from the centre into the facets.
function heart(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, ROCK, 46);
  for (const side of [-1, 1]) {
    shard(p, 32 + side * 13, 52, 13, 30, side * 13, ICE);
    shard(p, 32 + side * 6, 53, 10, 20, side * 5, SNOW);
  }
  for (let y = 0; y < 41; y++) {
    const half = y < 10 ? 13 + y : y < 18 ? 23 : 41 - y;
    const gap = Math.max(0, 9 - y);
    for (let x = -half; x < half; x++) {
      const d = Math.abs(x + 0.5);
      if (d < gap) continue;
      const edge = d > half - 2 || d < gap + 2;
      const c = edge ? ICE.d2 : y < 4 || (x < -13 && y < 13) ? SNOW.l : d < (41 - y) * 0.32 ? ICE.l : x < 0 ? ICE.b : ICE.d;
      p.px(32 + x, y + 4, c);
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    p.line(32, 23, 32 + Math.round(12 * Math.sin(a)), 23 + Math.round(12 * Math.cos(a)), f ? g.core : g.mid);
  }
  p.outline(OUTLINE);
  shine(p, 32, 23, g, f, 22);
  return p;
}

export function drawKitFrost(set: SetArt): void {
  set('landmark_frost_giant', [giant(0), giant(1)], 0, 0, true);
  set('landmark_frost_heart', [heart(0), heart(1)], 0, 0, true);
  const fire = (f: number) => brazier(f, g, (p) => {
    for (const x of [4, 8, 12]) shard(p, x, 21, 5, 10, x - 8, ICE);
    block(p, 2, 15, 12, 3, IRON);
  });
  const fence = new Px(32, 20);
  block(fence, 2, 11, 28, 5, WOOD);
  for (const x of [3, 21]) lump(fence, x, 8, 9, 6, SNOW);
  const bow = new Px(16, 16).line(2, 12, 12, 2, BONE.b);
  bow.line(2, 12, 10, 11, WOOD.b).line(10, 11, 12, 2, WOOD.d);
  const hide = lump(new Px(16, 16), 1, 5, 14, 9, ROCK).rect(4, 7, 7, 2, SNOW.b);
  const axe = block(new Px(16, 16), 6, 3, 3, 12, WOOD);
  block(axe, 3, 3, 10, 5, IRON).rect(12, 2, 2, 7, ICE.l);
  storyProps(set, 'frost', fire, fence, [bow, hide, axe], (f) => kneeling(f, ICE, (p) => {
    lump(p, 1, 1, 11, 5, ROCK);
    p.rect(2, 4, 10, 2, SNOW.b);
    shard(p, 3, 18, 5, 7, -1, ICE);
  }));
}

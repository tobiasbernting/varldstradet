// Draugkryptan. A broken crown and green grave lights mark the king's hall.
import { bevel, block, column, plinth, shadow, type SetArt } from '../dungeonkit.ts';
import { OUTLINE, Px } from '../px.ts';
import { BONE, CRYPT, GLOW, GOLD, IRON, ROCK, STONE, WOOD, flame, glowOn, halo, lump, pal, rune } from '../saga.ts';

const grave = GLOW[0]!;
const cloak = pal('#341826', '#582338', '#8e3442', '#b94f4d', '#df8061');

function graveFire(p: Px, x: number, y: number, f: number): void {
  flame(p, x, y, 9, f ? 13 : 11, f ? 2 : -2, grave.outer, grave.mid, grave.core);
  glowOn(p, x, y - 4, 10, grave.light, 0.22);
  halo(p, x, y - 4, 13, grave.outer, f ? 0.32 : 0.22);
}

function throne(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, CRYPT);
  // High back, faded velvet and a runner down the steps.
  block(p, 14, 11, 36, 42, CRYPT);
  block(p, 19, 15, 26, 29, cloak);
  for (const x of [21, 41]) p.rect(x, 16, 2, 24, cloak.d);
  block(p, 16, 39, 32, 13, CRYPT);
  block(p, 19, 38, 26, 6, cloak);
  block(p, 23, 45, 18, 19, cloak);
  for (const x of [24, 39]) p.rect(x, 45, 1, 19, GOLD.b);
  for (const y of [52, 57]) p.rect(23, y, 18, 2, cloak.l).rect(23, y + 2, 18, 1, cloak.d);
  for (const x of [9, 45]) {
    column(p, x + 1, 10, 8, 28, CRYPT);
    block(p, x, 8, 10, 4, GOLD);
    for (const y of [15, 22, 29]) rune(p, x + 3, y, y % 5, BONE.b);
    block(p, x - 1, 36, 12, 17, CRYPT);
    block(p, x - 2, 34, 14, 5, GOLD);
    rune(p, x + 3, 43, 4, grave.mid);
  }
  // The crowned skull looks down on the empty seat.
  lump(p, 23, 9, 18, 15, BONE);
  block(p, 28, 21, 8, 5, BONE);
  for (const x of [29, 32, 34]) p.rect(x, 23, 1, 3, BONE.d2);
  p.rect(31, 19, 2, 2, BONE.d2);
  for (const x of [26, 34]) p.ellipse(x, 15, 5, 5, OUTLINE).rect(x + 1, 17, 3, 1, grave.mid);
  bevel(p, 21, 1, [
    '..........##..........',
    '##.......####.......##',
    '###..##..####..##..###',
    '.###.###########..###.',
    '.####################.',
    '..##################..',
    '..##################..',
    '..##################..',
    '..##################..',
  ], GOLD);
  p.rect(30, 5, 4, 4, cloak.b).px(31, 5, cloak.l2);
  p.outline(OUTLINE);
  for (const x of [14, 50]) graveFire(p, x, 34, f);
  shadow(p, 32, 61, 62, 6);
  return p;
}

function guardian(f: number): Px {
  const p = new Px(64, 64);
  plinth(p, CRYPT, 56);
  // A stone sentinel stands with both hands on the pommel.
  for (const x of [16, 36]) {
    column(p, x, 34, 12, 17, CRYPT);
    block(p, x - 1, 47, 14, 5, CRYPT);
  }
  block(p, 16, 19, 32, 20, CRYPT);
  for (const y of [29, 34, 39]) block(p, 15, y, 34, 5, CRYPT, y);
  for (const side of [-1, 1]) {
    const x = 32 + side * 19;
    column(p, x - 6, 20, 12, 19, CRYPT);
    lump(p, x - 9, 15, 18, 13, STONE);
    rune(p, x - 2, 19, 3, grave.mid);
    block(p, x - 7, 29, 14, 8, CRYPT);
    // Swept stone wings on the helm.
    for (let i = 0; i < 10; i++) {
      const h = 2 + Math.floor(i * 0.7);
      const u = 32 + side * (19 - i);
      p.rect(u, 2 + i, 1, h, CRYPT.b).px(u, 2 + i, STONE.l2).px(u, 1 + i + h, CRYPT.d);
    }
  }
  lump(p, 20, 2, 24, 21, STONE);
  block(p, 20, 11, 24, 4, STONE);
  p.rect(23, 15, 18, 7, OUTLINE);
  for (const x of [25, 34]) p.rect(x, 16, 5, 2, f ? grave.core : grave.mid);
  for (const x of [21, 38]) block(p, x, 18, 5, 8, CRYPT);
  block(p, 30, 3, 4, 18, IRON);
  // Double-edged sword with a luminous fuller.
  block(p, 28, 35, 8, 18, IRON);
  p.rect(29, 36, 2, 16, BONE.l).rect(31, 37, 2, 15, f ? grave.mid : grave.outer);
  block(p, 17, 33, 30, 4, GOLD);
  for (const x of [21, 33]) {
    block(p, x, 26, 10, 8, STONE);
    for (const i of [2, 5, 8]) p.rect(x + i, 29, 1, 5, CRYPT.d2);
  }
  lump(p, 28, 24, 8, 9, GOLD);
  p.rect(30, 26, 4, 4, grave.mid).rect(31, 26, 2, 3, grave.core);
  for (let i = 0; i < 7; i++) rune(p, 12 + i * 6, 58, i, BONE.b);
  p.outline(OUTLINE);
  glowOn(p, 32, 16, 12, grave.light, f ? 0.35 : 0.18);
  halo(p, 32, 28, 17, grave.outer, f ? 0.33 : 0.2);
  shadow(p, 32, 61, 64, 6);
  return p;
}

function fire(f: number): Px {
  const p = new Px(16, 24);
  block(p, 3, 19, 10, 4, CRYPT);
  block(p, 5, 15, 6, 5, GOLD);
  block(p, 1, 14, 14, 3, IRON);
  p.outline(OUTLINE);
  graveFire(p, 8, 14, f);
  return p;
}

function barricade(): Px {
  // Fallen bier with a gap in the middle. Keep the broken ends low.
  const p = new Px(32, 20);
  for (const x of [2, 20]) {
    block(p, x, 11, 10, 6, WOOD);
    block(p, x + 3, 10, 3, 8, IRON);
    p.px(x + 4, 13, GOLD.l);
  }
  p.rect(12, 12, 4, 1, WOOD.l).rect(12, 14, 2, 2, WOOD.b).rect(17, 15, 3, 1, WOOD.l);
  p.line(5, 10, 10, 7, BONE.b).line(6, 7, 11, 10, BONE.l);
  return p.outline(OUTLINE);
}

function wreck(v: number): Px {
  const p = new Px(16, 16);
  if (v === 0) {
    // Split round shield.
    lump(p, 1, 3, 14, 11, cloak);
    lump(p, 5, 5, 6, 6, IRON);
    p.line(10, 3, 8, 6, OUTLINE).line(8, 6, 11, 9, OUTLINE).line(11, 9, 9, 13, OUTLINE);
  } else if (v === 1) {
    // Robbed grave, bones and loose coins.
    p.line(2, 13, 13, 8, BONE.b).line(2, 8, 12, 13, BONE.l);
    lump(p, 3, 2, 8, 7, BONE);
    p.rect(4, 5, 2, 2, OUTLINE).rect(8, 5, 2, 2, OUTLINE).rect(6, 8, 2, 2, BONE.b);
    p.rect(12, 4, 2, 2, GOLD.b).px(12, 4, GOLD.l2);
  } else {
    // Sword snapped at the guard.
    block(p, 2, 4, 7, 4, IRON);
    p.rect(9, 5, 1, 2, IRON.l).rect(1, 5, 1, 2, IRON.l);
    p.rect(6, 10, 9, 2, WOOD.l).rect(9, 8, 2, 6, GOLD.b).rect(5, 9, 4, 3, IRON.l2);
  }
  return p.outline(OUTLINE);
}

function survivor(f: number): Px {
  // A wounded tomb raider in the king's colours, signalling with a lantern.
  const p = new Px(16, 20);
  lump(p, 1, 9, 11, 10, cloak);
  lump(p, 1, 1, 10, 10, cloak);
  p.rect(3, 5, 7, 4, '#eab48a').px(5, 6, OUTLINE).px(8, 6, OUTLINE);
  p.rect(3, 3, 7, 2, BONE.l).px(4, 4, cloak.b);
  p.line(4, 11, 8, 15, BONE.b).rect(7, 14, 3, 2, '#eab48a');
  p.line(9, 12, 13, 9 - f, cloak.l).rect(12, 8 - f, 2, 2, GOLD.d);
  block(p, 11, 10 - f, 4, 6, GOLD);
  p.rect(12, 11 - f, 2, 4, GOLD.l2).outline(OUTLINE);
  return halo(p, 13, 12 - f, 6, GOLD.b, 0.25);
}

function pillar(): Px {
  const p = new Px(16, 16);
  column(p, 4, 4, 8, 9, CRYPT);
  block(p, 1, 1, 14, 4, CRYPT);
  block(p, 1, 12, 14, 3, CRYPT);
  rune(p, 6, 6, 4, BONE.l);
  return p.outline(OUTLINE);
}

// Also used by Svartalfheims gruvor and Fenrisklyftan.
function rockfall(): Px {
  const p = new Px(32, 32);
  lump(p, 5, 2, 17, 20, ROCK, 0.4, 1);
  lump(p, 17, 8, 13, 16, ROCK, 0.45, 2);
  lump(p, 1, 15, 14, 13, ROCK, 0.35, 3);
  lump(p, 12, 17, 13, 13, ROCK, 0.4, 4);
  lump(p, 24, 23, 7, 5, ROCK);
  p.line(13, 4, 10, 9, ROCK.d2).line(10, 9, 13, 12, ROCK.d);
  return p.outline(OUTLINE);
}

export function drawKitDraug(set: SetArt): void {
  set('landmark_draug_throne', [throne(0), throne(1)], 0, 0, true);
  set('landmark_draug_guardian', [guardian(0), guardian(1)], 0, 0, true);
  set('prop_fire_draug', [fire(0), fire(1)], 0, -8, true);
  set('prop_barricade_draug', [barricade()], 0, -4);
  set('prop_wreck_draug', [wreck(0), wreck(1), wreck(2)]);
  set('prop_survivor_draug', [survivor(0), survivor(1)], 0, -4, true);
  set('blocker_pillar', [pillar()]);
  set('blocker_rockfall', [rockfall()]);
}

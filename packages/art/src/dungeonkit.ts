// Sagan om Världsträdet: the dungeon kits' landmarks and story props (plans/06-dungeon-layouts.md, 6.4 and 6.5).
//   landmark_base_<dungeonId>  one 4×4-tile (64×64) blocking landmark per chapter, for the base kits
//   landmark_surt_forge / landmark_surt_giant  Surts smedja's two own landmarks (Stora ässjan, Smedjejätten)
//   prop_fire, prop_barricade, prop_wreck, prop_survivor  the story props
// Same hand as saga.ts: light from the top-left, the saga palettes, a dark outline, glow after the outline. Every
// landmark is lighter than the dark floor it stands on, has its own outline and a light of its own (a glow or a
// glint), so it reads without colour too. The landmarks cover exactly their 4×4 tiles: draw them at the top-left
// tile with offset 0, 0. Nothing references these keys yet.
import { Px, shade } from './px.ts';
import { OUTLINE } from './px.ts';
import {
  ALV_LEAF, BARK, BASALT, BONE, CORAL, CRYPT, DWARF, EMBER, FROSTW, GLOW, GOLD, HEL, ICE, IRON, MOSS, OBSIDIAN, PEARL, RAINBOW, ROCK, SEA, SHROOM, SNOW, STONE, WOOD,
  flame, glowOn, grain, halo, light, lump, paint, pal, rune, shard, tone, twinkle, type Pal,
} from './saga.ts';

export type SetArt = (kind: string, frames: Px[], ox?: number, oy?: number, animated?: boolean) => void;

const n = <T>(count: number, f: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => f(i));

/** The nine run dungeons' ids, in the order of their looks. */
export const KIT_DUNGEONS = ['draug', 'frost', 'surt', 'hel', 'dvarg', 'orm', 'alv', 'fenrir', 'loke'] as const;

/** A shaded, grainy block of stone (or timber): light edges on the top and left, dark on the right and bottom. */
export function block(p: Px, x: number, y: number, w: number, h: number, c: Pal, salt = 0, rough = 0.5): Px {
  return paint(p, x, y, w, h, (px, py) => {
    const u = px - x;
    const v = py - y;
    if (v === 0) return c.l2;
    if (u === 0) return c.l;
    if (v === h - 1) return c.d2;
    if (u === w - 1) return c.d;
    return tone(c, 0.55 + rough * grain(px, py, salt) + (u < 3 ? 0.1 : 0) - (u > w - 4 ? 0.12 : 0) - (v > h - 3 ? 0.1 : 0));
  });
}

/** A round pillar: lit on the left, dark on the right, `w` wide from x. */
export function column(p: Px, x: number, y: number, w: number, h: number, c: Pal, salt = 0): Px {
  return paint(p, x, y, w, h, (px, py) => {
    const u = (px + 0.5 - x) / w;
    return tone(c, 0.95 - u * 0.9 + 0.35 * grain(px, py, salt));
  });
}


/** A thick limb or beam from (x0, y0) to (x1, y1), `w` wide, lit on its upper left. */
function thick(p: Px, x0: number, y0: number, x1: number, y1: number, w: number, c: Pal): Px {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
  const at = (dx: number, dy: number, ww: number, col: string) => {
    for (let i = 0; i <= steps; i++) {
      const x = x0 + ((x1 - x0) * i) / steps;
      const y = y0 + ((y1 - y0) * i) / steps;
      p.rect(Math.round(x - ww / 2 + dx), Math.round(y - ww / 2 + dy), ww, ww, col);
    }
  };
  at(0, 0, w, c.d);
  at(-0.5, -0.5, Math.max(1, w - 1), c.b);
  if (w > 3) at(-1, -1, w - 3, c.l);
  return p;
}

/** Draws an ASCII shape (# = material) and bevels it: light on its top and left edges, dark on the bottom and right. */
export function bevel(p: Px, x0: number, y0: number, rows: string[], c: Pal, salt = 0): Px {
  const at = (x: number, y: number) => rows[y]?.[x] === '#';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!at(x, y)) continue;
      const col = !at(x, y - 1) ? c.l2 : !at(x - 1, y) ? c.l : !at(x, y + 1) ? c.d2 : !at(x + 1, y) ? c.d : tone(c, 0.5 + 0.5 * grain(x0 + x, y0 + y, salt));
      p.px(x0 + x, y0 + y, col);
    }
  });
  return p;
}

/** Two or three stepped slabs for a landmark's foot (in the stone `c`): centred on 32, ending on row 63. */
export function plinth(p: Px, c: Pal, wide = 52, salt = 0): void {
  const x0 = Math.round(32 - wide / 2);
  block(p, x0 + 4, 52, wide - 8, 6, c, salt + 1);
  block(p, x0, 57, wide, 7, c, salt + 2);
}

/** A soft dark pool under a landmark (drawn after the outline, so it has none). */
export function shadow(p: Px, cx: number, cy: number, w: number, h: number): void {
  const d = p.ctx.getImageData(0, 0, p.w, p.h);
  const solid = (x: number, y: number) => d.data[(y * p.w + x) * 4 + 3]! > 0;
  for (let y = Math.floor(cy - h / 2); y < cy + h / 2; y++)
    for (let x = Math.floor(cx - w / 2); x < cx + w / 2; x++) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h || solid(x, y)) continue;
      const dx = (x + 0.5 - cx) / (w / 2);
      const dy = (y + 0.5 - cy) / (h / 2);
      if (dx * dx + dy * dy <= 1) p.px(x, y, 'rgba(8,6,10,0.55)');
    }
}

/** Little four-point glints scattered over a lit thing (after the outline). */
const glints = (p: Px, pts: [number, number][], c: string, f: number): void => {
  pts.forEach(([x, y], i) => {
    if ((i + f) % 2 === 0) twinkle(p, x, y, c, '#ffffff');
  });
};

// ---------------------------------------------------------------------------
// The nine base landmarks (64×64, blocking, 4×4 tiles)
// ---------------------------------------------------------------------------

/** Draugkryptan: the Gravväktaren, a tall rune-carved obelisk of crypt stone with a moss foot and a ghost-green light. */
function baseDraug(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[0]!;
  plinth(p, CRYPT, 54, 3);
  // the obelisk: a long shaft narrowing to a pyramid tip
  paint(p, 20, 2, 24, 52, (x, y) => {
    const half = y < 14 ? 2 + (y - 2) * 0.55 : 9 + (y - 14) * 0.06;
    const u = (x + 0.5 - 32) / half;
    if (Math.abs(u) > 1) return null;
    if (y < 14 && Math.abs(u) > 0.92) return CRYPT.d2;
    return tone(CRYPT, 0.88 - (u + 1) * 0.45 + 0.3 * grain(x, y, 17) - (y > 40 ? 0.12 : 0));
  });
  // a mason's courses of joints
  for (const y of [18, 27, 36, 45]) p.rect(24, y, 16, 1, CRYPT.d);
  p.rect(28, 19, 1, 8, CRYPT.d).rect(36, 28, 1, 8, CRYPT.d).rect(31, 37, 1, 8, CRYPT.d);
  // moss climbing the foot
  for (let i = 0; i < 18; i++) p.px(14 + ((i * 7) % 38), 55 + (i % 3), i % 2 ? MOSS.b : MOSS.l);
  p.rect(20, 50, 9, 3, MOSS.b).rect(21, 50, 5, 1, MOSS.l).rect(36, 51, 7, 2, MOSS.d);
  // the carved watcher's eye with a column of runes under it
  p.outline(OUTLINE);
  p.ellipse(27, 8, 10, 7, CRYPT.d2);
  p.rect(28, 10, 8, 3, g.mid).rect(30, 9, 4, 5, g.mid).rect(31, 10, 2, 3, g.core).px(32, 11, '#ffffff');
  [0, 1, 2].forEach((i) => rune(p, 29 + (i % 2) * 2, 21 + i * 9, i + 1, f ? g.mid : g.outer));
  glowOn(p, 32, 12, 14, g.light, f ? 0.3 : 0.2);
  halo(p, 32, 11, 26, g.outer, f ? 0.2 : 0.13);
  shadow(p, 32, 62, 56, 6);
  return p;
}

/** Frostjättens borg: a frozen cluster of ice crystals on a snowy stone foot. */
function baseFrost(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[1]!;
  block(p, 8, 54, 48, 9, STONE, 5);
  p.rect(8, 54, 48, 2, SNOW.b).rect(10, 54, 22, 1, SNOW.l2);
  // snow drifts on the foot
  lump(p, 6, 51, 22, 9, SNOW, 0.1, 2, 0.4);
  lump(p, 38, 53, 20, 8, SNOW, 0.1, 4, 0.4);
  // the crystals, tall one in the middle
  shard(p, 32, 56, 17, 54, -3, ICE);
  shard(p, 17, 57, 12, 33, -5, ICE);
  shard(p, 47, 57, 13, 38, 5, ICE);
  shard(p, 25, 58, 9, 24, 1, ICE);
  shard(p, 40, 58, 8, 20, -1, ICE);
  p.outline(OUTLINE);
  // facets: a bright vein and a dark flank
  p.line(30, 10, 28, 40, ICE.l2).line(31, 12, 30, 38, FROSTW).line(37, 16, 38, 46, ICE.d);
  p.line(15, 28, 14, 48, ICE.l2).line(51, 24, 52, 50, ICE.d);
  glowOn(p, 32, 30, 22, g.light, f ? 0.22 : 0.14);
  halo(p, 32, 30, 30, g.outer, f ? 0.18 : 0.12);
  glints(p, [[30, 6], [14, 26], [49, 22], [22, 38], [42, 36]], g.light, f);
  shadow(p, 32, 62, 56, 5);
  return p;
}

/** Surts smedja (base): a giant anvil altar of forge iron on a black stone block, a glowing sword blank on top. */
function baseSurt(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[2]!;
  plinth(p, BASALT, 56, 11);
  // brighter basalt rim so the block parts from the floor
  p.rect(8, 57, 48, 1, BASALT.l).rect(12, 52, 40, 1, BASALT.l);
  // the anvil: face, horn, waist, foot
  paint(p, 4, 20, 56, 32, (x, y) => {
    if (y < 20) return null;
    if (y <= 32) {
      const horn = x < 18 ? (y >= 24 && x > 4 + (y - 24) * -1.0 - 0 ? y > 24 - (x - 4) * 0.35 : false) : true;
      if (x < 4 || x > 55 || !horn) return null;
      if (x >= 52 && y > 27 + (x - 52) * 0.6) return null;
      return y <= 21 ? IRON.l2 : y <= 23 ? IRON.l : y < 31 ? tone(IRON, 0.5 + 0.3 * grain(x, y, 5)) : IRON.d;
    }
    if (y <= 42) return x >= 22 && x <= 42 ? (x < 26 ? IRON.b : x > 38 ? IRON.d2 : IRON.d) : null;
    return x >= 14 && x <= 50 ? (y === 43 ? IRON.l : y > 49 ? IRON.d2 : x < 20 ? IRON.b : IRON.d) : null;
  });
  p.rect(14, 43, 37, 1, IRON.l2);
  // rivets and a rune band on the waist
  for (const x of [26, 31, 36]) p.px(x, 37, IRON.l2);
  p.outline(OUTLINE);
  // the blank glowing on its face, cooling at the tip
  p.rect(16, 17, 32, 3, EMBER.m).rect(16, 17, 32, 1, EMBER.h).rect(44, 17, 4, 3, EMBER.d).rect(20, 18, 14, 1, EMBER.hot);
  p.rect(14, 18, 2, 2, IRON.b).rect(10, 18, 4, 2, IRON.d);
  for (const [x, y] of [[20, 12], [30, 9], [38, 13]] as [number, number][]) flame(p, x, 17, 5, 5 + ((x + f * 3) % 4), f ? 0.8 : -0.8, g.outer, g.mid, g.core);
  glowOn(p, 30, 20, 22, g.light, f ? 0.26 : 0.18);
  halo(p, 30, 14, 28, g.outer, f ? 0.22 : 0.15);
  glints(p, [[24, 6], [36, 4], [44, 9]], '#ffd27a', f);
  shadow(p, 32, 63, 58, 4);
  return p;
}

/** Helheim: a bone altar, a great arch of ribs over a slab, a smiling skull on it, pale ghost light. */
function baseHel(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[3]!;
  block(p, 6, 54, 52, 9, HEL, 8);
  p.rect(6, 54, 52, 1, HEL.l2);
  // the rib arch: two great tusks of bone rising out of the floor and curving in over the altar
  for (const dir of [-1, 1]) {
    for (let a = 0; a <= 1.3; a += 0.01) {
      const x = 32 + dir * 23 * Math.cos(a);
      const y = 54 - 48 * Math.sin(a);
      const w = a > 1.0 ? 3 : 5;
      p.rect(Math.round(x - w / 2), Math.round(y), w, 2, a > 1.0 ? BONE.l : BONE.b);
      p.px(Math.round(dir < 0 ? x - w / 2 : x - w / 2 + 1), Math.round(y), BONE.l2);
      p.px(Math.round(dir < 0 ? x + w / 2 - 1 : x + w / 2), Math.round(y) + 1, BONE.d);
    }
  }
  // the slab and the skull
  block(p, 14, 42, 36, 12, BONE, 9, 0.4);
  p.rect(14, 42, 36, 2, BONE.l2).rect(14, 52, 36, 2, BONE.d);
  lump(p, 22, 22, 20, 19, BONE, 0.15, 33, 0.35);
  p.rect(26, 29, 4, 5, '#14121a').rect(34, 29, 4, 5, '#14121a').rect(31, 34, 2, 2, BONE.d);
  p.rect(26, 38, 12, 2, BONE.d).px(28, 38, '#14121a').px(31, 38, '#14121a').px(34, 38, '#14121a').px(37, 38, '#14121a');
  // little skulls heaped on the floor beside it
  lump(p, 8, 46, 8, 8, BONE, 0.2, 5, 0.3);
  lump(p, 48, 46, 8, 8, BONE, 0.2, 6, 0.3);
  p.px(10, 49, '#14121a').px(13, 49, '#14121a').px(50, 49, '#14121a').px(53, 49, '#14121a');
  p.outline(OUTLINE);
  // ghost fire in the skull's eyes, and a wisp between the tusks' tips
  p.rect(27, 30, 2, 3, f ? g.core : g.mid).rect(35, 30, 2, 3, f ? g.core : g.mid);
  flame(p, 32, 20, 6, f ? 14 : 12, f ? 1 : -1, g.outer, g.mid, g.core);
  glowOn(p, 32, 30, 16, g.light, 0.18);
  halo(p, 32, 20, 28, g.outer, f ? 0.2 : 0.13);
  shadow(p, 32, 62, 56, 5);
  return p;
}

/** Svartalfheims gruvor: a mine head-frame of heavy timber with a pulley wheel, a hanging lamp and an ore heap. */
function baseDvarg(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[4]!;
  block(p, 4, 56, 56, 7, DWARF, 12);
  // two stout posts with braces and a crossbeam
  const post = (x: number) => {
    column(p, x, 8, 7, 51, WOOD, x);
    p.rect(x - 2, 56, 11, 3, WOOD.d).rect(x - 2, 56, 11, 1, WOOD.b);
  };
  post(10);
  post(47);
  block(p, 6, 6, 52, 7, WOOD, 21, 0.4);
  p.line(17, 14, 24, 8, WOOD.d).line(18, 15, 25, 9, WOOD.b).line(47, 14, 40, 8, WOOD.d).line(46, 15, 39, 9, WOOD.b);
  p.line(17, 56, 26, 44, WOOD.d).line(18, 56, 27, 44, WOOD.b).line(47, 56, 38, 44, WOOD.d).line(46, 56, 37, 44, WOOD.b);
  // the winding wheel hung on the beam, a rope with a bucket
  paint(p, 21, 13, 22, 22, (x, y) => { const r = Math.hypot(x + 0.5 - 32, y + 0.5 - 24); return r > 10.5 || r < 7.5 ? null : r > 9 ? IRON.d : IRON.b; });
  for (let a = 0; a < 8; a++) p.line(32, 24, Math.round(32 + Math.cos(a * 0.785) * 9), Math.round(24 + Math.sin(a * 0.785) * 9), IRON.b);
  p.circle(32, 24, 2, IRON.l);
  p.line(32, 33, 32, 41, WOOD.l);
  block(p, 28, 41, 8, 6, WOOD, 33, 0.4);
  p.rect(28, 41, 8, 1, IRON.l).rect(28, 46, 8, 1, IRON.d);
  // the ore heap with gold in it
  lump(p, 6, 46, 20, 12, DWARF, 0.4, 14, 0.2);
  lump(p, 40, 49, 18, 9, DWARF, 0.4, 15, 0.2);
  for (const [x, y] of [[11, 50], [18, 52], [44, 53], [50, 55], [22, 55]] as [number, number][]) p.rect(x, y, 2, 2, GOLD.b).px(x, y, GOLD.l2);
  p.outline(OUTLINE);
  // the lamp on a hook under the beam
  p.rect(14, 14, 1, 3, IRON.l).rect(12, 17, 5, 1, IRON.b).rect(12, 18, 5, 5, '#ffcc5a').rect(12, 18, 1, 5, GOLD.d).rect(16, 18, 1, 5, GOLD.d).rect(12, 23, 5, 1, GOLD.d2);
  flame(p, 14, 21, 3, f ? 4 : 3, f ? 0.5 : -0.5, g.outer, g.mid, g.core);
  glowOn(p, 14, 20, 10, g.light, f ? 0.3 : 0.22);
  halo(p, 14, 20, 24, g.outer, f ? 0.2 : 0.14);
  glints(p, [[12, 49], [45, 52]], '#fff2b8', f);
  shadow(p, 32, 62, 60, 4);
  return p;
}

/** Havsormens tempel: a coral shrine, a blue stone altar overgrown with coral, a pearl lit on top. */
function baseOrm(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[5]!;
  plinth(p, SEA, 56, 21);
  p.rect(8, 57, 48, 1, SEA.l2);
  // the altar slab with a fluted face
  block(p, 14, 36, 36, 17, SEA, 22, 0.4);
  for (const x of [20, 27, 34, 41]) p.rect(x, 39, 2, 12, SEA.d);
  p.rect(14, 36, 36, 2, SEA.l2);
  // coral branches growing around it
  const branch = (x0: number, y0: number, pts: [number, number][], col: Pal) => {
    let x = x0;
    let y = y0;
    for (const [dx, dy] of pts) {
      thick(p, x, y, x + dx, y + dy, 4, col);
      p.rect(x + dx - 2, y + dy - 2, 4, 4, col.l).px(x + dx - 2, y + dy - 2, col.l2);
      x += dx;
      y += dy;
    }
  };
  branch(10, 54, [[-2, -10], [-2, -9], [2, -9], [-3, -8]], CORAL);
  branch(8, 40, [[5, -6], [-3, -6]], CORAL);
  branch(54, 54, [[3, -9], [2, -10], [-2, -9], [3, -7]], CORAL);
  branch(55, 42, [[-5, -6]], CORAL);
  branch(26, 36, [[-3, -8], [2, -9]], CORAL);
  branch(40, 36, [[3, -9], [-2, -10], [-3, -7]], CORAL);
  // a sea-urchin star and shells
  p.tpl(30, 29, ['..#..', '.###.', '#####', '.###.', '..#..'], { '#': CORAL.b });
  // the pearl on a shell
  lump(p, 25, 18, 14, 14, PEARL, 0.1, 45, 0.45);
  p.outline(OUTLINE);
  glowOn(p, 32, 25, 12, g.light, f ? 0.35 : 0.25);
  halo(p, 32, 25, 26, g.mid, f ? 0.2 : 0.13);
  glints(p, [[29, 20], [11, 20], [53, 24]], g.core, f);
  shadow(p, 32, 62, 60, 5);
  return p;
}

/** Alvernas lund: the Moderträdet, an old violet-leaved tree with a glowing hollow and a ring of mushrooms. */
function baseAlv(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[6]!;
  // the crown, three great lumps of leaf
  lump(p, 4, 6, 34, 28, ALV_LEAF, 0.5, 30, 0.2);
  lump(p, 24, 2, 36, 30, ALV_LEAF, 0.5, 31, 0.2);
  lump(p, 14, 18, 36, 24, ALV_LEAF, 0.5, 32, 0.2);
  // the trunk and its roots
  paint(p, 20, 34, 24, 28, (x, y) => {
    const t = (y - 34) / 28;
    const half = 6 + t * t * 6;
    const u = (x + 0.5 - 32) / half;
    if (Math.abs(u) > 1) return null;
    return tone(BARK, 0.85 - (u + 1) * 0.42 + 0.4 * grain(x, y, 40));
  });
  p.line(22, 60, 14, 62, BARK.b).line(42, 60, 51, 62, BARK.b).line(24, 56, 18, 60, BARK.d);
  p.line(32, 36, 32, 52, BARK.d2);
  // the hollow
  p.ellipse(27, 44, 10, 13, BARK.d2);
  p.outline(OUTLINE);
  p.ellipse(28, 46, 8, 10, g.mid).ellipse(30, 48, 4, 7, g.core);
  // leaf highlights and drifting spores
  for (let i = 0; i < 26; i++) {
    const x = 6 + ((i * 23) % 52);
    const y = 5 + ((i * 11) % 30);
    p.px(x, y, i % 3 ? ALV_LEAF.l : ALV_LEAF.l2);
  }
  // the ring of mushrooms
  [[8, 54, 0], [52, 53, 1], [14, 59, 2], [47, 59, 0]].forEach(([x, y, c], i) => {
    const cap = [SHROOM.violet, SHROOM.cyan, SHROOM.pink][c!]!;
    const capL = [SHROOM.violetL, SHROOM.cyanL, SHROOM.pinkL][c!]!;
    p.rect(x! + 2, y! + 3, 2, 3, SHROOM.stem).rect(x!, y!, 6, 3, cap).rect(x! + 1, y!, 3, 1, capL).px(x! + 4, y! + 1, '#ffffff');
    void i;
  });
  glowOn(p, 32, 48, 14, g.light, f ? 0.3 : 0.2);
  halo(p, 32, 47, 26, g.outer, f ? 0.2 : 0.13);
  glints(p, [[10, 10], [52, 10], [42, 24], [20, 28]], g.light, f);
  shadow(p, 32, 63, 54, 4);
  return p;
}

/** Fenrisklyftan: a frosted crag with a great wolf's head carved at its top, its eyes lit cold white-blue. */
function baseFenrir(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[7]!;
  // the crag: a broken mass with a step up to the head
  paint(p, 4, 26, 56, 38, (x, y) => {
    const top = x < 14 ? 42 - (x - 4) * 0.8 : x > 50 ? 34 + (x - 50) * 1.4 : x < 20 ? 34 : 32 + ((x >> 2) % 3);
    if (y < top) return null;
    return tone(ROCK, 0.62 - ((x - 4) / 56) * 0.5 + (y < 34 ? 0.22 : 0) + 0.55 * grain(x, y, 50));
  });
  // the wolf, head up and howling to the left (drawn at twice the size of its sketch)
  const sketch = [
    '..............#.....#......',
    '.............###...###.....',
    '............####...####....',
    '..#.........###########....',
    '.####.....##############...',
    '#######.################...',
    '#########################..',
    '##.######################..',
    '#..#####################...',
    '###.###################....',
    '.####################.....',
    '..###.##############......',
    '...##...##########........',
    '..........########........',
    '.........##########.......',
  ];
  const big = sketch.flatMap((r) => {
    const w = [...r].map((c) => c + c).join('');
    return [w, w];
  });
  bevel(p, 5, 1, big, ROCK, 52);
  p.rect(9, 17, 2, 2, FROSTW).rect(13, 19, 2, 2, FROSTW);
  // frost on the crag's ledges, cracks
  p.rect(5, 38, 12, 2, SNOW.b).rect(6, 38, 7, 1, SNOW.l2).rect(44, 37, 14, 2, SNOW.b).rect(46, 37, 7, 1, SNOW.l2).rect(20, 48, 12, 2, SNOW.b).rect(22, 48, 6, 1, SNOW.l2);
  p.line(10, 46, 14, 60, ROCK.d2).line(54, 44, 50, 60, ROCK.d2).line(34, 36, 30, 58, ROCK.d2).line(40, 40, 42, 50, ROCK.d2);
  p.outline(OUTLINE);
  // the eye
  p.rect(38, 11, 4, 3, g.core).px(37, 12, g.mid);
  glowOn(p, 40, 12, 12, g.light, f ? 0.4 : 0.28);
  halo(p, 40, 12, 26, g.outer, f ? 0.22 : 0.15);
  glints(p, [[8, 30], [50, 28], [32, 52]], g.light, f);
  shadow(p, 32, 63, 60, 4);
  return p;
}

/** Bifrost: a black obsidian plinth with a great rainbow prism turning above it, split light on the floor. */
function baseLoke(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[8]!;
  plinth(p, OBSIDIAN, 52, 31);
  p.rect(8, 57, 48, 1, OBSIDIAN.l2).rect(12, 52, 40, 1, OBSIDIAN.l2);
  p.rect(18, 46, 28, 6, OBSIDIAN.b).rect(18, 46, 28, 1, OBSIDIAN.l2).rect(18, 46, 1, 6, OBSIDIAN.l);
  // the prism: a tall hexagonal crystal with a bright facet for every colour of the bridge
  const pts = (x: number): [number, number] => [x, 0];
  void pts;
  paint(p, 14, 2, 36, 46, (x, y) => {
    const t = (y - 2) / 44;
    const half = t < 0.18 ? 6 + t * 40 : t > 0.82 ? 14 - (t - 0.82) * 55 : 14;
    const u = (x + 0.5 - 32) / half;
    if (Math.abs(u) > 1) return null;
    const band = Math.floor(((u + 1) / 2) * 6);
    const c = RAINBOW[(band + f) % 6]!;
    return u > 0.55 ? shade(c, 0.6) : u > 0.1 ? shade(c, 0.82) : c;
  });
  // facets
  p.line(32, 3, 18, 16, '#ffffff').line(32, 3, 46, 16, OBSIDIAN.l2).line(18, 16, 22, 44, OBSIDIAN.l2).line(46, 16, 42, 44, OBSIDIAN.d);
  p.line(32, 12, 32, 44, OBSIDIAN.l);
  p.outline(OUTLINE);
  glowOn(p, 28, 22, 20, g.core, 0.18);
  halo(p, 32, 24, 30, g.outer, f ? 0.2 : 0.14);
  glints(p, [[24, 12], [40, 28], [28, 36]], '#ffffff', f);
  // a few coloured motes on the floor
  RAINBOW.forEach((c, i) => p.px(10 + i * 9 + f, 60 + (i % 2), c));
  shadow(p, 32, 63, 56, 4);
  return p;
}

const BASE_LANDMARKS: Record<(typeof KIT_DUNGEONS)[number], (f: number) => Px> = {
  draug: baseDraug,
  frost: baseFrost,
  surt: baseSurt,
  hel: baseHel,
  dvarg: baseDvarg,
  orm: baseOrm,
  alv: baseAlv,
  fenrir: baseFenrir,
  loke: baseLoke,
};

// ---------------------------------------------------------------------------
// Surts smedja's own landmarks (64×64)
// ---------------------------------------------------------------------------

/** Stora ässjan: the great forge, a black brick furnace with an open mouth full of coals, a chimney, bellows and tongs. */
function surtForge(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[2]!;
  // the chimney rising out of the hood
  block(p, 22, 0, 20, 20, BASALT, 61, 0.4);
  p.rect(22, 0, 20, 2, BASALT.l2).rect(22, 0, 1, 20, BASALT.l);
  // the furnace body, a squat dome of brick with iron bands
  block(p, 6, 18, 52, 44, BASALT, 62, 0.5);
  p.rect(6, 18, 52, 2, BASALT.l2);
  for (let y = 22; y < 60; y += 5) {
    for (let x = 6; x < 58; x += 8) p.rect(x + ((y / 5) % 2 ? 4 : 0), y, 1, 5, BASALT.d2);
    p.rect(6, y, 52, 1, BASALT.d2);
  }
  // iron bands, riveted
  for (const y of [22, 52]) {
    p.rect(6, y, 52, 3, IRON.b).rect(6, y, 52, 1, IRON.l2).rect(6, y + 2, 52, 1, IRON.d);
    for (let x = 9; x < 56; x += 7) p.px(x, y + 1, IRON.l2);
  }
  // the mouth: an arch, black inside, coals at the bottom
  paint(p, 14, 28, 36, 28, (x, y) => {
    const u = (x + 0.5 - 32) / 18;
    const top = 28 + 10 * u * u;
    if (y < top) return null;
    return EMBER.d;
  });
  p.outline(OUTLINE);
  paint(p, 15, 29, 34, 26, (x, y) => {
    const u = (x + 0.5 - 32) / 17;
    if (y < 31 + 9 * u * u) return null;
    const t = (y - 31) / 24;
    const flick = grain(x + f * 5, y, 77);
    return t > 0.55 + flick * 0.3 ? EMBER.hot : t > 0.3 + flick * 0.3 ? EMBER.h : t > 0.1 ? EMBER.m : EMBER.d;
  });
  // the arch's keystone and a mouth lip of iron
  p.rect(12, 56, 40, 3, IRON.b).rect(12, 56, 40, 1, IRON.l2).rect(12, 58, 40, 1, IRON.d2);
  for (const x of [11, 52]) p.rect(x, 28, 2, 29, IRON.d).rect(x, 28, 1, 29, IRON.b);
  p.rect(30, 24, 4, 4, IRON.l).rect(30, 24, 4, 1, IRON.l2);
  // flames dancing over the coals, smoke out of the chimney
  for (const [x, h, l] of [[22, 11, -1], [32, 15, 1], [42, 10, -1], [27, 8, 1], [37, 8, -1]] as [number, number, number][]) flame(p, x, 52, 5, h + (f && l > 0 ? 2 : 0), f ? l : -l, g.outer, g.mid, g.core);
  const smoke = f ? 1 : 0;
  for (const [x, y, r] of [[32 + smoke, -2, 3]] as [number, number, number][]) p.circle(x, y, r, 'rgba(80,76,84,0.55)');
  // a coal bucket, tongs and a bellows at the sides
  p.rect(0, 50, 6, 11, WOOD.b).rect(0, 50, 1, 11, WOOD.l).rect(5, 50, 1, 11, WOOD.d).rect(0, 52, 6, 1, IRON.b);
  p.line(59, 36, 62, 56, IRON.l).line(60, 36, 63, 56, IRON.d);
  glowOn(p, 32, 44, 26, g.light, f ? 0.3 : 0.2);
  halo(p, 32, 50, 36, g.outer, f ? 0.22 : 0.15);
  glints(p, [[26, 14], [38, 8], [32, 2]], '#ffd27a', f);
  shadow(p, 32, 63, 62, 3);
  return p;
}

/** Smedjejätten: a fire-giant smith in black stone, hammer raised, his beard and the cracks in him glowing. */
function surtGiant(f: number): Px {
  const p = new Px(64, 64);
  const g = GLOW[2]!;
  plinth(p, BASALT, 46, 71);
  p.rect(9, 57, 46, 1, BASALT.l);
  const S = pal('#26232c', '#3e3a48', '#625d70', '#8c869c', '#b6b0c6');
  // boots and legs
  block(p, 19, 42, 11, 12, S, 72, 0.5);
  block(p, 34, 42, 11, 12, S, 73, 0.5);
  block(p, 15, 52, 16, 5, S, 74);
  block(p, 33, 52, 16, 5, S, 75);
  // arms first (behind the chest): the left hangs with the tongs, the right is up with the hammer
  thick(p, 12, 22, 9, 42, 8, S);
  block(p, 5, 40, 8, 7, S, 82);
  p.line(8, 47, 5, 56, IRON.l).line(9, 47, 7, 56, IRON.d).line(6, 56, 4, 57, IRON.b);
  thick(p, 52, 22, 56, 12, 8, S);
  block(p, 52, 7, 8, 7, S, 83);
  // the hammer: a handle through the fist, a great iron head
  p.rect(55, 3, 2, 18, WOOD.b).rect(55, 3, 1, 18, WOOD.l);
  block(p, 47, 0, 17, 7, IRON, 80, 0.3);
  // the torso: a barrel chest and broad shoulders
  paint(p, 10, 16, 44, 30, (x, y) => {
    const t = (y - 16) / 30;
    const half = 21 - t * 5;
    const u = (x + 0.5 - 32) / half;
    if (Math.abs(u) > 1) return null;
    return tone(S, 0.9 - (u + 1) * 0.5 + 0.35 * grain(x, y, 76) - (t > 0.8 ? 0.15 : 0));
  });
  // the smith's apron of iron plates
  block(p, 21, 26, 22, 20, IRON, 77, 0.4);
  p.rect(21, 35, 22, 1, IRON.d2).rect(31, 26, 1, 20, IRON.d2).rect(27, 44, 10, 2, GOLD.b).px(27, 44, GOLD.l2);
  // the head and a horned helm
  lump(p, 23, 2, 18, 17, S, 0.3, 78, 0.3);
  p.rect(22, 9, 20, 3, IRON.b).rect(22, 9, 20, 1, IRON.l2).rect(22, 11, 20, 1, IRON.d);
  p.tpl(17, 3, ['..#', '.##', '.#.', '##.'], { '#': BONE.l }).tpl(42, 3, ['#..', '##.', '.#.', '.##'], { '#': BONE.d });
  // the beard: a solid mass of embers in front of the chest
  paint(p, 24, 13, 16, 16, (x, y) => {
    const t = (y - 13) / 15;
    const half = 7.5 - t * 6.5;
    const u = Math.abs(x + 0.5 - 32) / Math.max(0.6, half);
    if (u > 1 || y < 13) return null;
    const wob = grain(x + f * 7, y, 9);
    return t + wob * 0.5 > 0.55 ? EMBER.m : u < 0.4 && t < 0.6 ? EMBER.hot : EMBER.h;
  });
  p.outline(OUTLINE);
  // glowing eyes, ember cracks through the stone, the hammer's hot face
  p.rect(26, 7, 3, 2, g.core).rect(35, 7, 3, 2, g.core);
  const cracks: [number, number, number, number][] = [[14, 24, 17, 31], [50, 26, 47, 33], [23, 47, 21, 52], [42, 46, 43, 52], [8, 24, 9, 32], [46, 40, 49, 44]];
  for (const [x0, y0, x1, y1] of cracks) p.line(x0, y0, x1, y1, EMBER.m).px(x1, y1, f ? EMBER.hot : EMBER.h);
  p.rect(49, 1, 14, 2, EMBER.m).rect(51, 1, 9, 1, EMBER.h);
  glowOn(p, 32, 22, 22, g.light, f ? 0.2 : 0.13);
  halo(p, 32, 22, 34, g.outer, f ? 0.2 : 0.14);
  glints(p, [[46, 4], [61, 16], [40, 0]], '#ffd27a', f);
  shadow(p, 32, 63, 54, 3);
  return p;
}

// ---------------------------------------------------------------------------
// Story props
// ---------------------------------------------------------------------------

/** A camp fire (16×24 at oy -8): a ring of stones, crossed logs, a fire dancing in two frames. */
function propFire(f: number): Px {
  const p = new Px(16, 24);
  const g = GLOW[2]!;
  // the ring of stones
  for (const [x, y] of [[2, 19], [5, 21], [9, 21], [12, 19], [3, 22], [11, 22]] as [number, number][]) lump(p, x, y - 2, 3, 3, STONE, 0.1, x, 0.4);
  // the logs
  p.line(3, 20, 12, 17, WOOD.b).line(3, 21, 12, 18, WOOD.d).line(13, 20, 4, 17, WOOD.l).line(13, 21, 4, 18, WOOD.b);
  p.rect(2, 19, 2, 2, WOOD.d2).rect(12, 19, 2, 2, WOOD.d2);
  p.outline(OUTLINE);
  p.rect(5, 18, 6, 2, EMBER.m).px(7, 18, EMBER.h).px(9, 19, EMBER.hot);
  flame(p, 8, 19, 7, f ? 15 : 13, f ? 1.3 : -1.3, g.outer, g.mid, g.core);
  flame(p, f ? 4 : 12, 19, 3, f ? 6 : 8, 0, g.outer, g.mid, g.mid);
  glowOn(p, 8, 17, 8, g.light, 0.2);
  halo(p, 8, 14, 11, g.light, f ? 0.22 : 0.16);
  twinkle(p, f ? 11 : 4, f ? 3 : 5, '#ffd27a', '#ffffff');
  return p;
}

/** A barricade (32×20 at oy -4, two tiles wide): two sharpened-stake rows lashed to crossbeams, a plank between. */
function propBarricade(): Px {
  const p = new Px(32, 20);
  // sharpened stakes leaning out
  for (let i = 0; i < 6; i++) {
    const x = 1 + i * 5;
    const lean = i % 2 ? 1 : -1;
    p.line(x + 1, 18, x + 1 + lean, 4, WOOD.b).line(x + 2, 18, x + 2 + lean, 4, WOOD.l).line(x, 18, x + lean, 5, WOOD.d);
    p.px(x + 1 + lean, 3, WOOD.l2).px(x + 2 + lean, 2, WOOD.l2);
  }
  // the crossbeams with a diagonal brace
  p.rect(0, 8, 32, 3, WOOD.b).rect(0, 8, 32, 1, WOOD.l2).rect(0, 10, 32, 1, WOOD.d);
  p.rect(0, 14, 32, 3, WOOD.b).rect(0, 14, 32, 1, WOOD.l).rect(0, 16, 32, 1, WOOD.d);
  p.line(2, 17, 28, 7, WOOD.d).line(3, 17, 29, 7, WOOD.l);
  // rope lashings and iron nails
  for (const x of [3, 14, 25]) p.rect(x, 7, 2, 11, '#c8b484').rect(x, 9, 2, 1, '#8a7650').rect(x, 13, 2, 1, '#8a7650');
  p.outline(OUTLINE);
  return p;
}

/** Wood a step brighter than the ground it lies on (dark floors swallow WOOD.d..b), for wreckage. */
const WRECK = pal(WOOD.b, WOOD.l, WOOD.l2, '#ecc890', '#fff0d0');

/** Wreckage (16×16): 0 a smashed crate, 1 a split barrel, 2 a broken cart wheel and planks. Pale wood, a dark outline and a lit rim. */
function propWreck(v: number): Px {
  const p = new Px(16, 16);
  if (v === 0) {
    block(p, 2, 8, 9, 6, WRECK, 91, 0.4);
    p.line(2, 8, 10, 13, WOOD.d).line(3, 8, 11, 13, WRECK.l2);
    p.line(8, 5, 14, 9, WRECK.l2).line(8, 6, 14, 10, WOOD.b).line(0, 12, 6, 15, WRECK.l).line(10, 11, 15, 14, WRECK.l2);
    p.rect(12, 12, 3, 2, WRECK.b).px(4, 6, WRECK.l2).px(5, 5, WRECK.l);
    p.px(4, 10, IRON.l2).px(8, 12, IRON.l2);
  } else if (v === 1) {
    p.ellipse(1, 6, 9, 9, WRECK.b).ellipse(2, 7, 7, 7, WOOD.b);
    p.rect(1, 9, 9, 1, IRON.l).rect(1, 12, 9, 1, IRON.l);
    for (let y = 7; y < 14; y += 2) p.px(3, y, WRECK.l2);
    p.line(10, 9, 15, 6, WRECK.l2).line(10, 11, 15, 12, WRECK.l).line(11, 13, 14, 15, WRECK.b);
    p.px(13, 9, IRON.l2).px(5, 8, WRECK.l2);
  } else {
    paint(p, 1, 3, 12, 12, (x, y) => { const r = Math.hypot(x + 0.5 - 7, y + 0.5 - 9); return r > 5.5 || r < 3 ? null : r > 4.5 ? WOOD.b : WRECK.b; });
    p.line(7, 9, 7, 4, WRECK.l).line(7, 9, 12, 9, WRECK.l).line(7, 9, 4, 13, WRECK.l).px(7, 9, IRON.l2);
    p.rect(0, 13, 9, 2, WRECK.l2).rect(0, 13, 9, 1, WRECK.l2).rect(10, 14, 6, 2, WRECK.l).px(10, 14, WRECK.l2);
  }
  p.outline('#14100a');
  // a lit rim on the upper left, so the pile stands out from a dark floor
  const d = p.ctx.getImageData(0, 0, 16, 16);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < 16 && y < 16 && d.data[(y * 16 + x) * 4 + 3]! > 0;
  const isOutline = (x: number, y: number) => solid(x, y) && d.data[(y * 16 + x) * 4] === 0x14 && d.data[(y * 16 + x) * 4 + 1] === 0x10;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (solid(x, y) && !isOutline(x, y) && (isOutline(x, y - 1) || isOutline(x - 1, y))) p.px(x, y, WRECK.l2);
  return p;
}

/** A wounded survivor (16×20 at oy -4): kneeling, one arm bandaged, the other raised to wave; two frames. */
export function propSurvivor(f: number): Px {
  const p = new Px(16, 20);
  const skin = '#f0c8a0';
  const skinD = '#c8946c';
  const cloth = pal('#2c3a52', '#44587a', '#6a82a8', '#92aacc', '#bccfe8');
  // the cloak spread over the knees
  p.ellipse(2, 11, 12, 8, cloth.b).ellipse(2, 11, 6, 6, cloth.l);
  p.rect(3, 16, 10, 2, cloth.d);
  // the body leaning forward, a pale tunic
  p.rect(5, 8, 7, 8, '#e8dcc0').rect(5, 8, 2, 8, '#fff6dc').rect(10, 8, 2, 8, '#bcae90');
  // the bandage with a red stain on the side
  p.rect(9, 11, 3, 3, '#f4f4f4').px(10, 12, '#e03a3a').px(10, 13, '#e03a3a');
  // the head: hair, brow, a worried face
  lump(p, 4, 1, 8, 8, { d2: '#4a2c14', d: '#6e4420', b: '#9a6a34', l: '#c08c4c', l2: '#e0b070' } as Pal, 0.2, 93, 0.4);
  p.rect(5, 5, 6, 4, skin).rect(5, 5, 1, 4, '#ffe0c0').rect(10, 5, 1, 4, skinD).px(6, 6, '#14121a').px(9, 6, '#14121a').px(7, 8, '#b45a4a').px(8, 8, '#b45a4a');
  // the raised arm, waving for help
  const ax = f ? 1 : 0;
  p.line(5, 10, 2 - ax, 6 - ax, '#e8dcc0').line(4, 10, 1 - ax, 6 - ax, '#bcae90').rect(0 - ax, 4 - ax, 3, 3, skin).px(0 - ax, 4 - ax, '#ffe0c0');
  p.outline(OUTLINE);
  glowOn(p, 8, 8, 9, '#fff6c0', 0.1);
  return p;
}

export function drawDungeonKit(set: SetArt): void {
  for (const id of KIT_DUNGEONS) set(`landmark_base_${id}`, n(2, BASE_LANDMARKS[id]), 0, 0, true);
  set('landmark_surt_forge', n(2, surtForge), 0, 0, true);
  set('landmark_surt_giant', n(2, surtGiant), 0, 0, true);
  set('prop_fire', n(2, propFire), 0, -8, true);
  set('prop_barricade', [propBarricade()], 0, -4);
  set('prop_wreck', n(3, propWreck));
  set('prop_survivor', n(2, propSurvivor), 0, -4, true);
}

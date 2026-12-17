// Sagan om Världsträdet: the dungeon terrain engine's art (plans/06-dungeon-layouts.md, 6.4 PR 4 and PR 5, 6.5).
//
// Ground (16×16 tiles, drawn pixel by pixel like terrain2.ts; light from the top left):
//   chasm            a blocking void with a cliff edge. 16 edge versions, one per neighbour mask (1 up, 2 right, 4 down,
//                    8 left = that side borders other ground), exactly like lava/water/rock: the edge sits on the
//                    chasm's own tile. Same edge group as lava: `n === 'chasm' || n === undefined`.
//   bridge_<look>    wood, iron, bone, stone, rainbow: a walkable deck over lava, water or chasm, running along x ('h')
//                    or along y ('v'). Edge-aware like chasm: side 'left'/'mid'/'right' across the crossing (bridges are
//                    3+ wide, so 'mid' fills the tile and only the outer cells show a rail and a strip of hazard), or
//                    'single'; end 'start'/'end' adds a shore where the deck meets the floor.
//   forge_crust      Surts smedja's cooled crust: walkable, grey plates with glowing cracks (the forge floor is black)
//   forge_vent       a walkable-looking crust tile with a glowing vent hole (for hot-vent hazards)
// Objects (kinds in the objects table):
//   blocker_coral, blocker_mirror, blocker_beam, blocker_spire, blocker_web  missing blockers, 2 looks each
//   vent_surt                 a crust mound with a glowing vent, animated
//   prop_fire_surt, prop_barricade_surt, prop_wreck_surt (3 looks)  Surts smedja's story props
//
// Nothing references these keys yet: `Terrain` (shared) has no 'chasm' or 'bridge_*' members, so the tiles are exposed
// as `TerrainTiles.dungeon` (see world.ts) and the engine PR adds `case 'chasm': return dungeon.chasm(mask, x, y)` to
// the index function and `case 'chasm'` to edgeGroup.
// Every hazard and blocker differs from the floor in brightness and outline, not only in hue.
import { Px, hash2 } from './px.ts';
import { OUTLINE } from './world.ts';
import { eachEdge, lavaTile, rng, wobble } from './terrain2.ts';
import {
  BARK, BONE, CORAL, EMBER, FROSTW, GOLD, IRON, OBSIDIAN, RAINBOW, ROCK, WOOD,
  flame, glowOn, grain, halo, lump, paint, pal, tone, twinkle, type Pal,
} from './saga.ts';

type SetArt = (kind: string, frames: Px[], ox?: number, oy?: number, animated?: boolean) => void;
const n = <T>(count: number, f: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => f(i));
const h3 = (a: number, b: number, c = 0): number => hash2(a * 31 + c * 977, b * 17 + c * 131);

// ---------------------------------------------------------------------------
// Chasm
// ---------------------------------------------------------------------------

const VOID = { d: '#030207', b: '#07050c', m: '#0f0b17', far: '#2c2540' };

/** A void tile: no edge on mask 0. The cliff face (top), lit lip, side rims and the floor's lip (bottom) on the edges. */
function chasmTile(mask: number, v: number): Px {
  const p = new Px(16, 16);
  const r = rng(61, mask, v);
  const wTop = wobble(r, 1.2);
  const wSide = wobble(r, 0.8);
  const wBot = wobble(r, 0.9);
  const wRight = wobble(r, 0.7);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const hh = h3(x, y, v);
      // the void: very dark, a faint haze deeper down, and far below the odd glimmer
      let c = hh % 29 === 0 ? VOID.m : hh % 7 === 0 ? VOID.d : VOID.b;
      if (v === 3 && x === 9 && y === 10) c = VOID.far;
      if (v === 2 && x === 4 && y === 6) c = '#241c36';
      p.px(x, y, c);
    }
  if (!mask) return p;
  eachEdge(
    mask,
    (i, a) => [5.6 + wTop[a]!, 2.4 + wRight[a]! * 0.5, 2.4 + wBot[a]!, 2.7 + wSide[a]!][i]!,
    3,
    (x, y, d, side) => {
      if (d >= 0) return;
      const hh = h3(x, y, v + 5);
      if (side === 1) {
        // the cliff face under a lit lip: bright lip, lit rock, then the face going dark with strata and cracks
        const rows = y;
        const c = rows === 0 ? (hh % 4 === 0 ? ROCK.l : ROCK.l2) : rows === 1 ? ROCK.l : rows === 2 ? ROCK.b : rows === 3 ? (hh % 3 === 0 ? ROCK.b : ROCK.d) : ROCK.d2;
        p.px(x, y, h3(x, 0, v + 9) % 6 === 0 && rows > 0 ? '#12141a' : c);
      } else if (side === 8) {
        // a lit rim on the left
        p.px(x, y, x === 0 ? ROCK.l : x === 1 ? ROCK.b : ROCK.d2);
      } else if (side === 2) {
        // the right rim is in shade, with a dark line inside
        p.px(x, y, x === 15 ? ROCK.b : x === 14 ? ROCK.d : x === 13 ? ROCK.d2 : VOID.m);
      } else {
        // the floor's lip along the bottom: a lit edge over a shadow, chipped
        p.px(x, y, y === 15 ? (hh % 3 === 0 ? ROCK.l : ROCK.b) : y === 14 ? ROCK.d : ROCK.d2);
      }
    },
  );
  return p;
}

// ---------------------------------------------------------------------------
// Bridges
// ---------------------------------------------------------------------------

export type BridgeLook = 'wood' | 'iron' | 'bone' | 'stone' | 'rainbow';
export type BridgeOver = 'lava' | 'water' | 'chasm';
export const BRIDGE_LOOKS: readonly BridgeLook[] = ['wood', 'iron', 'bone', 'stone', 'rainbow'];
export const BRIDGE_OVERS: readonly BridgeOver[] = ['lava', 'water', 'chasm'];

const WATER = { deep: '#3a80d0', hi: '#7fb6ee', lo: '#2d6cb8' };
function underWater(f: number): Px {
  const o = f * 2;
  return new Px(16, 16).rect(0, 0, 16, 16, WATER.deep).rect(2 + o, 3, 4, 1, WATER.hi).rect(9 + o, 8, 4, 1, WATER.hi).rect(4 - o, 12, 3, 1, WATER.hi).rect(11 - o, 1, 3, 1, WATER.lo);
}
const under = (over: BridgeOver, f: number): Px => (over === 'lava' ? lavaTile(0, 3, f).toPx() : over === 'water' ? underWater(f) : chasmTile(0, 0));

const SHADE = 'rgba(0,0,0,0.3)';
/** Causeway stone: blue-grey. */
const CAUSE = pal('#16283a', '#2e4a62', '#4c6e8a', '#7a9ab4', '#b0cadc');
/** (u along the bridge, w across, v variant) -> colour; undefined: the hazard shows through. Rows 3..12 are the deck. */
type Deck = (u: number, w: number, v: number) => string | undefined;

const woodDeck: Deck = (u, w, v) => {
  if (w < 3 || w > 12) return undefined;
  if (w === 3 || w === 12) return WOOD.d2;
  if (w === 4) return WOOD.l2;
  if (w === 11) return WOOD.d;
  const k = Math.floor(u / 4);
  if (u % 4 === 0) return WOOD.d;
  const base = [WOOD.b, WOOD.l, WOOD.b, WOOD.l][(k + v) % 4]!;
  if (u % 4 === 1 && (w === 6 || w === 9) && (k + v) % 2 === 0) return IRON.l;
  if (w === 5) return WOOD.l;
  return grain(u, w, 7 + v) > 0.44 ? WOOD.d : base;
};

const ironDeck: Deck = (u, w, v) => {
  if (w < 3 || w > 12) return undefined;
  if (w === 3 || w === 12) return IRON.d2;
  if (w === 4) return IRON.l;
  if (w === 5) return u % 8 === 3 + (v % 2) ? IRON.l2 : IRON.b;
  if (w === 10) return u % 8 === 3 + (v % 2) ? IRON.l2 : IRON.b;
  if (w === 11) return IRON.d;
  if (w === 7) return IRON.b;
  // the grating: bars across every four pixels, the hazard glowing through the gaps
  if (u % 4 === 0) return IRON.l;
  if (u % 4 === 1) return IRON.b;
  return SHADE;
};

const boneDeck: Deck = (u, w, v) => {
  if (w < 3 || w > 12) return undefined;
  if (w === 3 || w === 12) return '#2b2419';
  if (w === 7) return '#5a4e38';
  if (w === 11) return BONE.d;
  // two long bones laid along the bridge, their joints in different places, lashed with cord
  const row = w < 7 ? w - 4 : w - 8;
  const joint = (w < 7 ? 0 : 8) + (v ? 3 : 0);
  if (u % 16 === joint % 16 || (u + 1) % 16 === joint % 16) return BONE.d;
  if (u % 8 === 3) return '#4a3a28';
  if (v === 1 && w >= 5 && w <= 9 && u >= 6 && u <= 9) {
    // a little grinning skull as the bridge's keystone
    const sk = [' ## ', '####', '#  #', ' ## '][w - 5] ?? '';
    if (w <= 8) return sk[u - 6] === '#' ? (w === 7 ? '#2b2419' : BONE.l2) : BONE.d;
  }
  return [BONE.l2, BONE.l, BONE.b][row]!;
};

const stoneDeck: Deck = (u, w, v) => {
  if (w < 2 || w > 13) return undefined;
  if (w === 2 || w === 13) return '#0e1a24';
  if (w === 3) return CAUSE.l2;
  if (w === 12) return CAUSE.d2;
  // two courses of blocks, laid in a running bond
  const course = w < 8 ? 0 : 1;
  const off = course ? 4 + v * 2 : v;
  const jointU = (u + off) % 8 === 0;
  if (w === 7 || jointU) return CAUSE.d2;
  const top = w === 4 || w === 8;
  if (top) return CAUSE.l;
  if (hash2(u + v * 5, w) % 23 === 0) return '#e4e0d4'; // barnacles
  return tone(CAUSE, 0.5 + 0.55 * grain(u, w, 13 + v) + (w > 9 ? -0.1 : 0.05));
};

const rainbowDeck: Deck = (u, w, v) => {
  if (w < 3 || w > 12) return undefined;
  if (w === 3 || w === 12) return '#4a3c7a';
  if (w === 4) return u % 8 === 0 ? '#e4def4' : '#fdfcff';
  if (w === 11) return '#d4cee8';
  if (v === 1 && ((u === 7 && w >= 6 && w <= 8) || (w === 7 && u >= 6 && u <= 8))) return '#ffffff';
  const band = RAINBOW[w - 5]!;
  return u % 8 === 0 ? '#ffffff' : band;
};

const DECKS: Record<BridgeLook, Deck> = { wood: woodDeck, iron: ironDeck, bone: boneDeck, stone: stoneDeck, rainbow: rainbowDeck };

/** Where a bridge side sits across the crossing: 'left' is the top row (h) or left column (v), 'right' the bottom or right. */
export type BridgeSide = 'single' | 'left' | 'mid' | 'right';
/** Which end of the crossing the tile is: 'start' (low x/y) and 'end' (high x/y) meet the floor and get a shore; 'none' in the middle. */
export type BridgeEnd = 'none' | 'start' | 'end';

/** Rows of a look's single-width deck: its first and last row, and the repeating interior rows (A, N rows) that wider decks stretch. */
const SPEC: Record<BridgeLook, { top: number; bot: number; A: number; N: number }> = {
  wood: { top: 3, bot: 12, A: 5, N: 6 },
  iron: { top: 3, bot: 12, A: 6, N: 4 },
  bone: { top: 3, bot: 12, A: 4, N: 7 },
  stone: { top: 2, bot: 13, A: 4, N: 8 },
  rainbow: { top: 3, bot: 12, A: 5, N: 6 },
};
const mod = (a: number, m: number): number => ((a % m) + m) % m;

/** Which row of the single-width deck a tile row shows, for the tile's side of a wide bridge (undefined: hazard). */
function deckRow(look: BridgeLook, side: BridgeSide, w: number): number | undefined {
  const s = SPEC[look];
  if (side === 'single') return w < s.top || w > s.bot ? undefined : w;
  if (side === 'mid') return s.A + mod(w, s.N);
  if (side === 'left') return w < s.top ? undefined : w < s.A ? w : s.A + mod(w - 16, s.N);
  return w > s.bot ? undefined : w >= s.A + s.N ? w : s.A + mod(w + 16, s.N);
}

/** The bank where a bridge lands: a few pixels of shore on the hazard beside the deck, `k` 0 at the very end of the tile. */
function shore(over: BridgeOver, k: number, f: number, x: number, y: number): string {
  if (over === 'lava') return k === 0 ? '#2b201e' : (x + y + f) % 3 === 0 ? '#ff8a1c' : '#3b2a24';
  if (over === 'water') return k === 0 ? '#dff2ff' : '#6fb3ea';
  return k === 0 ? ROCK.b : ROCK.d2;
}

function bridgeTile(look: BridgeLook, axis: 'h' | 'v', over: BridgeOver, side: BridgeSide, end: BridgeEnd, v: number, f: number): Px {
  const p = under(over, f);
  const deck = DECKS[look];
  const shadowRows = look === 'stone' ? [14, 15] : [13, 14];
  for (let b = 0; b < 16; b++)
    for (let a = 0; a < 16; a++) {
      const u = axis === 'h' ? a : b;
      const w = axis === 'h' ? b : a;
      const wd = deckRow(look, side, w);
      const c = wd === undefined ? undefined : deck(u, wd, v);
      if (c) p.px(a, b, c);
      else {
        // the hazard beside the deck: the deck's shadow below/right of it, and a shore where the deck lands on the floor
        if ((side === 'single' || side === 'right') && shadowRows.includes(w)) p.px(a, b, SHADE);
        const k = end === 'start' ? u : end === 'end' ? 15 - u : 9;
        if (k < 2) p.px(a, b, shore(over, k, f, a, b));
      }
    }
  // splashes along a causeway in water
  if (look === 'stone' && over === 'water' && (side === 'single' || side === 'right'))
    for (let u = 0; u < 16; u++) if ((u + f * 3) % 7 === 0) p.px(axis === 'h' ? u : 14, axis === 'h' ? 14 : u, '#dff2ff');
  return p;
}

// ---------------------------------------------------------------------------
// Surts smedja: cooled crust
// ---------------------------------------------------------------------------

const CRUST = { d: '#241a18', b: '#3a2e2a', l: '#54433b', l2: '#6e5a4e', joint: '#120c0c' };

/** Walkable crust: lighter, warmer grey plates than the forge's black slabs, cracked open with glowing seams. */
function crustTile(v: number, vent = false, f = 0): Px {
  const p = new Px(16, 16);
  // a periodic Voronoi: 5 seeds, wrapped, so the plates carry over the tile's edges
  const pts = n(5, (i) => [h3(i, v, 3) % 16, h3(i, v, 4) % 16] as const);
  const cellOf = (x: number, y: number): { a: number; d1: number; d2: number } => {
    let a = 0;
    let d1 = 1e9;
    let d2 = 1e9;
    pts.forEach(([px, py], i) => {
      const dx = Math.min(Math.abs(x - px), 16 - Math.abs(x - px));
      const dy = Math.min(Math.abs(y - py), 16 - Math.abs(y - py));
      const d = Math.hypot(dx, dy);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        a = i;
      } else if (d < d2) d2 = d;
    });
    return { a, d1, d2 };
  };
  const cells = n(256, (i) => cellOf(i % 16, Math.floor(i / 16)));
  const at = (x: number, y: number) => cells[((y + 16) % 16) * 16 + ((x + 16) % 16)]!;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const c = at(x, y);
      const crack = c.d2 - c.d1 < 0.75;
      if (crack) {
        const hot = (x + y + v) % 7 === 0;
        p.px(x, y, hot ? EMBER.hot : (x * 3 + y * 5 + v) % 4 === 0 ? EMBER.h : EMBER.m);
        continue;
      }
      // a plate: lit on its upper left, a dark underside, grain
      const edgeL = at(x - 1, y).a !== c.a || at(x, y - 1).a !== c.a;
      const edgeD = at(x + 1, y).a !== c.a || at(x, y + 1).a !== c.a;
      const base = edgeL ? CRUST.l2 : edgeD ? CRUST.d : grain(x, y, 20 + v) > 0.28 ? CRUST.d : grain(x, y, 21 + v) < -0.3 ? CRUST.l : CRUST.b;
      p.px(x, y, base);
    }
  // the glow bleeding onto the plates next to a crack
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const c = at(x, y);
      if (c.d2 - c.d1 >= 0.75 && c.d2 - c.d1 < 1.5 && (x + y) % 2 === 0) p.px(x, y, '#6a2a1a');
    }
  if (vent) {
    // the vent: a ragged hole glowing from below, a ring of cooled lips around it
    const cx = 7.5;
    const cy = 8.5;
    paint(p, 3, 4, 10, 10, (x, y) => {
      const d = Math.hypot((x + 0.5 - cx) / 1.15, y + 0.5 - cy);
      if (d > 4.4) return null;
      if (d > 3.4) return CRUST.l2;
      if (d > 2.6) return f ? EMBER.h : EMBER.m;
      return d > 1.4 ? (f ? EMBER.hot : EMBER.h) : f ? '#ffffff' : EMBER.hot;
    });
    p.px(4, 7, CRUST.l2).px(11, 10, CRUST.d).px(7, 4, CRUST.d);
  }
  return p;
}

// ---------------------------------------------------------------------------
// Drawing helpers for objects
// ---------------------------------------------------------------------------

const OUT = [0x2b, 0x24, 0x19] as const;

/** A pale lit rim on the inside of the dark outline, on its upper left sides: lifts a sprite off a dark floor (after outline). */
function rim(p: Px, c: string, skip = 0): Px {
  const d = p.ctx.getImageData(0, 0, p.w, p.h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= p.w || y >= p.h ? -1 : (y * p.w + x) * 4);
  const out = (x: number, y: number) => {
    const i = at(x, y);
    return i < 0 || d.data[i + 3]! === 0 || (d.data[i] === OUT[0] && d.data[i + 1] === OUT[1] && d.data[i + 2] === OUT[2]);
  };
  const todo: [number, number][] = [];
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      if (out(x, y)) continue;
      if (out(x, y - 1) || out(x - 1, y)) todo.push([x, y]);
    }
  todo.forEach(([x, y], i) => {
    if (skip && i % skip === 0) return;
    p.px(x, y, c);
  });
  return p;
}

/** A polyline limb, `w` wide (2 or 3), lit on its left. */
function limb(p: Px, pts: [number, number][], w: number, c: Pal): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    p.line(x0 + 1, y0, x1 + 1, y1, c.d);
    if (w >= 3) p.line(x0 + 2, y0, x1 + 2, y1, c.d);
    p.line(x0, y0, x1, y1, c.b);
    p.line(x0 - 1, y0, x1 - 1, y1, w >= 3 ? c.l : c.b);
  }
  pts.forEach(([x, y]) => p.px(x - 1, y - 1, c.l2));
}

// ---------------------------------------------------------------------------
// Blockers
// ---------------------------------------------------------------------------

const PURPLE = pal('#3a1a5a', '#6a2a8e', '#a050c8', '#d08ae8', '#f2c8ff');
const REEF = pal('#16384a', '#24607a', '#3a8aa0', '#6cc0cc', '#b4ecee');

/** Coral (16×24 at oy -8, blocks one tile): 0 red branching coral, 1 violet fan coral, on a lump of reef. */
function coral(v: number): Px {
  const p = new Px(16, 24);
  lump(p, 1, 15, 14, 8, REEF, 0.3, 5 + v, 0.3);
  if (v === 0) {
    limb(p, [[6, 17], [5, 12], [3, 6], [3, 2]], 3, CORAL);
    limb(p, [[8, 17], [9, 11], [11, 6], [12, 2]], 3, CORAL);
    limb(p, [[5, 12], [8, 9], [8, 4]], 2, CORAL);
    limb(p, [[9, 12], [7, 10]], 2, CORAL);
    limb(p, [[10, 8], [13, 7]], 2, CORAL);
  } else {
    // a fan: ribs from the foot, a web between them
    const cx = 8;
    const cy = 19;
    paint(p, 0, 0, 16, 22, (x, y) => {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(-dx, -dy); // 0 straight up
      if (r > 17.5 || r < 2 || Math.abs(a) > 1.05) return null;
      const rib = Math.round(a * 6) % 2 === 0;
      return r > 15.5 ? PURPLE.l2 : rib ? PURPLE.l : r % 5 < 1 ? PURPLE.b : PURPLE.d;
    });
  }
  p.outline(OUTLINE);
  rim(p, v === 0 ? CORAL.l2 : PURPLE.l2);
  for (const [x, y] of v === 0 ? [[3, 1], [12, 1], [8, 3], [3, 5]] : [[8, 3], [4, 6], [12, 6]]) p.px(x!, y!, '#fff0e8');
  twinkle(p, v ? 12 : 4, v ? 4 : 8, '#ffd8e0', '#ffffff');
  return p;
}

/** A standing mirror (16×32 at oy -16, blocks one tile): obsidian and gold frame, a pale glass with a rainbow glint. */
function mirror(f: number): Px {
  const p = new Px(16, 32);
  // feet
  p.rect(3, 28, 10, 2, OBSIDIAN.l).rect(1, 29, 14, 3, OBSIDIAN.l).rect(1, 29, 14, 1, GOLD.l);
  p.rect(6, 25, 4, 4, OBSIDIAN.b);
  // the frame: an arched slab of obsidian, a gold edge
  paint(p, 0, 0, 16, 28, (x, y) => {
    const arch = y < 4 ? 4 - y : 0;
    const l = 1 + arch;
    const r = 15 - arch;
    if (x < l || x >= r) return null;
    if (x === l || y === 1 || x === r - 1 || y === 26) return GOLD.l;
    if (x === l + 1 || y === 2 || x === r - 2 || y === 25) return GOLD.b;
    return OBSIDIAN.l;
  });
  // the glass
  paint(p, 0, 0, 16, 28, (x, y) => {
    const arch = y < 4 ? 4 - y : 0;
    if (x < 4 + arch || x > 11 - arch || y < 3 || y > 23) return null;
    const diag = (x + y * 0.8 + f * 2) % 14;
    if (diag < 1.2) return '#ffffff';
    if (diag < 2.2) return RAINBOW[((x + y) >> 2) % 6]!;
    return (x + y) % 9 === 0 ? '#bcc6ee' : y < 12 ? '#dfe6fb' : '#c4cdf0';
  });
  p.rect(5, 4, 1, 2, '#ffffff');
  p.outline(OUTLINE);
  rim(p, GOLD.l2, 2);
  glowOn(p, 8, 12, 10, '#e8f0ff', 0.1);
  twinkle(p, f ? 10 : 6, f ? 8 : 15, '#fff6c8', '#ffffff');
  return p;
}

/** A mine timber (16×24 at oy -8, blocks one tile): 0 an upright prop under a headboard, 1 crossed fallen beams. */
function beam(v: number): Px {
  const p = new Px(16, 24);
  const wood = (x: number, y: number, w: number, h: number, salt: number) =>
    paint(p, x, y, w, h, (px, py) => {
      const u = px - x;
      const t = py - y;
      if (t === 0) return WOOD.l2;
      if (u === 0) return WOOD.l;
      if (u === w - 1 || t === h - 1) return WOOD.d;
      return tone(WOOD, 0.62 + 0.5 * grain(px, py, salt) + (u < 2 ? 0.12 : 0) - (u > w - 3 ? 0.14 : 0));
    });
  if (v === 0) {
    wood(5, 5, 6, 18, 3);
    wood(0, 2, 16, 4, 4); // the headboard
    wood(2, 21, 12, 2, 5); // the sole
    // an iron strap and nails, wedges at the foot
    p.rect(5, 12, 6, 2, IRON.b).rect(5, 12, 6, 1, IRON.l).px(6, 13, IRON.l2).px(9, 13, IRON.l2);
    p.rect(3, 19, 2, 3, WOOD.b).rect(11, 19, 2, 3, WOOD.d);
    p.px(2, 3, IRON.l2).px(13, 3, IRON.l2);
  } else {
    // two beams crossed, one broken, with splinters and a brace
    p.line(2, 21, 13, 6, WOOD.d).line(3, 21, 14, 6, WOOD.b).line(4, 21, 15, 6, WOOD.b).line(2, 20, 13, 5, WOOD.l);
    p.line(13, 21, 2, 7, WOOD.d).line(12, 21, 1, 7, WOOD.b).line(11, 21, 0, 7, WOOD.l).line(12, 20, 1, 6, WOOD.l2);
    wood(1, 19, 14, 4, 9);
    p.rect(2, 6, 3, 2, WOOD.l2).px(1, 5, WOOD.l2).px(5, 5, WOOD.l);
    p.rect(7, 12, 2, 2, IRON.l);
  }
  p.outline(OUTLINE);
  rim(p, WOOD.l2);
  return p;
}

const VOLC = pal('#1c1a20', '#38343f', '#575263', '#7a7488', '#a09aae');
/** A rock spire (16×32 at oy -16, blocks one tile): 0 frosty grey rock, 1 black stone with a glowing crack. */
function spire(v: number): Px {
  const p = new Px(16, 32);
  const c = v === 0 ? ROCK : VOLC;
  paint(p, 0, 0, 16, 32, (x, y) => {
    // a tall leaning thorn: half-width from 1 at the tip to 6.5 at the foot, kinked by the hash
    const t = y / 30;
    const half = 0.8 + Math.pow(t, 0.8) * 5.8 + (t > 0.8 ? (t - 0.8) * 6 : 0);
    const cx = 8.2 + Math.sin(t * 2.4 + v) * 1.3 - (1 - t) * 0.8;
    const u = (x + 0.5 - cx) / half;
    if (Math.abs(u) > 1 || y > 29) return null;
    if (u < -0.82) return c.l2; // a lit ridge
    const facet = Math.floor((u + 1) * 2.4 + y / 7) % 2 ? 0.1 : -0.06;
    return tone(c, 0.78 - (u + 1) * 0.36 + facet + 0.45 * grain(x, y, 40 + v));
  });
  // foot rubble
  lump(p, 0, 25, 7, 6, c, 0.3, 41, 0.3);
  lump(p, 9, 26, 7, 5, c, 0.3, 42, 0.3);
  if (v === 0) {
    // frost on the ridge and tip
    for (const [x, y] of [[8, 2], [7, 3], [8, 4], [6, 9], [5, 10], [4, 17], [3, 24], [9, 14]]) p.px(x!, y!, FROSTW);
  } else {
    // a crack glowing from within
    for (const [x, y] of [[9, 8], [9, 9], [8, 10], [8, 11], [9, 12], [9, 13], [10, 14], [10, 15], [9, 16], [9, 17], [8, 18], [8, 19]]) p.px(x!, y!, y! % 4 === 1 ? EMBER.h : EMBER.m);
  }
  p.outline(OUTLINE);
  rim(p, c.l2, 3);
  if (v) halo(p, 9, 14, 11, EMBER.m, 0.14);
  return p;
}

/** A spider web (32×32 at the origin, blocks 2×2): strung between two gnarled stakes, a spider in the middle; 2 frames. */
function web(f: number): Px {
  const p = new Px(32, 32);
  const cx = 16;
  const cy = 16;
  // the stakes
  for (const sx of [0, 27]) {
    paint(p, sx, 2, 5, 29, (x, y) => {
      const u = x - sx;
      return tone(BARK, 0.7 - u * 0.12 + 0.5 * grain(x, y, 50 + sx) + (y < 6 ? 0.1 : 0));
    });
  }
  p.outline(OUTLINE);
  rim(p, BARK.l2);
  // the web, over a dark backing so the silk shows on any floor
  const spokes = 8;
  const rings = [4, 8, 11.5, 14.5];
  const strands = (c: string, dx: number, dy: number) => {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.2;
      p.line(cx + dx, cy + dy, Math.round(cx + Math.cos(a) * 15.5) + dx, Math.round(cy + Math.sin(a) * 15.5) + dy, c);
    }
    for (const r of rings)
      for (let i = 0; i < spokes; i++) {
        const a0 = (i / spokes) * Math.PI * 2 + 0.2;
        const a1 = ((i + 1) / spokes) * Math.PI * 2 + 0.2;
        const sag = 0.82 + (f ? 0.02 : 0);
        const mx = cx + Math.cos((a0 + a1) / 2) * r * sag;
        const my = cy + Math.sin((a0 + a1) / 2) * r * sag;
        const x0 = Math.round(cx + Math.cos(a0) * r);
        const y0 = Math.round(cy + Math.sin(a0) * r);
        const x1 = Math.round(cx + Math.cos(a1) * r);
        const y1 = Math.round(cy + Math.sin(a1) * r);
        p.line(x0 + dx, y0 + dy, Math.round(mx) + dx, Math.round(my) + dy, c).line(Math.round(mx) + dx, Math.round(my) + dy, x1 + dx, y1 + dy, c);
      }
  };
  p.ellipse(2, 2, 28, 28, 'rgba(210,205,235,0.13)');
  strands('rgba(8,6,14,0.7)', 1, 1);
  strands('#eceaf8', 0, 0);
  // dew
  for (const [x, y] of [[10, 9], [22, 12], [12, 22], [21, 21], [16, 5]]) p.px(x!, y!, '#ffffff');
  // the spider
  const sy = 16 + (f ? 1 : 0);
  p.rect(14, sy - 1, 5, 4, '#15101c').rect(15, sy - 2, 3, 1, '#15101c').px(15, sy, '#c050e0').px(17, sy, '#c050e0').px(16, sy + 1, '#5a4070');
  for (const s of [-1, 1]) {
    p.line(16 + s * 2, sy, 16 + s * 6, sy - 3 + f, '#15101c').line(16 + s * 2, sy + 1, 16 + s * 6, sy + 1, '#15101c');
    p.line(16 + s * 2, sy + 2, 16 + s * 5, sy + 5 - f, '#15101c').line(16 + s * 1, sy - 1, 16 + s * 4, sy - 4, '#15101c');
  }
  return p;
}

// ---------------------------------------------------------------------------
// Surts smedja props
// ---------------------------------------------------------------------------

const SLAG = pal('#2a1c1a', '#523c36', '#7a5e54', '#a28474', '#c8ac9a');
const HOTIRON = pal('#2a2428', '#4a444e', '#6e6a78', '#9c98aa', '#d0ccdc');

/** The forge camp's fire (16×24 at oy -8): an iron brazier on three legs, coals and a hot orange fire; 2 frames. */
function fireSurt(f: number): Px {
  const p = new Px(16, 24);
  // legs
  p.line(4, 17, 2, 23, HOTIRON.d).line(5, 17, 3, 23, HOTIRON.b).line(12, 17, 14, 23, HOTIRON.d).line(11, 17, 13, 23, HOTIRON.b).rect(7, 19, 2, 4, HOTIRON.b).rect(7, 19, 1, 4, HOTIRON.l);
  p.rect(1, 22, 3, 2, HOTIRON.l).rect(12, 22, 3, 2, HOTIRON.d);
  // the bowl
  paint(p, 1, 14, 14, 7, (x, y) => {
    const t = y - 14;
    const half = 7 - t * 0.55;
    const u = (x + 0.5 - 8) / half;
    if (Math.abs(u) > 1) return null;
    if (t === 0) return HOTIRON.l2;
    if (t === 6) return HOTIRON.d;
    return tone(HOTIRON, 0.95 - (u + 1) * 0.5 + 0.3 * grain(x, y, 60));
  });
  p.rect(4, 17, 1, 1, HOTIRON.l2).rect(9, 18, 2, 1, HOTIRON.d2);
  // the coals
  p.rect(2, 14, 12, 2, EMBER.d).rect(3, 14, 10, 1, EMBER.m).px(5, 14, EMBER.h).px(10, 14, EMBER.h).px(8, 15, EMBER.m);
  p.outline(OUTLINE);
  rim(p, HOTIRON.l2, 3);
  flame(p, 8, 14, 9, f ? 13 : 12, f ? 1.4 : -1.4, EMBER.m, EMBER.h, EMBER.hot);
  flame(p, f ? 4 : 12, 14, 4, f ? 6 : 8, 0, EMBER.m, EMBER.h, EMBER.h);
  glowOn(p, 8, 15, 8, '#ffb040', 0.28);
  halo(p, 8, 11, 12, '#ff8a1c', f ? 0.24 : 0.18);
  twinkle(p, f ? 12 : 3, f ? 2 : 4, '#ffd27a', '#ffffff');
  p.px(f ? 5 : 11, f ? 3 : 1, EMBER.hot);
  return p;
}

/** An iron barricade (32×20 at oy -4, two tiles wide): riveted plates on spiked rods, heat in the gaps. */
function barricadeSurt(): Px {
  const p = new Px(32, 20);
  // spiked rods leaning out between plates
  for (let i = 0; i < 6; i++) {
    const x = 2 + i * 5;
    const lean = i % 2 ? 1 : -1;
    p.line(x + 1, 18, x + 1 + lean, 3, HOTIRON.d).line(x + 2, 18, x + 2 + lean, 3, HOTIRON.b).line(x, 18, x + lean, 4, HOTIRON.l);
    p.px(x + 1 + lean, 2, HOTIRON.l2).px(x + 2 + lean, 1, HOTIRON.l2);
  }
  // two iron crossbars and plates
  const bar = (y: number) => {
    p.rect(0, y, 32, 4, HOTIRON.b).rect(0, y, 32, 1, HOTIRON.l2).rect(0, y + 1, 32, 1, HOTIRON.l).rect(0, y + 3, 32, 1, HOTIRON.d);
    for (let x = 2; x < 32; x += 5) p.px(x, y + 2, HOTIRON.l2).px(x + 1, y + 2, HOTIRON.d2);
  };
  bar(8);
  bar(14);
  p.line(1, 17, 29, 8, HOTIRON.d).line(2, 17, 30, 8, HOTIRON.l);
  p.outline(OUTLINE);
  rim(p, HOTIRON.l2, 4);
  // glowing seams: heat leaking between the bars
  for (let x = 4; x < 31; x += 5) {
    p.px(x, 12, EMBER.m).px(x + 1, 12, EMBER.d).px(x, 13, EMBER.h);
  }
  p.px(10, 11, EMBER.h).px(21, 11, EMBER.h).px(15, 18, EMBER.m);
  return p;
}

/** Surts smedja wreckage (16×16): 0 a cracked crucible, 1 a toppled anvil and tongs, 2 a slag heap and broken mould. */
function wreckSurt(v: number): Px {
  const p = new Px(16, 16);
  if (v === 0) {
    // a split crucible lying on its side, slag spilled from it
    lump(p, 1, 3, 11, 11, HOTIRON, 0.25, 70, 0.3);
    p.ellipse(8, 5, 5, 7, HOTIRON.d2).ellipse(9, 6, 3, 5, EMBER.d);
    p.line(3, 4, 5, 8, HOTIRON.d2).line(5, 8, 4, 11, HOTIRON.d2).px(4, 6, EMBER.m);
    p.rect(1, 9, 2, 3, HOTIRON.d).rect(0, 7, 2, 1, HOTIRON.l);
    p.ellipse(9, 11, 7, 4, EMBER.m).ellipse(10, 12, 4, 2, EMBER.h);
    p.px(11, 12, EMBER.hot);
    p.outline(OUTLINE);
    rim(p, HOTIRON.l2, 2);
  } else if (v === 1) {
    // an anvil on its side, a horn, a crack; tongs beside it
    p.rect(2, 6, 11, 4, HOTIRON.b).rect(2, 6, 11, 1, HOTIRON.l2).rect(2, 7, 11, 1, HOTIRON.l).rect(2, 9, 11, 1, HOTIRON.d);
    p.rect(0, 7, 2, 2, HOTIRON.l).rect(12, 7, 2, 3, HOTIRON.d).rect(4, 10, 7, 3, HOTIRON.d).rect(4, 10, 7, 1, HOTIRON.b);
    p.line(7, 6, 8, 9, HOTIRON.d2).px(8, 9, EMBER.m);
    p.line(2, 14, 12, 13, HOTIRON.l).line(3, 15, 13, 14, HOTIRON.d).line(10, 13, 14, 11, HOTIRON.l).px(14, 11, EMBER.h);
    p.outline(OUTLINE);
    rim(p, HOTIRON.l2, 2);
  } else {
    // a heap of slag with embers in its cracks, broken mould plates leaning on it
    lump(p, 1, 5, 11, 9, SLAG, 0.35, 71, 0.3);
    lump(p, 8, 8, 7, 6, SLAG, 0.35, 72, 0.3);
    p.rect(11, 3, 3, 8, HOTIRON.b).rect(11, 3, 1, 8, HOTIRON.l).rect(13, 4, 1, 7, HOTIRON.d).px(12, 5, HOTIRON.d2);
    p.outline(OUTLINE);
    rim(p, SLAG.l2, 2);
    for (const [x, y] of [[4, 8], [5, 9], [6, 9], [7, 10], [9, 11], [10, 12], [3, 11], [8, 7]] as const) p.px(x, y, (x + y) % 3 ? EMBER.m : EMBER.h);
  }
  glowOn(p, 8, 10, 8, '#ff9030', 0.16);
  return p;
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

/** The dungeon terrain tile pictures, registered in the terrain sheet. Keys follow the terrain names ('chasm', 'bridge_wood' ...). */
export interface DungeonTerrain {
  /** A chasm cell with its edge mask (1 up, 2 right, 4 down, 8 left = that side borders other ground). */
  chasm(mask: number, x: number, y: number): number;
  /**
   * A bridge cell. `axis` is the way it is crossed ('h' walks along x). `side` is the cell's place across the crossing:
   * 'mid' fills the tile edge to edge, 'left'/'right' (top/bottom for 'h', left/right for 'v') keep a rail on the outer
   * edge with a strip of hazard beyond it, 'single' is a one-wide bridge. `end` 'start'/'end' puts a shore where the deck
   * meets the floor (the cells at the low and high end of the crossing); 'mid' cells have no ends. `frame` 0/1 is the
   * hazard's animation. Bridges in the game are at least 3 wide: left, mid..., right.
   */
  bridge(look: BridgeLook, axis: 'h' | 'v', over: BridgeOver, side: BridgeSide, end: BridgeEnd, x: number, y: number, frame: number): number;
  /** Surts smedja's cooled crust (walkable). */
  crust(x: number, y: number): number;
  /** Crust with a glowing vent hole, 2 frames. */
  vent(x: number, y: number, frame: number): number;
  /** Which neighbours count as the same ground for a chasm's edges (the same rule as lava and water). */
  chasmEdgeGroup: (n: string | undefined) => boolean;
}

export function drawDungeonTerrain(add: (p: Px) => number): DungeonTerrain {
  const chasm = n(16, (m) => n(m ? 2 : 4, (v) => add(chasmTile(m, v))));
  const bridges = new Map<string, number>();
  const key = (look: string, axis: string, over: string, side: string, end: string, v: number, f: number) => `${look}/${axis}/${over}/${side}/${end}/${v}/${f}`;
  for (const look of BRIDGE_LOOKS)
    for (const axis of ['h', 'v'] as const)
      for (const over of BRIDGE_OVERS)
        for (const side of ['single', 'left', 'mid', 'right'] as const)
          for (const end of side === 'mid' ? (['none'] as const) : (['none', 'start', 'end'] as const))
            for (let v = 0; v < (side === 'mid' || side === 'single' ? 2 : 1); v++)
              for (let f = 0; f < 2; f++)
                bridges.set(key(look, axis, over, side, end, v, f), over === 'chasm' && f ? bridges.get(key(look, axis, over, side, end, v, 0))! : add(bridgeTile(look, axis, over, side, end, v, f)));
  const crust = n(6, (v) => add(crustTile(v)));
  const vent = n(2, (f) => add(crustTile(6, true, f)));
  return {
    chasm: (mask, x, y) => {
      const m = mask & 15;
      const row = chasm[m]!;
      return row[hash2(x, y) % row.length]!;
    },
    bridge: (look, axis, over, side, end, x, y, frame) => bridges.get(key(look, axis, over, side, side === 'mid' ? 'none' : end, side === 'mid' || side === 'single' ? hash2(x, y) % 2 : 0, frame & 1))!,
    crust: (x, y) => crust[[0, 0, 1, 2, 3, 0, 4, 5, 2, 0][hash2(x, y) % 10]!]!,
    vent: (_x, _y, frame) => vent[frame & 1]!,
    chasmEdgeGroup: (nb) => nb === 'chasm' || nb === undefined,
  };
}

export function drawDungeonTerrainObjects(set: SetArt): void {
  set('blocker_coral', n(2, coral), 0, -8);
  set('blocker_mirror', n(2, mirror), 0, -16, true);
  set('blocker_beam', n(2, beam), 0, -8);
  set('blocker_spire', n(2, spire), 0, -16);
  set('blocker_web', n(2, web), 0, 0, true);
  set('vent_surt', n(2, (f) => ventObject(f)), 0, 0, true);
  set('prop_fire_surt', n(2, fireSurt), 0, -8, true);
  set('prop_barricade_surt', [barricadeSurt()], 0, -4);
  set('prop_wreck_surt', n(3, wreckSurt));
}

/** A hot vent as an object (16×16): a low crust mound with a glowing mouth and heat rising; 2 frames. */
function ventObject(f: number): Px {
  const p = new Px(16, 16);
  lump(p, 0, 5, 16, 11, SLAG, 0.35, 80, 0.2);
  paint(p, 3, 6, 10, 6, (x, y) => (Math.hypot((x + 0.5 - 8) / 4.8, (y + 0.5 - 9) / 2.6) <= 1 ? (f ? EMBER.h : EMBER.m) : null));
  p.rect(6, 8, 4, 2, f ? EMBER.hot : EMBER.h);
  p.outline(OUTLINE);
  rim(p, SLAG.l2, 2);
  // heat and sparks rising
  for (let i = 0; i < 4; i++) p.px(7 + ((i + f) % 3), 6 - i - (f ? 0 : 1), i < 2 ? EMBER.h : 'rgba(255,170,80,0.6)');
  halo(p, 8, 8, 9, '#ff8a1c', f ? 0.26 : 0.18);
  return p;
}

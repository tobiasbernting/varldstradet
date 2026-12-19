// Tinget vid Asken and the holmar (DESIGN.md 7.5): the foot of Yggdrasil's trunk with the nine root doors, the
// turf-roofed longhouse every hero lives in, Sagahallen, Budkavlen (the party board) and Grinden (a holme's gate).
// Same rules as the dungeons' art: light from the top-left, outlined, nothing gory.
import { OUTLINE, Px } from './px.js';
import { GOLD, grain, halo, light, lump, pal, paint, tone, twinkle } from './saga.ts';

type SetArt = (kind: string, frames: Px[], ox?: number, oy?: number, animated?: boolean) => void;
const n = <T>(count: number, f: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => f(i));

/** What each root door shows of its world (in DUNGEON_IDS order): sky to ground, and motes that move per frame. */
interface WorldGlimpse {
  sky: string;
  mid: string;
  low: string;
  ground: string;
  glow: string;
  mote: string;
  motes: (f: number) => [number, number][];
}
const fall = (f: number, pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [x, (y + f * 3) % 30]);
const rise = (f: number, pts: [number, number][]): [number, number][] => pts.map(([x, y]) => [x, 33 - ((33 - y + f * 3) % 30)]);
const WORLDS: WorldGlimpse[] = [
  // Draugkryptan: green ghost-lights in a dark crypt
  { sky: '#0c140e', mid: '#142418', low: '#1e3624', ground: '#3c5a3a', glow: '#9cff8a', mote: '#b8ffa8', motes: (f) => rise(f, [[5, 20], [13, 12], [9, 28]]) },
  // Frostjättens borg: snow falling on blue ice
  { sky: '#1a2a4a', mid: '#2c4a74', low: '#5a86b4', ground: '#dceeff', glow: '#8ad8ff', mote: '#ffffff', motes: (f) => fall(f, [[3, 4], [8, 12], [14, 2], [11, 20], [5, 24], [16, 16]]) },
  // Surts smedja: lava light and rising embers
  { sky: '#1a0c0a', mid: '#3a140c', low: '#8a2a10', ground: '#ff8a2a', glow: '#ff8a3a', mote: '#ffd070', motes: (f) => rise(f, [[6, 22], [12, 16], [15, 26], [9, 10]]) },
  // Helheim: teal mist over still water
  { sky: '#0c1a1c', mid: '#14302e', low: '#22504a', ground: '#4a8a7a', glow: '#7ae0c0', mote: '#a8fff0', motes: (f) => [[4 + f, 18], [12 - f, 22], [8, 14 + f]] },
  // Svartalfheims gruvor: gold glinting in dark rock
  { sky: '#16120c', mid: '#2a2216', low: '#4a3a22', ground: '#d8a830', glow: '#ffd23f', mote: '#fff0a0', motes: (f) => (f ? [[4, 24], [14, 18], [9, 30]] : [[7, 20], [12, 28], [3, 16]]) },
  // Havsormens tempel: deep sea, bubbles rising
  { sky: '#06182a', mid: '#0c2c48', low: '#1a4a70', ground: '#3a8aa8', glow: '#3ac8d8', mote: '#bff4ff', motes: (f) => rise(f, [[5, 26], [10, 18], [15, 22]]) },
  // Alvernas lund: violet glow and fireflies among mushrooms
  { sky: '#140c22', mid: '#24163c', low: '#3a2460', ground: '#7a4ab0', glow: '#d8a0ff', mote: '#ffe0ff', motes: (f) => (f ? [[4, 14], [13, 20], [8, 26]] : [[6, 18], [11, 12], [15, 24]]) },
  // Fenrisklyftan: moonlit ice under a pale sky
  { sky: '#1e2438', mid: '#3a4460', low: '#7a8ab0', ground: '#e8eef8', glow: '#c8d8ff', mote: '#ffffff', motes: (f) => fall(f, [[6, 6], [12, 14], [3, 22]]) },
  // Bifrost: rainbow bands
  { sky: '#ff70c0', mid: '#ffd23f', low: '#7ae0c0', ground: '#8ab8ff', glow: '#ff70c0', mote: '#ffffff', motes: (f) => (f ? [[5, 8], [14, 20]] : [[10, 14], [4, 26]]) },
];

/** The foot of Yggdrasil's trunk, rising out of sight, with the nine root doors to the worlds (352x256). */
function askTrunk(f: number): Px {
  const p = new Px(352, 256);
  const bark = pal('#3a3430', '#5a524a', '#7e766a', '#a49a8a', '#c8bea8');
  const root = pal('#3a2e24', '#5a4836', '#7a644c', '#9c8464', '#bca684');
  const moss = pal('#1e3a1a', '#2e5426', '#447434', '#5e9444', '#86b85c');
  const cx = 176;
  // the trunk: wide at the top edge, flaring into roots at the bottom
  paint(p, 0, 0, 352, 256, (x, y) => {
    const t = y / 256;
    const half = 92 + Math.pow(t, 3) * 90 + Math.sin(y * 0.05) * 3;
    const dx = (x + 0.5 - cx) / half;
    if (Math.abs(dx) > 1) return null;
    const furrow = Math.abs(Math.sin((x - cx) * 0.21 + Math.sin(y * 0.03) * 2 + (x - cx) * (x - cx) * 0.0002)) < 0.13;
    if (furrow) return bark.d2;
    const v = light(dx, -0.1, Math.sqrt(Math.max(0, 1 - dx * dx))) + 0.3 * grain(x, y, 701);
    return tone(bark, v);
  });
  // moss on the lower trunk
  for (let i = 0; i < 400; i++) {
    const x = (i * 97) % 352, y = 150 + ((i * 53) % 100);
    if (p.ctx.getImageData(x, y, 1, 1).data[3] && grain(x, y, 702) > 0.1) p.px(x, y, i % 3 ? moss.b : moss.l);
  }
  // great roots running out left and right along the ground
  const rootLine = (x0: number, y0: number, x1: number, y1: number, w: number, salt: number) => {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * 3.14) * -6, r = w * (1 - t * 0.75);
      lump(p, x - r, y - r * 0.7, r * 2, r * 1.4, root, 0.25, salt + i, 0.3);
    }
  };
  rootLine(60, 236, 2, 250, 14, 720); rootLine(292, 236, 350, 250, 14, 790);
  // nine doors into the roots, one for each world
  const worlds = WORLDS.map((w) => w.glow);
  for (let i = 0; i < 9; i++) {
    const x = 32 + i * 36, y = 206, w = 20, h = 34;
    const c = worlds[i]!;
    // carved frame
    paint(p, x - 3, y - 4, w + 6, h + 4, (px, py) => {
      const dx = px + 0.5 - (x + w / 2), dy = py + 0.5 - (y + 10);
      const inArch = dy < 0 ? Math.hypot(dx, dy) < w / 2 + 3 : Math.abs(dx) < w / 2 + 3;
      return inArch ? root.l : null;
    });
    // a glimpse of the world inside: its sky darkening upwards, and what moves there
    const W = WORLDS[i]!;
    const inside = (px: number, py: number) => {
      const dx = px + 0.5 - (x + w / 2), dy = py + 0.5 - (y + 10);
      return dy < 0 ? Math.hypot(dx, dy) < w / 2 : Math.abs(dx) < w / 2;
    };
    paint(p, x, y, w, h, (px, py) => {
      if (!inside(px, py)) return null;
      const k = (py - y) / h;
      return k > 0.82 ? W.ground : k > 0.55 ? W.low : k > 0.28 ? W.mid : W.sky;
    });
    for (const [mx, my] of W.motes(f)) if (inside(x + mx, y + my)) p.px(x + mx, y + my, W.mote);
    // a rune over the door
    p.rect(x + w / 2, y - 12, 1, 5, c).px(x + w / 2 + 1, y - 11, c).px(x + w / 2 - 1, y - 9, c);
  }
  p.outline('#14100c');
  for (let i = 0; i < 9; i++) halo(p, 42 + i * 36, 236, 18, worlds[i]!, f ? 0.3 : 0.22);
  // golden leaves drifting down from the crown far above
  const leaves: [number, number][] = f ? [[40, 30], [300, 60], [120, 120], [250, 20], [330, 160], [20, 180]] : [[60, 50], [280, 90], [140, 140], [230, 40], [320, 180], [10, 150]];
  for (const [x, y] of leaves) p.px(x, y, GOLD.l).px(x + 1, y, GOLD.b);
  return p;
}

/** The Longhouse with a turf roof: a hero's home (96x80). */
function longhouse(f: number): Px {
  const p = new Px(96, 80);
  const wood = pal('#2e1e14', '#4a3220', '#6a4a2e', '#8c6840', '#b08a5a');
  const turf = pal('#1e3a1a', '#2e5426', '#447434', '#5e9444', '#86b85c');
  const stone = pal('#3a3a40', '#55555e', '#74747e', '#9a9aa4', '#c0c0c8');
  p.rect(4, 72, 88, 8, stone.b).rect(4, 72, 88, 1, stone.l).rect(4, 79, 88, 1, stone.d2);
  for (let x = 10; x < 92; x += 11) p.rect(x, 73, 1, 6, stone.d);
  paint(p, 8, 42, 80, 30, (x, y) => ((x - 8) % 5 === 0 ? wood.d2 : tone(wood, 0.5 + 0.35 * grain(x, y, 601) + (y > 66 ? -0.3 : 0))));
  // the turf roof, thick and rounded, sagging along the ridge
  paint(p, 0, 6, 96, 42, (x, y) => {
    const t = (x + 0.5 - 48) / 48;
    const top = 12 - 7 * t * t;
    const eave = 46 + 2 * t * t;
    if (y < top || y > eave) return null;
    const v = 0.85 - ((y - top) / (eave - top)) * 0.55 + 0.35 * grain(x, y, 602);
    return tone(turf, v);
  });
  // grass tufts and flowers on the roof
  for (let i = 0; i < 26; i++) {
    const x = 4 + ((i * 29) % 88), y = 12 + ((i * 17) % 30);
    if (p.ctx.getImageData(x, y, 1, 1).data[3]) {
      p.px(x, y - 1, turf.l2).px(x + 1, y - 2, turf.l);
      if (i % 5 === 0) p.px(x, y - 2, i % 2 ? '#ffd23f' : '#f0f0ff');
    }
  }
  p.rect(6, 46, 84, 2, '#1a120c');
  // crossed bargeboards with dragon heads
  for (const [x0, dir] of [[2, 1], [94, -1]] as const) {
    p.line(x0, 2, x0 + dir * 10, 20, wood.l).line(x0 + dir, 2, x0 + dir * 11, 20, wood.b);
    p.line(x0 + dir * 10, 2, x0, 20, wood.l).line(x0 + dir * 11, 2, x0 + dir, 20, wood.b);
    lump(p, x0 - 3, 0, 6, 5, wood, 0.2, 610, 0.3);
    lump(p, x0 + dir * 10 - 3, 0, 6, 5, wood, 0.2, 611, 0.3);
  }
  // door with carved frame, shields, windows (lit at night: clientljs art.ts LIT_KINDS)
  p.rect(40, 52, 16, 20, '#1a120c').rect(38, 50, 20, 2, wood.l).rect(38, 50, 2, 22, wood.l).rect(56, 50, 2, 22, wood.d);
  p.rect(42, 54, 6, 18, wood.b).rect(49, 54, 6, 18, wood.b).px(47, 62, '#ffd23f').px(49, 62, '#ffd23f');
  [[18, '#c43a2a'], [30, '#2a5ac4'], [66, '#e8b830'], [78, '#2a8a4a']].forEach(([x, c]) => p.circle(x as number, 58, 4, c as string).circle(x as number, 58, 1, '#d8d0b8'));
  for (const x of [22, 70]) p.rect(x, 66, 5, 4, '#a8cce8').px(x, 66, '#cce4f8').px(x + 1, 66, '#cce4f8');
  p.outline(OUTLINE);
  // smoke from the roof hole
  p.px(48, 4, '#9a9aa4').px(49, 2, '#b0b0b8').px(47, 0, '#c8c8d0');
  return p;
}

/** Sagahallen: a long hall with a boat-shaped roof and crossed dragon-head gables (112x80). */
function sagaHall(f: number): Px {
  const p = new Px(112, 80);
  const wood = pal('#2e1e14', '#4a3220', '#6a4a2e', '#8c6840', '#b08a5a');
  const roof = pal('#2a2016', '#423222', '#5e4a32', '#7a6444', '#9a8460');
  const stone = pal('#3a3a40', '#55555e', '#74747e', '#9a9aa4', '#c0c0c8');
  // stone footing
  p.rect(4, 72, 104, 8, stone.b).rect(4, 72, 104, 1, stone.l).rect(4, 79, 104, 1, stone.d2);
  for (let x = 10; x < 108; x += 12) p.rect(x, 73, 1, 6, stone.d);
  // walls: standing planks, slightly bowed
  paint(p, 8, 40, 96, 32, (x, y) => ((x - 8) % 5 === 0 ? wood.d2 : tone(wood, 0.5 + 0.35 * grain(x, y, 501) + (y > 66 ? -0.3 : 0))));
  // the roof: shingles, the ridge sagging like an upturned boat
  paint(p, 0, 6, 112, 40, (x, y) => {
    const t = (x + 0.5 - 56) / 56;
    const top = 14 - 8 * t * t; // ends rise
    const eave = 44 + 3 * t * t;
    if (y < top || y > eave) return null;
    const row = Math.floor((y - top) / 4);
    const sh = (x + row * 3) % 6 === 0 || (y - top) % 4 === 3;
    return sh ? roof.d : tone(roof, 0.75 - (y - top) / (eave - top) * 0.5 + 0.2 * grain(x, y, 502));
  });
  p.rect(6, 44, 100, 2, roof.d2);
  // crossed bargeboards with dragon heads at both gables
  for (const [x0, dir] of [[2, 1], [110, -1]] as const) {
    p.line(x0, 2, x0 + dir * 12, 22, wood.l).line(x0 + dir, 2, x0 + dir * 13, 22, wood.b);
    p.line(x0 + dir * 12, 2, x0, 22, wood.l).line(x0 + dir * 13, 2, x0 + dir, 22, wood.b);
    lump(p, x0 - 3 + (dir > 0 ? -1 : 0), 0, 6, 5, wood, 0.2, 510, 0.3);
    lump(p, x0 + dir * 12 - 3, 0, 6, 5, wood, 0.2, 511, 0.3);
  }
  // the door, with a carved frame and a gold knot
  p.rect(48, 50, 16, 22, '#1a120c').rect(46, 48, 20, 2, wood.l).rect(46, 48, 2, 24, wood.l).rect(64, 48, 2, 24, wood.d);
  p.rect(50, 52, 6, 20, wood.b).rect(57, 52, 6, 20, wood.b).px(55, 62, '#ffd23f').px(57, 62, '#ffd23f');
  // round shields along the wall
  const sc = ['#c43a2a', '#2a5ac4', '#e8b830', '#2a8a4a', '#c43a2a', '#2a5ac4'];
  [16, 28, 38, 74, 84, 96].forEach((x, i) => { p.circle(x, 56, 4, sc[i]!).circle(x, 56, 1, '#d8d0b8').px(x - 2, 54, '#ffffff'); });
  // windows (lit at night: clientljs art.ts LIT_KINDS)
  for (const x of [24, 88]) p.rect(x, 64, 5, 4, '#a8cce8').px(x, 64, '#cce4f8').px(x + 1, 64, '#cce4f8');
  p.outline(OUTLINE);
  // smoke hole glow on the ridge
  halo(p, 56, 10, 8, '#ffb060', f ? 0.18 : 0.12);
  return p;
}

/** Budkavlen: the party board, a little roofed board with cards pinned on and the carved baton hanging from it (48x48). */
function partyBoard(f: number): Px {
  const p = new Px(48, 48);
  const wood = pal('#3a2618', '#5a3c24', '#7a5634', '#9c7448', '#c09a68');
  const roof = pal('#3a1e14', '#5e2e1e', '#8a4028', '#b45a36', '#d8804c');
  // posts
  p.rect(6, 14, 4, 34, wood.b).rect(6, 14, 1, 34, wood.l).rect(9, 14, 1, 34, wood.d);
  p.rect(38, 14, 4, 34, wood.b).rect(38, 14, 1, 34, wood.l).rect(41, 14, 1, 34, wood.d);
  // board
  paint(p, 4, 16, 40, 22, (x, y) => ((y - 16) % 5 === 4 ? wood.d : tone(wood, 0.55 + 0.4 * grain(x, y, 301))));
  p.rect(4, 16, 40, 1, wood.l2).rect(4, 37, 40, 1, wood.d2);
  // roof with dragon-head ends
  paint(p, 0, 4, 48, 12, (x, y) => {
    const half = 24 - (y - 4) * 0 ;
    const top = 4 + Math.abs(x + 0.5 - 24) * 0.35;
    if (y < top) return null;
    return (x + y) % 4 === 0 ? roof.d : y - top < 1.5 ? roof.l : roof.b;
  });
  p.rect(0, 14, 48, 2, roof.d2);
  p.rect(0, 10, 3, 3, wood.l).px(0, 9, wood.l2).px(46, 9, wood.l2).rect(45, 10, 3, 3, wood.l);
  // cards: each a dungeon's colour, with little hero dots (the members)
  const cards: [number, number, string, number][] = [[7, 19, '#8ad8ff', 2], [17, 18, '#ff8a3a', 3], [27, 20, '#9cff8a', 1], [35, 18, '#d8a0ff', 4], [12, 28, '#ffd23f', 2], [24, 29, '#7ae0c0', 1]];
  for (const [x, y, c, n] of cards) {
    p.rect(x, y, 8, 7, '#f4ecd8').rect(x, y, 8, 2, c).px(x + 3, y - 1, '#c43a2a');
    for (let k = 0; k < 4; k++) p.px(x + 1 + k * 2, y + 4, k < n ? '#3a2a1a' : '#cbbf9e');
  }
  // the budkavle: a carved baton on a cord
  p.line(36, 38, 36, 41, '#d8c090');
  p.rect(33, 41, 8, 3, wood.l).rect(33, 43, 8, 1, wood.d).px(34, 42, '#c43a2a').px(37, 42, '#c43a2a').px(39, 42, '#c43a2a');
  p.outline(OUTLINE);
  if (f) twinkle(p, 21, 18, '#fff3b0');
  return p;
}

/** Grinden: a carved wooden gate with dragon-head posts, open, for the way between a Gården and the town (48x48). */
function yardGate(f: number): Px {
  const p = new Px(48, 48);
  const wood = pal('#3a2618', '#5a3c24', '#7a5634', '#9c7448', '#c09a68');
  for (const x of [4, 38]) {
    p.rect(x, 10, 6, 38, wood.b).rect(x, 10, 2, 38, wood.l).rect(x + 5, 10, 1, 38, wood.d);
    for (let y = 16; y < 46; y += 6) p.rect(x + 1, y, 4, 1, wood.d);
    // dragon head on top
    lump(p, x - 1, 2, 8, 9, wood, 0.2, 400 + x, 0.3);
    p.px(x + (x < 20 ? 6 : 0), 5, '#ffd23f');
  }
  // cross beam with runes
  p.rect(2, 12, 44, 4, wood.l).rect(2, 15, 44, 1, wood.d);
  for (let x = 12; x < 36; x += 4) p.rect(x, 13, 1, 2, '#f0b030');
  // open gate leaves
  paint(p, 10, 20, 6, 24, (x, y) => (y % 4 === 0 ? wood.d : wood.b));
  paint(p, 32, 20, 6, 24, (x, y) => (y % 4 === 0 ? wood.d : wood.b));
  p.outline(OUTLINE);
  p.px(24, 14, f ? '#fff0a0' : '#f0b030');
  return halo(p, 24, 14, 8, '#ffd23f', f ? 0.2 : 0.12);
}

/** Klädkistan: the holme's wardrobe, a carved sea chest with iron bands and a rune on the lid (32x24). */
function seaChest(f: number): Px {
  const p = new Px(32, 24);
  const wood = pal('#2e1e14', '#4a3220', '#6a4a2e', '#8c6840', '#b08a5a');
  const iron = pal('#1e1e24', '#34343c', '#50505a', '#74747e', '#a0a0aa');
  // the body, then the curved lid
  paint(p, 2, 10, 28, 13, (x, y) => tone(wood, 0.45 + 0.3 * grain(x, y, 701) - (y > 19 ? 0.2 : 0)));
  paint(p, 1, 3, 30, 8, (x, y) => {
    const t = (x + 0.5 - 16) / 15;
    if (y < 3 + 3 * t * t) return null;
    return tone(wood, 0.75 - (y - 3) * 0.05 + 0.25 * grain(x, y, 702));
  });
  p.rect(1, 10, 30, 1, wood.d2);
  // iron bands and the lock
  for (const x of [5, 25]) p.rect(x, 4, 2, 19, iron.b).rect(x, 4, 1, 19, iron.l);
  p.rect(14, 9, 4, 5, iron.b).rect(14, 9, 4, 1, iron.l).px(16, 12, '#1a120c');
  // a rune on the lid that glows softly
  const g = f ? '#ffe070' : '#f0b030';
  p.px(11, 6, g).px(11, 7, g).px(11, 8, g).px(12, 6, g).px(13, 7, g);
  p.px(19, 6, g).px(20, 7, g).px(21, 8, g).px(21, 6, g).px(19, 8, g);
  // feet
  p.rect(3, 22, 3, 2, wood.d2).rect(26, 22, 3, 2, wood.d2);
  p.outline(OUTLINE);
  return p;
}

/** Hundkojan: the pet's own little turf-roofed hut with a carved round door (32x32). */
function houndHut(f: number): Px {
  const p = new Px(32, 32);
  const wood = pal('#2e1e14', '#4a3220', '#6a4a2e', '#8c6840', '#b08a5a');
  const turf = pal('#1e3a1a', '#2e5426', '#447434', '#5e9444', '#86b85c');
  const stone = pal('#3a3a40', '#55555e', '#74747e', '#9a9aa4', '#c0c0c8');
  p.rect(2, 28, 28, 4, stone.b).rect(2, 28, 28, 1, stone.l);
  paint(p, 4, 15, 24, 13, (x, y) => ((x - 4) % 4 === 0 ? wood.d2 : tone(wood, 0.5 + 0.3 * grain(x, y, 711))));
  paint(p, 0, 2, 32, 15, (x, y) => {
    const t = (x + 0.5 - 16) / 16;
    if (y < 5 - 3 * (1 - t * t) || y > 15 + t * t) return null;
    return tone(turf, 0.85 - ((y - 2) / 14) * 0.5 + 0.35 * grain(x, y, 712));
  });
  p.px(9, 4, '#ffd23f').px(22, 5, '#f0f0ff').px(15, 2, turf.l2);
  p.rect(2, 15, 28, 1, '#1a120c');
  // the round door, with a bowl beside it
  p.circle(16, 23, 5, '#1a120c').rect(11, 23, 11, 5, '#1a120c');
  p.circle(16, 23, 6, wood.l).circle(16, 23, 5, '#1a120c');
  p.rect(11, 23, 11, 5, '#1a120c');
  p.rect(24, 26, 5, 2, '#c43a2a').rect(25, 25, 3, 1, '#e8d8b0');
  // a small dragon head over the door
  lump(p, 14, 13, 4, 3, wood, 0.2, 713, 0.3);
  p.px(17, 14, f ? '#ffe070' : '#f0b030');
  p.outline(OUTLINE);
  return p;
}

/** Sagaboken: a carved lectern with the saga's book open on it, its runes glowing softly (16x32, in the house). */
function sagaLectern(f: number): Px {
  const p = new Px(16, 32);
  const wood = pal('#2e1e14', '#4a3220', '#6a4a2e', '#8c6840', '#b08a5a');
  // the foot and the carved post
  p.rect(3, 28, 10, 3, wood.d).rect(3, 28, 10, 1, wood.l);
  p.rect(6, 14, 4, 15, wood.b).rect(6, 14, 1, 15, wood.l).rect(9, 14, 1, 15, wood.d);
  for (let y = 17; y < 27; y += 3) p.px(7, y, wood.d2).px(8, y + 1, wood.d2);
  // the slanted desk
  paint(p, 1, 8, 14, 7, (x, y) => (y >= 8 + Math.floor((15 - x) / 5) ? tone(wood, 0.55 + 0.3 * grain(x, y, 721)) : null));
  // the open book: two cream pages with red and gold runes, a ribbon
  paint(p, 2, 5, 12, 6, (x, y) => (y >= 5 + Math.floor((14 - x) / 6) ? (x === 7 || x === 8 ? '#c8b890' : '#efe4c4') : null));
  const g = f ? '#ffe070' : '#f0b030';
  // lines of runes on both pages (short strokes, never dots that could read as eyes), a gold one that glows
  for (const [x0, x1] of [[3, 6], [10, 13]] as const)
    for (const y of [7, 9]) for (let x = x0; x < x1; x++) if ((x + y) % 4 !== 0) p.px(x, y, y === 7 && x === x0 ? g : '#7a5a40');
  p.px(8, 11, '#c43a2a').px(8, 12, '#c43a2a');
  // a dragon head on the desk's front edge
  lump(p, 12, 11, 4, 3, wood, 0.2, 722, 0.3);
  p.px(14, 12, g);
  p.outline(OUTLINE);
  return halo(p, 8, 6, 7, '#ffd23f', f ? 0.18 : 0.1);
}

/**
 * Winter (snow on the ground, and all of jul): the same picture with snow lying on every surface that faces up, a
 * blue-grey lip where the light catches it and two pixels of white below. The client picks `<kind>_snow` when it snows.
 */
function snowCap(src: Px): Px {
  const p = new Px(src.w, src.h);
  p.ctx.drawImage(src.canvas, 0, 0);
  const img = p.ctx.getImageData(0, 0, p.w, p.h);
  const d = img.data;
  const a = (x: number, y: number) => (y < 0 ? 0 : d[(y * p.w + x) * 4 + 3]!);
  const tops: [number, number][] = [];
  for (let x = 0; x < p.w; x++) for (let y = 0; y < p.h; y++) if (a(x, y) >= 200 && a(x, y - 1) < 100) tops.push([x, y]);
  // turf and moss (the green of a roof) lie under snow: white with a blue-grey shade where it was dark
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = (y * p.w + x) * 4;
      const [r, g, b] = [d[i]!, d[i + 1]!, d[i + 2]!];
      if (d[i + 3]! < 200 || g < r + 12 || g < b + 12 || g > r + 80) continue; // (not a painted green shield)
      const lum = (r + g + b) / 3;
      p.px(x, y, lum > 70 ? (grain(x, y, 933) > 0.35 ? '#dce8f4' : '#f0f6ff') : '#9ab0c8');
    }
  for (const [x, y] of tops) {
    const cols = ['#9ab0c8', '#f4f8ff', grain(x, y, 931) > 0.2 ? '#dce8f4' : '#f4f8ff'];
    for (let k = 0; k < 3 && y + k < p.h && a(x, y + k) >= 200; k++) p.px(x, y + k, cols[k]!);
  }
  return p;
}
const withSnow = (frames: Px[]): Px[] => frames.map(snowCap);

export function drawTinget(set: SetArt): void {
  set('ask_trunk', n(2, askTrunk), 0, 0, true);
  const snowable: [string, Px[], number, number][] = [
    ['longhouse', n(2, longhouse), -16, -64],
    ['saga_hall', n(2, sagaHall), -16, -64],
    ['party_board', n(2, partyBoard), -16, -32],
    ['yard_gate', n(2, yardGate), -16, -32],
    ['zone_pass', n(2, yardGate), -16, -32], // v2: a zone's gate (zones.ts), until Astra paints the passes
    ['sea_chest', n(2, seaChest), 0, -8],
    ['hound_hut', n(2, houndHut), 0, -16],
  ];
  for (const [kind, frames, ox, oy] of snowable) {
    set(kind, frames, ox, oy, true);
    set(`${kind}_snow`, withSnow(frames), ox, oy, true);
  }
  set('saga_lectern', n(2, sagaLectern), 0, -16, true);
}

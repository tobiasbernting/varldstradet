// The scenery beside "Vem är du?": three small worlds in turn (the hearth at home, Tinget vid Asken, Frostjättens borg), drawn
// on their own canvas behind the roster with a fixed pixel grid and scaled with nearest-neighbour. Each scene's still parts are
// drawn once per size; only the fire, the snow, the leaves, the fireflies and the aurora move. The canvas is never in the focus
// or input path: the roster beside it is plain DOM.
//
// It follows the calm screen (a fully lit scene, frozen, no cycling) and the effects setting (reduced: fewer particles, off:
// none), pauses while the page is hidden and stops drawing when the picker closes. Resizing reframes the scene around its focal
// point (the fire and the dog, the glowing trunk, the castle gate) without restarting the cycle.
import { calm } from '../a11y.ts';
import { effectiveFx } from '../fxprefs.ts';
import { paintedArt } from './painted.ts';

export interface SceneInfo {
  /** The Swedish name shown under the scene. */
  name: string;
}
export const SCENES: readonly SceneInfo[] = [{ name: 'Vid härden' }, { name: 'Tinget vid Asken' }, { name: 'Frostjättens borg' }];
/** How long each scene stays (s), and the fade through dark blue at each end. */
export const SCENE_S = 14;
const FADE_S = 0.7;
const FADE_RGB = '20, 32, 58';
/** The smallest box the focal art needs (logical pixels): the pixel size is picked so it fits. */
const FOCAL_W = 150;
const FOCAL_H = 108;
/** Drawing rate: the art moves in whole pixels, this is smooth enough and spares the battery. */
const FPS = 20;

type G = CanvasRenderingContext2D;
/** Where the focal art stands: its centre and the ground line. */
interface Frame {
  W: number;
  H: number;
  fx: number;
  by: number;
}
interface Scene {
  back(g: G, f: Frame): void;
  /** Moving things between the back and the front (the aurora behind the castle). */
  mid?(g: G, f: Frame, t: number, n: number): void;
  front?(g: G, f: Frame): void;
  /** Moving things over everything (n: how many particles, 0..1). */
  top(g: G, f: Frame, t: number, n: number): void;
}

// ---------------------------------------------------------------------------------------------------------------- helpers

const rect = (g: G, x: number, y: number, w: number, h: number, c: string): void => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const px = (g: G, x: number, y: number, c: string): void => rect(g, x, y, 1, 1, c);
/** A filled pixel circle (or ellipse with ry). */
function disc(g: G, cx: number, cy: number, r: number, c: string, ry = r): void {
  g.fillStyle = c;
  for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
    const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.5))));
    g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
/** A filled triangle pointing up: apex at (x, y), base `w` wide `h` lower. */
function peak(g: G, x: number, y: number, w: number, h: number, c: string): void {
  g.fillStyle = c;
  for (let i = 0; i <= h; i++) {
    const half = Math.round(((w / 2) * i) / h);
    g.fillRect(Math.round(x - half), Math.round(y + i), half * 2 + 1, 1);
  }
}
/** Bands of colour from top to bottom (posterised, no smooth gradient). */
function bands(g: G, y0: number, y1: number, W: number, cols: string[]): void {
  const n = cols.length;
  for (let i = 0; i < n; i++) rect(g, 0, y0 + ((y1 - y0) * i) / n, W, (y1 - y0) / n + 1, cols[i]!);
}
/** A cheap deterministic random in [0, 1) for index i and salt k. */
const rnd = (i: number, k = 0): number => {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return ((h >>> 0) % 100000) / 100000;
};
const wrap = (v: number, m: number): number => ((v % m) + m) % m;
const count = (base: number, n: number): number => Math.round(base * n);

// ---------------------------------------------------------------------------------------------------------------- hearth

const WOOD = ['#4e2c24', '#47271f', '#4b2a21'];
function hearthGeom(f: Frame) {
  const floor = f.by - 12;
  const mantel = floor - 58;
  return { floor, mantel, fire: { x: f.fx - 66, w: 58, top: floor - 34 }, win: { x: f.fx + 22, y: floor - 84, w: 34, h: 44 }, dog: { x: f.fx + 24, y: floor + 1 } };
}

const hearth: Scene = {
  back(g, f) {
    const { W, H, fx } = f;
    const k = hearthGeom(f);
    // timber wall: boards with seams and joints
    for (let y = 0, row = 0; y < k.floor; y += 8, row++) {
      rect(g, 0, y, W, 8, WOOD[row % 3]!);
      rect(g, 0, y, W, 1, '#2e1814');
      for (let x = rnd(row, 1) * 40 - 40; x < W; x += 34 + rnd(row, x) * 30) rect(g, x, y, 1, 8, '#331c16');
    }
    // posts at the sides (and more on a wide wall)
    for (let x = wrap(fx - 92, 120) - 120; x < W; x += 120) {
      rect(g, x, 0, 9, k.floor, '#5a3028');
      rect(g, x, 0, 1, k.floor, '#2e1814');
      rect(g, x + 8, 0, 1, k.floor, '#2e1814');
      rect(g, x + 2, 0, 1, k.floor, '#6a3a2e');
    }
    // floor boards, warmer near the fire
    rect(g, 0, k.floor, W, H - k.floor, '#5e3220');
    for (let y = k.floor + 3; y < H; y += 4) rect(g, 0, y, W, 1, '#4a2618');
    rect(g, 0, k.floor, W, 1, '#8a4a2c');
    rect(g, fx - 80, k.floor + 1, 90, 3, '#6e3a24');
    // the chimney breast: bricks from above the shield down to the floor
    const cx = fx - 76;
    const cw = 82;
    const top = Math.max(0, k.mantel - 40);
    rect(g, cx, top, cw, k.floor - top, '#4a2620');
    rect(g, cx - 2, top, cw + 4, 2, '#2e1814');
    for (let y = top + 2, row = 0; y < k.floor; y += 6, row++) {
      for (let x = cx - (row % 2) * 6; x < cx + cw; x += 12) {
        const x0 = Math.max(cx, x + 1);
        const x1 = Math.min(cx + cw, x + 12);
        if (x1 > x0) rect(g, x0, y + 1, x1 - x0, 5, rnd(row, x) < 0.25 ? '#74402e' : '#6a3a2a');
      }
    }
    // the fire box, the hearth stone and the logs
    const fb = k.fire;
    rect(g, fb.x - 4, fb.top - 4, fb.w + 8, k.floor - fb.top + 4, '#3a1e18');
    rect(g, fb.x, fb.top, fb.w, k.floor - fb.top, '#1e1210');
    for (let y = fb.top + 3; y < k.floor; y += 6) rect(g, fb.x, y, fb.w, 1, '#2a1612');
    rect(g, fb.x - 6, k.floor - 3, fb.w + 12, 4, '#8a4a2c');
    rect(g, fb.x - 6, k.floor - 3, fb.w + 12, 1, '#b06a3a');
    // the mantel shelf
    rect(g, cx - 4, k.mantel, cw + 8, 5, '#7a4428');
    rect(g, cx - 4, k.mantel, cw + 8, 1, '#9a5a34');
    rect(g, cx - 4, k.mantel + 5, cw + 8, 2, '#2e1814');
    // a round shield on the chimney
    const sx = fx - 36;
    const sy = k.mantel - 17;
    disc(g, sx, sy, 12, '#3a2016');
    disc(g, sx, sy, 11, '#c47a3a');
    g.save();
    g.beginPath();
    g.rect(sx - 12, sy - 12, 12, 12);
    g.rect(sx, sy, 12, 12);
    g.clip();
    disc(g, sx, sy, 10, '#7a3a26');
    g.restore();
    disc(g, sx, sy, 4, '#3a2016');
    disc(g, sx, sy, 3, '#e8a850');
    px(g, sx - 1, sy - 1, '#ffd890');
    // the window: a night outside, a moon, the forest
    const w = k.win;
    rect(g, w.x - 3, w.y - 3, w.w + 6, w.h + 6, '#2a1a14');
    g.save();
    g.beginPath();
    g.rect(w.x, w.y, w.w, w.h);
    g.clip();
    g.translate(w.x, w.y);
    bands(g, 0, w.h, w.w, ['#16234a', '#1a2a54', '#1e325e', '#243a68', '#2a4272']);
    for (let i = 0; i < 9; i++) px(g, rnd(i, 7) * w.w, rnd(i, 8) * w.h * 0.6, '#cfd8f0');
    disc(g, 9, 9, 4, '#f2ecd0');
    disc(g, 11, 8, 4, '#1a2a54');
    for (let i = 0; i < 4; i++) peak(g, 2 + i * 10 + rnd(i, 3) * 4, w.h - 16 - rnd(i, 4) * 6, 10, 20, '#0e1a36');
    rect(g, 0, w.h - 3, w.w, 3, '#c8d4ec');
    g.restore();
    rect(g, w.x + w.w / 2 - 1, w.y, 2, w.h, '#2a1a14');
    rect(g, w.x, w.y + w.h / 2 - 1, w.w, 2, '#2a1a14');
    rect(g, w.x - 6, w.y + w.h + 3, w.w + 12, 4, '#7a4428');
    rect(g, w.x - 6, w.y + w.h + 3, w.w + 12, 1, '#9a5a34');
    // the rug the dog sleeps on
    rect(g, fx + 12, k.floor + 2, 62, 7, '#8a3a2a');
    rect(g, fx + 12, k.floor + 4, 62, 1, '#a85a36');
    rect(g, fx + 12, k.floor + 6, 62, 1, '#a85a36');
    for (let x = fx + 13; x < fx + 74; x += 2) px(g, x, k.floor + 9, '#c48a5a');
  },
  top(g, f, t, n) {
    const k = hearthGeom(f);
    const fb = k.fire;
    // logs
    rect(g, fb.x + 6, k.floor - 6, fb.w - 12, 3, '#5a2e1c');
    rect(g, fb.x + 10, k.floor - 8, fb.w - 22, 2, '#6e3a22');
    // flames: columns that bend and flicker, hotter in the middle
    for (let i = 2; i < fb.w - 2; i++) {
      const u = i / fb.w;
      const env = Math.sin(u * Math.PI);
      const h = Math.max(2, Math.round(env * (16 + 6 * Math.sin(i * 0.33 + t * 5.3) + 4 * Math.sin(i * 0.81 - t * 8.7) + 3 * Math.sin(i * 1.7 + t * 13))));
      const x = fb.x + i;
      const base = k.floor - 7;
      rect(g, x, base - h, 1, h, '#e2601a');
      rect(g, x, base - h * 0.72, 1, h * 0.72, '#f5962a');
      rect(g, x, base - h * 0.45, 1, h * 0.45, '#ffd25a');
      if (env > 0.6) rect(g, x, base - h * 0.2, 1, h * 0.2, '#fff2b0');
    }
    // embers rising inside the opening
    for (let i = 0; i < count(12, n); i++) {
      const life = 2.2 + rnd(i, 1) * 1.6;
      const a = wrap(t / life + rnd(i, 2), 1);
      const x = fb.x + 6 + rnd(i, 3) * (fb.w - 12) + Math.sin(t * 2 + i) * 2;
      const y = k.floor - 12 - a * (k.floor - fb.top - 8);
      px(g, x, y, a < 0.6 ? '#ffd25a' : '#e2601a');
    }
    // snow passing the window (behind the frame)
    const w = k.win;
    g.save();
    g.beginPath();
    g.rect(w.x, w.y, w.w, w.h - 3);
    g.clip();
    for (let i = 0; i < count(14, n); i++) {
      const sp = 5 + rnd(i, 4) * 6;
      const y = w.y + wrap(rnd(i, 5) * w.h + t * sp, w.h);
      const x = w.x + wrap(rnd(i, 6) * w.w + t * 2 + Math.sin(t + i) * 1.5, w.w);
      px(g, x, y, '#e8eef8');
    }
    g.restore();
    rect(g, w.x + w.w / 2 - 1, w.y, 2, w.h, '#2a1a14');
    rect(g, w.x, w.y + w.h / 2 - 1, w.w, 2, '#2a1a14');
    // the dog, asleep: its back rises and falls
    const d = k.dog;
    const breath = Math.sin(t * 1.6) > 0.2 ? 1 : 0;
    disc(g, d.x + 22, d.y - 5, 15, '#c08850', 5 + breath);
    disc(g, d.x + 22, d.y - 6, 14, '#e8b878', 4 + breath);
    rect(g, d.x + 12, d.y - 8 - breath, 18, 1, '#f4d09a');
    // tail curled round
    disc(g, d.x + 37, d.y - 3, 4, '#c08850', 3);
    disc(g, d.x + 36, d.y - 4, 3, '#f0c488', 2);
    // head on the paws
    disc(g, d.x + 7, d.y - 4, 7, '#c08850', 5);
    disc(g, d.x + 7, d.y - 5, 6, '#ecc084', 4);
    peak(g, d.x + 3, d.y - 12, 4, 4, '#a86e3e');
    peak(g, d.x + 11, d.y - 12, 4, 4, '#a86e3e');
    rect(g, d.x + 3, d.y - 5, 3, 1, '#2a1a14');
    rect(g, d.x + 9, d.y - 5, 3, 1, '#2a1a14');
    rect(g, d.x + 6, d.y - 2, 2, 1, '#2a1a14');
    // paws
    rect(g, d.x + 2, d.y - 1, 5, 2, '#f4d09a');
    rect(g, d.x + 9, d.y - 1, 5, 2, '#f4d09a');
  },
};

// ---------------------------------------------------------------------------------------------------------------- Asken

function askenGeom(f: Frame) {
  const ground = f.by - 16;
  return { ground, crown: { x: f.fx, y: ground - 78 }, rune: { x: f.fx, y: ground - 36 } };
}

const asken: Scene = {
  back(g, f) {
    const { W, H, fx } = f;
    const k = askenGeom(f);
    bands(g, 0, k.ground, W, ['#0a2230', '#0c2834', '#0f2e38', '#12343c', '#163c42', '#1a4446', '#1e4c4a']);
    for (let i = 0; i < (W * k.ground) / 220; i++) px(g, rnd(i, 1) * W, rnd(i, 2) * k.ground * 0.7, rnd(i, 3) < 0.2 ? '#ffe9a0' : '#cfe8e0');
    // hills far away
    for (let x = 0; x < W; x++) {
      const h = 10 + 5 * Math.sin(x * 0.045 + 1) + 3 * Math.sin(x * 0.13);
      rect(g, x, k.ground - h, 1, h, '#123432');
    }
    // the ground
    rect(g, 0, k.ground, W, H - k.ground, '#1a3626');
    rect(g, 0, k.ground, W, 1, '#2c5a34');
    for (let i = 0; i < W / 3; i++) px(g, rnd(i, 4) * W, k.ground + 2 + rnd(i, 5) * (H - k.ground - 2), '#224430');
    // a warm glow round the tree (dithered rings)
    for (let r = 34; r > 12; r -= 7) disc(g, fx, k.rune.y, r, 'rgba(255, 207, 106, 0.045)', r * 0.85);
    // roots along the ground
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? 1 : -1;
      const len = 26 + rnd(i, 6) * 34;
      for (let s = 0; s < len; s++) {
        const x = fx + dir * (6 + s);
        const y = k.ground - 3 + Math.round((s / len) * (5 + i)) + Math.round(Math.sin(s * 0.2 + i));
        const th = Math.max(1, Math.round(4 * (1 - s / len)));
        rect(g, x, y - th, 1, th, s % 9 === 0 ? '#7a4630' : '#5a3020');
      }
    }
    // the trunk, widening into the roots
    for (let y = k.crown.y + 10; y < k.ground; y++) {
      const u = (y - (k.crown.y + 10)) / (k.ground - k.crown.y - 10);
      const half = 7 + Math.round(u * u * 10);
      rect(g, fx - half, y, half * 2 + 1, 1, '#5a3022');
      rect(g, fx - half + 2, y, 3, 1, '#7a4630');
      rect(g, fx + half - 3, y, 2, 1, '#40201a');
    }
    for (let i = 0; i < 4; i++) rect(g, fx - 4 + i * 3, k.crown.y + 18 + i * 9, 1, 12, '#40201a');
    // the crown: dark under, light on top, specks of fresh leaves
    const blobs = 16;
    for (const [c, dy, shrink] of [['#24582c', 3, 0], ['#347a34', 0, 2], ['#4c9a3e', -3, 5]] as const) {
      for (let i = 0; i < blobs; i++) {
        const a = (i / blobs) * Math.PI * 2;
        const rx = 44 + rnd(i, 9) * 18;
        const ry = 20 + rnd(i, 10) * 8;
        disc(g, k.crown.x + Math.cos(a) * rx * 0.8, k.crown.y + Math.sin(a) * ry * 0.7 + dy, 15 + rnd(i, 11) * 8 - shrink, c);
      }
      disc(g, k.crown.x, k.crown.y + dy, 40 - shrink, c, 22 - shrink / 2);
    }
    for (let i = 0; i < 160; i++) {
      const a = rnd(i, 12) * Math.PI * 2;
      const r = Math.sqrt(rnd(i, 13));
      px(g, k.crown.x + Math.cos(a) * r * 62, k.crown.y - 4 + Math.sin(a) * r * 26, rnd(i, 14) < 0.5 ? '#8ad05a' : '#b8e070');
    }
    // the longhouses of the Ting
    for (const [dx, s] of [[-56, 1], [-36, 0.8], [34, 0.85], [56, 1]] as const) {
      const x = fx + dx;
      const w = Math.round(18 * s);
      const h = Math.round(9 * s);
      const y = k.ground - h + 1;
      rect(g, x - w / 2, y, w, h, '#3a2620');
      peak(g, x, y - Math.round(9 * s), w + 6, Math.round(9 * s), '#a8582c');
      peak(g, x, y - Math.round(9 * s) + 2, w + 2, Math.round(9 * s) - 2, '#c06a34');
      rect(g, x - w / 2 - 3, y - 1, w + 7, 1, '#7a3a20');
      rect(g, x - 3, y + 3, 2, 2, '#ffcf5a');
      rect(g, x + 2, y + 3, 2, 2, '#ffcf5a');
    }
  },
  top(g, f, t, n) {
    const { W, H } = f;
    const k = askenGeom(f);
    // the rune glows on the trunk
    const glow = 0.55 + 0.45 * Math.sin(t * 1.4);
    const rc = glow > 0.7 ? '#fff4c0' : glow > 0.35 ? '#ffe08a' : '#e0b860';
    const r = k.rune;
    rect(g, r.x, r.y - 7, 1, 14, rc);
    for (let i = 1; i <= 4; i++) {
      px(g, r.x - i, r.y - 3 - i, rc);
      px(g, r.x + i, r.y - 3 - i, rc);
    }
    disc(g, r.x, r.y, 9, `rgba(255, 220, 120, ${(0.12 * glow).toFixed(3)})`, 11);
    // leaves falling past the trunk
    for (let i = 0; i < count(14, n); i++) {
      const sp = 6 + rnd(i, 20) * 6;
      const y = wrap(k.crown.y + rnd(i, 21) * H + t * sp, H - (k.crown.y - 10)) + k.crown.y - 10;
      const x = wrap(f.fx - 70 + rnd(i, 22) * 140 + Math.sin(t * 1.3 + i) * 4, W);
      const c = rnd(i, 23) < 0.4 ? '#d8c050' : '#6ab040';
      rect(g, x, y, Math.sin(t * 3 + i) > 0 ? 2 : 1, 1, c);
    }
    // fireflies wandering between the roots
    for (let i = 0; i < count(20, n); i++) {
      const x = f.fx + Math.sin(t * (0.3 + rnd(i, 24) * 0.4) + i * 2.1) * (30 + rnd(i, 25) * 45);
      const y = k.ground - 6 - rnd(i, 26) * 40 + Math.sin(t * (0.5 + rnd(i, 27)) + i) * 6;
      const blink = Math.sin(t * 2.3 + i * 1.7);
      if (blink < -0.3) continue;
      g.fillStyle = 'rgba(190, 255, 110, 0.35)';
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      px(g, x, y, '#f0ffb0');
    }
  },
};

// ---------------------------------------------------------------------------------------------------------------- the frost castle

function borgGeom(f: Frame) {
  const ground = f.by - 22;
  return { ground, gate: { x: f.fx, y: ground - 4 }, moon: { x: f.fx + 40, y: ground - 82 } };
}

function pine(g: G, x: number, base: number, h: number, dark: string, snow: string): void {
  rect(g, x, base - 3, 1, 3, '#0c1430');
  for (let i = 0; i < 4; i++) {
    const y = base - 3 - h + (i * h) / 4;
    const w = (h / 3) * (0.5 + i * 0.25);
    peak(g, x, y, w * 2, h / 3, dark);
    rect(g, x - w / 2, y + h / 3 - 1, w / 2, 1, snow);
  }
}

const borg: Scene = {
  back(g, f) {
    const { W } = f;
    const k = borgGeom(f);
    bands(g, 0, k.ground, W, ['#0b1330', '#0e1838', '#111e42', '#15254c', '#1a2c58', '#203464', '#263c70']);
    for (let i = 0; i < (W * k.ground) / 200; i++) px(g, rnd(i, 30) * W, rnd(i, 31) * k.ground * 0.75, rnd(i, 32) < 0.15 ? '#fff4c8' : '#c8d4f0');
    // the moon and its halo
    disc(g, k.moon.x, k.moon.y, 17, 'rgba(150, 175, 220, 0.18)');
    disc(g, k.moon.x, k.moon.y, 11, '#dfe8f6');
    disc(g, k.moon.x + 2, k.moon.y + 2, 3, '#c8d4ea');
    px(g, k.moon.x - 4, k.moon.y - 3, '#c8d4ea');
  },
  mid(g, f, t) {
    // the aurora: two slow curtains in the upper sky
    const { W } = f;
    const k = borgGeom(f);
    for (const [y0, amp, sp, col, alpha] of [
      [k.ground - 108, 7, 0.35, '106, 240, 168', 0.28],
      [k.ground - 96, 5, -0.25, '90, 208, 224', 0.22],
    ] as const) {
      for (let x = 0; x < W; x++) {
        const y = y0 + amp * Math.sin(x * 0.035 + t * sp) + 3 * Math.sin(x * 0.11 - t * sp * 1.7);
        const len = 10 + 6 * Math.sin(x * 0.07 + t * 0.6);
        g.fillStyle = `rgba(${col}, ${alpha})`;
        g.fillRect(x, Math.round(y), 1, Math.round(len));
        g.fillStyle = `rgba(${col}, ${alpha * 0.6})`;
        g.fillRect(x, Math.round(y + len), 1, Math.round(len * 0.6));
      }
    }
  },
  front(g, f) {
    const { W, H, fx } = f;
    const k = borgGeom(f);
    // far mountains with snowy tops
    for (let x = 0; x < W; x++) {
      const u = 1 - Math.abs(Math.sin(x * 0.03 + 0.6));
      const h = Math.round(22 + 34 * u * u + 3 * Math.sin(x * 0.11));
      rect(g, x, k.ground - h, 1, h, '#22325c');
      if (h > 40) rect(g, x, k.ground - h, 1, Math.min(6, h - 40), '#9aaad0');
    }
    for (let x = 0; x < W; x++) {
      const h = 14 + 6 * Math.sin(x * 0.05 + 2);
      rect(g, x, k.ground - h, 1, h, '#1a2850');
    }
    // the castle: a keep, towers, walls, lit windows, the gate
    const stone = '#3a4a7c';
    const shade = '#2c3866';
    const roof = '#22306a';
    const tower = (x: number, w: number, top: number, roofH: number): void => {
      rect(g, x - w / 2, top, w, k.ground - top, stone);
      rect(g, x + w / 2 - 2, top, 2, k.ground - top, shade);
      peak(g, x, top - roofH, w + 3, roofH, roof);
      for (let i = 0; i < roofH; i += 2) px(g, x - Math.round(((w + 3) / 2) * (i / roofH)), top - roofH + i, '#6a80c0');
      rect(g, x - w / 2 - 1, top, w + 3, 1, '#c8d8f0');
      for (let y = top + 5; y < k.ground - 8; y += 7) for (let xx = x - w / 2 + 2; xx < x + w / 2 - 2; xx += 4) rect(g, xx, y, 1, 2, '#f0c040');
    };
    rect(g, fx - 34, k.ground - 22, 68, 22, stone);
    for (let x = fx - 34; x < fx + 34; x += 4) rect(g, x, k.ground - 24, 2, 2, stone);
    tower(fx - 36, 9, k.ground - 44, 14);
    tower(fx + 36, 9, k.ground - 40, 12);
    tower(fx - 20, 11, k.ground - 58, 16);
    tower(fx + 20, 11, k.ground - 54, 15);
    tower(fx, 14, k.ground - 72, 20);
    // the gate (its glow moves in top())
    rect(g, fx - 5, k.ground - 12, 10, 12, '#1a2448');
    disc(g, fx, k.ground - 12, 5, '#1a2448', 3);
    // snow on the ground, a path to the gate
    rect(g, 0, k.ground, W, H - k.ground, '#b8c6e4');
    rect(g, 0, k.ground, W, 1, '#e4ecf8');
    for (let x = 0; x < W; x++) {
      const d = 2 + 2 * Math.sin(x * 0.08) + Math.sin(x * 0.21);
      rect(g, x, k.ground + 3 + d, 1, 1, '#a0b0d8');
    }
    peak(g, fx, k.ground, 30, H - k.ground, '#d8e2f4');
    // pines on both sides, out to the edges on a wide view
    for (const side of [-1, 1]) {
      for (let i = 0; ; i++) {
        const x = fx + side * (46 + i * 9 + rnd(i, 40 + side) * 5);
        if (x < -10 || x > W + 10) break;
        const h = 22 + rnd(i, 42 + side) * 16 + Math.min(i, 4) * 3;
        pine(g, x, k.ground + 6 + (i % 2) * 4, h, i % 2 ? '#14204a' : '#1a2a5a', '#d0dcf0');
      }
    }
  },
  top(g, f, t, n) {
    const { W, H } = f;
    const k = borgGeom(f);
    // the gate glows
    const glow = 0.6 + 0.4 * Math.sin(t * 1.1);
    disc(g, k.gate.x, k.gate.y - 6, 13, `rgba(122, 232, 255, ${(0.18 * glow).toFixed(3)})`, 9);
    rect(g, k.gate.x - 3, k.ground - 11, 6, 11, glow > 0.7 ? '#c8faff' : '#7ae8ff');
    disc(g, k.gate.x, k.ground - 11, 3, glow > 0.7 ? '#c8faff' : '#7ae8ff', 2);
    // snow in three layers: far and slow, near and fast, all with the wind
    const layers: [number, number, number, string][] = [
      [26, 6, 1, '#8ea2d0'],
      [20, 12, 1, '#d8e4f8'],
      [10, 20, 2, '#ffffff'],
    ];
    layers.forEach(([base, sp, size, c], L) => {
      for (let i = 0; i < count((base * W) / 160, n); i++) {
        const y = wrap(rnd(i, 50 + L) * H + t * sp, H);
        const x = wrap(rnd(i, 53 + L) * W - t * sp * 0.4 + Math.sin(t + i) * 2, W);
        rect(g, x, y, size, size, c);
      }
    });
  },
};

const ALL: Scene[] = [hearth, asken, borg];

/**
 * Where the focal art goes in a canvas this size: centred in the split (a little above the bottom of a tall panel, leaving
 * ground for the caption), on the right in the stacked header (the title is on the left).
 */
function focal(W: number, H: number, mode: 'split' | 'stacked'): { fx: number; by: number } {
  if (mode === 'split') return { fx: Math.round(W / 2), by: H - Math.round(Math.max(0, H - FOCAL_H - 40) * 0.22) };
  return { fx: Math.round(Math.min(W - FOCAL_W / 2, Math.max(FOCAL_W / 2, W * 0.7))), by: H };
}

// ---------------------------------------------------------------------------------------------------------------- the player

export interface SceneView {
  /** Called when the scene changes (index into SCENES). */
  onScene: (i: number) => void;
  /** Starts (or restarts after a stop) drawing into the canvas. */
  start(): void;
  /** Stops drawing (the picker closed). */
  stop(): void;
  /** The layout changed: 'split' (scenery beside the roster) or 'stacked' (a header above it). */
  setMode(m: 'split' | 'stacked'): void;
  /** Moves the cycle to a time (s): for the review captures and tests. */
  seek(t: number): void;
  /** The scene shown now. */
  readonly index: number;
}

export function sceneView(canvas: HTMLCanvasElement, box: HTMLElement): SceneView {
  const g = canvas.getContext('2d')!;
  let mode: 'split' | 'stacked' = 'split';
  let frame: Frame = { W: 1, H: 1, fx: 0, by: 1 };
  let cache: { key: string; back: HTMLCanvasElement; front?: HTMLCanvasElement }[] = [];
  /** Seconds of cycle time (runs only while drawing). */
  let clock = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let lastDraw = -1;
  let shown = -1;
  const view: SceneView = {
    onScene: () => {},
    start,
    stop,
    setMode(m) {
      if (m === mode) return;
      mode = m;
      measure();
    },
    seek(t) {
      clock = Math.max(0, t);
      draw(true);
    },
    get index() {
      return sceneAt(clock);
    },
  };

  const sceneAt = (c: number): number => Math.floor(c / SCENE_S) % ALL.length;

  function measure(): void {
    const r = box.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = Math.max(1, r.width * dpr);
    const ch = Math.max(1, r.height * dpr);
    // the pixel size: the focal box fits; whole device pixels once they are 2 or more
    let s = Math.max(1, Math.min(cw / FOCAL_W, ch / FOCAL_H));
    if (s >= 2) s = Math.floor(s);
    const W = Math.ceil(cw / s);
    const H = Math.ceil(ch / s);
    const { fx, by } = focal(W, H, mode);
    if (W === frame.W && H === frame.H && fx === frame.fx) return;
    frame = { W, H, fx, by };
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${(W * s) / dpr}px`;
    canvas.style.height = `${(H * s) / dpr}px`;
    cache = [];
    draw(true);
  }

  function layers(i: number): { back: HTMLCanvasElement; front?: HTMLCanvasElement } {
    const key = `${frame.W}x${frame.H}@${frame.fx}`;
    const c = cache[i];
    if (c && c.key === key) return c;
    const make = (fn: (g: G, f: Frame) => void): HTMLCanvasElement => {
      const cv = document.createElement('canvas');
      cv.width = frame.W;
      cv.height = frame.H;
      const cg = cv.getContext('2d')!;
      cg.imageSmoothingEnabled = false;
      fn(cg, frame);
      return cv;
    };
    const s = ALL[i]!;
    const made = { key, back: make(s.back), ...(s.front ? { front: make(s.front) } : {}) };
    cache[i] = made;
    return made;
  }

  function draw(force = false): void {
    const still = calm();
    const fx = effectiveFx();
    const n = fx === 'off' ? 0 : fx === 'reduced' ? 0.4 : 1;
    const i = sceneAt(clock);
    const t = clock % SCENE_S;
    if (!force && lastDraw === clock) return;
    lastDraw = clock;
    const s = ALL[i]!;
    // Astra's painting of the hearth (with the painted art) stands behind a clear canvas, at full resolution; it is still
    const painted = i === 0 ? paintedArt()?.scene?.('hearth') : undefined;
    const bg = painted ? `url("${painted.url}")` : '';
    if (box.style.backgroundImage !== bg) {
      box.style.backgroundImage = bg;
      box.style.backgroundSize = painted ? 'cover' : '';
      box.style.backgroundPosition = painted ? `${(painted.focus[0] * 100).toFixed(1)}% ${(painted.focus[1] * 100).toFixed(1)}%` : '';
    }
    g.imageSmoothingEnabled = false;
    if (painted) g.clearRect(0, 0, frame.W, frame.H);
    else {
      const L = layers(i);
      g.drawImage(L.back, 0, 0);
      s.mid?.(g, frame, clock, n);
      if (L.front) g.drawImage(L.front, 0, 0);
      s.top(g, frame, clock, n);
    }
    // the fade through dark blue at both ends of a scene (never in the calm screen: it stays fully lit)
    if (!still) {
      const a = t < FADE_S ? 1 - t / FADE_S : t > SCENE_S - FADE_S ? (t - (SCENE_S - FADE_S)) / FADE_S : 0;
      if (a > 0) {
        g.fillStyle = `rgba(${FADE_RGB}, ${Math.min(1, a).toFixed(2)})`;
        g.fillRect(0, 0, frame.W, frame.H);
      }
    }
    if (i !== shown) {
      shown = i;
      view.onScene(i);
    }
  }

  function tick(now: number): void {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.25, (now - last) / 1000);
    if (dt >= 1 / FPS) {
      last = now;
      clock += dt;
      // the very first scene starts fully lit (no fade in from dark on opening the game)
      draw();
    }
    schedule();
  }
  function schedule(): void {
    if (!running || raf || calm() || document.hidden) return;
    raf = requestAnimationFrame(tick);
  }

  /** Calm or effects changed, or the page came back: draw at once, and move on only when moving is allowed. */
  function refresh(): void {
    if (!running) return;
    // the calm screen freezes the scene fully lit: past the fade in, before the fade out
    if (calm()) {
      const t = clock % SCENE_S;
      if (t < FADE_S || t > SCENE_S - FADE_S) clock = Math.floor(clock / SCENE_S) * SCENE_S + SCENE_S / 2;
    }
    last = performance.now();
    draw(true);
    schedule();
  }
  const ro = new ResizeObserver(() => running && measure());
  const onVis = (): void => refresh();

  function start(): void {
    if (running) return;
    running = true;
    // start lit, just past the fade in
    if (clock === 0) clock = FADE_S;
    ro.observe(box);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('vt:prefs', refresh);
    document.addEventListener('vt:fx', refresh);
    measure();
    refresh();
  }
  function stop(): void {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('vt:prefs', refresh);
    document.removeEventListener('vt:fx', refresh);
  }
  return view;
}

/** For tests and the review captures: the scene functions by index, drawn at a given cycle time into a canvas of a given size. */
export function drawSceneAt(canvas: HTMLCanvasElement, i: number, t: number, mode: 'split' | 'stacked' = 'split', n = 1): void {
  const W = canvas.width;
  const H = canvas.height;
  const f: Frame = { W, H, ...focal(W, H, mode) };
  const g = canvas.getContext('2d')!;
  const s = ALL[i]!;
  s.back(g, f);
  s.mid?.(g, f, t, n);
  s.front?.(g, f);
  s.top(g, f, t, n);
}

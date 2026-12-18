// Node 24, ImageMagick 6. Only writes the art package.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { ANIMALS, NPCS } from '../../packages/shared/src/data.ts';
import { CLASSES } from '../../packages/shared/src/saga.ts';
import { extend } from './extend.mjs';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
if (process.argv.includes('--update')) {
  extend(JSON.parse(readFileSync('sheets/index.json')));
  process.exit(0);
}
if (!existsSync('source/hird-front.png'))
  throw Error(
    'Extract varldstradet-cast-masters-v1.zip into illustrated/cast before rebuilding. See README.md.',
  );
mkdirSync('sheets', { recursive: true });
const groups = JSON.parse(readFileSync('roster.json'));
const animalIds = Object.values(groups).flatMap(Object.keys);
assert.deepEqual(animalIds.sort(), [...new Set([...Object.keys(ANIMALS), 'bunden_vandrare'])].sort());
delete groups.wanderer;
groups.village = { farmer: 'Liv', bard: 'Tor', boy: 'Olle', sheep: 'sheep', hen: 'hen', goat: 'goat' };
const convert = (...args) => execFileSync('convert', args, { maxBuffer: 16 << 20 });
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const guides = JSON.parse(readFileSync('guides.json'));

// Prefer a transparent gutter near each nominal boundary. Columns may drift between rows.
function cuts(ink, count, manual, label) {
  const pitch = ink.length / count;
  const result = [0];
  for (let i = 1; i < count; i++) {
    const target = pitch * i;
    let best = Infinity,
      at;
    for (let j = Math.round(target - pitch * 0.39); j < target + pitch * 0.39; j++) {
      const cost = ink[j - 1] + ink[j] * 2 + ink[j + 1] + Math.abs(target - j) / pitch;
      if (cost < best) {
        best = cost;
        at = j;
      }
    }
    at = manual?.[i - 1] ?? at;
    if (ink[at] > 4 && manual?.[i - 1] == null) console.warn(label, i, at, 'ink', ink[at]);
    result.push(at);
  }
  return [...result, ink.length];
}

// Some wing tips extend over the next pose's tail. Follow the clear gap
// between silhouettes and insert transparent packing space without rescaling.
function padRow(path, key, out, { start, edges, gap }) {
  const [w, h] = convert(path, '-format', '%w %h', 'info:').toString().split(' ').map(Number);
  const pixels = convert(path, ...key, '-depth', '8', 'rgba:-');
  const width = w + gap * edges.length;
  const packed = Buffer.alloc(width * h * 4);
  for (let y = 0; y < h; y++) {
    let left = 0;
    for (let i = 0; i <= edges.length; i++) {
      const right = y < start || i === edges.length ? w : edges[i].find(([end]) => y < end)[1];
      assert(left <= right && right <= w);
      pixels.copy(packed, (y * width + left + gap * i) * 4, (y * w + left) * 4, (y * w + right) * 4);
      left = right;
      if (left === w) break;
    }
  }
  execFileSync('convert', ['-size', width + 'x' + h, '-depth', '8', 'rgba:-', '-quality', '91', out], {
    input: packed,
  });
}

function slice(name, rows, path = 'source/' + name + '.png') {
  const out = 'sheets/' + name + '.webp';
  const levels = guides[name]?.alpha ?? '8%,100%';
  const key = guides[name]?.paper
    ? ['-alpha', 'off', '-fuzz', '13%', '-fill', 'none', '-draw', 'alpha 0,0 floodfill']
    : ['-channel', 'A', '-level', levels, '+channel'];
  if (guides[name]?.pad) padRow(path, key, out, guides[name].pad);
  else convert(path, ...key, '-quality', '91', out);
  const [w, h] = convert(out, '-format', '%w %h', 'info:').toString().split(' ').map(Number);
  const alpha = convert(out, '-alpha', 'extract', '-depth', '8', 'gray:-');
  assert.equal(alpha.length, w * h);
  const lines = new Uint32Array(h);
  for (let i = 0; i < alpha.length; i++) if (alpha[i] > 96) lines[Math.floor(i / w)]++;
  const guide = guides[name];
  const ys = cuts(lines, rows, guide?.y, name + ' y');
  const frames = [];
  for (let r = 0; r < rows; r++) {
    const cols = new Uint32Array(w);
    for (let i = w * ys[r]; i < w * ys[r + 1]; i++) if (alpha[i] > 96) cols[i % w]++;
    const activeCols =
      guide?.pad && r < rows - 1 ? cols.subarray(0, w - guide.pad.gap * guide.pad.edges.length) : cols;
    const xs = cuts(activeCols, 4, guide?.x?.[r], name + ' x' + r);
    for (let c = 0; c < 4; c++) {
      const id = name + '/' + frames.length;
      const [x0, y0, x1, y1] = guide?.bounds?.[frames.length] ?? [xs[c], ys[r], xs[c + 1], ys[r + 1]];
      let l = w,
        t = h,
        right = 0,
        b = 0;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          if (alpha[y * w + x] <= 96) continue;
          l = Math.min(l, x);
          right = Math.max(right, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
        }
      assert(right - l > 15 && b - t > 15, id);
      l = Math.max(x0, l - 2);
      t = Math.max(y0, t - 2);
      const width = Math.min(x1, right + 3) - l,
        height = Math.min(y1, b + 3) - t;
      const [px, py] = guide?.pivot?.[frames.length] ?? [Math.round(width / 2), height];
      assert(
        l >= 0 &&
          t >= 0 &&
          l + width <= w &&
          t + height <= h &&
          px >= 0 &&
          px <= width &&
          py >= 0 &&
          py <= height,
        id,
      );
      frames.push({ x: l, y: t, w: width, h: height, px, py });
    }
  }
  return frames;
}

const clip = (frames, ms, loop = true) => ({ frames, ms, loop });
const hero = {
  idle: clip([12, 13], [2850, 350]),
  walk: clip([0, 1, 2, 3], 135),
  run: clip([4, 5, 6, 7], 85),
  action: clip([8, 9, 10, 11], [50, 60, 90, 60], false),
  hurt: clip([14], 120, false),
  fall: clip([14, 15], [120, 300], false),
  rise: clip([15, 8, 12], [90, 150, 100], false),
};
const npc = {
  idle: clip([12], 900),
  talk: clip([12, 13], [550, 280]),
  gesture: clip([12, 14, 15, 12], [250, 350, 400, 200], false),
  walk: clip([0, 1, 2, 3], 155),
};
const creature = {
  idle: clip([0], 900),
  move: clip([0, 1, 2, 1], 135),
  action: clip([0, 3, 2, 0], [130, 160, 100, 150], false),
};
const combat = {
  ...creature,
  tell: clip([0, 4], [100, 360], false),
  strike: clip([4, 5, 3, 0], [160, 110, 110, 140], false),
  hurt: clip([6, 0], [140, 180], false),
  fall: clip([6, 7], [130, 500], false),
};
const cast = {};
function add(id, kind, views) {
  assert(!cast[id], id);
  cast[id] = { kind, views };
}
function view(sheet, frames, base = frames) {
  const height = median(base.map((f) => f.h));
  return { sheet: sheet + '.webp', height, frames };
}
for (const id of [...Object.keys(CLASSES), 'hird']) {
  const views = {};
  for (const [direction, suffix] of Object.entries({ down: 'front', right: 'side', up: 'back' })) {
    const sheet = id + '-' + suffix;
    const path =
      id === 'magiker' ? '../originals/mage' + suffix[0].toUpperCase() + suffix.slice(1) + '.png' : undefined;
    const frames = slice(sheet, 4, path);
    views[direction] = view(sheet, frames, frames.slice(0, 4));
  }
  add(id, 'hero', views);
}
for (const id of Object.keys(NPCS)) {
  const frames = slice(id, 4);
  const views = {};
  for (const [i, dir] of ['down', 'right', 'up'].entries()) {
    const walk = frames.slice(i * 4, i * 4 + 4);
    views[dir] = view(id, i === 0 ? frames : walk, walk);
  }
  add(id, 'npc', views);
}
for (const [name, group] of Object.entries(groups)) {
  const ids = Object.keys(group);
  const frames = slice(name, ids.length);
  const extra =
    ['crypt', 'deep', 'doom', 'kings', 'eclipse'].includes(name) && slice(name + '-combat', ids.length);
  ids.forEach((id, i) => {
    const poses = frames.slice(i * 4, i * 4 + 4);
    const right = view(name, poses);
    if (extra) {
      const strip = extra.slice(i * 4, i * 4 + 4);
      const scale = Number((right.height / median(strip.slice(0, 3).map((f) => f.h))).toFixed(3));
      for (const f of strip) poses.push({ ...f, sheet: name + '-combat.webp', scale });
    }
    add(id, extra ? 'combat' : 'creature', { right });
  });
}
const clips = { hero, npc, creature, combat };
for (const [id, { kind, views }] of Object.entries(cast)) {
  for (const [dir, { frames }] of Object.entries(views)) {
    for (const [key, clip] of Object.entries(clips[kind])) {
      if (kind === 'npc' && dir !== 'down' && key !== 'walk') continue;
      if (Array.isArray(clip.ms)) assert.equal(clip.ms.length, clip.frames.length);
      assert(
        clip.frames.every((i) => frames[i]),
        id + ' ' + dir + ' ' + key,
      );
    }
  }
}
extend({ version: 1, clips, cast });
console.log(Object.keys(cast).length, 'actors');

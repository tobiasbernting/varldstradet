import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
const root = fileURLToPath(new URL('../art-illustrated/', import.meta.url));
const theme = JSON.parse(readFileSync(root + 'theme.json'));
const ids = Object.entries(theme).flatMap(([group, list]) => (Array.isArray(list) ? list.map((name) => group + '.' + name) : []));
if (new Set(ids).size !== ids.length) throw Error('Duplicate sprite ID');
process.env.MAGICK_THREAD_LIMIT = '1';
const convert = (...args) => execFileSync('convert', args).toString();
const sources = process.argv.slice(2);
if (sources.length && (sources.length !== 4 || ids.length !== 64))
  throw Error('Initial import expects four 4x4 sheets: stone, walls, relics, details');
const tmp = mkdtempSync(tmpdir() + '/crypt-');
const atlas = {},
  tiles = [];
try {
  for (const [i, id] of ids.entries()) {
    const file = root + 'crypt/' + id + '.png',
      floor = id.startsWith('floor.');
    if (sources.length) {
      const sheet = i >> 4,
        x = i % 4,
        y = (i >> 2) % 4;
      // Sheet-specific gutters in the original 1254px exports.
      const rows = [
        [0, 314, 627, 941, 1254],
        [0, 298, 561, 888, 1254],
        [0, 315, 630, 925, 1254],
        [0, 310, 610, 930, 1254],
      ][sheet];
      const cols = [0, 310, 622, 938, 1254];
      convert(
        sources[sheet],
        '-crop',
        `${cols[x + 1] - cols[x]}x${rows[y + 1] - rows[y]}+${cols[x]}+${rows[y]}`,
        '+repage',
        ...(sheet === 3
          ? ['-channel', 'A', '-level', '85%,93%', '-fx', 'min(a,max(0,(0.77-min(r,min(g,b)))*6))', '+channel']
          : []),
        ...(floor ? [] : ['-trim', '+repage']),
        '-strip',
        file,
      );
    }
    const [w, h, opaque, alpha] = convert(file, '-format', '%w %h %[opaque] %[fx:maxima.a]', 'info:')
      .trim()
      .toLowerCase()
      .split(' ');
    if (+alpha === 0 || Math.min(+w, +h) < 48 || (opaque === 'true') !== floor)
      throw Error('Invalid size or transparency: ' + id);
    const tile = tmp + '/' + i + '.png';
    convert(
      file,
      '-resize',
      '192x192' + (floor ? '!' : ''),
      '-background',
      'none',
      '-gravity',
      'south',
      '-extent',
      '192x192',
      '-bordercolor',
      'none',
      '-border',
      '2',
      tile,
    );
    tiles.push(tile);
    atlas[id] = { x: (i % 8) * 196 + 2, y: Math.floor(i / 8) * 196 + 2, w: 192, h: 192, anchor: [0.5, 1] };
  }
  execFileSync('montage', [
    ...tiles,
    '-background',
    'none',
    '-tile',
    '8x',
    '-geometry',
    '+0+0',
    '-quality',
    '90',
    root + '../clientljs/public/saga/draug.webp',
  ]);
  writeFileSync(root + 'atlas.json', JSON.stringify(atlas, null, 2) + '\n');
  console.log(tiles.length, 'crypt sprites packed');
} finally {
  rmSync(tmp, { recursive: true });
}

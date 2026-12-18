// Run from any directory. Source art is immutable. Calibrate guides against new sheets.
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const out = '../packages/clientljs/public/saga';
mkdirSync(out, { recursive: true });
const convert = (...args) => execFileSync('convert', args.map(String)).toString();
const frames = {};
function sheet(name, names, xs, ys) {
  const source = 'originals/' + name + '.png';
  // The crossing sheet has a translucent neutral matte. Derive opacity from saturation and clear the stray tint above the cliff.
  const key = name === 'crossing'
    ? ['-alpha', 'off', '-fill', 'white', '-draw', 'rectangle 620,0 1253,165',
       '(', '+clone', '-colorspace', 'HSB', '-channel', 'G', '-separate', '+channel', '-level', '7%,20%', ')',
       '-compose', 'CopyOpacity', '-composite']
    : name === 'props' ? ['-alpha', 'off', '-fuzz', '21%', '-transparent', 'white'] : [];
  convert(source, ...key, '-quality', 91, out + '/' + name + '.webp');
  names.split(' ').forEach((id, i) => {
    const col = i % (xs.length - 1),
      row = Math.floor(i / (xs.length - 1));
    const x = xs[col],
      y = ys[row];
    const crop = xs[col + 1] - x + 'x' + (ys[row + 1] - y) + '+' + x + '+' + y;
    // Suppress faint halos when measuring the bounds, retain painted alpha in the atlas.
    const [w, h, l, t] = convert(
      out + '/' + name + '.webp',
      '-crop',
      crop,
      '+repage',
      '-alpha',
      'extract',
      '-threshold',
      '38%',
      '-bordercolor',
      'black',
      '-border',
      1,
      '-format',
      '%@',
      'info:',
    )
      .split(/[x+]/)
      .map(Number);
    if (!w || !h || frames[id]) throw Error(id);
    frames[id] = { sheet: name, x: x + l - 1, y: y + t - 1, w, h };
  });
}
sheet(
  'actors',
  'magiker vaktare krigare helare sigrun stina heimdall hird sjodraug draugbage draugkung rat hund katt korp varg',
  [0, 313, 625, 940, 1254],
  [0, 313, 627, 941, 1254],
);
sheet(
  'props',
  'portal tree board flag stone lamp fire anvil chest hut gate bench pine rock barrels rack',
  [0, 313, 627, 940, 1254],
  [0, 313, 627, 940, 1254],
);
sheet('village', 'tent smithy mill market', [0, 627, 1254], [0, 618, 1254]);
sheet('locals', 'farmer bard boy sheep hen goat garden fence well', [0, 418, 841, 1254], [0, 472, 832, 1254]);
sheet('houses', 'home hall ash cryptgate', [0, 627, 1254], [0, 578, 1254]);
sheet('gear', 'staff axe sword helm crown leaf', [0, 512, 1024, 1536], [0, 512, 1024]);
sheet('mage', 'stride pass run cast hurt down', [0, 512, 1024, 1536], [0, 512, 1024]);
for (const name of ['mageFront', 'mageSide', 'mageBack']) {
  const keys = Array.from({ length: 16 }, (_, i) => name + i);
  sheet(name, keys.join(' '), [0, 315, 627, 940, 1254], [0, 312, 624, 936, 1254]);
}
sheet('frost', 'iceIcon iceSpear iceRune iceBurst', [0, 627, 1254], [0, 579, 1254]);
const icon = frames.iceIcon;
convert('originals/frost.png', '-crop', icon.w + 'x' + icon.h + '+' + icon.x + '+' + icon.y,
  '+repage', '-resize', '144x144', '-quality', 94, out + '/isspjut.webp');
sheet('crossing', 'footbridge cliff gravel verge', [0, 620, 1254], [0, 600, 1254]);
sheet('island', 'mushrooms plate clover pavingA pavingB pavingC grove reeds fern', [0, 414, 814, 1254], [0, 402, 778, 1254]);
sheet(
  'heroes',
  ['magiker', 'vaktare', 'krigare', 'helare'].flatMap(cls => ['Back', 'Away', 'Step', 'Strike'].map(pose => cls + pose)).join(' '),
  [0, 313, 625, 930, 1254],
  [0, 317, 627, 937, 1254],
);
sheet(
  'creatures',
  'skeleton skeletonStep wisp wispStep bat batStep rust rustStep keeper keeperStep raven ravenStep rest shield tuft bloom',
  [0, 313, 625, 932, 1254],
  [0, 311, 619, 937, 1254],
);
for (const id of ['town', 'holme', 'crypt', 'sky', 'interior'])
  convert('originals/' + id + '.png', '-quality', 88, out + '/' + id + '.webp');
writeFileSync('../packages/clientljs/src/illustrated/frames.json', JSON.stringify(frames, null, 2) + '\n');

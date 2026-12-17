// Optional future variations via the Images API. Never overwrite the reference sheet.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const [sheet, subject, dest] = process.argv.slice(2);
const grids = {
  village: '2 by 2',
  locals: '3 by 3',
  actors: '4 by 4',
  props: '4 by 4',
  houses: '2 by 2',
  gear: '3 columns by 2 rows',
  mage: '3 columns by 2 rows',
};
const plate = ['town', 'holme', 'crypt', 'interior', 'sky'].includes(sheet);
if ((!plate && !Object.hasOwn(grids, sheet)) || !subject || !/^[-a-z0-9]+$/.test(dest ?? ''))
  throw Error('Use: node illustrated/generate.mjs actors "Replace the rat with a frost wolf" wolf-v1');
if (!process.env.OPENAI_API_KEY) throw Error('An API key is required only for optional new generations');
const form = new FormData();
form.set('model', process.env.IMAGE_MODEL || 'gpt-image-1.5');
form.set('size', ['actors', 'props', 'houses', 'village', 'locals'].includes(sheet) ? '1024x1024' : '1536x1024');
form.set('background', plate ? 'opaque' : 'transparent');
form.set('quality', 'high');
form.set('image', new Blob([await readFile('originals/' + sheet + '.png')], { type: 'image/png' }), sheet + '.png');
form.set(
  'prompt',
  `Original illustrated Nordic saga action RPG. Follow the supplied visual reference.
Elevated orthographic camera from the south at 38 degrees. Rich gouache facets, tapered dark brown silhouettes, warm upper left sunlight, petrol shadows, moss jade, brass and vermilion. No text or UI.
${plate ? 'Full bleed playable background plate. Keep walkable areas quiet and empty.' : 'Transparent ' + grids[sheet] + ' atlas. Standalone complete silhouettes with generous gutters. No floor or cast shadows. Preserve cell order and scale.'}
${subject}`,
);
const res = await fetch('https://api.openai.com/v1/images/edits', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.OPENAI_API_KEY },
  body: form,
});
if (!res.ok) throw Error('Image request failed ' + res.status + ' ' + (await res.text()));
const result = await res.json();
await writeFile('originals/' + dest + '.png', Buffer.from(result.data[0].b64_json, 'base64'), { flag: 'wx' });

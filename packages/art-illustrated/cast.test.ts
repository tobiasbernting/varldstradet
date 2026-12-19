// The art contract, checked on every PR: a repaint may change any picture, never what the game relies on.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ANIMALS, CLASSES, ITEMS, KITS, OBJECTS } from '../shared/src/index.ts';
import { clipFor, heroRelease, pick, stepAt, validateCast, type CastClip, type CastIndex } from './cast.ts';

const dir = fileURLToPath(new URL('../../illustrated/cast/sheets/', import.meta.url));
const index = JSON.parse(readFileSync(dir + 'index.json', 'utf8')) as CastIndex;

/** Width and height from a WebP's header (lossy, lossless or extended). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(`${file} is not a WebP`);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  if (chunk === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error(`${file}: unknown WebP chunk ${chunk}`);
}
const sheets = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.webp')).map((f) => [f, webpSize(dir + f)]));

// The game's ids: classes, creatures and pets, the starter, the town's NPCs, and the village extras the town will place.
const NPCS = ['hird', 'sigrun', 'stina', 'heimdall'];
const VILLAGE = ['farmer', 'bard', 'boy', 'sheep', 'hen', 'goat'];
// Ground tiles are named by the shared Terrain type (types.ts), props by object kind, keepsakes by item id.
const terrainSrc = readFileSync(fileURLToPath(new URL('../shared/src/types.ts', import.meta.url)), 'utf8');
const union = terrainSrc.slice(terrainSrc.indexOf('export type Terrain ='), terrainSrc.indexOf(';', terrainSrc.indexOf('export type Terrain =')));
const TERRAIN = [...union.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!);
const ids = new Set([...Object.keys(CLASSES), ...Object.keys(ANIMALS), ...NPCS, ...VILLAGE, ...TERRAIN, ...Object.keys(OBJECTS), ...Object.keys(ITEMS), ...Object.keys(KITS)]);
// The survivor is placed by the story engine, not by ANIMALS.
ids.add('bunden_vandrare');
// v2's open world (illustrated/v2/astra-brief-v2.md): people, wildlife, decals and props the realms place or the skin maps
// (clientljs illustrated/skin.ts PEOPLE_ART, wildlife, artOf), and the raid boss and the travel raven to come
for (const id of ['ylva_havsdotter', 'byaldste', 'smed', 'jagare', 'natlagare', 'vedhuggare', 'sopare', 'byvakt', 'hare', 'radjur', 'fiskmas', 'ekorre', 'lax', 'sparrow', 'butterfly', 'fence', 'fence_side', 'signpost', 'inn_sign', 'boat', 'fisknat_trasigt', 'fisknat_lagat', 'kryptrot', 'benrester', 'brandflack', 'hjulspar', 'hostlov', 'stridsspar', 'vattenpol', 'flight_raven', 'utgardaloke'])
  ids.add(id);

describe('the painted cast (illustrated/cast/sheets/index.json)', () => {
  it('every id, sheet, crop, pivot, clip frame and timing point is valid', () => {
    expect(validateCast(index, ids, sheets)).toEqual([]);
  });

  it('no sheet is larger than 4096 pixels a side (each is decoded whole while the client cuts its frames)', () => {
    const big = Object.entries(sheets).filter(([, [w, h]]) => w > 4096 || h > 4096);
    expect(big).toEqual([]);
  });

  it('icons, equipment, riders, root doors and Asken growth crop inside their sheets', () => {
    const extra = index as CastIndex & Record<string, unknown>;
    const town = (extra.town ?? {}) as { doors?: Record<string, Crop>; growth?: Crop[] };
    type Crop = { sheet: string; x: number; y: number; w: number; h: number };
    const crops: [string, Crop][] = [
      ...Object.entries((extra.icons ?? {}) as Record<string, Crop>).map(([k, c]) => [`icons.${k}`, c] as [string, Crop]),
      ...Object.entries((extra.equipment ?? {}) as Record<string, Crop>).map(([k, c]) => [`equipment.${k}`, c] as [string, Crop]),
      ...Object.entries((extra.riders ?? {}) as Record<string, Crop>).map(([k, c]) => [`riders.${k}`, c] as [string, Crop]),
      ...Object.entries(town.doors ?? {}).map(([k, c]) => [`town.doors.${k}`, c] as [string, Crop]),
      ...(town.growth ?? []).map((c, i) => [`town.growth[${i}]`, c] as [string, Crop]),
    ];
    const bad = crops.filter(([, c]) => {
      const size = sheets[c.sheet];
      return !size || c.x < 0 || c.y < 0 || c.w <= 0 || c.h <= 0 || c.x + c.w > size[0] || c.y + c.h > size[1];
    });
    expect(bad.map(([k]) => k)).toEqual([]);
  });

  it('every class and the starter can stand, walk, run, act, be hurt, fall and rise in all four facings', () => {
    for (const id of [...Object.keys(CLASSES), 'hird'])
      for (const clip of ['idle', 'walk', 'run', 'action', 'hurt', 'fall', 'rise'])
        for (const facing of ['down', 'up', 'left', 'right'] as const) expect(pick(index, id, clip, facing), `${id} ${clip} ${facing}`).toBeDefined();
  });

  it("a hero's action releases inside the game's own action clock", () => {
    for (const id of Object.keys(CLASSES)) {
      const r = heroRelease(index, id);
      expect(r, id).toBeGreaterThan(0);
      expect(r, id).toBeLessThan(0.26);
    }
  });
});

describe('reading a clip', () => {
  const clip: CastClip = { frames: [8, 9, 10, 11], ms: [50, 60, 90, 60], loop: false, events: { release: 2 } };
  it('steps through the durations and holds the last painting of a one-shot clip', () => {
    expect([0, 49, 50, 109, 110, 199, 200, 259, 5000].map((t) => stepAt(clip, t))).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 3]);
  });
  it('wraps a looping clip', () => {
    const walk: CastClip = { frames: [0, 1, 2, 3], ms: 100, loop: true };
    expect([0, 100, 399, 400, 950].map((t) => stepAt(walk, t))).toEqual([0, 1, 3, 0, 1]);
  });
  it('left mirrors right, and an NPC turns to the camera for a clip its side view lacks', () => {
    expect(pick(index, 'magiker', 'walk', 'left')).toMatchObject({ mirror: true, view: index.cast.magiker!.views.right });
    if (index.cast.sigrun && clipFor(index, 'sigrun', 'talk')) expect(pick(index, 'sigrun', 'talk', 'right')!.view).toBe(index.cast.sigrun.views.down);
  });
  it('the validator names a crop outside its sheet, an unknown id and a timing point past the clip', () => {
    const bad: CastIndex = {
      version: 1,
      clips: { prop: { idle: { frames: [0], ms: 100, loop: true, events: { hit: 3 } } } },
      cast: { nobody: { kind: 'prop', views: { down: { sheet: 's.webp', height: 10, frames: [{ x: 0, y: 0, w: 20, h: 20, px: 10, py: 20 }] } } } },
    };
    const problems = validateCast(bad, new Set(), { 's.webp': [16, 16] });
    expect(problems.join('\n')).toMatch(/event hit/);
    expect(problems.join('\n')).toMatch(/not an id/);
    expect(problems.join('\n')).toMatch(/outside s\.webp/);
  });
});

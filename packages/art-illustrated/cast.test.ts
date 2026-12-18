// The art contract, checked on every PR: a repaint may change any picture, never what the game relies on.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ANIMALS, CLASSES } from '../shared/src/index.ts';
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
const ids = new Set([...Object.keys(CLASSES), ...Object.keys(ANIMALS), ...NPCS, ...VILLAGE]);

describe('the painted cast (illustrated/cast/sheets/index.json)', () => {
  it('every id, sheet, crop, pivot, clip frame and timing point is valid', () => {
    expect(validateCast(index, ids, sheets)).toEqual([]);
  });

  it('no sheet is larger than 2048 pixels a side (the client packs them into 2048 textures)', () => {
    const big = Object.entries(sheets).filter(([, [w, h]]) => w > 2048 || h > 2048);
    expect(big).toEqual([]);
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

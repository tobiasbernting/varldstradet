import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CLEAR_ZONE, MAX_ATTEMPTS, PACK_GAP, STORY_RULES, checkStory, placeStory, placeSurvivorProp, type StoryResult, type StoryRoom, type StoryRule } from './storyengine.ts';
import { SHAPES, makeRoom, type Shape } from './storyrooms.testkit.ts';
import { mulberry32 } from './rng.ts';

vi.setConfig({ testTimeout: 15_000 });
beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)));

const SEEDS = 300;
const SIZES: [number, number][] = [[16, 14], [20, 14], [18, 16]];
type Ok = Extract<StoryResult, { ok: true }>;

/** A case of a seed: the room's size, its spawn point (every third) and one to three packs of two to six. */
function scenario(shape: Shape, mouths: number, seed: number): { room: StoryRoom; counts: number[]; rnd: () => number } {
  const rnd = mulberry32(seed * 131 + mouths * 7 + 3);
  const [w, h] = SIZES[seed % SIZES.length]!;
  const counts = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => 2 + Math.floor(rnd() * 5));
  return { room: makeRoom(shape, w, h, mouths, seed, 10, 10, seed % 3 === 0), counts, rnd };
}

const k = (x: number, y: number): string => `${x},${y}`;
/** The guarantees again, written independently of the engine's own check. */
function verify(room: StoryRoom, counts: number[], res: Ok): void {
  const floor = (x: number, y: number): boolean => x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h && (room.walk?.(x, y) ?? true);
  expect(res.packs.map((p) => p.members.length)).toEqual(counts);
  const occupied = new Set<string>();
  const members: { x: number; y: number }[] = [];
  for (const p of res.packs) for (const m of p.members) { members.push(m); occupied.add(k(m.x, m.y)); }
  for (const pr of res.props) {
    expect(pr.blocks).toBe(false);
    for (let y = pr.y; y < pr.y + pr.h; y++) for (let x = pr.x; x < pr.x + pr.w; x++) {
      expect(floor(x, y), `${pr.kind} on floor`).toBe(true);
      expect(occupied.has(k(x, y)), `${pr.kind} overlaps at ${x},${y}`).toBe(false);
      occupied.add(k(x, y));
    }
  }
  // every member on a walkable tile, one tile each and no two side by side
  expect(new Set(members.map((m) => k(m.x, m.y))).size).toBe(members.length);
  for (const m of members) expect(floor(m.x, m.y)).toBe(true);
  for (const a of members) for (const b of members) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(1.4);
  // nothing within two tiles of a mouth, the spawn or a rune
  const zones = [...room.mouths, ...(room.keepClear ?? [])];
  const tiles = [...members, ...res.props.flatMap((p) => Array.from({ length: p.w * p.h }, (_, i) => ({ x: p.x + (i % p.w), y: p.y + Math.floor(i / p.w) })))];
  for (const t of tiles) for (const z of zones) expect(Math.max(Math.abs(t.x - z.x), Math.abs(t.y - z.y))).toBeGreaterThan(CLEAR_ZONE);
  // packs far enough apart that their sight does not chain them together by accident
  for (const a of res.packs) for (const b of res.packs) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(PACK_GAP);
  // a three-wide way between every pair of mouths: a route whose every tile has a 3×3 free of members and props
  const free3 = (x: number, y: number): boolean => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (occupied.has(k(x + dx, y + dy))) return false;
    return true;
  };
  const isMouth = (x: number, y: number): boolean => room.mouths.some((m) => m.x === x && m.y === y);
  for (let i = 0; i < room.mouths.length; i++) {
    const from = room.mouths[i]!;
    const seen = new Set<string>([k(from.x, from.y)]);
    const queue = [from];
    while (queue.length) {
      const c = queue.shift()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.x + dx!;
        const y = c.y + dy!;
        if (seen.has(k(x, y)) || !(floor(x, y) || isMouth(x, y)) || !free3(x, y)) continue;
        seen.add(k(x, y));
        queue.push({ x, y });
      }
    }
    for (const to of room.mouths) expect(seen.has(k(to.x, to.y)), `path ${i} to ${to.x},${to.y}`).toBe(true);
    for (const s of room.keepClear ?? []) expect(seen.has(k(s.x, s.y)), `path to the spawn`).toBe(true);
  }
  expect(checkStory(room, counts, res)).toEqual([]);
}

type Case = [rule: StoryRule, shape: Shape, mouths: number];
const CASES: Case[] = STORY_RULES.flatMap((r) => SHAPES.flatMap((s) => [1, 2, 3, 4].map((m): Case => [r, s, m])));
/** Rooms with up to two doorways and room to stand in must always work, three doorways in a broad room nearly always; busier ones
 *  (four doorways, a plus-shaped room with a path through every arm) may report a failure, which the generator answers by drawing
 *  the next story stream (6.3). Whatever they answer must keep every guarantee. */
const roomy = (shape: Shape, mouths: number): boolean => mouths <= 2 || (mouths === 3 && (shape === 'rect' || shape === 'octagon' || shape === 'oval') );

describe('placeStory', () => {
  it.each(CASES)('%s in a %s room with %i doorways keeps every guarantee over many seeds', (rule, shape, mouths) => {
    let ok = 0;
    for (let seed = 0; seed < SEEDS; seed++) {
      const { room, counts, rnd } = scenario(shape, mouths, seed);
      const res = placeStory(room, counts, rule, rnd);
      expect(res.attempts).toBeLessThanOrEqual(MAX_ATTEMPTS);
      if (!res.ok) { expect(res.reason.length).toBeGreaterThan(0); continue; }
      ok++;
      verify(room, counts, res);
      if (rule === 'camp') expect(res.props.filter((p) => p.kind === 'fire')).toHaveLength(1);
      if (rule === 'camp') expect(res.props.find((p) => p.kind === 'fire')!.light).toBeGreaterThan(0);
      // (a pack with no room for a barricade still stands at its doorway; the room has at least one)
      if (rule === 'guard') expect(res.props.filter((p) => p.kind === 'barricade').length).toBeGreaterThanOrEqual(1);
      if (rule === 'aftermath') expect(res.props.filter((p) => p.kind === 'wreck').length).toBeGreaterThanOrEqual(counts.length);
      for (const p of res.props) if (p.kind === 'barricade') expect([p.w, p.h]).toEqual([2, 1]);
    }
    // (the generator tries again from the next story stream, then the next layout, so a rare miss in a cramped outline is fine)
    if (mouths <= 2) expect(ok).toBeGreaterThanOrEqual(SEEDS * 0.97);
    else if (roomy(shape, mouths)) expect(ok).toBeGreaterThanOrEqual(SEEDS * 0.9);
  });

  it.each(STORY_RULES)('%s: a camp keeps its ring, a guard its doorways, an aftermath its spread', (rule) => {
    for (let seed = 0; seed < 60; seed++) {
      const { room, counts, rnd } = scenario('rect', 2, seed);
      const res = placeStory(room, counts, rule, rnd);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      if (rule === 'camp') {
        const fire = res.props.find((p) => p.kind === 'fire')!;
        // a tight ring: about three to four tiles from the fire
        for (const p of res.packs) expect(Math.hypot(p.x - fire.x, p.y - fire.y)).toBeLessThanOrEqual(5.5);
      }
      if (rule === 'guard') {
        // each pack is at a doorway: within nine tiles of one
        for (const p of res.packs) expect(Math.min(...room.mouths.map((m) => Math.hypot(p.x - m.x, p.y - m.y)))).toBeLessThan(9);
        // and every barricade sits beside one of them (a pack with no room for one stands without)
        for (const b of res.props.filter((q) => q.kind === 'barricade')) expect(res.packs.some((p) => Math.hypot(b.x - p.x, b.y - p.y) < 6)).toBe(true);
      }
    }
  });

  it('is deterministic, and different streams give different rooms', () => {
    const a = scenario('oval', 2, 17);
    const b = scenario('oval', 2, 17);
    expect(placeStory(a.room, a.counts, 'camp', a.rnd)).toEqual(placeStory(b.room, b.counts, 'camp', b.rnd));
    const seen = new Set<string>();
    for (let seed = 0; seed < 20; seed++) {
      const s = scenario('rect', 2, 5);
      seen.add(JSON.stringify(placeStory(s.room, s.counts, 'aftermath', mulberry32(seed))));
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it.each(STORY_RULES)('%s: reports a failure instead of looping when nothing fits', (rule) => {
    const room = makeRoom('rect', 6, 6, 4, 0);
    const t = Date.now();
    const res = placeStory(room, [6, 6, 6], rule, mulberry32(1));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.attempts).toBeLessThanOrEqual(MAX_ATTEMPTS);
    expect(Date.now() - t).toBeLessThan(5000);
  });

  it('fails when the doorways are not joined by floor', () => {
    const room = makeRoom('rect', 16, 14, 2, 0);
    room.walk = (x) => x < 17 || x > 18; // a wall cuts the room in two
    room.mouths = [{ x: 10, y: 10 }, { x: 25, y: 20 }];
    expect(placeStory(room, [3], 'guard', mulberry32(1)).ok).toBe(false);
  });

  it('keeps clear of a landmark and of a rest stone', () => {
    for (let seed = 0; seed < 100; seed++) {
      const { room, counts, rnd } = scenario('rect', 2, seed);
      room.obstacles = [{ x: 17, y: 14, w: 4, h: 4 }];
      room.keepClear = [...(room.keepClear ?? []), { x: 14, y: 20 }];
      const res = placeStory(room, counts, STORY_RULES[seed % 3]!, rnd);
      if (!res.ok) continue;
      for (const p of res.packs) for (const m of p.members) {
        expect(m.x >= 16 && m.x <= 21 && m.y >= 13 && m.y <= 18).toBe(false);
        expect(Math.max(Math.abs(m.x - 14), Math.abs(m.y - 20))).toBeGreaterThan(CLEAR_ZONE);
      }
    }
  });

  it('places the survivor off the packs, on the floor, off the path', () => {
    let placed = 0;
    for (let seed = 0; seed < 100; seed++) {
      const { room, counts, rnd } = scenario('rect', 2, seed);
      const res = placeStory(room, counts, 'aftermath', rnd);
      if (!res.ok) continue;
      const s = placeSurvivorProp(room, res, rnd);
      if (!s) continue;
      placed++;
      expect(s.blocks).toBe(false);
      for (const p of res.packs) for (const m of p.members) expect(Math.hypot(m.x - s.x, m.y - s.y)).toBeGreaterThanOrEqual(5);
      expect(checkStory(room, counts, { ...res, props: [...res.props, s] })).toEqual([]);
    }
    expect(placed).toBeGreaterThan(50);
  });
});

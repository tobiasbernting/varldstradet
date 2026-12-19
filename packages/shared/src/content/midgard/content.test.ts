import { villageStory } from './voices.ts';
import { expect, it } from 'vitest';
import { generateZone, NPCS, SAGA_QUESTS, sagaItem, XP_LEVELS, CLASSES, createPlayer, generateWorld, questState, readProgress } from '../../index.ts';
import { MIDGARD_QUESTS as quests, lessons } from './index.ts';

it('keeps saved ids and validates the trail against actual village and camp data', () => {
  expect(quests.slice(0, 8).map((q) => q.id)).toEqual('natet krabbor klor ulvar tander doda rattor jarn'.split(' ').map((k) => 'mg_' + k));
  expect(quests.length).toBeGreaterThanOrEqual(25);
  expect(quests.length).toBeLessThanOrEqual(30);
  expect(new Set(SAGA_QUESTS.map((q) => q.id)).size).toBe(SAGA_QUESTS.length);
  const mobs = new Set(
    generateZone('midgard')
      .saga!.camps!.flat()
      .map((m) => m.species),
  );
  const seen = new Set<string>();
  for (const q of quests) {
    expect(q.zone).toBe('midgard');
    expect(NPCS[q.npc]?.area).toBe('zone:midgard');
    if (q.after) expect(seen.has(q.after)).toBe(true);
    seen.add(q.id);
    expect(q.xp).toBeGreaterThan(0);
    expect(q.reward.stars).toBeGreaterThanOrEqual(0);
    if (q.reward.item) expect(sagaItem(q.reward.item)).toBeTruthy();
    expect(q.count).toBeGreaterThan(0);
    if (q.kind === 'collect') {
      expect(sagaItem(q.target)).toBeTruthy();
      expect(q.chance).toBeGreaterThan(0);
      expect(q.chance).toBeLessThanOrEqual(1);
      expect(q.from?.length).toBeGreaterThan(0);
    }
    for (const species of q.from ?? [q.target]) expect(mobs.has(species), species).toBe(true);
  }
  for (const [id, tips] of Object.entries(lessons)) {
    expect(seen.has(id)).toBe(true);
    expect(Object.keys(tips).sort()).toEqual(Object.keys(CLASSES).sort());
  }
});
it.each(Object.values(CLASSES))('has enough solo XP even ignoring kills and random drops for $name', (cls) => {
  const p = createPlayer(generateWorld(), 'Liv', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  p.saga = { ...readProgress(p), cls: cls.id, done: [], quests: {} };
  let xp = 0;
  for (const q of quests)
    if (q.kind === 'kill' && questState(p, q) === 'offer') {
      p.saga.done.push(q.id);
      xp += q.xp!;
    }
  expect(xp).toBeGreaterThanOrEqual(XP_LEVELS[4]!);
});

it('offers a different request and discovery for every permanent class on the tower and rune trail', () => {
  for (const id of ['mg_vakten', 'mg_runan']) {
    const q = quests.find((v) => v.id === id)!;
    const stories = Object.values(CLASSES).map((cls) => villageStory(q, cls.id));
    expect(new Set(stories.map((s) => s.tell[0])).size).toBe(4);
    expect(new Set(stories.map((s) => s.done[0])).size).toBe(4);
    for (const story of stories) expect({ ...story, tell: q.tell, done: q.done }).toEqual(q);
    expect(villageStory(q)).toBe(q);
  }
});

import { expect, it } from 'vitest';
import { addItem, createPlayer, devZone, generateWorld, getArea, npcState, progressOf, questState, sagaQuestAct, setOnline, zoneKey } from '../../index.ts';
import { MIDGARD_QUESTS } from './index.ts';

it('accepts and pays each quest once at its actual giver, including after a saved partial hunt', () => {
  const farm = generateWorld();
  const hero = createPlayer(farm, 'Urd', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  progressOf(hero).cls = 'helare';
  setOnline(farm, hero.id, true);
  devZone(farm, hero.id, 'midgard');
  const area = getArea(farm, zoneKey('midgard'))!;
  let xp = progressOf(hero).xp ?? 0;
  for (const q of MIDGARD_QUESTS) {
    const giver = npcState(area, q.npc);
    hero.x = giver.x;
    hero.y = giver.y;
    expect(questState(hero, q), q.id).toBe('offer');
    sagaQuestAct(area, hero.id, q.id);
    expect(questState(hero, q), q.id).toBe('active');
    if (q.kind === 'collect') {
      expect(addItem(hero.inventory, q.target, q.count)).toBe(0);
    } else {
      progressOf(hero).quests[q.id] = q.count - 1;
      hero.saga = JSON.parse(JSON.stringify(hero.saga));
      expect(questState(hero, q)).toBe('active');
      progressOf(hero).quests[q.id] = q.count;
    }
    expect(questState(hero, q)).toBe('ready');
    const before = hero.stars;
    sagaQuestAct(area, hero.id, q.id);
    // Achievements (six quests) can also pay stars on the first hand-in.
    expect(hero.stars).toBeGreaterThanOrEqual(before + q.reward.stars);
    const stars = hero.stars;
    expect(sagaQuestAct(area, hero.id, q.id)).toEqual([]);
    xp += q.xp!;
    expect(progressOf(hero).xp).toBe(xp);
    expect(hero.stars).toBe(stars);
    expect(questState(hero, q)).toBe('done');
  }
  expect(progressOf(hero).done).toEqual(MIDGARD_QUESTS.map(q => q.id));
});

import { expect, it } from 'vitest';
import {
  CAMP_BACK_MS,
  TILE,
  YLVA_NET,
  castSpell,
  createPlayer,
  devZone,
  generateWorld,
  getArea,
  mulberry32,
  npcState,
  progressOf,
  questState,
  sagaQuestAct,
  setOnline,
  tick,
  zoneKey,
  type SimCtx,
} from '../../index.ts';
import { MIDGARD_QUESTS } from './index.ts';

// Exercise real objective credit and drops. Skip travel, aim and survival so this
// remains a content test independent of class balance and collision changes.
it('plays all 26 quests from the net to the crypt with camp kills and actual drops', () => {
  const farm = generateWorld();
  const hero = createPlayer(farm, 'Idun', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  progressOf(hero).cls = 'krigare';
  setOnline(farm, hero.id, true);
  devZone(farm, hero.id, 'midgard');
  const area = getArea(farm, zoneKey('midgard'))!;
  const inst = area.saga!;
  const ctx: SimCtx = { season: 'none', rnd: mulberry32(73), now: 2_000_000 };
  const advance = (ms: number) => {
    ctx.now += ms;
    tick(farm, 50, ctx);
  };
  for (const q of MIDGARD_QUESTS) {
    const visit = () => {
      const giver = npcState(area, q.npc);
      hero.x = giver.x;
      hero.y = giver.y;
      delete hero.moveLock;
      sagaQuestAct(area, hero.id, q.id);
    };
    visit();
    expect(questState(hero, q), q.id).toBe('active');
    const species = q.from?.[0] ?? q.target;
    const camp = inst.camps!.findIndex((group) =>
      group.some((m) => {
        if (m.species !== species) return false;
        if (species !== 'jattekrabba') return true;
        const byNet = Math.hypot(m.x / TILE - YLVA_NET.x, m.y / TILE - YLVA_NET.y) < 6;
        return q.id === 'mg_natet' ? byNet : !byNet;
      }),
    );
    expect(camp, q.id).toBeGreaterThanOrEqual(0);
    for (let fight = 0; fight < 30 && questState(hero, q) === 'active'; fight++) {
      const giver = npcState(area, q.npc);
      hero.x = giver.x;
      hero.y = giver.y;
      advance(1000);
      advance(CAMP_BACK_MS + 1000);
      const pack = inst.packs[camp]!;
      expect(pack.dead, q.id).toBeFalsy();
      for (let step = 0; step < 240 && !pack.dead; step++) {
        const id = pack.members.find((key) => inst.mobs[key])!;
        const mob = area.animals[id]!;
        inst.mobs[id]!.hp = 1; // Exercise the kill and drop path in one hit.
        hero.x = mob.x + TILE;
        hero.y = mob.y;
        castSpell(area, hero.id, 'yxhugg', id, ctx);
        castSpell(area, hero.id, 'jattehugg', id, ctx);
        advance(50);
        const fighter = inst.fighters[hero.id];
        if (fighter) fighter.hp = fighter.max;
      }
      expect(pack.dead, q.id).toBe(true);
    }
    expect(questState(hero, q), q.id).toBe('ready');
    visit();
    expect(questState(hero, q), q.id).toBe('done');
  }
}, 30000);

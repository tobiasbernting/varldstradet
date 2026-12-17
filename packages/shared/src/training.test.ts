import { describe, expect, it } from 'vitest';
import { makeParty } from './runplay.ts';
import { performAction, tick } from './sim.ts';
import { CLASSES } from './saga.ts';
import { castSpell, chooseClass, leaveSaga, rejoinSaga, setTarget } from './sagasim.ts';
import { TRAINING_KEY, TRAINING_START, ensureTrainingGate, isDummy } from './training.ts';
import { TILE } from './types.ts';

function onIslet(classes: Parameters<typeof makeParty>[0] = ['vaktare']) {
  const party = makeParty(classes, { seed: 3 });
  const gate = ensureTrainingGate(party.world)!;
  const p = party.players[0]!;
  p.x = gate.x * TILE + TILE / 2;
  p.y = (gate.y + 1) * TILE + TILE / 2;
  performAction(party.world, p.id, gate.x, gate.y, party.ctx());
  const step = (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      party.now += 50;
      tick(party.world, 50, party.ctx());
    }
  };
  step(100);
  return { party, p, gate, step, area: party.world.areas![TRAINING_KEY]! };
}

describe('Övningsholmen', () => {
  it('has its gate beside Kämpastenen, placed once', () => {
    const party = makeParty(['krigare'], { seed: 3 });
    const a = ensureTrainingGate(party.world)!;
    const b = ensureTrainingGate(party.world)!;
    expect(a.id).toBe(b.id);
    const stone = Object.values(party.world.objects).find((o) => o.kind === 'saga_stone')!;
    expect(Math.hypot(a.x - stone.x, a.y - stone.y)).toBeLessThan(6);
  });

  it('takes you over the bridge onto the islet, with dummies to fight', () => {
    const { p, area } = onIslet();
    expect(p.area).toBe(TRAINING_KEY);
    expect(Math.floor(p.x / TILE)).toBe(TRAINING_START.x);
    expect(area.saga?.training).toBe(true);
    expect(area.saga?.fighters[p.id]?.cls).toBe('vaktare');
    const dummies = Object.values(area.animals).filter((a) => isDummy(a.species));
    expect(dummies.length).toBeGreaterThanOrEqual(8);
  });

  it('lends a class without changing clothes, and gives your own back on leaving', () => {
    const { party, p, area, step } = onIslet();
    const outfit = { ...p.outfit };
    const wardrobe = [...p.wardrobe];
    chooseClass(party.world, p.id, 'magiker');
    step(100);
    expect(p.saga?.cls).toBe('magiker');
    expect(p.saga?.ownCls).toBe('vaktare');
    expect(area.saga?.fighters[p.id]?.cls).toBe('magiker');
    expect(p.outfit).toEqual(outfit);
    expect(p.wardrobe).toEqual(wardrobe);
    leaveSaga(party.world, p);
    expect(p.area).toBe('farm');
    expect(p.saga?.cls).toBe('vaktare');
    expect(p.saga?.ownCls).toBeUndefined();
    expect(area.saga?.fighters[p.id]).toBeUndefined();
  });

  it('dummies never fall and nothing is rewarded', () => {
    const { party, p, area, step } = onIslet(['magiker']);
    const inst = area.saga!;
    const dummy = Object.values(area.animals).find((a) => a.species === 'halmdocka')!;
    p.x = dummy.x;
    p.y = dummy.y + 4 * TILE;
    const xp = p.saga!.xp;
    const items = JSON.stringify(p.inventory);
    const mobs = Object.keys(inst.mobs).length;
    let hits = 0;
    for (let s = 0; s < 120; s++) {
      setTarget(party.world, p.id, dummy.id);
      for (const sp of CLASSES.magiker.spells) hits += castSpell(party.world, p.id, sp, dummy.id, party.ctx()).filter((c) => c.t === 'hit').length;
      step(1000);
      expect(inst.mobs[dummy.id]!.hp).toBeGreaterThan(0);
    }
    expect(hits).toBeGreaterThan(20);
    expect(Object.keys(inst.mobs).length).toBe(mobs);
    expect(p.saga!.xp).toBe(xp);
    expect(JSON.stringify(p.inventory)).toBe(items);
    expect(Object.keys(p.saga!.cleared)).toHaveLength(0);
  });

  it('a reconnect puts you back on the bridge, still borrowing', () => {
    const { party, p } = onIslet();
    chooseClass(party.world, p.id, 'helare');
    p.x = 40 * TILE;
    rejoinSaga(party.world, p.id);
    expect(p.area).toBe(TRAINING_KEY);
    expect(Math.floor(p.x / TILE)).toBe(TRAINING_START.x);
    expect(p.saga?.cls).toBe('helare');
  });
});

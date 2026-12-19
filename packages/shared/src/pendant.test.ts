import { expect, it } from 'vitest';
import {
  addItem, claimPendant, countItem, createPlayer, devZone, generateWorld, getArea, npcState,
  offersPendant, progressOf, setOnline, TILE, zoneKey,
} from './index.ts';

function rescued() {
  const farm = generateWorld();
  const hero = createPlayer(farm, 'Liv', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  setOnline(farm, hero.id, true);
  const prog = progressOf(hero);
  prog.cls = 'krigare';
  prog.gear = { weapon: 'jarnyxa', amulet: 'amulet_helring' };
  devZone(farm, hero.id, 'midgard');
  const ylva = npcState(getArea(farm, zoneKey('midgard'))!, 'ylva');
  hero.x = ylva.x + TILE;
  hero.y = ylva.y;
  expect(claimPendant(farm, hero.id, 'wear')).toEqual([]);
  prog.done.push('mg_natet');
  addItem(hero.inventory, 'svart_rotflisa', 1);
  return { farm, hero, prog };
}

it.each(['wear', 'pack'] as const)('Ylva offers one pendant per hero, preserving the old amulet (%s)', (choice) => {
  const { farm, hero, prog } = rescued();
  expect(offersPendant(hero)).toBe(true);
  claimPendant(farm, hero.id, choice);
  expect(offersPendant(hero)).toBe(false);
  expect(claimPendant(farm, hero.id, 'wear')).toEqual([]);
  expect(claimPendant(farm, hero.id, 'pack')).toEqual([]);
  expect(prog.found.filter(id => id === 'amulet_ylva')).toHaveLength(1);
  expect(prog.gear).toMatchObject({ weapon: 'jarnyxa', amulet: choice === 'wear' ? 'amulet_ylva' : 'amulet_helring' });
  expect(countItem(hero.inventory, 'amulet_ylva')).toBe(choice === 'pack' ? 1 : 0);
  expect(countItem(hero.inventory, 'amulet_helring')).toBe(choice === 'wear' ? 1 : 0);
  expect(countItem(hero.inventory, 'svart_rotflisa')).toBe(1);
  expect(prog.done).toContain('mg_natet');
});

it('out of range and full bags do not consume the offer', () => {
  const { farm, hero, prog } = rescued();
  hero.x += TILE * 9;
  expect(claimPendant(farm, hero.id, 'wear')).toEqual([]);
  hero.x -= TILE * 9;
  hero.inventory.fill({ item: 'runsvard', count: 1 });
  claimPendant(farm, hero.id, 'pack');
  claimPendant(farm, hero.id, 'wear');
  expect(prog.gear?.amulet).toBe('amulet_helring');
  expect(offersPendant(hero)).toBe(true);
});

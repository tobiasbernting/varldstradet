import { expect, it } from 'vitest';
import { addObject, chooseClass, createPlayer, devEnterSaga, devHeroLevel, equip, fightStats, generateWorld, leaveSaga, performAction, sagaKey, TILE } from '@varldstradet/shared';
import { baseShirt, garmentSlot } from './reward-clothes.ts';

it('shows earned shirts in their illustrated categories without granting looks or changing combat gear', () => {
  const farm = generateWorld();
  const hero = (name: string) => {
    const p = createPlayer(farm, name, { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
    chooseClass(farm, p.id, 'krigare');
    return p;
  };
  const a = hero('Tyra');
  const b = hero('Liv');
  const base = baseShirt(a)!;
  expect(base).toBeTruthy();
  const changes = devHeroLevel(farm, a.id, 2);
  expect(changes.some(c => c.t === 'player' && c.player?.wardrobe.includes('shirt_vandrarmantel'))).toBe(true);
  devEnterSaga(farm, a.id, 'draug');
  const crypt = farm.areas![sagaKey('draug')]!;
  const x = Math.floor(a.x / TILE) + 1;
  const y = Math.floor(a.y / TILE);
  addObject(crypt, 'saga_chest', x, y, { variant: 1 });
  const drops = performAction(crypt, a.id, x, y, { season: 'none', now: 1, rnd: () => 0.1 });
  expect(drops.some(c => c.t === 'loot' && c.items.some(i => i.item === 'shirt_ringbrynja'))).toBe(true);
  equip(crypt, a.id, 'shirt', 'shirt_ringbrynja');
  leaveSaga(farm, a);
  expect(a.outfit.shirt).toBe('shirt_ringbrynja');
  const before = fightStats(a);
  for (const [id, slot] of [['shirt_vandrarmantel', 'cloak'], ['shirt_ringbrynja', 'shirt']] as const) {
    expect(garmentSlot(id)).toBe(slot);
    expect(a.wardrobe).toContain(id);
    expect(equip(farm, b.id, 'shirt', id)).toEqual([]);
    expect(b.outfit.shirt).toBe(base);
    for (const item of [id, base, id, base]) {
      equip(farm, a.id, 'shirt', item);
      expect(a.outfit.shirt).toBe(item);
      expect(a.saga?.gear?.weapon).toBe('jarnyxa');
      expect(a.outfit.looks?.[slot]).toBeUndefined();
      expect(fightStats(a)).toEqual(before);
    }
  }
  expect(garmentSlot('jarnyxa')).toBeUndefined();
});

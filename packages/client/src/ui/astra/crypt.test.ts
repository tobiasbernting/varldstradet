import { expect, it } from 'vitest';
import { createPlayer, generateWorld, generateSaga, TILE, type SagaInstance } from '@varldstradet/shared';
import { fixedCrypt, nearbyExit } from './crypt.ts';

it('offers the portal only in reach on the matching fixed layout', () => {
  const hero = createPlayer(generateWorld(), 'Torun', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  const crypt = generateSaga('draug');
  hero.area = 'saga:draug';
  const exit = crypt.saga!.exit;
  hero.x = (exit.x + 1.5) * TILE;
  hero.y = (exit.y + 0.5) * TILE;
  expect(nearbyExit(hero, crypt)).toEqual(exit);
  hero.x += TILE;
  expect(nearbyExit(hero, crypt)).toBeUndefined();
  expect(fixedCrypt(hero, { ...crypt, w: 80 })).toBeUndefined();
  hero.area = 'saga:run:1';
  expect(fixedCrypt(hero, crypt)).toBeUndefined();
  hero.area = 'saga:draug';
  crypt.saga!.run = {} as NonNullable<SagaInstance['run']>;
  expect(fixedCrypt(hero, crypt)).toBeUndefined();
});

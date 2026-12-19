import { expect, it } from 'vitest';
import { createPlayer, generateWorld, generateSaga, generateZone, progressOf, sagaQuest, TILE, NPCS } from '@varldstradet/shared';
import { currentObjective } from '../objective.ts';
import { destination, lastLine, lesson, miniOn, pinned, toggleMini, track } from './trail.ts';

it('keeps the pin separate from previews, other heroes, visibility and the archive', () => {
  const farm = generateWorld();
  const hero = createPlayer(farm, 'Liv', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  hero.area = 'zone:midgard';
  const progress = progressOf(hero);
  progress.cls = 'helare';
  progress.done.push('mg_natet');
  progress.quests = { mg_krabbor: 1, mg_klor: 0 };
  const hunt = sagaQuest('mg_krabbor')!;
  const claws = sagaQuest('mg_klor')!;
  track(hero.id, claws);
  expect(currentObjective(hero).text).toContain('krabbklor');
  expect(destination(hero, hunt).text).toContain('1/4');
  expect(lastLine(hero.id)).toContain('krabbklor');
  expect(pinned('another hero')).toBe('');
  const visible = miniOn();
  toggleMini();
  expect(miniOn()).toBe(!visible);
  expect(pinned(hero.id)).toBe(claws.id);
  toggleMini();
  progress.quests.mg_krabbor = 4;
  expect(currentObjective(hero).text).toContain('krabbklor');
  track(hero.id, hunt);
  expect(currentObjective(hero).target?.x).toBe((NPCS.ylva!.x + 0.5) * TILE);
  progress.done.push(hunt.id);
  delete progress.quests.mg_krabbor;
  expect(currentObjective(hero).text).toContain('krabbklor');
  expect(pinned(hero.id)).toBe('');
  expect(lesson(hero, sagaQuest('mg_vakten')!)).toContain('Solstråle');
});

it('keeps town markers out of Jotunheim and routes unfinished hunts through the local pass', () => {
  const farm = generateWorld();
  const hero = createPlayer(farm, 'Åslög', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  const snow = generateZone('jotunheim');
  const hunt = sagaQuest('mg_krabbor')!;
  const progress = progressOf(hero);
  progress.heard = false;
  hero.area = 'zone:jotunheim';
  expect(currentObjective(hero, snow)).toEqual({ kind: 'none', icon: '📖', text: 'Utforska Jotunheim' });
  progress.done.push('mg_natet');
  progress.quests = { mg_krabbor: 2 };
  const west = { x: 3.5 * TILE, y: 64.5 * TILE, name: 'Midgård' };
  expect(currentObjective(hero, snow).target).toEqual(west);
  track(hero.id, hunt);
  expect(currentObjective(hero, snow).target).toEqual(west);
  expect(currentObjective(hero).target).toBeUndefined();
  track(hero.id);
  expect(currentObjective(hero, snow).target).toEqual(west);
  hero.area = 'zone:midgard';
  expect(currentObjective(hero)).toEqual(destination(hero, hunt));
  hero.area = 'zone:jotunheim';
  progress.quests.mg_krabbor = 4;
  expect(currentObjective(hero, snow).target).toEqual(west);
  track(hero.id, hunt);
  progress.done.push(hunt.id);
  delete progress.quests.mg_krabbor;
  expect(currentObjective(hero, snow).target).toBeUndefined();
  expect(pinned(hero.id)).toBe('');
  hero.area = 'farm';
  expect(currentObjective(hero, farm).target?.name).toBe('Völvan Sigrun');
});

it('keeps dungeon progress and directs hand-ins to the portal until the hero returns', () => {
  const me = createPlayer(generateWorld(), 'Torun', { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' });
  const crypt = generateSaga('draug');
  me.area = 'saga:draug';
  const p = progressOf(me);
  p.quests = { mg_doda: 1, mg_krabbor: 2 };
  track(me.id);
  expect(currentObjective(me, crypt).text).toContain('1/5');
  track(me.id, sagaQuest('mg_krabbor'));
  expect(currentObjective(me, crypt).text).toContain('2/4');
  track(me.id, sagaQuest('mg_doda'));
  expect(currentObjective(me, crypt).target).toBeUndefined();
  expect(lastLine(me.id)).toContain('1/5');
  p.quests.mg_doda = 5;
  const exit = crypt.saga!.exit;
  expect(currentObjective(me, crypt)).toMatchObject({
    text: 'Gå ut ur kryptan och prata med Hallvard',
    target: { x: (exit.x + 0.5) * TILE, y: (exit.y + 0.5) * TILE },
  });
  expect(lastLine(me.id)).toContain('Hallvard');
  track(me.id);
  expect(currentObjective(me, crypt).target?.name).toBe('Ut till Midgård');
  me.area = 'zone:midgard';
  expect(currentObjective(me).target?.name).toContain('Hallvard');
  me.area = 'farm';
  expect(currentObjective(me).kind).toBe('volva');
});

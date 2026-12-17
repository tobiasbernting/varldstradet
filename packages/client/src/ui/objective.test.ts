// The objective chip at the top left of Gården: one short line, and "go through the arch" only when the next step is a run.
import { describe, expect, it } from 'vitest';
import { GARDEN_T, SAGA_CHAPTERS, TILE, VOLVA_ID, type PlayerState, type SagaProgress, type WorldState } from '@varldstradet/shared';
import { currentObjective } from './objective.ts';

const hero = (saga: Partial<SagaProgress>): PlayerState =>
  ({ id: 'me', name: 'Tabbe', area: 'farm', x: 0, y: 0, inventory: [], selected: 0, saga: { chapter: 0, heard: false, cleared: [], titles: [], quests: {}, done: [], found: [], ...saga } }) as unknown as PlayerState;

describe('the objective chip', () => {
  it('starts with Völvan, in a short line', () => {
    const o = currentObjective(hero({}));
    expect(o).toMatchObject({ icon: '❗', text: GARDEN_T.objVolva, kind: 'volva' });
    expect(o.text.length).toBeLessThanOrEqual(30);
    // the arrow points to the same one: Völvan
    expect(o.target?.name).toBe('Völvan Sigrun');
  });
  it('sends you back to Völvan when the chapter is done', () => {
    expect(currentObjective(hero({ chapter: 0, heard: true, cls: 'krigare' })).kind).toBe('volva');
  });
  it('points to the arch while the chapter is a dungeon you have not cleared', () => {
    const i = SAGA_CHAPTERS.findIndex((c) => c.dungeon && !c.field);
    expect(i).toBeGreaterThan(0);
    expect(currentObjective(hero({ chapter: i, heard: true, cls: 'krigare' }))).toMatchObject({ kind: 'run', text: GARDEN_T.objRun });
    // the arrow points to the arch, and a task out in the world has no one place
    expect(currentObjective(hero({ chapter: i, heard: true, cls: 'krigare' })).target?.name).toBe(GARDEN_T.archWord);
    // cleared: back to Völvan
    expect(currentObjective(hero({ chapter: i, heard: true, cls: 'krigare', cleared: [SAGA_CHAPTERS[i]!.dungeon!] })).kind).toBe('volva');
  });
  it('points to Völvan and the arch where the world has them, not where Gården keeps them', () => {
    const world = { npcs: { [VOLVA_ID]: { x: 100, y: 340 } }, objects: { 1: { kind: 'fardport', x: 31, y: 19 } } } as unknown as WorldState;
    expect(currentObjective(hero({}), world).target).toMatchObject({ x: 100, y: 340 });
    const i = SAGA_CHAPTERS.findIndex((c) => c.dungeon && !c.field);
    expect(currentObjective(hero({ chapter: i, heard: true, cls: 'krigare' }), world).target).toMatchObject({ x: 32.5 * TILE, y: 20 * TILE });
  });
  it('is a quiet "Sagan" without a player or once the story is told', () => {
    expect(currentObjective(undefined).kind).toBe('none');
    expect(currentObjective(hero({ chapter: SAGA_CHAPTERS.length, heard: true })).kind).not.toBe('run');
  });
});

import { describe, expect, it } from 'vitest';
import type { ClassId, DungeonId } from './index.ts';
import { row, SEEDS, skillTimeout } from './run.skill.fixture.ts';

describe('Medel: a boss power does not carry a hero who does not look', () => {
  // (runtune ran the masher with each of the nine powers: none won a run; these three are pinned)
  for (const power of ['draug', 'dvarg', 'fenrir'] as DungeonId[]) {
    it(`krigare: the masher with ${power}'s power wins at most 1 of 6`, skillTimeout, async () => {
      expect((await row('krigare', 2, 'masher', { power })).wins).toBeLessThanOrEqual(1);
    });
  }
  it('magiker: the masher with Kungens rop wins at most 1 of 6', skillTimeout, async () => {
    expect((await row('magiker', 2, 'masher', { power: 'draug' })).wins).toBeLessThanOrEqual(1);
  });
  it('krigare: the careful bot with Ulvatjut still wins all six, in 9 to 20 minutes', skillTimeout, async () => {
    const c = await row('krigare', 2, 'careful', { power: 'fenrir' });
    expect(c.wins).toBe(SEEDS.length);
    expect(c.mins).toBeGreaterThan(9);
    expect(c.mins).toBeLessThan(20);
  });
});

describe('the gentle levels: nobody is locked out', () => {
  for (const cls of ['krigare', 'magiker'] as ClassId[]) {
    it(`${cls}: on Lätt the masher wins at least 5 of 6`, skillTimeout, async () => {
      expect((await row(cls, 1, 'masher')).wins).toBeGreaterThanOrEqual(5);
    });
    it(`${cls}: on Mycket lätt a seven-year-old masher wins every run`, skillTimeout, async () => {
      expect((await row(cls, 0, 'masher', { kid: true })).wins).toBe(SEEDS.length);
    });
  }
});

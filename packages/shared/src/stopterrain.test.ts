// Surts smedja's three terrain options on the real generator (plans/06-dungeon-layouts.md PR 4). The chapter still runs on its base kit
// (PR 5 gives it its own), so the options are forced through `RunOptions.kit` and `look`: every stop of 24 runs per option (over 400
// stops each) must pass the validator (6.3, rules 1-5 and 8; rule 4 walks the built hazards and bridges), and a careful bot must get
// through a whole forced run with no hero stuck. The attempt stats are printed for tuning.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { DUNGEON_IDS, KITS, generateRun, type ChapterKit, type RunLevel } from './index.ts';
import { checkRoomPlans, checkStop } from './stopcheck.ts';
import { devTerrain, rollLook, runTest } from './runmap.ts';
import { terrainLog } from './stopterrain.ts';
import { TERRAIN_OPTIONS } from './terrainspecs.ts';
import { makeParty, playRun } from './runplay.ts';

beforeEach(() => new Promise<void>((r) => setTimeout(r, 0)));

// (Surts smedja's own kit has the three options; the tests name it so the forced runs below stay what they are)
const SURT: ChapterKit = KITS.surt;
const OPTIONS = [0, 1, 2] as const;
/** Seeds 1-72 in chunks of three, so no test runs long: with the story and atmosphere from the seed, every terrain option meets all nine
 * story and atmosphere options eight times (all 27 roll combinations, 216 runs). */
const CHUNKS = Array.from({ length: 24 }, (_, k) => [3 * k + 1, 3 * k + 2, 3 * k + 3]);
const lookOf = (seed: number, terrain: 0 | 1 | 2) => ({ terrain, story: (seed % 3) as 0 | 1 | 2, atmosphere: (Math.floor(seed / 3) % 3) as 0 | 1 | 2 });
const stats = OPTIONS.map(() => ({ stops: 0, hazard: 0, bridged: 0, blockers: 0, terrainTries: 0, layoutAttempts: 0 }));

describe("Surts smedja's terrain options on whole runs", () => {
  it.each(OPTIONS.flatMap((o) => CHUNKS.map((seeds) => [TERRAIN_OPTIONS.surt[o].id, seeds.join(','), o, seeds] as const)))(
    '%s, seeds %s (every story and atmosphere): every stop passes the validator',
    (_id, _label, option, seeds) => {
      const problems: string[] = [];
      for (const seed of seeds) {
        const plan = generateRun(seed, { boss: 'surt', level: (Math.floor(seed / 9) % 3) as RunLevel, kit: SURT, look: lookOf(seed, option) });
        for (const p of checkRoomPlans(plan)) problems.push(`${seed} ${p}`);
        for (const z of plan.stops) {
          if (!z) continue;
          const st = stats[option]!;
          st.stops++;
          const t = z.def.terrain;
          if (t?.tiles.some((x) => x.terrain !== 'crust' && x.terrain !== 'bridge')) st.hazard++;
          if (t?.bridges.length) st.bridged++;
          st.blockers += t?.blockers.length ?? 0;
          st.terrainTries += z.terrainTries ?? 0;
          st.layoutAttempts += z.attempts;
          for (const p of checkStop(plan, z.node)) problems.push(`${seed}:${z.node} ${p}`);
        }
      }
      expect(problems).toEqual([]);
    },
    15_000,
  );

  // The bands (lava, chasm) fit only about a third of the base kit's small, crowded rooms; Surt's own room shapes come with PR 5
  it('each option shows: lava, vents, or spires and chasms', () => {
    const [assjan, kallnade, gjuteriet] = stats;
    expect(assjan!.stops).toBeGreaterThan(200);
    expect(assjan!.hazard / assjan!.stops).toBeGreaterThan(0.6);
    expect(assjan!.bridged).toBeGreaterThan(0);
    expect(kallnade!.blockers / kallnade!.stops).toBeGreaterThan(3);
    expect(gjuteriet!.hazard / gjuteriet!.stops).toBeGreaterThan(0.25);
    expect(assjan!.bridged / assjan!.stops).toBeGreaterThan(0.2);
    expect(gjuteriet!.blockers / gjuteriet!.stops).toBeGreaterThan(3);
  });

  it.each(OPTIONS)('option %i: a careful bot plays a whole forced run with no hero stuck', { timeout: 60_000 }, (option) => {
    runTest.kit = SURT;
    runTest.look = { terrain: option };
    try {
      const party = makeParty(['krigare'], { style: 'careful', seed: 5, level: 3 });
      party.players[0]!.saga!.cleared = DUNGEON_IDS.slice(0, DUNGEON_IDS.indexOf('surt'));
      const r = playRun(party, { seed: 5 + option, dungeon: 'surt' }, 60 * 60_000);
      expect(['win', 'wipe'], `${r.outcome} after ${(r.ms / 60_000).toFixed(0)} min`).toContain(r.outcome);
    } finally {
      delete runTest.kit;
      delete runTest.look;
    }
  });

  afterAll(() => {
    const line = (o: number) => {
      const s = stats[o]!;
      return `${TERRAIN_OPTIONS.surt[o]!.id}: ${s.stops} stops, hazard on ${Math.round((100 * s.hazard) / s.stops)}%, bridges on ${Math.round((100 * s.bridged) / s.stops)}%, ${(s.blockers / s.stops).toFixed(1)} blockers a stop, ${s.terrainTries} terrain retries, ${s.layoutAttempts} layout retries`;
    };
    console.log(['Surt terrain options:', ...OPTIONS.map(line), `engine: ${JSON.stringify(terrainLog)}`].join('\n  '));
  });

  it('the dev hook forces an option on its own chapter only, and `off` takes it back', () => {
    try {
      expect(devTerrain('p', 'surt-gjuteriet')[0]).toMatchObject({ t: 'toast', to: 'p' });
      const surt = generateRun(2, { boss: 'surt', level: 1 });
      expect(surt.stops.some((z) => z?.def.terrain?.blockers.some((b) => b.kind === 'blocker_spire'))).toBe(true);
      expect(generateRun(2, { boss: 'draug', level: 1 }).stops.every((z) => !z?.def.terrain)).toBe(true);
      expect(devTerrain('p', 'nope')[0]).toMatchObject({ text: 'Okänd terräng: nope' });
      expect(devTerrain('p', 'story-guard')[0]).toMatchObject({ text: 'Berättelse: Vakten i nästa draug-run' });
      expect(generateRun(2, { boss: 'draug', level: 1 }).look.story).toBe(1);
      expect(devTerrain('p', 'atmosphere-2')[0]).toMatchObject({ text: 'Stämning 2 i nästa draug-run' });
      expect(generateRun(2, { boss: 'draug', level: 1 }).look).toMatchObject({ story: 1, atmosphere: 2 });
      devTerrain('p', 'off');
      expect(runTest.kit).toBeUndefined();
      // (back to the chapter's own kit: Surts smedja's own options, not only Det rasade gjuteriet's spires)
      expect(generateRun(2, { boss: 'surt', level: 1 }).look.terrain).toBe(rollLook(2, 'surt').terrain);
    } finally {
      delete runTest.kit;
      delete runTest.look;
    }
  });
});

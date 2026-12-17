import { describe, expect, it } from 'vitest';
import { DUNGEON_IDS } from '@varldstradet/shared';
import { ATMOSPHERES, ATMOSPHERE_OPTIONS, atmosphereLook } from './atmosphere.ts';

describe('atmosphere options', () => {
  it('covers all nine run dungeons with three options each', () => {
    expect(DUNGEON_IDS.length).toBe(9);
    for (const id of DUNGEON_IDS) expect(ATMOSPHERES[id]).toHaveLength(ATMOSPHERE_OPTIONS);
  });
  it('option 0 is today\'s look for every chapter', () => {
    for (const id of DUNGEON_IDS) {
      const { ambientScale, lampReachScale, fog, tint, particles } = ATMOSPHERES[id][0];
      expect({ ambientScale, lampReachScale, fog, tint, particles }).toEqual({ ambientScale: 1, lampReachScale: 1, fog: 0, tint: null, particles: 'none' });
    }
  });
  it('has unique names within a chapter and in range values', () => {
    for (const id of DUNGEON_IDS) {
      const looks = ATMOSPHERES[id];
      expect(new Set(looks.map((l) => l.name)).size).toBe(ATMOSPHERE_OPTIONS);
      for (const l of looks) {
        expect(l.name.length).toBeGreaterThan(0);
        expect(l.fog).toBeGreaterThanOrEqual(0);
        expect(l.fog).toBeLessThanOrEqual(1);
        // dark options must stay playable
        expect(l.ambientScale).toBeGreaterThanOrEqual(0.5);
        expect(l.ambientScale).toBeLessThanOrEqual(1);
        expect(l.lampReachScale).toBeGreaterThanOrEqual(0.5);
        expect(l.lampReachScale).toBeLessThanOrEqual(1);
        if (l.tint) for (const c of l.tint) expect(c >= 0 && c <= 1).toBe(true);
      }
    }
  });
  it('falls back to option 0 for a missing or bad option', () => {
    expect(atmosphereLook('surt', undefined)).toBe(ATMOSPHERES.surt[0]);
    expect(atmosphereLook('surt', 7)).toBe(ATMOSPHERES.surt[0]);
    expect(atmosphereLook('surt', 2).name).toBe('Askregn');
  });
});

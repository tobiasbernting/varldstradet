import { describe, expect, it } from 'vitest';
import { ATMOSPHERE_NAMES, DUNGEON_IDS } from '@varldstradet/shared';
import { ATMOSPHERES, ATMOSPHERE_OPTIONS, atmosphereLook, runAtmosphere, scaledAmbient } from './atmosphere.ts';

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
      expect(new Set(ATMOSPHERE_NAMES[id]).size).toBe(ATMOSPHERE_OPTIONS);
      for (const n of ATMOSPHERE_NAMES[id]) expect(n.length).toBeGreaterThan(0);
      for (const l of looks) {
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
    expect(atmosphereLook('surt', 2)).toBe(ATMOSPHERES.surt[2]);
    expect(ATMOSPHERE_NAMES.surt[2]).toBe('Askregn');
  });
  it('option 0 leaves the ambient colour and the lamps exactly as they are', () => {
    for (const id of DUNGEON_IDS) {
      const look = runAtmosphere({ boss: id, look: { atmosphere: 0 } });
      expect(scaledAmbient([0.31, 0.27, 0.4], look)).toEqual([0.31, 0.27, 0.4]);
      expect(look.lampReachScale).toBe(1);
    }
  });
  it('the snapshot\'s look drives the look; no run is option 0', () => {
    expect(runAtmosphere({ boss: 'hel', look: { atmosphere: 2 } })).toBe(ATMOSPHERES.hel[2]);
    expect(runAtmosphere({ boss: 'surt', look: { atmosphere: 1 } })).toBe(ATMOSPHERES.surt[1]);
    expect(runAtmosphere(null).ambientScale).toBe(1);
    const dark = scaledAmbient([0.4, 0.4, 0.4], runAtmosphere({ boss: 'hel', look: { atmosphere: 2 } }));
    expect(dark[0]).toBeLessThan(0.4);
  });
});

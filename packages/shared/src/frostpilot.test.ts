import { describe, expect, it } from 'vitest';
import { frostPilotLane } from './frostpilot.ts';
import { generateRoute } from './runmap.ts';
import type { RunLevel } from './run.ts';

describe('Frost pilot lane eligibility', () => {
  it('only selects a reachable lane with a normal bypass and preserves the wing shop', () => {
    let eligible = 0;
    for (let seed = 1; seed <= 1000; seed++) for (const level of [0, 2] as RunLevel[]) {
      const route = generateRoute(seed, { dungeon: 'frost', level });
      const before = JSON.stringify(route);
      const lane = frostPilotLane(route);
      expect(JSON.stringify(route)).toBe(before);
      if (!lane) continue;
      eligible++;
      expect(lane.row).toBe(6);
      expect(route.nodes.find((n) => n.row === 5)!.next).toContain(lane.id);
      expect(lane.kind).not.toBe('rest');
      expect(route.nodes.some((n) => n.row === 6 && n.id !== lane.id && route.nodes.find((m) => m.row === 5)!.next.includes(n.id) && (n.kind === 'flock' || n.kind === 'rest'))).toBe(true);
      expect(route.nodes.some((n) => n.row >= 6 && n.row <= 8 && n.id !== lane.id && n.kind === 'shop')).toBe(true);
    }
    expect(eligible).toBeGreaterThan(0);
  }, 30_000);
  it('never selects a lane in another dungeon', () => {
    expect(frostPilotLane(generateRoute(1, { dungeon: 'draug', level: 0 }))).toBeUndefined();
  });
});

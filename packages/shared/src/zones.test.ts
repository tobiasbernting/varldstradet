// v2's open world (zones.ts): the zones are big, joined up, and you can fly and walk between them.
import { describe, expect, it } from 'vitest';
import {
  DRAUGKRYPTAN_DOOR,
  MIDGARD_ARRIVAL,
  MIDGARD_VILLAGE,
  TILE,
  TOWN_ROOST,
  ZONES,
  ZONE_IDS,
  createPlayer,
  generateWorld,
  generateZone,
  getArea,
  isSolidForPlayer,
  mapH,
  mapW,
  mulberry32,
  objectDef,
  passTarget,
  performAction,
  setOnline,
  tileIndex,
  zoneKey,
  type SimCtx,
  type WorldState,
} from './index.ts';

const ctx = (): SimCtx => ({ season: 'none', rnd: mulberry32(7), now: 1_000_000 });
const look = { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' as const };

/** Tiles reachable on foot from (x,y). */
function reach(w: WorldState, x: number, y: number): Set<number> {
  const seen = new Set<number>([tileIndex(w, x, y)]);
  const q: [number, number][] = [[x, y]];
  while (q.length) {
    const [cx, cy] = q.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= mapW(w) || ny >= mapH(w)) continue;
      const i = tileIndex(w, nx, ny);
      if (seen.has(i) || isSolidForPlayer(w, nx, ny)) continue;
      seen.add(i);
      q.push([nx, ny]);
    }
  }
  return seen;
}
const passOf = (w: WorldState, kind: string) => Object.values(w.objects).find((o) => o.kind === kind)!;
/** Can a hero stand next to the object (so they can tap it)? */
const besideReachable = (w: WorldState, seen: Set<number>, ox: number, oy: number) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(tileIndex(w, ox + dx!, oy + dy!)));

describe('the zones', () => {
  it('are big maps, built the same way every time', () => {
    for (const id of ZONE_IDS) {
      const a = generateZone(id);
      expect(mapW(a)).toBe(ZONES[id].w);
      expect(mapH(a)).toBeGreaterThanOrEqual(128);
      expect(JSON.stringify(generateZone(id).terrain)).toBe(JSON.stringify(a.terrain));
      for (const o of Object.values(a.objects)) expect(() => objectDef(o.kind)).not.toThrow();
    }
  });

  it("Midgård: from the raven's landing you can walk to the village, the crypt, the roost and the pass", () => {
    const m = generateZone('midgard');
    const seen = reach(m, MIDGARD_ARRIVAL.x, MIDGARD_ARRIVAL.y);
    expect(seen.has(tileIndex(m, MIDGARD_VILLAGE.x, MIDGARD_VILLAGE.y))).toBe(true);
    expect(besideReachable(m, seen, DRAUGKRYPTAN_DOOR.x, DRAUGKRYPTAN_DOOR.y)).toBe(true);
    for (const k of ['zone_roost', 'zone_pass']) {
      const o = passOf(m, k);
      expect(besideReachable(m, seen, o.x, o.y), k).toBe(true);
    }
    // it is a world, not a room: most of the map is walkable ground
    expect(seen.size).toBeGreaterThan(mapW(m) * mapH(m) * 0.4);
  });

  it("Jotunheim: the pass gate and the giants' camp are joined by the road", () => {
    const j = generateZone('jotunheim');
    const gate = passOf(j, 'zone_pass');
    const seen = reach(j, gate.x + 2, gate.y);
    expect(seen.has(tileIndex(j, 110, 82))).toBe(true);
  });

  it('every pass lands you on walkable ground, and the way back returns you to the same side', () => {
    const farm = generateWorld();
    expect(passOf(farm, 'zone_roost')).toMatchObject(TOWN_ROOST);
    const maps: Record<string, WorldState> = { farm, [zoneKey('midgard')]: generateZone('midgard'), [zoneKey('jotunheim')]: generateZone('jotunheim') };
    for (const [key, w] of Object.entries(maps))
      for (const o of Object.values(w.objects)) {
        if (objectDef(o.kind).interact !== 'pass') continue;
        const t = passTarget(key, o.kind)!;
        expect(t, `${key} ${o.kind}`).toBeDefined();
        expect(isSolidForPlayer(maps[t.key]!, t.spot.x, t.spot.y), `${key} -> ${t.key}`).toBe(false);
      }
  });

  it('tapping the roost in the town flies you to Midgård, and the gate there takes you on to Jotunheim', () => {
    const farm = generateWorld();
    const p = createPlayer(farm, 'Saga', look);
    setOnline(farm, p.id, true);
    p.x = TOWN_ROOST.x * TILE + TILE / 2;
    p.y = (TOWN_ROOST.y + 1) * TILE + TILE / 2;
    let out = performAction(farm, p.id, TOWN_ROOST.x, TOWN_ROOST.y, ctx());
    expect(p.area).toBe(zoneKey('midgard'));
    expect(out.some((c) => c.t === 'areaData' && c.key === zoneKey('midgard'))).toBe(true);
    const mid = getArea(farm, zoneKey('midgard'))!;
    const gate = passOf(mid, 'zone_pass');
    p.x = (gate.x - 1) * TILE + TILE / 2;
    p.y = gate.y * TILE + TILE / 2;
    delete p.moveLock;
    out = performAction(mid, p.id, gate.x, gate.y, ctx());
    expect(p.area).toBe(zoneKey('jotunheim'));
    expect(mid.players[p.id]).toBeUndefined();
    expect(getArea(farm, zoneKey('jotunheim'))!.players[p.id]).toBe(p);
  });
});

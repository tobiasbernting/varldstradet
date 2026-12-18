// Meeting by place (DESIGN.md 7.5, phase 6): the nine root doors gather a party for their dungeon; Budkavlen shows it.
import { describe, expect, it } from 'vitest';
import {
  DUNGEON_IDS,
  ROOT_DOOR_REACH,
  TILE,
  createPlayer,
  generateTown,
  goToDoor,
  mulberry32,
  performAction,
  rootDoorNear,
  rootDoorSpot,
  rootDoorTapped,
  runMessage,
  runOf,
  setOnline,
  tick,
  tileIndex,
  type Change,
  type PlayerState,
  type SimCtx,
  type WorldState,
} from './index.ts';

const ctx = (): SimCtx => ({ season: 'none', rnd: mulberry32(7), now: 1_000_000 });
const look = { skin: '#f0c0a0', hair: '#553322', hairStyle: 'short' as const };
const saga = (cleared: string[]) => ({ chapter: 0, heard: true, cleared, titles: [], quests: {}, done: [], found: [], cls: 'krigare' }) as unknown as PlayerState['saga'];

function hero(farm: WorldState, name: string): PlayerState {
  const p = createPlayer(farm, name, look);
  setOnline(farm, p.id, true);
  p.saga = saga(['draug']);
  return p;
}
const at = (p: PlayerState, x: number, y: number): void => {
  p.x = x * TILE;
  p.y = y * TILE;
  delete p.moveLock;
};
const kinds = (out: Change[]) => out.map((c) => c.t);

describe('the root doors', () => {
  it('each door has a walkable step of its own in front of it', () => {
    const farm = generateTown();
    for (const id of DUNGEON_IDS) {
      const s = rootDoorSpot(farm, id)!;
      expect(farm.terrain[tileIndex(farm, Math.floor(s.x), Math.floor(s.y))]).not.toBe('void');
      expect(rootDoorNear(farm, s.x * TILE, s.y * TILE)).toBe(id);
      // the next door is out of reach
      expect(rootDoorNear(farm, (s.x + ROOT_DOOR_REACH + 0.2) * TILE, s.y * TILE)).not.toBe(id);
    }
    // the square is far from every door
    expect(rootDoorNear(farm, 32 * TILE, 24 * TILE)).toBeUndefined();
  });

  it('tapping a door opens the färdport window for its dungeon; a sealed one says so', () => {
    const farm = generateTown();
    const a = hero(farm, 'Astrid');
    const s = rootDoorSpot(farm, 'frost')!;
    at(a, s.x, s.y);
    const tx = Math.floor(s.x);
    const ty = Math.floor(s.y) - 1;
    expect(rootDoorTapped(farm, tx, ty)).toBe('frost');
    expect(performAction(farm, a.id, tx, ty, ctx())).toContainEqual({ t: 'open', to: a.id, ui: 'run', from: 'frost' });
    const loke = rootDoorSpot(farm, 'loke')!;
    at(a, loke.x, loke.y);
    expect(kinds(performAction(farm, a.id, Math.floor(loke.x), Math.floor(loke.y) - 1, ctx()))).toEqual(['toast']);
  });

  it('a party called at a door gathers who walks up to it; only those who confirm with Redo go along', () => {
    const farm = generateTown();
    const a = hero(farm, 'Astrid');
    const b = hero(farm, 'Bo');
    const c = hero(farm, 'Cia');
    const s = rootDoorSpot(farm, 'frost')!;
    at(a, s.x, s.y);
    at(b, 32, 24);
    at(c, 32, 24);
    const sent = runMessage(farm, a.id, { t: 'run', a: 'invite', dungeon: 'frost', level: 1 }, ctx());
    const inv = sent.find((x) => x.t === 'run' && x.ev === 'invitation') as Extract<Change, { t: 'run'; ev: 'invitation' }>;
    expect(inv.invitation).toMatchObject({ dungeon: 'frost', door: true, eligible: [a.id] });
    // Bo walks over to the door (Budkavlen's Gå dit); Cia stays on the square
    goToDoor(farm, b.id, 'frost');
    expect(rootDoorNear(farm, b.x, b.y)).toBe('frost');
    const out: Change[] = [];
    for (let i = 0; i < 3; i++) out.push(...tick(farm, 50, ctx()));
    const last = out.filter((x) => x.t === 'run' && x.ev === 'invitation').pop() as typeof inv;
    expect(last.invitation!.eligible).toEqual([a.id, b.id]);
    // Cia walks up too, but never presses Redo: standing at the door is not joining
    goToDoor(farm, c.id, 'frost');
    for (let i = 0; i < 3; i++) tick(farm, 50, ctx());
    runMessage(farm, b.id, { t: 'run', a: 'ready', invitation: inv.invitation!.id, ready: true }, ctx());
    runMessage(farm, a.id, { t: 'run', a: 'start', dungeon: 'frost', level: 1, invitation: inv.invitation!.id, companion: false }, ctx());
    const run = runOf(farm)!;
    expect(run).toBeDefined();
    expect(run.party).toEqual([a.id, b.id]);
    expect(run.party).not.toContain(c.id);
  });

  it('a door does not start a different dungeon than its own', () => {
    const farm = generateTown();
    const a = hero(farm, 'Astrid');
    const s = rootDoorSpot(farm, 'frost')!;
    at(a, s.x, s.y);
    const out = runMessage(farm, a.id, { t: 'run', a: 'start', dungeon: 'draug', level: 1 }, ctx());
    expect(runOf(farm)).toBeUndefined();
    expect(kinds(out)).toContain('toast');
  });
});

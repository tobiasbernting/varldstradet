import { EVENTS, EVENT_CHOICES, AMBUSH_EVENT, RUNOR } from '@varldstradet/shared';
import { describe, expect, it } from 'vitest';
import { WHO_WORD, whoOfEvent, whoOfRuna, whoOfWare } from './whofor.ts';

describe('who is it for', () => {
  it('names the three answers in words', () => {
    expect(WHO_WORD).toEqual({ dig: 'Dig', laget: 'Hela laget', silver: 'Lagets silver' });
  });
  it('a personal runa is yours, a party runa is the whole party\'s', () => {
    expect(whoOfRuna(false)).toBe('dig');
    expect(whoOfRuna(true)).toBe('laget');
    // every class runa in the data is personal: it carries a class
    expect(RUNOR.filter((r) => r.cls).length).toBeGreaterThan(0);
  });
  it('wares follow the shop rules (DESIGN 3.4)', () => {
    expect(whoOfWare('runa')).toBe('dig');
    expect(whoOfWare('potion')).toBe('dig');
    expect(whoOfWare('sharpen')).toBe('dig');
    expect(whoOfWare('party')).toBe('laget');
    expect(whoOfWare('spirit')).toBe('laget');
  });
  it('event choices follow their outcomes', () => {
    const who = (ev: string, choice: string) => whoOfEvent([...EVENTS, AMBUSH_EVENT].find((e) => e.id === ev)!.choices.find((c) => c.id === choice)!.outcome);
    expect(who('trollunge', 'brod')).toBe('laget'); // a party runa
    expect(who('trollunge', 'smyg')).toBe('silver'); // silver into the purse
    expect(who('spoke', 'kista')).toBe('dig'); // everyone draws their own cards
    expect(who('smedja', 'skarp')).toBe('dig');
    expect(who('smedja', 'vapen')).toBe('laget');
    expect(who('kraka', 'jaga')).toBe('laget'); // heals the party (and silver)
    expect(who('bakhall', 'forsvara')).toBe('laget');
    expect(whoOfEvent([])).toBeNull();
  });
  it('every choice of every event is derived without throwing and has a text', () => {
    for (const e of EVENTS) for (const c of e.choices) {
      expect(() => whoOfEvent(c.outcome)).not.toThrow();
      expect(EVENT_CHOICES[e.id]?.[c.id]).toBeTruthy();
    }
  });
});

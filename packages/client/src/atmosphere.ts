// Atmosphere options for the run dungeons (plans/06-dungeon-layouts.md, 6.5): three looks per chapter, picked per stop.
// Pure data, cosmetic only. Option 0 is today's look exactly (nothing scaled, nothing added), so wiring this in changes
// nothing until a stop rolls option 1 or 2. clientljs/src/atmosphere.ts draws them.
import type { DungeonId, WeatherKind } from '@varldstradet/shared';

/** The new particle kinds (drawn by clientljs/src/atmosphere.ts) and the existing weather kinds it reuses. */
export type AtmoParticle = 'none' | 'ash' | 'embers' | 'spores' | 'motes' | 'dust' | 'glints' | 'stars' | 'aurora';
export type AtmoWeather = Extract<WeatherKind, 'snow' | 'rain' | 'storm' | 'fog'>;

export interface AtmosphereLook {
  /** Swedish name, shown to players; unique per chapter. */
  name: string;
  /** Multiplies the chapter's ambient light (1 = as today, lower is darker). */
  ambientScale: number;
  /** Multiplies how far lamps reach (1 = as today). */
  lampReachScale: number;
  /** 0..1: a pale veil over the floor, with drifting banks when effects are on. */
  fog: number;
  /** A wash of colour over the floor, [r, g, b, a] in 0..1, or null. */
  tint: [number, number, number, number] | null;
  particles: AtmoParticle | AtmoWeather;
}

export const ATMOSPHERE_OPTIONS = 3;

/** Today's look: used for option 0 everywhere and as the fallback for an unknown option. */
const clear = (name: string): AtmosphereLook => ({ name, ambientScale: 1, lampReachScale: 1, fog: 0, tint: null, particles: 'none' });

export const ATMOSPHERES: Record<DungeonId, readonly [AtmosphereLook, AtmosphereLook, AtmosphereLook]> = {
  draug: [
    clear('Stilla'),
    { name: 'Gravdimma', ambientScale: 0.85, lampReachScale: 0.9, fog: 0.3, tint: [0.45, 0.85, 0.55, 0.06], particles: 'dust' },
    { name: 'Släckta ljus', ambientScale: 0.62, lampReachScale: 0.65, fog: 0.08, tint: null, particles: 'motes' },
  ],
  frost: [
    clear('Klart'),
    { name: 'Snöyra', ambientScale: 0.95, lampReachScale: 1, fog: 0.3, tint: [0.85, 0.93, 1, 0.07], particles: 'snow' },
    { name: 'Polarnatt', ambientScale: 0.7, lampReachScale: 0.9, fog: 0, tint: [0.25, 0.4, 0.9, 0.09], particles: 'glints' },
  ],
  surt: [
    clear('Klar luft'),
    { name: 'Rök', ambientScale: 0.85, lampReachScale: 0.9, fog: 0.5, tint: [0.4, 0.32, 0.28, 0.1], particles: 'dust' },
    { name: 'Askregn', ambientScale: 0.8, lampReachScale: 0.9, fog: 0.15, tint: [0.5, 0.2, 0.08, 0.05], particles: 'ash' },
  ],
  hel: [
    clear('Själsljus'),
    { name: 'Dimma', ambientScale: 0.9, lampReachScale: 0.85, fog: 0.55, tint: [0.5, 0.75, 0.7, 0.07], particles: 'none' },
    { name: 'Mörker', ambientScale: 0.55, lampReachScale: 0.75, fog: 0.1, tint: null, particles: 'motes' },
  ],
  dvarg: [
    clear('Lampsken'),
    { name: 'Damm', ambientScale: 0.9, lampReachScale: 0.9, fog: 0.3, tint: [0.6, 0.45, 0.28, 0.09], particles: 'dust' },
    { name: 'Mörkt schakt', ambientScale: 0.58, lampReachScale: 0.75, fog: 0, tint: null, particles: 'glints' },
  ],
  orm: [
    clear('Solstrimmor'),
    { name: 'Havsdimma', ambientScale: 0.9, lampReachScale: 0.85, fog: 0.5, tint: [0.4, 0.75, 0.8, 0.07], particles: 'motes' },
    { name: 'Storm', ambientScale: 0.75, lampReachScale: 0.85, fog: 0.1, tint: [0.15, 0.25, 0.45, 0.1], particles: 'storm' },
  ],
  alv: [
    clear('Månsken'),
    { name: 'Sporregn', ambientScale: 0.9, lampReachScale: 0.95, fog: 0.1, tint: [0.45, 0.9, 0.55, 0.06], particles: 'spores' },
    { name: 'Dimskog', ambientScale: 0.85, lampReachScale: 0.85, fog: 0.5, tint: [0.7, 0.55, 0.9, 0.07], particles: 'motes' },
  ],
  fenrir: [
    clear('Klart'),
    { name: 'Snöstorm', ambientScale: 0.9, lampReachScale: 0.9, fog: 0.4, tint: [0.85, 0.92, 1, 0.08], particles: 'snow' },
    { name: 'Skymning', ambientScale: 0.7, lampReachScale: 0.9, fog: 0, tint: [0.75, 0.4, 0.55, 0.09], particles: 'glints' },
  ],
  loke: [
    clear('Stjärnljus'),
    { name: 'Norrsken', ambientScale: 0.85, lampReachScale: 1, fog: 0, tint: null, particles: 'aurora' },
    { name: 'Tomrummet', ambientScale: 0.55, lampReachScale: 0.8, fog: 0, tint: null, particles: 'stars' },
  ],
};

/** The look for a chapter's atmosphere option; an out-of-range or missing option is today's look (option 0). */
export function atmosphereLook(dungeon: DungeonId, option: number | undefined): AtmosphereLook {
  const looks = ATMOSPHERES[dungeon];
  return looks[option !== undefined && Number.isInteger(option) && option >= 0 && option < ATMOSPHERE_OPTIONS ? option : 0]!;
}

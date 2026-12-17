// Atmosphere options for the run dungeons (plans/06-dungeon-layouts.md, 6.5): three looks per chapter, picked per stop.
// Pure data, cosmetic only (the Swedish names are ATMOSPHERE_NAMES in shared/sv.ts). Option 0 is today's look exactly
// (nothing scaled, nothing added), so wiring this in changes nothing until a stop rolls option 1 or 2.
// clientljs/src/atmosphere.ts draws them.
import type { DungeonId, WeatherKind } from '@varldstradet/shared';

/** The new particle kinds (drawn by clientljs/src/atmosphere.ts) and the existing weather kinds it reuses. */
export type AtmoParticle = 'none' | 'ash' | 'embers' | 'spores' | 'motes' | 'dust' | 'glints' | 'stars' | 'aurora';
export type AtmoWeather = Extract<WeatherKind, 'snow' | 'rain' | 'storm' | 'fog'>;

export interface AtmosphereLook {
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
const CLEAR: AtmosphereLook = { ambientScale: 1, lampReachScale: 1, fog: 0, tint: null, particles: 'none' };

export const ATMOSPHERES: Record<DungeonId, readonly [AtmosphereLook, AtmosphereLook, AtmosphereLook]> = {
  draug: [
    CLEAR,
    { ambientScale: 0.85, lampReachScale: 0.9, fog: 0.42, tint: [0.55, 0.8, 0.7, 0.07], particles: 'dust' },
    { ambientScale: 0.7, lampReachScale: 0.55, fog: 0, tint: null, particles: 'motes' },
  ],
  frost: [
    CLEAR,
    { ambientScale: 0.95, lampReachScale: 1, fog: 0.4, tint: [0.85, 0.93, 1, 0.07], particles: 'snow' },
    { ambientScale: 0.76, lampReachScale: 0.82, fog: 0, tint: [0.25, 0.4, 0.9, 0.09], particles: 'glints' },
  ],
  surt: [
    CLEAR,
    { ambientScale: 0.85, lampReachScale: 0.9, fog: 0.5, tint: [0.4, 0.32, 0.28, 0.1], particles: 'dust' },
    { ambientScale: 0.8, lampReachScale: 0.9, fog: 0.15, tint: [0.5, 0.2, 0.08, 0.05], particles: 'ash' },
  ],
  hel: [
    CLEAR,
    { ambientScale: 0.9, lampReachScale: 0.85, fog: 0.63, tint: [0.5, 0.75, 0.7, 0.07], particles: 'none' },
    { ambientScale: 0.64, lampReachScale: 0.68, fog: 0.1, tint: null, particles: 'motes' },
  ],
  dvarg: [
    CLEAR,
    { ambientScale: 0.9, lampReachScale: 0.9, fog: 0.36, tint: [0.6, 0.45, 0.28, 0.09], particles: 'dust' },
    { ambientScale: 0.66, lampReachScale: 0.64, fog: 0, tint: null, particles: 'glints' },
  ],
  orm: [
    CLEAR,
    { ambientScale: 0.9, lampReachScale: 0.85, fog: 0.58, tint: [0.4, 0.75, 0.8, 0.07], particles: 'motes' },
    { ambientScale: 0.72, lampReachScale: 0.78, fog: 0.1, tint: [0.15, 0.25, 0.45, 0.1], particles: 'storm' },
  ],
  alv: [
    CLEAR,
    { ambientScale: 0.9, lampReachScale: 0.95, fog: 0.16, tint: [0.45, 0.9, 0.55, 0.06], particles: 'spores' },
    { ambientScale: 0.79, lampReachScale: 0.9, fog: 0.5, tint: [0.7, 0.55, 0.9, 0.07], particles: 'motes' },
  ],
  fenrir: [
    CLEAR,
    { ambientScale: 0.9, lampReachScale: 0.9, fog: 0.52, tint: [0.85, 0.92, 1, 0.08], particles: 'snow' },
    { ambientScale: 0.73, lampReachScale: 0.8, fog: 0, tint: [0.75, 0.4, 0.55, 0.09], particles: 'glints' },
  ],
  loke: [
    CLEAR,
    { ambientScale: 0.85, lampReachScale: 1, fog: 0.04, tint: null, particles: 'aurora' },
    { ambientScale: 0.62, lampReachScale: 0.7, fog: 0, tint: null, particles: 'stars' },
  ],
};

/** The look for a chapter's atmosphere option; an out-of-range or missing option is today's look (option 0). */
export function atmosphereLook(dungeon: DungeonId, option: number | undefined): AtmosphereLook {
  const looks = ATMOSPHERES[dungeon];
  return looks[option !== undefined && Number.isInteger(option) && option >= 0 && option < ATMOSPHERE_OPTIONS ? option : 0]!;
}

/** The look a run's snapshot asks for: the stop's atmosphere option of the chapter's dungeon; no run is option 0 (today's look). */
export function runAtmosphere(run: { boss: DungeonId; look: { atmosphere: number } } | null | undefined): AtmosphereLook {
  return run ? atmosphereLook(run.boss, run.look.atmosphere) : ATMOSPHERES.draug[0];
}

/** A chapter's ambient colour under a look. Option 0 returns the same numbers (a scale of exactly 1). */
export function scaledAmbient(ambient: readonly [number, number, number], look: AtmosphereLook): [number, number, number] {
  const k = look.ambientScale;
  return [ambient[0] * k, ambient[1] * k, ambient[2] * k];
}

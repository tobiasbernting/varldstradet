// A run stop's atmosphere on screen (plans/06 PR 7): a fog veil and tint over the floor, and ash with embers, spores,
// motes, dust, glints, stars and aurora. snow/rain/storm/fog are the existing weather, drawn by WeatherView: this only
// says which one to show (`weatherKind`). Cosmetic only, and drawn where nothing a player must read can be covered:
//   - `drawGround`: fog and tint, BEFORE the dungeons' marks on the ground (telegraphs, runes, target ring), so they
//     stay at full contrast. Actors, bars and labels are drawn later still.
//   - `draw`: dark particles (ash, dust) with the weather, under the light map.
//   - `drawBright`: glowing particles (embers, spores, motes, glints, stars, aurora) over the light map, BEFORE
//     `sagaFx.drawBright()` so a boss's marks lie over them. All are small and low in alpha.
// Reduced or off effects (and the system's reduced motion): no particles and no weather, fog is a still layer.
import { setAdditiveBlendMode } from 'littlejsengine';
import type { WeatherKind } from '@varldstradet/shared';
import { atmosphereLook, type AtmosphereLook, type AtmoParticle } from '@v1/atmosphere.ts';
import { effectiveFx } from '@v1/fxprefs.ts';
import type { Sprites } from './art.ts';
import { clamp01, drawSprite, rgba, smooth } from './gfx.ts';

type Kind = Exclude<AtmoParticle, 'none'>;
const NEW_KINDS: ReadonlySet<string> = new Set<Kind>(['ash', 'embers', 'spores', 'motes', 'dust', 'glints', 'stars', 'aurora']);
const WEATHER_KINDS: ReadonlySet<string> = new Set<WeatherKind>(['snow', 'rain', 'storm', 'fog']);

interface P {
  kind: Kind;
  /** Position relative to the view corner, world pixels (particles move with the view, like the weather). */
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  phase: number;
}

/** Per second per 320×180 of view, and a hard cap so a big view stays cheap. */
const RATE: Record<Exclude<Kind, 'aurora'>, number> = { ash: 14, embers: 7, spores: 5, motes: 4, dust: 8, glints: 6, stars: 5 };
const CAP = 140;
const FOG_BANKS = 5;

export class Atmosphere {
  /** The look now (read-only for the view). */
  look: AtmosphereLook = atmosphereLook('draug', 0);
  private ps: P[] = [];
  private acc: Partial<Record<Kind, number>> = {};
  /** Fades the particles and the fog in and out when the look changes (0..1). */
  private fade = 1;
  /** A tablet or phone (coarse pointer): fewer fog banks and aurora pieces, as they cost fill rate (the view sets it). */
  lite = false;
  private particleKind: Kind | null = null;

  constructor(private art: Sprites) {}

  /** The look for a stop: `applyAtmosphere(atmosphereLook(dungeon, stop.atmosphere))`; null (outside a run) is none. */
  applyAtmosphere(look: AtmosphereLook | null): void {
    const next = look ?? atmosphereLook('draug', 0);
    if (next === this.look) return;
    this.look = next;
    this.particleKind = NEW_KINDS.has(next.particles) ? (next.particles as Kind) : null;
    this.ps = [];
    this.acc = {};
    this.fade = 0;
  }

  /** The weather kind WeatherView should show for this look (the old kinds are reused), or null. Off when effects are off. */
  get weatherKind(): WeatherKind | null {
    return WEATHER_KINDS.has(this.look.particles) && this.moving() ? (this.look.particles as WeatherKind) : null;
  }

  /** Multiply the chapter's ambient colour (dungeonAmbient) by this. 1 for option 0. */
  get ambientScale(): number {
    return this.look.ambientScale;
  }

  /** Multiply the chapter's lamp strength/reach (dungeonLamps) by this. 1 for option 0. */
  get lampReachScale(): number {
    return this.look.lampReachScale;
  }

  private moving(): boolean {
    return effectiveFx() === 'full';
  }

  update(dt: number, vw: number, vh: number): void {
    this.fade = Math.min(1, this.fade + dt / 1.2);
    const k = this.particleKind;
    if (!k || !this.moving()) {
      if (this.ps.length) this.ps = [];
      return;
    }
    if (k !== 'aurora') {
      const area = (vw * vh) / (320 * 180);
      this.acc[k] = (this.acc[k] ?? 0) + RATE[k] * area * dt * this.fade;
      while (this.acc[k]! >= 1 && this.ps.length < CAP) {
        this.acc[k]! -= 1;
        this.ps.push(this.make(k, vw, vh));
      }
      this.acc[k] = Math.min(this.acc[k]!, 1);
    }
    for (const p of this.ps) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    let n = 0;
    for (const p of this.ps) if (p.life > 0 && p.x > -20 && p.x < vw + 20 && p.y > -20 && p.y < vh + 20) this.ps[n++] = p;
    this.ps.length = n;
  }

  private make(kind: Kind, vw: number, vh: number): P {
    const r = Math.random;
    const base = { kind, x: r() * vw, y: r() * vh, vx: 0, vy: 0, life: 4, max: 4, size: 1, phase: r() * 6.28 };
    switch (kind) {
      case 'ash': // grey flakes drifting down and sideways, each with its own sway
        return { ...base, y: -4, vx: 6 + r() * 10, vy: 16 + r() * 14, life: 9, max: 9, size: 1.2 + r() * 1.3 };
      case 'embers': // sparks rising off the ash fall
        return { ...base, y: vh * (0.5 + r() * 0.6), vx: 3 + r() * 8, vy: -(14 + r() * 18), life: 2.2 + r() * 1.6, max: 3.8, size: 1.1 + r() * 0.9 };
      case 'spores': // big soft green drops sinking slowly
        return { ...base, y: -4, vx: -3 + r() * 6, vy: 6 + r() * 8, life: 12, max: 12, size: 2 + r() * 2.2 };
      case 'motes': // pale lights that hang and wander
        return { ...base, vx: -4 + r() * 8, vy: -4 + r() * 6, life: 5 + r() * 4, max: 9, size: 1.6 + r() * 1.6 };
      case 'dust': // specks hanging in the air, drifting sideways
        return { ...base, vx: 5 + r() * 7, vy: -1 + r() * 3, life: 6 + r() * 5, max: 11, size: 1 + r() * 0.8 };
      case 'glints': // a short twinkle where light catches
        return { ...base, life: 0.7 + r() * 0.7, max: 1.4, size: 2.4 + r() * 2 };
      case 'stars':
        return { ...base, life: 4 + r() * 5, max: 9, size: 1 + r() * 1.2 };
      default:
        return base;
    }
  }

  /** Over the floor, under every mark, object and actor: a still veil of fog (with drifting banks when effects are full) and tint. */
  drawGround(vx: number, vy: number, vw: number, vh: number, now: number): void {
    const { fog, tint } = this.look;
    const f = this.fade;
    const a = this.art;
    // the tint and the fog's veil are one layer over the whole view, mixed here (one full-screen pass instead of two: tablets pay
    // for every pixel drawn over)
    const ta = tint && tint[3] > 0 ? tint[3] * smooth(f) : 0;
    const fa = fog > 0 ? 0.3 * fog * smooth(f) : 0;
    const alpha = 1 - (1 - ta) * (1 - fa);
    if (alpha > 0) {
      const mix = (t: number, g: number): number => (g * fa + t * ta * (1 - fa)) / alpha;
      drawSprite(a.white, vx + vw / 2, vy + vh / 2, vw + 32, vh + 32, 0, rgba(mix(tint?.[0] ?? 0, 0.78), mix(tint?.[1] ?? 0, 0.8), mix(tint?.[2] ?? 0, 0.84), alpha));
    }
    if (fog <= 0 || !this.moving()) return;
    // a few big soft banks sliding across the view, slowly; positions are a pure function of time
    for (let i = 0; i < (this.lite ? 3 : FOG_BANKS); i++) {
      const sp = 3 + i * 1.3;
      const x = vx + ((((i * 97 + now * sp) % (vw + 160)) + vw + 160) % (vw + 160)) - 80;
      const y = vy + vh * (0.12 + 0.76 * ((i * 0.37) % 1)) + Math.sin(now * 0.2 + i * 2) * 8;
      drawSprite(a.blob, x, y, 120 + i * 14, 70 + i * 8, 0, rgba(0.86, 0.88, 0.92, 0.2 * fog * smooth(f)));
    }
  }

  /** Under the light map with the weather: the dark particles (ash, dust). */
  draw(vx: number, vy: number, now: number): void {
    const a = this.art;
    for (const p of this.ps) {
      const life = clamp01(Math.min(p.life, p.max - p.life) / 0.8);
      if (p.kind === 'ash') {
        const x = vx + p.x + Math.sin(now * 1.4 + p.phase) * 3;
        drawSprite(a.white, x, vy + p.y, p.size, p.size, p.phase, rgba(0.62, 0.58, 0.56, 0.85 * life));
      } else if (p.kind === 'dust') {
        drawSprite(a.white, vx + p.x, vy + p.y + Math.sin(now * 0.9 + p.phase) * 2, p.size, p.size, 0, rgba(0.85, 0.78, 0.66, 0.45 * life));
      }
    }
  }

  /** Over the light map: glowing particles and the aurora (additive; they light themselves). */
  drawBright(vx: number, vy: number, vw: number, vh: number, now: number): void {
    const a = this.art;
    const f = smooth(this.fade);
    if (!this.ps.length && this.particleKind !== 'aurora') return;
    setAdditiveBlendMode(true);
    if (this.particleKind === 'aurora' && this.moving()) this.drawAurora(vx, vy, vw, vh, now, f);
    for (const p of this.ps) {
      const life = clamp01(Math.min(p.life, p.max - p.life) / 0.8);
      const x = vx + p.x;
      const y = vy + p.y;
      switch (p.kind) {
        case 'embers': {
          const k = clamp01(p.life / p.max);
          drawSprite(a.glow, x, y, p.size * 5, p.size * 5, 0, rgba(1, 0.45, 0.12, 0.5 * k));
          drawSprite(a.white, x, y, p.size, p.size, 0, rgba(1, 0.8 * k + 0.2, 0.4 * k, 0.95 * k));
          break;
        }
        case 'spores': {
          const pulse = 0.65 + 0.35 * Math.sin(now * 1.6 + p.phase * 3);
          drawSprite(a.glow, x + Math.sin(now * 0.8 + p.phase) * 4, y, p.size * 3.2, p.size * 3.2, 0, rgba(0.45, 1, 0.55, 0.38 * life * pulse));
          break;
        }
        case 'motes': {
          const pulse = 0.55 + 0.45 * Math.sin(now * 1.1 + p.phase * 3);
          const mx = x + Math.sin(now * 0.5 + p.phase) * 6;
          const my = y + Math.cos(now * 0.4 + p.phase) * 4;
          drawSprite(a.glow, mx, my, p.size * 4, p.size * 4, 0, rgba(0.85, 0.95, 1, 0.3 * life * pulse));
          drawSprite(a.white, mx, my, 1, 1, 0, rgba(1, 1, 1, 0.7 * life * pulse));
          break;
        }
        case 'glints': {
          const k = Math.sin((1 - p.life / p.max) * Math.PI);
          drawSprite(a.white, x, y, p.size, 1, 0, rgba(1, 0.97, 0.85, 0.85 * k));
          drawSprite(a.white, x, y, 1, p.size, 0, rgba(1, 0.97, 0.85, 0.85 * k));
          drawSprite(a.glow, x, y, p.size * 2, p.size * 2, 0, rgba(1, 0.95, 0.8, 0.3 * k));
          break;
        }
        case 'stars': {
          const tw = 0.5 + 0.5 * Math.sin(now * 2 + p.phase * 5);
          drawSprite(a.white, x, y, p.size, p.size, 0, rgba(0.85, 0.9, 1, 0.9 * life * tw));
          if (p.size > 1.7) drawSprite(a.glow, x, y, p.size * 4, p.size * 4, 0, rgba(0.7, 0.8, 1, 0.3 * life * tw));
          break;
        }
        default:
      }
    }
    setAdditiveBlendMode(false);
  }

  /** Three wide soft ribbons of light, green into violet, swaying slowly across the upper view. */
  private drawAurora(vx: number, vy: number, vw: number, vh: number, now: number, f: number): void {
    const a = this.art;
    const cols: [number, number, number][] = [[0.25, 1, 0.55], [0.35, 0.85, 0.9], [0.7, 0.4, 1]];
    // (on a tablet: fewer, wider pieces, about half the pixels drawn over)
    const pieces = this.lite ? 4 : 7;
    const wide = this.lite ? 0.55 : 0.4;
    for (let i = 0; i < 3; i++) {
      const base = vy + vh * (0.2 + i * 0.22) + Math.sin(now * 0.12 + i * 2.1) * vh * 0.08;
      const [r, g, b] = cols[i]!;
      for (let j = 0; j < pieces; j++) {
        const t = j / (pieces - 1);
        const x = vx + vw * (t * 1.15 - 0.075);
        const y = base + Math.sin(now * 0.3 + t * 5 + i * 1.7) * vh * 0.07;
        const w = 0.5 + 0.5 * Math.sin(now * 0.45 + t * 3 + i);
        drawSprite(a.blob, x, y, vw * wide, vh * 0.2, 0, rgba(r, g, b, (this.lite ? 0.07 : 0.05) * (0.6 + 0.4 * w) * f));
      }
    }
  }
}

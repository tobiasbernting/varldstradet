import { DAY_LENGTH_MS } from '@varldstradet/shared';
import { ATMOSPHERES } from '@v1/atmosphere.ts';
import { effectiveFx } from '@v1/fxprefs.ts';
import { skyLight } from '../sky';
import { X, Y, type Place, type Sprite } from './world';

const times = { auto: 0.59, day: 0.28, dusk: 0.747, night: 0.88, storm: 0.59 };
type Mode = keyof typeof times;
type Light = { x: number; y: number; radius: number; color: string; power: number; sparks?: boolean };
const amber = '#ffac4b',
  cyan = '#49f5ff';
const crypt = ATMOSPHERES.draug[1];
const noise = (i: number) => (((Math.sin(i * 17.73 + 5) * 12432.34) % 1) + 1) % 1;
const tau = Math.PI * 2;
type Ctx = CanvasRenderingContext2D;

function halo(c: Ctx, x: number, y: number, r: number, color: string, power: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.42, color + '89');
  g.addColorStop(1, color + '00');
  c.globalAlpha = Math.min(1, power);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// The LittleJS pass uses additive lights over sky ambient. Canvas can do the same
// at quarter resolution, with the original sky curve and a floor for painted shadows.
export class Atmosphere {
  mode: Mode = 'auto';
  private map = document.createElement('canvas').getContext('2d')!;
  private lights: Light[] = [];
  private time = 0;
  private flash = 0;
  sky = skyLight(0, null, 'none');
  get animated() {
    return effectiveFx() === 'full';
  }
  begin(t: number, place: Place, px: number, py: number) {
    this.time = this.animated ? t : 0;
    const phase = this.mode === 'auto' ? times.auto + t / 180 : times[this.mode];
    this.sky = skyLight(phase * DAY_LENGTH_MS, this.mode === 'storm' ? 'storm' : 'sun', 'none');
    this.flash = this.mode === 'storm' && this.animated ? Math.max(0, 1 - Math.abs((t % 9) - 3) * 3) : 0;
    this.lights = [];
    if (place === 'crypt') {
      this.add(px, py - 36, 194, '#ffe9b9', 0.48);
    } else if (place === 'interior') {
      this.add(576, 155, 337, amber, 0.83, true);
      for (const x of [90, 1062]) this.add(x, 195, 170, amber, 0.7);
    } else {
      this.add(px, py - 50, 175, '#ffe7b0', this.sky.dark * 0.75);
      for (let y = place === 'town' ? 34 : 14; y <= (place === 'town' ? 45 : 27); y += 2) {
        this.add(32.5 * X, y * Y, 135, '#96caff', 0.48);
      }
    }
  }
  lamp(x: number, y: number, ice: boolean) {
    this.add(x, y, 190 * crypt.lampReachScale, ice ? cyan : amber, 0.93, true);
  }
  private add(x: number, y: number, radius: number, color: string, power: number, sparks = false) {
    if (power <= 0) return;
    const t = this.time;
    const pulse = 1 + 0.07 * Math.sin(t * 7 + x) + 0.04 * Math.sin(t * 13 + y);
    this.lights.push({ x, y, radius, color, power: power * pulse, sparks });
  }
  spell(x: number, y: number, color: string, fade: number) {
    this.add(x, y, 145, color, fade * 0.78);
  }
  source(s: Sprite) {
    const x = s.x * X,
      y = s.y * Y,
      h = s.h,
      night = this.sky.dark;
    switch (s.art) {
      case 'lamp':
        this.add(x + h * 0.14, y - h * 0.54, 196, amber, 0.28 + 0.76 * night);
        break;
      case 'fire':
        this.add(x, y - h * 0.66, 182, '#ff912e', 0.87, true);
        break;
      case 'portal':
        this.add(x, y - h * 0.46, 205, cyan, 0.86, true);
        break;
      case 'stone':
        if (h > 65) this.add(x, y - h * 0.52, 96, cyan, 0.53);
        break;
      case 'tree':
        this.add(x, y - h * 0.64, 138, '#ffcc58', 0.46);
        break;
      case 'smithy':
        this.add(x + h * 0.06, y - h * 0.28, 155, '#ff912e', 1, true);
        break;
      case 'tent':
        this.add(x, y - h * 0.27, 145, '#b482ff', 0.45 + night * 0.44);
        break;
      case 'market':
        this.add(x, y - h * 0.37, 140, amber, 0.18 + night * 0.88);
        break;
      case 'mill':
      case 'home':
      case 'hall':
        for (const side of [-1, 1]) this.add(x + side * h * 0.31, y - h * 0.28, 142, amber, 0.24 + night * 0.9);
        this.add(x, y - h * 0.14, 112, amber, night * 0.67);
        break;
    }
  }
  apply(c: Ctx, place: Place) {
    const m = this.map,
      w = c.canvas.width,
      h = c.canvas.height,
      room = place === 'crypt' || place === 'interior';
    const sw = Math.ceil(w / 4),
      sh = Math.ceil(h / 4);
    if (m.canvas.width !== sw || m.canvas.height !== sh) {
      m.canvas.width = sw;
      m.canvas.height = sh;
    }
    const matrix = c.getTransform();
    m.save();
    const rgb =
      place === 'crypt'
        ? [0.54, 0.66, 0.83].map((v) => v * crypt.ambientScale)
        : place === 'interior'
          ? [0.94, 0.76, 0.64]
          : this.sky.ambient.map((v) => 0.16 + 0.84 * v + this.flash * 0.37);
    m.fillStyle = 'rgb(' + rgb.map((v) => Math.round(255 * v)).join(',') + ')';
    m.fillRect(0, 0, sw, sh);
    m.scale(sw / w, sh / h);
    m.transform(matrix.a, 0, 0, matrix.d, matrix.e, matrix.f);
    m.globalCompositeOperation = 'lighter';
    for (const l of this.lights) halo(m, l.x, l.y, l.radius, l.color, l.power);
    m.restore();
    c.save();
    c.resetTransform();
    c.globalCompositeOperation = 'multiply';
    c.drawImage(m.canvas, 0, 0, w, h);
    c.restore();
    c.save();
    if (place === 'interior') {
      c.beginPath();
      c.rect(0, 0, 1152, 720);
      c.clip();
    }
    c.globalCompositeOperation = 'screen';
    const t = this.time;
    if (place === 'crypt') {
      for (let i = 0; i < 7; i++) {
        c.save();
        c.translate(
          -matrix.e / matrix.a + (i * w) / matrix.a / 6 + Math.sin(t * 0.21 + i) * 122,
          -matrix.f / matrix.d + ((0.27 + noise(i) * 0.55) * h) / matrix.d,
        );
        c.scale(1, 0.24);
        halo(c, 0, 0, 340, '#93d7c8', crypt.fog * 0.29);
        c.restore();
      }
    }
    for (const l of this.lights) {
      halo(c, l.x, l.y, l.radius * 0.45, l.color, l.power * 0.32);
      if (l.color === amber || l.sparks) halo(c, l.x, l.y, 24, l.color, l.power * 0.64);
      if (!l.sparks || !this.animated) continue;
      for (let i = 0; i < 13; i++) {
        const u = (noise(i + l.x) + t * (0.26 + noise(i) * 0.27)) % 1;
        const x = l.x + (noise(i + 2) - 0.5) * 39 + Math.sin(u * 6 + i) * 8,
          y = l.y - u * 109;
        halo(c, x, y, 6, l.color, 0.72 * (1 - u));
        c.globalAlpha = 1 - u;
        c.fillStyle = '#ffefb6';
        c.fillRect(x, y, 2, 4);
      }
    }
    if (this.animated) this.particles(c, room);
    c.restore();
  }
  private particles(c: Ctx, room: boolean) {
    const t = this.time;
    const { a: scale, e, f } = c.getTransform();
    const w = c.canvas.width / scale,
      h = c.canvas.height / scale;
    const storm = !room && this.mode === 'storm';
    if (storm) {
      c.lineWidth = 1.4;
      c.strokeStyle = '#c2e9ff';
      c.globalAlpha = 0.42;
      c.beginPath();
      for (let i = 0; i < 320; i++) {
        const x = ((noise(i) * (w + 80) + t * 145) % (w + 80)) - 40 - e / scale,
          y = ((noise(i + 9) * (h + 60) + t * 810) % (h + 60)) - 30 - f / scale;
        c.moveTo(x, y);
        c.lineTo(x + 4, y + 22);
      }
      c.stroke();
      if (this.flash) {
        c.globalAlpha = this.flash;
        c.strokeStyle = '#efffff';
        c.lineWidth = 3;
        c.shadowBlur = 14;
        c.shadowColor = cyan;
        c.beginPath();
        for (let i = 0; i < 12; i++)
          c.lineTo(w * (0.73 + noise(i + Math.floor(t / 9)) * 0.08) - e / scale, i * h * 0.034 - f / scale);
        c.stroke();
      }
      return;
    }
    // Wrap a world-space field around the camera so the lights drift past as the hero moves.
    const wrap = (v: number, size: number, offset: number) => ((((v + offset) % size) + size) % size) - offset;
    for (let i = 0; i < (room ? 42 : 90); i++) {
      const leaf = !room && i % 5 === 0,
        phase = i + t * (0.7 + noise(i));
      const x = wrap(noise(i) * w + t * (leaf ? 33 : 5) + 17 * Math.sin(phase), w, e / scale);
      const y = wrap(noise(i + 100) * h + t * (leaf ? 27 : -8) + 9 * Math.cos(phase), h, f / scale);
      if (leaf) {
        c.save();
        c.translate(x, y);
        c.rotate(phase);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 0.78;
        c.fillStyle = i % 2 ? '#ffbf3d' : '#d68429';
        c.beginPath();
        c.ellipse(0, 0, 6, 1 + 2 * Math.abs(Math.sin(phase)), 0, 0, tau);
        c.fill();
        c.restore();
      } else {
        const pulse = 0.5 + 0.5 * Math.sin(phase * 2);
        if (!room) halo(c, x, y, 7 + this.sky.dark * 8, '#daff64', pulse * (0.25 + 0.37 * this.sky.dark));
        c.globalAlpha = pulse * 0.85;
        c.fillStyle = '#fff5ad';
        c.beginPath();
        c.arc(x, y, room ? 1.4 : 2, 0, tau);
        c.fill();
      }
    }
  }
}

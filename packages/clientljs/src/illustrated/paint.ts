import { Crypt } from './crypt';
import { TILE, SAGA_BOSSES, SPELLS, type ClassId, type SagaZone } from '@varldstradet/shared';
import { X, Y, draw, images, terrain, town, holme, type Art, type Place, type Sprite } from './world';
import { Atmosphere } from './atmosphere';
import type { Chapter } from './chapter';
type Hero = { x: number; y: number; left: boolean; moving: boolean; cls: ClassId; weapon: Art; hat: Art | null; pet: Art };
type Effect = { x: number; y: number; tx: number; ty: number; start: number; id: string; color: string; text?: string };
const tau = 2 * Math.PI;
const gait: Art[] = ['stride', 'pass', 'run', 'pass'];

const palette: Record<string, string> = {
  eldboll: '#ff792c',
  isspjut: '#52efff',
  askregn: '#af99ff',
  runsmall: '#ff80f8',
  blink: '#5dbfff',
  lakekrets: '#56ff9c',
  lakerunan: '#56ff9c',
  potion: '#56ff9c',
  skoldmur: '#67eaff',
};
const sockets: Partial<Record<Art, number[]>> = {
  magiker: [35, -34, 6],
  krigare: [38, -32, 7],
  vaktare: [-24, -30, 0],
  helare: [34, -33, 6],
  stride: [33, -59, 9],
  run: [30, -59, 9],
  pass: [31, -57, 8],
  cast: [30, -60, -3],
  hurt: [26, -62, -20],
  down: [28, -7, 11],
};
export class Painter {
  crypt?: Crypt;
  readonly atmosphere = new Atmosphere();
  c: CanvasRenderingContext2D;
  maps = { town: terrain(town), holme: terrain(holme) };
  cx = 0;
  cy = 0;
  scale = 1;
  t = 0;
  petX = 0;
  petY = 0;
  effects: Effect[] = [];
  lastHit = -1;
  lastCast = -1;
  watered = false;
  message = '';
  until = 0;
  constructor(public canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!;
  }
  reset(x: number, y: number) {
    this.petX = x - 1.55;
    this.petY = y + 0.65;
    this.effects = [];
    this.message = '';
    this.lastCast = this.lastHit = -1;
  }
  point(x: number, y: number) {
    return { x: (x - this.cx) / this.scale / X, y: (y - this.cy) / this.scale / Y };
  }
  events(f: Chapter) {
    for (const e of f.events.splice(0)) {
      if (e.t === 'yell') {
        this.message = e.text;
        this.until = this.t + 2;
      }
      if (e.t === 'hit') {
        const a = typeof e.on === 'number' ? f.area.animals[e.on] : f.p;
        if (!a) continue;
        if (a === f.p && e.kind === 'dmg') this.lastHit = this.t;
        this.effects.push({
          id: 'number',
          x: (a.x / TILE) * X,
          y: (a.y / TILE) * Y - 95,
          start: this.t,
          tx: 0,
          ty: 0,
          color: e.kind === 'heal' ? '#65ffa8' : a === f.p ? '#ff8b79' : '#fff0ad',
          text: e.n ? String(Math.round(e.n)) : e.kind === 'stun' ? 'Yr' : '✦',
        });
      }
      if (e.t === 'spell') {
        const mine = e.by === f.p.id;
        if (mine) {
          this.lastCast = this.t;
        }
        this.effects.push({
          id: e.spell,
          x: (e.x / TILE) * X,
          y: (e.y / TILE) * Y - 45,
          tx: ((e.tx ?? e.x) / TILE) * X,
          ty: ((e.ty ?? e.y) / TILE) * Y - 35,
          start: this.t,
          color: mine ? (palette[e.spell] ?? '#ffcf60') : '#ff6458',
        });
      }
    }
  }
  glow(x: number, y: number, r: number, color: string) {
    const c = this.c,
      g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  text(label: string, x: number, y: number, color = '#fff4c9', size = 18) {
    const c = this.c;
    c.font = 'bold ' + size + 'px Georgia';
    c.textAlign = 'center';
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#12212b';
    c.strokeText(label, x, y);
    c.fillStyle = color;
    c.fillText(label, x, y);
  }
  zone(z: SagaZone) {
    const c = this.c;
    c.save();
    c.translate((z.x / TILE) * X, (z.y / TILE) * Y);
    c.scale(1, Y / X);
    c.rotate(z.dir ?? 0);
    const r = z.r * X,
      arc = ((z.arc ?? 360) * Math.PI) / 360,
      w = (z.w ?? 1) * X;
    c.beginPath();
    if (z.shape === 'line') c.rect(0, -w / 2, r, w);
    else {
      if (z.shape === 'cone') c.moveTo(0, 0);
      c.arc(0, 0, r, -arc, arc);
      c.closePath();
    }
    const color = z.kind === 'orb' || z.kind === 'gold' ? '#ffd55a' : '#ff413a';
    c.fillStyle = color + '60';
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 5;
    c.stroke();
    c.restore();
  }
  private trajectory(e: Effect) {
    const u = (this.t - e.start) / 0.8,
      q = Math.min(1, u * 2.7);
    return { u, x: e.x + (e.tx - e.x) * q, y: e.y + (e.ty - e.y) * q };
  }
  fx(e: Effect) {
    const c = this.c,
      { u, x, y } = this.trajectory(e);
    c.save();
    c.globalAlpha = Math.min(1, (1 - u) * 2);
    if (e.text) this.text(e.text, e.x, e.y - 50 * u, e.color, 26);
    else {
      const { tx, ty, color, id } = e;
      c.lineWidth = 5;
      c.strokeStyle = color;
      c.shadowColor = color;
      c.shadowBlur = 14;
      if (id === 'askregn') {
        for (let j = -1; j <= 1; j++) {
          c.beginPath();
          c.moveTo(tx + j * 60, ty - 320);
          for (let k = 1; k <= 8; k++) c.lineTo(tx + j * 60 + Math.sin(k * 8 + j) * 20, ty - 320 + 40 * k);
          c.stroke();
        }
      } else if (/hugg|slag|virvelvind/.test(id)) {
        c.beginPath();
        c.ellipse(e.x, e.y, 88, 45, 0, u * tau, u * tau + 4);
        c.stroke();
      } else {
        this.glow(x, y, 46, color);
        c.fillStyle = 'white';
        c.beginPath();
        c.arc(x, y, 9, 0, tau);
        c.fill();
      }
      const radius = SPELLS[id]?.radius ?? 1;
      c.beginPath();
      c.ellipse(tx, ty + 32, X * u * radius, Y * u * radius, 0, 0, tau);
      c.stroke();
      c.fillStyle = color;
      for (let i = 0; i < 18; i++) c.fillRect(x + Math.sin(i * 7) * u * 55, y + Math.cos(i * 7) * u * 50, 5, 5);
    }
    c.restore();
  }
  actor(p: Hero, f?: Chapter) {
    const c = this.c,
      cast = this.t - this.lastCast < 0.34,
      hit = this.t - this.lastHit < 0.23,
      down = f?.hero.down !== undefined;
    const pose: Art =
      p.cls !== 'magiker'
        ? p.cls
        : down
          ? 'down'
          : hit
            ? 'hurt'
            : cast
              ? 'cast'
              : p.moving
                ? gait[Math.floor(this.t * 10) % 4]!
                : p.cls;
    const [hx, hy, hat] = sockets[pose] as [number, number, number];
    c.scale(p.left ? -1 : 1, 1);
    if (this.atmosphere.animated) c.translate(0, p.moving ? -5 * Math.abs(Math.sin(this.t * 16)) : 1.6 * Math.sin(this.t * 3));
    if (p.cls !== 'magiker') c.rotate(down ? -1.35 : hit ? -0.18 : cast ? 0.16 : p.moving ? 0.07 * Math.sin(this.t * 15) : 0);
    draw(c, pose, 0, 0, down && pose === 'down' ? 78 : 104);
    if (p.hat) draw(c, p.hat, hat, pose === 'down' ? -42 : p.hat === 'helm' ? -78 : -86, p.hat === 'helm' ? 63 : 39);
    if (!down) {
      c.translate(hx, hy);
      c.rotate(cast ? 1.12 : p.moving ? 0.4 : 0.16);
      const sword = p.weapon === 'sword',
        axe = p.weapon === 'axe';
      if (sword) c.rotate(Math.PI);
      draw(c, p.weapon, axe ? 11 : 0, sword ? 70 : 24, sword || axe ? 83 : 111);
    }
  }
  render(p: Hero, place: Place, scene: Sprite[], f: Chapter | undefined, t: number, growth: number, won: boolean) {
    const c = this.c,
      cv = this.canvas,
      W = innerWidth,
      H = innerHeight;
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
    }
    this.t = t;
    if (t > this.until) this.message = '';
    const room = place === 'crypt' || place === 'interior';
    if (f && this.crypt?.fight !== f) this.crypt = new Crypt(f);
    if (!f) this.crypt = undefined;
    const dungeon = this.crypt;
    const fixed = place === 'interior';
    const scale = (this.scale = fixed
      ? Math.min(W / 1152, H / 720)
      : Math.max(0.63, Math.min(W / 1230, H / 765)) * (f ? 0.9 : 1));
    this.cx = W / 2 - (fixed ? 12 : p.x) * X * scale;
    this.cy = H * (fixed ? 0.5 : 0.6) - (fixed ? 10 : p.y) * Y * scale;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (room) {
      c.fillStyle = '#101825';
      c.fillRect(0, 0, W, H);
    } else c.drawImage(images.sky!, -p.x * 2, -p.y * 2, W + 140, H + 140);
    c.setTransform(scale, 0, 0, scale, this.cx, this.cy);
    if (place === 'interior') c.drawImage(images[place]!, 0, 0, 1152, 720);
    else if (place !== 'crypt') {
      const map = this.maps[place];
      const sx = -this.cx / scale,
        sy = -this.cy / scale;
      c.drawImage(map, sx, sy, W / scale, H / scale, sx, sy, W / scale, H / scale);
    }
    const env = this.atmosphere,
      reduce = !env.animated;
    env.begin(t, place, p.x * X, p.y * Y);
    dungeon?.terrain(c, env, p.x, p.y);
    this.effects = this.effects.filter((e) => t - e.start < 0.8);
    if (f && !reduce)
      for (const e of this.effects) {
        if (e.text) continue;
        const { u, x, y } = this.trajectory(e);
        env.spell(x, y, e.color, 1 - u);
      }
    // Ground lighting and fog go beneath telegraphs. The outdoor pass also lights scenery.
    if (room) env.apply(c, place);
    const labels: (() => void)[] = [];
    const queue: { y: number; paint: () => void }[] = [];
    function add(x: number, y: number, h: number, fn: () => void) {
      if (!room && h < 500 && env.sky.shadowAlpha > 0) {
        const sky = env.sky,
          len = h * sky.shadowLen * 0.55;
        c.save();
        c.translate(x * X, y * Y);
        c.scale(1, Y / X);
        c.rotate(Math.atan2(sky.shadowY, sky.shadowX));
        c.globalAlpha = sky.shadowAlpha;
        c.fillStyle = '#382134';
        c.beginPath();
        c.ellipse(len * 0.45, 0, len * 0.65, h * 0.19, 0, 0, tau);
        c.fill();
        c.restore();
      }
      queue.push({
        y,
        paint: () => {
          c.save();
          c.translate(x * X, y * Y);
          c.fillStyle = h > 500 ? '#18202a18' : '#18202a60';
          c.beginPath();
          c.ellipse(h * 0.065, -3, h * 0.38, h * 0.094, -0.08, 0, tau);
          c.fill();
          fn();
          c.restore();
        },
      });
    }
    if (dungeon)
      for (const obj of dungeon.props) {
        if (obj.kind === 'saga_gate' && f?.inst.gateOpen) continue;
        if (Math.abs(obj.x - p.x) > 20 || Math.abs(obj.y - p.y) > 18) continue;
        add(obj.x, obj.y, obj.h, () => {
          if (obj.y > p.y && obj.y - p.y < obj.h / Y && Math.abs(obj.x - p.x) < 1.25) c.globalAlpha = 0.35;
          dungeon.draw(c, obj, 0, 0);
        });
      }
    const motion = reduce ? 0 : t;
    for (const s of scene) {
      if (Math.abs(s.x - p.x) * X > W / scale / 2 + s.h || Math.abs(s.y - p.y) * Y > (H / scale) * 0.65 + s.h) continue;
      const h = s.h + (s.art === 'tree' ? Math.min(growth, 4) * 10 : 0);
      env.source(s);
      add(s.x, s.y, h, () => {
        if (s.y > p.y && s.y - p.y < h / Y && Math.abs(s.x - p.x) < (h / X) * 0.5) c.globalAlpha = 0.35;
        if ((s.art === 'home' || s.art === 'smithy') && !reduce)
          for (let i = 0; i < 5; i++) {
            const phase = (t * 0.22 + i / 5) % 1;
            this.glow(phase * 90 + (s.art === 'smithy' ? h * 0.16 : 0), -h * 0.78 - phase * 130, 18 + phase * 40, '#ffecce44');
          }
        if (s.art === 'tree' || s.art === 'pine')
          c.rotate((reduce ? 0 : 0.012 + env.sky.wind * 0.012) * Math.sin(motion * 2 + s.x));
        c.save();
        if (s.route) {
          if (s.left) c.scale(-1, 1);
          const beat = motion * (s.art === 'hen' ? 16 : 10) + s.route.x;
          if (!reduce) {
            if (s.walking) {
              c.translate(0, -Math.abs(Math.sin(beat)) * h * 0.055);
              c.rotate(Math.sin(beat) * 0.045);
            } else if (s.art === 'hen' || s.art === 'sheep' || s.art === 'goat')
              c.rotate(0.19 * Math.pow(Math.sin(beat * 0.32), 6));
            else if (s.art === 'bard') c.rotate(0.06 * Math.sin(beat * 0.44));
            else c.scale(1, 1 + 0.018 * Math.sin(beat * 0.3));
          }
        }
        draw(c, s.art, 0, 0, h);
        c.restore();
        if (!reduce && s.art === 'bard') {
          const u = (motion * 0.62) % 1;
          c.globalAlpha = 1 - u;
          this.text('♪', 31 + 13 * Math.sin(u * 4), -46 - u * 56, '#ffecac', 23);
        }
        if (!reduce && s.art === 'anvil') {
          const u = (motion % 2.1) / 0.58;
          if (u < 1)
            for (let i = 0; i < 8; i++) {
              const angle = (i * Math.PI) / 7;
              this.glow(u * 44 * Math.cos(angle), -h * 0.87 - 47 * u * Math.sin(angle) + 30 * u * u, 5 * (1 - u), '#ffe282');
            }
        }
        if (s.art === 'garden' && this.watered) {
          for (let i = 0; i < 4; i++) this.text('✦', i * 20 - 30, -35 - 10 * Math.sin(i + motion * 2), '#affaff', 13);
        }
        const label = s.label;
        if (label && Math.hypot(s.x - p.x, s.y - p.y) < 9)
          labels.push(() => this.text(label, s.x * X, s.y * Y + (s.route ? -h - 8 : 17)));
        if (won && s.action === 'hall') this.glow(0, -h * 0.42, 38, '#ffce58');
      });
    }
    if (f) {
      for (const z of f.inst.zones) this.zone(z);
      for (const m of Object.values(f.inst.mobs)) {
        const a = f.area.animals[m.id]!,
          x = a.x / TILE,
          y = a.y / TILE,
          boss = m.kind === 'boss',
          h = boss ? 149 : m.species === 'gravrotta' ? 53 : 90;
        const art: Art = boss
          ? 'draugkung'
          : m.species === 'draugbage'
            ? 'draugbage'
            : m.species === 'gravrotta'
              ? 'rat'
              : 'sjodraug';
        add(x, y, h, () => {
          if (m.id === f.hero.target) this.glow(0, -15, 75, '#ff7938bb');
          c.save();
          const overlap = y > p.y && y - p.y < h / Y && Math.abs(x - p.x) < (h / X) * 0.65;
          if (overlap) c.globalAlpha = 0.48;
          c.scale(x > p.x ? -1 : 1, 1);
          c.rotate(m.cast ? -0.15 : a.moving ? 0.08 * Math.sin(motion * 13) : m.atkAt - f.party.now < 220 ? 0.14 : 0);
          if (dungeon?.pixel) dungeon.actor(c, m.species, h, Math.floor(motion * 5) % 2);
          else if (m.species === 'gravljus') {
            this.glow(0, -38, 55, '#54ffff');
            dungeon!.draw(c, { id: 'lamp.ice', w: 63, h: 63, x, y, raised: true }, 0, -12 + Math.sin(motion * 3) * 6);
          } else draw(c, m.species === 'fladdermoss' ? 'korp' : art, 0, 0, h + Math.sin(motion * 4) * 2);
          c.restore();
          labels.push(() => {
            c.save();
            c.translate(x * X, y * Y);
            if (overlap) c.translate(x > p.x ? 76 : -76, 0);
            c.fillStyle = '#210d1c';
            c.fillRect(-36, -h - 13, 72, 10);
            c.fillStyle = '#ff625a';
            c.fillRect(-34, -h - 11, (68 * m.hp) / m.max, 6);
            const status =
              (m.stunUntil ?? 0) > f.party.now
                ? 'Yr'
                : (m.slowUntil ?? 0) > f.party.now
                  ? 'Frost'
                  : boss && m.cast
                    ? SAGA_BOSSES[m.species]!.moves[m.cast.move]?.name
                    : a.name;
            if (boss || m.cast || status !== a.name || m.id === f.hero.target || m.state === 'idle')
              this.text(status ?? a.name, 0, -h - 19);
            c.restore();
          });
        });
      }
    }
    const beside = !room && Math.abs(p.x - 32.5) < 1.6 && (place === 'town' ? p.y > 31 : p.y < 29) ? 0.55 : 1.55;
    this.petX += (p.x - beside - this.petX) * 0.09;
    this.petY += (p.y + 0.65 - this.petY) * 0.09;
    add(this.petX, this.petY, 53, () => draw(c, p.pet, 0, 0, 51 + (p.moving ? 4 : 1) * Math.sin(motion * 14)));
    add(p.x, p.y, 100, () => {
      this.glow(0, -35, 84, '#ffef9766');
      c.save();
      if (dungeon?.pixel) {
        if (p.left) c.scale(-1, 1);
        dungeon.actor(c, 'hero', 100, p.moving ? Math.floor(motion * 8) % 4 : 0);
      } else this.actor(p, f);
      c.restore();
      if (f) {
        const hero = f.hero,
          now = f.party.now;
        c.fillStyle = '#13202a';
        c.fillRect(-39, -122, 78, 11);
        c.fillStyle = '#62eda0';
        c.fillRect(-37, -120, (74 * hero.hp) / hero.max, 7);
        const status =
          (hero.wall ?? 0) > now
            ? 'Sköldmur'
            : (hero.rage ?? 0) > now
              ? 'Raseri'
              : (hero.hot?.until ?? 0) > now
                ? 'Läkning'
                : (hero.slow ?? 0) > now
                  ? 'Frost'
                  : '';
        if (status) this.text(status, 0, -129);
      }
    });
    queue.sort((a, b) => a.y - b.y).forEach((o) => o.paint());
    if (!room) env.apply(c, place);

    for (const e of this.effects) this.fx(e);
    for (const label of labels) label();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const shade = c.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, Math.hypot(W, H) * 0.52);
    shade.addColorStop(0, '#14142200');
    shade.addColorStop(1, '#0e122c77');
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    dungeon?.minimap(c);
  }
}

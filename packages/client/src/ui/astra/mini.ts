import { TILE, ZONES, type PlayerState, type ZoneId } from '@varldstradet/shared';
import { h } from '../dom.ts';
import { miniOn } from './trail.ts';
import type { Objective } from '../objective.ts';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));
export class Mini {
  private hero = h('i');
  private goal = h('b');
  private picture = h('img', { alt: '' });
  readonly el = h('div', { class: 'north-map', 'aria-hidden': 'true' }, this.picture, this.hero, this.goal, h('span', null, 'N'));
  update(me: PlayerState, zone: ZoneId | null, url: string, target: Objective['target']) {
    this.el.hidden = !zone || !miniOn();
    if (!zone || this.el.hidden) return;
    if (this.picture.getAttribute('src') !== url) this.picture.src = url;
    const { w, h } = ZONES[zone],
      span = 40;
    const x = me.x / TILE,
      y = me.y / TILE;
    const left = clamp(x - span / 2, 0, w - span),
      top = clamp(y - span / 2, 0, h - span);
    const pct = (n: number) => (n * 100) / span + '%';
    Object.assign(this.picture.style, { width: pct(w), height: pct(h), left: pct(-left), top: pct(-top) });
    Object.assign(this.hero.style, { left: pct(x - left), top: pct(y - top) });
    this.goal.hidden = !target;
    if (!target) return;
    const dx = target.x / TILE - x,
      dy = target.y / TILE - y;
    const edge = (pos: number, d: number) => (d === 0 ? Infinity : ((d > 0 ? span - 2 : 2) - pos) / d);
    const scale = Math.min(1, edge(x - left, dx), edge(y - top, dy));
    this.goal.classList.toggle('far', scale < 1);
    Object.assign(this.goal.style, {
      left: pct(clamp(x - left + dx * scale, 2, span - 2)),
      top: pct(clamp(y - top + dy * scale, 2, span - 2)),
      transform: `translate(-50%,-50%) rotate(${scale < 1 ? Math.atan2(dy, dx) : Math.PI / 4}rad)`,
    });
  }
}

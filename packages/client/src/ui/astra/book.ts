import {
  NPCS,
  SAGA_QUESTS,
  questState,
  questCount,
  itemName,
  gearSlotOf,
  sagaItem,
  type PlayerState,
  type SagaQuest,
  type GearSlot,
} from '@varldstradet/shared';
import { h } from '../dom.ts';
import { net } from '../../net.ts';
import { paintedArt } from '../painted.ts';
import { iconHtml } from '../v2icons.ts';
import { villageStory, destination, lesson, pinned, track } from './trail.ts';

const filters = { all: 'Aktiva', active: 'Pågår', ready: 'Lämna in', done: 'Klara' };
type Filter = keyof typeof filters;
const button = (text: string, click: () => void, cls = '') => h('button', { type: 'button', class: cls, onclick: click }, text);
export class QuestLog {
  private filter: Filter = 'all';
  private selected = '';
  private position = 0;
  render(body: HTMLElement, me: PlayerState) {
    const state = (q: SagaQuest) => questState(me, q);
    const quests = SAGA_QUESTS.filter((q) => q.zone === 'midgard').map(q => villageStory(q, me.saga?.cls));
    const list = (filter: Filter) => quests.filter((q) => (filter === 'all' ? ['active', 'ready'].includes(state(q)) : state(q) === filter));
    const lead = quests.find((q) => state(q) === 'offer');
    const visible = list(this.filter);
    const pin = pinned(me.id);
    const q =
      visible.find((v) => v.id === this.selected) ?? visible.find((v) => v.id === pin) ?? visible[0] ?? (this.filter === 'all' ? lead : undefined);
    const rows = h('div', { class: 'trail-list' });
    const tabs = h('div', { class: 'trail-filters' });
    const refresh = (selector: string) => {
      this.render(body, me);
      body.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    };
    for (const f of Object.keys(filters) as Filter[]) {
      const tab = button(filters[f] + ' ' + list(f).length, () => {
        this.filter = f;
        this.selected = '';
        this.position = 0;
        refresh('[data-filter=' + f + ']');
      });
      tab.dataset.filter = f;
      tab.setAttribute('aria-pressed', String(f === this.filter));
      tabs.append(tab);
    }
    for (const v of visible) {
      const row = button('', () => {
        this.selected = v.id;
        this.position = rows.scrollTop;
        refresh('[data-quest=' + v.id + ']');
      });
      row.dataset.quest = v.id;
      row.setAttribute('aria-pressed', String(v === q));
      row.append(
        h('b', null, v.title),
        h(
          'small',
          null,
          (pin === v.id ? 'Följer · ' : '') + filters[state(v) as Filter],
          state(v) === 'done' ? '' : ` · ${questCount(me, v)}/${v.count}`,
        ),
      );
      rows.append(row);
    }
    const detail = h('section', { class: 'trail-detail', 'aria-live': 'polite' });
    const aside = h('div', { class: 'trail-index' }, tabs, rows);
    body.replaceChildren(h('div', { class: 'trail' }, aside, detail));
    rows.scrollTop = this.position;
    rows.onscroll = () => {
      this.position = rows.scrollTop;
    };
    if (!visible.length)
      rows.append(
        h(
          'p',
          null,
          {
            all: 'Inga påbörjade uppdrag.',
            active: 'Inga uppdrag pågår.',
            ready: 'Inget att lämna in ännu.',
            done: 'Här sparas dina avslutade äventyr.',
          }[this.filter],
        ),
      );
    if (!q) {
      detail.append(
        h('h3', null, this.filter === 'all' ? 'Midgård är tryggt. Följ stigen mot Draugkryptan i nordväst.' : 'Bläddra vidare'),
        button('Visa aktiva uppdrag', () => {
          this.filter = 'all';
          refresh('[data-filter=all]');
        }),
      );
      return;
    }
    const st = state(q),
      done = st === 'done',
      offer = st === 'offer';
    const npc = NPCS[q.npc]!;
    const title = h(
      'header',
      { class: 'trail-cover ' + (q.npc === 'ylva' ? 'sea' : q.npc === 'hallvard' ? 'crypt' : 'village') },
      h('small', null, 'MIDGÅRD · ' + (offer ? 'NÄSTA SPÅR' : filters[st as Filter])),
      h('h3', null, q.title),
    );
    if (q.npc === 'ylva') title.insertAdjacentHTML('beforeend', iconHtml('ylva_portratt', 112, 'trail-face'));
    const text = h('div', { class: 'trail-text' }, h('strong', null, npc.name));
    for (const line of done ? q.done : q.tell) text.append(h('p', null, line));
    const tip = lesson(me, q);
    if (tip && !done) text.append(h('p', null, tip));
    if (!done) {
      text.append(h('b', null, offer ? 'Prata med ' + npc.name + ' i byn vid brunnen.' : destination(me, q).text));
      if (!offer) text.append(h('progress', { value: Math.min(q.count, questCount(me, q)), max: q.count, 'aria-label': q.goal }));
    }
    text.append(
      h(
        'p',
        { class: 'trail-reward' },
        done ? 'Du fick ' : 'Belöning · ',
        q.xp + ' XP',
        q.reward.stars ? ' · ★ ' + q.reward.stars : '',
        q.reward.item ? ' · ' + itemName(q.reward.item) : '',
      ),
    );
    const actions = h('footer');
    if (!offer && !done)
      actions.append(
        button(
          pin === q.id ? 'Sluta följa' : 'Följ uppdrag',
          () => {
            track(me.id, pin === q.id ? undefined : q);
            this.selected = q.id;
            refresh('.follow');
          },
          'follow',
        ),
      );
    if (!done && me.area === 'zone:midgard')
      actions.append(button('Visa på kartan', () => document.dispatchEvent(new CustomEvent('vt:questmap', { detail: q })), 'gold'));
    detail.append(title, text, actions);
  }
}

export function equipment(me: PlayerState, compact = false) {
  const box = h('section', { class: 'trail-kit', 'aria-label': 'Utrustning' });
  const labels = { weapon: 'Vapen', offhand: 'Andra handen', amulet: 'Amulett' };
  for (const slot of Object.keys(labels) as GearSlot[]) {
    const current = me.saga?.gear?.[slot];
    const change = (item: string | null) => net.send({ t: 'saga', a: 'equip', slot, item });
    const card = h('div', { 'data-slot': slot }, h('small', null, labels[slot]));
    const piece = (id: string) => {
      const src = paintedArt()?.item(id);
      return h('div', { class: 'trail-piece' }, src ? h('img', { src, alt: '' }) : null, h('b', null, itemName(id)));
    };
    card.append(current ? piece(current) : h('p', null, 'Ledig plats'));
    if (!compact) {
      if (current) {
        card.append(h('p', null, sagaItem(current)?.text));
        if (slot === 'weapon' && me.saga?.cls) card.append(h('p', null, 'Du kan byta vapen när du har ett annat i packningen.'));
        else card.append(button('Ta av', () => change(null)));
      }
      for (const id of new Set(me.inventory.flatMap((s) => (s && gearSlotOf(s.item) === slot && s.item !== current ? [s.item] : [])))) {
        card.append(
          piece(id),
          h('p', null, sagaItem(id)?.text),
          button('Ta på ' + itemName(id), () => change(id), 'gold'),
        );
      }
    }
    box.append(card);
  }
  return box;
}

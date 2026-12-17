// The Köpman's window and the Händelse window of a run (DESIGN.md 3.4 and 2.5), next to ui/run.ts so that file stays what it was.
// Every ware is a card with a picture, a name, one sentence and a price in silver coins; a price is never only a colour (a card you cannot
// afford says so in words); a Händelse is a story and two or three big choices, everyone votes, nobody is punished for a choice.
import { FIGHT_UI, seedsFromSilver, SHOP_PRICE } from '@varldstradet/shared';
import { EVENT_CHOICES, EVENT_TEXT, RUN_T, RUN_UI, canSharpen, eventDef, fmt, type RunSnap } from '@varldstradet/shared';
import { portraitUrl } from '@art/textures.ts';
import { client } from '../state.ts';
import { clear, h } from './dom.ts';
import { artFrame, numText, runaCard, type PickHost, type RunaCardOpts } from './runpick.ts';
import { WHO_WORD, whoForTag, whoOfEvent, whoOfWare, type WareKind } from './whofor.ts';
import './runstops.css';

export interface ShopActions {
  buy(item: ShopItem, slot?: number, id?: string): void;
}
export type ShopItem = 'runa' | 'party' | 'potion' | 'spirit' | 'sharpen';

/** Which shelf was open (kept while the window redraws after a purchase). */
let shopTab: 'runor' | 'wares' = 'runor';
const coin = (n: number): string => `🪙 ${n}`;

// Every purchase spends the team's shared silver, so it asks once, inline: the first tap (or digit key) on a card arms it and the card turns
// into "Köp för 40? Laget: 120 → 80" with Köp and Avbryt; Köp sends it. The armed card is remembered here, outside the window, because a
// purchase (anyone's) redraws the window; it only counts when its card was actually on screen and lapses after a short while.
let armed: { key: string; at: number; shown: boolean } | null = null;
const ARM_MS = 15_000;
const wareKey = (item: ShopItem, slot?: number, id?: string): string => `${item}:${slot ?? ''}:${id ?? ''}`;
const isArmed = (key: string): boolean => !!armed && armed.key === key && Date.now() - armed.at < ARM_MS;

// Only the Köp button buys. A card, a digit key or a gamepad face button can only arm a card ("flip it"), so a child mashing spell keys
// from the fight cannot spend the team's silver: keys held down (repeat) and anything in the first 300 ms after the shop opens are ignored.
let explicit = false;
let openedAt = 0;
let lastDraw = 0;
let lastKey = { at: 0, repeat: false };
if (typeof document !== 'undefined') document.addEventListener('keydown', (e) => (lastKey = { at: Date.now(), repeat: e.repeat }), true);
const OPEN_GUARD_MS = 300;

/**
 * Asks before spending: returns true only when the Köp button was pressed on an armed, shown card, so the purchase goes through.
 * Anything else (a tap, a digit, a face button) arms the card and returns false (the caller redraws the shop). Called by ui/run.ts's buy().
 */
export function confirmPurchase(item: ShopItem, slot?: number, id?: string): boolean {
  const key = wareKey(item, slot, id);
  const yes = explicit;
  explicit = false;
  if (yes && armed && isArmed(key) && armed.shown) {
    armed = null;
    return true;
  }
  // a held key, or a key right after the window opened, does not even arm
  const now = Date.now();
  if ((lastKey.repeat && now - lastKey.at < 150) || now - openedAt < OPEN_GUARD_MS) return false;
  armed = { key, at: now, shown: false };
  return false;
}
export const cancelPurchase = (): void => {
  armed = null;
};

/** The foot of a ware's card: price in coins (and in words when the purse cannot pay), whose silver it is, and what is left on the shelf. */
function priceRow(price: number, purse: number, bought: boolean, left: string | null): HTMLElement {
  const poor = !bought && price > purse;
  return h(
    'span',
    { class: 'rc-pricerow' },
    h('span', { class: `price${poor ? ' poor' : ''}${bought ? ' sold' : ''}`, 'aria-label': bought ? RUN_UI.bought : fmt(RUN_UI.silver, { n: price }) }, bought ? `✔ ${RUN_UI.bought}` : `${coin(price)}${poor ? ` · ${RUN_UI.tooPoor}` : ''}`),
    bought ? null : whoForTag('silver'),
    !bought && left ? h('span', { class: 'rc-stock' }, left) : null,
  );
}

/** The köpman's camp: the team's silver, my runor, the whole party's runa, potions, a Sagoande and skärpa. Anyone may buy; the purse is shared and the window says so. */
export function renderShopWindow(host: PickHost, body: HTMLElement, run: RunSnap, me: string, act: ShopActions): void {
  const shop = run.shop;
  // a redraw within a second of the last is the same window; a longer gap is the shop opening
  if (Date.now() - lastDraw > 1500) openedAt = Date.now();
  lastDraw = Date.now();
  body.classList.add('rc-stage');
  body.append(h('p', { class: 'intro' }, RUN_UI.shopIntro));
  body.append(h('div', { class: 'purse-line rc-purse', role: 'status', 'aria-label': `${fmt(RUN_UI.teamHas, { n: run.purse })}. ${RUN_UI.purse}` }, h('b', null, `🪙 ${fmt(RUN_UI.teamHas, { n: run.purse })}`)));
  body.append(h('p', { class: 'intro' }, fmt(RUN_UI.shopCurrent, { seeds: seedsFromSilver(run.purse) })));
  if (!shop) {
    body.append(h('p', { class: 'intro' }, RUN_T.shopNone));
    return;
  }
  const left = (price: number): { silver: number; seeds: number } => ({ silver: Math.max(0, run.purse - price), seeds: seedsFromSilver(run.purse - price) });
  /** The inline question that replaces a card's price row once it is armed. */
  const confirm = (price: number, go: () => void, redraw: () => void): HTMLElement => {
    const buyBtn = h('button', { class: 'go rc-yes', type: 'button' }, `✔ ${RUN_UI.buyYes}`);
    const noBtn = h('button', { class: 'alt rc-no', type: 'button' }, RUN_UI.buyNo);
    host.tap(buyBtn, () => {
      explicit = true;
      go();
      explicit = false;
    });
    host.tap(noBtn, () => {
      cancelPurchase();
      redraw();
    });
    // the Köp button has the focus, so Enter / the gamepad's A answers yes and a second tap on the digit does too
    queueMicrotask(() => buyBtn.focus({ preventScroll: true }));
    return h(
      'span',
      { class: 'rc-confirm', role: 'group', 'aria-label': `${fmt(RUN_UI.buyAsk, { price: fmt(RUN_UI.silver, { n: price }) })} ${fmt(RUN_UI.buyFlow, { from: run.purse, to: run.purse - price })}` },
      h('span', { class: 'rc-ask' }, fmt(RUN_UI.buyAsk, { price })),
      h('span', { class: 'rc-flow' }, fmt(RUN_UI.buyFlow, { from: run.purse, to: run.purse - price })),
      h('span', { class: 'rc-seeds' }, fmt(RUN_UI.shopProjection, left(price))),
      h('span', { class: 'rc-btns' }, buyBtn, noBtn),
      whoForTag('silver'),
    );
  };
  const root = h('div', { class: 'rc-shop' });
  body.append(root);
  const draw = (): void => {
    clear(root);
    // a ware's card: asks first when armed; a card the purse cannot pay (or one already bought) says so in words and does nothing
    const arm = (item: ShopItem, slot: number | undefined, id: string | undefined, price: number, bought: boolean): { armed: boolean; poor: boolean; go: () => void } => {
      const key = wareKey(item, slot, id);
      const poor = !bought && price > run.purse;
      const on = !bought && !poor && isArmed(key);
      if (on && armed) armed.shown = true;
      return { armed: on, poor, go: () => act.buy(item, slot, id) };
    };
    const runaWare = (o: RunaCardOpts, item: ShopItem, slot: number | undefined, id: string | undefined, price: number, bought: boolean, leftText: string | null): HTMLElement => {
      const st = arm(item, slot, id, price, bought);
      const extra = [st.armed ? confirm(price, st.go, draw) : priceRow(price, run.purse, bought, leftText)];
      const card = runaCard(host, st.armed || bought || st.poor ? 'div' : 'button', { ...o, extra, chosen: bought }, st.armed || bought || st.poor ? undefined : st.go);
      card.classList.add('shop-slot');
      if (st.armed) card.classList.add('armed');
      if (bought || st.poor) card.setAttribute('aria-disabled', 'true');
      if (!bought && !st.poor && !st.armed) card.setAttribute('aria-description', `${fmt(RUN_UI.silver, { n: price })}. ${RUN_UI.whoSilver}. ${fmt(RUN_UI.shopProjection, left(price))}`);
      return card;
    };
    const ware = (kind: WareKind, icon: string, sprite: string | undefined, name: string, text: string, price: number, bought: boolean, item: ShopItem, leftText: string): HTMLElement => {
      const st = arm(item, undefined, undefined, price, bought);
      const inert = st.armed || bought || st.poor;
      const el = h(
        inert ? 'div' : 'button',
        { class: `runa-card rc rc-ware shop-slot${st.armed ? ' armed' : ''}${bought ? ' mine' : ''}`, ...(inert ? {} : { type: 'button' }), ...(bought || st.poor ? { 'aria-disabled': 'true' } : {}), 'aria-label': `${name}. ${text}. ${WHO_WORD[whoOfWare(kind)]}. ${bought ? RUN_UI.bought : fmt(RUN_UI.silver, { n: price })}${st.poor ? `. ${RUN_UI.tooPoor}` : ''}` },
        artFrame(icon, sprite),
        h('span', { class: 'nm' }, name),
        h('span', { class: 'tx' }, ...numText(text)),
        h('span', { class: 'tags' }, whoForTag(whoOfWare(kind))),
        st.armed ? confirm(price, st.go, draw) : priceRow(price, run.purse, bought, leftText),
      );
      if (!inert) host.tap(el, st.go);
      host.info(el, icon, name, `${text} ${fmt(RUN_UI.silver, { n: price })}.`);
      return el;
    };
    // two tabs so the whole shelf is one tap away on a tablet: the runor (mine and the party's) and the wares (potions, a Sagoande, skärpa)
    const tabs = h('div', { class: 'shop-tabs rc-tabs', role: 'tablist', 'aria-label': RUN_UI.shopTabsLabel });
    const runorPane = h('div', { class: 'shop-pane', role: 'tabpanel' });
    const waresPane = h('div', { class: 'shop-pane', role: 'tabpanel' });
    const tabRunor = h('button', { class: 'alt pg', type: 'button', role: 'tab' }, `🎴 ${RUN_UI.shopTabRunor}`);
    const tabWares = h('button', { class: 'alt pg', type: 'button', role: 'tab' }, `🪙 ${RUN_UI.shopTabWares}`);
    const show = (t: 'runor' | 'wares'): void => {
      shopTab = t;
      runorPane.hidden = t !== 'runor';
      waresPane.hidden = t !== 'wares';
      tabRunor.classList.toggle('on', t === 'runor');
      tabWares.classList.toggle('on', t === 'wares');
      tabRunor.setAttribute('aria-selected', String(t === 'runor'));
      tabWares.setAttribute('aria-selected', String(t === 'wares'));
    };
    host.tap(tabRunor, () => show('runor'));
    host.tap(tabWares, () => show('wares'));
    host.info(tabRunor, '🎴', RUN_UI.shopTabRunor, RUN_UI.shopTabRunorText);
    host.info(tabWares, '🪙', RUN_UI.shopTabWares, RUN_UI.shopTabWaresText);
    // the arrow keys move between the tabs (the gamepad's d-pad already walks the buttons)
    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      const t = e.key === 'ArrowLeft' ? 'runor' : 'wares';
      show(t);
      (t === 'runor' ? tabRunor : tabWares).focus();
    });
    tabs.append(tabRunor, tabWares);
    root.append(tabs, runorPane, waresPane);
    // my runor, and the whole party's, in one row
    const mine = shop.slots[me] ?? [];
    const cards = h('div', { class: 'runa-cards shop-cards' });
    mine.forEach((s, i) => cards.append(runaWare({ id: s.id, key: i + 1, path: run.paths[me] }, 'runa', i, undefined, s.price, s.bought, fmt(RUN_UI.stockLeft, { n: 1 }))));
    const party = shop.party;
    if (party) cards.append(runaWare({ id: party.id, party: true }, 'party', undefined, undefined, party.price, party.bought, fmt(RUN_UI.stockLeft, { n: 1 })));
    runorPane.append(h('div', { class: 'sect' }, `🎴 ${RUN_UI.yourRunor} · 👪 ${RUN_UI.forParty}`), cards);
    const items = h('div', { class: 'runa-cards shop-cards wares' });
    items.append(ware('potion', '🧪', 'healing_potion', RUN_UI.itemPotion, RUN_UI.itemPotionText, SHOP_PRICE.potion, shop.potions <= 0, 'potion', shop.potions > 0 ? fmt(RUN_UI.stockLeft, { n: shop.potions }) : RUN_UI.leftSale));
    if (shop.spirit !== null) items.append(ware('spirit', '🌟', undefined, RUN_UI.itemSpirit, RUN_UI.itemSpiritText, SHOP_PRICE.spirit, shop.spirit === false, 'spirit', fmt(RUN_UI.stockLeft, { n: 1 })));
    waresPane.append(h('div', { class: 'sect' }, `🪙 ${RUN_UI.shopOpen}`), items);
    // skärpa: one of my runor a step better
    const mineHeld = (run.hold[me] ?? []).filter((x) => canSharpen(x));
    if (mineHeld.length) {
      waresPane.append(h('div', { class: 'sect' }, `⚒️ ${RUN_UI.itemSharpen}`));
      const row = h('div', { class: 'runa-cards shop-cards' });
      for (const x of mineHeld) row.append(runaWare({ id: x.id, up: x.up, held: true }, 'sharpen', undefined, x.id, SHOP_PRICE.sharpen, false, null));
      waresPane.append(row);
    }
    show(shopTab);
  };
  draw();
}

/** The Händelse: a picture, the story and the choices; everyone votes, the most votes wins and the clock picks the free choice. Returns the clock. */
export function renderEventWindow(host: PickHost, body: HTMLElement, run: RunSnap, me: string, vote: (i: number) => void): { fill: HTMLElement; text: HTMLElement } | null {
  const ev = run.event;
  const def = ev ? eventDef(ev.id) : undefined;
  if (!ev || !def) return null;
  const names = new Map(run.party.map((p) => [p.id, p.name]));
  body.append(h('div', { class: 'event-pic', 'aria-hidden': 'true' }, def.icon), h('p', { class: 'intro' }, EVENT_TEXT[ev.id] ?? ''), h('div', { class: 'purse-line' }, h('b', null, coin(run.purse)), ` ${RUN_UI.purse}`));
  if (run.finder && run.party.filter((p) => !p.bot).length > 1) {
    const player = client.world?.players[run.finder];
    const name = names.get(run.finder);
    if (name) body.append(h('div', { class: 'purse-line' },
      player ? h('img', { src: portraitUrl(player.appearance, player.outfit, 3), alt: '', style: { height: '36px', verticalAlign: 'middle' } }) : '🧭',
      fmt(RUN_UI.eventFinder, { name })));
  }
  const mine = ev.votes[me];
  const list = h('div', { class: 'event-choices' });
  def.choices.forEach((c, i) => {
    const [name, text] = EVENT_CHOICES[ev.id]?.[c.id] ?? [c.id, ''];
    const cost = ev.choices[i]?.cost ?? c.cost ?? 0;
    const poor = cost > run.purse;
    const benefit = whoOfEvent(c.outcome);
    const voters = Object.entries(ev.votes)
      .filter(([, v]) => v === i)
      .map(([pid]) => names.get(pid) ?? '');
    const el = h(
      'button',
      { class: `event-choice${mine === i ? ' mine' : ''}${poor ? ' poor' : ''}`, 'aria-pressed': String(mine === i), 'aria-label': `${name}. ${text}. ${cost ? fmt(RUN_UI.eventNeeds, { n: cost }) : RUN_UI.eventFree}${poor ? `. ${RUN_UI.tooPoor}` : ''}` },
      h('span', { class: 'key' }, String(i + 1)),
      h('span', { class: 'ic' }, c.icon),
      h('span', { class: 'nm' }, name),
      h('span', { class: 'tx' }, text),
      benefit ? h('span', { class: 'rc-tags' }, whoForTag(benefit), cost ? whoForTag('silver') : null) : null,
      h('span', { class: 'price' }, cost ? `${coin(cost)}${poor ? ` · ${RUN_UI.tooPoor}` : ''}` : RUN_UI.eventFree),
      h('span', { class: 'votes' }, voters.length ? voters.map((n) => h('span', { class: 'v' }, `✔ ${n}`)) : h('span', { class: 'none' }, '·')),
    );
    // (Skogen rör sig: the choice that starts a fight carries crossed swords and the word; the other is plainly free)
    if (c.outcome.some((o) => 'ambush' in o)) {
      el.classList.add('fight');
      el.querySelector('.price')?.replaceChildren(`⚔️ ${FIGHT_UI.fightChoice}`);
    }
    host.tap(el, () => vote(i));
    host.info(el, c.icon, name, text);
    list.append(el);
  });
  body.append(list);
  body.append(h('div', { class: 'hint' }, RUN_UI.eventDefault));
  const fill = h('i');
  const text = h('span');
  body.append(h('div', { class: 'offer-foot sticky' }, h('div', { class: 'timer' }, fill), text));
  return { fill, text };
}

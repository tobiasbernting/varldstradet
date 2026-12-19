import { fixedCrypt } from './astra/crypt.ts';
import { runClient } from '../run.ts';
import { castIdOf, heroPortraitUrl, npcPortraitUrl, paintedArt, paintedGear } from './painted.ts';
import { replayTips } from './hugin.ts';
import { HUGIN_T } from '@varldstradet/shared';
// All in-game menus as HTML overlays: ryggsäck, kista, gårdsbutik, sälj, snickra, garderob, emotes, namn.
import {
  A11Y_T,
  LOG_T,
  FILTER_NAMES,
  HELP,
  HOUSE_T,
  HOLME_T,
  DUNGEONS,
  DUNGEON_IDS,
  TROPHY_LEVEL_NAMES,
  RUN_PARTY_MAX,
  holmeKey,
  holmeTitle,
  houseTitle,
  isHomeKey,
  INVENTORY_FILTERS,
  NPCS,
  HOTBAR_SIZE,
  INVENTORY_SIZE,
  ITEMS,
  SPECIES_NAMES,
  T,
  LOOK_T,
  fmt,
  itemName,
  filterOf,
  itemMatches,
  normalizeQuery,
  type ClothingSlot,
  type ItemStack,
  type SlotRef,
  DAY_LENGTH_MS,
  isCallable,
  PETS,
  PET_T,
  ownedPetIds,
  noWeatherHere,
  talkNode,
  type Talk,
} from '@varldstradet/shared';
import {
  portraitUrl,
  getArt,
} from '@art/textures.ts';
import {
  EMOTE_GLYPH,
} from '@art/world.ts';
import {
  net,
} from '../net.js';
import {
  activeWorld,
  bus,
  client,
  myPlayer,
} from '../state.js';
import {
  clear,
  h,
  icon,
  onTap,
} from './dom.js';
import {
  slotEl,
} from './hud.js';

import {
  SFX,
} from '../sound.ts';
import {
  hasSagaQuests,
  sagaQuestRows,
} from './saga.ts';

/** A boss's name, from its trophy's ("Trofé: Draugkungen"). */
const bossName = (boss: string | null): string => (boss ? itemName(`trophy_${boss}`).replace(/^Trofé: /, '') : '');

export type MenuKind = 'inventory' | 'wardrobe' | 'emotes' | 'nameAnimal' | 'help' | 'npc' | 'kennel' | 'houses' | 'holmar' | 'holmeInvite' | 'hero' | 'memorial' | 'sagaHall' | 'budkavle';

const SEARCH_KINDS: readonly MenuKind[] = ['inventory'];

/** The parts of a search menu that outlive a rerender. */
interface SearchFrame {
  kind: MenuKind;
  panel: HTMLElement;
  body: HTMLElement;
  search: HTMLInputElement;
  /** Filter chips by filter id ('all' included). */
  chips: Map<string, HTMLElement>;
  clearBtn: HTMLButtonElement;
  /** Shop tab row (catalogue only). */
  tabs: HTMLElement | null;
  /** "No match" line between toolbar and body (backpack/chest). */
  hint: HTMLElement;
}
import { iconHtml } from './v2icons.ts';
import { equipment } from './astra/book.ts';
export class Menus {
  private modal: HTMLElement | null = null;
  private kind: MenuKind | null = null;
  private animalId: number | null = null;
  private npcId: string | null = null;
  /** The hero a holme window is about: who invited you, or whom you tapped. */
  private heroId: string | null = null;
  /** The boss a stone of Minnesstenarna is for. */
  private bossId: string | null = null;
  private picked: SlotRef | null = null;
  private wardrobeTab: ClothingSlot = 'hat';
  /** Villager conversation in progress (null: the greeting and quests). */
  private talk: Talk | null = null;
  /** What you said last, shown above the villager's answer. */
  private said = '';
  /** Search text and item filter shared by backpack/chest/shop/sell. Survives rerenders, cleared on close. */
  private query = '';
  private filter = 'all';
  /**
   * Backpack/chest/shop/sell keep one long-lived frame (header, search input, chips, tabs) per open();
   * only its body is rebuilt on search, filter and server updates, so the focused <input> is never
   * removed from the DOM (soft keyboards would dismiss, IME composition would be cancelled).
   */
  private frame: SearchFrame | null = null;
  onChange: (open: boolean) => void = () => {};

  constructor(private ui: HTMLElement) {
    bus.on('me', () => this.rerender());
    bus.on('open', (c) => {
      if (c.ui === 'nameAnimal') this.open('nameAnimal', c.id);
      else if (c.ui === 'kennel') this.open('kennel');
      else if (c.ui === 'saga' || c.ui === 'sagaClass' || c.ui === 'looks') return; // the saga's own windows (ui/saga.ts)
      else if (c.ui === 'seed' || c.ui === 'run') return; // the run's windows (ui/run.ts)
      else if (c.ui === 'npc' && NPCS[c.npc ?? '']?.area?.startsWith('zone:')) {
        // v2: the people out in the realms talk in Astra's painted sheet (ui/hearthhud.ts), not the old window
        document.dispatchEvent(new CustomEvent('vt:talk', { detail: c.npc }));
      } else if (c.ui === 'npc') {
        // Smed-Stina has lost her forge: she sends you to the wardrobe's sets (unless a saga quest of hers is waiting)
        if (c.npc === 'stina' && !hasSagaQuests('stina')) {
          document.dispatchEvent(new Event('vt:sets'));
          return;
        }
        this.npcId = c.npc ?? null;
        this.open('npc');
      } else if (c.ui === 'houses') this.open('houses');
      else if (c.ui === 'holmar') this.open('holmar');
      else if (c.ui === 'sagaHall') this.open('sagaHall');
      else if (c.ui === 'budkavle') this.open('budkavle');
      else if (c.ui === 'memorial' && c.from) {
        this.open('memorial');
        this.bossId = c.from;
        this.rerender();
      }
      else if (c.ui === 'holmeInvite' && c.from) {
        this.open('holmeInvite');
        this.heroId = c.from;
        this.rerender();
      }
    });
    // a tap on another hero in the town or on a holme (view.ts): visit their holme, or invite them home
    document.addEventListener('vt:hero', (e) => {
      const id = (e as CustomEvent<string>).detail;
      if (!id || this.isOpen()) return;
      this.open('hero');
      this.heroId = id;
      this.rerender();
    });
    bus.on('connection', (s) => {
      if (s !== 'open') this.close();
    });
  }

  isOpen(): boolean {
    return this.kind !== null;
  }

  /** Opens a villager's window straight into a conversation (Völvan's "Prata"). */
  talkTo(npcId: string): void {
    this.npcId = npcId;
    this.open('npc');
    this.say(npcId, 'start', '');
  }

  toggle(kind: MenuKind): void {
    if (this.kind === kind) this.close();
    else this.open(kind);
  }

  open(kind: MenuKind, id?: number): void {
    this.close();
    this.kind = kind;
    this.picked = null;
    this.query = '';
    this.filter = 'all';
    if (kind === 'nameAnimal') this.animalId = id ?? null;
    this.modal = h('div', { class: 'modal' });
    this.modal.addEventListener('pointerdown', (e) => {
      // only the plain windows close on a tap beside them (the wardrobe, kennel, houses, naming and talking hold choices)
      if (e.target === this.modal && (this.kind === 'inventory' || this.kind === 'emotes' || this.kind === 'help')) this.close();
    });
    this.ui.append(this.modal);
    this.rerender();
    this.onChange(true);
  }

  close(): void {
    if (!this.modal) return;
    this.modal.remove();
    this.modal = null;
    this.frame = null;
    this.kind = null;
    this.animalId = null;
    this.talk = null;
    this.said = '';
    this.query = '';
    this.filter = 'all';
    this.onChange(false);
  }

  private rerender(resetScroll = false): void {
    if (!this.modal || !this.kind) return;
    const me = myPlayer();
    if (!me) return;
    // Search menus keep their frame (and the focused input) and only rebuild the body.
    if (this.frame && this.frame.kind === this.kind && this.frame.panel.parentElement === this.modal) {
      this.renderBody(resetScroll);
      return;
    }
    this.frame = null;
    const scrollTop = resetScroll ? 0 : (this.modal.querySelector<HTMLElement>('.body')?.scrollTop ?? 0);
    clear(this.modal);
    const title = {
      inventory: 'Packning',
      wardrobe: `👕 ${T.wardrobe}`,
      emotes: '😊',
      nameAnimal: '🐾',
      help: `❓ ${T.help}`,
      kennel: `🐾 ${T.kennelTitle}`,
      houses: `🏠 ${HOUSE_T.whoseHouse}`,
      holmar: `🌈 ${HOLME_T.pickTitle}`,
      holmeInvite: '🏝️',
      hero: `🏝️ ${holmeTitle(client.world?.players[this.heroId ?? '']?.name ?? '')}`,
      memorial: `🪨 ${fmt(HOLME_T.memorialTitle, { boss: bossName(this.bossId) })}`,
      sagaHall: `🏛️ ${HOLME_T.hallTitle}`,
      budkavle: `🪄 ${HOLME_T.boardTitle}`,
      npc: this.npcId ? (NPCS[this.npcId]?.name ?? '') : '',
    }[this.kind];
    const closeBtn = h('button', { class: 'close' }, '✕');
    onTap(closeBtn, () => this.close());
    const head = h('h2', null, title, h('span', { class: 'spacer' }), closeBtn);
    const body = h('div', { class: 'body' });
    const panel = h('div', { class: 'panel' }, head, body);
    if (SEARCH_KINDS.includes(this.kind)) {
      this.frame = this.buildFrame(panel, body);
      this.modal.append(panel);
      this.renderBody(true);
      return;
    }
    switch (this.kind) {
      case 'houses':
        this.renderHouses(body);
        break;
      case 'holmar':
        this.renderHolmar(body);
        break;
      case 'holmeInvite':
      case 'hero':
        this.renderHeroHolme(body);
        break;
      case 'memorial':
        this.renderMemorial(body);
        break;
      case 'sagaHall':
        this.renderSagaHall(body);
        break;
      case 'budkavle':
        this.renderBudkavle(body);
        break;
      case 'wardrobe':
        this.renderWardrobe(panel, body);
        break;
      case 'emotes':
        this.renderEmotes(body);
        break;
      case 'nameAnimal':
        this.renderName(body);
        break;
      case 'help':
        this.renderHelp(panel, body);
        break;
      case 'npc':
        this.renderNpc(body);
        break;
      case 'kennel':
        this.renderKennel(body);
        break;
    }
    // (a window may close itself while it is drawn: the pet it names is gone)
    if (!this.modal) return;
    this.modal.append(panel);
    if (scrollTop) body.scrollTop = scrollTop;
  }

  // ---- search & filter toolbar (backpack, chest, shop, sell) ----

  private hasFilter(): boolean {
    return this.filter !== 'all' || normalizeQuery(this.query) !== '';
  }

  /** A stack passes the active filter chip and search text. */
  private stackMatches(itemId: string): boolean {
    return (this.filter === 'all' || filterOf(itemId) === this.filter) && itemMatches(itemId, this.query);
  }

  private searchInput(): HTMLInputElement {
    const input = h('input', { type: 'text', class: 'search', placeholder: T.search, 'aria-label': T.search, value: this.query, maxlength: '20', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search' });
    // keep the game's and the global shortcuts' hands off typed characters (same as renderName).
    // keyup must still reach the game, or a key held while clicking here would never be released.
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        input.blur();
        this.close();
      } else if (e.key === 'Enter') input.blur();
    });
    input.addEventListener('input', (e) => {
      this.query = input.value;
      if ((e as InputEvent).isComposing) return; // settled on compositionend
      this.renderBody(true);
    });
    input.addEventListener('compositionend', () => {
      this.query = input.value;
      this.renderBody(true);
    });
    return input;
  }

  /** A chip/clear button: acts on tap without stealing focus from the search input. */
  private chipButton(attrs: Record<string, unknown>, text: string, fn: () => void): HTMLButtonElement {
    const b = h('button', attrs, text);
    b.addEventListener('mousedown', (e) => e.preventDefault());
    onTap(b, fn);
    return b;
  }

  private buildFrame(panel: HTMLElement, body: HTMLElement): SearchFrame {
    const kind = this.kind!;
    const search = this.searchInput();
    const chips = new Map<string, HTMLElement>();
    const mk = (id: string, text: string, name: string) => {
      chips.set(
        id,
        this.chipButton({ class: 'chip', title: name, 'aria-label': name }, text, () => {
          this.filter = this.filter === id ? 'all' : id;
          this.renderBody(true);
        }),
      );
    };
    mk('all', T.filterAll, T.filterAll);
    for (const f of INVENTORY_FILTERS) mk(f.id, f.emoji, FILTER_NAMES[f.id] ?? f.id);
    // always present (disabled when empty) so the toolbar doesn't change width while typing
    const clearBtn = this.chipButton({ class: 'chip', title: T.paintClear, 'aria-label': T.paintClear, disabled: true }, '✕', () => {
      if (this.query === '') return;
      this.query = '';
      this.renderBody(true);
    });
    const hint = h('div', { class: 'hint' });
    panel.insertBefore(h('div', { class: 'toolbar' }, search, ...chips.values(), clearBtn, this.sortButton(T.sort)), body);
    const tabs: HTMLElement | null = null;
    return { kind, panel, body, search, chips, clearBtn, tabs, hint };
  }

  private sortButton(label: string): HTMLElement {
    const b = h('button', { class: 'alt', title: label }, `↕ ${label}`);
    onTap(b, () => {
      net.send({ t: 'sort' });
      this.picked = null;
    });
    return b;
  }

  /** Rebuild only what depends on state: chip highlight, tabs, hint and body. The input is never touched. */
  private renderBody(resetScroll = false): void {
    const f = this.frame;
    const me = myPlayer();
    if (!f || !this.modal || !me) return;
    const scrollTop = resetScroll ? 0 : f.body.scrollTop;
    if (f.search.value !== this.query) f.search.value = this.query;
    for (const [id, el] of f.chips) el.classList.toggle('on', this.filter === id);
    f.clearBtn.disabled = this.query === '';
    f.hint.remove();
    clear(f.body);
    if (f.kind === 'inventory') this.renderInventory(f);

    if (scrollTop) f.body.scrollTop = scrollTop;
  }

  /** The lobby's house door: your own house first, then everyone else's, each with its owner's portrait. */
  private renderHouses(body: HTMLElement): void {
    const me = myPlayer()!;
    const cards = h('div', { class: 'cards' });
    const card = (id: string, label: string, p: typeof me, own: boolean) => {
      const c = h('div', { class: `card${own ? ' last' : ''}`, title: label }, h('img', { class: 'portrait', src: heroPortraitUrl(p, 4) }), h('div', { class: 'nm' }, `${own ? '🏠 ' : ''}${label}`));
      onTap(c, () => {
        net.send({ t: 'house', a: 'enter', of: id });
        this.close();
      });
      cards.append(c);
    };
    card(me.id, HOUSE_T.myHouse, me, true);
    for (const p of Object.values(client.world?.players ?? {})) if (p.id !== me.id && !p.bot) card(p.id, houseTitle(p.name), p, false);
    body.append(cards);
  }

  // ---- holmar: Bifrost's picker, a hero's card, an invite ----

  /** At the end of Bifrost: home first, then every holme you may visit (the server opens this only when there is one). */
  private renderHolmar(body: HTMLElement): void {
    const me = myPlayer()!;
    const cards = h('div', { class: 'cards' });
    const card = (id: string, label: string, p: typeof me, sub: string) => {
      const c = h('div', { class: 'card', title: label }, h('img', { class: 'portrait', src: heroPortraitUrl(p, 4) }), h('div', { class: 'nm' }, label), sub ? h('div', { class: 'sub' }, sub) : null);
      onTap(c, () => {
        net.send({ t: 'holme', a: 'visit', of: id });
        this.close();
      });
      cards.append(c);
    };
    card(me.id, `🏠 ${HOLME_T.pickHome}`, me, '');
    const others = Object.values(client.world?.players ?? {})
      .filter((p) => p.id !== me.id && !p.bot && p.holmeGate !== 'invite')
      .sort((a, b) => +b.online - +a.online || a.name.localeCompare(b.name, 'sv'));
    for (const p of others) card(p.id, holmeTitle(p.name), p, p.online ? `🟢 ${HOLME_T.online}` : '');
    body.append(cards);
    if (!others.length) body.append(h('p', { class: 'hint' }, HOLME_T.pickEmpty));
  }

  /** Someone invited you home (Ja / Inte nu), or you tapped a hero (Hälsa på / Bjud hem). */
  private renderHeroHolme(body: HTMLElement): void {
    const me = myPlayer()!;
    const p = this.heroId ? client.world?.players[this.heroId] : undefined;
    if (!p) return;
    const face = h('div', { class: 'cards' }, h('div', { class: 'card', title: p.name }, h('img', { class: 'portrait', src: heroPortraitUrl(p, 4) }), h('div', { class: 'nm' }, p.name)));
    const button = (label: string, alt: boolean, go: () => void) => {
      const b = h('button', { type: 'button', class: alt ? 'alt' : 'gold' }, label);
      onTap(b, () => {
        go();
        this.close();
      });
      return b;
    };
    const visit = () => net.send({ t: 'holme', a: 'visit', of: p.id });
    if (this.kind === 'holmeInvite') {
      body.append(h('p', { class: 'intro' }, fmt(HOLME_T.invited, { name: p.name })), face, h('div', { class: 'actions' }, button(HOLME_T.notNow, true, () => {}), button(HOLME_T.yes, false, visit)));
      return;
    }
    const there = me.area === holmeKey(p.id);
    const actions = h('div', { class: 'actions' }, button(HOLME_T.invite, true, () => net.send({ t: 'holme', a: 'invite', to: p.id })));
    if (!there) actions.append(button(`${HOLME_T.visit}: ${holmeTitle(p.name)}`, false, visit));
    body.append(face, actions);
  }

  // ---- Minnesstenarna and Sagahallen (the town) ----

  /** A boss's stone: everyone who has beaten it, best trophy first; a tap visits their holme (when its gate is open). */
  private renderMemorial(body: HTMLElement): void {
    const me = myPlayer()!;
    const boss = this.bossId ?? '';
    const name = bossName(boss);
    const beat = Object.values(client.world?.players ?? {})
      .filter((p) => !p.bot && p.trophies?.[boss] !== undefined)
      .sort((a, b) => (b.trophies![boss] ?? 0) - (a.trophies![boss] ?? 0) || a.name.localeCompare(b.name, 'sv'));
    if (!beat.length) {
      body.append(h('p', { class: 'intro' }, fmt(HOLME_T.memorialNone, { boss: name })));
      return;
    }
    body.append(h('p', { class: 'intro' }, fmt(HOLME_T.memorialIntro, { boss: name })));
    const cards = h('div', { class: 'cards' });
    for (const p of beat) {
      const lv = TROPHY_LEVEL_NAMES[p.trophies![boss] ?? 0] ?? '';
      const c = h('div', { class: 'card', title: p.name }, h('img', { class: 'portrait', src: heroPortraitUrl(p, 4) }), h('div', { class: 'nm' }, p.name), h('div', { class: 'sub' }, `🏆 ${lv}`));
      if (p.id !== me.id && p.holmeGate !== 'invite')
        onTap(c, () => {
          net.send({ t: 'holme', a: 'visit', of: p.id });
          this.close();
        });
      cards.append(c);
    }
    body.append(cards);
  }

  /** Budkavlen: who is gathering a party at which root door (tap Gå dit to walk there), and the run under way. */
  private renderBudkavle(body: HTMLElement): void {
    const world = client.world;
    const inv = runClient.invitation;
    body.append(h('p', { class: 'intro' }, HOLME_T.boardIntro));
    const cards = h('div', { class: 'cards' });
    const starter = inv ? world?.players[inv.starter] : undefined;
    if (inv && starter) {
      const sub = fmt(HOLME_T.boardReady, { n: inv.ready.length + 1, max: RUN_PARTY_MAX });
      const c = h('div', { class: 'card' }, h('img', { class: 'portrait', src: heroPortraitUrl(starter, 4) }), h('div', { class: 'nm' }, fmt(HOLME_T.boardGathering, { name: starter.name, dungeon: DUNGEONS[inv.dungeon].name })), h('div', { class: 'sub' }, `${T.runLevelName[inv.level] ?? ''} · ${sub}`));
      if (inv.door && inv.starter !== client.me) {
        const go = h('button', { type: 'button', class: 'gold' }, `🚪 ${HOLME_T.boardGo}`);
        onTap(go, () => {
          net.send({ t: 'holme', a: 'door', dungeon: inv.dungeon });
          this.close();
        });
        c.append(go);
      }
      cards.append(c);
    }
    // every run under way (several parties may be out at once)
    for (const r of Object.values(runClient.runs)) {
      if (r.phase === 'ended') continue;
      const names = r.party.filter((p) => !p.bot).map((p) => p.name).join(', ');
      cards.append(h('div', { class: 'card' }, h('div', { class: 'nm' }, fmt(HOLME_T.boardRunning, { dungeon: DUNGEONS[r.boss].name })), h('div', { class: 'sub' }, names)));
    }
    if (!cards.childElementCount) body.append(h('p', { class: 'hint' }, HOLME_T.boardNone));
    else body.append(cards);
  }

  /** Sagahallen: the town's best time in every dungeon, and who ran it. */
  private renderSagaHall(body: HTMLElement): void {
    body.append(h('p', { class: 'intro' }, HOLME_T.hallIntro));
    const list = h('div', { class: 'hall' });
    const time = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
    for (const id of DUNGEON_IDS) {
      const best = client.world?.sagaBest?.[id];
      list.append(
        h('div', { class: `hall-row${best ? '' : ' none'}` }, h('b', null, DUNGEONS[id].name), h('span', null, best ? `⏱️ ${time(best.ms)} · ${best.names.join(', ')}` : '—')),
      );
    }
    body.append(list);
  }

  // ---- the kennel: one free first pet ----

  private renderKennel(body: HTMLElement): void {
    const me = myPlayer()!;
    const owned = ownedPetIds(me);
    const adopted = (me.stats.petAdopted ?? 0) > 0;
    if (!adopted) {
      body.append(h('p', { class: 'help-intro' }, T.kennelPick));
      const row = h('div', { class: 'kennel-row' });
      for (const [species, label, glyph] of [['dog', T.kennelDog, '🐶'], ['cat', T.kennelCat, '🐱']] as const) {
        const card = h('button', { class: 'kennel-card' }, h('span', { class: 'em' }, glyph), h('b', null, label));
        onTap(card, () => {
          net.send({ t: 'pet', a: 'adopt', species });
          this.close();
        });
        row.append(card);
      }
      body.append(row);
    }
    if (!owned.length) return;
    // the pets you have: tap one to bring it along (one at a time; it is the one chosen at the färdport too)
    body.append(h('p', { class: 'help-intro' }, adopted ? `${T.kennelOnce} ${PET_T.kennelSwap}` : PET_T.kennelSwap), h('div', { class: 'sect' }, `🐾 ${PET_T.kennelHave}`));
    const row = h('div', { class: 'kennel-row pets' });
    for (const id of owned) {
      const d = PETS[id]!;
      const mine = me.pets?.active === id;
      const name = me.pets?.owned[id]?.name || d.name;
      const card = h('button', { class: `kennel-card${mine ? ' sel' : ''}`, 'aria-pressed': String(mine), title: `${d.trickText}` }, h('span', { class: 'em' }, d.emoji), h('b', null, mine ? `✔ ${name}` : name), h('small', null, mine ? PET_T.chosen : PET_T.choose));
      onTap(card, () => {
        net.send({ t: 'pet', a: 'pick', id });
        this.close();
      });
      row.append(card);
    }
    body.append(row);
    const gear = h('button', { class: 'gold', type: 'button', style: { minHeight: '48px', marginTop: '10px' } }, `🧣 ${PET_T.gearTitle}`);
    onTap(gear, () => {
      this.close();
      document.dispatchEvent(new CustomEvent('vt:pet-gear'));
    });
    body.append(gear);
  }

  // ---- inventory & chest (tap one slot, then another to move) ----

  private renderInventory(f: SearchFrame): void {
    const { panel, body } = f;
    const me = myPlayer()!;
    const gear = h('button', { type: 'button' }, 'Byt utrustning');
    onTap(gear, () => {
      this.close();
      document.dispatchEvent(new Event('vt:kit'));
    });
    body.append(equipment(me, true), gear);
    const sameRef = (a: SlotRef, b: SlotRef) => a.slot === b.slot;
    const stackAt = (ref: SlotRef): ItemStack | null | undefined => me.inventory[ref.slot];
    const filtering = this.hasFilter();
    const dims = (s: ItemStack | null) => filtering && !!s && !this.stackMatches(s.item);
    const tap = (ref: SlotRef) => {
      if (!this.picked) {
        const s = stackAt(ref);
        if (!s || dims(s)) return;
        this.picked = ref;
      } else if (sameRef(this.picked, ref)) {
        this.picked = null;
      } else {
        net.send({ t: 'swap', a: this.picked, b: ref });
        this.picked = null;
      }
      this.rerender();
    };
    let anyMatch = false;
    const grid = (inv: (ItemStack | null)[], from: number, to: number, keys: boolean) => {
      const g = h('div', { class: 'grid' });
      for (let i = from; i < to; i++) {
        const ref: SlotRef = { slot: i };
        const s = inv[i] ?? null;
        if (s && !dims(s)) anyMatch = true;
        g.append(
          slotEl(s, {
            selected: me.selected === i,
            picked: !!this.picked && sameRef(this.picked, ref),
            dim: dims(s),
            key: keys ? String(i + 1) : undefined,
            onTap: () => tap(ref),
          }),
        );
      }
      return g;
    };
    const hint = f.hint;
    body.append(h('div', { class: 'hint' }, this.filter === 'all' ? T.inventory : `${T.inventory} · ${FILTER_NAMES[this.filter] ?? ''}`), grid(me.inventory, 0, HOTBAR_SIZE, true), grid(me.inventory, HOTBAR_SIZE, INVENTORY_SIZE, false));
    if (filtering && !anyMatch) {
      hint.textContent = T.noMatch;
      panel.insertBefore(hint, body);
    }
    const actions = h('div', { class: 'tabs' });
    const picked = this.picked ? stackAt(this.picked) : null;
    if (this.picked && picked) {
      actions.append(h('span', { class: 'picked-name' }, `${itemName(picked.item)}${picked.count > 1 ? ` × ${picked.count}` : ''}`));
    }
    if (this.picked && picked) {
      if (picked.item === 'svart_rotflisa') {
        const note = h('div', { class: 'trail-piece' }, 'Från Ylvas nät · Den blå ådern pekar mot Draugkryptan i nordväst.');
        note.insertAdjacentHTML('afterbegin', iconHtml(picked.item, 52));
        body.append(note);
      }
      const slot = this.picked.slot;
      const s = picked;
      const useBtn = h('button', { class: 'gold' }, fmt(T.hold, { item: itemName(s.item) }));
      onTap(useBtn, () => {
        me.selected = slot;
        net.send({ t: 'select', slot });
        this.picked = null;
        this.close();
      });
      actions.append(useBtn);
    } else if (!picked) actions.append(h('span', { class: 'hint' }, T.moveHint));
    body.append(actions);
  }

  // ---- catalogue ----

  // ---- pizzeria ----

  // ---- bus stop / train station ----
  // ---- sell ----

  // ---- craft ----

  // ---- wardrobe ----

  private renderWardrobe(panel: HTMLElement, body: HTMLElement): void {
    const me = myPlayer()!;
    const slots: ClothingSlot[] = ['hat', 'shirt', 'pants', 'shoes'];
    const names: Record<ClothingSlot, string> = { hat: T.tabHats, shirt: T.tabShirts, pants: T.tabPants, shoes: T.tabShoes };
    const tabs = h('div', { class: 'tabs' });
    for (const s of slots) {
      const b = h('button', { class: this.wardrobeTab === s ? 'on' : '' }, names[s]);
      onTap(b, () => {
        this.wardrobeTab = s;
        this.rerender();
      });
      tabs.append(b);
    }
    panel.insertBefore(tabs, body);
    const grid = h('div', { class: 'wardrobe-grid' });
    if (this.wardrobeTab === 'hat') {
      const none = h('div', { class: `slot${!me.outfit.hat ? ' selected' : ''}` }, '🚫');
      onTap(none, () => net.send({ t: 'equip', slot: 'hat', item: null }));
      grid.append(none);
    }
    for (const id of me.wardrobe) {
      const d = ITEMS[id];
      if (!d?.clothing || d.clothing.slot !== this.wardrobeTab) continue;
      const el = slotEl({ item: id, count: 1 }, { selected: me.outfit[this.wardrobeTab] === id, onTap: () => net.send({ t: 'equip', slot: this.wardrobeTab, item: id }) });
      grid.append(el);
    }
    const preview = paintedArt()?.stage(castIdOf(me), 160, paintedGear(me, me.saga?.cls)) ?? h('img', { class: 'portrait', src: portraitUrl(me.appearance, me.outfit, 4) });
    body.append(h('div', { style: { display: 'flex', gap: '2em', alignItems: 'flex-start' } }, preview, grid));
  }

  // ---- emotes ----

  private renderEmotes(body: HTMLElement): void {
    const grid = h('div', { class: 'emotes' });
    for (const e of T.emotes) {
      const b = h('button', { title: e }, EMOTE_GLYPH[e] ?? e);
      onTap(b, () => {
        net.send({ t: 'emote', id: e });
        this.close();
      });
      grid.append(b);
    }
    body.append(grid);
  }

  // ---- world map ----

  // ---- gårdsbok ----

  // ---- villager dialogue ----

  private renderNpc(body: HTMLElement): void {
    const npc = this.npcId ? NPCS[this.npcId] : undefined;
    if (!npc) {
      this.close();
      return;
    }
    const saga = hasSagaQuests(npc.id);
    if (this.talk) {
      this.renderTalk(body, npc.id, saga);
      return;
    }
    const greeting = npc.greeting[(client.day + npc.name.length) % npc.greeting.length]!;
    body.append(h('div', { class: 'npc-talk' }, h('img', { class: 'portrait', src: npcPortraitUrl(npc, 4) }), h('div', { class: 'bubble-text' }, greeting)));
    const chat = h('button', { class: 'gold' }, '💬 Prata!');
    onTap(chat, () => this.say(npc.id, 'start', ''));
    const sets = npc.id === 'stina' ? h('button', { class: 'alt' }, `👕 ${LOOK_T.title}`) : null;
    if (sets)
      onTap(sets, () => {
        this.close();
        document.dispatchEvent(new Event('vt:sets'));
      });
    body.append(h('div', { class: 'npc-actions' }, chat, sets));
    // the saga's quests (ui/saga.ts)
    if (saga) body.append(sagaQuestRows(npc.id));
  }

  // ---- conversations (2D game) ----

  private say(npcId: string, node: string, said: string): void {
    const me = myPlayer();
    if (!me) return;
    if (!node) {
      this.close();
      return;
    }
    const pets: { name: string; species: string }[] = [];
    for (const w of [client.world, ...Object.values(client.areas)])
      for (const a of Object.values(w?.animals ?? {})) if (a.owner === me.id && isCallable(a) && a.name) pets.push({ name: a.name, species: a.species });
    const outdoors = !noWeatherHere(me.area) && !isHomeKey(me.area);
    const weather = client.weather && outdoors ? client.weather.kind : null;
    this.talk = talkNode(npcId, node, { name: me.name, weather, dayFraction: client.timeMs / DAY_LENGTH_MS, season: client.season, pets, rnd: Math.random });
    this.said = said;
    SFX.talk();
    this.rerender();
  }

  private renderTalk(outer: HTMLElement, npcId: string, hasQuests: boolean): void {
    const npc = NPCS[npcId]!;
    const t = this.talk!;
    // a fixed width, so the window does not jump around between answers
    const body = h('div', { class: 'talk' });
    outer.append(body);
    if (this.said) body.append(h('div', { class: 'talk-said' }, `Du: ${this.said}`));
    body.append(h('div', { class: 'npc-talk' }, h('img', { class: 'portrait', src: npcPortraitUrl(npc, 4) }), h('div', { class: 'bubble-text' }, t.say)));
    const opts = h('div', { class: 'talk-opts' });
    for (const o of t.options) {
      const b = h('button', { class: o.go === '' || o.go === 'bye' ? 'bye' : '' }, o.text);
      onTap(b, () => this.say(npcId, o.go, o.text));
      opts.append(b);
    }
    body.append(opts);
    if (hasQuests) {
      let back: HTMLElement | null = null;
      if (hasQuests) {
        back = h('button', { class: 'alt' }, '📜 Uppdrag');
        onTap(back, () => {
          this.talk = null;
          this.said = '';
          this.rerender();
        });
      }
      body.append(h('div', { class: 'npc-actions', style: { marginTop: 'calc(2 * var(--u))' } }, back));
    }
  }

  // ---- help ----

  private helpTopic = 'lobby';

  private helpText(text: string): string {
    if (text.includes('Börja med att prata med Völvan')) return 'Gå till Ylva vid nätet i Midgård. Tryck på Prata med Ylva och välj Jag hjälper dig.';
    if (text.includes('Välj din väg vid Kämpastenen')) return 'Din klass är permanent. Vill du prova en annan? Välj Byt hjälte i Meny och skapa en ny hjälte.';
    if (text.startsWith('Uppe till höger finns 2 knappar')) return 'Öppna Uppdrag för att följa ett spår. N visar eller döljer minikartan. M öppnar Karta.';
    return text.replaceAll('ryggsäcken', 'Packning').replace(/\{name:(\w+)\}/g, (_, id: string) => itemName(id));
  }

  private helpIcon(ref: string | undefined): HTMLElement {
    if (!ref) return h('span', { class: 'help-icon' });
    if (ref.startsWith('emoji:')) return h('span', { class: 'help-icon emoji' }, ref.slice(6));
    const [name, frame] = ref.split(':') as [string, string | undefined];
    const url = getArt().iconUrl[ref] ?? getArt().objects[name]?.frames[Number(frame ?? 0)]?.dataUrl();
    return url ? h('span', { class: 'help-icon' }, icon(url)) : h('span', { class: 'help-icon' });
  }

  private renderHelp(panel: HTMLElement, body: HTMLElement): void {
    const touch = document.body.classList.contains('touch');
    const tabs = h('div', { class: 'tabs' });
    const topics = HELP;
    for (const t of topics) {
      const b = h('button', { class: this.helpTopic === t.id ? 'on' : '' }, `${t.emoji} ${t.title}`);
      onTap(b, () => {
        this.helpTopic = t.id;
        this.rerender();
      });
      tabs.append(b);
    }
    // Inställningar (text size, colours, motion, reading aloud) are one tap away from the help
    const settings = h('button', { class: 'alt' }, `⚙️ ${A11Y_T.settings}`);
    onTap(settings, () => document.dispatchEvent(new Event('vt:settings')));
    tabs.append(settings);
    const logBtn = h('button', { class: 'alt' }, `📜 ${LOG_T.title}`);
    onTap(logBtn, () => document.dispatchEvent(new Event('vt:log')));
    tabs.append(logBtn);
    panel.insertBefore(tabs, body);
    const topic = topics.find((t) => t.id === this.helpTopic) ?? topics[0]!;
    if (fixedCrypt(myPlayer(), activeWorld())) {
      body.append(h('p', { class: 'help-intro' }, 'Draugkryptan har en fast karta. Öppna Karta för att se var du är, utgången och din senaste vilosten. Gå tillbaka till den blå portalen i sydväst. Välj Gå ut till Midgård eller tryck E intill portalen.'));
    }
    if (topic.id === 'lobby')
      body.append(
        h('p', { class: 'help-intro' }, 'Börja i Midgård. Öppna Uppdrag med J. Välj ett uppdrag och tryck på Följ uppdrag. Under Meny kan du vila eller byta hjälte.'),
      );
    else if (topic.intro) body.append(h('p', { class: 'help-intro' }, topic.intro));
    const list = h('ol', { class: 'help-steps' });
    for (const step of topic.steps) {
      if (step.only === 'touch' && !touch) continue;
      if (step.only === 'desktop' && touch) continue;
      list.append(h('li', null, this.helpIcon(step.icon), h('span', null, this.helpText(step.text))));
    }
    body.append(list);
    const replay = h('button', { type: 'button', class: 'alt' }, HUGIN_T.replay);
    onTap(replay, () => { replayTips(); replay.disabled = true; replay.textContent = HUGIN_T.replayReady; });
    body.append(replay);
  }

  // ---- animal name ----

  private renderName(body: HTMLElement): void {
    const a = this.animalId !== null ? activeWorld()?.animals[this.animalId] : undefined;
    if (!a) {
      this.close();
      return;
    }
    const input = h('input', { type: 'text', maxlength: '14', value: a.name, autocomplete: 'off' });
    const ok = h('button', { class: 'gold' }, T.ok);
    const submit = () => {
      const name = input.value.trim();
      if (name && this.animalId !== null) net.send({ t: 'nameAnimal', id: this.animalId, name });
      this.close();
    };
    onTap(ok, submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
      e.stopPropagation();
    });
    body.append(h('p', null, fmt(T.nameAnimal, { species: SPECIES_NAMES[a.species] ?? a.species })), input, h('div', { class: 'tabs' }, ok));
    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }
}

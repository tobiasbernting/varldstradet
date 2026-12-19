import { spellPicture } from './spellpicture.ts';
// Färderna (runs) as HTML over the game: the arch window where a run is chosen and started, the HUD of a run (the road
// rail, the clock, the Sagoandar, the runor you hold, the vote on the way on), the three cards of a runa, the map of the
// route, the summary of a run that ended and the sagaträd. The windows are `.modal`s like everybody else's, so the touch
// screen, the keys and the gamepad (ui/gamepad.ts) all work in them. The fight itself (spell bar, party frames, boss bar,
// telegraphs) is the saga's HUD (ui/saga.ts) and is not repeated here.
import { heroPortraitUrl } from './painted.ts';
import { BOSS_POWERS, DISH_NAMES, DISH_TEXT, DUNGEON_WEAK, ELEMENT_ICONS, ELEMENT_NAMES, POWER_NAMES, POWER_TEXT, dishDef, ownedPowers } from '@varldstradet/shared';
import {
  DUNGEONS,
  DUNGEON_IDS,
  RUN_JOIN_RADIUS,
  RUN_LEVEL_IDS,
  RUN_LEVEL_DEFAULT,
  AFFIX_IDS,
  MODIFIER_ICON,
  MODIFIER_SEEDS,
  MODIFIER_NAMES,
  MODIFIER_TEXT,
  SPELLS,
  T,
  runPickMs,
  isRunKey,
  type RunLevel,
  RUN_PARTY_MAX,
  EVENT_NAMES,
  RUN_T,
  RUN_UI,
  seedsFromSilver,
  LOG_T,
  SEED_TREE,
  STOP_NAMES,
  STOP_WORDS,
  TILE,
  TREE_STAGES,
  BRANCH_NAMES,
  TREE_TEXT,
  chapterBoss,
  PATH_TEXT,
  pathsOf,
  companionClass,
  fmt,
  fmtDuration,
  itemName,
  newRunSave,
  parseRunLevel,
  plantError,
  runa,
  runaName,
  runnableDungeons,
  treeName,
  CLASSES,
  type ClassId,
  type DungeonId,
  type NodeKind,
  type PlayerState,
  type RouteNodeSnap,
  type RunSnap,
  type TreeNode,
} from '@varldstradet/shared';
import { CLASS_IDS, LOOK_T, PETS, PET_T, activePet, ownedPetIds, setsOf, nextLookSets, signatureFor, SIGNATURE_AFTER, readProgress, ownsLook, setComplete } from '@varldstradet/shared';
import { COMBO_TEXT, FIGHT_UI, PIP_TEXT, ROOT_DOOR_REACH, isDungeonId, rootDoorNear, rootDoorSpot } from '@varldstradet/shared';
import { SAGA_SFX } from '../sagasfx.ts';
import { lookSummary } from './looks.ts';
import { net } from '../net.ts';
import { KIND_COLOR, KIND_ICON, myRun, offerLeft, pickLeft, routeLeft, runClient, runElapsed } from '../run.ts';
import { confirmPurchase, renderEventWindow, renderShopWindow } from './runshop.ts';
import { pathIcon, pathName, pathTimeText, renderHoldWindow, renderOfferWindow, renderPathWindow, renderRestWindow } from './runpick.ts';
import { SFX } from '../sound.ts';
import { bus, client, myPlayer } from '../state.ts';
import { clear, h, onTap } from './dom.ts';
import { announce } from './access.ts';
import { centerColumn, say } from './lane.ts';
import { cards } from './info.ts';
import type { Info } from './info.ts';
import { itemIcon } from './saga.ts';

export type { Info } from './info.ts';
import { treasureGoal } from './treasure.ts';
import { dungeonOfPiece, lookPiece } from '@varldstradet/shared';
import './run.css';
import './fardporten.css';
import { arrowFocus, heroSize, petFigure, portalSize, portalUrl, stageScale } from './fardporten.ts';
import './loot.css';
import './vote.css';

/** One picture for each chapter's dungeon. */
const DUNGEON_ICON: Record<DungeonId, string> = { draug: '💀', frost: '❄️', surt: '🔥', hel: '👻', dvarg: '⛏️', orm: '🐍', alv: '🧚', fenrir: '🐺', loke: '🌈' };
/** What a sagaträd node's first effect looks like as a picture. */
const EFFECT_ICON: Record<string, string> = {
  power: '✨', hp: '❤️', crit: '🎯', armor: '🛡️', potion: '🧪', cd: '⚡', rest: '🪨', down: '🌄', reroll: '🎲', heal: '💚', companion: '🤝', seeds: '🌱', slots: '🍞', food: '🥧', animal: '🐾', potions: '🧪', coins: '🪙', bossSeeds: '👑',
};
const BRANCH_ICON: Record<string, string> = { hjalte: '⚔️', gemenskap: '🤝', gard: '🌾' };
const BRANCHES = ['hjalte', 'gemenskap', 'gard'] as const;
const ROWS = 10;

type FardPick = 'dungeon' | 'level' | 'class' | 'pet' | 'dish' | 'power' | 'helper';
type Win = 'fard' | 'offer' | 'path' | 'rest' | 'shop' | 'event' | 'map' | 'tree' | 'summary' | 'runor' | 'leave';

const NS = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** An icon from the shared tables ('emoji:🔥') as text. */
const ico = (s: string | undefined): string => (s ?? '').replace(/^emoji:/, '');
/** A level as the windows show it: the shared names, icons and blurbs (T.runLevelName, T.runLevelIcon, T.runLevelBlurb). */
const levelInfo = (level: number): { level: number; name: string; icon: string; blurb: string } => ({ level, name: T.runLevelName[level] ?? String(level), icon: ico(T.runLevelIcon[level]) || '⚔️', blurb: T.runLevelBlurb[level] ?? '' });
const ms = (v: number): string => fmtDuration(Math.max(0, v));
const dungeonName = (id: DungeonId | undefined): string => (id ? DUNGEONS[id].name : '');

/**
 * The family members the arch would take along: standing near it, on the farm, with a class. In the town, standing at
 * the chosen dungeon's root door counts as the arch, and those at that door are the party (meeting by place).
 */
function atArch(dungeon?: DungeonId | null): { me: PlayerState | undefined; party: PlayerState[]; extra: PlayerState[]; near: boolean } {
  const farm = client.world;
  const me = myPlayer();
  const door = farm && me && dungeon && me.area === 'farm' && rootDoorNear(farm, me.x, me.y) === dungeon ? rootDoorSpot(farm, dungeon) : undefined;
  const arch = farm ? Object.values(farm.objects).find((o) => o.kind === 'fardport') : undefined;
  if (!farm || !me || (!arch && !door)) return { me, party: me ? [me] : [], extra: [], near: false };
  const ax = door ? door.x * TILE : (arch!.x + 1.5) * TILE;
  const ay = door ? door.y * TILE : (arch!.y + 1) * TILE;
  const reach = door ? ROOT_DOOR_REACH : RUN_JOIN_RADIUS;
  const at = (p: PlayerState): number => {
    const s = p.id === client.me ? p : (client.snaps.players.get(p.id) ?? p);
    return Math.hypot(s.x - ax, s.y - ay) / TILE;
  };
  const near = me.area === 'farm' && at(me) <= reach;
  const others = Object.values(farm.players)
    .filter((q) => q.id !== me.id && !q.bot && q.online && q.area === 'farm' && !!q.saga?.cls && at(q) <= reach)
    .sort((a, b) => a.name.localeCompare(b.name));
  return { me, party: [me, ...others.slice(0, RUN_PARTY_MAX - 1)], extra: others.slice(RUN_PARTY_MAX - 1), near };
}

function replaySummary(run: RunSnap, detailed: boolean): string {
  const modifiers = run.modifiers.filter((id) => !AFFIX_IDS.includes(id));
  if (!modifiers.length) return '';
  const rules = modifiers.map((id) => detailed ? MODIFIER_TEXT[id] : MODIFIER_NAMES[id]).join(' · ');
  return fmt(RUN_UI.replayActive, { rules, bonus: Math.round(modifiers.length * MODIFIER_SEEDS * 100) });
}

export class RunUi {
  /** Called when a window of the run opens or closes (the game stops reading keys and taps meanwhile). */
  onChange: (open: boolean) => void = () => {};

  private modal: HTMLElement | null = null;
  private win: Win | null = null;
  // the arch window's choices
  private dungeon: DungeonId | null = null;
  private level: number = 1;
  private showSaga = false;
  private dismissedInvitation = '';
  private invitation: Extract<import('@varldstradet/shared').Change, { t: 'run'; ev: 'invitation' }>['invitation'] = null;
  private lookCls: ClassId | null = null;
  private companion = true;
  private fardSig = '';
  /** The focused picker of the arch (plan 5.4), or null for the main view; `focusKind` is the icon that gets the focus back. */
  private picker: FardPick | null = null;
  private focusKind: FardPick | null = null;
  // the tree window's choice
  private treePick: string | null = null;
  /** The offer the cards were last opened for (a new offer opens them again). */
  private offerSeen = '';
  private wasIn = false;
  /** The server sent my summary (a player who goes home alone gets none: the window makes one from what it knew). */
  private gotEnded = true;
  private leaving = false;
  private leaveMs = 0;

  // the HUD of a run
  private bar = h('div', { class: 'run-bar' });
  private clockEl = h('span', { class: 'clock' }, '0:00');
  private clockFill = h('i');
  private vote = h('div', { class: 'run-vote' });
  private voteLeftEl: HTMLElement | null = null;
  private cardsBtn = h('button', { class: 'run-cards-btn' });
  private runorStrip = h('button', { class: 'run-runor', 'aria-label': RUN_UI.runorHeld });
  private note = h('div', { class: 'run-note' });
  private seenStop = '';
  private reopenWin: Win = 'offer';
  private offerBars: { fill: HTMLElement; text: HTMLElement } | null = null;

  // explaining things, focus and the screen reader
  // (the info card itself is ui/info.ts: the same card for the whole game)
  private get infoMode(): boolean {
    return cards.mode;
  }
  private set infoMode(v: boolean) {
    cards.setMode(v);
  }
  private opener: HTMLElement | null = null;
  private fresh = false;
  private live = h('div', { class: 'run-live', role: 'status', 'aria-live': 'polite' });
  private announced = '';

  constructor(
    private ui: HTMLElement,
    hudRoot: HTMLElement,
  ) {
    hudRoot.append(this.bar, this.runorStrip, this.live);
    // the vote, the button that brings a window back and the note hang in the column under the message lane
    centerColumn(hudRoot).append(this.vote, this.cardsBtn, this.note);
    this.bar.hidden = this.vote.hidden = this.cardsBtn.hidden = this.runorStrip.hidden = this.note.hidden = true;
    cards.onMode(() => {
      if (!this.win && myRun()) this.sync();
    });
    this.tap(this.cardsBtn, () => this.open(this.reopenWin));
    this.tap(this.runorStrip, () => this.open('runor'));
    // the map of the road (the HUD's 🗺️ at the top right) and going home (the menu, ui/hudmenu.ts)
    document.addEventListener('vt:runmap', () => myRun() && (this.win === 'map' ? this.close() : this.open('map')));
    document.addEventListener('vt:runleave', () => myRun() && this.open('leave'));
    this.info(this.runorStrip, '🎴', RUN_UI.runorHeld, RUN_UI.infoRunor);

    bus.on('open', (c) => {
      if (c.ui === 'run') {
        // from a root door: its dungeon is the one chosen
        if (c.from && isDungeonId(c.from)) this.dungeon = c.from;
        this.open('fard');
      }
      else if (c.ui === 'seed') this.open('tree');
    });
    bus.on('change', (c) => {
      if (c.t === 'run') this.fromRun(c);
      else if (c.t === 'seed') {
        if (this.win === 'tree' || this.win === 'fard') this.render();
      }
    });
    bus.on('toast', (text) => {
      if (this.win === 'fard') this.hint(text, 6000);
    });
    bus.on('welcome', () => {
      // a reload in the middle of a run: the server puts us back in the stop (rejoinRun) and sends the run; asking makes sure
      net.send({ t: 'run', a: 'state' });
      net.send({ t: 'seed', a: 'state' });
      this.wasIn = false;
      this.sync();
    });
    bus.on('me', () => {
      if (this.win === 'fard' || this.win === 'tree') this.render();
    });
    // Runmärken: the medal of the stop just cleared, big for a moment, with its own sound
    bus.on('medal', (m) => {
      const el = h('div', { class: `medal-pop m${m}`, role: 'img', 'aria-label': fmt(RUN_T.medal, { icon: '', medal: RUN_T.medalNames[m] ?? '' }).trim() }, h('span', { class: 'ic' }, RUN_T.medalIcons[m] ?? '🏅'), h('b', null, RUN_T.medalNames[m] ?? ''));
      document.getElementById('ui')?.append(el);
      SAGA_SFX.medal(m);
      window.setTimeout(() => el.remove(), 2600);
    });
    bus.on('state', () => {
      if (this.win !== 'fard') return;
      const sig = this.archSig();
      if (sig !== this.fardSig) this.render();
    });
    bus.on('area', () => this.sync());
    bus.on('connection', (s) => {
      if (s !== 'open') this.close(true);
    });
    const tick = (): void => {
      this.tick();
      setTimeout(tick, 250);
    };
    tick();
  }

  isOpen(): boolean {
    return this.modal !== null;
  }

  /** Keys while a window of the run is open; K opens the map of the route in a run. True if used. */
  key(e: KeyboardEvent): boolean {
    if (this.modal) {
      // while a window of the run is up the spell keys do nothing
      if (e.key === 'Tab') {
        // the focus stays inside the window
        e.preventDefault();
        const list = this.focusables();
        if (list.length) {
          const at = list.indexOf(document.activeElement as HTMLElement);
          list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]!.focus();
        }
      } else if (e.key === 'Escape') {
        // one Escape closes an open picker of the arch together with the info card a focused card shows
        const had = cards.shown;
        if (had) this.hideInfo();
        if (this.win === 'fard' && this.picker) this.close();
        else if (!had) this.close();
      } else if (this.win === 'fard' && arrowFocus(e, this.focusables().filter((el) => !el.classList.contains('close') && !el.classList.contains('explain')))) {
        // the arrows walk the icon row or the cards of a picker
      } else if (this.win === 'offer' && runClient.offer) {
        if (/^[1-3]$/.test(e.key)) this.pick(Number(e.key) - 1);
        else if (e.key === 'r' || e.key === 'R') this.reroll();
      } else if (this.win === 'event' && /^[1-3]$/.test(e.key)) {
        const n = Number(e.key) - 1;
        if (myRun()?.event?.choices[n]) this.voteEvent(n);
      } else if (this.win === 'shop' && /^[1-3]$/.test(e.key)) {
        // the number on a card of the shelf buys it
        const n = Number(e.key) - 1;
        if (myRun()?.shop?.slots[client.me]?.[n]) this.buy('runa', n);
      } else if (this.win === 'path' && /^[1-3]$/.test(e.key)) {
        const cls = myPlayer()?.saga?.cls;
        const list = cls ? pathsOf(cls) : [];
        const path = list[Number(e.key) - 1];
        if (path) this.choosePath(path.id);
      }
      return true;
    }
    if ((e.key === 'k' || e.key === 'K') && myRun()) {
      this.open('map');
      return true;
    }
    return false;
  }

  // ---- explaining things, focus, the screen reader ----

  /** A tap: explains the thing instead of using it while the ? button is on, and is ignored right after a long press. */
  private tap(el: HTMLElement, fn: (ev: Event) => void): void {
    cards.tap(el, fn);
  }

  /** Marks a thing as explainable: an icon, a name and one short sentence. */
  private info<E extends HTMLElement>(el: E, icon: string, name: string, text: string): E {
    return cards.info(el, icon, name, text);
  }

  private showInfo(el: HTMLElement): void {
    cards.show(el);
  }

  private hideInfo(): void {
    cards.hide();
  }

  /** A line for screen readers (and a quiet one for everybody: it sits out of sight). */
  private say(text: string): void {
    if (text === this.announced) return;
    this.announced = text;
    this.live.textContent = text;
    announce(text);
  }

  private focusables(): HTMLElement[] {
    return this.modal ? [...this.modal.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')].filter((e) => e.offsetParent !== null) : [];
  }

  // ---- reacting to the server ----

  private fromRun(c: Extract<import('@varldstradet/shared').Change, { t: 'run' }>): void {
    if (c.ev === 'invitation') {
      this.invitation = c.invitation;
      if (c.invitation?.eligible.includes(client.me) && c.invitation.starter !== client.me && c.invitation.id !== this.dismissedInvitation && !this.win && !myRun()) this.open('fard');
      else if (this.win === 'fard') this.render();
      return;
    }
    if (c.ev === 'gillet') {
      // the dishes of the next run are known (or my choice was taken): the arch window shows them
      if (this.win === 'fard') this.render();
      return;
    }
    if (c.ev === 'state') {
      const run = myRun();
      this.logRun(run);
      const was = this.wasIn;
      this.wasIn = !!run;
      if (run && !was) {
        // we are in a run now (started, hung on, or came back after a reload)
        if (this.win === 'fard') this.close(true);
        this.gotEnded = false;
        this.leaving = false;
        const summary = replaySummary(run, false);
        if (summary) say(summary, { kind: 'run', icon: '🎲', priority: 'tip' });
      }
      if (!run && was && !this.gotEnded && this.leaving) setTimeout(() => this.leaveSummary(), 600);
      if (!run && this.win && ['offer', 'path', 'rest', 'shop', 'event', 'map', 'runor', 'leave'].includes(this.win)) this.close(true);
      // everyone chooses a path after the Mellanboss: the window opens by itself and goes when the choosing is over
      if (run?.phase === 'path' && this.win !== 'path') this.open('path');
      else if (this.win === 'path' && run?.phase !== 'path') this.close(true);
      else if (this.win === 'path') this.render();
      this.autoOpen(run);
      if (this.win === 'fard' || this.win === 'map' || this.win === 'shop' || this.win === 'rest') this.render();
      this.sync();
    } else if (c.ev === 'offer') {
      const o = runClient.offer;
      if (!o || !myRun()) {
        if (this.win === 'offer') this.close(true);
        this.sync();
        return;
      }
      const sig = `${o.node}:${o.cards.join(',')}`;
      if (sig !== this.offerSeen) {
        this.offerSeen = sig;
        this.open('offer');
      } else if (this.win === 'offer') this.render();
      this.sync();
    } else if (c.ev === 'ended' && c.to === client.me) {
      this.offerSeen = '';
      this.gotEnded = true;
      this.open('summary');
      SFX.talk();
    }
  }

  /** Lines for the log that the server does not send as messages: where the vote led, and what the others got. */
  private logNode = -1;
  private logHold: Record<string, string[]> | null = null;
  private logWon = false;

  private logRun(run: RunSnap | null): void {
    if (!run) {
      this.logNode = -1;
      this.logHold = null;
      this.logWon = false;
      return;
    }
    if (this.logNode >= 0 && run.node !== this.logNode) {
      const kind = run.kind;
      say(fmt(LOG_T.nextStop, { stop: STOP_NAMES[kind] ?? '', n: run.row, max: ROWS }), { kind: 'run', icon: KIND_ICON[kind], show: false, announce: false });
    }
    this.logNode = run.node;
    const hold = Object.fromEntries(Object.entries(run.hold).map(([id, hs]) => [id, hs.map((x) => x.id)]));
    if (this.logHold) {
      for (const p of run.party) {
        if (p.id === client.me) continue;
        const before = this.logHold[p.id] ?? [];
        for (const id of hold[p.id] ?? []) if (!before.includes(id)) say(fmt(LOG_T.gotRuna, { name: p.name, runa: runaName(id) }), { kind: 'run', icon: runa(id)?.icon ?? '🎴', who: p.name, show: false, announce: false });
      }
    }
    this.logHold = hold;
    if (run.phase === 'victory' && !this.logWon) {
      this.logWon = true;
      say(RUN_UI.victory, { kind: 'run', icon: '🏆', show: false, announce: false });
    }
  }

  // ---- the HUD ----

  /** Draws the HUD from the state: shown only while I am in a run. */
  private sync(): void {
    const run = myRun();
    // (the run's area counts at once, before its first state arrives: no flash of the farm's buttons)
    document.body.classList.toggle('in-run', !!run || isRunKey(myPlayer()?.area));
    document.body.classList.toggle('run-route', run?.phase === 'route');
    if (!run) {
      this.bar.hidden = this.vote.hidden = this.cardsBtn.hidden = this.runorStrip.hidden = this.note.hidden = true;
      return;
    }
    this.renderBar(run);
    const cur = run.route.find((n) => n.id === run.node);
    this.say(run.phase === 'route' ? RUN_UI.ann.vote : run.phase === 'pick' ? RUN_UI.ann.offer : run.phase === 'path' ? RUN_UI.ann.path : fmt(RUN_UI.ann.stop, { name: cur ? (STOP_NAMES[cur.kind] ?? '') : '' }));
    this.renderVote(run);
    this.renderRunor(run);
    const offer = runClient.offer;
    // one button brings back the window the stop is about: my cards, the Vilosten's choice or the Köpman
    const reopen: { win: Win; label: string } | null = offer && run.phase === 'pick' && this.win !== 'offer' ? { win: 'offer', label: `🎴 ${RUN_UI.cardsReopen}` } : run.shop && run.kind === 'shop' && this.win !== 'shop' && run.phase !== 'pick' ? { win: 'shop', label: `🪙 ${RUN_UI.shopOpen}` } : (run.restChoice ?? []).includes(client.me) && this.win !== 'rest' && run.phase !== 'pick' ? { win: 'rest', label: `💚 ${RUN_UI.restReopen}` } : null;
    this.reopenWin = reopen?.win ?? 'offer';
    this.cardsBtn.hidden = !reopen;
    if (reopen) {
      clear(this.cardsBtn);
      this.cardsBtn.append(reopen.label);
    }
    this.note.hidden = run.phase !== 'victory';
    this.note.textContent = run.phase === 'victory' ? `🏆 ${RUN_UI.victory}` : '';
  }

  /**
   * The top left of a run is ONE chip: where we are ("Flock · Steg 1 av 10"). A tap, Enter or Space opens the map of the road. What
   * the ten-step strip, the clock and the number chips said is in that map's "run details" (renderMap); the shop and the events show
   * the silver themselves (ui/runshop.ts).
   */
  private renderBar(run: RunSnap): void {
    const lvl = levelInfo(run.level);
    const cur = run.route.find((n) => n.id === run.node);
    clear(this.bar);
    this.bar.hidden = false;
    const myPath = run.paths[client.me];
    const affixList = run.modifiers.filter((m) => AFFIX_IDS.includes(m));
    const stopWord = cur ? STOP_WORDS[cur.kind] : '';
    const stepWord = fmt(RUN_UI.step, { n: run.row, max: ROWS });
    // the stop's card also says what the run's details say: the difficulty, the path, the weakness and the special rules
    const weak = run.weak ? fmt(FIGHT_UI.weakAt, { element: ELEMENT_NAMES[run.weak] ?? run.weak }) : '';
    const more = [`${lvl.name}.`, myPath ? `${pathName(myPath)}.` : '', weak ? `${weak}.` : '', ...affixList.map((m) => `${MODIFIER_NAMES[m] ?? m}.`)].filter(Boolean).join(' ');
    const stop = h(
      'button',
      { class: 'chip-btn stop', type: 'button', 'aria-label': `${stopWord} · ${stepWord}. ${RUN_UI.stepOpen}`, 'aria-haspopup': 'dialog' },
      h('span', { class: 'ic', 'aria-hidden': 'true' }, cur ? KIND_ICON[cur.kind] : '🧭'),
      h('span', { class: 'lb' }, stopWord),
      h('span', { class: 'st' }, ` · ${stepWord}`),
      h('span', { class: 'st-s' }, ` · ${run.row}/${ROWS}`),
    );
    // (cards.tap: with "Förklara" on a tap explains the stop instead of opening the map)
    this.tap(stop, () => document.dispatchEvent(new Event('vt:runmap')));
    this.info(stop, cur ? KIND_ICON[cur.kind] : '🧭', cur ? (STOP_NAMES[cur.kind] ?? '') : '', `${cur ? RUN_UI.kinds[cur.kind] : ''} ${RUN_UI.infoStep} ${more}`);
    this.bar.append(stop);
  }

  /** The small pictures of what a hero brings on the next run: the dish (the first one when none is chosen) and the boss power. */
  private brings(p: PlayerState): HTMLElement | null {
    const dishes = runClient.dishes;
    const dish = dishes.length ? dishDef(dishes.includes(p.runPrefs?.dish ?? '') ? p.runPrefs!.dish! : dishes[0]!) : undefined;
    const owned = ownedPowers(p);
    const want = p.runPrefs?.power;
    const power = want === null ? undefined : owned.includes(want as DungeonId) ? (want as DungeonId) : owned[owned.length - 1];
    if (!dish && !power) return null;
    const words = [dish ? (DISH_NAMES[dish.id] ?? '') : '', power ? (POWER_NAMES[power] ?? '') : ''].filter(Boolean).join(', ');
    return h('span', { class: 'brings', role: 'img', 'aria-label': words, title: words }, dish?.icon ?? '', power ? BOSS_POWERS[power].icon : '');
  }

  /** The run clock lives in the map's run details now: this keeps it ticking while that window is open (the elements are free-floating otherwise). */
  private tickClock(run: RunSnap): void {
    const t = runElapsed();
    this.clockEl.textContent = ms(t);
    this.clockFill.style.width = `${Math.min(100, (t / run.max) * 100)}%`;
    this.clockEl.closest('.detail')?.classList.toggle('late', t > run.max);
  }

  private renderRunor(run: RunSnap): void {
    clear(this.runorStrip);
    const mine = run.hold[client.me] ?? [];
    this.runorStrip.hidden = !mine.length && !run.runor.length;
    for (const hd of mine) this.runorStrip.append(h('span', { class: `r rar-${runa(hd.id)?.rarity ?? 'vanlig'}`, title: runaName(hd.id) }, spellPicture(`runa_${hd.id}`) ?? runa(hd.id)?.icon ?? '🔹'));
    for (const id of run.runor) this.runorStrip.append(h('span', { class: 'r party', title: `${RUN_UI.cardsAll}: ${runaName(id)}` }, spellPicture(`runa_${id}`) ?? runa(id)?.icon ?? '🔹'));
    // on a short screen the strip is one chip with the count (hud.css); a tap opens the list
    const n = mine.length + run.runor.length;
    this.runorStrip.append(h('span', { class: 'cnt', 'aria-hidden': 'true' }, `🎴 ${n}`));
    this.runorStrip.setAttribute('aria-label', `${RUN_UI.runorHeld}: ${n}`);
  }

  /**
   * The vote on the way on. The rings in the world carry the picture, the name and the count of each road (clientljs view.ts,
   * "vote rings"); this panel is one quiet line and the clock. What the rings cannot say in a glance (what lies beyond each road,
   * who stands where, the tie-break) stays here for screen readers and in the ring's own text, so nothing is lost.
   */
  private renderVote(run: RunSnap): void {
    clear(this.vote);
    this.voteLeftEl = null;
    this.vote.hidden = !(run.phase === 'route' && run.choices?.length);
    if (this.vote.hidden) return;
    const names = new Map(run.party.map((p) => [p.id, p.name]));
    const finder = run.finder ? names.get(run.finder) : null;
    const nodeOf = (id: number): RouteNodeSnap | undefined => run.route.find((n) => n.id === id);
    const nextKinds = (id: number): NodeKind[] => [...new Set((nodeOf(id)?.next ?? []).map((n) => nodeOf(n)?.kind).filter((k): k is NodeKind => !!k))];
    const reach = (id: number): NodeKind[] => {
      const seen = new Set<number>();
      const kinds = new Set<NodeKind>();
      let layer = [id];
      for (let d = 0; d < 3; d++) {
        layer = [...new Set(layer.flatMap((n) => nodeOf(n)?.next ?? []))].filter((n) => !seen.has(n));
        for (const n of layer) {
          seen.add(n);
          const k = nodeOf(n)?.kind;
          if (k) kinds.add(k);
        }
      }
      return [...kinds];
    };
    const sig = (id: number): string => `${nodeOf(id)?.kind}|${nextKinds(id).sort().join(',')}|${reach(id).sort().join(',')}`;
    const choices = run.choices!;
    const same = choices.length > 1 && choices.every((c) => sig(c.node) === sig(choices[0]!.node) && c.groups === choices[0]!.groups && c.monsters === choices[0]!.monsters);
    const list = (ks: NodeKind[]): string => ks.map((k) => STOP_NAMES[k] ?? '').join(', ');
    // the full text of each road, for screen readers (the panel stays small: this list is out of sight but in the reading order)
    const roads = h('ul', { class: 'roads', 'aria-label': RUN_UI.voteTitle });
    for (const c of choices) {
      const nx = nextKinds(c.node);
      const others = new Set(choices.filter((o) => o !== c).flatMap((o) => [o.kind, ...reach(o.node)]));
      const only = same ? [] : reach(c.node).filter((k) => !others.has(k));
      const who = c.on.map((id) => names.get(id) ?? '').filter(Boolean);
      const text = [
        `${STOP_NAMES[c.kind] ?? ''}. ${RUN_UI.kinds[c.kind] ?? ''}`,
        c.groups ? fmt(LOG_T.voteGroups, { n: c.groups, m: c.monsters ?? 0 }) + '.' : '',
        nx.length ? fmt(LOG_T.voteAfter, { stops: list(nx) }) + '.' : LOG_T.voteAfterNone,
        only.length ? fmt(LOG_T.voteOnly, { stop: list(only) }) : '',
        same ? LOG_T.voteSameInfo : '',
        who.length ? fmt(LOG_T.voteOn, { names: who.join(', ') }) + '.' : LOG_T.voteStandInfo,
      ]
        .filter(Boolean)
        .join(' ');
      roads.append(h('li', null, text));
    }
    this.voteLeftEl = h('span', { class: 'left' });
    const line = h('div', { class: 'line' }, h('span', { class: 'ask' }, RUN_UI.voteHint), this.voteLeftEl);
    // the tie rule is a short chip on the same line, only when more than one person votes (alone there is nothing to break)
    if (finder && run.party.filter((p) => !p.bot).length > 1) line.append(h('span', { class: 'finder' }, `🧭 ${fmt(RUN_UI.voteFinderTie, { name: finder })}`));
    else if (finder) roads.append(h('li', null, `${RUN_UI.finder}: ${finder}`));
    if (same) line.append(h('span', { class: 'same-note' }, LOG_T.voteSameShort));
    this.vote.append(line, roads);
    this.updateVoteClock();
  }

  private updateVoteClock(): void {
    if (!this.voteLeftEl) return;
    const left = routeLeft();
    this.voteLeftEl.textContent = left < 0 ? '' : fmt(RUN_UI.voteLeft, { n: Math.ceil(left / 1000) });
  }

  private tick(): void {
    const run = myRun();
    if (run) {
      this.tickClock(run);
      this.updateVoteClock();
    }
    if (this.win === 'path' && this.offerBars) {
      const left = pickLeft();
      this.offerBars.fill.style.width = `${Math.min(100, (left / runPickMs(myRun()?.level ?? 2)) * 100)}%`;
      this.offerBars.text.textContent = pathTimeText(left);
    }
    if (this.win === 'event' && this.offerBars) {
      const left = Math.max(0, (myRun()?.event?.left ?? 0) - (performance.now() - runClient.runAt));
      this.offerBars.fill.style.width = `${Math.min(100, (left / runPickMs(myRun()?.level ?? 2)) * 100)}%`;
      this.offerBars.text.textContent = pathTimeText(left);
    }
    if (this.win === 'offer' && this.offerBars) {
      const o = runClient.offer;
      const left = offerLeft();
      this.offerBars.fill.style.width = `${o ? Math.min(100, (left / runPickMs(myRun()?.level ?? 2)) * 100) : 0}%`;
      this.offerBars.text.textContent = fmt(RUN_UI.cardsLeft, { n: Math.ceil(left / 1000) });
    }
  }

  // ---- windows ----

  open(win: Win): void {
    if (win === 'offer' && !runClient.offer) return;
    this.close(true);
    this.win = win;
    this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.fresh = true;
    if (win === 'fard') {
      this.level = Math.min(myPlayer()?.runPrefs?.level ?? 1, myPlayer()?.levelCap ?? 4);
      this.showSaga = false;
      this.picker = null;
      this.focusKind = null;
      net.send({ t: 'run', a: 'state' });
      net.send({ t: 'seed', a: 'state' });
    }
    if (win === 'tree') {
      this.treePick = null;
      net.send({ t: 'seed', a: 'state' });
    }
    this.modal = h('div', { class: `modal run-modal ${win}` });
    this.modal.addEventListener('pointerdown', (e) => {
      // a stray tap beside a window that holds choices must not dismiss it: only the read-only ones close this way
      if (e.target === this.modal && (this.win === 'map' || this.win === 'runor')) this.close();
    });
    this.ui.append(this.modal);
    this.render();
    this.onChange(true);
    this.sync();
  }

  /** Closes the window. The cards of a runa cannot be closed by a tap beside them (only `force`, when the vote is over). */
  close(force = false): void {
    if (!this.modal) return;
    if ((this.win === 'offer' || this.win === 'path' || this.win === 'event') && !force) return;
    // Escape, the pad's B and ✕ close an open picker of the arch first, and the window the next time
    if (this.win === 'fard' && this.picker && !force) {
      this.closePicker();
      return;
    }
    this.modal.remove();
    this.modal = null;
    this.win = null;
    this.offerBars = null;
    this.hideInfo();
    this.infoMode = false;
    this.onChange(false);
    this.sync();
    // the focus goes back to what opened the window
    if (this.opener?.isConnected) this.opener.focus();
    this.opener = null;
  }

  private render(): void {
    if (!this.modal || !this.win) return;
    const me = myPlayer();
    if (!me) return;
    this.offerBars = null;
    // what had the focus (by its place in the window), so a redraw does not take it away
    const before = this.focusables();
    const at = before.indexOf(document.activeElement as HTMLElement);
    clear(this.modal);
    const body = h('div', { class: 'body' });
    const closeBtn = h('button', { class: 'close', 'aria-label': RUN_UI.close }, '✕');
    onTap(closeBtn, () => this.close());
    const explain = h('button', { class: `explain${this.infoMode ? ' on' : ''}`, 'aria-pressed': String(this.infoMode), 'aria-label': RUN_UI.explain }, `❔ ${RUN_UI.explain}`);
    onTap(explain, () => {
      this.infoMode = !this.infoMode;
      if (!this.infoMode) this.hideInfo();
      this.render();
    });
    const panel = h('div', { class: `panel run-panel ${this.win}`, role: 'dialog', 'aria-modal': 'true' });
    const titles: Record<Win, string> = {
      fard: `🌈 ${RUN_UI.fardport}`,
      offer: `🎴 ${RUN_UI.cardsTitle}`,
      path: `✨ ${RUN_UI.pathTitle}`,
      rest: `💚 ${STOP_NAMES.rest}`,
      shop: `🪙 ${RUN_UI.shopTitle}`,
      event: `❓ ${EVENT_NAMES[myRun()?.event?.id ?? ''] ?? RUN_UI.eventTitle}`,
      map: `🗺️ ${RUN_UI.route}`,
      tree: `🌳 ${RUN_UI.treeTitle}`,
      summary: `📜 ${RUN_UI.summary}`,
      runor: `🎴 ${RUN_UI.runorHeld}`,
      leave: `🚪 ${RUN_UI.homeAsk}`,
    };
    const foot = h('div', { class: 'foot' });
    panel.setAttribute('aria-label', titles[this.win]);
    const canExplain = ['fard', 'map', 'tree', 'runor', 'path', 'offer', 'rest', 'shop', 'event'].includes(this.win);
    panel.append(h('h2', null, titles[this.win], h('span', { class: 'spacer' }), canExplain ? explain : null, this.win === 'offer' || this.win === 'path' || this.win === 'event' ? null : closeBtn), ...(this.infoMode && canExplain ? [h('div', { class: 'explain-hint' }, RUN_UI.explainOn)] : []), body, foot);
    this.modal.append(panel);
    switch (this.win) {
      case 'fard':
        this.renderFard(body);
        break;
      case 'offer':
        this.renderOffer(body);
        break;
      case 'path': {
        const run = myRun();
        if (run) this.offerBars = renderPathWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, client.me, me.saga?.cls, (id) => this.choosePath(id));
        this.tick();
        break;
      }
      case 'rest':
        this.renderRest(body);
        break;
      case 'shop': {
        const run = myRun();
        if (run) renderShopWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, client.me, { buy: (item, slot, id) => this.buy(item, slot, id, run) });
        break;
      }
      case 'event': {
        const run = myRun();
        if (run) this.offerBars = renderEventWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, client.me, (i) => this.voteEvent(i));
        this.tick();
        break;
      }
      case 'map':
        this.renderMap(body);
        break;
      case 'tree':
        this.renderTree(body);
        break;
      case 'summary':
        this.renderSummary(body);
        break;
      case 'runor':
        this.renderRunorList(body);
        break;
      case 'leave':
        this.renderLeave(body);
        break;
    }
    // the buttons that start, plant or go home stay in view under the scrolling part
    for (const el of [...body.querySelectorAll('.sticky')]) foot.append(el);
    foot.hidden = !foot.childElementCount;
    // the focus: on the first visit the choice or the main button, later where it was
    const now = this.focusables();
    if (this.fresh) {
      this.fresh = false;
      cards.quiet = true;
      (this.modal.querySelector<HTMLElement>('.fp-focus, .tile.sel, .runa-card, button.go, .actions button, .foot button') ?? now.find((e) => !e.classList.contains('close')))?.focus({ preventScroll: true });
      cards.quiet = false;
    } else if (at >= 0) {
      cards.quiet = true;
      now[Math.min(at, now.length - 1)]?.focus({ preventScroll: true });
      cards.quiet = false;
    }
  }

  // ---- the arch ----

  private archSig(): string {
    const a = atArch(this.dungeon);
    const pets = a.me?.pets;
    return `${a.near}:${a.party.map((p) => `${p.id}:${treasureGoal(p) ?? ''}`).join(',')}:${a.extra.length}:${pets?.active ?? ''}:${pets?.out ? 1 : 0}:${Object.keys(pets?.owned ?? {}).join(',')}:${a.party.map((p) => p.levelCap ?? '-').join('')}`;
  }

  private renderFard(body: HTMLElement): void {
    const me = myPlayer()!;
    const arch = atArch(this.dungeon);
    this.fardSig = this.archSig();
    const cls = me.saga?.cls;
    const cleared = me.saga?.cleared ?? [];
    const open = runnableDungeons(cleared);
    const next = chapterBoss(cleared);
    if (!this.dungeon || !open.includes(this.dungeon)) this.dungeon = next ?? open[0] ?? DUNGEON_IDS[0]!;
    const levels = RUN_LEVEL_IDS.filter((l) => parseRunLevel(l) !== null).map(levelInfo);
    if (!levels.some((l) => l.level === this.level)) this.level = RUN_LEVEL_DEFAULT;
    // A bystander never changes the starter’s difficulty.
    const lowCap = me.levelCap ?? 4;
    if (this.level > lowCap) { this.cancelInvitation(); this.level = lowCap as RunLevel; }
    const tree = runClient.tree;
    // the runs going on (several parties may be out at once): each can be joined, and a new one can still be started here
    const running = Object.values(runClient.runs).filter((r) => r.phase !== 'ended');

    // the sagafrön shortcut to the tree
    const treeBtn = h('button', { class: 'alt tree-btn' }, `🌳 ${RUN_UI.treeBtn}${tree ? ` · 🌱 ${Math.floor(tree.seeds)}` : ''}`);
    this.tap(treeBtn, () => this.open('tree'));

    const invitation = this.invitation;
    if (invitation && invitation.starter !== client.me && invitation.eligible.includes(client.me)) {
      this.picker = null;
      body.append(h('div', { class: 'toprow' }, treeBtn));
      const starter = client.world?.players[invitation.starter];
      const ready = h('button', { class: 'go' }, `✔ ${RUN_UI.ready}`);
      const stay = h('button', { class: 'alt' }, RUN_UI.stay);
      this.tap(ready, () => net.send({ t: 'run', a: 'ready', invitation: invitation.id, ready: true }));
      this.tap(stay, () => { this.dismissedInvitation = invitation.id; net.send({ t: 'run', a: 'ready', invitation: invitation.id, ready: false }); this.close(); });
      body.append(h('div', { class: 'sect' }, RUN_UI.invited), this.face(starter, starter?.name ?? '', false), h('p', { class: 'intro' }, `${dungeonName(invitation.dungeon)} · ${levelInfo(invitation.level).name}`), h('p', null, invitation.ready.includes(client.me) ? RUN_UI.ready : ''), h('div', { class: 'actions sticky' }, stay, ready));
      return;
    }

    // plan 5.4: the main view is the portal and one row of picks; each pick opens its own picker, which closes back here
    const accepted = invitation?.starter === client.me && invitation.dungeon === this.dungeon && invitation.level === this.level ? invitation.ready : [];
    const selectedParty = [me, ...accepted.map((id) => client.world?.players[id]).filter((p): p is PlayerState => !!p)];
    const classes = selectedParty.map((p) => p.saga?.cls).filter((c): c is ClassId => !!c);
    const help = companionClass(classes);
    if (this.picker === 'helper' && !help) this.picker = null;
    if (this.picker === 'dish' && !runClient.dishes.length) this.picker = null;
    const ownInvite = invitation?.starter === client.me && invitation.dungeon === this.dungeon && invitation.level === this.level ? invitation : null;
    const ctx = { me, arch, cls, cleared, open, levels, help };

    if (this.picker) {
      this.renderPicker(body, this.picker, ctx);
      return;
    }

    for (const run of running) {
      const rl = levelInfo(run.level);
      const full = run.party.filter((p) => !p.bot).length >= RUN_PARTY_MAX;
      const join = h('button', { class: 'alt', disabled: !cls || full }, `➕ ${RUN_UI.join}`);
      this.tap(join, () => net.send({ t: 'run', a: 'join', run: run.id }));
      body.append(
        h('div', { class: 'runon' }, h('span', { class: 'big' }, DUNGEON_ICON[run.boss]), h('div', null, h('b', null, `${RUN_UI.running}: ${dungeonName(run.boss)}`), h('div', { class: 'small' }, `${fmt(RUN_UI.step, { n: run.row, max: ROWS })} · ${rl.icon} ${rl.name}`)), join),
        h('div', { class: 'faces' }, run.party.map((p) => this.face(client.world?.players[p.id], p.name, !!p.bot))),
      );
    }

    // the stage: the dungeon's name, the portal with the hero on one side and the pet on the other
    const lvl = levelInfo(this.level);
    const pet = activePet(me);
    const petName = me.pets?.active ? (me.pets.owned[me.pets.active]?.name || PETS[me.pets.active]?.name || '') : '';
    // plan 5.4 (V3 #07): the portal and the hero are the picture of the window, in whole-pixel scales so the art stays crisp
    const k = stageScale();
    const hs = heroSize(k);
    const ps = portalSize(k);
    // the pet is about 72% of the hero's height, whole-pixel scaled, on the same baseline
    const sprite = pet && me.pets?.active ? petFigure(me, me.pets.active, Math.round(hs.h * 0.72)) : null;
    body.append(
      h('div', { class: 'fp-head' },
        h('div', { class: 'fp-eyebrow' }, `${RUN_UI.fardport} · ${lvl.name}`),
        h('div', { class: 'fp-title' }, dungeonName(this.dungeon)),
      ),
      h('div', { class: 'fp-stage' },
        h('div', { class: 'fp-side' }, h('img', { class: 'fp-hero', src: heroPortraitUrl(me, k), alt: '', style: { width: `${hs.w}px`, height: `${hs.h}px` } }), h('span', { class: 'fp-cap' }, me.name)),
        h('img', { class: 'fp-portal', src: portalUrl(), alt: '', style: { width: `${ps.w}px`, height: `${ps.h}px` } }),
        h('div', { class: 'fp-side' }, sprite ? sprite : h('span', { class: 'fp-pet', 'aria-hidden': 'true' }, pet?.emoji ?? '🐾'), h('span', { class: 'fp-cap' }, pet ? petName : RUN_UI.fpNoPet)),
      ),
    );

    // who has joined and who is ready (plan 2): the family standing at the arch, the ones who said Redo, the Hirdmannen
    const party = h('div', { class: 'fp-party', role: 'list', 'aria-label': RUN_UI.fpParty });
    const mate = (el: HTMLElement, state: string, ok: boolean): void => {
      party.append(h('div', { class: `fp-mate${ok ? ' ok' : ''}`, role: 'listitem' }, el, h('span', { class: 'fp-state' }, `${ok ? '✔ ' : '… '}${state}`)));
    };
    for (const p of selectedParty) mate(this.face(p, p.id === client.me ? RUN_UI.me : p.name, false), RUN_UI.ready, true);
    for (const p of arch.party) if (!selectedParty.some((s) => s.id === p.id)) mate(this.face(p, p.name, false), ownInvite ? RUN_UI.fpWaiting : RUN_UI.fpNearby, false);
    if (help && this.companion) mate(this.face(undefined, `${RUN_UI.helper}: ${CLASSES[help].name}`, true, CLASSES[help].emoji), RUN_UI.ready, true);
    body.append(party);
    if (ownInvite) body.append(h('div', { class: 'hint fp-note' }, `${RUN_UI.readyList}: ${ownInvite.ready.map((id) => client.world?.players[id]?.name ?? '').join(', ') || '–'}`));
    else if (invitation?.starter === client.me) body.append(h('div', { class: 'hint fp-note' }, RUN_UI.inviteAgain));

    // the row of picks: each shows the current choice (picture + one word) and opens one picker
    const picks = h('div', { class: 'fp-picks', role: 'group', 'aria-label': RUN_UI.fpPicks });
    const pick = (kind: FardPick, label: string, icon: string, value: string, hint?: string): void => {
      const b = h('button', { class: `fp-pick${this.focusKind === kind ? ' fp-focus' : ''}`, 'data-pick': kind, 'aria-label': fmt(RUN_UI.fpOpen, { what: label, value }) }, h('span', { class: 'ic', 'aria-hidden': 'true' }, icon), h('span', { class: 'lb' }, label), h('span', { class: 'vl' }, value));
      this.info(b, icon, `${label}: ${value}`, hint ?? RUN_UI.fpOpenHint);
      this.tap(b, () => this.openPicker(kind));
      picks.append(b);
    };
    pick('dungeon', RUN_UI.pickDungeon, DUNGEON_ICON[this.dungeon], dungeonName(this.dungeon));
    pick('level', RUN_UI.pickLevel, lvl.icon, lvl.name);
    const c = cls ? CLASSES[cls] : null;
    // v2: the hero's class is fixed when the hero is made: the gate shows it (and the job it does), it is not picked here
    if (c) {
      const me2 = client.world?.players[client.me ?? ''];
      picks.append(h('div', { class: 'fp-pick fp-hero', role: 'note' }, h('span', { class: 'ic', 'aria-hidden': 'true' }, c.emoji), h('span', { class: 'lb' }, me2?.name ?? c.name), h('span', { class: 'vl' }, `${c.name} · ${c.roleName}`)));
    } else pick('class', RUN_UI.pickClass, '🎭', RUN_UI.fpNone);
    pick('pet', RUN_UI.pickPet, pet?.emoji ?? '🐾', pet ? petName : RUN_UI.fpNone);
    if (runClient.dishes.length) {
      const d = dishDef(this.chosenDish(me));
      pick('dish', RUN_UI.pickDish, d?.icon ?? '🍲', DISH_NAMES[this.chosenDish(me)] ?? '');
    }
    const power = this.chosenPower(me);
    pick('power', RUN_UI.pickPower, power ? BOSS_POWERS[power].icon : '📯', power ? (POWER_NAMES[power] ?? power) : FIGHT_UI.powerNoneTile);
    if (help) pick('helper', RUN_UI.pickHelper, '🤝', this.companion ? RUN_UI.fpOn : RUN_UI.fpOff);
    body.append(picks);

    // secondary: the tree and (when the story is hidden) the whole saga
    const more = h('div', { class: 'fp-more' }, treeBtn);
    body.append(more);

    const go = h('button', { class: 'go', disabled: !cls || !arch.near }, `▶️ ${RUN_UI.start}`);
    this.tap(go, () => {
      if (!cls || !arch.near || !this.dungeon) return;
      net.send({ t: 'run', a: 'start', level: this.level as RunLevel, dungeon: this.dungeon, ...(ownInvite ? { invitation: ownInvite.id } : {}), ...(help && !this.companion ? { companion: false } : {}) });
    });
    const invite = h('button', { class: 'alt', disabled: !cls || !arch.near }, RUN_UI.invite);
    this.tap(invite, () => { if (this.dungeon) net.send({ t: 'run', a: 'invite', dungeon: this.dungeon, level: this.level as RunLevel }); });
    // Garderoben (the looks of the class chosen above): a shortcut, since the looks are worn per class
    const wardrobe = h('button', { class: 'alt wardrobe-btn', type: 'button' }, `👕 ${LOOK_T.title}`);
    this.tap(wardrobe, () => document.dispatchEvent(new Event('vt:looks-arch')));
    body.append(h('div', { class: 'actions sticky' }, wardrobe, invite, go));
    if (!cls) body.append(h('div', { class: 'hint fp-note' }, RUN_UI.noClass));
    else if (!arch.near) body.append(h('div', { class: 'hint fp-note' }, RUN_UI.nearGate));
  }

  private openPicker(kind: FardPick): void {
    this.picker = kind;
    this.focusKind = kind;
    this.fresh = true;
    SFX.talk();
    this.render();
  }

  /** A choice was made (or the back button pressed): the picker closes back to the main view, with the focus on its icon. */
  private closePicker(): void {
    this.fresh = true;
    this.picker = null;
    this.render();
  }

  private chosenDish(me: PlayerState): string {
    const dishes = runClient.dishes;
    return dishes.includes(me.runPrefs?.dish ?? '') ? me.runPrefs!.dish! : (dishes[0] ?? '');
  }

  /** (nothing chosen: the latest trophy's, as the server does) */
  private chosenPower(me: PlayerState): DungeonId | null {
    const owned = ownedPowers(me);
    const want = me.runPrefs?.power;
    return want === null || !owned.length ? null : owned.includes(want as DungeonId) ? (want as DungeonId) : owned[owned.length - 1]!;
  }

  /** One focused picker: big picture cards, the current one marked. Choosing closes it. */
  private renderPicker(body: HTMLElement, kind: FardPick, ctx: { me: PlayerState; arch: ReturnType<typeof atArch>; cls: ClassId | undefined; cleared: DungeonId[]; open: DungeonId[]; levels: ReturnType<typeof levelInfo>[]; help: ClassId | null | undefined }): void {
    const { me, cls, cleared, open, levels, help } = ctx;
    const titles: Record<FardPick, string> = { dungeon: `🧭 ${RUN_UI.whereTo}`, level: `💪 ${RUN_UI.howHard}`, class: `🎭 ${RUN_UI.whoToday}`, pet: `🐾 ${PET_T.title}`, dish: `🍲 ${RUN_T.dishPick}`, power: `📯 ${RUN_T.powerPick}`, helper: `🤝 ${RUN_UI.helper}` };
    const back = h('button', { class: 'alt fp-back' }, `← ${RUN_UI.pickBack}`);
    this.tap(back, () => this.closePicker());
    body.append(h('div', { class: 'fp-pickhead' }, back, h('h3', null, titles[kind])));
    const grid = h('div', { class: `fp-cards fp-${kind}`, role: 'group', 'aria-label': titles[kind] });
    body.append(grid);
    const done = (fn?: () => void): void => {
      fn?.();
      SFX.talk();
      this.closePicker();
    };
    // one card: picture on top, name, one line; the current one is marked with a tick and a word, never colour alone
    const card = (kindCls: string, icon: string, name: string, text: string, on: boolean, extra: Record<string, string> = {}): HTMLElement =>
      h('button', { class: `tile fp-card ${kindCls}${on ? ' sel fp-focus' : ''}`, 'aria-pressed': String(on), ...extra }, h('span', { class: 'ic' }, icon), h('span', { class: 'nm' }, on ? `✔ ${name}` : name), h('span', { class: 'st' }, text));

    if (kind === 'dungeon') {
      const goal = treasureGoal(me);
      const goalDungeon = goal ? dungeonOfPiece(goal) : undefined;
      for (const id of DUNGEON_IDS) {
        if (open.length === 1 && !this.showSaga && !open.includes(id)) continue;
        const unlocked = open.includes(id);
        const isCleared = cleared.includes(id);
        // a locked one is no button (the gamepad skips it) but says how to unlock it, on the card and on a tap
        const t = h(
          unlocked ? 'button' : 'div',
          { class: `tile fp-card${this.dungeon === id ? ' sel fp-focus' : ''}${unlocked ? '' : ' locked'}`, title: DUNGEONS[id].name, 'aria-disabled': unlocked ? undefined : 'true', 'aria-pressed': unlocked ? String(this.dungeon === id) : undefined },
          h('span', { class: 'ic' }, unlocked ? DUNGEON_ICON[id] : '🔒'),
          h('span', { class: 'nm' }, `${goalDungeon === id ? '📌 ' : ''}${this.dungeon === id ? '✔ ' : ''}${DUNGEONS[id].name}`),
          h('span', { class: 'st' }, !unlocked ? `🔒 ${RUN_UI.lockedHint}` : this.dungeon === id ? RUN_UI.chosen : isCleared ? `✔ ${RUN_UI.cleared}` : '⭐'),
        );
        // Svagheter: the element the dungeon's monsters are weak to, as a picture on the card and a sentence in its info
        const weak = DUNGEON_WEAK[id];
        if (unlocked) t.append(h('span', { class: 'weak', 'aria-label': fmt(FIGHT_UI.weakAt, { element: ELEMENT_NAMES[weak] ?? weak }) }, h('span', { class: 'dn', 'aria-hidden': 'true' }, '▼'), ELEMENT_ICONS[weak] ?? ''));
        this.info(t, unlocked ? DUNGEON_ICON[id] : '🔒', DUNGEONS[id].name, unlocked ? `${DUNGEONS[id].intro.split(/(?<=[.!?…])\s/)[0]!} ${fmt(RUN_T.weakText, { element: ELEMENT_NAMES[weak] ?? weak })}` : RUN_UI.lockedHint);
        this.tap(t, () => {
          if (!unlocked) {
            this.hint(RUN_UI.lockedHint);
            return;
          }
          done(() => {
            if (this.dungeon !== id) this.cancelInvitation();
            this.dungeon = id;
          });
        });
        grid.append(t);
      }
      if (open.length === 1 && !this.showSaga) {
        const show = h('button', { class: 'alt show-saga' }, RUN_UI.showSaga);
        this.tap(show, () => { this.showSaga = true; this.render(); });
        grid.append(show);
      }
      // what each friend is collecting, and where it drops
      for (const member of ctx.arch.party) {
        const target = treasureGoal(member);
        const dungeon = target ? dungeonOfPiece(target) : undefined;
        if (target && dungeon) body.append(h('p', { class: 'hint' }, `${member.name}: ${fmt(LOOK_T.treasureGoal, { piece: lookPiece(target)?.name ?? '' })} · ${fmt(LOOK_T.treasureWhere, { dungeon: DUNGEONS[dungeon].name })}${open.includes(dungeon) ? '' : ` · ${RUN_UI.lockedHint}`}`));
      }
      if (cleared.includes(this.dungeon!)) body.append(h('p', { class: 'intro' }, fmt(RUN_UI.replayRules, { bonus: Math.round(MODIFIER_SEEDS * 100) })));
      body.append(this.collection(me, this.dungeon!));
    } else if (kind === 'level') {
      for (const l of levels) {
        // a level above a party member's cap (set by a parent) is marked before Starta is pressed; a tap says why
        const names = [me].filter((p) => p.levelCap !== undefined && l.level > p.levelCap).map((p) => (p.id === client.me ? RUN_UI.cappedMe : p.name)).join(', ');
        const on = this.level === l.level;
        const t = h(
          'button',
          { class: `tile level fp-card${on ? ' sel fp-focus' : ''}${names ? ' capped' : ''}`, 'aria-pressed': String(on), 'aria-disabled': names ? 'true' : undefined },
          h('span', { class: 'ic' }, names ? '🔒' : l.icon),
          h('span', { class: 'nm' }, on ? `✔ ${l.name}` : l.name),
          h('span', { class: 'st' }, names ? fmt(RUN_UI.cappedFor, { names }) : l.blurb),
        );
        // (from Medel up everyone falling ends the stop even if the Hirdmannen stands: the level's card says so)
        this.info(t, names ? '🔒' : l.icon, l.name, names ? fmt(RUN_UI.cappedHint, { names }) : l.level >= 2 ? `${l.blurb} ${RUN_T.wipeRule}` : l.blurb);
        this.tap(t, () => {
          if (names) {
            this.hint(fmt(RUN_UI.cappedHint, { names }));
            return;
          }
          done(() => {
            if (this.level !== l.level) this.cancelInvitation();
            this.level = l.level;
          });
        });
        grid.append(t);
      }
    } else if (kind === 'class') {
      // who am I today: the four classes, and what each spell does
      const look = this.lookCls ?? cls ?? CLASS_IDS[0]!;
      grid.classList.add('classes');
      for (const id of CLASS_IDS) {
        const c = CLASSES[id];
        const mine = cls === id;
        const b = h('button', { class: `classcard fp-card${mine ? ' sel fp-focus' : ''}${look === id ? ' look' : ''}`, 'aria-pressed': String(mine), style: { '--c': c.color } }, h('span', { class: 'ic' }, c.emoji), h('span', { class: 'nm' }, mine ? `✔ ${c.name}` : c.name), h('span', { class: 'role' }, c.roleName));
        this.info(b, c.emoji, `${c.name} · ${c.roleName}`, c.blurb);
        this.tap(b, () => {
          this.lookCls = id;
          done(() => { if (!mine) net.send({ t: 'saga', a: 'class', cls: id }); });
        });
        b.addEventListener('focus', () => {
          if (this.lookCls !== id && !cards.quiet) {
            this.lookCls = id;
            this.render();
          }
        });
        grid.append(b);
      }
      const spells = h('div', { class: 'spellrow' });
      // the auto-attack first (not a button in the fight: it swings by itself and fills the pips), then the four buttons; the
      // first of them is the spender, and its card shows how a fight goes in pictures (the pips, the big blow, the combo)
      const autoSp = SPELLS[CLASSES[look].auto]!;
      const autoBtn = h('button', { class: 'alt spell auto', 'aria-label': `${T.sagaAutoName}: ${autoSp.name}` }, h('span', { class: 'ic' }, autoSp.icon), h('span', { class: 'nm' }, T.sagaAutoName));
      this.tap(autoBtn, () => this.showInfo(autoBtn));
      spells.append(this.info(autoBtn, autoSp.icon, `${T.sagaAutoName}: ${autoSp.name}`, `${T.sagaAutoText} ${PIP_TEXT[look]}`));
      CLASSES[look].spells.forEach((sid, i) => {
        const sp = SPELLS[sid]!;
        const b = h('button', { class: 'alt spell', 'aria-label': sp.name }, h('span', { class: 'ic' }, spellPicture(sp.id) ?? sp.icon), h('span', { class: 'nm' }, sp.name));
        this.tap(b, () => this.showInfo(b));
        spells.append(this.info(b, b.querySelector('img') ? '' : sp.icon, sp.name, i === 0 ? `${sp.text} ${COMBO_TEXT[look]}` : sp.text));
        if (i === 0) b.dataset.infoPic = look;
      });
      body.append(h('div', { class: 'sect' }, `${CLASSES[look].emoji} ${CLASSES[look].name}`), spells);
    } else if (kind === 'pet') {
      // which animal comes along (pets.ts): one on a run, chosen here (or in the lobby at the kennel)
      const owned = ownedPetIds(me);
      if (!owned.length) body.append(h('div', { class: 'hint' }, PET_T.noneRow));
      const here = activePet(me);
      for (const id of owned) {
        const d = PETS[id]!;
        const mine = me.pets?.active === id;
        const name = me.pets?.owned[id]?.name || d.name;
        const roleName = PET_T[`role${d.role[0]!.toUpperCase()}${d.role.slice(1)}` as 'roleAttack'];
        const t = card('pet', d.emoji, name, mine && !here ? PET_T.stateOut : mine ? PET_T.chosen : roleName, mine, { title: name });
        this.info(t, d.emoji, `${name} · ${roleName} · ${PET_T.rarity[d.rarity]}`, `${d.trickText} ${d.blurb}`);
        this.tap(t, () => done(() => net.send({ t: 'pet', a: 'pick', id })));
        grid.append(t);
      }
    } else if (kind === 'dish') {
      // Gillet: the three dishes of the next run, one chosen (the first when nothing is)
      const chosen = this.chosenDish(me);
      for (const id of runClient.dishes) {
        const d = dishDef(id);
        const name = DISH_NAMES[id] ?? id;
        const t = card('dish', d?.icon ?? '🍲', name, DISH_TEXT[id] ?? '', chosen === id, { 'data-dish': id });
        this.info(t, d?.icon ?? '🍲', name, DISH_TEXT[id] ?? '');
        this.tap(t, () => done(() => net.send({ t: 'run', a: 'dish', id })));
        grid.append(t);
      }
    } else if (kind === 'power') {
      // Bosskrafter: the powers of the bosses whose trophy the hero owns, one chosen for the horn ("Ingen" is a choice too)
      const owned = ownedPowers(me);
      if (!owned.length) {
        // no trophy yet: one sentence on how to get one
        body.append(h('div', { class: 'hint power-none' }, `🏆 ${RUN_T.powerNone}`));
      } else {
        const chosen = this.chosenPower(me);
        const tile = (id: DungeonId | null): void => {
          const icon = id ? BOSS_POWERS[id].icon : '🚫';
          const name = id ? (POWER_NAMES[id] ?? id) : FIGHT_UI.powerNoneTile;
          const text = id ? (POWER_TEXT[id] ?? '') : FIGHT_UI.powerNoneText;
          const t = card('power', icon, name, text, chosen === id, { 'data-power': id ?? 'none' });
          this.info(t, icon, name, text);
          this.tap(t, () => done(() => net.send({ t: 'run', a: 'power', id })));
          grid.append(t);
        };
        for (const id of owned) tile(id);
        tile(null);
      }
    } else if (kind === 'helper' && help) {
      // Hirdmannen: the helper who fills the party's missing role
      const who = `${CLASSES[help].emoji} ${CLASSES[help].name}`;
      const opt = (on: boolean, icon: string, name: string, text: string): void => {
        const t = card('helper', icon, name, text, this.companion === on);
        this.info(t, icon, name, text);
        this.tap(t, () => done(() => { this.companion = on; }));
        grid.append(t);
      };
      opt(true, '🤝', RUN_UI.helperOn, `${RUN_UI.helper}: ${who}`);
      opt(false, '✖', RUN_UI.helperOff, RUN_UI.fpHelperOffText);
    }
  }

  /** What the chosen dungeon drops: the sets, the next piece, the signature look. */
  private collection(me: PlayerState, dungeon: DungeonId): HTMLElement {
    const progress = readProgress(me);
    const sets = setsOf(dungeon);
    const signature = signatureFor(dungeon);
    const wins = progress.lookClears?.[dungeon] ?? 0;
    const collection = h('section', { class: 'chapter-loot' },
      h('b', null, `🎁 ${dungeonName(dungeon)} · ${fmt(LOOK_T.collectionWins, { n: wins })}`),
    );
    for (const set of sets) {
      const owned = set.pieces.filter((piece) => ownsLook(progress, piece.id)).length;
      const who = set.cls ? CLASSES[set.cls].name : LOOK_T.forAll;
      collection.append(h('div', null, fmt(LOOK_T.collectionSet, { set: set.name, n: owned, max: set.pieces.length }), ' · ', who));
    }
    const [nextSet] = nextLookSets(progress, dungeon);
    if (nextSet) {
      const missing = nextSet.pieces.filter((piece) => !ownsLook(progress, piece.id));
      collection.append(h('strong', null, missing.length === 1
        ? fmt(LOOK_T.lastPiece, { piece: missing[0]!.name })
        : fmt(LOOK_T.collectionNext, { set: nextSet.name })));
    } else {
      collection.append(h('div', null, sets.every((set) => setComplete(progress, set)) ? LOOK_T.setComplete : LOOK_T.collectionComplete));
    }
    if (signature) {
      const left = Math.max(1, SIGNATURE_AFTER - wins);
      const status = ownsLook(progress, signature.id) ? LOOK_T.collectionSignatureOwned
        : left === 1 ? LOOK_T.signatureNext : fmt(LOOK_T.collectionSignature, { n: left });
      collection.append(h('div', null, `✨ ${signature.name} · ${status}`));
    }
    collection.append(h('div', null, LOOK_T.collectionInfo));
    return collection;
  }

  private cancelInvitation(): void {
    if (this.invitation?.starter === client.me) {
      net.send({ t: 'run', a: 'cancelInvite', invitation: this.invitation.id });
      this.invitation = null;
    }
  }

  private face(p: PlayerState | undefined, name: string, bot: boolean, emoji?: string): HTMLElement {
    const c = p?.saga?.cls ? CLASSES[p.saga.cls] : null;
    return h(
      'div',
      { class: `face${bot ? ' bot' : ''}` },
      p ? h('img', { src: heroPortraitUrl(p, 3), alt: '' }) : h('span', { class: 'emo' }, emoji ?? '🤝'),
      h('span', { class: 'nm' }, name),
      c ? h('span', { class: 'cls', title: c.name }, c.emoji) : null,
      c ? h('span', { class: 'rolew' }, c.roleName) : null,
      // what this friend brings: their dish and their boss power, as small pictures
      p && !bot ? this.brings(p) : null,
    );
  }

  /** A short line in the window (a toast would be under it). */
  private hint(text: string, ms = 2400): void {
    this.modal?.querySelector('.flash')?.remove();
    const el = h('div', { class: 'flash' }, text);
    this.modal?.querySelector('.panel')?.append(el);
    setTimeout(() => el.remove(), ms);
  }

  // ---- the cards of a runa ----

  private pick(i: number): void {
    net.send({ t: 'run', a: 'pick', card: i });
    SFX.talk();
  }

  private buy(item: 'runa' | 'party' | 'potion' | 'spirit' | 'sharpen', slot?: number, id?: string, run = myRun()): void {
    if (!run) return;
    // every purchase spends the team's silver: the first tap or digit arms the card ("Köp för 40?"), the second buys (runshop.ts)
    if (!confirmPurchase(item, slot, id)) {
      this.render();
      return;
    }
    net.send({ t: 'run', a: 'buy', item, runId: run.id, node: run.node, purse: run.purse, ...(slot !== undefined ? { slot } : {}), ...(id !== undefined ? { id } : {}) });
    SFX.talk();
  }

  private voteEvent(choice: number): void {
    net.send({ t: 'run', a: 'event', choice });
    SFX.talk();
  }

  /** The windows that open by themselves: the path, a Händelse, and once for each stop the Köpman's camp and a Vilosten's choice. */
  private autoOpen(run: RunSnap | null): void {
    if (!run) return;
    if (run.phase === 'event') {
      if (this.win !== 'event') this.open('event');
      else this.render();
      return;
    }
    if (this.win === 'event') this.close(true);
    const key = `${run.id}:${run.node}`;
    const mineRest = (run.restChoice ?? []).includes(client.me);
    if (run.shop && run.kind === 'shop' && this.seenStop !== `shop:${key}` && (!this.win || this.win === 'map')) {
      this.seenStop = `shop:${key}`;
      this.open('shop');
    } else if (mineRest && this.seenStop !== `rest:${key}` && !this.win) {
      this.seenStop = `rest:${key}`;
      this.open('rest');
    } else if (this.win === 'rest' && !mineRest) this.render();
  }

  private choosePath(id: string): void {
    if (myRun()?.paths[client.me]) return;
    net.send({ t: 'run', a: 'path', id });
    SFX.talk();
  }

  private reroll(): void {
    if ((runClient.offer?.rerolls ?? 0) > 0) net.send({ t: 'run', a: 'reroll' });
  }

  private renderOffer(body: HTMLElement): void {
    const o = runClient.offer;
    const run = myRun();
    if (!o || !run) return;
    this.offerBars = renderOfferWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, o, client.me, myPlayer()?.saga?.cls, (i) => this.pick(i), () => this.reroll());
    this.tick();
  }

  // ---- the map of the route ----

  private renderMap(body: HTMLElement): void {
    const run = myRun() ?? runClient.run;
    if (!run) return;
    const colW = 52;
    const rowH = 44;
    const lanesMax = Math.max(...run.route.map((n) => n.lanes), 1);
    const W = colW * ROWS + 20;
    const H = rowH * lanesMax + 24;
    const pos = (n: RouteNodeSnap): { x: number; y: number } => ({ x: 20 + (n.row - 1) * colW, y: H / 2 + (n.lane - (n.lanes - 1) / 2) * rowH });
    const byId = new Map(run.route.map((n) => [n.id, n]));
    const onPath = new Set(run.path);
    const choice = new Set((run.choices ?? []).map((c) => c.node));
    const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'route-svg', role: 'img' });
    for (const n of run.route)
      for (const nx of n.next) {
        const m = byId.get(nx);
        if (!m) continue;
        const a = pos(n);
        const b = pos(m);
        const walked = onPath.has(n.id) && onPath.has(nx);
        s.append(svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `edge${walked ? ' walked' : ''}` }));
      }
    for (const n of run.route) {
      const { x, y } = pos(n);
      const state = n.id === run.node ? 'now' : onPath.has(n.id) ? 'done' : choice.has(n.id) ? 'choice' : 'next';
      const g = svg('g', { class: `node ${state}`, style: `--c:${KIND_COLOR[n.kind]}` });
      if (state === 'now') g.append(svg('text', { x, y: y - 19, 'text-anchor': 'middle', class: 'em' }, '📍'));
      g.append(svg('circle', { cx: x, cy: y, r: 15, ...(state === 'choice' ? { 'stroke-dasharray': '4 3' } : {}) }), svg('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'em' }, KIND_ICON[n.kind]));
      // Runmärken: the medal of a cleared stop (it sat on the bar's ten-step strip, which is gone); a picture, so never colour alone
      const medal = run.medals?.[n.id];
      if (medal && state === 'done') g.append(svg('text', { x: x + 12, y: y + 20, 'text-anchor': 'middle', class: 'medal' }, medal >= 3 ? '🥇' : medal === 2 ? '🥈' : '🥉'));
      s.append(g);
    }
    for (let r = 1; r <= ROWS; r++) s.append(svg('text', { x: 20 + (r - 1) * colW, y: 14, 'text-anchor': 'middle', class: 'rownum' }, String(r)));
    body.append(this.renderDetails(run), h('p', { class: 'intro' }, RUN_UI.replayRoad), h('div', { class: 'route-wrap' }, s));
    const summary = replaySummary(run, true);
    if (summary) body.append(h('p', { class: 'intro' }, '🎲 ', summary));
    body.append(h('p', { class: 'intro' }, RUN_UI.mapHint));
    const legend = h('div', { class: 'legend' });
    for (const k of ['flock', 'elite', 'treasure', 'event', 'shop', 'rest', 'mini', 'boss'] as NodeKind[]) {
      const b = h('button', { class: 'alt legend-btn' }, `${KIND_ICON[k]} ${STOP_WORDS[k]}`);
      this.tap(b, () => this.showInfo(b));
      legend.append(this.info(b, KIND_ICON[k], STOP_NAMES[k] ?? '', RUN_UI.kinds[k] ?? ''));
    }
    body.append(legend);
  }

  /** "Run details": what the combat screen no longer carries (the clock, Sagoandar, the shared silver, my sagafrön, and the run's rules). */
  private renderDetails(run: RunSnap): HTMLElement {
    const lvl = levelInfo(run.level);
    const mine = run.earned[client.me] ?? 0;
    const myPath = run.paths[client.me];
    // a word and a number, never only a colour; a long press or "Förklara" tells what it is
    const row = (cls: string, ic: string, name: string, value: string | Node, i: Info): HTMLElement => {
      const el = h('div', { class: `detail ${cls}`, role: 'group', tabindex: '0', 'aria-label': [name, typeof value === 'string' ? value : (value.textContent ?? '')].filter(Boolean).join(': ') }, h('span', { class: 'ic', 'aria-hidden': 'true' }, ic), h('span', { class: 'lb' }, name), h('b', { class: 'val' }, value));
      return this.info(el, i.icon, i.name, i.text);
    };
    const rows = [
      row('clock', '⏱', RUN_UI.time, this.clockEl, { icon: '⏱', name: RUN_UI.time, text: RUN_UI.infoClock }),
      row('spirit', '🌟', RUN_UI.spirits, String(run.spirit), { icon: '🌟', name: RUN_UI.spirits, text: RUN_UI.infoSpirit }),
      row('purse', '🪙', RUN_UI.purse, String(run.purse), { icon: '🪙', name: RUN_UI.purse, text: RUN_UI.infoPurse }),
      row('seeds', '🌱', RUN_UI.seeds, String(mine), { icon: '🌱', name: RUN_UI.seeds, text: RUN_UI.infoSeeds }),
      row('level', lvl.icon, RUN_UI.level, lvl.name, { icon: lvl.icon, name: lvl.name, text: lvl.blurb }),
    ];
    if (myPath) rows.push(row('path', pathIcon(myPath), RUN_UI.pathMine, pathName(myPath), { icon: pathIcon(myPath), name: `${RUN_UI.pathMine}: ${pathName(myPath)}`, text: PATH_TEXT[myPath] ?? '' }));
    // Svagheter: the element this dungeon's monsters are weak to
    if (run.weak) {
      const weakName = fmt(FIGHT_UI.weakAt, { element: ELEMENT_NAMES[run.weak] ?? run.weak });
      rows.push(row('weak', ELEMENT_ICONS[run.weak] ?? '', weakName, '', { icon: ELEMENT_ICONS[run.weak] ?? '', name: weakName, text: fmt(RUN_T.weakText, { element: ELEMENT_NAMES[run.weak] ?? run.weak }) }));
    }
    for (const m of run.modifiers.filter((x) => AFFIX_IDS.includes(x))) rows.push(row('affix', ico(MODIFIER_ICON[m]), MODIFIER_NAMES[m] ?? m, '', { icon: ico(MODIFIER_ICON[m]), name: MODIFIER_NAMES[m] ?? m, text: MODIFIER_TEXT[m] ?? '' }));
    const bar = h('div', { class: 'clockbar', 'aria-hidden': 'true' }, this.clockFill);
    rows[0]!.append(bar);
    this.tickClock(run);
    return h('section', { class: 'run-details', 'aria-label': RUN_UI.details }, h('h3', null, RUN_UI.details), h('div', { class: 'detail-grid' }, ...rows));
  }

  // ---- the runor you hold ----

  private renderRunorList(body: HTMLElement): void {
    const run = myRun();
    if (!run) return;
    renderHoldWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, client.me);
  }

  /** The choice at a Vilosten: Vila or skärp a runa. */
  private renderRest(body: HTMLElement): void {
    const run = myRun();
    if (!run) return;
    renderRestWindow({ tap: (el, fn) => this.tap(el, fn), info: (el, i, n, t) => this.info(el, i, n, t) }, body, run, client.me, () => { net.send({ t: 'run', a: 'rest' }); SFX.talk(); }, (id) => { net.send({ t: 'run', a: 'sharpen', id }); SFX.talk(); });
  }

  // ---- going home early ----

  private renderLeave(body: HTMLElement): void {
    const yes = h('button', { class: 'danger' }, `🚪 ${RUN_UI.homeYes}`);
    this.tap(yes, () => {
      this.leaving = true;
      this.leaveMs = runElapsed();
      net.send({ t: 'run', a: 'leave' });
      this.close(true);
    });
    const no = h('button', { class: 'alt' }, `↩️ ${RUN_UI.homeNo}`);
    this.tap(no, () => this.close());
    body.append(h('p', { class: 'intro' }, RUN_UI.homeSub), h('div', { class: 'actions sticky' }, no, yes));
  }

  // ---- the end of a run ----

  /** Going home alone ends the run without a message for the one who left: the summary is made from the last state. */
  private leaveSummary(): void {
    const last = runClient.last;
    if (this.gotEnded || !last || myRun()) return;
    this.gotEnded = true;
    runClient.ended = {
      outcome: 'leave',
      ms: this.leaveMs || last.elapsed,
      seeds: last.earned[client.me] ?? 0,
      zones: 0,
      runor: [...last.runor],
      level: last.level,
      spiritUsed: last.spiritUsed,
      path: last.path.map((id) => last.route.find((n) => n.id === id)?.kind).filter((k): k is NodeKind => !!k),
    };
    this.open('summary');
  }

  private renderSummary(body: HTMLElement): void {
    const e = runClient.ended;
    if (!e) return;
    const last = runClient.last;
    const lvl = levelInfo(e.level ?? last?.level ?? RUN_LEVEL_DEFAULT);
    // plan 5.3: a header, ONE row of small chips, then what comes home (big) and what does not (one muted line). No tiles.
    body.append(h('div', { class: `outcome ${e.outcome}` }, h('span', { class: 'big' }, RUN_UI.outcomes[e.outcome] ?? '🏁'), h('b', null, RUN_T.ended[e.outcome] ?? ''), h('span', { class: 'where' }, [last ? `${DUNGEON_ICON[last.boss]} ${dungeonName(last.boss)}` : '', `${lvl.icon} ${lvl.name}`].filter(Boolean).join(' · '))));
    const chip = (text: string, label: string): HTMLElement => h('span', { class: 'sum-chip', 'aria-label': label }, text);
    const chips = h('div', { class: 'sum-chips', role: 'group', 'aria-label': RUN_UI.summary }, chip(`⏱ ${ms(e.ms)}`, `${RUN_UI.time}: ${ms(e.ms)}`), chip(`👣 ${fmt(LOOK_T.sumSteps, { n: e.path?.length ?? 0 })}`, `${RUN_UI.steps}: ${e.path?.length ?? 0}`), chip(`🌟 ${fmt(LOOK_T.sumSpirits, { n: e.spiritUsed ?? 0 })}`, `${RUN_UI.spiritsUsed}: ${e.spiritUsed ?? 0}`));
    // Runmärken: how many of each the party won (never who was hit)
    if (e.medals && e.medals.some((n) => n > 0)) chips.append(h('span', { class: 'sum-chip medal-counts', role: 'group', 'aria-label': FIGHT_UI.medalsTitle }, ...[3, 2, 1].map((m) => h('span', { class: `mc m${m}`, 'aria-label': `${RUN_T.medalNames[m]}: ${e.medals![m - 1]}` }, fmt(FIGHT_UI.medalCount, { icon: RUN_T.medalIcons[m]!, n: e.medals![m - 1]! })))));
    body.append(chips);
    if (e.path?.length) body.append(h('div', { class: 'trail', title: LOOK_T.sumWay }, h('span', null, `👣 ${LOOK_T.sumWay}`), h('span', { class: 'path' }, e.path.map((k) => h('span', { title: STOP_NAMES[k] }, KIND_ICON[k])))));
    // lasting: the seeds as one big line (the silver left over turns into seeds), the trophy, the looks and what the friends found
    const keep: (HTMLElement | null)[] = [h('div', { class: 'seeds-big' }, h('b', null, `+${e.seeds} 🌱 ${LOOK_T.sumSeeds}`), e.silver === undefined ? null : h('span', { class: 'muted' }, fmt(LOOK_T.sumSeedsFrom, { run: e.seeds - seedsFromSilver(e.silver), seeds: seedsFromSilver(e.silver), silver: e.silver })))];
    if (e.trophy) keep.push(h('div', { class: 'sum-trophy' }, h('span', { class: 'pic' }, itemIcon(e.trophy, '🏆')), h('div', null, h('b', null, itemName(e.trophy).replace(/^Trofé: /, `${RUN_UI.trophy}: `)), h('span', { class: 'muted' }, RUN_UI.trophyWhere[e.trophyWhere ?? 'bag'] ?? ''))));
    keep.push(e.outcome === 'win' ? lookSummary() : null);
    for (const discovery of e.discoveries ?? []) {
      const piece = lookPiece(discovery.piece);
      if (piece) keep.push(h('p', { class: 'intro' }, `✨ ${fmt(discovery.isNew ? LOOK_T.lootFriend : LOOK_T.lootFriendShine, { name: discovery.name, piece: piece.name })}`));
    }
    if (e.comboFriend) keep.push(h('p', { class: 'intro' }, fmt(RUN_UI.comboThanks, { name: e.comboFriend })));
    const treeSave = runClient.tree ?? myPlayer()?.run;
    if (treeSave) {
      const save = { ...newRunSave(), ...treeSave };
      const suggestion = SEED_TREE.find((n) => plantError(save, n.id) === null);
      if (suggestion) keep.push(h('p', { class: 'intro' }, fmt(RUN_UI.treeSuggestion, { name: treeName(suggestion.id), cost: suggestion.cost })));
    }
    const group = (cls: string, title: string, ...rows: (HTMLElement | null)[]): HTMLElement => h('section', { class: `sum-group ${cls}`, 'aria-label': title }, h('h3', null, title), ...rows);
    body.append(group('keep', `💾 ${LOOK_T.lootKeep}`, ...keep));
    // ending with the run: the runor held and the team's silver (its seed worth is already counted above)
    body.append(group('gone', `⏳ ${LOOK_T.lootGone}`, h('p', { class: 'muted' }, LOOK_T.sumGone)));
    const home = h('button', { class: 'go' }, `🏠 ${RUN_UI.backHome}`);
    this.tap(home, () => this.close());
    const tree = h('button', { class: 'alt' }, `🌳 ${RUN_UI.treeBtn}`);
    this.tap(tree, () => this.open('tree'));
    body.append(h('div', { class: 'actions sticky' }, tree, home));
  }

  // ---- the sagaträd ----

  private renderTree(body: HTMLElement): void {
    const me = myPlayer()!;
    const t = runClient.tree ?? { seeds: me.run?.seeds ?? 0, earned: me.run?.earned ?? 0, tree: me.run?.tree ?? [], stage: 0 };
    const save = { seeds: t.seeds, earned: t.earned, tree: t.tree, runs: 0, wins: 0, wipes: 0, timeouts: 0, zones: 0, best: {}, clears: {} };
    const stage = RUN_UI.stages[Math.min(t.stage, RUN_UI.stages.length - 1)]!;
    body.append(
      h(
        'div',
        { class: 'treehead' },
        h('span', { class: 'big' }, ['🌱', '🌿', '🌳', '🌳', '🌟'][Math.min(t.stage, 4)]),
        h('div', null, h('b', null, fmt(RUN_UI.treeYou, { n: Math.floor(t.seeds) })), h('div', { class: 'small' }, `${fmt(RUN_UI.treeStage, { name: stage })} (${t.stage + 1}/${TREE_STAGES.length})`)),
      ),
      h('p', { class: 'intro' }, RUN_UI.treeSub),
    );
    const cols = h('div', { class: 'treecols' });
    const depth = (n: TreeNode): number => (n.needs ? 1 + depth(SEED_TREE.find((x) => x.id === n.needs)!) : 0);
    for (const b of BRANCHES) {
      const col = h('div', { class: `treecol ${b}` }, h('div', { class: 'bh' }, `${BRANCH_ICON[b]} ${BRANCH_NAMES[b]}`));
      const nodes = SEED_TREE.filter((n) => n.branch === b).sort((a, c) => depth(a) - depth(c) || a.cost - c.cost);
      for (const n of nodes) {
        const planted = t.tree.includes(n.id);
        const err = plantError(save, n.id);
        const state = planted ? 'planted' : err === 'needs' ? 'locked' : err === 'seeds' ? 'poor' : 'ready';
        const eff = Object.keys(n.effect)[0] ?? '';
        const el = h(
          'button',
          { class: `tnode ${state}${this.treePick === n.id ? ' sel' : ''}`, style: { marginLeft: `${depth(n) * 2}px` } },
          h('span', { class: 'ic' }, planted ? '✔' : (EFFECT_ICON[eff] ?? '🌱')),
          h('span', { class: 'nm' }, treeName(n.id)),
          h('span', { class: 'cost' }, planted ? '' : `${state === 'locked' ? '🔒 ' : ''}🌱 ${n.cost}${state === 'poor' ? ' ✖' : ''}`),
        );
        this.info(el, planted ? '✔' : (EFFECT_ICON[eff] ?? '🌱'), treeName(n.id), TREE_TEXT[n.id] ?? '');
        this.tap(el, () => {
          this.treePick = n.id;
          SFX.talk();
          this.render();
        });
        col.append(el);
      }
      cols.append(col);
    }
    body.append(cols);
    // the node looked at: what it does, and the button
    const pick = this.treePick ? SEED_TREE.find((n) => n.id === this.treePick) : null;
    if (!pick) {
      body.append(h('div', { class: 'treeinfo hint sticky' }, RUN_UI.treeHint));
      return;
    }
    const planted = t.tree.includes(pick.id);
    const err = plantError(save, pick.id);
    const need = pick.needs ? treeName(pick.needs) : '';
    const btn = h('button', { class: 'go', disabled: planted || err !== null }, planted ? `✔ ${RUN_UI.planted}` : `🌱 ${RUN_UI.plant} · ${pick.cost}`);
    this.tap(btn, () => {
      if (planted || err) return;
      net.send({ t: 'seed', a: 'plant', node: pick.id });
    });
    body.append(
      h(
        'div',
        { class: 'treeinfo sticky' },
        h('div', { class: 'ti' }, h('b', null, `${EFFECT_ICON[Object.keys(pick.effect)[0] ?? ''] ?? '🌱'} ${treeName(pick.id)}`), h('span', null, TREE_TEXT[pick.id] ?? ''), h('span', { class: 'small' }, planted ? '' : err === 'needs' ? `🔒 ${fmt(RUN_UI.needs, { name: need })}` : err === 'seeds' ? `🌱 ${RUN_UI.tooFew}` : fmt(RUN_UI.cost, { n: pick.cost }))),
        btn,
      ),
    );
  }
}

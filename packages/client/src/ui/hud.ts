// HUD: the objective chip and the little icons at the top left, the two round buttons at the top right, hotbar, toasts, touch controls.
import { A11Y_T, GARDEN_T, HOLME_T, HOTBAR_SIZE, HOUSE_T, holmeKey, MAX_HEARTS, MENU_T, RUN_UI, SPELLS, T, areaName, fmt, houseTitle, isHolmeKey, isHomeKey, isSagaKey, itemText, ownerOfHome, stackName, type ItemStack } from '@varldstradet/shared';
import { iconHtml } from './v2icons.ts';
import { Minimap } from './minimap.ts';
import { HearthHud } from './hearthhud.ts';
import './hearth.css';
import { stackIconUrl } from '@art/stackicon.ts';
import { net } from '../net.js';
import { nearbyExit } from './astra/crypt.ts';
import { activeWorld, bus, client, furnish, canFurnish, myPlayer, serverNow } from '../state.js';
import { clear, h, icon, onTap } from './dom.js';
import { cards } from './info.ts';
import { centerColumn, classifyToast, say } from './lane.ts';
import { currentObjective } from './objective.ts';
import { myRun } from '../run.ts';
import { prefs } from '../a11y.ts';
import { TouchPress, touchFeedback } from './touch-press.ts';

/** What the HUD drives on the game view (the 2D scene or the 3D view). */
export interface HudTarget {
  joystick: { dx: number; dy: number };
  runHeld: boolean;
  act(): void;
  /** A quick tap on the joystick's side of the screen (the dungeons aim at a monster tapped there). */
  tap?(clientX: number, clientY: number): void;
  /** A finger held still there for `ms` and let go. */
  hold?(clientX: number, clientY: number, ms: number): void;
}

export function slotEl(stack: ItemStack | null, opts: { selected?: boolean; picked?: boolean; dim?: boolean; key?: string; onTap?: () => void } = {}): HTMLDivElement {
  const el = h('div', { class: `slot${opts.selected ? ' selected' : ''}${opts.picked ? ' picked' : ''}${opts.dim ? ' dim' : ''}` });
  if (opts.key) el.append(h('span', { class: 'key' }, opts.key));
  if (stack) {
    const clue = stack.item === 'svart_rotflisa' ? iconHtml(stack.item, 40) : '';
    if (clue) el.insertAdjacentHTML('beforeend', clue);
    else el.append(icon(stackIconUrl(stack), stackName(stack)));
    el.dataset.infoName = stackName(stack);
    el.dataset.infoText = itemText(stack.item);
    el.setAttribute('aria-label', stackName(stack));
    if (stack.count > 1) el.append(h('span', { class: 'count' }, stack.count));
  }
  if (opts.onTap) onTap(el, opts.onTap);
  return el;
}

export class Hud {
  root: HTMLElement;
  private top: HTMLElement;
  /** What is drawn anew with every state: the little icons, hearts, the house, the boost (the objective chip, in `objSlot`, is the saga's: ui/saga.ts). */
  private chips: HTMLElement;
  private arch: HTMLElement;
  private hotbar: HTMLElement;
  private heldName: HTMLElement;
  private joy: HTMLElement;
  private joyKnob: HTMLElement;
  private menuBtn!: HTMLElement;
  minimap!: Minimap;
  /** Extra chips after the built-in ones (the 2D game adds the weather). */
  topExtras: (() => HTMLElement | null)[] = [];

  constructor(
    private ui: HTMLElement,
    private scene: () => HudTarget | null,
    private openMenu: (ui: 'inventory' | 'help') => void,
  ) {
    this.root = h('div', { class: 'hud' });
    // the top left out of a run (plan 5.4): ONE objective chip (the saga puts it in `.hud-obj`), then small passive icons (the time of day,
    // the season, the weather) and, only when they apply, hearts, whose house it is and the pizza power
    this.chips = h('div', { class: 'hud-chips' });
    this.top = h('div', { class: 'hud-top' }, h('div', { class: 'hud-obj' }), this.chips);
    // the arrow that points to the place of the objective the chip names (never a button of its own)
    this.arch = h(
      'div',
      { class: 'hud-arch', hidden: true, role: 'img', 'aria-label': GARDEN_T.archArrow },
      h('span', { class: 'ar', 'aria-hidden': 'true' }, '➤'),
      h('span', { class: 'wd', 'aria-hidden': 'true' }, GARDEN_T.archWord),
    );
    this.hotbar = h('div', { class: 'hotbar' });
    this.heldName = h('div', { class: 'hud-name' });
    this.joyKnob = h('i');
    this.joy = h('div', { class: 'joy' }, this.joyKnob);
    const zone = h('div', { class: 'joy-zone' }, this.joy);
    // the two big buttons on a touch screen: they have words too (in a fight "Slå", else "Använd")
    const act = h(
      'button',
      { class: 'act-btn', type: 'button', 'aria-label': `${A11Y_T.hit} / ${A11Y_T.use}` },
      h('span', { class: 'ic' }, '✋'),
      h('span', { class: 'lb use' }, A11Y_T.use),
      h('span', { class: 'lb hit' }, A11Y_T.hit),
    );
    cards.info(act, '✋', `${A11Y_T.hit} / ${A11Y_T.use}`, A11Y_T.hitText);
    cards.press(act, () => this.scene()?.act());
    const hitLabel = act.querySelector<HTMLElement>('.lb.hit')!;
    let leaving = false;
    bus.on('state', () => {
      const me = myPlayer();
      const near = !!(me && nearbyExit(me, activeWorld()));
      if (near === leaving) return;
      leaving = near;
      hitLabel.textContent = near ? 'Gå ut' : A11Y_T.hit;
      act.setAttribute('aria-label', near ? 'Gå ut till Midgård' : A11Y_T.hit + ' / ' + A11Y_T.use);
    });
    const run = h('button', { class: 'run-btn', type: 'button', 'aria-label': A11Y_T.run }, h('span', { class: 'ic' }, '🏃'), h('span', { class: 'lb' }, A11Y_T.run));
    const setRun = (v: boolean) => {
      const s = this.scene();
      if (s) s.runHeld = v;
    };
    run.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setRun(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) run.addEventListener(ev, () => setRun(false));
    // The top right: two round buttons, in a run as out of one: the map (the little map of where you are; in a run the map of the road)
    // and ☰, which opens the menu with everything else (ui/hudmenu.ts). The Logg is a tile in the menu.
    // ☰ stands in the corner, where it is easiest to hit.
    const mapBtn = this.roundBtn('🧭', () => this.toggleMap(), A11Y_T.map, A11Y_T.btnMap);
    mapBtn.classList.add('map-btn');
    const routeBtn = this.roundBtn('🗺️', () => document.dispatchEvent(new Event('vt:runmap')), RUN_UI.route, RUN_UI.infoMap);
    routeBtn.classList.add('route-btn');
    // (onTap, not cards.tap: while "Förklara" is on the menu still opens, and the mode is turned off in it)
    const menuBtn = (this.menuBtn = h('button', { class: 'round hud-menu-btn', type: 'button', 'aria-label': MENU_T.title, 'aria-haspopup': 'dialog' }, '☰'));
    cards.info(menuBtn, '☰', MENU_T.title, `${MENU_T.btnInfo} ${GARDEN_T.menuKeyInfo}`);
    onTap(menuBtn, () => document.dispatchEvent(new Event('vt:menu')));
    const right = h('div', { class: 'hud-right' }, mapBtn, routeBtn, menuBtn);
    this.minimap = new Minimap();
    document.addEventListener('vt:minimap', () => this.toggleMap());
    this.root.append(this.top, right, this.arch, this.hotbar, this.heldName, zone, act, run, this.minimap.el);
    // v2: Astra's HUD frame over the game (the old top row and round buttons make way, see hearth.css)
    this.v2 = new HearthHud(openMenu);
    this.root.classList.add('v2');
    this.root.prepend(this.v2.el);
    document.body.classList.add('v2hud');
    centerColumn(this.root);
    ui.append(this.root);
    this.setupJoystick(zone);

    bus.on('me', () => this.render());
    bus.on('area', () => this.renderFurnish());
    bus.on('state', () => this.renderTop());
    bus.on('day', () => this.renderTop());
    // long ones (how to let the microphone in) stay long enough to be read: the lane times a message by its length
    bus.on('toast', (text) => this.toast(text));
    // the arch's arrow follows you as you walk (it is only worked out while it is shown)
    bus.on('me', () => this.placeArch());
    window.setInterval(() => this.placeArch(), 200);
    this.render();
  }

  private roundBtn(label: string, fn: () => void, name: string, text: string): HTMLElement {
    const b = h('button', { class: 'round', type: 'button' }, label);
    cards.info(b, label, name, text);
    cards.tap(b, fn);
    return b;
  }

  /** A message in the lane (and the log). `ms` only to stay longer than the reading time. */
  toast(text: string, ms = 0): void {
    say(text, { kind: classifyToast(text, !!myRun()), ...(ms ? { ms: Math.max(ms, 3500) } : {}) });
  }

  /** Möblera on or off (only in your own house). */
  toggleFurnish(): void {
    if (!canFurnish()) return;
    furnish.on = !furnish.on;
    this.toast(furnish.on ? HOUSE_T.furnishOn : HOUSE_T.furnishOff, furnish.on ? 4500 : 2000);
    this.render();
  }

  private renderFurnish(): void {
    if (!canFurnish()) furnish.on = false;
    // Möblera is in the menu: while it is on, ☰ carries a little chair, so it is plain where to turn it off
    this.menuBtn.classList.toggle('furnishing', furnish.on);
  }

  private v2: HearthHud;
  /** v2: the map is Astra's painted realm map overlay; the old drawn minimap stays hidden. */
  toggleMap(): void {
    this.v2.toggleMap();
  }

  render(): void {
    this.v2.render();
    this.renderTop();
    this.renderFurnish();
    const me = myPlayer();
    clear(this.hotbar);
    // Only furnishing uses quick slots. The backpack still selects items for other actions.
    this.heldName.textContent = '';
    this.hotbar.hidden = true;
    if (!me || !furnish.on) return;
    const hasStuff = me.inventory.slice(0, HOTBAR_SIZE).some(Boolean);
    this.hotbar.hidden = !hasStuff;
    // plan 5.1: only the slots in use and one empty one after them (to put something in); the keys 1–8 and LB/RB still count all eight
    const lastUsed = me.inventory.slice(0, HOTBAR_SIZE).reduce((n, st, i) => (st ? i + 1 : n), 0);
    const shown = Math.min(HOTBAR_SIZE, Math.max(lastUsed + 1, me.selected + 1));
    for (let i = 0; hasStuff && i < shown; i++) {
      const s = me.inventory[i] ?? null;
      this.hotbar.append(
        slotEl(s, {
          selected: me.selected === i,
          key: String(i + 1),
          onTap: () => {
            if (me.selected === i) this.openMenu('inventory');
            else this.select(i);
          },
        }),
      );
    }
    const held = me.inventory[me.selected];
    this.heldName.textContent = held ? stackName(held) : '';
  }

  select(i: number): void {
    const me = myPlayer();
    if (!me || !furnish.on || !canFurnish()) return;
    me.selected = i;
    net.send({ t: 'select', slot: i });
    this.render();
  }

  renderTop(): void {
    const me = myPlayer();
    clear(this.chips);
    const chips = this.chips;
    // the time of day and the season are small passive icons: they tell, nothing to press (the level and the stars are in the objective chip's details)
    const icon = (glyph: string, label: string): void => void chips.append(h('span', { class: 'hud-icon', role: 'img', 'aria-label': label, title: label }, glyph));
    const f = client.timeMs / (10 * 60 * 1000);
    const part = f < 0.3 ? 0 : f < 0.65 ? 1 : f < 0.8 ? 2 : 3;
    icon(['🌅', '☀️', '🌇', '🌙'][part]!, fmt(GARDEN_T.dayTime, { name: GARDEN_T.dayNames[part]! }));
    if (client.season !== 'none') {
      const glyph = { halloween: '🎃', jul: '🎄', pask: '🐣', midsommar: '🌸', none: '' }[client.season];
      icon(glyph, fmt(GARDEN_T.seasonName, { name: GARDEN_T.seasons[client.season] ?? '' }));
    }
    for (const extra of this.topExtras) {
      const el = extra();
      if (el) chips.append(el);
    }
    // (no purse: nothing in the game spends kronor any more; the shop, the smithy and the crafts are gone)
    // pizza power, or a berserker's rage in a dungeon
    if (me && me.boostUntil !== undefined && me.boostUntil > serverNow())
      chips.append(isSagaKey(me.area) ? h('div', { class: 'chip', title: SPELLS.raseri?.name }, '🔥💨') : h('div', { class: 'chip', title: T.pizzaPower }, '🍕💨'));
    // hearts: in the cave, when hurt, and always while walking the world as a hero
    if (me && me.hearts < MAX_HEARTS)
      chips.append(h('div', { class: 'chip hearts' }, '❤️'.repeat(Math.max(0, me.hearts)) + '🖤'.repeat(Math.max(0, MAX_HEARTS - me.hearts))));
    if (me && isHomeKey(me.area)) {
      // whose house this is
      const owner = client.world?.players[ownerOfHome(me.area)];
      chips.append(h('div', { class: 'chip house' }, `🏠 ${owner && owner.id !== me.id ? houseTitle(owner.name) : HOUSE_T.myHouse}`));
    } else if (me && isHolmeKey(me.area)) chips.append(h('div', { class: 'chip house' }, `🏝️ ${areaName(me.area, client.world ?? undefined)}`));
    // Vegvisir: home in one tap, from the town or someone else's holme
    if (me && ((me.area === 'farm' && client.world?.terrain.includes('void')) || (isHolmeKey(me.area) && me.area !== holmeKey(me.id)))) {
      const home = h('button', { type: 'button', class: 'chip house', title: HOLME_T.pickHome }, `🧭 ${HOLME_T.goHome}`);
      onTap(home, () => net.send({ t: 'holme', a: 'visit' }));
      chips.append(home);
    } else if (me && isSagaKey(me.area)) chips.append(h('div', { class: 'chip' }, `⚔️ ${areaName(me.area)}`));
  }

  /**
   * The arrow to the objective's place (plan 5.4): the SAME target the chip names (Völvan, the arch, the villager to hand in to), so a child
   * has one goal at a time. It shows only when the place is off the screen, at the edge, pointing the way; on the screen there is nothing to
   * point at (villagers carry their own ❗ marker), and a step with no one place (a task out in the world) has no arrow. The hero
   * is drawn at the middle of the screen, so the way from there is the way to the target.
   */
  private placeArch(): void {
    const me = myPlayer();
    const target = me && me.area === 'farm' && !myRun() ? currentObjective(me, client.world ?? undefined).target : undefined;
    const z = zoomPx();
    const sx = target && me ? (target.x - me.x) * z : 0;
    const sy = target && me ? (target.y - me.y) * z : 0;
    // (screen coordinates; the HUD's own box may be larger than the window, so it is only used to turn them into its own)
    const rootBox = this.root.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topMargin = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-top')) || 96) + 36;
    const left = 48;
    const right = vw - 48;
    const bottom = vh - 168;
    const cx = vw / 2;
    const cy = vh / 2;
    let x = cx + sx;
    let y = cy + sy;
    // a villager or the arch on the screen needs no arrow (villagers have their own ❗ over the head, and it would hide them);
    // the margin keeps it from flickering at the edge
    const m = 40;
    const onScreen = x >= left - m && x <= right + m && y >= topMargin - m && y <= bottom + m;
    this.arch.hidden = !target || onScreen;
    if (this.arch.hidden || !target) return;
    // off the screen: along the line from the hero, at the edge
    const angle = Math.atan2(sy, sx);
    const t = Math.min(sx === 0 ? Infinity : (sx > 0 ? right - cx : left - cx) / sx, sy === 0 ? Infinity : (sy > 0 ? bottom - cy : topMargin - cy) / sy);
    x = cx + sx * t;
    y = cy + sy * t;
    this.arch.style.left = `${Math.round(x - rootBox.left)}px`;
    this.arch.style.top = `${Math.round(y - rootBox.top)}px`;
    this.arch.style.setProperty('--ang', `${angle}rad`);
    const wd = this.arch.querySelector('.wd');
    if (wd && wd.textContent !== target.name) wd.textContent = target.name;
    this.arch.setAttribute('aria-label', fmt(GARDEN_T.pointerTo, { name: target.name }));
  }

  private setupJoystick(zone: HTMLElement): void {
    let active = false;
    let ox = 0;
    let oy = 0;
    let id = -1;
    /** When and where the finger came down, to tell a tap from a push of the stick. */
    let downAt = 0;
    let moved = 0;
    const presses = new TouchPress(
      (x, y) => this.scene()?.tap?.(x, y),
      (x, y) => this.scene()?.hold?.(x, y, Infinity),
      touchFeedback(),
    );
    const radius = () => 14 * zoomPx();
    const set = (dx: number, dy: number) => {
      const s = this.scene();
      if (s) s.joystick = { dx, dy };
    };
    zone.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') {
        presses.down(e.pointerId, e.clientX, e.clientY, prefs().hold, 3 * zoomPx());
        zone.setPointerCapture(e.pointerId);
      }
      if (active) return;
      active = true;
      id = e.pointerId;
      downAt = performance.now();
      moved = 0;
      const r = zone.getBoundingClientRect();
      ox = e.clientX - r.left;
      oy = e.clientY - r.top;
      this.joy.style.left = `${ox}px`;
      this.joy.style.top = `${oy}px`;
      this.joy.style.display = 'block';
      this.joyKnob.style.transform = 'translate(-50%,-50%)';
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') presses.move(e.pointerId, e.clientX, e.clientY);
      if (!active || e.pointerId !== id) return;
      const r = zone.getBoundingClientRect();
      let dx = e.clientX - r.left - ox;
      let dy = e.clientY - r.top - oy;
      const len = Math.hypot(dx, dy);
      moved = Math.max(moved, len);
      const rad = radius();
      if (len > rad) {
        dx = (dx / len) * rad;
        dy = (dy / len) * rad;
      }
      this.joyKnob.style.transform = `translate(-50%,-50%) translate(${dx}px, ${dy}px)`;
      const dead = rad * 0.2;
      if (len < dead) set(0, 0);
      else set(dx / rad, dy / rad);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        if (e.type === 'pointerup') presses.up(e.pointerId, e.clientX, e.clientY);
        else presses.cancel(e.pointerId);
      }
      if (e.pointerId !== id) return;
      active = false;
      this.joy.style.display = 'none';
      set(0, 0);
      if (e.pointerType === 'mouse' && e.type === 'pointerup' && moved < 3 * zoomPx() && performance.now() - downAt < 350) this.scene()?.tap?.(e.clientX, e.clientY);
      // a finger held still on the stick's side: a long press there (Märke: mark the monster under it)
      else if (e.pointerType === 'mouse' && e.type === 'pointerup' && moved < 3 * zoomPx()) this.scene()?.hold?.(e.clientX, e.clientY, performance.now() - downAt);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    zone.addEventListener('lostpointercapture', end);
  }
}

export const zoomPx = (): number => Number(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 4;

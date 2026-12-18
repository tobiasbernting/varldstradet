// Game controllers (Gamepad API, "standard" layout: Xbox/PlayStation/Switch pads in a browser).
// Polled once per animation frame.
//
// Playing: left stick walks, A/X/RT uses, B/LT/L3 runs, LB/RB and d-pad left/right pick a tool, Y backpack,
// d-pad up emotes, d-pad down minimap, Start help, Select/Back book.
// In a dungeon: X, Y, B and RB are spells 1–4, LB a potion, d-pad left/right the next monster, Select backpack,
// LT/L3 runs.
// Menus: stick/d-pad moves a highlight between buttons, A presses, B closes, right stick scrolls.
import { hugin } from './hugin.ts';
import { cycleTarget, fightMode, inSaga } from '../saga.ts';
import { setDevice } from '../a11y.ts';
import { canFurnish, myPlayer } from '../state.ts';
import { petToggle } from './social.ts';
import type { Hud, HudTarget } from './hud.ts';
import type { Menus } from './menus.ts';

/** A window the controller can close with B (the menus, the saga's windows). */
interface Closable {
  isOpen(): boolean;
  close(): void;
}

const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, Back: 8, Start: 9, L3: 10, R3: 11, Up: 12, Down: 13, Left: 14, Right: 15 } as const;

const DEAD = 0.2;
const NAV_DELAY = 380;
const NAV_REPEAT = 130;
const FOCUSABLE = 'button:not(:disabled), input, select, textarea, [role=button]:not([aria-disabled=true]), [tabindex="0"], .slot, .swatch, .card, .worldmap .cell.known';

function dead(v: number): number {
  const a = Math.abs(v);
  return a < DEAD ? 0 : (Math.sign(v) * (a - DEAD)) / (1 - DEAD);
}

export function initGamepad(opts: {
  ui: HTMLElement;
  target: () => HudTarget | null;
  menus: Menus;
  /** Every window B should close; menus first. */
  windows: Closable[];
  hud: Hud;
}): void {
  const { ui, target, menus, windows, hud } = opts;
  let prev: boolean[] = [];
  let pressed: boolean[] = [];
  let axes = [0, 0, 0, 0];
  let active = false;
  let moving = false;
  let focus: HTMLElement | null = null;
  let focusAt = { x: 0, y: 0 };
  /** LT + Start: the focus ring walks over the HUD's own buttons (B or Start gives the controls back to play). */
  let hudMode = false;
  let navDir = '';
  let focusIndex = -1;
  let lastRoot: HTMLElement | null = null;
  let navNext = 0;
  let last = performance.now();

  window.addEventListener('gamepadconnected', () => hud.toast('🎮 Handkontroll ansluten'));
  window.addEventListener('gamepaddisconnected', () => {
    if (!navigator.getGamepads().some(Boolean)) setActive(false);
  });
  // the mouse or a finger takes over again
  for (const ev of ['mousedown', 'touchstart', 'keydown']) window.addEventListener(ev, () => setActive(false), { capture: true });

  function setActive(on: boolean): void {
    if (active === on) return;
    active = on;
    if (on) setDevice('pad');
    if (!on) {
      stopPlaying();
      setFocus(null);
    }
  }

  /** Every connected pad counts, so either of two kids' pads works (they just share the player). */
  function read(): boolean {
    const pads = navigator.getGamepads?.() ?? [];
    const b: boolean[] = [];
    const ax = [0, 0, 0, 0];
    let any = false;
    for (const p of pads) {
      if (!p || !p.connected) continue;
      any = true;
      p.buttons.forEach((btn, i) => (b[i] = b[i] || btn.pressed || btn.value > 0.5));
      for (let i = 0; i < 4; i++) {
        const v = dead(p.axes[i] ?? 0);
        if (Math.abs(v) > Math.abs(ax[i]!)) ax[i] = v;
      }
    }
    prev = pressed;
    pressed = b;
    axes = ax;
    return any;
  }

  const down = (i: number) => !!pressed[i];
  const hit = (i: number) => !!pressed[i] && !prev[i];

  /** The open window, or the character picker before the game starts. */
  function menuRoot(): HTMLElement | null {
    if (windows.some((w) => w.isOpen())) return [...ui.querySelectorAll<HTMLElement>('.modal')].pop() ?? null;
    return document.querySelector<HTMLElement>('.picker');
  }

  function frame(): void {
    requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!read()) return;
    if (!active && (pressed.some(Boolean) || axes.some((v) => v !== 0))) setActive(true);
    if (!active) return;
    const root = menuRoot();
    if (root) {
      stopPlaying();
      menuFrame(root, dt, now);
    } else if (hudMode) {
      stopPlaying();
      menuFrame(ui.querySelector<HTMLElement>('.hud') ?? ui, dt, now);
    } else {
      setFocus(null);
      lastRoot = null;
      playFrame();
    }
  }
  requestAnimationFrame(frame);

  function stopPlaying(): void {
    const t = target();
    if (!t) return;
    if (moving) {
      t.joystick.dx = 0;
      t.joystick.dy = 0;
      moving = false;
      t.runHeld = false;
    }
  }

  function playFrame(): void {
    const t = target();
    if (!t) return;
    // walking: write the stick only while it's used, so the touch joystick keeps working
    const [lx, ly] = axes as [number, number];
    if (lx !== 0 || ly !== 0) {
      const len = Math.hypot(lx, ly);
      t.joystick.dx = len > 1 ? lx / len : lx;
      t.joystick.dy = len > 1 ? ly / len : ly;
      moving = true;
    } else if (moving) {
      t.joystick.dx = 0;
      t.joystick.dy = 0;
      t.runHeld = false;
      moving = false;
    }
    // only while the pad moves you, so a touch run button isn't let go of
    if (moving) t.runHeld = down(B.LT) || down(B.L3) || (!fightMode() && down(B.B));
    // (in a fight up on the d-pad is the explain mode, see below; emotes are in the HUD)
    if (hit(B.Up) && !fightMode()) menus.toggle('emotes');
    // down on the d-pad: the minimap; in a dungeon it is Märke (the skull on the monster you aim at), the map is in the HUD
    if (hit(B.Down)) {
      if (inSaga()) document.dispatchEvent(new Event('vt:mark'));
      else hud.minimap.toggle();
    }
    if (hit(B.Start) && down(B.LT)) {
      hudMode = true;
      return;
    }
    if (hit(B.Start)) menus.toggle('help');
    // the pet in or out: the right stick (in a fight that is the explain mode, so there it is LT held + the right stick)
    if (hit(B.R3) && (!fightMode() || down(B.LT))) petToggle();

    if (fightMode()) {
      // no hotbar in a fight (a dungeon, or hero mode out in the world): the face buttons are the spells, like the keys 1–4
      // LT held and A: the party's horn (two buttons, so the one blow of a stop is never an accident)
      if (hit(B.A) && down(B.LT)) document.dispatchEvent(new Event('vt:horn'));
      else if (hit(B.A) || hit(B.RT)) t.act();
      // (the spell bar decides: a spell goes off, or its card comes up while the explain mode is on)
      // (B thanks Hugin when he is there with a tip, instead of casting)
      const thanked = hit(B.B) && hugin.thank();
      [B.X, B.Y, B.B, B.RB, B.LB].forEach((b, i) => hit(b) && !(b === B.B && thanked) && document.dispatchEvent(new CustomEvent('vt:spell', { detail: i })));
      // R3 or up on the d-pad: the explain mode (the ? button)
      if ((hit(B.R3) && !down(B.LT)) || hit(B.Up)) document.dispatchEvent(new Event('vt:explain'));
      if (hit(B.Left) || hit(B.Right)) cycleTarget();
      // Select: the backpack in a dungeon, the gear window out in the world
      if (hit(B.Back)) {
        if (inSaga()) menus.toggle('inventory');
        else document.dispatchEvent(new Event('vt:gear'));
      }
      return;
    }
    if (hit(B.A) || hit(B.X) || hit(B.RT)) t.act();
    const slot = hotbarStep();
    if (slot !== null) hud.select(slot);
    if (hit(B.Y)) menus.toggle('inventory');
    // in your own house Select is Möblera, else the book
    if (hit(B.Back)) {
      if (canFurnish()) hud.toggleFurnish();
      else document.dispatchEvent(new Event('vt:journal'));
    }
  }

  /** The hotbar slot after LB/RB or d-pad left/right, or null. */
  function hotbarStep(): number | null {
    const dir = hit(B.RB) || hit(B.Right) ? 1 : hit(B.LB) || hit(B.Left) ? -1 : 0;
    if (!dir) return null;
    const me = myPlayer();
    return me ? (me.selected + dir + 8) % 8 : null;
  }

  // ------------------------------------------------------------------ menus

  function setFocus(el: HTMLElement | null): void {
    if (focus === el) return;
    focus?.classList.remove('pad-focus');
    focus = el;
    if (!el) return;
    el.classList.add('pad-focus');
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = el.getBoundingClientRect();
    focusAt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function focusables(root: HTMLElement): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((e) => e.offsetParent !== null);
  }

  function menuFrame(root: HTMLElement, dt: number, now: number): void {
    const list = focusables(root);
    // menus redraw themselves when the game state changes: keep the highlight where it was
    if (!focus || !focus.isConnected || !root.contains(focus)) {
      focus?.classList.remove('pad-focus');
      focus = null;
      // a window that redrew itself (a toggle, a purchase): the thing in the same place in the list gets the ring back
      const same = focusIndex >= 0 && root === lastRoot ? list[Math.min(focusIndex, list.length - 1)] : undefined;
      // a window that has just opened and put the focus on one of its own things (the menu's first tile): the ring starts there
      const own = root !== lastRoot && root.classList.contains('modal') && document.activeElement instanceof HTMLElement && list.includes(document.activeElement) ? document.activeElement : undefined;
      setFocus(same ?? own ?? nearest(list, focusAt) ?? null);
    }
    lastRoot = root;
    focusIndex = focus ? list.indexOf(focus) : -1;

    const [lx, ly, , ry] = axes as [number, number, number, number];
    const dir =
      down(B.Up) || ly < -0.5 ? 'up' : down(B.Down) || ly > 0.5 ? 'down' : down(B.Left) || lx < -0.5 ? 'left' : down(B.Right) || lx > 0.5 ? 'right' : '';
    if (dir !== navDir) {
      navDir = dir;
      navNext = now + NAV_DELAY;
      if (dir) move(list, dir);
    } else if (dir && now >= navNext) {
      navNext = now + NAV_REPEAT;
      move(list, dir);
    }
    if (ry !== 0) root.querySelector('.body')?.scrollBy(0, ry * 600 * dt);

    if (hit(B.A) && focus) {
      if (focus instanceof HTMLInputElement || focus instanceof HTMLTextAreaElement || focus instanceof HTMLSelectElement) focus.focus();
      else focus.click();
    }
    const open = windows.find((w) => w.isOpen());
    if (hit(B.B) || hit(B.Start)) {
      if (open) open.close();
      else if (hudMode) {
        hudMode = false;
        setFocus(null);
      } else root.querySelector<HTMLElement>('button.alt')?.click(); // the picker's "back"
    }
    if ((hit(B.Y) || hit(B.Back)) && open === menus) menus.close();
  }

  function centre(e: HTMLElement): { x: number; y: number } {
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  function nearest(list: HTMLElement[], p: { x: number; y: number }): HTMLElement | undefined {
    let best: HTMLElement | undefined;
    let bestD = Infinity;
    for (const e of list) {
      const c = centre(e);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** Spatial navigation: the closest element in that direction, favouring ones in line with us. */
  function move(list: HTMLElement[], dir: string): void {
    if (!focus) return setFocus(list[0] ?? null);
    const from = centre(focus);
    const [ux, uy] = dir === 'up' ? [0, -1] : dir === 'down' ? [0, 1] : dir === 'left' ? [-1, 0] : [1, 0];
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const e of list) {
      if (e === focus) continue;
      const c = centre(e);
      const along = (c.x - from.x) * ux + (c.y - from.y) * uy;
      if (along < 4) continue;
      const across = Math.abs((c.x - from.x) * uy - (c.y - from.y) * ux);
      // a sticky bar at the foot of a window (Starta, the reroll) is always on screen: things scrolled out of view above it come first
      const score = along + across * 2.5 + (e.closest('.sticky') && !focus.closest('.sticky') ? 4000 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    if (best) setFocus(best);
  }
}

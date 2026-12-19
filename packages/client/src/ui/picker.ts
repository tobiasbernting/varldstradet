// "Vem är du?" – character picker and creator.
// The roster: a single column of wide rows beside animated scenery (pickerscene.ts), or below it as a header when the window is
// taller than wide or too narrow for the split. Each row shows the hero as they last went into a run (class, clothes, gear:
// pickersprite.ts), the name over the class, and one activation (tap, click, Enter, Space or the pad's A) enters the game.
// The picker sits outside the game's 16:9 stage, on the whole window, under the stage so the settings window opens over it.
import { A11Y_T, CLASSES, ITEMS, T, itemName, type Appearance, type PlayerSummary } from '@varldstradet/shared';
import { HAIR_COLORS, HAIR_STYLES, SKIN_TONES } from '@art/characters.ts';
import { portraitUrl } from '@art/textures.ts';
import { toGate } from '../net.js';
import { rememberedPlayer } from '../state.js';
import { prefs, TEXT_SCALE } from '../a11y.ts';
import { scan } from './access.ts';
import { clear, h, onTap } from './dom.js';
import { SCENES, sceneView, type SceneView } from './pickerscene.ts';
import { drawPickerSprite, SPRITE_H, SPRITE_W } from './pickersprite.ts';
import { paintedArt } from './painted.ts';
import { pickerLook, stackedFor } from './pickerlayout.ts';

const STYLE_NAMES: Record<string, string> = { short: 'Kort', long: 'Långt', curly: 'Lockigt', ponytail: 'Tofs', bald: 'Inget' };
const STARTER_SHIRTS = ['shirt_red', 'shirt_blue', 'shirt_green', 'shirt_yellow'];
export class Picker {
  root: HTMLElement;
  private canCreate = true;
  /** Set once a hero is picked: a second activation (a double tap, Enter then Space) does nothing. */
  private picked = false;
  private scene: SceneView | null = null;
  private sceneBox: HTMLElement;
  private caption: HTMLElement;
  private dots: HTMLElement[] = [];
  /** The roster side: the heading, the list and the actions, or the creator. */
  private panel: HTMLElement;
  private onResize = (): void => this.layout();

  constructor(
    private ui: HTMLElement,
    private onPick: (id: string) => void,
    private startingHero?: HTMLCanvasElement,
  ) {
    this.root = h('div', { class: 'picker' });
    const canvas = h('canvas', { class: 'pk-canvas', 'aria-hidden': 'true' });
    const [pre, main] = T.title.includes(' om ') ? [T.title.slice(0, T.title.indexOf(' om ') + 3), T.title.slice(T.title.indexOf(' om ') + 4)] : ['', T.title];
    this.caption = h('div', { class: 'pk-caption' });
    this.dots = SCENES.map(() => h('span', { class: 'pk-dot' }));
    this.sceneBox = h(
      'div',
      { class: 'pk-scene' },
      canvas,
      h('div', { class: 'pk-words' }, h('h1', { class: 'pk-title' }, pre ? h('span', { class: 'pk-pre' }, pre) : '', h('span', { class: 'pk-main' }, main)), h('div', { class: 'pk-place', 'aria-hidden': 'true' }, this.caption, h('div', { class: 'pk-dots' }, ...this.dots))),
    );
    this.panel = h('div', { class: 'pk-panel' });
    this.root.append(this.sceneBox, this.panel, h('div', { class: 'pk-timber', 'aria-hidden': 'true' }));
    this.scene = sceneView(canvas as HTMLCanvasElement, this.sceneBox);
    this.scene.onScene = (i) => this.showPlace(i);
    this.showPlace(0);
  }

  /** Moves the scenery to a time in its cycle (s): for review captures. */
  seekScene(t: number): void {
    this.scene?.seek(t);
  }

  private showPlace(i: number): void {
    this.caption.textContent = SCENES[i]!.name;
    this.dots.forEach((d, j) => d.classList.toggle('on', j === i));
    this.root.dataset.scene = String(i);
  }

  /** Split or stacked, from the window's size and the text size. */
  private layout(): void {
    const stacked = stackedFor(window.innerWidth, window.innerHeight, TEXT_SCALE[prefs().text]);
    this.root.classList.toggle('stacked', stacked);
    this.scene?.setMode(stacked ? 'stacked' : 'split');
  }

  async show(): Promise<void> {
    if (!this.root.isConnected) {
      // on the whole window, under the game's stage (where the settings window opens)
      const stage = document.getElementById('stage');
      if (stage?.parentNode) stage.before(this.root);
      else this.ui.append(this.root);
      window.addEventListener('resize', this.onResize);
      document.addEventListener('vt:prefs', this.onResize);
    }
    this.picked = false;
    this.layout();
    this.scene?.start();
    this.root.classList.remove('creating');
    clear(this.panel);
    this.panel.append(h('div', { class: 'pk-roster' }, h('h2', { class: 'pk-head' }, T.whoAreYou), h('p', { class: 'pk-status', role: 'status' }, T.connecting)));
    let players: PlayerSummary[] = [];
    try {
      const res = await fetch('/api/players', { cache: 'no-store' });
      if (res.status === 403) return toGate();
      players = (await res.json()) as PlayerSummary[];
      // With access control on, guest devices may only create a character or two
      const me = await fetch('/api/me', { cache: 'no-store' });
      this.canCreate = !me.ok || ((await me.json().catch(() => ({}))) as { canCreate?: boolean }).canCreate !== false;
    } catch {
      this.panel.querySelector('.pk-status')!.textContent = T.disconnected;
      setTimeout(() => {
        if (this.root.isConnected && !this.picked) void this.show();
      }, 2000);
      return;
    }
    if (this.picked || !this.root.isConnected) return;
    this.renderList(players);
  }

  hide(): void {
    this.scene?.stop();
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('vt:prefs', this.onResize);
    this.root.remove();
  }

  private pick(id: string): void {
    if (this.picked) return;
    this.picked = true;
    this.onPick(id);
  }

  private renderList(players: PlayerSummary[]): void {
    clear(this.panel);
    const last = rememberedPlayer();
    const list = h('div', { class: 'pk-list', role: 'list' });
    const rows: HTMLButtonElement[] = [];
    for (const p of players) {
      const look = pickerLook(p);
      // with the painted art: the painting of the class they last played (or the classless starter), in the same box
      const painted = paintedArt()?.still(p.preview?.cls ?? 'hird', SPRITE_W * 4, SPRITE_H * 4);
      const sprite: HTMLElement = painted ? h('img', { src: painted, alt: '', draggable: 'false' }) : drawPickerSprite(p.appearance, look.outfit, look.gear);
      sprite.className = painted ? 'pk-sprite painted' : 'pk-sprite';
      sprite.setAttribute('aria-hidden', 'true');
      const cls = p.preview ? CLASSES[p.preview.cls]?.name : undefined;
      const row = h(
        'button',
        { class: `pk-row${p.id === last ? ' last' : ''}`, type: 'button', 'data-id': p.id, 'aria-label': cls ? `${p.name}, ${cls}` : p.name },
        sprite,
        h('span', { class: 'pk-who' }, h('span', { class: 'pk-name' }, p.name), cls ? h('span', { class: 'pk-cls' }, cls) : ''),
        h('span', { class: 'pk-arrow', 'aria-hidden': 'true' }),
      ) as HTMLButtonElement;
      // a click is what a tap, a mouse, Enter, Space and the pad's A all end in; a finger that drags scrolls instead (no click)
      row.addEventListener('click', () => this.pick(p.id));
      row.addEventListener('focus', () => row.scrollIntoView({ block: 'nearest' }));
      rows.push(row);
      list.append(h('div', { role: 'listitem' }, row));
    }
    // arrow keys walk the list
    list.addEventListener('keydown', (e) => {
      const i = rows.indexOf(document.activeElement as HTMLButtonElement);
      if (i < 0) return;
      const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : -2;
      if (to === -2) return;
      e.preventDefault();
      e.stopPropagation();
      rows[Math.max(0, Math.min(rows.length - 1, to))]?.focus();
    });
    const actions = h('div', { class: 'pk-actions' });
    if (this.canCreate) {
      const add = h('button', { class: 'pk-new', type: 'button' }, h('span', { 'aria-hidden': 'true' }, '+ '), T.newCharacter);
      onTap(add, () => this.renderCreator());
      actions.append(add);
    }
    const settings = h('button', { class: 'pk-settings', type: 'button' }, A11Y_T.settings);
    onTap(settings, () => document.dispatchEvent(new Event('vt:settings')));
    actions.append(settings);
    this.panel.append(h('div', { class: 'pk-roster' }, h('h2', { class: 'pk-head' }, T.whoAreYou), list, actions));
    // the remembered hero has the focus (Enter plays them), without moving the page
    const mine = rows.find((r) => r.dataset.id === last);
    if (mine) {
      mine.focus({ preventScroll: true });
      mine.scrollIntoView({ block: 'nearest' });
    }
  }

  private renderCreator(): void {
    clear(this.panel);
    this.root.classList.add('creating');
    const appearance: Appearance = { skin: SKIN_TONES[1]!, hair: HAIR_COLORS[3]!, hairStyle: 'short' };
    let shirt = 'shirt_blue';
    const preview = h('img', { class: 'portrait', style: { width: '48px' } });
    const refresh = () => {
      preview.src = portraitUrl(appearance, { shirt, pants: 'pants_blue', shoes: 'shoes_boots' }, 6);
      preview.style.width = `calc(48 * var(--u))`;
      preview.style.height = `calc(96 * var(--u))`;
      swatchesSkin.querySelectorAll('.swatch').forEach((el, i) => el.classList.toggle('on', SKIN_TONES[i] === appearance.skin));
      swatchesHair.querySelectorAll('.swatch').forEach((el, i) => el.classList.toggle('on', HAIR_COLORS[i] === appearance.hair));
      swatchesShirt.querySelectorAll('.swatch').forEach((el, i) => el.classList.toggle('on', STARTER_SHIRTS[i] === shirt));
      styleBtns.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.style === appearance.hairStyle));
    };
    const swatches = (colors: string[], get: () => string, set: (c: string) => void, label: string) => {
      const el = h('div', { class: 'swatches', role: 'group', 'aria-label': label });
      colors.forEach((c, i) => {
        const s = h('div', { class: `swatch${get() === c ? ' on' : ''}`, style: { background: c }, 'aria-label': `${label} ${i + 1}` });
        onTap(s, () => {
          set(c);
          refresh();
        });
        el.append(s);
      });
      return el;
    };
    const swatchesSkin = swatches(SKIN_TONES, () => appearance.skin, (c) => (appearance.skin = c), T.skin);
    const swatchesHair = swatches(HAIR_COLORS, () => appearance.hair, (c) => (appearance.hair = c), T.hair);
    const swatchesShirt = swatches(
      STARTER_SHIRTS.map((id) => ITEMS[id]!.clothing!.color),
      () => ITEMS[shirt]!.clothing!.color,
      (c) => (shirt = STARTER_SHIRTS.find((id) => ITEMS[id]!.clothing!.color === c) ?? shirt),
      A11Y_T.shirt,
    );
    const styleBtns = h('div', { class: 'tabs' });
    for (const s of HAIR_STYLES) {
      const b = h('button', { 'data-style': s, class: appearance.hairStyle === s ? 'on' : '' }, STYLE_NAMES[s] ?? s);
      onTap(b, () => {
        appearance.hairStyle = s;
        refresh();
      });
      styleBtns.append(b);
    }
    const name = h('input', { type: 'text', maxlength: '16', placeholder: T.name, 'aria-label': T.name, autocomplete: 'off' });
    name.addEventListener('keydown', (e) => e.stopPropagation());
    const play = h('button', { class: 'gold' }, T.play);
    const back = h('button', { class: 'alt' }, T.back);
    onTap(back, () => void this.show());
    onTap(play, async () => {
      const n = name.value.trim();
      if (!n) {
        name.focus();
        return;
      }
      play.disabled = true;
      try {
        const res = await fetch('/api/players', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: n, appearance, shirt }) });
        if (res.status === 403) return void this.show();
        if (!res.ok) throw new Error(String(res.status));
        const created = (await res.json()) as PlayerSummary;
        this.pick(created.id);
      } catch {
        play.disabled = false;
        this.panel.append(h('div', { class: 'status' }, T.disconnected));
      }
    });
    const opts = h(
      'div',
      { class: 'opts' },
      h('label', null, T.name),
      name,
      h('label', null, T.skin),
      swatchesSkin,
      h('label', null, T.hair),
      swatchesHair,
      h('label', null, T.hairStyle),
      styleBtns,
      h('label', null, itemName('shirt_blue').replace('Blå ', 'Tröja: ').replace('tröja', '')),
      swatchesShirt,
      h('div', { class: 'tabs' }, play, back),
    );
    const portraits = this.startingHero
      ? h('div', { class: 'creator-portraits' }, h('b', null, 'I Tinget'), this.startingHero,
          h('span', null, 'Hjälten ändras när du väljer klass.'), h('b', null, 'Ditt sparade porträtt'), preview)
      : preview;
    const panel = h('div', { class: 'panel' }, h('h2', null, T.newCharacter), h('div', { class: 'body' }, h('div', { class: 'creator' }, portraits, opts)));
    this.panel.append(panel);
    scan(panel);
    refresh();
    setTimeout(() => name.focus(), 50);
  }
}

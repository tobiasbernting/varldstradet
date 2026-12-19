// "Vid härden": v2's front door, built to Astra's UX study (illustrated/v2/ux/Claude-UX.md, prototype proto.html).
// One hero, one class, one story. First visit: the World Tree and one large action. Returning: the hero list, with the
// last played hero preselected and "Fortsätt som …". A new hero: choose a class (with a practice on the beach that
// saves nothing), name and mark, then one confirmation that says the class is permanent. Nothing is written before
// "Skapa hjälte och spela", and a double tap or a retry can never make two heroes (the request id).
// The picker sits outside the game's 16:9 stage, on the whole window, under the stage so the settings window opens over it.
import { HERO_EMBLEMS, type PlayerSummary } from '@varldstradet/shared';
import { toGate } from '../net.js';
import { rememberedPlayer } from '../state.js';
import { clear } from './dom.js';
import './hearth.css';
import './astra/story.css';
import { lastLine } from './astra/trail.ts';
import { iconHtml } from './v2icons.ts';

const assetUrls = import.meta.glob('../../../../illustrated/v2/ux/assets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const art = (name: string): string => assetUrls[`../../../../illustrated/v2/ux/assets/${name}.webp`] ?? '';

/** Astra's copy for the four classes, in her order (hero0…hero3, walk0…walk3). */
const CLASSES = [
  { id: 'vaktare', name: 'Väktare', job: 'Skydda laget', tool: 'Sköld och svärd', text: 'Gå först. Få fienderna att följa dig så att dina vänner kan slå tillbaka.', move: 'Dunderslag', charge: 'Sköldkraft', does: 'Du får en sköld som tar nästa smäll.', icon: 'dunderslag', ask: 'En krabba siktar på Ylva. Skydda henne!', after: 'Ylva står trygg bakom din sköld.' },
  { id: 'helare', name: 'Helare', job: 'Läk dina vänner', tool: 'Ljus och runor', text: 'Skicka ljuspilar mot fienden. När en vän får ont kan du läka hela laget.', move: 'Solstråle', charge: 'Ljus', does: 'Alla vänner i närheten får liv tillbaka.', icon: 'solstrale', ask: 'Ylva har skadat sig. Hjälp henne!', after: 'Ylva har fått livet tillbaka.' },
  { id: 'krigare', name: 'Krigare', job: 'Slåss på nära håll', tool: 'Yxa och kraft', text: 'Rusa fram med yxan. Ställ dig så att du träffar flera fiender med ett hugg.', move: 'Jättehugg', charge: 'Glöd', does: 'Du träffar alla framför dig.', icon: 'jattehugg', ask: 'Krabban är nära. Slå till med yxan!', after: 'Hugget sveper över marken framför dig.' },
  { id: 'magiker', name: 'Magiker', job: 'Trolla på avstånd', tool: 'Eld, is och åska', text: 'Håll dig en bit bort. Kasta eld och is där fienderna står tätt ihop.', move: 'Runsmäll', charge: 'Gnistor', does: 'Du träffar alla nära ditt mål.', icon: 'runsmall', ask: 'Stanna på avstånd. Sikta på krabban!', after: 'Runan exploderar runt krabban.' },
] as const;
const classIndex = (id: string | undefined) => Math.max(0, CLASSES.findIndex((c) => c.id === id));

/** The marks (server ids) with Astra's pictures and names. */
const MARKS: Record<(typeof HERO_EMBLEMS)[number], { icon: string; name: string }> = {
  asken: { icon: 'hearth_rune', name: 'Asken' },
  korpen: { icon: 'flight', name: 'Korpen' },
  stjarnan: { icon: 'quest_star', name: 'Stjärnan' },
  kristallen: { icon: 'rare', name: 'Kristallen' },
};

const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const img = (n: string, k = 'icon') => `<img draggable="false" alt="" class="${k}" src="${art(n)}">`;
const btn = (a: string, t: string, k = '', extra = '') => `<button type="button" class="btn ${k}" data-a="${a}"${extra}>${t}</button>`;
const eye = (t: string) => `<span class="eyebrow">${t}</span>`;
const port = (n: number) => `<span class="vh-por p${n}">${img('hero' + n, '')}</span>`;
const meter = (p: number, k = 'xp') => `<div class="meter ${k}"><i style="width:${Math.round(p)}%"></i></div>`;
/** The front door's little builders, for the in-game sheets that share its look (hearthhud.ts). */
export const UX = { esc, img, btn, eye, port, meter };
const hero = (n: number, k = 'hero') => `<div class="ground"></div>${img('hero' + n, k)}`;
const mark = (e: string | undefined) => (e && e in MARKS ? img(MARKS[e as keyof typeof MARKS].icon) : '');

type Page = 'loading' | 'failed' | 'home' | 'roster' | 'choose' | 'name' | 'trial';

export class Picker {
  root: HTMLElement;
  private page: Page = 'loading';
  private modal: '' | 'check' = '';
  private heroes: PlayerSummary[] = [];
  private active = 0;
  private canCreate = true;
  /** Access control is on (a device that may need to join the family first). */
  private gated = false;
  /** The hero being made: class, name, mark. Kept while previewing other classes and trying them on the beach. */
  private c = 0;
  private draft = '';
  private sig: (typeof HERO_EMBLEMS)[number] = 'asken';
  private nameError = '';
  /** The beach practice: whether the move has been used (shows the outcome). */
  private tried = false;
  /** One id per hero being made: sent with the creation, so a retry or a double tap gets the same hero. */
  private request = '';
  private saving = false;
  private saveError = '';
  /** Set once a hero is picked: a second activation does nothing. */
  private picked = false;
  private prev = '';

  constructor(
    private ui: HTMLElement,
    private onPick: (id: string) => void,
    _startingHero?: HTMLCanvasElement,
  ) {
    this.root = document.createElement('main');
    this.root.className = 'vh';
    this.root.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
      if (!b || (b as HTMLButtonElement).disabled) return;
      if (!this.modal) this.prev = b.dataset.a!;
      this.act(b.dataset.a!);
    });
    this.root.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement;
      if (t.id === 'vh-name') {
        this.draft = t.value;
        if (this.nameError) {
          this.nameError = '';
          this.root.querySelector('#vh-err')!.textContent = '';
        }
      }
    });
    this.root.addEventListener('keydown', (e) => {
      // (the game's own keys stay out of the picker)
      e.stopPropagation();
      if (e.key === 'Escape') {
        const a = this.modal ? 'close' : ({ name: 'choose', choose: 'cancel', trial: 'choose' } as Record<string, string>)[this.page];
        if (a) this.act(a);
      }
      if (e.key === 'Enter' && (e.target as HTMLElement).id === 'vh-name' && !e.isComposing) {
        e.preventDefault();
        this.act('check');
      }
      // arrow keys walk the class list and the hero list
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (this.page === 'choose' || this.page === 'roster') && !this.modal) {
        const list = this.page === 'choose' ? CLASSES.length : this.heroes.length;
        const now = this.page === 'choose' ? this.c : this.active;
        const to = Math.max(0, Math.min(list - 1, now + (e.key === 'ArrowDown' ? 1 : -1)));
        if (to !== now) {
          e.preventDefault();
          this.act(`${this.page === 'choose' ? 'pick' : 'select'}:${to}`);
        }
      }
      // the confirmation keeps the focus inside it
      if (e.key === 'Tab' && this.modal) {
        const list = [...this.root.querySelectorAll<HTMLElement>('.vh-panel button:not([disabled]),.vh-panel input')];
        const first = list[0],
          last = list.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          last?.focus();
          e.preventDefault();
        } else if (!e.shiftKey && document.activeElement === last) {
          first?.focus();
          e.preventDefault();
        }
      }
    });
  }

  /** (The old picker's animated scenery; the front door has a still painting.) */
  seekScene(_t: number): void {}

  async show(): Promise<void> {
    if (!this.root.isConnected) {
      const stage = document.getElementById('stage');
      if (stage?.parentNode) stage.before(this.root);
      else this.ui.append(this.root);
    }
    this.picked = false;
    this.page = 'loading';
    this.modal = '';
    this.render();
    try {
      const res = await fetch('/api/players', { cache: 'no-store' });
      if (res.status === 403) return toGate();
      if (!res.ok) throw new Error(String(res.status));
      this.heroes = (await res.json()) as PlayerSummary[];
      const me = await fetch('/api/me', { cache: 'no-store' });
      const info = (await me.json().catch(() => ({}))) as { canCreate?: boolean; kind?: string };
      this.canCreate = !me.ok || info.canCreate !== false;
      this.gated = !!info.kind;
    } catch {
      // only a roster the server answered can show "first visit": a failed request never looks like an empty family
      this.page = 'failed';
      return this.render();
    }
    if (this.picked || !this.root.isConnected) return;
    // the last played hero on this device first, the rest in the server's order
    const last = rememberedPlayer();
    const i = this.heroes.findIndex((p) => p.id === last);
    if (i > 0) this.heroes.unshift(...this.heroes.splice(i, 1));
    this.active = 0;
    this.page = this.heroes.length ? 'roster' : 'home';
    this.render();
  }

  hide(): void {
    this.root.remove();
  }

  private go(page: Page): void {
    this.page = page;
    this.modal = '';
    this.render();
  }

  private pick(id: string): void {
    if (this.picked) return;
    this.picked = true;
    this.onPick(id);
  }

  private act(key: string): void {
    const [a, b] = key.split(':') as [string, string | undefined];
    if (a === 'retry') return void this.show();
    if (a === 'settings') return void document.dispatchEvent(new Event('vt:settings'));
    if (a === 'family') return toGate();
    if (a === 'new') {
      if (!this.canCreate) return;
      this.draft = '';
      this.sig = 'asken';
      this.c = 0;
      this.nameError = '';
      this.request = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
      return this.go('choose');
    }
    if (a === 'cancel') return this.go(this.heroes.length ? 'roster' : 'home');
    if (a === 'choose' || a === 'name') return this.go(a);
    if (a === 'try') {
      this.tried = false;
      return this.go('trial');
    }
    if (a === 'cast' && this.page === 'trial') this.tried = true;
    else if (a === 'pick') this.c = Number(b);
    else if (a === 'sig') this.sig = b as typeof this.sig;
    else if (a === 'select') this.active = Number(b);
    else if (a === 'play') {
      const h = this.heroes[this.active];
      if (h) this.pick(h.id);
      return;
    } else if (a === 'check') {
      this.draft = this.draft.replace(/\s+/g, ' ').trim().normalize('NFC');
      const taken = this.heroes.some((v) => v.name.toLocaleLowerCase('sv') === this.draft.toLocaleLowerCase('sv'));
      if (!this.draft || taken) {
        this.nameError = this.draft ? 'Namnet används redan. Prova ett annat.' : 'Ge din hjälte ett namn.';
        this.render();
        return;
      }
      this.saveError = '';
      this.modal = 'check';
    } else if (a === 'create' && this.modal === 'check') return void this.create();
    else if (a === 'close') {
      if (this.saving) return;
      this.modal = '';
    }
    this.render();
    if (a === 'pick' || a === 'select') this.root.querySelector<HTMLElement>(`[data-a="${key}"]`)?.focus({ preventScroll: true });
    if (a === 'close') this.root.querySelector<HTMLElement>(`[data-a="${this.prev}"]`)?.focus({ preventScroll: true });
  }

  /** The only permanent step: make the hero (once, whatever happens to the connection), then play them. */
  private async create(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    this.saveError = '';
    this.render();
    try {
      const res = await fetch('/api/players', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: this.draft, cls: CLASSES[this.c]!.id, emblem: this.sig, request: this.request }),
      });
      if (res.status === 403) return toGate();
      const body = (await res.json().catch(() => ({}))) as PlayerSummary & { error?: string };
      if (res.status === 409 && body.error === 'name-taken') {
        // keep the draft, say why, and go back to the name
        this.saving = false;
        this.nameError = 'Namnet används redan. Prova ett annat.';
        this.go('name');
        return;
      }
      if (!res.ok) throw new Error(body.error ?? String(res.status));
      this.saving = false;
      this.pick(body.id);
    } catch (e) {
      // a timeout or a lost connection: look at the list first (the hero may have been made), then offer to try again
      this.saving = false;
      try {
        const res = await fetch('/api/players', { cache: 'no-store' });
        const list = res.ok ? ((await res.json()) as PlayerSummary[]) : [];
        const made = list.find((p) => p.name.toLocaleLowerCase('sv') === this.draft.toLocaleLowerCase('sv') && p.cls === CLASSES[this.c]!.id);
        if (made) return this.pick(made.id);
      } catch {
        // (still offline)
      }
      this.saveError = String((e as Error).message) === 'full' ? 'Det får inte plats fler hjältar här. Fråga en vuxen i familjen.' : 'Det gick inte att spara just nu. Försök igen.';
      this.render();
    }
  }

  private topbar(back = '', info = 'Sagan om Världsträdet'): string {
    return `<header class="top">${back ? btn(back, '‹　Tillbaka', 'light slim') : eye(info)}<div class="vh-row">${btn('settings', 'Inställningar', 'light slim')}</div></header>`;
  }

  private intro(): string {
    const family = this.gated ? btn('family', 'Har du redan en hjälte? Koppla till familjen', 'ghost') : '';
    const create = this.canCreate
      ? btn('new', 'Skapa din första hjälte　›', 'gold')
      : `<p>Bara en vuxen i familjen kan lägga till en hjälte på den här enheten.</p>`;
    return this.topbar('', 'Midgård') + `<div class="intro stack">${img('hearth_rune', 'mark')}${eye('Sagan om')}<h1>Världsträdet</h1><div class="orn">✦</div><p>En ny hjälte vaknar när du väljer din väg.</p>${create}${family}</div>`;
  }

  private status(failed: boolean): string {
    return this.topbar('', 'Midgård') + `<div class="intro stack">${img('hearth_rune', 'mark')}${eye('Sagan om')}<h1>Världsträdet</h1><div class="orn">✦</div>${failed ? `<p role="status">Vi når inte hjältarna just nu.</p>${btn('retry', 'Försök igen', 'gold')}` : `<p role="status">Hämtar dina hjältar…</p>`}</div>`;
  }

  private choose(): string {
    const a = CLASSES[this.c]!;
    return (
      this.topbar('cancel') +
      `<div class="creation">${hero(this.c)}<section class="stack">${eye('Ny hjälte　 /　 1 av 2')}<h2>Välj klass</h2><p>Prova på stranden innan du väljer. Du kan öva utan att spara.</p>${CLASSES.map((b, i) => `<button type="button" aria-pressed="${i === this.c}" data-a="pick:${i}" class="choice ${i === this.c ? 'selected' : ''}">${port(i)}<span><b>${b.name}</b><small>${b.job}</small></span><span class="check">${i === this.c ? '✓' : ''}</span></button>`).join('')}<small>Varje hjälte har en egen klass och börjar på nivå 1.</small></section>
<section class="sheet stack">${eye(a.tool)}<h1>${a.name}</h1><p>${a.text}</p><div class="skill">${img(a.icon, 'mark')}<div><strong>${a.move}</strong><small>Vid 3 ${a.charge} · ${a.does}</small></div></div>${btn('try', 'Prova på stranden')}${btn('name', `Välj ${a.name}　›`, 'gold')}</section></div>`
    );
  }

  private naming(): string {
    const c = CLASSES[this.c]!;
    const marks = HERO_EMBLEMS.map((s) => `<button type="button" title="${MARKS[s].name}" aria-label="${MARKS[s].name}" aria-pressed="${this.sig === s}" data-a="sig:${s}" class="btn swatch ${this.sig === s ? 'selected' : ''}">${img(MARKS[s].icon)}</button>`).join('');
    const content = `${eye('Ny hjälte　 /　 2 av 2')}<h2>Vad heter din hjälte?</h2><div class="vh-bar">${port(this.c)}<div class="grow">${c.name} · Nivå 1</div>${btn('choose', 'Ändra klass', 'slim')}</div><label for="vh-name">Hjältens namn</label><input id="vh-name" autocomplete="off" maxlength="16" placeholder="Skriv ett namn" value="${esc(this.draft)}"${this.nameError ? ' aria-invalid="true" aria-describedby="vh-err"' : ''}><strong id="vh-err" role="alert">${this.nameError}</strong><p>Välj ditt märke</p><div class="vh-row">${marks}</div><small>Märket syns vid ditt namn. ${MARKS[this.sig].name} är vald.</small>${btn('check', 'Granska hjälten　›', 'gold')}`;
    return this.topbar('choose') + `<div class="side">${hero(this.c, 'hero sidehero')}<section class="stack detail sheet">${content}</section></div>`;
  }

  private roster(): string {
    const h = this.heroes[this.active]!;
    const single = this.heroes.length === 1;
    const c = classIndex(h.cls);
    const rows = this.heroes
      .map((v, i) => {
        const k = classIndex(v.cls);
        const what = [v.cls ? CLASSES[k]!.name : '', `Nivå ${v.level ?? 1}`, v.place ?? ''].filter(Boolean).join(' · ');
        return `<button type="button" class="choice ${this.active === i ? 'selected' : ''}" aria-pressed="${i === this.active}" data-a="select:${i}">${port(k)}<span class="grow break"><b>${esc(v.name)} ${mark(v.emblem)}</b><small>${esc(what)}</small></span><span class="check">${this.active === i ? '✓' : ''}</span></button>`;
      })
      .join('');
    const add = this.canCreate
      ? `${btn('new', '＋　Skapa ny hjälte')}<small>Vill du spela en annan klass? Skapa en ny hjälte på nivå 1. Dina andra hjältar finns kvar.</small>`
      : `<small>Bara en vuxen i familjen kan lägga till fler hjältar på den här enheten.</small>`;
    const pin = lastLine(h.id);
    const goal = pin ? esc(pin) : h.goal ? `${esc(h.goal.text)}${h.goal.of ? ` · ${h.goal.n ?? 0} av ${h.goal.of}` : ''}` : '';
    const float = h.tokens?.includes('rott_flote') ? `<div class="vh-row token">${iconHtml('rott_flote', 40)}<small>Ylvas flöte</small></div>` : '';
    const resume =
      goal || float
        ? `<div class="resume stack tight">${eye('Här slutade du')}<p>${goal}</p>${meter(!pin && h.goal?.of ? (100 * (h.goal.n ?? 0)) / h.goal.of : 100 * (h.xpPart ?? 0))}${float}</div>`
        : '';
    return this.topbar() + `<div class="side"><section class="roster stack">${hero(c)}${eye('Vid härden')}<h2>${single ? 'Välkommen tillbaka!' : 'Välj hjälte'}</h2><div class="stack listing">${rows}</div>${btn('play', `Fortsätt som ${esc(h.name)}　›`, 'gold break')}${add}${resume}</section></div>`;
  }

  /** The beach practice: every class against the same crab, with Ylva. No death, timer, XP or save. */
  private trial(): string {
    const c = this.c,
      a = CLASSES[c]!;
    const action = this.tried ? btn('choose', 'Tillbaka till klasserna') + btn('name', `Välj ${a.name}`, 'gold') : btn('cast', img(a.icon) + a.move, 'gold');
    const ylva = c < 2 ? img('ylva', 'yfriend') + `<div class="plate health">Ylva ${meter(c === 1 && !this.tried ? 32 : 100, 'life')}</div>` : '';
    return `<div class="vh-hud training"><header class="top"><div class="vh-row plate player">${port(c)}<div class="grow stack tight"><div class="vh-bar"><b class="break">Övning</b>${mark(this.sig)}</div>${meter(100, 'life')}<small>${a.name} · Nivå 1</small></div></div><div class="plate center">Övning · Ingen hjälte sparas</div>${btn('choose', 'Avsluta provet', 'light')}</header>
${img('walk' + c, 'heroSprite')}${ylva}${this.tried ? img(a.icon, 'spell c' + c) : btn('cast', 'Jättekrabba', 'target trialattack')}
<div class="middle stack tight center"><div class="plate" role="status">${this.tried ? a.after : a.ask}<br><small>${this.tried ? 'Du kan prova alla fyra klasser.' : `◆ ◆ ◆　3 ${a.charge} · ${a.does}`}</small></div>${action}${this.tried ? btn('try', 'Prova igen', 'slim') : ''}</div></div>`;
  }

  private dialog(): string {
    const c = CLASSES[this.c]!;
    const busy = this.saving ? ' disabled aria-busy="true"' : '';
    const content = `<div class="vh-row">${port(this.c)}<h3 class="break">${esc(this.draft)}</h3>${mark(this.sig)}</div><p>${c.name} · Nivå 1</p><p><strong>Klassen är permanent.</strong> Vill du spela en annan klass senare skapar du en ny hjälte. Varje hjälte samlar egna nivåer och egen utrustning.</p>${this.saveError ? `<p class="error" role="alert">${this.saveError}</p>` : ''}${btn('create', this.saving ? 'Sparar…' : this.saveError ? 'Försök igen' : 'Skapa hjälte och spela', 'gold', busy)}${btn('close', 'Ändra mitt val', '', busy)}`;
    return `<div class="overlay"><section role="dialog" aria-modal="true" aria-labelledby="vh-modal" class="vh-panel sheet stack"><div class="vh-bar"><h2 id="vh-modal">Börja din saga?</h2><button type="button" class="close" aria-label="Stäng" data-a="close"${busy}>×</button></div>${content}</section></div>`;
  }

  private render(): void {
    const scene = this.page === 'trial' ? 'beach' : 'tree';
    this.root.style.setProperty('--scene', `url("${art(scene)}")`);
    const body =
      this.page === 'loading' || this.page === 'failed'
        ? this.status(this.page === 'failed')
        : { home: () => this.intro(), roster: () => this.roster(), choose: () => this.choose(), name: () => this.naming(), trial: () => this.trial() }[this.page]();
    clear(this.root);
    this.root.insertAdjacentHTML('beforeend', `<div class="shade ${this.page === 'trial' ? 'hudShade' : ''}"></div><div ${this.modal ? 'inert' : ''}>${body}</div>${this.modal ? this.dialog() : ''}`);
    if (this.modal) this.root.querySelector<HTMLElement>(this.saving ? '.vh-panel' : '.vh-panel .gold')?.focus({ preventScroll: true });
    else if (this.page === 'name') this.root.querySelector<HTMLInputElement>('#vh-name')?.focus({ preventScroll: true });
    else if (this.page === 'roster') this.root.querySelector<HTMLElement>('.listing .selected')?.scrollIntoView({ block: 'nearest' });
    else if (this.page === 'home') this.root.querySelector<HTMLElement>('.intro .gold')?.focus({ preventScroll: true });
  }
}

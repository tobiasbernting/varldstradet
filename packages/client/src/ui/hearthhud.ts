// v2's HUD frame, to Astra's 05-world: the hero's face, name, mark, health, class, level and XP at the upper left, where
// they are at the top, ☰ Meny at the upper right, one tracked goal on the right, Packning and Uppdrag at the lower left,
// Karta and Lag at the lower right, and one contextual action in the middle ("Prata med Ylva ›") when it is near.
// The centre stays clear. The game's own spell bar, party frames and fight windows are unchanged.
import { CALM_MS, CLASSES, NPCS, TILE, XP_LEVELS, ZONES, areaName, heroLevel, readProgress } from '@varldstradet/shared';
import { client, myPlayer } from '../state.js';
import { net } from '../net.js';
import { currentObjective } from './objective.ts';
import { bus, serverNow } from '../state.js';
import { UX } from './picker.ts';

const assetUrls = import.meta.glob('../../../../illustrated/v2/ux/assets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const art = (name: string): string => assetUrls[`../../../../illustrated/v2/ux/assets/${name}.webp`] ?? '';
// Astra's painted realm maps (index.json maps: one picture per realm, bounds in tiles)
const mapUrls = import.meta.glob('../../../../illustrated/cast/sheets/map_*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const mapOf = (zone: string): string => mapUrls[`../../../../illustrated/cast/sheets/map_${zone}.webp`] ?? '';
const ORDER = ['vaktare', 'helare', 'krigare', 'magiker'];
const MARK_ICON: Record<string, string> = { asken: 'hearth_rune', korpen: 'flight', stjarnan: 'quest_star', kristallen: 'rare' };
const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export class HearthHud {
  readonly el: HTMLElement;
  private last = '';
  // 08-map: the map is an overlay; closing it leaves the hero where they were. A waypoint is set by a click on the map.
  private readonly map: HTMLElement;
  private mapOpen = false;
  private waypoint: { zone: string; x: number; y: number } | null = null;

  // Meny ("Vid härden") and the rest sheet ("Avsluta för i dag"), in the front door's look
  private readonly sheet: HTMLElement;
  private sheetKind: '' | 'menu' | 'rest' | 'busy' = '';
  private save: 'saving' | 'saved' | 'failed' | 'offline' = 'saving';
  private saveTimer = 0;
  private afterSave: (() => void) | null = null;

  constructor(private openMenu: (ui: 'inventory') => void) {
    this.sheet = document.createElement('div');
    this.sheet.className = 'vh vh-float';
    this.sheet.hidden = true;
    this.sheet.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.classList.contains('overlay')) return this.closeSheet();
      const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
      if (a === 'close') this.closeSheet();
      else if (a === 'roster') this.toRoster();
      else if (a === 'rest') this.rest();
      else if (a === 'retry') this.rest();
      else if (a === 'settings') {
        this.closeSheet();
        document.dispatchEvent(new Event('vt:settings'));
      } else if (a === 'more') {
        this.closeSheet();
        document.dispatchEvent(new Event('vt:menu'));
      }
    });
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && this.sheetKind) {
          e.preventDefault();
          e.stopPropagation();
          this.closeSheet();
        }
      },
      true,
    );
    bus.on('saved', (ok) => {
      if (this.save !== 'saving') return;
      clearTimeout(this.saveTimer);
      this.save = ok ? 'saved' : 'failed';
      const then = this.afterSave;
      this.afterSave = null;
      if (ok && then) return then();
      if (this.sheetKind === 'rest') this.drawSheet();
    });
    this.el = document.createElement('div');
    this.el.className = 'vhh';
    this.map = document.createElement('div');
    this.map.className = 'vhh-map';
    this.map.hidden = true;
    this.map.addEventListener('click', (e) => {
      const el = e.target as HTMLElement;
      if (el.closest('[data-a="close"]') || el === this.map) return this.toggleMap(false);
      const img = el.closest('.sheet')?.querySelector<HTMLImageElement>('img.realm');
      const zone = this.zone();
      if (!img || !zone || !el.closest('.paper')) return;
      const r = img.getBoundingClientRect();
      const z = ZONES[zone as keyof typeof ZONES];
      this.waypoint = { zone, x: ((e.clientX - r.left) / r.width) * z.w, y: ((e.clientY - r.top) / r.height) * z.h };
      this.drawMap();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.mapOpen) this.toggleMap(false);
    });
    this.el.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'menu') this.openSheet('menu');
      else if (a === 'bag') this.openMenu('inventory');
      else if (a === 'book') document.dispatchEvent(new Event('vt:journal'));
      else if (a === 'map') this.toggleMap();
      else if (a === 'party') document.dispatchEvent(new Event('vt:family'));
      else if (a.startsWith('act:')) {
        const [, x, y] = a.split(':');
        net.send({ t: 'act', tx: Number(x), ty: Number(y) });
      }
    });
  }

  /** Hit or hitting in the last few seconds (the same calm the game waits for before health comes back). */
  private inFight(): boolean {
    const me = myPlayer();
    const f = me ? client.world?.saga?.fighters?.[me.id] : undefined;
    return !!f && f.fightAt > 0 && serverNow() - f.fightAt < CALM_MS;
  }

  openSheet(kind: 'menu' | 'rest' | 'busy'): void {
    if (!this.sheet.isConnected) this.el.after(this.sheet);
    this.sheetKind = kind;
    this.sheet.hidden = false;
    this.drawSheet();
    this.sheet.querySelector<HTMLElement>('.gold, button')?.focus({ preventScroll: true });
  }

  closeSheet(): void {
    this.sheetKind = '';
    this.sheet.hidden = true;
    this.afterSave = null;
  }

  /** Asks the server to write the game now; "Sparat" only once it says so. */
  private requestSave(): void {
    clearTimeout(this.saveTimer);
    if (!net.online) {
      this.save = 'offline';
      return;
    }
    this.save = 'saving';
    net.send({ t: 'save' });
    this.saveTimer = window.setTimeout(() => {
      if (this.save !== 'saving') return;
      this.save = 'failed';
      this.afterSave = null;
      if (this.sheetKind === 'rest') this.drawSheet();
    }, 8000);
  }

  /** Meny → Avsluta för i dag: save, then the hearth with tomorrow's goal. Not in the middle of a fight. */
  private rest(): void {
    if (this.inFight()) return this.openSheet('busy');
    this.requestSave();
    this.openSheet('rest');
  }

  /** Byt hjälte: the short way to the roster, after a save (or straight away if the line is down). */
  private toRoster(): void {
    if (this.inFight()) return this.openSheet('busy');
    const go = (): void => void document.dispatchEvent(new Event('vt:switchHero'));
    if (this.save === 'saved' && this.sheetKind === 'rest') return go();
    this.requestSave();
    if (this.save !== 'saving') return go();
    this.afterSave = go;
    this.saveTimer = window.setTimeout(go, 4000);
  }

  private drawSheet(): void {
    const me = myPlayer();
    if (!me || !this.sheetKind) return;
    const { esc: e, img, btn, eye, port, meter } = UX;
    const prog = readProgress(me);
    const n = Math.max(0, ORDER.indexOf(prog.cls ?? ''));
    const level = heroLevel(prog);
    const cls = prog.cls ? CLASSES[prog.cls].name : '';
    const place = areaName(me.area ?? 'farm', client.world ?? undefined);
    const xp = prog.xp ?? 0;
    const from = XP_LEVELS[level - 1] ?? 0,
      to = XP_LEVELS[level];
    const part = to === undefined ? 100 : Math.max(0, Math.min(100, ((xp - from) / (to - from)) * 100));
    let title = '';
    let content = '';
    if (this.sheetKind === 'menu') {
      title = 'Vid härden';
      content = `${img('hearth', 'innview')}<div class="vh-row">${port(n)}<div class="grow break">${e(me.name)} · ${cls}<br><small>Nivå ${level} · ${e(place)}</small></div></div>${btn('close', 'Fortsätt spela', 'gold')}${btn('roster', 'Byt hjälte')}${btn('rest', 'Avsluta för i dag')}${btn('settings', 'Inställningar')}${btn('more', 'Fler val')}`;
    } else if (this.sheetKind === 'busy') {
      title = 'Mitt i en strid';
      content = `<p>Du kan avsluta när striden är över och ingen fiende jagar dig. Dina nivåer och ditt uppdrag är kvar.</p>${btn('close', 'Fortsätt striden', 'gold')}`;
    } else {
      const goal = currentObjective(me, client.world ?? undefined);
      const status =
        this.save === 'saved'
          ? '<small>Sparat.</small>'
          : this.save === 'saving'
            ? '<small>Sparar …</small>'
            : `<small class="error">${this.save === 'offline' ? 'Ingen kontakt med servern. Det som syns här sparades senast när du var ansluten.' : 'Det gick inte att spara just nu.'}</small>${btn('retry', 'Försök igen')}`;
      title = `Vi ses snart, ${e(me.name)}!`;
      content = `${img('hearth', 'innview')}${eye('Nästa gång · ' + e(place))}<h3>${e(goal.text)}</h3>${meter(part)}<p>${cls} · Nivå ${level}</p>${status}${btn('roster', 'Till mina hjältar', 'gold')}`;
    }
    this.sheet.innerHTML = `<div class="overlay"><section role="dialog" aria-modal="true" aria-labelledby="vhh-sheet" class="vh-panel sheet stack"><div class="vh-bar"><h2 id="vhh-sheet">${title}</h2><button type="button" class="close" aria-label="Stäng" data-a="close">×</button></div>${content}</section></div>`;
  }

  /** The painted realm the hero stands in, or null (town, dungeons: no painted map). */
  private zone(): string | null {
    const area = myPlayer()?.area ?? '';
    const id = area.startsWith('zone:') ? area.slice(5) : '';
    return id && id in ZONES && mapOf(id) ? id : null;
  }

  toggleMap(open = !this.mapOpen): void {
    this.mapOpen = open;
    this.map.hidden = !open;
    if (open && !this.map.isConnected) this.el.after(this.map);
    if (open) this.drawMap();
  }

  private drawMap(): void {
    const me = myPlayer();
    if (!me) return;
    const zone = this.zone();
    if (!zone) {
      // no pixel stand-in: say plainly that this place has no painted map yet
      this.map.innerHTML = `<div class="sheet"><div class="head"><b>${esc(areaName(me.area ?? 'farm'))}</b><button type="button" data-a="close">Stäng</button></div><p class="none">Här finns ingen målad karta än. Kartan visar riken ute i världen.</p></div>`;
      return;
    }
    const z = ZONES[zone as keyof typeof ZONES];
    const pin = (x: number, y: number, cls: string, label: string) => `<span class="pin ${cls}" style="left:${(x / z.w) * 100}%;top:${(y / z.h) * 100}%"><i></i><em>${esc(label)}</em></span>`;
    const goal = currentObjective(me, client.world ?? undefined);
    let pins = pin(me.x / TILE, me.y / TILE, 'me', me.name);
    if (goal.target) pins += pin(goal.target.x / TILE, goal.target.y / TILE, 'goal', goal.text);
    const w = this.waypoint?.zone === zone ? this.waypoint : null;
    if (w) pins += pin(w.x, w.y, 'way', 'Ditt mål');
    this.map.innerHTML = `<div class="sheet"><div class="head"><b>${esc(z.name)}</b><small>Klicka på kartan för att sätta ut ett mål.</small><button type="button" data-a="close">Stäng</button></div><div class="paper"><img class="realm" alt="" src="${mapOf(zone)}">${pins}</div></div>`;
  }

  render(): void {
    if (this.mapOpen) this.drawMapThrottled();
    const me = myPlayer();
    if (!me) return;
    const prog = readProgress(me);
    const cls = prog.cls;
    const n = Math.max(0, ORDER.indexOf(cls ?? ''));
    const level = heroLevel(prog);
    const xp = prog.xp ?? 0;
    const from = XP_LEVELS[level - 1] ?? 0,
      to = XP_LEVELS[level];
    const xpPart = to === undefined ? 1 : Math.max(0, Math.min(1, (xp - from) / (to - from)));
    const f = client.world?.saga?.fighters?.[me.id];
    const hp = f ? Math.max(0, f.hp / f.max) : 1;
    const goal = currentObjective(me, client.world ?? undefined);
    // the contextual action: talk to the one the goal points at, once they are close
    let action = '';
    const t = goal.target;
    if (t && Math.hypot(t.x - me.x, t.y - me.y) < 5 * TILE) {
      const npc = Object.values(NPCS).find((v) => v.name === t.name);
      if (npc) action = `<button type="button" class="gold" data-a="act:${Math.floor(t.x / TILE)}:${Math.floor(t.y / TILE)}">Prata med ${esc(npc.name.split(' ')[0]!)}　›</button>`;
    }
    const mark = me.emblem && MARK_ICON[me.emblem] ? `<img alt="" class="ic" src="${art(MARK_ICON[me.emblem]!)}">` : '';
    const html = `<div class="plate player"><span class="por p${n}"><img alt="" src="${art('hero' + n)}"></span><div class="who"><div class="nm"><b>${esc(me.name)}</b>${mark}</div><div class="meter life"><i style="width:${Math.round(hp * 100)}%"></i></div><small>${cls ? CLASSES[cls].name : ''} · Nivå ${level}</small><div class="meter xp"><i style="width:${Math.round(xpPart * 100)}%"></i></div></div></div>
<div class="plate place">${esc(areaName(me.area ?? 'farm'))}</div>
<button type="button" class="plate menu" data-a="menu" aria-haspopup="dialog">☰　Meny</button>
<button type="button" class="plate tracker" data-a="book"><span class="eyebrow">Aktivt uppdrag</span><b>${esc(goal.text)}</b></button>
<div class="dock left"><button type="button" data-a="bag"><img alt="" src="${art('quest_leverera')}">Packning</button><button type="button" data-a="book"><img alt="" src="${art('hearth_rune')}">Uppdrag</button></div>
<div class="dock right"><button type="button" data-a="map"><img alt="" src="${art('quest_utforska')}">Karta</button><button type="button" data-a="party"><img alt="" src="${art('quest_hjalp')}">Lag</button></div>
<div class="action">${action}</div>`;
    if (html === this.last) return;
    this.last = html;
    this.el.innerHTML = html;
  }

  private lastMap = 0;
  private drawMapThrottled(): void {
    const now = performance.now();
    if (now - this.lastMap < 500) return;
    this.lastMap = now;
    this.drawMap();
  }
}

// v2's HUD frame, to Astra's 05-world: the hero's face, name, mark, health, class, level and XP at the upper left, where
// they are at the top, ☰ Meny at the upper right, one tracked goal on the right, Packning and Uppdrag at the lower left,
// Karta and Lag at the lower right, and one contextual action in the middle ("Prata med Ylva ›") when it is near.
// The centre stays clear. The game's own spell bar, party frames and fight windows are unchanged.
import { liveTarget, posOf, fighterOf } from '../saga.ts';
import {
  lineOfSight,
  SPELLS,
  CALM_MS,
  CLASSES,
  NPCS,
  SAGA_QUESTS,
  itemName,
  offersPendant,
  questCount,
  questState,
  sagaQuest,
  type SagaQuest,
  TILE,
  XP_LEVELS,
  ZONES,
  areaName,
  heroLevel,
  readProgress,
} from '@varldstradet/shared';
import { fixedCrypt, nearbyExit } from './astra/crypt.ts';
import { Mini } from './astra/mini.ts';
import { villageStory, destination, lesson, miniOn, toggleMini } from './astra/trail.ts';
import { markHelpSeen } from '../state.ts';
import { activeWorld, myPlayer } from '../state.js';
import { net } from '../net.js';
import { currentObjective } from './objective.ts';
import { bus, serverNow } from '../state.js';
import { UX } from './picker.ts';
import { paintedArt } from './painted.ts';
import { iconHtml } from './v2icons.ts';

const assetUrls = import.meta.glob('../../../../illustrated/v2/ux/assets/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const art = (name: string): string => assetUrls[`../../../../illustrated/v2/ux/assets/${name}.webp`] ?? '';
// Astra's painted realm maps (index.json maps: one picture per realm, bounds in tiles)
const mapUrls = import.meta.glob('../../../../illustrated/cast/sheets/map_*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const maps = { ...ZONES, draug: { w: 64, h: 64, name: 'Draugkryptan' } };
const mapOf = (zone: string): string => mapUrls[`../../../../illustrated/cast/sheets/map_${zone}.webp`] ?? '';
const ORDER = ['vaktare', 'helare', 'krigare', 'magiker'];
const MARK_ICON: Record<string, string> = { asken: 'hearth_rune', korpen: 'flight', stjarnan: 'quest_star', kristallen: 'rare' };
/** Painted dialogue portraits (index.json icons), and the walking paintings that stand in until one is painted. */
const PORTRAITS: Record<string, string> = { ylva: 'ylva_portratt', hallvard: 'byaldste_portratt', ulf: 'jagare_portratt', ragna: 'smed_portratt' };
const PEOPLE: Record<string, string> = { ylva: 'ylva_havsdotter', hallvard: 'byaldste', ragna: 'smed', ulf: 'jagare' };
const ROLES: Record<string, string> = { ylva: 'Fiskare', hallvard: 'Byäldste', ragna: 'Smed', ulf: 'Jägare' };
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
  private sheetKind: '' | 'menu' | 'rest' | 'busy' | 'talk' | 'reward' = '';
  /** The person talked to (talk) or the quest just handed in (reward). */
  private talkNpc = '';
  private rewardQuest = '';
  private rewardFrom = { level: 1, xp: 0 };
  /** A quest handed in, waiting for the server to say so (then the reward sheet shows). */
  private handing = '';
  private save: 'saving' | 'saved' | 'failed' | 'offline' = 'saving';
  private saveTimer = 0;
  private afterSave: (() => void) | null = null;

  private mini = new Mini();
  private preview?: SagaQuest;
  private returnTo: HTMLElement | null = null;
  private choice = '';
  private opener: HTMLElement | null = null;
  constructor(private openMenu: (ui: 'inventory' | 'help') => void) {
    // Register before the legacy first-visit welcome listener.
    bus.on('welcome', markHelpSeen);
    document.addEventListener('vt:questmap', (event) => {
      this.preview = (event as CustomEvent<SagaQuest>).detail;
      this.toggleMap(true);
    });
    this.sheet = document.createElement('div');
    this.sheet.className = 'vh vh-float';
    this.sheet.hidden = true;
    this.sheet.addEventListener('touchmove', (event) => event.stopPropagation(), { passive: true });
    this.sheet.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.classList.contains('overlay')) return this.closeSheet();
      const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
      if (a === 'close') this.closeSheet();
      else if (a?.startsWith('locate:')) {
        this.preview = sagaQuest(a.slice(7));
        this.closeSheet();
        this.toggleMap(true);
      } else if (a === 'help') {
        this.closeSheet();
        this.openMenu('help');
      } else if (a?.startsWith('choose:')) {
        this.choice = a.slice(7);
        this.drawSheet();
        this.sheet.querySelector<HTMLElement>('.gold')?.focus();
      } else if (a === 'roster') this.toRoster();
      else if (a === 'rest') this.rest();
      else if (a === 'retry') this.rest();
      else if (a === 'settings') {
        this.closeSheet();
        document.dispatchEvent(new Event('vt:settings'));
      } else if (a === 'more') {
        this.closeSheet();
        document.dispatchEvent(new Event('vt:menu'));
      } else if (a === 'pendant:wear' || a === 'pendant:pack') {
        net.send({ t: 'saga', a: 'pendant', choice: a === 'pendant:wear' ? 'wear' : 'pack' });
        this.closeSheet();
      } else if (a?.startsWith('take:')) {
        // Accepting never replaces another pin.
        net.send({ t: 'saga', a: 'quest', id: a.slice(5) });
        this.closeSheet();
      } else if (a?.startsWith('hand:')) {
        const me = myPlayer();
        const prog = readProgress(me);
        this.rewardFrom = { level: heroLevel(prog), xp: prog.xp ?? 0 };
        this.handing = a.slice(5);
        net.send({ t: 'saga', a: 'quest', id: this.handing });
      } else if (a === 'showmap') {
        this.closeSheet();
        this.toggleMap(true);
      }
    });
    document.addEventListener(
      'keydown',
      (e) => {
        if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]')) return;
        if (this.mapOpen) {
          if (e.key === 'Tab') {
            e.preventDefault();
            this.map.querySelector('button')?.focus();
          }
          if (e.key === 'Escape' || e.key.toLowerCase() === 'm') {
            e.preventDefault();
            this.toggleMap(false);
          }
          e.stopPropagation();
          return;
        }
        if (
          !this.sheetKind &&
          this.el.offsetWidth &&
          e.key.toLowerCase() === 'n' &&
          !e.repeat &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          !document.querySelector('.modal')
        ) {
          toggleMini();
          this.render();
        }
        if (this.sheetKind && e.key !== 'Escape') {
          e.stopPropagation();
          if (e.key === 'Tab') {
            const controls = [...this.sheet.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
            const first = controls.at(0),
              last = controls.at(-1);
            if (document.activeElement === (e.shiftKey ? first : last)) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }
        }
        if (e.key === 'Escape' && this.sheetKind) {
          e.preventDefault();
          e.stopPropagation();
          this.closeSheet();
        }
      },
      true,
    );
    // health, XP and the "Prata med" action follow the hero as they walk, not only when their record changes
    // (render() rebuilds nothing when nothing it shows has changed)
    window.setInterval(() => this.render(), 250);
    // v2: the people out in the realms talk in Astra's sheet (menus.ts sends them here)
    document.addEventListener('vt:talk', (e) => {
      this.talkNpc = (e as CustomEvent<string>).detail;
      this.openSheet('talk');
    });
    bus.on('state', () => {
      if (!this.handing) return;
      if (!readProgress(myPlayer()).done.includes(this.handing)) return;
      this.rewardQuest = this.handing;
      this.handing = '';
      this.openSheet('reward');
    });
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
    this.map.setAttribute('role', 'dialog');
    this.map.setAttribute('aria-label', 'Karta');
    this.map.hidden = true;
    this.map.addEventListener('click', (e) => {
      const el = e.target as HTMLElement;
      if (el.closest('[data-a="close"]') || el === this.map) return this.toggleMap(false);
      const img = el.closest('.sheet')?.querySelector<HTMLImageElement>('img.realm');
      const zone = this.zone();
      if (!img || !zone || !el.closest('.paper')) return;
      const r = img.getBoundingClientRect();
      const z = maps[zone];
      this.waypoint = { zone, x: ((e.clientX - r.left) / r.width) * z.w, y: ((e.clientY - r.top) / r.height) * z.h };
      this.drawMap();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.mapOpen) this.toggleMap(false);
    });
    this.el.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'mini') {
        toggleMini();
        this.render();
        this.el.querySelector<HTMLElement>('[data-a=mini]')?.focus();
      } else if (a === 'menu') this.openSheet('menu');
      else if (a === 'bag') this.openMenu('inventory');
      else if (a === 'book') document.dispatchEvent(new Event('vt:journal'));
      else if (a === 'map') this.toggleMap();
      else if (a === 'exit') {
        const me = myPlayer();
        const exit = me && nearbyExit(me, activeWorld());
        if (exit) net.send({ t: 'act', tx: exit.x, ty: exit.y });
      }
      else if (a === 'party') document.dispatchEvent(new Event('vt:family'));
      else if (a.startsWith('talk:')) {
        this.talkNpc = a.slice(5);
        this.openSheet('talk');
      }
    });
  }

  /** Hit or hitting in the last few seconds (the same calm the game waits for before health comes back). */
  private inFight(): boolean {
    const me = myPlayer();
    const f = me ? activeWorld()?.saga?.fighters?.[me.id] : undefined;
    return !!f && f.fightAt > 0 && serverNow() - f.fightAt < CALM_MS;
  }

  openSheet(kind: 'menu' | 'rest' | 'busy' | 'talk' | 'reward'): void {
    if (!this.sheet.isConnected) this.el.after(this.sheet);
    if (!this.sheetKind) this.opener = document.activeElement as HTMLElement;
    this.choice = '';
    this.sheetKind = kind;
    this.sheet.hidden = false;
    this.drawSheet();
    this.sheet.querySelector<HTMLElement>('.gold')?.focus({ preventScroll: true });
  }

  closeSheet(): void {
    if (this.sheetKind === 'reward' && this.rewardQuest === 'mg_natet') {
      document.body.classList.add('net-reveal');
      window.setTimeout(() => document.body.classList.remove('net-reveal'), 1800);
    }
    this.sheetKind = '';
    this.sheet.hidden = true;
    this.afterSave = null;
    this.opener?.focus({ preventScroll: true });
    this.opener = null;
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
    const place = areaName(me.area ?? 'farm', activeWorld() ?? undefined);
    const xp = prog.xp ?? 0;
    const from = XP_LEVELS[level - 1] ?? 0,
      to = XP_LEVELS[level];
    const part = to === undefined ? 100 : Math.max(0, Math.min(100, ((xp - from) / (to - from)) * 100));
    let title = '';
    let content = '';
    if (this.sheetKind === 'menu') {
      title = 'Vid härden';
      content = `${img('hearth', 'innview')}<div class="vh-row">${port(n)}<div class="grow break">${e(me.name)} · ${cls}<br><small>Nivå ${level} · ${e(place)}</small></div></div>${btn('close', 'Fortsätt spela', 'gold')}${btn('roster', 'Byt hjälte')}${btn('rest', 'Avsluta för i dag')}${btn('settings', 'Inställningar')}${btn('help', 'Hjälp')}${btn('more', 'Fler val')}`;
    } else if (this.sheetKind === 'talk') {
      ({ title, content } = this.talkSheet(me));
    } else if (this.sheetKind === 'reward') {
      const q = sagaQuest(this.rewardQuest);
      const leveled = level > this.rewardFrom.level;
      title = leveled ? 'Ny nivå!' : 'Uppdrag klart';
      const gain = q ? this.rewardLine(q) : '';
      const item = q?.reward.item;
      const next = this.rewardQuest === 'mg_natet' ? 'Ylva lagar sitt nät. Hjälp henne på stranden i norr. Rotflisan kommer från Draugkryptan i nordväst.' : '';
      content = `<div class="vh-row">${iconHtml('quest_star', 64)}<div><h3>${e(q?.title ?? '')}</h3><strong>${gain}</strong></div></div>${item ? `<div class="vh-row">${iconHtml(item, 72)}<div><b>${e(itemName(item))}</b><br><small>Ligger i din packning.</small></div></div>` : ''}<p>${e(me.name)} · Nivå ${level}</p>${meter(part)}${next ? `<p>${next}</p>` : ''}${btn('close', 'Fortsätt', 'gold')}${next ? btn('showmap', 'Visa kartan') : ''}`;
    } else if (this.sheetKind === 'busy') {
      title = 'Mitt i en strid';
      content = `<p>Du kan avsluta när striden är över och ingen fiende jagar dig. Dina nivåer och ditt uppdrag är kvar.</p>${btn('close', 'Fortsätt striden', 'gold')}`;
    } else {
      const goal = currentObjective(me, activeWorld() ?? undefined);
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

  /** What a quest pays, as it will be paid: XP, stars and the item. */
  private rewardLine(q: SagaQuest): string {
    const parts = [`+${q.xp ?? 0} XP`];
    if (q.reward.stars) parts.push(`+${q.reward.stars} stjärna${q.reward.stars > 1 ? 'or' : ''}`);
    if (q.reward.item) parts.push(UX.esc(itemName(q.reward.item)));
    return parts.join('　·　');
  }

  /** Astra's talk: the person's portrait, one quest at a time (ready first, then new, then in progress), one action. */
  private talkSheet(me: NonNullable<ReturnType<typeof myPlayer>>): { title: string; content: string } {
    const { esc: e, btn, eye, meter } = UX;
    const npc = NPCS[this.talkNpc];
    if (!npc) return { title: '', content: btn('close', 'Vi ses senare', 'gold') };
    const mine = SAGA_QUESTS.filter((q) => q.npc === npc.id).map(q => villageStory(q, me.saga?.cls));
    const pick = (st: string) => mine.find((q) => questState(me, q) === st);
    const q = mine.find((q) => q.id === this.choice && ['offer', 'ready', 'active'].includes(questState(me, q))) ?? pick('ready') ?? pick('offer') ?? pick('active');
    const st = q ? questState(me, q) : '';
    const pic = PORTRAITS[npc.id] ? iconHtml(PORTRAITS[npc.id]!, 168, 'v2i portrait') : '';
    const fallback = !pic && PEOPLE[npc.id] ? paintedArt()?.still(PEOPLE[npc.id]!, 168, 168) : undefined;
    const face = pic || (fallback ? `<img alt="" class="portrait" src="${fallback}" style="width:168px;height:168px;object-fit:contain">` : '');
    const role = `${ROLES[npc.id] ?? ''}${ROLES[npc.id] ? ' · ' : ''}${e(areaName(npc.area ?? 'farm'))}`;
    const status = st === 'offer' ? 'Nytt uppdrag' : st === 'ready' ? 'Klart att lämna in' : st === 'active' ? 'Pågår' : '';
    const more = mine
      .filter((v) => v !== q && ['offer', 'ready', 'active'].includes(questState(me, v)))
      .map((v) =>
        btn('choose:' + v.id, e(v.title) + ' · ' + ({ offer: 'Nytt', ready: 'Lämna in', active: 'Pågår' } as Record<string, string>)[questState(me, v)], 'slim'),
      )
      .join('');
    const gift = npc.id === 'ylva' && offersPendant(me);
    if (gift && this.choice === 'pendant') {
      const old = me.saga?.gear?.amulet;
      const hint = old ? `Om du tar på dig halsbandet hamnar ${e(itemName(old))} i packningen.` : 'Du kan byta amulett senare under Packning → Byt utrustning.';
      return {
        title: 'Ylvas halsband',
        content: `<div class="vh-row">${iconHtml('amulet_ylva', 96)}<p>Du räddade mitt nät. Jag har gjort ett halsband åt dig av ett av mina flöten.</p></div>
          <p>${hint}</p>${btn('pendant:wear', 'Ta på', 'gold')}${btn('pendant:pack', 'Lägg i packningen')}${btn('close', 'Kanske senare')}`,
      };
    }
    const tip = q && lesson(me, q);
    const head = `<div class="vh-row talk">${face}<div>${eye(role)}${q ? `<h3>${e(q.title)}</h3><small>${status}</small>` : ''}</div></div>${more}${gift ? btn('choose:pendant', 'Ylvas halsband · Gåva', 'slim') : ''}${tip ? '<p>' + e(tip) + '</p>' : ''}`;
    const greeting = npc.greeting[0] ?? '';
    if (!q) return { title: e(npc.name), content: `${head}<p>${e(greeting)}</p>${btn('close', 'Vi ses senare', 'gold')}` };
    if (st === 'offer')
      return {
        title: e(npc.name),
        content: `${head}${q.tell.map((l) => `<p>${e(l)}</p>`).join('')}<p><b>${e(q.goal)}</b></p><p><strong>${this.rewardLine(q)}</strong></p>${btn('take:' + q.id, 'Jag hjälper dig', 'gold')}${btn('close', 'Vi ses senare')}`,
      };
    if (st === 'ready')
      return {
        title: e(npc.name),
        content: `${head}${q.done.map((l) => `<p>${e(l)}</p>`).join('')}<p><strong>${this.rewardLine(q)}</strong></p>${btn('hand:' + q.id, 'Lämna in', 'gold')}${btn('close', 'Vi ses senare')}`,
      };
    const n = Math.min(q.count, questCount(me, q));
    return {
      title: e(npc.name),
      content: `${head}<p>${e(q.goal)}</p>${meter((n / q.count) * 100)}<small>${n} / ${q.count}</small>${btn('locate:' + q.id, ['mg_krabbor', 'mg_klor'].includes(q.id) ? 'Visa stranden' : 'Visa på kartan', 'gold')}${btn('close', 'Vi ses senare')}`,
    };
  }

  /** The painted realm the hero stands in, or null (town and procedural stops have no painted map). */
  private zone(): keyof typeof maps | null {
    if (fixedCrypt(myPlayer(), activeWorld()) && mapOf('draug')) return 'draug';
    const area = myPlayer()?.area ?? '';
    const id = area.startsWith('zone:') ? area.slice(5) : '';
    return id && id in ZONES && mapOf(id) ? id as keyof typeof ZONES : null;
  }

  toggleMap(open = !this.mapOpen): void {
    if (open && !this.mapOpen) this.returnTo = document.activeElement as HTMLElement;
    if (!open) {
      this.preview = undefined;
      this.returnTo?.focus({ preventScroll: true });
    }
    this.mapOpen = open;
    this.map.hidden = !open;
    if (open && !this.map.isConnected) document.body.append(this.map);
    if (open) {
      this.drawMap();
      this.map.querySelector('button')?.focus();
    }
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
    const z = maps[zone];
    const pin = (x: number, y: number, cls: string, label: string) =>
      `<span class="pin ${cls}" style="left:${(x / z.w) * 100}%;top:${(y / z.h) * 100}%"><i></i><em>${esc(label)}</em></span>`;
    const goal = this.preview?.zone === zone ? destination(me, this.preview) : currentObjective(me, activeWorld() ?? undefined);
    let pins = pin(me.x / TILE, me.y / TILE, 'me', me.name);
    const world = activeWorld();
    const crypt = fixedCrypt(me, world);
    if (crypt) {
      pins += pin(crypt.exit.x + 0.5, crypt.exit.y + 0.5, 'goal exit', 'Ut till Midgård');
      // Rest stone variants are broadcast immediately, even between area snapshots.
      const lit = crypt.rests.filter((r, i) => i === crypt.checkpoint || Object.values(world!.objects).some(o => o.kind === 'saga_rest' && o.variant === 1 && o.x === r.x && o.y === r.y)).pop();
      if (lit) pins += pin(lit.x + 0.5, lit.y + 0.5, 'rest', 'Vilosten');
    } else if (goal.target) pins += pin(goal.target.x / TILE, goal.target.y / TILE, 'goal', goal.text);
    const w = this.waypoint?.zone === zone ? this.waypoint : null;
    if (w) pins += pin(w.x, w.y, 'way', 'Ditt mål');
    const paper = this.map.querySelector('.paper');
    if (paper?.getAttribute('data-zone') === zone) {
      const next = document.createElement('template');
      next.innerHTML = pins;
      paper.querySelectorAll('.pin').forEach((p) => p.remove());
      paper.append(next.content);
      return;
    }
    this.map.innerHTML = `<div class="sheet"><div class="head"><b>${esc(z.name)}</b><small>Klicka på kartan för att sätta ut ett mål.</small><button type="button" data-a="close">Stäng</button></div><div class="paper" data-zone="${zone}"><img class="realm" alt="" src="${mapOf(zone)}">${pins}</div></div>`;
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
    const f = activeWorld()?.saga?.fighters?.[me.id];
    const snapshot = fighterOf(me.id);
    const hp = snapshot && snapshot[1] > 0 ? Math.max(0, snapshot[0] / snapshot[1]) : f ? Math.max(0, f.hp / f.max) : 1;
    const goal = currentObjective(me, activeWorld() ?? undefined);
    const target = liveTarget();
    const pos = typeof target === 'number' ? posOf(target) : null;
    const area = activeWorld();
    const attack = cls && SPELLS[CLASSES[cls].auto];
    let cue = '';
    if (pos && attack && area && prog.quests.mg_natet === 0) {
      if (Math.hypot(me.x - pos.x, me.y - pos.y) > (attack.range + 0.6) * TILE) cue = 'Gå närmare krabban.';
      else if (attack.kind === 'bolt' && !lineOfSight(area, me.x, me.y, pos.x, pos.y)) cue = 'Gå runt nätet för att få fri sikt.';
      else cue = 'Tryck på krabban för att anfalla.';
    }
    const zone = this.zone();
    this.mini.update(me, zone ? maps[zone] : null, mapOf(zone ?? ''), goal.target);
    // the contextual action: talk to the one the goal points at, once they are close
    let action = '';
    const t = goal.target;
    // (within the server's reach for talking about quests, 4 tiles)
    if (t && Math.hypot(t.x - me.x, t.y - me.y) < 3.8 * TILE) {
      const npc = Object.values(NPCS).find((v) => v.name === t.name);
      if (npc) action = `<button type="button" class="gold" data-a="talk:${npc.id}">Prata med ${esc(npc.name.split(' ')[0]!)}　›</button>`;
    }
    if (nearbyExit(me, area)) action = '<button type="button" class="gold" data-a="exit">Gå ut till Midgård</button>';
    if (!action && zone) {
      const near = Object.values(NPCS)
        .filter((n) => n.area === me.area)
        .map((n) => ({ n, d: Math.hypot((n.x + 0.5) * TILE - me.x, (n.y + 0.5) * TILE - me.y) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 3.8 * TILE) action = `<button type="button" class="gold" data-a="talk:${near.n.id}">Prata med ${esc(near.n.name.split(' ')[0]!)}　›</button>`;
    }
    const mark = me.emblem && MARK_ICON[me.emblem] ? `<img alt="" class="ic" src="${art(MARK_ICON[me.emblem]!)}">` : '';
    const html = `<div class="plate player"><span class="por p${n}"><img alt="" src="${art('hero' + n)}"></span><div class="who"><div class="nm"><b>${esc(me.name)}</b>${mark}</div><div class="meter life"><i style="width:${Math.round(hp * 100)}%"></i></div><small>${cls ? CLASSES[cls].name : ''} · Nivå ${level}</small><div class="meter xp"><i style="width:${Math.round(xpPart * 100)}%"></i></div></div></div>
<div class="plate place">${esc(areaName(me.area ?? 'farm'))}</div>
<button type="button" class="plate menu" data-a="menu" aria-haspopup="dialog">☰　Meny</button>
${zone ? `<button type="button" class="plate mini-switch" data-a="mini" aria-pressed="${miniOn()}">${miniOn() ? 'Dölj' : 'Visa'} minikarta</button>` : ''}
<button type="button" class="plate tracker"  data-a="book"><span class="eyebrow">Aktivt uppdrag</span><b>${esc(goal.text)}</b>${cue ? '<small>' + cue + '</small>' : ''}${!action && zone === 'midgard' && !prog.done.includes('mg_natet') && prog.quests.mg_natet === undefined ? '<small>Gå mot Ylva med piltangenterna eller dra på marken.</small>' : ''}</button>
<div class="dock left"><button type="button" data-a="bag"><img alt="" src="${art('quest_leverera')}">Packning</button><button type="button" data-a="book"><img alt="" src="${art('hearth_rune')}">Uppdrag</button></div>
<div class="dock right"><button type="button" data-a="map"><img alt="" src="${art('quest_utforska')}">Karta</button><button type="button" data-a="party"><img alt="" src="${art('quest_hjalp')}">Lag</button></div>
<div class="action">${action}</div>`;
    if (html === this.last) return;
    this.last = html;
    const focused = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.a : null;
    this.el.innerHTML = html;
    this.el.append(this.mini.el);
    if (focused) this.el.querySelector<HTMLElement>(`[data-a="${focused}"]`)?.focus({ preventScroll: true });
  }

  private lastMap = 0;
  private drawMapThrottled(): void {
    const now = performance.now();
    if (now - this.lastMap < 500) return;
    this.lastMap = now;
    this.drawMap();
  }
}

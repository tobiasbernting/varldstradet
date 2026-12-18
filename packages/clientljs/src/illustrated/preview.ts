// Astra's preview page (/art-preview.html): every cast id in every clip and facing, played at its own timing, with an
// equipped weapon and hat at the sockets, the pivot and sockets marked, and the contract checks (the same as CI's) on
// top. It reads illustrated/cast/sheets straight from disk through Vite, so a new export shows up on reload; nothing
// here touches the game.
import { durations, pick, stepAt, validateCast, type CastFrame, type CastView, type Facing } from '../../../art-illustrated/cast.ts';
import { gripX, HAT_H, holdOf, index, urlOf } from './cast.ts';

type Equip = CastFrame & { sheet: string; socket: string; grip?: [number, number] };
const equipment = (index as unknown as { equipment?: Record<string, Equip> }).equipment ?? {};
const FACINGS: Facing[] = ['down', 'right', 'up', 'left'];
const HERO_UNITS = 29;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  return e;
};

const images = new Map<string, Promise<HTMLImageElement | undefined>>();
function sheet(name: string): Promise<HTMLImageElement | undefined> {
  let p = images.get(name);
  if (!p) {
    const url = urlOf(name);
    p = url
      ? new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(undefined);
          img.src = url;
        })
      : Promise.resolve(undefined);
    images.set(name, p);
  }
  return p;
}
const loaded = new Map<string, HTMLImageElement>();
async function need(names: Iterable<string>): Promise<void> {
  await Promise.all([...names].map(async (n) => {
    const img = await sheet(n);
    if (img) loaded.set(n, img);
  }));
}

// ---- the contract checks, as CI runs them (ids are checked by CI against the game's lists; here every index id passes)
async function check(): Promise<string[]> {
  const names = new Set<string>();
  for (const a of Object.values(index.cast)) for (const v of Object.values(a.views)) if (v) {
    names.add(v.sheet);
    for (const f of v.frames) if (f.sheet) names.add(f.sheet);
  }
  await need(names);
  const sizes: Record<string, [number, number]> = {};
  for (const n of names) {
    const img = loaded.get(n);
    if (img) sizes[n] = [img.naturalWidth, img.naturalHeight];
  }
  return validateCast(index, new Set(Object.keys(index.cast)), sizes);
}

// ---- gear: cut once at the size a hero of `heroPx` would carry it, grip found as in the game (cast.ts)
interface Cut {
  c: HTMLCanvasElement;
  gx: number;
  gy: number;
}
const gearCache = new Map<string, Cut>();
async function gearCut(id: string, heroPx: number): Promise<Cut | undefined> {
  const key = `${id}@${heroPx}`;
  const hit = gearCache.get(key);
  if (hit) return hit;
  const e = equipment[id];
  if (!e) return;
  const img = await sheet(e.sheet);
  if (!img) return;
  const hand = e.socket !== 'head';
  const hold = hand ? holdOf(id) : undefined;
  const k = (heroPx * (hold ? hold.len : HAT_H)) / HERO_UNITS / e.h;
  const c = el('canvas');
  c.width = Math.max(1, Math.round(e.w * k));
  c.height = Math.max(1, Math.round(e.h * k));
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  if (hold?.down) {
    ctx.translate(0, c.height);
    ctx.scale(1, -1);
  }
  ctx.drawImage(img, e.x, e.y, e.w, e.h, 0, 0, c.width, c.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  let gx = e.px * k;
  let gy = e.py * k - (hand ? 0 : 0.2 * c.height);
  if (e.grip) [gx, gy] = [e.grip[0] * k, (hold?.down ? e.h - e.grip[1] : e.grip[1]) * k];
  else if (hold) {
    gy = hold.at * c.height;
    gx = gripX(ctx, c.width, gy) ?? c.width / 2;
  }
  const cut = { c, gx, gy };
  gearCache.set(key, cut);
  return cut;
}

// ---- the page
const state = { id: new URLSearchParams(location.search).get('id') ?? 'magiker', find: '' };
const cells: { canvas: HTMLCanvasElement; draw: (ms: number) => void }[] = [];

function list(problems: string[]) {
  const nav = $('list');
  nav.replaceChildren();
  const byKind = new Map<string, string[]>();
  for (const [id, a] of Object.entries(index.cast)) if (id.includes(state.find)) byKind.set(a.kind, [...(byKind.get(a.kind) ?? []), id]);
  for (const [kind, ids] of [...byKind].sort()) {
    nav.append(el('h3', `${kind} (${ids.length})`));
    for (const id of ids.sort()) {
      const b = el('button', id);
      if (id === state.id) b.className = 'on';
      if (problems.some((p) => p.startsWith(`${id}.`) || p.startsWith(`${id}:`) || p.includes(` ${id} `))) b.classList.add('bad');
      b.onclick = () => {
        state.id = id;
        history.replaceState(null, '', `?id=${id}`);
        list(problems);
        void show();
      };
      nav.append(b);
    }
  }
}

function options(select: HTMLSelectElement, ids: string[]) {
  select.replaceChildren(el('option', '—'), ...ids.map((id) => el('option', id)));
  select.firstElementChild!.setAttribute('value', '');
  select.onchange = () => void show();
}

let shown = 0;
async function show() {
  const mine = ++shown;
  const actor = index.cast[state.id];
  const view = $('view');
  cells.length = 0;
  view.replaceChildren();
  if (!actor) return;
  $('title').textContent = `${state.id} · ${actor.kind}`;
  const size = Number(($('size') as HTMLSelectElement).value);
  const marks = ($('marks') as HTMLInputElement).checked;
  const gear = [($('weapon') as HTMLSelectElement).value, ($('hat') as HTMLSelectElement).value].filter(Boolean);
  const sheets = new Set<string>();
  for (const v of Object.values(actor.views)) if (v) {
    sheets.add(v.sheet);
    for (const f of v.frames) if (f.sheet) sheets.add(f.sheet);
  }
  await need(sheets);
  const heroPx = size * 0.8;
  const cuts = new Map<string, Cut>();
  for (const g of gear) {
    const c = await gearCut(g, heroPx);
    if (c) cuts.set(g, c);
  }
  // (a newer choice started meanwhile: it draws instead)
  if (mine !== shown) return;
  cells.length = 0;
  view.replaceChildren();

  const table = el('table');
  const head = el('tr');
  head.append(el('th', 'klipp'), ...FACINGS.map((f) => el('th', f)));
  table.append(head);
  for (const [name, clip] of Object.entries(index.clips[actor.kind] ?? {})) {
    const row = el('tr');
    const label = el('th', name);
    label.append(el('small', `${clip.frames.length} rutor · ${durations(clip).reduce((a, b) => a + b, 0)} ms${clip.loop ? ' · loop' : ''}${clip.events ? ` · ${Object.keys(clip.events).join(', ')}` : ''}`));
    row.append(label);
    for (const facing of FACINGS) {
      const td = el('td');
      const got = pick(index, state.id, name, facing);
      if (!got) {
        td.append(el('small', 'saknas'));
        row.append(td);
        continue;
      }
      const v: CastView & { sockets?: Record<string, [number, number][]> } = got.view;
      const own = actor.views[facing] === v;
      const canvas = el('canvas');
      canvas.width = Math.round(size * 0.9);
      canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      const ground = size * 0.95;
      const draw = (ms: number) => {
        const total = durations(clip).reduce((a, b) => a + b, 0);
        // a one-shot clip plays, holds its last frame a moment, and starts again
        const t = clip.loop ? ms : ms % (total + 600);
        const i = clip.frames[stepAt(clip, t)]!;
        const f = v.frames[i];
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#3a4270';
        ctx.beginPath();
        ctx.moveTo(0, ground);
        ctx.lineTo(canvas.width, ground);
        ctx.stroke();
        if (!f) return;
        const img = loaded.get(f.sheet ?? v.sheet);
        if (!img) return;
        if (got.mirror) {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        const k = (heroPx / v.height) * (f.scale ?? 1);
        const cx = canvas.width / 2;
        const at = (p: [number, number]) => [cx + (p[0] - f.px) * k, ground + (p[1] - f.py) * k] as const;
        const layers: { behind: boolean; cut: Cut; x: number; y: number }[] = [];
        for (const g of gear) {
          const cut = cuts.get(g);
          const e = equipment[g];
          const point = e && v.sockets?.[e.socket]?.[i];
          if (!cut || !e || !point) continue;
          const side = facing === 'left' || facing === 'right';
          const long = e.socket === 'hand' && side && cut.c.height / heroPx >= 15 / HERO_UNITS;
          const [x, y] = at(point);
          layers.push({ behind: long || (e.socket === 'hand' && facing === 'up'), cut, x: x - cut.gx - (long ? (heroPx * 4) / HERO_UNITS : 0), y: y - cut.gy });
        }
        for (const l of layers) if (l.behind) ctx.drawImage(l.cut.c, l.x, l.y);
        ctx.drawImage(img, f.x, f.y, f.w, f.h, cx - f.px * k, ground - f.py * k, f.w * k, f.h * k);
        for (const l of layers) if (!l.behind) ctx.drawImage(l.cut.c, l.x, l.y);
        if (marks) {
          ctx.fillStyle = '#ffd84a';
          ctx.fillRect(cx - 3, ground - 3, 6, 6);
          for (const [socket, points] of Object.entries(v.sockets ?? {})) {
            const p = points[i];
            if (!p) continue;
            const [x, y] = at(p);
            ctx.fillStyle = socket === 'hand' ? '#ff5a5a' : socket === 'head' ? '#5ab4ff' : '#c08aff';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };
      cells.push({ canvas, draw });
      td.append(canvas, el('small', own ? (got.mirror ? 'speglad' : '\u00a0') : `(lånar ${Object.entries(actor.views).find(([, w]) => w === v)?.[0]}${got.mirror ? ', speglad' : ''})`));
      row.append(td);
    }
    table.append(row);
  }
  view.append(table);

  // the actor's whole view strips, every frame once, to spot a bad crop at a glance
  for (const [dir, v] of Object.entries(actor.views)) {
    if (!v) continue;
    const box = el('div', '');
    box.append(el('h4', `${dir}: ${v.frames.length} rutor (${v.sheet})`));
    const strip = el('div');
    strip.className = 'gallery';
    v.frames.forEach((f, i) => {
      const img = loaded.get(f.sheet ?? v.sheet);
      const c = el('canvas');
      const k = 90 / v.height;
      c.width = Math.max(1, Math.round(f.w * k));
      c.height = Math.max(1, Math.round(f.h * k));
      if (img) c.getContext('2d')!.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
      const fig = el('figure');
      fig.append(c, el('figcaption', String(i)));
      strip.append(fig);
    });
    box.append(strip);
    view.append(box);
  }
}

async function main() {
  options($('weapon'), Object.keys(equipment).filter((id) => equipment[id]!.socket === 'hand'));
  options($('hat'), Object.keys(equipment).filter((id) => equipment[id]!.socket === 'head'));
  ($('marks') as HTMLInputElement).onchange = () => void show();
  ($('size') as HTMLSelectElement).onchange = () => void show();
  const find = $('find') as HTMLInputElement;
  let problems: string[] = [];
  find.oninput = () => {
    state.find = find.value.trim();
    list(problems);
  };
  list(problems);
  void show();
  problems = await check();
  const box = $('problems');
  if (problems.length) {
    box.replaceChildren(el('b', `${problems.length} fel i index.json (samma kontroll som CI):`), ...problems.slice(0, 50).map((p) => el('div', p)));
  } else {
    box.replaceChildren();
    $('title').after(Object.assign(el('span', '✓ index.json klarar kontrollen'), { className: 'ok' }));
  }
  list(problems);
  const t0 = performance.now();
  const tick = (now: number) => {
    for (const c of cells) c.draw(now - t0);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
void main();

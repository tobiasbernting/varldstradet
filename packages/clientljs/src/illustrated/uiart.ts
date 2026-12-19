// The painted cast for the windows (client/src/ui/painted.ts): portraits for the cards and talk boxes, item paintings,
// and the big live hero of the wardrobe and Kämpastenen. Small pictures come from the atlas cuts the game already made;
// the stage cuts its frames from the sheets at full size when it is first shown, one sheet at a time.
import type { PaintedArt, PaintedFacing } from '@v1/ui/painted.ts';
import { pick, stepAt, type CastFrame, type CastView } from '../../../art-illustrated/cast.ts';
import { gearHold, index, urlOf, type Cast } from './cast.ts';
import { cropOf, cutLayer, HERO_UNITS, layerDepth, layersOf, type Layer } from './layers.ts';
import type { Facing, LookSlot } from '@varldstradet/shared';

const TURN: PaintedFacing[] = ['down', 'right', 'up', 'left'];

type Equip = CastFrame & { sheet: string; socket: string };
const equipment = (index as unknown as { equipment?: Record<string, Equip> }).equipment ?? {};

const images = new Map<string, Promise<HTMLImageElement | undefined>>();
function sheet(name: string): Promise<HTMLImageElement | undefined> {
  let p = images.get(name);
  if (!p) {
    const url = urlOf(name);
    p = url
      ? (async () => {
          const img = new Image();
          img.src = url;
          await img.decode();
          return img;
        })().catch(() => undefined)
      : Promise.resolve(undefined);
    images.set(name, p);
    // the sheets are big: let go of the decoded image once the cuts are made
    void p.then(() => setTimeout(() => images.delete(name), 4000));
  }
  return p;
}

/** A frame cut at `k` sheet-to-canvas scale, pivot-centred horizontally; `px` and `py` are the pivot in the cut. */
interface Cut {
  c: HTMLCanvasElement;
  px: number;
  py: number;
}
function cutFrame(img: HTMLImageElement, f: CastFrame, k: number): Cut {
  const half = Math.max(f.px, f.w - f.px);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(2 * half * k));
  c.height = Math.max(1, Math.ceil(f.h * k));
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, f.x, f.y, f.w, f.h, (half - f.px) * k, 0, f.w * k, f.h * k);
  return { c, px: half * k, py: f.py * k };
}

export class UiArt implements PaintedArt {
  private stills = new Map<string, string>();
  private items = new Map<string, string>();
  /** The index's item and spell pictures as image URLs (skin.ts fills it at start). */
  icons = new Map<string, string>();
  private lookIcons = new Set<string>();
  constructor(private cast: Cast) {}

  still(id: string, w: number, h: number, facing: PaintedFacing = 'down'): string | undefined {
    const key = `${id}|${w}|${h}|${facing}`;
    const hit = this.stills.get(key);
    if (hit) return hit;
    const got = this.cast.pose(id, 'idle', facing) ?? this.cast.pose(id, 'idle', 'right') ?? this.cast.pose(id, 'move', 'right');
    if (!got) return;
    const { pic, mirror } = got;
    const kind = this.cast.kindOf(id);
    // people fill most of the box (a hat's room above); creatures fit inside it
    const tall = kind === 'hero' || kind === 'npc' ? 0.94 : 0.9;
    const k = Math.min((h * tall) / pic.sh, (w * 0.98) / pic.sw);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(pic.src, pic.sx, pic.sy, pic.sw, pic.sh, (w - pic.sw * k) / 2, h - pic.sh * k, pic.sw * k, pic.sh * k);
    // (WebP: the windows' CSS tells a painting from pixel art by it, style.css img[src^='data:image/webp'])
    const url = c.toDataURL('image/webp', 0.92);
    this.stills.set(key, url);
    return url;
  }

  item(id: string): string | undefined {
    const hit = this.items.get(id);
    if (hit) return hit;
    const pic = this.cast.gearPicture(id);
    if (!pic) return this.icons.get(id) ?? this.lookIcon(id);
    const size = 64;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const k = (size * 0.92) / Math.max(pic.sw, pic.sh);
    ctx.drawImage(pic.src, pic.sx, pic.sy, pic.sw, pic.sh, (size - pic.sw * k) / 2, (size - pic.sh * k) / 2, pic.sw * k, pic.sh * k);
    const url = c.toDataURL('image/webp', 0.92);
    this.items.set(id, url);
    return url;
  }

  scene(id: string): { url: string; focus: [number, number] } | undefined {
    const sc = (index as unknown as { scenes?: Record<string, { sheet: string; w: number; h: number; focus: [number, number] }> }).scenes?.[id];
    const url = sc && urlOf(sc.sheet);
    return url ? { url, focus: [sc.focus[0] / sc.w, sc.focus[1] / sc.h] } : undefined;
  }
  /** A Garderoben piece's plain painting (it doubles as its icon); cut on first ask, so the first ask gets nothing. */
  private lookIcon(piece: string): string | undefined {
    const looks = (index as unknown as { looks?: Record<string, { sheet: string } & CastFrame> }).looks;
    const f = looks?.[piece];
    if (!f || this.lookIcons.has(piece)) return;
    this.lookIcons.add(piece);
    void sheet(f.sheet).then((img) => {
      if (!img) return;
      const size = 64;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      const k = (size * 0.92) / Math.max(f.w, f.h);
      ctx.drawImage(img, f.x, f.y, f.w, f.h, (size - f.w * k) / 2, (size - f.h * k) / 2, f.w * k, f.h * k);
      this.items.set(piece, c.toDataURL('image/webp', 0.92));
    });
    return;
  }
  stage(id: string, h: number, gear: readonly string[] = [], label = ''): HTMLElement | undefined {
    if (!this.cast.has(id)) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(h * 0.9);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(h * dpr);
    // shown at `h` CSS pixels tall unless the window's CSS sizes it (the aspect is kept)
    canvas.style.height = `${h}px`;
    canvas.style.width = 'auto';
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'painted-stage';
    el.setAttribute('aria-label', label);
    el.append(canvas);
    let facing: PaintedFacing = 'down';
    el.addEventListener('click', () => {
      facing = TURN[(TURN.indexOf(facing) + 1) % TURN.length]!;
    });

    // the hero stands this tall in the canvas (room above for a crown), on the bottom edge
    const heroPx = canvas.height * 0.84;
    const ground = canvas.height * 0.97;
    const views = new Map<CastView, Cut[]>();
    const loading = new Set<CastView>();
    const load = (view: CastView, frames: number[]) => {
      if (views.has(view) || loading.has(view)) return;
      loading.add(view);
      const k = heroPx / view.height;
      void (async () => {
        const cuts: Cut[] = [];
        for (const i of frames) {
          const f = view.frames[i];
          if (!f) continue;
          const img = await sheet(f.sheet ?? view.sheet);
          if (img) cuts[i] = cutFrame(img, f, k * (f.scale ?? 1));
        }
        views.set(view, cuts);
      })();
    };
    // Garderoben's looks come as `look:<slot>:<code>` (painted.ts paintedGear)
    const lookCodes: Partial<Record<LookSlot, string>> = {};
    for (const g of gear) if (g.startsWith('look:')) {
      const [slot, ...code] = g.slice(5).split(':');
      lookCodes[slot as LookSlot] = code.join(':');
    }
    const looks = layersOf({ outfit: { looks: lookCodes } } as never, id as never);
    gear = gear.filter((g) => !g.startsWith('look:'));
    const lookCuts = new Map<string, Cut | null>();
    const lookCut = (l: Layer, dir: Facing): Cut | undefined => {
      const key = `${l.key}|${l.way}|${dir}`;
      const got = lookCuts.get(key);
      if (got !== undefined) return got ?? undefined;
      lookCuts.set(key, null);
      const f = cropOf(l, dir);
      const heroH = index.cast[id]?.views[dir === 'left' ? 'right' : dir]?.height;
      if (f && heroH) void sheet(f.sheet).then((img) => {
        if (!img) return;
        const { c, ax, ay } = cutLayer(img, l, f, heroPx / HERO_UNITS, heroH);
        lookCuts.set(key, { c, px: ax, py: ay });
      });
      return;
    };
    const gearCuts = new Map<string, Cut>();
    for (const item of gear) {
      const e = equipment[item];
      const hold = gearHold.get(item);
      if (!e || !hold) continue;
      void sheet(e.sheet).then((img) => {
        if (!img) return;
        const k = (heroPx * hold.len) / HERO_UNITS / e.h;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(e.w * k));
        c.height = Math.max(1, Math.round(e.h * k));
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        if (hold.down) {
          ctx.translate(0, c.height);
          ctx.scale(1, -1);
        }
        ctx.drawImage(img, e.x, e.y, e.w, e.h, 0, 0, c.width, c.height);
        gearCuts.set(item, { c, px: hold.x * k, py: hold.y * k });
      });
    }

    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    const t0 = performance.now();
    let seen = false;
    const draw = (now: number) => {
      // stop once taken off the page (or never put on it)
      if (el.isConnected) seen = true;
      else if (seen || now - t0 > 3000) return;
      requestAnimationFrame(draw);
      const got = pick(index, id, 'idle', facing);
      if (!got) return;
      load(got.view, got.clip.frames);
      const cuts = views.get(got.view);
      const i = got.clip.frames[stepAt(got.clip, now - t0)]!;
      const cut = cuts?.[i];
      if (!cut) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (got.mirror) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }
      const cx = canvas.width / 2;
      const f = got.view.frames[i]!;
      const k = (heroPx / got.view.height) * (f.scale ?? 1);
      const sockets = (got.view as CastView & { sockets?: Record<string, [number, number][]> }).sockets;
      const layers: { behind: boolean; c: HTMLCanvasElement; x: number; y: number; z?: number }[] = [];
      for (const l of looks) {
        const g = lookCut(l, facing === 'left' ? 'right' : facing);
        const point = sockets?.[l.socket]?.[i];
        if (!g || !point) continue;
        const side = facing === 'left' || facing === 'right';
        const long = l.slot === 'weapon' && side && g.c.height >= (15 * heroPx) / HERO_UNITS;
        const back = long ? -(heroPx * 4) / HERO_UNITS : 0;
        const z = layerDepth(l, facing, long);
        layers.push({ behind: z < 0, z, c: g.c, x: cx + (point[0] - f.px) * k - g.px + back, y: ground + (point[1] - f.py) * k - g.py });
      }
      for (const item of gear) {
        const g = gearCuts.get(item);
        const hold = gearHold.get(item);
        const point = hold && sockets?.[hold.socket]?.[i];
        if (!g || !hold || !point) continue;
        // as in the game (skin.ts gear): behind the body from behind, a long staff behind the back from the side
        const side = facing === 'left' || facing === 'right';
        const long = hold.socket === 'hand' && side && hold.len >= 15;
        const behind = long || (hold.socket === 'hand' && facing === 'up');
        const back = long ? -(heroPx * 4) / HERO_UNITS : 0;
        layers.push({ behind, c: g.c, x: cx + (point[0] - f.px) * k - g.px + back, y: ground + (point[1] - f.py) * k - g.py });
      }
      layers.sort((a, b) => (a.z ?? (a.behind ? -0.5 : 0.4)) - (b.z ?? (b.behind ? -0.5 : 0.4)));
      for (const l of layers) if (l.behind) ctx.drawImage(l.c, l.x, l.y);
      ctx.drawImage(cut.c, cx - cut.px, ground - cut.py);
      for (const l of layers) if (!l.behind) ctx.drawImage(l.c, l.x, l.y);
    };
    requestAnimationFrame(draw);
    return el;
  }
}

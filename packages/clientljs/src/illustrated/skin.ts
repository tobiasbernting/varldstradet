// Pictures for the normal LittleJS view. Server coordinates, input and HUD never depend on the skin.
import {
  CLASSES,
  hashInts,
  isHolmeKey,
  mapW,
  objectDef,
  TILE,
  type WorldState,
  type WorldObject,
  type PlayerState,
} from '@varldstradet/shared';
import { atlas, type Sprite, type Picture } from '../atlas.ts';
import { drawSprite } from '../gfx.ts';
import frames from './frames.json' with { type: 'json' };
import crypt from '../../../art-illustrated/atlas.json' with { type: 'json' };
import { resolveCrypt } from '../../../art-illustrated/resolve.ts';

type Name = keyof typeof frames;
type Spec = [Name, number];
const props: Record<string, Spec> = {
  ask_trunk: ['ash', 296],
  fardport: ['portal', 58],
  yggdrasil: ['tree', 53],
  party_board: ['board', 35],
  saga_torch: ['lamp', 29],
  banner_pole: ['flag', 36],
  saga_stone: ['stone', 34],
  saga_runepillar: ['stone', 40],
  saga_candles: ['fire', 13],
  raven_perch: ['korp', 19],
  saga_hall: ['hall', 94],
  rune_stone: ['stone', 18],
  saga_anvil: ['anvil', 22],
  saga_brazier: ['fire', 24],
  weapon_rack: ['rack', 29],
  barrel_stack: ['barrels', 25],
  bench: ['bench', 17],
  mead_barrel: ['barrels', 22],
  yard_gate: ['gate', 30],
  longhouse: ['home', 94],
  sea_chest: ['chest', 22],
  hound_hut: ['hut', 38],
  rock_small: ['rock', 13],
};
const animals: Record<string, Spec> = {
  gravrotta: ['rat', 16],
  sjodraug: ['sjodraug', 30],
  draugbage: ['draugbage', 30],
  draugkung: ['draugkung', 48],
  hund: ['hund', 17],
  katt: ['katt', 16],
  korp: ['korp', 16],
  varg: ['varg', 21],
};
const people: Record<string, Name> = { stina: 'stina', sigrun: 'sigrun', heimdall: 'heimdall' };
const gait: Name[] = ['stride', 'pass', 'run', 'pass'];
const resized = (s: Sprite, h: number, w = (h * s.w) / s.h): Sprite => ({ ...s, w, h });

export class IllustratedSkin {
  private sprites = new Map<string, Sprite>();
  private objects = new Map<number, Sprite>();
  private decorations: { s: Sprite; x: number; y: number }[] = [];
  readonly tiles = new Map<number, Sprite>();
  private pictures = new Map<string, Picture>();
  async preload() {
    const sheets = new Set([...Object.values(frames).map((f) => f.sheet), 'draug', 'town', 'holme']);
    await Promise.all(
      [...sheets].map(async (sheet) => {
        const src = new Image();
        src.src = '/saga/' + sheet + '.webp';
        await src.decode();
        if (sheet === 'town' || sheet === 'holme') {
          // Sample continuous painted ground across neighbouring cells, keeping the server's path edges.
          const plaza = sheet === 'town';
          const cols = plaza ? 27 : 8,
            rows = plaza ? 16 : 8;
          const sw = Math.floor((src.width * (plaza ? 0.79 : 0.32)) / cols);
          const sh = Math.floor((src.height * (plaza ? 0.77 : 0.48)) / rows);
          const sx = plaza ? Math.floor((src.width - cols * sw) / 2) : 0;
          const sy = plaza ? Math.floor((src.height - rows * sh) / 2) : src.height - rows * sh;
          for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++) {
              this.pictures.set(sheet + (y * cols + x), { src, sx: sx + x * sw, sy: sy + y * sh, sw, sh, extrude: true });
            }
        } else if (sheet === 'draug') {
          for (const [id, f] of Object.entries(crypt))
            this.pictures.set(id, { src, sx: f.x, sy: f.y, sw: f.w, sh: f.h, extrude: id.startsWith('floor.') });
        } else
          for (const [id, f] of Object.entries(frames)) {
            if (f.sheet === sheet) this.pictures.set(id, { src, sx: f.x, sy: f.y, sw: f.w, sh: f.h });
          }
      }),
    );
  }
  init() {
    const packed = atlas.addMany([...this.pictures.values()]);
    let i = 0;
    for (const key of this.pictures.keys()) this.sprites.set(key, packed[i++]!);
    this.pictures.clear();
    atlas.flush();
  }
  load(world: WorldState, area: string) {
    this.tiles.clear();
    this.objects.clear();
    this.decorations = [];
    const width = mapW(world);
    if (world.saga?.id === 'draug') {
      // The snapshot includes geometry for both regular dungeons and generated stops.
      const start = world.saga.start;
      const seed = hashInts(start.x, start.y, world.saga.exit.x, world.saga.exit.y);
      const ids = new Map(Object.values(world.objects).map((o) => [o.y * width + o.x, o.id]));
      for (const p of resolveCrypt(world, seed, world.saga.run?.node ?? 0)) {
        const cell = (p.y - 1) * width + p.x - 0.5;
        const s = this.sprites.get(p.id)!;
        if (p.kind === 'crypt' || p.kind === 'floor_stone') this.tiles.set(cell, s);
        else if (p.kind) {
          const id = ids.get(cell);
          if (id !== undefined) this.objects.set(id, resized(s, p.h / 3, p.w / 3));
        } else this.decorations.push({ s: resized(s, p.h / 3, p.w / 3), x: p.x * TILE, y: p.y * TILE });
      }
    } else if (area === 'farm' || isHolmeKey(area)) {
      world.terrain.forEach((t, i) => {
        const x = i % width,
          y = Math.floor(i / width);
        if (t === 'grass') this.tiles.set(i, this.sprites.get('holme' + ((y % 8) * 8 + (x % 8)))!);
        // The 27 x 16 plaza is centred at (32, 22) in generateTown.
        if (t === 'path_stone') this.tiles.set(i, this.sprites.get('town' + (((y - 15 + 16) % 16) * 27 + ((x - 19 + 27) % 27)))!);
      });
    }
  }
  decorate() {
    for (const { s, x, y } of this.decorations) drawSprite(s, x, y - s.h / 2);
  }
  object(o: WorldObject, area: string) {
    let sprite = this.objects.get(o.id);
    const spec = props[o.kind];
    if (!sprite && spec && (area === 'farm' || isHolmeKey(area))) sprite = resized(this.sprites.get(spec[0])!, spec[1]);
    if (!sprite) return;
    const def = objectDef(o.kind);
    return { sprite, ox: (def.w * TILE - sprite.w) / 2, oy: def.h * TILE - sprite.h };
  }
  npc(id: string) {
    const key = people[id];
    return key ? this.frames(key, 28) : undefined;
  }
  animal(species: string) {
    const spec = animals[species];
    return spec ? this.frames(...spec) : undefined;
  }
  private frames(name: Name, h: number) {
    return Array<Sprite>(9).fill(resized(this.sprites.get(name)!, h));
  }
  hero(p: PlayerState, walk: number) {
    const cls = p.saga?.cls;
    if (p.riding !== undefined || Object.values(p.outfit.looks ?? {}).some(Boolean)) return;
    if (cls ? p.outfit.hat !== CLASSES[cls].outfit.hat || p.outfit.shirt !== CLASSES[cls].outfit.shirt : p.outfit.hat) return;
    const moving = p.moving;
    const key = cls === 'magiker' && moving ? gait[Math.floor(walk * 7) % 4]! : (cls ?? 'hird');
    return resized(this.sprites.get(key)!, 29);
  }
}

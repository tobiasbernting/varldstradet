import { generateTown, generateHolme, objectDef, mapW, mapH, tileIndex, type WorldState } from '@varldstradet/shared';
import { meadow, populate } from './village';
import frames from './frames.json';
export type Art = keyof typeof frames;
export type Place = 'town' | 'holme' | 'crypt' | 'interior';
export type Sprite = {
  art: Art;
  x: number;
  y: number;
  h: number;
  label?: string;
  action?: string;
  width?: number;
  left?: boolean;
  walking?: boolean;
  route?: { x: number; y: number; dx: number; dy: number; seconds: number };
};
export const town = generateTown(),
  holme = generateHolme(11, 'local');
meadow(town, 15, 41, 10, 7);
meadow(town, 48, 41, 11, 7);
meadow(holme, 19, 37, 11, 11);
meadow(holme, 46, 37, 11, 11);
const objects: Record<string, [Art, number, string?, string?]> = {
  ask_trunk: ['ash', 710],
  fardport: ['portal', 168, 'Färdporten', 'chapter'],
  yggdrasil: ['tree', 155, 'Sagaträdet', 'tree'],
  party_board: ['board', 112, 'Budkavlen', 'map'],
  saga_torch: ['lamp', 88],
  banner_pole: ['flag', 105],
  saga_stone: ['stone', 100, 'Kämpastenen', 'class'],
  saga_runepillar: ['stone', 124],
  saga_candles: ['fire', 36],
  raven_perch: ['korp', 48],
  zone_roost: ['korp', 48],
  saga_hall: ['hall', 300, 'Sagahallen', 'hall'],
  rune_stone: ['stone', 46],
  saga_anvil: ['anvil', 65, 'Smedjan', 'gear'],
  saga_brazier: ['fire', 78],
  weapon_rack: ['rack', 85, 'Vapen', 'gear'],
  gear_stand: ['rack', 72],
  barrel_stack: ['barrels', 80],
  bench: ['bench', 48],
  mead_barrel: ['barrels', 60],
  drinking_horn: ['fire', 34],
  yard_gate: ['gate', 80, 'Grinden', 'gate'],
  zone_pass: ['gate', 80, 'Passet', 'gate'],
  longhouse: ['home', 330, 'Långhuset', 'house'],
  sea_chest: ['chest', 70, 'Klädkistan', 'gear'],
  hound_hut: ['hut', 116, 'Hundkojan', 'pet'],
  saga_plate: ['stone', 45, '', 'hall'],
  rock_small: ['rock', 36],
  grass_tuft: ['rock', 19],
  flower: ['rock', 25],
  saga_glowshroom: ['rock', 38],
};
export function scenery(world: WorldState) {
  const list: Sprite[] = [];
  for (const o of Object.values(world.objects)) {
    const spec = objects[o.kind];
    if (!spec) continue;
    const [art, h, label, action] = spec,
      def = objectDef(o.kind);
    list.push({ art, h, label, action, x: o.x + def.w / 2, y: o.y + def.h - 0.12 });
  }
  if (world === town) {
    for (const [x, y] of [
      [17, 18],
      [19, 16],
      [45, 16],
      [47, 18],
      [19, 29],
      [46, 28],
      [20, 20],
      [45, 20],
      [3, 21],
      [52, 19],
      [9, 40],
      [56, 39],
    ] as const)
      list.push({ art: 'pine', x, y, h: 180 + (x % 5) * 20 });
  } else
    for (const [x, y] of [
      [22, 32],
      [28, 31],
      [30, 30],
      [37, 30],
      [44, 33],
      [32, 45],
      [22, 44],
    ] as const)
      list.push({ art: 'pine', x, y, h: 160 + (x % 5) * 17 });
  populate(list, world === town);
  return list;
}
export const X = 48,
  Y = 36;
export const images: Record<string, HTMLImageElement> = {};
export async function load() {
  await Promise.all(
    ['village', 'locals', 'mage', 'sky', 'interior', 'actors', 'gear', 'props', 'houses', 'holme', 'town'].map(
      async (id) => {
        const img = new Image();
        img.src = '/saga/' + id + '.webp';
        await img.decode();
        images[id] = img;
      },
    ),
  );
}
export function draw(c: CanvasRenderingContext2D, id: Art, x: number, y: number, h: number) {
  const f = frames[id],
    w = (h * f.w) / f.h;
  c.drawImage(images[f.sheet]!, f.x, f.y, f.w, f.h, x - w / 2, y - h, w, h);
}
// Cache a single painted surface clipped to the actual collision map.
export function terrain(world: WorldState) {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')!;
  canvas.width = mapW(world) * X;
  canvas.height = mapH(world) * Y;
  const path = new Path2D(),
    bridges = [],
    rim = [];
  for (let y = 0; y < mapH(world); y++)
    for (let x = 0; x < mapW(world); x++) {
      const t = world.terrain[tileIndex(world, x, y)];
      if (t === 'void') continue;
      if (t === 'bifrost' || t === 'floor_wood') {
        bridges.push({ x, y, t });
        continue;
      }
      path.roundRect(x * X - 9, y * Y - 7, X + 18, Y + 14, 23);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        if (world.terrain[tileIndex(world, x + dx, y + dy)] === 'void')
          rim.push({ x: (x + 0.5 + dx * 0.5) * X, y: (y + 0.5 + dy * 0.5) * Y });
      }
    }
  c.save();
  c.translate(0, 42);
  c.fillStyle = '#292033';
  c.fill(path);
  c.translate(0, -22);
  c.fillStyle = '#584435';
  c.fill(path);
  c.restore();
  c.save();
  c.clip(path);
  c.fillStyle = c.createPattern(images.holme!, 'repeat')!;
  c.fillRect(0, 0, canvas.width, canvas.height);
  if (world === town) {
    // Feather the plaza into the grass without changing the map's walkable footprint.
    const plaza = document.createElement('canvas');
    plaza.width = 39 * X;
    plaza.height = 23 * Y;
    const pc = plaza.getContext('2d')!;
    pc.drawImage(images.town!, 0, 0, plaza.width, plaza.height);
    pc.globalCompositeOperation = 'destination-in';
    for (const [x, y] of [
      [plaza.width, 0],
      [0, plaza.height],
    ] as const) {
      const fade = pc.createLinearGradient(0, 0, x, y);
      fade.addColorStop(0, 'transparent');
      fade.addColorStop(0.045, 'black');
      fade.addColorStop(0.955, 'black');
      fade.addColorStop(1, 'transparent');
      pc.fillStyle = fade;
      pc.fillRect(0, 0, plaza.width, plaza.height);
    }
    c.drawImage(plaza, 13 * X, 11 * Y);
  } else c.drawImage(images.holme!, 7 * X, 25 * Y, 51 * X, 24 * Y);
  c.restore();
  for (const { x, y } of rim) {
    const size = 35 + Math.sin(x + y) * 18;
    c.save();
    c.translate(x, y);
    c.scale(1.3, -1.3);
    c.globalAlpha = 0.72;
    draw(c, 'rock', 0, 0, size);
    c.restore();
    draw(c, 'rock', x, y + size * 0.48, size);
  }
  const rainbow = c.createLinearGradient(31 * X, 0, 34 * X, 0);
  const colors = ['#ffd694', '#b454aa', '#7f6ce5', '#65d4fe', '#79fbe8', '#77b6ed', '#cb84de', '#ffb370', '#fff6a8'];
  colors.forEach((v, i) => rainbow.addColorStop(i / (colors.length - 1), v));
  for (const { x, y, t } of bridges) {
    const magic = t === 'bifrost';
    c.save();
    c.translate(x * X, y * Y);
    if (magic) {
      c.translate(-x * X, 0);
      c.fillStyle = rainbow;
      c.shadowColor = '#69d9ff';
      c.shadowBlur = 22;
      c.fillRect(x * X, 0, X, Y);
      c.translate(x * X, 0);
      c.shadowBlur = 0;
      if (x === 32) {
        c.fillStyle = '#fffee6';
        c.font = '22px Georgia';
        c.textAlign = 'center';
        c.fillText('ᛟᚱᚨᚦ'[y % 4]!, X / 2, 25);
      }
    } else {
      c.fillStyle = '#996039';
      c.fillRect(0, 0, X, Y);
      c.fillStyle = '#603924';
      c.fillRect(0, Y - 4, X, 4);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = '#76422e';
        c.fillRect(4 + i * 3, 3 + i * 6, 20 + i * 3, 1);
      }
    }
    c.fillStyle = '#ffffff66';
    c.fillRect(0, 0, X, 2);
    for (const d of [-1, 1]) {
      if (world.terrain[tileIndex(world, x + d, y)] === t) continue;
      const edge = d === 1 ? X - 5 : 0;
      c.fillStyle = '#754729';
      c.fillRect(edge, 0, 5, Y);
      c.fillStyle = '#ffd786';
      c.fillRect(edge + 1, 0, 2, Y);
      if (y % 2 === 0) draw(c, 'lamp', edge + 2, 12, 65);
    }
    c.restore();
  }
  return canvas;
}

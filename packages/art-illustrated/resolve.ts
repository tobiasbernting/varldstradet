import theme from './theme.json' with { type: 'json' };
import atlas from './atlas.json' with { type: 'json' };
import { hashInts, mapW, type WorldState } from '../shared/src/index.ts';

type Group = Exclude<keyof typeof theme, 'moss' | 'rubble'>;
export type Piece = { id: keyof typeof atlas; x: number; y: number; w: number; h: number; kind?: string; raised: boolean };
export function resolveCrypt(area: WorldState, seed: number, node: number, style = theme) {
  const width = mapW(area);
  const pieces: Piece[] = [];
  const random = (x: number, y: number, layer: number) => hashInts(seed, node, x, y, layer) / 4294967296;
  function pick(group: Group, x: number, y: number, layer = 0) {
    const pool = style[group];
    return group + '.' + pool[Math.floor(random(x, y, layer) * pool.length)];
  }
  function put(id: string, x: number, y: number, w: number, h: number, kind?: string, raised = false) {
    if (!Object.hasOwn(atlas, id)) throw Error('Missing crypt sprite ' + id);
    pieces.push({ id: id as keyof typeof atlas, x: x + 0.5, y: y + 1, w, h, kind, raised });
  }
  const floor = (x: number, y: number) => {
    const t = area.terrain[y * width + x];
    return t === 'crypt' || t === 'floor_stone';
  };
  area.terrain.forEach((t, i) => {
    if (t !== 'crypt' && t !== 'floor_stone') return;
    const x = i % width,
      y = Math.floor(i / width);
    put(pick('floor', x, y), x, y, 49, 37, t);
  });
  for (const o of Object.values(area.objects)) {
    const { kind, x, y } = o;
    if (kind === 'saga_wall') {
      const north = floor(x, y + 1);
      if (north) put(pick('wall', x, y), x, y, 51, 78, kind);
      else put(pick('cap', x, y), x, y, 52, 43, kind);
      if (north && (!floor(x - 1, y + 1) || !floor(x + 1, y + 1))) put(pick('pillar', x, y, 3), x, y, 96, 96);
      if (random(x, y, 1) < style.moss) put(pick('mossArt', x, y, 2), x, y + 0.22, 54, 49);
    } else if (kind === 'saga_gate') put('door.bars', x, y, 53, 78, kind, true);
    else if (kind === 'saga_torch') put(random(x, y, 1) < 0.45 ? 'lamp.ice' : 'lamp.fire', x, y, 56, 63, kind, true);
    else if (kind === 'saga_candles') put('lamp.candles', x, y, 41, 44, kind, true);
    else if (kind === 'saga_bones') put(pick('relic', x, y), x, y, 46, 37, kind);
    else if (kind === 'saga_coffin') put(pick('tomb', x, y), x, y, 68, 76, kind, true);
    else if (kind === 'saga_urn') put('relic.urn', x, y, 38, 38, kind, true);
    else if (kind.startsWith('landmark')) put(pick('statue', x, y), x, y, 115, 131, kind, true);
  }
  area.terrain.forEach((t, i) => {
    const x = i % width,
      y = Math.floor(i / width);
    if (floor(x, y) && random(x, y, 4) < style.rubble && (!floor(x - 1, y) || !floor(x + 1, y) || !floor(x, y - 1)))
      put(pick('rubbleArt', x, y, 5), x, y, 31, 24);
  });
  const start = area.saga!.start;
  put(pick('seal', start.x, start.y), start.x, start.y + 0.68, 122, 89);
  return pieces;
}

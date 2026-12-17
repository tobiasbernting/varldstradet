import { NPCS, tileIndex, type WorldState } from '@varldstradet/shared';
import type { Art, Sprite } from './world';

// Extend only the local terrain. The existing collision and terrain renderer both read this grid.
export function meadow(world: WorldState, cx: number, cy: number, rx: number, ry: number) {
  for (let y = cy - ry; y <= cy + ry; y++)
    for (let x = cx - rx; x <= cx + rx; x++) {
      const i = tileIndex(world, x, y);
      if (world.terrain[i] === 'void' && Math.hypot((x - cx) / rx, (y - cy) / ry) < 0.97 + 0.045 * Math.sin(x * 2 + y))
        world.terrain[i] = 'grass';
    }
}

export function populate(list: Sprite[], inTown: boolean) {
  function prop(art: Art, x: number, y: number, h: number, action?: string, width?: number) {
    list.push({ art, x, y, h, action, width });
  }
  function resident(
    art: Art,
    x: number,
    y: number,
    h: number,
    dx: number,
    dy: number,
    seconds: number,
    label?: string,
    action?: string,
  ) {
    list.push({ art, x, y, h, label, action, route: { x, y, dx, dy, seconds } });
  }
  if (inTown) {
    // The two craftspeople receive visitors on the square. Their outlying workshops are still usable.
    prop('tent', 25.3, 20.3, 235, 'sigrun', 3.4);
    prop('smithy', 39.7, 20.3, 253, 'stina', 3.8);
    prop('anvil', 38.7, 21.5, 53, 'stina');
    prop('fire', 41.85, 20.9, 69);
    prop('stone', 23.3, 21, 79, 'class');
    prop('market', 21.6, 26.8, 181, 'boy', 2.8);
    prop('well', 43.5, 26.8, 132, 'well', 1.8);
    prop('fence', 21.5, 28.5, 74);
    prop('fence', 43, 28.5, 74);
    resident('sigrun', 25.5, 21.8, 101, 0.05, 1.8, 17, NPCS.sigrun!.name, 'sigrun');
    resident('stina', 39.7, 22.1, 100, -0.64, 0.6, 11, NPCS.stina!.name, 'stina');
    resident('boy', 23.2, 27.3, 73, 3.8, -0.4, 15, 'Olle', 'boy');
    resident('bard', 40.8, 27.1, 89, -0.46, 0.8, 21, 'Skalden Tor', 'bard');
    resident('hen', 23, 29.3, 32, 1.8, -0.3, 8);
    resident('hen', 42, 25.9, 31, 0.7, -1.1, 6);
    const guard = NPCS.heimdall!;
    resident('heimdall', guard.x + 0.5, guard.y + 0.8, 97, 1.6, -0.4, 18, guard.name, 'heimdall');
    // A sheltered market by Långelden and a working forge across the water.
    prop('market', 12, 38.9, 210, 'boy', 3);
    prop('well', 19.7, 39, 133, 'well', 2);
    prop('smithy', 50.1, 38.7, 275, 'gear', 4);
    prop('mill', 54, 41, 230, 'gear', 3.5);
    prop('tent', 6.5, 18.9, 200, 'sigrun', 3);
    resident('hird', 49.4, 43.7, 98, 1.8, 0.7, 16, 'Hirdmannen', 'hird');
    resident('goat', 17.5, 44.4, 65, 2.1, -0.4, 16);
    resident('sheep', 11.5, 43.7, 57, 1.3, 1, 13);
    resident('katt', 7, 22.4, 43, -2, 0.6, 9);
  } else {
    prop('mill', 15.8, 35, 282, 'mill', 4);
    prop('well', 21, 39.4, 122, 'well', 1.7);
    for (const x of [13, 15.6, 18.2]) for (const y of [40, 42.5]) prop('garden', x, y, 80, 'garden', 1.65);
    for (const x of [13, 16, 19, 45, 48, 51]) prop('fence', x, 44, 96);
    prop('fence', 27.9, 38, 86);
    prop('garden', 29.6, 37.9, 76, 'garden', 1.6);
    prop('garden', 29.7, 40, 70, 'garden', 1.6);
    prop('fence', 40.6, 36.8, 86);
    prop('fence', 43, 36.8, 86);
    prop('hut', 49, 34.8, 193, 'pet', 2.8);
    prop('barrels', 51, 35, 70);
    for (const x of [12, 14, 18, 45, 50, 53]) prop('pine', x, 31 + (x % 3), 185 + (x % 4) * 20);
    resident('farmer', 28.45, 36.2, 97, 1.52, -0.2, 15, 'Liv', 'farmer');
    resident('hen', 34.8, 36.4, 33, 1.9, -1, 9);
    resident('hen', 36.3, 36.8, 29, 1.3, 0.5, 6);
    resident('sheep', 38.9, 36.8, 61, -1.65, -1.1, 14);
    resident('goat', 46.1, 39, 76, 3.3, -1.6, 16);
    resident('sheep', 50, 41.8, 65, -3.3, -0.4, 12);
    resident('sheep', 51, 40.5, 48, -2.5, -0.4, 12);
    resident('hen', 17.3, 37, 35, 2.6, 0.35, 9);
    resident('hen', 15, 38, 29, 1.9, -0.6, 7);
  }
}

// Each route has a pause at both ends. Update the same position used by interaction and depth sorting.
export function stroll(list: Sprite[], time: number) {
  for (const s of list) {
    const r = s.route;
    if (!r) continue;
    const phase = (time / r.seconds + r.x * 0.17) % 1;
    const progress = Math.min(1, Math.max(0, (1 - Math.cos(phase * Math.PI * 2)) * 0.75 - 0.25));
    s.x = r.x + r.dx * progress;
    s.y = r.y + r.dy * progress;
    s.walking = progress > 0 && progress < 1;
    s.left = phase > 0.5 !== r.dx < 0;
  }
}

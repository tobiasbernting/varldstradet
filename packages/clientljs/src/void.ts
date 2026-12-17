// Ginnungagap's depth (DESIGN.md 7.5): over the void tiles, a far layer that moves slower than the ground as you walk,
// so the islets seem to float above something very deep. Far stars, the dim roots of other worlds hanging far below,
// and slow mist. All of it is drawn only over void, never over an islet or a bridge.
import { TILE, inBounds, mapH, mapW, tileIndex } from '@varldstradet/shared';
import { drawSprite, rgba } from './gfx.ts';
import { cellHash, type Scene } from './scene.ts';

/** How far each layer moves with the camera (1 = with the ground, 0 = fixed to the screen). */
const STAR_DEPTH = 0.45;
const ROOT_DEPTH = 0.25;
const MIST_DEPTH = 0.7;

/** Open void: the tile and its four neighbours, so nothing far away touches an islet's rim. */
function deep(sc: Scene, px: number, py: number): boolean {
  const x = Math.floor(px / TILE);
  const y = Math.floor(py / TILE);
  const w = sc.world;
  const v = (tx: number, ty: number) => inBounds(w, tx, ty) && w.terrain[tileIndex(w, tx, ty)] === 'void';
  return v(x, y) && v(x - 1, y) && v(x + 1, y) && v(x, y - 1) && v(x, y + 1);
}

/** Whether the map has any void at all (only the town and the holmar do), counted once per world. */
const hasVoid = new WeakMap<object, boolean>();

export function drawVoidDepth(sc: Scene): void {
  const w = sc.world;
  let any = hasVoid.get(w.terrain);
  if (any === undefined) {
    any = w.terrain.includes('void');
    hasVoid.set(w.terrain, any);
  }
  if (!any) return;
  const white = sc.art.white;
  const cx = sc.vx + sc.vw / 2;
  const cy = sc.vy + sc.vh / 2;

  // the far stars: a grid that slides slower than the ground
  {
    const G = 20;
    const ox = cx * (1 - STAR_DEPTH);
    const oy = cy * (1 - STAR_DEPTH);
    const gx0 = Math.floor((sc.vx - ox) / G) - 1;
    const gy0 = Math.floor((sc.vy - oy) / G) - 1;
    const gx1 = Math.ceil((sc.vx + sc.vw - ox) / G) + 1;
    const gy1 = Math.ceil((sc.vy + sc.vh - oy) / G) + 1;
    for (let gy = gy0; gy <= gy1; gy++)
      for (let gx = gx0; gx <= gx1; gx++) {
        if (cellHash(gx, gy, 71) > 0.35) continue;
        const px = gx * G + cellHash(gx, gy, 72) * G + ox;
        const py = gy * G + cellHash(gx, gy, 73) * G + oy;
        if (!deep(sc, px, py)) continue;
        const tw = 0.55 + 0.45 * Math.sin(sc.t * (0.6 + cellHash(gx, gy, 74) * 1.4) + gx * 3.1 + gy * 1.7);
        const warm = cellHash(gx, gy, 75);
        const col = warm < 0.15 ? rgba(1, 0.85, 0.6, 0.5 * tw) : warm < 0.3 ? rgba(0.7, 0.8, 1, 0.55 * tw) : rgba(0.85, 0.85, 1, 0.35 * tw);
        drawSprite(white, Math.round(px), Math.round(py), 1, 1, 0, col);
      }
  }

  // the roots of other worlds, far below: long dim strands that sway a little
  {
    const ox = cx * (1 - ROOT_DEPTH);
    const S = 7 * TILE;
    const r0 = Math.floor((sc.vx - ox) / S) - 1;
    const r1 = Math.ceil((sc.vx + sc.vw - ox) / S) + 1;
    const top = -2 * TILE;
    const bottom = mapH(w) * TILE + 2 * TILE;
    for (let r = r0; r <= r1; r++) {
      if (cellHash(r, 0, 81) > 0.6) continue;
      const baseX = r * S + cellHash(r, 0, 82) * S + ox;
      const phase = cellHash(r, 0, 83) * 6.28;
      const thick = 2 + Math.floor(cellHash(r, 0, 84) * 2);
      const shade = 0.16 + cellHash(r, 0, 85) * 0.12;
      const y0 = Math.max(top, sc.vy - 8);
      const y1 = Math.min(bottom, sc.vy + sc.vh + 8);
      for (let y = Math.floor(y0 / 4) * 4; y < y1; y += 4) {
        const px = baseX + Math.sin(y * 0.012 + phase + sc.t * 0.15) * 10 + Math.sin(y * 0.041 + phase * 2) * 3;
        if (!deep(sc, px, y)) continue;
        drawSprite(white, Math.round(px), y + 2, thick, 4, 0, rgba(0.32, 0.26, 0.5, shade));
      }
    }
  }

  // far-off islets of other worlds, small and dark, drifting very slowly
  {
    const D = 0.3;
    const ox = cx * (1 - D) + sc.t * 1.5;
    const oy = cy * (1 - D);
    const G = 10 * TILE;
    const gx0 = Math.floor((sc.vx - ox) / G) - 1;
    const gy0 = Math.floor((sc.vy - oy) / G) - 1;
    const gx1 = Math.ceil((sc.vx + sc.vw - ox) / G) + 1;
    const gy1 = Math.ceil((sc.vy + sc.vh - oy) / G) + 1;
    for (let gy = gy0; gy <= gy1; gy++)
      for (let gx = gx0; gx <= gx1; gx++) {
        if (cellHash(gx, gy, 61) > 0.3) continue;
        const icx = gx * G + cellHash(gx, gy, 62) * G + ox;
        const icy = gy * G + cellHash(gx, gy, 63) * G + oy;
        const rw = 10 + cellHash(gx, gy, 64) * 14;
        const top = rgba(0.2, 0.2, 0.42, 0.55);
        const under = rgba(0.12, 0.1, 0.26, 0.55);
        // a flat top with a lighter rim, a rounded underside that tapers to a point, a few hanging roots
        for (let dy = -3; dy <= rw * 0.9; dy += 2) {
          const half = dy < 0 ? rw * (1 - (dy * dy) / 16) : rw * (1 - dy / (rw * 0.9));
          for (let dx = -half; dx < half; dx += 4) {
            const px = icx + dx + 2;
            const py = icy + dy;
            if (!deep(sc, px, py)) continue;
            drawSprite(white, Math.round(px), Math.round(py), Math.min(4, half - dx), 2, 0, dy < 0 ? (dy === -3 ? rgba(0.32, 0.34, 0.6, 0.55) : top) : under);
          }
        }
        for (let k = 0; k < 3; k++) {
          const rx = icx + (cellHash(gx, gy, 65 + k) - 0.5) * rw;
          const len = 6 + cellHash(gx, gy, 68 + k) * 10;
          if (deep(sc, rx, icy + rw * 0.6 + len)) drawSprite(white, Math.round(rx), Math.round(icy + rw * 0.5 + len / 2), 1, len, 0, under);
        }
      }
  }

  // slow mist drifting across the deep
  {
    const ox = cx * (1 - MIST_DEPTH);
    const oy = cy * (1 - MIST_DEPTH);
    const G = 6 * TILE;
    const drift = sc.t * 4;
    const gx0 = Math.floor((sc.vx - ox - drift) / G) - 1;
    const gy0 = Math.floor((sc.vy - oy) / G) - 1;
    const gx1 = Math.ceil((sc.vx + sc.vw - ox - drift) / G) + 1;
    const gy1 = Math.ceil((sc.vy + sc.vh - oy) / G) + 1;
    for (let gy = gy0; gy <= gy1; gy++)
      for (let gx = gx0; gx <= gx1; gx++) {
        if (cellHash(gx, gy, 91) > 0.4) continue;
        const px = gx * G + cellHash(gx, gy, 92) * G + ox + drift;
        const py = gy * G + cellHash(gx, gy, 93) * G + oy;
        if (!deep(sc, px, py)) continue;
        const size = 40 + cellHash(gx, gy, 94) * 50;
        drawSprite(sc.art.glow, px, py, size * 1.8, size * 0.6, 0, rgba(0.55, 0.5, 0.95, 0.08));
      }
  }
}

const WOOD_D = rgba(0.23, 0.15, 0.09, 1);
const WOOD = rgba(0.48, 0.34, 0.2, 1);
const WOOD_L = rgba(0.62, 0.46, 0.28, 1);

/**
 * Rails along the bridges, on every side that faces the void: low wooden posts with a rope rail on the plank bridges, and
 * small glowing crystal posts on Bifrost. Drawn on the ground (they are only a few pixels tall), only in maps with void.
 */
export function drawBridgeRails(sc: Scene): void {
  const w = sc.world;
  if (!hasVoid.get(w.terrain)) return;
  const white = sc.art.white;
  const x0 = Math.max(0, Math.floor(sc.vx / TILE) - 1);
  const y0 = Math.max(0, Math.floor(sc.vy / TILE) - 1);
  const x1 = Math.min(mapW(w) - 1, Math.ceil((sc.vx + sc.vw) / TILE));
  const y1 = Math.min(mapH(w) - 1, Math.ceil((sc.vy + sc.vh) / TILE));
  const at = (x: number, y: number) => (inBounds(w, x, y) ? w.terrain[tileIndex(w, x, y)] : 'edge');
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const t = at(x, y);
      if (t !== 'floor_wood' && t !== 'bifrost') continue;
      const bx = x * TILE;
      const by = y * TILE;
      const sides: [number, number, boolean][] = [];
      // a vertical bridge: rails on its left and right; a horizontal one: on its top and bottom
      if (at(x - 1, y) === 'void') sides.push([bx + 1.5, by, true]);
      if (at(x + 1, y) === 'void') sides.push([bx + TILE - 1.5, by, true]);
      if (at(x, y - 1) === 'void') sides.push([bx, by + 1.5, false]);
      if (at(x, y + 1) === 'void') sides.push([bx, by + TILE - 2.5, false]);
      for (const [sx, sy, vertical] of sides) {
        if (t === 'floor_wood') {
          // the rope, then two posts on the tile
          if (vertical) {
            drawSprite(white, sx, sy + TILE / 2, 1, TILE, 0, WOOD_D);
            for (const py of [4, 12]) {
              drawSprite(white, sx, sy + py - 2, 3, 5, 0, WOOD_D);
              drawSprite(white, sx - 0.5, sy + py - 2.5, 1, 3, 0, WOOD_L);
            }
          } else {
            drawSprite(white, sx + TILE / 2, sy - 1, TILE, 1, 0, WOOD_L);
            drawSprite(white, sx + TILE / 2, sy, TILE, 1, 0, WOOD_D);
            for (const px of [4, 12]) {
              drawSprite(white, sx + px, sy - 2, 3, 5, 0, WOOD_D);
              drawSprite(white, sx + px, sy - 2.5, 1, 3, 0, WOOD);
            }
          }
        } else {
          // Bifrost: a crystal post on every tile, glowing in the colours of the bridge
          const k = (x + y) % 6;
          const hue = [rgba(1, 0.55, 0.6, 1), rgba(1, 0.8, 0.45, 1), rgba(0.95, 1, 0.55, 1), rgba(0.55, 1, 0.7, 1), rgba(0.55, 0.8, 1, 1), rgba(0.8, 0.6, 1, 1)][k]!;
          const glow = 0.25 + 0.15 * Math.sin(sc.t * 2 + x * 0.7 + y * 0.9);
          const px = vertical ? sx : sx + TILE / 2;
          const py = vertical ? sy + TILE / 2 : sy;
          drawSprite(sc.art.glow, px, py - 3, 14, 14, 0, rgba(1, 1, 1, glow * 0.7), 1);
          drawSprite(white, px, py - 3, 4, 8, 0, rgba(0.2, 0.18, 0.35, 1));
          drawSprite(white, px, py - 3, 2, 6, 0, hue);
          drawSprite(white, px - 0.5, py - 5, 1, 2, 0, rgba(1, 1, 1, 0.95));
        }
      }
    }
}

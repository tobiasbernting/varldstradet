// Ginnungagap's depth (DESIGN.md 7.5): over the void tiles, a far layer that moves slower than the ground as you walk,
// so the islets seem to float above something very deep. Far stars, the dim roots of other worlds hanging far below,
// and slow mist. All of it is drawn only over void, never over an islet or a bridge.
import { DUNGEON_IDS, TILE, inBounds, mapH, mapW, rootDoorNear, rootDoorSpot, tileIndex, type DungeonId } from '@varldstradet/shared';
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
export function drawBridgeRails(sc: Scene, illustratedWood = false): void {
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
      if (t !== 'bifrost' && (t !== 'floor_wood' || illustratedWood)) continue;
      const bx = x * TILE;
      const by = y * TILE;
      const sides: [number, number, boolean][] = [];
      // a vertical bridge: rails on its left and right; a horizontal one: on its top and bottom
      if (at(x - 1, y) === 'void') sides.push([bx + 1.5, by, true]);
      if (at(x + 1, y) === 'void') sides.push([bx + TILE - 1.5, by, true]);
      if (at(x, y - 1) === 'void') sides.push([bx, by + 1.5, false]);
      if (at(x, y + 1) === 'void') sides.push([bx, by + TILE - 2.5, false]);
      if (t === 'bifrost') drawBifrostLight(sc, x, y, at);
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

/** Bifrost's rainbow, red to violet across the bridge. */
const RAINBOW: [number, number, number][] = [
  [1, 0.3, 0.35],
  [1, 0.62, 0.25],
  [1, 0.92, 0.35],
  [0.35, 0.95, 0.5],
  [0.3, 0.7, 1],
  [0.62, 0.42, 1],
];
const rainbowAt = (f: number): [number, number, number] => {
  const k = Math.max(0, Math.min(0.999, f)) * (RAINBOW.length - 1);
  const i = Math.floor(k);
  const a = RAINBOW[i]!;
  const b = RAINBOW[Math.min(RAINBOW.length - 1, i + 1)]!;
  const u = k - i;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
};

/**
 * Bifrost as a bridge of light (only in the town and the holmar): rainbow bands along its length, glowing over the void,
 * pulses of light running along it, and a gate of light where it ends.
 */
function drawBifrostLight(sc: Scene, x: number, y: number, at: (x: number, y: number) => string | undefined): void {
  const white = sc.art.white;
  const glow = sc.art.glow;
  // a bridge running north-south is wide across x (Bifrost is 3 wide)
  const vertical = at(x - 1, y) === 'bifrost' || at(x + 1, y) === 'bifrost';
  // where this tile sits across the bridge (0 = one edge, 1 = the other)
  const step = vertical ? [1, 0] : [0, 1];
  let before = 0;
  let after = 0;
  while (at(x - step[0]! * (before + 1), y - step[1]! * (before + 1)) === 'bifrost') before++;
  while (at(x + step[0]! * (after + 1), y + step[1]! * (after + 1)) === 'bifrost') after++;
  const across = before + after + 1;
  const bx = x * TILE;
  const by = y * TILE;
  const t = sc.t;
  // the bands: four strips a tile, each its colour of the rainbow, shimmering
  const N = 4;
  for (let i = 0; i < N; i++) {
    const f = (before * N + i + 0.5) / (across * N);
    const [r, g, b] = rainbowAt(f);
    const shimmer = 0.66 + 0.12 * Math.sin(t * 3 + (vertical ? y : x) * 0.8 + i);
    const w = TILE / N;
    if (vertical) drawSprite(white, bx + w * (i + 0.5), by + TILE / 2, w, TILE, 0, rgba(r, g, b, shimmer));
    else drawSprite(white, bx + TILE / 2, by + w * (i + 0.5), TILE, w, 0, rgba(r, g, b, shimmer));
  }
  // light along the bridge: soft additive glow, brighter at its middle
  const mid = 1 - Math.abs((before + 0.5) / across - 0.5) * 2;
  drawSprite(glow, bx + TILE / 2, by + TILE / 2, TILE * 2.2, TILE * 2.2, 0, rgba(1, 1, 1, 0.08 + 0.1 * mid), 1);
  // pulses running along it, as if the bridge were carrying someone
  const P = 7 * TILE;
  const along = vertical ? by : bx;
  const phase = (t * 3.2 * TILE) % P;
  for (let n = Math.floor((along - phase) / P); n <= Math.floor((along + TILE - phase) / P); n++) {
    const c = phase + n * P;
    if (c < along || c >= along + TILE) continue;
    if (vertical) drawSprite(glow, bx + TILE / 2, c, TILE * 1.6, 10, 0, rgba(1, 1, 1, 0.55), 1);
    else drawSprite(glow, c, by + TILE / 2, 10, TILE * 1.6, 0, rgba(1, 1, 1, 0.55), 1);
  }
  // a glow over the void beside each edge, in that edge's colour
  const sideGlow = (sx: number, sy: number, f: number) => {
    const [r, g, b] = rainbowAt(f);
    drawSprite(glow, sx, sy, 26, 26, 0, rgba(r, g, b, 0.32 + 0.08 * Math.sin(t * 2 + x + y)), 1);
  };
  if (vertical) {
    if (at(x - 1, y) === 'void') sideGlow(bx - 2, by + TILE / 2, 0);
    if (at(x + 1, y) === 'void') sideGlow(bx + TILE + 2, by + TILE / 2, 1);
  } else {
    if (at(x, y - 1) === 'void') sideGlow(bx + TILE / 2, by - 2, 0);
    if (at(x, y + 1) === 'void') sideGlow(bx + TILE / 2, by + TILE + 2, 1);
  }
  // where the bridge ends in the void: a gate of light, the way over to the other end
  const endAhead = vertical ? at(x, y + 1) === 'void' || at(x, y - 1) === 'void' : at(x + 1, y) === 'void' || at(x - 1, y) === 'void';
  if (endAhead && before === Math.floor((across - 1) / 2)) {
    const down = vertical ? (at(x, y + 1) === 'void' ? 1 : -1) : 0;
    const right = vertical ? 0 : at(x + 1, y) === 'void' ? 1 : -1;
    const ex = bx + TILE / 2 + right * TILE * 0.6;
    const ey = by + TILE / 2 + down * TILE * 0.6;
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.5);
    drawSprite(glow, ex, ey, TILE * across * 3, TILE * 4, 0, rgba(0.85, 0.8, 1, 0.6 * pulse), 1);
    drawSprite(glow, ex, ey, TILE * across * 1.8, TILE * 2.4, 0, rgba(1, 0.97, 0.9, 0.85 * pulse), 1);
    drawSprite(glow, ex, ey, TILE * across * 1.1, TILE * 1.3, 0, rgba(1, 1, 1, 0.9 * pulse), 1);
  }
}

/** Each root door's glow (art/tinget.ts WORLDS), in DUNGEON_IDS order. */
const DOOR_GLOW: [number, number, number][] = ['#9cff8a', '#8ad8ff', '#ff8a3a', '#7ae0c0', '#ffd23f', '#3ac8d8', '#d8a0ff', '#c8d8ff', '#ff70c0'].map((h) => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
]);

/**
 * Meeting by place (DESIGN.md 7.5): a root door glows brighter for every hero gathered at it, with one light over the door
 * for each, and a beam of light rises from the door that a party is being called to. Additive, over the lit scene.
 */
export function drawRootDoors(sc: Scene, called: DungeonId | undefined, night = 0): void {
  const w = sc.world;
  if (!hasVoid.get(w.terrain)) return;
  const count: Partial<Record<DungeonId, number>> = {};
  for (const p of Object.values(w.players)) {
    if (!p.online || p.bot || p.area !== 'farm') continue;
    const d = rootDoorNear(w, p.x, p.y);
    if (d) count[d] = (count[d] ?? 0) + 1;
  }
  const glow = sc.art.glow;
  const t = sc.t;
  DUNGEON_IDS.forEach((id, i) => {
    const n = count[id] ?? 0;
    const beam = called === id;
    // at night every door glows softly with its world's light
    if (!n && !beam && night < 0.05) return;
    const s = rootDoorSpot(w, id);
    if (!s) return;
    const x = s.x * TILE;
    const doorY = (s.y - 2.2) * TILE; // the doorway, two tiles up into the trunk
    if (x < sc.vx - 64 || x > sc.vx + sc.vw + 64 || doorY < sc.vy - 96 || doorY > sc.vy + sc.vh + 64) return;
    const [r, g, b] = DOOR_GLOW[i]!;
    const pulse = 0.8 + 0.2 * Math.sin(t * 2.4 + i);
    // the doorway fills with its world's light (faint at night when nobody is there)
    const strength = n || beam ? Math.min(0.9, 0.35 + 0.15 * n) : 0.22 * night;
    drawSprite(glow, x, doorY, 34, 44, 0, rgba(r, g, b, strength * pulse), 1);
    drawSprite(glow, x, s.y * TILE - 2, 40, 18, 0, rgba(r, g, b, (n || beam ? 0.35 : 0.2 * night) * pulse), 1);
    // one light over the door for each hero gathered there
    for (let k = 0; k < n; k++) {
      const px = x + (k - (n - 1) / 2) * 6;
      const py = doorY - 26 + Math.sin(t * 3 + k) * 1.5;
      drawSprite(glow, px, py, 8, 8, 0, rgba(r, g, b, 0.9), 1);
      drawSprite(glow, px, py, 3, 3, 0, rgba(1, 1, 1, 1), 1);
    }
    // a party being called here: a beam rising from the door into the trunk
    if (beam) {
      const up = 0.6 + 0.4 * Math.sin(t * 1.8);
      drawSprite(glow, x, doorY - 60, 22, 150, 0, rgba(r, g, b, 0.45 * up), 1);
      drawSprite(glow, x, doorY - 50, 8, 120, 0, rgba(1, 1, 1, 0.35 * up), 1);
    }
  });
}

/** Golden leaves, light orbs and blossoms on Asken: what each stage of the sagaträd (`treeStage`) adds. */
const ASKEN_ORBS = 18;
/** A whole-number hash for Asken's sparkles (cellHash is 0..1). */
const ih = (i: number, j: number, salt: number): number => Math.floor(cellHash(i, j, salt) * 0x7fffffff);
/**
 * Asken grows with the whole server (DESIGN.md 7.5): as everyone plants sagafrön its stage rises, and the trunk shows it.
 * Stage 1: golden leaves drift down over the square. 2: light orbs float about the trunk. 3: blossoms of light open on the
 * bark. 4: the runes of the trunk glow and a crown light falls from above. Additive, over the lit scene; brighter at night.
 */
export function drawAskenGrowth(sc: Scene, stage: number, night: number): void {
  const w = sc.world;
  if (!hasVoid.get(w.terrain) || stage <= 0) return;
  const trunk = Object.values(w.objects).find((o) => o.kind === 'ask_trunk');
  if (!trunk) return;
  const x0 = trunk.x * TILE;
  const y0 = trunk.y * TILE;
  const cx = x0 + 176;
  if (cx + 260 < sc.vx || cx - 260 > sc.vx + sc.vw || y0 > sc.vy + sc.vh || y0 + 420 < sc.vy) return;
  const glow = sc.art.glow;
  const white = sc.art.white;
  const t = sc.t;
  const bright = 0.6 + 0.4 * night;
  // 1: golden leaves falling from the crown, over the trunk and out onto the square
  const leaves = 10 + stage * 6;
  for (let i = 0; i < leaves; i++) {
    const h = ih(i, 7, 811);
    const fall = 14 + (h % 9);
    const k = ((t * fall + (h % 400)) % 400) / 400;
    const lx = cx + (((h >> 4) % 360) - 180) * (0.6 + k * 0.5) + Math.sin(t * 1.3 + i) * 10;
    const ly = y0 - 20 + k * 420;
    const a = Math.min(1, k * 6, (1 - k) * 4) * 0.9;
    drawSprite(white, lx, ly, 3, 2, Math.sin(t * 2 + i), rgba(1, 0.85, 0.3, a));
    drawSprite(glow, lx, ly, 10, 10, 0, rgba(1, 0.8, 0.3, a * 0.5 * bright), 1);
  }
  // 2: light orbs drifting slowly about the trunk
  if (stage >= 2) {
    const orbs = Math.min(ASKEN_ORBS, 6 + (stage - 2) * 6);
    for (let i = 0; i < orbs; i++) {
      const h = ih(i, 3, 977);
      const ox = cx + (((h >> 3) % 300) - 150) + Math.sin(t * 0.4 + i * 1.7) * 14;
      const oy = y0 + 40 + ((h >> 9) % 170) + Math.cos(t * 0.5 + i) * 10;
      const tw = 0.65 + 0.35 * Math.sin(t * 1.6 + i * 2.1);
      drawSprite(glow, ox, oy, 26, 26, 0, rgba(0.75, 1, 0.8, 0.55 * tw * bright), 1);
      drawSprite(glow, ox, oy, 7, 7, 0, rgba(1, 1, 0.9, tw), 1);
    }
  }
  // 3: blossoms of light open on the bark
  if (stage >= 3) {
    for (let i = 0; i < 14; i++) {
      const h = ih(i, 11, 433);
      const bx = cx + (((h >> 2) % 200) - 100);
      const by = y0 + 30 + ((h >> 8) % 150);
      const open = 0.5 + 0.5 * Math.sin(t * 0.7 + i * 0.9);
      const [r, g, b] = i % 3 === 0 ? [1, 0.75, 0.9] : i % 3 === 1 ? [1, 0.95, 0.75] : [0.85, 0.8, 1];
      drawSprite(glow, bx, by, 16 + 8 * open, 16 + 8 * open, 0, rgba(r, g, b, 0.7 * bright), 1);
      drawSprite(white, bx - 1, by, 1, 3, 0, rgba(1, 1, 1, 0.8 + 0.2 * open));
      drawSprite(white, bx, by - 1, 3, 1, 0, rgba(1, 1, 1, 0.8 + 0.2 * open));
    }
  }
  // 4: the Världsträd: a crown light falling from above and the trunk's furrows aglow
  if (stage >= 4) {
    const pulse = 0.7 + 0.3 * Math.sin(t * 0.8);
    drawSprite(glow, cx, y0 + 40, 300, 220, 0, rgba(1, 0.9, 0.55, 0.16 * pulse * bright), 1);
    for (let i = 0; i < 7; i++) {
      const fx = cx + (i - 3) * 26 + Math.sin(i * 1.3) * 6;
      const run = ((t * 30 + i * 37) % 200) / 200;
      drawSprite(glow, fx, y0 + 20 + run * 190, 6, 24, 0, rgba(1, 0.85, 0.4, 0.5 * Math.sin(run * Math.PI) * bright), 1);
    }
  }
}

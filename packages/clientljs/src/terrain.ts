// The ground: which tile picture each cell shows (the 2D game's choice, edges and all), drawn for the cells in view.
// Under ground the rock around a cave is solid darkness (in the farm's monster cave that rock is 'water').
import { TILE, mapH, mapW, type BridgeTile, type Terrain, type WorldState } from '@varldstradet/shared';
import { getArt } from '@art/textures.ts';
import type { Sprite } from './atlas.ts';
import { drawSprite } from './gfx.ts';

export class Ground {
  /** The map's size in tiles (64, or 96 for a wild map). */
  private readonly W: number;
  private readonly H: number;
  /** Tile picture per cell, for both water frames. */
  private frames: [Int32Array, Int32Array];
  /** Cells of open water (glints) in this map. */
  water: [number, number][] = [];
  /** Cells of lava (they glow). */
  lava: [number, number][] = [];
  snowy = false;

  constructor(
    private world: WorldState,
    /** 'dungeon': the farm's monster cave; 'cave': a cave out in the world; 'out': everywhere else. */
    private under: 'dungeon' | 'cave' | 'out',
    private tiles: Sprite[],
    private illustrations?: ReadonlyMap<number, Sprite>,
  ) {
    this.W = mapW(world);
    this.H = mapH(world);
    this.frames = [new Int32Array(this.W * this.H), new Int32Array(this.W * this.H)];
  }

  /** The decks of a dungeon stop's bridges (the terrain engine's), by cell. */
  private bridges = new Map<number, BridgeTile>();

  /** The ground a cell's edges see: a bridge deck counts as the hazard it crosses, so no shore is drawn beside a bridge. */
  private terrainAt(x: number, y: number): Terrain | undefined {
    if (x < 0 || y < 0 || x >= this.W || y >= this.H) return undefined;
    const b = this.bridges.get(y * this.W + x);
    return b ? b.over : this.world.terrain[y * this.W + x];
  }

  /** Sides of (x,y) whose ground is of another kind: 1 up, 2 right, 4 down, 8 left. */
  private edgeMask(x: number, y: number, same: (t: Terrain | undefined) => boolean): number {
    return (same(this.terrainAt(x, y - 1)) ? 0 : 1) | (same(this.terrainAt(x + 1, y)) ? 0 : 2) | (same(this.terrainAt(x, y + 1)) ? 0 : 4) | (same(this.terrainAt(x - 1, y)) ? 0 : 8);
  }

  private tileIndexFor(x: number, y: number, frame: number): number {
    const art = getArt();
    const t = this.world.terrain[y * this.W + x]!;
    if (this.under === 'dungeon') return t === 'water' ? art.terrain.rock : art.terrain.index(t, x, y, false);
    // (a saga dungeon is cut out of rock, or of basalt in Surt's mountain)
    if (this.under === 'cave' && (t === 'rock' || t === 'basalt')) return art.terrain.rock;
    // ice-age rock and Christmas: snow on the cliffs too
    const snowy = this.snowy || (t === 'rock' && this.world.biome === 'is');
    const b = t === 'bridge' ? this.bridges.get(y * this.W + x) : undefined;
    if (b) return art.terrain.dungeon.bridge(b.look, b.axis, b.over, b.side, b.end, x, y, frame);
    const same = art.terrain.edgeGroup(t);
    return art.terrain.index(t, x, y, snowy, same ? this.edgeMask(x, y, same) : 0, frame);
  }

  private setCell(x: number, y: number): void {
    const i = y * this.W + x;
    this.frames[0]![i] = this.tileIndexFor(x, y, 0);
    this.frames[1]![i] = this.tileIndexFor(x, y, 1);
  }

  rebuild(): void {
    this.water = [];
    this.lava = [];
    this.bridges = new Map((this.world.saga?.bridges ?? []).map((b) => [b.y * this.W + b.x, b]));
    for (let y = 0; y < this.H; y++)
      for (let x = 0; x < this.W; x++) {
        this.setCell(x, y);
        const t = this.world.terrain[y * this.W + x];
        if (this.under !== 'dungeon' && t === 'water') this.water.push([x, y]);
        if (t === 'lava') this.lava.push([x, y]);
      }
  }

  /** One cell changed: it and its neighbours (whose edges follow it) get new pictures. */
  set(x: number, y: number): void {
    this.setCell(x, y);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const)
      if (x + dx >= 0 && y + dy >= 0 && x + dx < this.W && y + dy < this.H) this.setCell(x + dx, y + dy);
    this.water = this.water.filter(([wx, wy]) => wx !== x || wy !== y);
    if (this.under !== 'dungeon' && this.world.terrain[y * this.W + x] === 'water') this.water.push([x, y]);
  }

  isWater(x: number, y: number): boolean {
    const t = this.terrainAt(x, y);
    return t === 'water' || t === 'pool';
  }

  /** Draws the cells between (x0,y0) and (x1,y1), inclusive, in tiles. */
  draw(x0: number, y0: number, x1: number, y1: number, waterFrame: number): void {
    const idx = this.frames[waterFrame]!;
    for (let y = Math.max(0, y0); y <= Math.min(this.H - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(this.W - 1, x1); x++) {
        const cell = y * this.W + x;
        const s = this.illustrations?.get(cell) ?? this.tiles[idx[cell]!];
        if (s) drawSprite(s, x * TILE + TILE / 2, y * TILE + TILE / 2, TILE, TILE);
      }
  }
}

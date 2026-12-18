import { mapW, mapH, TILE } from '@varldstradet/shared';
import { drawObjects, drawTerrainTiles } from '@art/world';
import { drawAnimal } from '@art/animals';
import { drawCharacter, lookOf } from '@art/characters';
import { resolveCrypt, type Piece } from '../../../art-illustrated/resolve';
import atlas from '../../../art-illustrated/atlas.json' with { type: 'json' };
import type { Chapter } from './chapter';
import type { Atmosphere } from './atmosphere';
import { X, Y } from './world';

type Context = CanvasRenderingContext2D;
const pixel = new URLSearchParams(location.search).get('art') === 'pixel';
let sheet: HTMLImageElement | undefined;
let tiles: ReturnType<typeof drawTerrainTiles>, objects: ReturnType<typeof drawObjects>;
export async function loadCrypt() {
  if (pixel) {
    tiles ??= drawTerrainTiles();
    objects ??= drawObjects();
  } else if (!sheet) {
    const image = new Image();
    image.src = '/saga/draug.webp';
    await image.decode();
    sheet = image;
  }
}
export class Crypt {
  readonly ground = document.createElement('canvas');
  readonly mini = document.createElement('canvas');
  readonly props: Piece[] = [];
  readonly actors = new Map<string, HTMLCanvasElement>();
  readonly pixel = pixel;
  constructor(readonly fight: Chapter) {
    const { area, seed, node } = fight;
    const w = mapW(area),
      h = mapH(area);
    this.ground.width = w * X;
    this.ground.height = h * Y;
    this.mini.width = w * 2;
    this.mini.height = h * 2;
    const c = this.ground.getContext('2d')!,
      m = this.mini.getContext('2d')!;
    m.fillStyle = '#06121cdd';
    m.fillRect(0, 0, w * 2, h * 2);
    m.fillStyle = '#668790';
    for (const piece of resolveCrypt(area, seed, node)) {
      if (piece.kind === 'crypt' || piece.kind === 'floor_stone') m.fillRect((piece.x - 0.5) * 2, (piece.y - 1) * 2, 2, 2);
      if (piece.raised) this.props.push(piece);
      else this.draw(c, piece, piece.x * X, piece.y * Y);
    }
  }
  draw(c: Context, p: Piece, x: number, y: number) {
    if (pixel) {
      c.imageSmoothingEnabled = false;
      if (p.kind === 'crypt' || p.kind === 'floor_stone') {
        const i = tiles.index(p.kind, p.x - 0.5, p.y - 1, false),
          cols = tiles.canvas.width / 16;
        c.drawImage(tiles.canvas, (i % cols) * 16, Math.floor(i / cols) * 16, 16, 16, x - X / 2, y - Y, X, Y);
      } else if (p.kind) {
        const obj = objects[p.kind],
          frame = obj?.frames[0];
        if (frame) c.drawImage(frame.canvas, x - X / 2 + obj!.ox * 3, y - Y + obj!.oy * 3, frame.w * 3, frame.h * 3);
      }
      return;
    }
    const a = atlas[p.id];
    c.drawImage(sheet!, a.x, a.y, a.w, a.h, x - p.w * a.anchor[0]!, y - p.h * a.anchor[1]!, p.w, p.h);
  }
  actor(c: Context, species: string, h: number, frame: number) {
    const key = species + frame;
    let img = this.actors.get(key);
    if (!img) {
      const p = this.fight.p;
      img = (
        species === 'hero'
          ? drawCharacter(lookOf(p.appearance, p.outfit), 'right', frame)
          : drawAnimal(species, frame, false, false)
      ).canvas;
      this.actors.set(key, img);
    }
    c.imageSmoothingEnabled = false;
    const w = (h * img.width) / img.height;
    c.drawImage(img, -w / 2, -h, w, h);
  }
  terrain(c: Context, env: Atmosphere, px: number, py: number) {
    c.drawImage(this.ground, 0, 0);
    for (const p of this.props) {
      if (Math.abs(p.x - px) > 20 || Math.abs(p.y - py) > 18) continue;
      if (p.id.startsWith('lamp.')) env.lamp(p.x * X, p.y * Y - p.h * 0.72, p.id === 'lamp.ice');
    }
  }
  minimap(c: Context) {
    c.save();
    c.translate(c.canvas.width - this.mini.width - 16, 86);
    c.drawImage(this.mini, 0, 0);
    c.strokeStyle = '#b79869';
    c.strokeRect(0, 0, this.mini.width, this.mini.height);
    const { area, p, seed, inst } = this.fight;
    c.fillStyle = '#ff805c';
    for (const m of Object.values(inst.mobs)) {
      const a = area.animals[m.id]!;
      c.fillRect((a.x / TILE) * 2 - 1, (a.y / TILE) * 2 - 1, 3, 3);
    }
    c.fillStyle = '#fff3a8';
    c.beginPath();
    c.arc((p.x / TILE) * 2, (p.y / TILE) * 2, 4, 0, 2 * Math.PI);
    c.fill();
    c.font = '13px sans-serif';
    c.textAlign = 'right';
    c.fillText('Frö ' + seed, this.mini.width, this.mini.height + 17);
    c.restore();
  }
}

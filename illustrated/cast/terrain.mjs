import { execFileSync } from 'node:child_process';

// One 16-world-unit cell per crop. All four alternatives share a periodic boundary.
export function terrain(kits, add) {
  const size = 96,
    pitch = size + 8,
    width = 16 * pitch;
  const pixels = Buffer.alloc(width * pitch * 8 * 4);
  const source = execFileSync('convert', ['source/ground.webp', '-depth', '8', 'rgb:-'], { maxBuffer: 4 << 20 });
  const mix = (a, b, t) => a + (b - a) * t;
  for (const [row, key] of ['surt', 'frost', 'hel', 'dvarg', 'orm', 'alv', 'fenrir', 'loke'].entries()) {
    const kit = kits[key];
    const frames = [];
    for (let col = 0; col < 11; col++) {
      const x = col * pitch + 4,
        y = row * pitch + 4;
      frames.push({ x, y, w: size, h: size, px: 48, py: 96 });
      const patch = row * 2 + (col >= 4 && col < 8 ? 1 : 0);
      const sample = (u, v, k) => source[3 * ((256 * (patch >> 2) + v) * 1024 + 256 * (patch % 4) + u) + k];
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const dx = Math.min(i, 95 - i),
            dy = Math.min(j, 95 - j);
          const t = Math.min(1, dx / 17, dy / 17);
          const edge =
            78 + Math.round(3 * Math.sin((i * Math.PI * 4) / 95) + 1.5 * Math.sin((i * Math.PI * 14) / 95));
          const offset = ((y + j) * width + x + i) * 4;
          if (col >= 8 && j < edge) continue;
          for (let k = 0; k < 3; k++) {
            const a = sample(35 + i, 35 + j, k),
              b = sample(130 - i, 35 + j, k);
            const c = sample(35 + i, 130 - j, k),
              d = sample(130 - i, 130 - j, k);
            const border = mix(mix(a, b, 0.5 - dx / 95), mix(c, d, 0.5 - dx / 95), 0.5 - dy / 95);
            const body = sample(26 + i + 106 * (col % 2), 26 + j + 106 * ((col >> 1) % 2), k);
            let value = mix(border, body, t);
            if (col >= 8) {
              const tint = [
                [19, 15, 32],
                [86, 178, 197],
                [255, 94, 22],
              ][col - 8][k];
              value = mix(value, tint, j === edge ? 0.12 : j < edge + 3 ? 0.82 : 0.35 + (j - edge) / 38);
            }
            pixels[offset + k] = Math.round(value);
          }
          pixels[offset + 3] = 255;
        }
    }
    // The lower half meets the hazard. Rotate around the centre for the other three edges.
    // Read the same floor pixels as the neighbouring crop so the upper join is exact.
    for(const [index,shade] of [[15,13,28],[35,96,132],[202,57,15],[144,195,222],null].entries()){
      const x=(11+index)*pitch+4,y=row*pitch+4
      frames.push({x,y,w:size,h:size,px:48,py:96})
      for(let j=0;j<size;j++)for(let i=0;i<size;i++){
        const edge=49+Math.round(4*Math.sin(i*Math.PI*4/95)+2*Math.sin(i*Math.PI*14/95))
        const b=((y+j)*width+x+i)*4
        const src=((y+j)*width+4+i)*4
        const t=Math.max(0,Math.min(1,(j-edge+4)/8))
        for(let k=0;k<3;k++){
          const base=pixels[src+k]
          const rock=pixels[src+pitch*4*4+k]
          const detail=(rock-100)*.23
          const next=shade?shade[k]+detail+(index===2&&j-edge<7?64:0):rock
          pixels[b+k]=Math.max(0,Math.min(255,Math.round(mix(base,next,t))))
        }
        pixels[b+3]=255
      }
    }
    kit.tiles = {};
    for (const [role, id, start] of [
      ['floor', kit.floor, 0],
      ['bossFloor', kit.bossFloor, 4],
      ['void', 'saga_wall', 8],
      ['water', 'saga_wall', 9],
      ['lava', 'saga_wall', 10],
      ...['chasmEdge','riverEdge','lavaEdge','iceEdge','bossEdge'].map((role,i)=>[role,kit.floor,i+11]),
    ]) {
      kit.tiles[role] = add(id, 'terrain', frames.slice(start, start + (start < 8 ? 4 : 1)));
    }
  }
  execFileSync(
    'convert',
    [
      '-size',
      width + 'x' + pitch * 8,
      '-depth',
      '8',
      'rgba:-',
      '-define',
      'webp:lossless=true',
      'sheets/terrain.webp',
    ],
    { input: pixels },
  );
}

import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { terrain } from './terrain.mjs';
const read = (name) => JSON.parse(readFileSync(name + '.json'));
const atlas = read('atlas'),
  roster = read('roster'),
  sockets = read('sockets');
const { kits, town_objects_without_painting: town } = read('kits');
const { hat, weapon, runes } = read('layers');
const frame = (name, i) => ({ ...atlas[name][i], sheet: name + '.webp' });
const clip = (frames, ms = 900, loop = true) => ({ frames, ms, loop });
export function extend({ cast, clips }) {
  for (const [id, a] of Object.entries(cast))
    if (['tile', 'prop', 'wanderer'].includes(a.kind)) delete cast[id];
  clips.hero.action.events = { release: 2 };
  clips.combat.strike.events = { hit: 1 };
  clips.wanderer = {
    idle: clip([0]),
    bound: clip([0]),
    freed: clip([1]),
    walk: clip([2, 3, 4, 5], 155),
    move: clip([2, 3, 4, 5], 155),
  };
  cast.bunden_vandrare = {
    kind: 'wanderer',
    views: { right: { sheet: 'wanderer.webp', height: 485, frames: atlas.wanderer } },
  };
  clips.wild = {
    ...clips.creature,
    hurt: clip([4, 0], [140, 180], false),
    fall: clip([4, 5], [130, 500], false),
    defeat: clip([4, 5], [130, 500], false),
  };
  for (const [group, animals] of Object.entries(roster)) {
    const name = group + '-fall';
    if (!atlas[name]) continue;
    Object.keys(animals).forEach((id, i) => {
      const actor = cast[id],
        v = actor.views.right;
      actor.kind = 'wild';
      const hurt = frame(name, 2 * i),
        fall = frame(name, 2 * i + 1);
      const scale = +(v.height / hurt.h).toFixed(4);
      v.frames.splice(4, 2, { ...hurt, scale }, { ...fall, scale });
    });
  }
  for (const a of Object.values(cast))
    if (a.kind === 'hero')
      for (const v of Object.values(a.views)) {
        const [hand, head] = sockets[v.sheet.split('.')[0]];
        const points = (s) =>
          s
            .split(' ')
            .map(([x, y], i) => [Math.round((v.frames[i].w * x) / 10), Math.round((v.frames[i].h * y) / 10)]);
        v.sockets = { hand: points(hand), head: points(head) };
      }
  for (const [i, id] of Object.keys(roster.steeds).entries()) {
    const v = cast[id].views.right;
    v.sockets = {
      saddle: v.frames.map((f, j) => [
        Math.round(f.w * [0.43, 0.44, 0.43, 0.45][j]),
        Math.round(f.h * [0.38, 0.29, 0.43, 0.52, 0.36, 0.38][i]),
      ]),
    };
  }
  clips.prop = { idle: clip([0]) };
  clips.tile = { idle: clip([0]) };
  function add(id, name, frames, kind = 'tile') {
    const sheet = name + '.webp';
    const a = (cast[id] ??= { kind, views: { down: { sheet, height: frames[0].h, frames: [] } } });
    if (kind === 'prop')
      a.footprint = id.startsWith('landmark_')
        ? [4, 4]
        : id === 'saga_hall'
          ? [7, 2]
          : id === 'ask_trunk'
            ? [22, 15]
            : [1, 1];
    const v = a.views.down;
    return frames.map((f) => v.frames.push(sheet === v.sheet ? f : { ...f, sheet }) - 1);
  }
  delete kits.draug;
  terrain(kits, add);
  const seq = ['surt', 'frost', 'hel', 'dvarg', 'orm', 'alv', 'fenrir', 'loke'];
  const props = seq.flatMap((key) => [...kits[key].decor, ...kits[key].landmarks]);
  props.push(...town.slice(9));
  props.forEach((id, i) => {
    const s = ['forge', 'ocean', 'rainbow'][i >> 4];
    add(id, s, [atlas[s][i % 16]], 'prop');
  });
  seq.forEach((key, i) => {
    const t = kits[key].tiles;
    t.face = add('saga_wall', 'walls', [atlas.walls[2 * i]]);
    t.cap = add('saga_wall', 'walls', [atlas.walls[2 * i + 1]]);
  });
  [
    ...town.slice(0, 9),
    'solruna',
    'hels_lykta',
    'dvargstaty',
    'ormtand',
    'alvlykta',
    'fenrislanka',
    'bifrostbit',
  ].forEach((id, i) => add(id, 'keepsakes', [atlas.keepsakes[i]], 'prop'));
  add('saga_plate', 'gates', [atlas.gates[9]], 'prop');
  add('rune_stone', 'gates', [atlas.gates[10]], 'prop');
  add('saga_hall', 'halls', atlas.halls.slice(2), 'prop');
  add('ask_trunk', 'halls', atlas.halls.slice(0, 2), 'prop');
  for (const id of ['saga_hall', 'ask_trunk']) {
    const v = cast[id].views.down;
    v.frames.push(...v.frames.map((f) => ({ ...f, sheet: 'halls-night.webp' })));
  }
  const riders = {};
  ['vaktare', 'helare', 'krigare', 'magiker', 'hird'].forEach((id, i) => {
    const f = frame('riders', i);
    riders[id] = { ...f, px: Math.round(f.w * 0.42), py: Math.round(f.h * 0.74) };
  });
  const townArt = { bridge: add('bifrost', 'gates', [atlas.gates[11]]), doors: {}, growth: [] };
  ['draug', 'frost', 'surt', 'hel', 'dvarg', 'orm', 'alv', 'fenrir', 'loke'].forEach(
    (key, i) => (townArt.doors[key] = { ...frame('gates', i), centerX: 42 + i * 36 }),
  );
  townArt.growth = atlas.gates.slice(12).map((_, i) => frame('gates', i + 12));
  const icons = {},
    equipment = {};
  'dunderslag utmana skoldslag skoldmur solstrale lakerunan lakekrets vackupp jattehugg stormsteg virvelvind raseri runsmall askregn blink healing_potion'
    .split(' ')
    .forEach((id, i) => (icons[id] = frame('hud', i)));
  const motifs =
    'axe badge bell bolt bubble burst cactus castle chain clover comet crystal dove drop face fist flame golem hammer heart horn ice leaf lion meat moon note orb paw potion rock shield snow sparkle sprout star stormcloud swirl sword swords target tree volcano wand wave wind sun axe2'.split(
      ' ',
    );
  for (const [id, [motif, tint]] of Object.entries(runes)) {
    if (motif === 'wall') {
      icons[id] = { ...icons.skoldmur, tint };
      continue;
    }
    const i = motifs.indexOf(motif);
    assert(i >= 0, motif);
    icons[id] = { ...frame('runes' + (1 + (i >> 4)), i % 16), tint };
  }
  icons.styrkedryck = frame('runes2', 13);
  hat.forEach(
    (id, i) => (equipment[id] = { ...frame(i === 16 ? 'gear' : 'hats', i === 16 ? 10 : i), socket: 'head' }),
  );
  weapon.forEach(
    (id, i) => (equipment[id] = { ...frame(i >= 16 ? 'gear' : 'weapons', i % 16), socket: 'hand' }),
  );
  for (const item of Object.values(equipment)) {
    item.py = Math.round(item.h * (item.socket === 'head' ? 0.85 : 0.78));
  }
  const result = { version: 1, clips, cast, kits, town: townArt, icons, equipment, riders };
  validate(result);
  writeFileSync('sheets/index.json', JSON.stringify(result, null, 2) + '\n');
}

function validate({ cast, clips, icons, equipment, town, riders }) {
  const sizes = new Map();
  function check(f, sheet = f.sheet) {
    sheet = f.sheet ?? sheet;
    if (!sizes.has(sheet))
      sizes.set(
        sheet,
        execFileSync('identify', ['-ping', '-format', '%w %h', 'sheets/' + sheet])
          .toString()
          .split(' ')
          .map(Number),
      );
    const [w, h] = sizes.get(sheet);
    assert(f.w > 0 && f.h > 0 && f.x >= 0 && f.y >= 0 && f.x + f.w <= w && f.y + f.h <= h, sheet);
  }
  for (const [id, { kind, views }] of Object.entries(cast)) {
    for (const [dir, v] of Object.entries(views)) {
      v.frames.forEach((f) => check(f, v.sheet));
      for (const points of Object.values(v.sockets ?? {})) {
        assert.equal(points.length, v.frames.length);
        points.forEach(([x, y], i) => assert(x >= 0 && y >= 0 && x < v.frames[i].w && y < v.frames[i].h, id));
      }
      for (const [name, c] of Object.entries(clips[kind])) {
        if (kind === 'npc' && dir !== 'down' && name !== 'walk') continue;
        assert(
          c.frames.every((i) => v.frames[i]),
          id + ' ' + name,
        );
        for (const n of Object.values(c.events ?? {}))
          assert(Number.isInteger(n) && n >= 0 && n < c.frames.length, name);
      }
    }
  }
  for (const f of [
    ...Object.values(icons),
    ...Object.values(equipment),
    ...Object.values(riders),
    ...Object.values(town.doors),
    ...town.growth,
  ])
    check(f);
}

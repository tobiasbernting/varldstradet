import { loadCrypt } from './crypt';
import './style.css';
import { CLASSES, SPELLS, TILE, isSolidForPlayer, classSpells, type ClassId } from '@varldstradet/shared';
import { chapter, type Chapter } from './chapter';
import { draw, load, town, holme, scenery, X, Y, type Art, type Place, type Sprite } from './world';
import { stroll } from './village';
import { Painter } from './paint';

const $ = (s: string) => document.querySelector<HTMLElement>(s)!;
const canvas = document.querySelector('canvas')!,
  dialog = document.querySelector('dialog')!;
const keys = new Set<string>(),
  scene = { town: scenery(town), holme: scenery(holme), crypt: [], interior: [] };
const weapons = { magiker: 'staff', helare: 'leaf', krigare: 'axe', vaktare: 'sword' } as const;
const names = { interior: 'Långhuset', town: 'Tinget vid Asken', holme: 'Min holme', crypt: 'Draugrkryptan' };
const player = {
  x: 32.5,
  y: 24.5,
  cls: 'magiker' as ClassId,
  weapon: 'staff' as Art,
  hat: null as Art | null,
  pet: 'hund' as Art,
  left: false,
  moving: false,
};
let place: Place = 'town',
  fight: Chapter | undefined,
  wave = 0,
  cleared = false,
  open = true,
  seeds = 0,
  growth = 0;
let apples: 'none' | 'basket' | 'delivered' = 'none';

let goal: { x: number; y: number } | undefined, near: Sprite | undefined;
let paint: Painter,
  last = performance.now(),
  clock = 0,
  acc = 0;
const distance = (o: { x: number; y: number }) => Math.hypot(player.x - o.x, player.y - o.y);
function button(el: HTMLElement, label: string, fn: () => void, key?: string) {
  const b = document.createElement('button');
  if (key) {
    const k = document.createElement('kbd');
    k.textContent = key;
    b.append(k);
  }
  b.append(label);
  b.onclick = fn;
  el.append(b);
  return b;
}
type Choice = [string, () => void];
function menu(title: string, body: string, choices: Choice[] = [], required = false) {
  keys.clear();
  goal = undefined;
  $('h1').textContent = title;
  $('p').textContent = body;
  const section = $('section');
  section.replaceChildren();
  if (!required) choices.push(['Stäng', () => {}]);
  for (const [name, fn] of choices)
    button(section, name, () => {
      dialog.close();
      fn();
      hud();
    });
  dialog.oncancel = (e) => {
    if (required) e.preventDefault();
  };
  if (!dialog.open) dialog.showModal();
}
function travel(to: Place, x: number, y: number) {
  route = [];
  place = to;
  player.x = x;
  player.y = y;
  goal = undefined;
  near = undefined;
  keys.clear();
  paint.reset(x, y);
  if (to !== 'crypt') fight = undefined;
  hud();
}
const query = new URLSearchParams(location.search);
let seed = 3;
let route: { x: number; y: number }[] = [];
function enter(index: number) {
  const old = fight;
  wave = index;
  fight = chapter(player.cls, seed, index);
  if (old && index === 2) fight.inst.run!.buffs[fight.p.id] = old.inst.run!.buffs[old.p.id]!;
  travel('crypt', fight.p.x / TILE, fight.p.y / TILE);
}
async function start() {
  try {
    await loadCrypt();
  } catch {
    menu('Draugrkryptan', 'Kunde inte läsa in bilderna.', [['Försök igen', start]]);
    return;
  }
  seed = query.has('seed') ? Number(query.get('seed')) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0]! >>> 1;
  enter(0);
}
function next() {
  enter(wave + 1);
}
function walk(to?: { x: number; y: number }) {
  if (!fight) return;
  route = fight.path(to);
  goal = route.shift();
}
function finish() {
  if (!fight || dialog.open) return;
  if (wave === 0) menu('Portvakten', 'Porten är öppen. Nästa gravkammare väntar.', [['Gå vidare', next]], true);
  else if (wave === 1)
    menu(
      'Välj en runa',
      'Runan gäller tills du lämnar kryptan.',
      [
        [
          'Eld • +45 % kraft',
          () => {
            fight!.rune(true);
            next();
          },
        ],
        [
          'Järn • −40 % skada mot dig',
          () => {
            fight!.rune(false);
            next();
          },
        ],
      ],
      true,
    );
  else {
    cleared = true;
    seeds++;
    menu(
      'Solrunan är din!',
      'Draugkungen har fallit. Du fick ett sagafrö att plantera vid Sagaträdet.',
      [['Tillbaka till Tinget', () => travel('town', 32.5, 23)]],
      true,
    );
  }
}
function act(id?: string) {
  switch (id) {
    case 'chapter':
      menu(
        'Draugrkryptan',
        'Hrolf har stulit Solrunan. Besegra hans vakter och ta tillbaka den.\n\nGå nära eller tryck på en fiende för att anfalla. Undvik röda fält.',
        [
          ['Starta färden', start],
          ['Byt hjälte', () => act('class')],
        ],
      );
      break;
    case 'class':
      menu(
        'Kämpastenen',
        CLASSES[player.cls].blurb,
        Object.values(CLASSES).map((d) => [
          d.name,
          () => {
            player.cls = d.id;
            player.weapon = weapons[d.id];
          },
        ]),
      );
      break;
    case 'farmer':
      if (apples === 'none')
        menu('Liv', 'Vill du ta med en korg äpplen till Tor? Han spelar på östra sidan av torget, vid brunnen.', [
          ['Ta med äpplena', () => (apples = 'basket')],
        ]);
      else menu('Liv', apples === 'basket' ? 'Tor väntar vid brunnen på torget.' : 'Tack! Jag hörde Tors visa ända hit.');
      break;
    case 'bard':
      if (apples === 'basket')
        menu('Skalden Tor', 'Livs höstäpplen! Jag byter gärna till mig dem för ett sagafrö.', [
          [
            'Byt äpplena mot ett sagafrö',
            () => {
              apples = 'delivered';
              seeds++;
            },
          ],
        ]);
      else
        menu(
          'Skalden Tor',
          apples === 'delivered'
            ? 'Över Bifrost kom en vän, med höstens guld från holmen hem.'
            : 'Min strupe är torr. Har Liv på din holme några äpplen kvar?',
          apples === 'none' ? [['Till min holme', () => act('heimdall')]] : [],
        );
      break;
    case 'boy':
      menu('Olle', 'Brödet är nygräddat! Jag bär det till Långelden i sydväst.', [
        ['Till Långelden', () => travel('town', 14.2, 42.8)],
      ]);
      break;
    case 'hird':
      menu('Hirdmannen', 'Stina visar sina vapen på torget i dag.', [['Till torget', () => travel('town', 32.5, 25.2)]]);
      break;
    case 'yard':
      menu('Min holme', 'Följ stigen västerut till kvarnen eller gå österut till djuren.', [
        ['Kvarnen', () => travel('holme', 16, 37)],
        ['Djurhagen', () => travel('holme', 48, 37)],
        ['Långhuset', () => travel('holme', 24, 36)],
        ['Till grinden', () => travel('holme', 32.5, 31)],
      ]);
      break;
    case 'mill':
      menu('Kvarnen', 'Här mals kornet till Olles bröd. Liv sköter odlingarna vid långhuset.');
      break;
    case 'well':
      menu(
        'Brunnen',
        place === 'town' ? 'Hör du lutan? Tor spelar vid brunnen på torget.' : 'Här hämtar Liv vatten till kålen och morötterna.',
      );
      break;
    case 'garden':
      menu(
        'Köksträdgården',
        paint.watered ? 'Jorden är fuktig och bladen glittrar.' : 'Morötterna behöver vatten.',
        paint.watered
          ? []
          : [
              [
                'Vattna landet',
                () => {
                  paint.watered = true;
                  menu('Köksträdgården', 'Liv tackar dig för hjälpen!');
                },
              ],
            ],
      );
      break;
    case 'gear':
    case 'stina':
      menu(
        id === 'stina' ? 'Smed-Stina' : 'Klädkistan',
        id === 'stina'
          ? 'Jag har just slipat yxan. Vill du prova den? Utrustningen ändrar bara utseendet.'
          : 'Din utrustning ändrar bara utseendet.',
        [
          ...Object.entries({ staff: 'Runstav', axe: 'Yxa', sword: 'Svärd', leaf: 'Ekstav' }).map(([k, v]): Choice => [
            v,
            () => (player.weapon = k as Art),
          ]),
          ['Vinghjälm', () => (player.hat = 'helm')],
          ['Guldhjälm', () => (player.hat = 'crown')],
          ['Utan hjälm', () => (player.hat = null)],
        ],
      );
      break;
    case 'pet':
      menu('Hundkojan', 'Vem följer dig?', [
        ['Hund', () => (player.pet = 'hund')],
        ['Katt', () => (player.pet = 'katt')],
      ]);
      break;
    case 'sigrun':
      menu(
        'Völvan Sigrun',
        cleared
          ? 'Du har hämtat hem Solrunan! Låt ditt sagafrö slå rot.'
          : 'Solrunan håller vintern borta. Finn den i kryptan, bortom Färdporten.',
        [['Kämpastenen', () => act('class')]],
      );
      break;
    case 'tree':
      menu(
        'Sagaträdet',
        seeds + ' sagafrön • ' + growth + ' planterade',
        seeds
          ? [
              [
                'Plantera ett frö',
                () => {
                  growth++;
                  seeds--;
                },
              ],
            ]
          : [],
      );
      break;
    case 'hall':
      menu('Sagahallen', cleared ? 'Solrunan • Hrolf besegrad' : 'Besegra Draugkungen för att återföra Solrunan.');
      break;
    case 'house':
      travel('interior', 12, 14);
      break;
    case 'gate':
      if (place === 'holme') {
        menu('Grinden', open ? 'Öppen' : 'Bara inbjudna', [[open ? 'Stäng grinden' : 'Öppna grinden', () => (open = !open)]]);
        break;
      }
    case 'heimdall':
      travel('holme', 32.5, 34);
      break;
    case 'sky':
      menu('Ljus och väder', 'Välj ljus utomhus. Med automatisk dygnsrytm tar ett dygn tre minuter.', [
        ['Automatiskt', () => (paint.atmosphere.mode = 'auto')],
        ['Dag', () => (paint.atmosphere.mode = 'day')],
        ['Skymning', () => (paint.atmosphere.mode = 'dusk')],
        ['Natt', () => (paint.atmosphere.mode = 'night')],
        ['Åskväder', () => (paint.atmosphere.mode = 'storm')],
      ]);
      break;
    case 'map':
      menu('Budkavlen', 'Välj en plats att resa till.', [
        ['Völvans holme', () => travel('town', 6.5, 24.9)],
        ['Sagahallen i öster', () => travel('town', 57.5, 26.9)],
        ['Långelden', () => travel('town', 14.2, 42.8)],
        ['Smedjan', () => travel('town', 46.5, 44.8)],
        ['Torget', () => travel('town', 32.5, 25.2)],
        ['Färdporten', () => travel('town', 32.5, 24)],
      ]);
      break;
    default:
      menu(
        'Sagan om Världsträdet',
        'Gå med WASD, piltangenter eller tryck på marken. Tryck på ett föremål eller använd E nära det.\n\nF visar vägen till nästa fiende. I strid väljer du mål med Tab. Mellanslag anfaller, 1 använder kraft, 2–4 är förmågor och 5 är läkande dryck. Spelet pausas här.',
        fight
          ? [['Avbryt färden', () => travel('town', 32.5, 24)]]
          : [
              ...(place === 'holme' ? [['Utforska holmen', () => act('yard')] as Choice] : []),
              ['Budkavlen', () => act('map')],
              ['Ljus och väder', () => act('sky')],
            ],
      );
  }
}
const bar = $('#bar'),
  hero = $('#hero'),
  hint = $('#hint');
function hud() {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 56;
  draw(icon.getContext('2d')!, player.cls, 28, 73, 71);
  hero.replaceChildren(icon, document.createElement('div'));
  $('#location').innerHTML =
    '<small>' +
    (fight ? ['Kryptans ingång', 'Gravkammaren', 'Draugkungen Hrolf'][wave] : 'Sagan om Världsträdet') +
    '</small>' +
    names[place];
  $('#home').textContent = fight ? 'Pausa' : place === 'interior' ? 'Gå ut' : place === 'town' ? 'Min holme' : 'Tinget';
  bar.replaceChildren();
  if (fight) {
    classSpells(player.cls).forEach((id, i) => {
      const sp = SPELLS[id]!;
      button(bar, i ? sp.name : 'Slå', () => fight?.use(i), i ? String(i) : '␣').title = sp.text;
    });
    button(bar, 'Sök fiende', () => walk(), 'F');
    button(bar, 'Dryck', () => fight?.use(5), '5');
  } else {
    button(bar, 'Hjälte', () => act('class'), 'H');
    button(bar, 'Utrustning', () => act('gear'), 'K');
    button(bar, 'Följeslagare', () => act('pet'));
    if (place === 'holme') button(bar, 'Utforska', () => act('yard'));
    button(
      bar,
      place === 'town' ? 'Färdporten' : place === 'interior' ? 'Sagaboken' : 'Långhuset',
      () => act(place === 'town' ? 'chapter' : place === 'interior' ? 'hall' : 'house'),
      'E',
    );
  }
}
$('#home').onclick = () =>
  fight
    ? act()
    : place === 'interior'
      ? travel('holme', 24, 36)
      : place === 'town'
        ? act('heimdall')
        : travel('town', 32.5, 25.2);
$('#help').onclick = () => act();
hero.onclick = () => act(fight ? undefined : 'class');
function updateHud() {
  const f = fight?.hero;
  const title =
    CLASSES[player.cls].name +
    (f ? '  ' + Math.ceil(f.hp) + ' / ' + f.max + '  ' + '◆'.repeat(f.pips) + '◇'.repeat(3 - f.pips) : '');
  if (hero.lastChild!.textContent !== title) hero.lastChild!.textContent = title;
  const note = dialog.open
    ? ''
    : fight
      ? f?.down
        ? 'Du föll'
        : paint.message || (!fight.inst.inFight ? 'F  ·  Sök fiende' : '')
      : near?.label
        ? 'E  ·  ' + near.label
        : apples === 'basket' && !fight
          ? 'Ge äpplena till Tor vid brunnen på torget'
          : '';
  if (hint.textContent !== note) hint.textContent = note;
  if (fight)
    classSpells(player.cls).forEach((id, i) => {
      const b = bar.children[i] as HTMLButtonElement,
        cd = Math.max(0, (f!.cd[id] ?? 0) - fight!.party.now);
      b.style.opacity = cd ? '.65' : '1';
      const label = (i ? SPELLS[id]!.name : 'Slå') + (cd ? ' · ' + Math.ceil(cd / 1000) : '');
      if (b.lastChild!.textContent !== label) b.lastChild!.textContent = label;
    });
}
window.onkeydown = (e) => {
  if (dialog.open) return;
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === ' ' || (k === 'tab' && fight)) e.preventDefault();
  keys.add(k);
  if (e.repeat || !paint) return;
  if (k === 'escape' || k === '?') act();
  else if (k === 'l' && !fight) act('sky');
  else if (fight) {
    if (k === 'f') walk();
    if (k === 'tab') {
      const ids = Object.keys(fight.inst.mobs).map(Number);
      fight.use(0, ids[(ids.indexOf(fight.hero.target ?? -1) + 1) % ids.length]);
    }
    if (k === 'escape' || k === ' ' || /^[0-5]$/.test(k)) fight.use(Number(k));
  } else if (k === 'e' || k === ' ')
    act(place === 'interior' ? 'hall' : (near?.action ?? (place === 'town' ? 'chapter' : 'house')));
  else if (k === 'k' || k === 'h') act(k === 'k' ? 'gear' : 'class');
};
window.onblur = () => keys.clear();
canvas.onpointerdown = (e) => {
  const { x, y } = paint.point(e.clientX, e.clientY);
  if (fight) {
    for (const m of Object.values(fight.inst.mobs)) {
      const a = fight.area.animals[m.id]!;
      if (Math.abs(x - a.x / TILE) < 1.1 && y < a.y / TILE + 0.4 && y > a.y / TILE - 3.5) {
        fight.use(0, m.id);
        const target = { x: a.x / TILE, y: a.y / TILE };
        route = [];
        goal = undefined;
        if (distance(target) > SPELLS[CLASSES[player.cls].auto]!.range) walk(target);
        return;
      }
    }
  }
  if (fight) return walk({ x, y });
  if (place === 'interior' && y < 7) {
    act(x < 12 ? 'hall' : 'gear');
    return;
  }
  const obj = scene[place]
    .filter((s) => s.action && Math.abs(s.x - x) < Math.max(0.7, s.h / 110) && y <= s.y + 0.3 && y >= s.y - s.h / Y)
    .sort((a, b) => b.y - a.y)[0];
  if (obj) {
    goal = undefined;
    act(obj.action);
  } else goal = { x, y };
};
function move(dt: number) {
  let dx = +(keys.has('d') || keys.has('arrowright')) - +(keys.has('a') || keys.has('arrowleft'));
  let dy = +(keys.has('s') || keys.has('arrowdown')) - +(keys.has('w') || keys.has('arrowup'));
  if (dx || dy) {
    goal = undefined;
    route = [];
  }
  if (goal && distance(goal) < 0.15) goal = route.shift();
  if (goal) {
    dx = goal.x - player.x;
    dy = goal.y - player.y;
  }
  const speed = Math.min(goal ? 1 : Infinity, (dt * 6) / (Math.hypot(dx, dy) || 1));
  const world = fight?.area ?? (place === 'town' ? town : holme);
  const free = (x: number, y: number) =>
    place === 'interior'
      ? x > 4 && x < 20 && y > 7 && y < 17
      : !isSolidForPlayer(world, Math.floor(x), Math.floor(y)) &&
        !scene[place].some((s) => s.width && Math.abs(s.x - x) < s.width / 2 && y <= s.y && y > s.y - s.width * 0.5);
  if (Math.abs(dx) > 0.01) player.left = dx < 0;
  player.moving = !!(dx || dy);
  const previousX = player.x,
    previousY = player.y;
  if (free(player.x + dx * speed, player.y)) player.x += dx * speed;
  if (free(player.x, player.y + dy * speed)) player.y += dy * speed;
  if (player.x === previousX && player.y === previousY) {
    player.moving = false;
    goal = undefined;
  }
  if (fight) {
    if (fight.hero.target && fight.area.animals[fight.hero.target] && !dx)
      player.left = fight.area.animals[fight.hero.target]!.x < player.x * TILE;
    fight.p.x = player.x * TILE;
    fight.p.y = player.y * TILE;
    if (dx || dy) fight.p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    acc += dt;
    while (acc >= 0.05) {
      fight.step();
      acc -= 0.05;
    }
    player.x = fight.p.x / TILE;
    player.y = fight.p.y / TILE;
    paint.events(fight);
    if (fight.hero.down !== undefined)
      menu(
        'Du föll',
        'Försök igen från samma strid.',
        [
          [
            'Försök igen',
            () => {
              enter(wave);
            },
          ],
          ['Till Tinget', () => travel('town', 32.5, 24)],
        ],
        true,
      );
    else if (fight.cleared()) finish();
  } else {
    near = scene[place].filter((s) => s.action && distance(s) < 3.3).sort((a, b) => distance(a) - distance(b))[0];
    if (place === 'interior' && player.y > 16.8) travel('holme', 24, 36);
    else if (place === 'town' && player.y >= 44 && Math.abs(player.x - 32.5) < 1.6) travel('holme', 32.5, 18);
    else if (place === 'holme' && player.y < 16) travel('town', 32.5, 41);
    else if (place === 'holme' && dy < 0 && player.y < 35.25 && player.y >= 35 && player.x >= 23 && player.x < 25) act('house');
  }
}
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!dialog.open) {
    clock += dt;
    stroll(scene[place], paint.atmosphere.animated ? clock : 0);
    move(dt);
  }
  paint.render(player, place, scene[place], fight, clock, growth, cleared);
  updateHud();
  requestAnimationFrame(frame);
}
load().then(() => {
  paint = new Painter(canvas);
  travel('town', 32.5, 25.2);
  requestAnimationFrame(frame);
});

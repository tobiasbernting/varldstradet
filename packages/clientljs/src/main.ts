import { spellPictures } from '@v1/ui/spellpicture.ts';
import { setPaintedArt } from '@v1/ui/painted.ts';
// Sagan om Världsträdet (LittleJS): the same server, HUD, menus, sounds and pixel art as the 2D game, with the world drawn by
// LittleJS: light and shadow through the day, lamps at night, and things that sway, squash and pop.
import './prefs.ts';
import { A11Y_T, T, TILE } from '@varldstradet/shared';
import {
  averageFPS,
  engineInit,
  glEnable,
  inputClear,
  PostProcessPlugin,
  postProcess,
  postProcessEffects,
  postProcessGlow,
  postProcessTiltShift,
  postProcessVignette,
  rgb,
  setCameraShakeAngle,
  setCameraShakeDecay,
  setCameraShakeDistance,
  setCanvasClearColor,
  setCanvasPixelated,
  setCanvasPixelRatio,
  setInputPreventDefault,
  setShowSplashScreen,
  setSoundEnable,
  setTilesPixelated,
  setTouchInputEnable,
  timeDelta,
  timeReal,
} from 'littlejsengine';
import '@v1/style.css';
import './style.css';
import { net } from '@v1/net.ts';
import { bus, client, helpSeen, markHelpSeen, myPlayer, rememberPlayer } from '@v1/state.ts';
import { h } from '@v1/ui/dom.ts';
import { initGamepad } from '@v1/ui/gamepad.ts';
import { Hud } from '@v1/ui/hud.ts';
import { HudMenu } from '@v1/ui/hudmenu.ts';
import { Menus } from '@v1/ui/menus.ts';
import { Picker } from '@v1/ui/picker.ts';
import { SagaUi } from '@v1/ui/saga.ts';
import { hugin } from '@v1/ui/hugin.ts';
import { RunUi } from '@v1/ui/run.ts';
import { SettingsUi } from '@v1/ui/settings.ts';
import { initAccess } from '@v1/ui/access.ts';
import { LogUi } from '@v1/ui/log.ts';
import { initA11y, prefs } from '@v1/a11y.ts';
import { initSound, isMuted, setMuted } from '@v1/sound.ts';
import { Chat, SocialButtons, petCommand, petToggle, weatherChip } from '@v1/ui/social.ts';
import { VoiceUi } from '@v1/ui/voice.ts';
import '@v1/a11y.css';
import '@v1/hud.css';
import '@v1/ui/windows.css';
import '@v1/ui/picker.css';
import { initHudFit } from '@v1/ui/hudfit.ts';
import { forceQuality, on } from './features.ts';
import { initLighting } from './lighting.ts';
import { View, VIEW_H, VIEW_W } from './view.ts';

const ui = document.getElementById('ui')!;
const gameEl = document.getElementById('game')!;
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');

// whole-number zoom so the pixel art stays crisp; the HUD uses the same scale. A small screen (a phone, under 3×)
// would lose too much to rounding down, so it zooms in quarter steps instead and draws at the screen's own pixel
// density, where an art pixel 1.75 wide still looks even.
function computeZoom(): number {
  const z = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  return z < 3 ? Math.max(1, Math.floor(z * 4) / 4) : Math.floor(z);
}
const labels = h('div', { id: 'labels' });
ui.append(labels);
// v2 is painted only: the pixel art shows only when asked for by hand (?art=pixel, for debugging)
const mode = new URLSearchParams(location.search).get('art') ?? 'illustrated';
async function loadSkin() {
  if (mode !== 'illustrated') return;
  try {
    const { IllustratedSkin } = await import('./illustrated/skin.ts');
    const skin = new IllustratedSkin();
    await skin.preload();
    return skin;
  } catch (error) {
    console.warn('Using default sprites because illustrated assets could not load', error);
  }
}
const skin = await loadSkin();
if (skin) {
  for (const [id, url] of skin.icons) spellPictures.set(id, url);
  skin.onIcons = (more) => {
    for (const [id, url] of more) spellPictures.set(id, url);
  };
  spellPictures.set('isspjut', '/saga/isspjut.webp');
  setPaintedArt(skin.ui);
  // (for the art checks: the paintings the game wanted and Astra has not made yet)
  (window as unknown as { varldstradetArt: unknown }).varldstradetArt = { missing: () => skin.missingArt() };
}
const view = new View(labels, gameEl, skin);
view.touch = isTouch;
if (skin) {
  // The landing waits for its paintings (Astra's playtests: no marked gap in any uncovered frame, cold or on a return):
  // a veil goes up as soon as an area is drawn without the paintings around the hero (the rest of the realm streams in
  // behind it), and lifts once the area has been drawn again with them, a frame later. After 25 s, or when the
  // paintings stop arriving, it offers to try again or to play on with the gaps.
  skin.focus = () => {
    const p = myPlayer();
    return p ? { x: p.x / TILE, y: p.y / TILE } : undefined;
  };
  const veil = document.createElement('div');
  veil.className = 'paint-veil';
  veil.setAttribute('role', 'status');
  veil.style.cssText = 'position:fixed;inset:0;z-index:80;display:none;place-items:center;background:radial-gradient(#173a3d,#061419 75%);color:#fff4d8;font:600 20px Georgia,serif;transition:opacity .4s';
  const button = 'font:600 16px Georgia,serif;padding:10px 18px;border-radius:8px;border:1px solid #e4d1aa88;cursor:pointer';
  veil.innerHTML =
    '<div style="text-align:center;display:grid;gap:14px;justify-items:center"><span class="veil-text">Världen målas fram …</span>' +
    '<span style="display:block;width:260px;height:8px;border-radius:4px;background:#041318;box-shadow:0 0 0 1px #e4d1aa55;overflow:hidden"><i style="display:block;height:100%;width:0;background:linear-gradient(#f9da8d,#b87824)"></i></span>' +
    `<span class="veil-stuck" style="display:none;gap:12px"><button type="button" data-veil="retry" style="${button};background:#f2cf86;color:#2a1a0c">Försök igen</button>` +
    `<button type="button" data-veil="play" style="${button};background:#0d2a30;color:#fff4d8">Spela ändå</button></span></div>`;
  document.body.append(veil);
  const bar = veil.querySelector('i')!;
  const text = veil.querySelector<HTMLElement>('.veil-text')!;
  const stuck = veil.querySelector<HTMLElement>('.veil-stuck')!;
  let veilSince = Infinity;
  const cover = () => {
    veilSince = performance.now();
    veil.dataset.state = 'loading';
    text.textContent = 'Världen målas fram …';
    stuck.style.display = 'none';
    veil.style.display = 'grid';
    veil.style.opacity = '1';
  };
  const lift = () => {
    veilSince = Infinity;
    veil.dataset.state = 'lifting';
    // (one more frame drawn under the veil, so the first uncovered frame is the finished one)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        veil.style.opacity = '0';
        window.setTimeout(() => {
          if (veil.dataset.state !== 'lifting') return;
          veil.style.display = 'none';
          veil.dataset.state = 'done';
        }, 400);
      }),
    );
  };
  skin.onLoad = (complete) => {
    if (!complete && veilSince === Infinity && client.world) cover();
  };
  veil.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-veil]')?.dataset.veil;
    if (a === 'retry') {
      skin.retryArt();
      cover();
    } else if (a === 'play') lift();
  });
  window.setInterval(() => {
    if (veilSince === Infinity) return;
    const [n, of] = skin.areaProgress();
    bar.style.width = `${of ? Math.round((100 * n) / of) : 100}%`;
    if (skin.nearShown()) lift();
    else if ((skin.artFailed || performance.now() - veilSince > 25_000) && stuck.style.display === 'none') {
      text.textContent = skin.artFailed ? 'Några målningar kom inte fram.' : 'Målningarna dröjer …';
      stuck.style.display = 'flex';
    }
  }, 200);
  // Ylva's net is mended for the hero who helped her (each hero sees their own village): drawn again when that changes
  const mended = (): boolean => !!myPlayer()?.saga?.done.includes('mg_natet');
  skin.netMended = mended;
  let was = mended();
  bus.on('state', () => {
    const now = mended();
    if (now !== was) {
      was = now;
      view.load();
    }
  });
}
function applyZoom(): void {
  const zoom = computeZoom();
  setCanvasPixelRatio(Number.isInteger(zoom) ? 1 : Math.min(2, devicePixelRatio || 1));
  document.documentElement.style.setProperty('--z', String(zoom));
  view.setZoom(zoom);
}
applyZoom();
window.addEventListener('resize', applyZoom);

// ---- UI (the 2D game's) ----
initSound();
const menus = new Menus(ui);
const hud = new Hud(
  ui,
  () => view,
  (kind) => menus.toggle(kind),
);
hud.root.style.display = 'none';
// chat, pets that stay or come when you whistle, weather
hud.topExtras.push(weatherChip);
bus.on('weather', () => hud.renderTop());
const chat = new Chat(hud.root);
chat.onToggle = (open) => {
  // keys pressed when the box opened would otherwise stay held in the game
  if (open) inputClear();
};
// röstprat with the players who are not in the room
const voice = new VoiceUi(hud.root);
const social = new SocialButtons(hud.root, chat, voice);
// Sagan om Världsträdet: the dungeon HUD, Kämpastenen, Völvan, the journal, loot and the family list
const saga = new SagaUi(ui, hud.root, menus, social.el);
// färderna: the arch window, the run's HUD, the cards of a runa, the summary and the sagaträd
const run = new RunUi(ui, hud.root);
// Inställningar: text, colours, motion, buttons, reading aloud (also from the character picker)
const settings = new SettingsUi(ui);
// Logg: everything the game wrote on the screen (L, the HUD's 📜, the help)
const log = new LogUi(ui, () => chat.open());
// Meny: everything that has no button of its own at the top of the screen (the HUD's ☰)
const hudMenu = new HudMenu(ui, { open: (kind) => menus.toggle(kind), minimap: () => hud.toggleMap(), furnish: () => hud.toggleFurnish(), toast: (text, ms) => hud.toast(text, ms) });
/** Any window open: the world stops reading taps and keys. */
function syncUiOpen(): void {
  view.uiOpen = menus.isOpen() || saga.isOpen() || run.isOpen() || settings.isOpen() || log.isOpen() || hudMenu.isOpen();
}
menus.onChange = syncUiOpen;
saga.onChange = syncUiOpen;
run.onChange = syncUiOpen;
settings.onChange = syncUiOpen;
log.onChange = syncUiOpen;
hudMenu.onChange = syncUiOpen;
initGamepad({ ui, target: () => (started ? view : null), menus, windows: [hudMenu, log, settings, menus, saga, run], hud });
initA11y();
initHudFit();
// Hugin, the raven who teaches: he watches for the first time of things and flies in with a tip
if (skin) hugin.birdArt = (pose) => skin.bird(pose);
hugin.start(ui);
initAccess(ui);
// a phone held upright is asked to turn, and may play anyway
document.getElementById('rotate-text')!.textContent = A11Y_T.rotate;
const rotateGo = document.getElementById('rotate-go')!;
rotateGo.textContent = A11Y_T.rotateGo;
rotateGo.addEventListener('click', () => document.documentElement.classList.add('rotate-off'));

const status = h('div', { class: 'status', style: { display: 'none' } }, T.disconnected);
ui.append(status);
bus.on('connection', (s) => {
  status.style.display = s === 'open' ? 'none' : '';
  status.textContent = s === 'closed' ? T.disconnected : T.connecting;
});

// ---- keyboard shortcuts for menus (moving and E/space are read by the view) ----
window.addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.target instanceof HTMLInputElement) return;
  // Enter and Space on a focused button press that button (they must not open the chat or use the thing in front of you)
  if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.closest('button, [role=button]')) return;
  // in a dungeon 1–5 are spells and a potion and Tab picks a monster; the saga's windows take their keys
  if (run.key(e)) return;
  if (saga.key(e)) return;
  // § (the key left of 1) opens ☰; with ☰ open the menu's own handler (ui/hudmenu.ts) closes it again. Esc is not used: Hugin's thanks and the windows have it.
  if (e.code === 'Backquote' && !e.ctrlKey && !e.metaKey && !e.altKey && !view.uiOpen) {
    e.preventDefault();
    document.dispatchEvent(new Event('vt:menu'));
    return;
  }
  if ((e.key === 'Enter' || e.key === 't' || e.key === 'T') && !menus.isOpen()) {
    e.preventDefault();
    chat.open();
    return;
  }
  if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
  if (e.key === 'Escape') menus.close();
  else if ((e.key === 'x' || e.key === 'X') && !menus.isOpen()) petCommand('stay');
  else if ((e.key === 'v' || e.key === 'V') && !menus.isOpen()) petCommand('come');
  else if ((e.key === 'p' || e.key === 'P') && !menus.isOpen()) petToggle();
  else if (e.key === 'q' || e.key === 'Q' || e.key === 'i' || e.key === 'I' || e.key === 'Tab') {
    e.preventDefault();
    menus.toggle('inventory');
  } else if (e.key === 'f' || e.key === 'F') menus.toggle('emotes');
  else if (e.key === 'h' || e.key === 'H' || e.key === '?') menus.toggle('help');
  else if (e.key === 'b' || e.key === 'B') document.dispatchEvent(new Event('vt:journal'));
  else if (e.key === 'l' || e.key === 'L') document.dispatchEvent(new Event('vt:log'));
  // Möblera has its own key (G is the wardrobe: ui/saga.ts takes it before this handler is reached); it only does anything in your own house
  else if ((e.key === 'o' || e.key === 'O') && !menus.isOpen()) hud.toggleFurnish();
  else if (e.key === 'm' || e.key === 'M') hud.toggleMap();
  else if (/^[1-8]$/.test(e.key)) hud.select(Number(e.key) - 1);
});

// ---- LittleJS ----
let ready = false;
let started = false;
let startedAt = 0;
let speedChecked = false;
setShowSplashScreen(false);
setSoundEnable(false); // the game's own synthesised sounds play through sound.ts
setTilesPixelated(!skin);
setCanvasPixelated(!skin);
setCanvasClearColor(rgb(0.165, 0.239, 0.122));
// the HUD and menus are HTML: leave their clicks, wheel scrolling and touches alone, the view reads its own taps
setInputPreventDefault(false);
setTouchInputEnable(false);
const shakeDistance = (): number => (prefs().shake && !prefs().calm ? 0.35 : 0);
setCameraShakeDistance(shakeDistance());
document.addEventListener('vt:prefs', () => setCameraShakeDistance(shakeDistance()));
setCameraShakeAngle(0.004);
setCameraShakeDecay(2.5);

function start(): void {
  if (!started) startedAt = timeReal;
  started = true;
  view.load();
  hud.root.style.display = '';
  hud.render();
}

void engineInit(
  () => {
    view.init();
    initLighting(() => view.renderBright());
    // over the finished picture: lamps and windows glow softly into the dark, the corners darken a little, and
    // everything gets a touch warmer; or the farm as a tiny model, sharp in the middle (tilt-shift)
    const post: string[] = [];
    if (on('tiltshift')) post.push(postProcessTiltShift(0.5, 0.3, 6));
    if (on('glow')) post.push(postProcessGlow('glowAt', 'glowBy', 5), postProcessVignette('vignette', 2.4), 'c.rgb = c.rgb * vec3(1.03, 1.0, 0.95) + vec3(0.012, 0.007, 0.0);');
    if (post.length) {
      new PostProcessPlugin(postProcessEffects(...post));
      postProcess.values = on('glow') ? { glowAt: 0.9, glowBy: 0.3, vignette: 0.4 } : {};
    }
    // without WebGL 2 LittleJS falls back to a plain canvas, which the world isn't drawn on: say so
    if (!glEnable) ui.append(h('div', { class: 'status' }, T.noWebgl));
    ready = true;
    if (client.world) start();
  },
  () => {
    view.update(timeDelta);
  },
  () => {
    view.placeLabels();
    // on a slow screen the glow and tilt-shift pass (the one costly extra) goes first
    if (postProcess?.enabled && !speedChecked && started && timeReal - startedAt > 8) {
      speedChecked = true;
      if (averageFPS < 45 && !forceQuality) {
        postProcess.enabled = false;
        console.info(`Sagan om Världsträdet: ${Math.round(averageFPS)} fps, glow and tilt-shift turned off`);
      }
    }
    if (on('glow') && postProcess?.enabled) {
      // the glow is for the night: by day only the brightest things bloom, faintly
      const night = view.darkness();
      postProcess.values.glowAt = 0.92 - 0.37 * night;
      postProcess.values.glowBy = 0.25 + 0.6 * night;
      postProcess.values.vignette = 0.3 + 0.22 * night;
    }
  },
  () => {
    view.render();
  },
  () => {
    view.renderPost();
  },
  [],
  gameEl,
);

bus.on('welcome', () => {
  if (ready) start();
  // first visit on this device: show the help screen once
  if (!helpSeen()) {
    markHelpSeen();
    setTimeout(() => {
      menus.open('help');
      hud.toast(T.helpHint);
    }, 600);
  }
});

bus.on('area', () => {
  if (!started) return;
  view.load();
  hud.render();
});

const picker = new Picker(ui, (id) => {
  rememberPlayer(id);
  picker.hide();
  net.connect(id);
}, skin?.startingHero);
void picker.show();

/** Byt hjälte / Till mina hjältar (v2 Meny): back to the roster. The hero stays remembered, only to be preselected there
 * (Astra: last played first); the roster never loads a hero by itself. */
function switchPlayer(): void {
  net.disconnect();
  location.reload();
}
document.addEventListener('vt:switchHero', switchPlayer);

(window as unknown as { varldstradet: unknown }).varldstradet = {
  client,
  picker,
  bus,
  net,
  view: () => view,
  hugin,
  mute: (m = true) => setMuted(m),
  muted: () => isMuted(),
  switchPlayer,
};

// Prevent the browser from zooming or scrolling on double tap
document.addEventListener(
  'touchmove',
  (e) => {
    if (!(e.target as HTMLElement).closest('.body')) e.preventDefault();
  },
  { passive: false },
);

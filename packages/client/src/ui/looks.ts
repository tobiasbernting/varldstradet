// Garderoben: the window for looks (cool gear that is only for show, shared/src/looks.ts). Dress each class from the collection (free and
// instant), see what every piece is, where it comes from and how to make it shine more, the sets and how far each has come, and
// pick a look for a gear stand in the house. For small hands and big screens alike: every target is at least 48 px, the text at least
// 16 px, every look is explained by tapping it (no hover), tier and "worn" and "not yet" are words and stars as well as colours, and
// it works with the keyboard (Tab, Enter) and the gamepad (every control is a button). Effects: full / mindre / av.
import { paintedArt, paintedGear } from './painted.ts';
import {
  ALL_PIECES,
  CLASSES,
  CLASS_IDS,
  DUNGEONS,
  FX_NAMES,
  FX_FULL_TIER,
  FX_TIER,
  LOOK_SETS,
  LOOK_SLOTS,
  LOOK_SLOT_EMOJI,
  LOOK_SLOT_NAMES,
  LOOK_T,
  LOOK_TIER_HINTS,
  LOOK_TIER_MAX,
  LOOK_TIER_NAMES,
  PETS,
  PET_ANCHORS,
  PET_LOOK_SETS,
  PET_T,
  SIGNATURE_AFTER,
  SIGNATURE_WEAPONS,
  WAY_IDS,
  decodeLook,
  dungeonOfPiece,
  encodeLook,
  fmt,
  hasLooks,
  itemName,
  hasWay,
  looksOutfit,
  lookPalOf,
  lookPiece,
  ownedPetIds,
  ownsLook,
  setOfPiece,
  setProgress,
  setsOf,
  tierOf,
  wearClass,
  wearOf,
  wearableBy,
  type ClassId,
  type LookPiece,
  type LookSlot,
  type PetAnchor,
  type WayId,
} from '@varldstradet/shared';
import { drawAnimal } from '@art/animals.ts';
import { lookIcon } from '@art/characters.ts';
import { baseShirt, garmentSlot } from './reward-clothes.ts';
import { getArt, portraitUrl } from '@art/textures.ts';
import { FX_SETTINGS, effectiveFx, fxSetting, setFxSetting, type FxSetting } from '../fxprefs.ts';
import { net } from '../net.ts';
import { readProgress } from '@varldstradet/shared';
import { SFX } from '../sound.ts';
import { myPlayer } from '../state.ts';
import { h, onTap } from './dom.ts';
import { lookPreview } from './looksfx2d.ts';
import { tryLooks, trialChanges, type Trial } from './looks-tryon.ts';
import { treasureGoal } from './treasure.ts';
import './looks.css';

/** What the window remembers between openings. */
const st: { cls: ClassId | null; sel: string | null; tab: 'wear' | 'set' | 'pet'; pet: string | null; scroll: Record<string, number>; slot: LookSlot; trial: Trial | null } = { cls: null, sel: null, tab: 'wear', pet: null, scroll: {}, slot: 'hat', trial: null };

const urls = new Map<string, string>();
/** A look's picture as a data URL (cached by code). */
export function lookIconUrl(code: string): string {
  // Astra's painting of the piece when there is one (cut on the first ask, so that one may get the pixel picture)
  const painted = paintedArt()?.item(code.split('|')[0] ?? '');
  if (painted) return painted;
  let u = urls.get(code);
  if (u === undefined) {
    const d = decodeLook(code);
    u = d ? lookIcon(d).dataUrl() : '';
    urls.set(code, u);
  }
  return u;
}
const stars = (tier: number): string => '★'.repeat(tier) + '☆'.repeat(LOOK_TIER_MAX - tier);
const WAY_LEVEL: Record<WayId, string> = { svar: LOOK_T.levelSvar, extrem: LOOK_T.levelExtrem };

/** The way a piece is worn in right now (for the class being dressed), or undefined. */
const wornWay = (piece: string, cls: ClassId | undefined): WayId | undefined => {
  const prog = readProgress(myPlayer());
  const slot = lookPiece(piece)?.slot;
  const w = slot ? wearOf(prog, cls)[slot] : undefined;
  return w?.piece === piece ? w.way : undefined;
};
const isWorn = (piece: string, cls: ClassId | undefined): boolean => {
  const slot = lookPiece(piece)?.slot;
  return !!slot && wearOf(readProgress(myPlayer()), cls)[slot]?.piece === piece;
};

/** What the wardrobe needs from its window. */
export interface LooksHost {
  /** Draws the window again (after something changed). */
  rerender(): void;
  close(): void;
  /** A gear stand being filled (its object id), or null. */
  stand: number | null;
  /** A line from someone (Stina) shown on top. */
  note?: string | null;
  /** The tab to show first. */
  tab?: 'wear' | 'set' | 'pet';
  /** Only the clothes (Klädkistan: clothes and sets) or only the pets (Hundkojan), with no other tabs. */
  only?: 'clothes' | 'pets' | null;
}

/** One look as a card: its picture, name, stars and state (worn, owned, locked), tapped to wear it (if owned) and to read about it. */
function card(host: LooksHost, piece: LookPiece, cls: ClassId | undefined, opts: { stand?: boolean; explain?: boolean } = {}): HTMLElement {
  const prog = readProgress(myPlayer());
  const tier = tierOf(prog, piece.id);
  const have = tier > 0;
  const worn = !opts.stand && isWorn(piece.id, cls);
  const way = wornWay(piece.id, cls);
  const shownCode = encodeLook(piece.id, Math.max(1, tier), way);
  const state = opts.stand ? (have ? '' : LOOK_T.locked) : worn ? LOOK_T.worn : have ? '' : LOOK_T.locked;
  const b = h(
    'button',
    { class: `look-card${worn ? ' worn' : ''}${have ? '' : ' locked'}${st.sel === piece.id ? ' sel' : ''}`, type: 'button', 'aria-pressed': worn ? 'true' : 'false', 'aria-label': `${piece.name}. ${have ? fmt(LOOK_T.shine, { n: tier }) : LOOK_T.locked}${worn ? `. ${LOOK_T.worn}` : ''}` },
    h('img', { class: 'pic', src: lookIconUrl(shownCode), alt: '', draggable: 'false' }),
    h('span', { class: 'col' }, h('b', { class: 'nm' }, piece.name), have ? h('span', { class: 'stars' }, `${stars(tier)} ${tier}/5`) : h('span', { class: 'stars none' }, LOOK_T.locked), state && have ? h('span', { class: 'state' }, state) : null),
  );
  onTap(b, () => {
    SFX.talk();
    st.sel = piece.id;
    if (have && opts.stand && host.stand !== null) {
      net.send({ t: 'look', slot: piece.slot, piece: piece.id, ...(way ? { way } : {}), obj: host.stand });
      host.close();
      return;
    }
    // a look you have is put on at once (free, and it is easy to take off again); one you do not have is only explained
    // (in Samling it is only explained: dressing happens in Kläder, or with the button in the card)
    if (have && !opts.stand && !opts.explain && wearableBy(piece.id, cls) && !worn) net.send({ t: 'look', slot: piece.slot, piece: piece.id, ...(cls ? { cls } : {}) });
    host.rerender();
  });
  void shownCode;
  return b;
}

/** The card with everything about the look you tapped: where it comes from, its shine, its effects (playing) and its colours. */
function detail(host: LooksHost, cls: ClassId | undefined): HTMLElement {
  const prog = readProgress(myPlayer());
  const box = h('div', { class: 'look-detail', role: 'region', 'aria-live': 'polite' });
  const id = st.sel;
  const piece = id ? lookPiece(id) : undefined;
  if (!piece || !id) {
    box.append(h('p', { class: 'hint' }, LOOK_T.tapToLearn));
    return box;
  }
  const tier = tierOf(prog, id);
  const dungeon = dungeonOfPiece(id);
  const d = dungeon ? DUNGEONS[dungeon] : undefined;
  const set = setOfPiece(id);
  const sig = SIGNATURE_WEAPONS.find((s) => s.id === id);
  const way = wornWay(id, cls);
  const code = encodeLook(id, Math.max(1, tier), way);
  const top = h('div', { class: 'top' });
  top.append(tier > 0 ? lookPreview(code, 4) : h('img', { class: 'pic big', src: lookIconUrl(code), alt: '' }));
  top.append(h('div', { class: 'who' }, h('b', { class: 'nm' }, piece.name), h('span', { class: 'tx' }, piece.text), h('span', { class: 'meta' }, `${LOOK_SLOT_EMOJI[piece.slot]} ${LOOK_SLOT_NAMES[piece.slot]}`)));
  box.append(top);
  const lines = h('ul', { class: 'lines' });
  // first how to get it and how to make it shine (what a child asks first), then what it is part of and what it throws
  if (d && !sig) lines.append(h('li', null, fmt(LOOK_T.from, { dungeon: d.name })));
  if (sig) {
    const n = prog.lookClears?.[sig.dungeon] ?? 0;
    lines.append(h('li', null, tier > 0 ? LOOK_T.sigOwned : fmt(LOOK_T.sigHow, { dungeon: d?.name ?? '', n: SIGNATURE_AFTER })));
    if (tier === 0) lines.append(h('li', null, fmt(LOOK_T.sigCount, { n: Math.min(n, SIGNATURE_AFTER), max: SIGNATURE_AFTER })));
  } else if (tier === 0) lines.append(h('li', null, fmt(LOOK_T.getIt, { dungeon: d?.name ?? '' })));
  else {
    lines.append(h('li', { class: 'shine' }, `${stars(tier)} ${LOOK_TIER_NAMES[tier - 1]} (${fmt(LOOK_T.shine, { n: tier })}). ${LOOK_TIER_HINTS[tier - 1]}`));
    lines.append(h('li', null, tier >= LOOK_TIER_MAX ? LOOK_T.maxed : fmt(LOOK_T.raise, { dungeon: d?.name ?? '' })));
  }
  if (set) lines.append(h('li', null, `${fmt(LOOK_T.setOf, { set: set.name })}. ${set.cls ? fmt(LOOK_T.forClass, { cls: `${CLASSES[set.cls].emoji} ${CLASSES[set.cls].name}` }) : LOOK_T.forAll}`));
  else lines.append(h('li', null, LOOK_T.forAll));
  // what it throws: now, or what the next steps give
  const e1 = FX_NAMES[piece.fx[0].fx];
  const e2 = piece.fx[1] ? FX_NAMES[piece.fx[1].fx] : null;
  if (!sig || tier > 0) {
    if (tier >= FX_FULL_TIER) lines.append(h('li', null, fmt(LOOK_T.effectNow, { fx: e2 ? `${e1}, ${e2}` : e1 })));
    else if (tier >= FX_TIER) {
      lines.append(h('li', null, fmt(LOOK_T.effectNow, { fx: e1 })));
      if (e2) lines.append(h('li', null, fmt(LOOK_T.effectFull, { fx: e2 })));
    } else {
      lines.append(h('li', null, fmt(LOOK_T.effectNext, { fx: e1 })));
      if (e2) lines.append(h('li', null, fmt(LOOK_T.effectFull, { fx: e2 })));
    }
  } else lines.append(h('li', null, fmt(LOOK_T.effectNow, { fx: e2 ? `${e1}, ${e2}` : e1 })));
  box.append(lines);
  // the colourways of this dungeon
  if (dungeon && !sig && tier > 0) {
    const ways = h('div', { class: 'ways', role: 'group', 'aria-label': LOOK_T.ways });
    const mk = (label: string, w: WayId | undefined, on: boolean, locked: boolean, pal?: ReturnType<typeof lookPalOf>): HTMLElement => {
      const swatch = pal ? h('i', { class: 'sw', style: { background: pal.main, borderColor: pal.trim } }) : h('i', { class: 'sw plain' });
      const b = h('button', { class: `way${on ? ' on' : ''}${locked ? ' off' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false', disabled: locked }, swatch, h('span', null, `${on ? '✓ ' : ''}${label}`));
      onTap(b, () => {
        if (locked) return;
        SFX.talk();
        net.send({ t: 'look', slot: piece.slot, piece: id, ...(w ? { way: w } : {}), ...(cls ? { cls } : {}) });
      });
      return b;
    };
    ways.append(mk(LOOK_T.wayPlain, undefined, !way, false));
    for (const w of WAY_IDS) {
      const own = hasWay(prog, dungeon, w);
      const name = set?.ways[w].name ?? w;
      ways.append(own ? mk(`${name} (${WAY_LEVEL[w]})`, w, way === w, false, lookPalOf(id, w)) : mk(fmt(LOOK_T.wayLocked, { dungeon: d?.name ?? '', level: WAY_LEVEL[w] }), w, false, true));
    }
    box.append(ways);
  }
  if (tier === 0 && dungeon && !host.stand) {
    const pinned = treasureGoal(myPlayer()) === id;
    const b = h('button', { class: 'wear-btn', type: 'button', 'aria-pressed': pinned ? 'true' : 'false' }, pinned ? LOOK_T.treasureRemove : LOOK_T.treasurePin);
    onTap(b, () => { net.send({ t: 'saga', a: 'treasure', piece: pinned ? null : id }); });
    box.append(b);
  }
  // wear or take off
  if (tier > 0 && !host.stand && wearableBy(id, cls)) {
    const worn = isWorn(id, cls);
    const b = h('button', { class: 'wear-btn', type: 'button' }, worn ? `✖ ${LOOK_T.takeOff}` : `✔ ${LOOK_T.putOn}`);
    onTap(b, () => {
      SFX.talk();
      net.send({ t: 'look', slot: piece.slot, piece: worn ? null : id, ...(way ? { way } : {}), ...(cls ? { cls } : {}) });
    });
    box.append(b);
  }
  return box;
}

/** The effects setting: three buttons on this device. */
function fxSettingRow(host: LooksHost, compact = false): HTMLElement {
  const row = h('div', { class: 'fx-set', role: 'group', 'aria-label': LOOK_T.fxTitle });
  const names: Record<FxSetting, [string, string]> = { full: ['✨', LOOK_T.fxFull], reduced: ['🌤️', LOOK_T.fxReduced], off: ['🚫', LOOK_T.fxOff] };
  for (const s of FX_SETTINGS) {
    const on = fxSetting() === s;
    const b = h('button', { class: `fx${on ? ' on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false' }, h('span', { class: 'em' }, names[s][0]), h('span', null, `${on ? '✓ ' : ''}${names[s][1]}`));
    onTap(b, () => {
      SFX.talk();
      setFxSetting(s);
      host.rerender();
    });
    row.append(b);
  }
  // (in Kläder the label and the buttons share one line to save height; the explanation lives in Samling and Djur)
  if (compact) return h('div', { class: 'fx-box compact' }, h('b', null, `${LOOK_T.fxTitle}:`), row);
  return h('div', { class: 'fx-box' }, h('b', null, `${LOOK_T.fxTitle}:`), row, h('p', { class: 'hint' }, effectiveFx() === 'reduced' && fxSetting() === 'full' ? LOOK_T.fxCalm : LOOK_T.fxHint));
}

// ---------------------------------------------------------------------------
// The "Djur" tab: dress the pets (pet gear is looks worn at an animal's head, neck or back)
// ---------------------------------------------------------------------------

const petDress = (me: NonNullable<ReturnType<typeof myPlayer>>, kind: string, anchor: PetAnchor) => me.pets?.dress?.[kind]?.[anchor];
const petTierOf = (me: NonNullable<ReturnType<typeof myPlayer>>, piece: string): number => me.pets?.gear?.[piece]?.tier ?? 0;
const petName = (me: NonNullable<ReturnType<typeof myPlayer>>, kind: string): string => me.pets?.owned[kind]?.name || PETS[kind]?.name || kind;

/** The pet as it looks now, drawn from its table entry and what it wears, as a picture. */
export function petPicture(me: NonNullable<ReturnType<typeof myPlayer>>, kind: string, scale: number): HTMLElement {
  const def = PETS[kind]!;
  const wear: Partial<Record<PetAnchor, string>> = {};
  for (const a of PET_ANCHORS) {
    const w = petDress(me, kind, a);
    const tier = w ? petTierOf(me, w.piece) : 0;
    const dungeon = w ? dungeonOfPiece(w.piece) : undefined;
    if (w && tier > 0) wear[a] = encodeLook(w.piece, tier, w.way && dungeon && hasWay(readProgress(me), dungeon, w.way) ? w.way : undefined);
  }
  const px = drawAnimal(def.species, 0, false, false, 0, wear);
  return h('img', { class: 'pet-pic', src: px.dataUrl(), alt: petName(me, kind), draggable: 'false', style: { width: `${px.w * scale}px`, height: `${px.h * scale}px` } });
}

function petCard(host: LooksHost, me: NonNullable<ReturnType<typeof myPlayer>>, kind: string, piece: LookPiece): HTMLElement {
  const tier = petTierOf(me, piece.id);
  const have = tier > 0;
  const anchor = piece.petSlot!;
  const w = petDress(me, kind, anchor);
  const worn = have && w?.piece === piece.id;
  const code = encodeLook(piece.id, Math.max(1, tier), worn ? w?.way : undefined);
  const b = h(
    'button',
    { class: `look-card${worn ? ' worn' : ''}${have ? '' : ' locked'}${st.sel === piece.id ? ' sel' : ''}`, type: 'button', 'aria-pressed': worn ? 'true' : 'false', 'aria-label': `${piece.name}. ${have ? fmt(LOOK_T.shine, { n: tier }) : LOOK_T.locked}${worn ? `. ${LOOK_T.worn}` : ''}` },
    h('img', { class: 'pic', src: lookIconUrl(code), alt: '', draggable: 'false' }),
    h('span', { class: 'col' }, h('b', { class: 'nm' }, piece.name), have ? h('span', { class: 'stars' }, `${stars(tier)} ${tier}/5`) : h('span', { class: 'stars none' }, LOOK_T.locked), worn ? h('span', { class: 'state' }, LOOK_T.worn) : null),
  );
  onTap(b, () => {
    SFX.talk();
    st.sel = piece.id;
    if (have && !worn) net.send({ t: 'pet', a: 'wear', anchor, piece: piece.id, kind });
    host.rerender();
  });
  return b;
}

function petDetail(me: NonNullable<ReturnType<typeof myPlayer>>, kind: string): HTMLElement {
  const prog = readProgress(me);
  const box = h('div', { class: 'look-detail', role: 'region', 'aria-live': 'polite' });
  const id = st.sel;
  const piece = id ? lookPiece(id) : undefined;
  if (!piece || !id || !piece.petSlot) {
    box.append(h('p', { class: 'hint' }, PET_T.gearTap));
    return box;
  }
  const anchor = piece.petSlot;
  const tier = petTierOf(me, id);
  const dungeon = dungeonOfPiece(id);
  const d = dungeon ? DUNGEONS[dungeon] : undefined;
  const set = setOfPiece(id);
  const dressed = petDress(me, kind, anchor);
  const worn = tier > 0 && dressed?.piece === id;
  const way = worn ? dressed?.way : undefined;
  const code = encodeLook(id, Math.max(1, tier), way);
  const top = h('div', { class: 'top' });
  top.append(lookPreview(code, 4));
  top.append(h('div', { class: 'who' }, h('b', { class: 'nm' }, piece.name), h('span', { class: 'tx' }, piece.text), h('span', { class: 'meta' }, `${PET_T.gearSlotEmoji[anchor]} ${PET_T.gearSlot[anchor]}`)));
  box.append(top);
  const lines = h('ul', { class: 'lines' });
  if (d) lines.append(h('li', null, fmt(LOOK_T.from, { dungeon: d.name })));
  if (tier === 0) lines.append(h('li', null, fmt(PET_T.gearGet, { dungeon: d?.name ?? '' })));
  else {
    lines.append(h('li', { class: 'shine' }, `${stars(tier)} ${LOOK_TIER_NAMES[tier - 1]} (${fmt(LOOK_T.shine, { n: tier })}). ${LOOK_TIER_HINTS[tier - 1]}`));
    lines.append(h('li', null, tier >= LOOK_TIER_MAX ? LOOK_T.maxed : fmt(LOOK_T.raise, { dungeon: d?.name ?? '' })));
  }
  if (set) lines.append(h('li', null, `${fmt(PET_T.gearOf, { set: set.name })}. ${PET_T.gearAny}`));
  const e1 = FX_NAMES[piece.fx[0].fx];
  const e2 = piece.fx[1] ? FX_NAMES[piece.fx[1].fx] : null;
  if (tier >= FX_FULL_TIER) lines.append(h('li', null, fmt(LOOK_T.effectNow, { fx: e2 ? `${e1}, ${e2}` : e1 })));
  else if (tier >= FX_TIER) {
    lines.append(h('li', null, fmt(LOOK_T.effectNow, { fx: e1 })));
    if (e2) lines.append(h('li', null, fmt(LOOK_T.effectFull, { fx: e2 })));
  } else {
    lines.append(h('li', null, fmt(LOOK_T.effectNext, { fx: e1 })));
    if (e2) lines.append(h('li', null, fmt(LOOK_T.effectFull, { fx: e2 })));
  }
  box.append(lines);
  if (dungeon && tier > 0) {
    const ways = h('div', { class: 'ways', role: 'group', 'aria-label': LOOK_T.ways });
    const mk = (label: string, w: WayId | undefined, on: boolean, locked: boolean, pal?: ReturnType<typeof lookPalOf>): HTMLElement => {
      const swatch = pal ? h('i', { class: 'sw', style: { background: pal.main, borderColor: pal.trim } }) : h('i', { class: 'sw plain' });
      const b = h('button', { class: `way${on ? ' on' : ''}${locked ? ' off' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false', disabled: locked }, swatch, h('span', null, `${on ? '✓ ' : ''}${label}`));
      onTap(b, () => {
        if (locked) return;
        SFX.talk();
        net.send({ t: 'pet', a: 'wear', anchor, piece: id, ...(w ? { way: w } : {}), kind });
      });
      return b;
    };
    ways.append(mk(LOOK_T.wayPlain, undefined, !way, false));
    for (const w of WAY_IDS) {
      const own = hasWay(prog, dungeon, w);
      const name = set?.ways[w].name ?? w;
      ways.append(own ? mk(`${name} (${WAY_LEVEL[w]})`, w, way === w, false, lookPalOf(id, w)) : mk(fmt(LOOK_T.wayLocked, { dungeon: d?.name ?? '', level: WAY_LEVEL[w] }), w, false, true));
    }
    box.append(ways);
  }
  if (tier > 0) {
    const b = h('button', { class: 'wear-btn', type: 'button' }, worn ? `✖ ${PET_T.takeOff}` : `✔ ${fmt(PET_T.put, { pet: petName(me, kind) })}`);
    onTap(b, () => {
      SFX.talk();
      net.send({ t: 'pet', a: 'wear', anchor, piece: worn ? null : id, ...(way ? { way } : {}), kind });
    });
    box.append(b);
  }
  return box;
}

function renderPetTab(host: LooksHost, root: HTMLElement, me: NonNullable<ReturnType<typeof myPlayer>>): void {
  const owned = ownedPetIds(me);
  if (!owned.length) {
    root.append(h('p', { class: 'empty' }, PET_T.gearNoPets));
    return;
  }
  const kind = st.pet && owned.includes(st.pet) ? st.pet : me.pets?.active && owned.includes(me.pets.active) ? me.pets.active : owned[0]!;
  // which pet is being dressed
  const row = h('div', { class: 'looks-classes', role: 'group', 'aria-label': PET_T.gearDress });
  for (const id of owned) {
    const on = id === kind;
    const b = h('button', { class: `cls${on ? ' on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false' }, h('span', { class: 'em' }, PETS[id]!.emoji), h('span', null, `${on ? '✓ ' : ''}${petName(me, id)}`));
    b.style.setProperty('--c', '#c8a060');
    onTap(b, () => {
      SFX.talk();
      st.pet = id;
      st.sel = null;
      host.rerender();
    });
    row.append(b);
  }
  root.append(h('div', { class: 'looks-head' }, row));
  const has = Object.keys(me.pets?.gear ?? {}).length > 0;
  const left = h('div', { class: 'looks-left' });
  left.append(h('div', { class: 'who' }, petPicture(me, kind, 8), h('div', { class: 'name' }, h('b', null, petName(me, kind)), h('span', null, PETS[kind]!.name))));
  left.append(petDetail(me, kind), fxSettingRow(host));
  const right = h('div', { class: 'looks-right' });
  right.append(h('p', { class: 'hint' }, PET_T.gearIntro));
  if (!has) right.append(h('p', { class: 'empty' }, PET_T.gearEmpty));
  for (const anchor of PET_ANCHORS) {
    const sec = h('section', { class: 'slot-sec' }, h('h3', null, h('span', { class: 'em' }, PET_T.gearSlotEmoji[anchor]), ` ${PET_T.gearSlot[anchor]}`));
    const cards = h('div', { class: 'cards' });
    const dressed = petDress(me, kind, anchor);
    const none = h('button', { class: `look-card none${dressed ? '' : ' worn'}`, type: 'button', 'aria-pressed': dressed ? 'false' : 'true' }, h('span', { class: 'em pic' }, '🚫'), h('span', { class: 'col' }, h('b', { class: 'nm' }, PET_T.gearNone), dressed ? null : h('span', { class: 'state' }, LOOK_T.worn)));
    onTap(none, () => {
      SFX.talk();
      net.send({ t: 'pet', a: 'wear', anchor, piece: null, kind });
    });
    cards.append(none);
    const pieces = PET_LOOK_SETS.flatMap((s) => s.pieces).filter((p) => p.petSlot === anchor);
    pieces.sort((a, b) => petTierOf(me, b.id) - petTierOf(me, a.id));
    for (const p of pieces) cards.append(petCard(host, me, kind, p));
    sec.append(cards);
    right.append(sec);
  }
  root.append(h('div', { class: 'looks-cols' }, left, right));
}

// ---------------------------------------------------------------------------
// The "Kläder" tab (plan 5.5): the hero big on a platform, the seven slots around them, the pieces you own for the chosen slot
// below. Tapping a piece only TRIES it on (nothing is saved); "Ta på" saves it, "Avbryt" drops the trial.
// ---------------------------------------------------------------------------

/** Left and right of the hero (V3 #05). */
const SLOTS_LEFT: readonly LookSlot[] = ['hat', 'shoulders', 'shirt', 'cloak'];
const SLOTS_RIGHT: readonly LookSlot[] = ['weapon', 'offhand', 'amulet'];

function renderDress(host: LooksHost, root: HTMLElement, me: NonNullable<ReturnType<typeof myPlayer>>, cls: ClassId | undefined): void {
  root.classList.add('dressing'); // (tighter spacing so everything fits without scrolling)
  const prog = readProgress(me);
  const wear = wearOf(prog, cls);
  const slot = st.slot;
  // a trial belongs to the slot being looked at; changing slot drops it
  if (st.trial && st.trial.slot !== slot) st.trial = null;
  const trial = st.trial;
  const changes = trialChanges(prog, cls, trial);
  const base = baseShirt(me);
  const garments = cls === me.saga?.cls && base ? me.wardrobe.filter(id => id !== base && garmentSlot(id) === slot) : [];
  const current = garments.find(id => id === me.outfit.shirt);
  const selected = garments.find(id => id === st.sel);
  const garment = !trial && (selected ?? current);
  const icon = (id: string) => h('img', { class: 'pic', src: paintedArt()?.item(id) ?? getArt().iconUrl[id], alt: '', draggable: 'false' });

  // a square picture tile per slot: the worn piece's sprite (or the slot's emoji when bare) and a short word under it
  const slotBtn = (s: LookSlot): HTMLElement => {
    const w = wear[s];
    const tried = trial && trial.slot === s;
    const shown = tried ? tryLooks(prog, cls, trial)?.[s] : w ? encodeLook(w.piece, tierOf(prog, w.piece), w.way) : undefined;
    const pieceName = tried ? (trial.piece ? lookPiece(trial.piece)?.name : undefined) : w ? lookPiece(w.piece)?.name : undefined;
    const dressed = me.outfit.shirt && cls === me.saga?.cls && garmentSlot(me.outfit.shirt) === s && me.outfit.shirt !== base ? me.outfit.shirt : undefined;
    const on = s === slot;
    const b = h(
      'button',
      { class: `slot-btn${on ? ' on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': pieceName ? fmt(LOOK_T.slotWorn, { slot: LOOK_SLOT_NAMES[s]!, piece: pieceName }) : fmt(LOOK_T.slotBare, { slot: LOOK_SLOT_NAMES[s]! }) },
      !shown && dressed ? icon(dressed) : shown ? h('img', { class: 'pic', src: lookIconUrl(shown), alt: '', draggable: 'false' }) : h('span', { class: 'pic em', 'aria-hidden': 'true' }, LOOK_SLOT_EMOJI[s]),
      h('span', { class: 'lbl' }, `${on ? '✓ ' : ''}${LOOK_T.slotShort[s]}`),
    );
    onTap(b, () => {
      SFX.talk();
      st.sel = null;
      st.slot = s;
      host.rerender();
    });
    return b;
  };

  // the hero with the trial laid over what they wear, big, on a glowing platform
  const looks = tryLooks(prog, cls, trial);
  const outfit = { ...me.outfit };
  if (looks) outfit.looks = looks;
  else delete outfit.looks;
  // with the painted art: the painted hero, alive, turning when tapped (looks show once they are painted too)
  const live = paintedArt()?.stage(cls ?? 'hird', 280, paintedGear({ ...me, outfit }, cls), LOOK_T.stage);
  const stage = h('div', { class: 'dress-stage' }, live ?? h('img', { class: 'hero', src: portraitUrl(me.appearance, outfit, 10), alt: LOOK_T.stage, draggable: 'false' }), h('div', { class: 'platform', 'aria-hidden': 'true' }));
  if (garment) {
    // These icons lack wearable layers. Preview the actual shirt on the
    // original outfit figure beside the painted cast.
    const preview = { ...outfit, shirt: garment };
    delete preview.looks;
    stage.append(h('img', { class: 'garment-preview', src: portraitUrl(me.appearance, preview, 5), alt: itemName(garment) }));
  }
  root.append(h('div', { class: 'dress' }, h('div', { class: 'dress-side left' }, ...SLOTS_LEFT.map(slotBtn)), stage, h('div', { class: 'dress-side right' }, ...SLOTS_RIGHT.map(slotBtn))));

  // one row of tiles: what you own for this slot (Ta av first). Pieces of different sets mix freely.
  const strip = h('div', { class: 'dress-strip', role: 'group', 'aria-label': fmt(LOOK_T.stripFor, { slot: LOOK_SLOT_NAMES[slot]! }) });
  const owned = ALL_PIECES.filter((p) => p.slot === slot && ownsLook(prog, p.id) && wearableBy(p.id, cls));
  owned.sort((a, b) => Number(wear[slot]?.piece === b.id) - Number(wear[slot]?.piece === a.id) || tierOf(prog, b.id) - tierOf(prog, a.id));
  const bare = !wear[slot];
  const none = h('button', { class: `tile none${trial && trial.piece === null ? ' sel' : ''}${bare ? ' worn' : ''}`, type: 'button', 'aria-pressed': trial ? String(trial.piece === null) : String(bare) }, h('span', { class: 'pic em', 'aria-hidden': 'true' }, '🚫'), h('span', { class: 'cap' }, bare ? `✓ ${LOOK_T.takeOff}` : LOOK_T.takeOff));
  onTap(none, () => {
    SFX.talk();
    st.trial = bare ? null : { slot, piece: null };
    host.rerender();
  });
  if (!current || wear[slot]) strip.append(none);
  for (const id of garments) {
    const worn = id === current;
    const b = h('button', { type: 'button', class: 'tile garment' + (worn ? ' worn' : '') + (id === garment ? ' sel' : ''), 'aria-pressed': String(id === garment) },
      icon(id), h('span', { class: 'cap' }, (worn ? '✓ ' : '') + itemName(id)));
    onTap(b, () => {
      st.trial = null;
      st.sel = id;
      host.rerender();
    });
    strip.append(b);
  }
  for (const p of owned) {
    const tier = tierOf(prog, p.id);
    const worn = wear[slot]?.piece === p.id;
    const trying = trial?.piece === p.id;
    const b = h(
      'button',
      { class: `tile${worn ? ' worn' : ''}${trying ? ' sel' : ''}`, type: 'button', 'aria-pressed': trying || (worn && !trial) ? 'true' : 'false', 'aria-label': `${p.name}. ${fmt(LOOK_T.shine, { n: tier })}${worn ? `. ${LOOK_T.worn}` : ''}`, title: p.name },
      h('img', { class: 'pic', src: lookIconUrl(encodeLook(p.id, tier, worn ? wear[slot]?.way : undefined)), alt: '', draggable: 'false' }),
      h('span', { class: 'cap' }, `${worn ? '✓ ' : ''}${stars(tier)}`),
    );
    onTap(b, () => {
      SFX.talk();
      st.sel = p.id;
      // the piece you wear is "tried" with the way you wear it; any other starts plain
      st.trial = worn ? null : { slot, piece: p.id };
      host.rerender();
    });
    strip.append(b);
  }
  root.append(strip);
  if (!owned.length && !garments.length) root.append(h('p', { class: 'empty' }, hasLooks(prog) ? LOOK_T.stripEmpty : LOOK_T.empty));

  // one compact line: what is tried (in words) and its colours; or the plain promise
  const tp = trial?.piece ? lookPiece(trial.piece) : undefined;
  const info = h('div', { class: 'dress-info', role: 'status', 'aria-live': 'polite' });
  if (garment && base) {
    const worn = garment === current;
    info.append(h('b', { class: 'nm' }, itemName(garment) + (worn ? ' · På' : ' · Provar')),
      h('span', null, 'Bara utseende. Plagget visas på den lilla figuren.'));
    if (!worn && me.outfit.shirt && me.outfit.shirt !== base) info.append(h('span', null, 'Ersätter ' + itemName(me.outfit.shirt) + '.'));
    const cancel = h('button', { class: 'cancel-btn', type: 'button' }, LOOK_T.cancel);
    onTap(cancel, () => {
      st.sel = null;
      if (worn) host.close();
      else host.rerender();
    });
    const equip = h('button', { class: 'wear-btn', type: 'button' }, worn ? LOOK_T.takeOff : LOOK_T.putOn);
    onTap(equip, () => {
      st.sel = null;
      net.send({ t: 'equip', slot: 'shirt', item: worn ? base : garment });
    });
    root.append(info, h('div', { class: 'dress-foot' }, h('div', { class: 'dress-actions' }, cancel, equip)));
    return;
  }
  if (trial && tp) {
    info.append(h('b', { class: 'nm' }, fmt(LOOK_T.trying, { piece: tp.name })), h('span', { class: 'tx' }, `${stars(tierOf(prog, tp.id))} ${tierOf(prog, tp.id)}/5`));
    const dungeon = dungeonOfPiece(tp.id);
    const mine = dungeon ? WAY_IDS.filter((w) => hasWay(prog, dungeon, w)) : [];
    if (dungeon && mine.length) {
      const set = setOfPiece(tp.id);
      const ways = h('div', { class: 'ways inline', role: 'group', 'aria-label': LOOK_T.ways });
      const mk = (label: string, w: WayId | undefined): HTMLElement => {
        const on = trial.way === w;
        const swatch = w ? h('i', { class: 'sw', style: { background: lookPalOf(tp.id, w).main, borderColor: lookPalOf(tp.id, w).trim } }) : h('i', { class: 'sw plain' });
        const wb = h('button', { class: `way${on ? ' on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false' }, swatch, h('span', null, `${on ? '✓ ' : ''}${label}`));
        onTap(wb, () => {
          SFX.talk();
          st.trial = { ...trial, ...(w ? { way: w } : { way: undefined }) };
          host.rerender();
        });
        return wb;
      };
      ways.append(mk(LOOK_T.wayPlain, undefined));
      for (const w of mine) ways.append(mk(set?.ways[w].name ?? w, w));
      info.append(ways);
    }
  } else if (trial) info.append(h('b', { class: 'nm' }, fmt(LOOK_T.tryingBare, { slot: LOOK_SLOT_NAMES[slot]! })));
  else info.append(h('span', { class: 'tx' }, LOOK_T.onlyLook));
  root.append(info);

  // Avbryt / Ta på (gold, primary)
  const actions = h('div', { class: 'dress-actions' });
  const cancel = h('button', { class: 'cancel-btn', type: 'button', disabled: !trial }, LOOK_T.cancel);
  onTap(cancel, () => {
    if (!st.trial) return;
    SFX.talk();
    st.trial = null;
    host.rerender();
  });
  const put = h('button', { class: 'wear-btn', type: 'button', disabled: !changes }, trial && trial.piece === null ? `✖ ${LOOK_T.takeOff}` : `✔ ${LOOK_T.putOn}`);
  onTap(put, () => {
    const t = st.trial;
    if (!t || !trialChanges(readProgress(myPlayer()), cls, t)) return;
    SFX.talk();
    net.send({ t: 'look', slot: t.slot, piece: t.piece, ...(t.way ? { way: t.way } : {}), ...(cls ? { cls } : {}) });
    st.trial = null;
    host.rerender();
  });
  actions.append(cancel, put);

  // one bottom row: Avbryt / Ta på (the effects setting lives in Samling). The base clothes are gone: the class looks are the clothes.
  const foot = h('div', { class: 'dress-foot' }, actions);
  root.append(foot);
}

/** The whole window's body (the class tabs, the tabs, the preview and the lists). */
export function renderLooks(host: LooksHost, body: HTMLElement): void {
  const me = myPlayer();
  if (!me) return;
  const prog = readProgress(me);
  const cls: ClassId | undefined = st.cls ?? wearClass(prog) ?? undefined;
  if (host.stand !== null) return renderStand(host, body);
  const root = h('div', { class: 'looks' });

  // the class being dressed
  const tabs = h('div', { class: 'looks-classes', role: 'group', 'aria-label': LOOK_T.dressing });
  for (const id of CLASS_IDS) {
    const c = CLASSES[id];
    const on = id === cls;
    // icon only (one row with the tabs, plan 5.5); the name is the aria-label and the tooltip, the chosen one has a gold ring
    const b = h('button', { class: `cls icon${on ? ' on' : ''}`, type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': `${c.name}`, title: c.name }, h('span', { class: 'em', 'aria-hidden': 'true' }, c.emoji));
    b.style.setProperty('--c', c.color);
    onTap(b, () => {
      SFX.talk();
      st.cls = id;
      st.sel = null;
      st.trial = null;
      host.rerender();
    });
    tabs.append(b);
  }
  const pages = h('div', { class: 'looks-pages', role: 'group' });
  if (host.only === 'pets') st.tab = 'pet';
  else if (host.only === 'clothes' && st.tab === 'pet') st.tab = 'wear';
  const allPages = [['wear', `👕 ${LOOK_T.tabWear}`], ['set', `🏆 ${LOOK_T.tabSet}`], ['pet', `🐾 ${PET_T.gearTab}`]] as const;
  for (const [t, label] of allPages.filter(([t]) => (host.only === 'clothes' ? t !== 'pet' : host.only === 'pets' ? false : true))) {
    const b = h('button', { class: `pg${st.tab === t ? ' on' : ''}`, type: 'button', 'aria-pressed': st.tab === t ? 'true' : 'false' }, label);
    onTap(b, () => {
      SFX.talk();
      st.tab = t;
      st.trial = null;
      host.rerender();
    });
    pages.append(b);
  }
  if (host.note) root.append(h('p', { class: 'looks-note', role: 'status' }, `🔨 ${host.note}`));
  if (st.tab === 'pet') {
    if (host.only !== 'pets') root.append(h('div', { class: 'looks-head' }, pages));
    renderPetTab(host, root, me);
    body.append(root);
    return;
  }
  root.append(h('div', { class: 'looks-head one-row' }, tabs, pages));
  if (st.tab === 'wear') {
    renderDress(host, root, me, cls);
    body.append(root);
    return;
  }

  // left: the hero as dressed; right: the lists
  const preview = h('div', { class: 'looks-left' });
  const wearNow = looksOutfit(prog, cls);
  const outfit = { ...me.outfit, ...(wearNow ? { looks: wearNow } : { looks: undefined }) };
  if (!wearNow) delete outfit.looks;
  preview.append(h('div', { class: 'who' }, h('img', { class: 'portrait', src: portraitUrl(me.appearance, outfit, 4), alt: `${me.name}` }), h('div', { class: 'name' }, h('b', null, me.name), cls ? h('span', null, `${CLASSES[cls].emoji} ${CLASSES[cls].name}`) : h('span', null, LOOK_T.classNote))));
  preview.append(detail(host, cls), fxSettingRow(host));
  const right = h('div', { class: 'looks-right' });
  if (!hasLooks(prog)) right.append(h('p', { class: 'empty' }, LOOK_T.empty));
  {
    right.append(h('p', null, LOOK_T.collectionInfo));
    for (const set of LOOK_SETS) {
      const pr = setProgress(prog, set);
      const count = set.pieces.filter((piece) => ownsLook(prog, piece.id)).length;
      const sec = h('section', { class: 'slot-sec set' });
      const cl = set.cls ? CLASSES[set.cls] : null;
      sec.append(h('h3', null, `${cl ? cl.emoji : '🌈'} ${set.name}`, h('small', null, ` · ${DUNGEONS[set.dungeon].name}${cl ? '' : ' · ' + LOOK_T.forAll}`)));
      sec.append(h('b', null, fmt(LOOK_T.ownedParts, { n: count, max: set.pieces.length })));
      sec.append(h('div', { class: 'meter', role: 'img', 'aria-label': fmt(LOOK_T.setProgress, { n: pr.have, max: pr.max }) }, h('i', { style: { width: `${(pr.have / pr.max) * 100}%` } }), h('span', null, pr.have >= pr.max ? `✓ ${LOOK_T.setComplete}` : fmt(LOOK_T.setProgress, { n: pr.have, max: pr.max }))));
      if (cl) sec.append(h('p', null, fmt(LOOK_T.classLocked, { cls: cl.name })));

      const row = h('div', { class: 'cards' });
      for (const p of set.pieces) row.append(card(host, p, set.cls ?? cls, { explain: true }));
      sec.append(row);
      right.append(sec);
    }
    const sec = h('section', { class: 'slot-sec set' }, h('h3', null, `⭐ ${LOOK_T.sigHead}`));
    const row = h('div', { class: 'cards' });
    for (const s of SIGNATURE_WEAPONS) row.append(card(host, s, cls, { explain: true }));
    sec.append(row);
    right.append(sec);
  }
  root.append(h('div', { class: 'looks-cols' }, preview, right));
  body.append(root);
  // keep the lists where they were
  const k = `${st.tab}:${cls}`;
  right.addEventListener('scroll', () => (st.scroll[k] = right.scrollTop));
  queueMicrotask(() => (right.scrollTop = st.scroll[k] ?? 0));
  for (const side of [preview]) side.addEventListener('scroll', () => (st.scroll.left = side.scrollTop));
  queueMicrotask(() => (preview.scrollTop = st.scroll.left ?? 0));
}

/** A gear stand's picker: every look in the collection, one tap to put it on the stand. */
function renderStand(host: LooksHost, body: HTMLElement): void {
  const prog = readProgress(myPlayer());
  const root = h('div', { class: 'looks stand' });
  root.append(h('p', { class: 'intro' }, LOOK_T.standHint));
  const clearBtn = h('button', { class: 'wear-btn', type: 'button' }, `✖ ${LOOK_T.standClear}`);
  onTap(clearBtn, () => {
    net.send({ t: 'look', slot: 'weapon', piece: null, obj: host.stand! });
    host.close();
  });
  root.append(clearBtn);
  const owned = ALL_PIECES.filter((p) => ownsLook(prog, p.id));
  if (!owned.length) root.append(h('p', { class: 'empty' }, LOOK_T.empty));
  const cards = h('div', { class: 'cards' });
  for (const p of owned) cards.append(card(host, p, undefined, { stand: true }));
  root.append(cards);
  body.append(root);
}

/** A drop of the loot window: the new look with its effect playing, and a button to put it on. */
export function lootLookCard(code: string, pieceId: string, lines: string[], onWear: (() => void) | null, scale = 6): HTMLElement {
  const d = decodeLook(code);
  const el = h('div', { class: `loot-look tier-${d?.tier ?? 1}` });
  el.append(lookPreview(code, scale));
  const col = h('div', { class: 'col' }, h('b', { class: 'nm' }, lookPiece(pieceId)?.name ?? ''));
  for (const l of lines) col.append(h('span', { class: 'ln' }, l));
  if (d) col.append(h('span', { class: 'stars', 'aria-hidden': 'true' }, stars(d.tier)));
  if (onWear) {
    const b = h('button', { class: 'wear-btn', type: 'button', 'aria-label': `${LOOK_T.lootWear}: ${lookPiece(pieceId)?.name ?? ''}` }, `✔ ${LOOK_T.lootWear}`);
    onTap(b, () => {
      onWear();
      b.textContent = LOOK_T.lootWearing;
      b.setAttribute('disabled', 'true');
    });
    col.append(b);
  }
  el.append(col);
  return el;
}

/** What the celebration shows: one or several new pieces (an outfit). */
export interface RevealDrop {
  piece: string;
  tier: number;
}

/**
 * The reveal of a new outfit or piece (plan 5.3, V3 #16): the hero on the wardrobe's glowing platform wearing it, its name in serif,
 * the pieces in a row and "Ta på nu" / "Ta på senare". The pieces are already saved by the server; only wearing is a choice.
 * The hero is drawn from what is worn now with the new pieces laid over (not from ownership, which may not have arrived yet).
 */
export function lootReveal(drops: RevealDrop[], cls: ClassId | undefined, go: { wear: (() => void) | null; later: () => void; skip: () => void }): HTMLElement {
  const me = myPlayer();
  const prog = readProgress(me);
  const pieces = drops.map((d) => ({ d, p: lookPiece(d.piece) })).filter((x): x is { d: RevealDrop; p: LookPiece } => !!x.p);
  const looks: Partial<Record<LookSlot, string>> = { ...(looksOutfit(prog, cls) ?? {}) };
  for (const { d, p } of pieces) if (cls && wearableBy(p.id, cls)) looks[p.slot] = encodeLook(p.id, d.tier);
  const outfit = { ...(me?.outfit ?? {}), looks } as NonNullable<typeof me>['outfit'];
  const outfitSet = pieces.length > 1 ? setOfPiece(pieces[0]!.p.id) : undefined;
  const name = outfitSet && pieces.every((x) => x.p.set === pieces[0]!.p.set) ? outfitSet.name : pieces.map((x) => x.p.name).join(', ');
  const root = h('div', { class: 'reveal', role: 'group', 'aria-label': name });
  root.append(h('p', { class: 'rv-kicker', role: 'status' }, pieces.length > 1 ? LOOK_T.lootRevealOutfit : LOOK_T.lootRevealPiece), h('h2', { class: 'rv-name' }, name));
  root.append(h('div', { class: 'dress-stage rv-stage' }, me ? h('img', { class: 'hero', src: portraitUrl(me.appearance, outfit, 10), alt: fmt(LOOK_T.lootRevealStage, { piece: name }), draggable: 'false' }) : null, h('div', { class: 'platform', 'aria-hidden': 'true' })));
  const row = h('div', { class: 'rv-row', 'aria-hidden': 'true' });
  for (const { d } of pieces) row.append(h('img', { src: lookIconUrl(encodeLook(d.piece, d.tier)), alt: '', draggable: 'false' }));
  root.append(row);
  const later = h('button', { class: 'alt rv-later', type: 'button' }, LOOK_T.lootWearLater);
  onTap(later, go.later);
  const act = h('div', { class: 'rv-act' }, later);
  if (go.wear) {
    const now = h('button', { class: 'gold rv-now', type: 'button', 'aria-label': `${LOOK_T.lootWear}: ${name}` }, LOOK_T.lootWear);
    onTap(now, go.wear);
    act.append(now);
  }
  const skip = h('button', { class: 'rv-skip', type: 'button' }, LOOK_T.lootSkip);
  onTap(skip, go.skip);
  root.append(act, skip);
  return root;
}

/** Sets the class the wardrobe dresses (the player's own, when it opens). */
export function resetLooksWindow(selectPiece?: string, tab?: 'wear' | 'set' | 'pet'): void {
  st.cls = null;
  st.trial = null;
  if (tab) st.tab = tab;
  st.sel = selectPiece ?? null;
  const slot = selectPiece && garmentSlot(selectPiece);
  if (slot) st.slot = slot;
}
export { setsOf };

/** The looks the last victory gave, kept for the run's summary (it opens after the loot window has come and gone). */
let lastDrops: { looks: import('@varldstradet/shared').LootLooks; at: number } | null = null;
export function rememberLooks(looks: import('@varldstradet/shared').LootLooks): void {
  lastDrops = { looks, at: Date.now() };
}
/** A row for the run's end summary: each look that dropped (picture, name, shine), the colourway and the title. Null if none lately. */
export function lookSummary(): HTMLElement | null {
  if (!lastDrops || Date.now() - lastDrops.at > 30 * 60_000) return null;
  const { looks } = lastDrops;
  const row = h('div', { class: 'look-summary', role: 'group', 'aria-label': LOOK_T.lootHead });
  // (what lasts and what ends with the run is said by the summary's two headings, plan 5.3)
  row.append(h('b', { class: 'hd' }, `✨ ${LOOK_T.lootHead}`));
  for (const d of looks.drops) {
    const p = lookPiece(d.piece);
    if (!p) continue;
    row.append(h('span', { class: 'chip' }, h('img', { src: lookIconUrl(encodeLook(d.piece, d.tier)), alt: '', draggable: 'false' }), h('span', null, `${p.name} ${stars(d.tier)} (${d.isNew ? LOOK_T.lootNewLabel : LOOK_T.lootShine})`)));
  }
  for (const d of looks.pet?.drops ?? []) {
    const p = lookPiece(d.piece);
    if (!p) continue;
    row.append(h('span', { class: 'chip' }, h('img', { src: lookIconUrl(encodeLook(d.piece, d.tier)), alt: '', draggable: 'false' }), h('span', null, `🐾 ${p.name} ${stars(d.tier)} (${d.isNew ? LOOK_T.lootNewLabel : LOOK_T.lootShine})`)));
  }
  for (const t of looks.titles) row.append(h('span', { class: 'chip' }, `👑 ${t}`));
  if (looks.ways.length) row.append(h('span', { class: 'chip' }, `🎨 ${LOOK_T.ways}`));
  return looks.drops.length || looks.pet?.drops.length || looks.titles.length || looks.ways.length ? row : null;
}

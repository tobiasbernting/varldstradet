// Every hero's holme (DESIGN.md 7.5, phase 3): their own islet in Ginnungagap, an area keyed `holme:<player id>`, made the
// first time they go there and saved like a house. The way there is Bifrost: in the town (the lobby when it is Tinget vid
// Asken), walking off the south end of the bridge takes you home; on your holme, walking off its Bifrost takes you back.
// On the holme, Klädkistan opens your looks and Hundkojan your pets' gear. Others may visit: Heimdall, who guards Bifrost,
// sends you to an open holme; or tap a hero, or be invited. Grinden says who may come (Öppen or Bara inbjudna).
import { HOLME_BIFROST_TOP, HOUSE_EXIT, TOWN_BIFROST_END, holmeKey, homeKey, isHolmeKey, ownerOfHolme } from './homekeys.ts';
import { objectDef } from './data.ts';
import { addObject, inBounds, objectAt, removeObject, tileIndex } from './map.ts';
import { HOLME_T, HOUSE_T, fmt, holmeTitle } from './sv.ts';
import { SAGA_CHAPTERS } from './saga.ts';
import { farmOf, getArea, heldItem, placeHeld, placeIn, playerChange, tileOf, toast } from './sim.ts';
import { standAct } from './house.ts';
import { SAGASTIGEN, rootDoorSpot } from './tinget.ts';
import { isDungeonId } from './saga.ts';
import type { Change } from './protocol.ts';
import type { PlayerState, WorldState } from './types.ts';

/** A hero on Bifrost's last rows (where its light ends in the void) crosses over. */
const CROSS_ROWS = 2;
/** Where a hero arrives in the town, on Bifrost a little above its end, facing up the bridge. */
export const BIFROST_ARRIVE = { x: 32, y: TOWN_BIFROST_END - 4 };
/** Where a hero arrives on their holme: on its Bifrost a little below the top, facing down to the islet. */
export const HOLME_ARRIVE = { x: 32, y: HOLME_BIFROST_TOP + 4 };
/** The step in front of the longhouse's door: walking up onto the door from here goes in. */
export const HOLME_DOOR = { x0: 23, x1: 24, y: 35 };

/** A map with void in it is the town or a holme: only there does Bifrost lead anywhere (today's Gården has none). */
const hasVoid = new WeakMap<object, boolean>();
export function isTinget(world: WorldState): boolean {
  let v = hasVoid.get(world.terrain);
  if (v === undefined) hasVoid.set(world.terrain, (v = world.terrain.includes('void')));
  return v;
}

const onBifrost = (world: WorldState, tx: number, ty: number): boolean => inBounds(world, tx, ty) && world.terrain[tileIndex(world, tx, ty)] === 'bifrost';
/** On the town's Bifrost, its last rows, where it ends in light over the void? */
const atTownEnd = (w: WorldState, p: PlayerState): boolean => tileOf(p.y) > TOWN_BIFROST_END - CROSS_ROWS && onBifrost(w, tileOf(p.x), tileOf(p.y));
/** On a holme's Bifrost, its first rows? */
const atHolmeEnd = (w: WorldState, p: PlayerState): boolean => tileOf(p.y) < HOLME_BIFROST_TOP + CROSS_ROWS && onBifrost(w, tileOf(p.x), tileOf(p.y));
/** On the step before the longhouse, walking up into the door? */
const intoDoor = (p: PlayerState): boolean =>
  p.moving && p.facing === 'up' && tileOf(p.y) === HOLME_DOOR.y && tileOf(p.x) >= HOLME_DOOR.x0 && tileOf(p.x) <= HOLME_DOOR.x1;

/** Grinden: may anyone visit this hero's holme (Öppen, the default, also while they are offline), or only those invited? */
export const holmeIsOpen = (owner: PlayerState): boolean => owner.holmeGate !== 'invite';

/** Who each hero has invited home (owner → guests), until the server restarts. */
const invites = new WeakMap<WorldState, Map<string, Set<string>>>();
const invitedBy = (farm: WorldState, ownerId: string): Set<string> => {
  let m = invites.get(farm);
  if (!m) invites.set(farm, (m = new Map()));
  let s = m.get(ownerId);
  if (!s) m.set(ownerId, (s = new Set()));
  return s;
};

/** May `guestId` go to `ownerId`'s holme? Always to your own; to another's when its gate is open or they invited you. */
export function mayVisit(farm: WorldState, guestId: string, ownerId: string): boolean {
  if (guestId === ownerId) return true;
  const owner = farm.players[ownerId];
  if (!owner || owner.bot) return false;
  return holmeIsOpen(owner) || invitedBy(farm, ownerId).has(guestId);
}

/** The other heroes whose holme `p` may visit: online first, then by name. */
export function visitableHolmes(farm: WorldState, p: PlayerState): PlayerState[] {
  return Object.values(farm.players)
    .filter((q) => q.id !== p.id && !q.bot && mayVisit(farm, p.id, q.id))
    .sort((a, b) => +b.online - +a.online || a.name.localeCompare(b.name, 'sv'));
}

/** To a holme (`ownerId` left out: your own), from the town or another holme. */
export function enterHolme(world: WorldState, playerId: string, ownerId = playerId): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || p.bot || p.sleeping || (p.area !== 'farm' && !isHolmeKey(p.area)) || p.area === holmeKey(ownerId)) return [];
  const owner = farm.players[ownerId];
  if (!owner) return [];
  if (!mayVisit(farm, p.id, ownerId)) return [toast(p.id, fmt(HOLME_T.gateShut, { name: owner.name }))];
  const out: Change[] = [];
  const holme = getArea(farm, holmeKey(ownerId));
  if (holme) syncSagastigen(holme, owner, out);
  if (!placeIn(farm, p, holmeKey(ownerId), HOLME_ARRIVE.x, HOLME_ARRIVE.y, 'down', out)) return [];
  out.push(toast(p.id, ownerId === p.id ? HOLME_T.welcomeOwn : fmt(HOLME_T.welcomeGuest, { holme: holmeTitle(owner.name) })));
  if (ownerId !== p.id && owner.online) out.push(toast(owner.id, fmt(HOLME_T.guestCame, { name: p.name })));
  return out;
}

/** "Bjud hem": `ownerId` invites `guestId`, who gets a question (Ja / Inte nu) and may come even through a closed gate. */
export function inviteHome(world: WorldState, ownerId: string, guestId: string): Change[] {
  const farm = farmOf(world);
  const owner = farm.players[ownerId];
  const guest = farm.players[guestId];
  if (!owner || owner.bot || !guest || guest.bot || guest.id === owner.id) return [];
  if (!guest.online) return [toast(owner.id, fmt(HOLME_T.notOnline, { name: guest.name }))];
  invitedBy(farm, owner.id).add(guest.id);
  return [
    { t: 'open', to: guest.id, ui: 'holmeInvite', from: owner.id },
    toast(owner.id, fmt(HOLME_T.inviteSent, { name: guest.name })),
  ];
}

/** Grinden on your own holme: Öppen ⇄ Bara inbjudna. */
export function toggleGate(world: WorldState, playerId: string): Change[] {
  const p = farmOf(world).players[playerId];
  if (!p || p.bot) return [];
  if (holmeIsOpen(p)) p.holmeGate = 'invite';
  else delete p.holmeGate;
  return [playerChange(p), toast(p.id, holmeIsOpen(p) ? HOLME_T.gateOpen : HOLME_T.gateInvite)];
}

/** Into the house on this holme, through the longhouse's door: your own, or as a guest who looks. */
export function enterHouseFromHolme(world: WorldState, playerId: string): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || p.bot || !isHolmeKey(p.area)) return [];
  const ownerId = ownerOfHolme(p.area);
  const owner = farm.players[ownerId];
  if (!owner) return [];
  const out: Change[] = [];
  if (!placeIn(farm, p, homeKey(ownerId), HOUSE_EXIT.x, HOUSE_EXIT.y - 1, 'up', out)) return [];
  out.push(toast(p.id, ownerId === p.id ? HOUSE_T.welcomeOwn : fmt(HOUSE_T.welcomeGuest, { name: owner.name })));
  return out;
}

/** Out of a house onto its owner's holme, in front of the longhouse (where the house is left when the lobby is the town). */
export function leaveHouseToHolme(farm: WorldState, p: PlayerState, ownerId: string, out: Change[]): boolean {
  return placeIn(farm, p, holmeKey(ownerId), HOLME_DOOR.x1, HOLME_DOOR.y + 1, 'down', out);
}

/** Back over Bifrost to the town. */
export function leaveHolme(world: WorldState, playerId: string): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || !isHolmeKey(p.area)) return [];
  const out: Change[] = [];
  placeIn(farm, p, 'farm', BIFROST_ARRIVE.x, BIFROST_ARRIVE.y, 'up', out);
  return out;
}

/** The town's Bifrost: walking off its end takes you home. (Heimdall at its head sends you to others' holmar.) Nothing happens in a lobby without void. */
export function tickTownBifrost(farm: WorldState, out: Change[]): void {
  if (!isTinget(farm)) return;
  for (const p of Object.values(farm.players))
    if (p.online && !p.bot && !p.moveLock && p.area === 'farm' && atTownEnd(farm, p)) out.push(...enterHolme(farm, p.id));
}

/** A holme's Bifrost: walking up off its end takes you back to the town. Walking up into the longhouse's door, home. */
export function tickHolme(holme: WorldState, out: Change[]): void {
  for (const p of Object.values(holme.players)) {
    if (!p.online || p.moveLock) continue;
    if (atHolmeEnd(holme, p)) out.push(...leaveHolme(holme, p.id));
    else if (intoDoor(p)) out.push(...enterHouseFromHolme(holme, p.id));
  }
}

/** What a hero can use on a holme: the longhouse (in), and on their own Klädkistan (clothes), Hundkojan (the first pet, then pets' gear) and Grinden (who may visit). */
export function holmeAct(world: WorldState, p: PlayerState, tx: number, ty: number): Change[] {
  const obj = objectAt(world, tx, ty);
  const own = world.area === holmeKey(p.id);
  // loot in the yard: on your own holme a trophy, decor or the gear stand you hold goes down on the ground
  if (!obj) return own ? placeHeld(world, p, tx, ty, [], (x, y) => yardFits(world, x, y)) : [];
  if (obj.kind === 'longhouse') return enterHouseFromHolme(world, p.id);
  // pieces you placed in the yard work as in the house (the gear stand)
  if (own && obj.by === p.id && objectDef(obj.kind).interact === 'stand') {
    const out: Change[] = [];
    standAct(world, p, obj, heldItem(p), out);
    return out;
  }
  // a visitor looks and goes in, but the chest, the kennel and the gate are the owner's
  if (!own && (obj.kind === 'sea_chest' || obj.kind === 'hound_hut' || obj.kind === 'yard_gate')) {
    const owner = world.area ? farmOf(world).players[ownerOfHolme(world.area)] : undefined;
    return owner ? [toast(p.id, fmt(HOLME_T.notYours, { holme: holmeTitle(owner.name) }))] : [];
  }
  if (obj.kind === 'yard_gate') return toggleGate(world, p.id);
  const use = objectDef(obj.kind).interact;
  if (use === 'wardrobe') return [{ t: 'open', to: p.id, ui: 'clothes' }];
  if (use === 'petgear') {
    // a hero without a pet takes the first one here, free, as at the old lobby's kennel (adoptPet)
    const firstPet = !(p.stats.petAdopted ?? 0) && !Object.keys(p.pets?.owned ?? {}).length;
    return [firstPet ? { t: 'open', to: p.id, ui: 'kennel', id: obj.id } : { t: 'open', to: p.id, ui: 'petGear' }];
  }
  return [];
}

/** May a placed piece stand on this tile of a holme: on its ground (not the void, a bridge or water), and not on the longhouse's step. */
export function yardFits(world: WorldState, x: number, y: number): boolean {
  if (!inBounds(world, x, y)) return false;
  const t = world.terrain[tileIndex(world, x, y)];
  if (t === 'void' || t === 'bifrost' || t === 'floor_wood' || t === 'water') return false;
  return !(y >= HOLME_DOOR.y && y <= HOLME_DOOR.y + 1 && x >= HOLME_DOOR.x0 - 1 && x <= HOLME_DOOR.x1 + 1);
}

export const holmeName = (farm: WorldState, key: string): string => {
  const o = farm.players[ownerOfHolme(key)];
  return o ? holmeTitle(o.name) : HOLME_T.myHolme;
};

// ---------------------------------------------------------------------------
// The saga on show (phase 5): Sagastigen on the holme, Minnesstenarna and Sagahallen in the town
// ---------------------------------------------------------------------------

/** Has this hero won the chapter whose keepsake is `item`? (Völvan has handed that chapter in: they are past it.) */
export function keepsakeWon(p: PlayerState, item: string): boolean {
  const i = SAGA_CHAPTERS.findIndex((c) => c.reward.item === item);
  return i >= 0 && (p.saga?.chapter ?? 0) > i;
}

/** Sagastigen shows the owner's saga: a won chapter's keepsake stands on its plinth, an open one is a dark rune plate. */
export function syncSagastigen(holme: WorldState, owner: PlayerState, out: Change[] = []): Change[] {
  const area = holme.area;
  for (const { item, x, y } of SAGASTIGEN) {
    const want = keepsakeWon(owner, item) ? item : 'saga_plate';
    const here = objectAt(holme, x, y);
    if (here?.kind === want) continue;
    if (here && (here.kind === 'saga_plate' || here.kind === item)) {
      removeObject(holme, here.id);
      out.push({ t: 'object', id: here.id, obj: null, ...(area ? { area } : {}) });
    } else if (here) continue; // (something else stands there: leave it)
    const o = addObject(holme, want, x, y, want === 'saga_plate' ? { variant: 0 } : {});
    if (o) out.push({ t: 'object', id: o.id, obj: o, ...(area ? { area } : {}) });
  }
  return out;
}

/** Which boss a stone of Minnesstenarna is for: the trophy that stands beside it (east), or the trophy itself. */
export function memorialBoss(world: WorldState, tx: number, ty: number): string | null {
  const o = objectAt(world, tx, ty);
  if (!o) return null;
  const trophy = o.kind.startsWith('trophy_') ? o : o.kind === 'rune_stone' ? objectAt(world, o.x + 1, o.y) : null;
  return trophy?.kind.startsWith('trophy_') ? trophy.kind.slice('trophy_'.length) : null;
}

/** The town's own places: a stone of Minnesstenarna (who beat its boss) and Sagahallen (the best times). Null: not one of them. */
export function townAct(world: WorldState, p: PlayerState, tx: number, ty: number): Change[] | null {
  if (!isTinget(world)) return null;
  const o = objectAt(world, tx, ty);
  if (!o) return null;
  if (o.kind === 'saga_hall') return [{ t: 'open', to: p.id, ui: 'sagaHall' }];
  if (o.kind === 'party_board') return [{ t: 'open', to: p.id, ui: 'budkavle' }];
  const boss = memorialBoss(world, tx, ty);
  return boss ? [{ t: 'open', to: p.id, ui: 'memorial', from: boss }] : null;
}

/** Minnesstenarna's trophies shine at the best level anyone on the server has beaten their boss on (wood until then). */
export function syncMemorials(farm: WorldState, out: Change[] = []): Change[] {
  if (!isTinget(farm)) return out;
  const best: Record<string, number> = {};
  for (const p of Object.values(farm.players)) for (const [boss, lv] of Object.entries(p.trophies ?? {})) if (!p.bot) best[boss] = Math.max(best[boss] ?? 0, lv);
  for (const o of Object.values(farm.objects)) {
    if (!o.kind.startsWith('trophy_')) continue;
    const lv = best[o.kind.slice('trophy_'.length)] ?? 0;
    if ((o.variant ?? 0) === lv) continue;
    o.variant = lv;
    out.push({ t: 'object', id: o.id, obj: o });
  }
  return out;
}

/** Budkavlen's "Gå dit": over to a root door in the town, onto its step (to join the party gathering there). */
export function goToDoor(world: WorldState, playerId: string, dungeon: unknown): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || !isDungeonId(dungeon) || !isTinget(farm)) return [];
  if (p.area !== 'farm' && !isHolmeKey(p.area)) return [];
  const s = rootDoorSpot(farm, dungeon);
  if (!s) return [];
  // onto the step, or the row below it when someone already stands there (both are at the door)
  const tx = Math.floor(s.x);
  const taken = Object.values(farm.players).some((q) => q.id !== p.id && q.area === 'farm' && tileOf(q.x) === tx && tileOf(q.y) === Math.floor(s.y));
  const out: Change[] = [];
  placeIn(farm, p, 'farm', tx, Math.floor(s.y) + (taken ? 1 : 0), 'up', out);
  return out;
}

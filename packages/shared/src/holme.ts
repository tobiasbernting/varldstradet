// Every hero's holme (DESIGN.md 7.5, phase 3): their own islet in Ginnungagap, an area keyed `holme:<player id>`, made the
// first time they go there and saved like a house. The way there is Bifrost: in the town (the lobby when it is Tinget vid
// Asken), walking off the south end of the bridge takes you home; on your holme, walking off its Bifrost takes you back.
// On the holme, Klädkistan opens your looks and Hundkojan your pets' gear. Others may visit: over Bifrost (a picker when
// there is anyone to visit), by tapping a hero, or invited; Grinden says who may come (Öppen or Bara inbjudna).
import { HOUSE_EXIT, holmeKey, homeKey, isHolmeKey, ownerOfHolme } from './homekeys.ts';
import { objectDef } from './data.ts';
import { inBounds, mapH, objectAt, tileIndex } from './map.ts';
import { HOLME_T, HOUSE_T, fmt, holmeTitle } from './sv.ts';
import { farmOf, placeIn, playerChange, tileOf, toast } from './sim.ts';
import type { Change } from './protocol.ts';
import type { PlayerState, WorldState } from './types.ts';

/** Where Bifrost leaves the map: a hero on its last rows crosses over. */
const CROSS_ROWS = 4;
/** Where a hero arrives in the town, on Bifrost a little above its end, facing up the bridge. */
export const BIFROST_ARRIVE = { x: 32, y: 55 };
/** Where a hero arrives on their holme: on its Bifrost a little below the top, facing down to the islet. */
export const HOLME_ARRIVE = { x: 32, y: 5 };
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
/** On the town's Bifrost, its last rows where it goes out of the bottom of the map? */
const atTownEnd = (w: WorldState, p: PlayerState): boolean => tileOf(p.y) >= mapH(w) - CROSS_ROWS && onBifrost(w, tileOf(p.x), tileOf(p.y));
/** On a holme's Bifrost, its first rows where it goes out of the top of the map? */
const atHolmeEnd = (w: WorldState, p: PlayerState): boolean => tileOf(p.y) < CROSS_ROWS && onBifrost(w, tileOf(p.x), tileOf(p.y));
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

/** Who stands at the end of the town's Bifrost with the picker open: it opens once per arrival there. */
const atEnd = new WeakMap<WorldState, Set<string>>();

/**
 * The town's Bifrost: walking off its end takes you home, or, when there is another holme you may visit, opens the picker
 * ("Hem" first, then the others; `holmar`). Nothing happens in a lobby without void.
 */
export function tickTownBifrost(farm: WorldState, out: Change[]): void {
  if (!isTinget(farm)) return;
  let seen = atEnd.get(farm);
  if (!seen) atEnd.set(farm, (seen = new Set()));
  for (const p of Object.values(farm.players)) {
    const here = p.online && !p.bot && !p.moveLock && p.area === 'farm' && atTownEnd(farm, p);
    if (!here) {
      if (!p.moveLock) seen.delete(p.id);
      continue;
    }
    if (seen.has(p.id)) continue;
    if (!visitableHolmes(farm, p).length) out.push(...enterHolme(farm, p.id));
    else {
      seen.add(p.id);
      out.push({ t: 'open', to: p.id, ui: 'holmar' });
    }
  }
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
  if (!obj) return [];
  if (obj.kind === 'longhouse') return enterHouseFromHolme(world, p.id);
  // a visitor looks and goes in, but the chest, the kennel and the gate are the owner's
  const own = world.area === holmeKey(p.id);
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

export const holmeName = (farm: WorldState, key: string): string => {
  const o = farm.players[ownerOfHolme(key)];
  return o ? holmeTitle(o.name) : HOLME_T.myHolme;
};

// Every hero's holme (DESIGN.md 7.5, phase 3): their own islet in Ginnungagap, an area keyed `holme:<player id>`, made the
// first time they go there and saved like a house. The way there is Bifrost: in the town (the lobby when it is Tinget vid
// Asken), walking off the south end of the bridge takes you home; on your holme, walking off its Bifrost takes you back.
// On the holme, Klädkistan opens your looks and Hundkojan your pets' gear. Visiting someone else's holme comes later.
import { HOUSE_EXIT, holmeKey, homeKey, isHolmeKey, ownerOfHolme } from './homekeys.ts';
import { objectDef } from './data.ts';
import { inBounds, mapH, objectAt, tileIndex } from './map.ts';
import { HOLME_T, HOUSE_T, holmeTitle } from './sv.ts';
import { farmOf, placeIn, tileOf, toast } from './sim.ts';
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

/** To your own holme, from the town. */
export function enterHolme(world: WorldState, playerId: string): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || p.bot || p.sleeping || p.area !== 'farm') return [];
  const out: Change[] = [];
  if (!placeIn(farm, p, holmeKey(p.id), HOLME_ARRIVE.x, HOLME_ARRIVE.y, 'down', out)) return [];
  out.push(toast(p.id, HOLME_T.welcomeOwn));
  return out;
}

/** Into your house, through the longhouse's door (only the owner, for now). */
export function enterHouseFromHolme(world: WorldState, playerId: string): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || p.bot || !isHolmeKey(p.area) || ownerOfHolme(p.area) !== p.id) return [];
  const out: Change[] = [];
  if (!placeIn(farm, p, homeKey(p.id), HOUSE_EXIT.x, HOUSE_EXIT.y - 1, 'up', out)) return [];
  out.push(toast(p.id, HOUSE_T.welcomeOwn));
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

/** The town's Bifrost: walking off its end takes you home. Nothing happens in a lobby without void. */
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

/** What a hero can use on a holme: the longhouse (in), Klädkistan (clothes) and Hundkojan (the first pet, then pets' gear). Nothing on it can be changed yet. */
export function holmeAct(world: WorldState, p: PlayerState, tx: number, ty: number): Change[] {
  const obj = objectAt(world, tx, ty);
  if (!obj) return [];
  if (obj.kind === 'longhouse') return enterHouseFromHolme(world, p.id);
  const use = objectDef(obj.kind).interact;
  if (use === 'wardrobe') return [{ t: 'open', to: p.id, ui: 'clothes' }];
  if (use === 'petgear') {
    // a hero without a pet takes the first one here, free, as at the old lobby's kennel (adoptPet)
    const firstPet = world.area === holmeKey(p.id) && !(p.stats.petAdopted ?? 0) && !Object.keys(p.pets?.owned ?? {}).length;
    return [firstPet ? { t: 'open', to: p.id, ui: 'kennel', id: obj.id } : { t: 'open', to: p.id, ui: 'petGear' }];
  }
  return [];
}

export const holmeName = (farm: WorldState, key: string): string => {
  const o = farm.players[ownerOfHolme(key)];
  return o ? holmeTitle(o.name) : HOLME_T.myHolme;
};

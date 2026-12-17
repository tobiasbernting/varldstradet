// Every hero's holme (DESIGN.md 7.5, phase 3): their own islet in Ginnungagap, an area keyed `holme:<player id>`, made the
// first time they go there and saved like a house. The way there is Bifrost: in the town (the lobby when it is Tinget vid
// Asken), walking off the south end of the bridge takes you home; on your holme, walking off its Bifrost takes you back.
// On the holme, Klädkistan opens your looks and Hundkojan your pets' gear. Visiting someone else's holme comes later.
import { holmeKey, isHolmeKey, ownerOfHolme } from './homekeys.ts';
import { objectDef } from './data.ts';
import { inBounds, mapH, objectAt, tileIndex } from './map.ts';
import { HOLME_T, holmeTitle } from './sv.ts';
import { farmOf, placeIn, tileOf, toast } from './sim.ts';
import type { Change } from './protocol.ts';
import type { PlayerState, WorldState } from './types.ts';

/** Where Bifrost leaves the map: a hero on its last rows crosses over. */
const CROSS_ROWS = 4;
/** Where a hero arrives, on the bridge a little above that, facing in. */
export const BIFROST_ARRIVE = { x: 32, y: 55 };

/** A map with void in it is the town or a holme: only there does Bifrost lead anywhere (today's Gården has none). */
const hasVoid = new WeakMap<object, boolean>();
export function isTinget(world: WorldState): boolean {
  let v = hasVoid.get(world.terrain);
  if (v === undefined) hasVoid.set(world.terrain, (v = world.terrain.includes('void')));
  return v;
}

/** On the last rows of Bifrost, where it goes out of the map? */
function atBifrostEnd(world: WorldState, p: PlayerState): boolean {
  const tx = tileOf(p.x);
  const ty = tileOf(p.y);
  return ty >= mapH(world) - CROSS_ROWS && inBounds(world, tx, ty) && world.terrain[tileIndex(world, tx, ty)] === 'bifrost';
}

/** To your own holme, from the town. */
export function enterHolme(world: WorldState, playerId: string): Change[] {
  const farm = farmOf(world);
  const p = farm.players[playerId];
  if (!p || p.bot || p.sleeping || p.area !== 'farm') return [];
  const out: Change[] = [];
  if (!placeIn(farm, p, holmeKey(p.id), BIFROST_ARRIVE.x, BIFROST_ARRIVE.y, 'up', out)) return [];
  out.push(toast(p.id, HOLME_T.welcomeOwn));
  return out;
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
    if (p.online && !p.bot && !p.moveLock && p.area === 'farm' && atBifrostEnd(farm, p)) out.push(...enterHolme(farm, p.id));
}

/** A holme's Bifrost: walking off its end takes you back to the town. */
export function tickHolme(holme: WorldState, out: Change[]): void {
  for (const p of Object.values(holme.players)) if (p.online && !p.moveLock && atBifrostEnd(holme, p)) out.push(...leaveHolme(holme, p.id));
}

/** What a hero can use on a holme: Klädkistan (the looks) and Hundkojan (the pets' gear). Nothing on it can be changed yet. */
export function holmeAct(world: WorldState, p: PlayerState, tx: number, ty: number): Change[] {
  const obj = objectAt(world, tx, ty);
  if (!obj) return [];
  const use = objectDef(obj.kind).interact;
  if (use === 'wardrobe') return [{ t: 'open', to: p.id, ui: 'looks' }];
  if (use === 'petgear') return [{ t: 'open', to: p.id, ui: 'petGear' }];
  return [];
}

export const holmeName = (farm: WorldState, key: string): string => {
  const o = farm.players[ownerOfHolme(key)];
  return o ? holmeTitle(o.name) : HOLME_T.myHolme;
};

// A player's own house is a small map of its own, keyed `house:<player id>` (see house.ts).
// These helpers have no imports so that bath.ts (isIndoorKey) and the clients can use them freely.

export const homeKey = (ownerId: string): string => `house:${ownerId}`;
export const isHomeKey = (k: string | undefined): boolean => !!k && k.startsWith('house:');
export const ownerOfHome = (k: string): string => k.slice('house:'.length);

/** A hero's holme, the islet outside the house in Ginnungagap (DESIGN.md 7.5), keyed `holme:<player id>` (see holme.ts). */
export const holmeKey = (ownerId: string): string => `holme:${ownerId}`;
export const isHolmeKey = (k: string | undefined): boolean => !!k && k.startsWith('holme:');
export const ownerOfHolme = (k: string): string => k.slice('holme:'.length);
/** Bifrost's ends (tile rows): in the town it runs south to TOWN_BIFROST_END, on a holme it comes in from HOLME_BIFROST_TOP. */
export const TOWN_BIFROST_END = 45;
export const HOLME_BIFROST_TOP = 14;

/** The house map's size and the room in it (tiles). Everything outside the room is dark. */
export const HOUSE_W = 22;
export const HOUSE_H = 17;
/** The room including its walls: x, y of the top-left wall, w and h in tiles. */
export const HOUSE_ROOM = { x: 2, y: 3, w: 18, h: 11 };
/** The door in the bottom wall; standing on it takes you out. */
export const HOUSE_EXIT = { x: HOUSE_ROOM.x + HOUSE_ROOM.w / 2 - 1, y: HOUSE_ROOM.y + HOUSE_ROOM.h - 1 };

/** v2's open-world zones (the realms you walk through), keyed `zone:<id>` (see zones.ts). */
export const zoneKey = (id: string): string => `zone:${id}`;
export const isZoneKey = (k: string | undefined): boolean => !!k && k.startsWith('zone:');
export const zoneOfKey = (k: string): string => k.slice('zone:'.length);

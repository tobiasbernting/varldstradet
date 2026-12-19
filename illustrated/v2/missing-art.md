# v2: paintings the game still needs

v2 never draws pixel art. When something has no painting, the game draws a marked gap
(a dark plate with a dashed gold edge and a "?") and lists it here.
In the browser console, `varldstradetArt.missing()` gives the live list.

## Found by the scan (2026-12-19: town, Midgård, Jotunheim)

| Kind | Id | Where | Note |
|---|---|---|---|
| ground | `bifrost` | town (farm) | the rainbow bridge cells on Tinget |
| critter | `sparrow` | meadows | small birds that hop and peck in the grass and fly off when someone comes close (left out until painted) |
| critter | `butterfly` | by flowers | butterflies resting on flowers on warm days (left out until painted) |

## Known gaps not drawn in the world yet

- **Riders**: a hero on a mount shows a gap (mounts come at level 20 in v2).
- **Map in town and dungeons**: Karta shows your painted `maps.midgard` / `maps.jotunheim` out in the realms.
  The town (Tinget) and the dungeons have no painted map, so Karta says so there; a small room map for dungeons
  (09-crypt) needs a painting per dungeon.
- **Dungeons** (Draugkryptan and on) are not scanned yet.

## For the front door (Vid härden)

- **Utseende (appearance)**: your brief asks that every appearance can play every class (skin tone, hair,
  hairstyle, starting colours). The painted heroes have one look per class, so the choice is left out until
  there are painted variants (or layered hair/skin pieces) to show it.

## First journey (Astra's playtest, d51a89c), wired 2026-12-19

- `cast.fisknat_trasigt` / `cast.fisknat_lagat`: object `fisknat` on the plaza at (50,51), beside Ylva; it is drawn
  mended for a hero once they have handed in *Krabban i nätet* (each hero sees their own net).
- `icons.ylva_portratt`: Ylva's talk sheet. Hallvard, Ulfhild and Ragnar have no dialogue bust yet, so their
  walking painting stands in (portraits wanted: `byaldste`, `jagare`, `smed`).
- `icons.svart_rotflisa`: the item the first quest gives (in the reward sheet and the bag).
- `icons.rott_flote`: by the hero's name at the hearth ("Ylvas flöte").
- Not wired yet: the blue vein echo at the crypt door, and the first equipment action (needs a starter piece to give).

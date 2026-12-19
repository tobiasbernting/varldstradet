# v2: paintings the game still needs

v2 never draws pixel art. When something has no painting, the game draws a marked gap
(a dark plate with a dashed gold edge and a "?") and lists it here.
In the browser console, `varldstradetArt.missing()` gives the live list.

## Found by the scan (2026-12-19: town, Midgård, Jotunheim; re-run after #157: nothing missing in Midgård's village and meadows)

| Kind | Id | Where | Note |
|---|---|---|---|
| ~~ground~~ | ~~`bifrost`~~ | town (farm) | **done**: grounds.bifrost wired as three lanes from the centre 288 px |
| ~~critter~~ | ~~`sparrow`~~ | meadows | **done**: cast.sparrow wired 2026-12-19 (frames 0 idle, 1 peck, 6 hop, 2 7 3 4 flight) |
| ~~critter~~ | ~~`butterfly`~~ | by flowers | **done**: cast.butterfly wired with its four colour pairs |
| ~~ground~~ | ~~`rock`~~ | Draugkryptan (saga:draug) | **done**: grounds.draug_rock (d21e2dc) wired 2026-12-19 under the crypt resolver, one variant per 4 x 4 block (#169) |
| ~~prop~~ | ~~`kryptrot`, `icons.amulet_ylva`~~ | Midgård crypt door, Packning | **done**: wired 2026-12-19 (#158): the root stands at the left jamb for heroes with the splinter; the pendant is the item amulet_ylva |

## Known gaps not drawn in the world yet

- **Riders**: your riders.webp exists; wiring it to the mounts' saddle sockets is engine work for Opus, after the PoC (mounts come at level 20). Until then a rider shows a gap.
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
- `icons.ylva_portratt`, `byaldste_portratt`, `jagare_portratt`, `smed_portratt`: the talk sheet (all four done).
- `icons.svart_rotflisa`: the item the first quest gives (in the reward sheet and the bag).
- `icons.rott_flote`: by the hero's name at the hearth ("Ylvas flöte").
- Not wired yet: the blue vein echo at the crypt door, and the first equipment action (needs a starter piece to give).

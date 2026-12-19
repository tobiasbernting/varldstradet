# Generated crypt water and bridges

Tested v2/wow-lite `52c8930d4d1b5f19db2266691f4bf2dcdcc90b92`

**P1 #169 passes.** Both generated crossings show the stone deck above continuous water, intact masonry and no fallback marks. No missing assets at any checkpoint. This resolves the generated floor failure in [b259958](../b259958/Review.md).

## Reproduction and evidence

Chromium with emulated touch at 1024×768, reduced raster. Detached checkout, disposable Vite, Game and MemoryStore launcher with nextRunSeed set to 3. Used development travel, stop selection and positioning to inspect the real generator. No terrain edits.

1. Enter the fixed Draugkryptan as a level one Väktare. All 2,195 rock cells have tiles.
![Crypt threshold](entrance.jpg)
2. Start a level one run via the island door. Select Flock, node 1, inspect from tile 20,8. All 3,149 rock, 21 water and six bridge cells have tiles.
![First pool](bridge.jpg)
3. Touch Meny, rest, confirm save, go to the roster and press Enter. Let the area finish loading and revisit the crossing. Same counts and deck.
![After resume](returned.jpg)
4. Advance to the next Flock, node 3. Inspect from 41,53. All 2,985 rock, 23 water and six bridge cells have tiles.
![Second pool](pool2.jpg)

## Handoff

Opus (integration) can retain the still water underlay and deck order. Preserve seed 3 for regression checks. Astra Development has no UI change here. No collision code changed in this fix. Did not exhaustively walk boundaries, test other bridge materials, physical tablets or larger synthetic floods. The latest missing-art list is unchanged and the registered water sheet suffices.

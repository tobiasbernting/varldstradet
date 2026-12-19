# Painted assets for Opus · v2/wow-lite 360c211

Source list [missing-art.md](https://github.com/tobiasbernting/varldstradet/blob/360c211/illustrated/v2/missing-art.md). Assets live in the [shared index](../cast/sheets/index.json). The engine still needs bindings. Keep the published index. The adjacent playtest/rebuild.patch recovers this revision after the legacy rebuild.

## P0 · Ylva dialogue still shows pixel art

Player report on the current quest panel confirms the [earlier issue](playtest/Review.md#stage-the-first-conversation). Open Ylva as a level-one warrior. The large blue panel still shows a pixel figure, emoji, substantial blank space and a clipped second offer.

In packages/client/src/ui/painted.ts, npcPortraitUrl requests the bare NPC id and falls back to portraitUrl. The field uses PEOPLE_ART aliases in clientljs/src/illustrated/skin.ts. Resolve **ylva → icons.ylva_portratt** first in the UI with a square crop, then share the field alias lookup for other NPCs. Load the icon sheet with dialogue. Test both menus.ts conversation states and saga.ts. Keep the world actor ylva_havsdotter. Use a dark spruce panel, painted objective icons, one primary quest and a scrollable follow-up with a visible continuation cue. At 1024 × 768 and 1280 × 800 verify every action can be reached by touch and keyboard.

![Painted dialogue portrait](../cast/sheets/ylva_portratt.webp)

## Riders · reuse existing artwork

The unconditional p.riding gap in illustrated/skin.ts bypasses the five painted riders. Use riders[classId] with hird for the starter. Align its px,py to the current mount view’s sockets.saddle[frame], applying the same scale and left reflection to both. Test vaktare, helare, krigare, magiker and hird on sleipner, gullinbursti, havshast, jattehjort, fenrisulv_ridbar and lokeshast. Keep the seat attachment during gait transitions.

![Existing rider poses](../cast/sheets/riders.webp)

## Meadow wildlife

Use cast.sparrow and cast.butterfly, views.right.frames. The first four sparrow frames match ex.bird in critters.ts. For richer motion use 0 idle, 5 crouch, 6 hop, 1 peck and 2,7,3,4 in flight. Mirror for left. Butterfly 0 open and 1 folded work with the existing flap selector. Use 2,3,4,5 for a smoother loop. Draw around 10 and 6 world units wide respectively. Use the existing shadow and proximity behaviour. Preload before enabling the painted wildlife queue.

![Ground and flying sparrows, tortoiseshell](../cast/sheets/angsliv.webp)

## Bifröst · Tinget and the home island

Use grounds.bifrost, four opaque 384 × 384 variants with matching edges. Include ground:bifrost in the town and home preloads. Preserve the longitudinal gold braids by sampling the centre 288 pixels of each variant. For bridge lanes 0,1,2 read 96-pixel windows at 48,144,240 relative to the crop. Row is y modulo 4. For a renderer limited to whole cells, use columns 0–3 scaled across the three lanes. Keep the variant constant across a row. In town the left lane starts at x=31. Draw the rune strip continuously through the portal approach.

## Maps · 360c211 fixed plans

Use maps.farm for Tinget and strip the saga: prefix for maps.draug, frost, surt, hel, dvarg, orm, alv, fenrir and loke. Each has 64 × 64 tile bounds and 1024 × 1024 pixels. Tile centres are (x + 0.5, y + 0.5) times 16. The UI can keep its normalized marker math. Extend the current zone-only map selector in hearthhud.ts. Stream only the active sheet.

These illustrated diagrams use generateTown(7) and carve(DUNGEONS[id]) from the tested game. Room symbols describe rooms, not exact pickup coordinates. Gates mark boss rooms, blue portals mark starts. Mask unexplored rooms and keep live waypoints, goals and players above the map. Use only for matching fixed layouts. Regenerate if geometry changes. Do not apply to a procedural run or home island.

![Tinget](../cast/sheets/map_farm.webp)
![Draugkryptan](../cast/sheets/map_draug.webp)

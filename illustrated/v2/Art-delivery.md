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

## P0 · Krigo is empty-handed

Player screenshot shows Krigo, level-one Krigare, with two empty fists. The screenshot cannot establish inventory state. The 360c211 source has three relevant paths.

- Keep STARTER_WEAPON in shared/src/saga.ts authoritative. Väktare gets jarnsvard, Krigare jarnyxa, Helare and Magiker ekstav. Grant and equip exactly once before first spawn, including creation retries. Preserve earned weapons. On legacy login, ensureGear in sagasim.ts skips an empty slot if any bag weapon exists. Equip a compatible owned weapon or provide a bound class starter if none is usable. Prevent unequipping the final usable weapon without a replacement.
- The world renderer in clientljs/src/illustrated/skin.ts and the paintedGear helper in client/src/ui/painted.ts both exclude the starter by id. The idle art has empty hands. Include the starter in preloading and hand layers. Honour cosmetic weapon replacements, inspect strike frames for baked blades and avoid duplicates. The three existing equipment entries have grip sockets. Use the upright sword orientation. A UI icon alone does not satisfy this requirement.
- Test all four classes at level one on create, walk, attack, turn, reload, rest, upgrade and attempted removal. Check the equipped item and visible hand independently. A cosmetic may change presentation without altering the underlying weapon.

## Vid härden · modular appearance

![Four sample combinations](creation.jpg)

The new index.appearance section supplies four front-door costumes and interchangeable painted heads. Keep the saved appearance fields and starter shirt ids. All class, skin, hair, style and shirt choices are independent.

1. Draw classes[cls] on a common 620 × 880 canvas with its px,py at (310,213). For krigare, draw krigareArms.frames[skinIndex] at krigareArms.offset relative to the costume crop origin.
2. Select styles[hairStyle][direction] using down, right or up. Mirror the complete right composite for left. Draw skin[skinIndex], hair[hairIndex], shirt[shirtIndex] in that order. Align each px,py with (310,213). Indices use the appearance.skin and appearance.hair arrays and appearance.shirt keys in red, blue, green, yellow order. The shirt colour shows at the collar. Bald retains coloured brows.
3. Reuse the down composite in the roster, book and HUD. These are modular portraits. The full costumes are for creation. For animated play the three head angles are supplied separately. Fit to each pose with a neck attachment and mask the original hair, beard or hood first. Current head sockets were designed for hats. Verify all turns before enabling play overlays. Do not put an extra head over an unmasked sprite. Keep the pose test separate from the creation preview.
4. Lazy load the appearance sheets on entering customisation. Test four classes × five styles, the lightest and darkest tones, ponytail clearance, gear previews and the same saved combination after reconnect.

## Butterfly selector and follow-up UX

Read cast.butterfly.views.right.colours[colour][flap] as indices into that view’s frames using the game's four existing slots. Resolve each frame's own sheet. Kålfjäril, citronfjäril and blåvinge use compact vector-painted sprites for small sizes. Nässelfjäril uses the detailed original. All have open and folded wings.

![Additional butterfly pairs](../cast/sheets/fjarilar.webp)

Open the [adventure book and minimap handoff](book/README.md) for Krigo's quest log, equipped axe, painted dialogue, map toggle and test plan.

## 954ec30 · Village voices and the crypt clue

![Hallvard, Ulfhild and Ragnar](../cast/sheets/byportratt.webp)

Astra UI can extend PORTRAITS in hearthhud.ts with hallvard → byaldste_portratt, ulf → jagare_portratt and ragna → smed_portratt. Each crop is 384 square with Ylva’s alignment. Keep her existing portrait. Test the 168 px rendering with long names.

![Door root and net float pendant](../cast/sheets/krypttrad.webp)

- Opus can anchor cast.kryptrot to the left jamb of the Draugkryptan entrance when the splinter story is active. Draw as a non-interactive overlay, roughly two tiles high. Keep the entrance, collision and other cave mouths unchanged.
- Proposed icons.amulet_ylva is a class-neutral first equip lesson, **Ylvas halsband**. Offer once after helping with the nets, with Ta på and Lägg i packningen. Preserve the quest splinter, existing weapon and any equipped heirloom. Keep the hearth float as the memory of the rescue. Opus owns the item and grant, Astra UI owns the choice. This proposal has no live item yet.
- Keep the existing art catalogue. The rebuild recovery patch was tested against the isolated legacy builder. Integrate the sheets and index together.

## 4401a4b · Draugkryptan bedrock

[Observed entrance](playtest/4401a4b/Crypt.md) · tested engine 4401a4b7473a1b966d8a041121e7cb3c80a4aeae. Runtime reported ground rock in saga:draug after all requested sheets were ready. The existing cast.rock is a prop. Wall caps are transparent. Neither fills the surrounding mass.

![Four quiet slate variants](../cast/sheets/draug_rock.webp)

**Integration owner** — preload ground:draug_rock for Draugkryptan. In the draug branch of illustrated/skin.ts, assign rock cells a backing before resolveCrypt overlays and fillGaps. Use grounds.draug_rock.base and the existing world cutter. Select one stable variant v in 0…3 per four-by-four block using the dungeon seed and floor(x/4), floor(y/4). Read cast.world with key `ground:draug_rock:<v>:<cell>`, where cell = (y & 3) * 4 + (x & 3). Leave collision, walkable floors, moss and walls intact. Scope this alias to the crypt.

**Art verification** — four opaque 384 × 384 crops, 96 px per tile, 4 px wrapped gutters on the 784 × 784 lossless WebP. Upper-left light. All 16 ordered variant pairs matched pixel-for-pixel horizontally and vertically after decoding. Removing only the new entry restored the source index byte for byte. The isolated legacy update plus playtest/rebuild.patch reproduced the delivered index exactly. Keep the published terrain.webp, as the legacy tool also re-encodes it.

**Pending** — verify after engine integration. Walk both sides of the entrance, room edges and a generated stop. Require no repeated markers, no rock diagnostic on a fresh client, and no newly traversable cells.

## #154 · Krigare side strike · a709510

The right-facing krigare-side.webp frame 10 (zero based, 308 × 274) placed the grip on the bracer. Hand moves from [246,82] to [277,82] inside the fist. Left mirrors it. Take both sockets.json and sheets/index.json together. No new sheet or code. Keep the item grip and global offsets unchanged.

Verified the original crop and projected the new anchor in the client pose comparison for Järnyxa and Runsvärd. Isolated legacy build --update plus the existing recovery patch reproduced the new index byte for byte. Only this hand coordinate changed in the index. Runtime missing list empty and missing-art.md unchanged through 5b9ff15. Opus should check both directions after integration and address Ekstav attack tilt separately.

## Torun wardrobe rewards · #175 and #172

For v2/wow-lite 75f5fc804a50a21dd3a6129847439250ac574566. Delivered torun_rewards.webp with 24 directional crops. Resolve looks.shirt_vandrarmantel@CLASS and looks.shirt_ringbrynja@CLASS with vaktare, krigare, magiker or helare. Bare keys default to vaktare. Resolve the cosmetic shirt from outfit.shirt explicitly for both wardrobe and world. Use one at a time. Mirror right for left with the pivot. Draw the cloak at back behind the body for down and side, over the body for up. Draw mail at chest. Keep held gear in front. The cloak shows mainly at the edges from the front.

Checked original index preservation, alpha gutters, crop bounds, pivots, scale and isolated legacy rebuild plus recovery patch byte equality. Inspected offline class composites at idle, walk and strike. Pending integration and in-game verification on both surfaces after resume. These layers serve the current illustrated client.

# Vem är du? · Hearth and the world beyond

![Animated concept showing the hearth, Tinget vid Asken and Frostjättens borg beside a fixed roster](world-cycle.gif)

[Still reference](hearth-roster.png) · 18-second concept loop at 12 fps. Keep the wide rows from B and the last-run gear shown here. Only the scenery changes.

## Motion handoff

| Scene | Motion | World connection |
| --- | --- | --- |
| Vid härden | Flames bend, embers rise and snow passes the window next to the sleeping dog. | A quiet home before the journey. |
| Tinget vid Asken | Leaves fall past the glowing trunk and fireflies wander between the roots. | The village where the party meets. |
| Frostjättens borg | Snow crosses the towers at different speeds under a moving aurora. | A glimpse of the frost dungeon. |

- Start at the hearth. The preview gives each scene six seconds including a short fade through dark blue on the scenery side. Try 12–18 seconds per scene in play so children have time to look around. The diamonds show position. Keep the location caption in Swedish.
- Draw the backdrop on its own canvas behind the DOM, with a fixed pixel grid and nearest-neighbour scaling. Cache scenery and animate only local details. Keep particles clipped to the scene. The GIF is a review reference. Keep live player data, focus and hit areas independent of the animation.
- Follow [calm screen](../../packages/client/src/a11y.ts) and [effects preferences](../../packages/client/src/fxprefs.ts). Calm freezes a fully lit scene and stops cycling. Reduced lowers particle counts. Off removes particles. Apply changes immediately, pause when hidden and stop drawing when the picker closes.
- Check a transition with a row focused and the list scrolled. Neither focus nor scroll position should move. Check calm mode during a fade and confirm the scene never stays dark.

## Visual direction

The room uses flat blocks of colour, a single shield, a moonlit window and a sleeping dog. Keep the warmest colours near the fire. Leave the blue roster quiet so the sprites and names stand out. The gold edge marks the remembered player. Give keyboard focus its own outline.

The mockup uses the game's drawCharacter and lookIcon with sample outfits and weapons. The lettering uses Pixelify Sans and Alegreya as visual references. Keep text live and scenery separate. Use the existing Swedish strings and CLASSES[cls].name.

## Last played class and full gear

- In [runsim.ts](../../packages/shared/src/runsim.ts), bring covers the starting party and first-time late joins. Save a per-human snapshot there after admission. Include class, class clothes, all worn looks with tier and colourway, and visible gear IDs (weapon, offhand and amulet). Copy nested values so later wardrobe edits cannot rewrite history. Never update on a class preview, rejected start or reconnect.
- Persist the snapshot with the player. Add an optional preview to [PlayerSummary](../../packages/shared/src/protocol.ts) and return only display data from [playerSummaries](../../packages/server/src/game.ts). The existing outfit can change in town. Neither the currently selected class nor the last class dressed in the wardrobe proves what was played. Without history, show the current portrait and omit the class line.
- In [Picker.renderList](../../packages/client/src/ui/picker.ts), compose the full 16×32 front-facing frame. [lookOf](../../packages/art/src/characters.ts) skips weapons. Add the weapon separately at the hand. Follow [the game view](../../packages/clientljs/src/view.ts) for equipped item fallbacks and cosmetic overrides. Avoid drawing an offhand twice. Leave headroom for hats and space beside the sprite for weapons.
- Keep the entire row actionable, including name and sprite. Preserve canCreate, settings, loading, retry and access handling. Scroll only the roster for larger families. On narrow screens reduce the room to a header and let rows fill the width.

## Acceptance checks for implementation

1. Start as a geared Magiker, change class and clothes in town, then reload. The picker still shows the Magiker and original gear. Join a run as Väktare and verify the preview changes and survives a server restart.
2. Check all four classes with tall hats, bare slots, ordinary gear and cosmetic overrides. Verify the weapons stay clear of faces.
3. Check old saves, no profiles, eight profiles, 16-character names, creation disabled, touch and keyboard at tablet and portrait widths.

## Earlier explorations

[A · Fjord](a-fjord.png) · [B · Original Hearth](b-hearth.png) · [C · Aurora](c-aurora.png)

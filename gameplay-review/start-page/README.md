# Vem är du? · Hearth and the world beyond

![Animated concept showing the hearth, Tinget vid Asken and Frostjättens borg beside a fixed roster](world-cycle.gif)

[Still reference](hearth-roster.png) · 18-second concept loop at 12 fps. Keep the wide rows from B and the last-run gear shown here. Only the scenery changes.

## Approved design and responsive layout

Use the animated Hearth concept above as the visual reference for every screen size. The earlier explorations are archived. Preserve the three scenes in order, Swedish title, location caption and three diamonds. Keep the dark blue stitched panel, “Vem är du?”, gold remembered-player edge and a single column of wide rows. Each row has a full geared sprite with weapon, name above class and a right arrow. One activation enters the game. Keep “Ny spelare” when permitted and “Inställningar” below the list.

### Layout by available space

Measure the picker after safe-area padding in CSS pixels. Respond to window size and text scaling, including tablet split view. These are starting dimensions for implementation. Use the reference proportions and content fit to tune them.

| View | Layout | What to preserve |
| --- | --- | --- |
| Landscape tablet, 1024×768 or 1180×820 | Match the reference split of about 45% scenery on the left and 55% roster area on the right. | At default text size, show four example players plus both actions without scrolling. Keep the title above the focal point and the caption below it. |
| Laptop and desktop, 1280×720 to 1920×1080 | Keep the split. Cap row width near 680px and centre the rows, heading and actions together in the panel. Extend scenery and timber at the sides on wider displays. | Keep sprites proportional and the list easy to scan. Use extra height for additional players. |
| Portrait tablet, 768×1024 or 820×1180 | Stack a scenic header about 30% of the available height above the full-width roster. Recompose the title beside the scene focal point with the caption and diamonds below. | Keep the fire and dog, glowing trunk or castle gate visible in the respective scenes. Preserve the same row anatomy and selection flow. |
| Narrow window or split view, 480×800 | Use the stacked layout whenever the view is taller than wide or the panel would have less than 440px. Compact the header and let footer actions wrap. | Allow names to wrap and rows to grow. Preserve the whole character and weapon. Avoid horizontal scrolling. |

### Implementation details

- Scope layout changes in [style.css](../../packages/client/src/style.css) to the roster state of [Picker](../../packages/client/src/ui/picker.ts). Keep the creator independently scrollable. Use a grid with heading, a minmax(0, 1fr) list and actions. Only the list scrolls normally. If zoom or a very short window leaves less than one row, collapse decorative space first, then allow the whole picker to scroll so every control is reachable.
- Honour [text scale and the 48px tap minimum](../../packages/client/src/a11y.css), high contrast and safe-area insets. Keep live labels readable at 200% browser zoom. Reserve sprite and arrow space before measuring the name. Never stretch the artwork or crop hats and weapons.
- Touch drag scrolls without picking. Tap, mouse click, Enter, Space and [gamepad](../../packages/client/src/ui/gamepad.ts) activation choose once. Keep focus distinct from the remembered player. Scroll the focused row into view. Preserve player identity, focus and scroll anchor through rotation, resizing and scene changes.
- Resize only the scenery canvas when the panel changes size. Reframe the artwork and update particle bounds without restarting the cycle or creating a second animation loop. Keep the canvas outside the input and focus paths.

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
- Keep the entire row actionable, including name and sprite. Preserve canCreate, settings, loading, retry and access handling. Scroll only the roster for larger families.

## Acceptance checks for implementation

1. Start as a geared Magiker, change class and clothes in town, then reload. The picker still shows the Magiker and original gear. Join a run as Väktare and verify the preview changes and survives a server restart.
2. Check all four classes with tall hats, bare slots, ordinary gear and cosmetic overrides. Verify the weapons stay clear of faces.
3. Check old saves, no profiles, eight profiles, 16-character names, creation disabled, touch and keyboard at tablet and portrait widths.

4. Capture the implemented picker at each layout above with the same four sample profiles. Compare 1024×768 side by side with the approved animation. Check the split, sprite scale, class labels, gold edge and footer. Include all three scenes and a transition in the review. Record any deliberate deviations.
5. Rotate a tablet mid-scroll, resize a desktop window through the layout switch and test 200% zoom plus the largest in-game text. Verify every player and both available actions remain reachable, with no overlapping controls, clipped gear or accidental picks. Check touch on a tablet and mouse, keyboard and gamepad on a computer.

## Earlier explorations

[A · Fjord](a-fjord.png) · [B · Original Hearth](b-hearth.png) · [C · Aurora](c-aurora.png)

# Vem är du?

Choose A, B or C in the PR before implementation. These 4:3 illustrations show the same four example profiles with Alva remembered. The roster comes from the server and can exceed four players.

## A · Fjord

Large portraits help early readers find their character. Keep the sky clear behind the title and use the carved frames to separate the players from the scenery. Wrap the grid to two columns on narrow screens and scroll the roster vertically.

![Sunlit fjord and four oak portrait cards](a-fjord.png)

## B · Hearth

The wide rows leave the most room for names. Scroll the list inside the woven panel. On narrow screens, move the title above the list and crop the hearth to a header strip.

![A firelit longhouse beside a woven roster](b-hearth.png)

## C · Aurora

The characters stand together in the world. Make each sprite, stone and nameplate one button. Center short rosters and add visible paging controls when the pier fills. Keep the current focus in view.

![Four characters on rune stones under the northern lights](c-aurora.png)

## Implementation handoff

- Start in [Picker.renderList](../../packages/client/src/ui/picker.ts) and scope styles to the [picker](../../packages/client/src/style.css). Keep the creator and access flow intact.
- Treat the PNGs as visual references. Draw scenery and ornaments separately. Use portraitUrl with actual appearance and outfit, live names and [Swedish strings](../../packages/shared/src/sv.ts). Keep the title accessible.
- Gold marks rememberedPlayer() when present. Give keyboard focus a separate visible outline. Activate onPick(id) directly on tap or keyboard activation.
- Show Ny spelare only when canCreate permits it. Keep Inställningar reachable even with no profiles. Preserve loading, retry and gate behavior.
- Check empty, one, four and eight profiles, 16-character names, creation disabled and returning from the creator. Verify touch and keyboard at 1024×768, wide desktop and narrow portrait widths.

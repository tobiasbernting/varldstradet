# Starter weapons · Partial desktop verification

Tested `v2/wow-lite` at `75f5fc804a50a21dd3a6129847439250ac574566` in Chromium using the isolated Astra integrated server fixture with disposable state. This is a targeted regression check for [#154](https://github.com/tobiasbernting/varldstradet/issues/154). Keep the wider build in the verification queue.

## Observed

The desktop weapons spec passed. Create Liv as Magiker through the fixture API, play, hold D briefly, rest until Sparat., return to the roster, resume and inspect Packning → Byt utrustning. Ekstav remained equipped as expected. Side samples show a single held weapon across the four classes. The sheet reconstructs poses using runtime atlas and draw data. It is a diagnostic capture, separate from live combat.

![Four classes in side poses](poses.png)

## Remaining acceptance

- Integration · Check live grip and layering in both directions, including mirrored attacks, idle, movement and recovery. One weapon should follow the fist throughout. No new defect established here.
- Astra Development · Retain the desktop case and exercise the three touch profiles and weapon names after resume. Confirm reward navigation independently for #172.
- Art · Checked missing-art.md after the test. The root and pendant are registered. No runtime missing list was captured. Wardrobe layers for #175 are a separate delivery.

Touch, other playable changes, live combat, other classes’ persistence, dungeon navigation and multiplayer remain unverified in this run. No issue closes on this result.

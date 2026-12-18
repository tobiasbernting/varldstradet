# Vem är du? · implemented picker

The animated Hearth picker from the approved concept (PR 121), captured from the running client with four sample profiles
(Alva Magiker, Bo Väktare, Liv Helare, Ebbe Krigare; Alva remembered).

- [Side by side with the approved concept, 1024×768](compare-1024x768.png)
- [Fade from the hearth to Tinget vid Asken](transition-1024x768.png) (the scenery canvas at 13.5, 13.75, 14.0, 14.3 and 14.6 s)
- Each layout, with the hearth, Tinget vid Asken and Frostjättens borg, and one frame inside the fade:
  [1024×768](layout-1024x768.png) · [1180×820](layout-1180x820.png) · [1280×720](layout-1280x720.png) · [1920×1080](layout-1920x1080.png) ·
  [768×1024](layout-768x1024.png) · [820×1180](layout-820x1180.png) · [480×800](layout-480x800.png)

## Deliberate deviations

- Text uses the game's own font (Nunito) and Georgia for the title: Pixelify Sans and Alegreya were visual references and are not bundled.
- Each scene stays 14 s (the concept loop used 6 s), with a 0.7 s fade through dark blue at each end.
- The weapon is held in the hero's right hand (the viewer's left), as in the concept; the game world holds it on the other side.
  Equipped items lose their soft inventory glow here, which read as a square haze at this size.
- The scenery is drawn in code at a pixel size chosen so the focal art (fire and dog, glowing trunk, castle gate) always fits.

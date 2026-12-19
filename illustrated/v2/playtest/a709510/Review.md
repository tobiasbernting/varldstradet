# Starter weapons and side attacks

Tested v2/wow-lite `a709510d6aa5447024e1cb2a8ce977e74ff2df81`

**P1 #154 remains open for integration.** One weapon per sample. Walking faces are clear. At attack extension the Ekstav crown obscures both casters’ faces. Krigare holds both weapons behind the fist in the tested build.

## Reproduction

Separate pnpm illustrated checkout, disposable Chromium touch sessions. Create Magiker at 960 × 720 and Helare at 1024 × 768. Use development positioning near Ylva, hold each horizontal arrow, inspect the staff. Rest the Mage, return to roster, Enter to resume. Ekstav persisted. Walking shows the shaft, though the forward glove can still appear empty.

![Mage left](mageleft.jpg)
![Mage right](mageright.jpg)
![After resume](mageresume.jpg)
![Healer left](healerleft.jpg)
![Healer right](healerright.jpg)

Tap a beach crab from its left and use Solstråle. Combat worked. Foliage and spell effects obscure the live grip here (#171), so use the isolated poses for alignment.

![Live combat](cast.jpg)

## Renderer evidence

In the running browser, sample the loaded hero and gear draws for each class across four facings, idle/action and movement, ten times and two weapons. All 640 samples queued the expected sprite once with finite placement. That count does not test alignment.

The diagnostic canvas below uses the loaded hero frames and depth-sorted gear draws including angle. Rows are Väktare, Helare, Krigare and Magiker. Columns are front, walk left/right, strike left/right and Runsvärd right. Use walk .28, swing .15/.12 and .08 respectively. Compare [prior poses](../4401a4b/Weapons.md). The constant backward tilt carries the crown toward the eyes when the arm extends.

![Tested renderer poses](poses.jpg)

## Handoff and acceptance

Opus owns #154. Take [17ca07f](https://github.com/tobiasbernting/varldstradet/commit/17ca07f) including both socket source and index. Below is a diagnostic projection of the 31 crop-pixel change on frame 10, pending integration. Verify the axe and sword on the fist in both directions. Keep the hand pivot and ease Ekstav toward upright or slightly outward during extension. Verify both faces and visible grips through the entire swing, walk and return to idle with one weapon. Astra Development has no separate UI change.

![Projected Warrior correction](preview.jpg)

Runtime missing list empty. No new sheet request through 5b9ff15. Physical tablets, wardrobe preview, live Mage strike, Healer resume and fresh bag swaps were not covered. Earlier swap evidence is in the linked report.

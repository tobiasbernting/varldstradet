# Targeted verification · Midgård

[4401a4b7473a1b966d8a041121e7cb3c80a4aeae](https://github.com/tobiasbernting/varldstradet/commit/4401a4b7473a1b966d8a041121e7cb3c80a4aeae) · same playable build as [Runa’s review](Review.md). Fresh in-memory server from the separate pnpm illustrated checkout. Chromium, reduced raster scale, CSS viewport dimensions below. The screenshots show a test session. They do not establish device performance.

## #148 · P0 · Astra Development

**Confirmed.** Create Signe, a Magiker, on an 820 × 1180 touch viewport. Continue past rotation advice. Tap Lag, close it, tap Karta, close it and open Packning. Repeat after enabling left-handed controls in settings. All six panels opened independently. The centre and four inset points of all 13 tested controls reached the intended button in both layouts. This resolves the inconclusive portrait Lag result from Runa’s run.

![Family](portraitteam.jpg)

![Map](portraitmap.jpg)

![Bag](portraitbag.jpg)

![Mirrored controls](left.jpg)

![Family with mirrored controls](leftteam.jpg)

![Map with mirrored controls](leftmap.jpg)

![Bag with mirrored controls](leftbag.jpg)

Keep the separation in the world HUD. Tor opened chat by touch at 1024 × 768 without sending anything. Retest targeting tutorial suppression while a rescue is active. No change to the touch layout requested.

![Chat](chat.jpg)

## #150 · P1 · Astra Development

Create Magiker Signe on portrait touch, Väktare Sten on desktop and Helare Liv on landscape touch. Use ArrowLeft immediately after entry and open Meny. Compare with Krigare Runa from the original run and Tor on this server. No class selection tutorial should appear after creation. Each should have guidance toward Ylva and access to Hjälp in Meny. Keep the rescue-specific cue behind the accepted quest condition in hearthhud.ts. That timing was checked against the code and pre-acceptance HUD. Exact post-acceptance wording was not captured in this pass.

![Magiker](Signe.jpg)

![Optional help](Signemenu.jpg)

![Väktare](Sten.jpg)

![Väktare menu](Stenmenu.jpg)

![Helare](Liv.jpg)

![Helare menu](Livmenu.jpg)

**Passed.** All three moved from x 55.5 to 54.1 with the left arrow. Hjälp was present in all three menus. Combined with Runa’s earlier walk to Ylva, this covers all classes.

## #154 and #159 · Partial coverage

The class screenshots are idle samples. Verify attack and movement anchors for every weapon, change gear and resume before closing #154 (P1, integration). Tor and Sten shared Midgård. Sten’s desktop HUD showed the local hero card. Keep #159 (P2, Astra Development) open for dungeon party rows and the full multiplayer layout matrix. The village question marks in these captures remain tracked under #153.

## Design question · integration

Sten had 5 XP at (55.5, 55.5) before the first movement, with no accepted quest, during Tor’s rescue. In sagasim.ts, mobDown awards XP within ten tiles of the kill or to participants on the threat list. The starting position is about seven tiles from the net. This is consistent with nearby sharing. The exact XP event was not instrumented. If the design requires a first action before earning XP, compare a fresh idle client here and outside the radius while another hero defeats the crab. Preserve normal nearby helper credit. No confirmed regression in #155.

## #149 · P1 · Astra Development · Passed

Accept Krabban i nätet, fight the crab, hand in and move away from the net. Wait for rest, return to the roster and press Enter. Open Packning, select Svart rotflisa and scroll the item detail into view. Tor retained 45 XP, jarnyxa and one splinter. The slot and detail showed the icon. The loaded detail image had a natural sheet width of 416 px. Its clue read “Från Ylvas nät · Den blå ådern pekar mot Draugkryptan i nordväst.” Keep a scroll-to-detail step in the regression test. Selecting the first trail-piece can match the weapon instead.

![Selected splinter](detail.jpg)

## #156 · P1 · Astra Art · Passed

Runa’s original report covers all four painted speakers and their full names. For the remaining fallback case, temporarily omit smed_portratt from the loaded index in the disposable tab, approach Ragnar, open dialogue and restore the key. The walking painting rendered in a 168 × 168 CSS pixel image. No files changed in the game checkout.

![Ragnar fallback](fallback.jpg)

## #157 · P1 · Astra Art

Use the raven route near (32,116) to reach Tinget. Approach the centre of Bifröst at (32,39) and hold ArrowDown to row 41. The deck stayed continuous across the sampled rows. The runtime list returned {}. After streaming, both wing states for each of four colour slots and idle, peck, hop and flight selectors returned sprites. The first cold sample returned no sprites, consistent with the loading issue in #153. No duplicate art required.

![Bifröst](bridge.jpg)

![Walking the deck](deck.jpg)

## Method

The QA server allowed developer positioning for Tor’s NPC, combat, safe resting spot, area and bridge approaches. Quest acceptance and hand-in used the dialogue controls. Keyboard input drove combat, bridge movement and roster return. No XP, item or quest state was injected. Most HUD checks used fx=none. This run excludes hardware performance, physical tablets, remote networking and full-suite certification.

### Wildlife and art checks

With fx=critters and year=summer the meadow was dark and then rainy, so no wild flocks or butterflies appeared during the live samples. To separate spawn conditions from artwork, run a second Critters instance against a copy of the current meadow scene at (44,74), with daylight, summer sun, 900 updates of 0.05 s and a mover near a bird on update 400. The live painted selectors supplied 11 distinct non-shadow sprites to the sampled draw queue. Bird and butterfly positions changed across 142 and 3,507 distinct x values respectively. Keep #157 open until a fair-weather visual pass confirms motion in the actual meadow.

The final remote missing-art.md was unchanged. The engine index matches art b270a3a byte for byte. The prior 2,271 crop checks still apply. Art-delivery.md covers the maps, riders, appearance layers and crypt root. No new asset ID appeared in the runtime missing list. No new sheet needed.

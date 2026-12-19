# Midgård • Runa returns to the village

[Starter weapons and grip alignment](Weapons.md) · [Offline report](Weapons.html)

[Dag and Eira · crypt gaps, party rows and targeting](Crypt.md) · [Offline report](Crypt.html)

[Targeted follow-up · tablet controls, all classes, splinter, portraits and Bifröst](Retest.md) · [Offline follow-up](Retest.html)

[Integrated build 4401a4b7473a1b966d8a041121e7cb3c80a4aeae](https://github.com/tobiasbernting/varldstradet/commit/4401a4b7473a1b966d8a041121e7cb3c80a4aeae) · after 954ec30 · Chromium, local pnpm illustrated, disposable server memory. Art baseline 4cee0ef. All captures are game only. The main journey used actual controls. Developer teleport was enabled for separate fixtures.

## P1 · #153 · Opus · Return to Ready

**Observed twice.** Create a Krigare on a fresh 1024 × 768 touch client. Watch the village as the loading cover disappears. Ylva and Ulfhild show dashed question marks, then resolve without a reload. Rest after the hand-in, wait for Sparat., return to the roster and press Enter. The warm return also exposes unresolved sprites, including the area around the player. The live missing list was empty. A gap in loading or drawing can still be visible when every ID exists.

![First uncovered village](Runa.jpg)

![Same spawn after loading](initial.jpg)

![Return from the hearth](return.jpg)

**Trace points.** packages/clientljs/src/main.ts checks the area key and a 25 second ceiling. Inspect the timeout path and a return to the same area key. Compare skin.ts areaReady() with the first frame after atlas.flush() and onArt(). These are investigation leads.

**Fix and acceptance.** Record visible IDs, sheet decode and first draw against the frame that removes the cover. Include nearby NPCs, hero layers, quest props and the active net state. Hold the cover through the first complete frame. Bound the wait and offer a retry on an actual failure. Record cold, throttled and warm entry at play zoom. No marked gaps should appear in any uncovered frame. Test a failed sheet separately. The exact cause and failure path remain unverified.

## P1 · #155 · Opus · Rescue and credit

Start beside the road, approach Ylva by keyboard, accept Krabban i nätet, target the crab at her net, use Slå and combat keys 1 and 3, then return to Ylva. Combat gave 5 XP. Hand-in added 40 XP. After resting and entering via the roster, the character still had 45 XP, jarnyxa, mg_natet completed and one svart_rotflisa.

![Ylva and the rescue](ylva.jpg)

![Fight by the net](attack.jpg)

![Reward](reward.jpg)

A separate deterministic simulation extended the shared zones.test.ts encounter fixture. With the rescue active, a beach kill gave no rescue progress. A nearby companion received shared rescue credit and the distant player at the arrival point received neither progress nor XP. Add another eligible hero after the kill, clear the spawn, advance the simulation 21 seconds and defeat the replacement. The late hero earned rescue credit. The net kill left the beach counter at zero, then a beach kill advanced it to one. This exercised shared simulation with controlled positions and health. Network timing and older production saves remain outside this run.

## Controls and first steps

- **#148 · P0 · Astra Development.** On 1024 × 768 touch, tap Karta, close it, tap Lag, close it and then use Slå inside the encounter. The panels opened separately and the attack landed. Repeated both panels at 1280 × 800 touch. The centre and four inset points on each of 13 visible controls hit the expected targets at both widths and at 820 × 1180. Portrait Karta opened. The automated portrait Lag tap met a changing DOM, so its result is inconclusive. Retest with actual taps in portrait and left-handed layouts, including chat, Packning and target prompts.
- **#150 · P1 · Astra Development.** Runa could immediately move toward Ylva without dismissing Sigrun. Keep optional help in Meny and delay targeting instructions until combat. Retain the four-class acceptance check.
- **#154 · P1 · Opus.** The Krigare carried the axe at spawn and retained the equipped weapon across the return. Verify all four classes in motion, through attack poses and a gear change before signing off. Keep the slot interaction issue in #160.
- **#159 · P2 · Astra Development.** Verify only the local frame remains when several heroes share the village, then check real dungeon health rows in both handedness settings. A single readable hero card cannot establish this.

![Karta](tmap.jpg)

![Lag](tteam.jpg)

![Portrait map](tallmap.jpg)

## Art audit · Astra Art

The game and art branch have byte-identical index files. All 2,271 crop references checked against 101 sheets fit their image bounds. Latest missing-art.md and Art-delivery.md agree on the delivered wildlife, bridge, portraits and net states. The missing list returned an empty object in the village. Keep remaining wiring with Opus. Town uses maps.farm and the nine dungeon entries use short IDs such as draug. Riders and appearance layers are present. The optional lesson remains a design dependency in #158.

- **#157 · P1.** Four butterfly colour pairs, eight sparrow frames and four Bifröst variants resolve. Inspect moving wildlife in the meadow and walk all three bridge lanes in town before closing. No duplicate paint order.
- **#156 · P1.** The village talk sheet showed Ylva, Hallvard, Ulfhild and Ragnar in painted portraits with readable names. Developer warps were used for secondary NPC approaches. Keep fallback behaviour in the next pass.
- **#149 · P1 · Astra Development.** Packning showed the splinter in the slot on return. Verify the selected blue-vein clue at tablet height.

![Ragnar](ragna.jpg)

![Hallvard](facehallvard.jpg)

![Ulfhild](faceulf.jpg)

![Packning on return](bag.jpg)

## Test limits

Chromium used software rendering and emulated touch. No physical tablet, production account or persistent database was involved. Under concurrent browser and test load, a shared fight seed test timed out and passed on isolated retry with a longer limit. Frostjättens borg survivor cases exceeded their explicit 15 s limit even on a grouped retry. Recheck on an idle runner before treating this as a gameplay regression. No full-suite pass claimed.

## Follow-up observation for Opus · #155

During the later HUD and developer-positioned checks Runa reached 80 XP and level 2 without further manual attacks. The crab was fighting beside village NPCs. The inventory still held one splinter. This is separate from the verified one-time quest payout. On a fresh server, leave a returned hero near Ylva across two respawns with no input, then repeat away from the net. Record automatic targeting, aggro distance and kill XP before deciding whether a safe dialogue radius is needed. This is a balance question, not a confirmed duplicate reward.

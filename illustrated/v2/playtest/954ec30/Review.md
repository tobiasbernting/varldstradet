# Krigo and the torn net

**Keep this opening.** A child can see the problem, help someone and come back to a visible change. The strongest moment is the three fish in the repaired net. Give it a second of clear space before offering another job.

Tested Opus’s v2/wow-lite build `954ec30829e8576806ccdd97fe0e0f79e168f10c`. Fresh level-one Krigare, local illustrated server with in-memory saves, Chromium using Playwright touch emulation and keyboard. Started at 1280 × 800 and switched to 1024 × 768 before resting. No forced clicks, quest state edits or combat skips. Read client state to verify results. This covers one solo hero and one roster return. Physical tablet performance, other classes, multiplayer and server restarts remain untested.

## Getting to Ylva

![The opening help panel still sends Krigo to Sigrun for a class.](arrival.jpg)

Krigo has already chosen. Skip this panel on entry and put the revised help under Meny. Lead with movement. The targeting lesson currently lands before the conversation and covers the upper village.

![Cold entry after closing help. Grass is visible but some characters and props show question marks.](village.jpg)

![The same area resolves. One step north brings up Prata med Ylva.](near.jpg)

Keep the painted ground visible. Wait until the nearby cast and net are ready before exposing interactive scenery. Test on a throttled connection. These captures establish the order, not a hardware timing benchmark.

![The new painted portrait, brief request and clear choice are a major improvement.](offer.jpg)

## Finding and fighting the crab

![The tracker changes to 0/1. The crab is left of the torn net.](accepted.jpg)

I tapped the visible giant crab. The ring confirmed selection. Using skills from the starting position left Krigo standing still with “Inget monster inom räckhåll.” Give a specific cue such as **Gå närmare krabban** and point at the space beside the net. Save auto-movement for a separate design decision.

![Even this near the net, an attack can miss. The crab still has full health.](melee.jpg)

![Walking closer and using combat skills deals damage. The two bodies and labels overlap.](close.jpg)

The saved weapon was jarnyxa from first spawn. Krigo still looks empty-handed at rest. The starter exclusion in clientljs/src/illustrated/skin.ts warrants a visual check across every class.

![The kill gives 5 XP and the objective changes to hand-in.](win.jpg)

## The payoff

![I walked back and tapped Lämna in.](hand.jpg)

![The reward panel correctly paints Svart rotflisa and awards 40 XP.](reward.jpg)

The state showed 45 XP, one splinter and mg_natet in the completed list. Keep the clue about the crypt west of the village. Make the next immediate action explicit. “Ylva behöver också hjälp på stranden i norr” separates today's task from the mystery.

![The repaired net now holds fish. Krigo’s name covers some of the change.](mended.jpg)

![Talking again offers Krabbor i näten, requiring four crabs north of the village.](next.jpg)

The four-crab hunt was offered and left unaccepted. Code review found a risk worth testing. In shared/src/sagasim.ts, questCredit matches the species, and both quests use jattekrabba. Test a beach kill during the rescue and a plaza kill during the hunt. Neither alternate route was exercised here.

## Touch and return

![At 1024 × 768 the combat controls crowd Karta and Lag.](small.jpg)

At 1280 × 800 a real emulated tap on Karta timed out with the saga-bar six element intercepting it. At both sizes the centre-point hit test returned the combat bar. The failure concerns the HUD button. The reward panel’s separate map button was not tested.

![Rest reports Sparat and gives a next step.](rest.jpg)

![After Till mina hjältar and Enter to resume, temporary placeholders return.](resume.jpg)

![After loading, the fish and repaired net are still visible to the left of Ylva.](clear.jpg)

The return retained 45 XP, jarnyxa, one svart_rotflisa and completed mg_natet. The live missing list reported only sparrow and butterfly. The many temporary question marks need a loading investigation independent of those two IDs.

![Packning opens Ryggsäck. Tapping the magenta second slot confirms it is Svart rotflisa.](slot.jpg)

Use the same painted icon as the reward panel. Explain the blue vein in the item detail. The action “Håll Svart rotflisa” gives little guidance for a quest clue.

## Automated checks

The shared Vitest suites src/zones.test.ts and src/saga.test.ts passed 73 of 73 tests. The zone test sets the progress counter directly and verifies repeat hand-in pays once. The browser run above independently exercised the kill. The repeat payout assertion comes from the suite.

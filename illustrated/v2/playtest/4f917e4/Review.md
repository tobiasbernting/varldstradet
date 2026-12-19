# Dag and the tangled crab

[Engine 4f917e42fb2d0b670c16617e8d8e6cc011f52007](https://github.com/tobiasbernting/varldstradet/commit/4f917e42fb2d0b670c16617e8d8e6cc011f52007) · [Previous village review](../4401a4b/Review.md)

## Midgård at first light

**P1 · Integration · #153.** Create Dag, a Väktare, with a fresh browser profile. The loading screen covered the field during streaming. The first uncovered sample shows the plaza, painted people, trees, grass, net and crab. No dashed placeholder appeared in that sample. All 13 tested HUD targets passed centre and four inset hit checks. The slim gold progress bar keeps attention on a single task before the busy village appears.

![Cold loading cover](Dagcold.jpg)

![First uncovered village sample](Dag.jpg)

## Ylva's rescue

**Astra Development · #151, #165.** Talk to Ylva, accept Krabban i nätet and select the crab from four tiles east and two south. The painted portrait, one primary action and clearly separated reward match the dialogue direction. Dag saw “Gå närmare krabban.” Closing to one tile on each axis changed the instruction to “Tryck på krabban för att anfalla.”

![Ylva's offer](ylva.jpg)

![Accepted quest](taken.jpg)

![Distant target](range.jpg)

![In reach](close.jpg)

**Integration · #155 follow-up.** Stay beside the selected crab for 25 seconds without attacking. Dag stayed at zero earned XP and 0/1. After deliberate attack input he earned 5 XP and reached 1/1. Hand-in granted another 40 XP and a single svart_rotflisa. The mended net and fish were clear of Dag's nameplate. The next conversation offered further work. Keep the passive behaviour isolated to the rescue encounter. Retain a regression check covering the respawn interval.

![Ready for hand-in](victory.jpg)

![Clear view of the repaired net](mended.jpg)

## Campaign evidence

**Astra Development · #162.** All eight Midgård tests passed, including the 26-quest simulation through camp kills and drops. All ten zone tests passed, including idle versus intentional aggression, credit boundaries, respawn and the crypt entrance. Reproduce from packages/shared with `pnpm exec vitest run src/content/midgard src/zones.test.ts --maxWorkers=1 --minWorkers=1`. The full chain was simulated. Browser coverage focused on the first rescue.

## What survived the hearth

**Astra Development · #167, #166.** Take Krabbor i näten, rest until Sparat., open the roster and press Enter on Dag. The roster showed Ylvas flöte and 0/4. The returned field retained 45 XP, the 0/4 hunt, one splinter and jarnsvard. Packning listed Järnsvärd and empty optional slots. The village remained painted in the resumed sample.

![Dag at the hearth](roster.jpg)

![Return to the hunt](return.jpg)

![Packning with the starter sword](bag.jpg)

## Desktop recovery

**Integration · P1 · #153.** At 1280 × 800, create Vidar as Krigare. After the page modules load, intercept requests for midgard_ground.webp. Five requests were blocked by the time the recovery options appeared. Preserve both choices and ensure retry restores a painted world without starting a second character. For regression automation, intercept the image only. Intercepting Vite's import module too prevented the test harness from reaching creation in an earlier attempt.

![Loading recovery options](retry.jpg)

Once image requests were allowed, clicking Försök igen restored the village on the same Vidar save with jarnyxa equipped. The two disposable desktop characters briefly occupied the same spawn. The overlap in this image is unrelated to the load test. The optional Spela ändå path and frame-by-frame video were outside this pass.

![Successful retry](restored.jpg)

## Scope and handoff

- Detached build, pnpm illustrated, disposable in-memory saves, Chromium. Dag used emulated touch at 1024 × 768 with 0.7 raster scale. Developer travel shortened walks to the NPC and target. The harness invoked some menu handlers directly. Targeting, conversations, attack, reward dismissal and item selection used touch input. Combat also used keyboard shortcuts. Enter resumed the save.
- **Integration** should keep the first visible village fully painted after roster re-entry. Preserve #154 for visual grip alignment. An equipped item in server state proves ownership only.
- **Astra Development** should retain the loading wait and mandatory weapon checks in #160 when integrating. The unmodified suite at this SHA still expects a removable weapon. Verify swaps with a spare weapon and confirm empty optional slots remain legal. Keep the party targeting fix in #159 separate.
- Physical devices, production persistence, multiplayer credit in a live party, raids and battle balance across the full campaign remain untested here.

## Krigo on desktop

At 1280 × 800 a separate Chromium journey used the integrated browser test copied outside the checkout. It connected to the running disposable server, waited for the loading cover, increased timeouts and captured equipment instead of trying to remove and re-equip the required axe. These are harness adjustments only. Do not treat this as a green run of the original test.

- **#168** Lag listed the active hero, two offline heroes and guidance tied to the current objective. Live coordination with a second player remains unverified.
- **#160 / #166** The axe still offered Ta av. Keep #160 open until the existing source change reaches the engine branch. No second ticket is needed.
- **#163 / #164** With the minimap hidden, J opened the log. The tracked rescue passed the existing desktop book image comparison. Karta marked the objective and Escape returned to the tracked entry.

![Family panel](family.png)

![Required axe still offers removal](weapon.png)

![Quest destination from the book](goal.png)

Krigo walked to the giver and target using keyboard movement, selected the crab with the mouse and fought with class shortcuts. The journey checked 5 XP on victory, 45 XP at hand-in, exactly one splinter and a mended net. In this closer approach the name and health plate cleared the repair as the reward closed.

![Repair beside Krigo](krigo.png)

Krigo accepted both follow-ups, tracked the claws, inspected the other quest and filtered completed entries. After resting and resuming, the claw objective was still pinned and the minimap was still hidden. The saved quest and reward state matched.

![Krigo after resuming](resume.png)

The adjusted desktop run passed in 5.4 minutes. N restored the minimap and M toggled Karta. A fresh healer, Ljusglimt, started with ekstav, zero XP, no quests and no splinter. Switching back restored Krigo's saved state. No page errors were reported.

## Art audit

Rechecked [missing-art.md](https://github.com/tobiasbernting/varldstradet/blob/4f917e4/illustrated/v2/missing-art.md) against [Art delivery](../../Art-delivery.md) and the index at 43d2e94. Dag and Vidar returned empty runtime missing lists in sampled scenes. All explicit sheet rectangles checked across 102 images were within bounds. The four portraits, net states, splinter, float, Bifröst, wildlife, riders, appearance layers, town and nine dungeon maps are present. The crypt root and bedrock have existing handoffs. No new painting request was identified. Verify #169 after integration.

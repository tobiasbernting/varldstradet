# Draugkryptan • ground and party frames

[4401a4b7473a1b966d8a041121e7cb3c80a4aeae](https://github.com/tobiasbernting/varldstradet/commit/4401a4b7473a1b966d8a041121e7cb3c80a4aeae) · targeted follow-up to [the tablet retest](Retest.md). The tested engine head is unchanged. Chromium, pnpm illustrated in a separate checkout, fresh MemoryStore, touch emulation, summer preview with critters, 0.7 raster scale. Dag is a new Väktare. Eira is a second live Helare connected through the local game API and WebSocket. Developer positioning provided NPC access and dungeon entry. The captures below are from the unmodified game.

## P1 · Integration · Persistent rock gaps

Enter Draugkryptan using the developer dungeon fixture, wait for areaReady() and inspect the entrance in portrait and landscape. Large stretches of surrounding rock still show gold question marks. The live list reports `ground: rock @ saga:draug`. The 64 × 64 area contains 2,195 rock cells. This persists with the area ready. Track separately from #153.

![Entrance after loading](cryptCheck.jpg)

**Implementation.** In packages/clientljs/src/illustrated/skin.ts the draug branch only assigns crypt and floor_stone ground returned by resolveCrypt. Every unassigned cell reaches fillGaps. Preload ground:draug_rock and paint the rock backing before overlaying walls and decorations. Keep rock impassable. Preserve collision, lighting and the contrast between the playable floor and the surrounding mass. Do not stretch cast.rock, which is a freestanding prop. See [Art delivery](../../Art-delivery.md) for crop indexing.

**Acceptance.** Re-enter on a fresh client and after return. Check the entrance, edges, rooms and generated stops at play zoom. Require all rock cells covered, no seams or markers and no rock in a fresh runtime scan. Keep the diagnostic enabled for real gaps.

## P2 · Astra Development · #159 fails in the crypt

Join the same Midgård with two connected heroes. Only Dag's card is visible on his client. Then enter saga:draug with both. In left-handed portrait (820 × 1180) Eira’s row starts at (5,8), size 91 × 48. In landscape (1280 × 800) it starts at (8,8), size 109 × 51. Both centre hit tests miss the row. At (61,32) in landscape the top hit is the player plate above Eira’s HP. The underlying local party row has zero size as intended.

![Left-handed portrait](duoTall.jpg)

![Landscape](duoWide.jpg)

**Fix and acceptance.** Place the party list below the measured bottom of the hero plate plus a small gap, including after orientation or HUD scale changes. Keep only the local card in Midgård. In dungeons check two and four players, each visible name and HP value, and tap the middle of each remote row to target the right hero. Preserve access to the tracker and menu.

## P0 · Astra Development · #148 passes

Accept Krabban i nätet at 1024 × 768. The targeting tip appears while the counter reads 0/1. Use real touch taps on Karta, Lag and Packning, closing each before the next. The prompt disappears over each panel and returns on dismissal. The previous two reports cover Slå, chat, both handedness settings and portrait taps. Preserve all three panel cases in the browser test.

![Before opening a panel](target.jpg)

![Karta](activeMap.jpg)

![Lag](activeParty.jpg)

![Packning](activeBag.jpg)

## P1 · Integration · #154 partial

Rest, wait for Sparat., return to the roster and press Enter. Dag retained jarnsvard and rescue progress 0/1. A separate renderer probe used copies of Dag’s state with each class, its starter and a replacement weapon. For four directions, walk, idle and nine attack times, the actual cast.hero and skin.gear functions queued exactly one expected weapon with finite coordinates in all 640 samples after resume. This checks the renderer only. Live swaps, mandatory removal feedback, all-class resume and visual alignment through each pose remain open.

![Dag returns](dagback.jpg)

## P1 · Astra Art · #157

Summer daylight samples in Midgård showed moving butterfly positions, all four colour IDs and a three-sparrow flock. The earlier test covered Bifröst. The village scan returned {} before entering the crypt. No drawn frames were edited for this report.

![Daylight field](field.jpg)

![Village wildlife](sunny2.jpg)

Excluded physical hardware, production saves, full dungeon completion and combat balance.

### Follow-up in daylight

After returning from Draugkryptan, the live summer scene reached cloudy daylight. Six butterflies and two sparrows were active at the first sample. The two birds changed from grounded to flying on approach. All four butterfly pairs and the four sampled bird states returned painted sprites. The diagnostic list retained only the prior crypt rock entry. This completes #157 with the earlier Bifröst walk. [Bedrock delivery d21e2dc](https://github.com/tobiasbernting/varldstradet/commit/d21e2dc401af6b6ec8b128c15243f14407889a1e) remains to be integrated and tested in game.

![Before approach](flock.jpg)

![Approach](birds.jpg)

![After approach](takeoff.jpg)

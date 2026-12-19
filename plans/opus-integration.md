# Opus · integration log (v2/wow-lite)

Source of truth: GitHub Issues (ownership labels `integration` (was `opus`), `astra-dev`, `astra-art`; workflow `ready`, `in-progress`, `awaiting-merge`, `ready-for-test`, `blocked`).
Checked hourly by a scheduled task (the environment's minimum; 15 min was asked) and between Opus's own work steps.

## Latest integrated heads

| Branch | SHA | When |
| --- | --- | --- |
| astra/ui-content | 8829843 | 2026-12-19 (run 4) |
| art/v2-world | 5697cb9 | 2026-12-19 (run 4) |

## Run 4 · 2026-12-19 14:10 (playtests 52c8930, 79aa7f6, a709510)

| Issue | Owner | Status | What |
| --- | --- | --- | --- |
| #154 | integration | ready-for-test | merged Astra Dev c727106 (staff turns outward as the fist extends) and the warrior hand socket 17ca07f/0ce5c98; weapons.spec 4/4 |
| #164 | astra-dev | ready-for-test | merged a29dfc2 (Midgård objectives point to the west pass from Jotunheim) |
| #170 | integration | ready-for-test | acceptance corrected per camp level; boundary tests 6 vs 2 (noticed at 2 tiles, 3 XP) and 7 vs 2 (grey) |
| #171 | integration | ready-for-test | no tree on a camp or within the 2 x 5 tiles south of it (crowns reach up), both realms; test. Astra Dev's 6b48a2b also fades crowns over the hero and beach crabs: both kept |
| #158 | integration | ready-for-test | Astra Dev built it in parallel (d313d22): Ylva keeps the pendant until the hero picks Ta på / Lägg i packningen at her (`{t:'saga',a:'pendant',choice}` → claimPendant, once via found), the root is drawn on the crypt gate's left jamb. Kept hers; Opus's duplicate (quest gift into the bag, standing root) removed |
| #172 | integration | ready-for-test | merged Astra Dev ce95fcc: earned cloaks and mail shown in Garderoben with a link from the reward |

## Run 2 · 2026-12-19 (playtest 4401a4b)

| Issue | Owner | Status | What |
| --- | --- | --- | --- |
| #153 | integration | ready-for-test | veil goes up the moment an area is drawn without the paintings around the hero (cold entry, return from the roster, any re-entry, not keyed by area); lifts only after the area was drawn again with them, one frame later; after 25 s or a failed load it offers "Försök igen" / "Spela ändå". Nearby set = ground, cliffs, passes, props, people and the realm's monster camps within ~16 x 11 tiles; realm props use their own realm's sheets (`id@biome`); the rest streams in behind |
| #155 | integration | ready-for-test (follow-up) | the net's crab is passive (tangled): it never pulls a hero by sight, so idling by Ylva earns nothing; a blow wakes it |
| #151 #152 #162–#168 | astra-dev | ready-for-test | a164c7b merged (2a1d350 class dialogue / net reveal / family guidance, 83971e2 campaign test, e613c05 browser suite) |
| #160 | astra-dev | ready-for-test | 402e4e9 merged: Utrustning hides Ta av for a classed hero's weapon; journeys wait for the veil |
| #159 | astra-dev | ready-for-test | ed18e2b merged: dungeon party rows sit below the hero card; party.spec passes in all 4 layouts (and with ASTRA_INTEGRATED=1) |
| #154 | integration | ready-for-test | run 3: a long staff seen from the side stays in the hand, in front of the body, leant back 0.62 rad about its grip (grip kept on the socket); the ±4 back shift is gone |
| #170 | integration | ready-for-test | open-world monster levels: camps carry a level (Midgård 1–5, Jotunheim 5–10); XP ×(1+0.1·diff) in [0.5,1.5], grey (≤ −5) gives 0 and never aggroes; aggro range ±0.5 tile per level; `AnimalState.level` for the UI |
| #169 | integration | ready-for-test | Draugkryptan bedrock (d21e2dc): rock cells get ground:draug_rock, one variant per 4 x 4 block by the stop's seed, under the resolver's walls; collision untouched. After Astra's b259958 playtest: generated stops' water gets ground:water (still frame 0) and bridge cells show what they cross with the crossing deck laid over (shared with the kits) |
| #158 | integration | blocked | design decision |

Tests (run 4): shared 1141/1141, client 134, server 54, typecheck clean, tests/astra weapons.spec 4/4.

Tests (run 2): client 133, server 54, zones 10 (new passive-crab test), typecheck clean, shared 1135/1135 (full). tests/astra (bbc09c1 suite on the combined code): all 4 projects pass (10.0 min). Cold entry here ~11–14 s to a complete village (software rendering, 18 of 27 sheets); return from the roster shows no gap frame.

## Run 1 · 2026-12-19 (playtest 954ec30) · published 40b000b

| Issue | Owner | Status | What |
| --- | --- | --- | --- |
| #148 | astra-dev | ready-for-test | Astra's dock and touch areas (d866c91) merged |
| #149 | astra-dev | ready-for-test | painted Svart rotflisa in Packning after resume (d866c91) merged |
| #150 | astra-dev | ready-for-test | no Sigrun class tutorial; help in Meny (d866c91) merged |
| #153 | opus | ready-for-test | loading veil over the world until the area's paintings are cut (25 s cap); a failed sheet is retried (up to 5 times) |
| #154 | opus | ready-for-test | every equipped weapon is layered, the class starter too (heroes are painted empty-handed); ensureGear equips once; the weapon slot can't be emptied |
| #155 | opus | ready-for-test | SagaQuest `at` / `away` circles (mg_natet only at the net, mg_krabbor only away from it); realm kills credit only fighters on the threat list or heroes within 10 tiles; the net's crab returns in 20 s |
| #156 | astra-art | ready-for-test | three dialogue portraits (1a3db4d) + UI mapping (d866c91) merged |
| #157 | astra-art | ready-for-test | sparrows, butterflies (four colours) and the Bifröst deck wired; missing scan clean in the village |
| #158 | opus | blocked | crypt root and pendant: waiting for the design decision |

Also: art validator (packages/art-illustrated cast.test.ts) now knows the v2 ids; it was red on v2/wow-lite since the v2 art landed.

## Tests (run 1)

shared 1131/1131 (full), client 133, server 54 (incl. new starter-weapon test), art-illustrated 9, zones/content 16 incl. new credit test; `pnpm -r typecheck` clean. Browser smoke: Krigare created, veil lifted after ~18 s on a cold local start, axe in hand, painted sparrows in the meadow, live missing list empty.

## Ready for independent playtest

The first journey end to end with each class; a second hero arriving while the net's crab is down; resume after rest (veil, then the village, no question marks).

## Known limitations

- The veil waits for the whole area's sheets (~18 s cold locally); a smarter "visible set first" is next.
- Riders on mounts still draw a gap (after the PoC).
- Open-world groups don't exist yet: realm party frames list only you.

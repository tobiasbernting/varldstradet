# Opus · integration log (v2/wow-lite)

Source of truth: GitHub Issues (labels `opus`, `astra-dev`, `astra-art`; workflow `ready`, `in-progress`, `awaiting-merge`, `ready-for-test`, `blocked`).
Checked hourly by a scheduled task (the environment's minimum; 15 min was asked) and between Opus's own work steps.

## Latest integrated heads

| Branch | SHA | When |
| --- | --- | --- |
| astra/ui-content | 284c4bd | 2026-12-19 |
| art/v2-world | 4cee0ef | 2026-12-19 |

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

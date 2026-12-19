# Astra Development findings

Latest reviewed art head and report commit [4cee0ef](https://github.com/tobiasbernting/varldstradet/commit/4cee0ef71dd666890578b9787d2e343848753852). The [Krigo report](https://github.com/tobiasbernting/varldstradet/blob/4cee0ef/illustrated/v2/playtest/954ec30/README.md) tested Opus build 954ec30 and supersedes the earlier 360c211 dock observations. Art delivery 1a3db4d was reviewed separately. See [integration notes](astra-integration.md) for branch dependencies and smoke steps.

| Report SHA | Priority | Finding | Status | Implementation SHA | Test evidence | Outstanding dependency |
| --- | --- | --- | --- | --- | --- | --- |
| 954ec30 | P0 | Separate combat, Karta, Lag, chat and Packning. Keep targeting prompts out of overlays. | Implemented | d866c91 | Confirmed original tap at 1143,745 hit the spell bar. Found a second overlap with the explanation button and joystick interception. Four layouts now pass dock and spell hit checks. Real taps open both panels. | Check physical tablet and left-handed mode independently. |
| 954ec30 | P1 | Show Svart rotflisa in Packning, including its selected detail, after return. | Implemented | d866c91 | Both views use icons.svart_rotflisa and the detail links the blue vein to Draugkryptan. | Browser return check in progress. |
| 954ec30 | P1 | Move help to Meny, remove outdated class selection, teach movement first. | Implemented | d866c91 | All four classes reach Ylva without a help dismissal. Targeting cue waits for the rescue. | None |
| 954ec30 | P1 | Explain range and show the net after turn-in. | In verification | d866c91, 2a1d350 | Krigo selected the crab and reached combat. Ranged guidance checks sight as well as range. | Nameplates and the contextual button now hide for 1.8 seconds after the reward closes. Check final placement on the integrated terrain. |
| 954ec30 | P1 | Resolve three new portraits. | Wired | d866c91 | Ylva verified at 168 px. Other villagers retain painted actor fallbacks. | Opus to integrate 1a3db4d with its index. Check the three crops then. |
| 954ec30 | P1 | Exercise rescue, 5 + 40 XP, single splinter, net, next offers and return. | In verification | e809ba1, abeb50d | All 26 simulated hand-ins pay once. Actual 1024 and portrait journeys pass acceptance, pin, rest and reconnect. | Combat journeys in progress. |
| 954ec30 | P1 | Question marks at spawn or resume, starter weapon missing in hand, species-only rescue credit and shared respawn. | Referred to Opus | d866c91 for gear UI only | Reproduced placeholders on tablet. Starter weapon present in the equipped slot. | Opus owns renderer readiness, weapon anchors and server credit. |
| 954ec30 | P2 | Optional Ylva pendant and crypt root. | Proposal only | — | No live item exists. | Opus owns grant and rendering. Keep the clue and hearth float distinct. |

The report did not assign a priority to the portrait mappings, regression extension or optional pendant. Their priorities above reflect development triage. The art branch remains the source for creative decisions and independent reviews.

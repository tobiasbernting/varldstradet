# 1 · First adventure

[Roadmap](../PLAN.md) · [Baseline and screenshots](../GAMEPLAY-MAP.md)

## 1.1 Make difficulty a deliberate choice

The clumsy bot won 18/18 matched runs on Lätt and 1/18 on Medel. The [arch](../packages/client/src/ui/run.ts) currently selects Medel.

- [x] Preselect Lätt for a new hero. Keep Mycket lätt adjacent and clearly identify it as the most forgiving option. Preserve the existing server fallback for omitted levels.
- [x] Remember the last deliberately started difficulty by hero. Recheck parent limits on open and launch. A temporary party cap must never overwrite a saved preference.
- [x] For a hero with only one available dungeon, show that dungeon and a “Visa hela sagan” disclosure. Keep party, difficulty and Start visible at 1024 × 768. Reserve space for [readiness](02-playing-together.md).
- [ ] Test fresh hero, returning hero, sibling switch, reduced cap and unlocked second chapter. Verify all five levels remain discoverable and a capped request still fails server-side.

> Implementation: Lätt is selected for new heroes, the starter’s launched difficulty is saved per hero, and a single available chapter has a disclosure. Viewport and family playtesting remain.

**Experiment after playtesting.** After a successful run, offer a one-tap difficulty suggestion with an explicit choice to stay. If families still struggle between Lätt and Medel, trial an optional assist separately. Compare warning duration alone, marked-area damage alone and both together using [the tuning harness](../packages/shared/src/runtune.ts). The combined 20% damage and 1.4× warning trial won 17/18 but took 26.5–34.2 minutes. Keep live Medel unchanged until families can identify warnings, recover and finish comfortably. Check party size and class separately.

## 1.2 Let players see the current objective

- [x] Coordinate [Hugin](../packages/client/src/ui/hugin.ts) with the existing [message lane](../packages/client/src/ui/lane.ts). Prioritize danger warnings, the active objective, rewards, then optional tips. Pause or dismiss stale advice when the stop changes.
- [x] Keep the first targeting cue until the player selects a target or dismisses it. Put meal details on the dish icon. Use touch prompts on tablets and current bindings elsewhere.
- [x] Scope completed lessons to the hero and class-specific lessons to hero plus class. Keep accessibility preferences device-wide. Let players replay lessons through help.
- [ ] Reproduce the [five-second screenshot](../gameplay-review/run-1024x768-run-hud.png) with companion, pet and dish. Verify no obscured text at default and largest text sizes. A sibling on the same tablet must see their own introduction.

Hugin waits for the message lane and dismisses advice when danger or a new stop takes precedence. Lesson history is scoped to the hero, and class-specific lessons to the hero and class; Help can reset those lessons. The target cue stays until selection or dismissal, and dish details are on the party-frame icon. The lane orders danger, objectives, rewards and tips, and temporarily yields lower-priority cards. The target cue follows input changes and is reset on hero, stop, phase or combat changes. The combined tablet review covered both text sizes and the meal card. Sibling switching, replay and transitions still need playtesting.

## 1.3 Make marking safe on either side of the screen

- [x] Share touch classification between [LittleJS](../packages/clientljs/src/view.ts) and the [joystick](../packages/client/src/ui/hud.ts). Use the configured hold threshold and track each pointer separately.
- [x] Give immediate visual feedback. Release before threshold selects once. Holding marks once and consumes the tap. Movement beyond tolerance or cancellation suppresses both and preserves joystick movement.
- [ ] Playtest on devices: at the 450 ms default, exercise 349, 400, 449, 450 and 451 ms presses. Repeat around every selectable threshold with either handedness and simultaneous movement. A mark must leave an idle group asleep. Mouse and gamepad behavior stays unchanged. Automated boundary and independent-pointer tests cover all configured thresholds; the simulation test checks an idle pack stays asleep.

## 1.4 Close the tablet audit findings

- [x] Check the four arch overlap flags by scrolling pets and classes behind the sticky controls. Verify hit targets at both boundaries. Fix clipping or pointer interception where reproduced.
- [x] Improve contrast of kennel help, loot names and “Ta på nu” to at least 4.5:1 for normal text. Preserve rarity cues with icons or text.
- [x] Repeat the [audit](../packages/client/scripts/a11y-audit.cjs) at 1024 × 768, portrait tablet and compact landscape. Capture actual hit-test results for any remaining geometry flags. Confirm the combat HUD is measured both with Hugin visible and after dismissal.

[Tablet review](../gameplay-review/implementation.md) includes the three audit reports, hit tests at both boundaries, remaining warnings and captures of Hugin before and after dismissal.

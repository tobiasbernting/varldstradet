# 5 · Less clutter, more saga (UI redesign)

[Roadmap](../PLAN.md) · [Plan vs V3, side by side](../gameplay-review/ui-plan-vs-v3.html) · [Current HUD at 1024 × 768](../gameplay-review/run-1024x768-run-hud.png) · [Current arch](../gameplay-review/run-1024x768-arch.png)

**Goal.** Keep the full depth of the game and show less at the same time. Players are 9 and up and can read. They should
recognise a rune, a potion or a chest by its picture before they read a word. Text explains the picture; it does not
replace it.

**Status.** Plan only. An external UX review produced three HTML prototypes. The third,
[V3](../gameplay-review/ui-v3/V3.html) (32 screens, open it in a browser and pick a screen from the dropdown), is the
visual reference. Its art is the game's own `@art` sprites. Screen numbers below (V3 #09 etc.) refer to that dropdown.

## Where V3 and this plan disagree

V3 is the look. Where it drops a function, this plan wins.

| V3 screen | Keep from V3 | Change before building |
| --- | --- | --- |
| #09 Combat | Route chip, party frames with *Väck!*, six round numbered slots, Spring and big sword button, joystick, **?** instead of Förklara | There's no objective or message lane at all: keep one banner. Put the combo pips back on slot 1 and Slå, not in a separate top chip. *Märk* is a permanent button: make it contextual (long press stays). Bring back the pet button and the voice/mic state. |
| #03 Gården | Objective chip (*Prata med Sigrun*), Karta · Kläder · Meny, Prata · Väska | Drop the permanent *Till porten* button; point to the arch only when the objective is to start a run. Keep the pet and emote shortcuts. |
| #01 Rune pick | Three illustrated cards, colour per rarity, exact numbers | Add the *Dig* / *Hela laget* tag. Rarity also as a word or shape, not colour alone. Add a way to see your current runor. |
| #02 Route vote | Illustrated rings, vote count per ring, Hirdmannen's vote shown | Show each friend's avatar on their ring. |
| #10 Shop | *Runor · Varor* tabs, team silver in the header, prices on cards | Tag every card *Dig* or *Hela laget*. Show stock and sharpening. |
| #22 Confirm purchase | Cost, balance, what's left | Ask only when team silver is spent. |
| #07 / #08 / #25 Färdporten | Portal with hero and pet, *Ändra val* · *Starta färden* | The summary is plain text. Make it a row of icons that each open their picker (#25 is a good picker). |
| #04 / #05 Wardrobe | Seven slots around the hero, item strip, *Bara utseendet ändras* | Keep *Samling* as a tab, not an eighth slot. |
| #16 / #17 Loot, homecoming | Big reveal, pieces listed, *Ta på nu* / *Ta på senare* | Several rewards at once go into one summary, with a skip. |

## Principles

1. **Same functions, fewer at once.** Nothing that exists today is removed. Most of the gain comes from *when* things show,
   not from cutting them.
2. **Pictures first.** Runes, items, abilities, destinations and pets use the `@art` pixel art, never a bare text button.
3. **The world is the menu in Gården.** Walk to Smed-Stina, the kennel, the arch or the house. One contextual action
   button, the rest in one menu.
4. **One decision at a time at a stop.** During a rune pick, a shop, a rest or loot, hide the combat bar and route.
   During live combat, never hide the combat bar.
5. **Say who pays.** Every choice is tagged *Dig*, *Hela laget* or *Lagets silver*.
6. **Same layout on every device.** Computer, tablet and gamepad get the same icons in the same order. Only the size and
   the key hints change.

## What we must not lose

The review flagged these as gaps in the prototypes. Each is an acceptance check.

- [ ] Six fixed combat slots: abilities 1–4, potion 5, target 6/Tab, with key hints on computer and pad hints on gamepad.
- [ ] Cooldown, out-of-range, empty, "kick now" and combo pips stay visible on the slot itself.
- [ ] Slå and Spring stay separate thumb buttons on touch. Movement and abilities work at the same time.
- [ ] Horn (R), mark (Z / long press), pet commands (X, V, P), journal (J), gear (G), map (M), log (L), chat (T/Enter),
      emotes (F), help (H) keep their keys.
- [ ] Party frames for four players and Hirdmannen, fallen and revive state, marked enemy, voice/mic state.
- [ ] Boss health and phases, enemy status.
- [ ] Färdporten: nine dungeons, five levels, four classes, pet, meal, horn, Hirdmannen, readiness.
- [ ] Route voting by walking onto a floor circle, visible votes, changing your vote, the existing tie-break.
- [ ] Shop: personal and team runor, potions, Sagoande, sharpening, stock, team silver.
- [ ] Wardrobe: seven slots, mixing sets, per-class gear, collection progress, locked items and how to get them, pet gear.
- [ ] Large text, reduced motion, screen-reader labels, the accessibility audit.

## 5.0 Function inventory

- [ ] One table (in this file or `gameplay-review/ui-inventory.md`) listing every action today: where it is, its key, its
      pad button, its touch gesture, and where it goes in the redesign. Source: `clientljs/src/main.ts`,
      `client/src/ui/saga.ts`, `run.ts`, `hud.ts`, `hudmenu.ts`, `gamepad.ts`.
- [ ] Resolve the Tab conflict on paper: Tab is target in a run (`run.ts`) and inventory outside (`main.ts`). Keep both,
      and add 6 as a second target key.

## 5.1 Combat HUD (highest priority) · V3 #09, #15, #30

The current screenshot shows, at once: a ten-step route strip, timer, stars, silver, seeds, Logg, map, menu, three party
frames, your own health twice, four stacked messages plus a Hugin card, a horn chip, eight bar buttons, Spring, Slå, and
three round buttons bottom left.

- [ ] Top left: one chip, *Flock · Steg 1 av 10*. Tap or hover opens the route. The ten-step strip goes away in combat.
- [ ] Timer, stars, silver and seeds leave the combat screen. Silver shows at the shop and on events; the rest in run
      details.
- [ ] Top right: map and menu. Logg moves into the menu with its unread dot moved to the menu button.
- [ ] Messages: at most one lane banner and one Hugin card, by the priority in `lane-priority.ts`. Short lines
      ("Hirdmannen följer med") become a two-second toast, not a stacked card.
- [ ] Own health once, in the party list or above the bar, not both.
- [ ] Action bar: six illustrated round slots with number badges and a cooldown ring. Förklara leaves the bar: long press
      on touch, hover on computer, and a single **?** in the corner.
- [ ] Horn: one contextual icon beside the bar, glowing when ready.
- [ ] Bottom left: chat and pet stay; "⋯" merges into the menu.
- [ ] Re-run the audit at 1024 × 768, 768 × 1024 and 640 × 360, with and without Hugin, at default and largest text.

## 5.2 One visual language

- [ ] Three button tiers (gold primary, framed secondary, icon-only), one window frame, one close button position.
- [ ] Icon set: every rune, item, spell, destination and pet has an `@art` sprite. Emoji only as fallback.
- [x] Rune sprites: every runa has a pixel-art sprite in `@art` (motif + tint), with the emoji kept as fallback.
- [ ] Tag component for *Dig* / *Hela laget* / *Lagets silver*.
- [ ] Dark Nordic palette, serif titles and gold primary button from V3, checked for 4.5:1 contrast.

## 5.3 Stops during a run · V3 #01, #02, #10–#14, #16, #22, #23

- [ ] **Rune pick:** three illustrated cards with rarity, exact numbers and the *Dig / Hela laget* tag. Test tap-to-choose
      against tap-to-inspect-then-confirm with children before choosing. A button shows your current runor.
- [ ] **Route vote:** illustrated floor circles in the world, friends' avatars on them, vote count. No extra "Fortsätt"
      when the vote rules already decide.
- [ ] **Shop:** two tabs, *Runor* and *Varor*. Buying with team silver asks once: cost, team balance, what is left.
- [ ] **Loot and run end:** celebrate the best reward, then one summary of everything, with *Ta på nu* and a skip.
      Mark what is permanent and what ends with the run. Keep the return countdown.
- [ ] Combat bar and route hidden during these screens; party frames and readiness stay.

## 5.4 Gården and Färdporten · V3 #03, #07, #08, #18, #25

- [ ] Gården top bar: one short objective and the menu. Weather and time as small passive icons.
- [ ] No permanent "Till porten" button; an arrow points to the arch when the objective is to start a run.
- [ ] Färdporten: big portal with your party, then a summary row (dungeon · class · pet · meal · horn · Hirdmannen), each
      icon opening its own picker. *Ändra val* and *Starta färden*. Remember the last choices per hero
      (difficulty already does, see [1.1](01-first-adventure.md)).

## 5.5 Wardrobe, pets, house · V3 #04–#06, #20, #21, #28

- [ ] Wardrobe: large hero on a platform, seven slots around it, try before equipping. Tabs *Kläder · Samling · Djur*.
- [ ] Locked items, rarity progress and set completion live in *Samling*, not in everyday dressing.
- [ ] Kennel: choose the animal by seeing it, then dress it.

## 5.6 Help · V3 #19, #24, #26, #27, #29, #31, #32

- [ ] Replace long help windows with short contextual cards, one at a time, using the existing Hugin lessons.

## How to ship

Each section is its own pull request behind no flag, smallest first: 5.1 messages and top bar, then the action bar, then
5.3, 5.4, 5.5. Before/after screenshots at the three audit sizes go with each. Keep gameplay logic on the server and all
Swedish copy in `sv.ts`.

## Playtest

Children do five tasks without help, on a tablet and on a computer, before and after 5.1 and 5.3:

1. Start an adventure.
2. Fight and drink a healing potion.
3. Choose a rune.
4. Buy something without spending the team's silver by mistake.
5. Put on a newly earned helmet.

Record hesitation, missed information, accidental presses, and whether an adult had to step in.

## Open questions

- Single tap or two taps to choose a rune?
- Does hiding the route strip in combat make players lose track of the boss? Test with the chip alone first.
- Should Förklara stay as a mode for the youngest players, or is long press enough?

# UI function inventory (plan 5.0)

[Plan 5](../plans/05-ui-redesign.md) · [Plan vs V3](ui-plan-vs-v3.html) · Today's screens: [`ui-5/today/`](ui-5/today/)

Every player-facing action in the game UI **as of origin/main**, read from the code, not from memory. Sources:
`packages/clientljs/src/main.ts` (global key handler), `packages/clientljs/src/view.ts` (walk, run, use, taps on the world),
`packages/client/src/ui/saga.ts` + `run.ts` (the two `key()` handlers, spell bar, windows), `hud.ts`, `hudmenu.ts`, `log.ts`,
`looks.ts`, `menus.ts`, `social.ts`, `voice.ts`, `settings.ts`, `info.ts`, `gamepad.ts`, `touch-press.ts`.

**How to read it.** *Fight* means `fightMode()`: inside a saga dungeon, or outside while hero mode is on. *Outside* means not fight.
*Window* means a modal is open (it takes Tab, Esc and the digit keys). "Pad" uses the standard layout (A B X Y LB RB LT RT Back
Start L3 R3). Touch/mouse says what a tap, a long press (length is the Settings "hold" choice) or a click does.
Everything with an info card (`cards.info`) also explains itself on keyboard focus, on the pad's focus ring, on mouse hover
(550 ms), on a long press and on a tap while *Förklara* is on; that is not repeated per row.

**Redesign column.** `5.x` is the plan section, `#NN` is the V3 screen number in the prototype's dropdown (01 Choose a rune,
02 Path vote, 03 Yard, 04 Wardrobe, 05 Try on gear, 06 Companion, 07 Adventure gate, 08 Party setup, 09 Combat, 10 Merchant,
11 Treasure, 12 Rest, 13 Team event, 14 Specialization, 15 Boss, 16 Loot, 17 Homecoming, 18 Choose hero, 19 Menu, 20 Saga tree,
21 House, 22 Confirm purchase, 23 Team rune, 24 Map, 25 Setup choices, 26 Bag, 27 Journal, 28 Collection, 29 Settings,
30 Team signals, 31 Help, 32 Leave run). **stays** = same place, same key. **MISSING** = V3 has no equivalent (see §3).

---

## 1. The table

### 1.1 Gården / outside

| Action | Where today | Keyboard | Gamepad | Touch / mouse | Redesign | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Walk | the world | W A S D, arrows | left stick | joystick zone (any finger on the left; also a mouse drag there) | stays · #03 | Blocked while any window is open (`view.uiOpen`) or asleep. Pad and touch joystick can be used together (pad only writes while the stick is off centre). |
| Run | `.run-btn` 🏃 *Spring* | Shift (either) | LT or L3, or B (outside only, while walking) | hold the 🏃 button | stays · #03/#09 *Spring* | |
| Use / talk / open / enter (act on the tile you face: NPCs, doors, the arch, kennel, chests, crops, animals) | `.act-btn` ✋ *Använd* | E, Space | A, X or RT | tap the button; tap/click a tile in reach (out of reach: you only turn toward it) | #03 contextual *Prata* button | Same button is *Slå* in a fight. Enter/Space on a focused HUD button presses that button instead. |
| Choose tool / held item (hotbar slot 1–8) | `.hotbar` (hidden when empty) | 1–8 | LB/RB or d-pad ←/→ step through | tap a slot; tap the selected slot opens the bag | **MISSING** in V3 (see §3) | Keys 1–5 are spells in a fight (see §2). The held item's name shows above the bar. |
| Open bag (Väska) | window `inventory` | Q, I, Tab (outside); Q, I (fight) | Y (outside), Select (in a dungeon) | ☰ → 🎒 tile; tap selected hotbar slot | #26 *Väska* (bottom left) · stays | Inside: search box, filter chips, ↕ *Sortera*, tap one stack then another to swap, *Håll* to hold the picked item. |
| Wardrobe (Garderoben: looks, per class, Samling, Djur) | saga window `gear`, tab of the book | G (G again closes) | Select (only in hero mode outdoors); otherwise ☰ via the HUD ring | ☰ → 👕 tile; Smed-Stina's *👕 Garderoben*; *👕 Garderoben* in the arch window; *Klä djuret* in the kennel | 5.5 · #04, #05, #28 *Kläder* (top right) | Also reached by Hugin / server (`bus 'open' looks`) and the gear stand in your house. The old appearance wardrobe (hats/shirts/pants/shoes, `menus.ts` `wardrobe`) has no key and is reached from the Garderoben's *Kläder* button. |
| Journal (Sagan, chapters, dungeons, collection) | saga window `journal` | J (toggles), B (opens only) | Select (outside fight, not in your own house) | ☰ → 📖 tile; tap the ⭐ *Nivå N* chip | #27 via #19 *Meny* | ☰ tile advertises **B**, the plan and help say **J**. |
| Little map (farm / cave) | `.minimap` | M | d-pad ↓ (outside the dungeons) | 🧭 button top right | #24 *Karta* (top right) | Same button is the route map in a run (see 1.3). |
| Emotes | window `emotes` | F | d-pad ↑ (not in a fight) | ☰ → 😊 tile | **MISSING** (V3 #30 *Team signals* is a different thing) | Plan: keep F, add to ☰. |
| Chat: open and write | `.chat-box` (a field, 12 quick phrases, send, close) | Enter or T (Esc / Enter closes or sends) | **none** (only via the HUD ring) | 💬 button bottom left | #30 *Team signals* only has fixed phrases | Typed chat and the history in *Logg* are MISSING in V3 (§3). |
| Pet: call / send away (toggle) | `.pet-toggle` button (shows the pet's name and *Vila*/*Kom*) | P | R3 (outside); LT + R3 (in a fight) | tap the pet button | stays (plan: pet button bottom left) · #06 *Companion* | |
| Pet: stay | ✋ *Vila* button | X | **none** | tap (behind **⋯** on a short screen) | stays (plan lists X) | V3 has no stay/come. |
| Pet: come | 🎵 *Kom* button | V | **none** | tap (behind **⋯**) | stays (plan lists V) | |
| **⋯** more (folds the less used round buttons on a short or narrow screen) | `.more-btn` | focusable | via the HUD ring | tap | merges into ☰ (plan 5.1) | Holds voice 📞, stay, come, family 👪. |
| Family list | saga window `family` (👪 button) | **none** | HUD ring only | 👪 button (in the **⋯** row) | **MISSING** | |
| Voice (röstprat) | `voice.ts` 📞 button, window with call / hang up / be speaker / mute / rooms | **none** | HUD ring only | 📞 (📵 when muted) | **MISSING** (plan: voice/mic state back bottom left) | |
| ☰ Menu | `hudmenu.ts` dialog of tiles | **no key opens it** | HUD ring (LT + Start, then A on ☰) | ☰ top right | #19 *Meny* · stays | Inside: arrows/Tab walk tiles; G Q I F B J L M K H ? close it and do their thing; Esc closes. |
| Settings (Inställningar) | `settings.ts` | **none** | HUD ring / help | ☰ → ⚙️; ⚙️ in the help; ⚙️ on the character picker | #29 *Settings* (only has text size + less motion) | See §3 for what V3 drops. Esc closes. |
| Sound on / off | ☰ → 🔊 tile | **none** (M is the map) | HUD ring | tap tile (switch, menu stays open) | **MISSING** | |
| Fullscreen | ☰ → ⛶ tile (hidden when installed) | **none** | HUD ring | tap tile | **MISSING** | iPhone shows a hint instead. |
| Förklara (explain mode) | ☰ → ❔ tile; in a fight also on the bar | `?` (fight only) | R3 or d-pad ↑ (fight only) | ☰ tile; ❔ on the bar; ☰ carries a ? while on | #09 single **?** | Outside a fight `?` is Help, see §2. |
| Logg (everything the game wrote) | `log.ts` window, filters Alla / Händelser / Chatt, unread dot | L (L or Esc closes); ↑ ↓ PgUp PgDn Home End scroll | HUD ring, or the Logg button in Help | 📜 *Logg* top right; Help → 📜 | #19 *Meny* → *Logg* (plan 5.1: dot moves to ☰) | Does not pause the game. |
| Help | window `help` (topic tabs, *Spela om tipsen*, ⚙️, 📜 buttons) | H, ? (outside fight) | Start | ☰ → ❓; shown once on the first visit | 5.6 · #31 *Help* | Hugin lessons replay from here. |
| Hugin's tip: thank / dismiss | raven bubble | Esc (when no window is open) | B (only in a fight, instead of casting spell 3) | tap the bubble or the bird; ✕ | 5.6 contextual cards · stays | Goes by itself after 8 s. |
| Level chip → journal | `.chip.level` | – | – | tap | stays | |
| Objective tracker (chapter line, quests) | `.saga-tracker` under the round buttons | – | – | tap folds / unfolds it | #03 objective chip | |
| Möblera (furnish your own house) | ☰ → 🪑 tile (only in your house); ☰ shows a chair while on | **dead**: `G` is caught by the wardrobe first (§2) | Select in your own house | tap tile; then tap a piece to lift, tap the floor to put down | #21 *House* (partly) | |
| House door: choose whose house to enter | window `houses` (your house first, then friends', with portraits) | – | – | tap a card | **MISSING** (#21 is only your own house) | |
| Talk to a villager | window `npc` (*💬 Prata!*, answer buttons, *📜 Uppdrag*, Smed-Stina: *👕 Garderoben*) | Esc closes | A on focus | tap | **MISSING** (V3 has no dialogue screen) | The saga's quest rows live here. |
| Völvan Sigrun (story, journal, chat) | saga window `volva` | – | – | tabs | #27 *Journal* (partly) | |
| Kämpastenen (choose / change class) | saga window `class` | – | – | tap a class, then *Välj* | #18 *Choose hero* | |
| Kennel: adopt first pet, choose the pet that comes along, *Klä djuret* | window `kennel` | – | – | tap cards | #06 *Companion* | |
| Name an animal | window `nameAnimal` | Enter confirms | – | text field + OK | **MISSING** | |
| Info card (what is this?) | any `cards.info` thing | focus + `?` or Shift+F10; Esc hides | focus ring | long press; mouse hover; tap while *Förklara* is on | stays; **?** in #09 | |
| Close any window | ✕ top right of the window | Esc | B or Start (Y / Select also close the bag, emotes and help) | ✕, or a tap beside the sheet (bag, emotes, help, journal, ☰, map) | one close button position (5.2) | The offer, path and event windows have no ✕ and ignore Esc: you must choose. |
| Pick who you are / make a character | `picker.ts` (before the game): cards, *Ny*, name, hair, skin, *Spela*, *Tillbaka*, ⚙️ | Tab / Enter (fields stop the game's keys) | stick + A, B = back | tap | #18 *Choose hero* (partly) | |
| Rotate-the-phone prompt | `#rotate-go` | – | – | tap *Spela ändå* | stays | |

### 1.2 Färdporten (the arch window)

Opened by *Använd* on the arch (a `ui` message from the server). All of it is one scrolling form in `run.ts`; a sticky bar at the foot holds
*Garderoben · Bjud in · Starta*.

| Action | Where today | Keyboard | Gamepad | Touch / mouse | Redesign | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Choose dungeon (nine; locked ones say why on tap) | `.tiles.dungeons` | Tab / Enter | stick + A | tap | 5.4 icon row → picker · #25 | Cards show the weakness element and ✔ cleared. |
| Choose difficulty (five levels; one above a child's cap is marked) | `.tiles.levels` | Tab / Enter | stick + A | tap | #25 | |
| Choose class (four) and read its spells | `.classes` + `.spellrow` (auto-attack, four spells) | Tab / Enter | stick + A | tap class; tap a spell for its card | #25, #18 | |
| Hirdmannen on / off (helper) | `.toggle` | Tab / Enter | stick + A | tap | #08 Party setup (`helper=`) | |
| Choose pet (one per run) | `.tiles.pets` | Tab / Enter | stick + A | tap | #06, #25 | |
| Choose meal (Gillet) and horn power (Bosskrafter) | `.tiles.dishes`, `.tiles.powers` | Tab / Enter | stick + A | tap | #25 *Mat*, *Horn* | |
| Invite the party / see who is ready | *Bjud in*, ready list | Tab / Enter | stick + A | tap | **MISSING** readiness (plan: add under the portal) | |
| Answer an invitation: *Redo* / *Stanna* | invited view | Tab / Enter | stick + A | tap | same | |
| Join a run that is already on: *Hänga på* | running view | Tab / Enter | stick + A | tap | **MISSING** | |
| Start the run | `button.go` *Starta* | Tab / Enter | stick + A | tap | #07 *Starta färden* | Disabled until a class is chosen and you stand at the arch. |
| Sagaträdet shortcut | `.tree-btn` 🌳 | Tab / Enter | stick + A | tap | #20 | Also from the run summary. |
| Show the saga / collection summary | *Visa sagan*, treasure goals per friend | – | – | tap | **MISSING** | |

### 1.3 Combat and the run's HUD (a dungeon, or hero mode outside)

| Action | Where today | Keyboard | Gamepad | Touch / mouse | Redesign | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Cast spell 1 (spender; builds on the combo pips) | `.saga-spell` slot 1, pips + ★ "now" on it and on *Slå* | 1 | X | tap (hold = info card); with *Förklara* on: card | 5.1 slot 1 · #09 | Cooldown sweep and number, "far", "empty", "kick now" all live on the slot. |
| Cast spell 2 / 3 / 4 | slots 2–4 | 2 / 3 / 4 | Y / B / RB | tap | 5.1 · #09 | Reactions are free ("never wait"); interrupt spells show a bolt. |
| Drink potion | slot 5 | 5 | LB | tap | 5.1 slot 5 · #09 *Dryck* | |
| Aim at the next monster (target) | slot 6 `.aim` (label "Tab") | Tab; **6 does nothing today** | d-pad ← / → | tap the button; tap a monster on screen (aims and attacks); tap a party/enemy row | 5.1 slot 6 · #09 *Sikta* | Plan: add **6**. |
| Hit / attack (auto-attack builds pips) | `.act-btn` *Slå* | E, Space | A, RT | tap | stays · #09 big sword | Same button is *Använd* outside. |
| Run | `.run-btn` | Shift | LT, L3 | hold | stays | |
| Move | joystick | WASD / arrows | left stick | joystick | stays | |
| Mark a monster (Märke) | `.saga-skull` (💀 *Märk*, always there) | Z | d-pad ↓ (in a dungeon) | right-click a monster (mouse); long-press a monster; the button | 5.1 contextual; long press stays · #09 *Märk* | |
| Blow the party's horn (one blow per stop) | `.saga-horn` 📯 beside your frame, glows when ready | R (a run only, no window open) | LT + A | tap | 5.1 contextual icon, glows · #09 *Horn* | |
| Förklara on the bar | `.saga-spell.explain` | `?` | R3 or d-pad ↑ | tap | #09 single **?** in the corner | Slot taps then show cards instead of casting. |
| Target a friend (to heal) | party frame | – | – | tap their frame (tap again to clear) | #09 party frames | |
| Clear target / blur focus | – | Esc | – | – | stays | Esc order: info card, window, focused HUD button, target, Hugin, chat. |
| Party frames (4 players, Hirdmannen, pets, fallen, *Väck*, marked, per-hero dish and power icons) | `.saga-party`, `.saga-unit` | – | – | tap = target | #09 | Own health is shown twice today (plan: once). |
| Boss health, phases, cast bar, wave counter ("Skogen rör sig") | `.saga-boss`, `.saga-cast`, `.run-wave` | – | – | – | #15 *Boss* (health only) | Cast bar and phases not in V3. |
| Route strip, step, timer + clock bar, ⭐ spirit, 🪙 silver, 🌱 seeds, difficulty, path, weakness, rules chips | run bar (`renderBar`) | – | – | tap a chip: card | 5.1: one chip *Flock · Steg 1 av 10*; rest to run details | Weakness (▼ element) and rules are rules you must still be able to read. |
| Route map of the run | `🗺️` button (in a run), window `map` | K | HUD ring | tap | #24 *Karta* | Outside a run the same slot is the little map (M). |
| Runor you hold (strip, count) | `.run-runor` | – | – | tap opens the list | #23 *Team rune* | |
| Reopen a closed stop window | `.run-cards-btn` ("🎴 Dina kort", "🪙 Köpmannen", "💚 Vilostenen") | – | A on focus | tap | **MISSING** | Appears only while a choice is pending. |
| Go home (leave the run) | ☰ → 🚪 *Gå hem* then *Ja*/*Nej* | – | HUD ring | tap | #32 *Leave run* | Asks first. |
| Aim hint (Hugin-style "target cue") | lane item with ✕ | – | – | ✕ | 5.6 | Wording changes per device (touch / key / pad). |

### 1.4 Stops in a run (rune, vote, shop, event, rest, path, loot, summary)

Windows open by themselves at the stop. While one is open the spell keys do nothing, Tab keeps focus inside it.

| Action | Where today | Keyboard | Gamepad | Touch / mouse | Redesign | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Choose a rune (three cards, rarity, numbers, who it is for, 60 s timer) | window `offer` | 1 / 2 / 3 | stick/d-pad + A | tap a card (one tap chooses) | 5.3 · #01 | No ✕, no Esc: you must pick. Plan open question: one tap or two. |
| Reroll the cards | 🎲 *Slå om* in the window | R | focus + A | tap | **MISSING** in #01 | R is also the horn (§2). |
| Explain things in the window | ❔ *Förklara* in the title | Esc hides the card | – | tap | #09 ? | Offered in every stop window except the summary. |
| Walk onto a floor circle to vote on the route | the world + `.vote` panel (what lies down each branch, who stands where, clock, who found the path) | walk | stick | joystick | 5.3 · #02 | Server tie-break stays. Hirdmannen's vote is shown in #02. |
| Choose a specialisation (path) | window `path` | 1 / 2 / 3 | A | tap | #14 *Specialization* | Chip with your path stays on the run bar. |
| Vote on an event choice | window `event` | 1 / 2 / 3 | A | tap | #13 *Team event* | |
| Shop: buy a personal rune from your shelf | window `shop`, tab 🎴 *Runor* | **1 / 2 / 3 buy at once** | A | tap a card | #10, #22 | Spends the **team's** silver (§2, accidental purchase). |
| Shop: buy a team rune, potions, *Sagoande*, sharpening; see stock | tab 🪙 *Varor* | – | A | tap | #10 *Varor*; stock/sharpen **MISSING** | |
| Rest: *Vila* (heal) or sharpen a rune (*Vilosten*) | window `rest` | – | A | tap | #12 *Rest* | |
| Loot: open the chest, new outfit, sets completed, ways, titles | saga window `loot` (+ replay chest) | Esc / Enter | A | *OK* button | 5.3 · #16 | Several rewards come one after another today. |
| Run end summary: time, steps, runor, seeds, silver, medals, trophy, new outfit | window `summary` | – | A | *Hem* / 🌳 | #17 *Homecoming* | Has a return countdown. |
| Plant seeds in the Sagaträd | window `tree` | – | A | tap node, *Plantera* | #20 | |

### 1.5 Windows (summary of what each one holds)

| Window | Opens from | Key | Pad | Touch / mouse | Redesign |
| --- | --- | --- | --- | --- | --- |
| Bag | HUD, ☰ | Q I Tab | Y / Select | tap | #26 |
| Wardrobe / Garderoben (class tabs, *Ta på · Samling · Djur · Kläder*, effects *Full / Mindre / Av*, way variants, pin a treasure goal) | G, ☰, Stina, arch | G | Select (hero mode) | tap | #04, #05, #28 |
| Journal | J / B, ☰, level chip | J B | Select | tap | #27 |
| Kennel | the kennel in the world | – | – | tap | #06 |
| House door | the farm's house door | – | – | tap | #21 |
| Settings (text size, contrast, effects, calm, shake, colour-blind, hold time, HUD size, left hand, Hugin, read aloud) | ☰, Help, picker | – | HUD ring | tap | #29 |
| Help | H, ☰, first visit | H ? | Start | tap | #31 |
| Logg | L, 📜 | L | HUD ring | tap | #19 |

### 1.6 Social

| Action | Where today | Keyboard | Gamepad | Touch / mouse | Redesign |
| --- | --- | --- | --- | --- | --- |
| Chat (typed) and 12 quick phrases ("Hej! 👋", "Kom hit!", "Hjälp mig!" ...) | 💬 | Enter, T | none | tap | #30 (phrases only) |
| Emotes | window `emotes` | F | d-pad ↑ | ☰ tile | **MISSING** |
| Voice call | 📞 | none | none | tap | **MISSING** |
| See the chat lines floating in the world | `.chat-log` fades after a while | – | – | – | Logg keeps them |

---

## 2. Key conflicts and context-dependent keys

The order that decides a key is in `main.ts`: *HUD focus guard → `run.key()` → `saga.key()` → global keys*. A window open is always handled first.

| # | Key | What it does now (in order of precedence) | Recommendation |
| --- | --- | --- | --- |
| C1 | **Tab** | (a) window or ☰ or Logg open: moves focus inside it; (b) in a fight: next monster (unless a HUD button has focus; Shift+Tab always moves focus); (c) outside a fight: backpack | Keep all three, as the plan says. **Add `6` = next monster in a fight** (the `saga.key()` branch for `/^[1-8]$/` in a fight currently swallows 6–8; make 6 call `cycleTarget()`, leave 7 and 8 swallowed). Relabel slot 6 "6" and say "6 eller Tab" in the card, aria and `refreshLabels()` (today it says "Tab."). Outside a fight `6` stays hotbar slot 6 because the modes do not overlap. Pad hint ◀ ▶ stays. |
| C2 | **R** | in a run, fight, no window: blow the horn; while the rune window is open: reroll | No live clash (a window is modal), keep both. Show **R** on the reroll button too. If the player closes the cards and presses R, the horn blows: acceptable (horn is once per stop and asks nothing). |
| C3 | **?** | in a fight: Förklara mode; outside: help; on a focused HUD thing: that thing's card (the info-card listener runs first in capture and stops the event) | Keep. Make V3's corner **?** and `?` the same thing in a fight, **H** always opens Help. Say so in Help (one line). |
| C4 | **G** | `saga.key()` opens the wardrobe before `main.ts` ever sees G; `main.ts`'s `G → hud.toggleFurnish()` only runs when a bag/help/emote window is open, so **Möblera has no usable key** | Remove the dead `g` branch in `main.ts`. If Möblera should have a key, use a free letter (O is free: used keys are Q I Tab F H ? B L G M J K R Z T X V P E 1–8) and show it on the ☰ tile. Needs the designer's call. |
| C5 | **J / B** | both open the journal; J also closes it, B only opens (inside the window `saga.key()` swallows it). The ☰ tile says **B**; plan and Help say **J** | Show **J** on the tile, make B a real alias (toggle). |
| C6 | **1–3** | in a stop window: choose card / vote / **buy**; in a fight: spells 1–3; outside: hotbar 1–3 | No mode overlap, but the shop **opens by itself** on arrival, so a player mashing spell keys can **buy a rune with team silver** with 1–3 before reading. Plan 5.3 ("ask once when team silver is spent") needs the keys to **select**, then ask, not buy. |
| C7 | **1–5 / 1–8** | fight: spells 1–4 + potion (5); 6–8 swallowed. Outside: hotbar 1–8. In hero mode outdoors the hotbar can no longer be changed with keys (tap or pad still can) | Accept. Once 6 = target, 7–8 stay unused in a fight. |
| C8 | **Esc** | one key, seven jobs: hide info card → close window (not offer/path/event) → blur the focused HUD button → clear target → dismiss Hugin → close chat → close ☰/Logg/Settings | Keep; document the order (done above). |
| C9 | **Enter / Space** | Enter opens chat unless a button has focus; Space/E use or hit unless a button has focus, where they press that button instead | Keep. Check that a HUD button does not keep focus after a mouse or tap press in a fight (then Space would re-press it instead of *Slå*). |
| C10 | **M / K** | M: little map (also in a run, as "Minikarta" in ☰); K: route map in a run; the top-right button shows whichever fits | V3 has one *Karta*. Keep both keys, one button: outside = little map, in a run = route map. |
| C11 | **T vs Tab** (nearby letters) | T/Enter chat, Tab aim/bag | none needed |
| C12 | Pad **Y** | backpack outside, spell 2 in a fight | Same-layout rule (plan principle 6): slots 1–5 keep X Y B RB LB in a fight; outside the combat bar is not shown, so the clash is invisible. Keep. |
| C13 | Pad **B** | run (outside, while walking); spell 3 (fight) but first thanks Hugin if he is up; close a window | Keep; Hugin-first is documented in code only: put it in Help. |
| C14 | Pad **Select/Back** | four meanings: dungeon → bag; hero mode outdoors → wardrobe; your house → Möblera; else journal | Keep; list on the pad help card. |
| C15 | Pad **↑ / ↓ / R3 / LB / RB / ← / →** | each changes meaning between fight and outside (emotes/explain, minimap/mark, pet/explain, hotbar/potion+spell 4, hotbar/target) | Keep; the redesign's key hints on the bar make the fight set visible. |
| C16 | Keyboard **B** vs pad **B** | different devices, same letter, unrelated (journal vs spell 3) | Only a wording risk in Help: always write "knapp B" for the pad. |
| C17 | Gamepad has **no** direct button for chat, Logg, family, voice, ☰, sound, settings, gear (outside hero mode); the HUD ring (LT + Start) reaches them | Plan principle 6 says pad gets the same icons; the HUD ring is the pad's route | Keep the ring; with the single ☰ most of these become two presses. |
| C18 | Typing in an input | `main.ts` returns for `HTMLInputElement`; chat, search and name fields also stop propagation | stays |

---

## 3. What V3 is missing (checklist for the other engineers)

Checked by reading the V3 source strings and scene list. ☐ = not in V3 (or only partly); the plan says it stays. Section numbers are the plan's.

**5.1 Combat HUD · #09**
- [ ] Combo pips on slot 1 and on *Slå* (V3 shows energy in a separate chip)
- [ ] One banner (danger > objective > reward > tip, `lane-priority.ts`) and the Hugin card; short lines as a two-second toast
- [ ] Pet button and stay/come (X, V, P); voice/mic state; typed chat; emotes (F)
- [ ] Spell-slot states: cooldown sweep and number, out of range ("far"), empty, "kick now", reaction "free", interrupt bolt; key hints per device (keys 1–6, pad X Y B RB LB)
- [ ] Slot 6 key **6** (and Tab) and pad ◀ ▶
- [ ] Mark (Z, right-click, long press, pad ↓) and horn (R, LT+A) as contextual
- [ ] Party frames for friends' **pets**, Hirdmannen, per-hero dish/power, tap-to-target a friend, voice indicator
- [ ] Boss cast bar and phase pips, wave counter ("Skogen rör sig"), enemy status effects
- [ ] Rules you must still be able to read: weakness (▼ element), difficulty, path, särdrag, medals (Runmärken)
- [ ] Timer, 🌟 spirit, 🪙 silver, 🌱 seeds (plan: move to run details, do not delete); the late-timer warning
- [ ] Logg unread dot on ☰; family list 👪
- [ ] Left-hand mode and HUD size (they move every control)

**5.3 Stops**
- [ ] Rune pick: *Dig / Hela laget* tag; rarity word or shape (not colour only); reroll (R) and rerolls left; the 60 s timer; *Förklara* in the window; *Dina runor* list
- [ ] Reopen button for a closed stop window (🎴 / 🪙 / 💚)
- [ ] Route vote: friends' avatars on their ring; changing your vote; the existing tie-break; the vote clock; who found the path; what lies beyond each branch
- [ ] Shop: stock ("× 3", "slut"), sharpening, *Sagoande*, team-silver projection; **number keys must not buy at once** (C6)
- [ ] Rest: sharpen a rune at the Vilosten
- [ ] Loot: several rewards in one summary with a skip; sets completed / shining, ways, titles, replay chest; permanent vs ends-with-run; return countdown
- [ ] Summary stats (time, steps, runor, seeds, silver, medals, trophy) and the *Sagaträd* shortcut

**5.4 Gården and Färdporten**
- [ ] Hotbar (tools / held item, keys 1–8, LB/RB) and the held item's name
- [ ] Hearts, pizza power, house chip, season, weather, clock chips
- [ ] Emotes (F) and pet shortcuts in ☰
- [ ] Villager dialogue (*Prata!*, answer options, *Uppdrag* list) and Smed-Stina's wardrobe shortcut
- [ ] Völvan's window (story / journal / chat); Kämpastenen change-class flow
- [ ] House door list (enter a friend's house), animal naming, Möblera
- [ ] Färdporten: nine dungeons, five levels (parent level cap lock and message), four classes with spells, pet, meal, horn power, Hirdmannen, **readiness**, invite / *Redo* / *Stanna* / *Hänga på*, weakness shown per dungeon, treasure goals per friend, replay rules and seed bonus, *Visa sagan*
- [ ] Remember last choices per hero

**5.5 Wardrobe, pets, house**
- [ ] Class tabs (four classes, looks are worn per class); *Djur* tab (pet gear); the old appearance wardrobe (hat/shirt/pants/shoes)
- [ ] Locked items with how to get them (in *Samling*); way/palette variants; effects *Full / Mindre / Av*; pinning a treasure goal (*Mål*)
- [ ] Kennel: adopt the first pet, swap the active pet, name it

**Menu and settings · #19, #29**
- [ ] Sound on/off, fullscreen, Förklara switch, emotes, Möblera, little map tiles
- [ ] Settings: contrast, effects level, calm (reduced motion has a V3 switch), screen shake, colour-blind aid, hold time, HUD size, left hand, Hugin on/off, read aloud + test, "text too big for the window" note
- [ ] Bag: search, filter chips, ↕ sort, swap, *Håll*; the chest (V3 shows 8 slots only)

**Cross-cutting (plan 5.2 and "What we must not lose")**
- [ ] Every key above keeps working (Q I Tab F H ? B J L G M K R Z T Enter X V P E Space Shift 1–8, Esc, Tab trapping in windows)
- [ ] Every pad button (§1) incl. the HUD ring (LT + Start) and menu navigation (stick / d-pad, A, B, right stick scroll)
- [ ] Screen-reader names, `aria-pressed` states, dialog roles, focus return, `announce()` messages, info cards on focus
- [ ] Large text (three sizes), HUD size, reduced motion / calm / shake, colour-blind aid, hold-time setting
- [ ] Touch targets ≥ 48 px, text ≥ 16 px, contrast ≥ 4.5:1, never colour alone (the audit script)

---

## 4. Not covered / uncertain

- This follows what `clientljs` (the 2D game) wires up through `packages/client/src/ui/*`. `packages/client/src/run.ts` / `saga.ts` hold the shared state and actions (`fightMode`, `cycleTarget`, `blowHorn`), not extra UI.
- C9 (focus staying on a pressed HUD button) and the exact pad behaviour in windows were read from code, not played; worth one manual check on a real pad.
- V3's *Prata* button leads to #30 (*Team signals*, fixed phrases) and its *Till porten* to #07; I read that from V3's source, not by clicking through every state.

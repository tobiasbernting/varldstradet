# Vid härden
## Creative direction for Sagan om Världsträdet v2

**One hero, one class, one story.** A child should be able to say “I’m Signe, the magician” and find exactly that person next Saturday. A second character is a new beginning. Their first hero is still there, wearing the same gear, with the same unfinished adventure.

Tobias has set the permanent class and independent levelling rules. The rest of this document is Astra’s UX proposal for Claude to implement. Swedish is the player language. The prototype is a standalone interaction study. It does not connect to a real family, game account, save or server.

## Walk the concept

Open Varldstradet.html in a browser. Use **Visa flöden** to switch between examples and your own local prototype roster. The examples reset when selected. The prototype uses local storage for **Mina hjältar** where available.

- Choose **Första gången → Skapa din första hjälte → Helare → Prova på stranden**. Heal Ylva. Try a different class. Nothing has been saved yet.
- Choose **Mina hjältar** to create your own local heroes. Make one, accept Ylva’s quest, fight a crab, use **Meny → Byt hjälte**, then create another. Reopen the first and check the crab counter.
- Choose **En hjälte → Fortsätt som Astrid**. Finish the last two crabs, return to Ylva and collect the reward. Level five opens the pass.
- Choose **Tre hjältar → Signe → Fortsätt som Signe → Utgårds borg**. Invite Liv, close the party sheet, return to the raid and take the sun stone.

# 01-start | A first visit
The glowing tree is the destination. Leave a quiet area under the title for one large action, **Skapa din första hjälte**. Keep accessibility settings available from the first frame. Load the title art before expensive combat sheets. Respect the existing family access gate where enabled. On an unfamiliar device, offer a way to reconnect to the family before creating anything. Display a new-player state only after the authorised roster request succeeds. A failed request gets **Försök igen**.

# 02-class | Choose what you enjoy doing
Four portraits remain visible in a stable order. Tapping one previews the figure in the middle and changes the description on the right. Show one job, one tool and one signature move. Use role words first, combat statistics later. Select Väktare initially to demonstrate the screen. Every option costs the same and receives equal space. Keyboard arrows should move between classes, with a clear focus ring and check mark.

- **Väktare · Skydda laget.** Take the front. Build Sköldkraft and use Dunderslag to gain a shield.
- **Helare · Läk dina vänner.** Light bolts deal automatic damage. Spend three Ljus on Solstråle to heal nearby friends.
- **Krigare · Slåss på nära håll.** Line up targets in front and spend three Glöd on Jättehugg.
- **Magiker · Trolla på avstånd.** Stay clear of claws. Spend three Gnistor on Runsmäll to hit nearby targets.

# 03-trial | Let children feel the difference
**Prova på stranden** puts all four classes in the same encounter. One crab threatens Ylva. Begin with a charged signature move and a single generous action target. The guardian absorbs the blow, the healer restores Ylva, the warrior hits a frontal arc and the magician bursts a distant target. Show the effect and outcome in words. Offer **Prova igen**, **Tillbaka till klasserna** and **Välj [klass]**. No death, timer, XP, inventory, reserved name or save. Production can reuse Övningsvallen combat logic in an isolated practice session.

# name | Give the hero an identity
A suggested appearance makes the shortest route easy. Enter a name, choose a personal emblem and optionally expand **Utseende** for the current skin tone, hair, hairstyle and starting colours. The prototype models the emblem and name. Production should let every appearance play every class. The four paintings demonstrate jobs and outfits. A child who chooses a healer should be able to make that healer look like them. Keep name and appearance edits when previewing another class. Apply the server’s name rules. For a collision, keep the draft, explain the problem and return focus to the name.

# 04-review | The only permanent decision
Read back the portrait, name, class and **Nivå 1**. Say **Klassen är permanent. Vill du spela en annan klass senare skapar du en ny hjälte.** Offer **Ändra mitt val** and **Skapa hjälte och spela**. There is no permanent write before the final action. Disable repeat submit while saving. On a timeout show the roster result before offering retry. Never create two heroes after a double tap.

# 05-world | First steps in Midgård
Start with a short, skippable arrival at the raven landing. Teach movement with one reachable landmark and offer a guided ride to the village. The prototype cuts directly to Ylva. Show the hero’s face, name, level, health and XP at upper left, the current location above, one tracked goal on the right and a contextual action below. Keep the centre clear. First-time tips disappear when the player performs the action. Each new character can skip familiar controls while starting at level one.

# talk | Quest conversation
Ylva asks for help with **Krabbor i näten**. Her portrait, request, exact objective and reward fit together. A gold exclamation mark offers a quest. A grey question mark means unfinished, a gold question mark means ready to turn in. Pair each with a written status. **Vi ses senare** always leaves without losing existing work. Taking a quest tracks it and returns control immediately.

# combat | Fight and learn
Introduce one signature action. Show the first automatic hit, then teach the three charges and the best moment to spend them. Hazard warnings need shape, edge, timing and a readable direction. Unlock the full action bar gradually. In the prototype each press resolves a whole crab encounter, including automatic attacks. A healer should be able to complete the same solo quest. Production uses the actual combat simulation and damage rules.

# level | Mark a real milestone
Celebrate the hero by name. Show what opened and where to go. Astrid has reached the level-five pass in this example. Ordinary XP gains stay small. A level-up waits for a safe moment and can be dismissed. Use the engine’s XP curve and remaining XP in production. The prototype uses a simplified 100-point bar and Ylva’s existing 40 XP reward.

# gear | Equipment and appearance
Open Packning on the active hero. Put equipped and candidate items side by side, with plain language such as **Mer skydd** and **Kräver nivå 5**. Keep Garderoben for cosmetics. Remove any controls there that change the active class. Shops, crafting and loot should show who will receive the item before a purchase or equip. Show a short equipment preview after changing clothes. The prototype toggles a starter headpiece and records the choice.

# 08-map | Explore without losing your place
Map, journal, bag and party are overlays. Closing any of them returns to the same position. Start the map on the current realm. Mark the player, tracked goal and known routes. Select a destination to set a waypoint. Demo travel jumps between scenes. Production preserves walking, roads, raven travel and physical gates. Quest journal groups active, ready and completed work, with one tracked quest. Never imply that opening a menu pauses a shared fight.

# pass | A gate with a reason
The guard explains the level-five requirement, shows the current hero’s level and offers a nearby useful goal. A higher-level sibling’s hero cannot unlock the pass for a new level-one character. For a mixed-level group, propose returning together to a shared area.

# party | Family play
Use recognisable portraits, names, current hero classes, levels and availability. Show **Bjud in**, **Väntar**, **Redo** and **Avböjt** states. Every player confirms their own invitation. Liv accepts automatically in the demo. When a helper scales down, show their real and effective level with a brief explanation. Preserve earned progress for the child. Switching heroes safely leaves the current party and frees the previous slot.

# gate | At a dungeon door
Replace the old role chooser with the current character and their contribution. Keep the existing pet, food, horn and helper options under preparation when available. Put accessibility and readiness ahead of extra stats. A solo player can see allowed help. A party can see who is ready. Class is fixed at creation. The party leader cannot change anyone’s role. Return to the roster only through a deliberate exit to a safe state.

# 09-crypt | In Draugkryptan
Keep the same health and action positions. Replace the outdoor tracker with one local goal, for example **Hitta spaken**. Use a small room map and clear return route. Warn before stepping onto a collapsing bridge. Show interactive objects with a short verb. The prototype jumps to the final chamber.

# loot | Reward and return
Show the item, recipient and next decision. Offer **Ta på** when suitable or store it automatically. Explain why an unusable item is unavailable. Prevent the same completion from paying twice. After a run, offer a route back to the village or stay with the group. The prototype’s chest is illustrative.

# 10-raid | Utgårds borg
Level ten is the proof-of-concept finale. Show the sun and moon as distinct shapes with names. Each player sees their immediate job, who holds the other stone, and whether the shield is up. Signal a successful pair with a shield break, a sound and text. The demo ends at the cooperative mechanic. Final encounter tuning and party size belong to the game.

# fallen | Falling is recoverable
Explain what remains, where the hero will wake and how to return. Offer an available friendly revive before the shrine. Use the closest safe checkpoint, preserve earned levels and avoid resetting quest work. Do not put an irreversible action here. The example uses the village.

# rest | Ending a session
**Meny → Avsluta för i dag** shows the hearth, level and one line about tomorrow’s adventure. Let the server acknowledge the save before saying **Sparat**. If offline, report the last confirmed state and allow retry. **Byt hjälte** is the shorter path to the roster. In a fight, explain when safe exit becomes possible.

# one | Returning to one hero
Skip the title prompt once the roster loads. Show the last outfit, name, class, level, location and unfinished objective. One large **Fortsätt som Astrid** enters immediately. Keep **Skapa ny hjälte** visible but secondary. On a shared computer, never automatically load a character without the player choosing to continue.

# 07-roster | Returning to many heroes
Preselect the last played hero on this device. A row changes the full portrait, objective and primary button. Enter through **Fortsätt som [namn]**. Distinguish similar names with an emblem, outfit and place. Keep last played first and preserve the rest of the order. Scroll the list independently and keep the selected row visible. The new-hero action never overwrites a save. If creation is restricted, explain who can add a character. Keep deletion outside this flow.

## Claude’s implementation contract

- Inspect the current v2 branch before work. This study reviewed v2/wow-lite at 22ddb5d. Start with packages/client/src/ui/picker.ts and picker.css, shared by the illustrated client, the server creation and roster endpoints, and packages/shared/src/saga.ts. Follow all class-changing paths including training, invitations, wardrobe, Färdporten and reconnects. Keep access controls intact.
- Use character ID as the owner of class, level, XP, learned skills, equipment, quest progress, checkpoint and run eligibility. Create atomically with a required class ID. Derive roles from that class on the server. Reject conflicting class changes through old clients. Preview art and remembered-device settings cannot be authoritative.
- **Proposed defaults for Tobias to confirm before migration.** Allow duplicate classes with distinct names. Share accessibility preferences, control hints and family membership. Keep currencies, personal belongings and progression separate unless an existing shared system explicitly owns them. Preserve family farm and world ownership. Offer one explicit class binding for a legacy hero, with prior progress and items preserved. Show the last class as a suggestion. Back up saves before migration. Do not auto-bind a legacy hero from its last dungeon appearance.
- Use the approved Nordic Storybook Fantasy look. Main surfaces are deep blue-green #091D23, text #FFF4D8, accent #FFDA8B. Reserve filled amber for the primary action. Use a sturdy serif for titles and clear sans serif for tasks. The World Tree anchors creation, the hearth anchors return. Support text enlargement, reduced motion, keyboard navigation, controller focus and touch targets at least 48 CSS pixels. Avoid hover-only instructions. In portrait, stack details under the role list. Never cover enemy warnings with interface panels.
- Ship in three testable stages. First secure save ownership, creation and migration. Then implement the roster, class trial and first quest. Finally remove in-run class selection, connect progression and verify party, dungeon, raid and return flows. Demo-only controls, sample heroes, prototype storage and scripted travel stay out of production.

## Acceptance checks

1. A player can try all four jobs and back out without creating a save. Their name survives changing a preview.
2. A level-five guardian who makes a magician gets a level-one magician, no pass access and an untouched guardian. Trying a forged class change fails on the server.
3. Two siblings on one device can recognise their own saves. Reopening shows the most recently played hero and the correct unfinished objective. A missing, busy or inaccessible save never leads to a blank overwrite.
4. Double taps, interrupted character creation, duplicate names, lost connection, denied creation and expired invites all have a safe return path.
5. The same hero enters the world, wardrobe, dungeon, raid and reconnects with one class. An equipment change cannot grant another hero a level or change a class.
6. In a family playtest, ask a nine-year-old to explain what starting a second hero does, find their original hero and resume yesterday’s objective without help. Watch for mistaken overwrites, accidental entry or confusing role language.

# Torun · The first 30 minutes

**Yes, I would come back.** I want to bring a friend to face Hrolf. The moment that sold me was seeing the first boss at 16 health on my fourth try, then getting a new title, a chest and an open gate. The moment I considered stopping was searching several menus for a cloak the game said I had already earned.

Tested v2/wow-lite `5b9ff155822a93b3143467af2597810b5f45dc5d`. New personal save, level-one Krigare, separate checkout, pnpm illustrated and Chromium. 1200 × 800 CSS pixels, touch emulation, pointer and arrows/number keys. No teleports, seeded loot, save edits or internal navigation. Times are elapsed from opening the page, including loading, screenshots and browser automation delays. Last capture at 30:09. This is a director’s playthrough with prior game knowledge, not a usability study with children.

## The journey

**0–4 min · A safe first choice.** The axe preview made the class decision concrete. The confirmation clearly explains that another class needs another hero. Ylva and the net are visible together at spawn. Keep that composition.

![Class selection](class.jpg)
![Try the axe before committing](trial.jpg)
![Torun arrives](spawn.jpg)

**4–8 min · The hook.** I saved the net, then found something in it that should not be there. I accepted both beach tasks but chose to follow the splinter northwest instead. The book let me change course without losing the beach quests. Hallvard’s story of the dead waking up was a good payoff for asking around.

![Ylva finds the splinter](turnin.jpg)
![Two possible destinations](reward.jpg)
![Hallvard offers a reason to follow the clue](elder.jpg)
![Four objectives, all kills or drops](logbook.jpg)

**8–13 min · Becoming competent.** I guessed that Rusa was the move Hugin meant. The stun and heavy hit worked. A 117 hit helped me reach level 2. I then spent about a minute checking equipment, wardrobe, pack and Sagan. My first earned cosmetic had no clear destination.

![The combo lands](combo.jpg)
![Level two and the crypt quest at three of five](credit.jpg)

**13–20 min · Four attempts.** Gravväktaren brought rats into the fight. I died three times, experimented with movement and attack timing, then won without potions on attempt four. I cannot isolate timing from critical hits or the client’s low frame rate. The short walk back and saved quest counts made another attempt attractive. The title Vandrare appeared immediately. I searched a side room and got two potions when I had none left. That made exploration useful.

![Warning ring](crypt2.jpg)
![First defeat](phase.jpg)
![Close on the fourth attempt](after4.jpg)
![Level 3, title, gate and chest](verdict.jpg)
![A useful detour](bonus.jpg)

**20–30 min · A good reason to return, a poor way to leave.** Hrolf summoned warriors and beat me. I wanted to turn in Hallvard’s quest, restock and come back with help. Lag showed only Torun. I saved, resumed at the checkpoint and retraced empty rooms from memory. It took roughly four minutes from resume to the outside, including input and capture overhead. I reached Midgård with Hallvard still waiting. I did not turn the quest in.

![Hrolf’s chamber](king.jpg)
![A solo party](party.jpg)
![Back in Midgård](outside.jpg)

## Implementation handoff

### P1 · Astra Development · One objective across the crypt, save and return

Pin De döda vaknar, enter the fixed Draugkryptan, kill skeletons, then rest and return through the roster. The tracker changed to Sigrun while the journal counted 1/5 to 3/5 and then 5/5. The farewell screen said Sigrun, the roster correctly said Hallvard, and the resumed HUD said Sigrun again. Outside, Hallvard returned. This is a separate area case from the Jotunheim pass in #164.

Extend the zone handling in objective.ts to the fixed dungeon. Share the result with the farewell card. Test 1/5, 5/5, switching pins, no pin, rest, reconnect, exit and real town guidance. Keep the count in combat. Once ready, show “Gå ut ur kryptan och prata med Hallvard” and point to the exit, never an absent NPC.

![Tracker inside](inside.jpg)
![Book still follows Hallvard](insidebook.jpg)
![Hand-in available after defeat](afterdeath.jpg)
![Wrong farewell](save.jpg)
![Correct roster](returning.jpg)
![Wrong again on resume](resumed.jpg)

### P1 · Opus · Make the first rewards usable

Reach level two, inspect Sagan, Garderoben → Mantel, Packning and Utrustning. Defeat Gravväktaren, open the chest and, if awarded Ringbrynja, inspect Rustning. Repeat after reconnect and leaving the crypt. Both tabs gave the empty collection message. The two rewards were not accessible through these routes. This does not establish save loss.

Trace shirt_vandrarmantel and shirt_ringbrynja through the owned clothing list, the outfit system and the separate looks collection. The catalogue classifies both as shirts. menus.ts reads me.wardrobe while the visible looks screen filters pieces. Expose earned clothing in the visible wardrobe with the expected category and a direct “Visa i Garderoben” from the reward. Confirm what is cosmetic. Test preview, equip, remove, re-equip and resume, including the painted character and existing axe. Check a second hero stays independent. Report any missing wearable layers by slot and view. Both reward icons exist.

![Sagan marks the cloak earned](saga.jpg)
![Empty cloak panel](cloak.jpg)
![Chainmail drop](loot.jpg)
![Armor inside](armor.jpg)
![Cloak after leaving](outcloak.jpg)
![Armor after leaving](outsidegear.jpg)

### P1 · Astra Development · Help me leave the fixed crypt

From the checkpoint before Hrolf open Karta. It says there is no painted map. At the entrance there is a small blue portal but no contextual exit label. I reached it and tried tapping, Space and E. I got out after facing the portal and using the hand action. The button still read Slå. Help described step-based runs.

Wire the existing maps.draug (map_draug.webp, 1024 square over 64 × 64 tiles) in hearthhud.ts for the matching fixed layout only. Mark hero, way out and discovered checkpoint. Label the nearby action “Gå ut till Midgård”. Test walking away, touch and keyboard use, resume at the far checkpoint, both map settings, and returning with quest progress. Never place this static map on a procedural stop. Give fixed areas their own help. No teleport or combat skip required.

![Unavailable map](cryptmap.jpg)
![Back at the portal](route7.jpg)
![Hand control help](controls.jpg)
![After taking the exit](outside.jpg)

### P2 · Astra Development · Match the lesson to the controls

Accept Krabban i nätet, target at range, approach and attack. The prompt still asked me to tap while the target was taking damage. Fight on the northwest road. Hugin names Stormsteg while button two says Rusa. I guessed 2 then 1 and got Kombo. Hallvard also offers “+2 stjärnaor”.

Use the same localized action label in shared/src/sv.ts and the bar. After attacks begin, retire the tap prompt in hearthhud.ts. Show “Rusa, sedan Jättehugg” when usable, hide when complete and respect remaps. Format one stjärna and multiple stjärnor. Check keyboard, touch and the other classes.

![Already fighting](after.jpg)
![Compare the tip and second button](trail.jpg)
![Two-star reward](elder.jpg)

## Creative decision

Keep the optional clue route. Use #158’s root at the threshold to confirm why the player came. Let the first boss’s opened gate and Hrolf’s challenge carry the invitation back. A useful return card could read “Gravväktaren är besegrad. Hrolf väntar.” Keep the pinned hand-in as the actionable objective. This copy is a proposal, separate from the observed bugs.

## Scope and art

Runtime missing list was empty at the end. Checked missing-art.md on the same live engine head against the art index and Art-delivery.md at e0e1f29. The fixed map, portraits, nets, splinter, reward icons, rock and water are already supplied. No new painting requested by this run. No physical tablet, multiplayer, final boss victory, complete beach hunt, other class, procedural dungeon or pending source-branch fixes tested. Software rendering slowed input and loads. Do not extrapolate exact times or damage balance to a child on hardware.

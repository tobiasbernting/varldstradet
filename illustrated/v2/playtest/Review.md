# The first promise of Midgård

Creative review for Opus · v2/wow-lite · 22ddb5d · illustrated local server, new profile Saga, 1280 × 800 Chromium with touch and keyboard. Observations from one adult playthrough. Verify with children before tuning difficulty. The separate Vid härden prototype is the design target.

## Recognition before customisation

![Opening](first.jpg)

Keep the sleeping fox. Use that fire as the stable backdrop when the player returns. On a fresh save, replace the empty list with one obvious action, **Skapa din första hjälte**. Keep the settings corner. Hide the exposed strip of tiles at the right.

![Creating Saga](new.jpg)

The illustrated adult and the tiny blue-shirted pixel figure give different answers to “Which one am I?” Carry one face, class silhouette and emblem through the portrait, world, roster and party. Only offer changes the player can see reflected. Preview all four classes at the shore, then confirm **Saga blir helare. Vill du spela en annan klass senare skapar du en ny hjälte på nivå 1.** Keep progression separate. Sigrun can teach that class at the first milestone.

## One invitation at a time

![Help](help.jpg)

The help library is useful on demand. Dismissal should never be the first skill. Show a movement cue appropriate to the active input, retire it on movement and offer interaction when in range.

![Town](tinget.jpg)

The luminous gate wins attention. The quest points west. The route to the new world is east. I initially tried Hugin. The travel bird only partly fits at the right edge.

![Travel bird](walk.jpg)

Keep Tinget as a social destination. For a new character, carry the beach trial into Midgård. If Tinget must stay first, place the painted roost in view, title it **Flyg till Midgård**, dim the gate and have Hugin fly to the perch. A distant tap currently turns the hero. Acknowledge it with a footprint and **Gå närmare**, then switch **Använd** to **Flyg** when adjacent.

## The crossing is where the style breaks

![Midgård landing](land.jpg)

Keep the carved round landing stone. The blue cloak and its folds are easy to recognise. The pitch changes dramatically around it. A blocky raven on a post, trees shorter than Saga, a road made of square steps and a green map over white terrain make it feel as though we opened a second game. This is the current integration state. The art branch has separate resources. Judge the final paintings after integration.

![The path](road.jpg)

**Art pass for the next build.** Start with a single camera view at the landing. Use the existing painted material variants, a feathered verge and wheel ruts. Add ochre grass showing through thin snow. Cluster a few tall pines with overlapping crowns outside the walkable strip. Set full trees at roughly two to three standing heroes high. Keep the centre of the trail low contrast. Ground feet, trunks and the perch with the same soft contact shadows. Give both ends of the route the same carved post and gold travel knot. Echo the trail on a simplified map with a visible player marker and a gold objective. Preserve geographic accuracy when changing the season.

**Visual language.** Keep the warm timber, blue wool and carved gold from the hearth. Use a dark spruce field with a thin brass edge for menus. Replace platform emoji with the painted icon set and text. Reserve bright gold for the next action, ice blue for magic and a red outline plus shape for danger. Keep text on solid backing. Test at tablet size and in greyscale.

**Timing.** My objective became “Prata med Ylva Havsdotter” while a card told me to target a monster on an empty road. Delay targeting help until the first enemy is visible. Give the objective a live bearing and introduce one visible destination at a time. The landing and Ylva are 24 tiles apart horizontally and 66 vertically. Keep the long road for exploration after the player understands why they are travelling.

## Stage the first conversation

![A bench between Saga and Ylva](ylva.jpg)

Ylva stands at (54,51). The bench at (54,52) stopped my direct approach from the south. I had to circle it to talk. Shift it two tiles east, test the path from the road and put torn nets and red floats beside her. Let the player recognise her occupation from across the square.

![Ylva’s offer](dialog.jpg)

Keep “Mina nät är trasiga igen. Det är krabborna.” It gives a person, a problem and an implied action in two sentences. Use her painted portrait. Make the first offer a short conversation with one action, **Jag hjälper dig**. Let claws collected during it count toward the follow-up. Show that secondary offer on return. The current two-card view cuts off the second action and advertises a star while the quest data also assigns 40 XP. Show what the player will actually earn.

![After acceptance](quest.jpg)

The immediate 0/4 update works. Keep “norr” in the collapsed objective, mark the cove and replace the giant exclamation point with a small secondary marker. The current camp anchors are (62,13), (92,13) and (132,12), from packages/shared/src/zones.ts. For a first quest, put a single encounter at a torn net within sight of the giver. Save the four-crab sweep for a second outing. Make the last crab release a black root splinter that points toward Draugkryptan. Ylva already links the growing monsters to the crypt in her optional dialogue. Let the player discover that connection through action.

![Fog north of the village](beach.jpg)

Opus’s changing light is worth protecting. In the fog, a pool of warm light separates Saga from the violet trees. Keep that value pattern, make the trees a believable height and leave a few dark stepping stones or red fishing floats visible along the critical route. Give mist a ceiling during the first lesson so a child can always find the next landmark.

![Night in the forest](sea.jpg)

Crossing the woods, I hit several solid obstacles in succession. Plants the height of Saga’s knee blocked travel. Reserve collision for obvious rocks, broad trunks and other substantial forms. Make saplings and low brush part as the hero moves. Pull the brightest centre of the nighttime light down in intensity so the cloak remains legible.

## The return should answer “Where was I?”

![Returning to Saga](resume.jpg)

The same-session reload remembered Saga, highlighted the correct row and made the hero easy to select. Keep that behaviour. Trade some empty space for **Fortsätt som Saga**, the last safe place and **Krabbor i näten · 0/4**. Show class and level once creation assigns them. Keep **Skapa ny hjälte** separate. When siblings share a device, keep the roster visible and let them recognise their own emblem.

![The same forest after rejoining](stable.jpg)

**Repro for Opus.** On the illustrated server, take the raven from Tinget, accept Ylva’s quest, walk to approximately (65.34,22.23) in Midgård and reload the tab. Select the same hero. I recovered the same coordinates and objective, but the small illustrated trees had become large pixel trees. Compare the night image above. This persisted through a second capture. Check art loading for direct zone entry versus travel from Tinget, including the fallback if assets load late. Verify identical silhouettes, ground contact and collision at the same camera position across both routes. Cause unconfirmed.

Scope ends at rejoining with an active quest. I did not finish the crab fight, test family multiplayer or run a dungeon or raid. Local memory only. Browser performance here is unsuitable for judging tablet frame rate.

## What to build beyond the opening

1. **A village that remembers.** After the first turn-in, replace the broken net with a mended one, show fish on the racks and have Ylva greet Saga by name. At the hearth, let a small red float hang beside the last-played hero. Keep personal quest state separate in co-op. The first reward is seeing that someone is better off because you came.
2. **Four ways to be useful.** Reuse the same rescue for the class trial. The guardian intercepts a charge, the healer restores an injured deckhand, the warrior breaks a claw grip and the mage freezes the surge. Each gets the same rescue outcome. Let any one class finish solo. Show the class action again in the first real encounter.
3. **A family ritual.** Let a returning parent choose **Möt Saga** and see the child’s current objective and a safe meeting point. A helper can hold a rope while the child frees the net. Solo, tie the rope to the post. Scale assistance, keep independent experience, respect zone locks and let the quest owner finish the conversation.
4. **A reason to come back.** Grow one branch of the World Tree with each chapter, hanging a token for the family to inspect together. Show who found it and where. No streaks or missed-day penalty.

## Review gate for Opus

Start with the first playable sequence. Check creation, one rescue, one visible consequence, exit and resume before expanding other zones. Then verify two heroes on the same account. Play with a nine-year-old on tablet and keyboard without explaining the controls. Ask “Which one is you?”, “Who needs help?”, “What changed?” and, the next day, “Can you find your hero again?” Log first wrong turns, repeated taps and adult prompts. Target a meaningful class action within a minute of gaining control, with no help popup required. This is a proposed test target.

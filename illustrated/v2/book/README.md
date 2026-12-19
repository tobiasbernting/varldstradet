# Min äventyrsbok · Opus handoff

Open [Aventyrsbok.html](Aventyrsbok.html) locally. This standalone interaction design uses synthetic Krigo progress and a static world illustration. It never writes to the game. The prototype remembers the tracked row and minimap visibility in browser storage when available. Run `node bundle.cjs` here after editing book.html. The axe crop comes from equipment.jarnyxa.

## Find the next action

![Quest log](log.jpg)

- Send the Uppdrag button, the tracked objective and J to the quest log. Today HearthHud emits vt:journal and Saga opens renderJournal. Split the quest log from Sagan, Samlingar and Utrustning. Keep existing chapter, level, wardrobe, collections and equipment functions accessible. The secondary pages here only demonstrate navigation.
- Default to Aktiva, including ready hand-ins. Show Pågår, Lämna in and Klara as distinct filters. Show counts as well as status text. Give each empty filter a short message and a way back. If a new player has no accepted quests, show the next story lead and its location.
- Highlighting a row previews the objective. Only Följ uppdrag changes tracking. Keep one tracked id per hero across sessions. Sluta följa clears only the pin. After completion keep the archived entry and suggest the next available task without silently replacing a different pin.
- Bind goals, counts and rewards to server progress. Use the same tracked id in the roster, rest screen, HUD and both maps. Keep it across reconnect, independent of other players. When ready, switch the target from the hunting area to the giver. Claim only through the server at the giver. A finished entry never grants rewards again.
- The prototype uses mg_krabbor, mg_klor, mg_ulvar and mg_tander as examples. Display the direction in the objective. A map opened from a quest should highlight that quest, then return to the same selection, filter, focus and scroll position.

## Find the way

![World and minimap](hud.jpg)

- Keep M and Karta for the large map. Give the painted minimap its own toggle, **Visa minikarta / Dölj minikarta**, with an accessible pressed state and N when unbound. The toggle remains reachable while hidden. Expose the same preference in settings. Honour text input and existing remaps. Do not steal the gamepad battle mark.
- Use one saved local visibility preference. Default on. Hide the minimap under full-screen panels and restore its previous state on close. A hidden minimap must stay hidden on relog. The tracker, target and large map continue working independently.
- Crop the active painted map north up, centre on the hero and clamp to its real bounds. Use the actual aspect ratio, a round player marker and a gold diamond for the target. For distant targets clamp the marker to the edge with a directional tip. Show the next pass for other realms. Hide undiscovered rooms. Use the [new maps](../Art-delivery.md) only for matching layouts.
- Reserve a top corner outside combat controls. Keep the primary quest visible when the minimap is off. Leave the six abilities a dedicated row independent of the dock. The demo omits combat controls. Check touch hit areas with all six visible.

## Meet Ylva

![Conversation](dialog.jpg)

This example is mid-quest at 2/4. Use **Jag hjälper dig** for the initial rescue, **Visa stranden** for an active hunt and a clear turn-in action when complete. The secondary quest opens separately. Keep the portrait square, remove emoji and retain a visible close button and accessible footer. See the [portrait and weapon diagnosis](../Art-delivery.md). Krigo must carry the equipped axe in the world and have it in the gear slot.

## Acceptance

1. On a clean hero, find a lead. Accept two tasks. Track the second, inspect the first and return to the world. The second stays pinned.
2. Toggle the minimap off, open and close the big map, switch heroes, reconnect and toggle it on again. Check marker positions by the village, beach and map edges.
3. Complete an objective. Verify the destination becomes the giver. Hand in, reconnect and verify the reward was applied once and the task moved to Klara.
4. Test keyboard and touch at 1280 × 800, 1024 × 768 and portrait 820 × 1180. Include long Swedish names and a long list. Verify no hidden controls, overlapping combat targets or keyboard focus traps. Check the first spawn and saved warrior in every direction.

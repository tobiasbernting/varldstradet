# Opus · The first journey

[Playtest history and implementation briefs](History.md)

[Read the playtest with 14 screenshots](Review.md) · [Offline edition](Playtest.html) · [Character and save contract](../ux/Claude-UX.md) · [Prototype](../ux/)

Reviewed v2/wow-lite at 22ddb5d. Recheck each observation against your current build. The sequence below takes priority over conflicting examples in the prototype. Use its layout, character rules and Swedish copy where compatible.

## P0 · First playable sequence

1. **Hearth.** Keep the sleeping fox. Empty roster gets one prominent action, **Skapa din första hjälte**. Defer the help library to the menu. Offer a reversible class trial with no save, then name, emblem and confirmation. Each new hero starts at level one with a permanent class, independent XP, gear and quests. Enforce this on the server. Keep legacy saves intact pending a migration decision.
2. **Shore.** Start in Midgård with Ylva and the torn net visible. Reserve Tinget for the first social trip. Teach movement once, then interaction in reach. A distant tap gives a footprint and **Gå närmare**. Show targeting help only with an enemy present. Keep the two southern approach tiles clear of furniture. Let Sigrun teach the chosen class.
3. **First win.** Target one meaningful action in the first minute of control. Show Ylva’s line and **Jag hjälper dig**. Repeat the trial skill on a single crab at the net. See the four variants in the review. Allow retry without loss. Preserve the existing four-crab quest as a later hunt. Track direction as **Stranden norr om byn** with a map marker. Carry earlier claw pickups forward.
4. **Payoff.** Mend the net visibly, reveal the black root, teach the first equipment action and point toward Draugkryptan. Grant rewards once per hero even after reconnect. The red float appears back at the hearth. Party members at different stages must each see their own progress.
5. **Return.** One hero gets **Fortsätt som [namn]** with class, level, place and objective. Several get a highlighted last hero and a separate **Skapa ny hjälte**. Keep the exact hero and unfinished objective after reload. Resume at a safe point if the old location is unavailable.

## P0 · Visual integration

Use the [published index](../../cast/sheets/index.json). Load the same sheets on direct zone resume and raven travel. Reproduce the tree swap in the review before changing the loader. Match terrain, silhouettes and collision on both paths. Preload the visible set before the reveal. Keep upper-left lighting and engine shadows. Preserve weather with enough contrast to spot the next action. Use painted icons, spruce panels, brass focus edges and readable Swedish text. Test keyboard and touch at 1280 × 800 and 1024 × 768.

- Use cast.ylva_havsdotter for Ylva, passes.raven_roost for the perch and cast.flight_raven for the ride. Keep Hugin distinct. Use the same gold travel marker at each end.
- Blend painted grounds along the road. Keep low brush walkable. Allow the canopy to fade. Draw the player and tracked goal over a geographically aligned map. Recheck bounds against the latest zone layout.
- Keep a single recognisable identity through picker, play and party. Show only customisations reflected in play. Keep the help panel available on demand.

## P1 · Village and combat

Stage net repairs, smithing, inn activity, smoke, critters and passing adventurers around clear walking routes. Use a torn net, black root and matching crypt motif to connect the first quests. Playtest attack cues, recovery and reward legibility before extending the chain. Combat balance, multiplayer and raids were outside this playtest.

## P2 · Family and discovery

Prototype a helper joining the child’s objective, a permanent family tree token per chapter, class discoveries, hidden paths and a hearth recap. Preserve solo completion and separate progress. See the closing proposals in the review.

## Ready for review

Capture first launch, the rescue from each class, before and after the reward, return with one and two heroes, and the same forest after both entry paths. Verify double taps, reconnect during hand-in, a second level-one hero and the original hero’s unchanged save. Watch a child find Ylva and resume the next day without coaching. Record where they hesitate.

## Opening art · first delivery

![Net states and clues](../../cast/sheets/ylvas_nat.webp)
![Dialogue portrait](../../cast/sheets/ylva_portratt.webp)

All five entries are in the shared index. Keep the existing actor for movement. Use the portrait at 128–192 CSS pixels in Ylva’s conversation with her name and one action.

| Entry | Placement |
| --- | --- |
| `cast.fisknat_trasigt` | Torn net at the water’s edge beside Ylva. Keep the landward approach clear. |
| `cast.fisknat_lagat` | Swap in place after the rescue. Both props use a 2 × 1 footprint and (96,181) foot in a 192 × 192 crop. Give them one shared world anchor. |
| `icons.rott_flote` | Red float on the rescued hero’s hearth panel. Use a short label such as **Ylvas flöte**. |
| `icons.svart_rotflisa` | Show **Svart rotflisa** when the net is freed. Echo its blue vein at the crypt door. |
| `icons.ylva_portratt` | Dialogue bust, aligned to the bottom of its frame. |

Register the new prop names in the engine’s object mapping and the three UI keys in the icon lookup. Keep state swaps cosmetic for collision and do not duplicate either reward on reload. Confirm placement in the running engine.

### Index recovery for this revision only

The checked-in index is ready to use. The legacy builder drops v2 data. If reproducing this exact revision, use a disposable clean checkout and run from its root.

```sh
(cd illustrated/cast && node build.mjs --update)
git apply --check illustrated/v2/playtest/rebuild.patch
git apply illustrated/v2/playtest/rebuild.patch
git diff --exit-code HEAD -- illustrated/cast/sheets/index.json
```

This patch is only for the intermediate legacy output. It includes the earlier v2 records. Preserve later additions separately when updating the builder.

# Opus · The first journey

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

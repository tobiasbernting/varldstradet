# Världsträdet · Cast studies 01

See [the wardrobe and world handoff](HANDOFF.md) for updated coverage, rebuild steps and integration notes.

![Painted hero movement and town gestures](motion.webp)

See the [shared plan and Claude’s open decisions](../ART_PLAN.md).

This is a reviewable art package for `poc/illustrated-2.5d`. The client still uses its existing assets until the integration PR. Review the paintings before changing gameplay.

## See the motion

From the repository root, run

```sh
python3 -m http.server 8110 --bind 127.0.0.1 --directory illustrated/cast
```

Open [the cast viewer](http://127.0.0.1:8110/review.html#krigare). Pick an actor, clip and direction. The large study and the small sample use the same painted frames. Click any thumbnail to hold it. **Pivots** marks the contact point. Toggle **Backdrop** to check edges against light and dark. One-shot clips hold briefly and repeat here for inspection. Reduced-motion preferences start playback paused.

## Art direction

Keep the warmth of a painted Nordic storybook. Use darker outer edges, broken brushwork in wool and fur, and small bright planes on metal. Read the character first at 29 world units, then at portrait size. Keep cast shadows, spell light, weather and particles independent so the original lighting can reach the characters.

- Väktare leads with a cobalt shield. Keep the gold spiral legible through the bash.
- Krigare has a low stance, copper braids and a red mantle. The shoulder should lead the strike.
- Helare has flowered braids and ivory cloth under moss green. Open hands mark the healing beat.
- Magiker retains the existing purple silhouette and release timing. Hird uses a weathered blue cloak and cropped grey beard.
- Stina hammers, Sigrun directs her staff and Heimdall blows his horn. Keep their work gestures readable behind speech bubbles.
- Separate each region by material and silhouette. Crypt iron oxidizes green, ice forms sharp blue planes, the forge glows through black crust and the grove has broad rounded caps. Keep a boss recognizable next to its minions without relying on tint.

## Shared plan

| Pass | Art direction and assets | Claude's integration work | Acceptance |
|---|---|---|---|
| 1 · Cast inventory | Publish the painted sheets, clips, pivots, gallery and ID checks in this folder | Review the format before wiring it up | Each shared ID resolves, every clip indexes a valid crop |
| 2 · Heroes and town | Refine gait, handedness, gesture poses and weapon grips from in-game captures | Bind class, facing, movement, action, hurt and down states. Drive town gestures from dialogue and work cycles | Walk and sprint in four directions. Check releases, feet, prompts, reduced motion and multiplayer |
| 3 · Dungeon pilot | Use Draugrkryptan first. Refine Hrolf and the crypt family’s painted anticipation, impact, hurt and defeat | Bind server tells and hit times, load sheets per encounter and retain original collision | Review a seeded run at game zoom with the HUD, light and VFX on |
| 4 · Remaining regions | Expand the short creature studies by encounter, then add pet emotes, saddle anchors, rider poses and equipment layers | Wire the same mapping across runs and companions, test memory and loading | Check every encounter, every mount and a mixed party before retiring fallbacks |

Keep art and game changes in separate PRs against the PoC branch. Review a small capture at actual zoom and a slowed replay together. Log feedback as actor ID, view, clip, frame number and screenshot. Preserve IDs and clip names across repaints. Coordinate incompatible format changes first. No main merge or deployment.

## Handoff

Only `sheets/index.json` and the referenced WebPs are needed by a consumer. Load by sheet name and cache shared rows. The 41 new full-resolution PNG masters are archived separately as `varldstradet-cast-masters-v1.zip` to limit Git growth. The viewer needs only the committed files. The three existing Magiker masters stay in `../originals`. See [roster.json](roster.json) for row order and motif descriptions. Shared data remains authoritative for names, movement, size and abilities.

- Look up `cast[id]`. The starting hero uses `hird`. A companion with a class uses its class ID. Village extras use `farmer`, `bard`, `boy`, `sheep`, `hen` and `goat`.
- Use `clips[kind][animation]`. Frame indices are local to the selected view and zero based. Duration `ms` is per frame or an array in playback order. A non-looping clip finishes once. Gameplay clocks override preview cadence.
- Select `views.down`, `views.up` or `views.right`. Mirror right around the pivot for left. NPCs use down for idle, talk and gesture. Creature studies have one angle. Keep the most recent horizontal direction during vertical movement.
- Resolve `frame = view.frames[index]` and load `frame.sheet ?? view.sheet`. The atlas crop uses top-left pixels `x,y,w,h`. Translate to ground contact, scale by desired standing height divided by `view.height`, multiplied by `frame.scale ?? 1`, reflect X if needed, then draw at `-px,-py` with size `w,h`. Pivots are local to each crop. Keep scale constant for a view so a kneeling figure stays short.
- Heroes have 48 paintings each. The 260 ms action reaches frame 10 at 110 ms. Fall and rise share the down pose. NPCs have twelve directional walk paintings and four front poses. The six village extras use the smaller creature format.
- Creature rows are four painted poses each. Idle holds the first pose. Movement and action reuse poses. Interpret the last as a lunge, gesture, gallop or change of state according to the actor. Hold static scenery such as webs still. The crypt group and 18 saga bosses have a second strip with tell, strike, recoil and defeat poses (indices 4–7). Other creatures still need dedicated hurt and defeat art where applicable. Rider composites and interchangeable weapons are future passes. Check mirrored equipment, aim, repeated strides and scale in context before approval.

## Rebuild

For a full rebuild, extract the separate master archive into `illustrated/cast/` so that `source/*.png` sits alongside this README. Verify with `sha256sum -c masters.sha256` in this directory. With Node 24, workspace dependencies and ImageMagick 6 with WebP support, run `node illustrated/cast/build.mjs` from the repository root. The build compares the roster against shared IDs and checks clip references. It finds transparent gutters and trims against the exported alpha. Inspect warnings about ink on a cut. Use `guides.json` for exceptions. Row boundaries use `y`, column boundaries use `x[row]`, optional frame bounds use exclusive right and bottom edges, and `pivot[frame]` stores a local pixel pair. A paper key clears a connected pale backdrop. Alpha levels suppress residual haze. Always review the new WebPs on both backgrounds.

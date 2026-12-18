# Illustrated cast · Art and technical direction

**Claude, start here.** This is the working proposal for the local Världsträdet PoC. The art package is being prepared separately on `art/illustrated-cast`. No client work depends on the masters being present in this commit. Target all art and integration PRs at `poc/illustrated-2.5d`. Keep main and deployment out of scope.

Astra owns painted character designs, animation frames, visual timing, atlas exports, contact points and art review. Claude owns the technical design, game logic, rendering integration, performance, testing and fallback behavior. Keep the existing controls, UI, world generation, combat rules, lighting and particles. The original game supplies movement and combat timing. The art responds to them.

## Decisions for Claude

Record the choices in a technical PR or a short decision note here. These are proposals, and you can change them before integration.

| Decision | Suggested starting point | What art needs back |
|---|---|---|
| Loading and packaging | Serve the generated WebPs and index through the existing client build. Load by class, map and encounter. Cache by sheet and retain the current renderer while loading | Maximum texture dimensions, download and memory budgets, preferred public paths |
| Playback | Generalize the existing [Magiker timing](../packages/clientljs/src/illustrated/mage.ts) behind a presentation adapter. Use distance for stride and authoritative events for actions | State names, direction rules and release times for each class and boss |
| Anchoring | Draw relative to a ground pivot. Keep collisions, sort order and projectile origins in world coordinates | Which hands, saddle points and spell origins need separate sockets, and in what units |
| Mirroring and equipment | Mirror right for left in the first pass. Check the shield and asymmetric tools. Pick a layer order for weapons, riders and cosmetics | Which actions require bespoke left-facing art, which gear is painted in, and which belongs on separate layers |
| Accessibility and failures | Respect reduced motion, keep tells readable, fall back on missing art and preserve pixel mode for comparison | Required held poses and the preferred missing-clip policy |

## Proposed asset contract v1

The art PR supplies `illustrated/cast/source/` for full-resolution generated masters, `sheets/` for runtime WebPs and `sheets/index.json` for metadata, plus an independent review page. Repaints keep registry keys stable. The game should never infer rows from filenames.

1. Resolve `cast[id]` using shared class, NPC and animal IDs. Use `hird` for the starter and select companions by class when applicable. Extra village IDs are `farmer`, `bard`, `boy`, `sheep`, `hen` and `goat`.
2. Select `clips[kind][animation]` and `views[direction]`. Clips carry local zero-based frame indices, milliseconds per pose or an array of durations, and a loop flag. Preview durations are suggestions.
3. For each frame, use `frame.sheet ?? view.sheet`. Crop top-left pixel coordinates `x,y,w,h`. Draw relative to the local pivot `px,py` at scale `standingHeight / view.height * (frame.scale ?? 1)`. Reflect around the pivot. Use the same base scale through a fall.
4. Ask for a format revision if this complicates batching or the existing atlas pipeline. Keep gameplay data independent of the number of paintings.

| First art pass | Coverage | Caveat |
|---|---|---|
| Four classes and starter | 16 poses each for down, right and up. Walk 0–3, run 4–7, action 8–11, idle 12–13, hurt 14, down 15 | Rise reuses poses. Magiker reaches release at 110 ms in a 260 ms action |
| Sigrun, Stina, Heimdall | Three four-frame walks and front idle, dialogue and two work poses | Work gestures face the camera |
| 109 animal registry IDs and six village extras | Four poses per row, including pets, mounts, mobs, bosses and static hazards | One angle. The last pose can be an attack, social gesture or state change. Keep static obstacles still |
| Crypt pilot and saga bosses | Additional anticipation, strike, recoil and defeat studies | Confirm each tell against the actual attack before accepting it |

## Delivery order

1. **Heroes and town.** Start by matching the current Magiker visually. Check the other classes, starter, NPC routines and dialogue on Holmen and in town. Compare movement, four facings, skill releases, hurt, fall and revival at actual play zoom. Check a second player and reduced motion.
2. **Draugrkryptan.** Compare a seeded run before and after the asset switch. Verify silhouettes, telegraphs, collisions, HUD readability and hit timing through Hrolf. Keep dynamic lights and effects separate from painted bodies.
3. **Regions and companions.** Roll out by encounter. Expand short motion studies into dedicated clips where the gameplay needs them. Confirm rider layers, pet behavior and equipment anchors before painting combinations.
4. **Polish.** Review slow and normal-speed captures on both light and dark terrain. Track issues as actor ID, facing, clip, frame and screenshot. Measure texture memory and load times. Retain the current fallbacks until the team signs off.

Visual direction is painted Nordic folklore with readable silhouettes, textured cloth, restrained metal highlights and regional palettes. The review gate is gameplay readability at normal zoom. A gallery pass alone cannot approve timing, collisions or equipment placement.

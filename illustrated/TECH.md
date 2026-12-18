# Illustrated cast: technical decisions

These are the answers to the open decisions in [ART_PLAN.md](ART_PLAN.md). The contract is Astra's `illustrated/cast/sheets/index.json`, used exactly as described in [cast/README.md](cast/README.md#handoff).

| Decision | Choice |
|---|---|
| Who reads the index | Only `packages/art-illustrated/cast.ts` (pure functions) and `packages/clientljs/src/illustrated/cast.ts` (drawing). Gameplay code (`packages/shared`, `packages/server`) never imports art. |
| Loading | The client bundles the WebPs from `illustrated/cast/sheets` through Vite. At start it decodes one sheet at a time and cuts every frame into its own canvas at 4 atlas pixels per world unit. The frame's foot pivot sits at the bottom centre. Then it packs the frames into the game's 2048 atlas. The full paintings are never held in memory together. Loading only the sheets an area needs is the next step. |
| Sizes | Heroes stand 29 world units tall and town people 28. Creatures keep their PoC heights (`creatures.ts`), or else 1.25 × their pixel-art height. The scale per view is `height / view.height`, so a kneeling or fallen pose stays short. |
| Playback | The game's clocks choose the clip, and the clip's `ms` chooses the painting. Walk and run follow the walk clock, idle follows real time, and fall and rise run from the moment the hero went down or got up. A hero's `action` is fitted into the game's own 260 ms action clock. The spell's release time is read from the clip: `events.release`, or else the third painting (110 ms for Magiker). |
| Mirroring | Left mirrors right unless a `left` view exists. NPCs turn to the camera for clips their side views don't have. Creatures have one angle. |
| Equipment | A painted hero on foot holds their painted weapon and shield. Equipped gear stays equipped but isn't drawn, the same as the PoC's Magiker. Mounted heroes keep the original rider art. Layered weapons and hats wait for `sockets` in the index. |
| Missing art | An actor, view or clip missing from the index falls back to the PoC painting, and then to pixel art. `?art=pixel` still compares against the original. |
| Reduced motion | No breathing idle, no hurt flinch, no rise stumble, and a fall shows its last painting at once. |
| Gate | `packages/art-illustrated/cast.test.ts` runs in CI. It checks that every id is a game id, every crop lies inside its sheet, every pivot lies inside its crop, every clip frame exists in each view that plays it, every timing point exists, and no sheet is larger than 2048. It also checks that every class and the starter has all hero clips in all four facings, and that each release falls inside the action clock. |

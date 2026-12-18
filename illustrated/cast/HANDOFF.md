# Illustrated art · Garderoben and the world

Run `node illustrated/cast/build.mjs --update` with Node 24 and ImageMagick 6. This rebuilds the terrain, wardrobe sheets and index from the tracked art without the first cast's master archive. The packed WebPs and their crop tables are the inputs for the other sprites. The optional `pack.mjs` takes a directory of replacement PNG grids named like the sheets (look1–10, loot1–6, world1–8, petgear, friends2, den2, young2, steeds2, village2). Run it from this directory with the full grid collection before updating the index.

## Playback

Hold idle when a clip is missing. For the wanderer, idle is bound. After rescue, hold freed between walks. Hero release is local frame 2 at 110 ms. Combat hit is local frame 1 at 160 ms, pending the server warning table. The other moving creatures use wild.hurt and wild.fall. The five right-facing riders use their seat pivots on the mount's saddle socket. Mirror the whole combination for left.

## Wardrobe

Remove the client-side down flag for jarnsvard when adopting this package. The new sword points up. All weapon grips and shield grips are crop-local pixel pairs. Draw the grip at the hand or offhand socket. Use head for hats. Use the same scale and reflection as the hero for all socket coordinates.

Look up `looks[pieceId + '@' + classId]` first, then `looks[pieceId]`. The plain entry also serves as the item icon. Select `entry.ways[way]` if available, then `views[direction]`. Mirror right for left. Signature weapons use their base colours. The two difficulty palettes come from the set definitions. Tiers and particles remain live effects.

Shirts, pauldrons and cloaks are overlays fitted to each eligible class. The four classes each get a separate cut for the two universal sets. For cloth, multiply the view's crop scale by the hero's standing scale and align px,py to the named socket. Draw cloaks behind the body from the front and over the body from the rear. Keep shields in front when facing the viewer. Check layering around existing painted helmets, cloaks, shields and the wizard brim, especially on side strikes and falls. The socket positions are visual estimates.

Pet accessories live in petLooks under the shared pet piece IDs. Their pivots attach to head, neck or back on the companion. Hugin uses hugin.clips.land, up, down and fly.

## World and UI

Use icons or equipment by item ID. Objects use cast and the registry footprint. The saga_wall tile retains the chapter-specific wall faces and caps. The five extra kit tile lists chasmEdge, riverEdge, lavaEdge, iceEdge and bossEdge index the chapter floor view. The lower edge meets the second ground. Rotate around the centre for the other orientations. The standalone crossings map contains the bridge paintings and hazard studies until terrain IDs are assigned.

The hall and trunk use frames 0 to 3 for day, snow, night and snowy night. The nine door centres are in world pixels from the trunk's left edge. Growth overlays accumulate in leaf, orb, blossom and rune order.

Use scenes.hearth for Vid härden on the Vem är du? page. Preserve the fire and sleeping dog near the focus when cropping. The painting is static, including the dog and window. An optional fire flicker and rising sparks can sit over the flames. Hold the still image for reduced motion.

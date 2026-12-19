# Starter weapons · Saga and the four classes

[4401a4b7473a1b966d8a041121e7cb3c80a4aeae](https://github.com/tobiasbernting/varldstradet/commit/4401a4b7473a1b966d8a041121e7cb3c80a4aeae) · targeted follow-up to [the renderer checks](Crypt.md). **#154 · P1 · Integration · Return to Ready.** Equipment persisted correctly. Side poses still need alignment work.

## Observed in game

Create a Magiker, open Packning → Byt utrustning and try Ta av. The game refuses removal and retains Ekstav. Equip Runsvärd. Rest, wait for Sparat., return to the roster and press Enter. The sword remains equipped with one staff in the bag. Swap back and hold the right arrow. The staff crown peeks out behind the hood while the forward hand appears empty. On the front-facing idle pose the foliage overlaps the face.

![Rightward walk](walking.jpg)

![Removal feedback](Sagarefusal.jpg)

![After equipping the sword](Sagablade.jpg)

![Roster return](Sagaresume.jpg)

![Restored staff](Sagarestored.jpg)

The temporary markers on return match #153. The removal button is tracked separately under #160. Neither needs a duplicate ticket.

## Rendered pose comparison

![Four classes, six poses](poses.jpg)

This diagnostic composite uses the integrated client’s loaded atlas and draw coordinates. Rows show Väktare, Helare, Krigare and Magiker. Columns show front idle (12), mirrored and normal side walk (2), rear and front attack (10), then side attack with Runsvärd (10). The fixture uses copied class states without headgear, with the actual cast.hero and skin.gear outputs sorted by depth. These are sampled poses, not six separate combat encounters.

The two staff classes lose most of the shaft behind the body in both side views. The measured horizontal difference between the final grip and the hand socket was +4 world units facing left and −4 facing right. The sampled sword and axe grips had zero added offset. On Krigare’s side attack the sword crosses the forearm behind the fist. Matching a socket alone cannot prove visual contact with the hand.

## Implementation and acceptance

Opus should trace the long-weapon branch in packages/clientljs/src/illustrated/skin.ts, especially the fixed four-unit adjustment after cast.gear resolves the grip. Keep the grip attached while changing angle or draw order to clear the face. Compare socket markers against the painted fist on right frame 10 before changing any shared coordinates. If socket data itself needs revision, return the affected class, view and frame to Astra Art. Avoid shifting every weapon globally.

Require one visible weapon, readable face and a grip at the hand in both directions during walk and attack. Check the UI preview against the world. Repeat removal, swap and reconnect without granting another item. Capture the same six poses for each class on the integrated fix.

## Persistence evidence and scope

The illustrated client ran from a separate checkout with pnpm illustrated. Chromium used a 960 × 720 touch viewport and 0.65 raster scale. A local proxy routed game requests to a second disposable instance of the same Game and MemoryStore, seeded with one extra Runsvärd per newly created hero. No engine files were changed. Saga used the UI. Four additional heroes exercised the server protocol directly. Each of the following 12 checks saved, disconnected and reconnected. In each case the bag held exactly one copy of the other weapon.

| Class | Removal refused | Swap saved | Starter restored |
|---|---|---|---|
| Väktare | jarnsvard | runsvard | jarnsvard |
| Helare | ekstav | runsvard | ekstav |
| Krigare | jarnyxa | runsvard | jarnyxa |
| Magiker | ekstav | runsvard | ekstav |

The runtime missing list stayed empty. All four weapon crops and grips exist in the shared art index. The refreshed missing-art list and Art-delivery.md show no new painting request. The bedrock sheet is awaiting integration under #169. No physical tablet, production saves, normal acquisition of Runsvärd, cosmetic overrides or complete dungeon run were tested here.

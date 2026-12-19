# Tyra in Draugkryptan

[Build b259958844a37964b415b777ce3c323ec2171764](https://github.com/tobiasbernting/varldstradet/commit/b259958844a37964b415b777ce3c323ec2171764) · [Previous crypt test](../4401a4b/Crypt.md)

## P1 · Integration · #169 still fails on generated water

**Observed.** The rock fix works. The static crypt had 2,195 rock cells with a tile assigned to each. The previous markers outside the entrance have gone. Torchlight and blue stone remain easy to distinguish from the shadowed walls. The generated fight had 3,154 rock cells, also all assigned. Its 20 water cells introduced a different visible gap. After areaReady() became true the runtime still listed `ground: water @ saga:run1z1`. The readiness and tile counts alone do not exclude a fallback sprite.

![Question marks beside the starting seal](generated.jpg)

![Question marks in the flooded room](pool.jpg)

**Reproduce.** Start the disposable illustrated server with DEV_TELEPORT=1. Enter Midgård as a warrior. Use the roost at (32,116) to reach Tinget, go to the Draugkryptan door and start a level-one run. Advance with developer runnext to a flock stop with water. Check the entrance and the pool after load. In this layout two markers were at (26,53–54), with a larger pool around (27,34). Generated layouts vary. Check the terrain array for water before comparing.

**Expected and fix.** In packages/clientljs/src/illustrated/skin.ts include ground:water in the crypt's nearby and full load sets when water is present. In the Draugkryptan branch underlay water before resolveCrypt and fillGaps, keeping walls above it. Reuse the four 384 × 384 frames in grounds.water on midgard_ground.webp with aligned tile slices. Keep dungeon lighting and collision. Allow a still frame initially. Do not randomize the animation phase per cell.

**Acceptance.** Load a fresh flooded stop, resume and inspect both small and large pools. Require continuous painted water, intact floor and wall edges, unchanged blocked terrain and an empty runtime missing list. Recheck the original entrance. Keep the integration ticket open until the generated case passes.

## Entrance and resume

Enter via the developer saga fixture with id draug. Walk east with D, inspect the west edge with developer positioning, then rest until Sparat., open the roster and press Enter to return. The crypt entrance rendered continuously and the missing list was empty before and after return. Tyra retained jarnyxa.

![Entrance](entrance.jpg)

![East](east.jpg)

![West](west.jpg)

![Return](resume.jpg)

## P1 · Astra Development · #160

Tap Packning and Byt utrustning with only the required axe. Utrustning displayed the swap explanation and no Ta av action. Both optional slots remained empty. Keep the swap instructions and test removal with occupied optional slots. All 133 client tests passed in this checkout.

![Tyra's equipment](axe.jpg)

## Scope

Detached checkout, pnpm illustrated, disposable MemoryStore, software Chromium, 1024 × 768 emulated touch with 0.7 raster scale. Keyboard, touch, selected direct menu handlers and developer travel were combined. This pass did not cover physical devices, every layout, every collision boundary, generated-run save recovery or multiplayer. The newer party layout belongs to the next build.

Rechecked missing-art.md at 6179417 against [Art delivery](../../Art-delivery.md) and the index at f667a39. The rock request is marked delivered. All explicit crop rectangles checked across 102 sheets are in bounds. Water already exists. No duplicate painting is needed.

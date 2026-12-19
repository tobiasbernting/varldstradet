# Astrid’s first journey

Build **360c211** · v2/wow-lite · Chromium 1280 × 800 · synthetic touch and keyboard · isolated in-memory server. Local rendering speed is unrepresentative of a tablet. The return run used fx=none. All 18 tests in packages/server/src/game.test.ts passed.

## First priority · Give one consistent instruction

![First spawn](spawn.jpg)

Create a healer, confirm the permanent class and enter the world. The help library covers the play area and directs Astrid to Sigrun for a class, while the objective underneath names Ylva. Remove the automatic modal. Open help on request, rewrite the introductory page for permanent classes and give a single movement hint toward Ylva. Retest on a clean profile. Check the first rendered frame for question marks and preload the landing before removing the transition.

## Keep these decisions

![First visit](start.jpg)

The one gold button gives a clear first action. The distant tree sets up a long-term destination.

![Class selection](class.jpg)

I chose Helare by touch. Four jobs stayed visible, including the selected tick. The full figure and brass trim carry through to the roster.

![Trial result](trial.jpg)

Using the trial restored Ylva’s health. Let the glow clear her face once the health bar fills.

![Permanent choice](confirm.jpg)

![A new browser session on the same local server](return.jpg)

A fresh browser recognised Astrid and offered the right class, level, place and next objective. This verifies session recovery while the server is running. Durable database recovery needs a separate test.

## Release blockers

![Return after closing help](late.jpg)

**World art.** On this local build I saw a field of gold question marks at the raven landing, including on re-entry. Astrid and her portrait draw correctly. The index contains the ground entries. Verify terrain sheet loading and atlas readiness on cold start and direct resume before requesting replacement paintings. Root cause unconfirmed.

**Touch.** After closing help, tap the centre of Karta at approximately (1143,745) in a 1280 × 800 touch viewport. Playwright repeatedly reported that the combat bar (.saga-bar.six) intercepted pointer events. Give the six abilities their own row above navigation. Retest Karta, Lag and Slå at both tablet sizes and ensure the hit areas are separate.

![Map reached via direct button activation](map.jpg)

The map itself shows the player and objective clearly. In this diagnostic pass I invoked the buttons directly in the browser to inspect the panels. The normal map tap failed. Suppress the monster targeting hint during map reading and defer it until a monster appears.

## Rest and return

![Save acknowledged](rest.jpg)

The painted terrain became visible behind the rest overlay. Treat the question marks as a visible loading problem until proven otherwise. Hold the scenic transition until the first playable view is ready. Test this on real hardware as well.

![Re-entering from the roster](resume.jpg)

The server acknowledged the save. After selecting Astrid again with Enter, the healer class, level one, Midgård and Ylva objective returned. The question marks also returned. The capture shows the early state. This run did not test a completed quest, progression across levels, multiplayer or combat balance.

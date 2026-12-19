# Astrid · Opus implementation brief

[Tested game build](https://github.com/tobiasbernting/varldstradet/commit/360c2114e4b63934f0bf8d021f30885484c2407f) · [Report with ten captures](Review.md) · [Offline report](Astrid.html)

## P0 · Restore access to the map

At 1280 × 800 with touch, dismiss Help and tap Karta near (1143,745). The six-slot combat bar intercepts the tap. Opening the panel through its handler confirmed the map works separately. Give the abilities and navigation distinct layout space and hit areas. Verify the centres and edges of Karta, Lag and Slå with real taps at 1280 × 800 and 1024 × 768. Keep keyboard shortcuts working.

## P0 · Show the landing when ready

Compare [first spawn](spawn.jpg), [return](late.jpg), [rest](rest.jpg) and [resume](resume.jpg). Terrain eventually appeared behind the rest overlay. Trace visible sheet requests, decoding, atlas readiness and the first zone render on both entry paths. Hold the scenic transition until the visible ground is ready. Keep a recoverable error for failed loads. Test cold cache, warm cache and slow loading. No grid of question marks should appear during normal entry. The cause is still open.

## P1 · Replace the old tutorial

Start a fresh Helare, try healing Ylva and confirm the permanent choice. Remove the automatic help library and retire the instruction to choose a class with Sigrun. Lead with **Prata med Ylva Havsdotter** and a single movement cue. Offer help from the menu. Teach targeting with a visible enemy and suppress combat tips over the map.

## Retest before closing

Preserve the successful healer trial, permanent-class confirmation and saved objective on return. Repeat the path with touch and keyboard. Record first visible terrain, a normal map tap and the saved hero after rest. Test durable persistence separately with a disposable database. The local illustrated server retains heroes only while running.

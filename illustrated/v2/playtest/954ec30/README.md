# Ylva’s rescue · 954ec30

[Playtest and screenshots](Review.md) · [Standalone report](Playtest.html) · [Art integration](../../Art-delivery.md)

**Decision — use the existing teams.** Opus integrates on v2/wow-lite. Astra development already owns UI, content and browser regression coverage on astra/ui-content, which has advanced to e809ba1. No extra Sol or Astra session needed. This review tests the delivered v2 build only.

## Astra UI · first fixes

1. **P0** Reserve separate touch areas for combat, map, party and chat. Reproduce from [the active quest](accepted.jpg) and [tablet HUD](small.jpg). Require real taps to open Karta and Lag and operate Slå at both sizes. Test portrait too. Keep targeting prompts out of modal screens.
2. **P1** Compare [the reward](reward.jpg) and [the selected bag slot](slot.jpg). Resolve icons.svart_rotflisa in inventory and detail after a roster return. Keep Packning terminology consistent. Show quest context.
3. **P1** Move automatic help to Meny, remove Sigrun’s class selection instruction and cue movement before targeting. In the first fight, distinguish selected from in range. Keep the repaired net clear of nameplates during the reveal.
4. Add the three portrait mappings in Art-delivery. Extend the real-input regression through the crab kill, 5 + 40 XP, single item, mended net, next offer and resume. Preserve the existing quest IDs in the new content.

## Opus · engine and integration

1. **P1** Compare village.jpg with near.jpg and resume.jpg with clear.jpg. Trace visible sheet fetch, decode and first draw on cold entry and resume. Expose play once local essentials are ready, with recovery on failed loads. Check a second hero still sees a torn net.
2. **P1** Verify location or source credit for mg_natet and mg_krabbor in questCredit. Test a second arriving player while the rescue crab is down. Ensure a fresh solo player can finish and a distant kill cannot silently repair this net. Preserve party credit.
3. **P1** Check STARTER_WEAPON exclusions and hand anchors for all classes before adding any grants. Krigo already has the axe. Verify the correct weapon once in idle, move and attack.
4. Integrate the existing Bifröst and wildlife delivery plus art commit 1a3db4d. Re-run the missing scan. Coordinate the optional pendant grant and crypt root with Astra’s content. Keep the splinter and hearth token separate. No game code changed here.

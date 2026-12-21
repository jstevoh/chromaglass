# Owed check lines for launch items: show sure, take nudge, held rungs, the Guide's pages

Ships: 28g-7, 28h-7, 47p-7c-2x

Four `docs/plan/needs/` files of kind check asked for lines their items' PRs had left owed.
Each line was run red (the item's mechanism switched off in the source, then restored) and green.

- **28g-7**, `npm run songs` (new in `scripts/checks.json`, logic): a section cue waits while the
  follower is unsure, fires once when it is sure again in that section, and never if the section
  ends first; time cues and the countdown keep time. **28h-7**, same script: a take saved under a
  +1.5 s listen nudge stores its gestures 1.5 s later and replays 1.5 s further along. 25 lines
  before, 36/36 after; with the unsure wait removed from songShows.ts and the nudge set to 0 in
  performanceTake.ts, 30/36 (6 FAIL, controls ok).
- **47p-7c-2x**, `npm run rungs` (scripts/rungs-held.mjs): looks held at 384@0.5 (Chemical Clock)
  and 256@0.5 (Lava Lamp) open on that rung, fresh and after a late syncLook, and make no move for
  ten minutes; a never-held look goes back to 512@1; MEMO_DRIFT climbs back within 30 s; a failed
  384 then a twin look settles at 256@0.5; loop.ts calls syncLook before gridFrame. 202 lines
  before, 209/209 after; with openOnHeld's search stopped at `start` and syncLook moved below
  gridFrame, 203/209.
- **54i-12b** (check part): `node scripts/readable.mjs` opens the Guide's gig card, its symptom
  page and the track panel by Ctrl+K, as the owner does, and holds them to the 12 px and 60%
  floors (desk views 40 to 43, 11/11 lines). A 10 px gig-card intro, a 0.40 symptom intro and a
  10 px "Takes" heading fail it, naming all three views; before this none of the three was walked.
  `npm run guidenames` now walks performer-gig-card.md (6 paths) and performer-symptoms.md (8);
  "Settings → Inputs → Patches" fails it. The gig card's "More › Backup on a phone" now marks
  `Backup` as the control, the name the phone's More sheet draws. The Mac runs and the owner's
  `stageMode` call stay in docs/plan/needs/54i-12b-guide-readable.md.

## Found
- **49i-guard-4** (S, open): readable's header openers call `palette-button` the command palette,
  but it is the colour-harmony menu (DeskPanels), so the Ctrl+K command palette itself has never
  been walked. Open it by Ctrl+K and walk its rows.
- **49l-guard-2** (S, open): guidenames' drawnPrefix never tries a one-word control name when the
  step has two words or more, so "More › Backup on a phone" read as a missing row. Try one word
  before giving up, or keep marking the control in backticks.

## Notes
- **47p-7c-2x**: the faster-launch MEMO_DRIFT line first passed while the plate ended at 512@0.5 and
  stored 512@0.5: the harness feed gave every rung the same draw time whatever its pixels, so the
  governor priced 512@0.75 dear. The feed now scales draw by dpr² and the line asks the start's full
  pixels at the end and no stored rung below the start (it now climbs to 768²@1 by 48 s).
- **54i-12b**: readable's line counts the judged elements inside each panel (gig card, symptoms,
  track), not the whole page, so a panel that opens empty fails. guidenames' symptom-page floor is
  7 of today's 8 paths.
- **47p-7c-2x**: the needs file said 384@1 and 256@1; on the strong ladder at 1440 x 900 those rungs
  are 384@0.5 and 256@0.5, which is what the lines ask.

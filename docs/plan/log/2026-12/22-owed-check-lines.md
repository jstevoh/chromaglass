# The owed check lines (the check lane of `npm run needs`)

Ships: 28h-4, 25h-5, 30c-1, 34c, 38x-6, 55-16, 8g-1

Eleven items waited on a check line nobody had written, and each one blocked work Antigravity
could otherwise build or close. One PR writes them; each prints ` ok ` or ` FAIL` with its bar,
and a control beside it wherever a line could pass on nothing. The one that cannot pass in a
cloud session (28j-5) lands as a red owed line with its brief.

- **28h-4** `npm run songs` section 8: a stage set to "the 2nd chorus" hands over at 90 s on
  the tick and on the Score's lane; `scoreStages` lays the three stages; `SongScore` draws them
  on the desk and the phone; a show started by hand keeps its own clock. Controls: "any section"
  and "chorus" fire at 12 s and 40 s; laid by seconds alone 85 s is the last stage.
- **25h-3, 25h-5** `npm run areacords -- --node` section 2b: a cord pinned to plate 1 works
  plate 1 whether or not the back plate has its own look (the hand routing is now a pure
  export, `routeHandCords` in src/lib/areaCords.ts, which stepMusic calls); a look saved from
  Velvet Underground keeps its areas through a reload and a preset file. Control: a look saved
  with no origin has none. The lab half of 25h-3 waits on the Mac (its needs file).
- **16e, 35f-2, 30c-1** `npm run remotemix`: the back plate's rows on the remote, the remote's
  TapeReels at the show's tempo, and a pad hit on the remote held on the display as a squeeze
  that follows the press and lets go on the lift (read through a new `?debug` hook,
  `window.chromaglassPadHolds`).
- **34c** `npm run analyzer` (new, browser shard): a 1 kHz tone tops its own band and a 5 kHz
  control moves it; a mono tone draws a line on the goniometer and an inverted right channel
  spreads it; a second of readings redraws with no DOM mutation and no React commit; the phone
  picker shows one view, the one tapped.
- **38x-6** `npm run phone` (scripts/phonePatches.mjs): the Sound sheet lists every cord of
  Bass Drop (16) and Classic (8) with the controls each cord's kind calls for, inside the
  screen, and a Depth turned on the phone is the desk's.
- **55-16** `npm run phone` (scripts/phoneDeskBrightness.mjs): Desk brightness dims the phone's
  chrome and the desk, never the plate, at 25%, 50% and back to 100%.
- **8g-1** `npm run take` block 1c: R pressed in a popped-out panel's own window starts and
  stops a take.
- **28j-5** `npm run rotationfade` (new, plate shard, `--owed=rotation-fade`): a Go that changes
  the rotation route eases the plate's turn where a hard switch steps it. Red owed in the cloud
  (0 of 35 windows read at 0.4 solver steps a second); Antigravity brief 3600 runs it on the Air.

scripts/phone.mjs is past 100 KB, so the new phone lines live in modules beside it, and the
patch bay's 20c/28f lines moved out whole (138618 to 136731 bytes) to pay for the calls.

## Notes
- **34c**: a 100 Hz sine fills the ear's two lowest bands equally, so a low tone cannot tell a
  band picker from a stuck one; the analyzer's control uses 5 kHz.
- **8g-1**: `npm run take`'s two painting lines ("painted and stopped, it is kept", "with no song
  playing it keeps its own clock") are red in a cloud session on main too: the 0.4-step plate,
  not this change.
- **38x-6**: a Go crossfades both looks' cords, so `chromaglassDebug().settings.sceneMappings`
  reads both for its length (Classic after Bass Drop read 23); a check counting a look's cords
  waits for the fade to finish.
- **25h-3**: the lab half (two plates' dye) waits on a Mac run, docs/plan/needs/25h-3-backcords-check.md.
- **16e**: its check line is written (the remote's Back Plate level moves the back plate and leaves the front's), so its needs file is gone; rows 3 and 4 wait on 16d in the plan's order.
- **35f-2**: the optional protocol change is the owner's decision.
- **28j-5**: docs/plan/needs/28j-5-rotation-fade-plate.md; when the Air run is green, take
  `rotation-fade` out of `--owed` in scripts/checks.json.

# The plan reviewed: native first, a projector show, a new Now

Ships: none

A plan change, not a code change. The owner asked on 2026-12-24 for a review of the plan after a
week that closed a lot and added a little, said "focus on metal and native app a lot and get
those risks worked out", and chose all three steps of the review: this PR (the order and the
Now), then a home file for the native work with a shorter front page (pure moves, its own PR),
then the after-launch move once the rehearsal is played.

While it was being written the owner added that the show is "live in person - not streamed or
even recorded", that this covers the rehearsal's YouTube stream ("we can do that live with a
projector"), and that online streaming and recording can move to after the show. So the PR also
moves those.

**What PLAN.md says now.**

- The picker's order is N, V1, S, P, V2, V3: the native app on Metal first, until the go or no-go
  of 2027-01-13.
- A new bullet under the launch focus, "Native risks, ranked", orders tier N by risk and not by
  id: the page's leak, the projector on Metal, the plate driven from the page, the helper that
  ends with code 11, frames dropped at the wall, takes filmed through the worker. Each is closed
  by a reading on the new Mac, not by a merge.
- "Now" is rewritten around the rehearsal show of 12-30 on the native app, in person through the
  projector, then the risks, Gate A, the plate's frames, sound, the money and the launch show.
  Its seven lines of 2026-11-29 are in the file's history and their items keep their places in
  the section files.
- The launch set loses `13-native-5`, `13-native-9` and `13-recmem` until the launch show is
  played and gains `13-native-9e` (the helper's crash, which a projector show still meets) and
  `13-native-11` (the leak, which had no item). Nothing is deleted: an id outside the set stays
  in its section and is picked again after the show.

**What was read to write it.** The plan's own tools, before and after: `node
scripts/planarchive.mjs --dry` finds 0 closed blocks to move and 3343 ids both times, and `npm
run needs` lists 112 files. The picker that the plan runs use reads 356 open rows in the set
before the stream and record ids left it (N 82, V1 80, S 36, P 13, V2 19, V3 105).

## Found

- **13-native-11** (M, Claude, open) the native app's page process grows while it runs: the
  first three-hour soak on the new Mac grew 63% against a bar of 25%, about 190 MB an hour in
  the page's process with the GPU's process flat, and a look change was measured at about 11 MB,
  so the stream may not be its only cause. It holds the native cut for the rehearsal of 12-30.
  Closed by a passing `npm run nativesoak` on the new Mac.
- **54r-1n-f** (S, Claude, open) a soak in the show's shape: the stream off and the projector
  on. `scripts/nativesoak.mjs` has `--no-build` and `--no-lock` and no way to leave the stream
  out or to put the plate on a second display, so the run that gates the rehearsal's cut cannot
  yet be made in the shape the rehearsal is played in. The stream-on soak and its bar stay as
  they are; this adds a mode, it does not move a bar.
- **54r-0d** (S, Claude with the owner, open) the Air as the backup rig, rehearsed: the native
  app on the Air plays a full set through the projector once before 12-30, with the same kit
  restored from the new Mac's backup, so that a swap of machines on the night is a cable and a
  restore the owner has already done once. Until now the Air was "the rehearsed fallback" for
  the Electron app only, and no item said the native app on it had ever met the projector.
- **54r-0e** (S, Claude, open) the native show survives a pulled projector cable and a sleep:
  with the plate on the projector, the cable is pulled and put back, and the Mac is put to
  sleep and woken, and each time the plate returns to the projector at 4K60 with the look and
  the sound still running and nothing to click. 1.6 covers a knocked cable in the page and
  55-22 covers Electron's window; neither reads the native app's window on Metal, and no item
  reads a sleep at all. Closed by a Mac reading on the new Mac with the projector plugged in.

## Notes

- **13-native-6b-22**: second in the review's first draft as "no item"; it has this item and is
  in tier N. Third in the ranked list, due before the rehearsal.
- **54i-13e**: closed on 2026-12-24 (212.5 → 52.8 ms on the new Mac); it leaves the risk list
  and the tap's lead is read again on the cut that plays the rehearsal.
- **13-native-1h**: the projector on Metal is now due before 12-30, not before the go or no-go,
  because the rehearsal plays through it. It needs the projector plugged into the new Mac.
- **13-native-6g-2**: its Mac reading in `docs/plan/needs/` is owed before 12-30 for the same
  reason.
- **13-native-5**: out of the launch set until the launch show is played (the owner,
  2026-12-24). What is merged stays in the app; Gate A no longer waits on its parity rows.
- **13-native-9**: out of the launch set with its stream and record items (9b-2, 9b-3, 9d,
  9c-sound-b, 9c-sound-d, 9c-sound-e and the rest), but for 13-native-9e, which stays in tier N
  by its own id.
- **13-recmem**: out of the launch set until the launch show is played.
- **54r-1n**: the soak that gates the rehearsal's cut is read in the show's shape once 54r-1n-f
  gives it one; a pass with the stream on counts too. Its bar is not moved.
- **54r-0**: played in person through the projector, with no stream and no recording; "done"
  is the show played, no longer its video kept.
- **37f**: its video was to be cut from the launch show's recording. The owner said on
  2026-12-24 that the launch show of 01-19 is in person too, not streamed. Whether it is filmed
  for this video still waits on his word.
- **13-native-8**: Syphon and NDI from the surface, out of the launch set until the show is
  played (the owner, 2026-12-24: the show is in person and the projector plugs straight into
  the Mac, so no other program has to take the picture). Kept, not deleted.
- **13.3-7**: NDI in the native app, out of the launch set with it, and it no longer holds
  Gate A: "the native app can launch without it if needed" (the owner, 2026-12-24). The
  parity list's NDI row stays written down and is read after the show.
- **54r-0b**: Gate A, the native app taking the download, by about 2027-01-17 instead of
  01-10: "the native app can take over the download a week later" (the owner, 2026-12-24).
  The live shows come first, "not a public launch", so in Now the show's line stands above
  the gate's and the money's.
- **54p-1**: the switch to Stripe in February 2027 instead of about 01-12: "move the stripe
  switch to February" (the owner, 2026-12-24). The store's payment provider stops on
  2027-03-31, so February leaves a month and March is the wall.
- **52-13a-5**: still named on the N line though it shipped; left for the fold.
- **54r-0**: the release freeze from the candidate to the show (12-23 to 12-30, in the section
  file's dated table and in 54r-0's "one release candidate") is void (the owner, 2026-12-24:
  "Get rid of the release freeze. We can freeze a day or two before the show"). Releases stop
  about 12-28 for the rehearsal and about 01-17 for the show of 01-19. The candidate is a
  native cut, not an Electron one: the native app runs the rehearsal and every show after it,
  and Electron is left as soon as the native cut is proven (the owner, the same day).
- **55-22**: Electron only (the desk stays in view when the projector is unplugged). With the
  shows on the native app its reading moves to 54r-0e; it leaves the set with the groups
  below.
- **54r-0b**: the store apps for TVs and phones, the marketing pages and the launch video wait
  until the shows are played (the owner, 2026-12-24). None of their ids was in the launch set,
  so no line of the set changes; the front page now says so in words.
- **54r-0b**: the owner chose "Move all six groups" on 2026-12-24: 50 open items the live
  shows do not need leave the launch set until the shows are played, kept in their sections,
  not deleted. The set went from 343 open items to 293 by the plan's picker, exactly these 50
  and no other. Gate A, the native app taking the download, follows the show in the week of
  2027-01-20 instead of about 01-17. The groups are the notes below.
- **54p-1**: group A, the Stripe move and the pages that take the money, out of the set
  until the shows are played: 54p-1, 54p-1a, 54p-1e, 54p-1f, 54p-1g, 54p-1h and 54p-7. Tier
  P's line names no id until then. The switch itself stays in February 2027.
- **37l**: group B, the sales and marketing pages, out of the set until the shows are
  played: 37l, 55-33, 55-34, 34a-7c, 34a-7e, 34a-7h and 34a-7i-2.
- **54n-1b**: group C, the parity rows a show does not play on, out of the set until the shows
  are played: 54n-1b, 54n-1c, 54n-1d, 54n-2b, 54n-2d, 54n-6, 54n-7, 54n-8b, 54n-11d, 54n-11e,
  54n-11i, 54n-11j, 54n-11k and 54n-13b. The family key left the N line; 54n-4, 54n-11f,
  54n-11g and 54n-11h stay in N by their own ids, and 54n-2 stays through tier S.
- **13-native-4**: group D, the native app's updates, out of the set until the shows are
  played: 13-native-4b, 4c, 4d, 4d-4, 4d-5, 4d-6, 4f and 4g. A show is played from a copy
  installed by hand.
- **13-native-6**: group E, a few odd ones, out of the set until the shows are played:
  13-native-6b-3d, 13-native-6b-12, 13-native-6b-14f, 13-native-6b-24, 54r-0c-3, 54p-2 and
  55-22. The first five are still covered by a family key (13-native-6, 54n-2, 54r), so the
  set's block names them, with 54n-2b and 54n-2d, on a line that starts "After the shows";
  the picker reads that line and gives those ids no tier.
- **50h**: group F, the Mac runner's lane items, out of the set until the shows are played:
  50h, 50h-1, 50h-2b, 50h-3, 50h-4, 50h-5 and 50h-6. 50h-10 (a show's Mac job goes first)
  stays in tier S by its own id.

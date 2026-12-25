# 13-native-1h-13: the laptop's plate read dark because the page painted over it, and a reading that needs no capture

Ships: 13-native-1h-13

What was reported. The release check of the native app looked at screenshots of the show Mac and
found a black box where the plate is, while the owner, at the same screen, saw the plate lit. The
plate-wall reading the day before had the same picture: the plate lit in its own window (box mean
52.4 of 255), the opening splash over it 42 s after launch under the page (33.7), and black with the
show on the wall (11.3), all while the layer counted 60 presents a second. The item asked for two
things: why the capture misses the Metal layer, and a reading for the release and smoke checks that
does not.

What was found. The capture does not miss the layer. Under the page the plate is a Metal layer at
the back of the window with a transparent web view in front, so whatever the page paints at the
plate's box is what the screen shows. Two things were painted there.

1. The opening splash. Its leave waited for the page's own first drawn frame, and under the helper
   the page draws none, so the splash stood until its cap of 60 s. The engine now says a
   `plateFrame` word when its first frame has gone into a surface that is shown, the page hears it
   and lets the splash go. On the built page the splash is up at 0.8 s, still up after `staged` at
   1.2 s (the control: another word does not release it) and gone after `plateFrame`; with the
   helper in the cloud it leaves at about 2.9 s, was up to 60 s. Each engine says the word once,
   inside its first drawn frame, and an engine that draws nothing never says it (0 over 2 frames).

2. The desk. With a desk up the plate's container is laid over a hole in the desk, and the desk's
   root lies across the whole window with the app's background colour, rgb(10, 10, 11). The app's
   clear style only cleared boxes that hold the canvas, and the desk does not hold it. So the desk
   painted its near-black over the plate: a mean of about 11, which is the 11.3 the capture read.
   The captures told the truth about the screen. The clear style now takes the desk root's
   background off only when it holds the hole, and paints the same colour back around the hole as
   the hole's own outer shadow, so the desk looks as it did and the hole is glass; the page's
   background glow, which sat under the desk, is not drawn under the helper. On the built page with
   a made backdrop behind the web view: the plate's box 0.00% clear before, 86.69% clear after (the
   rest is the first-start hint card), and the desk outside the box 0.01% changed. Three controls
   hold the measure: the old style (0.00% clear), the background simply taken off (the box clears,
   and 27.17% of the desk changes, which is why it is not done that way), and no style at all
   (0.00%).

The reading. The app's own report (`chromaglass-plate.json`, written every twenty seconds by every
launch that draws the plate, a packed app's too) now carries what the surface on screen holds,
sampled on a 48 by 48 grid from its own pixels (`lit`: mean, peak, share of samples over 0.04), and
what the page paints over the plate's box (`cover`: five points in the box, what is opaque over
each, by name). `npm run plateseen` reads the report and says one word: `lit` only when the plate is
up, its surface has light in it (2% of samples or more) and nothing opaque is over it, and otherwise
which of those failed (no report, stale, no reading, no frame, dark, not showing, cover unread, no
plate in the page, covered). `--expect covered` is its control.

One skeptic read of the verdict found six ways a plate nobody can see still read lit, each made
as a report and red before its fix: a helper that crashed (the app writes its last report with
the last surface still in it), the last launch's file (its fixed path outlives the app, and a
smoke that starts a new app reads it within the 45 s), a plate that froze while the report went
on being written, a plate canvas with no size or off the page (nothing is over a box of nothing),
a report with no `under` (it skipped every page reading), and a file dated in the future. The
report now says whose it is (`pid`), whether its helper has ended (`helperEnded`) and how long
ago the last frame was drawn (`frameAge`); the page's answer carries its view beside the box; and
the verdict has five more words (another launch with `--pid`, helper ended, stalled past
`FRAME_AGE = 2` s, no box under `BOX_MIN = 64` points or off the view), fourteen in all, and
reads lit only when every field it needs is there and right. Neither reading looks at the screen,
so neither needs the screen-recording permission, an unlocked screen or a display.

What it measured. The Mac core check `npm run macshell -- --core` 336 lines before, 348 after, all
ok (the surface reading on made surfaces, 8-bit and half-float; the cover script on fifteen made
pages; the verdict on thirty-eight made reports, nineteen before the skeptic's read; eleven
lines of the app's source it rests on, six before; 362 of 362 on the main of that hour, 377 of 377 once main's wall lines came in with the merge). `npm run metalpage` 25 lines before, 28 after, all ok:
8b the splash, 8c the app's cover reading on the built page (5 of 5 points covered with the splash
up, 0 of 5 once it has left, 5 of 5 with the clear style taken out, the control; the same three
answers through the verdict read covered, lit, covered, the box 548 by 190 in a view 1280 by 720), 8d the picture
above. Before the desk fix 8c was red on the built page, 5 of 5 points covered by the desk's root,
which is how the second cause was found. `npm run enginewire` 139 of 139, `npm run enginehelper`
all ok with the new line.

The phone has no desk and no Metal plate under the page, so nothing changes there: the two
attributes the desk gained are read only by the Mac app's style.

Not read here: the app on the show Mac before and after. The Swift that joins the reading to the
report compiles only in the pull request's Mac job, and the picture in the real window needs the
Mac (13-native-1h-13a).

## Found

- **13-native-1h-13a** (S, open, before the show): the fix read in the app on the show Mac. One
  launch from the repo on the commit before and one on this one, the Metal plate on, a desk up:
  the plate's report and `npm run plateseen` for each, and one screen capture of each for the
  plate's box. Expected: before, `covered` by the desk and a box mean of about 11; after, `lit` and
  a box with the plate's picture in it. The same sitting should say how the owner saw the plate lit
  on the release build while the capture read black (a different view of the app, or a moment
  before the desk came up): not known. `docs/plan/needs/13-native-1h-13a-mbp.md`.
- **13-native-1h-13b** (S, open): the cover reading's limits. It tests five points (the box's
  middle and the middles of its quarters), so a cover smaller than a quarter that misses them is not
  seen (the hint card over 13.3% of the box is one); it does not clip by an ancestor's
  `overflow: hidden`; several half-transparent layers each under 0.5 are not summed; another canvas
  over the box is named `unread`, not judged; and it names an element by `#id` or its tag and first
  class only, so the desk reads as `div.fixed`. A finer grid and summed alpha would close the first
  and third. It reads `#liquid-canvas` only, so the Preview's plate and a wall's have no cover
  reading; and the built page is read at 1280 by 720 on the desk alone.
- **13-native-1h-13f** (S, open): what the verdict's new words still take on trust. A stepped film
  or a measuring run that has finished draws no frame between reports and so reads `stalled`, which
  is right for a smoke and wrong for those runs (they should pass `--expect stalled` or read before
  they stop). The checks of the app's half pin the source's text (where `helperEnded`, `frameAge`
  and the shown surface are set), not what a running app writes: a helper killed on a Mac, read as
  `helper ended`, is the proof, and belongs with 13a's reading.
- **13-native-1h-13c** (S, open): a macOS prompt, "node" wants to record the screen and audio, has
  stood unanswered on the show Mac since the afternoon of 2026-12-24. It is not the cause of the
  dark captures (a capture without that permission shows the desktop picture only, and these showed
  the app's desk), but which job raised it is not read: most likely a screen capture taken inside a
  locked Mac job, whose root is a node program. Read the permission log for that hour, and answer
  the prompt only once it is known to be ours.
- **13-native-1h-13d** (S, open): `npm run quick` on a cloud session reads the Mac core check red at
  0 s when Swift is installed but not on the path, with no word why. It should find the toolchain
  where the session start put it, or say "no Swift here" as a skip the way the Mac-only checks do.
- **13-native-1h-13e** (S, open): under the helper the desk's background glow is not drawn (it sat
  under the desk's root and would have covered the plate's hole). If the desk looks flat without it
  on the Mac, paint it into the hole's surround instead of a layer of its own.

## Notes

- **13-train-2** (note): a packed app stops at sign-in, and no plate draws before it, so
  `npm run plateseen` on a release build reads `no report` or `not showing` until the owner has
  signed in. That is the true reading, and it now says which: the smoke step should use it in place
  of a screenshot, after the sign-in.
- **13-native-1h-12** (note): the cover and surface readings need no dawn.node on the Mac that
  builds a pull request: their known answers run in the core check, in the cloud too.

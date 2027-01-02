# 13-native-6b-22d: the checks read the Mac app's plate as one class, every file of it

Ships: 13-native-6b-22d-1

The Mac app's plate is the Swift class `DawnPlate`, and its source is six files named for it in
`mac/Sources/ChromaGlassNative/`: the class itself in four (`DawnPlate.swift` and three extensions) and
the types it is made with in two, 136,365 bytes joined. The class's own file stood at 101,969 bytes,
431 under the 102,400 that `npm run sizes` allows, and the split 13-native-6b-22d asks for could not
start. Sixteen reads in ten check scripts hold the class to its text, and thirteen of them, in eight
scripts, named that one file: a function moved to a file beside it would have turned the pins that
look for it red and, worse, left every pin that counts or forbids blind to it. The other three reads
listed the class's files, each with a pattern and a sort of its own.

All sixteen now go through one reader, `scripts/dawnPlateSource.mjs`: every `DawnPlate*.swift` of that
folder, the class's own file first, the rest by name, a new line between two. The text begins with
the class's own file, whole, so a pin that finds its place by position reads what it read before; a
pin that counts or forbids now sees the whole class, which is the point. No Swift changed.

What it measured, the class untouched, before and after:

- `npm run macshell -- --core`: 656 lines before and 656 after, the same names in the same order; 655
  read the same and one count moved. "A resize that failed is asked again on a new set, or given up,
  and each one sent is counted once" counted `rescues.asked()` twice in the class's own file. Read
  whole there are three, the third in `DawnPlateWatch.swift` (a resize given up because its ask could
  not be sent). The bar is now 3, each of the three held by its own text, so a fourth anywhere in the
  class is red; before, one added in a file beside the class's own went unseen. 656 of 656 pass.
- `npm run enginewire` 166 of 166, `npm run macstep` 0 failed and `npm run surfaceports` 34 lines with
  none different, before and after.
- `npm run dawnplatesource`, new, on every pull request, 21 lines in under a second. Nine hold the
  reader: the order is one answer for all 120 orders of five names; seven stray names are left out;
  names with no class file are refused; a function that lives only in a second file, or behind a
  link, is read, once; the text begins with the class's own file, whole; a comment on a file's last
  line does not take the next file's first line; a part of the class written in a file the reader
  does not read is named; the repository's own six files are read whole and in order, with no part of
  the class anywhere else under `mac/` (93 Swift files read); and no script but the reader names the
  class's own file or lists its files outside a comment (1085 scripts read), and the reader hands out
  functions only. Then eleven faults are written into copies of the reader, one at a time (the old
  reading among them, and a plain sort, as three reads did), and each has to turn its lines red, so
  all nine have been seen red by the end of every run.
- On the repository itself: an extension of the class put in a file of another name in the app's
  folder, and one put in another target's folder, each turned the eighth line red and named the file.
- What a change reaches. On `main` a change to `DawnPlate.swift` reached three checks, one to a file
  beside it one, and a new `DawnPlate*.swift` one. Now any file of the folder reaches five, all of
  them quick and none on a Mac: `dawnplatesource`, `enginewire`, `macstep`, `surfaceports` and
  `macshell -- --core`.

One false link was cut for that. The trace of what a change reaches takes any quoted path for a read,
and the helper's module `scripts/dawnplate-surfaces.mjs` named the surface ports test's file in a
comment, in backticks. So nine checks of the helper (three that `npm run quick` runs, and six of the
Mac's shard `fifth`, 36 minutes of time limits between them) were taken to read that test, and once
the test read the class through the reader, a change to any of the 47 files of the app's folder would
have reached all nine: 423 links that read nothing. No Mac minute hangs on a link: the Mac's shards
run once a night in the sweep, every one or none, whatever the day's merges reach
(`.github/workflows/sweep.yml`), and a pull request and `Main checks` run none. What a false link
costs is three checks run by `npm run quick` for every change to the app's Swift, six more named
there as waiting on the Mac, and `npm run culprit` offering a merge of Swift for a red in any of the
nine. The comment now names the check, not the file.

Over every file `main` tracks, at `357be82e7`: 942 links gained
(812 of them the new check, which every change reaches anyway; `surfaceports` 47, `macstep`
45, `enginewire` 38) and 21 lost, all on the surface ports test and the module it imports, all
through that comment.

The core check ran in a cloud session for this, which it had not before: swift.org's toolchain for the
session's Ubuntu (6.4.4), unpacked beside the repository, builds `ChromaGlassShellCore` and the probe,
and `npm run macshell -- --core` takes about a minute there. It does not build the app (AppKit and
Metal), so the move itself is still compiled on a Mac.

## Found
- **13-native-6b-22d-1** (S, done here): the checks that hold `DawnPlate` to its text read every
  `DawnPlate*.swift` as one class through `scripts/dawnPlateSource.mjs`, and `npm run dawnplatesource`
  keeps it so. The first half of 13-native-6b-22d. What that check does not see: a path built from
  pieces, one name picked out of the reader's list, and an extension made under another name for the
  class. A count is of the class's own text, so a call made on the plate from another type's file is
  outside it, as it was.
- **13-native-6b-22e** (S, open): a cloud session has no Swift, so `npm run macshell -- --core` (656
  lines on the app's Swift, its bridge and its core) stops at its first line there, and a change to
  those files is first checked in CI. The toolchain for the session's Ubuntu from swift.org (about
  1.1 GB, signed) unpacks in about three minutes and the check then runs in about a minute. Put it in
  the cloud environment's setup (the owner's setting), or in a script a session runs once, and give
  `.claude/rules/checks.md`'s table its line.
- **13-native-6b-22f** (S, open): seven reads in five parts of `macshell` name one file beside the
  class's own (`DawnPlatePlumbing.swift` four times, `DawnPlateWatch.swift` twice,
  `DawnPlateRung.swift` once) to pin where in that file a line stands. The split moves code out of the
  class's own file only, so none is in its way; a later move out of one of those three files needs
  them read through the reader first, as here.
- **13-native-6b-22g** (S, open): the trace of what a change reaches is wrong both ways at its edges.
  A path in a comment counts as a read, which made the false link above; list every link that stands
  on a comment alone and cut the false ones. And a path built from pieces is not seen:
  `npm run surfaceports` reads `mac/Sources/CGSurfacePorts/CGSurfacePorts.c`, its header and
  `mac/dawn/DawnIOSurface.cpp` that way, so a change to any of them does not set it off.

## Notes
- **13-native-6b-22d**: its first half is done (13-native-6b-22d-1). What is left is the move itself:
  take the plate's life (`fromPage`, `report` and what they call) out of the class's own file as a
  pure move, with bytes before and after and a table of old lines to new files. No check has to change
  for it now. Swift's `private` ends at the file, so each member the moved code calls across files
  loses it, as in 13-native-6b-22c, and the pull request's Mac build is the proof that it compiles.
- **13-native-6b-22**: the figure this risk is headed by, 4.2 to 4.5 frames a second at a 7 Hz
  refresh with the page, was read with the plate's own window covered by the show's, which #2093
  (`02d5bbf20`) mended by floating it: 105 to 119 a second at 120 Hz. The later "FAIL, 4.8 fps at
  7.6 Hz" (`docs/plan/log/2026-12/25-mbp-readings.md`) was read at `0ea4fc01d`, which is ten commits
  behind that fix, with another debug build of the app in front; the same sitting read 118 a second
  under the page, which is the path a show plays. Neither path has been read on `main` since. A
  reading of all four arrangements at today's `main` is asked in
  `docs/plan/needs/13-native-6b-22-under-page-rate-mbp.md` (one sitting with the two runs of the
  other 6b-22 need, and one frame in flight if the wall shows fewer than it is handed) and waits its
  turn on the MacBook Pro; until it is in, the 4 frames a second stands unconfirmed, not disproved.

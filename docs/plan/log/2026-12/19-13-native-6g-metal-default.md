# 13-native-6g: the plate is drawn by Metal unless something says otherwise

Ships: 13-native-6b-14g

View → Plate Drawn by Metal was one Bool in the app's defaults, off until somebody ticked it.
Two things were wrong with where it lived, and the Metal week (2026-12-19: one Mac path, the
native app on Metal) needs it the other way round. Defaults are kept per bundle id, so every
copy of the app shared one choice whatever data folder it was pointed at: `macpack --check`
opens the packed app on a folder of its own, and on a Mac where the owner had ticked the item a
helper failure in that check run unticked it for the owner too (13-native-6b-14g). And a
failure wrote "off" for ever: one build whose helper could not open, and every build after it
played the page's plate without a word.

Now the rule is the shared core's `PlateChoice.swift`, kept as `plateByMetal` in the data
folder's show.json (the show server's own store: other fields kept, mode 600):

- With nothing kept, a launch plays the Metal plate (`onByDefault`, one constant).
- The performer's word, either way, is kept and wins over the default.
- A helper that would not open, or ended with an error, is refused for the build that failed
  and no other: that build plays the page's plate from its next launch, the build after it
  tries the helper again, and ticking the item clears the refusal. A refusal keeps the
  performer's word and never turns a kept "off" on.
- `CG_METAL_PLATE=1` or `0` is one run's word and is never written (before, a failure under
  `=1` was written; and `=0` now plays the page's plate, where it used to mean nothing).
- A check launch (`--check-eval`, `--dawn-plate`: debug builds only) plays the page's plate
  unless that run forces the other, so the desktop checks read what they read yesterday.
- The item's tick is the next launch's plate, and a refusal in the middle of a set unticks it.

What this does not change: no released app carries the helper yet (the release Mac has no
cmake, ninja or go: 13-native-6b-14h), and an app without one plays the page's plate as before,
so today the default reaches a debug build run from the repository. The first release that
carries the helper plays Metal by default. The old defaults key is no longer read: a Mac where
the item was ticked under it starts from the default, which is the same answer.

Checks: `npm run macshell -- --core` gains 18 lines (`scripts/macshell-plate.mjs`, through
`cgshell-probe platechoice` on throwaway data folders, every claimed write read from show.json
on disk): 166 of 166 before, 184 of 184 after, run in the cloud with a Swift toolchain. One
line reads the app's Swift (the rule is handed the launch's own folder before the helper is
asked for, and the class no longer names the defaults); it was red on its first run here,
against the Swift's own line breaks, and now reads with the spaces out. A skeptic pass broke
the rule eight ways (the default off, a refusal that drops the word, any refusal meaning off,
a tick that keeps the refusal, a check launch ignored, any value taken as a word, the file
replaced whole, the rule made after the helper is asked for): every one turned a line red,
173 to 182 of 183. It also found three faults in the app's half that stayed green (the run's
word read from elsewhere, a check launch not named to the rule, a failure under the run's
word written down), so an eighteenth line reads the app's source for those, and each of the
three broken in turn now reads 183 of 184. `npm run metalpage` 15
of 15, `npm run enginewire` 115 of 115. The app's half (AppKit) builds only on a Mac: the PR's
native job compiles it, and the reading on the MacBook Pro is
`docs/plan/needs/13-native-6g-mbp.md`. No phone change: the Mac app alone.

## Found
- **13-native-6g-2** (S, open, before the Electron app goes): the Mac checks that launch the
  native app (`macpack --check`, the `--check-eval` door) play the page's plate, by this PR's
  rule for a check launch. When Metal is the only path they should play what a performer
  plays: run them with `CG_METAL_PLATE=1` on a Mac that has the helper, and move each line that
  reads the page's canvas to the helper's report.
- **13-native-6g-3** (S, open): View → Projector Drawn by Metal (`MetalProjectorChoice`) is
  still one Bool in the shared defaults, with the same trap 13-native-6b-14g had. Keep it in
  show.json through a rule like `PlateChoice`.
- **13-native-6g-4** (S, open): the build name a refusal is kept under is the app's version
  and build number, or for a debug build the time its binary was written. A release rebuilt
  with the same number (a re-run of the signed job) is the same build to the rule, so a
  refusal kept by the first holds for the second. Say whether that ever happens on the
  release train; if it does, name the build by its binary's hash.

## Notes
- **13-native-6g**: the switch's default is on from this PR, which is the build half of the
  item. The decision the item names (whether the launch show plays on the Metal plate, by
  Gate B, the soak and the owner's set, 2027-01-13) is unchanged and still the owner's; turning
  the default back is `PlateChoice.onByDefault`, one line.
- **13-native-6**: its line "off until 13-native-6g" is now "on by default where the app
  carries the helper; the page's plate where it does not, where the performer unticked it, or
  in a build whose helper failed".
- **13-native-6b-14e**: unchanged in what the performer sees. A helper that ends in the middle
  of a set still leaves that launch without a plate (the page's engine was given away at its
  first open); with the default on, that is now the first thing a failing build shows, so the
  note on the page and a plate taken back in the same launch matter more than they did.
- **13-native-6b-14h**: still open, and now what stands between a release and this default:
  cmake, ninja and go on the release Mac.

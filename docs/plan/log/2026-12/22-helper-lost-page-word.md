# 13-native-6b-14j: the page's own word that the Metal helper was lost, on the desk and the phone

Ships: 13-native-6b-14j

**What was wrong.** When the Mac app's Metal helper ended, the only word of it on screen was the
app's own note (`PlateFallback.noteScript`), laid over the page for about eight seconds. The page
took the plate back in place (13-native-6b-14i) and then said nothing: the desk's Stage-mode strip
kept "Lost: None", and the phone remote, which only hears what the page sends it, never learned
that the show was now on the page's own engine for the rest of the launch.

**What changed.** `src/components/plateMac.ts` keeps the word itself. The one listener that
already takes the app's `chromaglass:plate-taken-back` event (`hearTakeBack`, the only place that
knows whether this page had a door and so whether the event is ours to cancel) now publishes a
`HelperLost` (`plate` 'wall' or 'draft', `item` for a strip's slot, `words` for a sentence, `at`)
once, before it calls the remount. It is read with `readHelperLost`, `subscribeHelperLost` and
the hook `useHelperLost`. `useDeskHandlers.ts`, which builds the one `stageStatus` the desk and
the phone's strip both show, passes its `item` to `buildStageStatus`'s new `helperLost` input,
which puts it first in the Lost slot. The remote snapshot carries it as `RemoteState.plateLost`
(always present, null until a take-back, the same object after, so the delta sends it once), and
the remote shows it as a warn line under the link banner (`RemotePlateLost`). A page with no door
never cancels the event and never publishes, so the web and an old app are as before. The app's
own note stays: a page from before this item has no word of its own.

**Measured.** `npm run metalpage`: 23 lines before, 25 after, all ok. The desk's Lost slot reads
"LostNone" before the take-back and "LostMetal plate" after it, with the wall alone and with the
Preview open; on the control page with no door it stays "LostNone". The first run, with the read
wired only into the Desk's and the phone's own fallback `buildStageStatus` calls, read "LostNone"
after the take-back too: those fallbacks only run when no status is passed, and the app always
passes one. `npm run remotedelta`: 30 checks before, 36 after, all ok (with no door the event is
not cancelled and the key stays null; with a door the remote's stores hear it and the next message
is the `plateLost` delta alone; a second take-back sends nothing). With the publish line commented
out, remotedelta fails 2 of 36.

## Found

- **13-native-6b-14m** (S, Claude, open) *The Preview's helper dropping on its own sends the page
  nothing.* The app's `.previewDown` path (the draft helper ends while the wall's plate stays on
  Metal) puts up its note but fires no event, so the page cannot say "Metal Preview" lost. It
  needs a Swift event of its own (a cancelable `chromaglass:preview-taken-back`, or the same
  event with a `detail.plate`); the page side already has the 'draft' case.
- **13-native-6b-14n** (S, Claude, open) *The app can drop its own eight-second note* once pages
  in the field carry their own word. It needs a way for the app to know which page it has (a
  `__cgPageKnowsHelperLost` mark on the window, read before it lays the note).
- **13-native-6b-14o** (S, Claude, idea) *The remote's warn line is checked by the snapshot and
  the delta, not in a browser.* A line in `npm run phone`'s remote page with a stand-in state
  would see `RemotePlateLost` drawn.

## Notes

- **13-native-6b-14j** The real reading, a helper killed on the MacBook Pro with the desk and the
  iPhone remote open, is owed: `docs/plan/needs/13-native-6b-14j-mbp.md`. It can share a run with
  the 14i reading.
- **13-native-6b-14j** The 'draft' case (only the Preview had a door, so the item is "Metal
  Preview") is in the code but in no check: metalpage's Preview run has both doors. It waits on
  13-native-6b-14m, which is when a page will first hear of the Preview alone.
- **13-native-6b-14j** The check review tightened both of metalpage's doorless control lines to
  ask that the control page mounted a plate first (the listener is installed by the visualizer, so
  a page with no plate would pass them on nothing), and the Preview run's "not before" half to ask
  that the strip was there.

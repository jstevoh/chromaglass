# Archive: 13. ChromaGlass in popular VJ software (continued)

The closed items of [`docs/plan/13-vj-software-4.md`](../13-vj-software-4.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **13-native-6b-14j** — **Shipped** 2026-12-22, #2097 (`docs/plan/log/2026-12/22-helper-lost-page-word.md`). (S, open): the page has no "helper lost" message of its own; the note is
  put on by the app. A page-side line (`plateMac.ts`) would let the desk show it in its own
  place and let the phone hear of it.
  - 2026-12-23, #2045: — Its follow-ups 14m (Preview alone drops the helper, Swift) and 14n (the app   drops its 8 s note) wait on PR 1882, another thread's: docs/plan/needs/13-native-6b-14mn.md.
  - 2026-12-22, #2097: The real reading, a helper killed on the MacBook Pro with the desk and the   iPhone remote open, is owed: `docs/plan/needs/13-native-6b-14j-mbp.md`. It can share a run with   the 14i reading.
  - 2026-12-22, #2097: The 'draft' case (only the Preview had a door, so the item is "Metal   Preview") is in the code but in no check: metalpage's Preview run has both doors. It waits on   13-native-6b-14m, which is when a page will first hear of the Preview alone.
  - 2026-12-22, #2097: The check review tightened both of metalpage's doorless control lines to   ask that the control page mounted a plate first (the listener is installed by the visualizer, so   a page with no plate would pass them on nothing), and the Preview run's "not before" half to ask   that the strip was there.
  - 2026-12-23, #2097: — Its follow-ups 14m (Preview alone drops the helper, Swift) and 14n (the app   drops its 8 s note) wait on PR 1882, another thread's: docs/plan/needs/13-native-6b-14mn.md.

- **13-native-9c-3** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-13-native-9c-3-5-stream-gaps.md`). (S, Claude, open) a plate taken back by the page mid-stream
  (`ShowWindow.takePlateBack`, 6b-14e) leaves the app's streamer repeating its last frame until
  the stream stops; the page should switch the stream to its own encoder at the hand-back.

- **13-native-9c-4** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-13-native-9c-3-5-stream-gaps.md`). (S, Claude, open) the `'stack'` source (the plate with the desk's layers)
  under the Metal plate is still encoded by the page, so it is black there; it needs the stack
  drawn over the surface in the app, or the source refused with a word on the panel.

- **13-native-9c-5** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-13-native-9c-3-5-stream-gaps.md`). (S, Claude, open) the app's counts' field names (`encoded`, `keys`,
  `bytes`, `behind`, `repeats`, `failed`, `unwritten`) are copied by hand between
  `SurfaceStreamer.counts()` and `appVideoCounts`; a probe verb printing them would let
  macshell-live hold the two equal.

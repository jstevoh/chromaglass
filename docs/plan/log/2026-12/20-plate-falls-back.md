# 13-native-6b-14e, 6c-8, 6b-14b: the page takes the plate back when a Metal helper ends

Ships: 13-native-6b-14e, 13-native-6c-8, 13-native-6b-14b

With Metal the default plate (13-native-6g), a wall helper that ended in the middle of a set
left that launch on a black plate: the page hands its engine to the helper at its plate's first
open and had no way back (#1806 only turned the next launch off). Now a chosen wall whose helper
ends on its own (status not 0; 0 is a helper let go at quit) gives the plate back in the same
launch: the show's doors to the helper are shut, both helpers let go (`DawnPlate.retire`), the
page's three plate scripts taken out of the web view by source (every other script stays, in
order) and the page reloaded, so its next first open finds no door and opens its own WebGPU
engine; a note at the top of the page says so for eight seconds ("The Metal plate stopped, so
the page is drawing the plate itself for the rest of this launch.") and takes no pointer. A
measuring run (`--dawn-plate`, not chosen) keeps its old behaviour.

The Preview's helper ending (6c-8) is now told on the page ("The Preview's plate stopped. It
starts again the next time the Preview opens.") and the helper is made again at the page's next
`open` line, and at no other line. A move to a screen of another backing scale (6b-14b) now
scales the page's ratio by new over old (its zoom kept, 6b-14c) and, when the canvas no longer
fits the surfaces, makes new ones and sends the helper `resize` with the new dpr; before, only
the drawable changed. The scale is counted from the page's own `open` (its dpr was measured on the
screen the window is on then), and a move before the canvas's first box still counts, so the
dpr is never scaled twice.

The decisions are in `ChromaGlassShellCore/PlateFallback.swift` (Foundation only), driven by
`cgshell-probe platefallback`; `npm run macshell -- --core` gains 8 lines (215 in all, every
one green with dependencies installed), among them the note run in a sandbox with quotes,
backslashes, `</script>` and U+2028 in its text, and the app's AppKit half read from source.
The real reading (kill each helper mid-set, a two-scale screen drag) is the MacBook Pro's:
`docs/plan/needs/13-native-6b-14e-mbp.md`. Not a phone feature (the native Mac app only).

Also fixed on the way (it predates this): on Linux `FingerRegion.number` took the JSON numbers 0
and 1 for Bools, so a canvas at the window's left or top edge parsed as no box in the cloud probe
(`underpage` printed `nil` for `left: 0`). The Mac's branch was right; the Linux one now refuses
only a real Bool.

## Found
- **13-native-6b-14i** (S, open): the take-back reloads the page, which restarts the page's
  session state (the set's place, an open desk). A swap without a reload needs the page to
  change engines after its first open, in `src/engine/start.ts`; wait for #1832 there.
- **13-native-6b-14j** (S, open): the page has no "helper lost" message of its own; the note is
  put on by the app. A page-side line (`plateMac.ts`) would let the desk show it in its own
  place and let the phone hear of it.
- **13-native-6b-14k** (S, open): a projector window open while the page reloads is not
  measured; it follows the page's own reload path, but nobody has watched it.
## Notes
- **13-native-6b-14e**: done in code for the mid-set end; the next launch's refusal (#1806) is
  unchanged. The debug app's `--dawn-plate` fail dialog is kept on purpose (a measuring run).
- **13-native-6c-8**: done in code: told and remade at the next open.
- **13-native-6b-14b**: done in code; the dpr the helper hears after a drag wants the Mac's
  reading in the needs file.

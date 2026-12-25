# The web page picture check reads the desk, not the edges of its letters

Ships: none

The sweep at 91d36e2 read `npm run metalpage` red on the line that photographs the page with the Mac
app's clear style in: 5.05% of the picture outside the plate's box changed, where the bar is half a
percent. It was the line's first full reading on GitHub's runner (it landed that morning, and the two
sweeps between were stopped before it), so nothing on the page had moved.

**The cause.** Where a machine's fonts ask for subpixel text, Chromium draws letters with coloured
edges on an opaque page and in plain grey on a see-through one. The clear style makes the page
see-through, so every letter's edge changed colour and nothing else did. Reproduced in the cloud by
asking for subpixel text in the font settings: 5.38% changed, the style as it was 0.00%, the background
only taken off 30.80%, the runner's own pattern (5.05, 0.00, 30.37). With the machine's own settings the
same page reads 0.01%.

**The fix.** The check's browser is launched with `--disable-lcd-text`, so all its pictures smooth text
in grey. The bars did not move. With subpixel text asked for, the line now reads 0.00%, and all 30 lines
of the check pass under both font settings. It still catches a real change: the desk's colour painted
back 3% lighter reads 25.63% changed and fails.

## Found

- **19ak-88** (S, Claude, done here) the text edges above. The launch option changes how the check's
  browser draws, so the owner is asked to confirm it: `docs/plan/needs/19ak-88-metalpage-owner.md`.

## Notes

- **13-native-1h-13**: its picture line was right about the app. The style leaves the desk's colours and
  layout alone.

# 55-13b, 30a-4: check lines for whole labels and the quiet patch bay

Ships: 55-13b, 30a-4

**Whole labels (`scripts/readable.mjs`, 55-13b).** The readable walk now also reads every label for the three ways 55-13 found labels cut: wider than its own box where the box hides overflow (`scrollWidth > clientWidth`), its glyph ink past a box above it that hides overflow on that axis (a value cut at a panel's foot), and a word broken across lines in the middle (Range client rects). It measures ink from the font (canvas `measureText`), not the line box, per hidden axis, and inside a scrolling panel body only what is in its scroll window: the first version flagged 3783 cuts on main, almost all a line box 2 px past a row, a sideways-only clip read as both axes, or dials below a scroll fold. A walk at desk 1280x800 joins 1440x900 and the phone. Bottle names, dials and panel titles that are cut fail the run; on the build before 55-13 (7c3aa19e) it fails with the seven bottle names, Bubbles/Saturation/Iridescence broken mid-word, Macro's dials and Evaporation Rate; on main it passes. A census line fails if no one view at a size read 17 distinct bottle names, or on a desk 10 dials and 6 panel titles, read whole (a label wholly hidden by an open box is a cut, not a read; one in a box collapsed shut is a closed part, judged when it opens).

**Quiet patch bay (`scripts/stripdraw.mjs`, 30a-4).** A MutationObserver on `[data-section="patches"]` counts the bay's renders (bursts of DOM writes) over a 2 s fader ride on Bass Drop, with the bay scrolled off screen on the desk and hidden in the closed sheet, while the band strip keeps drawing (at least 30 ticks). Bar: at most 4 renders, and the ride must be real: 30 ticks or more, most of them read back from the app before the next, 8 or more faders in the bay, and the observer's probe seen on a fader inside it. Main: 1 render in 109 ticks (108 read back) on the desk, 0 in 55 (54) in the sheet, 35 bay faders. The build before the fix (1e903872): 118 and 72 renders.

## Found
- **55-13c**: real cuts outside 55-13's targets, reported by the new line and not failed (settings label column, patch bay envelope rows, phone pads, phone DAW line): `docs/plan/needs/55-13c-clipped-elsewhere.md`.
- **readable in a cloud session**: `reset()` inside `walkClosed` times out because the reloaded page gets no WebGPU adapter under SwiftShader; the full run only finishes on the Mac. Not this PR's to fix.
- **30a-4**: the one honest bay render on a ride is the look leaving Bass Drop (`activePresetId` to null), which drops the bay's look area pickers.

- **55-13b gap**: a bottle name that spills out of a button that does not clip (overflow visible) and over its neighbour is not caught: nothing hides it, so nothing measures it as cut. None does today; a line for overlap between labels would be its own item.
- **Manifest words**: `scripts/checks.json`'s `why` for both scripts waits on #1651: `docs/plan/needs/55-13b-30a-4-checks-why.md`.

## Notes
- **55-13b**: `readable.mjs` grows past 40 KB (warned, not failed by `npm run sizes`): `measure()` runs inside the page through `page.evaluate`, so its helpers cannot move into a module beside it.

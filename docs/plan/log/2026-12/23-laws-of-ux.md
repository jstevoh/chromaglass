# The phone's pads a fingertip fits, and the report dot out of their way (55-47)

Ships: 55-47

The owner asked, 2026-12-23, whether the "Laws of UX" (the free reference at lawsofux.com)
had anything to teach the app. Most of them are already in the plan through the UI red team:
Fitts's law in 55-42 and 55-46, Hick's law and choice overload in 55-4 and 55-33, proximity,
common region and isolation (Von Restorff) in 55-40, Jakob's law (the preview and program
pair every vision mixer has) in 55-10, the peak-end rule in 55-6 and 55-20, and the on-air
status in 55-2. So this pass did not re-read the desk by eye; it measured every visible
control on the phone (its stage and all six dock sheets at 390×844, touch) and on the desk (at
1440×900 and 1280×800) against a finger's floor, 44 px on the phone and WCAG 2.5.8's 24 px on
the desk, and looked for anything drawn over a control.

Two things on the sheet a performer plays from, both new:

- The Motion sheet's 40 pads and 8 Track Select buttons were 41 px buttons with 4 px gaps:
  every one under the floor, and a strike in a gap played nothing. Each button is now its whole
  44.5 px grid cell, with the swatch inset 2 px inside it, so the drawing is the same 40.5 px
  swatch 4 px apart and only the hit area grew (`PhonePads.tsx`).
- The corner report dot (24 px, z-70, above the sheets at z-55) covered the right 11 px of pad
  31 whenever the Motion sheet was up, so a strike on that pad's edge saved a crash report to
  Downloads mid-show. The dot now steps aside while any phone sheet is up (`data-phone-sheet`
  on the sheet, `data-corner-dot` on the dot, one `:has()` rule in `index.css`); the More
  sheet's Crash report tile saves the same report. On the desk the dot is unchanged.

`npm run fingertargets` (new, `scripts/fingertargets.mjs`, shard browser3) holds both: 6 of 9
lines red on the code before the change (pads 41.0 px, Track Select 41.0 px, no inset swatch,
a gap landing on nothing, the dot reached in all six sheets), 9 of 9 after (pads and buttons
44.5 px, swatches 40.5 px 4.0 px apart, the gap between pads 32 and 33 lands on pad 33, the dot
neither drawn nor reachable in any sheet at its top or its end, pad 31 under that corner).
`npm run switches` 285/285 (the Track Select light now drawn on the inner span still reads).

Nothing on the phone's stage or its other five sheets measured under 44 px but the dot. The desk
at 1440×900 had no control under 24 px; at 1280×800 it had the bottles, below.

## Found
- **55-47** (S, Claude): the phone's Motion pads and Track Select under a fingertip's 44 px
  with dead gaps, and the corner report dot drawn over pad 31. Shipped here.
- **55-47b** (S, ag-ui; beside 55-46): at 1280×800 the desk's 18 bottle chips are 20 px tall,
  under WCAG 2.5.8's 24 px floor. On purpose: `short-desk:min-h-[20px]` in `BottlesBody` keeps
  the last ride above the fold (35c-6a, `rides1280`). Fix: give each chip a 24 px hit area
  that overlaps its neighbour's padding rather than a taller drawn chip, so the fold holds;
  pass mark is `rides1280` green with no bottle under 24 px.
- **55-47c** (M, Claude): a Doherty-threshold check. Every press on the desk and the phone
  should show its acknowledgment (the light, the value, the toast) within 400 ms, and the
  show controls within one frame; nothing measures press-to-visible-change across all of them
  today (`renders` counts commits, not their latency). A check that presses each control and
  times the first frame its drawn state changes, the slow ones named.
- **55-47d** (S, ag-ui): the phone pads' captions truncate ("Spla…", "Mag…") at 12 px in a
  40.5 px swatch; a two-line caption or a shorter name per pad, so a performer reads the pad
  without learning its colour first.

## Notes
- **55-2**: at 1280×800 the desk's status strip truncates every state it carries ("LIVE Lav…",
  "ARMED N…", "EAR Ear o…", "WALL Pr…"), so the on-air light 55-2 asks for has to fit there
  too: the state in its first word, the detail on hover or in the strip's second line.

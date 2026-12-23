# Bottles a cursor can hit, pad captions whole, and every press shown within 400 ms (55-47b, 55-47c, 55-47d)

Ships: 55-47b, 55-47c, 55-47d

The rest of the Laws of UX pass that 55-47 opened (log 23-laws-of-ux.md). It carries #2034's
commits, because the caption fix sits on that PR's PhonePads.

- **The desk's bottles (55-47b).** On a short desk (under 900 px tall, so every Mac app window)
  the 18 bottle chips were 20 px tall, under WCAG 2.5.8's 24 px; `deskreach` sampled a 5×5 grid
  across the 24 px square on each and found Water at 15 of 25 points. The plan's suggestion was
  a hit area overlapping a neighbour's padding; a taller chip turned out to fit outright: 24 px
  rows with a 1 px gap in place of 2 px make four rows, not five, and the last ride moves from
  448 to 442 px against the fold at 450. `npm run deskreach` 30/32 before, 33/33 after (rides1280
  8 of 8; the new bottle line, `scripts/deskreachHits.mjs`, 18 of 18 at 1280×800, 1440×872 and
  1440×900).
- **Doherty threshold (55-47c).** `npm run doherty` (new, `scripts/doherty.mjs`, shard browser)
  presses every visible control on the desk's Perform at 1280×800 and on the phone (stage, dock
  openers, each sheet) and times press to the first frame its drawn state changes. 7/7 lines:
  desk 47 of 47 (slowest 59 ms), phone stage 20 of 20 (26 ms), openers 6 of 6, sheets 27 of 27
  (40 ms). A 450 ms stall put on pointerup turns it red, 1 of 47 at 524 ms. Left out, with
  reasons in its header: record, blackout, the mode switch, the WebGPU help toggle (they change
  the show or the page) and the phone's Music file button (its result is the system's file
  chooser).
- **Pad captions (55-47d).** At 12 px in a 40.5 px swatch, Splatter, Streak, Alcohol, Orange and
  Ferrofluid were cut to an ellipsis on all three layouts. The name and the 12 px floor stay;
  the caption may take a second line, broken at a syllable with a soft hyphen
  (`src/lib/padCaption.ts`: Splat-ter, Fer-ro-fluid, Al-co-hol). `npm run fingertargets` gains four
  lines (`scripts/padCaptions.mjs`): on the build before, 31 of 42 captions whole and inside their
  swatch (Ferrofluid 52.3 px in 38.5); after, 42 of 42, the widest Streak at 36.6 px, two lines
  at most.

## Found
- **55-47e** (S, ag-ui): the plan asked 55-47c for the show controls within one frame as well as
  400 ms; `doherty` holds 400 ms only. A frame bar needs the Mac's real frame clock, and the
  cloud's software plate takes 59 ms where Metal takes a few.

- **19ak-75** (S, claude): `npm run phone` stops on main (7047bbc) in the cloud: after
  phone.mjs:988 picks a bottle in More › Tabs, the half-height Tabs sheet stays up and
  covers the dock, so the tap on `phone-open-more` at phone.mjs:994 waits 60 s and throws.
  With the sheet closed first (a local trial only, not shipped) the run goes on to 192 ok
  lines and stops again at phone.mjs:310, landscape, where `phone-tool-magnet` never
  settles after its Amount opens. Decide whether a picked bottle should close the sheet
  or the check should close it, then fix the landscape stall. The portrait plate share
  (66% of 67%) is red on main too.

## Notes
- **55-47c**: the Mac reading with the plate running is owed (needs/55-47c-doherty-mac.md); the
  cloud figures above are with the software plate.

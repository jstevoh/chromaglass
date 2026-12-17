# 19ak-64 e: what drawwall --app's landing check should draw with, now Classic dyes a water drop the water's colour
Need: owner
Item: 19ak-64
Waits: "a drop from the pad lands under the finger on a turned dish" and its control, red on the Air on and off since 0ea5b0a
Added: 2026-12-17

`npm run drawwall -- --app` (tools shard) taps four drops from the remote pad onto `look=classic` and
asks the most-changed cell of an 8×6 grid to be the one under the finger with a peak over three times
the larger of the median and the idle drift. #1619 (0ea5b0a, 19ak-64's ownDye in src/sim/dropSplash.ts)
made a water drop on a dyed-apart look (Clock Glass, Splodascope, Classic) carry the water's own dye,
which is the real chemistry. Classic's water is most of the plate, so the drop now lands nearly the
colour it falls into and only its push shows.

Read from the deploy logs on both Macs: the drop's peak was 210–287 before 0ea5b0a and 81–160 since
(the control's 59–125). The idle drift is 25–59 on the Air and 9–30 on the MacBook Pro, so the Air's
bar (3 × drift, about 135–150) now sits inside the drop's range: red on 50079397664 (peak 122 against
147), green on others. The drop still lands in the right cell every time (cell 21, centre 0.62,0.61).

Options, each a change of the check's input or bar, so the owner's:
- draw an oil drop (a bottle with polarity −1), which still lands in one of the oils' colours;
- run the landing check on a look whose oil and water are not dyed apart (ownDye leaves the pad's colour);
- leave the input and judge the landing by the cell alone, with a lower peak bar.
Nothing here changed the check.

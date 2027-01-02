# Six small faults with a check each, and a guard on the phone apps' copy
Ships: 12-ctl-weight

Six open items can now be built without a Mac: each has a check that prints what is wrong today and fails
nothing until it is fixed. No app code changes.

- `npm run phonepatch -- --owed=order` (54i-2d-order, new below). A tile that sets a number, then a fader on the
  same number 15 ms later: the tile's older number is the one left standing. With no Input Delay the fader shows
  and is written over about 45 ms later; at 80 ms the fader's number is never seen.
- `npm run monograin -- --owed=grey` (52-10b-2). The red, green and blue of one speck of Mono's grain are 10 and
  20 levels apart on greys 80 and 104, in either light model, and strangers to each other (correlation -0.05).
- `npm run strawaim -- --owed=wall,area` (57-32c, 57-32b). A puff on the whole plate blows up to 18.6 degrees off
  its aim on a 16:9 picture, 24.9 on a phone, 27.4 at 21:9 and 0 on a square. A breath in an area is off by
  the whole of the dish's turn.
- `npm run soaklooks -- --owed=rows` (54r-1n-v, the reading half). A soak where Classic replaced the look asked for
  is marked "3 of 3 seen".
- `npm run oscbundle -- --owed=straddle` (54i-2e-straddle). With one place left on the show server's line, a cue of
  a colour and a drop is cut: the drop goes at 1 ms and its colour at 702.

And `npm run captrim` holds what 12-ctl-weight shipped: after Capacitor's copy hook the press kit, the landing films, the
standby film and any `video` folder are out of both phone apps (85 MB would ship without it, 38 does), nothing else
is, and what is left has a ceiling. It answers `docs/plan/needs/12-ctl-weight-check.md`, which is gone.

Each owed line was turned green by a throwaway build, taken back after. A review then found builds that would
have passed and should not have; each now turns a line red: Mono's specks painted on the glass, or grey only in
Physical light; an area squeezed into the picture on a phone; the plate jumping back to the tile's number
for a tenth of a second; no cap at all for bundles under 64; a soak mark that forgives two minutes or always
says Classic; sixty small films loose in the phone app.

## Found
- **54i-2d-order** (S, new, bug): of a tile and a fader on one number, moved within the tile's wait of each other, the
  tile's older number wins. At Input Delay 0 the tile waits in the 50 ms gathering (`queuePatch` in
  `src/app/useRemote.ts`) while the fader goes straight to the plate. With a delay both wait, and when the
  tile lands `observe` in `src/lib/ride.ts` takes React's news of it for someone else's edit and drops the
  fader's write still on its way. Check: `npm run phonepatch -- --owed=order`.

## Notes
- **54r-1n-v**: the reading half has its check. What put Classic back at 961 s still needs the app's log from a Mac.
- **54r-1n-g3**: `looksSeen` already reads a look at the end of its own time (54r-1n-p); looks done, for the plan run to close.
- **53-5b-2**: superseded by 53-5b-3, nothing left to check. **46s**: closed unbuilt, its premise did not hold.
- **53-12d-4g**: no fair check: the look already starts with its surface height, and the film of it shows no pop.
- **37x-12a-1**: a rule for fields not yet written; nothing is broken to measure today.

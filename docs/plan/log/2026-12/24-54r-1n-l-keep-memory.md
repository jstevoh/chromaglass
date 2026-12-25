# 54r-1n-l: the liquid ring's keep copies into the memory of the moment that fell off

Ships: 54r-1n-l

54r-1n-i stopped the keep making GPU objects, and the MacBook Pro's LAVA arm at its head
(35438bdf3, Classic and Lava Lamp, one-minute looks) cut WebContent's WebKit Malloc growth by a
third, from about 36 MB a look to about 24.5 MB (170 to 489 MB over 12 minutes), still far over
the bar of under 1 MB, and growing 23 to 33 MB every minute, Classic minutes included. (The
projector was plugged in for that arm, so the plate ran at 74 fps, not 115: close, not like for
like.)

What was left being made at that rate, found in the cloud with the ring's own report
(`chromaglassDebug().ring()`) after Classic, Lava Lamp, Classic, Ferro Paint, Classic: the ring
runs in every look, and once Lava Lamp has run its solver keeps its fields live, so every keep
afterwards, in every look, reads eight fields (dye, vel, mix, oilDye, surfaceHeight, species,
liquids0, liquids1), about 5 MB a moment (9.96 MB for two moments, 15.2 MB for three). In Lava
Lamp it is five fields, 3.9 MB. `readKept` sliced each field out of its mapped range into a new
ArrayBuffer, so the page made and dropped about 100 MB a minute. That also explains the earlier
Ferro Paint arm (Classic and Ferro Paint, never Lava Lamp) staying flat: no Lava Lamp fields were
ever kept there.

The change: `readKept` takes an optional `take(size)`, memory the caller no longer holds of the
byte length asked, and copies the mapped range into it instead of slicing. The ring keeps, per
layer, a spare list of the memory of moments that fell off its end (`LiquidRing.spare`, at most
one moment's worth) and hands it to the next keep. A lay copies a moment's bytes to its device
as it is laid (`uploadKept` writes them at once), so nothing else holds a moment that fell off.
A full ring now holds four moments' memory (three kept, one spare) and makes none per keep.

`npm run keepliquid` gains a seventh line: seven keeps through the show's own `keepLiquid`, the
first four make their own memory and the last three none; the newest moment equals a keep read
alone at the same plate, byte for byte; and two plain keeps (no `take`) each make their own, so
a count of 0 is not blind.

## Found

- **54r-1n-l** (S, shipped here): the ring's keep sliced ~5 MB of fresh copies every 3 s in every
  look once Lava Lamp had run. MacBook Pro LAVA arm at this head owed
  (docs/plan/needs/54r-1n-i-keep-mbp.md).
- **54r-1n-m** (S, open): after Lava Lamp the solver keeps its Lava Lamp fields live in every
  later look, and the ring keeps them too (5 MB a moment where Classic alone would need ~2.6).
  Whether a look that no longer uses a field should keep it is the solver's question, not the
  ring's; held behind the MacBook Pro reading.

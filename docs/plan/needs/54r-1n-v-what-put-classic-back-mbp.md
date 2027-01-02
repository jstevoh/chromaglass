# 54r-1n-v: what put Classic back in the soak
Need: mac
Mac: mbp
Item: 54r-1n-v
Run: on a Mac, under maclock, run `npm run nativesoak -- --show --look-minutes 6` (long enough for look changes to play and be read back), keeping the app's own log beside `minutes.jsonl` and `report.json` for Claude to read
Waits: the cause half of 54r-1n-v; the item stays open until the app's own log shows what put another look back on the glass. The reading half (`looksSeen` and `looksMark`) shipped in PR 2632
Added: 2026-12-28

In the soak of 2026-12-26 Oil and Water was asked for at 721 s, was on the glass at 901 s, and the
rows at 961 and 1021 s (and 1081 s, when the next look was asked for) said Classic, in a show
nobody would have touched. Something put another look back. The page rows say only what stood on
the glass each minute; finding what put Classic back needs the app's own log from a soak with look
changes, made on a Mac and read by Claude. Until then, 54r-1n-v stays open.

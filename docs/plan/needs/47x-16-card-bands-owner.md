# 47x-16: how main's card check (f2) goes green
Need: owner
Item: 47x-16
Run: npm run watchcard
Waits: the owner's pick between reelreader's percentile bands (reelreader PR 96, which also needs 47x-16e first), extending the quarantine (this repository's draft), or holding the red
Added: 2026-12-21

Measure · sound2's "Watching footage, report card & settings" is red on every deploy since 1910
(12-20 01:01Z) on one line only, `(f2) REAL_SHOW_CARDS leave-one-out`, because its quarantine
ended 12-20. The fix is reelreader's: with 0.4.1's thirteen real shows and 10th to 90th
percentile bands, (f), (f2) and (g) all pass here locally. But 0.4.1's rows also turn
`npm run watchmode` (a) red: seven of the thirteen shows sit under the light cue's near-black
floor of 0.1 (0.004 to 0.098). Taking 0.4.1 therefore needs reelreader 47x-16e (a new light
cue) or the owner's word on watchmode (a)'s bar. The draft extension moves `until` to
2026-12-27, the 21-day cap from its 12-06 start.

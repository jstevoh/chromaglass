# 46j-4b, 46j-2d: the bubble scenes read on the MacBook Pro

Ships: none

`npm run bubbles` at `4ab5b67` on the MacBook Pro (Apple M5 Max, WebGPU 384²), under maclock,
screen on and unlocked, twice on Friday 2026-12-25 (PT):

| run | ended | lines ok | dye under / around | lamp through, thick / thin | hue shift | rim saturation lost |
|-----|-------|----------|--------------------|----------------------------|-----------|---------------------|
| 1 | 1:34 PM | 16 of 18 | 1.233 / 1.045 (1.18×) | 0.514 / 0.471 (1.09×) FAIL | 11.7° | 19% |
| 2 | 1:35 PM | 17 of 18 | 1.250 / 0.993 (1.26×) | 1.28× ok | 10.3° | 22% |

The line that fails both times is "there is no dye left under it" (bar: under a quarter of what is
around), the red `scripts/bubbles.mjs` itself names as waiting on the divergence source (H6).
"The plate holds nearly still while it is photographed", red in the last three readings, passed
both times (69,815 and 75,777 of 742,000 pixels moved). Colour holds. The GPU was not ours alone
(WindowServer, Safari and Chrome had it open; one sample a run read 61% and 43% busy) and
Spotlight was indexing, so these are one Mac's two takes, not a clean bench.

## Found
- **19l-4a** (S, open): "it lets the lamp through rather than painting light on top" flips on a Mac:
  same commit, a minute apart, thick over thin 1.09 (FAIL, bar over 1.15) then 1.28 (ok). Until
  now it was recorded red only on software (§19l-4). Find what differs between takes (which pixels
  are lit, how developed the plate is) before trusting either answer; the bar stays.

## Notes
- **46j-4b**: the needs file stays open: it asks for every line ok, and the dye line waits on H6.
  "Does not shift its hue" passed close to its 12° limit (11.7° in run 1).

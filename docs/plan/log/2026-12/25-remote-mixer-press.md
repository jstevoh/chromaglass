# The remote's Mixer check pressed before the phone had heard

Ships: none

The full sweep went red on `npm run remotemix` (part browser2, commit 91d36e29): "back 0.5 → 0.5 (want
0.51)", the back plate's level not moved by the phone's own slider. **The remote was not at fault; the
check raced it.** No `src/` file changed.

The check sets the display's back level to 0.5, waits until the *display* reads 0.5, and presses arrow
up on the *phone's* slider. The display tells the phone 80 ms after a change (`useRemoteLink.ts`), so on
a busy machine the phone's slider was still at 1, the top of its travel. An arrow up there is no change,
and the phone rightly sent nothing.

It was not one of the day's merges either: the same line, with the same numbers, was red in the sweep of
2026-12-23 (7047bbc8), before all five merges suspected. Two of the last ten sweeps had it.

The press now waits (up to 2 s) until the phone's slider reads the 0.5. The start, the one arrow press
and the 0.51 the display must reach are what they were. The line also prints where the phone's slider
stood and how long it took to hear.

| `npm run remotemix`, the back level's line | before | after |
|---|---|---|
| eight copies side by side on four cores, red | 2 of 8 | 0 of 24 (three rounds) |
| phone's slider at the press | 1 in 7 of 8 | 0.5 in 24 of 24, heard 20 to 128 ms after the display (last round) |
| control: the display's state never reaches the phone | | red, slider at 1 |
| control: the phone's changes never leave it | | red, slider at 0.5 |

## Found
- **16e-1** *The remote's Fade out line is red on a loaded machine* (S, open). "The phone's take button says Fade
  out, and walks the display's front plate to 0" asks for a largest step of at most 0.2; with eight copies
  side by side it read 0.205 to 0.259 and was red in 7 of 24, and once in 8 before this change too. Alone
  it passes. Its sweep history was not looked at. If it goes red there, look first at how often the check
  samples the level on a busy machine, before touching the fade.

# The wall through a display sleep: the way shows play comes back whole

Ships: none

Reported on 2026-12-24 at a 4K projector: after the displays had slept 20 s the wall drawn by Metal came
back at 1440x810 where it had been 1920x1080, with 34 to 43 new frames a second where it had had 59, and
was still so half a minute later. The guess then was the page's quality steps, taken in the sleep and not
given back.

What changed is a reading and its judge, no app code. `scripts/sleepwake.mjs` opens the wall, puts the
displays to sleep and wakes them, and asks the page once a second through all of it what the quality
governor hears and decides, beside the wall's own numbers. `scripts/sleepjudge.mjs` says whether the wall
came back at its size, its grid and its rate; `npm run rungs` holds it to known answers. `--by-hand` reads
a real sleep or a closed lid, which only a person may do.

What it measured on the MacBook Pro with the 4K projector at 60 Hz:

- **The plate-fed wall, the way shows play, came back by itself** at 3840x2160 one second after the wake
  of a 60 s display sleep, nothing clicked, no GPU error. It showed 59.8 new frames a second before the
  sleep, 49.9 in the first 15 s after it and 55.2 to the end. In the sleep nobody asked it for frames:
  2.1 a second in the first ten seconds and none after.
  That is one run, with the grid and the governor blank in it (mended since) and no control, so whether
  the few frames short afterwards are the sleep's is not known (docs/plan/needs/54r-0e-display-sleep-again-mbp.md).
- **The page-fed wall, the reported case, is not shrunk by the sleep.** It came back whole from two sleeps
  of three, and shrank just the same in a run where the displays never slept: its frames fell from 120 a
  second to about 75 by themselves, the governor stepped down (1440x810, then 960x540, the grid at 384)
  and did not climb back. The reported reading had that slowdown beside its sleep.

Three causes were tried and are not it: a few late ticks fed to the governor in the sleep, the page's
listening to the Mac's sound, and the laptop's own 120 Hz refresh driving the plate while the projector's
is silent. A change against the third was written and taken out again, because no reading shows the fault.

## Found

- **54r-0e-2** (S, open, read in the code only): while a wall is up the plate is paced by the wall's own
  refresh. If only that one falls silent and the laptop's goes on (a projector that drops its signal with
  the laptop awake), the laptop's asks at 120 a second for frames of 3840x2160. Not seen in any run; a
  cable pulled from the plate-fed wall is where it would show.
- **54r-0e-3** (S, open): the reading listens to the Mac's own sound. An audio interface through a sleep
  is unread, and is worth one run with 14g-1's reconnect in.

## Notes

- **13-native-1p**: it is not the display sleep. The page-fed wall slows by itself with the displays awake,
  and the governor's steps down are not given back. It is the way back on the day and not the default, so
  it stays open at a lower place.
- **13-native-1q**: the same slowdown is what the ladder steps down for: the page's frames go from 120 to
  about 75 a second without the governor having moved. What slows them is still unread.
- **54r-0e**: the display's sleep passes on the wall as shows play it. A real sleep, a closed lid and the
  cable on the plate-fed wall are left, one command each (docs/plan/needs/54r-0e-sleep-lid-mbp.md).

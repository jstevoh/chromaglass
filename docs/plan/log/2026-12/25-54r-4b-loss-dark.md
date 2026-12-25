# 54r-4b, d, e: the dark after a GPU loss is timed, the fade up can be seen, and the GPU process is really crashed

Ships: 54r-4d, 54r-4e

54r-4 (2026-12-16) brings a lost device back as the same liquid, faded up over 0.6 s. Three
things were left under it: how long the plate is dark (54r-4b), a loss that takes the browser's
whole GPU process with it (54r-4d), and the same loss with the engine in its worker (54r-4e).

**The fade nobody saw.** The fade's clock was started by the first frame asked for on the new
device. That frame waits in the GPU process for whatever is still compiling, and the clock ran on
meanwhile. Against a queue six frames deep, a first picture of 0.4 s put 53 % of the brightness on
the wall in one step, and one of 2 s or more put 86 %: black, then the whole plate at once. The fade
now starts when the GPU says it has finished the first picture: 3 % at the largest step and 617 to
625 ms to full, whatever the first picture costs. If the queue never answers, the black is held for
five seconds and the plate comes up without it; an answer that comes later than that leaves the
rising plate alone (it dropped a lit plate 99 % back to black until the review of the check found it).
`npm run lossdark`, node, 16 lines, the old rule beside it as the control. The phone draws the same
engine and has the same fade; nothing on its desk changes.

**The dark, timed.** `src/engine/lossDark.ts` marks the loss, the ask that was answered, the device,
the pipelines and the first finished picture, and the crash log gets one line with the total and its
four parts, so a report from a show says what the room saw. It is `gpu` and `info`, never a second
`recovery`. `scripts/crash.mjs` reads it against the log's own times after a destroyed device
(section 3) and after the crash below.

**The GPU process, crashed.** Section 8 of `scripts/crash.mjs`, page and `--worker`, in a browser of
its own: CDP `Browser.crashGpuProcess`, with the process ids before and after as the control. On
software WebGPU both came back with their liquid (1 layer at 256²), taken by the new
solver, and with no "GPU stopped" page:

| engine | dark | waiting to ask | device | its pipelines | first picture |
|---|---|---|---|---|---|
| on the page | 134.4 s | 0.01 s | 0.97 s | 30.0 s | 103.4 s |
| in its worker | 145.2 s | 0.01 s | 1.11 s | 30.0 s | 114.0 s |

Those seconds are a cloud CPU compiling and drawing; asking and getting a device was about a second
of them. A Mac's are owed (`docs/plan/needs/54r-4b-dark-seconds-mac.md`), and shortening them is 54r-3.

`scripts/crash.mjs`'s "painted" lines now open the picture as well as trust the painter's word that it
ran, since a plate held at black is painted too, all of it black.

## Found

- **54r-4f** Two crashes of the GPU process close together make Chrome refuse the page an adapter for 120.2 s (measured 2026-12-25). The rebuild ladder's eight asks run for 121 s, so it is saved by 0.8 s; and if the first device was also short-lived the 1 s ask is already spent, the ladder ends at 120 s, and the show lands on the "GPU stopped" page just as the GPU is back (Try again works at once there). One more ask at the ladder's end would cover it, at the price of that page coming 30 s later when the GPU is really gone.

## Notes

- **54r-4b** Measured and logged on every loss, and the fade up is seen. The promise of under 1 s of dark is still not met; the seconds on a Mac are owed and the shortening is 54r-3's.
- **54r-4c** Still open: what the projector's window and the Mac app's Metal wall show during the dark. Not touched here, since the wall's files have open pull requests.
- **54r-3** The crash log now says how much of a dark was the pipelines and how much the first picture, so the warm start can be measured from any report.

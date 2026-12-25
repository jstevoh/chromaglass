# 53-13-4: the plate off the page's thread, read on the real app

Ships: 53-13-4

`npm run offthread` measures the worker on a probe page: a triangle, and a load made of a busy loop
ten times a second. The plan asked for the same question put to the app itself before the engine's
move into a worker is settled (50d = 52-12). `npm run offthread -- --app` now does that. It opens the
built app on its Perform desk twice, once with the engine on the page and once with `engine=worker`,
and plays four loads in each: nothing, a simulated band, the band while a hand rides the Dimmer, and
the band through an eight second Go fade. For every plate frame it reads how long after its refresh's
stamp the frame started, how long its script ran, and whether the two together ran past the refresh.
The arms take turns, three tries of eight seconds a load, and a load's tries are read together.

It is a reading and holds no bar of its own on the lateness: the quarter `npm run offthread` asks of
the probe is the owner's to keep or move (`docs/plan/needs/19ak-64h-worker-lateness-bar.md`). What it
does hold is that the reading is of what it says: which thread drew the plate, one grid and one step
rate in both arms, the band heard, the fader moving the Dimmer, Go fading, every stamp on one clock,
and at least 100 frames to a load.

On the MacBook Air (60 Hz screen, headed, Chrome's WebGPU on Metal, other work running on the
machine, load average 5 to 21). Each cell is page, then worker. "Missed" is the share of plate frames
whose script ended after the next refresh had begun.

At 256², where the graphics chip keeps up (60 frames a second at rest):

| Load | Late, middle (ms) | Late, 95th (ms) | Latest (ms) | Missed | Frames in 3 tries | Longest gap, middle try (ms) |
|---|---|---|---|---|---|---|
| quiet | 1.6, 1.8 | 2.2, 2.2 | 25.3, 2.3 | 1%, 0% | 1439, 1437 | 18.7, 18.7 |
| band | 1.5, 1.1 | 14.0, 8.5 | 22.4, 16.5 | 15%, 4% | 1279, 1342 | 20.5, 50.3 |
| band + fader | 2.7, 1.6 | 15.7, 11.6 | 21.6, 16.4 | 33%, 7% | 1180, 1288 | 44.1, 53.3 |
| band + Go fade | 13.0, 2.2 | 24.5, 14.5 | 47.0, 16.6 | 90%, 52% | 837, 900 | 74.0, 66.8 |

At 512², where the graphics chip is the limit (12 to 25 frames a second in both arms):

| Load | Late, middle (ms) | Late, 95th (ms) | Latest (ms) | Missed | Frames in 3 tries | Longest gap, middle try (ms) |
|---|---|---|---|---|---|---|
| quiet | 7.7, 2.3 | 15.1, 15.4 | 18.2, 16.7 | 11%, 7% | 568, 605 | 59.3, 103.4 |
| band | 8.0, 4.5 | 15.6, 15.2 | 22.6, 16.4 | 61%, 41% | 402, 316 | 125.8, 197.6 |
| band + fader | 8.7, 4.5 | 15.9, 15.3 | 30.4, 16.7 | 79%, 41% | 322, 277 | 156.4, 273.3 |
| band + Go fade | 10.6, 6.8 | 27.4, 15.7 | 116.9, 17.4 | 97%, 74% | 333, 360 | 216.7, 188.7 |

What they say about 50d = 52-12:

- **The worker helps the real app, and most when the desk is busy.** At 256² it misses about a
  quarter of the frames the page misses under the band, a fifth with a hand on the fader, and a
  little over half in a Go fade, and draws 5% to 9% more frames. A quiet page gains nothing.
- **It does not reach a quarter of the page's lateness.** At the 95th the worker is 0.61, 0.74 and
  0.59 of the page at 256² (band, fader, Go), the same range as the probe's 0.72, 0.49 and 0.66 on
  this Mac.
- **It buys nothing where the graphics chip is the limit.** At 512² the missed share falls but the
  frame count does not rise (it fell under the band and the fader), and the middle try's longest gap
  between frames was longer in the worker in three loads of four. At 256² it was longer in two of
  four. One gap a try is a small sample and the machine was busy, so this is a thing to look into
  (53-13-4a), not a finding.

So the reading supports 50d-5f, the worker as the default, once the rest of 50d-5 carries what the
page still does for it, on the ground of missed frames and not of a quarter. It gives no reason to
hurry it before the shows: the native app draws its plate outside the browser altogether.

An earlier reading the same morning at 512² printed one red line, "at least 100 plate frames", which
was asked of each eight second try (fewest 73). At 12 frames a second or fewer a try cannot draw 100.
The bar stayed at 100 and the percentile and the count are now taken over a load's three tries together,
which is also the steadier way to read a 95th; the fewest is then 277 at 512² and 837 at 256².

Checks: `npm run offthread -- --app --tries 3 --seconds 8`, alone and with `--sim 256`, every line ok
on the Air; `npm run lint`; `npm run sizes`. No phone surface: nothing the app ships changed.

## Found

- **53-13-4a** (S, a Mac): the longest gap between plate frames is often longer with the engine in
  the worker (20.5 against 50.3 ms under the band at 256², 125.8 against 197.6 ms at 512²), though no
  frame of the worker's starts more than 17.4 ms late. A frame that starts on time and a gap of three
  refreshes means refreshes the worker was never called for, or chose to skip: read the draw gate's
  answers and the worker's own refresh stamps over a gap on an idle Mac before 50d-5f.
- **53-13-4b** (S): a Go fade re-renders the App about 31 times a second for its whole length, against
  under one a second on the band alone, and that is the load where the page misses 90% of its frames
  and the worker still misses half. The fade's steps could reach the engine without passing through
  React state, as the band's modulation does. It helps both arms, so it is worth doing whatever is
  decided about the worker.

## Notes

- **50d-5f** the real app's numbers are above: fewer missed frames under load, no more frames where
  the graphics chip is the limit, never a quarter of the page's lateness. Read 53-13-4a first.
- **19ak-64** the real app's ratios at the 95th (0.61, 0.74, 0.59 at 256²) sit with the probe's on the
  same Mac, so a quarter is not what a worker gives this app either; the bar is still the owner's.

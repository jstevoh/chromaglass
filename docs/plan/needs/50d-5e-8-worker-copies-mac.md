# 50d-5e-8: the pad's picture, the Live Show, the TV and NDI fed from a worker's plate, on a real GPU
Need: mac
Mac: any
Item: 50d-5e-8
Run: by hand: the show server's page in Chrome with `?debug&engine=worker`, then the four steps below
Waits: the four copies seen moving off a plate drawn in the worker, and what the read of the page's canvas costs the page there
Added: 2026-12-25

A cloud session proved the fault in the real app (nothing reached NDI Out or the Live Show with the
engine in its worker) and the mended wiring in Node (`npm run framecopies`), but could not read the
mended app: the software GPU never finishes the page's read of the plate's canvas, on the page's
own road either. No command covers it yet: `npm run liveshow -- --stack` is the nearest and opens
the engine on the page only (50d-5e-8b).

With a look that moves on the plate, in one window:

1. The pad's picture: join from a phone and open Draw. The wall under the finger should move with
   the plate, about 6 times a second.
2. NDI Out (`?debug` in the Mac app) or a TV: the picture on the far side should move at the rate it
   has without `engine=worker`.
3. The Live Show's Plate source, then its Mixer stack source: both move, and the stack carries the
   film and is square.
4. With one of them on, record five seconds in the Performance panel. Read the longest task on the
   page's thread that holds `drawImage`, with the worker and without. A read over 4 ms where the
   page's own engine has none is a finding, not a pass.

Each should read as it does without `engine=worker`. The copy may be the frame before the newest:
the page's canvas holds what the browser last presented.

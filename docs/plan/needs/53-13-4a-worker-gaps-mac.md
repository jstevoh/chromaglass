# 53-13-4a: what the worker's long gaps between plate frames are made of, on a real GPU
Need: mac
Mac: air
Item: 53-13-4a
Run: npm run offthread -- --app --gaps --tries 3 --seconds 8 --sim 256
Waits: the fix for 53-13-4a, and 50d-5f (the worker by default) behind it
Added: 2026-12-25

`npm run offthread -- --app` found the longest gap between plate frames often longer with the engine
in its worker than on the page (50.3 against 20.5 ms under the band at 256² on the MacBook Air), though
no worker frame started late. `--gaps` (`scripts/offthread-gaps.mjs`) sorts every gap over two and a
half refreshes into one of three causes: the worker's thread was busy (and with which message, or the
frames' own script, or neither), the thread was called for the refreshes between and drew nothing, or
it was never called for them. A cloud session cannot take it: a software GPU presents no plate frames
in the built app. Wanted, from an idle Air with nothing else on the lock: the block under "what the
long gaps were made of", the table "long gaps by cause, page → worker" and the block "what each
thread carried", for the command above and again with `--sim 512`; and the same command once without
`--gaps`, to see whether the 4 ms timer the reading adds moved the longest gap. Each cause has its own
fix (a busy handler is cut or moved off the frame's path; undrawn refreshes are the engine's gate or
its frame budget; unasked ones are the browser holding the worker's frames back, which the plate's
canvas and its presents decide), so the fix is not started before this is read.

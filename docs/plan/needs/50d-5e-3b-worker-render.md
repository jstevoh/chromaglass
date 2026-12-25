# 50d-5e-3b: a song rendered off a plate that draws in a web worker, on a real GPU
Need: mac
Mac: any
Item: 50d-5e-3b
Run: by hand, under maclock: the app in Chrome with `?debug&engine=worker`, a short song loaded, Render pressed; then the same song and seed without the word. No command covers it yet: `npm run render-app` renders off the page's own plate and has no word for the worker (50d-5e-3c)
Waits: a file of the song's length with every frame drawn (no black or repeated frame at the start), the same look laid as the page's render of that song and seed, the Smooth row of the Performance panel showing the rung, the step rate and the frame time while the worker plays live, and the two renders' wall times side by side
Added: 2026-12-25

The cloud's check is `npm run renderwire` (node, about a second): the real lane, the real page
hold and the real governor copy, in two realms with a cloning pipe between them. It proves the
order of the acts, the seed and the fixed clock laid and given back on the worker's side, the
answers matched by id, and the reading whole after a clone. It cannot see four things a real
worker has. A `VideoFrame` made from an `OffscreenCanvas` and moved to the page (the stand-in
frame is a plain object the pipe moves). The canvas's size under `begin`: the page's plate
sizes its own canvas for a render, and in a worker the canvas is the worker's, sized by the
page's `resize`. A real encoder taking frames that arrive a message later than they were asked.
And what the round trip costs a frame: one message each way and one transferred frame, which
on one thread was a call.

A software GPU in the cloud presents no frame from a worker's canvas, so none of this can be
read here. This thread had no Mac linked, so the reading is owed rather than taken.

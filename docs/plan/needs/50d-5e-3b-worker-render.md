# 50d-5e-3b: a song rendered off a plate that draws in a web worker, on a real GPU
Need: mac
Mac: any
Item: 50d-5e-3b
Run: npm run render-app -- --worker
Run: npm run render-app
Waits: the first run green (it says the file is the song's length with every frame in it, the canvas is given back at its size, the encoder took frames that came a message late, and a GPU lost in the worker fails the render on the page), each render's wall time in the two runs side by side, and two things neither run reads, by eye in the app with `?debug&engine=worker`: the Smooth row of the Performance panel showing the rung, the step rate and the frame time while the worker plays live, and that the worker's render of a song and a seed is the same look as the page's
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
read here. Since 50d-5e-3c the render check takes `--worker`, and main's Mac show shard runs it
("A song rendered in the app, with the engine in its worker"), so the first run above may already
be in that shard's log: read it there before taking a Mac for it. Its frame hashes are compared
within a run, never between the two, so it does not say the two looks match.

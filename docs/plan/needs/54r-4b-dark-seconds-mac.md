# 54r-4b: the seconds of dark after a GPU loss, read on a real GPU
Need: mac
Mac: any
Item: 54r-4b
Run: npm run crash && node scripts/crash.mjs --worker
Waits: 54r-3 (what to shorten, and by how much, is read from this). The checks run by themselves on the Mac's `tools` shard after a merge, so this is a line to copy out of a log, not a run to book.
Added: 2026-12-25

1. The engine now times its own dark (`src/engine/lossDark.ts`) and writes one line to the crash log: "the plate was dark for 2.10 s: ... waiting to ask, ... for the device, ... for its pipelines, ... to the first picture". `scripts/crash.mjs` prints it twice: after a destroyed device (section 3) and after a crashed GPU process (section 8).
2. A cloud session cannot say what a Mac's seconds are. On software WebGPU the dark after a crashed GPU process was 134 s on the page and 141 s in the worker, nearly all of it compiling and drawing on the CPU; asking and getting a device was about 1 s of each.
3. Copy the four lines (two sections, page and worker) under 54r-3. The promise 54r-4 made is under 1 s.
4. New lines that must be `ok` there, none `skip`: the two "how long the plate was dark" pairs, the four lines of the crashed GPU process, and "the frame it then draws is painted, after the crash". That last one skips in a cloud session (its report carries no picture), so the Mac is the first to read it. Red there is the product's fault, not the line's.
   Under `--worker` the comeback, the "GPU stopped" line and "a press on it reaches the engine" are green in a cloud session since 54r-4g (after a loss the worker asks the page for a new canvas); the painted line skips there as it does on the page. Red on the Mac with "54r-4g" in the comeback's line says whether the page gave it one: write that under 54r-4g.
5. By eye, if somebody is at the wall when it happens: the plate should rise from black over about half a second, not cut on.

# 50c-2g, 50c-2h: every filming harness can load the worker's plate

Ships: 50c-2g, 50c-2h

Scripts only, no phone part. Eight harnesses (`film`, `moving`, `showreel`, `jitter`, `floodprobe`,
`halfhour`, `sitefilms`, `tvloops`) could not load the worker because they built their address from
`engineQuery()` (`scripts/frame.mjs`), which never says `engine=worker`. Each now appends
`workerQuery()` from `scripts/engineside.mjs`, which is `&engine=worker` under `--worker` (or
`CG_ENGINE=worker`) and empty otherwise, so a run without the flag asks for the same address as
before. `engineQuery()` itself is left alone on purpose: `bottles` and `bubbles` already write
`${engineQuery()}${workerQuery()}`, and folding the switch into it would have doubled the word there.
`moving` and `jitter` call engine methods from the page (`stepIndex`, `active()`, `solver()`), which
the worker's page copy does not carry, so they take an `engineSide(page)` before the page loads and
read through it. `gridmove` takes `--worker` the same way (and does not repeat the word when
`--query engine=worker` already carries it), and its SOFTWARE branch, which had its own inline
nine-in-a-row beat loop reading through the page and so saw the worker's coarse 500 ms copy, now runs
that loop in `engineSideOf(page)`; its Metal branch already went through `untilRunning`.

## Found
- **50c-2i** (S, open): `floodprobe`'s in-page reader calls `plateStats()` and `fluids[0].gpu.rbDyeView`, which only the engine's thread has; under `--worker` it now loads the worker but its read throws until it reads through an `engineSide`. `gridmove`'s later page reads (the pipelines wait, `gridMoveKeys`, the move ledger) are the same kind and are not routed: routing them through the engine side in this PR coincided with the app half reading "no adapter" in two of two cloud runs (software WebGPU, not understood), so only the beat loop (50c-2h) is routed here.
- **50c-2k** (S, open): `jitter`'s `LOOK_HOOKS` wrap `getCurrentTexture` and `GPUQueue.submit` on the page, so under `--worker` they see nothing. This PR refuses `--capture submit` there and leaves the presents and GPU-done columns as a dash with a problem that says why; the real fix puts the hooks in the worker.
- **50c-2j** (S, open): `scripts/tvloops.mjs` is 40.1 KB, just past the 40 KB warn line of `npm run sizes`; its judge half can move to a module beside it.

## Notes
- **50c-2g**: the cloud proof is that each harness's address carries `engine=worker` under `--worker` and the worker's plate answers (`gridmove`'s two runs are in the commit); on software WebGPU the heartbeat stays near 0, so the film starts are timed on a Mac (`docs/plan/needs/50c-2g-worker-films-mac.md`).
- **50c-2h**: the beat loop was the same text, moved to where the engine is; the cloud run cannot tell it passes (beats 0 on software either way).

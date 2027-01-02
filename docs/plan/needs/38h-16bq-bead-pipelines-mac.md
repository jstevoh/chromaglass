# 38h-16bq: read on a Mac that no bead shader is built on a frame
Need: mac
Mac: any
Item: 38h-16bq
Run: npm run startup
Waits: the line "no pipeline was built on a frame" reads 0 on Metal; the nightly sweep's own run of the check is enough
Added: 2026-12-27

`npm run openbeads` proves it for all 72 looks against a recording cache. The line "every look opens on only what the
show waited for" stays red for the plate's blit and the stirring kernels, which are a different fault.

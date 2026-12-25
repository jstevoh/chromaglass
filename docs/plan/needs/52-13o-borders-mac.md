# 52-13o: the liquid where three foam walls meet, on a Mac's GPU
Need: mac
Mac: any
Item: 52-13o
Run: npm run raytrace
Waits: line 14 read on a GPU that traces rays, and lines 12 and 13 again, since the wall buffer they read has a new layout, under the Mac lock
Added: 2026-12-25

The shader's own picture of the thread is held in the cloud (line 0k), off the kernel's own text. What the
cloud cannot run is the Swift that lays the threads out for it: `RayFields.swift` reads them out of the
page's bytes and `RayRenderer.swift` writes each three times, once in the frame of each bubble it touches.

Off the processor's picture of the same scene, line 14 should read about 237 of 346 pixels changed along the
thread, none astray, and 8 of its 8 lengths drawn. The same question asked of threads drawn wrong (line 0m) reads
126 changed for one half as thick, 410 changed and 110 astray for one seven tenths too thick, and 601 changed and
302 astray for one moved by half its radius.

Lines 12 and 14 also count how many of the rows the Swift wrote are not the ones the processor's
reading makes. If none differ and the picture is still wrong, the fault is in how the GPU runs the shader; if some
do, it is in the Swift that lays them out.

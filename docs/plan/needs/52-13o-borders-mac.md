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

Off the processor's picture of the same scene, line 14 should read about 203 of 346 pixels changed along the
thread, none astray, and 8 of its 8 lengths drawn. If few change, the rows are not found (the counts in a
bubble's own row); if pixels change astray, a row is in the wrong bubble's frame or its radius is wrong.
Moving the thread by half its radius put 270 astray, and leaving it in the plate's frame put 4,170.

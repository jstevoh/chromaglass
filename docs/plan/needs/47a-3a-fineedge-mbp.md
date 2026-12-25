# 47a-3a: Fine Edges read on Metal
Need: mac
Mac: mbp
Item: 47a-3a
Run: npm run fineedge
Run: npm run finedye
Run: npm run moldiff
Waits: the seven lines of `fineedge` on Metal (the thinnest margins on software WebGPU: line 5 read 1.16 against a bar of 1.1, line 3's wide rim 0.68 against 0.6), and `finedye` and `moldiff` still green beside it
Added: 2026-12-25

`fineedge` is new and has only been run in a cloud session, through Dawn in Node on lavapipe and not the lab's own Chromium (which is too slow there to finish). Its bars were set from those readings.

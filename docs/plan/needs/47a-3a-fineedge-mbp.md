# 47a-3a: Fine Edges read on Metal
Need: mac
Mac: mbp
Item: 47a-3a
Run: npm run fineedge && npm run finedye && npm run moldiff
Waits: the seven lines of `fineedge` on Metal (line 3 read 3 of 255 against a bar of 3 on software WebGPU, so its margin is the one to watch), and `finedye` and `moldiff` still green beside it
Added: 2026-12-25

`fineedge` is new and has only been run in a cloud session, through Dawn in Node on lavapipe and not the lab's own Chromium (which is too slow there to finish). Its bars were set from those readings.

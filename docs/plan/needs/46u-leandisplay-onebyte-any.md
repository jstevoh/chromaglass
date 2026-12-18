# 46u: which effect makes the lean display one byte off the whole one (comet, saffron-lace)
Need: mac
Mac: any
Item: 46u
Run: npm run leandisplay -- --looks comet,saffron-lace
Run: npm run leandisplay
Waits: nothing held; 46u's cause (which gate's folding moves Metal's sum) and the choice between keeping the order in both shaders or letting the check allow one 8-bit step
Added: 2026-12-17

Two reads, in this order, on any M-series Mac, so a later session can take the gates out one at a
time without a reading of its own. The first prints the two looks that read 1 of 102400 bytes
from the whole display (`comet (plate)`, `saffron-lace (plate)`); the second is the full table, to
show whether any other look has joined them since 11-21. The batch's logs are the evidence; note the commit the Mac ran on.

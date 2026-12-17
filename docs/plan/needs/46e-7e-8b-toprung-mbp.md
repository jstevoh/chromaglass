# 46e-7e-8b: does the top rung hold under a slide, on the MacBook Pro
Need: mac
Mac: mbp
Item: 46e-7e-8b
Run: npm run toprung -- --looks classic,lava-lamp --seconds 90
Run: npm run toprung -- --looks classic,lava-lamp --seconds 90 --display harness
Waits: nothing held; 46e-7e-8b's answer (does the governor's rung at 768² or 1024² hold with Glass Smear 3 and Frame Sway's rock)
Added: 2026-12-17

The lab's numbers are SwiftShader's, so this is the first read on a real GPU. `toprung` measures
and does not gate; it is headed, so the Mac must be awake with the lid open for the 6 minutes it
takes, under maclock. The governor's log of each run is the answer: which rung it ends on and
how many times it stepped down. The first run is at the screen's own scale (`toprung`'s default); the second is the old 1440×900
page at one pixel (`--display harness`), so a difference between the two says whether the rung
steps because of the pixels drawn.

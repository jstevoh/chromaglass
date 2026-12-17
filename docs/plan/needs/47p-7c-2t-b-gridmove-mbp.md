# 47p-7c-2t-b: the grid move 512² → 768² at 120 Hz on the MacBook Pro
Need: mac
Mac: mbp
Item: 47p-7c-2t-b
Run: npm run gridmove -- --grids 512,768 --looks lava-lamp,chemical-clock
Run: npm run gridmove -- --grids 512,768 --looks lava-lamp,chemical-clock --query swap=0
Waits: 47p-7c-2t's bar (no gap over 2 refreshes at the move) on the machine that reported 724 ms
Added: 2026-12-08

The Air cannot hold 512², so only the MacBook Pro answers this. The two runs read the shipped
beside-swap against the old in-place build; the result goes in 47p-7c-2t-b's log entry.

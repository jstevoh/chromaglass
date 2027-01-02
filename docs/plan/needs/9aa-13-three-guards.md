# 9aa-13: three guards set while the ferrofluid leaked a haze
Need: owner
Item: 9aa-13
Waits: the owner's answer on three small check limits
Added: 2027-01-02

The thin ferrofluid now draws together instead of spreading (`docs/plan/log/2027-01/02-9aa-13-ferro-gaps.md`).
Three guards read it as a fault. Nothing in them has moved.

1. `scripts/ferrorest.mjs`, the thin halo: 222, 226, 200 cells against "250 or more, and never shrinks".
   Proposed: 150 or more, and it may shrink; the two upper limits stay.
2. `scripts/ferrodrag.mjs`, line 3: 55 of 112 cells kept against half. Proposed: 45%.
3. `scripts/ferrodrop.mjs`, the height: 6.0% low against 6%. Proposed: 7%.

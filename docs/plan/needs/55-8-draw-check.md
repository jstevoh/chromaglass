# 55-8: update scripts/draw.mjs pins for the ten phone tools and moved Randomise
Need: check
Item: 55-8
Waits: Claude updating scripts/draw.mjs pins and adding checks for the 6 added tools, widest Blackout, and phone-named Controls tabs
Added: 2026-12-17

55-8 intentionally moves what `scripts/draw.mjs` pinned for the old 4-tool Draw screen:
- `scripts/draw.mjs:160-161` pins 5 tiles (`Drop, Blow, Press, Finger` + layer) at `64×64`; 55-8 makes it 11 tiles (10 phone tools `Drop, Spray, Splat, Pour, Streak, Blow, Press, Finger, Magnet, Spin` + layer) at `64×48` on phone so all 11 fit above the bottom bar on `390×844`.
- `scripts/draw.mjs:162-163, 243-244, 329-330` pin `draw-lucky` (`Randomise`) on Draw's thumb row/footer; 55-8 moves `Randomise` to Controls (`data-testid="remote-lucky"`) with `Blackout` widest on Draw's thumb row (`Freeze` `flex-1`, `Blackout` `flex-[2]`).
- `scripts/draw.mjs:325-326` pins 4 tool tiles on tablet; 55-8 makes it 10.

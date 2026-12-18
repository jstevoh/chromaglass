# 48t-9: the Krylov thin solve and the garden at a thousandfold drag, on a real GPU
Need: mac
Mac: air
Item: 48t-9
Run: npm run gardenpump && npm run garden
Waits: gardenpump's pump line under 1.05 of a column's height (1.006 on the cloud) with its control still piling; garden 4, 5 and 8 green at the restored bars (WALL_SLOW 0.2, RING_INNER 0.4, WHOLE_SLOW 0.2)
Added: 2026-12-17

The cloud runs both on SwiftShader. The Krylov step's sums are reductions in f32, and a real
GPU adds them in another order; the step falls back to the V-cycle's own when its α is not
finite, so it cannot go worse than the plain cycles, but whether Metal's rounding keeps the
pockets as dry as SwiftShader's is the reading owed. Also worth a film of Chemical Garden with
the pump left running past 160 s (the 48t-8 failure) when the Air lane is free.

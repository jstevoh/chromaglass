# 38w-19e: does heldpress hold a press long enough for Stefan's drain, and how does it read "not flowing"?
Need: owner
Item: 38w-19e
Waits: Antigravity's PR #1802 (old plate's press drains under Stefan's law), which cannot land green until heldpress's method moves or the build changes
Added: 2026-12-23

#1802 makes the old plate's squeeze film close by Stefan's law (dh/dt ∝ h³) instead of a fixed
step that reached the floor in eight steps. A film that thins as h³ takes far longer to settle, so
two of heldpress's measures, written against the old instant landing, now read the drain itself.
Both are the method of a check, which only the owner moves. Measured in the cloud lab on #1802
merged over main (7e994032), `npm run heldpress`:

1. **Hold length** (`scripts/heldpress.mjs:75`, `SETTLE = 240, WATCH = 120`). At 240 held steps
   five lines go red: the film is still closing (-0.583 a second over 48 cells, -0.259 at 360),
   so the far plate is still moving (0.2 dome 2.22e-4, peak 3.07e-4 against the 3e-4 bar) and the
   trapped bubbles, which are presses too, still drain (straight-out 1.13e-5 against
   4.66e-4/50). Held three times as long (SETTLE 720, a scratch copy), every press lands and ends
   quieter than main's: flat far plate 7.89e-6 (main 4.36e-5), 0.2 dome 9.89e-6 (main 4.29e-5),
   0.6 dome 7.35e-6 (main 4.40e-5), bubbles 2.29e-6, straight-out 1.00e-6 (main 2.30e-6), every
   press gap 0.0046 to 0.0049 under the 0.006 bar, dh/dt -0.000.
2. **The "not flowing in or out" line** (`heldpress.mjs:472` and `:537`, radial share under 0.5).
   At the long hold it is the only red left: 0.53/0.84 flat, 0.53/0.85 on the 0.2 dome, 0.52/0.84
   on the 0.6 dome. It is a share of direction with no floor on size, so on a far plate five
   times stiller than main's it reads the direction of almost nothing: 0.84 × 7.89e-6 ≈ 6.6e-6 of
   radial flow, against main's 0.24 × 4.36e-5 ≈ 1.05e-5. The bubble line already reads the
   honest form (radial × speed under the arrival's fiftieth).

The ask: lengthen the hold (about 720 steps) and give the radial line the bubble line's
magnitude form, or keep both and leave #1802 open. Either answer goes in the PR that carries it.

Not this need: `npm run lift` is 29/33 on #1802 against 31/33 on main, and a 90-frame hold reads
the same 29/33 (the held press "round there" line 0.029 at both), so lift's new reds are not hold
length. They are 38w-19f.

# 46j-4b, 46j-2d: the bubble scenes on a real Mac after the hypot swaps
Need: mac
Mac: any
Item: 46j-4b, 46j-2d
Run: `npm run bubbles`
Waits: every line ok at Metal's step rate (a cloud session reaches the app only at about 0.4 steps a second, so it read `npm run eargc`'s bubble lines instead: 1.0 B a step at 800 bubbles, 0 collections); main's deploy runs it on the Mac shard, so a green deploy run answers this
Added: 2026-12-19

2026-12-21, the Air at `5a4c720df`: `npm run bubbles` exit 1 at Metal's rate (WebGPU 384², 12 bubbles on the thickest cells): every line ok but two, the same two on both passes. "no dye left under it" 1.188 under the bubbles against 1.025 around (the red bubbles.mjs itself names as waiting on the divergence source, H6), and "a bubble keeps the colour of the liquid it is in" 53% of the local saturation lost at the rim, 98% in the core. Neither is a hypot-swap regression on its face, but this file asks every line ok, so it waits; a read of the same two lines from before the swaps would settle whether they moved.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run bubbles` FAIL, 16 of 18, the same two: "no dye left under it" 1.190 under against 1.017 around, and "keeps the colour" 58% of the local saturation lost at the rim, 99% in the core.

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): bubbles 16 ok, 2 FAIL: "the plate holds nearly still while it is photographed" (237592 of 742000 pixels moved) and "there is no dye left under it" (1.547 under the bubbles against 1.169 around). Colour holds (28% rim, 57% core, hue 4.6°).

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: bubbles 16 ok, 2 FAIL, as on the Air: 200981 of 742000 pixels moved while photographed; dye under the bubbles 1.622 against 1.257 around.

Reading 2026-12-25 on the MacBook Pro at `4ab5b67` (plan log `docs/plan/log/2026-12/25-46j-4b-bubbles-mbp.md`), two runs: 16 then 17 of 18. Still red both times: dye under the bubbles 1.233 against 1.045 around, then 1.250 against 0.993 (H6). "Lets the lamp through" failed once and passed once (19l-4a). The plate held still and colour was kept.

PLAN 38h-16ag (`docs/plan/log/2026-12/25-bubble-flux-carry.md`) does not settle it: that carry runs with Thin Gap off, and this check's plate has it on, as every look does. Re-read after it lands all the same, to see that nothing moved.

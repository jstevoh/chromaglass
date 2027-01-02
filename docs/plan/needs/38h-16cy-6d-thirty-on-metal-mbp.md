# 38h-16cy-6d: filmrate, joinpace and 30 Hz step cost on Metal
Need: mac
Mac: mbp
Item: 38h-16cy-6d
Run: npm run filmrate
Run: npm run joinpace
Run: npm run substeps
Waits: 38h-16cy-6d (PR #2650). Metal readings of `filmrate`, `joinpace` (with the 20 Hz arm and the three line 5 controls), `substeps` to completion, and the 30 Hz GPU step cost at 256², 384² and 512² for Classic and poured Oil and Water (doubled vs `DOUBLE_OFF`) before relaxing 53-16r or deciding what the governor does with the doubled step's budget.
Added: 2027-01-01

The review of PR #2650 ran on software WebGPU while the Mac was held for the show work. Once a
MacBook Pro session is free, run the three checks above on `antigravity/38h-16cy-6d` (or `main`
after merge) and compare against the PR's pre-repair Metal readings and the post-repair
software WebGPU readings:

- `npm run filmrate`: line 1 must stay inside the 2.4 bar (pre-repair Metal read mean 0.97,
  last four steps 0.99, 0 steps capped) and control line 2 must hold (1.27, 57 steps capped).
- `npm run joinpace`: all 8 lines must pass on Metal, including the 20 Hz arm on line 3, the
  three line 5 controls (law off at 120 outside 1.05, `DOUBLE_OFF` at 20 outside 1.05, both
  off at 30 outside 1.05), and kick momentum line 6. Record the wall time so `lab21`'s
  `minutes` for `joinpace` in `scripts/checks.json` reflects the extra labs.
- `npm run substeps`: run to the end on Metal (17/17 on pre-repair Metal; software WebGPU ran
  out of time beside other labs on review) and confirm the restored whole-step carry plan holds
  after the doubled loop.
- Cost at 30 Hz on Metal: confirm whether the doubled step still costs more than half a step
  again on Classic 256² (1.69× pre-repair) and poured Oil and Water 384² (1.52× pre-repair),
  and weigh that cost before relaxing `53-16r` (`CarryWatch.holds`).

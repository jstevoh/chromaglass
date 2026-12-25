# 38h-12: re-tune the closeup softbox in linear light, and read it on a Mac
Need: mac
Mac: MBP
Item: 38h-12
Run: npm run closeupdepth && npm run airlens && npm run filmlook && npm run nolight
Waits: the Mac readings of the linear-light wall, and `SOFTBOX_GAIN` matched to the drop references (outside the repo)
Added: 2026-12-22

38h-12 moved the closeup bubble wall's light to linear light. `SOFTBOX_GAIN` (src/gpu/wgsl/closeupDepth.ts) stays 80, the value glint.ts already used in linear light, but it was never matched to the photographed drops. Compare the Mac's numbers with the cloud ones in docs/plan/log/2026-12/22-38h-12.md, then set `SOFTBOX_GAIN` so the closeup's softbox highlight matches the drop references, naming the before and after in the PR.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): 40 ok, 1 FAIL: in the closeup the camera sees the liquid through the small bubble's wall at 1.10 of the liquid round it (bar 0.85 to 1.05), projected 0.05 at tilt 0.4 to 0.55. The other runs 5 of 5, 10 of 11, 9 of 9, 16 of 16.

Reading 2026-12-25 on the MacBook Pro at `0ea4fc01d` (plan log `docs/plan/log/2026-12/25-mbp-readings-followup.md`): filmlook 8 of 9 (the camera's tint did not move), nolight 16/16.

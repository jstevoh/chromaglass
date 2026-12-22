# 38h-12: re-tune the closeup softbox in linear light, and read it on a Mac
Need: mac
Mac: MBP
Item: 38h-12
Run: npm run closeupdepth && npm run airlens && npm run filmlook && npm run nolight
Waits: the Mac readings of the linear-light wall, and `SOFTBOX_GAIN` matched to the drop references (outside the repo)
Added: 2026-12-22

38h-12 moved the closeup bubble wall's light to linear light. `SOFTBOX_GAIN` (src/gpu/wgsl/closeupDepth.ts) stays 80, the value glint.ts already used in linear light, but it was never matched to the photographed drops. Compare the Mac's numbers with the cloud ones in docs/plan/log/2026-12/22-38h-12.md, then set `SOFTBOX_GAIN` so the closeup's softbox highlight matches the drop references, naming the before and after in the PR.

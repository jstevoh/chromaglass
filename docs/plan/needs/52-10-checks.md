# 52-10: owed sensornoise black-slide check and hdr.mjs check moves
Need: check
Item: 52-10
Waits: scripts/sensornoise.mjs black-slide line and scripts/hdr.mjs:398,463 updates by Claude Code
Added: 2026-12-17

`52-10` replaces Physical display-value `hash` grain in `src/gpu/wgsl/camera.ts` with linear-light Poisson shot noise, signed Gaussian read noise; since 19ak-65b (2026-12-18) the pedestal and toe are gone (they took the dim tails' light) and the noise is held to three sigmas of the light where the light is dim, so a black pixel is drawn black. Per the `#1578` review and `docs/plan/52-photoreal-light.md`:

1. `scripts/sensornoise.mjs` needs a black-slide line verifying a black slide through the camera and finish stays within a level or two of black on average (`mean <= 2 / 255`, `max <= 3 / 255`).
2. `scripts/hdr.mjs:463` regex-pins the old `var shown = physDisplay(col * pow(vig, 2.2));` line in `src/gpu/wgsl/camera.ts`, and `scripts/hdr.mjs:398` (`same < 1` at `bloom: 0`) compares Classic's display-value `hash` grain against Physical's independent linear-light sensor noise (line 10 measures bloom, not grain, and `#1578` review noted both cameras should render without grain there).

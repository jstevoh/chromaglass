# 14v-12b: Linux SwiftShader device-lost log and `{ present: true }` decision for `scripts/intro.mjs`
Need: check
Item: 14v-12b
Waits: a Linux SwiftShader `browser3` / `sweep.yml` run of `scripts/intro.mjs` that captures `WebGPU device lost` (none since #900), and Claude Code deciding whether to add `{ present: true }` to `launchChromium(chromium)` at `scripts/intro.mjs:70`
Added: 2026-12-22

The code fix in `14v-12b` already shipped in PR #900 (`9806e52eb`, 2026-11-21) and remains intact (`src/engine/debug.ts:213`, `scripts/intro.mjs:168`). On the page path, nothing besides `s.lost` / post-loss retry (`src/engine/start.ts:213,346,349`) or the `NeedsWebGpu` Retry button (`src/components/LiquidVisualizer.tsx:547`) bumps `glEpoch`, and `noise2D` is created once via `useState` (`src/components/LiquidVisualizer.tsx:350-351`).

`scripts/intro.mjs:70` calls `launchChromium(chromium)` without `{ present: true }`, so on Linux `PW_WEBGPU=1` it runs headless with the GPU watchdog enabled — which `scripts/chromium.mjs:79-96` documents as losing SwiftShader's WebGPU device at the first present or under watchdog kills during opening compiles/first steps. Because `scripts/chromium.mjs:70,111` gates `SOFTWARE_WEBGPU` and `PRESENTS` on Linux, macOS cannot reproduce it, and no `deploy.yml` run checked here ran `browser3` (since `19ak-70`, it runs on `sweep.yml`, last run `2026-10-24`). Historical runs `44906726305` and `44907201603` now report `Measure · browser: success`.

When a Linux `sweep.yml` / `browser3` run prints `device lost` (or confirms none after passing `{ present: true }` in `scripts/intro.mjs:70`), update `14v-12b` and delete this file.

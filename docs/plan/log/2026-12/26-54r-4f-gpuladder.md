# 54r-4f: the show asks for its GPU long enough to outlast Chrome's refusal

Ships: 54r-4f

Raised `RECOVERY_TRIES` in `src/sim/stepping.ts` from `8` to `9` so the loss-recovery ladder runs 1, 2, 4, 8, 16, 30, 30, 30, 30 s (151.0 s after one old loss, 150.0 s after two young losses when the 1 s ask was already spent). That clears Chrome's 120.2 s adapter refusal after two close GPU process crashes with 29.8 s to spare while still landing on "The GPU stopped" inside 200 s when the GPU is gone for good (151.0 s and 150.0 s) and inside 270 s when no ask is answered (251.0 s and 230.0 s).

Before: `npm run gpuladder -- --owed=last` returned `all 5 passed, 1 owed` and `npm run gpuladder` returned `1 of 6 failed` (`the earliest last ask is at 120.0 s`).
After: `npm run gpuladder` returned `all 6 passed` (`the earliest last ask is at 150.0 s`), and `npm run gpuladder -- --owed=last` failed saying `last` is no longer owed.

Removed `--owed=last` from the `gpuladder` entry's `run` line in `scripts/checks.json` and moved the expected wait list in `scripts/crash.mjs` section 6 from `/^(1 )?2 4 8 16 30 30 30$/` to `/^(1 )?2 4 8 16 30 30 30 30$/`. Left `scripts/gpuladder.mjs` and the caption wording untouched (`55-20abh`).

Section 6 of `scripts/crash.mjs` still reads the whole ladder and nothing less. Run by itself on the built app (software WebGPU that presents, 2026-12-26) with `RECOVERY_TRIES` at three values: nine asks log `2 4 8 16 30 30 30 30` and pass, 8 of 8 (one line skips there by name, the painted frame after Try again); eight log `2 4 8 16 30 30 30` and fail that line alone; ten log `2 4 8 16 30 30 30 30 30` and fail that line alone. The words that still said eight asks and two minutes (the guide, the engine's and the page's comments, the checks' own notes) say nine and two and a half.

## Notes
- **54r-4f**: the price is the one the item named: with the GPU gone for good, "The GPU stopped" comes 30 s later than it did (151 s, was 121 s). `node scripts/crash.mjs` whole, on the page and with `--worker`, has not run on a Mac with this change; main's `tools` shard is the first to, and docs/plan/needs/55-20-crash-mac.md now names the new waits.

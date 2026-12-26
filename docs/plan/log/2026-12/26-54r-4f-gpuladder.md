# 54r-4f: the show asks for its GPU long enough to outlast Chrome's refusal

Ships: 54r-4f

Raised `RECOVERY_TRIES` in `src/sim/stepping.ts` from `8` to `9` so the loss-recovery ladder runs 1, 2, 4, 8, 16, 30, 30, 30, 30 s (151.0 s after one old loss, 150.0 s after two young losses when the 1 s ask was already spent). That clears Chrome's 120.2 s adapter refusal after two close GPU process crashes with 29.8 s to spare while still landing on "The GPU stopped" inside 200 s when the GPU is gone for good (151.0 s and 150.0 s) and inside 270 s when no ask is answered (251.0 s and 230.0 s).

Before: `npm run gpuladder -- --owed=last` returned `all 5 passed, 1 owed` and `npm run gpuladder` returned `1 of 6 failed` (`the earliest last ask is at 120.0 s`).
After: `npm run gpuladder` returned `all 6 passed` (`the earliest last ask is at 150.0 s`), and `npm run gpuladder -- --owed=last` failed saying `last` is no longer owed.

Removed `--owed=last` from the `gpuladder` entry's `run` line in `scripts/checks.json` and moved the expected wait list in `scripts/crash.mjs` section 6 from `/^(1 )?2 4 8 16 30 30 30$/` to `/^(1 )?2 4 8 16 30 30 30 30$/`. Left `scripts/gpuladder.mjs` and the caption wording untouched (`55-20abh`).

## Notes
- **54r-4f**: `node scripts/crash.mjs` could not run on this Mac because `deploy: held by reelreader-mac-2` held the lock for more than 15 minutes both before and during verification. Run `npm run crash` (and `--worker`) once the lock clears, and CI's `tools` shard will run section 6 on main.

# 38w-19c-spress: drop unused this.spress buffer

Ships: 38w-19c-spress

Since 38w-19c (#1841) removed `squeezeRedBlack` and `squeezeVelBuf`, `this.spress` was only
declared, allocated (`N * N * 4` bytes, `STORAGE | COPY_DST`), and cleared on `clear()` and
`clearSlice(0)` with no reader or writer anywhere in `src/` or `scripts/`.

Removed `protected readonly spress: GPUBuffer` and its comment, its `device.createBuffer`
allocation, and `enc.clearBuffer(this.spress)` in `src/gpu/fluid/core.ts`, plus the second
`enc.clearBuffer(this.spress)` in `src/gpu/fluid/wet.ts`. No exports, shaders, constants, or
check scripts changed.

Measured on branch `antigravity/feed-38w-19c-spress` (from `origin/main` `a213a9624`):
- `npm run lint`: `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)` (exit 0)
- `npm run sizes`: `all passed` (`2783 text files: every other one at or under 100.0 KB, 8 over it held at their ceilings (1027.4 KB in all), 6 ledgers; baseline read against a213a9624`)
- `npm run build`: `✓ built in 14.67s` (confirmed no `"squeeze pressure"` string in `dist/`)
- `npm run stepcuts`: `4/4` (`256² open step: 220 dispatches, squeezeRedBlack 0 then 0, squeezeVelBuf 0, squeezeUpdate 1`)
- `npm run presslift`: `6/6 checks passed` (`ring 0.3001 → 0.3248, the displaced volume (1.46e-3) puts it at 0.3248: 100% of the shift`)
- `npm run pressoil`: `11/11 passed` (`middle: the oil is all still there — 32768.0 → 32768.0, -0.0 against 5628.8 moved`)
- `npm run heldpress -- --owed=rim`: `13/20 checks passed` (`FAIL` lines on radial far flow, flat at 0.4 peak 3.42e-4, and `rim` reading `no longer owed`: on `origin/main` `a213a9624`, `#2074` / `38w-19f` eased the old-plate press disc rim in `src/lib/squish.ts`; `this.spress` is unread and unwritten).
- `npm run pressclock`: node lines `3/3 ok`, then waited 15 min on `maclock: waiting for a deploy shard on reelreader-mac-2` and was stopped; `npm run pressfacets` and an `origin/main` baseline run of `npm run heldpress -- --owed=rim` were queued behind the same deploy shard.

## Found
(none)

## Notes
- **38w-19c-spress**: removes `N * N * 4` bytes of dead GPU buffer allocation per solver instance and one `clearBuffer` command on `clear()` and `clearSlice(0)`. The historical comment in `scripts/finite.mjs:8` mentioning `spress` was left untouched (scripts are not edited in this cleanup).

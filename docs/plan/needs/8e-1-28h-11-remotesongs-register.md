# 8e-1, 28h-5, 28h-11: register `npm run remotesongs` in the check manifest
Need: check
Item: 8e-1, 28h-5, 28h-11
Waits: an entry for `npm run remotesongs` in `scripts/checks.json`, held back while PR #1651 holds that file
Added: 2026-12-19

`scripts/remotesongs.mjs` (16 lines, about a minute, no GPU needed: Chromium with SwiftShader in a
cloud session is enough) is written and passes, but nothing runs it on main's deploy until the
manifest lists it. Once #1651 has merged, add it beside `remotemix` (same shard, same kind:
`npm run build` then a browser display and two phone pages), and delete this file.

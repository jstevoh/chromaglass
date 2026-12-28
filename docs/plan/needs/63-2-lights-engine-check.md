# 63-2: automated check for multi-fixture DMX slot engine (`server/lightsEngine.js`)
Need: check
Item: 63-2
Waits: permanent regression checks in `scripts/lights.mjs` for `synthesizeFrames`, `createLightsEngine`, `rigFromArtnetConfig` parity with `buildUniverse`, all 5 fixture roles (`wash`, `accent`, `bar`, `mover`, `hold`), all 15 channel slots + `stride`, safe pan/tilt bounds + `mirrorPair`, Flash Limit ≤ 3 Hz enforcement on `accent`, blackout survival on `hold`, and multi-universe `createLightsOut` UDP dispatch
Added: 2026-12-27

PR for `63-2` kept `scripts/lights.mjs` untouched (per `docs/handoff.md`, checks are written by Claude Code) and verified all engine invariants with a standalone test suite against `server/lightsEngine.js` and `createLightsOut` UDP sockets. Add permanent assertions in `scripts/lights.mjs` covering `rigFromArtnetConfig` parity, 16-bit mover safe-box clamping and `mirrorPair` symmetry, room-wide Flash Limit ≤ 3 Hz on 20 Hz kick/beat input, `hold` surviving blackout and `ceiling: 0`, `fixed`/`skip`/`stride` channel layout, and `CAPTURE_REFERENCE_RIG` Ch 1–120 framing.

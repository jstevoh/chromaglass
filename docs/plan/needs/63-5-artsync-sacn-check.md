# 63-5: automated check for ArtSync and ANSI E1.31 (sACN) output
Need: check
Item: 63-5
Waits: permanent regression checks in `scripts/lights.mjs` for `encodeArtSync` / `decodeArtSync` (14-byte `OpSync 0x5200`), `server/sacn.js` (`encodeSacnDmx` / `decodeSacnDmx` E1.31 Root/Framing/DMP layers, `sacnMulticastAddress` `239.255.hi.lo`, `sacnUniverse` 0→1 clamping), and `createLightsOut` emitting `ArtSync` after multi-fixture ArtDmx frames and switching between Art-Net (6454) and sACN unicast/multicast (5568)
Added: 2026-12-28

PR for `63-5` left `scripts/lights.mjs` untouched (per `docs/handoff.md`, checks are authored by Claude Code) and verified all ArtSync and sACN packet/socket invariants with a standalone test suite plus `npm run lights`, `npm run readmes`, `npm run planlog`, `npm run sizes`, `npm run showkit`, `npm run panel`, `npm run lint`, and `npm run build`.

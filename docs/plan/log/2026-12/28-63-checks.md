# 63-1..63-5: permanent regression checks in scripts/lights.mjs & scripts/showkit.mjs

Ships: none

Resolved all five filed Section 63 check needs (`docs/plan/needs/63-1-lights-check.md` through `63-5-artsync-sacn-check.md`, removed in this PR) at the owner's direction to finish all remaining Section 63 work before the Saturday handoff to Claude Code:

- Added permanent regression checks in `scripts/lights.mjs` covering `63-1` (`lightsHost` server/page parity, `createLightsOut` live toggle, Rig Ceiling scaling, RGBW Locate, socket error handling, Pro gating), `63-2` (`rigFromArtnetConfig` parity with `buildUniverse`, CMY + fixed/skip slots, 16-bit mover safe-box + `mirrorPair`, room-wide Flash Limit ≤ 3 Hz under 20 Hz kick spam, `hold` blackout survival, `CAPTURE_REFERENCE_RIG` Ch 1–120), `63-3` (`.chromaglass-rig.json` round-trip & untrusted-file rejection, `groupFromTemplate` auto-packing, MIDI `rig` target round-trip & touch keys, live `server/remote-server.js` WS display vs controller role scoping and spoofed `lights-out` refusal), `63-4` (`zonesFromLayers` left/right + 8-sector edge sampling, dish rotation, empty plate fallback, and `lightsEngine` spatial routing), and `63-5` (`ArtSync` 14-byte `OpSync`, ANSI E1.31 sACN round-trip + `239.255.hi.lo` multicast + 0→1 universe clamping, and `createLightsOut` live ArtSync + sACN multicast switching).
- Moved `'chromaglass-rig'` from `LEFT_OUT` in `src/lib/showKit.ts` to `NOT_STORES` in `scripts/showkit.mjs`.

# 63-polish: ArtPollReply discovery, blackout/ceiling fade ramp, and per-group dimmer curve & tint

Ships: none

Added three small-club stage lights refinements across `server/artnet.js`, `server/lightsEngine.js`, `src/lib/lightsOut.ts`, `src/lib/lightsRig.ts`, `src/app/useShowFeed.ts`, `src/components/ui/LightsOutRow.tsx`, and `src/components/ui/LightsRigEditor.tsx`:

- **Art-Net 4 `ArtPollReply` discovery**: `decodeArtPoll`, `encodeArtPollReply` (239-byte `OpPollReply 0x2100`, `StController`, advertising `ChromaGlass` and active universes), and `decodeArtPollReply` in `server/artnet.js`; `createLightsOut` answers incoming `ArtPoll` packets automatically while Art-Net is active and Pro is unlocked.
- **Smooth blackout & Rig Ceiling fade ramp (`fadeMs`)**: optional `0` / `300` / `800` / `1500` ms fade transition on `master` (blackout) and `ceiling` in `server/lightsEngine.js` while keeping `hold` fixtures untouched, wired end-to-end through `lights-out-config` and `LightsOutRow.tsx` (`Instant` / `0.3s` / `0.8s` / `1.5s`). Default `fadeMs: 0` preserves exact legacy byte parity.
- **Per-group dimmer curve & colour-temperature white balance**: `dimmerCurve` (`linear` vs `square` perceptual dimming for smooth low-end LED fades) and `whiteBalance` (`-1` warm tungsten to `+1` cool daylight) per fixture group in `server/lightsEngine.js`, `src/lib/lightsRig.ts`, and `src/components/ui/LightsRigEditor.tsx`.

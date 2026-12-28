# 63-4: automated check for spatial plate zones and edge strip sampling
Need: check
Item: 63-4
Waits: permanent regression checks covering `src/lib/plateZones.ts` (`zonesFromLayers` left/centre/right/top/bottom + 8-sector edge ring sampling, dish rotation angle handling, thinGap rim masking, zero-dye black fallback) and `server/lightsEngine.js` spatial zone routing (`auto` flanking bars tracking left/right edge arcs, multi-par L→C→R sweep, explicit `zone` overrides, and legacy `rigFromArtnetConfig` byte parity with `spatial: false`)
Added: 2026-12-28

PR for `63-4` kept existing check scripts untouched (per `docs/handoff.md`, checks are authored by Claude Code) and verified all spatial sampling and DMX synthesis invariants with a standalone test suite plus `npm run lights`, `npm run readmes`, `npm run planlog`, `npm run sizes`, `npm run showkit`, `npm run enginestate`, `npm run panel`, `npm run lint`, and `npm run build`.

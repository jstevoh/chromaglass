# 63 & 54x-5: complete Saturday handoff to Claude Code

Ships: none

All Section 63 (`63-1` through `63-6`) small-club stage lights items, polish refinements, permanent regression checks, and `54x-5` protocol completions are shipped and merged on `main` (ready for Saturday handoff to Claude Code):

- **63-1** (#2656, `bdd2f915c`): live Stage Lights WS/UI control (`Settings → Stage → Wall` & phone, Rig Ceiling, Locate).
- **63-2** (#2671 `067634054`, #2672 `b7065d4e9`): pure multi-fixture DMX slot engine `server/lightsEngine.js` (5 roles, 18 slots incl. CMY, 4-bar mover formations + exponential slew, Flash Limit ≤ 3 Hz, blackout-safe `hold`, `CAPTURE_REFERENCE_RIG`, legacy parity).
- **63-3** (#2673, `7a6064f07`): Venue Rig patch editor (`LightsRigEditor.tsx`, `lightsRig.ts`), 8 generic templates + Capture 2026 club rig, `.chromaglass-rig.json`, phone `RemoteLightsCard.tsx` with `controller`-scoped WS, MIDI `rig` (`ceiling`/`energy`) targets.
- **63-4** (#2674, `fe6fad442`): spatial plate zones & 8-point edge strip (`plateZones.ts`, dish turn rotation, zero extra GPU readback, piggybacked on `motionReport`).
- **63-5** (#2675, `6acc0a92b`): Art-Net 4 `ArtSync` (`OpSync 0x5200`) + ANSI E1.31-2018 sACN UDP (`server/sacn.js`, unicast & `239.255.hi.lo` multicast) + live protocol/ArtSync/multicast toggles.
- **63-checks** (#2677, `3ae03f4db`): permanent Section 63 checks in `scripts/lights.mjs`, `'chromaglass-rig'` moved to `NOT_STORES` in `scripts/showkit.mjs`, and all 5 `docs/plan/needs/63-*-check.md` files resolved and deleted.
- **63-polish** (#2678, `523a17c0c`): Art-Net 4 `ArtPollReply` network discovery (`ChromaGlass`), smooth blackout & Rig Ceiling fade ramp (`fadeMs`), per-group `square` dimmer curve & warm/cool `whiteBalance` tint.
- **63-6** (#2679, `9d5c96b1a`): zero-dependency GDTF (`.gdtf` Store/Deflate ZIP & `description.xml`) and Open Fixture Library (`.json`) importer (`src/lib/fixtureLibrary.ts`) + 11 built-in small-club fixture presets + multi-mode DMX picker.
- **54x-5** (#2680, `968e108b5`): OSCQuery 1.0 HTTP+JSON discovery (`server/oscquery.js`, `GET /?HOST_INFO`, `GET /oscquery`, Bonjour `_oscjson._tcp.local`) + MIDI MPE input (`src/lib/mpe.ts`, 14-bit Pitch Bend, Channel Pressure, CC 74 Slide on live voices).
- This final PR adds permanent regression checks in `scripts/lights.mjs` for `63-polish`, `63-6`, and `54x-5` and brings `PLAN.md`, `docs/plan/63-club-lights.md`, `docs/plan/54-gig-instrument-product-2.md`, `CHANGELOG.md`, `docs/guide.md`, and `public/help.html` completely up to date. No open Section 63 items or check needs remain.

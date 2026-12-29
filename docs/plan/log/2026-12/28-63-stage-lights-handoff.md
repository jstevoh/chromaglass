# 63: small-club stage lights handoff (63-1 through 63-5 shipped)

Ships: none

All five active implementation items in Section 63 (`docs/plan/63-club-lights.md`) are merged on `main` (`6acc0a92b`):

- **63-1** (#2656, `bdd2f915c`): live Stage Lights WS control (`Settings → Stage → Wall`, phone, `Rig Ceiling`, `Locate`, `useShowFeed` motion/beat activation).
- **63-2** (#2671 `067634054`, #2672 `b7065d4e9`): pure multi-fixture DMX engine `server/lightsEngine.js` (5 roles, 18 slots including subtractive CMY, `mirrorPair`, 4-bar mover formations with exponential pan/tilt slew, `vivid` chroma boost, ≤ 3 Hz Flash Limit on `accent`, blackout-safe `hold`, `CAPTURE_REFERENCE_RIG`, backwards-compatible `rigFromArtnetConfig`).
- **63-3** (#2673, `7a6064f07`): Venue Rig patch editor (`LightsRigEditor.tsx`, `lightsRig.ts`), 8 small-club templates + Capture 2026 club rig preset, per-group Locate, pan/tilt safe-box sliders, `.chromaglass-rig.json` via `strangerFile.ts`, phone `RemoteLightsCard.tsx` with `controller`-scoped WS commands, and MIDI-learnable `{ kind: 'rig', param: 'ceiling' | 'energy' }`.
- **63-4** (#2674, `fe6fad442`): spatial plate zones & 8-point edge strip (`plateZones.ts`, reading existing CPU dye mirrors with dish turn rotation and zero extra GPU readback, piggybacked on `motionReport`), spatial routing in `server/lightsEngine.js`, Wall zone selector in `LightsRigEditor.tsx`.
- **63-5** (#2675, `6acc0a92b`): Art-Net 4 `ArtSync` (`OpSync 0x5200`) + ANSI E1.31-2018 sACN UDP output (`server/sacn.js`, unicast or `239.255.hi.lo` multicast on UDP 5568, bundled in `desktop/electron-builder.config.cjs`) + live Art-Net/sACN, ArtSync, and Unicast/Multicast toggles in `LightsOutRow.tsx`.

Five permanent regression-check needs are filed in `docs/plan/needs/` for Claude Code (`63-1-lights-check.md` through `63-5-artsync-sacn-check.md`), including moving `'chromaglass-rig'` from `LEFT_OUT` in `src/lib/showKit.ts` to `NOT_STORES` in `scripts/showkit.mjs`. The local Mac desktop build (`desktop/` Electron + freshly compiled native Metal wall addon `desktop/native/metal/build/metalwall.node`) is running on `main` for Capture 2026 Student Edition verification. Note for `54x-5`: the Art-Net `ArtSync` and ANSI E1.31 sACN (unicast + multicast) half shipped in `63-5` (#2675); OSCQuery and MPE in remain open.

## Notes
- **63-6**: Still open (later) — full GDTF / Open Fixture Library import remains deferred until the channel-slot template rig (`63-1`–`63-5`) is field-tested in live small clubs.

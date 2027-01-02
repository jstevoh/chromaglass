# 12-tv: Idle Ember silence breathing on `/tv` and 10s Room Calibration on Phone TV Ear

Ships: none

Added two living-room quality improvements requested by the owner across both the Google TV `/tv` display (`src/components/TvDisplay.tsx`) and the Phone TV Ear companion (`src/components/phone/PhoneTvEar.tsx`, `src/lib/tvEarListen.ts`, `src/lib/tvRoomCalib.ts`), matching the same model in ChromaGlass Lamp:

- **Idle Ember silence breathing (`TvDisplay.tsx`):** When a live WebRTC feed drops to near-black silence (`meanLuma < 0.03`) for 4.5 s (between LP sides or when a playlist pauses), `/tv` smoothly fades in an OLED-safe, ultra-slow warm tube ember breathing backdrop (`data-testid="tv-ember"`) instead of holding a harsh dark screen, and snaps back to full live visuals within 320 ms the moment luminance returns.
- **10-second Room Calibration (`tvRoomCalib.ts`, `tvEarListen.ts`, `PhoneTvEar.tsx`):** Adds a one-tap 10-second two-phase room calibration sweep (0–3.5 s quiet floor via median+MAD, 3.5–10 s speaker bass/mid/treble balance), persisted locally on the phone (`localStorage`) and applied between `Ear.measure()` and `Sender.hear()` without altering `src/lib/tvEar.mjs`.

## Found
- **12-tv-ember-check** (XS, open): Add a targeted automated harness check verifying `tv-ember` activates after 4.5 s of dark frames and `tvRoomCalib` profiles lift quiet rooms while taming loud rooms.

## Notes
- **12-tv**: Existing checks (`npm run lint`, `npm run sizes`, `npm run tvear`, `npm run tv`, `npm run quick`, `npm run planlog`) remain green with zero changes to any check bar.

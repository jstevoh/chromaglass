# 44k-10b, 44k-11a: phone Sound ear presses and Record options/Takes check lines
Need: check
Item: 44k-10b, 44k-11a
Waits: check line owed for 44k-10b (phone Sound sheet Recalibrate room, Song Detection, Listen) and 44k-11a (phone Record sheet sound, quality, fps, format, Takes Replay/Stop/delete)
Added: 2026-12-18

Added `PhoneSoundEar` (`src/components/phone/PhoneSoundEar.tsx`) and `PhoneRecordExtras` (`src/components/phone/PhoneRecordExtras.tsx`), wired into `PhoneStage.tsx`.
Add check lines (for example in `scripts/phone.mjs` or a companion check) verifying on a 390×844 phone layout:
1. Sound sheet: `phone-song-detection-toggle` toggles `ear.detector`, `phone-listen` + `phone-listen-title`/`phone-listen-artist`/`phone-listen-tag` start/tag/cancel Listen, and `phone-recalibrate` recalibrates the room when audio is playing (`ear.room` non-null).
2. Record sheet: `phone-record-audio-toggle`, `phone-record-quality-*`, `phone-record-fps-*`, `phone-record-format-*` update `recorder.options` through `useRecording`, and `phone-take-replay-*`, `phone-take-stop`, `phone-take-delete-*` replay, stop, and delete kept Takes.

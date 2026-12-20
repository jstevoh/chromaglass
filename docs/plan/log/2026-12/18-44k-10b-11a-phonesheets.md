# 44k-10b, 44k-11a: Sound ear presses and Record options/Takes on the phone sheets

Ships: 44k-10b, 44k-11a

Gave the phone's Sound sheet Recalibrate room, Song Detection, and Listen (with Title, Artist, and Name it) in `src/components/phone/PhoneSoundEar.tsx` via `app/earNow.ts` (`useEarNow`, `askEar`), and gave the More › Record sheet Sound in the video, Quality (`master`, `standard`, `compact`), Frame rate (`60`, `30` fps), Format (`auto`, `webm`, `mp4`), and saved Takes (Replay, Stop, delete) in `src/components/phone/PhoneRecordExtras.tsx` via `app/recordNow.ts` (`useRecordNow`, `askRecord`). Both are wired into `src/components/phone/PhoneStage.tsx` using the same `App()` / `useBench` / `useListen` / `useRecording` / `useMusicIntelligence` callbacks as the desk panels.

Measured on 390×844 phone layout (`scratch/verify-phonesheets.mjs`, 10/10 passed):
- Song Detection toggled `true→false→true` (`chromaglass-music-settings` writes `0→1→2`), Listen transitioned `listening→idle` and `Name it` tagged `Blue Mist` (`learning`, `chromaglass-song-shows` writes `0→1`), and `Recalibrate room` restarted `useAudioAnalyzer` (`createAnalyser` calls `3→4`).
- Record options (`sound`, `quality`, `fps`, `format`) called `recorder.setOptions` once per press (`0→1→2→3→4`) and matched the desk `RecordPanel`, and Take `Replay`/`Stop`/`Delete` toggled `aria-pressed` and deleted from IndexedDB (`idbDelete` calls `0→1`).
- Repo checks: `npm run phone` (`415/415 passed`), `npm run switches` (`265/265 passed`), `npm run layout` (`89/89 layout checks passed`), `npm run record` (`16 passed, 0 failed`), `npm run panel` (`275/275 checks passed`), `npm run panelkinds` (`21/21 panel-kind checks passed`), `npm run desk` (`48/48 checks passed`), `npm run states` (`134 buttons drawn by a state found (floor 100), 134 say it`), `npm run readmes` clean.

## Notes
- **44k-10b**: `PhoneSoundEar` calls `askEar({ do: 'calibrate' })`, which requires `ear.room` to be non-null (a sound source active and `autoCalibrate !== false`) and displays the refusal reason inline if pressed while waiting for audio.

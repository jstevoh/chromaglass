# 14ae-4: name the sound source on the Sound dot and Record's Sound switch

Ships: 14ae-4

Added `soundSourceShort` and `soundSourceWords` in `src/app/soundNow.ts` (reading the
existing `useSoundNow()` store so `App.tsx` stays unchanged and no cross-domain export
changes shape), and wired them into:

- `src/components/desk/DeskHeader.tsx`: the active `dot-sound` pill now reads
  `Sound: Mic` / `Sound: Tab` / `Sound: System` / `Sound: File` / `Sound: Band` /
  `Sound: Plate` / `Sound: DAW` (and its hover title names the source and active
  input or file), falling back to `Sound` while `soundNow.source` is `'none'`.
  `dotSet` includes the active source key so folded headers re-measure when the
  label changes width.
- `src/components/RecordPanel.tsx`: the Sound switch heading and `aria-label` now
  read `Sound in the video: <source>` when a source is active (keeping
  `Sound in the video` while Silent), its description names the active source (and
  input device or file when known) or notes that nothing is listening, and the
  running status line reads `with sound: <source>`.
- `src/components/phone/PhoneRecordExtras.tsx`: matching `Sound in the video: <source>`
  heading, description, and `aria-label` on the phone's More › Record sheet.
- `src/app/README.md`: documented `soundSourceShort` and `soundSourceWords`.

## Notes
- **14ae-4**: on `origin/main` (`fef825d6a`), `DeskHeader`'s Sound dot only read
  `'Sound'` rather than naming the source, and phase 1's renames (`35a`, #461) had
  already landed. Updating the dot, the desk Record panel, and the phone Record
  sheet together keeps all three reading from `soundNow.ts`.

# 24.2: knocked audio input comes back with a warning, projector returns on screenschange, and songMap closes its probe context

Ships: 14g, 14s

Wait-state note: Wave 1's 1.5 (`14s`) already shipped the input picker (`npm run inputpick`)
and the second-song destination fix (`14s-2`, #1807, `npm run secondsong`; its native Mac
reading remains in `docs/plan/needs/14s-2-mac.md`), and `busyRef`'s `finally` (`14z-2`).
Automatic song identification was retired on 2026-11-27 (`archive/song-id/`), removing
`fingerprint.ts`. What remained open in `14s` and `14g` is finished here:

- **`src/lib/songMap.ts` (`14s`).** `decodeToMono` now closes `probeCtx` in a `finally`
  block so a rejected `decodeAudioData` never leaves an `AudioContext` open.
- **Audio input knocked cable (`14g`, `14ad-1`).** `src/app/inputLostNow.ts` (mirroring
  `systemHeardNow.ts`) holds the disconnected input without growing `App.tsx` or changing
  `useSoundSource`'s export shape. When a live microphone/interface track ends unexpectedly
  (`track.onended`, guarded against replaced streams and non-microphone sources),
  `src/app/useSoundSource.ts` remembers the device id and label, clears the source to
  `none`, publishes the lost notice, and watches `devicechange` to reopen that input once
  it reappears (re-publishing the notice if a transient driver failure leaves it unopened
  and no newer choice superseded it). Choosing any source or playing a file clears the
  notice.
- **Loud warning on desk and phone (`14g`).** `src/components/InputLostNote.tsx` (mirroring
  `SystemSoundNote.tsx`) renders an alert banner in `SoundPanel` and in `PhoneStage`'s
  Sound sheet. `DeskHeader` and `PhoneHeader` show a warn-styled `Input lost` chip in place
  of the quiet `No sound · pick a source` chip whenever an input has dropped, opening Sound
  on click/tap.
- **Projector HDMI knocked cable (`14g`).** `src/hooks/useCastSession.ts` now reuses
  `pickProjector` from `src/hooks/useProjector.ts` and watches `screenschange` on
  `getScreenDetails()` while a popup projector window is open (subscribing without
  prompting if permission is already granted), moving and resizing the live window back onto
  the projector screen when it returns (skipping Metal walls and Presentation connections).

## Notes
- **14g**: Automated checks owed for knocked audio cable (`track.onended` +
  `devicechange`), knocked projector HDMI (`screenschange` while casting), and `songMap.ts`
  failed-decode context cleanup: `docs/plan/needs/14g-check.md`.
- **14s-2**: Native Mac reading remains in `docs/plan/needs/14s-2-mac.md`.

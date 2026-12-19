# 35f-2: tape reels on the remote Record button, and audit of Source meter and remote tempo

Ships: none

`remote-record` in `src/components/RemoteControl.tsx` now renders `<TapeReels seconds={state?.recording ?? 0} running={state?.recording != null} height={14} />` (matching `RecordControls.tsx`, `PhonePlay.tsx`, and `PhoneStage.tsx`) with `tabular-nums` so the live timer does not shift width while seconds tick.

Two parts of the brief were already present or outside territory:
- **Settings Source row meter**: already shipped in `35c-7` (#785, `2442dd10d`), which folded `SoundPanel` (containing `<VuMeter read={readLevel} listening={source !== 'none'} deaf={deaf && source !== 'none'} />`) directly into `SettingsPanel`'s Sound section (`src/components/settings/SoundSection.tsx`), replacing the old `audio-source-state` row.
- **Remote Record/tempo as `Segmented` controls**: `remote-record` is a start/stop action (`record-toggle`, drawn with `TapeReels` and `LIVE` across the desk and phone, not a multi-stop `Segmented`). `RemoteControl.tsx` has no tempo button or control (`remote-spin-auto` is already a `Segmented` since #761), and `RemoteAction` (`src/lib/remoteProtocol.ts`), `src/app/useRemote.ts`, and `server/remote-server.js` have no phone action for tap tempo or `Record makes` (`assistant-tempo` and `assistant-record` are `ASSISTANT_ONLY` on the relay, outside this lane).
- **Optional pad light**: skipped as instructed (`if the owner wants it`).

Measured on branch: scratch Playwright run on `/?remote=1` (390×844) clicked each `remote-spin-auto` `Segmented` option (`1` Rate, `2` Tempo, `0` Off → `settings.spinAuto` 1, 2, 0), verified idle `remote-record` `<TapeReels>` (`supplyOmega=2.267`, `takeupOmega=5.289`, `pressed=false`, `Record`), clicked to toggle recording at `45s` (`supplyOmega=2.339`, `takeupOmega=4.580`, `pressed=true`, `0:45`), and measured `0` horizontal spill.

## Found
- **35f-2a** (S, open): add a non-assistant phone tempo tap / `Record makes` protocol action in `src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js` if `RemoteControl.tsx` is meant to expose Tap Tempo or `Record makes` (`Segmented`).

## Notes
- **35f-2**: `remote-record` in `src/components/RemoteControl.tsx` now draws `<TapeReels>`; the Settings Sound Source meter already shipped in `35c-7` (`SoundPanel.tsx` inside `SoundSection.tsx`). Remote tempo / `Record makes` remain open (`docs/plan/needs/35f-2-remote-record-tempo.md`), and `npm run panel` / `scripts/draw.mjs` still lack a check line asserting `<TapeReels>` on `remote-record`.

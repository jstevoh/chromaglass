# 44f-2a: Pour quick-pin button on SongScore

Ships: 44f-2a

Added a one-tap `+ Pour dye` quick-pin button (`data-testid="score-pin-pour-dye"`) to `PIN_WHATS` in `src/components/SongScore.tsx`, matching the Songs panel menu's default pour entry from `COMMON_ACTIONS` (`#4da3ff`, amount `0.6`). Because the desk's Score panel (`DeskPanels.tsx`), the phone's Sound sheet (`PhoneStage.tsx`), the phone's Score tab (`PhoneOwnPanels.tsx`) and the remote phone's Songs screen (`RemoteSongs.tsx`) all render `SongScore`, every surface gets the same one-tap section-pinning button (with `h-8 text-[12px]` on desk and `h-11 text-[14px]` under `touch` on phone and remote), and each press passes a shallow clone `{ ...w.what }` to `onPin`.

Measured on `origin/main` (`4bdf8d140`) before the edit:
- `npm run lint` -> `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`
- `npm run sizes` -> `all passed`
- `npm run songs` -> `48/48 checks passed`
- `npm run score` -> `29/29 score checks pass`
- `npm run panelkinds` -> `21/21 panel-kind checks passed`
- `npm run planlog` -> `planlog: all ok`
- control (`scratch/verify-44f-2a.mjs` against `origin/main`'s `SongScore.tsx`) -> `5/9 checks passed` (all 4 `score-pin-pour-dye` checks failed)

Measured on this branch:
- `npm run lint` -> `linthypot: ok (no file has more Math.hypot calls than it had on 2026-12-18)`
- `npm run sizes` -> `all passed`
- `npm run songs` -> `48/48 checks passed`
- `npm run score` -> `29/29 score checks pass`
- `npm run panel` -> `275/275 checks passed`
- `npm run desk` -> `59/59 checks passed`
- `npm run panelkinds` -> `21/21 panel-kind checks passed`
- `npm run deskmemo` -> `38/38 checks passed`
- `npm run planlog` -> `planlog: all ok`
- `scratch/verify-44f-2a.mjs` -> `9/9 checks passed`

## Notes
- **44f-2a**: `DEFAULT_POUR` reads the `do: 'pour'` entry from `COMMON_ACTIONS` in `src/lib/songShows.ts` (falling back to `{ do: 'pour', color: '#4da3ff', amount: 0.6 }`), so no export between domains changes shape. A pinned pour renders back in the section cue list via `describeWhat` as `Pour #4da3ff` with its remove button, and colour/amount remain editable in `SongsPanel.tsx` (44f-2). The button's `title` notes the starting colour, amount, and where to edit them.
- **44f-2a**: `npm run remotesongs` waited 15 minutes behind an active deploy (run `51267618257`, `show` then `fifth` shard) and was stopped per the feed instructions; `npm run phone` and `npm run remotesongs` should be run on an uncontested Mac run / CI.

# 14r-8: the warning in the projector window, and the Warn button on the desk and phone

Ships: 54r-5, 14r-8a

54r-5 was built in 14r-7 (#1177, 2026-11-29): Flash Limit off by default (`DEFAULT_OUTPUT.flashGuard` false, `OUTPUT_STORE_VERSION` 2), the photosensitivity warning (`src/lib/showWarning.ts`, `showWarning` in `RIG_KEYS`), and `npm run showwarning`, with `public/pro.html` and `docs/guide.md` updated.

For 14r-8's projector and live-trigger halves (`14r-8a`):
- `src/lib/showWarning.ts` exports `showWarningElapsed` (and `src/lib/README.md` documents it alongside `CastDisplay`);
- `src/lib/castProtocol.ts` adds `{ type: 'show-warning'; elapsedMs: number | null }` to `CastMessage`, forwarded over the wall's existing `CAST_CHANNEL` / `PresentationConnection` / relay channel by `src/app/useCastFeed.ts` and `src/hooks/useCastSession.ts`;
- `src/components/CastDisplay.tsx` renders `<ShowWarningLayer />` in both `StageMirror` and `CastReceiver`, subscribing with `onShowWarning`, reading `showWarningNow()`, painting with `drawShowWarning()`, and keeping the layer hidden with nothing drawn when alpha is 0;
- "Warn" (`showShowWarning()`) sits in Settings → Stage → Logo & Titles (`src/components/settings/StageSections.tsx`) and on the phone next to Show warning (`src/components/phone/PhoneInkTitle.tsx`, wired through `RemoteAction` `'show-warning'` in `src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, `src/components/RemoteControl.tsx`, and `docs/osc.md`), working regardless of the `showWarning` switch.

## Found
- **14r-8a** (S, open): the projector window and Warn-button half of `14r-8` (`CastDisplay` layer, channel forward, desk and phone Warn buttons; `14r-8` in `docs/plan/14-show-at-the-gig.md` is italicised `*14r-8.*`, so the log names this split id).
- **14r-8b** (S, open): `showwarning` check for the projector window and Warn with the switch off (`docs/plan/needs/14r-8-showwarning-check.md`), plus the Record take half of `14r-8` (`hooks/useRecorder.ts`) waiting until after the Dec 30 show.

## Notes
- **54r-5**: already shipped by #1177 (14r-7, 2026-11-29).
- **14r-8b**: holds the `showwarning` check owed and the Record half of `14r-8` (`hooks/useRecorder.ts`) until after the Dec 30 show.

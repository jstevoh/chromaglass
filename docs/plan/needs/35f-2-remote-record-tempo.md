# 35f-2: check line for remote TapeReels, and phone protocol for remote tempo / Record makes
Need: check
Item: 35f-2
Waits: a check line in `scripts/panel.mjs` (or `scripts/draw.mjs`) for `<TapeReels>` on `remote-record`, plus a phone `RemoteAction` in `src/lib/remoteProtocol.ts`, `src/app/useRemote.ts`, and `server/remote-server.js` if remote tempo or `Record makes` (`Segmented`) is desired on `RemoteControl.tsx`
Added: 2026-12-19

`src/components/RemoteControl.tsx` now renders `<TapeReels seconds={state?.recording ?? 0} running={state?.recording != null} height={14} />` inside `data-testid="remote-record"`, matching `RecordControls.tsx`, `PhonePlay.tsx`, and `PhoneStage.tsx`.
No check currently asserts `<TapeReels>` on `remote-record` (`scripts/panel.mjs:2011` checks only the desk, Play pill, and More tile).
Separately, `RemoteControl.tsx` has no tempo control (`remote-spin-auto` is already a `Segmented`), and `src/lib/remoteProtocol.ts` / `server/remote-server.js` keep `assistant-tempo` and `assistant-record` in `ASSISTANT_ONLY` with no phone-controller action for tap tempo or `Record makes`.

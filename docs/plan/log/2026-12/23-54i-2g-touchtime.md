# 54i-2g: the phone's own touch time

Ships: 54i-2g

**What was wrong.** `useRemoteLink`'s `send` stamped every outgoing controller hand with
`stampHand(message, role, clock, performance.now())`, after the phone's touch handler ran. On a
phone slow to dispatch or handle a touch event (a render, a GC, a stalled frame), that wait was
folded into the hand's stamp and added to the light on top of Input Delay.

**What changed.**

- Extracted `eventTime(timeStamp, now)` in `src/lib/relayClock.ts` (trusts a positive `timeStamp`
  not ahead of `now`, falling back to `now`) — the exact rule `PhonePlay.tsx`'s `stamp` already
  used, now shared rather than duplicated.
- Added an optional 5th parameter `touchAt?: number` to `stampHand` in `src/lib/relayClock.ts`
  (note: the brief cited `src/lib/remoteProtocol.ts`, while `stampHand` lives in
  `src/lib/relayClock.ts`; `src/lib/remoteProtocol.ts` needed no change). Calls without `touchAt`
  (or with `touchAt` undefined / 0 / negative / NaN / ahead of `now`) use `now`, byte for byte as
  on `main`.
- Added an optional 2nd parameter `at?: number` to `send` in `src/hooks/useRemoteLink.ts`, passed
  through to `stampHand`.
- Reused `eventTime` in `src/components/phone/PhonePlay.tsx` (`stamp`).
- Passed `eventTime(e.timeStamp, performance.now())` from `src/components/phone/PhonePads.tsx`
  into `doorRef.current?.hit(...)` (so both the remote pad door and local `usePadHits` get the
  event's trusted time).
- Threaded `at` / `e.timeStamp` into `send` in `src/components/RemoteControl.tsx` for
  `remotePadDoor.hit`, every `padSend` hand call (`drop`, `spray`, `splatter`, `pour`, `streak`,
  `press`, `magnet`, `spin`, `stirbar`, `finger`, `blow`), and `onPadUp`'s `rings` fire. Held
  repeats from the 50 ms `setInterval` have no event and continue to send without `at`.
- Added `npm run touchtime` (`scripts/touchtime.mjs`), leaving `scripts/remotestamp.mjs` and
  `scripts/inputstamp.mjs` untouched.
- Updated `src/hooks/README.md` and `src/lib/README.md` for the new optional arguments and helper.

## Found

none

## Notes

- **54i-2g** `stampHand` lives in `src/lib/relayClock.ts` rather than `src/lib/remoteProtocol.ts`,
  and the phone remote's touch handlers calling `send` live in `src/components/RemoteControl.tsx`
  (with `PhonePads.tsx` delegating through `PadDoor.hit` and `PhonePlay.tsx` holding the shared
  `stamp` rule without calling `send`). `scripts/touchtime.mjs` is not yet registered in
  `scripts/checks.json` (left outside this PR's territory so CI manifest changes stay with Claude).
